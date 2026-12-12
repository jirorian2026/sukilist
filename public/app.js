// 好きリスト フロントエンド
// 作成フローはB案：全件の行が縦に並び、済んだ項目は畳まれ、今の項目だけ開く。
"use strict";

const ASSET_BASE = "https://sukilist-assets.pages.dev/";
function dispSrc(image) { if (!image || !image.src) return ""; return image.type === "asset" ? ASSET_BASE + image.src : image.src; }

/* ---------- 候補カタログ（本体優先キュレーション） ---------- */
function seq(prefix, n) {
  const out = [];
  for (let i = 1; i <= n; i++) out.push("assets/cand/" + prefix + "-" + String(i).padStart(2, "0") + ".webp");
  return out;
}
const CANDS = {
  ps5:     { names: ["PS5", "PlayStation 5", "プレイステーション5", "プレステ5", "プレステ"], cat: "ゲーム機", ph: "例：ロードが速くて毎晩遊んでる", note: "PS5本体の写真だけを集めています（コントローラー・ケーブル・ヘッドセット・ソフト単体は除く）", list: ["assets/ps5.webp"].concat(seq("ps5", 15)) },
  love:    { names: ["＝LOVE", "=LOVE", "イコールラブ", "イコラブ"], cat: "アイドル", ph: "例：ライブの多幸感がすごかった", note: "ライブ・ステージの代表ビジュアルを集めています", list: ["assets/love.webp"].concat(seq("love", 12)) },
  dark:    { names: ["ストレンジャー・シングス", "ストレンジャーシングス", "Stranger Things"], cat: "ドラマ", ph: "例：シーズン1の空気感が忘れられない", note: "作品の世界観を表すビジュアルを集めています", list: ["assets/dark.webp"].concat(seq("st", 12)) },
  fun60sp: { names: ["FUN60SP", "FUN60", "MONSGEEK FUN60"], cat: "キーボード", ph: "例：打鍵感が気持ちよすぎる", note: "キーボード本体の写真を集めています", list: ["assets/fun60sp.webp"].concat(seq("kb", 12)) },
  gyoza:   { names: ["浜松餃子", "餃子", "ぎょうざ", "ギョーザ"], cat: "ごはん", ph: "例：もやしと一緒に食べるのが最高", note: "餃子そのものの写真を集めています", list: ["assets/gyoza.webp"].concat(seq("gyoza", 12)) },
  chips:   { names: ["ポテトチップス", "ポテチ"], cat: "お菓子", ph: "例：うすしお一択。開けたら止まらない", note: "", list: ["assets/chips.webp"].concat(seq("chips", 12)) },
  cupmen:  { names: ["カップ麺", "カップラーメン", "カップヌードル"], cat: "ごはん", ph: "例：夜中の背徳感がたまらない", note: "", list: ["assets/cupmen.webp"].concat(seq("cup", 12)) },
  ramen:   { names: ["とんこつラーメン", "豚骨ラーメン", "ラーメン"], cat: "ごはん", ph: "例：チャーシューの枚数が正義", note: "", list: ["assets/ramen.webp"].concat(seq("ramen", 12)) },
  night:   { names: ["浜松の夜景", "夜景"], cat: "場所", ph: "例：帰り道にいつも見上げてる", note: "", list: ["assets/night.svg"] },
  mountain:{ names: ["山の散歩", "散歩", "ハイキング"], cat: "アウトドア", ph: "例：朝の空気がいちばんのご褒美", note: "", list: ["assets/mountain.svg"] },
  camp:    { names: ["キャンプ"], cat: "アウトドア", ph: "例：焚き火を眺めるだけで回復する", note: "", list: ["assets/camp.svg"] },
  book:    { names: ["短編小説集", "小説集", "小説", "本"], cat: "本", ph: "例：寝る前に1話ずつ読むのが習慣", note: "", list: ["assets/book.svg"] },
};

function norm(s) { return (s || "").toLowerCase().replace(/[\s　・=＝]/g, "").trim(); }
function matchKey(name) {
  const n = norm(name);
  if (!n) return "";
  for (const key of Object.keys(CANDS)) {
    for (const alias of CANDS[key].names) {
      const an = norm(alias);
      if (n === an) return key;
      if (an.length >= 3 && n.includes(an)) return key;
    }
  }
  return "";
}

