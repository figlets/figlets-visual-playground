// What the dashboard is about, in the top bar: the dandiset (search the archive, or paste an id or link),
// then optionally one NWB file in it, then optionally one object in that file. Changing it keeps the
// widgets; they follow the new data.
import { useEffect, useState } from "react";
import { Menu } from "@figlets/lib1/layout";
import { searchDandisets, getDandiset, preferredVersion, parseDandisetId, listNwbFiles, type DandisetEntry } from "../agent/explore";
import type { Asset } from "@figlets/lib1/dandi";
import type { LabContext } from "../lib/types";

export function ContextBar({ ctx, onChange }: { ctx: LabContext; onChange: (c: LabContext) => void }) {
  return (
    <nav className="lab-context" aria-label="What this dashboard is about">
      <Menu align="left" label={<><span className="lab-ctx-k">Dataset</span><span className="lab-ctx-v">{ctx.dandisetId}</span></>} title={ctx.name}>
        {(close) => <DandisetSearch onPick={(c) => { onChange(c); close(); }} />}
      </Menu>
      <span className="lab-ctx-sep" aria-hidden="true">›</span>
      <Menu align="left" label={<><span className="lab-ctx-k">Session</span><span className="lab-ctx-v">{ctx.assetPath ? sessionLabel(ctx.assetPath) : "Pick a file"}</span></>} title={ctx.assetPath}>
        {(close) => <FilePick ctx={ctx} onPick={(a) => { onChange({ ...ctx, assetId: a?.asset_id, assetPath: a?.path, objectPath: undefined }); close(); }} />}
      </Menu>
      {ctx.objectPath && <>
        <span className="lab-ctx-sep" aria-hidden="true">›</span>
        <span className="lab-ctx-obj" title={ctx.objectPath}>{ctx.objectPath}
          <button className="lab-link" aria-label="Clear the object" onClick={() => onChange({ ...ctx, objectPath: undefined })}>clear</button>
        </span>
      </>}
    </nav>
  );
}

export function DandisetSearch({ onPick }: { onPick: (c: LabContext) => void }) {
  const [q, setQ] = useState(""), [res, setRes] = useState<DandisetEntry[] | null>(null), [err, setErr] = useState("");
  useEffect(() => {
    const ac = new AbortController();
    const t = setTimeout(() => {
      const id = parseDandisetId(q);
      (id ? getDandiset(id, ac.signal).then((d) => [d]) : searchDandisets(q, ac.signal).then((r) => r.results)).then(setRes, (e) => { if (e.name !== "AbortError") setErr(String(e.message ?? e)); });
    }, 250);
    return () => { clearTimeout(t); ac.abort(); };
  }, [q]);
  return (
    <div className="lab-pick">
      <input autoFocus type="search" value={q} placeholder="Search dandisets, or paste an id or link" onChange={(e) => setQ(e.target.value)} />
      <div className="lab-pick-list">
        {err && <p className="lab-err">{err}</p>}
        {!res && !err && <p className="lab-dim">Searching the archive…</p>}
        {res?.map((d) => {
          const v = preferredVersion(d);
          return (
            <button key={d.identifier} className="lab-pick-item" onClick={() => onPick({ dandisetId: d.identifier, version: v.version, name: v.name })}>
              <span className="lab-pick-id">{d.identifier}</span><span className="lab-pick-name">{v.name}</span>
              <span className="lab-pick-meta">{v.asset_count.toLocaleString()} files · {v.version}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FilePick({ ctx, onPick }: { ctx: LabContext; onPick: (a: Asset | null) => void }) {
  const [files, setFiles] = useState<Asset[] | null>(null), [q, setQ] = useState(""), [err, setErr] = useState("");
  useEffect(() => { listNwbFiles(ctx.dandisetId, ctx.version, 3000).then((r) => setFiles(r.files as Asset[]), (e) => setErr(String(e.message ?? e))); }, [ctx.dandisetId, ctx.version]);
  const shown = (files ?? []).filter((f) => f.path.toLowerCase().includes(q.toLowerCase())).slice(0, 200);
  return (
    <div className="lab-pick">
      <input autoFocus type="search" value={q} placeholder="Find an NWB file" onChange={(e) => setQ(e.target.value)} />
      <div className="lab-pick-list">
        {ctx.assetId && <button className="lab-pick-item" onClick={() => onPick(null)}><span className="lab-pick-name">No file: the whole dandiset</span></button>}
        {err && <p className="lab-err">{err}</p>}
        {!files && !err && <p className="lab-dim">Listing files…</p>}
        {files && !files.length && <p className="lab-dim">No NWB files in this dandiset.</p>}
        {shown.map((f) => (
          <button key={f.asset_id} className={`lab-pick-item${f.asset_id === ctx.assetId ? " on" : ""}`} onClick={() => onPick(f)}>
            <span className="lab-pick-name mono">{f.path}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** "EF0148 · 2019-03-01" from a BIDS-style path, else the file name */
function sessionLabel(path: string) {
  const sub = /sub-([^_/]+)/.exec(path)?.[1], ses = /ses-([^_/.]+)/.exec(path)?.[1];
  if (!sub) return path.split("/").pop() ?? path;
  const d = ses && /^(\d{4})(\d{2})(\d{2})/.exec(ses);
  return `${sub}${ses ? ` · ${d ? `${d[1]}-${d[2]}-${d[3]}` : ses}` : ""}`;
}
