export const NOTEBOOK_MENUS=[['search','Search your room'],['settings','General settings'],['mixer','Mixer & practice'],['account','Your account'],['import','Import'],['export','Share'],['editor','Edit chart'],['admin','Administration'],['help','Shortcuts & help'],['actions','Song actions'],['organize','Organize your collection']];
export const DEFAULT_NOTEBOOK={enabled:true,menus:['search']};
export function notebookAppearance(input){
 const value=input&&typeof input==='object'?input:{};
 return {enabled:typeof value.enabled==='boolean'?value.enabled:true,menus:Array.isArray(value.menus)?[...new Set(value.menus.filter(id=>NOTEBOOK_MENUS.some(([key])=>key===id)))]:['search']};
}
export function notebookMenu(className='',explicit){
 if(explicit)return explicit;
 const classes=className.split(/\s+/);
 return Object.entries({'search-scope-dialog':'search','practice-settings':'settings','band-room':'mixer','admin-room':'admin'}).find(([name])=>classes.includes(name))?.[1];
}
export function notebookEnabled(appearance,menu){const config=notebookAppearance(appearance?.notebook);return config.enabled&&config.menus.includes(menu);}
