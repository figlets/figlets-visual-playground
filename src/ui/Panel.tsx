// One widget on the board: its letter and caption, the widget itself (caught if it throws, so one bad
// widget can't take the board down), and in Arrange mode a grip, settings, remove and a resize corner.
import { Component, memo, type CSSProperties, type PointerEvent as RPE, type ReactNode } from "react";
import { Icon } from "@figlets/lib1/layout";
import type { LabContext, WidgetInstance } from "../lib/types";
import { WIDGET_MAP } from "../widgets/registry";
import { resolveParams } from "../widgets/spec";

type Props = {
  w: WidgetInstance; ctx: LabContext; letter: string; editing: boolean; selected: boolean; dragging: boolean; style: CSSProperties;
  onSelect: () => void; onGrab: (e: RPE) => void; onResize: (e: RPE) => void; onMove: (e: RPE) => void; onUp: () => void;
  onRemove: () => void; onSettings: () => void;
};

export function Panel(p: Props) {
  const def = WIDGET_MAP.get(p.w.type);
  const cls = ["lab-panel", p.selected && "selected", p.dragging && "dragging", p.editing && "editing"].filter(Boolean).join(" ");
  return (
    <section className={cls} style={p.style} onPointerDown={p.editing ? p.onSelect : undefined} aria-label={`${p.letter}: ${p.w.title || def?.title}`}>
      <header className="lab-panel-hd" onPointerDown={p.onGrab} onPointerMove={p.onMove} onPointerUp={p.onUp}>
        <span className="lab-letter">{p.letter}</span>
        <span className="lab-caption">{p.w.title || def?.title || p.w.type}</span>
        {p.editing && (
          <span className="lab-panel-acts" onPointerDown={(e) => e.stopPropagation()}>
            <button className="lab-icon" title="Settings" aria-label="Settings" onClick={p.onSettings}><Icon name="settings" /></button>
            <button className="lab-icon" title="Remove (Delete)" aria-label="Remove" onClick={p.onRemove}><Icon name="close" /></button>
          </span>
        )}
      </header>
      <div className={`lab-panel-bd${def?.fill ? " fill" : ""}`}>
        <Body w={p.w} ctx={p.ctx} />
      </div>
      {p.editing && <span className="lab-resize" title="Resize" onPointerDown={p.onResize} onPointerMove={p.onMove} onPointerUp={p.onUp} />}
    </section>
  );
}

/** the widget itself; re-renders only when its own spec or the context changes (not while others are dragged) */
const Body = memo(function Body({ w, ctx }: { w: WidgetInstance; ctx: LabContext }) {
  const def = WIDGET_MAP.get(w.type);
  if (!def) return <p className="lab-err">No widget called "{w.type}".</p>;
  const params = resolveParams(def, w.params, ctx);
  return <Catch key={JSON.stringify(params)}><def.Component params={params} ctx={ctx} id={w.id} /></Catch>;
}, (a, b) => a.w.type === b.w.type && a.w.params === b.w.params && a.ctx === b.ctx);

class Catch extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { error: String((e as Error)?.message ?? e) }; }
  render() { return this.state.error ? <p className="lab-err">This widget failed: {this.state.error}</p> : this.props.children; }
}
