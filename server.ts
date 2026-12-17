import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { spawn } from "node:child_process";
import router, { session } from "./api/router.ts";
const app = express();
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "blob:", "data:"],
        "upgrade-insecure-requests": null,
      },
    },
    strictTransportSecurity: false,
  }),
  express.static("dist"),
);
app.use(
  "/api",
  rateLimit({ windowMs: 60000, limit: 240 }),
  express.raw({ type: "application/json", limit: "16mb" }),
);
app.post("/api/:route", async (req, res) => {
  const response = await router.fetch(
    new Request("http://localhost/api/" + req.params.route, {
      method: "POST",
      headers: {
        authorization: req.headers.authorization || "",
        "X-ClearBrief": req.get("X-ClearBrief") || "",
      },
      body: req.body,
    }),
  );
  res
    .status(response.status)
    .set(Object.fromEntries(response.headers))
    .send(await response.text());
});
app.post(
  "/api/export/:fmt",
  rateLimit({ windowMs: 60000, limit: 60 }),
  async (req, res) => {
    if (
      !session(req.headers.authorization || null) ||
      req.get("X-ClearBrief") !== "1"
    )
      return res.sendStatus(401);
    const fmt = String(req.params.fmt);
    if (!["pdf", "docx", "preview"].includes(fmt)) return res.sendStatus(400);
    const output = await new Promise<Buffer>((resolve, reject) => {
      const p = spawn("python", ["render.py", fmt], { timeout: 60000 }),
        chunks: Buffer[] = [];
      p.stdout.on("data", (x) => chunks.push(x));
      p.stderr.resume();
      p.stdin.on("error", reject);
      p.on("error", reject);
      p.on("close", (code) =>
        code === 0 ? resolve(Buffer.concat(chunks)) : reject(Error()),
      );
      p.stdin.end(req.body);
    });
    res
      .set("Cache-Control", "no-store")
      .type(
        fmt === "preview"
          ? "json"
          : fmt === "pdf"
            ? "pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      )
      .send(output);
  },
);
app.use(((err, req, res, next) => {
  res.sendStatus(422);
}) as express.ErrorRequestHandler);
app.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1");
