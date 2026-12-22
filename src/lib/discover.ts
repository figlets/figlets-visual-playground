// What an NWB file holds that a dashboard can show on a clock: interval tables (trials, epochs),
// signals (TimeSeries and kin) and event times. A shallow walk of the usual places, a few dozen reads.
import { nwbChildrenOf, type NwbChild } from "../agent/explore";
import type { Track } from "../widgets/spec";

const SIGNAL = /^(TimeSeries|SpatialSeries|RoiResponseSeries|DfOverFSeries|FluorescenceSeries|ElectricalSeries|PatchClampSeries|CurrentClampSeries|VoltageClampSeries|OptogeneticSeries)$/;
const CONTAINER = /^(BehavioralTimeSeries|Position|CompassDirection|PupilTracking|EyeTracking|Fluorescence|DfOverF|LFP|FilteredEphys|ProcessingModule|BehavioralEvents)$/;

export type Found = { intervals: Track[]; signals: (Track & { shape?: number[]; type?: string })[]; events: Track[] };

const isEvents = (c: NwbChild) => c.type === "AnnotationSeries" || c.type === "TimestampsSeries" || c.type === "Events";

export async function findTimeData(assetId: string, max = 40): Promise<Found> {
  const out: Found = { intervals: [], signals: [], events: [] };
  const safe = (p: string) => nwbChildrenOf(assetId, p).catch(() => [] as NwbChild[]);
  const root = await safe("/");
  const has = (n: string) => root.some((c) => c.name === n);
  if (has("intervals")) for (const c of await safe("/intervals")) if (c.hasChildren) out.intervals.push({ path: c.path, kind: "intervals", label: c.name });
  if (has("trials") && !out.intervals.some((t) => t.label === "trials")) out.intervals.push({ path: "/trials", kind: "intervals", label: "trials" });
  if (has("epochs")) out.intervals.push({ path: "/epochs", kind: "intervals", label: "epochs" });
  const visit = async (c: NwbChild, depth: number) => {
    if (out.signals.length + out.events.length >= max) return;
    if (isEvents(c)) { out.events.push({ path: c.path, kind: "events", label: c.name }); return; }
    if (c.type && SIGNAL.test(c.type)) { out.signals.push({ path: c.path, kind: "series", label: c.name, type: c.type }); return; }
    if (depth < 2 && c.hasChildren && (!c.type || CONTAINER.test(c.type))) for (const k of await safe(c.path)) await visit(k, depth + 1);
  };
  for (const top of ["acquisition", "processing", "stimulus"]) {
    if (!has(top)) continue;
    for (const k of await safe(`/${top}`)) await visit(k, 0);
  }
  return out;
}

/** a readable list, for the agent */
export function foundText(f: Found): string {
  const line = (t: Track & { type?: string }) => `  ${t.path}${t.type ? ` (${t.type})` : ""} -> kind "${t.kind}"`;
  return [
    `Interval tables (${f.intervals.length}):`, ...f.intervals.map(line),
    `Signals (${f.signals.length}):`, ...f.signals.map(line),
    `Event times (${f.events.length}):`, ...f.events.map(line),
  ].join("\n");
}