/* ---------- カード描画（HTML版プレビュー。実物はサーバー生成PNG） ---------- */
function rowsFor(count, mode) {
  if (mode === "dasen") return [5, 4];
  if (count <= 5) return [count];
  if (count === 7) return [4, 3];
  return [5, 5];
}
function renderCard(el, list) {
  const rows = rowsFor(list.count, list.mode);
  const photoH = rows.length === 1 ? 210 : 96;
  const bandH = rows.length === 1 ? 34 : 30;
  const nameFs = rows.length === 1 ? 15 : 12.5;
  let idx = 0;
  let html = "";
  rows.forEach((cols) => {
    html += `<div class="row">`;
    for (let c = 0; c < cols; c++) {
      const item = list.items[idx];
      const src = dispSrc(item.image);
      const visual = src
        ? `<img src="${src}" alt="">`
        : `<div class="tile-init">${[...item.name].slice(0, 2).join("")}</div>`;
      const badge = list.mode === "dasen" ? `<span class="badge">${idx + 1}番</span>` : "";
      html += `<div class="cell"><div class="photo" style="height:${photoH}px">${visual}${badge}</div>` +
        `<div class="nameband" style="height:${bandH}px;font-size:${nameFs}px">${(item.cardName || item.name)}</div></div>`;
      idx++;
    }
    html += `</div>`;
  });
  html += `<div class="band"><span>${list.title}</span><span>♥ 好きリスト</span></div>`;
  el.innerHTML = html;
}

/* ---------- 状態 ---------- */
const COUNTS = [
  { label: "1件", count: 1, mode: "normal" },
  { label: "3件", count: 3, mode: "normal" },
  { label: "5件", count: 5, mode: "normal" },
  { label: "7件", count: 7, mode: "normal" },
  { label: "10件", count: 10, mode: "normal" },
  { label: "打線9件", count: 9, mode: "dasen" },
];
let sel = COUNTS[2]; // 5件
let items = [];
let openIdx = 0;
let createdUrl = "";

function newItem() {
  return { name: "", cardName: "", comment: "", match: "", remote: null, remoteFor: "", shown: 9, image: { type: "tile" } };
}
function resetItems() {
  items = Array.from({ length: sel.count }, newItem);
  openIdx = 0;
}

/* ---------- 画面遷移 ---------- */
const views = { top: document.getElementById("viewTop"), create: document.getElementById("viewCreate"), done: document.getElementById("viewDone") };
function show(name) {
  for (const k of Object.keys(views)) views[k].classList.toggle("hidden", k !== name);
  window.scrollTo(0, 0);
}

/* ---------- トップ ---------- */
renderCard(document.getElementById("sampleCard"), {
  title: "今年ハマったベスト5", count: 5, mode: "normal",
  items: [
    { name: "GTA6", image: { type: "url", src: "https://image.api.playstation.com/vulcan/ap/rnd/202606/1818/4a35c9a8490c69fe89af0f52d4ac0249b230b4fdb12e8469.jpg" } },
    { name: "＝LOVE", image: { type: "url", src: "https://equal-love.jp/static/equallove/official/feature/tokyoDome202701_86qcm53x/image/kv.jpg" } },
    { name: "Muse", image: { type: "url", src: "https://img-v2.sbbit.jp/article/image/188153/bit202611061712280868.jpg" } },
    { name: "麻辣湯", image: { type: "url", src: "https://newsatcl-pctr.c.yimg.jp/t/iwiz-yn/rpr/nakajimakei/02703707/title-1787963756983.jpeg?exp=10800" } },
    { name: "名古屋", image: { type: "url", src: "https://d2yuneokf1xzk4.cloudfront.net/nap-camp-files/wp-uploads/mag/2026/08/pixta_139468752_S.jpg" } },
  ],
});
document.getElementById("startBtn").addEventListener("click", () => { resetItems(); renderCreate(); show("create"); });
document.getElementById("backBtn").addEventListener("click", () => show("top"));

/* ---------- 作成画面 ---------- */
const chipsBox = document.getElementById("countChips");
COUNTS.forEach((c) => {
  const b = document.createElement("button");
  b.className = "chip" + (c === sel ? " active" : "");
  b.textContent = c.label;
  b.addEventListener("click", () => {
    sel = c;
    chipsBox.querySelectorAll(".chip").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    resetItems();
    renderItems();
  });
  chipsBox.appendChild(b);
});

function candidatesFor(item) {
  const remote = item.remote ? item.remote.map((r) => ({ type: "url", src: r.full || r.src, thumb: r.src, alt: r.alt })) : [];
  if (item.match) {
    // 公式画像（検索結果）を先頭に、カタログ写真はその後ろに続ける
    const assets = CANDS[item.match].list.map((src) => ({ type: "asset", src }));
    return remote.concat(assets);
  }
  return remote;
}

