import test from "node:test";
import assert from "node:assert/strict";
import { getCalendarFeed, normalizeDrops } from "../lib/drops.mjs";

const now = Date.parse("2026-12-14T16:00:00Z");
const current = { stage_type:"public_sale", price:"0.000",uuid:"stage",start_time:"2026-12-14T15:00:00Z",end_time:"2026-12-14T17:00:00Z" };
const base = { is_minting:true,chain:"base",collection_slug:"project",collection_name:"Project",opensea_url:"https://opensea.io/mint/project",active_stage:current };
test("only genuine current zero-price public stages, not history, paid, unknown or restricted", () => {
  const cases = [{}, {active_stage:{...current,price:"0.00001"}}, {active_stage:{...current,price:"0unknown"}},
    {active_stage:{...current,price:null}}, {active_stage:{...current,stage_type:"presale"}},
    {active_stage:{...current,end_time:"2026-12-14T16:00:00Z"}}, {is_minting:undefined}, {is_minting:false},
    {opensea_url:"https://opensea.io.example/mint/project"}, {opensea_url:"https://opensea.io/mint/another"}];
  cases.forEach(overrides=> { if(Object.keys(overrides).length) assert.deepEqual(normalizeDrops([{...base,...overrides}],now),[]); });
  const x=normalizeDrops([base,base,{...base,chain:"arbitrum"}],now);
  assert.equal(x.length,2); assert.deepEqual(x.map(d=>d.chain),["base","arbitrum"]);
});
test("labels scheduled public stage separately and rejects stale scheduled data", () => {
 const next={...current,start_time:"2026-12-14T16:30:00Z"};
 const item={...base,is_minting:false,active_stage:null,next_stage:next};
 assert.equal(normalizeDrops([item],now)[0].status,"upcoming");
 assert.deepEqual(normalizeDrops([item],Date.parse(next.start_time)),[]);
});
test("uses chain and bounded pagination, does not fake an outage", async () => {
 const urls=[];
 const fetcher=async url=>{ urls.push(url); return url.searchParams.get("type")==="upcoming"
  ? new Response("",{status:502}) : Response.json({drops:[],next:url.searchParams.has("cursor")?null:"cursor-1"}); };
 const feed=await getCalendarFeed("fixture","base",fetcher);
 assert.equal(feed.partial,true); assert.equal(urls.length,3);
 assert(urls.every(u=>u.pathname==="/api/v2/drops"&&u.searchParams.get("chains")==="base"));
 await assert.rejects(getCalendarFeed("fixture","all",async()=>new Response("",{status:401})));
});
