// 共通ユーティリティ（Pages Functions / ローカルdevサーバー共通）

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extraHeaders },
  });
}

export function makeId() {
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => "0123456789abcdefghijklmnopqrstuvwxyz"[b % 36]).join("");
}

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function str(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

const COUNTS = [1, 3, 5, 7, 9, 10];
const UPLOAD_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

// 作成リクエストの検証と正規化。問題があれば { error } を返す。
export function validateList(input) {
  if (!input || typeof input !== "object") return { error: "リクエスト形式が不正です" };
  const mode = input.mode === "dasen" ? "dasen" : "normal";
  const count = Number(input.count);
  if (!COUNTS.includes(count)) return { error: "件数が不正です" };
  if (mode === "dasen" && count !== 9) return { error: "打線モードは9件固定です" };
  if (mode === "normal" && count === 9) return { error: "9件は打線モード専用です" };
  if (!Array.isArray(input.items) || input.items.length !== count)
    return { error: "項目数が件数と一致しません" };

  const items = [];
  for (const raw of input.items) {
    if (!raw || typeof raw !== "object") return { error: "項目の形式が不正です" };
    const name = str(raw.name, 80);
    if (!name) return { error: "項目名が空の項目があります" };
    const item = {
      name,
      cardName: str(raw.cardName, 40),
      comment: str(raw.comment, 120),
      category: str(raw.category, 20),
      image: { type: "tile" },
    };
    const img = raw.image || {};
    if (img.type === "asset" && typeof img.src === "string" && /^assets\/[A-Za-z0-9._/-]+$/.test(img.src)) {
      item.image = { type: "asset", src: img.src };
    } else if (
      img.type === "url" &&
      typeof img.src === "string" &&
      /^https:\/\/[^\s"']+$/.test(img.src) && img.src.length <= 2000
    ) {
      // 候補画像のURL（Google画像検索・Wikimedia等）。https のみ許可
      item.image = { type: "url", src: img.src };
    } else if (img.type === "upload" && typeof img.src === "string" && UPLOAD_RE.test(img.src) && img.src.length <= 450000) {
      item.image = { type: "upload", src: img.src };
    }
    items.push(item);
  }

  return {
    list: {
      title: str(input.title, 60) || "わたしの好きリスト",
      creator: str(input.creator, 30),
      intro: str(input.intro, 200),
      mode,
      count,
      items,
    },
  };
}
