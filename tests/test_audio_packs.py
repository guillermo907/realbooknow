"""Verify the actual generated packs preserve every recording and remain bounded."""
import hashlib
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

class AudioPacksTests(unittest.TestCase):
    def test_all_pack_slices_are_identical_to_their_original_recordings(self):
        for bank in ['studio-v1', 'studio-v2']:
            folder = ROOT / 'public/audio' / bank
            manifest = json.loads((folder / 'manifest.json').read_text())
            packs = {}
            for rows in manifest['instruments'].values():
                for row in rows:
                    p = row['pack']
                    if p['file'] not in packs:
                        raw = (folder / p['file']).read_bytes()
                        self.assertLessEqual(len(raw), 2 * 1024 * 1024)
                        self.assertEqual(len(raw), p['total'])
                        self.assertEqual(hashlib.sha256(raw).hexdigest(), p['sha256'])
                        packs[p['file']] = raw
                    raw = packs[p['file']][p['offset']:p['offset'] + p['bytes']]
                    self.assertEqual(raw, (folder / row['file']).read_bytes())
                    self.assertEqual(len(raw), row['bytes'])
                    self.assertEqual(hashlib.sha256(raw).hexdigest(), row['sha256'])

if __name__ == '__main__':
    unittest.main()
