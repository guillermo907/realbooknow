import React from 'react';
import {useSettings} from '../store/Store.jsx';
import {resolveTheme} from '../store/themes.js';
import {themeSearchColors} from '../lib/search-colors.js';

export default function NotebookPages(){
 const {settings}=useSettings(),palette=themeSearchColors(resolveTheme(settings));
 const style=Object.fromEntries(['one','two','three','four'].map(tone=>['--notebook-page-'+tone,palette['--search-band-'+tone]]));
 return <span className="notebook-pages" style={style} aria-hidden="true">{[1,2,3,4].map(page=><i key={page} data-notebook-page={page} style={{'--notebook-page':page}}/>)}</span>;
}
