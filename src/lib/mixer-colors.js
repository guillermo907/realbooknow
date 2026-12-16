import {themeSearchColors} from './search-colors.js';

// Use the same vivid derived palette as the navigation/search decoration.
// Raw theme colors may be intentionally pale for sheet labels and notation.
export function themeMixerColors(theme){
 const palette=themeSearchColors(theme);
 if(!palette['--search-band-one'])return {};
 const colors={};
 for(const [role,tone] of Object.entries({bass:'two',piano:'three',drums:'one',practice:'two',record:'four'})){
  colors['--mixer-'+role]=palette['--search-band-'+tone];
  if(palette['--band-ink-'+tone])colors['--mixer-'+role+'-ink']=palette['--band-ink-'+tone];
 }
 return colors;
}
