// GET /api/lists/:id — リスト取得（JSON）
import { json } from "../../../_lib/util.js";

export async function onRequestGet({ env, params }) {
  const raw = await env.LISTS.get("list:" + params.id);
  if (!raw) return json({ error: "リストが見つかりません" }, 404);
  const list = JSON.parse(raw);
  if (list.status !== "public") return json({ error: "このリストは公開停止中です" }, 410);
  // アップロード画像の実データはページ表示に必要なためそのまま返す
  const { reportCount, status, ...pub } = list;
  return json(pub);
}
