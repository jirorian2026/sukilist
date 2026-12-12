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

// Google Custom Search（画像検索）。環境変数 GOOGLE_CSE_KEY / GOOGLE_CSE_CX がある時だけ使う
async function cseResults(q, env) {
  if (!env?.GOOGLE_CSE_KEY || !env?.GOOGLE_CSE_CX) return [];
  const api =
    "https://www.googleapis.com/customsearch/v1?searchType=image&num=10&safe=active" +
    "&key=" + encodeURIComponent(env.GOOGLE_CSE_KEY) +
    "&cx=" + encodeURIComponent(env.GOOGLE_CSE_CX) +
    "&q=" + encodeURIComponent(q);
  const res = await fetch(api, UA);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.items || [])
    .filter((it) => it.link && /^https:\/\//.test(it.link))
    .map((it) => ({
      src: it.image?.thumbnailLink || it.link,
      full: it.link,
      alt: it.title || "",
      license: "",
    }));
}

// Serper（Google画像検索の結果を返すAPI）。環境変数 SERPER_API_KEY がある時だけ使う
async function serperResults(q, env) {
  if (!env?.SERPER_API_KEY) return [];
  const res = await fetch("https://google.serper.dev/images", {
    method: "POST",
    headers: { "X-API-KEY": env.SERPER_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ q, num: 20, gl: "jp", hl: "ja" }),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.images || [])
    .filter((it) => it.imageUrl && /^https:\/\//.test(it.imageUrl))
    .map((it) => ({
      src: it.thumbnailUrl || it.imageUrl,
      full: it.imageUrl,
      alt: it.title || "",
      license: "",
    }));
}

export async function onRequestGet({ request, env }) {
  const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 60);
  if (!q) return json({ results: [] });
  const [serper, cse, reps, commons] = await Promise.all([
    serperResults(q, env).catch(() => []),
    cseResults(q, env).catch(() => []),
    wikiRepresentatives(q),
    commonsResults(q).catch(() => []),
  ]);
  const seen = new Set();
  const merged = [];
  for (const r of [...serper, ...cse, ...reps, ...commons]) {
    const key = r.full || r.src;
    if (seen.has(key) || seen.has(r.src)) continue;
    seen.add(key); seen.add(r.src);
    merged.push(r);
  }
  return json({ results: merged.slice(0, 18) });
}
