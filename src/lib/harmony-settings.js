export const HARMONY_RECOMMENDATION_DEFAULTS=Object.freeze({fewerOptions:3,moreOptions:5,panelGradient:false});
export const HARMONY_RECOMMENDATION_MAX=20;
export const HARMONY_LEARNING_LEVELS=['simple','beginner','intermediate','advanced'];
export const harmonyLearningLevel=value=>HARMONY_LEARNING_LEVELS.includes(value)?value:'beginner';
export const HARMONY_DISPLAY_DEFAULTS=Object.freeze({harmonyShowScales:true,harmonyShowProgressions:true,harmonyShowChordDots:true,harmonyShowKeycenter:true,harmonySuggestionSize:100});
export function harmonyDisplaySettings(input={}){
 const value={...HARMONY_DISPLAY_DEFAULTS};
 for(const key of ['harmonyShowScales','harmonyShowProgressions','harmonyShowChordDots','harmonyShowKeycenter'])if(typeof input[key]==='boolean')value[key]=input[key];
 if(Number.isFinite(input.harmonySuggestionSize))value.harmonySuggestionSize=Math.round(Math.max(75,Math.min(200,input.harmonySuggestionSize)));
 return value;
}
export function harmonyAnnotationLayout(settings){
 const size=harmonyDisplaySettings(settings).harmonySuggestionSize/100,font=12*size,lineHeight=Math.ceil(font*1.25),tagHeight=lineHeight+6;
 const progressionOffset=tagHeight+16,lineStep=Math.max(25,tagHeight+5),dotOffset=progressionOffset+lineStep+28;
 return {font,lineHeight,tagHeight,progressionOffset,lineStep,dotOffset,rowPadding:Math.max(88,dotOffset+4),readingFont:14*size};
}

// Public presentation settings only; musical ranking and access stay independent.
const defaultStops=['#74dfb9','#9d9aff','#ffb36a'];
export function insightsGradient(input){
 const colors=defaultStops.map((fallback,i)=>{
  const color=input?.colors?.[i];
  return typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color)?color:fallback;
 });
 return {useTheme:input?.useTheme!==false,colors};
}
export function insightsGradientVariables(input){
 const {useTheme,colors}=insightsGradient(input);
 return Object.fromEntries(colors.map((color,i)=>['--insights-stop-'+i,useTheme?'initial':color]));
}

export function harmonyRecommendationSettings(value){
 const count=(input,fallback)=>Number.isInteger(input)?Math.max(1,Math.min(HARMONY_RECOMMENDATION_MAX,input)):fallback;
 const fewerOptions=count(value?.fewerOptions,HARMONY_RECOMMENDATION_DEFAULTS.fewerOptions);
 return {...(value?.gradient?{gradient:insightsGradient(value.gradient)}:{}),fewerOptions,moreOptions:Math.max(fewerOptions,count(value?.moreOptions,HARMONY_RECOMMENDATION_DEFAULTS.moreOptions)),panelGradient:value?.panelGradient===true};
}
