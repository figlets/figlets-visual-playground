// Widgets talk back to the page through here: "make this file (or object) the dashboard's subject".
type Ev = { kind: "file"; assetId: string; path?: string } | { kind: "object"; path: string };
const subs = new Set<(e: Ev) => void>();
export const onContextEvent = (f: (e: Ev) => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const setContextFile = (assetId: string, path?: string) => subs.forEach((f) => f({ kind: "file", assetId, path }));
export const setContextObject = (path: string) => subs.forEach((f) => f({ kind: "object", path }));
