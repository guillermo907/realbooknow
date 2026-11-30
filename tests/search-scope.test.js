import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchScope,searchPlaylists,filterSearchSongs,searchSongPlaylist} from '../src/lib/search-scope.js';
import {normalizeSettings} from '../src/store/themes.js';
const songs=[{id:'g',scope:'global',title:'Public song'},{id:'u',scope:'user',title:'Personal song'},{id:'both',title:'Shared song'},{id:'trash',trashed:true},{id:'outside',title:'Outside playlists'}];
const publicLists=[{id:'pub',name:'Jazz 1400',songIds:['g','both','trash']},{id:'broken',name:'Bad'}];
const personal=[{id:'mine',name:'The late set',songIds:['u','both']},{id:'pub',name:'Duplicate',songIds:[]}];
const lists=searchPlaylists(personal,publicLists);
test('Search scope persists user choices and rejects malformed IDs without widening selection',()=>{
 const s=normalizeSettings({searchAllPlaylists:false,searchPlaylistIds:['pub','mine','pub',42,'']});
 assert.equal(s.searchAllPlaylists,false);assert.deepEqual(s.searchPlaylistIds,['pub','mine']);
 const restored=normalizeSettings(JSON.parse(JSON.stringify(s)));assert.deepEqual(restored.searchPlaylistIds,s.searchPlaylistIds);
 assert.equal(normalizeSettings({}).searchAllPlaylists,true);
});
test('Sidebar-free search unions selected public and personal lists and excludes trash',()=>{
 assert.equal(lists.length,2);
 assert.deepEqual(filterSearchSongs(songs,lists,{all:false,ids:['pub','mine']}).map(s=>s.id),['g','u','both']);
 assert.deepEqual(filterSearchSongs(songs,lists,{all:false,ids:[]}),[]);
 assert.deepEqual(filterSearchSongs(songs,lists,{all:false,ids:['deleted']}),[]);
 assert.equal(filterSearchSongs(songs,lists,{all:true,ids:[]}).length,4);
 assert.equal(searchSongPlaylist('u',lists,{all:false,ids:['pub','mine']}),'mine');
 assert.equal(searchSongPlaylist('g',lists,{all:true,ids:[]}),'all');
});
