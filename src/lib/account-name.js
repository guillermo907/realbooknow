const firstLetter=text=>Array.from(text.normalize('NFC'))[0]||'';
export function accountNameVariants(value){
 const full=String(value||'Account').trim().replace(/\s+/g,' ')||'Account',words=full.split(' '),first=words[0],last=words.at(-1);
 return [...new Set(words.length>1?[full,`${first} ${firstLetter(last).toLocaleUpperCase()}.`,(firstLetter(first)+firstLetter(last)).toLocaleUpperCase()]:[full,firstLetter(first).toLocaleUpperCase()])];
}
export function fittingAccountName(variants,width,measure){return variants.find(text=>measure(text)<=width)||variants.at(-1);}
