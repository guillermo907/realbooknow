import test from 'node:test';
import assert from 'node:assert/strict';
import {playlistOrder,playlistQueue} from '../src/lib/song-playlists.js';
import {createSongSearch} from '../src/lib/search-scope.js';

test('playlist rank follows first occurrence while playback retains repeats',()=>{
 const songs=[{id:'a'},{id:'b'},{id:'c',trashed:true},{id:'d'}];
 const ids=['b','a','b','c','missing'];
 const rank=playlistOrder(ids);
 assert.deepEqual(songs.filter(s=>rank.has(s.id)).sort((a,b)=>rank.get(a.id)-rank.get(b.id)).map(s=>s.id),['b','a','c']);
 assert.deepEqual(playlistQueue(songs,ids).map(s=>s.id),['b','a','b']);
});

test('search builds on demand once, sorts ties, counts beyond the display limit and matches translated styles',()=>{
 const songs=['b','a','c'].map(id=>({id,title:id==='c'?'Another':'Blue',composer:'Test',style:'Jazz',key:'C'}));
 let reads=0;
 const search=createSongSearch(songs,s=>s.toLowerCase(),()=>{reads++;return 'Swing';});
 assert.equal(reads,0);
 assert.deepEqual(search('',2),{count:3,songs:[songs[2],songs[1]]});
 assert.deepEqual(search('swing blue',1),{count:2,songs:[songs[1]]});
 assert.deepEqual(search('blue',3),{count:2,songs:[songs[1],songs[0]]});
 assert.equal(reads,3);
});

test('starter suggestions are first-visit only without requiring dismissal',async()=>{
 const {claimStarterVisit}=await import('../src/lib/search-scope.js');
 const storage=()=>{const values=new Map();return {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};};
 const localStorage=storage();
 assert.equal(claimStarterVisit({localStorage}),true);
 assert.equal(claimStarterVisit({localStorage,sessionStorage:storage()}),false);
 const returning=storage();
 returning.setItem('jazzbook.welcome.dismissed','1');
 assert.equal(claimStarterVisit({localStorage:returning}),false);
 const limited={get localStorage(){throw Error('blocked')},sessionStorage:storage()};
 assert.equal(claimStarterVisit(limited),true);
 assert.equal(claimStarterVisit(limited),false);
 assert.equal(claimStarterVisit({}),false);
});
