import Head from "next/head";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import NFTCard from "../components/NFTCard";
import { CHAIN_NAMES } from "../lib/drops.mjs";

export default function Home() {
  const [chain, setChain] = useState("all");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    let request;
    let stopped = false;
    async function run() {
      if (request || stopped) return;
      request = new AbortController();
      try {
        const res = await fetch("/api/free-mints?chain=" + encodeURIComponent(chain), { signal: request.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not check the calendar.");
        if (!stopped) { setResult(data); setNow(Date.now()); setErr(""); }
      } catch (e) {
        if (!stopped && e.name !== "AbortError") { setErr(e.message); setResult(null); }
      } finally {
        request = null;
        if (!stopped) setBusy(false);
      }
    }
    run();
    const poll = setInterval(run, 60000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { stopped = true; request?.abort(); clearInterval(poll); clearInterval(tick); };
  }, [chain, refresh]);
  function restart(change) {
    setResult(null);
    setBusy(true);
    setErr("");
    change();
  }
  const rows = useMemo(() => (result?.items ?? []).filter(item => {
    if (Date.parse(item.ends_at) <= now) return false;
    if (item.status === "upcoming" && Date.parse(item.starts_at) <= now) return false;
    const text = query.trim().toLowerCase();
    return (status === "all" || status === item.status) && (!text || item.name.toLowerCase().includes(text));
  }), [result, query, status, now]);
  return <>
    <Head><title>Free Mint Scanner | Public NFT drops</title><meta name="description" content="Browse zero-price public NFT mint stages listed on OpenSea. Network fees may still apply." /></Head>
    <main className="min-h-screen bg-void text-[#e8e8f0]">
      <header className="border-b border-border"><div className="mx-auto max-w-6xl px-4 py-10">
        <p className="font-display text-xs tracking-widest text-acid">OPENSEA DROP CALENDAR</p>
        <h1 className="mt-3 font-display text-3xl font-bold">Free Mint Scanner</h1>
        <Link href="/base-activity" className="mt-3 inline-block text-sm text-acid underline">Base on-chain activity (pilot)</Link>
        <p className="mt-3 max-w-xl text-sm text-[#b4b5cd]">Find live and upcoming public stages with a zero mint price. Gas and any fees shown in your wallet still apply. Verify the project, chain and total before approving on OpenSea.</p>
      </div></header>
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">Search collection<input className="rounded border border-border bg-panel p-2" value={query} onChange={e=>setQuery(e.target.value)} /></label>
          <label className="grid gap-1 text-sm">Chain<select className="rounded border border-border bg-panel p-2" value={chain} onChange={e=>restart(()=>setChain(e.target.value))}><option value="all">All calendar chains</option>{Object.entries(CHAIN_NAMES).map(([key,name])=><option value={key} key={key}>{name}</option>)}</select></label>
          <label className="grid gap-1 text-sm">Stage<select className="rounded border border-border bg-panel p-2" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Live and upcoming</option><option value="live">Live now</option><option value="upcoming">Upcoming</option></select></label>
          <button type="button" className="rounded border border-acid px-4 py-2 text-acid disabled:opacity-40" onClick={()=>restart(()=>setRefresh(n=>n+1))} disabled={busy}>Refresh</button>
        </div>
        {busy && <p role="status" className="py-6">Checking the drop calendar…</p>}
        {err && <p role="alert" className="py-6 text-red-300">{err}</p>}
        {result?.source === "unconfigured" && <p role="status" className="py-6 text-amber-200">Live feed not configured. Add a server-side OpenSea API key. No sample mints are shown as live.</p>}
        {result?.source === "opensea-drops" && <>
          <p role="status" className="py-4 text-sm text-[#b4b5cd]">{result.partial ? "Partial scan. Some calendar pages could not be included. " : ""}Showing {rows.length} public zero-price stages from the pages checked. This is not a complete index of all chains or drops.</p>
          {rows.length === 0 && <p className="py-6">No matching stages found in the calendar results.</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(drop=><NFTCard key={drop.id} nft={drop} />)}</div>
        </>}
      </div>
    </main></>;
}
