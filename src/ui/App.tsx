// figlets lab: the page. Dashboards (saved in this browser), the one on the board, Arrange or View,
// the library on the left, the agent and widget settings on the right, and a variant being tried.
import { useCallback, useEffect, useMemo, useState } from "react";
import { FigletsProvider } from "@figlets/lib1/core";
import { Menu, MenuItem, ThemeToggle, useDomTips } from "@figlets/lib1/layout";
import { DandisetContext } from "@figlets/lib1/dandi";
import { loadAll, saveAll, currentId, setCurrentId, newDashboard, shareUrl, fromShareHash, download } from "../lib/store";
import { compact, freeSpot } from "../lib/grid";
import { overviewWidgets } from "../lib/layouts";
import { onContextEvent } from "../lib/bus";
import { uid, type Dashboard, type GridBox, type LabContext, type Variant, type WidgetInstance } from "../lib/types";
import { WIDGET_MAP } from "../widgets/registry";
import { checkWidget } from "../widgets/spec";
import { loadAi, saveAi, type AiSettings } from "../agent/providers";
import { Canvas } from "./Canvas";
import { Library } from "./Library";
import { Inspector } from "./Inspector";
import { AgentPanel } from "./AgentPanel";
import { ContextBar } from "./ContextBar";
import { Settings } from "./Settings";
import { StartSheet } from "./StartSheet";
import { builtInVariants } from "../lib/layouts";

const START: LabContext = { dandisetId: "000232", version: "0.240510.2038", name: "Rule-based modulation of a sensorimotor transformation across cortical areas" };

