"""Group unchanged recordings into bounded, content-addressed HTTP downloads."""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).resolve().parents[1]
LIMIT = 2 * 1024 * 1024

def build_bank(path):
    manifest_path = path / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    packs = path / 'packs'
    packs.mkdir(exist_ok=True)
    seen, chunk, entries, generated = set(), bytearray(), [], set()
    count = 0

    def flush():
        nonlocal chunk, entries, count
        if not entries:
            return
        digest = hashlib.sha256(chunk).hexdigest()
        filename = 'packs/' + digest[:24] + '.bin'
        target = path / filename
        if not target.exists() or target.read_bytes() != chunk:
            target.write_bytes(chunk)
        generated.add(target.name)
        for region, offset, length in entries:
            region['pack'] = {'file': filename, 'offset': offset, 'bytes': length,
                              'total': len(chunk), 'sha256': digest}
        count += 1
        chunk, entries = bytearray(), []

    # Manifest order keeps each instrument's recordings together. Shared files
    # get the same descriptor instead of a second copy in another pack.
    descriptors = {}
    for regions in manifest['instruments'].values():
        flush()
        for region in regions:
            name = region['file']
            if name in seen:
                continue
            seen.add(name)
            data = (path / name).read_bytes()
            if region.get('bytes', len(data)) != len(data):
                raise ValueError('Incomplete recording: ' + name)
            if region.get('sha256') and hashlib.sha256(data).hexdigest() != region['sha256']:
                raise ValueError('Checksum mismatch: ' + name)
            if chunk and len(chunk) + len(data) > LIMIT:
                flush()
            entries.append((region, len(chunk), len(data)))
            chunk.extend(data)
        flush()
    for regions in manifest['instruments'].values():
        for region in regions:
            if region.get('pack'):
                descriptors.setdefault(region['file'], region['pack'])
    for regions in manifest['instruments'].values():
        for region in regions:
            region['pack'] = descriptors[region['file']]
    manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
    for old in packs.glob('*.bin'):
        if old.name not in generated:
            old.unlink()
    print(f'{path.name}: {len(seen)} recordings in {count} bounded downloads')

if __name__ == '__main__':
    for bank in ('studio-v1', 'studio-v2'):
        build_bank(ROOT / 'public/audio' / bank)
