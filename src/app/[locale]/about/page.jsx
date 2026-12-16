import AboutJazzbook from '../../../components/AboutJazzbook.jsx';
import {seoMetadata} from '../../../lib/seo.js';
export async function generateMetadata({params}){return seoMetadata((await params).locale,true);}
export default async function Page({params}){const {locale}=await params;return <AboutJazzbook locale={locale}/>;}
