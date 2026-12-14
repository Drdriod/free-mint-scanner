import { CHAIN_NAMES, getCalendarFeed } from "../../lib/drops.mjs";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const chain = req.query.chain ?? "all";
  if (typeof chain !== "string" || (chain !== "all" && !Object.hasOwn(CHAIN_NAMES, chain))) {
    return res.status(400).json({ error: "Unsupported chain filter." });
  }
  const key = process.env.OPENSEA_API_KEY?.trim();
  if (!key || key === "your_opensea_api_key_here") {
    return res.status(200).json({ source: "unconfigured", items: [], partial: false });
  }
  try {
    const result = await getCalendarFeed(key, chain);
    res.setHeader("Cache-Control", "public, s-maxage=30");
    return res.status(200).json({ source: "opensea-drops", fetched_at: new Date().toISOString(), ...result });
  } catch {
    // No upstream body, credentials, or pretend results are returned to the browser.
    return res.status(502).json({ error: "Could not check OpenSea’s drop calendar. Try again shortly." });
  }
}
