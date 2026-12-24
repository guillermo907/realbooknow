"""Fetch through PHP CGI without a browser, network, database, or login."""
import os, json, re, shutil, subprocess, tempfile, unittest
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET
from html import unescape

class SongPages(unittest.TestCase):
    def test_catalog(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            for path in ['sitemap.xml','404.html','song-template/index.html','data/site.json','data/song-slugs.json','data/song-seo.json']:
                (root/path).parent.mkdir(parents=True,exist_ok=True)
                shutil.copy('out/'+path, root/path)
            shutil.copy('server/song.php',root)
            shutil.copytree('server/api',root/'api',ignore=shutil.ignore_patterns('config*.php'))
            def fetch(path):
                env=dict(os.environ, REQUEST_METHOD='GET', REQUEST_URI=path, SCRIPT_FILENAME=str(root/'song.php'),
                         HOME=d, SCRIPT_NAME='/song.php', QUERY_STRING=urlsplit(path).query, REDIRECT_STATUS='1',JAZZBOOK_CONFIG='')
                result=subprocess.check_output(['php-cgi'],env=env).decode()
                return result.split('\r\n\r\n',1)
            def sitemap():
                _,raw=fetch('/sitemap.xml')
                entries=[x.text for x in ET.fromstring(raw).findall('{*}url/{*}loc')]
                self.assertEqual(len(entries),len(set(entries)))
                self.assertIn('https://jazzcoda.com/learn/autumn-leaves-chords/',entries)
                self.assertIn('https://jazzcoda.com/charts/',entries)
                songs=[x for x in entries if '/songs/' in x]
                # High-demand standards first, JazzCoda Lab originals last,
                # every song URL carries a lastmod.
                self.assertTrue(songs[0].endswith('/songs/blue-bossa'),songs[:3])
                self.assertTrue(songs[1].endswith('/songs/autumn-leaves'),songs[:3])
                self.assertTrue(songs[-1].endswith('/songs/the-long-way-home'),songs[-3:])
                self.assertTrue(all('/songs/'+slug not in ''.join(songs[:-9]) for slug in
                    ['copper-after-midnight','an-open-window','september-in-three']))
                lastmods=[x.text for x in ET.fromstring(raw).findall('{*}url/{*}lastmod')]
                self.assertEqual(len(lastmods),len(songs))
                self.assertTrue(all(re.fullmatch(r'\d{4}-\d{2}-\d{2}',x) for x in lastmods))
                return songs
            def crawl_directory():
                path='/charts/'
                charts=[]
                while path:
                    headers,body=fetch(path)
                    self.assertNotIn('Status:',headers)
                    self.assertIn('rel="canonical" href="https://jazzcoda.com'+path+'"',body)
                    charts.extend(re.findall('href="(/songs/[^"]+)"',body))
                    next_page=re.search('href="(/charts/[^"]+)">Next',body)
                    path=next_page[1] if next_page else None
                return charts
            data=json.loads(Path('public/data/global-songs.json').read_text())
            site=json.loads((root/'data/site.json').read_text())
            hidden=site.get('hiddenCharts',[])
            (root/'data/global-songs.json').write_text(json.dumps(data))
            before=sitemap()
            self.assertEqual(len(before),sum(s['id'] not in hidden for s in data['songs']))
            song=next(s for s in data['songs'] if s['title']=='Autumn Leaves')
            data['songs'].append(dict(song,id='duplicate',title='Autumn Leaves (DGM) 501'))
            (root/'data/global-songs.json').write_text(json.dumps(data))
            after=sitemap()
            # The duplicate variant stays live and in the directory, but is
            # excluded from the sitemap and canonicalizes to the clean chart.
            self.assertEqual(after,before)
            directory=crawl_directory()
            extra=[path for path in directory if path not in [urlsplit(url).path for url in after]]
            self.assertEqual(len(extra),1)
            self.assertRegex(extra[0],r'^/songs/autumn-leaves-dgm-501--[0-9a-f]+$')
            titles=set()
            for url in ['https://jazzcoda.com'+extra[0]]+[u for u in before if u.endswith(('/autumn-leaves','/blue-bossa','/copper-after-midnight'))]:
                headers,body=fetch(urlsplit(url).path)
                self.assertNotIn('Status:',headers)
                canonical='https://jazzcoda.com/songs/autumn-leaves' if urlsplit(url).path==extra[0] else url
                self.assertIn('rel="canonical" href="'+canonical+'"',body)
                self.assertIn('name="description" content="Practice ',body)
                self.assertRegex(body,r'<h1>[^<]+</h1>')
                self.assertRegex(body,r'<p data-progression="">[^<]+\|[^<]+</p>')
                self.assertIn('href="/charts/"',body)
                self.assertNotIn('_TOKEN',body)
                if url.endswith('/autumn-leaves'):
                    self.assertIn('<title>Autumn Leaves Chords &amp; Backing Track | JazzCoda</title>',body)
                    self.assertIn('G minor',body)
                    self.assertIn('harmonic analysis</h2>',body)
                    self.assertIn('Related charts</h2>',body)
                if url.endswith('/blue-bossa'):
                    self.assertIn('Kenny Dorham',body)
                    self.assertIn('16-bar',body)
                    self.assertIn('Play C Natural minor',body)
                if urlsplit(url).path==extra[0]:
                    self.assertIn('Autumn Leaves Chords &amp; Backing Track · Alternate chart',body)
                titles.add(unescape(re.search('<title>(.*?)</title>',body)[1]))
            self.assertEqual(len(titles),4)
            headers,body=fetch('/songs/copper-after-midnight/?harmonyInsights=true')
            self.assertNotIn('Status:',headers)
            self.assertIn('/songs/copper-after-midnight"',body)
            headers,_=fetch('/?song=copper&title=old&harmonyInsights=true')
            self.assertIn('Status: 301',headers)
            self.assertIn('Location: /songs/copper-after-midnight?harmonyInsights=true',headers)
            self.assertIn('Status: 404',fetch('/songs/missing')[0])
            self.assertIn('Status: 404',fetch('/charts/999/')[0])
            self.assertIn('Location: /charts/',fetch('/charts/1/')[0])
            site['hiddenCharts']=[*hidden,'duplicate']
            (root/'data/site.json').write_text(json.dumps(site))
            excluded=extra.pop()
            self.assertNotIn(excluded,crawl_directory())
            self.assertEqual(sitemap(),before)
            self.assertIn('Status: 404',fetch(excluded)[0])
            print('Public songs:',len(before),'plus one duplicate fixture verified')
if __name__=='__main__':unittest.main()
