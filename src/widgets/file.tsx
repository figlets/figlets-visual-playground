// Widgets about one NWB file (the dashboard's file unless the widget names another): the session's
// metadata, the file's structure (click a node to make it the dashboard's object), a preview of any
// asset, and the details of one object (shape, attributes, the first values or rows).
import { useEffect, useState } from "react";
import { NwbSessionInfo, NwbObjectInfo, AssetPreview } from "@figlets/lib1/dandi";
import { nwbChildrenOf, type NwbChild } from "../agent/explore";
import type { WidgetDef, WidgetProps } from "./spec";
import { setContextObject } from "../lib/bus";

const NoFile = () => <p className="lab-empty">Pick an NWB file in the top bar (or set this widget's file).</p>;

function Session({ params }: WidgetProps) {
  return params.asset ? <NwbSessionInfo assetId={params.asset} /> : <NoFile />;
}

function Structure({ params, ctx }: WidgetProps) {
  if (!params.asset) return <NoFile />;
  return <ul className="lab-tree"><Level asset={params.asset} path={params.root || "/"} depth={0} current={ctx.objectPath} /></ul>;
}

function Level({ asset, path, depth, current }: { asset: string; path: string; depth: number; current?: string }) {
  const [kids, setKids] = useState<NwbChild[] | null>(null), [err, setErr] = useState("");
  useEffect(() => { let live = true; nwbChildrenOf(asset, path).then((k) => live && setKids(k), (e) => live && setErr(String(e?.message ?? e))); return () => { live = false; }; }, [asset, path]);
  if (err) return <li className="lab-err">{err}</li>;
  if (!kids) return <li className="lab-dim">reading…</li>;
  return <>{kids.map((k) => <Node key={k.path} k={k} asset={asset} depth={depth} current={current} />)}</>;
}

function Node({ k, asset, depth, current }: { k: NwbChild; asset: string; depth: number; current?: string }) {
  const [open, setOpen] = useState(depth < 1 && k.hasChildren);
  return (
    <li>
      <div className={`lab-node${current === k.path ? " on" : ""}`} style={{ paddingLeft: depth * 14 }}>
        {k.hasChildren ? <button className="lab-twist" aria-label={open ? "Fold" : "Open"} onClick={() => setOpen(!open)}>{open ? "−" : "+"}</button> : <span className="lab-twist" />}
        <button className="lab-node-name" title="Make this the dashboard's object" onClick={() => setContextObject(k.path)}>{k.name}</button>
        <span className="lab-node-meta">{k.type ?? (k.shape ? k.shape.join("×") : "")}</span>
      </div>
      {open && k.hasChildren && <ul><Level asset={asset} path={k.path} depth={depth + 1} current={current} /></ul>}
    </li>
  );
}

function Preview({ params }: WidgetProps) {
  return params.asset ? <AssetPreview assetId={params.asset} viewerHeight={params.height} /> : <NoFile />;
}

function ObjectInfo({ params }: WidgetProps) {
  if (!params.asset) return <NoFile />;
  if (!params.path) return <p className="lab-empty">Pick an object in a Structure widget, or set its path.</p>;
  return <NwbObjectInfo assetId={params.asset} path={params.path} preview={params.rows} />;
}

const asset = { key: "asset", label: "File (asset id)", kind: "asset" as const, hint: "default: the dashboard's file" };

export const FILE_WIDGETS: WidgetDef[] = [
  { type: "session", title: "Session", group: "File", needs: "file", Component: Session, params: [asset], size: { w: 5, h: 8 },
    describe: "The NWB file's session metadata: subject, species, age, sex, session description, start time, lab, institution, experimenters." },
  { type: "structure", title: "Structure", group: "File", needs: "file", Component: Structure, fill: true, size: { w: 4, h: 11, minW: 3 },
    params: [asset, { key: "root", label: "Start at", kind: "string", default: "/", hint: "e.g. /acquisition" }],
    describe: "The NWB file's groups and datasets as a tree with neurodata types; clicking a node makes it the dashboard's object." },
  { type: "object", title: "Object", group: "File", needs: "file", Component: ObjectInfo, fill: true, size: { w: 8, h: 11 },
    params: [asset, { key: "path", label: "Object path", kind: "nwbPath", hint: "default: the dashboard's object" }, { key: "rows", label: "Rows to show", kind: "number", default: 20, min: 5, max: 200 }],
    describe: "One object in the NWB file: its type, shape, attributes and the first values (or rows of a table)." },
  { type: "preview", title: "Preview", group: "File", needs: "file", Component: Preview, fill: true, size: { w: 6, h: 9 },
    params: [asset, { key: "height", label: "Viewer height px", kind: "number", default: 300, min: 150, max: 900 }],
    describe: "A viewer suited to the file: images, OME-Zarr and NIfTI volumes, video, text, tables, NWB summary." },
];
