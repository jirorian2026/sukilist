// X共有カード画像（1200x630 / 2:1）の生成。
// 確定デザイン：全項目の写真＋名前帯（最大2行・帯高さ統一）＋下部オレンジ帯
// （リストタイトル＋♥好きリストロゴ）。段割りは件数で決まる：
//   1件=[1] / 3件=[3] / 5件=[5] / 7件=[4,3] / 10件=[5,5]
//   打線9件=[5,4]（下段は5件幅で中央寄せ、写真の角に打順番号）
import { getFontBuffers } from "./font.js";

export const CARD_W = 1200;
export const CARD_H = 630;
const BAND_H = 64; // 下部オレンジ帯
const ORANGE = "#f97d16";
const ORANGE2 = "#ffa726";
const DARK = "#101014";
const NAMEBG = "#1b1b21";

export function rowsFor(count, mode) {
  if (mode === "dasen") return [5, 4];
  if (count <= 5) return [count];
  if (count === 7) return [4, 3];
  return [5, 5]; // 10
}

function charW(ch, fs) {
  return /[\x00-\xff]/.test(ch) ? fs * 0.56 : fs;
}

function wrapName(text, cellW, fs, maxLines) {
  const lines = [];
  let line = "";
  let w = 0;
  const maxW = cellW - 16;
  for (const ch of text) {
    const cw = charW(ch, fs);
    if (w + cw > maxW && line) {
      lines.push(line);
      line = "";
      w = 0;
      if (lines.length === maxLines) break;
    }
    line += ch;
    w += cw;
  }
  if (lines.length < maxLines && line) lines.push(line);
  // 溢れた場合は最終行を…で切り詰める
  const joined = lines.join("");
  if (joined.length < text.length && lines.length) {
    let last = lines[lines.length - 1];
    while (last && [...last].reduce((a, c) => a + charW(c, fs), 0) + fs > maxW) last = last.slice(0, -1);
    lines[lines.length - 1] = last + "…";
  }
  return lines;
}

function escXml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// items[i].imgData に data URI（または null=文字タイル）を入れた状態で呼ぶ
export function buildCardSvg(list) {
  const rows = rowsFor(list.count, list.mode);
  const contentH = CARD_H - BAND_H;
  const rowH = contentH / rows.length;
  const nameBandH = rows.length === 1 ? 64 : 50;
  const nameFs = rows.length === 1 ? 30 : 26;
  const photoH = rowH - nameBandH;
  const dasen = list.mode === "dasen";
  const colW = CARD_W / Math.max(...rows);

  let cells = "";
  let idx = 0;
  rows.forEach((cols, r) => {
    const y = r * rowH;
    const cellW = dasen ? colW : CARD_W / cols;
    const xOff = dasen ? (CARD_W - cellW * cols) / 2 : 0;
    for (let c = 0; c < cols; c++) {
      const item = list.items[idx];
      const x = xOff + c * cellW;
      const clipId = "cp" + idx;
      const display = item.cardName || item.name;
      cells += `<clipPath id="${clipId}"><rect x="${x}" y="${y}" width="${cellW}" height="${photoH}"/></clipPath>`;
      if (item.imgData) {
        cells += `<g clip-path="url(#${clipId})"><image href="${item.imgData}" x="${x}" y="${y}" width="${cellW}" height="${photoH}" preserveAspectRatio="xMidYMid slice"/></g>`;
      } else {
        const initial = escXml([...item.name].slice(0, 2).join(""));
        cells += `<rect x="${x}" y="${y}" width="${cellW}" height="${photoH}" fill="#2a2a32"/>` +
          `<text x="${x + cellW / 2}" y="${y + photoH / 2}" font-size="54" font-weight="900" fill="#8a8a95" text-anchor="middle" dominant-baseline="central">${initial}</text>`;
      }
      if (dasen) {
        cells += `<circle cx="${x + 30}" cy="${y + 30}" r="24" fill="${ORANGE}"/>` +
          `<text x="${x + 30}" y="${y + 31}" font-size="21" font-weight="900" fill="#ffffff" text-anchor="middle" dominant-baseline="central">${idx + 1}番</text>`;
      }
      // 名前帯
      const lines = wrapName(display, cellW, nameFs, 2);
      const lineH = nameFs * 1.18;
      const ty = y + photoH + nameBandH / 2 - ((lines.length - 1) * lineH) / 2;
      cells += `<rect x="${x}" y="${y + photoH}" width="${cellW}" height="${nameBandH}" fill="${NAMEBG}"/>`;
      lines.forEach((ln, li) => {
        cells += `<text x="${x + cellW / 2}" y="${ty + li * lineH}" font-size="${nameFs}" font-weight="700" fill="#ffffff" text-anchor="middle" dominant-baseline="central">${escXml(ln)}</text>`;
      });
      idx++;
    }
  });

  // 下部オレンジ帯：左=リストタイトル / 右=♥好きリスト
  const titleFs = 34;
  let title = list.title;
  while (title && [...title].reduce((a, c) => a + charW(c, titleFs), 0) > 830) title = title.slice(0, -1);
  if (title !== list.title) title += "…";
  const bandY = contentH;
  const heart = "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">` +
    `<defs><linearGradient id="ob" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${ORANGE2}"/><stop offset="1" stop-color="${ORANGE}"/></linearGradient></defs>` +
    `<rect width="${CARD_W}" height="${CARD_H}" fill="${DARK}"/>` +
    cells +
    `<rect x="0" y="${bandY}" width="${CARD_W}" height="${BAND_H}" fill="url(#ob)"/>` +
    `<text x="28" y="${bandY + BAND_H / 2}" font-size="${titleFs}" font-weight="900" fill="#ffffff" dominant-baseline="central">${escXml(title)}</text>` +
    `<g transform="translate(${CARD_W - 218},${bandY + 17}) scale(1.25)"><path d="${heart}" fill="#ffffff"/></g>` +
    `<text x="${CARD_W - 28}" y="${bandY + BAND_H / 2}" font-size="30" font-weight="900" fill="#ffffff" text-anchor="end" dominant-baseline="central">好きリスト</text>` +
    `</svg>`;
  return svg;
}

