export const DRUM_SOUNDS=Object.freeze({
 virtuosity:{name:'Virtuosity · jazz studio kit',samples:{}},
 rusty:{name:'Big Rusty · roomy acoustic kit',samples:{kick:'rustyKick',snare:'rustySnare',rim:'rustyRim',hat:'rustyHat',openHat:'rustyOpenHat',pedal:'rustyPedal',footHat:'rustyPedal',ride:'rustyRide',rideBell:'rustyRideBell',tom:'rustyTom'}}
});
export const drumSound=id=>DRUM_SOUNDS[id]||DRUM_SOUNDS.virtuosity;
