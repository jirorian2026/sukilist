// OGP画像の日本語フォント取得。
// Google Fonts の text= サブセット機能を使い、カードで使う文字だけの
// 小さいフォントを都度取得する（Workersのスクリプトサイズ制限対策）。
// UA に Wget を名乗ると truetype で返ってくる（resvg は woff 非対応のため必須）。
// 取得したフォントはアイソレート内メモリにキャッシュする。

const cache = new Map();

async function fetchWeight(chars, weight) {
  const key = weight + ":" + chars;
  if (cache.has(key)) return cache.get(key);
  const url =
    "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@" + weight +
    "&text=" + encodeURIComponent(chars) + "&display=swap";
  const cssRes = await fetch(url, { headers: { "user-agent": "Wget/1.0" } });
  if (!cssRes.ok) throw new Error("font css fetch failed: " + cssRes.status);
  const css = await cssRes.text();
  const m = css.match(/url\((https:[^)]+)\)/);
  if (!m) throw new Error("font url not found in css");
  const fontRes = await fetch(m[1]);
  if (!fontRes.ok) throw new Error("font fetch failed: " + fontRes.status);
  const buf = new Uint8Array(await fontRes.arrayBuffer());
  cache.set(key, buf);
  return buf;
}

// 700 / 900 の2ウェイト分のバッファを返す
export async function getFontBuffers(chars) {
  const uniq = [...new Set(chars)].sort().join("");
  return Promise.all([fetchWeight(uniq, 700), fetchWeight(uniq, 900)]);
}
