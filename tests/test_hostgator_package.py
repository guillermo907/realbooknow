"""Validate the generated deployment archive, including recorded-audio access."""
import json
import hashlib
from pathlib import Path
import stat
import unittest
from zipfile import ZipFile


class HostGatorPackageTests(unittest.TestCase):
    def test_audio_packs_and_full_legal_notices_are_deployable(self):
        root = Path(__file__).resolve().parents[1]
        with ZipFile(root / 'release/jazzbook-hostgator-web.zip') as archive:
            for name in ['legal/index.html', 'legal/JAZZBOOK-LICENSE.txt', 'legal/PolyForm-Noncommercial-1.0.0.txt', 'legal/third-party-notices.txt', 'legal/dependency-inventory.json']:
                self.assertIn(name, archive.namelist())
            self.assertEqual(archive.read('legal/JAZZBOOK-LICENSE.txt'), (root / 'LICENSE').read_bytes())
            for language in ['en', 'es', 'fr', 'de']:
                self.assertIn(language + '/legal/index.html', archive.namelist())
            for bank in ['studio-v1', 'studio-v2']:
                prefix = 'audio/' + bank + '/'
                manifest = json.loads(archive.read(prefix + 'manifest.json'))
                for regions in manifest['instruments'].values():
                    for row in regions:
                        self.assertIn(prefix + row['pack']['file'], archive.namelist())
                first = next(iter(manifest['instruments'].values()))[0]['pack']
                self.assertEqual(hashlib.sha256(archive.read(prefix + first['file'])).hexdigest(), first['sha256'])
            self.assertIn(b'AddCharset UTF-8 .txt .md .json', archive.read('.htaccess'))
        with ZipFile(root / 'release/jazzbook-hostgator-setup.zip') as archive:
            for name in ['LICENSE', 'NOTICE', 'THIRD_PARTY_NOTICES.md', 'docs/licensing-and-release.md', 'docs/audio-loading.md']:
                self.assertIn(name, archive.namelist())

    def test_public_search_assets_and_error_status_configuration_are_packaged(self):
        root = Path(__file__).resolve().parents[1]
        with ZipFile(root / 'release/jazzbook-hostgator-web.zip') as archive:
            for name in ['robots.txt', 'sitemap.xml', '404.html', 'about/index.html']:
                self.assertIn(name, archive.namelist())
            for language in ['en', 'es', 'fr', 'de']:
                self.assertIn(language + '/about/index.html', archive.namelist())
            self.assertIn(b'ErrorDocument 404 /404.html', archive.read('.htaccess'))
            self.assertIn(b'X-Robots-Tag: noindex, nofollow', archive.read('api/index.php'))
        with ZipFile(root / 'release/jazzbook-hostgator-setup.zip') as archive:
            self.assertIn('docs/seo-and-indexing.md', archive.namelist())

    def test_harmony_registry_and_handover_docs_are_packaged(self):
        root = Path(__file__).resolve().parents[1]
        with ZipFile(root / 'release/jazzbook-hostgator-web.zip') as archive:
            registry = json.loads(archive.read('harmony-insights-sources.json'))
            self.assertEqual(registry['version'], 1)
            self.assertTrue(any(r['id'] == 'H14' for r in registry['rules']))
        with ZipFile(root / 'release/jazzbook-hostgator-setup.zip') as archive:
            self.assertIn('docs/harmony-insights.md', archive.namelist())
            self.assertIn('docs/harmony-insights-validation.md', archive.namelist())

    def test_user_management_schema_and_private_retention_job_are_packaged(self):
        root = Path(__file__).resolve().parents[1]
        with ZipFile(root / 'release/jazzbook-hostgator-web.zip') as archive:
            for name in ['api/users.php', 'api/usage.php', 'api/subscriptions.php', 'api/plan-catalog.php', 'api/billing.php']:
                self.assertIn(name, archive.namelist())
            self.assertEqual(json.loads(archive.read('deployment.json'))['schema'], 7)
            self.assertIn('plans/index.html', archive.namelist())
            self.assertIn('billing/index.html', archive.namelist())
            self.assertNotIn('server/private/prune-usage.php', archive.namelist())
        with ZipFile(root / 'release/jazzbook-hostgator-setup.zip') as archive:
            for name in ['server/sql/003_users_usage.sql', 'server/sql/004_insight_allowances.sql', 'server/sql/005_billing.sql', 'server/sql/007_lifetime_core.sql', 'server/private/prune-usage.php', 'docs/users-and-usage.md', 'docs/billing.md']:
                self.assertIn(name, archive.namelist())

    def test_language_entry_points_are_real_static_pages(self):
        path = Path(__file__).resolve().parents[1] / 'release/jazzbook-hostgator-web.zip'
        with ZipFile(path) as archive:
            for language in ['en', 'es', 'fr', 'de']:
                self.assertIn(language + '/index.html', archive.namelist())
                self.assertIn(('lang="'+language+'"').encode(), archive.read(language + '/index.html'))
                self.assertIn(b'rel="canonical"', archive.read(language + '/index.html'))

    def test_api_includes_its_master_administrator_dependency(self):
        path = Path(__file__).resolve().parents[1] / 'release/jazzbook-hostgator-web.zip'
        with ZipFile(path) as archive:
            self.assertIn('api/master-admin.php', archive.namelist())
            self.assertIn(b"require_once __DIR__.'/master-admin.php'", archive.read('api/bootstrap.php'))
            self.assertNotIn('api/config.php', archive.namelist())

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
