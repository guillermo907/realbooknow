import {translate} from '../lib/i18n.js';
import {autumnLeavesGuidePath} from '../lib/seo.js';

export default function AutumnLeavesGuideLink({locale}){
 return <a className="tune-guide-link" href={autumnLeavesGuidePath} hrefLang="en">
  {translate('Autumn Leaves practice guide',locale)}
  {locale!=='en'&&' (EN)'}
 </a>;
}
