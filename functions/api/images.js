// GET /api/images?q=xxx — 写真候補検索
// 構成：①Wikipediaの代表画像（作品のパッケージ・ポスター・ロゴ等、その項目を代表する1枚）
// 　　　②Wikimedia Commons の自由ライセンス画像（複数候補）
// 本体優先のキュレーション候補（クライアント側カタログ）が主で、
// これはカタログに無い名前向けの汎用フォールバック。
import { json } from "../_lib/util.js";

// 周辺機器など「本体でないもの」を示す語（タイトルに含まれたら後順位にする）
const DEMOTE = ["controller", "cable", "headset", "case", "stand", "charger", "コントローラー", "ケーブル", "ヘッドセット", "ケース", "スタンド", "充電"];
const UA = { headers: { "user-agent": "SukiList/0.1 (photo candidate search)" } };

function clean(u) {
  return (u || "").split("?")[0];
}

async function wikiSummary(lang, title) {
  try {
    const sres = await fetch(
      `https://${lang}.wikipedia.org/api/rest_v1/page/summary/` + encodeURIComponent(title.replace(/ /g, "_")),
      UA
    );
    if (!sres.ok) return null;
    const s = await sres.json();
    if (s.type !== "standard") return null;
    const src = clean(s.originalimage?.source || s.thumbnail?.source);
    if (!src || !/^https:\/\/upload\.wikimedia\.org\//.test(src)) return null;
    return { src, full: src, alt: s.title || title, license: "Wikipedia代表画像", rep: true };
  } catch {
    return null;
  }
}

// Wikipedia（ja/en）の代表画像を集める。
// まず入力そのものを記事タイトルとして直接引き（略称・原題はリダイレクトで解決）、
// 次に検索上位を補助として足す。
async function wikiRepresentatives(q) {
  const out = [];
  const add = (r) => {
    if (r && !out.some((x) => x.src === r.src)) out.push(r);
  };
  // 直接引き（ja → en）
  add(await wikiSummary("ja", q));
  add(await wikiSummary("en", q));
  // 検索の最上位1件ずつ（検索エンジンの第1候補はだいたい本体）
  for (const lang of ["ja", "en"]) {
    try {
      const api =
        `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&generator=search` +
        `&gsrnamespace=0&gsrlimit=3&gsrsearch=` + encodeURIComponent(q);
      const res = await fetch(api, UA);
      if (!res.ok) continue;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {}).sort((a, b) => a.index - b.index);
      if (pages[0]) add(await wikiSummary(lang, pages[0].title));
    } catch { /* 言語単位の失敗は無視 */ }
  }
  return out.slice(0, 3);
}

async function commonsResults(q) {
  const api =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search" +
    "&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=640" +
    "&gsrsearch=" + encodeURIComponent("filetype:bitmap " + q);
  const res = await fetch(api, UA);
  if (!res.ok) return [];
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
  return results.map(({ demote, ...r }) => r);
}

export async function onRequestGet({ request }) {
  const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 60);
  if (!q) return json({ results: [] });
  const [reps, commons] = await Promise.all([wikiRepresentatives(q), commonsResults(q).catch(() => [])]);
  const seen = new Set(reps.map((r) => r.src));
  const merged = [...reps];
  for (const r of commons) {
    if (seen.has(r.src) || seen.has(r.full)) continue;
    seen.add(r.src);
    merged.push(r);
  }
  return json({ results: merged.slice(0, 18) });
}
