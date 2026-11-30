export const BASS_SOUNDS={
 jazz:{name:'Jazz Bass · fingerstyle',midi:33,kind:'sample',sample:'bassJazz',ghost:'bassGhost',cutoff:4200,release:.065,gain:1},
 acoustic:{name:'Upright bass',midi:32,kind:'sample',cutoff:2200,release:.065,gain:1},
 studioElectric:{name:'Black hollowbody · fingerstyle',midi:33,kind:'sample',sample:'bassFinger',ghost:'bassGhost',short:'bassMute',releaseSample:'bassRelease',cutoff:5500,release:.07,gain:1},
 picked:{name:'Blue solidbody · picked',midi:34,kind:'sample',sample:'bassPicked',ghost:'bassGhost',cutoff:6500,release:.07,gain:1}
};
// Saved presets keep their instrument while their color moves to the tone dial.
export const normalizeBassSound=id=>({electric:'jazz',jazzWarm:'jazz',fretless:'studioElectric',sub:'acoustic',warm:'acoustic',bright:'acoustic',muted:'acoustic',precision:'picked'}[id]||id);
export const bassSound=id=>BASS_SOUNDS[normalizeBassSound(id)]||BASS_SOUNDS.acoustic;
