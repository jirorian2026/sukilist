// GET /og/:id.png — X共有カード画像（1200x630 PNG）をサーバー生成する。
// 生成結果は KV にキャッシュし、2回目以降は即返す。
import { renderCardPng } from "../_lib/card.js";

export async function onRequestGet({ request, env, params }) {
  const id = String(params.id).replace(/\.png$/, "");
  const raw = await env.LISTS.get("list:" + id);
  if (!raw) return new Response("not found", { status: 404 });
  const list = JSON.parse(raw);
  if (list.status !== "public") return new Response("gone", { status: 410 });

  const cacheKey = "og:" + id;
  const cached = await env.LISTS.get(cacheKey, "arrayBuffer");
  if (cached) {
    return new Response(cached, {
      headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
    });
  }
  const origin = new URL(request.url).origin;
  const png = await renderCardPng(list, origin);
  // キャッシュ保存はレスポンスをブロックしない範囲でベストエフォート
  try {
    await env.LISTS.put(cacheKey, png);
  } catch {}
  return new Response(png, {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
