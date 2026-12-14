import {setTimeout as sleep} from "node:timers/promises";
import {basePool,makeBaseStore} from "../lib/base-pg.mjs";
import {createBaseRpc,scanBase,parseBaseWatchlist} from "../lib/base-pilot.mjs";

const {BASE_PILOT_WRITE_DB_URL,BASE_PILOT_RPC_HTTPS}=process.env;
if (!BASE_PILOT_WRITE_DB_URL || !BASE_PILOT_RPC_HTTPS) {
  console.error("Set BASE_PILOT_WRITE_DB_URL and BASE_PILOT_RPC_HTTPS in the worker only.");
  process.exit(1);
}
const contracts=parseBaseWatchlist(process.env.BASE_PILOT_WATCHLIST);
const rpc=createBaseRpc(BASE_PILOT_RPC_HTTPS), pool=basePool(BASE_PILOT_WRITE_DB_URL);
let stopping=false, failing=0, catchingUp=false;
for (const event of ["SIGINT","SIGTERM"]) process.on(event,()=>{stopping=true;});
try {
  do {
    let client;
    try {
      client=await pool.connect();
      const lock=await client.query("SELECT pg_try_advisory_lock(845301) AS got");
      if(!lock.rows[0]?.got) throw new Error("Another Base pilot worker has the lock");
      try {
        const report=await scanBase({rpc,contracts,...makeBaseStore(client)});
        console.log(JSON.stringify({chain:"base",...report}));
        failing=0;
        catchingUp=report.indexedTo!=null && report.safeTip>report.indexedTo;
      } finally { await client.query("SELECT pg_advisory_unlock(845301)").catch(()=>{client.release(true);client=null;}); }
    } catch {
      failing++;
      console.error("Base scan failed; cursor not advanced for the failed batch. Check RPC and database configuration.");
      if (process.argv.includes("--once")) process.exitCode=1;
    } finally {client?.release();}
    if(stopping || process.argv.includes("--once")) break;
    await sleep(Math.min(60000,(failing?8000*2**Math.min(failing,3):catchingUp?1500:5500)));
  } while(!stopping);
} finally {await pool.end();}
