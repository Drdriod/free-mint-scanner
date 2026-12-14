import Head from "next/head";
import Link from "next/link";
import {useEffect,useState} from "react";

export default function BaseActivity(){
 const [result,setResult]=useState(null);
 useEffect(()=>{
   const controller=new AbortController();
   let busy=false;
   async function read(){
     if(busy||controller.signal.aborted)return;
     busy=true;
     try{
       const res=await fetch("/api/base-activity",{signal:controller.signal});
       const body=await res.json();
       if(!controller.signal.aborted)setResult(body);
     }catch{if(!controller.signal.aborted)setResult({error:"Could not load Base activity."});}
     finally{busy=false;}
   }
   read(); const id=setInterval(read,20000);
   return()=>{controller.abort();clearInterval(id);};
 },[]);
 return <><Head><title>Base activity pilot | Free Mint Scanner</title></Head>
 <main className="min-h-screen bg-void text-[#e8e8f0]"><div className="mx-auto max-w-5xl px-4 py-10">
 <Link className="text-acid underline" href="/">Public zero-price drops</Link>
 <h1 className="mt-4 text-3xl font-bold">Base mint activity</h1>
 <p className="mt-3 max-w-2xl text-sm text-[#b4b5cd]">Price and wallet eligibility are unverified. These are NFT mint events already indexed by this pilot, not invitations to mint. Counts are event logs, not wallets or tokens.</p>
 {!result&&<p role="status" className="mt-5">Checking the Base pilot…</p>}
 {result?.error&&<p role="alert" className="mt-5 text-red-300">{result.error}</p>}
 {result?.enabled===false&&<p role="status" className="mt-5">Pilot disabled. The OpenSea calendar still works independently.</p>}
 {result?.enabled&&!result.error&&<><p role="status" className="mt-5">Worker: {result.worker.replaceAll("_"," ")}{result.indexedThrough!=null&&" · Indexed through block "+result.indexedThrough}</p>
 {(result.items?.length??0)===0&&<p className="mt-2">No activity records in the last 24 hours of indexing.</p>}
 <ul className="mt-4 grid gap-3 sm:grid-cols-2">{result.items?.map(r=><li className="rounded border border-border bg-panel p-4" key={r.contract+":"+r.standard}>
 <p className="text-xs text-[#b4b5cd]">{r.standard.toUpperCase()} · {r.observations} log(s) · Price unverified</p>
 <a className="mt-2 block break-all text-acid underline" target="_blank" rel="noopener noreferrer" href={"https://basescan.org/address/"+r.contract}>{r.contract}</a>
 <p className="mt-2 text-xs">Latest block: {r.latest_block}</p></li>)}</ul></>}
 </div></main></>;
}
