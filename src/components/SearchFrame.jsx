import {useI18n} from '../store/LanguageProvider.jsx';
import SearchDots from './SearchDots.jsx';
import {themeSearchColors} from '../lib/search-colors.js';
import React from 'react';import Icon from './Icon.jsx';import {searchStyle} from '../lib/search-styles.js';
// Shared visual shell: live search and admin previews use the same markup/styles.
export default function SearchFrame({variant,navigation,input,accessory,useThemeColors=false,theme}){const {tr}=useI18n();
 return <div className="song-search-input" data-search-style={searchStyle(variant)} data-search-colors={useThemeColors?'theme':'stock'} style={useThemeColors?themeSearchColors(theme):undefined}>{navigation}<span className="search-design-tag" aria-hidden="true">{tr("Songs")}</span><span className="search-design-magnifier" aria-hidden="true"><Icon name="search" size={23}/></span>{input}<SearchDots/>{accessory}</div>;
}
