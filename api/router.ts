import { Pool } from "pg";
import { scryptSync, timingSafeEqual, randomUUID } from "node:crypto";
import { z } from "zod";
import { schema, template, examples } from "../model.ts";
import { run, live, endpoint, tasks } from "../engine.ts";

const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 3,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 8000,
});
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers });
}
const failure = (status: number) =>
  reply({ error: "Request unavailable" }, status);
let initialized: Promise<unknown> | undefined;
async function initialize() {
  if (!initialized)
    initialized = db
      .query(
        `
    CREATE TABLE IF NOT EXISTS cb_records(owner text,id text,body jsonb NOT NULL,PRIMARY KEY(owner,id));
    CREATE TABLE IF NOT EXISTS cb_files(owner text,id text,mime text NOT NULL,data bytea NOT NULL,created timestamptz DEFAULT now(),PRIMARY KEY(owner,id));
    CREATE TABLE IF NOT EXISTS cb_rates(owner text,category text,minute bigint,count integer,PRIMARY KEY(owner,category));
  `,
      )
      .catch((e) => {
        initialized = undefined;
        throw e;
      });
  await initialized;
}
async function handle(req: Request) {
  if (!process.env.USERS || !process.env.DATABASE_URL) return failure(503);
  const users = JSON.parse(process.env.USERS);
  if (!Object.keys(users).length) return failure(503);
  const [owner, ...pass] = Buffer.from(
    (req.headers.get("Authorization") || "").replace(/^Basic /i, ""),
    "base64",
  )
    .toString()
    .split(":");
  const [salt, hash] = (
    Object.hasOwn(users, owner) ? users[owner] : "invalid:"
  ).split(":");
  const actual = scryptSync(pass.join(":"), salt, 64);
  if (
    !owner ||
    !hash ||
    !/^[a-f0-9]{128}$/.test(hash) ||
    !timingSafeEqual(actual, Buffer.from(hash, "hex"))
  )
    return new Response(null, {
      status: 401,
      headers: { ...headers, "WWW-Authenticate": 'Basic realm="ClearBrief"' },
    });
  const url = new URL(req.url),
    route = url.searchParams.get("route") || url.pathname.slice(5);
  const method = req.method;
  if (method !== "GET" && req.headers.get("x-clearbrief") !== "1")
    return failure(403);
  await initialize();
  const sql = async (query: string, ...params: unknown[]) =>
    (await db.query(query, [owner, ...params])).rows;
  const [limit] = await sql(
    `INSERT INTO cb_rates VALUES($1,$2,floor(extract(epoch from now())/60),1)
    ON CONFLICT(owner,category) DO UPDATE SET minute=excluded.minute,count=CASE WHEN cb_rates.minute=excluded.minute THEN cb_rates.count+1 ELSE 1 END RETURNING count`,
    route === "task" ? "task" : "general",
  );
  if (limit.count > (route === "task" ? 30 : 240)) return failure(429);
  if (method === "GET" && route === "home") {
    const [settings] = await sql(
      "SELECT body FROM cb_records WHERE owner=$1 AND id='settings'",
    );
    if (!settings) {
      const seed = [
        { id: "settings", body: { prefs: {}, custom: [] } },
        ...examples().map((d) => ({ id: d.id, body: d })),
      ];
      await sql(
        "INSERT INTO cb_records SELECT $1,id,body FROM jsonb_to_recordset($2::jsonb) AS seed(id text,body jsonb) ON CONFLICT DO NOTHING",
        JSON.stringify(seed),
      );
    }
    const docs = await sql(
      `SELECT id,body->>'title' AS title,body#>>'{t,name}' AS name,body->'updated' AS updated,body->'example' AS example,body ? 'result' AS ready FROM cb_records WHERE owner=$1 AND id!='settings'`,
    );
    await sql(
      `DELETE FROM cb_files f WHERE owner=$1 AND created<now()-interval '1 day' AND NOT EXISTS (SELECT 1 FROM cb_records r WHERE r.owner=$1 AND r.body->'assets' @> jsonb_build_array(jsonb_build_object('id',f.id)))`,
    );
    return reply({
      docs,
      live,
      provider: live ? new URL(endpoint!).host : "",
      prefs: settings?.body.prefs || {},
      custom: settings?.body.custom || [],
    });
  }
  if (route.startsWith("doc/")) {
    const id = z.uuid().parse(route.slice(4));
    if (method === "DELETE") {
      const [removed] = await sql(
        "DELETE FROM cb_records WHERE owner=$1 AND id=$2 RETURNING body->'assets' AS assets",
        id,
      );
      await clean(removed?.assets);
      return reply(true);
    }
    if (method === "GET") {
      const [d] = await sql(
        "SELECT body FROM cb_records WHERE owner=$1 AND id=$2",
        id,
      );
      return d ? reply(d.body) : failure(404);
    }
  }
  if (route.startsWith("file/") && method === "GET") {
    const [file] = await sql(
      "SELECT mime,data FROM cb_files WHERE owner=$1 AND id=$2",
      z.uuid().parse(route.slice(5)),
    );
    if (!file) return failure(404);
    return new Response(file.data, {
      headers: {
        ...headers,
        "Content-Type": file.mime,
        "Content-Disposition":
          file.mime === "application/pdf" ? "attachment" : "inline",
      },
    });
  }
  if (method !== "POST") return failure(405);
  if (route === "file") {
    const mime = req.headers.get("content-type") || "";
    const magic = new Map([
      ["image/png", "89504e470d0a1a0a"],
      ["image/jpeg", "ffd8ff"],
      ["application/pdf", "255044462d"],
    ]).get(mime);
    const buf = Buffer.from(await req.arrayBuffer());
    if (
      !magic ||
      buf.length > 4194304 ||
      !buf.toString("hex", 0, 8).startsWith(magic)
    )
      return failure(400);
    const id = randomUUID();
    await sql(
      "INSERT INTO cb_files(owner,id,mime,data) VALUES($1,$2,$3,$4)",
      id,
      mime,
      buf,
    );
    return reply({ id });
  }
  const body = await req.json();
  if (route === "task") {
    const { task, d, prompt, index } = z
      .object({
        task: z.enum(tasks),
        d: schema,
        prompt: z.string(),
        index: z.number().int(),
      })
      .parse(body);
    try {
      return reply(await run(task, d, prompt, index));
    } catch {
      return failure(live ? 502 : 422);
    }
  }
  if (route === "settings" || route === "save") {
    const record =
      route === "settings"
        ? z
            .object({
              custom: z.array(template),
              prefs: z.record(z.string(), z.string()),
            })
            .parse(body)
        : schema.parse(body);
    const id = "id" in record ? record.id : "settings";
    if ("assets" in record && record.assets.length) {
      const rows = await sql(
        "SELECT id,mime FROM cb_files WHERE owner=$1 AND id=ANY($2::text[])",
        record.assets.map((a) => a.id),
      );
      if (
        record.assets.some(
          (a) =>
            !rows.some(
              (r) =>
                r.id === a.id && a.image === (r.mime !== "application/pdf"),
            ),
        )
      )
        return failure(422);
    }
    const old = await sql(
      "SELECT body->'assets' AS assets FROM cb_records WHERE owner=$1 AND id=$2",
      id,
    );
    await sql(
      "INSERT INTO cb_records VALUES($1,$2,$3) ON CONFLICT(owner,id) DO UPDATE SET body=excluded.body",
      id,
      record,
    );
    if (old[0]?.assets?.length) await clean(old[0].assets);
    return reply(true);
  }
  return failure(404);
  async function clean(assets: { id: string }[] = []) {
    if (!assets.length) return;
    await sql(
      `DELETE FROM cb_files f WHERE owner=$1 AND id=ANY($2::text[]) AND NOT EXISTS (SELECT 1 FROM cb_records r WHERE r.owner=$1 AND r.body->'assets' @> jsonb_build_array(jsonb_build_object('id',f.id)))`,
      assets.map((a) => a.id),
    );
  }
}
export default {
  async fetch(req: Request) {
    try {
      return await handle(req);
    } catch (e) {
      return failure(e instanceof z.ZodError ? 400 : 500);
    }
  },
};
