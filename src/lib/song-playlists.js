// Membership uses stable IDs; an explicitly linked global source can supply provenance.
export function songPlaylists(song,personal=[],publicLists=[],activeId=''){
 if(!song?.id)return [];
 const seen=new Set(),result=[];
 for(const p of [...publicLists,...personal]){
  if(!p||typeof p.id!=='string'||seen.has(p.id)||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.songIds))continue;
  const direct=p.songIds.includes(song.id),source=!direct&&p.scope==='public'&&typeof song.sourceGlobalId==='string'&&p.songIds.includes(song.sourceGlobalId);
  if(!direct&&!source)continue;
  seen.add(p.id);result.push({id:p.id,name:p.name.trim(),source:!!source});
 }
 return result.sort((a,b)=>Number(b.id===activeId)-Number(a.id===activeId));
}

// Keep the first occurrence, matching indexOf even for imported sets with repeats.
export function playlistOrder(songIds){
 const order=new Map();
 for(const id of songIds)if(!order.has(id))order.set(id,order.size);
 return order;
}

export function playlistQueue(songs,songIds){
 const byId=new Map();
 for(const song of songs)if(!byId.has(song.id))byId.set(song.id,song);
 return songIds.map(id=>byId.get(id)).filter(song=>song&&!song.trashed);
}
