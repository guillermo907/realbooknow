"use client";
import dynamic from "next/dynamic";
const Studio = dynamic(() => import("../Studio.jsx"), {ssr:false, loading:()=> <main className="app-boot" aria-busy="true">Opening Jazzbook…</main>});
export default function Page(){return <Studio/>;}
