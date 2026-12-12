# 好きリスト（実サイト版）

登録不要で、自分の好きなものを写真付きリストにしてXで共有するWebアプリ。
企画・確定仕様の正本は `~/workspace/mybest/PROJECT_BRIEF.md` と MEMORY.md の好きリスト関連決定事項。

- キャッチ：あなたの"好き"をリストに。
- デザイン：ダーク背景（黒〜濃グレー）＋白文字＋オレンジ基調
- 件数：1 / 3 / 5 / 7 / 10 ＋ 打線9（5+4段・打順番号付き）
- 入力画面：B案（全件縦並び、済んだ項目は畳む、今の項目だけ開く）
- 写真候補：本体優先のキュレーション（最初9枚＋もっと見る）。無い名前は Wikimedia Commons 検索、それも無ければアップロード／文字タイル
- 完成画面：主ボタンは「Xに投稿する」のみ（保存ボタンは置かない）
- X共有カード：横長2:1（1200×630）、全項目の写真＋名前帯（最大2行・高さ統一）＋下部オレンジ帯（タイトル＋♥好きリスト）
- リストページ：J3デザイン（タイトルブロック＋項目カード＋最下部CTA＋通報導線）
- 初期版は広告なし

## 構成

Cloudflare Pages（静的配信）＋ Pages Functions（API・ページ描画・OGP生成）、ビルド工程なしの素のHTML/CSS/JS。

```
public/            静的ファイル（index.html / app.js / style.css / about.html / assets）
functions/
  api/lists.js         POST /api/lists（リスト作成）
  api/lists/[id]/index.js   GET /api/lists/:id
  api/lists/[id]/report.js  POST /api/lists/:id/report（通報。5件で自動公開停止）
  api/images.js        GET /api/images?q=（Commons候補検索）
  l/[id].js            GET /l/:id（リストページ＋OGPメタ描画）
  og/[id].js           GET /og/:id.png（カード画像生成・KVキャッシュ）
  _lib/                util（検証）/ card（SVG→PNG）/ font（日本語フォント取得）
scripts/
  dev.mjs      ローカルdevサーバー（FunctionsとKVをエミュレート、本番コードをそのまま実行）
  smoke.mjs    スモークテスト（作成→取得→ページ→OGP→打線→通報の一連）
```

## 設計判断

### ストレージ：Cloudflare KV を採用（D1ではない）
- リストは「作成したら丸ごと保存し、丸ごと読む」だけのデータで、検索・集計・リレーションが不要。JSONブロブの get/put で完結するKVが最も単純で速い。
- D1はスキーマ設計とSQLが必要で、この用途には過剰。将来「人気リスト一覧」「ユーザー管理」などクエリが必要になったら、その時点でD1併用を検討する。
- 無料枠：KVは読込10万回/日・書込1,000回/日（2026-12時点の無料プラン）。初期版の検証には十分。
- アップロード画像はクライアント側で最大720px・JPEGに縮小し、リストJSON内に data URI で埋め込む（1枚あたり概ね150KB以下に制限、検証で450KB超は拒否）。

### OGPカード画像：SVG組み立て → resvg-wasm でPNG化
- 確定カードデザインをSVGで組み立て、`@resvg/resvg-wasm` で 1200×630 PNGに変換。生成結果はKV（キー `og:<id>`）にキャッシュ。
- 日本語フォントは Google Fonts の text= サブセットで「そのカードで使う文字だけ」のTTFを取得（UAにWgetを名乗るとtruetypeで返る。resvgはwoff非対応）。アイソレート内メモリにキャッシュ。
- resvgはWebP画像を描画できないため、素材は `public/assets/jpg/` にJPEG版も用意し、OGP生成時のみそちらを使う（画面表示はWebPのまま）。
- 打線の下段4枚は5件幅で中央寄せ、写真の角に打順番号バッジ。名前は cardName（Xで表示する名前）があればそちらを使い、最大2行・「…」切り詰め。

### 写真候補
- 既知の項目（PS5・＝LOVE・浜松餃子など12カテゴリ）は試作品のキュレーションカタログを継承。本体優先で、PS5なら周辺機器・ソフト単体を混ぜない。
- 未知の名前は `/api/images` が候補を返す。最優先は Serper（Google画像検索結果API、環境変数 `SERPER_API_KEY` がある時だけ有効。2026-12-12導入）、次に Wikipedia 代表画像、Wikimedia Commons。保存時に許可する画像URLは https 全般（2000文字まで）に緩和済み。
- 候補が無い場合は、関係ない画像で埋めず「自分の写真をアップロード／文字タイル」を出す。

