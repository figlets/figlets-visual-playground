// The agent: looks at the data you're on (read-only tools against DANDI and the NWB file), then proposes
// dashboard variants as JSON over the widget registry. Its proposals are checked like anything else; if
// a widget is wrong it gets the errors back and fixes them. It never writes code, so a variant shows up
// in seconds and you can drag it around like your own.
import { complete, type AiSettings, type Msg, type ToolCall, type ToolDef } from "./providers";
import { dandisetInfoText, listAssetsText, nwbTreeText, nwbReadText, exploreDandisetText, exploreFileText } from "./explore";
import { findTimeData, foundText } from "../lib/discover";
import { WIDGET_MAP, catalogText } from "../widgets/registry";
import { checkWidget } from "../widgets/spec";
import { compact } from "../lib/grid";
import { uid, type Dashboard, type Variant, type WidgetInstance } from "../lib/types";

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });
const S = { type: "string" }, N = { type: "number" };

export const TOOLS: ToolDef[] = [
  { name: "look_around", description: "Start here. The dandiset's metadata, its files, and the structure of a few representative files (or, with a file picked, that file's full structure and its session's other files).", parameters: obj({}) },
  { name: "dandiset_info", description: "The dandiset's metadata: name, description, species, techniques, counts.", parameters: obj({}) },
  { name: "list_files", description: "Files in the dandiset, optionally matching a glob (e.g. '*.nwb', 'sub-01/*').", parameters: obj({ glob: S, limit: N }) },
  { name: "nwb_tree", description: "Groups and datasets of an NWB file (asset id or path), with types, shapes, units.", parameters: obj({ asset: S, root: S, depth: N }, ["asset"]) },
  { name: "nwb_read", description: "Read part of one dataset in an NWB file (first values, attributes of a group).", parameters: obj({ asset: S, path: S, start: N, count: N }, ["asset", "path"]) },
  { name: "find_time_data", description: "In an NWB file: interval tables, signals and event times, each with the track kind to use in timeline/signal widgets.", parameters: obj({ asset: S }, ["asset"]) },
  {
    name: "propose_variants",
    description: "Show the person dashboard variants. Each variant is a name, one sentence on what question it answers, and widgets placed on the 12-column grid. Returns problems to fix, or ok.",
    parameters: obj({
      variants: { type: "array", items: obj({
        name: S, why: S,
        widgets: { type: "array", items: obj({ type: S, title: S, params: { type: "object" }, box: obj({ x: N, y: N, w: N, h: N }, ["x", "y", "w", "h"]) }, ["type", "box"]) },
      }, ["name", "why", "widgets"]) },
    }, ["variants"]),
  },
];

export function systemPrompt(): string {
  return `You design dashboards in figlets lab, a playground where neuroscientists arrange figlets widgets on a grid to look at DANDI data. You don't write code: you look at the data with your tools, then call propose_variants with dashboard specs built only from the widgets below.

Good variants:
- Each answers a different question about this data ("what is in this dandiset", "how do trials line up with running", "which subjects have most data"), named for that question in plain words. Not the same widgets shuffled.
- Use what the data really has: check paths with find_time_data or nwb_tree before using them. Never invent paths.
- Grid: 12 columns, rows of 40 px. A widget's box is {x, y, w, h} in cells; x + w <= 12; no overlaps (they get pulled up anyway). Put the most important widget top-left; widths in a row add up to 12.
- Sizes: numbers 12x3; tables and trees at least 9 rows tall; timelines 12 wide and 1 row per track plus 3; signals 6x6; notes 3-4 wide.
- Time widgets (timeline, signal) share one clock: always add one "transport" (12x2) above them.
- Notes are captions, short: say what to look for, not what the widget is. At most one per variant.
- 3 variants unless asked otherwise; 4 to 9 widgets each.
- Titles are short sentence-case captions; leave a widget's title empty to use its own.

Widgets:
${catalogText()}

When you've proposed, reply in two or three plain sentences about what you found in the data and how the variants differ. No headings, no lists.`;
}

export type Step = { kind: "tool"; name: string; args: Record<string, unknown>; ok: boolean; summary: string } | { kind: "text"; text: string };

