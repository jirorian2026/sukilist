// POST /api/lists — リスト作成（登録不要）
import { json, makeId, validateList } from "../_lib/util.js";

export async function onRequestPost({ request, env }) {
  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "JSON形式が不正です" }, 400);
  }
  const { list, error } = validateList(input);
  if (error) return json({ error }, 400);

  const id = makeId();
  const record = {
    id,
    ...list,
    createdAt: new Date().toISOString(),
    reportCount: 0,
    status: "public",
  };
  await env.LISTS.put("list:" + id, JSON.stringify(record));
  const origin = new URL(request.url).origin;
  return json({ id, url: origin + "/l/" + id }, 201);
}

export async function onRequest({ request }) {
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  return json({ error: "not found" }, 404);
}
