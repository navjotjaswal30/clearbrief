import { openDB } from "idb";
import { examples, schema, type Doc } from "./model";
const db = openDB("clearbrief-private", 1, {
  upgrade(d) {
    for (const name of ["docs", "files", "settings", "metadata"])
      d.createObjectStore(name);
  },
});
const utf = new TextEncoder();
let key: CryptoKey;
const keyName = "brief.key";
export async function unlock(password?: string) {
  const store = await db;
  if (password !== undefined) {
    const tx = store.transaction("metadata", "readwrite");
    const salt =
      (await tx.store.get("salt")) ||
      crypto.getRandomValues(new Uint8Array(16));
    await tx.store.put(salt, "salt");
    await tx.done;
    const base = await crypto.subtle.importKey(
      "raw",
      utf.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
      base,
      256,
    );
    sessionStorage.setItem(
      keyName,
      JSON.stringify(Array.from(new Uint8Array(bits))),
    );
  }
  key = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(JSON.parse(sessionStorage.getItem(keyName) || "[]")),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  if (await store.get("settings", "user")) {
    try {
      await read("settings", "user");
    } catch {
      throw Error(
        "The saved library cannot be unlocked. Restore the previous app password to reopen it.",
      );
    }
  } else {
    const seed = examples();
    const docs = await Promise.all(
      seed.map((d) => seal(d.id, utf.encode(JSON.stringify(d)))),
    );
    const prefs = await seal("user", utf.encode('{"prefs":{},"custom":[]}'));
    const tx = store.transaction(["settings", "docs"], "readwrite");
    if (!(await tx.objectStore("settings").get("user"))) {
      await tx.objectStore("settings").put(prefs, "user");
      for (const [i, d] of seed.entries())
        await tx.objectStore("docs").put({ ...docs[i], files: [] }, d.id);
    }
    await tx.done;
  }
}
async function seal(id: string, data: BufferSource) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: utf.encode(id) },
    key,
    data,
  );
  return { iv, cipher };
}
async function decrypt(
  id: string,
  value: { iv: Uint8Array<ArrayBuffer>; cipher: ArrayBuffer },
) {
  if (!value) throw Error("This item is missing from this browser.");
  return crypto.subtle.decrypt(
    { name: "AES-GCM", iv: value.iv, additionalData: utf.encode(id) },
    key,
    value.cipher,
  );
}
async function read(table: string, id: string) {
  const raw = await (await db).get(table, id);
  return JSON.parse(new TextDecoder().decode(await decrypt(id, raw)));
}
export async function file(id: string) {
  const raw = await (await db).get("files", id);
  return new Blob([await decrypt(id, raw)], { type: raw.type });
}
export async function library(path: string, body: unknown, method?: string) {
  const store = await db;
  if (path === "home") {
    const docs = await Promise.all(
      (await store.getAllKeys("docs")).map(async (id) => {
        const d: Doc = await read("docs", String(id));
        return {
          id: d.id,
          title: d.title,
          name: d.t.name,
          updated: d.updated,
          example: d.example,
          ready: !!d.result,
        };
      }),
    );
    return { docs, ...(await read("settings", "user")) };
  }
  if (path === "settings") {
    await store.put(
      "settings",
      await seal("user", utf.encode(JSON.stringify(body))),
      "user",
    );
    return true;
  }
  if (path === "file" && body instanceof File) {
    const id = crypto.randomUUID();
    await store.put(
      "files",
      { ...(await seal(id, await body.arrayBuffer())), type: body.type },
      id,
    );
    return { id };
  }
  if (path.startsWith("doc/") && method !== "DELETE")
    return read("docs", path.slice(4));
  if (path !== "save" && method !== "DELETE")
    throw Error("Unknown local action");
  const doc = method === "DELETE" ? null : schema.parse(body);
  const id = doc?.id || path.slice(4);
  const sealed = doc ? await seal(id, utf.encode(JSON.stringify(doc))) : null;
  const tx = store.transaction(["docs", "files"], "readwrite");
  const docs = tx.objectStore("docs");
  const old = await docs.get(id);
  const files = doc?.assets.map((a) => a.id) || [];
  if (doc) await docs.put({ ...sealed, files }, id);
  else await docs.delete(id);
  const removed: string[] = (old?.files || []).filter(
    (f: string) => !files.includes(f),
  );
  if (removed.length) {
    const kept = new Set((await docs.getAll()).flatMap((x) => x.files));
    for (const f of removed)
      if (!kept.has(f)) await tx.objectStore("files").delete(f);
  }
  await tx.done;
  return true;
}
export async function exportPayload(doc: Doc) {
  if (!doc.result) throw Error("Generate the report first.");
  const blocks = doc.result.blocks.filter((b) => !b.hidden);
  const images: Record<string, string> = {};
  for (const b of blocks.filter((b) => b.kind === "Image")) {
    const bitmap = await createImageBitmap(await file(b.text));
    const scale = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const c = canvas.getContext("2d")!;
    c.fillStyle = "white";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    images[b.text] = canvas.toDataURL("image/jpeg", 0.88).split(",")[1];
  }
  return {
    title: doc.result.title,
    blocks,
    images,
    prefs: doc.prefs,
    example: doc.example,
  };
}
