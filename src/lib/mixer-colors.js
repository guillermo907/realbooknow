import {themeSearchColors} from './search-colors.js';

// Use the same vivid derived palette as the navigation/search decoration.
// Raw theme colors may be intentionally pale for sheet labels and notation.
export function themeMixerColors(theme){
 const palette=themeSearchColors(theme);
 if(!palette['--search-band-one'])return {};
 return {'--mixer-bass':palette['--search-band-two'],
  '--mixer-piano':palette['--search-band-three'],
  '--mixer-drums':palette['--search-band-one'],
  '--mixer-practice':palette['--search-band-two'],
  '--mixer-record':palette['--search-band-four']};
}
