// A variant as a thumbnail plate: its widgets as lettered blocks in their places, so layouts can be
// compared at a glance before opening one.
import { readingOrder, rows } from "../lib/grid";
import { COLS, type WidgetInstance } from "../lib/types";
import { WIDGET_MAP } from "../widgets/registry";

const TONE: Record<string, string> = { Dandiset: "var(--lab-plate-a)", File: "var(--lab-plate-b)", Time: "var(--lab-plate-c)", Notes: "var(--lab-plate-d)" };

export function Plate({ widgets, width = 240 }: { widgets: WidgetInstance[]; width?: number }) {
  const R = Math.max(rows(widgets), 8), cw = width / COLS, rh = cw * 0.55, H = R * rh;
  return (
    <svg className="lab-plate" width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={`${widgets.length} widgets`}>
      {readingOrder(widgets).map((w, i) => {
        const g = WIDGET_MAP.get(w.type)?.group ?? "Notes";
        const x = w.box.x * cw + 1, y = w.box.y * rh + 1, ww = w.box.w * cw - 2, hh = w.box.h * rh - 2;
        return (
          <g key={w.id}>
            <rect x={x} y={y} width={ww} height={hh} fill={TONE[g]} stroke="var(--fg-text)" strokeWidth="0.75" />
            <text x={x + 4} y={y + 11} className="lab-plate-letter">{String.fromCharCode(97 + (i % 26))}</text>
          </g>
        );
      })}
    </svg>
  );
}
