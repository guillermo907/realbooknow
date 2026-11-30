import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location('upright_builder', Path(__file__).resolve().parents[1] / 'scripts/expand-upright.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class UprightBuilderTests(unittest.TestCase):
    def test_original_mapping_covers_every_playable_note_and_velocity(self):
        fixture = Path(__file__).parent / 'fixtures/smolken-pizz.sfz'
        original = builder.regions_from_sfz(fixture.read_text())
        rows = builder.nearest_pitch_zones(original)
        self.assertEqual(len(rows), 123)
        self.assertEqual({r['path'] for r in original}, {r['path'] for r in rows})
        for midi in range(28, 56):
            for velocity in range(1, 128):
                choices = [r for r in rows if r['low'] <= midi <= r['high'] and r['velLow'] <= velocity <= r['velHigh']]
                self.assertTrue(choices, (midi, velocity))
                self.assertLessEqual(min(abs(r['root'] - midi) for r in choices), 2)
        for row in rows:
            if row['root'] in [27, 34] and row['velocity'] == 98:
                self.assertEqual(row['velHigh'], 127)

    def test_group_ranges_and_real_takes_are_preserved(self):
        rows = builder.regions_from_sfz('''
        <control> default_path=pizz/
        <global> ampeg_release=0.1
        <group> lokey=28 hikey=33 pitch_keycenter=C1 lovel=1 hivel=45
        <region> sample=soft one.wav
        <region> sample=soft two.wav
        <group> lokey=28 hikey=33 pitch_keycenter=36 lovel=46 hivel=90
        <region> sample=medium.wav volume=-3
        <group> key=5
        <region> sample=noise.wav
        ''')
        self.assertEqual(len(rows), 3)
        self.assertEqual(rows[0]['path'], 'pizz/soft one.wav')
        self.assertEqual(rows[0]['root'], 24)
        self.assertEqual([r['rr'] for r in rows[:2]], [0, 1])
        self.assertEqual(rows[2]['velLow'], 46)
        self.assertAlmostEqual(rows[2]['gain'], 10 ** (-3 / 20))

    def test_unsupported_or_unsafe_mapping_stops(self):
        for text in ['#include "unknown.sfz"', '<region> key=36 sample=../outside.wav',
                     '<region> key=36 sample=x.wav offset=100',
                     '<region> key=36 sample=x.wav sw_last=20']:
            with self.subTest(text=text), self.assertRaises(ValueError):
                builder.regions_from_sfz(text)

    def test_download_failure_never_changes_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            bank = root / 'public/audio/studio-v1'
            bank.mkdir(parents=True)
            before = b'{"instruments":{"bass":[]}}'
            (bank / 'manifest.json').write_bytes(before)
            with patch.object(builder, '__file__', str(root / 'scripts/expand-upright.py')), patch('sys.argv', ['expand-upright.py']), patch.object(builder, 'fetch', side_effect=OSError('offline')):
                with self.assertRaises(OSError):
                    builder.main()
            self.assertEqual((bank / 'manifest.json').read_bytes(), before)
            self.assertEqual(list(bank.iterdir()), [bank / 'manifest.json'])

    def test_blob_hash_matches_git_encoding(self):
        self.assertEqual(builder.blob_sha(b'test\n'), '9daeafb9864cf43055ae93beb0afd6c7d144bfa4')


if __name__ == '__main__':
    unittest.main()
