// Settings of the selected widget: its caption and params, edited in place (the board updates as you
// type). Timelines can fill their tracks from what the file has on a clock.
import { useState } from "react";
import { Icon } from "@figlets/lib1/layout";
import { WIDGET_MAP } from "../widgets/registry";
import { checkWidget, type ParamSpec, type Track } from "../widgets/spec";
import { findTimeData } from "../lib/discover";
import type { LabContext, WidgetInstance } from "../lib/types";

export function Inspector({ w, ctx, onChange, onRemove }: {
  w: WidgetInstance | null; ctx: LabContext; onChange: (w: WidgetInstance) => void; onRemove: () => void;
}) {
  if (!w) return <div className="lab-inspector"><p className="lab-hint">Select a widget on the board to set it up.</p></div>;
  const def = WIDGET_MAP.get(w.type);
  if (!def) return <div className="lab-inspector"><p className="lab-err">Unknown widget {w.type}.</p></div>;
  const set = (k: string, v: unknown) => onChange({ ...w, params: { ...w.params, [k]: v === "" ? undefined : v } });
  const problems = checkWidget(WIDGET_MAP, w, ctx);
  return (
    <div className="lab-inspector">
      <h2>{def.title}</h2>
      <p className="lab-hint">{def.describe}</p>
      <label className="lab-field"><span>Caption</span>
        <input value={w.title ?? ""} placeholder={def.title} onChange={(e) => onChange({ ...w, title: e.target.value || undefined })} />
      </label>
      {def.params.map((p) => <Field key={p.key} p={p} value={w.params[p.key]} ctx={ctx} set={(v) => set(p.key, v)} asset={(w.params.asset as string) || ctx.assetId} />)}
      {problems.length > 0 && <ul className="lab-problems">{problems.map((e) => <li key={e}>{e.replace(/^[\w-]+: /, "")}</li>)}</ul>}
      <div className="lab-inspector-ft">
        <span className="lab-dim">{w.box.w} × {w.box.h} at column {w.box.x + 1}</span>
        <button className="lab-btn danger" onClick={onRemove}>Remove</button>
      </div>
    </div>
  );
}

function Field({ p, value, set, ctx, asset }: { p: ParamSpec; value: unknown; set: (v: unknown) => void; ctx: LabContext; asset?: string }) {
  const ph = p.kind === "asset" ? (ctx.assetPath ?? ctx.assetId ?? "") : p.kind === "nwbPath" ? (ctx.objectPath ?? "") : p.default !== undefined ? String(p.default) : "";
  const label = <span>{p.label}{p.required && " (required)"}</span>;
  if (p.kind === "bool") return <label className="lab-field row"><input type="checkbox" checked={value === undefined ? !!p.default : !!value} onChange={(e) => set(e.target.checked)} />{label}</label>;
  if (p.kind === "enum") return <label className="lab-field">{label}<select value={String(value ?? p.default ?? "")} onChange={(e) => set(e.target.value)}>{p.options!.map((o) => <option key={o}>{o}</option>)}</select></label>;
  if (p.kind === "number") return <label className="lab-field">{label}<input type="number" min={p.min} max={p.max} value={value === undefined ? "" : String(value)} placeholder={ph} onChange={(e) => set(e.target.value === "" ? undefined : Number(e.target.value))} /></label>;
  if (p.kind === "text") return <label className="lab-field">{label}<textarea rows={6} value={String(value ?? "")} onChange={(e) => set(e.target.value)} /></label>;
  if (p.kind === "tracks") return <Tracks value={Array.isArray(value) ? (value as Track[]) : []} set={set} asset={asset} />;
  return (
    <label className="lab-field">{label}
      <input className={p.kind === "nwbPath" || p.kind === "asset" ? "mono" : ""} value={String(value ?? "")} placeholder={ph} onChange={(e) => set(e.target.value)} />
      {p.hint && <small>{p.hint}</small>}
    </label>
  );
}

function Tracks({ value, set, asset }: { value: Track[]; set: (v: Track[]) => void; asset?: string }) {
  const [busy, setBusy] = useState(""), upd = (i: number, t: Partial<Track>) => set(value.map((x, j) => (j === i ? { ...x, ...t } : x)));
  const fill = async () => {
    if (!asset) return;
    setBusy("Looking through the file…");
    try {
      const f = await findTimeData(asset);
      set([...f.intervals.slice(0, 3), ...f.signals.slice(0, 5), ...f.events.slice(0, 2)].map(({ path, kind, label }) => ({ path, kind, label })));
      setBusy("");
    } catch (e) { setBusy(`Couldn't read the file: ${(e as Error).message}`); }
  };
  return (
    <div className="lab-field">
      <span>Tracks</span>
      {value.map((t, i) => (
        <div key={i} className="lab-track">
          <input className="mono" value={t.path} placeholder="/processing/behavior/…" onChange={(e) => upd(i, { path: e.target.value })} aria-label="Path" />
          <select value={t.kind} onChange={(e) => upd(i, { kind: e.target.value as Track["kind"] })} aria-label="Kind">
            <option value="series">signal</option><option value="intervals">intervals</option><option value="events">events</option>
          </select>
          <button className="lab-icon" aria-label="Remove track" title="Remove track" onClick={() => set(value.filter((_, j) => j !== i))}><Icon name="close" size={12} /></button>
        </div>
      ))}
      <div className="lab-row">
        <button className="lab-btn" onClick={() => set([...value, { path: "", kind: "series" }])}>Add a track</button>
        <button className="lab-btn" disabled={!asset} onClick={fill} title="Use the file's interval tables, signals and events">Fill from the file</button>
      </div>
      {busy && <small>{busy}</small>}
    </div>
  );
}
