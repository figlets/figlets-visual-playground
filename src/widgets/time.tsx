// Widgets on the dashboard's one clock: a transport, and timelines of anything in the NWB file that has
// times (signals, interval tables such as trials, event times). Every time widget on a dashboard follows
// the same playhead, so scrubbing one moves them all. This is what a hand-written dashboard has to wire up.
import { useEffect, useState } from "react";
import { useClock, tok } from "@figlets/lib1/core";
import { openNwb } from "@figlets/lib1/dandi";
import { nwbIntervals, nwbEvents, nwbTimeSeries, nwbChunkedSeries, timeSeriesInfo, endOfIntervals, endOfTimeSeries, type RemoteH5 } from "@figlets/lib1/nwb";
import { Timeline, Transport, intervalsLane, eventsLane, seriesLane, chunkedSeriesLane, type Lane } from "@figlets/lib1/timeline";
import type { Track, WidgetDef, WidgetProps } from "./spec";

const lastName = (p: string) => p.replace(/\/+$/, "").split("/").pop() ?? p;

async function laneFor(h5: RemoteH5, t: Track, i: number, key: string): Promise<{ lane: Lane; end: number }> {
  const H = () => h5, id = `${key}-${i}`, label = t.label || lastName(t.path), color = tok(`data-${(i % 10) + 1}`);
  if (t.kind === "intervals") {
    const I = nwbIntervals(id, label, H, t.path);
    return { lane: intervalsLane(id, label, I, { color: () => color, height: 30, overviewHeight: 12, description: t.path }), end: (await endOfIntervals(h5, t.path).catch(() => 0)) ?? 0 };
  }
  if (t.kind === "events") {
    const ts = /timestamps$/.test(t.path) ? t.path : `${t.path}/timestamps`;
    const E = nwbEvents(id, label, H, ts);
    const end = await E.load().then(() => (E.times.length ? E.times[E.times.length - 1] : 0), () => 0);
    return { lane: eventsLane(id, label, E, { color, height: 26, overviewHeight: 12, description: t.path }), end };
  }
  const info = await timeSeriesInfo(h5, t.path);
  if (!info) throw new Error(`${t.path} is not a TimeSeries (no data)`);
  const end = (await endOfTimeSeries(h5, t.path).catch(() => (info.regular ? info.end : 0))) ?? 0;
  if (info.regular && info.n > 200_000) {
    const S = nwbChunkedSeries(id, label, H, t.path);
    return { lane: chunkedSeriesLane(id, label, S, { color, height: 88, overviewHeight: 18, description: t.path }), end };
  }
  const S = nwbTimeSeries(id, label, H, t.path);
  return { lane: seriesLane(id, label, S, { color, height: 88, overviewHeight: 18, description: t.path }), end };
}

function useLanes(asset: string | undefined, tracks: Track[], key: string) {
  const clock = useClock();
  const [lanes, setLanes] = useState<Lane[] | null>(null), [err, setErr] = useState("");
  const sig = JSON.stringify(tracks);
  useEffect(() => {
    if (!asset || !tracks.length) return;
    let live = true;
    setLanes(null); setErr("");
    openNwb(asset).then(async (h5) => {
      const made = await Promise.all(tracks.map((t, i) => laneFor(h5, t, i, key).catch((e) => ({ error: `${t.path}: ${e?.message ?? e}` }))));
      if (!live) return;
      const ok = made.filter((m): m is { lane: Lane; end: number } => "lane" in m);
      const bad = made.filter((m): m is { error: string } => "error" in m).map((m) => m.error);
      setLanes(ok.map((m) => m.lane)); setErr(bad.join("; "));
      // the dashboard's clock spans everything any time widget shows
      const end = Math.max(0, ...ok.map((m) => m.end).filter(Number.isFinite));
      if (end > clock.t1 || clock.t1 <= 1) clock.setRange(0, Math.max(end, clock.t1 > 1 ? clock.t1 : 0));
    }, (e) => live && setErr(String(e?.message ?? e)));
    return () => { live = false; };
  }, [asset, sig, key]);   // eslint-disable-line react-hooks/exhaustive-deps
  return { lanes, err };
}

function TimelineWidget({ params, id }: WidgetProps) {
  const tracks: Track[] = Array.isArray(params.tracks) ? params.tracks : [];
  const { lanes, err } = useLanes(params.asset, tracks, id);
  if (!params.asset) return <p className="lab-empty">Pick an NWB file first.</p>;
  if (!tracks.length) return <p className="lab-empty">Add tracks in the widget's settings: a path and whether it is a signal, intervals or events.</p>;
  return (
    <div className="lab-time">
      {err && <p className="lab-err">{err}</p>}
      {lanes ? <Timeline lanes={lanes} span={params.span} /> : <p className="lab-dim">Opening the file…</p>}
    </div>
  );
}

function SignalWidget({ params, id }: WidgetProps) {
  const tracks: Track[] = params.path ? [{ path: params.path, kind: "series" }] : [];
  const { lanes, err } = useLanes(params.asset, tracks, id);
  if (!params.asset) return <p className="lab-empty">Pick an NWB file first.</p>;
  if (!params.path) return <p className="lab-empty">Set the signal's path (a TimeSeries), or pick one in a Structure widget.</p>;
  return <div className="lab-time">{err && <p className="lab-err">{err}</p>}{lanes ? <Timeline lanes={lanes} span={params.span} /> : <p className="lab-dim">Opening the file…</p>}</div>;
}

function TransportWidget() {
  return <div className="lab-transport"><Transport /></div>;
}

const asset = { key: "asset", label: "File (asset id)", kind: "asset" as const, hint: "default: the dashboard's file" };
const span = { key: "span", label: "Seconds in view", kind: "number" as const, default: 30, min: 1, max: 3600 };

export const TIME_WIDGETS: WidgetDef[] = [
  { type: "transport", title: "Clock", group: "Time", needs: "dandiset", Component: TransportWidget, params: [], size: { w: 12, h: 2, minH: 2 },
    describe: "Play / pause (Space), time and speed ([ ]) for the dashboard's shared clock. Add one whenever there are timelines or signals." },
  { type: "timeline", title: "Timeline", group: "Time", needs: "file", Component: TimelineWidget, fill: true, size: { w: 12, h: 8, minH: 4 },
    params: [asset, { key: "tracks", label: "Tracks", kind: "tracks", required: true, hint: "signals (TimeSeries), intervals (trials, epochs: TimeIntervals tables) or events (timestamps)" }, span],
    describe: "An overview of the whole recording and a zoomed strip around the playhead, one lane per track: TimeSeries signals, interval tables (trials, epochs) or event times. Shares the dashboard's clock." },
  { type: "signal", title: "Signal", group: "Time", needs: "file", Component: SignalWidget, fill: true, size: { w: 6, h: 5, minH: 3 },
    params: [asset, { key: "path", label: "TimeSeries path", kind: "nwbPath", required: true }, span],
    describe: "One TimeSeries (e.g. running speed, pupil, a fluorescence trace) around the playhead, on the dashboard's clock." },
];