let fetchTimer = null;
async function fetchRemoteNow(item, idx) {
  clearTimeout(fetchTimer);
  if (item.name.trim().length < 2 || item.remoteFor === item.name) return;
  const target = item.name;
  try {
    const r = await fetch("/api/images?q=" + encodeURIComponent(target.trim()));
    const data = await r.json();
    if (item.name !== target) return; // 取得中に入力が変わったら結果を捨てる
    item.remote = data.results || [];
    item.remoteFor = item.name;
  } catch {
    if (item.name !== target) return;
    item.remote = []; item.remoteFor = item.name;
  }
  if (openIdx === idx) renderItems(false);
}
function scheduleRemoteFetch(item, idx) {
  // 打ち込み途中では始めない。入力が止まってから1.5秒後にだけ自動で探す
  clearTimeout(fetchTimer);
  fetchTimer = setTimeout(() => fetchRemoteNow(item, idx), 1500);
}

function renderCreate() { renderItems(); }

function renderItems(focus = true) {
  const box = document.getElementById("itemsBox");
  box.innerHTML = "";
  items.forEach((item, idx) => {
    if (idx === openIdx) box.appendChild(editorRow(item, idx));
    else box.appendChild(doneRow(item, idx));
  });
  updateFinish();
  if (focus) {
    const input = box.querySelector(".open .name-input");
    if (input) input.focus();
  }
}

function doneRow(item, idx) {
  const div = document.createElement("div");
  div.className = "item-row done";
  const src = dispSrc(item.image);
  const thumb = src
    ? `<img class="thumb" src="${src}" alt="">`
    : `<span class="thumb tile">${item.name ? [...item.name].slice(0, 2).join("") : (idx + 1)}</span>`;
  div.innerHTML = `${thumb}<span class="nm">${item.name || (idx + 1) + "件目（未入力）"}</span><span class="edit">編集</span>`;
  div.addEventListener("click", () => { openIdx = idx; renderItems(); });
  return div;
}

function editorRow(item, idx) {
  const div = document.createElement("div");
  div.className = "item-row open";
  if (item.name.trim().length >= 2 && item.remoteFor !== item.name) scheduleRemoteFetch(item, idx);
  const dasen = sel.mode === "dasen";
  const cands = candidatesFor(item);
  const shownCands = cands.slice(0, item.shown);
  const cat = item.match ? CANDS[item.match] : null;
  const showCardName = item.name.length > 12 || /[〜～]/.test(item.name) || item.cardName;
  const selectedSrc = item.image && item.image.src ? item.image.src : "";

  div.innerHTML = `
    <div class="row-head">${dasen ? (idx + 1) + "番" : (idx + 1) + "件目"}</div>
    <div class="field" style="margin-bottom:8px">
      <input type="text" class="name-input" maxlength="80" placeholder="名前を入力（例：PS5）" value="${escapeAttr(item.name)}">
    </div>
    ${showCardName ? `<div class="field" style="margin-bottom:8px"><label>Xで表示する名前（短く）</label><input type="text" class="cardname-input" maxlength="40" placeholder="カードに収まる短い名前" value="${escapeAttr(item.cardName)}"></div>` : ""}
    <div class="cand-area"></div>
    <div class="alt-actions">
      <label class="btn-sub" style="flex:1">自分の写真をアップロード<input type="file" class="file-input" accept="image/*" hidden></label>
      <button class="btn-sub tile-btn" style="flex:1">写真なし（文字タイル）</button>
    </div>
    <p class="cand-note">アップロードは、ご自身が権利を持っている写真だけにしてください。</p>
    ${selectedSrc ? `<p class="selected-mark">✓ 写真を選択中</p>` : ""}
    <div class="field" style="margin-top:10px">
      <label>ひと言（任意）</label>
      <input type="text" class="comment-input" maxlength="120" placeholder="${cat ? escapeAttr(cat.ph) : "例：ここが好き、という理由をひとこと"}" value="${escapeAttr(item.comment)}">
    </div>
    <button class="btn-primary next-btn" ${idx === items.length - 1 ? "disabled style=opacity:.45" : ""}>${idx === items.length - 1 ? "最後の項目です（下の「完成する」へ）" : "この項目を確定して次へ"}</button>
  `;

  const candArea = div.querySelector(".cand-area");
  if (item.name.trim()) {
    const waiting = item.name.trim().length >= 2 && item.remoteFor !== item.name;
    if (waiting) {
      const p = document.createElement("p");
      p.className = "cand-note";
      p.textContent = "写真の候補を探しています…";
      candArea.appendChild(p);
    } else if (cands.length) {
      const grid = document.createElement("div");
      grid.className = "cand-grid";
      shownCands.forEach((cand) => {
        const b = document.createElement("button");
        b.className = "cand" + (selectedSrc === cand.src ? " selected" : "");
        b.innerHTML = `<img src="${cand.type === "asset" ? ASSET_BASE + cand.src : (cand.thumb || cand.src)}" alt="${escapeAttr(cand.alt || item.name)}" loading="lazy">`;
        b.addEventListener("click", () => {
          item.image = { type: cand.type, src: cand.src };
          if (cat) item.category = cat.cat;
          renderItems(false);
        });
        grid.appendChild(b);
      });
      candArea.appendChild(grid);
      if (cat && cat.note) {
        const p = document.createElement("p");
        p.className = "cand-note";
        p.textContent = cat.note;
        candArea.appendChild(p);
      }
      if (cands.length > item.shown) {
        const more = document.createElement("button");
        more.className = "btn-sub more-btn";
        more.textContent = `もっと見る（あと${cands.length - item.shown}件）`;
        more.addEventListener("click", () => { item.shown += 9; renderItems(false); });
        candArea.appendChild(more);
      }
    } else if (item.remoteFor === item.name) {
      const p = document.createElement("p");
      p.className = "cand-note";
      p.textContent = "写真の候補が見つかりませんでした。自分の写真のアップロードか、文字タイルをお使いください。";
      candArea.appendChild(p);
    } else {
      const p = document.createElement("p");
      p.className = "cand-note";
      p.textContent = "写真の候補を探しています…";
      candArea.appendChild(p);
    }
  }

  const nameInput = div.querySelector(".name-input");
  nameInput.addEventListener("input", () => {
    const v = nameInput.value;
    const changed = v !== item.name;
    item.name = v;
    if (changed) {
      item.match = matchKey(v);
      item.shown = 9;
      scheduleRemoteFetch(item, idx);
      // 候補エリアだけ再描画したいが、入力フォーカス維持のため全体は描き直さない。
      // 名前が変わった場合は少し待ってから候補を更新する。
      clearTimeout(nameInput._t);
      nameInput._t = setTimeout(() => { if (openIdx === idx) renderItems(false); const ni = document.querySelector(".open .name-input"); if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); } }, 600);
    }
    updateFinish();
  });
  nameInput.addEventListener("blur", () => fetchRemoteNow(item, idx));
  nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); fetchRemoteNow(item, idx); } });
  const cn = div.querySelector(".cardname-input");
  if (cn) cn.addEventListener("input", () => { item.cardName = cn.value; });
  div.querySelector(".comment-input").addEventListener("input", (e) => { item.comment = e.target.value; });
  div.querySelector(".tile-btn").addEventListener("click", () => { item.image = { type: "tile" }; renderItems(false); });
  div.querySelector(".file-input").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    item.image = { type: "upload", src: await resizeImage(file) };
    renderItems(false);
  });
  const next = div.querySelector(".next-btn");
  if (next && idx < items.length - 1) next.addEventListener("click", () => { openIdx = idx + 1; renderItems(); });
  return div;
}

