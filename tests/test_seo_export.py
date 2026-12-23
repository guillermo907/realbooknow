"""Verify actual exported HTML, not just metadata configuration."""
from html.parser import HTMLParser
from pathlib import Path
import json
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'out'
ORIGIN = 'https://jazzcoda.com'
GUIDE = '/learn/autumn-leaves-chords/'

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(); self.lang=None; self.links=[]; self.anchors=[]; self.meta=[]; self.h1=0; self.text=[]; self.scripts=[]; self.script=None; self.feed(text)
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if tag=='html': self.lang=attrs.get('lang')
        if tag=='link': self.links.append(attrs)
        if tag=='a': self.anchors.append(attrs.get('href'))
        if tag=='meta': self.meta.append(attrs)
        if tag=='h1': self.h1+=1
        if tag=='script': self.script={'type':attrs.get('type'), 'text':''}
    def handle_endtag(self, tag):
        if tag=='script' and self.script is not None: self.scripts.append(self.script); self.script=None
    def handle_data(self, data):
        if self.script is not None: self.script['text']+=data
        else: self.text.append(data)

class SEOExportTests(unittest.TestCase):
    def test_public_pages_have_real_localized_content_and_metadata(self):
        for locale in ['en','es','fr','de','ja']:
            for about in [False, True]:
                stem=('' if locale=='en' else locale+'/')+('about/' if about else '')
                p=Page((OUT / stem / 'index.html').read_text())
                self.assertEqual(p.lang,locale); self.assertEqual(p.h1,1)
                self.assertGreater(len(' '.join(p.text)),200 if locale=='ja' else 500)
                self.assertEqual([x['href'] for x in p.links if x.get('rel')=='canonical'],[ORIGIN+'/'+stem])
                alternate={x['hreflang']:x['href'] for x in p.links if x.get('rel')=='alternate'}
                self.assertEqual(set(alternate),{'en','es','fr','de','ja','x-default'})
                self.assertEqual(alternate[locale],ORIGIN+'/'+stem)
                self.assertTrue(any(x.get('name')=='description' and len(x.get('content',''))>60 for x in p.meta))
                self.assertFalse(any('noindex' in x.get('content','') for x in p.meta if x.get('name')=='robots'))
                schemas=[json.loads(x['text']) for x in p.scripts if x['type']=='application/ld+json']
                self.assertTrue(any(x.get('@type')=='WebSite' and x['inLanguage']==locale for x in schemas))
                if about: self.assertTrue(any(x.get('@type')=='AboutPage' for x in schemas))
                self.assertFalse(any('aggregateRating' in x or 'offers' in x for x in schemas))
        for suffix in ['','about/']:
            p=Page((OUT / 'en' / suffix / 'index.html').read_text())
            self.assertEqual([x['href'] for x in p.links if x.get('rel')=='canonical'],[ORIGIN+'/'+suffix])

    def test_sitemap_lists_only_stable_public_canonicals_and_translations(self):
        root=ET.parse(OUT/'sitemap.xml').getroot()
        ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9','x':'http://www.w3.org/1999/xhtml'}
        slugs=json.loads((OUT/'data/song-slugs.json').read_text())
        seed=json.loads((OUT/'data/global-songs.json').read_text())['songs']
        hidden=json.loads((OUT/'data/site.json').read_text()).get('hiddenCharts',[])
        songs={ORIGIN+'/songs/'+slugs[s['id']] for s in seed if s['id'] not in hidden}
        urls=root.findall('s:url',ns); self.assertEqual(len(urls),24+len(songs))
        locations={u.find('s:loc',ns).text for u in urls}; self.assertEqual(len(locations),len(urls))
        self.assertIn(ORIGIN+GUIDE, locations)
        self.assertEqual(songs,{url for url in locations if '/songs/' in url})
        for u in urls:
            self.assertIsNone(u.find('s:lastmod',ns))
            loc=u.find('s:loc',ns).text; self.assertNotIn('?',loc); self.assertNotIn('/api/',loc)
            links=u.findall('x:link',ns); self.assertEqual(len(links),0 if loc in songs or loc in {ORIGIN+GUIDE, ORIGIN+'/plans/'} else 3 if loc in {ORIGIN+'/pricing/', ORIGIN+'/es/pricing/'} else 6)
            self.assertTrue(all(x.attrib['href'] in locations for x in links))
        robots=(OUT/'robots.txt').read_text(); self.assertIn('Allow: /',robots); self.assertIn(ORIGIN+'/sitemap.xml',robots); self.assertNotIn('Disallow: /_next',robots)

    def test_import_guides_are_discoverable_in_each_language(self):
        for locale in ['en', 'es', 'fr', 'de', 'ja']:
            prefix = '/' if locale == 'en' else '/' + locale + '/'
            guide = prefix + 'import-ireal-charts/'
            page = Page((OUT / (guide.lstrip('/') + 'index.html')).read_text())
            self.assertEqual(page.lang, locale)
            self.assertEqual(page.h1, 1)
            self.assertIn('irealb://', ''.join(page.text))
            self.assertIn('irealbook://', ''.join(page.text))
            self.assertIn(ORIGIN + guide, [a.get('href') for a in page.links if a.get('rel') == 'canonical'])
            for source in ['', 'about/']:
                overview = Page((OUT / (prefix.lstrip('/') + source + 'index.html')).read_text())
                self.assertIn(guide, overview.anchors)
            self.assertIn(guide, page.anchors)

    def test_autumn_leaves_guide_has_visible_chords_and_links(self):
        guide=Page((OUT / GUIDE.strip('/') / 'index.html').read_text())
        self.assertEqual(guide.lang, 'en')
        self.assertEqual(guide.h1, 1)
        self.assertEqual([x['href'] for x in guide.links if x.get('rel')=='canonical'], [ORIGIN+GUIDE])
        self.assertIn('/songs/autumn-leaves', guide.anchors)
        content=' '.join(guide.text)
        for item in ['Autumn Leaves chords in G minor', 'Cm7', 'B♭maj7', 'Am7♭5', 'D7♭13', 'Gm6', 'F♯']:
            self.assertIn(item, content)
        home=Page((OUT / 'index.html').read_text())
        about=Page((OUT / 'about/index.html').read_text())
        self.assertIn('/charts/', home.anchors)
        self.assertIn('/charts/', about.anchors)
        self.assertIn(GUIDE, home.anchors)
        self.assertIn(GUIDE, about.anchors)
        self.assertIn('https://www.youtube.com/watch?v=vHLi9p7VL3c', about.anchors)

    def test_error_page_is_distinct_and_noindex(self):
        p=Page((OUT/'404.html').read_text());self.assertTrue(any('noindex' in x.get('content','') for x in p.meta if x.get('name')=='robots'))
        self.assertIn('Page not found',' '.join(p.text));self.assertFalse(any(x.get('rel')=='canonical' for x in p.links))

    def test_legal_pages_are_static_and_do_not_claim_complete_privacy_compliance(self):
        for locale in ['en','es','fr','de','ja']:
            stem=('' if locale=='en' else locale+'/')+'legal/'
            p=Page((OUT/stem/'index.html').read_text())
            self.assertEqual(p.lang,locale);self.assertEqual(p.h1,1)
            text=' '.join(p.text)
            self.assertIn('Guillermo López',text);self.assertIn('guillermolopezdev@gmail.com',text)
            self.assertIn('PolyForm Noncommercial',text)
            self.assertEqual([x['href'] for x in p.links if x.get('rel')=='canonical'],[ORIGIN+'/'+stem])

if __name__=='__main__': unittest.main()
