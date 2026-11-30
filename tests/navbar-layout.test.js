import test from 'node:test';import assert from 'node:assert/strict';import {navbarLayout} from '../src/lib/navbar-layout.js';
const widths={full:1090,'no-logo':910,'toggle-icon':830,icons:530,compact:430};
test('navbar keeps the richest layout that fits and removes details in the requested order',()=>{assert.equal(navbarLayout(1200,widths),'full');assert.equal(navbarLayout(1090,widths),'full');assert.equal(navbarLayout(1089,widths),'no-logo');assert.equal(navbarLayout(909,widths),'toggle-icon');assert.equal(navbarLayout(830,widths),'toggle-icon');assert.equal(navbarLayout(829,widths),'icons');assert.equal(navbarLayout(529,widths),'compact');});
test('navbar restores labels and logo when growing, and adapts to different account widths',()=>{assert.deepEqual([480,700,1000,1400].map(n=>navbarLayout(n,widths)),['compact','icons','no-logo','full']);assert.equal(navbarLayout(1000,{...widths,full:980}),'full');});

test('narrowing hides only the master label before other panel labels; widening restores it',()=>{assert.deepEqual([920,900,840,820,900,920].map(width=>navbarLayout(width,widths)),['no-logo','toggle-icon','toggle-icon','icons','toggle-icon','no-logo']);});
