import React, { useEffect, useState } from "react";
import { LockKeyhole, ArrowRight } from "lucide-react";
import { login } from "./api";
import { file } from "./storage";
export function Attachment({
  asset,
}: {
  asset: { id: string; name: string; image: boolean };
}) {
  const [url, set] = useState("");
  useEffect(() => {
    let active = true,
      src = "";
    file(asset.id)
      .then((blob) => {
        if (active) {
          src = URL.createObjectURL(blob);
          set(src);
        }
      })
      .catch(() => {
        if (active) set("error");
      });
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [asset.id]);
  if (!url || url === "error")
    return <small>{url ? "File unavailable" : "Loading…"}</small>;
  return asset.image ? (
    <img className="thumb" alt={asset.name} src={url} />
  ) : (
    <a href={url} download={asset.name}>
      {asset.name}
    </a>
  );
}
export default function Gate({ children }: { children: React.ReactNode }) {
  const [open, O] = useState(false),
    [busy, B] = useState(!!sessionStorage.getItem("brief.token")),
    [error, E] = useState(""),
    [consent, C] = useState(false);
  async function enter(password?: string) {
    B(true);
    E("");
    try {
      await login(password, consent);
      O(true);
    } catch (e) {
      E(e instanceof Error ? e.message : "Sign-in failed.");
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    if (sessionStorage.getItem("brief.token")) void enter();
  }, []);
  if (open) return children;
  return (
    <main className="gate">
      <form
        className="sheet"
        onSubmit={(e) => {
          e.preventDefault();
          void enter(String(new FormData(e.currentTarget).get("password")));
        }}
      >
        <div className="row">
          <span className="tile">
            <LockKeyhole />
          </span>
          <h1>ClearBrief</h1>
        </div>
        <p>
          Your encrypted library stays in this browser on this device. Clearing
          site data removes it. Export important reports for safekeeping.
        </p>
        <label>
          <strong>App password</strong>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            autoFocus
          />
        </label>
        <label className="permission">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => C(e.target.checked)}
          />
          Allow Google Gemini to process my text this session. I have permission
          to share it.
        </label>
        <p>
          Leave unchecked to use demo mode. Your app server processes text for
          drafting and visible report content, including photos, for previews
          and exports. Supporting PDFs stay on this device.
        </p>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy
            ? "Opening…"
            : consent
              ? "Continue with Gemini"
              : "Continue in demo mode"}{" "}
          <ArrowRight />
        </button>
      </form>
    </main>
  );
}
