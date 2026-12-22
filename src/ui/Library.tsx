// The widget library: every figlets widget the lab knows, grouped, searchable. Drag one onto the board,
// or click it to drop it in the first free spot. File and time widgets are dimmed until there's a file.
import { useState } from "react";
import { GROUPS, WIDGETS } from "../widgets/registry";
import { DRAG_TYPE } from "./Canvas";
import type { LabContext } from "../lib/types";

export function Library({ ctx, onAdd }: { ctx: LabContext; onAdd: (type: string) => void }) {
  const [q, setQ] = useState("");
  const match = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <aside className="lab-library" aria-label="Widget library">
      <div className="lab-side-hd">
        <h2>Widgets</h2>
        <p>Drag one onto the board, or click to add it.</p>
        <input type="search" placeholder="Find a widget" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a widget" />
      </div>
      <div className="lab-library-body">
        {GROUPS.map((g) => {
          const ws = WIDGETS.filter((w) => w.group === g && (match(w.title) || match(w.describe) || match(w.type)));
          if (!ws.length) return null;
          return (
            <section key={g}>
              <h3>{g === "File" ? "This file" : g === "Time" ? "On the clock" : g}</h3>
              {ws.map((w) => {
                const off = w.needs === "file" && !ctx.assetId;
                return (
                  <button key={w.type} className={`lab-lib-item${off ? " off" : ""}`} draggable
                    title={off ? "Pick an NWB file first (top bar), or set the file in the widget's settings" : "Drag onto the board, or click to add"}
                    onDragStart={(e) => { (window as any).__figletsDragType = w.type; e.dataTransfer.setData(DRAG_TYPE, w.type); e.dataTransfer.effectAllowed = "copy"; }}
                    onDragEnd={() => { (window as any).__figletsDragType = undefined; }}
                    onClick={() => onAdd(w.type)}>
                    <span className="lab-lib-name">{w.title}</span>
                    <span className="lab-lib-desc">{w.describe}</span>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
