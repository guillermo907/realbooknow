export const SEARCH_STYLES=Object.freeze([
 {id:'classic',name:'Current',description:'The current clean, accent-outlined search field.'},
 {id:'poster',name:'Poster sticker',description:'A tilted accent block for the magnifier and a paper filter tag.'},
 {id:'staff',name:'On the staff',description:'Quiet music staff lines and clean, readable type.'},
 {id:'vinyl',name:'Vinyl groove',description:'A pill-shaped field with the magnifier on a record label.'},
 {id:'scope',name:'Songs tag',description:'A paper Songs tag, accent outline and a trailing magnifier.'},
 {id:'dots',name:'Color dots',description:'A color-block magnifier and a rhythmic cluster of warm-to-pink dots.'},
 {id:'spectrum',name:'Spectrum stripe',description:'A clean field with a multicolor underline drawn from the theme palette.'}
]);
export const searchStyle=value=>SEARCH_STYLES.some(s=>s.id===value)?value:'classic';

// Asymmetric crescendo: two light pickups, then fuller orange/coral/pink columns.
export const SEARCH_DOTS=Object.freeze([
 [5,32,4,'warm'],[5,70,5,'warm'],
 [25,12,7,'warm'],[25,50,7,'warm'],[25,88,7,'warm'],
 [48,12,10,'orange'],[48,50,11,'orange'],[48,88,10,'orange'],
 [72,31,13,'coral'],[72,73,13,'coral'],
 [94,12,15,'pink'],[94,50,15,'pink'],[94,88,15,'pink']
].map(Object.freeze));
