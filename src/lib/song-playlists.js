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
