// Every widget the lab knows, by type. Add a widget: write it in one of these files and list it here.
import type { WidgetDef } from "./spec";
import { DANDISET_WIDGETS } from "./dandiset";
import { FILE_WIDGETS } from "./file";
import { TIME_WIDGETS } from "./time";
import { NOTE_WIDGETS } from "./notes";

export const WIDGETS: WidgetDef[] = [...DANDISET_WIDGETS, ...FILE_WIDGETS, ...TIME_WIDGETS, ...NOTE_WIDGETS];
export const WIDGET_MAP = new Map(WIDGETS.map((w) => [w.type, w]));
export const GROUPS = ["Dandiset", "File", "Time", "Notes"] as const;

/** the catalog as the agent reads it */
export function catalogText(): string {
  return WIDGETS.map((w) => {
    const ps = w.params.map((p) => `${p.key}: ${p.kind}${p.options ? ` (${p.options.join(" | ")})` : ""}${p.required ? ", required" : ""}${p.default !== undefined && p.default !== "" ? `, default ${JSON.stringify(p.default)}` : ""}${p.hint ? ` - ${p.hint}` : ""}`);
    return `- ${w.type} "${w.title}" [${w.needs === "file" ? "needs an NWB file" : "dandiset"}; default ${w.size.w}x${w.size.h}]: ${w.describe}${ps.length ? `\n    params: ${ps.join("; ")}` : ""}`;
  }).join("\n");
}
