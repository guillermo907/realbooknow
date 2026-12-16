// Retain assigned paths across seed renames, deletions and catalog reordering.
import fs from 'node:fs';
const path='public/data/song-slugs.json';
const map=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):{};
const used=new Set(Object.values(map));
const {songs}=JSON.parse(fs.readFileSync('public/data/global-songs.json'));
for(const {id,title} of songs.sort((a,b)=>a.id.localeCompare(b.id))){
 if(Object.hasOwn(map,id))continue;
 const stem=title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,100).replace(/^-|-$/g,'')||'chart';
 let slug=stem;
 for(let n=2;used.has(slug);n++)slug=stem+'-'+n;
 used.add(slug);map[id]=slug;
}
if(used.size!==Object.keys(map).length)throw Error('Duplicate song slug');
fs.writeFileSync(path,JSON.stringify(map,null,1)+'\n');
