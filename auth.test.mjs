import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
const env = {
  ...process.env,
  PORT: "3757",
  HOST: "127.0.0.1",
  APP_PASSWORD: randomUUID(),
  GEMINI_API_KEY: "",
  TEST_URL: "http://127.0.0.1:3757",
};
const child = spawn(process.execPath, ["--import", "tsx", "server.ts"], {
  env,
  stdio: "inherit",
});
try {
  for (let i = 0; i < 80; i++) {
    try {
      await fetch(env.TEST_URL);
      break;
    } catch {
      await wait(100);
    }
  }
  const post = (route, body, token = "") =>
    fetch(env.TEST_URL + "/api/" + route, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "X-ClearBrief": "1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  assert.equal(
    (
      await post("login", {
        password: "wrong",
        consent: true,
        processing: true,
      })
    ).status,
    401,
  );
  assert.equal((await post("task", {})).status, 401);
  assert.equal((await post("export/pdf", {})).status, 401);
  const { token, live } = await (
    await post("login", {
      password: env.APP_PASSWORD,
      consent: true,
      processing: true,
    })
  ).json();
  assert.equal(live, false);
  assert.equal(
    (await post("session", {}, token.replace(".demo.", ".ai."))).status,
    401,
  );
  for (const [cmd, arg] of [
    ["python", "tests.py"],
    [process.execPath, "check.mjs"],
  ]) {
    const code = await new Promise((resolve) =>
      spawn(cmd, [arg], {
        env: { ...env, TEST_TOKEN: token },
        stdio: "inherit",
      }).on("close", resolve),
    );
    assert.equal(code, 0);
  }
} finally {
  child.kill();
}
