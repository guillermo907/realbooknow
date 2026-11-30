import React,{useCallback,useSyncExternalStore} from 'react';
import Icon from './Icon.jsx';
import {themeMixerColors} from '../lib/mixer-colors.js';

const noopSubscribe=()=>()=>{},notPlaying=()=>false;
const subscribeVisibility=listener=>{document.addEventListener('visibilitychange',listener);return()=>document.removeEventListener('visibilitychange',listener);};
const pageHidden=()=>document.hidden;

// Subscribe to a boolean so beat/progress updates never redraw the navigation.
// Keep the audio engine lazy: it is supplied only once the player is loaded.
export default function PlaybackNavIcon({engine,theme,size=16}){
 const getPlaying=useCallback(()=>Boolean(engine&&['playing','count-in'].includes(engine.getSnapshot().state)),[engine]);
 const playing=useSyncExternalStore(engine?.subscribe||noopSubscribe,getPlaying,notPlaying);
 const hidden=useSyncExternalStore(subscribeVisibility,pageHidden,notPlaying);
 if(!playing)return <Icon name="play" size={size}/>;
 const colors=themeMixerColors(theme);
 return <span className="playback-nav-equalizer" aria-hidden="true" data-hidden={hidden} style={{width:size,height:size,'--playback-color-one':colors['--mixer-bass']||'var(--accent)','--playback-color-two':colors['--mixer-piano']||'var(--section)'}}><i/><i/><i/><i/><i/></span>;
}
