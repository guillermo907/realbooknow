export const NAVBAR_LAYOUTS=['full','no-logo','toggle-icon','icons','compact'];
export function navbarLayout(available,required){return NAVBAR_LAYOUTS.find(layout=>required[layout]<=available)||'compact';}
