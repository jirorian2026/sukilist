// POST /api/lists/:id/report — 通報。一定件数で自動的に公開停止（削除）する。
// 方針（2026-12-10本人決定）：通報フォーム＋一定件数で自動削除の簡易方式。
import { json } from "../../../_lib/util.js";

export const REPORT_THRESHOLD = 5;

export async function onRequestPost({ env, params }) {
  const key = "list:" + params.id;
  const raw = await env.LISTS.get(key);
  if (!raw) return json({ error: "リストが見つかりません" }, 404);
  const list = JSON.parse(raw);
  list.reportCount = (list.reportCount || 0) + 1;
  if (list.reportCount >= REPORT_THRESHOLD) list.status = "removed";
  await env.LISTS.put(key, JSON.stringify(list));
  // 生成済みOGP画像キャッシュも消す
  await env.LISTS.delete("og:" + params.id);
  return json({ ok: true, removed: list.status === "removed" });
}
