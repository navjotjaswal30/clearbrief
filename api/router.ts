import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { z } from "zod";
import { run, tasks, configured } from "../engine.ts";
import { schema } from "../model.ts";

const password = process.env.APP_PASSWORD;
const headers = { "Cache-Control": "private, no-store" };
const reply = (body: unknown, status = 200) =>
  Response.json(body, { headers, status });
const denied = (status = 401) =>
  reply({ error: "Request unavailable" }, status);
const rates = new Map<string, { minute: number; count: number }>();
function limited(id: string, max: number) {
  const minute = Math.floor(Date.now() / 60000);
  if (rates.size > 5000)
    for (const [k, v] of rates) if (v.minute !== minute) rates.delete(k);
  let entry = rates.get(id);
  if (!entry || entry.minute !== minute) {
    entry = { minute, count: 0 };
    rates.set(id, entry);
  }
  return ++entry.count > max;
}
function same(a: string, b: string) {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
}
function sign(payload: string) {
  return createHmac("sha256", password!)
    .update("ClearBrief:" + payload)
    .digest("hex");
}
export function session(auth: string | null) {
  if (!password || !auth?.startsWith("Bearer ")) return null;
  const parts = auth.slice(7).split(".");
  const [exp, mode, mac] = parts;
  if (
    parts.length !== 3 ||
    !/^\d+$/.test(exp) ||
    Number(exp) <= Date.now() ||
    !["ai", "demo"].includes(mode) ||
    !same(mac, sign(exp + "." + mode))
  )
    return null;
  return { live: mode === "ai" && configured };
}
async function handle(req: Request) {
  if (!password || password.length < 12) return denied(503);
  if (req.method !== "POST" || req.headers.get("X-ClearBrief") !== "1")
    return denied(403);
  const url = new URL(req.url),
    route = url.searchParams.get("route") || url.pathname.slice(5);
  const ip = req.headers.get("x-vercel-forwarded-for") || "local";
  if (route === "login") {
    if (limited("login:" + ip, 15)) return denied(429);
    const body = z
      .object({
        password: z.string().max(1024),
        consent: z.boolean(),
        processing: z.literal(true),
      })
      .parse(await req.json());
    if (!same(password, body.password)) return denied();
    const live = body.consent && configured;
    const payload = Date.now() + 8 * 3600000 + "." + (live ? "ai" : "demo");
    return reply({ token: payload + "." + sign(payload), live });
  }
  const access = session(req.headers.get("authorization"));
  if (!access) return denied();
  if (route === "session") return reply(access);
  if (route !== "task") return denied(404);
  if (limited("task:" + ip, 30)) return denied(429);
  const { task, d, prompt, index } = z
    .object({
      task: z.enum(tasks),
      d: schema,
      prompt: z.string(),
      index: z.number().int(),
    })
    .parse(await req.json());
  try {
    return reply(await run(task, d, prompt, index, access.live));
  } catch {
    return denied(access.live ? 502 : 422);
  }
}
export default {
  async fetch(req: Request) {
    try {
      return await handle(req);
    } catch {
      return denied(400);
    }
  },
};
