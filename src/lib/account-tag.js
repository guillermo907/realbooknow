export const ACCOUNT_TAG_STYLES=Object.freeze([
 {id:'photo',name:'Photo tag',description:'Your photo fills the tilted tag, tinted for a clear name.'},
 {id:'blocks',name:'Two color blocks',description:'Photo panel and name panel; photo colors when available, theme colors otherwise.'},
 {id:'outline',name:'Quiet outline',description:'A dark, understated tag with a colored outline and your photo.'},
 {id:'vinyl',name:'Vinyl label',description:'Your photo becomes the center label of a small vinyl record.'}
]);
export const accountTagStyle=value=>ACCOUNT_TAG_STYLES.some(s=>s.id===value)?value:'photo';
export function photoPalette(data){
 const pixels=[];for(let i=0;i<data.length;i+=4)if(data[i+3]>128){const p=[data[i],data[i+1],data[i+2]],l=(p[0]+p[1]+p[2])/3;if(l>25&&l<235)pixels.push(p);}
 if(!pixels.length)return null;pixels.sort((a,b)=>a.reduce((x,y)=>x+y)-b.reduce((x,y)=>x+y));
 const mean=a=>a[0].map((_,i)=>Math.round(a.reduce((s,p)=>s+p[i],0)/a.length)),cut=Math.max(1,Math.floor(pixels.length/2)),dark=mean(pixels.slice(0,cut)),light=mean(pixels.slice(cut).length?pixels.slice(cut):pixels);
 const luminance=p=>p.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0),ink=luminance(light)>.179?'#151a18':'#fff8e8';
 return {dark:`rgb(${dark.join(',')})`,light:`rgb(${light.join(',')})`,ink};
}
