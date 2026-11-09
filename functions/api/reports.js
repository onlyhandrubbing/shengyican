// GET /api/reports — 近 3 天的回報（只有優惠 id、原因、時間，沒有個資）
// 結果在 Cloudflare 邊緣快取 15 分鐘，避免每次開網頁都用掉一次 KV list（免費額度每天 1,000 次）。
const TTL = 900;
export async function onRequestGet({ request, env, waitUntil }){
  const cache = caches.default;
  const key = new Request(new URL("/api/reports", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  const out = [];
  if (env.REPORTS){
    let cursor;
    do {
      const r = await env.REPORTS.list({ prefix: "r:", cursor });
      r.keys.forEach(k => { if (k.metadata) out.push(k.metadata); });
      cursor = r.list_complete ? null : r.cursor;
    } while (cursor);
    out.sort((a, b) => b.ts - a.ts);
  }
  const res = new Response(JSON.stringify({ ok: !!env.REPORTS, reports: out }), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=" + TTL }
  });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
