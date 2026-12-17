import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Files,
  LayoutGrid,
  Settings,
  Plus,
  ArrowRight,
  FlaskConical,
  TrendingUp,
  TriangleAlert,
  Network,
  PackageCheck,
  ChartNoAxesCombined,
  Columns2,
  ClipboardList,
  ListChecks,
  BriefcaseBusiness,
  Workflow,
  FilePlus2,
  FileText,
  Search,
  Ellipsis,
  SlidersHorizontal,
  X,
  Trash2,
  Copy,
  Download,
  Pencil,
  ChevronRight,
  Sparkles,
  ArrowLeft,
  NotebookPen,
  CloudCheck,
  Check,
  CircleHelp,
  LoaderCircle,
  Upload,
  FolderOpen,
  FilePenLine,
  ChevronDown,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import {
  templates,
  blank,
  template,
  type Doc,
  type Template,
  type Field,
  type Report,
} from "./model";
import { Question, Select, Designer, Preferences } from "./fields";
import Gate, { Attachment } from "./Gate";
import { api, task, download, copy, lock } from "./api";
import Banner from "./Banner";
import Review from "./Review";
const icons = [
  FlaskConical,
  TrendingUp,
  TriangleAlert,
  Network,
  PackageCheck,
  ChartNoAxesCombined,
  Columns2,
  ClipboardList,
  ListChecks,
  BriefcaseBusiness,
  Workflow,
  FilePlus2,
];
const nav = ["Home", "My Documents", "Templates", "Settings"];
type Summary = Pick<Doc, "id" | "title" | "updated" | "example"> & {
  name: string;
  ready: boolean;
};
type Home = {
  docs: Summary[];
  prefs: Doc["prefs"];
  custom: Template[];
  live: boolean;
  provider: string;
};
function App() {
  const [home, H] = useState<Home>({
      docs: [],
      prefs: {},
      custom: [],
      live: false,
      provider: "",
    }),
    [page, P] = useState("Home"),
    [modal, M] = useState(""),
    [d, D] = useState<Doc>(),
    [query, Q] = useState(""),
    [filter, F] = useState("All documents"),
    [category, C] = useState("All types"),
    [busy, B] = useState(""),
    [error, E] = useState(""),
    [toast, T] = useState(""),
    [saved, S] = useState("Saved"),
    [input, I] = useState(""),
    [design, G] = useState<Template>(templates[11]),
    [recommend, R] = useState(""),
    [mode, A] = useState("Guided form"),
    [missing, L] = useState(""),
    [selected, Y] = useState<Summary>(),
    [settings, U] = useState<Doc["prefs"]>({});
  const all = [...templates, ...home.custom],
    edit = page === "Edit",
    review = page === "Review",
    dash = page === "Home",
    library = page === "My Documents";
  const pending = useRef(Promise.resolve()),
    retry = useRef<() => Promise<void>>(async () => {});
  function flash(t: string) {
    T(t);
    setTimeout(() => T(""), 3200);
  }
  async function act(fn: () => Promise<void>, message = "Working…") {
    retry.current = () => act(fn, message);
    B(message);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e instanceof Error ? e.message : "Please retry.");
    } finally {
      B("");
    }
  }
  async function refresh() {
    const h: Home = await api("home");
    H(h);
    U(h.prefs);
  }
  useEffect(() => {
    act(refresh, "Opening workspace…");
  }, []);
  const latest = useRef<Doc | undefined>(undefined),
    timer = useRef<number>(0);
  function save(doc: Doc) {
    window.clearTimeout(timer.current);
    const snapshot = { ...doc, title: doc.title.trim() || "Untitled document" };
    const p = pending.current
      .catch(() => {})
      .then(async () => {
        await api("save", snapshot);
        if (latest.current === doc) S("Saved");
      });
    pending.current = p;
    p.catch(() => S("Save failed — retry"));
    return p;
  }
  function update(doc: Doc) {
    doc = { ...doc, updated: Date.now() };
    latest.current = doc;
    D(doc);
    S("Saving…");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(doc), 450);
  }
  useEffect(() => {
    function guard(e: BeforeUnloadEvent) {
      if (saved !== "Saved") {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [saved]);
  function go(p: string) {
    act(async () => {
      if (d && saved !== "Saved") await save(d);
      await refresh();
      D(undefined);
      M("");
      P(p);
      F("All documents");
      C("All types");
      Q("");
      window.scrollTo(0, 0);
    });
  }
  function dialog(m: string, v = "") {
    M(m);
    I(v);
    R("");
    E("");
  }
  function start(doc: Doc, p = "Edit", existing = false) {
    M("");
    P(p);
    A("Guided form");
    L("");
    if (existing) {
      latest.current = doc;
      D(doc);
      S("Saved");
    } else update(doc);
    window.scrollTo(0, 0);
  }
  function choose(t: Template) {
    if (t === templates[11]) dialog("Custom Document");
    else start(blank(t, home.prefs));
  }
  async function store(custom = home.custom, prefs = home.prefs) {
    await api("settings", { custom, prefs });
    await refresh();
  }
  async function open(item: Summary, action = "Open") {
    let doc: Doc = await api("doc/" + item.id);
    if (action === "Delete") {
      await api("doc/" + doc.id, undefined, "DELETE");
    } else if (action === "Duplicate") {
      await api("save", {
        ...doc,
        id: crypto.randomUUID(),
        title: (doc.title + " (copy)").slice(0, 160),
        updated: Date.now(),
      });
    } else if (action === "Rename") {
      await api("save", {
        ...doc,
        title: input,
        result: doc.result && { ...doc.result, title: input },
        updated: Date.now(),
      });
    } else {
      if ((doc.example || action !== "Open") && !doc.result) {
        doc.result = await task("generate", doc);
        await api("save", doc);
      }
      if (action === "Open") {
        start(doc, doc.result ? "Review" : "Edit", true);
        return;
      }
      await download(doc, action);
    }
    M("");
    await refresh();
  }
  function cards(list: Template[]) {
    return (
      <div className="cards">
        {list.map((t, i) => {
          const idx = templates.indexOf(t),
            Icon = icons[idx] || FilePlus2;
          return (
            <button key={i} className="card" onClick={() => choose(t)}>
              <span className={"tile tone" + idx}>
                <Icon />
              </span>
              <span>
                <b>{t.name}</b>
                <small>{t.desc}</small>
              </span>
              <ChevronRight className="chev" />
            </button>
          );
        })}
      </div>
    );
  }
  function notesButton() {
    return (
      <button
        className="banner"
        onClick={() => dialog("Start with your notes")}
      >
        <Banner />
        <span className="spark">
          <Sparkles />
        </span>
        <span>
          <b>
            Start with your notes <ArrowRight />
          </b>
          <small>
            Paste rough notes or an email and get a suggested document type.
          </small>
        </span>
      </button>
    );
  }
  function docs() {
    const docs = home.docs
      .filter(
        (x) =>
          (x.name + " " + x.title)
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (category === "All types" || category === x.name) &&
          (filter === "All documents" ||
            (filter === "Examples"
              ? x.example
              : filter === "Drafts"
                ? !x.ready && !x.example
                : x.ready)),
      )
      .sort((a, b) => b.updated - a.updated);
    return (
      <>
        <div className="between recent">
          <h2>{library ? "Your library" : "Recent documents"}</h2>
          <div className="row">
            <div className="search">
              <Search />
              <input
                placeholder="Search documents"
                aria-label="Search documents"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
            </div>
            <button
              className={
                "outline " +
                (filter !== "All documents" || category !== "All types"
                  ? "active"
                  : "")
              }
              onClick={() => M("Filter documents")}
            >
              <SlidersHorizontal />
              Filter
            </button>
            {!library && (
              <button className="link" onClick={() => go(nav[1])}>
                View all <ArrowRight />
              </button>
            )}
          </div>
        </div>
        <div className="sheet docs">
          {docs.slice(0, library ? undefined : 5).map((x) => {
            const idx = templates.findIndex((t) => t.name === x.name),
              Icon = icons[idx] || FileText;
            const minutes = Math.floor((Date.now() - x.updated) / 60000);
            return (
              <div className="docrow" key={x.id}>
                <button onClick={() => act(() => open(x), "Opening document…")}>
                  <span className={"tile tone" + idx}>
                    <Icon />
                  </span>
                  <b>{x.title}</b>
                </button>
                <span>{x.name}</span>
                <span>
                  <i className={x.example ? "" : x.ready ? "green" : "amber"}>
                    {x.example ? "Example" : x.ready ? "In review" : "Draft"}
                  </i>
                </span>
                <span>
                  {minutes < 1
                    ? "Just now"
                    : minutes < 60
                      ? minutes + " min ago"
                      : minutes < 1440
                        ? Math.floor(minutes / 60) +
                          (minutes < 120 ? " hour ago" : " hours ago")
                        : new Date(x.updated).toLocaleDateString()}
                </span>
                <button
                  aria-label={"Options for " + x.title}
                  onClick={() => {
                    Y(x);
                    M("Document options");
                  }}
                >
                  <Ellipsis />
                </button>
              </div>
            );
          })}
          {!docs.length && (
            <p className="empty">
              No documents found. Try another filter or create a document.
            </p>
          )}
        </div>
      </>
    );
  }
  async function extract(doc: Doc) {
    const { answers, missing } = await task("extract", doc);
    const v = { ...doc.values };
    let count = 0;
    for (const a of answers) {
      const f = doc.t.fields.find(
        (f) => f.name.toLowerCase() === a.name.toLowerCase(),
      );
      if (
        f &&
        !v[f.name] &&
        doc.notes.includes(a.value) &&
        (["List", "Paragraph", "Text", "Measurement"].includes(f.type) ||
          (f.type === "Date" && /^\d{4}-\d{2}-\d{2}$/.test(a.value)) ||
          (["Currency", "Number"].includes(f.type) &&
            /^-?\d+(\.\d+)?$/.test(a.value)) ||
          (f.type === "Choice" && f.options?.split(",").includes(a.value)))
      ) {
        v[f.name] = a.value;
        count++;
      }
    }
    const gaps = doc.t.fields
      .filter(
        (f) =>
          f.type !== "Section" &&
          !v[f.name] &&
          /objective|result|problem|recommend|decision|impact|action|observation/i.test(
            f.name,
          ),
      )
      .slice(0, 3)
      .map((f) => f.name);
    start({ ...doc, values: v });
    L(
      (count
        ? count + " matching fields filled. Review them below. "
        : "Notes retained. No exact field matches found. ") +
        ([...missing, ...gaps].length
          ? "Optional details to consider — " +
            [...new Set([...missing, ...gaps])].join(", ")
          : ""),
    );
  }
  function generate(doc: Doc) {
    act(async () => {
      const out: Report = await task("generate", doc);
      start(
        {
          ...doc,
          title: out.title,
          result: out,
          history: doc.result ? [doc.result, ...doc.history] : doc.history,
        },
        "Review",
      );
    }, "Preparing your document…");
  }
  async function upload(files: File[], replace?: number) {
    if (!d) return;
    const assets = d.assets.slice();
    let result = d.result;
    for (const file of files) {
      if (
        !["image/jpeg", "image/png", "application/pdf"].includes(file.type) ||
        file.size > 4194304 ||
        assets.length >= 30
      )
        throw Error("Choose up to 30 PNG, JPEG or PDF files under 4 MB each.");
      if (file.type.startsWith("image")) {
        const bmp = await createImageBitmap(file);
        if (bmp.width * bmp.height > 25000000)
          throw Error("Use a photo under 25 megapixels.");
        bmp.close();
      }
      const { id } = await api("file", file);
      const a = {
        id,
        name: file.name,
        image: file.type !== "application/pdf",
        caption: "",
      };
      if (replace === undefined) assets.push(a);
      else {
        const old = assets[replace];
        assets.push({ ...old, archived: true });
        assets[replace] = { ...a, caption: old.caption };
        if (result)
          result = {
            ...result,
            blocks: result.blocks.map((b) =>
              b.text === old.id ? { ...b, text: id } : b,
            ),
          };
      }
    }
    update({
      ...d,
      assets,
      result,
      history:
        replace !== undefined && d.result
          ? [d.result, ...d.history]
          : d.history,
    });
  }
  const create = (
    <button className="primary" onClick={() => go("Templates")}>
      <Plus />
      Create Document
    </button>
  );
  return (
    <>
      <header>
        <div className="wrap between">
          <button className="brand" onClick={() => go("Home")}>
            <svg width="35" height="37" viewBox="0 0 36 38">
              <path
                fill="#2563eb"
                d="M2 6Q2 2 6 2H22L33 13V32Q33 36 29 36H6Q2 36 2 32Z"
              />
              <path fill="#9dccff" d="M21 2V11Q21 14 24 14H33Z" />
              <path
                stroke="white"
                strokeWidth="2.6"
                strokeLinecap="round"
                d="M10 14h5M10 21h15M10 28h10"
              />
            </svg>
            ClearBrief
          </button>
          <nav>
            {[House, Files, LayoutGrid, Settings].map((Icon, i) => (
              <button
                key={i}
                className={nav[i] === page ? "current" : ""}
                onClick={() => go(nav[i])}
              >
                <Icon />
                {nav[i]}
              </button>
            ))}
          </nav>
          <div className="row identity">
            <button
              onClick={() =>
                act(async () => {
                  if (d && saved !== "Saved") await save(d);
                  lock();
                  location.reload();
                })
              }
            >
              Sign out
            </button>
            <button className="demo" onClick={() => M("Privacy & review")}>
              <em />
              {home.live ? "AI enabled" : "Demo mode"}
            </button>
            <button
              className="avatar"
              aria-label="User settings"
              onClick={() => go("Settings")}
            >
              {home.prefs["Prepared by"]
                ?.split(" ")
                .slice(0, 2)
                .map((x) => x[0])
                .join("")
                .toUpperCase() || "CB"}
            </button>
          </div>
        </div>
      </header>
      <main className={"wrap " + (review ? "wide" : "")}>
        {(dash || library || page === "Templates") && (
          <>
            <div className="between intro">
              <h1>{dash ? "What would you like to communicate?" : page}</h1>
              {page !== "Templates" && create}
            </div>
            {!library && (
              <>
                {notesButton()}
                <div className="between caption">
                  <h2>{dash ? "Popular templates" : "All templates"}</h2>
                  {dash && (
                    <button className="link" onClick={() => go("Templates")}>
                      View all templates <ArrowRight />
                    </button>
                  )}
                </div>
                {cards(dash ? templates.slice(0, 6) : all)}
              </>
            )}
            {(dash || library) && docs()}
          </>
        )}
        {page === "Settings" && (
          <div className="narrow">
            <h1>Settings</h1>
            <article className="sheet">
              <h2>Document defaults</h2>
              <Preferences p={settings} set={U} />
              <button
                className="primary"
                onClick={() =>
                  act(async () => {
                    await store(home.custom, settings);
                    flash("Settings saved");
                  })
                }
              >
                Save settings
              </button>
            </article>
            <article className="sheet">
              <h2>Privacy & review</h2>
              {privacy(home)}
            </article>
          </div>
        )}
        {d && (
          <>
            <div className="between top">
              <button onClick={() => (review ? P("Edit") : go("Home"))}>
                <ArrowLeft />
                {review ? "Edit inputs" : "Home"}
              </button>
              <button onClick={() => act(() => save(d))}>
                <CloudCheck />
                {saved}
              </button>
            </div>
            {edit && (
              <div className="narrow">
                <div className="between">
                  <h1>{d.t.name}</h1>
                  <button
                    className="link"
                    onClick={() => {
                      G(d.t);
                      M("Edit questions");
                    }}
                  >
                    <Pencil />
                    Edit questions
                  </button>
                </div>
                <p>{d.t.desc} Skip any questions that don’t apply.</p>
                {!home.live && (
                  <p className="notice">
                    Demo mode uses local formatting rules. Use fictional data
                    only.
                  </p>
                )}
                <article className="sheet">
                  <strong>Document title</strong>
                  <input
                    aria-label="Document title"
                    maxLength={160}
                    value={d.title}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => update({ ...d, title: e.target.value })}
                  />
                  <div className="tabs">
                    {["Guided form", "Start with your notes"].map((x) => (
                      <button
                        key={x}
                        className={mode === x ? "active" : ""}
                        onClick={() => A(x)}
                      >
                        {x === mode ? <Check /> : <NotebookPen />}
                        {x}
                      </button>
                    ))}
                  </div>
                  {(mode !== "Guided form" || d.notes) && (
                    <>
                      <strong>Source notes</strong>
                      <textarea
                        className="large"
                        placeholder="Paste an email, meeting notes or trial observations…"
                        value={d.notes}
                        onChange={(e) =>
                          update({ ...d, notes: e.target.value })
                        }
                      />
                      <button
                        className="outline"
                        disabled={!d.notes.trim()}
                        onClick={() => act(() => extract(d))}
                      >
                        Extract & review fields
                      </button>
                    </>
                  )}
                  {missing && <p className="notice">{missing}</p>}
                  {mode === "Guided form" && (
                    <>
                      {d.t.fields.map((f) => (
                        <Question
                          key={f.name}
                          f={f}
                          v={d.values[f.name]}
                          set={(v) =>
                            update({
                              ...d,
                              values: { ...d.values, [f.name]: v },
                            })
                          }
                        />
                      ))}
                      <Question
                        f={{ name: "Additional notes", type: "Paragraph" }}
                        v={d.values["Additional notes"]}
                        set={(v) =>
                          update({
                            ...d,
                            values: { ...d.values, "Additional notes": v },
                          })
                        }
                      />
                      <button
                        className="link"
                        onClick={() => {
                          G({
                            ...d.t,
                            fields: [
                              ...d.t.fields,
                              { name: "", type: "Paragraph" },
                            ],
                          });
                          M("Edit questions");
                        }}
                      >
                        <Plus /> Add a question or section
                      </button>
                    </>
                  )}
                </article>
                <article className="sheet">
                  <h2>Photos & supporting files</h2>
                  <p>
                    PNG, JPEG or PDF up to 4 MB each. PDFs are stored for
                    reference only.
                  </p>
                  {d.assets.map(
                    (a, i) =>
                      !a.archived && (
                        <div key={a.id} className="row">
                          <Attachment asset={a} />
                          {a.image && (
                            <input
                              placeholder="Photo caption"
                              value={a.caption}
                              onChange={(e) =>
                                update({
                                  ...d,
                                  assets: d.assets.map((x) =>
                                    x === a
                                      ? { ...a, caption: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            />
                          )}
                          <button
                            title="Remove attachment"
                            onClick={() =>
                              confirm(
                                "Remove this file and any saved versions containing it?",
                              ) &&
                              update({
                                ...d,
                                assets: d.assets.filter((x) => x !== a),
                                history: d.history.filter(
                                  (v) =>
                                    !v.blocks.some(
                                      (b) =>
                                        b.kind === "Image" && b.text === a.id,
                                    ),
                                ),
                                result:
                                  d.result &&
                                  d.result.blocks.some(
                                    (b) =>
                                      b.kind !== "Image" || b.text !== a.id,
                                  )
                                    ? {
                                        ...d.result,
                                        blocks: d.result.blocks.filter(
                                          (b) =>
                                            b.kind !== "Image" ||
                                            b.text !== a.id,
                                        ),
                                      }
                                    : undefined,
                              })
                            }
                          >
                            <X />
                          </button>
                        </div>
                      ),
                  )}
                  <label className="upload">
                    <Upload />
                    Add files
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,application/pdf"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        act(() => upload(files), "Uploading…");
                        e.target.value = "";
                      }}
                    />
                  </label>
                </article>
                <article className="sheet">
                  <h2>Audience & document preferences</h2>
                  <Preferences
                    p={d.prefs}
                    set={(prefs) => update({ ...d, prefs })}
                  />
                </article>
                <div className="between bar">
                  <button
                    className="outline"
                    onClick={() => go("My Documents")}
                  >
                    Save & close
                  </button>
                  {d.result && (
                    <button onClick={() => P("Review")}>Last preview</button>
                  )}
                  <button
                    className="primary"
                    disabled={
                      !d.title.trim() ||
                      (!d.notes.trim() &&
                        !Object.values(d.values).some((v) =>
                          typeof v === "string"
                            ? v.trim()
                            : v.slice(1).flat().some(Boolean),
                        ) &&
                        !d.assets.some((a) => a.image && !a.archived))
                    }
                    onClick={() => generate(d)}
                  >
                    <Sparkles />
                    {d.result ? "Regenerate" : "Generate document"}
                  </button>
                </div>
              </div>
            )}
            {review && d.result && (
              <Review
                d={d}
                update={update}
                act={act}
                live={home.live}
                upload={upload}
                show={() => M("Export document")}
              />
            )}
          </>
        )}
        <footer>
          ClearBrief <span>·</span>{" "}
          {home.live
            ? "Review drafts before use"
            : "Demo mode · Fictional data only"}{" "}
          <button onClick={() => M("Privacy & review")}>
            <CircleHelp /> Privacy & review
          </button>
        </footer>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") M("");
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={modal}
            className="sheet modal"
          >
            <div className="between">
              <h2>{modal}</h2>
              <button autoFocus title="Close" onClick={() => M("")}>
                <X />
              </button>
            </div>
            {modal === "Privacy & review" && privacy(home)}
            {modal === "Filter documents" && (
              <>
                <strong>Status</strong>
                <Select
                  label="Status"
                  options={["All documents", "Drafts", "In review", "Examples"]}
                  value={filter}
                  onChange={F}
                />
                <strong>Template</strong>
                <Select
                  label="Template"
                  options={[
                    "All types",
                    ...new Set(home.docs.map((x) => x.name)),
                  ]}
                  value={category}
                  onChange={C}
                />
                <button className="primary" onClick={() => M("")}>
                  Show documents
                </button>
              </>
            )}
            {modal === "Start with your notes" && (
              <>
                <p>
                  {home.live
                    ? "Paste your information to find a suitable template."
                    : "Use fictional notes only. Demo mode matches keywords and lines such as “Observations: Even color”."}
                </p>
                <textarea
                  className="large"
                  placeholder="Paste notes or an email here…"
                  value={input}
                  onChange={(e) => {
                    I(e.target.value);
                    R("");
                  }}
                />
                {recommend ? (
                  <>
                    <strong>Suggested template · change if needed</strong>
                    <Select
                      label="Suggested template"
                      value={recommend}
                      options={all.map((t) => t.name)}
                      onChange={R}
                    />
                    <button
                      className="primary"
                      onClick={() =>
                        act(
                          () =>
                            extract({
                              ...blank(
                                all.find((t) => t.name === recommend)!,
                                home.prefs,
                              ),
                              notes: input,
                            }),
                          "Organizing notes…",
                        )
                      }
                    >
                      Review fields <ArrowRight />
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={!input.trim()}
                    onClick={() =>
                      act(async () =>
                        R(
                          (
                            await task("recommend", {
                              ...blank(templates[11]),
                              notes: input,
                            })
                          ).name,
                        ),
                      )
                    }
                  >
                    Suggest template <ArrowRight />
                  </button>
                )}
              </>
            )}
            {modal === "Custom Document" && (
              <>
                <p>
                  What do you want to communicate?{" "}
                  {!home.live && "Demo mode uses a starter set of questions."}
                </p>
                <textarea
                  value={input}
                  onChange={(e) => I(e.target.value)}
                  placeholder="Explain a packaging change and how it could reduce labor…"
                />
                <button
                  className="primary"
                  disabled={!input.trim()}
                  onClick={() =>
                    act(async () => {
                      G(await task("custom", blank(templates[11]), input));
                      M("Design template");
                    })
                  }
                >
                  Suggest questions
                </button>
              </>
            )}
            {["Design template", "Edit questions"].includes(modal) && (
              <>
                <strong>Template name</strong>
                <input
                  value={design.name}
                  onChange={(e) => G({ ...design, name: e.target.value })}
                />
                <p>
                  Choose Section to group questions or Table to add a
                  comparison.
                </p>
                <Designer
                  fields={design.fields}
                  set={(fields) => G({ ...design, fields })}
                />
                <div className="row">
                  <button
                    className="primary"
                    onClick={() =>
                      act(async () => {
                        const check = template.safeParse(design);
                        if (!check.success)
                          throw Error(
                            "Enter a unique label for every question and a template name.",
                          );
                        if (modal === "Design template") {
                          if (all.some((x) => x.name === check.data.name))
                            throw Error("This template name is already taken.");
                          await store([...home.custom, check.data]);
                          start({
                            ...blank(check.data, home.prefs),
                            title: check.data.name,
                            notes: input,
                          });
                        } else if (d) {
                          const t = check.data;
                          update({
                            ...d,
                            t,
                            values: Object.fromEntries(
                              Object.entries(d.values).filter(
                                ([k]) =>
                                  k === "Additional notes" ||
                                  t.fields.some((f) => f.name === k),
                              ),
                            ),
                          });
                          M("");
                        }
                      })
                    }
                  >
                    {modal === "Design template"
                      ? "Save template & start"
                      : "Apply changes"}
                  </button>
                </div>
                {modal === "Edit questions" && (
                  <small>
                    Removing or renaming a question clears its answer.
                  </small>
                )}
              </>
            )}
            {selected && modal === "Document options" && (
              <>
                <p>{selected.title}</p>
                {[
                  "Open",
                  "Rename",
                  "Duplicate",
                  ...(selected.ready || selected.example
                    ? ["pdf", "docx"]
                    : []),
                  "Delete",
                ].map((a, i) => {
                  const Icon =
                    a === "Delete"
                      ? Trash2
                      : [FolderOpen, Pencil, Copy, Download, Download][i];
                  return (
                    <button
                      key={a}
                      className="option"
                      onClick={() =>
                        ["Rename", "Delete"].includes(a)
                          ? dialog(a, selected.title)
                          : act(() => open(selected, a))
                      }
                    >
                      <Icon />
                      {a.toLowerCase() === a ? "Export " + a.toUpperCase() : a}
                    </button>
                  );
                })}
              </>
            )}
            {selected && ["Rename", "Delete"].includes(modal) && (
              <>
                {modal === "Rename" ? (
                  <input
                    maxLength={160}
                    value={input}
                    onChange={(e) => I(e.target.value)}
                  />
                ) : (
                  <p>Permanently delete “{selected.title}” and its history?</p>
                )}
                <button
                  className="primary"
                  disabled={!input.trim()}
                  onClick={() => act(() => open(selected, modal))}
                >
                  {modal}
                </button>
              </>
            )}
            {modal === "Export document" && d && (
              <>
                <p>
                  Review all claims, measurements and decisions before sharing.
                </p>
                {["pdf", "docx"].map((x) => (
                  <button
                    className="option"
                    key={x}
                    onClick={() =>
                      act(() => download(d, x), "Preparing download…")
                    }
                  >
                    <Download /> Download {x.toUpperCase()}
                  </button>
                ))}
                <button
                  className="option"
                  onClick={() =>
                    act(async () => {
                      await copy(d.result!);
                      flash("Formatted text copied");
                    })
                  }
                >
                  <Copy />
                  Copy formatted text
                </button>
                <button
                  className="option"
                  onClick={() =>
                    act(async () =>
                      dialog("Generate Email", (await task("email", d)).email),
                    )
                  }
                >
                  <FilePenLine />
                  Generate Email
                </button>
              </>
            )}
            {modal === "Generate Email" && (
              <>
                <textarea
                  className="large"
                  value={input}
                  onChange={(e) => I(e.target.value)}
                />
                <button
                  className="primary"
                  onClick={() =>
                    act(async () => {
                      await navigator.clipboard.writeText(input);
                      flash("Email copied");
                    })
                  }
                >
                  Copy email
                </button>
              </>
            )}
          </section>
        </div>
      )}
      {busy && (
        <div className="overlay loading">
          <b>
            <LoaderCircle />
            {busy}
          </b>
        </div>
      )}
      {error && (
        <div role="alert" className="toast">
          {error}
          <button onClick={() => retry.current()}>Retry</button>
          <button onClick={() => E("")}>
            <X />
          </button>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
function privacy(h: Home) {
  return (
    <>
      <p>
        {h.live
          ? "Text inputs and generated content are sent to " + h.provider + "."
          : "Demo mode uses local rules and fictional examples. Do not enter company information. No AI service is connected."}
      </p>
      <p>
        Documents, files and settings are encrypted in this browser only.
        Clearing site data deletes them. The app server processes drafting
        requests and renders visible report text and photos for previews and
        exports. Supporting PDFs stay local. Sign out to change consent.
      </p>
      <p>
        All output is a draft requiring human review. Never treat drafts as
        approved manufacturing records, SOPs or safety validations.
      </p>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <Gate>
    <App />
  </Gate>,
);
