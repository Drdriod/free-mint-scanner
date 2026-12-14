import {basePool,readBaseStatus} from "../../lib/base-pg.mjs";

export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed."});}
  const url=process.env.BASE_PILOT_READ_DB_URL;
  if(!url) return res.status(200).json({calendar:"independent",basePilot:"disabled",database:"not_configured",worker:"disabled"});
  let pool;
  try{
    pool=basePool(url);
    const {worker,indexedThrough,safeTip}=await readBaseStatus(pool);
    return res.status(worker==="live"?200:503).json({basePilot:"enabled",database:"ok",worker,indexedThrough,safeTip});
  }catch{return res.status(503).json({basePilot:"enabled",database:"error",worker:"unknown"});}
  finally{await pool?.end();}
}
