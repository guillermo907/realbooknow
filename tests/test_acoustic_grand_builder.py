import hashlib
import importlib.util
from pathlib import Path
import tempfile
import unittest


spec = importlib.util.spec_from_file_location('grand_builder', Path(__file__).resolve().parents[1] / 'scripts/replace-acoustic-grand.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


def original_names():
    pitches = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    return ['original/' + pitches[root % 12] + str(root // 12 - 1) + 'v' + str(layer) + '.wav'
            for root in range(36, 97, 3) for layer in range(1, 17)]


class AcousticGrandBuilderTests(unittest.TestCase):
    def test_complete_real_layers_and_all_velocities(self):
        rows = builder.sample_members(original_names() + ['original/rel1.wav', '__MACOSX/._C2v1.wav'])
        self.assertEqual(len(rows), 336)
        for midi in range(36, 97):
            root = min({r['root'] for r in rows}, key=lambda r: abs(r - midi))
            self.assertLessEqual(abs(root - midi), 1)
            for velocity in range(1, 128):
                choices = [r for r in rows if r['root'] == root and r['velLow'] <= velocity <= r['velHigh']]
                self.assertEqual(len(choices), 1)

    def test_missing_and_duplicate_originals_are_rejected(self):
        names = original_names()
        for case in [names[1:], names + [names[0]]]:
            with self.assertRaises(ValueError):
                builder.sample_members(case)

    def test_archive_must_match_published_hash_and_size(self):
        raw = b'original audio archive'
        expected = {'name': builder.ARCHIVE, 'size': len(raw), 'sha1': hashlib.sha1(raw).hexdigest()}
        xml = '<files><file name="' + builder.ARCHIVE + '"><size>' + str(len(raw)) + '</size><sha1>' + expected['sha1'] + '</sha1></file></files>'
        self.assertEqual(builder.archive_spec(xml), expected)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'source.zip'
            path.write_bytes(raw)
            builder.verify_archive(path, expected)
            path.write_bytes(b'x' * len(raw))
            with self.assertRaises(ValueError):
                builder.verify_archive(path, expected)

    def test_no_new_preset_reuses_yamaha(self):
        self.assertIn("sample:'grandSteinwayD'", builder.NEW_PRESET)
        self.assertNotIn('grandYamaha', builder.NEW_PRESET)


if __name__ == '__main__':
    unittest.main()
