import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const basePath=process.env.NEXT_PUBLIC_BASE_PATH||'';if(basePath&&!/^\/(?:[a-zA-Z0-9_-]+\/?)+$/.test(basePath))throw Error('Invalid NEXT_PUBLIC_BASE_PATH');if(basePath.endsWith('/'))throw Error('Base path must not end with /');
// HostGator routes public charts through song.php. In development the
// studio resolves the same slug from the address bar after loading the catalog.
const routing=process.env.NODE_ENV==='development'
 ? {async rewrites(){return [{source:'/songs/:slug([a-z0-9-]+)/',destination:'/'}];}}
 : {output:'export'};
export default {experimental:{globalNotFound:true,cpus:1,webpackMemoryOptimizations:true},basePath,env:{NEXT_PUBLIC_BASE_PATH:basePath},...routing,trailingSlash:true,images:{unoptimized:true},outputFileTracingRoot:root,webpack(config,{dev}){if(dev)config.watchOptions={...config.watchOptions,poll:1000,ignored:['**/node_modules/**','**/.next/**','**/scripts/accompaniment-eval/output/**','**/public/audio/**','**/release/**','**/generated_images/**','**/.git/**']};return config;}};
