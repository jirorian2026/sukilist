// GET /l/:id — リスト公開ページ（J3デザイン）
// タイトルブロック（作成者・タイトル・紹介文・件数）＋項目カード＋最下部CTA。
// OGPメタタグをサーバー側で差し込むため Function で描画する。
import { esc } from "../_lib/util.js";

function itemImageSrc(item, origin) {
  if (!item.image) return "";
  if (item.image.type === "upload") return item.image.src;
  if (item.image.type === "asset") return "https://jirorian2026.github.io/sukilist/" + item.image.src;
  if (item.image.type === "url") return item.image.src;
  return "";
}

export async function onRequestGet({ request, env, params }) {
  const raw = await env.LISTS.get("list:" + params.id);
  const origin = new URL(request.url).origin;
  if (!raw) return new Response(notFoundPage(), { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
  const list = JSON.parse(raw);
  if (list.status !== "public")
    return new Response(removedPage(), { status: 410, headers: { "content-type": "text/html; charset=utf-8" } });

  const pageUrl = origin + "/l/" + list.id;
  const ogImg = origin + "/og/" + list.id + ".png";
  const desc = list.intro || list.items.map((i) => i.name).join("、");
  const dasen = list.mode === "dasen";

  const cards = list.items
    .map((item, i) => {
      const src = itemImageSrc(item, origin);
      const visual = src
        ? `<img src="${esc(src)}" alt="${esc(item.name)}">`
        : `<div class="tile">${esc([...item.name].slice(0, 2).join(""))}</div>`;
      const badge = dasen ? `<span class="badge">${i + 1}番</span>` : "";
      return `<article class="item-card">
        <div class="item-photo">${visual}${badge}</div>
        <div class="item-body">
          ${item.category ? `<span class="cat">${esc(item.category)}</span>` : ""}
          <h3>${esc(item.name)}</h3>
          ${item.comment ? `<p>${esc(item.comment)}</p>` : ""}
        </div>
      </article>`;
    })
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(list.title)} | 好きリスト</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="好きリスト">
<meta property="og:title" content="${esc(list.title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(pageUrl)}">
<meta property="og:image" content="${esc(ogImg)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(list.title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(ogImg)}">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header class="site-header"><a href="/" class="logo"><span class="heart">♥</span> 好きリスト</a></header>
<main class="wrap">
  <section class="title-block">
    ${list.creator ? `<p class="creator">${esc(list.creator)} さんのリスト</p>` : ""}
    <h1>${esc(list.title)}</h1>
    ${list.intro ? `<p class="intro">${esc(list.intro)}</p>` : ""}
    <p class="meta">${list.count}件${dasen ? "・打線" : "・順位なし"}</p>
  </section>
  <section class="items">${cards}</section>
  <section class="cta-block">
    <p class="catch">あなたの"好き"をリストに。</p>
    <a class="btn-primary" href="/">自分もリストを作る</a>
    <p class="note">登録不要。ひとつから作れます。</p>
  </section>
  <p class="report-line"><button id="reportBtn" class="linklike">このリストを通報する</button></p>
</main>
<footer class="site-footer"><a href="/about.html">このサイトについて・削除申請</a></footer>
<script>
document.getElementById("reportBtn").addEventListener("click", async () => {
  if (!confirm("このリストを通報しますか？")) return;
  const r = await fetch("/api/lists/${esc(list.id)}/report", { method: "POST" });
  alert(r.ok ? "通報を受け付けました。ありがとうございました。" : "通報に失敗しました。時間をおいてお試しください。");
});
</script>
</body>
</html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}

function removedPage() {
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>公開停止中 | 好きリスト</title><link rel="stylesheet" href="/style.css"></head><body><main class="wrap center"><h1>このリストは公開を停止しています</h1><p><a href="/">トップへ戻る</a></p></main></body></html>`;
}
function notFoundPage() {
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>見つかりません | 好きリスト</title><link rel="stylesheet" href="/style.css"></head><body><main class="wrap center"><h1>リストが見つかりませんでした</h1><p><a href="/">トップへ戻る</a></p></main></body></html>`;
}
