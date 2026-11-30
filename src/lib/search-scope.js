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