export function App() {
  useDomTips();
  const [all, setAll] = useState<Dashboard[]>(() => {
    const ds = loadAll();
    return ds.length ? ds : [newDashboard(START, overviewWidgets(), "Overview")];
  });
  const [cur, setCur] = useState<string>(() => { const id = currentId(); return all.some((d) => d.id === id) ? id! : all[0].id; });
  const d = all.find((x) => x.id === cur) ?? all[0];
  const [editing, setEditing] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"agent" | "widget">("agent");
  const [variants, setVariants] = useState<Variant[]>([]);
  const [preview, setPreview] = useState<{ id: string; widgets: WidgetInstance[] } | null>(null);
  const [past, setPast] = useState<WidgetInstance[][]>([]);
  const [ai, setAi] = useState<AiSettings | null>(loadAi);
  const [settings, setSettings] = useState(false);
  const [toast, setToast] = useState("");
  const [start, setStart] = useState(() => !loadAll().length);
  const [seed, setSeed] = useState("");

  useEffect(() => { saveAll(all); }, [all]);
  useEffect(() => { setCurrentId(d.id); setSelected(null); setPreview(null); setPast([]); }, [d.id]);   // variants stay: they belong to the data, not the board
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(""), 2600); return () => clearTimeout(t); } }, [toast]);

  const update = useCallback((f: (d: Dashboard) => Dashboard) => setAll((xs) => xs.map((x) => (x.id === cur ? { ...f(x), updated: Date.now() } : x))), [cur]);
  const board = preview ? preview.widgets : d.widgets;
  const setWidgets = (ws: WidgetInstance[]) => {
    if (preview) { setPreview({ ...preview, widgets: ws }); return; }
    setPast((p) => [...p.slice(-49), d.widgets]);
    update((x) => ({ ...x, widgets: ws }));
  };
  const setContext = (c: LabContext) => update((x) => ({ ...x, context: c }));

  // widgets asking to change the subject (a file clicked in a table, a node in a structure tree)
  useEffect(() => onContextEvent((e) => {
    if (e.kind === "file") update((x) => ({ ...x, context: { ...x.context, assetId: e.assetId, assetPath: e.path, objectPath: undefined } }));
    else update((x) => ({ ...x, context: { ...x.context, objectPath: e.path } }));
  }), [update]);

  // a shared link opens as a new dashboard
  useEffect(() => {
    if (!location.hash.includes("d=")) return;
    fromShareHash(location.hash).then((s) => {
      if (!s) return;
      const ok = s.widgets.filter((w) => !checkWidget(WIDGET_MAP, w, s.context).some((e) => e.startsWith("unknown")));
      const nd = newDashboard(s.context, ok, s.name);
      setAll((xs) => [nd, ...xs]); setCur(nd.id);
      history.replaceState(null, "", location.pathname);
      setToast("Opened the shared dashboard");
    }, (e) => setToast(String(e.message ?? e)));
  }, []);

  const add = (type: string, box?: GridBox) => {
    const def = WIDGET_MAP.get(type)!;
    const w: WidgetInstance = { id: uid(), type, params: {}, box: box ?? freeSpot(board, def.size.w, def.size.h) };
    setWidgets(compact([...board, w]));
    setSelected(w.id);
  };
  const remove = (id: string) => { setWidgets(compact(board.filter((w) => w.id !== id))); if (selected === id) setSelected(null); };
  const sel = board.find((w) => w.id === selected) ?? null;

  // keys: Delete removes the selected widget, Cmd/Ctrl+Z undoes, Escape deselects
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable]")) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected && editing) { e.preventDefault(); remove(selected); }
      else if (e.key === "z" && (e.metaKey || e.ctrlKey) && past.length && !preview) { e.preventDefault(); update((x) => ({ ...x, widgets: past[past.length - 1] })); setPast((p) => p.slice(0, -1)); }
      else if (e.key === "Escape") setSelected(null);
    };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  });

  const tryVariant = (v: Variant) => { setPreview({ id: v.id, widgets: v.widgets.map((w) => ({ ...w, id: uid() })) }); setSelected(null); };
  const keepPreview = () => { if (!preview) return; setPast((p) => [...p.slice(-49), d.widgets]); update((x) => ({ ...x, widgets: preview.widgets })); setPreview(null); setToast("Kept. Cmd/Ctrl+Z brings yours back."); };
  const saveAsNew = (v: Variant) => { const nd = newDashboard(d.context, v.widgets.map((w) => ({ ...w, id: uid() })), v.name); setAll((xs) => [nd, ...xs]); setCur(nd.id); setToast(`Saved "${v.name}"`); };
  const previewing = preview ? variants.find((v) => v.id === preview.id) : undefined;

  const share = async () => {
    try { const url = await shareUrl({ ...d, widgets: board }); await navigator.clipboard.writeText(url); setToast("Link copied: it opens this dashboard anywhere"); }
    catch (e) { setToast(`Couldn't copy the link: ${(e as Error).message}`); }
  };
  const importFile = () => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "application/json";
    inp.onchange = async () => {
      try {
        const v = JSON.parse(await inp.files![0].text());
        if (!v?.context?.dandisetId || !Array.isArray(v.widgets)) throw new Error("not a figlets lab dashboard");
        const nd = newDashboard(v.context, v.widgets, v.name); setAll((xs) => [nd, ...xs]); setCur(nd.id);
      } catch (e) { setToast(`Couldn't import: ${(e as Error).message}`); }
    };
    inp.click();
  };

  // a new dashboard opens laid out from what the data holds (the built-in layouts), the others offered beside it
  const startWith = async (ctx: LabContext, title: string, focus?: string) => {
    setStart(false); setToast("Laying it out from the data…");
    const vs = await builtInVariants(ctx).catch(() => []);
    const first = vs.find((v) => v.name === (ctx.assetId ? "On the clock" : "Overview")) ?? vs.find((v) => v.name === "Session") ?? vs[0];
    const nd = newDashboard(ctx, first ? first.widgets.map((w) => ({ ...w, id: uid() })) : overviewWidgets(), title);
    setAll((xs) => [nd, ...xs]); setCur(nd.id); setVariants(vs); setTab("agent"); setSeed(focus ?? "");
    setToast(first ? `Opened with "${first.name}". Other starting points are in the Agent panel.` : "Opened");
  };

  const providerValue = useMemo(() => ({ dandisetId: d.context.dandisetId, version: d.context.version }), [d.context.dandisetId, d.context.version]);
  return (
    <FigletsProvider>
      <DandisetContext.Provider value={providerValue}>
        <div className={`lab${editing ? " arranging" : ""}`}>
          <header className="lab-top">
            <a className="lab-mark" href="./" title="figlets lab"><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="8" fill="var(--fg-text)" /><rect x="6" y="6" width="9" height="7" rx="2" fill="var(--fg-accent)" /><rect x="17" y="6" width="5" height="7" rx="2" fill="var(--fg-bg)" /><rect x="6" y="15" width="16" height="7" rx="2" fill="var(--fg-bg)" /></svg>figlets<span>lab</span></a>
            <button className="lab-btn primary" onClick={() => setStart(true)}>New board</button>
            <input className="lab-name" value={d.name} aria-label="Dashboard name" onChange={(e) => update((x) => ({ ...x, name: e.target.value }))} />
            <ContextBar ctx={d.context} onChange={setContext} />
            <div className="lab-top-acts">
              <div className="lab-seg" role="group" aria-label="Mode">
                <button className={editing ? "on" : ""} aria-pressed={editing} onClick={() => setEditing(true)}>Arrange</button>
                <button className={editing ? "" : "on"} aria-pressed={!editing} onClick={() => { setEditing(false); setSelected(null); }}>View</button>
              </div>
              <Menu label="Dashboards" title="Your dashboards in this browser">
                {(close) => <>
                  <div className="fg-menu-hd">In this browser</div>
                  {all.map((x) => <MenuItem key={x.id} onClick={() => { setCur(x.id); close(); }} detail={`DANDI:${x.context.dandisetId} · ${x.widgets.length} widgets${x.id === d.id ? " · open" : ""}`}>{x.name || "Untitled"}</MenuItem>)}
                  <div className="fg-menu-note lab-menu-acts">
                    <button className="lab-link" onClick={() => { const nd = newDashboard(d.context, [], "Untitled"); setAll((xs) => [nd, ...xs]); setCur(nd.id); close(); }}>New, empty</button>
                    <button className="lab-link" onClick={() => { const nd = newDashboard(d.context, d.widgets.map((w) => ({ ...w, id: uid() })), `${d.name} (copy)`); setAll((xs) => [nd, ...xs]); setCur(nd.id); close(); }}>Duplicate</button>
                    <button className="lab-link" onClick={() => { download(`${d.name || "dashboard"}.json`, JSON.stringify({ name: d.name, context: d.context, widgets: d.widgets }, null, 2)); close(); }}>Export</button>
                    <button className="lab-link" onClick={() => { importFile(); close(); }}>Import</button>
                    {all.length > 1 && <button className="lab-link danger" onClick={() => { if (confirm(`Delete "${d.name}"?`)) { const rest = all.filter((x) => x.id !== d.id); setAll(rest); setCur(rest[0].id); } close(); }}>Delete this one</button>}
                  </div>
                </>}
              </Menu>
              <button className="lab-btn" onClick={share}>Share</button>
              <button className="lab-btn ghost" onClick={() => setSettings(true)} title="Connect a model for the agent"><span className={`lab-dot${ai ? " on" : ""}`} aria-hidden="true" />{ai ? "Agent on" : "Agent off"}</button>
              <ThemeToggle />
            </div>
          </header>

          {editing && <Library ctx={d.context} onAdd={(t) => add(t)} />}

          <main className="lab-main">
            {previewing && (
              <div className="lab-previewbar">
                <span>Trying <b>{previewing.name}</b>. Yours is safe until you keep this.</span>
                <button className="lab-btn primary" onClick={keepPreview}>Keep it</button>
                <button className="lab-btn" onClick={() => saveAsNew(previewing)}>Save as new</button>
                <button className="lab-btn ghost" onClick={() => setPreview(null)}>Back to mine</button>
              </div>
            )}
            <Canvas widgets={board} ctx={d.context} editing={editing} selected={selected}
              onSelect={(id) => { setSelected(id); }} onChange={setWidgets}
              onDropNew={(t, b) => add(t, b)} onRemove={remove} onSettings={(id) => { setSelected(id); setTab("widget"); }} />
          </main>

          <aside className="lab-side" aria-label="Agent and settings">
            <div className="lab-tabs" role="tablist">
              <button role="tab" aria-selected={tab === "agent"} className={tab === "agent" ? "on" : ""} onClick={() => setTab("agent")}>Agent</button>
              <button role="tab" aria-selected={tab === "widget"} className={tab === "widget" ? "on" : ""} onClick={() => setTab("widget")}>Widget{sel ? `: ${sel.title || WIDGET_MAP.get(sel.type)?.title}` : ""}</button>
            </div>
            {tab === "agent"
              ? <AgentPanel ai={ai} dashboard={{ ...d, widgets: board }} variants={variants} setVariants={setVariants}
                  previewing={preview?.id ?? null} onPreview={tryVariant} seed={seed} onSaveAsNew={saveAsNew} onSettings={() => setSettings(true)} />
              : <Inspector w={sel} ctx={d.context} onChange={(w) => setWidgets(board.map((x) => (x.id === w.id ? w : x)))} onRemove={() => sel && remove(sel.id)} />}
          </aside>

          {toast && <div className="lab-toast" role="status">{toast}</div>}
          <StartSheet open={start} onClose={() => setStart(false)} onStart={startWith} />
          <Settings open={settings} ai={ai} onClose={() => setSettings(false)} onSave={(a) => { setAi(a); saveAi(a); setSettings(false); setToast(a ? "Model connected" : "Model disconnected"); }} />
        </div>
      </DandisetContext.Provider>
    </FigletsProvider>
  );
}
