import React, { useState } from "react";
import { Plus, X, Trash2, ChevronDown } from "lucide-react";
import { types, type Field, type Values } from "./model";
export function Select({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="select">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((x, i) => (
          <option key={i} value={x}>
            {x || "Choose…"}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </div>
  );
}
export function Grid({
  rows,
  set,
}: {
  rows: string[][];
  set: (v: string[][]) => void;
}) {
  return (
    <div className="gridwrap">
      {rows.map((r, i) => (
        <div className="row" key={i}>
          {r.map((c, j) => (
            <input
              key={j}
              aria-label={"Row " + (i + 1) + " column " + (j + 1)}
              type={i && rows[0][j] === "Due date" ? "date" : "text"}
              value={c}
              onChange={(e) =>
                set(
                  rows.map((row, a) =>
                    i === a
                      ? row.map((v, b) => (j === b ? e.target.value : v))
                      : row,
                  ),
                )
              }
            />
          ))}
          <button
            title="Remove row"
            disabled={!i}
            onClick={() => set(rows.filter((_, a) => i !== a))}
          >
            <X />
          </button>
        </div>
      ))}
      <button onClick={() => set([...rows, rows[0].map(() => "")])}>
        <Plus /> Row
      </button>
      <button
        disabled={rows[0].length >= 8}
        onClick={() => set(rows.map((r, i) => [...r, i ? "" : "Column"]))}
      >
        <Plus /> Column
      </button>
      {rows[0].length > 1 && (
        <button onClick={() => set(rows.map((r) => r.slice(0, -1)))}>
          Remove last column
        </button>
      )}
    </div>
  );
}
export function Question({
  f,
  v,
  set,
}: {
  f: Field;
  v: Values[string];
  set: (v: Values[string]) => void;
}) {
  const { name, type, options } = f,
    opts =
      options
        ?.split(",")
        .map((x) => x.trim())
        .slice(0, 8) || [],
    value = String(v || "");
  const props = {
    value,
    "aria-label": name,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(e.target.value),
  };
  if (type === "Section") return <h2>{name}</h2>;
  let control = (
    <input
      {...props}
      type={
        type === "Date"
          ? "date"
          : ["Number", "Currency"].includes(type)
            ? "number"
            : "text"
      }
      step="any"
      placeholder={
        type === "Measurement" ? "e.g. 42 kg" : type === "Currency" ? "USD" : ""
      }
    />
  );
  if (type === "Paragraph")
    control = (
      <textarea
        {...props}
        placeholder={
          /deviations/i.test(name)
            ? "Was there anything that prevented the trial from running as planned?"
            : "Add details or skip this question…"
        }
      />
    );
  if (type === "Choice")
    control = (
      <Select
        label={name}
        value={value}
        options={["", ...opts]}
        onChange={set}
      />
    );
  if (type === "Multiple")
    control = (
      <div>
        {opts.map((x) => (
          <label key={x}>
            <input
              type="checkbox"
              checked={value.split(", ").includes(x)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [value, x].filter(Boolean).join(", ")
                    : value
                        .split(", ")
                        .filter((q) => q !== x)
                        .join(", "),
                )
              }
            />
            {x}
          </label>
        ))}
      </div>
    );
  if (type === "List") {
    const items = value.split("\n");
    control = (
      <>
        {items.map((x, i) => (
          <div className="row" key={i}>
            <input
              aria-label={name + " " + (i + 1)}
              value={x}
              onChange={(e) =>
                set(
                  items
                    .map((y, j) => (i === j ? e.target.value : y))
                    .join("\n"),
                )
              }
            />
            <button
              title="Remove item"
              onClick={() => set(items.filter((_, j) => i !== j).join("\n"))}
            >
              <X />
            </button>
          </div>
        ))}
        <button onClick={() => set(value + "\n")}>
          <Plus /> Add item
        </button>
      </>
    );
  }
  if (type === "Actions" || type === "Table") {
    const heads =
      type === "Actions"
        ? ["Action", "Owner", "Due date"]
        : opts.length
          ? opts
          : ["Item", "Value"];
    control = (
      <Grid
        rows={Array.isArray(v) ? v : [heads, heads.map(() => "")]}
        set={set}
      />
    );
  }
  return (
    <div className="field">
      <strong>{name}</strong>
      {control}
    </div>
  );
}
export function Designer({
  fields,
  set,
}: {
  fields: Field[];
  set: (fs: Field[]) => void;
}) {
  return (
    <>
      {fields.map((f, i) => {
        function patch(p: Partial<Field>) {
          set(fields.map((x, j) => (j === i ? { ...x, ...p } : x)));
        }
        return (
          <div className="row design" key={i}>
            <input
              aria-label="Question name"
              placeholder="Question or heading"
              value={f.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
            <Select
              label="Question type"
              options={[...types]}
              value={f.type}
              onChange={(type) => patch({ type: type as Field["type"] })}
            />
            {["Choice", "Multiple", "Table"].includes(f.type) && (
              <input
                aria-label="Options"
                placeholder="Options separated by commas"
                value={f.options || ""}
                onChange={(e) => patch({ options: e.target.value })}
              />
            )}
            <button
              title="Delete question"
              onClick={() => set(fields.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      <button onClick={() => set([...fields, { name: "", type: "Paragraph" }])}>
        <Plus /> Add question
      </button>
    </>
  );
}
export const preferences: Record<string, string[]> = {
  Audience: [
    "Senior management",
    "Operations and production",
    "Engineering and maintenance",
    "Quality assurance",
    "Research and development",
    "Customer",
    "Cross-functional team",
  ],
  Purpose: [
    "Inform",
    "Request approval",
    "Recommend an improvement",
    "Report findings",
    "Explain a problem",
    "Compare options",
    "Provide a status update",
  ],
  Length: ["Concise", "Standard", "Detailed technical report"],
  "Page size": ["Letter", "A4"],
};
export function Preferences({
  p,
  set,
}: {
  p: Record<string, string>;
  set: (p: Record<string, string>) => void;
}) {
  return (
    <div className="pair">
      {[
        "Prepared by",
        "Department",
        "Date",
        "Revision",
        ...Object.keys(preferences),
      ].map((k) => (
        <div key={k}>
          <strong>{k}</strong>
          {preferences[k] ? (
            <Select
              label={k}
              value={p[k] || ""}
              options={
                k === "Page size"
                  ? preferences[k]
                  : ["Let AI decide", ...preferences[k]]
              }
              onChange={(v) => set({ ...p, [k]: v })}
            />
          ) : (
            <input
              aria-label={k}
              type={k === "Date" ? "date" : "text"}
              value={p[k] || ""}
              onChange={(e) => set({ ...p, [k]: e.target.value })}
            />
          )}
        </div>
      ))}
    </div>
  );
}
