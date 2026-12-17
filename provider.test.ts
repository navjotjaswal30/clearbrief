import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, templates } from "./model.ts";
test("Provider contract and structured output validation with an isolated transport", async () => {
  process.env.GEMINI_API_KEY = "test-only";
  const { run } = await import("./engine.ts");
  const d = blank(templates[0]);
  d.notes = "Pilot observations: Blue";
  const r = {
    title: "Color",
    blocks: [{ kind: "Paragraph", heading: "Color", text: "Blue" }],
  };
  const fake = (value: unknown) => {
    global.fetch = async (url, init) => {
      assert.equal(
        url,
        "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      );
      assert.equal(
        new Headers(init?.headers).get("Authorization"),
        "Bearer test-only",
      );
      assert.equal(
        JSON.parse(String(init?.body)).model,
        process.env.GEMINI_MODEL || "gemini-2.5-flash-lite",
      );
      return Response.json({
        choices: [{ message: { content: JSON.stringify(value) } }],
      });
    };
  };
  fake(templates[0]);
  assert.equal(
    ((await run("custom", d, "Goal", -1, true)) as any).name,
    "Trial Report",
  );
  fake(r);
  d.result = (await run("generate", d, "", -1, true)) as typeof r &
    NonNullable<typeof d.result>;
  fake({ ...r, blocks: [{ ...r.blocks[0], text: "Blue 1234" }] });
  assert.equal(
    ((await run("revise", d, "Expand", 0, true)) as any).blocks[0].kind,
    "Warning",
  );
  fake({ title: "Broken", blocks: [{ kind: "html", text: "<script>" }] });
  await assert.rejects(() => run("generate", d, "", -1, true));
});
test("Only signed opt-in sessions can invoke Gemini", async () => {
  process.env.APP_PASSWORD = "fictional password";
  process.env.GEMINI_API_KEY = "test-only";
  const { default: router } = await import("./api/router.ts");
  const post = (route: string, body: unknown, token = "") =>
    router.fetch(
      new Request("https://example.test/api/" + route, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "X-ClearBrief": "1" },
        body: JSON.stringify(body),
      }),
    );
  let calls = 0;
  global.fetch = async () => {
    calls++;
    return Response.json({
      choices: [
        { message: { content: JSON.stringify({ name: "Trial Report" }) } },
      ],
    });
  };
  for (const consent of [false, true]) {
    const { token } = await (
      await post("login", {
        password: process.env.APP_PASSWORD,
        consent,
        processing: true,
      })
    ).json();
    const r = await post(
      "task",
      { d: blank(templates[0]), prompt: "", task: "recommend", index: -1 },
      token,
    );
    assert.equal(r.status, 200);
    assert.equal(calls, consent ? 1 : 0);
  }
});
