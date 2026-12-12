// GET /api/images?q=xxx — 写真候補検索（Wikimedia Commons）
// 利用条件の確認できる素材として、自由ライセンスの Commons 画像だけを返す。
// 本体優先のキュレーション候補（クライアント側カタログ）が主で、
// これはカタログに無い名前向けの汎用フォールバック。
import { json } from "../_lib/util.js";

// 周辺機器など「本体でないもの」を示す語（タイトルに含まれたら後順位にする）
const DEMOTE = ["controller", "cable", "headset", "case", "stand", "charger", "コントローラー", "ケーブル", "ヘッドセット", "ケース", "スタンド", "充電"];

export async function onRequestGet({ request }) {
  const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 60);
  if (!q) return json({ results: [] });
  const api =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search" +
    "&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=640" +
    "&gsrsearch=" + encodeURIComponent("filetype:bitmap " + q);
  const res = await fetch(api, { headers: { "user-agent": "SukiList/0.1 (photo candidate search)" } });
  if (!res.ok) return json({ results: [] }, 200);
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  const results = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/^image\/(jpeg|png|webp)$/.test(ii.mime || "")) continue;
    if ((ii.width || 0) < 400 || (ii.height || 0) < 300) continue;
    const license = ii.extmetadata?.LicenseShortName?.value || "";
    results.push({
      src: ii.thumburl || ii.url,
      full: ii.url,
      alt: (p.title || "").replace(/^File:/, "").replace(/\.[a-z]+$/i, ""),
      license,
      demote: DEMOTE.some((w) => (p.title || "").toLowerCase().includes(w)),
    });
  }
  results.sort((a, b) => Number(a.demote) - Number(b.demote));
  return json({ results: results.slice(0, 18).map(({ demote, ...r }) => r) });
}
