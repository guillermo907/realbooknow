'use client';

import {useState} from 'react';
import Icon from './Icon.jsx';

const videoId='vHLi9p7VL3c';
const watchURL='https://www.youtube.com/watch?v='+videoId;
const title='iReal Pro is great. Jazzcoda is the evolution 🎷';

export default function AboutVideo({poster,play,watch}){
 const [playing,setPlaying]=useState(false);
 return <figure className="why-video">
  {playing
   ?<iframe title={title} src={'https://www.youtube-nocookie.com/embed/'+videoId+'?autoplay=1&playsinline=1'}
     allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
     referrerPolicy="strict-origin-when-cross-origin"/>
   :<button className="why-video-poster" type="button" aria-label={play+' · '+title}
     onClick={()=>setPlaying(true)}>
     <img src={poster} alt="" width="1280" height="720" loading="lazy" decoding="async"/>
     <span><Icon name="play" size={24}/>{play}</span>
    </button>}
  <figcaption><span>{title}</span><a href={watchURL}>{watch}</a></figcaption>
 </figure>;
}
