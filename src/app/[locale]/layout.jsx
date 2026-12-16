import SiteDocument,{documentMetadata,viewport} from '../../components/SiteDocument.jsx';
import {SEO_LANGUAGES} from '../../lib/seo.js';
export const metadata=documentMetadata;export {viewport};
export const dynamicParams=false;
export function generateStaticParams(){return SEO_LANGUAGES.map(locale=>({locale}));}
export default async function Layout({children,params}){const {locale}=await params;return <SiteDocument locale={locale}>{children}</SiteDocument>;}
