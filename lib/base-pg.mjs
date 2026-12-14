import pg from "pg";
export function basePool(url) {
  const parsed = new URL(url);
  if (!["postgresql:","postgres:"].includes(parsed.protocol)) throw new Error("Use a PostgreSQL URL");
  // Do not let a URL option silently replace our verified TLS configuration.
  for (const name of ["ssl","sslmode","sslcert","sslkey","sslrootcert"]) parsed.searchParams.delete(name);
  const loopback = ["127.0.0.1","localhost","[::1]"].includes(parsed.hostname);
  const pool = new pg.Pool({connectionString:parsed.toString(), max:2, connectionTimeoutMillis:3500,
    query_timeout:6000, idleTimeoutMillis:10000, ssl:loopback?false:{rejectUnauthorized:true}});
  pool.on("error", () => console.error("Base pilot database connection interrupted"));
  return pool;
}
export function makeBaseStore(client) {
  return {
    async readCursor() {
      const row = (await client.query("SELECT cursor_block FROM mint_base_pilot.state WHERE id = 1")).rows[0];
      return row?.cursor_block == null ? null : Number(row.cursor_block);
    },
    async commit({rows,cursor,safeTip,observedAt}) {
      await client.query("BEGIN");
      try {
        if (rows.length) {
          await client.query(`INSERT INTO mint_base_pilot.observations (tx_hash, log_index, contract, block_number, standard, indexed_at)
            SELECT x.tx_hash,x.log_index,x.contract,x.height,x.standard,$6 FROM unnest($1::text[],$2::bigint[],$3::text[],$4::bigint[],$5::text[]) AS x(tx_hash,log_index,contract,height,standard)
            ON CONFLICT (tx_hash,log_index) DO NOTHING`,
          [rows.map(r=>r.txHash), rows.map(r=>r.logIndex), rows.map(r=>r.contract), rows.map(r=>r.height), rows.map(r=>r.type), observedAt]);
        }
        await client.query(`INSERT INTO mint_base_pilot.state (id,cursor_block,safe_tip,last_success)
          VALUES (1,$1,$2,$3) ON CONFLICT (id) DO UPDATE SET cursor_block=excluded.cursor_block,
          safe_tip=excluded.safe_tip,last_success=excluded.last_success`,[cursor,safeTip,observedAt]);
        await client.query("DELETE FROM mint_base_pilot.observations WHERE indexed_at < NOW() - INTERVAL '48 hours'");
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK").catch(()=>{});
        throw err;
      }
    }
  };
}
export async function readBaseStatus(db) {
  const row = (await db.query("SELECT cursor_block,safe_tip,last_success FROM mint_base_pilot.state WHERE id=1")).rows[0];
  if (!row) return {worker:"not_started"};
  const ageSec=Math.max(0,Math.floor((Date.now()-new Date(row.last_success).getTime())/1000));
  return {worker:ageSec>60?"stale":"live",indexedThrough:row.cursor_block,safeTip:row.safe_tip,lastSuccess:row.last_success};
}
export async function readBaseActivity(db) {
  const {rows} = await db.query(`SELECT contract,standard,count(*)::int AS observations,max(block_number) AS latest_block
    FROM mint_base_pilot.observations WHERE indexed_at >= NOW() - INTERVAL '24 hours'
    GROUP BY contract,standard ORDER BY latest_block DESC, contract ASC, standard ASC LIMIT 30`);
  return rows;
}
