// Connecting a model: your own key, kept in this browser only, sent only to the provider you choose.
import { useEffect, useRef, useState } from "react";
import { DEFAULT_MODEL, type AiSettings, type Provider } from "../agent/providers";

export function Settings({ open, ai, onSave, onClose }: { open: boolean; ai: AiSettings | null; onSave: (a: AiSettings | null) => void; onClose: () => void }) {
  const d = useRef<HTMLDialogElement>(null);
  const [provider, setProvider] = useState<Provider>(ai?.provider ?? "openrouter");
  const [key, setKey] = useState(ai?.key ?? ""), [model, setModel] = useState(ai?.model ?? "");
  useEffect(() => { const el = d.current; if (!el) return; if (open && !el.open) el.showModal(); else if (!open && el.open) el.close(); }, [open]);
  return (
    <dialog ref={d} className="lab-dialog" onClose={onClose}>
      <form method="dialog" onSubmit={() => onSave(key.trim() ? { provider, key: key.trim(), model: model.trim() || DEFAULT_MODEL[provider] } : null)}>
        <h2>Connect a model</h2>
        <p>The agent runs in this page. Your key stays in this browser and goes only to the provider below.</p>
        <div className="lab-seg" role="radiogroup" aria-label="Provider">
          {(["openrouter", "anthropic"] as Provider[]).map((p) => (
            <button type="button" key={p} role="radio" aria-checked={provider === p} className={provider === p ? "on" : ""} onClick={() => setProvider(p)}>
              {p === "openrouter" ? "OpenRouter" : "Anthropic"}
            </button>
          ))}
        </div>
        <label className="lab-field"><span>{provider === "openrouter" ? "OpenRouter key" : "Anthropic API key"}</span>
          <input type="password" className="mono" value={key} autoComplete="off" placeholder={provider === "openrouter" ? "sk-or-…" : "sk-ant-…"} onChange={(e) => setKey(e.target.value)} />
        </label>
        <label className="lab-field"><span>Model</span>
          <input className="mono" value={model} placeholder={DEFAULT_MODEL[provider] || "newest Claude Sonnet"} onChange={(e) => setModel(e.target.value)} />
          <small>{provider === "openrouter" ? "Any tool-capable model id, e.g. google/gemini-2.5-pro. Empty: the newest Claude Sonnet." : "e.g. claude-sonnet-5-5 or claude-haiku-5-5 for cheaper runs."}</small>
        </label>
        <div className="lab-row end">
          {ai && <button type="button" className="lab-btn danger" onClick={() => { setKey(""); onSave(null); }}>Disconnect</button>}
          <button type="button" className="lab-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="lab-btn primary">Save</button>
        </div>
      </form>
    </dialog>
  );
}
