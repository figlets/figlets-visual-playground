// The lab's data model. A dashboard is plain JSON: what it's about (the context), and widgets placed on
// a 12-column grid. Widgets are looked up by `type` in the registry (src/widgets/registry.tsx); their
// `params` are checked against that widget's param specs, whoever wrote them (you, a share link, the agent).

/** What the dashboard is about: a dandiset, optionally one NWB file in it, optionally one object in that file. */
export type LabContext = {
  dandisetId: string;
  version: string;
  name?: string;
  assetId?: string;
  assetPath?: string;
  objectPath?: string;
};

export type GridBox = { x: number; y: number; w: number; h: number };

export type WidgetInstance = {
  id: string;
  type: string;
  /** a caption; the widget's own title when empty */
  title?: string;
  params: Record<string, unknown>;
  box: GridBox;
};

export type Dashboard = {
  id: string;
  name: string;
  context: LabContext;
  widgets: WidgetInstance[];
  created: number;
  updated: number;
};

/** A dashboard the agent (or the built-in layouts) proposed, not yet applied. */
export type Variant = {
  id: string;
  name: string;
  why: string;
  widgets: WidgetInstance[];
  source: "agent" | "built-in";
};

export const COLS = 12;
/** grid row height in px; a widget's height is in rows */
export const ROW = 40;

export const uid = (p = "w") => `${p}_${Math.random().toString(36).slice(2, 9)}`;
