import { CHAIN_NAMES } from "../lib/drops.mjs";

export default function NFTCard({ nft }) {
  const date = nft.status === "live" ? nft.ends_at : nft.starts_at;
  const label = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(date));
  return <article className="rounded border border-border bg-panel p-4">
    <p className="text-xs text-acid">{nft.status === "live" ? "LIVE PUBLIC STAGE" : "UPCOMING PUBLIC STAGE"}</p>
    <h2 className="mt-2 break-words text-lg font-bold">{nft.name}</h2>
    <p className="mt-2 text-sm text-[#b4b5cd]">{CHAIN_NAMES[nft.chain] || nft.chain} · Zero mint price · Fees may apply</p>
    <p className="mt-2 text-sm">{nft.status === "live" ? "Ends " : "Starts "}{label} UTC</p>
    <a href={nft.link} className="mt-4 inline-block text-sm font-semibold text-acid underline" target="_blank" rel="noopener noreferrer">Review on OpenSea</a>
  </article>;
}
