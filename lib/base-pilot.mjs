import parser from "./v3-mint-parser.cjs";

export const BASE_ID = 8453;
export const DEPTH = 20;
export const BATCH = 4;
const ADDRESS = /^0x[0-9a-f]{40}$/i;
const HASH = /^0x[0-9a-f]{64}$/i;
const HEX = /^0x[0-9a-f]+$/i;
const num = value => {
  if (typeof value !== "string" || !HEX.test(value)) throw new Error("Invalid RPC number");
  const n = Number(BigInt(value));
  if (!Number.isSafeInteger(n)) throw new Error("RPC number exceeds safe range");
  return n;
};
const hex = n => "0x" + n.toString(16);
const blacklisted = new Set(["0x495f947276749ce646f68ac8c248420045cb7b5e"]);
export function parseBaseWatchlist(configured = "") {
  const contracts = [...new Set(configured.split(",").map(x=>x.trim().toLowerCase()).filter(Boolean))].sort();
  if (contracts.length > 10 || contracts.some(x=>!ADDRESS.test(x))) throw new Error("Base watchlist must contain at most ten valid contract addresses");
  return contracts;
}
export async function scanBase({ rpc, readCursor, commit, now = () => new Date(), contracts = [] }) {
  const chainId = num(await rpc("eth_chainId", []));
  if (chainId !== BASE_ID) throw new Error("RPC is not Base mainnet");
  const tip = num(await rpc("eth_blockNumber", []));
  const safeTip = tip - DEPTH;
  const cursor = await readCursor();
  const start = cursor == null ? Math.max(0, safeTip - BATCH + 1) : cursor + 1;
  const end = Math.min(safeTip, start + BATCH - 1);
  if (end < start) {
    await commit({cursor, safeTip, rows: [], observedAt:now()});
    return {indexedTo:cursor, safeTip, observed:0};
  }
  const bounds = {fromBlock:hex(start),toBlock:hex(end),...(contracts.length?{address:contracts.length===1?contracts[0]:contracts}:{})};
  const pages = await Promise.all([parser.FILTER_721, parser.FILTER_1155].map(filter =>
    rpc("eth_getLogs", [{...bounds, ...filter}])
  ));
  const unique = new Map();
  for (const page of pages) {
    if (!Array.isArray(page)) throw new Error("Invalid RPC log page");
    for (const raw of page) {
      if (raw?.removed || !ADDRESS.test(raw?.address ?? "") || !HASH.test(raw?.transactionHash ?? "")
        || !Array.isArray(raw.topics) || !raw.topics.every(t => typeof t==="string" && HASH.test(t))
        || typeof raw.data!=="string" || !/^0x(?:[0-9a-f]{2})*$/i.test(raw.data)) continue;
      const height = num(raw.blockNumber), logIndex = num(raw.logIndex);
      if (height < start || height > end) throw new Error("RPC returned a log outside the requested range");
      const m = parser.parseMintLog(raw);
      if (!m || blacklisted.has(m.contract) || (contracts.length && !contracts.includes(m.contract))) continue;
      const row = {contract:m.contract, txHash:m.txHash, logIndex, height, type:m.standard};
      unique.set(m.txHash+":"+logIndex,row);
    }
  }
  const rows = [...unique.values()];
  await commit({cursor:end, safeTip, rows, observedAt:now()});
  return {indexedTo:end, safeTip, observed:rows.length};
}

export function createBaseRpc(url, fetcher=fetch) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Use an HTTPS Base RPC URL");
  return async (method, params) => {
    const res = await fetcher(parsed, {method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),redirect:"error",signal:AbortSignal.timeout(6500)});
    if (!res.ok) throw new Error("Base RPC HTTP " + res.status);
    const value = await res.json();
    if (value?.error || value?.id !== 1 || !Object.hasOwn(value,"result")) throw new Error("Base RPC rejected the request");
    return value.result;
  };
}