function escapeAttr(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 720;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function updateFinish() {
  document.getElementById("finishBtn").disabled = !items.every((i) => i.name.trim());
}

/* ---------- 完成 ---------- */
document.getElementById("finishBtn").addEventListener("click", async () => {
  const btn = document.getElementById("finishBtn");
  btn.disabled = true;
  btn.textContent = "作成中…";
  const payload = {
    title: document.getElementById("listTitle").value.trim(),
    creator: document.getElementById("listCreator").value.trim(),
    intro: document.getElementById("listIntro").value.trim(),
    mode: sel.mode,
    count: sel.count,
    items: items.map((i) => ({
      name: i.name.trim(),
      cardName: i.cardName.trim(),
      comment: i.comment.trim(),
      category: i.category || (i.match ? CANDS[i.match].cat : ""),
      image: i.image,
    })),
  };
  try {
    const r = await fetch("/api/lists", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || "作成に失敗しました");
    createdUrl = data.url;
    const listForCard = { ...payload, title: payload.title || "わたしの好きリスト" };
    renderCard(document.getElementById("doneCard"), listForCard);
    const NUMS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];
    const lines = payload.items.map((it, i) => (payload.mode === "dasen" ? `${i + 1}番 ${it.name}` : `${NUMS[i] || (i + 1) + "."}${it.name}`)).join("\n");
    const text = `【${listForCard.title}】\n${lines}\n【登録不要！URLから自分もリストを作る】\n${createdUrl}\n#好きリスト`;
    document.getElementById("postXBtn").href = "https://x.com/intent/post?text=" + encodeURIComponent(text);
    show("done");
  } catch (e) {
    alert(e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "完成する";
    updateFinish();
  }
});

document.getElementById("editBtn").addEventListener("click", () => { renderItems(false); show("create"); });
document.getElementById("copyBtn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(createdUrl); alert("リンクをコピーしました"); }
  catch { prompt("このリンクをコピーしてください", createdUrl); }
});
document.getElementById("againBtn").addEventListener("click", () => { resetItems(); renderItems(); show("create"); });
