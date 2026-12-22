// Layouts the lab can propose without an AI model: a few honest starting points from what the dandiset
// holds (its files, whether it's BIDS or imaging) and, with a file picked, what that file has on a clock.
// The agent does better; these make the lab useful before a key is set.
import { listAssets, type Asset } from "@figlets/lib1/dandi";
import { compact } from "./grid";
import { findTimeData } from "./discover";
import { uid, type LabContext, type Variant, type WidgetInstance } from "./types";

type W = [type: string, x: number, y: number, w: number, h: number, params?: Record<string, unknown>, title?: string];
const make = (ws: W[]): WidgetInstance[] => compact(ws.map(([type, x, y, w, h, params = {}, title]) => ({ id: uid(), type, title, params, box: { x, y, w, h } })));
const v = (name: string, why: string, ws: W[]): Variant => ({ id: uid("v"), name, why, widgets: make(ws), source: "built-in" });

export async function builtInVariants(ctx: LabContext): Promise<Variant[]> {
  const assets = await listAssets(ctx.dandisetId, ctx.version, { max: 3000 }).catch(() => [] as Asset[]);
  const nwb = assets.filter((a) => a.path.endsWith(".nwb")).length;
  const zarr = assets.some((a) => /\.ome\.zarr$/.test(a.path) || a.zarr);
  const bids = assets.some((a) => a.path === "dataset_description.json");
  const subjects = new Set(assets.map((a) => /sub-([^/_]+)/.exec(a.path)?.[1]).filter(Boolean)).size;
  const out: Variant[] = [
    v("Overview", "What the dandiset is, who made it, and what's in it.", [
      ["stats", 0, 0, 12, 3],
      ["description", 0, 3, 7, 7], ["keywords", 7, 3, 5, 7],
      ["breakdown", 0, 10, 6, 8, { by: subjects > 1 ? "subject" : "folder" }, subjects > 1 ? "Files per subject" : "Files per folder"],
      ["breakdown", 6, 10, 6, 8, { by: "file type", measure: "size" }, "Size by file type"],
      ["contributors", 0, 18, 6, 6], ["related", 6, 18, 6, 6],
    ]),
    v("Files", "Find a file fast: every file, and where the data sits.", [
      ["stats", 0, 0, 12, 3],
      ["files", 0, 3, 8, 13, nwb ? { glob: "*.nwb" } : {}, nwb ? "NWB files" : "Files"],
      ["breakdown", 8, 3, 4, 13, { by: subjects > 1 ? "subject" : "folder", max: 30 }],
      ...(zarr ? [["zarr-gallery", 0, 16, 12, 8] as W] : []),
      ...(bids ? [["bids", 0, 24, 12, 9] as W] : []),
    ]),
  ];
  if (ctx.assetId) {
    const found = await findTimeData(ctx.assetId).catch(() => null);
    const tracks = found ? [...found.intervals.slice(0, 3), ...found.signals.slice(0, 4), ...found.events.slice(0, 2)] : [];
    out.push(v("Session", "This file: its session, its structure, and the object you're on.", [
      ["session", 0, 0, 4, 10], ["structure", 4, 0, 4, 14], ["object", 8, 0, 4, 14],
      ...(tracks.length ? [["transport", 0, 14, 12, 2] as W, ["timeline", 0, 16, 12, Math.min(11, 3 + tracks.length), { tracks }] as W] : []),
    ]));
    if (tracks.length) {
      const sig = found!.signals.slice(0, 4);
      out.push(v("On the clock", "Everything in the file that has times, on one playhead.", [
        ["transport", 0, 0, 12, 2],
        ["timeline", 0, 2, 12, Math.min(11, 3 + tracks.length), { tracks }, "Recording"],
        ...sig.map((s, i): W => ["signal", (i % 2) * 6, 14 + Math.floor(i / 2) * 6, 6, 6, { path: s.path }, s.label]),
        ["session", 0, 26, 6, 8],
      ]));
    }
  }
  return out;
}

/** the first dashboard anyone sees: an overview that needs no file */
export function overviewWidgets(): WidgetInstance[] {
  return make([
    ["stats", 0, 0, 12, 3],
    ["description", 0, 3, 7, 7], ["keywords", 7, 3, 5, 7],
    ["breakdown", 0, 10, 6, 8, { by: "subject" }, "Files per subject"],
    ["breakdown", 6, 10, 6, 8, { by: "file type", measure: "size" }, "Size by file type"],
    ["files", 0, 18, 12, 10, { glob: "*.nwb" }, "NWB files: click one to make it the dashboard's file"],
  ]);
}
