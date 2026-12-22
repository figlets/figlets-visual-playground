// Widgets about the whole dandiset, from @figlets/lib1/dandi: its numbers, description, people, links,
// files (as a table, or tallied), keywords, BIDS files and image thumbnails.
import { useMemo } from "react";
import {
  useDandiset, useAssets, Loaded, SummaryStats, DandisetDescription, Contributors, RelatedResources, AssetTable,
  BarList, tally, Tags, BidsDatasetInfo, OmeZarrGallery, parsePath, fmtBytes, type Asset,
} from "@figlets/lib1/dandi";
import type { WidgetDef, WidgetProps } from "./spec";
import { setContextFile } from "../lib/bus";

function Stats() {
  const meta = useDandiset();
  return <Loaded state={meta}>{(m) => <SummaryStats meta={m} />}</Loaded>;
}

function Description({ params }: WidgetProps) {
  const meta = useDandiset();
  return <Loaded state={meta}>{(m) => <DandisetDescription meta={m} lines={params.lines} />}</Loaded>;
}

function People() {
  const meta = useDandiset();
  return <Loaded state={meta}>{(m) => <Contributors contributors={m.contributor ?? []} />}</Loaded>;
}

function Related() {
  const meta = useDandiset();
  return <Loaded state={meta}>{(m) => <RelatedResources meta={m} />}</Loaded>;
}

function Files({ params }: WidgetProps) {
  const assets = useAssets({ glob: params.glob || undefined });
  return <Loaded state={assets}>{(a) => <AssetTable assets={a} limit={params.limit}
    onPick={(x) => { if (x.path.endsWith(".nwb")) setContextFile(x.asset_id, x.path); }} />}</Loaded>;
}

const KEYS: Record<string, (a: Asset) => string | undefined> = {
  subject: (a) => parsePath(a.path).subject,
  session: (a) => parsePath(a.path).session,
  "file type": (a) => { const m = a.path.match(/\.([a-z0-9]+(\.gz)?)$/i); return m ? m[1].toLowerCase() : "(none)"; },
  folder: (a) => (a.path.includes("/") ? a.path.split("/")[0] : "(top level)"),
  suffix: (a) => { const m = a.path.match(/_([a-zA-Z0-9+-]+)\.[a-z.]+$/); return m?.[1]; },
};

function Breakdown({ params }: WidgetProps) {
  const assets = useAssets({ glob: params.glob || undefined });
  const by = KEYS[params.by] ?? KEYS.subject, bytes = params.measure === "size";
  return <Loaded state={assets}>{(a) => {
    const items = tally(a, by, bytes ? (x) => x.size : undefined);
    return items.length ? <BarList items={items} format={bytes ? fmtBytes : undefined} max={params.max} />
      : <p className="lab-empty">No files have a {params.by}.</p>;
  }}</Loaded>;
}

function Keywords() {
  const meta = useDandiset();
  return <Loaded state={meta}>{(m) => {
    const s = m.assetsSummary ?? {};
    const names = (xs?: { name?: string }[]) => (xs ?? []).map((x) => x.name).filter(Boolean) as string[];
    const groups: [string, string[]][] = [
      ["Species", names(s.species)], ["Approach", names(s.approach)], ["Techniques", names(s.measurementTechnique)],
      ["Keywords", m.keywords ?? []], ["Anatomy and conditions", names(m.about as { name?: string }[] | undefined)],
    ];
    return <div className="lab-tags">{groups.filter(([, v]) => v.length).map(([k, v]) =>
      <div key={k}><div className="lab-tags-k">{k}</div><Tags items={v} /></div>)}</div>;
  }}</Loaded>;
}

function Bids() {
  const assets = useAssets({ max: 5000 });
  return <Loaded state={assets}>{(a) => <BidsDatasetInfo assets={a} />}</Loaded>;
}

function Gallery({ params }: WidgetProps) {
  const assets = useAssets({ glob: params.glob || "*.ome.zarr" });
  const zarr = useMemo(() => (assets.data ?? []).filter((x) => x.zarr || /\.zarr$/.test(x.path)), [assets.data]);
  return <Loaded state={assets}>{() => zarr.length ? <OmeZarrGallery assets={zarr} size={params.size} /> : <p className="lab-empty">No OME-Zarr images match.</p>}</Loaded>;
}

export const DANDISET_WIDGETS: WidgetDef[] = [
  { type: "stats", title: "Numbers", group: "Dandiset", needs: "dandiset", Component: Stats, params: [], size: { w: 12, h: 3, minH: 3 },
    describe: "Big numbers for the dandiset: files, total size, subjects, samples, cells." },
  { type: "description", title: "Description", group: "Dandiset", needs: "dandiset", Component: Description, size: { w: 7, h: 6 },
    params: [{ key: "lines", label: "Lines before 'more'", kind: "number", default: 6, min: 2, max: 40 }],
    describe: "The dandiset's title and description, folded after a few lines." },
  { type: "contributors", title: "People", group: "Dandiset", needs: "dandiset", Component: People, params: [], size: { w: 5, h: 6 },
    describe: "Contributors with their roles and affiliations, and funders." },
  { type: "related", title: "Related resources", group: "Dandiset", needs: "dandiset", Component: Related, params: [], size: { w: 5, h: 5 },
    describe: "Papers, code and other resources linked from the dandiset." },
  { type: "keywords", title: "Species, techniques, keywords", group: "Dandiset", needs: "dandiset", Component: Keywords, params: [], size: { w: 5, h: 5 },
    describe: "Species, approaches, measurement techniques, keywords and anatomy, as tags." },
  { type: "files", title: "Files", group: "Dandiset", needs: "dandiset", Component: Files, fill: true, size: { w: 12, h: 9, minH: 5 },
    params: [
      { key: "glob", label: "Only files matching", kind: "string", hint: "e.g. *.nwb or sub-01/*" },
      { key: "limit", label: "Rows before 'more'", kind: "number", default: 200, min: 10, max: 2000 },
    ],
    describe: "Searchable, sortable table of the dandiset's files. Clicking an NWB file makes it the dashboard's file." },
  { type: "breakdown", title: "Breakdown", group: "Dandiset", needs: "dandiset", Component: Breakdown, size: { w: 6, h: 7 },
    params: [
      { key: "by", label: "Group by", kind: "enum", options: Object.keys(KEYS), default: "subject" },
      { key: "measure", label: "Measure", kind: "enum", options: ["count", "size"], default: "count" },
      { key: "glob", label: "Only files matching", kind: "string" },
      { key: "max", label: "Bars", kind: "number", default: 20, min: 3, max: 200 },
    ],
    describe: "Horizontal bars: number (or size) of files per subject, session, file type, folder or BIDS suffix." },
  { type: "bids", title: "BIDS files", group: "Dandiset", needs: "dandiset", Component: Bids, fill: true, params: [], size: { w: 12, h: 8 },
    describe: "For BIDS dandisets: dataset_description, README and participants.tsv." },
  { type: "zarr-gallery", title: "Image thumbnails", group: "Dandiset", needs: "dandiset", Component: Gallery, fill: true, size: { w: 12, h: 7 },
    params: [{ key: "glob", label: "Only files matching", kind: "string", default: "*.ome.zarr" }, { key: "size", label: "Thumbnail px", kind: "number", default: 150, min: 80, max: 320 }],
    describe: "Thumbnails of OME-Zarr images (microscopy, light-sheet)." },
];
