import {siteOrigin,basePath} from '../lib/seo.js';
export const dynamic='force-static';
export default function robots(){return {rules:{userAgent:'*',allow:'/'},sitemap:siteOrigin+basePath+'/sitemap.xml'};}