export async function runAgent(o: {
  ai: AiSettings; dashboard: Dashboard; request: string; history: Msg[];
  onStep: (s: Step) => void; onVariants: (v: Variant[]) => void; signal: AbortSignal;
}): Promise<Msg[]> {
  const { ai, dashboard: d, signal } = o;
  const ctx = d.context;
  const current = d.widgets.map((w) => ({ type: w.type, title: w.title, params: w.params, box: w.box }));
  const msgs: Msg[] = [...o.history, {
    role: "user",
    text: `Context: ${JSON.stringify(ctx)}\nCurrent dashboard "${d.name}": ${JSON.stringify(current)}\n\n${o.request}`,
  }];
  for (let step = 0; step < 14; step++) {
    const r = await complete(ai, systemPrompt(), msgs, TOOLS, signal);
    msgs.push({ role: "assistant", text: r.text, calls: r.calls });
    if (r.text.trim()) o.onStep({ kind: "text", text: r.text.trim() });
    if (!r.calls.length) return msgs;
    for (const c of r.calls) {
      const res = await runTool(c, d, o.onVariants).catch((e) => ({ ok: false, text: `Error: ${e?.message ?? e}` }));
      o.onStep({ kind: "tool", name: c.name, args: c.args, ok: res.ok, summary: res.text.split("\n")[0].slice(0, 140) });
      msgs.push({ role: "tool", id: c.id, name: c.name, text: res.text.length > 24000 ? res.text.slice(0, 24000) + "\n…(truncated)" : res.text });
    }
  }
  return msgs;
}

async function runTool(c: ToolCall, d: Dashboard, onVariants: (v: Variant[]) => void): Promise<{ ok: boolean; text: string }> {
  const { dandisetId: id, version } = d.context, a = c.args as Record<string, any>;
  const ok = (text: string) => ({ ok: true, text });
  switch (c.name) {
    case "look_around":
      return ok(d.context.assetId ? await exploreFileText(id, version, d.context.assetId, d.context.objectPath ?? "") : await exploreDandisetText(id, version));
    case "dandiset_info": return ok(await dandisetInfoText(id, version));
    case "list_files": return ok(await listAssetsText(id, version, { glob: a.glob, limit: a.limit ?? 60 }));
    case "nwb_tree": return ok(await nwbTreeText(id, version, a.asset, a.root ?? "/", a.depth ?? 3, 300));
    case "nwb_read": return ok(await nwbReadText(id, version, a.asset, a.path, a.start ?? 0, a.count ?? 20));
    case "find_time_data": {
      const assetId = await resolveAssetId(d, a.asset);
      return ok(`In ${assetId}:\n${foundText(await findTimeData(assetId))}`);
    }
    case "propose_variants": {
      const vs = Array.isArray(a.variants) ? a.variants : [];
      if (!vs.length) return { ok: false, text: "No variants given." };
      const problems: string[] = [], out: Variant[] = [];
      vs.forEach((v: any, vi: number) => {
        const widgets: WidgetInstance[] = (Array.isArray(v.widgets) ? v.widgets : []).map((w: any) => ({
          id: uid(), type: String(w.type ?? ""), title: w.title || undefined, params: (w.params ?? {}) as Record<string, unknown>, box: w.box,
        }));
        if (!widgets.length) problems.push(`variant ${vi + 1}: no widgets`);
        for (const w of widgets) for (const e of checkWidget(WIDGET_MAP, w, d.context)) problems.push(`variant ${vi + 1} ("${v.name}"): ${e}`);
        out.push({ id: uid("v"), name: String(v.name ?? `Variant ${vi + 1}`), why: String(v.why ?? ""), widgets: compact(widgets), source: "agent" });
      });
      if (problems.length) return { ok: false, text: `Not shown yet. Fix these and call propose_variants again with all variants:\n${problems.join("\n")}` };
      onVariants(out);
      return ok(`ok: ${out.length} variants shown to the person.`);
    }
    default: return { ok: false, text: `Unknown tool ${c.name}` };
  }
}

/** an asset id from an id or a path (the model sometimes passes a path) */
async function resolveAssetId(d: Dashboard, ref?: string): Promise<string> {
  const r = ref || d.context.assetId;
  if (!r) throw new Error("No NWB file: pass an asset id from list_files.");
  if (/^[0-9a-f-]{36}$/i.test(r)) return r;
  const { findAsset } = await import("./explore");
  return (await findAsset(d.context.dandisetId, d.context.version, r)).asset_id;
}