const imgCache = new Map();
async function toDataUri(src, origin) {
  if (imgCache.has(src)) return imgCache.get(src);
  const url = src.startsWith("http") ? src : origin.replace(/\/$/, "") + "/" + src.replace(/^\//, "");
  const res = await fetch(url);
  if (!res.ok) throw new Error("image fetch failed: " + url);
  const type = res.headers.get("content-type") || "image/jpeg";
  if (type.includes("svg")) {
    const text = await res.text();
    const uri = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(text)));
    imgCache.set(src, uri);
    return uri;
  }
  const buf = new Uint8Array(await res.arrayBuffer());
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) bin += String.fromCharCode(...buf.subarray(i, i + chunk));
  const uri = `data:${type};base64,` + btoa(bin);
  imgCache.set(src, uri);
  return uri;
}

let resvgReady = null;
async function ensureResvg() {
  if (resvgReady) return resvgReady;
  resvgReady = (async () => {
    const mod = await import("@resvg/resvg-wasm");
    let wasm;
    try {
      const m = await import("@resvg/resvg-wasm/index_bg.wasm");
      wasm = m.default ?? m;
    } catch {
      // ローカルNode実行時：ファイルから読む
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const url = await import("node:url");
      const here = path.dirname(url.fileURLToPath(import.meta.url));
      wasm = await fs.readFile(path.join(here, "../../node_modules/@resvg/resvg-wasm/index_bg.wasm"));
    }
    await mod.initWasm(wasm);
    return mod;
  })();
  return resvgReady;
}

// リスト → カードPNG（Uint8Array）
export async function renderCardPng(list, origin) {
  const items = [];
  for (const item of list.items) {
    let imgData = null;
    try {
      if (item.image?.type === "upload") imgData = item.image.src;
      else if (item.image?.type === "asset") {
        // resvg は WebP 非対応のため、OGP生成では JPEG 版を使う
        const src = item.image.src.endsWith(".webp")
          ? item.image.src.replace("assets/", "assets/jpg/").replace(/\.webp$/, ".jpg")
          : item.image.src;
        imgData = await toDataUri(src, "https://jirorian2026.github.io/sukilist");
      }
      else if (item.image?.type === "url") imgData = await toDataUri(item.image.src, origin);
    } catch {
      imgData = null; // 取れない画像は文字タイルにフォールバック
    }
    items.push({ ...item, imgData });
  }
  const svg = buildCardSvg({ ...list, items });
  const text = items.map((i) => (i.cardName || "") + i.name).join("") + list.title + "好きリスト0123456789番…ー・〜～";
  const fonts = await getFontBuffers(text);
  const { Resvg } = await ensureResvg();
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: CARD_W },
    font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: "Noto Sans JP" },
  });
  return resvg.render().asPng();
}
