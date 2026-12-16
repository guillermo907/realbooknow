// Personal search preferences; public playlist contents remain read-only.
export function searchScope(input={}){
 return {all:input.searchAllPlaylists!==false,ids:[...new Set(Array.isArray(input.searchPlaylistIds)?input.searchPlaylistIds.filter(id=>typeof id==='string'&&id.length>0&&id.length<=240):[])].slice(0,500)};
}
export function searchPlaylists(personal=[],publicLists=[]){
 const seen=new Set();return [...publicLists.map(p=>({...p,scope:'public'})),...personal].filter(p=>{
  if(!p||typeof p.id!=='string'||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.songIds))return false;
  seen.add(p.id);return true;
 });
}
export function filterSearchSongs(songs,playlists,scope){
 if(scope.all)return songs.filter(s=>!s.trashed);
 const selected=new Set(scope.ids),ids=new Set(playlists.filter(p=>selected.has(p.id)).flatMap(p=>p.songIds));
 return songs.filter(s=>!s.trashed&&ids.has(s.id));
}
export function searchSongPlaylist(songId,playlists,scope){
 if(scope.all)return 'all';
 return scope.ids.find(id=>playlists.some(p=>p.id===id&&p.songIds.includes(songId)))||'all';
}

const starterNames=['Autumn Leaves','Blue Bossa','All The Things You Are','So What','Summertime','C Jam Blues','Blue Monk','Satin Doll'];
// Claim the first visit on entry, even when the visitor never presses Close.
export function claimStarterVisit(browser){
 const key='jazzbook.starterSongs.seen';
 for(const name of ['localStorage','sessionStorage']){
  try{
   const store=browser[name];
   if(store.getItem(key)||store.getItem('jazzbook.welcome.dismissed'))return false;
   store.setItem(key,'1');
   return true;
  }catch{/* Try session storage when persistent storage is unavailable. */}
 }
 return false;
}

export function starterSongs(songs){
 const first=new Map();
 for(const song of songs){
  const name=song.title?.trim().toLowerCase();
  if(!song.trashed&&(!first.has(name)||song.scope==='global'))first.set(name,song);
 }
 return starterNames.map(name=>first.get(name.toLowerCase())).filter(Boolean);
}
// Build once on first use. Replacing the catalog or locale drops the old index.
export function createSongSearch(songs,normalize,translate){
 let index;
 return (term,limit)=>{
  if(/^(beginner|beginners|easy|principiante|facil|debutant|facile|anfanger|einfach)$/.test(term)){
   const starters=starterSongs(songs).filter(s=>s.title!=='All The Things You Are');
   return {songs:starters.slice(0,limit),count:starters.length};
  }
  index??=songs.map(song=>({song,text:normalize([song.title,song.composer,song.style,translate(song.style),song.key].join(' '))}))
   .sort((a,b)=>a.song.title.localeCompare(b.song.title)||a.song.id.localeCompare(b.song.id));
  if(!term)return {songs:index.slice(0,limit).map(row=>row.song),count:index.length};
  const words=term.split(/\s+/),matches=[];
  let count=0;
  for(const row of index){
   if(!words.every(word=>row.text.includes(word)))continue;
   if(count++<limit)matches.push(row.song);
  }
  return {songs:matches,count};
 };
}
