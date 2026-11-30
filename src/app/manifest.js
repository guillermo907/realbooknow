import {installManifest} from '../lib/install-assets.js';
export const dynamic='force-static';
export default function manifest(){return installManifest(process.env.NEXT_PUBLIC_BASE_PATH||'');}
