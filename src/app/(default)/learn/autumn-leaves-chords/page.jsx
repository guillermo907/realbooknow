import {autumnLeavesGuidePath,basePath,publicPath,siteOrigin} from '../../../../lib/seo.js';

const title='Autumn Leaves in G Minor: Chords and Practice Guide | JazzCoda';
const description='Learn the opening eight bars of Autumn Leaves in G minor, hear how its major and minor ii–V–I progressions resolve, and practice with the interactive chart.';
const url=siteOrigin+autumnLeavesGuidePath;
const chart=basePath+'/songs/autumn-leaves';
const opening=['Cm7','F7','B♭maj7','E♭maj7','Am7♭5','D7♭13','Gm6','Gm6'];

export const metadata={
 title,
 description,
 alternates:{canonical:url},
 openGraph:{type:'article',siteName:'JazzCoda',title,description,url,locale:'en_US'},
 twitter:{card:'summary',title,description}
};

export default function AutumnLeavesGuide(){
 return <main className="public-overview tune-guide">
  <header>
   <a className="public-brand" href={publicPath()}>JazzCoda</a>
   <a href={publicPath('en',true)}>About JazzCoda</a>
  </header>
  <article>
   <h1>Autumn Leaves chords in G minor</h1>
   <p className="public-lead">The opening of Joseph Kosma’s “Autumn Leaves” moves through B♭ major before settling in G minor. Here are the first eight bars from the JazzCoda chart, with one chord per bar.</p>
   <ol className="tune-guide-chords" aria-label="Opening chord progression by bar">
    {opening.map((chord,index)=><li key={index}><span>Bar {index+1}</span><strong>{chord}</strong></li>)}
   </ol>
   <div className="public-actions">
    <a className="button primary" href={chart}>Open the full Autumn Leaves chord chart</a>
   </div>
   <section>
    <h2>Where the chords resolve</h2>
    <p><strong>Cm7 → F7 → B♭maj7</strong> is a major ii–V–I. Let the E♭ you play over Cm7 and F7 fall to D on B♭maj7. The next chord, E♭maj7, is IV in B♭ major.</p>
    <p><strong>Am7♭5 → D7♭13 → Gm6</strong> is a minor ii–V–i. On D7♭13, play F♯ and let it rise to G. You can also hear C on D7 fall to B♭ on Gm6. The sixth of Gm6 is E natural.</p>
   </section>
   <section>
    <h2>Practice the changes with a backing track</h2>
    <ol className="tune-guide-steps">
     <li>Open the chart, set a comfortable tempo, and play a root on beat one of each bar.</li>
     <li>Loop bars 5–8 and play F♯ over D7♭13, then G over Gm6. Once you can hear that resolution, try C down to B♭.</li>
     <li>Play the full form with the band. If your group plays the tune in a different key, transpose the chart to match.</li>
    </ol>
   </section>
   <footer>Keep practicing with <a href={basePath+'/songs/blue-bossa'}>Blue Bossa</a> or <a href={basePath+'/songs/all-the-things-you-are'}>All The Things You Are</a>.</footer>
  </article>
 </main>;
}
