import "../styles/main.scss";
import {INSTALL_BACKGROUND,appleStartupImages} from '../lib/install-assets.js';
const base=process.env.NEXT_PUBLIC_BASE_PATH||'';
export const metadata = {
 title:'Jazzbook',description:'Independent chord charts and practice studio',applicationName:'Jazzbook',
 manifest:`${base}/manifest.webmanifest`,
 icons:{icon:[{url:`${base}/favicon.svg?v=jazzbook-1`,type:'image/svg+xml'},{url:`${base}/favicon.ico?v=jazzbook-1`,sizes:'16x16 32x32 48x48'}],apple:[{url:`${base}/apple-touch-icon.png?v=jazzbook-1`,sizes:'180x180',type:'image/png'}]},
 appleWebApp:{capable:true,title:'Jazzbook',statusBarStyle:'black',startupImage:appleStartupImages(base)}
};
export const viewport={width:'device-width',initialScale:1,themeColor:INSTALL_BACKGROUND};
export default function Layout({children}) {return <html lang="en"><body>{children}</body></html>;}
