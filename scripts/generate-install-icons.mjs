// Development-only asset generation; sharp is already supplied by Next.js.
import sharp from 'sharp';import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';import {join} from 'node:path';
import {APPLE_SCREENS,INSTALL_BACKGROUND} from '../src/lib/install-assets.js';
const root=fileURLToPath(new URL('..',import.meta.url)),pub=join(root,'public');await mkdir(join(pub,'icons'),{recursive:true});
// The C-shaped record groove and mint needle stay inside the maskable safe area.
const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" fill="${INSTALL_BACKGROUND}"/>
<circle cx="32" cy="32" r="24" fill="#7649ca"/>
<path d="M42 23a14 14 0 1 0 0 18" fill="none" stroke="#fff0d3" stroke-width="6" stroke-linecap="round"/>
<circle cx="32" cy="32" r="3" fill="#a0efc5"/>
<path d="m47 19-9 13" stroke="#a0efc5" stroke-width="3" stroke-linecap="round"/>
</svg>`;
await writeFile(join(pub,'favicon.svg'),art);
for(const size of [16,32,48,180,192,512,1024])await sharp(Buffer.from(art)).resize(size,size).flatten({background:INSTALL_BACKGROUND}).removeAlpha().png().toFile(join(pub,'icons',`jazzcoda-${size}.png`));
await writeFile(join(pub,'icons/jazzcoda-maskable-512.png'),await readFile(join(pub,'icons/jazzcoda-512.png')));
await writeFile(join(pub,'apple-touch-icon.png'),await readFile(join(pub,'icons/jazzcoda-180.png')));
const frames=await Promise.all([16,32,48].map(s=>readFile(join(pub,'icons',`jazzcoda-${s}.png`))));const header=Buffer.alloc(6+16*frames.length);header.writeUInt16LE(1,2);header.writeUInt16LE(frames.length,4);let offset=header.length;
frames.forEach((buf,i)=>{const size=[16,32,48][i],p=6+i*16;header[p]=size;header[p+1]=size;header.writeUInt16LE(1,p+4);header.writeUInt16LE(32,p+6);header.writeUInt32LE(buf.length,p+8);header.writeUInt32LE(offset,p+12);offset+=buf.length;});await writeFile(join(pub,'favicon.ico'),Buffer.concat([header,...frames]));
for(const [width,height,ratio] of APPLE_SCREENS)for(const orientation of ['portrait','landscape']){
 const [w,h]=(orientation==='portrait'?[width,height]:[height,width]).map(v=>v*ratio),size=112*ratio;
 const splash=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${INSTALL_BACKGROUND}"/><svg x="${(w-size)/2}" y="${(h-size)/2-24*ratio}" width="${size}" height="${size}" viewBox="0 0 64 64">${art.replace(/^<svg[^>]*>|<\/svg>$/g,'')}</svg><text x="50%" y="${h/2+64*ratio}" text-anchor="middle" fill="#eee9df" font-family="sans-serif" font-weight="900" font-size="${20*ratio}" letter-spacing="${2*ratio}">JAZZCODA</text></svg>`;
 await sharp(Buffer.from(splash)).flatten({background:INSTALL_BACKGROUND}).removeAlpha().png().toFile(join(pub,'icons',`launch-${width}-${height}-${ratio}-${orientation}.png`));
}
console.log('Generated opaque JazzCoda favicon, home-screen icons and Apple launch screens.');
