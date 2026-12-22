// The agent's side of the board: ask for layouts in plain words, watch what it reads, then try its
// variants (each a plate you can open on the board, keep, or save as its own dashboard). Without a model,
// "Starting points" gives built-in layouts from what the data holds.
import { useEffect, useRef, useState } from "react";
import { runAgent, type Step } from "../agent/agent";
import type { AiSettings, Msg } from "../agent/providers";
import { builtInVariants } from "../lib/layouts";
import type { Dashboard, Variant } from "../lib/types";
import { Plate } from "./Plate";

const ASKS = [
  "Three different ways to look at this dataset",
  "Focus on behaviour over time",
  "Compare subjects and sessions",
  "Make this layout calmer: fewer, bigger panels",
];

const VERB: Record<string, string> = {
  look_around: "Looked around the data", dandiset_info: "Read the dandiset's metadata", list_files: "Listed files",
  nwb_tree: "Read a file's structure", nwb_read: "Read values", find_time_data: "Found what's on a clock", propose_variants: "Proposed variants",
};

export function AgentPanel({ ai, dashboard, variants, setVariants, previewing, onPreview, onSaveAsNew, onSettings, seed = "" }: {
  ai: AiSettings | null; dashboard: Dashboard; seed?: string; variants: Variant[]; setVariants: (v: Variant[]) => void;
  previewing: string | null; onPreview: (v: Variant) => void; onSaveAsNew: (v: Variant) => void; onSettings: () => void;
}) {
  const [ask, setAsk] = useState(ai ? seed : ""), [steps, setSteps] = useState<Step[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const history = useRef<Map<string, Msg[]>>(new Map());
  const abort = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (seed && ai) setAsk(seed); }, [seed, ai]);

  const go = async (request: string) => {
    setErr(""); setBusy(true); setSteps([]);
    abort.current = new AbortController();
    try {
      if (!ai) { setVariants(await builtInVariants(dashboard.context)); return; }
      const msgs = await runAgent({
        ai, dashboard, history: history.current.get(dashboard.id) ?? [], signal: abort.current.signal,
        request: request || "Propose 3 dashboard variants for what I'm looking at.",
        onStep: (s) => setSteps((x) => [...x, s]), onVariants: (v) => { setVariants(v); setTimeout(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); },
      });
      history.current.set(dashboard.id, msgs.slice(-40));
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr(String((e as Error).message ?? e));
    } finally { setBusy(false); abort.current = null; }
  };

  return (
    <div className="lab-agent">
      <div className="lab-agent-hd">
        <h2>Layouts for this data</h2>
        <p>{ai ? "Say what you want to see. The agent looks through the dandiset and the file you're on, then hands you a few boards to try." : "Ready-made boards built from what this data holds. Connect a model to ask for layouts in your own words."}</p>
      </div>
      <form className="lab-ask" onSubmit={(e) => { e.preventDefault(); go(ask); }}>
        <textarea rows={3} value={ask} placeholder={ai ? "e.g. Compare running and licking across trials, with the rule blocks on top" : "Connect a model to type a request here"}
          onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) go(ask); }} disabled={!ai} aria-label="Ask the agent" />
        <div className="lab-row">
          {busy ? <button type="button" className="lab-btn" onClick={() => abort.current?.abort()}>Stop</button>
            : ai ? <button type="submit" className="lab-btn primary">Propose layouts</button>
            : <button type="button" className="lab-btn primary" onClick={() => go("")}>Show ready-made boards</button>}
          {ai ? <button type="button" className="lab-link" onClick={() => go("")} disabled={busy}>or let it choose</button>
            : <button type="button" className="lab-link" onClick={onSettings}>Connect a model</button>}
        </div>
        {ai && !busy && <div className="lab-asks">{ASKS.map((a) => <button type="button" key={a} onClick={() => { setAsk(a); go(a); }}>{a}</button>)}</div>}
      </form>

      {(busy || steps.length > 0 || err) && (
        <ol className="lab-steps" aria-live="polite">
          {steps.map((s, i) => s.kind === "tool"
            ? <li key={i} className={s.ok ? "" : "bad"}>{VERB[s.name] ?? s.name}{s.args.asset || s.args.path || s.args.glob ? <code>{String(s.args.path ?? s.args.glob ?? s.args.asset).slice(-48)}</code> : null}{!s.ok && <small>{s.summary}</small>}</li>
            : <li key={i} className="say">{s.text}</li>)}
          {busy && <li className="lab-working">{ai ? "Working" : "Reading the dandiset"}</li>}
          {err && <li className="bad">{err}</li>}
        </ol>
      )}

      {variants.length > 0 && (
        <div className="lab-variants" ref={listRef}>
          <h3>{variants[0].source === "agent" ? "Proposed boards" : "Ready-made boards"}</h3>
          <p>Click a picture to try it on your board. Nothing changes until you keep it.</p>
          {variants.map((v, i) => (
            <article key={v.id} className={`lab-variant${previewing === v.id ? " on" : ""}`}>
              <button className="lab-variant-plate" onClick={() => onPreview(v)} aria-label={`Open ${v.name} on the board`}>
                <Plate widgets={v.widgets} width={128} />
              </button>
              <div className="lab-variant-text">
                <div className="lab-variant-name"><span className="lab-plate-no">Plate {i + 1}</span>{v.name}</div>
                <p>{v.why}</p>
                <div className="lab-row">
                  <button className="lab-link" onClick={() => onPreview(v)}>{previewing === v.id ? "On the board" : "Try it"}</button>
                  <button className="lab-link" onClick={() => onSaveAsNew(v)}>Save as a new dashboard</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
