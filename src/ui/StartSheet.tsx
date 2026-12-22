// Starting a dashboard: a dandiset from the archive (search or paste), or one of the curated examples.
// Picking one opens a board at once, already laid out from what the data holds; no install, no build.
import { useEffect, useRef } from "react";
import { EXAMPLES, EXAMPLE_GROUPS, type Example } from "../lib/examples";
import { toContext } from "../lib/subject";
import type { LabContext } from "../lib/types";
import { DandisetSearch } from "./ContextBar";

export function StartSheet({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: (ctx: LabContext, title: string, focus?: string) => void }) {
  const d = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = d.current; if (!el) return; if (open && !el.open) el.showModal(); else if (!open && el.open) el.close(); }, [open]);
  const pick = (e: Example) => onStart(toContext(e.subject), e.title, e.guidance);
  return (
    <dialog ref={d} className="lab-dialog lab-start" onClose={onClose} onClick={(e) => { if (e.target === d.current) onClose(); }}>
      <div className="lab-start-grid">
        <section className="lab-start-own">
          <h2>Start a board</h2>
          <p>Pick any dataset on DANDI. It opens already laid out from what's inside; then move things around, or ask the agent for other layouts.</p>
          <DandisetSearch onPick={(c) => onStart(c, c.name ?? `DANDI:${c.dandisetId}`)} />
        </section>
        <section className="lab-start-ex">
          {EXAMPLE_GROUPS.map((g) => {
            const xs = EXAMPLES.filter(g.test);
            if (!xs.length) return null;
            return (
              <div key={g.title} className="lab-ex-group">
                <h3>{g.title}<span>{g.sub}</span></h3>
                <div className="lab-ex-cards">
                {xs.map((e) => (
                  <button key={e.id} className="lab-ex" onClick={() => pick(e)}>
                    <span className="lab-ex-title">{e.title}</span>
                    <span className="lab-ex-blurb">{e.blurb}</span>
                    <span className="lab-ex-meta"><span>{e.tags.join(" · ")}</span><span className="lab-ex-go">Open</span></span>
                  </button>
                ))}
                </div>
              </div>
            );
          })}
        </section>
      </div>
      <button className="lab-btn ghost lab-start-x" onClick={onClose}>Close</button>
    </dialog>
  );
}
