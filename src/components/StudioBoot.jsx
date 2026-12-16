"use client";
import React,{useEffect,useState} from 'react';

const messages={
 en:['Loading Jazzbook…','Jazzbook couldn’t load.','Try again'],
 es:['Cargando Jazzbook…','No se pudo cargar Jazzbook.','Reintentar'],
 fr:['Chargement de Jazzbook…','Impossible de charger Jazzbook.','Réessayer'],
 de:['Jazzbook wird geladen…','Jazzbook konnte nicht geladen werden.','Erneut versuchen']
};

// Keep the server-rendered overview or chord chart available without JavaScript.
export default function StudioBoot({children,locale='en'}){
 const [Studio,setStudio]=useState(null),[failed,setFailed]=useState(false);
 const [loading,error,retry]=messages[locale]||messages.en;
 useEffect(()=>{
  let live=true;
  import('../Studio.jsx').then(module=>{if(live)setStudio(()=>module.default);}).catch(()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[]);
 if(Studio)return <Studio/>;
 return <>
  {failed?<div className="seo-retry" role="alert">{error} <button className="button secondary" onClick={()=>location.reload()}>{retry}</button></div>:
   <div className="studio-intro" role="status">
    <div className="studio-disc" aria-hidden="true"><i/></div>
    <strong aria-hidden="true">Jazzbook</strong>
    <span>{loading}</span>
   </div>}
  {children}
 </>;
}
