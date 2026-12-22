// What an example is about (Figlets Studio's shape), and the lab context it opens as.
import type { LabContext } from "./types";

export type DandisetSubject = { kind: "dandiset"; dandisetId: string; version: string; name?: string };
export type NwbFileSubject = { kind: "nwb-file"; dandisetId: string; version: string; dandisetName?: string; assetId: string; path: string; objectPath?: string };
export type Subject = DandisetSubject | NwbFileSubject;

export const toContext = (s: Subject): LabContext => s.kind === "dandiset"
  ? { dandisetId: s.dandisetId, version: s.version, name: s.name }
  : { dandisetId: s.dandisetId, version: s.version, name: s.dandisetName, assetId: s.assetId, assetPath: s.path, objectPath: s.objectPath || undefined };
