// What a widget is: a type, what it needs, its params (with kinds the editor and the agent both
// understand), a default size, and the component. Plus checking a widget instance against its spec.
import type { ComponentType } from "react";
import type { LabContext, WidgetInstance } from "../lib/types";

export type ParamKind =
  | "string" | "text" | "number" | "bool" | "enum"
  /** an NWB file in the dandiset (asset id); defaults to the context's file */
  | "asset"
  /** a path inside the NWB file; defaults to the context's object */
  | "nwbPath"
  /** a list of { path, kind } rows for the synced timeline */
  | "tracks";

export type ParamSpec = {
  key: string;
  label: string;
  kind: ParamKind;
  options?: string[];
  default?: unknown;
  required?: boolean;
  hint?: string;
  min?: number;
  max?: number;
};

export type Track = { path: string; kind: "series" | "intervals" | "events"; label?: string };

export type WidgetProps = { params: Record<string, any>; ctx: LabContext; id: string };

export type WidgetDef = {
  type: string;
  title: string;
  /** where it sits in the library */
  group: "Dandiset" | "File" | "Time" | "Notes";
  /** a dandiset is always there; "file" widgets need an NWB file (param or context) */
  needs: "dandiset" | "file";
  /** one line for people, and what the agent reads to choose it */
  describe: string;
  params: ParamSpec[];
  /** default size in grid cells (12 columns, 36 px rows) */
  size: { w: number; h: number; minW?: number; minH?: number };
  /** the widget scrolls inside its frame (tables, trees) or fills it (plots) */
  fill?: boolean;
  Component: ComponentType<WidgetProps>;
};

/** params with defaults applied: context for asset/nwbPath, then the spec's default */
export function resolveParams(def: WidgetDef, params: Record<string, unknown>, ctx: LabContext): Record<string, any> {
  const out: Record<string, any> = {};
  for (const p of def.params) {
    let v = params[p.key];
    if (v === undefined || v === "") {
      if (p.kind === "asset") v = ctx.assetId;
      else if (p.kind === "nwbPath") v = ctx.objectPath;
      if (v === undefined || v === "") v = p.default;
    }
    out[p.key] = v;
  }
  return out;
}

/** problems with a widget instance (empty = fine); used for the agent's output and for shared links */
export function checkWidget(defs: Map<string, WidgetDef>, w: Partial<WidgetInstance>, ctx: LabContext): string[] {
  const errs: string[] = [];
  const def = w.type ? defs.get(w.type) : undefined;
  if (!def) return [`unknown widget type "${w.type}" (known: ${[...defs.keys()].join(", ")})`];
  const b = w.box;
  if (!b || ![b.x, b.y, b.w, b.h].every((n) => Number.isInteger(n) && n >= 0)) errs.push(`${def.type}: box must be integers {x, y, w, h}`);
  else if (b.x + b.w > 12 || b.w < 1 || b.h < 1) errs.push(`${def.type}: box out of the 12-column grid (x ${b.x} + w ${b.w})`);
  const params = resolveParams(def, (w.params ?? {}) as Record<string, unknown>, ctx);
  for (const p of def.params) {
    const v = params[p.key];
    if (v === undefined || v === null || v === "") { if (p.required) errs.push(`${def.type}: "${p.key}" is required (${p.label})`); continue; }
    if (p.kind === "number" && typeof v !== "number") errs.push(`${def.type}: "${p.key}" must be a number`);
    if (p.kind === "bool" && typeof v !== "boolean") errs.push(`${def.type}: "${p.key}" must be true or false`);
    if (p.kind === "enum" && !p.options?.includes(String(v))) errs.push(`${def.type}: "${p.key}" must be one of ${p.options?.join(", ")}`);
    if (p.kind === "nwbPath" && (typeof v !== "string" || !v.startsWith("/"))) errs.push(`${def.type}: "${p.key}" must be an absolute path in the NWB file, like /acquisition/...`);
    if (p.kind === "tracks") {
      if (!Array.isArray(v) || !v.length) errs.push(`${def.type}: "${p.key}" needs at least one { path, kind } row`);
      else for (const t of v as Track[]) if (!t?.path?.startsWith?.("/") || !["series", "intervals", "events"].includes(t.kind)) errs.push(`${def.type}: each track is { path: "/...", kind: "series" | "intervals" | "events" }`);
    }
  }
  if (def.needs === "file" && !params.asset && !ctx.assetId) errs.push(`${def.type}: needs an NWB file (set "asset" to an asset id, or pick a file first)`);
  return errs;
}
