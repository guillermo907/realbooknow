import {DRUM_EXTRAS} from './drum-articulations.js';
import {drumSound} from './drum-sounds.js';
import {pianoSound} from './piano-sounds.js';
import {bassSound} from './bass-sounds.js';
export function instrumentParts(settings={}){
 const piano=pianoSound(settings.pianoSound),bass=bassSound(settings.bassTone);
 return [...new Set([piano.sample,piano.releaseSample,bass.sample,bass.ghost,bass.short,bass.releaseSample,...Object.values(drumSound(settings.drumKit).samples)].filter(x=>x&&x!=='piano'&&x!=='bass'))];
}
export const optionalInstrumentParts=(settings={})=>Object.values(DRUM_EXTRAS[settings.drumKit||'virtuosity']||{});
export function requiredInstrumentParts(settings={}){
 const piano=pianoSound(settings.pianoSound),bass=bassSound(settings.bassTone),kit=drumSound(settings.drumKit);
 const drums=['kick','snare','rim','hat','openHat','pedal','ride','rideBell','tom'].map(part=>kit.samples[part]||part);
 return [...new Set([piano.sample,bass.sample||'bass','rim',...instrumentParts(settings),...drums])];
}
export function instrumentsReady(bank,settings){return [...requiredInstrumentParts(settings),...optionalInstrumentParts(settings).filter(part=>bank?.instruments?.[part]?.length)].every(part=>bank?.instruments?.[part]?.length&&bank.instruments[part].every(r=>bank.buffers.has(r.file)));}
