import '../styles/main.scss';
import {basePath} from '../lib/seo.js';
export const metadata={title:'Page not found — JazzCoda',robots:{index:false,follow:true}};
export default function NotFound(){return <html lang="en"><body><main className="public-overview"><h1>Page not found</h1><p>This JazzCoda page does not exist.</p><a className="button primary" href={basePath+'/'}>Open JazzCoda</a></main></body></html>;}
