#!/usr/bin/env python3
"""Replace only Splendid with the bitKlavier Steinway D, preserving Yamaha C5.

Originals: https://bitklavier.com/the-bitklavier-grand/ (CC BY 4.0).
The publisher's Lip Cardioid 44.1kHz/16-bit ZIP is about 860 MB.
Only MIDI 36–96, all 16 genuinely recorded touch layers, are converted for
Jazzbook's accompaniment range. Originals are verified before installation.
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
import xml.etree.ElementTree as ET
import zipfile

ITEM = 'bitKlavierGrand_LipCardioid_44k16b'
ARCHIVE = ITEM + '.zip'
BASE = 'https://archive.org/download/' + ITEM + '/'
PART = 'grandSteinwayD'
OLD_PRESET = "grand:{name:'Acoustic grand · Splendid',sample:'piano',midi:0}"
NEW_PRESET = "grand:{name:'Acoustic grand · Steinway D · 16 recorded layers',sample:'grandSteinwayD',midi:0}"
PIANO_GUARD = '2ac3e0c75d8b3fe1340a9c2741eeed904ceca5a0d73a76fe57c64ef17030075a'
HELP_GUARD = '5821cd57689acbbba38455b04c762aa40cd3add09e965333526163c8a3bab0dd'
CREDITS = '''# bitKlavier Grand — Steinway D, Lip Cardioid

Source: https://bitklavier.com/the-bitklavier-grand/
Original download: https://archive.org/details/bitKlavierGrand_LipCardioid_44k16b
License: Creative Commons Attribution 4.0 International
https://creativecommons.org/licenses/by/4.0/

Recorded by Andrés Villalta; piano played by Matt Wang.
Edited and denoised by Jeff Gordon, Katie Chou, Christien Ayers, Matt Wang,
and Dan Trueman. Produced by Dan Trueman, with support from Princeton
University's Department of Music and Council for the Humanities.

Jazzbook adaptation: selected accompaniment pitches, all 16 recorded dynamic
layers per pitch; stereo AAC conversion, maximum eight-second natural tails
with a short fade, and one shared gain adjustment. No synthesized layers.
The separate Salamander Yamaha C5 recordings and preset are unchanged.
'''


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def request(url, headers=None):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Jazzbook-SteinwayD-builder/1.0', **(headers or {})}), timeout=90)


def archive_spec(xml):
    entry = next((f for f in ET.fromstring(xml).findall('file') if f.get('name') == ARCHIVE), None)
    if entry is None or not re.fullmatch('[a-f0-9]{40}', entry.findtext('sha1', '')):
        raise ValueError('Publisher archive checksum is missing')
    return {'name': ARCHIVE, 'sha1': entry.findtext('sha1'), 'size': int(entry.findtext('size'))}


def verify_archive(path, spec):
    if path.stat().st_size != spec['size']:
        raise ValueError('Original archive size mismatch')
    h = hashlib.sha1()
    with path.open('rb') as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b''):
            h.update(block)
    if h.hexdigest() != spec['sha1']:
        raise ValueError('Original archive checksum mismatch')


def download(cache, spec):
    target = cache / ARCHIVE
    if target.exists():
        verify_archive(target, spec)
        return target
    partial = target.with_suffix('.zip.partial')
    offset = partial.stat().st_size if partial.exists() else 0
    if offset > spec['size']:
        raise ValueError('Partial archive is too large; remove ' + str(partial))
    if offset < spec['size']:
        with request(BASE + urllib.parse.quote(ARCHIVE), {'Range': 'bytes=' + str(offset) + '-'} if offset else {}) as response:
            resumed = offset and response.status == 206
            if resumed and not response.headers.get('Content-Range', '').startswith('bytes ' + str(offset) + '-'):
                raise ValueError('Invalid resumed download range')
            total = offset if resumed else 0
            last = total // (32 * 1024 * 1024)
            with partial.open('ab' if resumed else 'wb') as handle:
                while True:
                    block = response.read(1024 * 1024)
                    if not block:
                        break
                    total += len(block)
                    if total > spec['size']:
                        raise ValueError('Downloaded archive exceeds published size')
                    handle.write(block)
                    marker = total // (32 * 1024 * 1024)
                    if marker != last:
                        print('Original download:', round(total / spec['size'] * 100), '%', flush=True)
                        last = marker
    verify_archive(partial, spec)
    os.replace(partial, target)
    return target


def sample_members(names):
    result = []
    for name in names:
        if '__MACOSX' in PurePosixPath(name).parts:
            continue
        match = re.fullmatch(r'([A-G])(#?)(-?\d+)v(\d+)\.wav', PurePosixPath(name).name, re.I)
        if not match:
            continue
        root = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[match[1].upper()] + bool(match[2]) + (int(match[3]) + 1) * 12
        layer = int(match[4])
        if 36 <= root <= 96 and 1 <= layer <= 16:
            result.append({'member': name, 'root': root, 'layer': layer,
                           'velocity': round((layer - .5) * 127 / 16),
                           'velLow': (layer - 1) * 127 // 16 + 1,
                           'velHigh': layer * 127 // 16})
    expected = {(root, layer) for root in range(36, 97, 3) for layer in range(1, 17)}
    if len(result) != len(expected) or {(r['root'], r['layer']) for r in result} != expected:
        raise ValueError('The original archive does not contain exactly 16 layers at each required pitch')
    return sorted(result, key=lambda r: (r['root'], r['layer']))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build', action='store_true')
    parser.add_argument('--check', action='store_true', help='Check local compatibility without downloading')
    parser.add_argument('--source-zip', type=Path, help='Use an already downloaded original ZIP; published checksum still verified')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    piano_path, help_path = root / 'src/lib/piano-sounds.js', root / 'src/lib/control-help.js'
    bank = root / 'public/audio/studio-v2'
    manifest_path = bank / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    installed = manifest.get('acousticGrandReplacement', {}).get('version') == 1 and NEW_PRESET in piano_path.read_text()
    if installed:
        for row in manifest['instruments'][PART]:
            if digest(bank / row['file']) != row['sha256']:
                raise ValueError('Installed Steinway D recording differs: ' + row['file'])
        print('Steinway D replacement already installed and verified.', flush=True)
    else:
        if digest(piano_path) != PIANO_GUARD or digest(help_path) != HELP_GUARD:
            raise ValueError('Preset/help files changed since preparation; nothing installed')
        if "'grandSteinwayD'" not in (root / 'src/lib/sample-map.js').read_text():
            raise ValueError('Runtime mapping is missing; nothing installed')
        if args.check:
            print('Compatible. Only Acoustic grand will change. Yamaha C5 and Steinway B stay separate.')
            return
        snapshots = {p: p.read_bytes() for p in [manifest_path, piano_path, help_path]}
        yamaha = json.dumps(manifest['instruments']['grandYamaha'], sort_keys=True)
        cache = root / 'recording-source-cache/steinway-d'
        cache.mkdir(parents=True, exist_ok=True)
        metadata = cache / 'publisher-files.xml'
        if not metadata.exists():
            with request(BASE + ITEM + '_files.xml') as response:
                data = response.read()
            archive_spec(data)
            metadata.write_bytes(data)
        spec = archive_spec(metadata.read_bytes())
        source = args.source_zip or cache / ARCHIVE
        free_needed = (0 if source.exists() else spec['size']) + 256 * 1024 * 1024
        if shutil.disk_usage(root).free < free_needed:
            raise ValueError('Insufficient disk space for originals and staged recordings')
        if args.source_zip:
            verify_archive(source, spec)
        else:
            source = download(cache, spec)
        ffmpeg = shutil.which('ffmpeg')
        if not ffmpeg:
            raise ValueError('ffmpeg is required')
        with zipfile.ZipFile(source) as archive, tempfile.TemporaryDirectory(prefix='.steinway-d-', dir=bank.parent) as folder:
            stage = Path(folder)
            jobs = sample_members(archive.namelist())
            print('Preparing', len(jobs), 'Steinway D recordings: 21 pitches × 16 recorded layers.', flush=True)

            def convert(job):
                raw = archive.read(job['member'])  # ZipFile validates each member's CRC.
                source_sha1 = hashlib.sha1(raw).hexdigest()
                with tempfile.NamedTemporaryFile(suffix='.wav', dir=stage) as handle:
                    handle.write(raw); handle.flush()
                    name = PART + '-' + source_sha1 + '.m4a'
                    dest = stage / name
                    subprocess.run([ffmpeg, '-v', 'error', '-y', '-i', handle.name, '-t', '8.0', '-af', 'afade=t=out:st=7.9:d=0.1', '-c:a', 'aac', '-b:a', '192k', '-ar', '32000', str(dest)], check=True)
                pcm = array.array('f', subprocess.run([ffmpeg, '-v', 'error', '-i', str(dest), '-t', '0.4', '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], capture_output=True, check=True).stdout)
                rms = math.sqrt(sum(v * v for v in pcm) / max(1, len(pcm)))
                row = {k: job[k] for k in ['root', 'velocity', 'velLow', 'velHigh']}
                row.update(file=name, bytes=dest.stat().st_size, sha256=digest(dest), source=job['member'], sourceSha1=source_sha1, rr=0, naturalDecay=True, calibrated=True)
                return job['layer'], row, rms

            with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
                results = []
                for number, result in enumerate(pool.map(convert, jobs), 1):
                    results.append(result)
                    if number % 16 == 0:
                        print('Converted', number, '/', len(jobs), flush=True)
            reference = statistics.median(rms for layer, row, rms in results if layer == 8)
            gain = min(8, .1 / max(.00001, reference))
            rows = [{**row, 'gain': gain} for layer, row, rms in results]
            manifest['instruments'][PART] = rows
            manifest['acousticGrandReplacement'] = {'version': 1, 'name': 'bitKlavier Steinway D — Lip Cardioid', 'recordings': len(rows), 'layers': 16, 'archiveSha1': spec['sha1']}
            manifest['sources'].append({'name': 'bitKlavier Grand — Steinway D, Lip Cardioid', 'author': 'Dan Trueman / Andrés Villalta / Matt Wang / Princeton University', 'repository': 'https://archive.org/details/' + ITEM, 'revision': spec['sha1'], 'license': 'CC-BY-4.0'})
            if json.dumps(manifest['instruments']['grandYamaha'], sort_keys=True) != yamaha:
                raise ValueError('Yamaha preservation guard failed')
            for path, before in snapshots.items():
                if path.read_bytes() != before:
                    raise ValueError('Project changed during preparation; nothing installed: ' + str(path))
            for row in rows:
                target = bank / row['file']
                if target.exists() and digest(target) != row['sha256']:
                    raise ValueError('Existing recording differs: ' + target.name)
            backup = root / 'backups' / ('steinway-d-' + datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
            backup.mkdir(parents=True)
            for path, before in snapshots.items():
                dest = backup / path.relative_to(root)
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(before)
            credits = bank / 'STEINWAY-D-CREDITS.md'
            snapshots[credits] = credits.read_bytes() if credits.exists() else None
            writes = {manifest_path: (json.dumps(manifest, indent=2) + '\n').encode(),
                      piano_path: piano_path.read_text().replace(OLD_PRESET, NEW_PRESET).encode(),
                      help_path: help_path.read_text().replace('Splendid, Yamaha C5 or Steinway B', 'Steinway D (16 recorded layers), Yamaha C5 or Steinway B').encode(),
                      credits: CREDITS.encode()}
            for row in rows:
                os.replace(stage / row['file'], bank / row['file'])
            try:
                # Complete recordings and manifest precede the preset switch.
                for path in [credits, manifest_path, help_path, piano_path]:
                    temporary = stage / (path.name + '.ready')
                    temporary.write_bytes(writes[path])
                    os.replace(temporary, path)
            except Exception:
                for path, before in snapshots.items():
                    if before is None:
                        path.unlink(missing_ok=True)
                    else:
                        path.write_bytes(before)
                raise
            print('Installed Acoustic grand: Steinway D,', len(rows), 'recordings, 16 layers. Yamaha C5 unchanged. Backup:', backup, flush=True)
    if args.build:
        subprocess.run(['npm', 'test'], cwd=root, check=True)
        subprocess.run(['npm', 'run', 'build:hostgator'], cwd=root, check=True)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        raise SystemExit('Acoustic grand replacement stopped: ' + str(error))
