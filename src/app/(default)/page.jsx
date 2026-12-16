import PublicOverview from '../../components/PublicOverview.jsx';
import StudioBoot from '../../components/StudioBoot.jsx';
import {seoMetadata} from '../../lib/seo.js';
export const metadata=seoMetadata('en',false);
export default function Page(){return <StudioBoot><PublicOverview locale="en"/></StudioBoot>;}