### 悪用・権利対応（2026-12-10決定の実装分）
- 通報：リストページ下部の通報ボタン → 5件で自動的に公開停止（status=removed、ページは410、OGPキャッシュも削除）。しきい値は `functions/api/lists/[id]/report.js` の `REPORT_THRESHOLD`。
- アップロード方針：自己責任の注意文をアップロード箇所と about ページに明記。権利者からの削除申請窓口として about ページを用意。
- **未実装（フェーズ2）**：不適切画像（成人・暴力）の公開前AIチェック。初期版は通報＋自動停止で運用し、公開後に必要性を見て入れる。

## ローカル確認

```bash
npm install
npm run dev          # http://localhost:8787 （Node製エミュレーション。本番ハンドラをそのまま実行）
npm run test:local   # 別ターミナルで。スモークテスト12項目
npm run dev:cf       # wrangler pages dev（Miniflare。KVはローカルシミュレーション）
```

### 確認結果（2026-12-12、フェーズ1）
- Node devサーバー：スモークテスト12項目すべて合格（作成201／取得／公開ページ＋OGPメタ／OGP画像PNG 1200×630／打線9件作成＋OGP／不正リクエスト400／Commons候補18件／通報5件で410）。
- OGP画像は目視確認済み：5件版（写真＋名前帯＋オレンジ帯、cardNameの短縮名反映、文字タイル表示）と打線9件版（5+4段・下段中央寄せ・打順番号・2行折り返し）が確定デザインどおり。
- wrangler pages dev（Miniflare）：ルーティング・KV・バリデーション・通報は合格。resvg-wasmの初期化と描画も単体確認OK。
  - ただしMiniflare上では外部HTTPS取得（Google Fonts・Commons）が失敗した。これはこのVMの外部通信がHTTPプロキシ経由で、workerdがプロキシを使わないための**サンドボックス特有の制約**で、本番CloudflareのWorkersは外部取得が標準で可能。同じハンドラがNode devサーバーでは全て成功していることから、コード側の問題ではないと判断した。本番デプロイ直後に実機で再確認すること。

## デプロイ手順（本人のCloudflareアカウントが必要・ここから先は未実施）

1. Cloudflareアカウントを作成（無料）し、このマシンでログインする：
   ```bash
   npx wrangler login
   ```
2. KV名前空間を作成し、出てきた id を `wrangler.toml` の `REPLACE_WITH_KV_NAMESPACE_ID` / `REPLACE_WITH_KV_PREVIEW_NAMESPACE_ID` に差し替える：
   ```bash
   npx wrangler kv namespace create LISTS
   npx wrangler kv namespace create LISTS --preview
   ```
3. デプロイ（無料サブドメイン `sukilist.pages.dev` が発行される）：
   ```bash
   npm run deploy
   ```
4. デプロイ直後の実機確認：リスト作成 → `/l/<id>` 表示 → `/og/<id>.png` が写真・日本語入りで返るか → Xのカードバリデーター相当の確認。
5. 独自ドメイン（sukilist.jp 等、本人が取得）を使う段階になったら、Cloudflare Pages のカスタムドメイン設定で接続する。ドメイン取得自体は本人の作業。

## 残タスク（フェーズ2以降）
- 本番デプロイと実機でのOGP・X表示確認（上記手順）
- 独自ドメイン取得・接続（本人の作業）
- 不適切画像の公開前AIチェック
- 「Xで表示する名前」欄の条件表示は実装済み（名前が長い／〜を含む場合に表示）。カード側の2行収まりとの連動プレビューは未実装
- 人気リスト・新着リストなどの発見導線（初期版の目的「人のリストから出会える」の本体。保存基盤ができたので次に作れる）

## デプロイ済み情報（2026-12-12開設）
- 本番URL: https://sukilist.pages.dev （Cloudflare Pages、プロジェクト名 sukilist）
- デプロイ方式: GitHub連携（jirorian2026/sukilist の main へpushすると自動デプロイ）。ビルドコマンド `npm install`、出力 `public`、ルート `/`
- KV: 名前空間 sukilist-lists（IDは wrangler.toml に記載）、バインディング LISTS
- 画像アセット: public/assets はGitに含めず、別プロジェクト sukilist-assets.pages.dev（直接アップロード方式）から配信。アプリ側の参照先は ASSET_BASE（app.js / functions/l/[id].js / functions/_lib/card.js）。画像差し替え時は sukilist-assets へ再アップロードする
- 動作確認テストリスト: https://sukilist.pages.dev/l/8ihyal6fo
