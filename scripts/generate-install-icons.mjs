// Development-only asset generation; sharp is already supplied by Next.js.
import sharp from 'sharp';import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import {join} from 'node:path';
import {APPLE_SCREENS,INSTALL_BACKGROUND} from '../src/lib/install-assets.js';
const root=fileURLToPath(new URL('..',import.meta.url)),pub=join(root,'public');await mkdir(join(pub,'icons'),{recursive:true});
// Compact JB version of the cream wordmark, purple disc and mint underline.
// Letterforms fit inside the central maskable safe circle; decoration bleeds to edges.
const mark=`<circle cx="11" cy="48" r="34" fill="#7649ca"/><path fill="#eee9df" d="M17 18h15v20c0 8-4 12-11 12-6 0-10-3-10-10h8c0 3 1 4 3 4 2 0 3-2 3-5V25h-8z M36 18h10c8 0 12 3 12 8 0 4-2 6-5 7 4 1 6 4 6 7 0 7-5 10-13 10H36z M44 25v5h3c2 0 3-1 3-3s-1-2-3-2z M44 37v6h3c3 0 4-1 4-3s-1-3-4-3z"/><path fill="#58bb8d" d="M0 56h64v4H0z"/>`;
// Scale the complete mark slightly inward so both letters remain in any OS mask.
const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${INSTALL_BACKGROUND}"/><g transform="translate(3 3) scale(.86)">${mark}</g></svg>`;
await writeFile(join(pub,'favicon.svg'),art);
for(const size of [16,32,48,180,192,512,1024])await sharp(Buffer.from(art)).resize(size,size).flatten({background:INSTALL_BACKGROUND}).removeAlpha().png().toFile(join(pub,'icons',`jazzbook-${size}.png`));
await writeFile(join(pub,'icons/jazzbook-maskable-512.png'),await readFile(join(pub,'icons/jazzbook-512.png')));
await writeFile(join(pub,'apple-touch-icon.png'),await readFile(join(pub,'icons/jazzbook-180.png')));
const frames=await Promise.all([16,32,48].map(s=>readFile(join(pub,'icons',`jazzbook-${s}.png`))));const header=Buffer.alloc(6+16*frames.length);header.writeUInt16LE(1,2);header.writeUInt16LE(frames.length,4);let offset=header.length;
frames.forEach((buf,i)=>{const size=[16,32,48][i],p=6+i*16;header[p]=size;header[p+1]=size;header.writeUInt16LE(1,p+4);header.writeUInt16LE(32,p+6);header.writeUInt32LE(buf.length,p+8);header.writeUInt32LE(offset,p+12);offset+=buf.length;});await writeFile(join(pub,'favicon.ico'),Buffer.concat([header,...frames]));
for(const [width,height,ratio] of APPLE_SCREENS)for(const orientation of ['portrait','landscape']){
 const [w,h]=(orientation==='portrait'?[width,height]:[height,width]).map(v=>v*ratio),size=112*ratio;
 const splash=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${INSTALL_BACKGROUND}"/><svg x="${(w-size)/2}" y="${(h-size)/2-24*ratio}" width="${size}" height="${size}" viewBox="0 0 64 64">${art.replace(/^<svg[^>]*>|<\/svg>$/g,'')}</svg><text x="50%" y="${h/2+64*ratio}" text-anchor="middle" fill="#eee9df" font-family="sans-serif" font-weight="900" font-size="${20*ratio}" letter-spacing="${2*ratio}">JAZZBOOK</text></svg>`;
 await sharp(Buffer.from(splash)).flatten({background:INSTALL_BACKGROUND}).removeAlpha().png().toFile(join(pub,'icons',`launch-${width}-${height}-${ratio}-${orientation}.png`));
}
console.log('Generated opaque Jazzbook favicon, home-screen icons and Apple launch screens.');
