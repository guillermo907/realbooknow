#!/usr/bin/env python3
"""Install original Smolken pizzicato recordings, preserving the current bank on failure.

Run from macOS Terminal when this session has no network. No app dependencies.
The upstream revision is frozen in the source cache before any samples are fetched.
"""
import argparse
import array
import concurrent.futures
import datetime
import hashlib
import json
import math
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import statistics
import subprocess
import tempfile
import urllib.parse
import urllib.request

REPOSITORY = 'sfzinstruments/dsmolken.double-bass'
MAPPING = 'd_smolken_rubner_bass_pizz.sfz'


def blob_sha(data):
    return hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()


def fetch(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'Jazzbook-upright-builder/1.0'})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def note(value):
    try:
        return int(value)
    except ValueError:
        match = re.fullmatch(r'([a-gA-G])([#b]?)(-?\d+)', value)
        if not match:
            raise ValueError('Unrecognized SFZ pitch: ' + value)
        return {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}[match[1].lower()] + {'': 0, '#': 1, 'b': -1}[match[2]] + (int(match[3]) + 1) * 12


def regions_from_sfz(text):
    """Read the upstream pizzicato groups; never infer pitches from filenames."""
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    text = re.sub(r'//[^\n]*', '', text)
    if '#include' in text or '#define' in text:
        raise ValueError('SFZ preprocessing is not supported; no recordings installed')
    global_values, master, group, control = {}, {}, {}, {}
    result = []
    sections = re.split(r'<([^>]+)>', text)
    for index in range(1, len(sections), 2):
        kind, body = sections[index].strip(), sections[index + 1]
        pairs = re.findall(r'(\w+)\s*=\s*(.*?)(?=\s+\w+\s*=|$)', body.strip(), re.S)
        values = {key: value.strip().strip('"') for key, value in pairs}
        if kind == 'control':
            control.update(values)
        elif kind == 'global':
            global_values = values
        elif kind == 'master':
            master, group = values, {}
        elif kind == 'group':
            group = values
        elif kind == 'region':
            row = {**global_values, **master, **group, **values}
            sample = row.get('sample', '')
            if not sample or sample.startswith('*'):
                continue
            if row.get('trigger', 'attack') != 'attack':
                continue
            root = note(row.get('pitch_keycenter', row.get('key', '-999')))
            # Separate fingering/body noises live outside the pitched playing range.
            if not 24 <= root <= 67 or any(word in sample.lower() for word in ['arco', 'noise', 'slap']):
                continue
            if any(float(row.get(key, 0)) != 0 for key in ['offset', 'transpose']) or float(row.get('pitch_keytrack', 100)) != 100:
                raise ValueError('Unsupported SFZ playback transform for ' + sample)
            if any(key.startswith(('locc', 'hicc', 'sw_')) for key in row):
                raise ValueError('Controller-switched mapping needs review: ' + sample)
            path = str(PurePosixPath(control.get('default_path', '').replace('\\', '/')) / sample.replace('\\', '/'))
            if path.startswith('/') or '..' in PurePosixPath(path).parts:
                raise ValueError('Unsafe source path')
            low = note(row.get('lokey', row.get('key', '0')))
            high = note(row.get('hikey', row.get('key', '127')))
            vlo, vhi = int(row.get('lovel', 1)), int(row.get('hivel', 127))
            result.append({'path': path, 'root': root, 'low': low, 'high': high,
                           'velLow': vlo, 'velHigh': vhi, 'velocity': round((vlo + vhi) / 2),
                           'rr': int(row.get('seq_position', 1)) - 1,
                           'gain': 10 ** (float(row.get('volume', 0)) / 20),
                           'tune': float(row.get('tune', 0))})
    # Random-range mappings may omit seq_position; retain every distinct take.
    counts = {}
    for row in result:
        key = (row['root'], row['velocity'])
        row['rr'] = counts.get(key, 0)
        counts[key] = row['rr'] + 1
    return result


