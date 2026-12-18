import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import * as legal from '../src/lib/legal.js';
import * as i18n from '../src/lib/i18n.js';
import * as seo from '../src/lib/seo.js';
const require=createRequire(import.meta.url),babel=require('next/dist/compiled/babel/bundle');
function render(locale,compact=false){
 const source=readFileSync('src/components/LegalCenter.jsx','utf8'),module={exports:{}};
 const code=babel.core().transformSync(source,{babelrc:false,configFile:false,presets:[[babel.presetEnv(),{targets:{node:'current'},modules:'commonjs'}],[babel.presetReact(),{runtime:'classic'}]]}).code;
 vm.runInNewContext(code,{module,exports:module.exports,require:name=>name==='react'?React:name.endsWith('/legal.js')?legal:name.endsWith('/seo.js')?seo:name.endsWith('/i18n.js')?i18n:{__esModule:true,default:()=>null}});
 return renderToStaticMarkup(React.createElement(module.exports.default,{locale,compact}));
}
test('licensing center preserves attribution and separates code rights, hosted access and third-party terms',()=>{
 const html=render('en');
 for(const text of ['Guillermo López','guillermolopezdev@gmail.com','PolyForm Noncommercial','not an OSI open-source license','third-party','Zapopan, Jalisco, México','Paddle','14 days','No royalty on your original music'])assert.ok(html.includes(text),text);
 assert.equal((html.match(/<h1>/g)||[]).length,1);assert.doesNotMatch(render('es',true),/<h1>/);
 for(const locale of seo.SEO_LANGUAGES){const meta=legal.legalMetadata(locale);assert.equal(Object.keys(meta.alternates.languages).length,seo.SEO_LANGUAGES.length+1);assert.ok(render(locale).includes((legal.legalCopy[locale]||legal.legalCopy.en).title.replaceAll('&','&amp;')));}
});
test('shipped legal text keeps the exact standard license and every credit download exists',()=>{
 const license=readFileSync('LICENSE','utf8'),standard=readFileSync('public/legal/PolyForm-Noncommercial-1.0.0.txt','utf8');assert.ok(license.endsWith(standard));assert.equal(license,readFileSync('public/legal/JAZZBOOK-LICENSE.txt','utf8'));
 for(const row of legal.recordingCredits)if(row[4].startsWith('/'))assert.ok(existsSync('public'+row[4]));
 const notices=readFileSync('public/legal/third-party-notices.txt','utf8');for(const text of ['Andrés Villalta','Greg Sullivan','Alexander Holm','Google LLC','next','react'])assert.ok(notices.includes(text));
});
