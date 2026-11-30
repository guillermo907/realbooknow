export const PIANO_SOUNDS=Object.freeze({
 yamaha:{name:'Yamaha C5 · Salamander recorded grand',sample:'grandYamaha',midi:0},
 steinway:{name:'Steinway B · VCSL recorded grand',sample:'grandSteinway',midi:0},
 grand:{name:'Acoustic grand · Steinway D · 16 recorded layers',sample:'grandSteinwayD',midi:0}
});
export const pianoSound=id=>PIANO_SOUNDS[id]||PIANO_SOUNDS.grand;