def nearest_pitch_zones(rows):
    """Keep real takes/layers but avoid the upstream three-semitone stretches."""
    roots = sorted({row['root'] for row in rows})
    result = []
    for row in rows:
        index = roots.index(row['root'])
        low = 0 if index == 0 else (roots[index - 1] + row['root']) // 2 + 1
        high = 127 if index == len(roots) - 1 else (row['root'] + roots[index + 1]) // 2
        # E-flat and B-flat have two recorded layers, with the loudest ending
        # at 120 upstream. Use that same real take for 121–127; do not invent
        # an extra recording or borrow a more distant pitch's timbre.
        top = max(r['velHigh'] for r in rows if r['root'] == row['root'])
        result.append({**row, 'low': low, 'high': high,
                       'velHigh': 127 if row['velHigh'] == top else row['velHigh']})
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build', action='store_true')
    parser.add_argument('--check', action='store_true', help='Discover and validate source mapping without installing audio')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    bank = root / 'public/audio/studio-v1'
    manifest_path = bank / 'manifest.json'
    before = manifest_path.read_bytes()
    manifest = json.loads(before)
    if manifest.get('uprightExpansion', {}).get('version') == 1:
        for row in manifest['instruments']['bass']:
            if hashlib.sha256((bank / row['file']).read_bytes()).hexdigest() != row['sha256']:
                raise ValueError('Installed upright recording was modified: ' + row['file'])
        print('Expanded upright already installed and verified.', flush=True)
    else:
        cache = root / 'recording-source-cache/upright'
        cache.mkdir(parents=True, exist_ok=True)
        inventory = cache / 'source-tree.json'
        if inventory.exists():
            tree = json.loads(inventory.read_text())
        else:
            revision = json.loads(fetch('https://api.github.com/repos/' + REPOSITORY + '/commits/master'))['sha']
            tree = json.loads(fetch('https://api.github.com/repos/' + REPOSITORY + '/git/trees/' + revision + '?recursive=1'))
            if tree.get('truncated') or not tree.get('tree'):
                raise ValueError('Incomplete source inventory')
            tree['revision'] = revision
            inventory.write_text(json.dumps(tree))
        revision = tree['revision']
        files = {item['path']: item for item in tree['tree'] if item['type'] == 'blob'}

        def original(path):
            item = files[path]
            target = cache / (item['sha'] + Path(path).suffix)
            if target.exists():
                data = target.read_bytes()
            else:
                data = fetch('https://raw.githubusercontent.com/' + REPOSITORY + '/' + revision + '/' + urllib.parse.quote(path))
                if blob_sha(data) != item['sha']:
                    raise ValueError('Source hash mismatch: ' + path)
                target.write_bytes(data)
            if blob_sha(data) != item['sha']:
                raise ValueError('Cached source hash mismatch: ' + path)
            return target

        rows = nearest_pitch_zones(regions_from_sfz(original(MAPPING).read_text()))
        unique = {row['path']: row for row in rows}
        if len(unique) <= len({r['file'] for r in manifest['instruments']['bass']}):
            raise ValueError('Source mapping does not expand the existing upright; nothing installed')
        layers = {row['velocity'] for row in rows}
        if len(layers) < 3 or any(row['path'] not in files for row in rows):
            raise ValueError('Incomplete upright recording mapping')
        for midi in range(28, 56):
            for velocity in range(1, 128):
                choices = [r for r in rows if r['low'] <= midi <= r['high'] and r['velLow'] <= velocity <= r['velHigh']]
                if not choices or min(abs(r['root'] - midi) for r in choices) > 2:
                    raise ValueError('Upright mapping has a pitch or velocity gap at MIDI ' + str(midi) + ', velocity ' + str(velocity))
        print('Upright source:', len(unique), 'original recordings;', len(layers), 'touch layers; revision', revision, flush=True)
        if args.check:
            return
        needed = sum(files[path].get('size', 0) for path in unique) + len(unique) * 250000 + 64 * 1024 * 1024
        if shutil.disk_usage(root).free < needed:
            raise ValueError('Insufficient disk space to stage upright originals')
        ffmpeg = shutil.which('ffmpeg')
        if not ffmpeg:
            raise ValueError('ffmpeg is required')
        with tempfile.TemporaryDirectory(prefix='.upright-', dir=bank.parent) as folder:
            stage = Path(folder)

            def convert(path):
                source = original(path)
                dest = stage / ('upright-original-' + files[path]['sha'] + '.m4a')
                subprocess.run([ffmpeg, '-v', 'error', '-y', '-i', str(source), '-t', '7.0', '-af', 'afade=t=out:st=6.9:d=0.1', '-c:a', 'aac', '-b:a', '160k', '-ar', '32000', str(dest)], check=True)
                pcm = array.array('f', subprocess.run([ffmpeg, '-v', 'error', '-i', str(dest), '-t', '0.4', '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], capture_output=True, check=True).stdout)
                rms = math.sqrt(sum(v * v for v in pcm) / max(1, len(pcm)))
                data = dest.read_bytes()
                return path, {'file': dest.name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'source': path, 'sourceSha1': files[path]['sha'], 'rms': rms}

            with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
                converted = dict(pool.map(convert, unique))
            middle = min(layers, key=lambda v: abs(v - 70))
            reference = statistics.median(converted[row['path']]['rms'] * row['gain'] for row in rows if row['velocity'] == middle)
            gain = min(8, .1 / max(.00001, reference))
            installed = []
            for row in rows:
                region = {**row, **converted[row['path']]}
                region.pop('rms'); region.pop('path')
                region['gain'] = row['gain'] * gain
                region['calibrated'] = True
                installed.append(region)
            if manifest_path.read_bytes() != before:
                raise ValueError('Manifest changed during preparation; nothing installed')
            backup = root / 'backups' / ('upright-' + datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
            backup.mkdir(parents=True)
            (backup / 'manifest.json').write_bytes(before)
            for asset in converted.values():
                target = bank / asset['file']
                if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest() != asset['sha256']:
                    raise ValueError('Existing recording differs: ' + target.name)
            # Publish assets first; the original manifest stays playable until the final replace.
            for asset in converted.values():
                os.replace(stage / asset['file'], bank / asset['file'])
            manifest['instruments']['bass'] = installed
            manifest['uprightExpansion'] = {'version': 1, 'regions': len(installed), 'recordings': len(unique), 'layers': len(layers), 'revision': revision, 'repository': REPOSITORY}
            manifest['sources'].append({'name': 'D. Smolken original pizzicato double bass', 'author': 'D. Smolken / Karoryfer Samples', 'license': 'CC0-1.0', 'repository': REPOSITORY, 'revision': revision})
            temporary = stage / 'manifest.json'
            temporary.write_text(json.dumps(manifest, indent=2) + '\n')
            os.replace(temporary, manifest_path)
            print('Installed upright:', manifest['uprightExpansion'], 'Backup:', backup, flush=True)
    if args.build:
        subprocess.run(['npm', 'test'], cwd=root, check=True)
        subprocess.run(['npm', 'run', 'build:hostgator'], cwd=root, check=True)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        raise SystemExit('Upright expansion stopped: ' + str(error))
