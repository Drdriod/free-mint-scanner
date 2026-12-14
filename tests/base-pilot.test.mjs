import test from "node:test";
import assert from "node:assert/strict";
import {scanBase,createBaseRpc,parseBaseWatchlist} from "../lib/base-pilot.mjs";
import p from "../lib/v3-mint-parser.cjs";

const hash="0x"+"ab".repeat(32), address="0x"+"ac".repeat(20);
const log={address,transactionHash:hash,blockNumber:"0x4f",logIndex:"0x01",data:"0x",
  topics:[p.TOPIC_TRANSFER,p.ZERO_TOPIC,"0x"+"3".repeat(64),"0x"+"0".repeat(63)+"1"]};
const rpc=async (method,args)=>{
 if(method==="eth_chainId")return "0x2105";
 if(method==="eth_blockNumber")return "0x64";
 assert.equal(args[0].fromBlock,"0x4d");assert.equal(args[0].toBlock,"0x50");
 return args[0].topics[0]===p.TOPIC_TRANSFER?[log,log,{...log,topics:log.topics.slice(0,3)}]:[];
};
test("Base scan respects depth/range, deduplicates logs, and never asserts price",async()=>{
 let row;const result=await scanBase({rpc,readCursor:async()=>null,commit:async payload=>{row=payload}});
 assert.deepEqual(result,{indexedTo:80,safeTip:80,observed:1});
 assert.equal(row.rows[0].contract,address);assert.equal(row.rows[0].type,"erc721");
 assert(!Object.hasOwn(row.rows[0],"price"));assert(!Object.hasOwn(row.rows[0],"recipient"));
});
test("asserts Base chain identity before reading or writing",async()=>{
 let calls=0;await assert.rejects(scanBase({rpc:async()=> "0x1",readCursor:async()=>{calls++;},commit:async()=>{calls++;}}),/not Base/);
 assert.equal(calls,0);
});
test("provider failure never commits a partially fetched cursor",async()=>{
 let commits=0;const fail=async (method,args)=>{if(method==="eth_getLogs"&&Array.isArray(args[0].topics[0]))throw new Error("provider limited");return rpc(method,args);};
 await assert.rejects(scanBase({rpc:fail,readCursor:async()=>null,commit:async()=>{commits++;}}),/limited/);
 assert.equal(commits,0);
});
test("resumes from durable cursor and doesn't re-fetch once caught up",async()=>{
 let requestCount=0;const seen=async (...args)=>{requestCount++;return rpc(...args);};
 let committed;await scanBase({rpc:seen,readCursor:async()=>80,commit:async row=>{committed=row}});
 assert.equal(requestCount,2);assert.equal(committed.cursor,80);assert.deepEqual(committed.rows,[]);
});
test("HTTPS RPC client uses only passed read methods and reports provider errors",async()=>{
 assert.throws(()=>createBaseRpc("http://example.test"),/HTTPS/);
 const send=createBaseRpc("https://example.test",async (_url,req)=>{
   assert.equal(req.redirect,"error");assert.equal(JSON.parse(req.body).method,"eth_chainId");
   return Response.json({jsonrpc:"2.0",id:1,error:{code:-32000}});
 });
 await assert.rejects(send("eth_chainId",[]),/rejected/);
});

test("validated watchlist only shows observations for configured contracts", async()=>{
 const contracts=parseBaseWatchlist(address+","+address.toUpperCase());
 assert.deepEqual(contracts,[address]);
 assert.throws(()=>parseBaseWatchlist("unknown"),/valid contract/);
 let payload;
 const scoped=async (method,args)=>{
   if(method==="eth_getLogs")assert.equal(args[0].address,address);
   const found=await rpc(method,args);
   return Array.isArray(found)?[...found,{...log,address:"0x"+"de".repeat(20),logIndex:"0x02"}]:found;
 };
 await scanBase({rpc:scoped,contracts,readCursor:async()=>null,commit:async v=>{payload=v}});
 assert.equal(payload.rows.length,1);
});
