import StudioBoot from '../../../components/StudioBoot.jsx';
import {siteOrigin,basePath} from '../../../lib/seo.js';

// The HostGator renderer fills this shell from the public catalog on each request.
const title='JB_TITLE_TOKEN',description='JB_DESCRIPTION_TOKEN',url=siteOrigin+basePath+'/songs/JB_SLUG_TOKEN';
export const metadata={title,description,alternates:{canonical:url},openGraph:{title,description,url},twitter:{title,description}};
export default function SongTemplate(){
 return <StudioBoot><main className="public-overview"><article>
  <h1>JB_HEADING_TOKEN</h1>
  <p>JB_CONTEXT_TOKEN</p>
  <h2>Chord progression</h2>
  <p data-progression="">JB_CHART_TOKEN</p>
  <section>JB_SEO_HTML_TOKEN</section>
  <a href={basePath+'/charts/'}>Browse the chart library</a>
 </article></main></StudioBoot>;
}
