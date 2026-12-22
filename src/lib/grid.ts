// The grid's rules: 12 columns, rows of fixed height, no overlaps, everything pulled up (like a
// dashboard tool's grid). Moving or resizing one widget pushes the ones it lands on down.
import { COLS, type GridBox, type WidgetInstance } from "./types";

const overlap = (a: GridBox, b: GridBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export const clampBox = (b: GridBox, minW = 1, minH = 1): GridBox => {
  const w = Math.max(minW, Math.min(COLS, Math.round(b.w))), h = Math.max(minH, Math.round(b.h));
  return { x: Math.max(0, Math.min(COLS - w, Math.round(b.x))), y: Math.max(0, Math.round(b.y)), w, h };
};

/** pull every widget up as far as it goes, keeping order (top to bottom, then left to right) */
export function compact(ws: WidgetInstance[], pinned?: string): WidgetInstance[] {
  const order = [...ws].sort((a, b) => (a.id === pinned ? -1 : b.id === pinned ? 1 : a.box.y - b.box.y || a.box.x - b.box.x));
  const placed: WidgetInstance[] = [];
  for (const w of order) {
    let box = { ...w.box };
    if (w.id !== pinned) { box.y = 0; while (placed.some((p) => overlap(p.box, box))) box.y++; }
    else while (placed.some((p) => overlap(p.box, box))) box = { ...box, y: box.y + 1 };
    placed.push({ ...w, box });
  }
  // keep the caller's order (it is the panels' lettering order: a, b, c…)
  const by = new Map(placed.map((p) => [p.id, p.box]));
  return ws.map((w) => ({ ...w, box: by.get(w.id)! }));
}

/** put `id` at `box` and push whatever it lands on down, then compact */
export function place(ws: WidgetInstance[], id: string, box: GridBox): WidgetInstance[] {
  const moved = ws.map((w) => (w.id === id ? { ...w, box } : w));
  // push colliders below the moved box, cascading
  const queue = [id];
  const map = new Map(moved.map((w) => [w.id, { ...w, box: { ...w.box } }]));
  while (queue.length) {
    const cur = map.get(queue.shift()!)!;
    for (const o of map.values()) {
      if (o.id === cur.id || o.id === id) continue;
      if (overlap(o.box, cur.box)) { o.box.y = cur.box.y + cur.box.h; queue.push(o.id); }
    }
  }
  return compact(moved.map((w) => map.get(w.id)!), id);
}

/** the first free spot for a w×h box, scanning rows from the top */
export function freeSpot(ws: WidgetInstance[], w: number, h: number): GridBox {
  for (let y = 0; ; y++) for (let x = 0; x + w <= COLS; x++) {
    const b = { x, y, w, h };
    if (!ws.some((o) => overlap(o.box, b))) return b;
  }
}

/** lettering order: reading order on the page */
export const readingOrder = (ws: WidgetInstance[]) => [...ws].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
export const rows = (ws: WidgetInstance[]) => Math.max(0, ...ws.map((w) => w.box.y + w.box.h));
