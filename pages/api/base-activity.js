import {basePool,readBaseActivity,readBaseStatus} from "../../lib/base-pg.mjs";

let pool;
export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed."});}
  const url=process.env.BASE_PILOT_READ_DB_URL;
  if(!url) return res.status(200).json({enabled:false,items:[]});
  try{
    pool ??= basePool(url);
    const [status,items]=await Promise.all([readBaseStatus(pool),readBaseActivity(pool)]);
    res.setHeader("Cache-Control","public, s-maxage=15");
    return res.status(200).json({enabled:true,classification:"price_unverified",...status,items});
  }catch{return res.status(503).json({enabled:true,error:"Base activity is temporarily unavailable."});}
}
