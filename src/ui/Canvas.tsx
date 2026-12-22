// The board: widgets on a 12-column grid. In Arrange mode, drag a panel by its caption bar, resize it
// from its corner, drop new widgets from the library; whatever you land on moves down. In View mode
// it's just the dashboard. Panels are lettered a, b, c… in reading order, like a figure.
import { useEffect, useRef, useState, type DragEvent, type PointerEvent as RPE } from "react";
import { COLS, ROW, type GridBox, type LabContext, type WidgetInstance } from "../lib/types";
import { clampBox, compact, place, readingOrder, rows } from "../lib/grid";
import { WIDGET_MAP } from "../widgets/registry";
import { Panel } from "./Panel";

const GAP = 16;
export const DRAG_TYPE = "application/x-figlets-widget";

type Drag = { id: string; mode: "move" | "resize"; px: number; py: number; start: GridBox; box: GridBox; dx: number; dy: number };

export function Canvas({ widgets, ctx, editing, selected, onSelect, onChange, onDropNew, onRemove, onSettings }: {
  widgets: WidgetInstance[]; ctx: LabContext; editing: boolean; selected: string | null;
  onSelect: (id: string | null) => void; onChange: (ws: WidgetInstance[]) => void;
  onDropNew: (type: string, box: GridBox) => void; onRemove: (id: string) => void; onSettings: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [incoming, setIncoming] = useState<{ type: string; box: GridBox } | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const colW = (width - GAP * (COLS - 1)) / COLS;
  const px = (b: GridBox) => ({ left: b.x * (colW + GAP), top: b.y * (ROW + GAP), width: b.w * colW + (b.w - 1) * GAP, height: b.h * ROW + (b.h - 1) * GAP });
  const cell = (dxPx: number, dyPx: number) => ({ dx: Math.round(dxPx / (colW + GAP)), dy: Math.round(dyPx / (ROW + GAP)) });

  // the layout while dragging: the dragged (or incoming) widget at its snapped box, the rest pushed out of its way
  let shown = widgets;
  if (drag) shown = place(widgets, drag.id, drag.box);
  else if (incoming) shown = place([...widgets, { id: "__new__", type: incoming.type, params: {}, box: incoming.box }], "__new__", incoming.box);
  const letters = new Map(readingOrder(shown.filter((w) => w.id !== "__new__")).map((w, i) => [w.id, String.fromCharCode(97 + (i % 26))]));

  const startDrag = (e: RPE, w: WidgetInstance, mode: Drag["mode"]) => {
    if (!editing || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    onSelect(w.id);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id: w.id, mode, px: e.clientX, py: e.clientY, start: w.box, box: w.box, dx: 0, dy: 0 });
  };
  const moveDrag = (e: RPE) => {
    if (!drag) return;
    const dx = e.clientX - drag.px, dy = e.clientY - drag.py, c = cell(dx, dy), s = drag.start;
    const def = WIDGET_MAP.get(widgets.find((w) => w.id === drag.id)?.type ?? "");
    const b = drag.mode === "move" ? clampBox({ ...s, x: s.x + c.dx, y: s.y + c.dy }, def?.size.minW, def?.size.minH)
      : clampBox({ ...s, w: Math.min(COLS - s.x, s.w + c.dx), h: s.h + c.dy }, def?.size.minW ?? 2, def?.size.minH ?? 2);
    setDrag({ ...drag, dx, dy, box: b });
  };
  const endDrag = () => {
    if (!drag) return;
    onChange(compact(place(widgets, drag.id, drag.box)));
    setDrag(null);
  };

  // new widgets dragged in from the library
  const dropBox = (e: DragEvent, type: string): GridBox => {
    const r = box.current!.getBoundingClientRect(), def = WIDGET_MAP.get(type);
    const w = def?.size.w ?? 6, h = def?.size.h ?? 6;
    return clampBox({ x: Math.floor((e.clientX - r.left) / (colW + GAP) - w / 2 + 0.5), y: Math.floor((e.clientY - r.top) / (ROW + GAP)), w, h });
  };
  const typeOf = (e: DragEvent) => e.dataTransfer.types.includes(DRAG_TYPE) ? (window as any).__figletsDragType as string | undefined : undefined;
  const onDragOver = (e: DragEvent) => {
    const t = typeOf(e); if (!t || !editing) return;
    e.preventDefault(); e.dataTransfer.dropEffect = "copy";
    const b = dropBox(e, t);
    if (!incoming || incoming.box.x !== b.x || incoming.box.y !== b.y) setIncoming({ type: t, box: b });
  };
  const onDrop = (e: DragEvent) => {
    const t = typeOf(e); if (!t || !incoming) return;
    e.preventDefault();
    onDropNew(t, incoming.box);
    setIncoming(null);
  };

  const height = Math.max(rows(shown) + (editing ? 4 : 1), 8) * (ROW + GAP);
  return (
    <div ref={box} className={`lab-canvas${editing ? " editing" : ""}`} style={{ height }}
      onPointerDown={(e) => { if (e.target === box.current) onSelect(null); }}
      onDragOver={onDragOver} onDragLeave={(e) => { if (e.target === box.current) setIncoming(null); }} onDrop={onDrop}>
      {editing && <Grid colW={colW} rows={Math.ceil(height / (ROW + GAP))} />}
      {(drag || incoming) && <div className="lab-ghost" style={px(drag ? drag.box : incoming!.box)} />}
      {shown.filter((w) => w.id !== "__new__").map((w) => {
        const dragging = drag?.id === w.id;
        const pos = dragging
          ? drag!.mode === "move" ? { ...px(drag!.start), left: px(drag!.start).left + drag!.dx, top: px(drag!.start).top + drag!.dy }
            : { ...px(drag!.start), width: Math.max(colW, px(drag!.start).width + drag!.dx), height: Math.max(ROW, px(drag!.start).height + drag!.dy) }
          : px(w.box);
        return (
          <Panel key={w.id} w={w} ctx={ctx} letter={letters.get(w.id) ?? ""} editing={editing} selected={selected === w.id} dragging={dragging}
            style={pos} onSelect={() => onSelect(w.id)} onGrab={(e) => startDrag(e, w, "move")} onResize={(e) => startDrag(e, w, "resize")}
            onMove={moveDrag} onUp={endDrag} onRemove={() => onRemove(w.id)} onSettings={() => onSettings(w.id)} />
        );
      })}
      {!widgets.length && !incoming && (
        <div className="lab-blank">
          <h2>An empty plate.</h2>
          <p>Drag widgets in from the library, or ask the agent for a few layouts of this data.</p>
        </div>
      )}
    </div>
  );
}

/** faint column guides while arranging */
function Grid({ colW, rows }: { colW: number; rows: number }) {
  return (
    <svg className="lab-grid" width="100%" height={rows * (ROW + GAP)} aria-hidden="true">
      {Array.from({ length: COLS }, (_, i) => <rect key={i} x={i * (colW + GAP)} y={0} width={colW} height="100%" />)}
    </svg>
  );
}
