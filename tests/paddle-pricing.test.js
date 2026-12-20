import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pricingPlans,pricingCopy,pricingPath,pricingMetadata} from '../src/lib/pricing.js';

// Guards the Paddle domain-review surface: public prices, merchant-of-record
// wording and disabled checkout until real Paddle products exist.
test('public pricing matches the launch catalogue Guillermo approved',()=>{
 assert.deepEqual(pricingPlans.filter(p=>p.id!=='lifetime_core').map(p=>[p.id,p.monthly,p.yearly]),
  [['free',0,0],['pro',6.99,49],['unlimited',9.99,79]]);
 assert.equal(pricingPlans.find(p=>p.id==='lifetime_core').oneTime,149);
 assert.match(pricingCopy.en.lifetime,/Future new features require/);
 assert.match(pricingCopy.es.lifetime,/funciones nuevas requieren/);
 assert.match(pricingCopy.en.morNote,/Paddle, our merchant of record/);
 assert.match(pricingCopy.en.taxNote,/Taxes may apply/);
 assert.match(pricingCopy.es.morNote,/merchant of record/);
 assert.equal(pricingPath('en'),'/pricing/');
 assert.equal(pricingPath('es'),'/es/pricing/');
 assert.ok(pricingMetadata('es').alternates.languages.en.endsWith('/pricing/'));
});
test('pricing page ships no invented Paddle price IDs and checkout is disabled',()=>{
 const page=readFileSync('src/components/PricingPage.jsx','utf8');
 assert.doesNotMatch(page,/pri_[a-z0-9]/i);
 assert.match(page,/disabled/);
 assert.match(page,/legal-public-refunds/);
 const legal=readFileSync('src/components/LegalCenter.jsx','utf8');
 assert.doesNotMatch(legal,/Stripe/);
 assert.match(legal,/Guillermo López García, Zapopan, Jalisco, México/);
 assert.match(legal,/14 days of your first paid subscription/);
});
test('pricing page is reachable from public navigation, not only the sitemap',()=>{
 // Paddle domain review requires pricing clearly available across the domain.
 const overview=readFileSync('src/components/PublicOverview.jsx','utf8');
 assert.match(overview,/pricingPath\(locale==='es'\?'es':'en'\)/);
 assert.equal(pricingCopy.en.nav,'Pricing');
 assert.equal(pricingCopy.es.nav,'Precios');
});
