"""Validate the generated deployment archive, including recorded-audio access."""
import json
from pathlib import Path
import stat
import unittest
from zipfile import ZipFile


class HostGatorPackageTests(unittest.TestCase):
    def test_public_archive_has_host_readable_permissions_and_complete_recordings(self):
        path = Path(__file__).resolve().parents[1] / 'release/jazzbook-hostgator-web.zip'
        with ZipFile(path) as archive:
            names = set(archive.namelist())
            for item in archive.infolist():
                mode = item.external_attr >> 16
                self.assertEqual(stat.S_IMODE(mode), 0o755 if item.is_dir() else 0o644, item.filename)
            for bank in ['studio-v1', 'studio-v2']:
                prefix = 'audio/' + bank + '/'
                self.assertIn(prefix, names)
                manifest = json.loads(archive.read(prefix + 'manifest.json'))
                for rows in manifest['instruments'].values():
                    for row in rows:
                        self.assertIn(prefix + row['file'], names)


if __name__ == '__main__':
    unittest.main()
