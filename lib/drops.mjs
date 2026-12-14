export const CHAIN_NAMES = {
  ethereum: "Ethereum", base: "Base", polygon: "Polygon", arbitrum: "Arbitrum",
  optimism: "Optimism", avalanche: "Avalanche", b3: "B3", bera: "Berachain",
  blast: "Blast", flow: "Flow", ink: "Ink", linea: "Linea", ronin: "Ronin",
  soneium: "Soneium", unichain: "Unichain", zora: "Zora"
};
const slugPattern = /^[a-z0-9][a-z0-9_-]{0,159}$/i;
const isZero = (price) => typeof price === "string" && /^0+(?:\.0+)?$/.test(price);
const asTime = (date) => typeof date === "string" ? Date.parse(date) : NaN;
function openSeaDropUrl(value, slug) {
  try {
    const url = new URL(value);
    if (url.origin !== "https://opensea.io" || url.username || url.password) return null;
    if (url.pathname !== "/mint/" + slug && url.pathname !== "/collection/" + slug) return null;
    return url.origin + url.pathname;
  } catch { return null; }
}
export function normalizeDrops(drops, now = Date.now()) {
  const result = new Map();
  for (const drop of drops) {
    if (!drop || !slugPattern.test(drop.collection_slug ?? "") || !slugPattern.test(drop.chain ?? "")) continue;
    const slug = drop.collection_slug;
    const link = openSeaDropUrl(drop.opensea_url, slug);
    if (!link) continue;
    const live = drop.is_minting === true;
    if (!live && drop.is_minting !== false) continue;
    const stage = live ? drop.active_stage : drop.next_stage;
    if (!stage || stage.stage_type !== "public_sale" || !isZero(stage.price)) continue;
    const start = asTime(stage.start_time), end = asTime(stage.end_time);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end <= now) continue;
    if (live ? start > now : start <= now) continue;
    const chain = drop.chain.toLowerCase();
    const id = chain + ":" + slug + ":" + (stage.uuid || start);
    result.set(id, {
      id, chain, name: typeof drop.collection_name === "string" ? drop.collection_name.trim().slice(0, 160) || slug : slug,
      status: live ? "live" : "upcoming", link, starts_at: new Date(start).toISOString(),
      ends_at: new Date(end).toISOString()
    });
  }
  return [...result.values()].sort((a,b) => {
    if (a.status !== b.status) return a.status === "live" ? -1 : 1;
    return (a.status === "live" ? a.ends_at : a.starts_at).localeCompare(b.status === "live" ? b.ends_at : b.starts_at);
  });
}
export async function getDropPage(type, key, chain, fetcher = fetch, cursor) {
  const url = new URL("https://api.opensea.io/api/v2/drops");
  url.searchParams.set("type", type);
  url.searchParams.set("limit", "50");
  if (chain !== "all") url.searchParams.set("chains", chain);
  if (cursor) url.searchParams.set("cursor", cursor);
  const response = await fetcher(url, { headers: { accept: "application/json", "x-api-key": key },
    redirect: "error", signal: AbortSignal.timeout(4500) });
  if (!response.ok) throw new Error("OpenSea status " + response.status);
  const data = await response.json();
  if (!Array.isArray(data?.drops)) throw new Error("OpenSea returned an unexpected drop feed");
  return { drops: data.drops, next: typeof data.next === "string" && data.next.length <= 512 ? data.next : null };
}
export async function getCalendarFeed(key, chain, fetcher = fetch) {
  async function scan(type) {
    const first = await getDropPage(type, key, chain, fetcher);
    if (!first.next) return { drops: first.drops, partial: false };
    try {
      const next = await getDropPage(type, key, chain, fetcher, first.next);
      return { drops: [...first.drops, ...next.drops], partial: Boolean(next.next) };
    } catch {
      return { drops: first.drops, partial: true };
    }
  }
  const results = await Promise.allSettled([scan("featured"),scan("upcoming")]);
  const pages = results.filter(r => r.status === "fulfilled").map(r => r.value);
  if (!pages.length) throw new Error("No OpenSea calendar response");
  const rows = pages.flatMap(p => p.drops).filter(d => chain === "all" || d?.chain === chain);
  return { items: normalizeDrops(rows).slice(0, 60), partial: pages.length !== results.length || pages.some(p => p.partial) };
}
