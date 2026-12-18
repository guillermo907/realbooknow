import seed from '../../public/data/global-songs.json' with {type:'json'};
import slugs from '../../public/data/song-slugs.json' with {type:'json'};
import site from '../../public/data/site.json' with {type:'json'};
import {SEO_LANGUAGES,publicURL,languageAlternates} from '../lib/seo.js';
import {legalPath,legalMetadata} from '../lib/legal.js';
import {autumnLeavesGuidePath,siteOrigin,basePath} from '../lib/seo.js';
import {chartImportAlternates,chartImportPath} from '../lib/chart-import-guide.js';
import {membershipPath} from '../lib/membership.js';
import {pricingPath,pricingMetadata} from '../lib/pricing.js';
export const dynamic='force-static';
// Do not stamp a fabricated modification date on each build, or list private/
// query-string charts. Only stable, public canonical pages belong here.
export default function sitemap(){
 return [
  ...[false,true].flatMap(about=>SEO_LANGUAGES.map(locale=>({url:publicURL(locale,about),alternates:{languages:languageAlternates(about)}}))),
  ...SEO_LANGUAGES.map(locale=>({url:siteOrigin+legalPath(locale),alternates:{languages:legalMetadata(locale).alternates.languages}})),
  ...SEO_LANGUAGES.map(locale=>({url:siteOrigin+chartImportPath(locale),alternates:{languages:chartImportAlternates()}})),
  {url:siteOrigin+membershipPath('plans')},
  ...['en','es'].map(locale=>({url:siteOrigin+pricingPath(locale),alternates:{languages:pricingMetadata(locale).alternates.languages}})),
  {url:siteOrigin+autumnLeavesGuidePath},
  ...seed.songs.filter(s=>!site.hiddenCharts?.includes(s.id)).map(s=>({url:siteOrigin+basePath+'/songs/'+slugs[s.id]}))
 ];
}
