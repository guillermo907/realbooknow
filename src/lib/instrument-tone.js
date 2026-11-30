import {bassSound} from './bass-sounds.js';

// A centered amp-style control: the instrument's normal filter and flat shelves.
// Turning left adds a little body and softens treble; right does the inverse.
export function instrumentTone(role,settings={},render={}){
 const value=settings[(role==='harmony'?'piano':role)+'Color'];
 const position=Number.isFinite(value)?Math.max(0,Math.min(1,value)):.5;
 const tilt=(position-.5)*2;
 const bass=role==='bass',drums=role==='drums';
 const center=bass?bassSound(settings.bassTone).cutoff:drums?(render.drumToneHz??15500):(render.keysBrightHz??14000);
 const dark=bass?650:drums?3000:2200;
 const cutoff=tilt<0?center*(dark/center)**(-tilt):center*(20000/center)**tilt;
 return {position,cutoff,lowHz:bass?140:200,highHz:bass?1400:drums?4500:2800,
  lowGain:tilt===0?0:-3*tilt,highGain:6*tilt};
}
