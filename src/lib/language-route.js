import {LANGUAGES} from './i18n.js';

const configuredBase=process.env.NEXT_PUBLIC_BASE_PATH||'';
export function languageFromPath(pathname,base=configuredBase){
 if(typeof pathname!=='string'||(base&&!pathname.startsWith(base+'/')))return null;
 const match=/^\/([a-z]{2})\/?$/.exec(pathname.slice(base.length));
 return match&&LANGUAGES.includes(match[1])?match[1]:null;
}

export function languageURL(href,language,base=configuredBase){
 if(!LANGUAGES.includes(language)&&!['auto','site'].includes(language))throw Error('Unsupported language.');
 const url=new URL(href),root=base+'/';
 // Only language entry points and the app root are rewritten. Never reinterpret
 // an API, asset, or an unrelated path as a language route.
 if(url.pathname!==root&&url.pathname!==base&&!languageFromPath(url.pathname,base))return url.href;
 url.pathname=LANGUAGES.includes(language)?root+language+'/':root;
 return url.href;
}
