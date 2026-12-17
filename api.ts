import type { Doc, Report } from "./model";
import { library, unlock, exportPayload } from "./storage";
let live = false;
export function lock() {
  sessionStorage.removeItem("brief.token");
  sessionStorage.removeItem("brief.key");
}
export async function login(password?: string, consent = false) {
  try {
    const auth =
      password === undefined
        ? await remote("session", {})
        : await remote("login", { password, consent, processing: true });
    await unlock(password);
    if (auth.token) sessionStorage.setItem("brief.token", auth.token);
    live = auth.live;
  } catch (e) {
    lock();
    throw e;
  }
}
export async function api(path: string, body?: unknown, method?: string) {
  if (path.startsWith("export/"))
    return remote(path, await exportPayload(body as Doc));
  const data = await library(path, body, method);
  return path === "home"
    ? { ...data, live, provider: live ? "Google Gemini" : "" }
    : data;
}
async function remote(path: string, body: unknown) {
  const r = await fetch("/api/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-ClearBrief": "1",
      Authorization: "Bearer " + (sessionStorage.getItem("brief.token") || ""),
    },
    body: JSON.stringify(body),
  });
  if (r.status === 401)
    throw Error(
      path === "login"
        ? "Incorrect password. Please try again."
        : "Session expired. Reload and sign in again.",
    );
  if (r.status === 503)
    throw Error(
      "Server setup is incomplete. Set APP_PASSWORD to at least 12 characters, then redeploy.",
    );
  if (r.status === 502)
    throw Error(
      "The AI service did not return a usable response. Check the model, key and quota, or retry.",
    );
  if (r.status === 413)
    throw Error(
      "This request exceeds the deployment size limit. Use smaller images or a shorter document.",
    );
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Too many requests. Wait a minute and retry."
        : "Could not complete this request. Check your inputs and connection, then try again.",
    );
  return path === "export/pdf" || path === "export/docx" ? r.blob() : r.json();
}
export const task = (task: string, d: Doc, prompt = "", index = -1) =>
  remote("task", {
    task,
    d: {
      ...d,
      history: [],
      assets: d.assets.filter((a) => a.image && !a.archived),
      result: task === "revise" || task === "email" ? d.result : undefined,
    },
    prompt,
    index,
  });
export async function download(d: Doc, fmt: string) {
  const blob = await api("export/" + fmt, d),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download =
    d.title.replace(/[^\w -]/g, "_") +
    "-" +
    new Date().toISOString().slice(0, 10) +
    "." +
    fmt;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export async function copy(report: Report) {
  const node = document.createElement("article");
  function add(tag: string, text: string, parent: HTMLElement = node) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  add("h1", report.title);
  for (const b of report.blocks.filter((b) => !b.hidden)) {
    add("h2", b.heading);
    if (b.kind !== "Image")
      for (const line of b.text.split("\n"))
        add(["Bullets", "Steps"].includes(b.kind) ? "li" : "p", line);
    if (b.rows) {
      const table = add("table", "");
      table.setAttribute("border", "1");
      b.rows.forEach((r, i) => {
        const tr = add("tr", "", table);
        r.forEach((c) => add(i ? "td" : "th", c, tr));
      });
    }
  }
  await navigator.clipboard.write([
    new ClipboardItem({
      "text/html": new Blob([node.outerHTML], { type: "text/html" }),
      "text/plain": new Blob(
        [node.outerHTML.replace(/<\/\w+>/g, "\n").replace(/<[^>]*>/g, "")],
        { type: "text/plain" },
      ),
    }),
  ]);
}
