// Chart presentation only: these choices never change the sounding harmony.
export const CHART_NOTATIONS=[['standard','Chord symbols'],['roman','Roman numerals (degrees)']];
export const CHART_FONTS=[['sans','Clean print'],['book','Classic book']];
export const chartNotation=value=>value==='roman'?'roman':'standard';
// Both former serif/sans choices rendered in Arial; preserve that appearance.
export const chartFont=value=>value==='book'?'book':'sans';
export function splitChordRoot(root){
 const m=/^([♭♯]*)([A-G]|[ivIV]+)([♭♯]*)$/.exec(root);
 return m?{prefix:m[1],letter:m[2],suffix:m[3]}:{prefix:'',letter:root,suffix:''};
}
// A glyph may condense horizontally inside its own fixed beat slot.
export function fitChordWidth(available,natural,gap=14){return natural>0?Math.min(1,Math.max(0,available-gap)/natural):1;}

// Fit the entire fixed paper inside its own visible viewport. Material below
// the sheet must not reduce this viewport's available height.
export function fittedPaperScale(width,height,availableWidth,availableHeight){
 return Math.min(availableWidth/Math.max(width,1),availableHeight/Math.max(height,1));
}

// Keep the established layout unless the lower controls leave too little
// vertical room for a readable sheet. Only that constrained case flows below.
export function needsBottomInsightsFlow(viewportHeight,paperHeight,controlsHeight){
 return viewportHeight>0&&viewportHeight-controlsHeight<Math.min(440,paperHeight*.4);
}
