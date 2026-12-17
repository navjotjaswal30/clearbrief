import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { z } from "zod";
import { schema, template, examples, type Doc } from "./model.ts";
import { live, tasks, run } from "./engine.ts";
process.umask(0o077);
const app = express(),
  db = new DatabaseSync(process.env.DB_PATH || "private.sqlite");
db.exec(readFileSync("schema.sql", "utf8") + "PRAGMA secure_delete=ON;");
const users: Record<string, string> = JSON.parse(process.env.USERS || "{}"),
  locked = Object.keys(users).length > 0;
if (live && !process.env.AI_URL?.startsWith("https://"))
  throw Error("Set AI_URL to an approved HTTPS endpoint");
if (
  !locked &&
  (live ||
    process.env.NODE_ENV === "production" ||
    process.env.APPROVED === "yes")
)
  throw Error("Configure USERS before deployment");
if (
  !locked &&
  process.env.HOST &&
  !["localhost", "127.0.0.1", "::1"].includes(process.env.HOST)
)
  throw Error("Configure USERS before binding a network interface");
// Files arrive shortly before autosave. Expire unreferenced uploads after a day.
function expireUploads() {
  db.exec(
    "DELETE FROM assets WHERE rowid IN (SELECT a.rowid FROM assets a JOIN uploads u ON a.id=u.id WHERE u.created < unixepoch()-86400 AND NOT EXISTS (SELECT 1 FROM records r WHERE r.owner=a.owner AND instr(r.body,a.id)>0)); DELETE FROM uploads WHERE NOT EXISTS(SELECT 1 FROM assets WHERE assets.id=uploads.id);",
  );
}
expireUploads();
setInterval(expireUploads, 86400000).unref();
const put = db.prepare("INSERT OR REPLACE INTO records VALUES(?,?,?)"),
  get = db.prepare("SELECT body FROM records WHERE owner=? AND id=?");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "blob:", "data:"],
        "upgrade-insecure-requests": null,
      },
    },
    strictTransportSecurity: locked ? undefined : false,
  }),
  express.static("dist"),
);
app.use(
  "/api",
  rateLimit({ windowMs: 60000, limit: 240 }),
  (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (req.method !== "GET" && req.headers["x-clearbrief"] !== "1")
      return res.sendStatus(403);
    let owner = req.headers.cookie?.match(
      /(?:^|; )brief=([a-f0-9-]{36})(?:;|$)/,
    )?.[1];
    if (locked) {
      const [user, ...password] = Buffer.from(
        req.headers.authorization?.slice(6) || "",
        "base64",
      )
        .toString()
        .split(":");
      const [salt, hash] = (
        Object.hasOwn(users, user) ? users[user] : "invalid:"
      ).split(":");
      const actual = scryptSync(password.join(":"), salt, 64);
      if (
        !hash ||
        hash.length !== 128 ||
        !timingSafeEqual(actual, Buffer.from(hash, "hex"))
      )
        return res
          .set("WWW-Authenticate", 'Basic realm="ClearBrief"')
          .sendStatus(401);
      owner = user;
    } else if (!owner) {
      owner = randomUUID();
      res.cookie("brief", owner, {
        sameSite: "strict",
        httpOnly: true,
        maxAge: 31536000000,
      });
    }
    res.locals.owner = owner;
    next();
  },
);
app.get("/api/home", (_, res) => {
  const u = res.locals.owner;
  if (!get.get(u, "settings")) {
    for (const d of examples()) {
      d.result = undefined;
      put.run(u, d.id, JSON.stringify(d));
    }
    put.run(u, "settings", '{"prefs":{},"custom":[]}');
  }
  const docs = db
    .prepare("SELECT body FROM records WHERE owner=? AND id!='settings'")
    .all(u)
    .map((r) => {
      const d = JSON.parse(String(r.body));
      return {
        id: d.id,
        title: d.title,
        name: d.t.name,
        updated: d.updated,
        example: d.example,
        ready: !!d.result,
      };
    });
  res.json({
    docs,
    live,
    provider: live
      ? new URL(process.env.AI_URL || "https://api.openai.com").host
      : "",
    ...JSON.parse(String(get.get(u, "settings")!.body)),
  });
});
app.get("/api/doc/:id", (req, res) => {
  const record = get.get(res.locals.owner, z.uuid().parse(req.params.id));
  if (!record) return res.sendStatus(404);
  res.json(JSON.parse(String(record.body)));
});
app.get("/api/file/:id", (req, res) => {
  const r = db
    .prepare("SELECT * FROM assets WHERE owner=? AND id=?")
    .get(res.locals.owner, req.params.id);
  if (!r) return res.sendStatus(404);
  res
    .type(String(r.mime))
    .set(
      "Content-Disposition",
      r.mime === "application/pdf" ? "attachment" : "inline",
    )
    .send(Buffer.from(r.data as Uint8Array));
});
app.post(
  "/api/file",
  express.raw({
    type: ["image/png", "image/jpeg", "application/pdf"],
    limit: "6mb",
  }),
  (req, res) => {
    const bytes = req.body as Buffer,
      mime = req.headers["content-type"]!,
      id = randomUUID();
    if (
      !Buffer.isBuffer(bytes) ||
      !bytes.toString("hex", 0, 8).startsWith(
        (
          {
            "image/png": "89504e470d0a1a0a",
            "image/jpeg": "ffd8ff",
            "application/pdf": "255044462d",
          } as Record<string, string>
        )[mime],
      )
    )
      return res.sendStatus(400);
    db.prepare("INSERT INTO assets VALUES(?,?,?,?)").run(
      res.locals.owner,
      id,
      mime,
      bytes,
    );
    db.prepare("INSERT INTO uploads VALUES(?,unixepoch())").run(id);
    res.json({ id });
  },
);
function cleanup(u: string, old: Doc) {
  for (const a of old.assets)
    if (
      !db
        .prepare("SELECT 1 FROM records WHERE owner=? AND instr(body,?)>0")
        .get(u, a.id)
    )
      db.prepare("DELETE FROM assets WHERE owner=? AND id=?").run(u, a.id);
}
app.use(express.json({ limit: "16mb" }));
app.post("/api/settings", (req, res) => {
  put.run(
    res.locals.owner,
    "settings",
    JSON.stringify(
      z
        .object({
          custom: z.array(template),
          prefs: z.record(z.string(), z.string()),
        })
        .parse(req.body),
    ),
  );
  res.json(true);
});
app.post("/api/save", (req, res) => {
  const d = schema.parse(req.body),
    u = res.locals.owner,
    old = get.get(u, d.id);
  for (const a of d.assets) {
    const stored = db
      .prepare("SELECT mime FROM assets WHERE owner=? AND id=?")
      .get(u, a.id);
    if (!stored || a.image !== (stored.mime !== "application/pdf"))
      return res.sendStatus(422);
  }
  put.run(u, d.id, JSON.stringify(d));
  if (old) cleanup(u, JSON.parse(String(old.body)));
  res.json(true);
});
app.delete("/api/doc/:id", (req, res) => {
  const u = res.locals.owner,
    id = z.uuid().parse(req.params.id),
    old = get.get(u, id);
  db.prepare("DELETE FROM records WHERE owner=? AND id=?").run(u, id);
  if (old) cleanup(u, JSON.parse(String(old.body)));
  res.json(true);
});
app.post(
  "/api/task",
  rateLimit({ windowMs: 60000, limit: 30 }),
  async (req, res) => {
    const { task, d, prompt, index } = z
      .object({
        task: z.enum(tasks),
        d: schema,
        prompt: z.string(),
        index: z.number().int(),
      })
      .parse(req.body);
    res.json(await run(task, d, prompt, index));
  },
);
let busy = 0;
app.post("/api/export/:format", async (req, res) => {
  const d = schema.parse(req.body),
    format = z.enum(["preview", "pdf", "docx"]).parse(req.params.format);
  if (!d.result || busy >= 3) return res.sendStatus(429);
  const images: Record<string, string> = {};
  for (const a of d.assets.filter(
    (a) =>
      a.image &&
      d.result!.blocks.some((b) => b.kind === "Image" && b.text === a.id),
  )) {
    const r = db
      .prepare(
        "SELECT data FROM assets WHERE owner=? AND id=? AND mime LIKE 'image/%'",
      )
      .get(res.locals.owner, a.id);
    if (!r) return res.sendStatus(422);
    images[a.id] = Buffer.from(r.data as Uint8Array).toString("base64");
  }
  if (
    d.result.blocks.some(
      (b) => b.kind === "Image" && !b.hidden && !images[b.text],
    )
  )
    return res.sendStatus(422);
  busy++;
  try {
    const data = await new Promise<Buffer>((resolve, reject) => {
      const p = spawn("python", ["render.py", format], { timeout: 60000 }),
        chunks: Buffer[] = [];
      p.stdout.on("data", (x) => chunks.push(x));
      p.stderr.resume();
      p.stdin.on("error", reject);
      p.on("error", reject);
      p.on("close", (code) =>
        code === 0 ? resolve(Buffer.concat(chunks)) : reject(Error()),
      );
      p.stdin.end(
        JSON.stringify({
          ...d.result,
          prefs: d.prefs,
          example: d.example,
          images,
        }),
      );
    });
    res
      .type(
        format === "preview"
          ? "json"
          : format === "pdf"
            ? "pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      )
      .send(data);
  } finally {
    busy--;
  }
});
app.use(((err, req, res, next) => {
  res.status(err instanceof z.ZodError ? 400 : 500).json({
    error: "Check your inputs or service configuration and try again.",
  });
}) as express.ErrorRequestHandler);
app.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1");
