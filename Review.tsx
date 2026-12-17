import React, { useState, useEffect } from "react";
import {
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Trash2,
  Plus,
  Undo2,
  PanelLeft,
  PanelRight,
  Download,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { type Doc, type Report, type Block, kinds } from "./model";
import { api, task } from "./api";
import { Grid, Select } from "./fields";
function describe(b: Block) {
  return [
    b.heading,
    b.kind,
    b.kind === "Image" ? "" : b.text,
    ...(b.rows || []).map((r) => r.join(" | ")),
  ].join("\n");
}
export default function Review({
  d,
  update,
  act,
  live,
  upload,
  show,
}: {
  d: Doc;
  update: (d: Doc) => void;
  act: (fn: () => Promise<void>, msg?: string) => void;
  live: boolean;
  upload: (files: File[], i: number) => Promise<void>;
  show: () => void;
}) {
  const r = d.result!,
    bs = r.blocks;
  const [pages, set] = useState<string[]>([]),
    [status, S] = useState("Rendering…"),
    [tick, T] = useState(0),
    [idx, I] = useState(-1),
    [left, L] = useState(true),
    [right, R] = useState(true),
    [prompt, P] = useState(""),
    [proposal, A] = useState<Report>(),
    [source, O] = useState<Report>(),
    [msg, M] = useState("");
  const b = bs[idx];
  useEffect(() => {
    let stop = false;
    S("Rendering…");
    const timer = setTimeout(async () => {
      try {
        const images = await api("export/preview", d);
        if (!stop) {
          set(images);
          S("");
        }
      } catch {
        if (!stop) S("Preview unavailable");
      }
    }, 400);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [d, tick]);
  function change(result: Report, remember = true) {
    A(undefined);
    M("");
    update({
      ...d,
      result,
      title: result.title,
      history: remember ? [r, ...d.history] : d.history,
    });
  }
  function patch(data: Partial<Block>, remember = false) {
    change(
      { ...r, blocks: bs.map((x, i) => (i === idx ? { ...x, ...data } : x)) },
      remember,
    );
  }
  function move(to: number) {
    const blocks = bs.slice();
    blocks.splice(idx, 1);
    blocks.splice(to, 0, b);
    change({ ...r, blocks });
    I(to);
  }
  function revise(instruction: string) {
    act(async () => {
      const next = await task("revise", d, instruction, idx);
      if (JSON.stringify(next) === JSON.stringify(r)) {
        M("No changes made. Try another section or request.");
        return;
      }
      O(r);
      A(next);
    }, "Preparing revision…");
  }
  function restore(i: number) {
    const result = d.history[i];
    const ids = new Set(
      result.blocks.filter((b) => b.kind === "Image").map((b) => b.text),
    );
    const assets = d.assets.map((a) =>
      a.image ? { ...a, archived: !ids.has(a.id) } : a,
    );
    A(undefined);
    update({
      ...d,
      result,
      title: result.title,
      history: [r, ...d.history],
      assets,
    });
    I(-1);
  }
  return (
    <>
      <div className="between tools">
        <button title="Toggle outline" onClick={() => L(!left)}>
          <PanelLeft />
        </button>
        <input
          aria-label="Report title"
          value={r.title}
          maxLength={160}
          onChange={(e) => {
            if (e.target.value.trim())
              change({ ...r, title: e.target.value }, false);
          }}
        />
        <button disabled={!d.history.length} onClick={() => restore(0)}>
          <Undo2 />
          Undo
        </button>
        <button className="primary" onClick={show}>
          <Download />
          Export
        </button>
        <button title="Toggle assistant" onClick={() => R(!right)}>
          <PanelRight />
        </button>
      </div>
      {bs.some((x) => x.kind === "Warning") && (
        <p className="notice">
          Review flagged information before sharing.{" "}
          {bs
            .filter((x) => x.kind === "Warning")
            .map((x) => x.text)
            .join(" ")}
        </p>
      )}
      <div className="studio">
        {left && (
          <aside className="sheet">
            <h3>Document outline</h3>
            <button
              className={"option " + (!b ? "active" : "")}
              onClick={() => I(-1)}
            >
              Whole document
            </button>
            {bs.map((x, i) => (
              <button
                className={"option " + (i === idx ? "active" : "")}
                key={i}
                onClick={() => I(i)}
              >
                {x.hidden && <EyeOff />}
                {x.heading || x.kind}
              </button>
            ))}
            <button
              className="link"
              onClick={() => {
                change({
                  ...r,
                  blocks: [
                    ...bs,
                    { kind: "Paragraph", heading: "New section", text: "" },
                  ],
                });
                I(bs.length);
              }}
            >
              <Plus />
              Add section
            </button>
            {b && (
              <>
                <h3>Edit section</h3>
                <div className="between">
                  {[ArrowUp, ArrowDown, EyeOff, Trash2].map((Icon, i) => (
                    <button
                      title={
                        [
                          "Move up",
                          "Move down",
                          "Toggle visibility",
                          "Delete section",
                        ][i]
                      }
                      disabled={
                        (i === 0 && !idx) ||
                        (i === 1 && idx === bs.length - 1) ||
                        (i === 3 && bs.length === 1)
                      }
                      key={i}
                      onClick={() => {
                        if (i < 2) move(idx + (i ? 1 : -1));
                        else if (i === 2) patch({ hidden: !b.hidden }, true);
                        else {
                          change({ ...r, blocks: bs.filter((x) => x !== b) });
                          I(-1);
                        }
                      }}
                    >
                      {i === 2 && b.hidden ? <Eye /> : <Icon />}
                    </button>
                  ))}
                </div>
                <input
                  aria-label="Section heading or caption"
                  value={b.heading}
                  onChange={(e) => patch({ heading: e.target.value })}
                />
                {b.kind === "Image" ? (
                  <label>
                    Replace photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f)
                          act(() =>
                            upload(
                              [f],
                              d.assets.findIndex((a) => a.id === b.text),
                            ),
                          );
                      }}
                    />
                  </label>
                ) : (
                  <>
                    <Select
                      label="Layout"
                      options={kinds.filter(
                        (x) =>
                          x !== "Image" &&
                          (x !== "Chart" ||
                            (!!b.rows &&
                              b.rows.length >= 3 &&
                              b.rows.length <= 13 &&
                              b.rows
                                .slice(1)
                                .every(
                                  (r) =>
                                    r.length === 2 &&
                                    /^\d+(\.\d+)?$/.test(r[1]),
                                ))),
                      )}
                      value={b.kind}
                      onChange={(v) => patch({ kind: v as Block["kind"] })}
                    />
                    <textarea
                      aria-label="Section text"
                      value={b.text}
                      onChange={(e) => patch({ text: e.target.value })}
                    />
                    {(b.rows || b.kind === "Table") && (
                      <Grid
                        rows={
                          b.rows || [
                            ["Item", "Value"],
                            ["", ""],
                          ]
                        }
                        set={(rows) => patch({ rows })}
                      />
                    )}
                  </>
                )}
                {b.rows && (
                  <small>
                    For a bar chart, use two columns with labels and nonnegative
                    numbers in the same unit, then choose Chart.
                  </small>
                )}
                {b.sources?.length ? (
                  <small>Sources · {b.sources.join(", ")}</small>
                ) : null}
                {live && (
                  <button
                    className="link"
                    onClick={() =>
                      revise("Regenerate this section from the supplied inputs")
                    }
                  >
                    <RefreshCw />
                    Regenerate section
                  </button>
                )}
              </>
            )}
            <details>
              <summary>Original information</summary>
              <pre>{d.notes}</pre>
              {Object.entries(d.values).map(([k, v]) => (
                <p key={k}>
                  <b>{k}</b>
                  <br />
                  {Array.isArray(v)
                    ? v.map((row) => row.join(" | ")).join("\n")
                    : v}
                </p>
              ))}
            </details>
            <details>
              <summary>Version history ({d.history.length})</summary>
              {d.history.map((v, i) => (
                <details key={i}>
                  <summary>
                    Version {d.history.length - i} · {v.title}
                  </summary>
                  <pre>{v.blocks.map(describe).join("\n")}</pre>
                  <button className="link" onClick={() => restore(i)}>
                    Restore
                  </button>
                </details>
              ))}
            </details>
          </aside>
        )}
        <div className="preview">
          {status && (
            <div role="status">
              {status}
              {status.includes("unavailable") && (
                <button onClick={() => T(tick + 1)}>Retry</button>
              )}
            </div>
          )}
          {pages.map((x, i) => (
            <img
              key={i}
              src={"data:image/png;base64," + x}
              alt={"Document page " + (i + 1)}
            />
          ))}
          <details>
            <summary>Read as text</summary>
            <pre>
              {bs
                .filter((x) => !x.hidden)
                .map(describe)
                .join("\n\n")}
            </pre>
          </details>
        </div>
        {right && (
          <aside className="sheet">
            <h3>
              <Sparkles /> Editing assistant
            </h3>
            <p>
              {live
                ? "Describe a change to your selection."
                : "Demo mode supports simple formatting rules. Shortening keeps the first sentence. Review omissions carefully."}
            </p>
            <Select
              label="Revision scope"
              options={[
                "Whole document",
                ...bs.map((x, i) => i + 1 + ". " + x.heading),
              ]}
              value={b ? idx + 1 + ". " + b.heading : "Whole document"}
              onChange={(x) => I(x === "Whole document" ? -1 : parseInt(x) - 1)}
            />
            <textarea
              placeholder="Describe what you would like to change…"
              value={prompt}
              onChange={(e) => P(e.target.value)}
            />
            <button
              className="primary"
              disabled={!prompt.trim()}
              onClick={() => revise(prompt)}
            >
              Suggest revision
            </button>
            {msg && <p>{msg}</p>}
            {proposal && source ? (
              <>
                <h3>Review changes</h3>
                {Array.from(
                  {
                    length: Math.max(
                      source.blocks.length,
                      proposal.blocks.length,
                    ),
                  },
                  (_, i) => {
                    const x = source.blocks[i],
                      y = proposal.blocks[i];
                    return JSON.stringify(x) === JSON.stringify(y) ? null : (
                      <div key={i}>
                        <small>Before</small>
                        <pre>{x ? describe(x) : "—"}</pre>
                        <small>After</small>
                        <pre>{y ? describe(y) : "—"}</pre>
                      </div>
                    );
                  },
                )}
                <button
                  className="primary"
                  onClick={() => {
                    change(proposal);
                    I(-1);
                  }}
                >
                  Accept
                </button>
                <button onClick={() => A(undefined)}>Reject</button>
              </>
            ) : (
              <>
                <h3>Try a change</h3>
                {[
                  "Make this shorter",
                  "Turn into bullet points",
                  "Highlight cost savings",
                  "Move procedure to appendix",
                ].map((x) => (
                  <button key={x} className="option" onClick={() => P(x)}>
                    {x}
                  </button>
                ))}
              </>
            )}
          </aside>
        )}
      </div>
    </>
  );
}
