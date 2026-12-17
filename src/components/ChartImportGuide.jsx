import ChartDirectoryLink from './ChartDirectoryLink.jsx';
import {chartImportCopy, chartImportPath} from '../lib/chart-import-guide.js';
import {communityCopy} from '../lib/legal.js';
import {publicPath, seoCopy, SEO_LANGUAGES} from '../lib/seo.js';

export default function ChartImportGuide({locale}) {
 const copy = chartImportCopy[locale];
 const seo = seoCopy[locale];
 return <main className="public-overview">
  <header>
   <a className="public-brand" href={publicPath(locale)}>JazzCoda</a>
   <nav aria-label={seo.language}>
    {SEO_LANGUAGES.map(code => <a key={code} href={chartImportPath(code)} hrefLang={code}
     aria-current={locale === code ? 'page' : undefined}>{seoCopy[code].name}</a>)}
   </nav>
  </header>
  <article>
   <h1>{copy.title}</h1>
   <p className="public-lead">{copy.summary}</p>
   <a className="button primary" href={publicPath(locale)}>{seo.open}</a>
   <section>
    <h2>{copy.how}</h2>
    <ol className="tune-guide-steps">{copy.steps.map(step => <li key={step}>{step}</li>)}</ol>
   </section>
   <section>
    <h2>{copy.formats}</h2>
    <p>{copy.details}</p>
    <p>{copy.storage}</p>
    <p className="small-copy">{communityCopy[locale].independent}</p>
   </section>
   <footer className="public-actions">
    <a href={publicPath(locale, true)}>{seo.about}</a>
    <ChartDirectoryLink locale={locale}/>
   </footer>
  </article>
 </main>;
}
