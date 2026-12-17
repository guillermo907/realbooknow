import "../styles/main.scss";
import {siteSchema} from '../lib/seo.js';
import {INSTALL_BACKGROUND,appleStartupImages} from '../lib/install-assets.js';
const base=process.env.NEXT_PUBLIC_BASE_PATH||'';
export const documentMetadata = {
 ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?{verification:{google:process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION}}:{}),
 title:'JazzCoda',description:'Independent chord charts and practice studio',applicationName:'JazzCoda',
 manifest:`${base}/manifest.webmanifest`,
 icons:{icon:[{url:`${base}/favicon.svg?v=jazzcoda-1`,type:'image/svg+xml'},{url:`${base}/favicon.ico?v=jazzcoda-1`,sizes:'16x16 32x32 48x48'}],apple:[{url:`${base}/apple-touch-icon.png?v=jazzcoda-1`,sizes:'180x180',type:'image/png'}]},
 appleWebApp:{capable:true,title:'JazzCoda',statusBarStyle:'black',startupImage:appleStartupImages(base)}
};
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:INSTALL_BACKGROUND};
export default function SiteDocument({children,locale='en'}) {return <html lang={locale}><body><script id="jazzbook-site-schema" type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(siteSchema(locale)).replace(/</g,'\\u003c')}}/>{children}</body></html>;}
