import {membershipPath} from '../lib/membership.js';
import {translate} from '../lib/i18n.js';
import React from 'react';
import AutumnLeavesGuideLink from './AutumnLeavesGuideLink.jsx';
import {chartImportCopy, chartImportPath} from '../lib/chart-import-guide.js';
import ChartDirectoryLink from './ChartDirectoryLink.jsx';
import {legalCopy,legalPath} from '../lib/legal.js';
import {pricingCopy,pricingPath} from '../lib/pricing.js';
import {seoCopy,SEO_LANGUAGES,publicPath,siteSchema} from '../lib/seo.js';
export default function PublicOverview({locale='en',about=false}){
 const c=seoCopy[locale];
 return <main className="public-overview" id="jazzbook-information"><header><a className="public-brand" href={publicPath(locale)}>JazzCoda</a><nav aria-label={c.language}>{SEO_LANGUAGES.map(code=><a key={code} href={publicPath(code,about)} hrefLang={code} lang={code} aria-current={code===locale?'page':undefined}>{seoCopy[code].name}</a>)}</nav></header><article><h1>{c.heading}</h1><p className="public-lead">{c.intro}</p><p>{chartImportCopy[locale].summary}</p><div className="public-actions">{about?<a className="button primary" href={publicPath(locale)}>{c.open}</a>:<p role="status" aria-busy="true">{c.loading}</p>}<a href={publicPath(locale,true)}>{c.about}</a><ChartDirectoryLink locale={locale}/><a href={chartImportPath(locale)}>{chartImportCopy[locale].link}</a><a href={membershipPath('plans',locale)}>{translate('Plans',locale)}</a><a href={pricingPath(locale==='es'?'es':'en')}>{(pricingCopy[locale]||pricingCopy.en).nav}</a><AutumnLeavesGuideLink locale={locale}/></div><div className="public-features">{c.features.map(([title,text])=><section key={title}><h2>{title}</h2><p>{text}</p></section>)}</div>{about&&<><section><h2>{c.guideTitle}</h2><p>{c.guide}</p></section><section><h2>{c.limitsTitle}</h2><p>{c.limits}</p><p>{c.limitsWhy}</p><a className="button secondary" href={membershipPath('plans',locale)}>{translate('Compare plans',locale)}</a></section><section><h2>{c.compatTitle}</h2><p>{c.compat}</p></section></>}<footer><p>{c.contact}</p><a href={pricingPath(locale==='es'?'es':'en')}>{(pricingCopy[locale]||pricingCopy.en).nav}</a> · <a href={legalPath(locale)}>{(legalCopy[locale]||legalCopy.en).title}</a> · <a href={publicPath(locale)}>{c.back}</a></footer></article>{about&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(siteSchema(locale,true)).replace(/</g,'\\u003c')}}/>}</main>;
}
