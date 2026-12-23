import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {SEO_LANGUAGES,seoCopy,seoMetadata,publicURL,languageAlternates,siteSchema,songSearchMetadata} from '../src/lib/seo.js';
test('public metadata is localized and declares reciprocal canonical language alternatives without private chart URLs',()=>{
 for(const about of [false,true])for(const locale of SEO_LANGUAGES){const metadata=seoMetadata(locale,about);assert.equal(metadata.alternates.canonical,publicURL(locale,about));assert.deepEqual(metadata.alternates.languages,languageAlternates(about));assert.equal(metadata.description,seoCopy[locale].description);assert.equal(metadata.openGraph.url,metadata.alternates.canonical);assert.ok(metadata.title.includes('JazzCoda'));assert.ok(metadata.robots.index);assert.ok(!metadata.alternates.canonical.includes('?'));const schema=siteSchema(locale,about);assert.equal(schema.inLanguage,locale);assert.ok(!schema.aggregateRating);assert.ok(!schema.offers);}
});
test('SEO supports a configured deployment subdirectory and rejects malformed origins',()=>{
 const script="import {publicURL,seoMetadata} from './src/lib/seo.js';console.log(JSON.stringify([publicURL('es',true),seoMetadata().openGraph.images[0].url]));";
 const r=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',env:{...process.env,NEXT_PUBLIC_SITE_URL:'https://music.example.test',NEXT_PUBLIC_BASE_PATH:'/jazzbook'}});assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),['https://music.example.test/jazzbook/es/about/','https://music.example.test/jazzbook/icons/jazzcoda-512.png']);
 for(const url of ['http://insecure.example','https://example.test/path','https://user:password@example.test','https://example.test/?q=1']){const bad=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',env:{...process.env,NEXT_PUBLIC_SITE_URL:url}});assert.notEqual(bad.status,0);}
});

test('published charts retain their URL and use the readable song name and key in search metadata',()=>{
 const metadata=songSearchMetadata({title:'Girl From Ipanema (DGM) 501, The',composer:'Jobim Antônio Carlos',
  style:'Bossa Nova',key:'Bb-',slug:'girl-from-ipanema-dgm-501-the--123'});
 assert.equal(metadata.title,'The Girl From Ipanema Chords & Backing Track · Alternate chart | JazzCoda');
 assert.match(metadata.description,/Jobim Antônio Carlos · B♭ minor · Bossa Nova/);
 assert.equal(metadata.url,'https://jazzcoda.com/songs/girl-from-ipanema-dgm-501-the--123');
 // A duplicate variant canonicalizes to the clean chart when one exists in
 // the catalog, and keeps its own URL when it is the only copy.
 const variant={title:'Autumn Leaves (DGM) 105',composer:'Kosma Joseph',style:'Medium Swing',key:'G-',slug:'autumn-leaves-dgm-105--374fd06f743ffe4b'};
 assert.equal(songSearchMetadata(variant,[{slug:'autumn-leaves'}]).url,'https://jazzcoda.com/songs/autumn-leaves');
 assert.equal(songSearchMetadata(variant,[]).url,'https://jazzcoda.com/songs/autumn-leaves-dgm-105--374fd06f743ffe4b');
 const hashOnly={...variant,title:'Lately',slug:'lately--263ba551a993ff59'};
 assert.equal(songSearchMetadata(hashOnly,[{slug:'lately'}]).url,'https://jazzcoda.com/songs/lately');
 assert.equal(songSearchMetadata(hashOnly,[{slug:'other'}]).url,'https://jazzcoda.com/songs/lately--263ba551a993ff59');
});

test('client language changes preserve descriptive metadata and update the canonical instead of leaving the previous language behind',async()=>{
 const {updateDocumentSEO}=await import('../src/lib/seo.js');const elements=new Map(),document={title:'JazzCoda',querySelector:selector=>{if(!elements.has(selector))elements.set(selector,{setAttribute(key,value){this[key]=value;}});return elements.get(selector);}};
 updateDocumentSEO(document,'es');assert.equal(document.title,seoCopy.es.title);assert.equal(elements.get('link[rel="canonical"]').href,publicURL('es'));assert.equal(elements.get('meta[name="description"]').content,seoCopy.es.description);assert.equal(JSON.parse(elements.get('#jazzbook-site-schema').textContent).inLanguage,'es');
 updateDocumentSEO(document,'fr','Practice Lab');assert.match(document.title,/Practice Lab/);assert.equal(elements.get('link[rel="canonical"]').href,publicURL('fr'));assert.equal(elements.get('meta[property="og:url"]').content,publicURL('fr'));
});
