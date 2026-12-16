import PublicOverview from '../../components/PublicOverview.jsx';
import StudioBoot from '../../components/StudioBoot.jsx';
import {seoMetadata} from '../../lib/seo.js';
export async function generateMetadata({params}){return seoMetadata((await params).locale,false);}
export default async function Page({params}){const {locale}=await params;return <StudioBoot locale={locale}><PublicOverview locale={locale}/></StudioBoot>;}
