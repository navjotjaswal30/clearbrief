import assert from "node:assert/strict";
import { scryptSync, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
const password = randomUUID(),
  hash = "sample:" + scryptSync(password, "sample", 64).toString("hex");
const env = {
  ...process.env,
  PORT: "3757",
  NODE_ENV: "production",
  APPROVED: "no",
  DB_PATH: ":memory:",
  USERS: JSON.stringify({ a: hash, b: hash }),
};
const child = spawn(process.execPath, ["--import", "tsx", "server.ts"], {
  env,
  stdio: "inherit",
});
try {
  const get = (path, user) =>
    fetch("http://127.0.0.1:3757/api/" + path, {
      headers: user
        ? {
            Authorization:
              "Basic " + Buffer.from(user + ":" + password).toString("base64"),
          }
        : {},
    });
  for (let i = 0; i < 40; i++) {
    try {
      await get("home");
      break;
    } catch {
      await wait(100);
    }
  }
  assert.equal((await get("home")).status, 401);
  const { docs } = await (await get("home", "a")).json();
  assert.equal((await get("doc/" + docs[0].id, "a")).status, 200);
  assert.equal((await get("doc/" + docs[0].id, "b")).status, 404);
  console.log("Authentication and account isolation verified");
} finally {
  child.kill();
}
