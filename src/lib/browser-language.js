// Browser language preferences are regional hints, not physical location.
// No geolocation API, IP lookup, network request or permission prompt is used.
export function readBrowserLanguages(source){
 if(!source)return [];
 const values=Array.isArray(source.languages)&&source.languages.length?source.languages:[source.language];
 return [...new Set(values.filter(value=>typeof value==='string'&&value.length<100))];
}
export function browserLanguageHints(values=[]){
 const hints=[];
 for(const value of values){
  try{const locale=new Intl.Locale(value);hints.push({language:locale.language,region:/^[A-Z]{2}$/.test(locale.region||'')?locale.region:null});}catch{}
 }
 return hints;
}
export function preferredBrowserLanguage(values,supported){return browserLanguageHints(values).find(hint=>supported.includes(hint.language))?.language;}
export function browserRegion(values,locale){return browserLanguageHints(values).find(hint=>hint.language===locale&&hint.region)?.region||null;}
export function countryFlag(region){return /^[A-Z]{2}$/.test(region||'')?[...region].map(letter=>String.fromCodePoint(127397+letter.charCodeAt(0))).join(''):null;}
