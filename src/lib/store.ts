// Saving: dashboards live in this browser (localStorage); a share link carries one dashboard in the URL
// (compressed), so it opens anywhere without a server; files export and import as JSON.
import { uid, type Dashboard, type LabContext, type WidgetInstance } from "./types";

const KEY = "figlets-lab:dashboards";
const CUR = "figlets-lab:current";

export function loadAll(): Dashboard[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Dashboard[]; } catch { return []; }
}
export function saveAll(ds: Dashboard[]) {
  try { localStorage.setItem(KEY, JSON.stringify(ds)); } catch { /* quota: keep going in memory */ }
}
export const currentId = () => { try { return localStorage.getItem(CUR); } catch { return null; } };
export const setCurrentId = (id: string) => { try { localStorage.setItem(CUR, id); } catch { /* none */ } };

export function newDashboard(context: LabContext, widgets: WidgetInstance[] = [], name?: string): Dashboard {
  const now = Date.now();
  return { id: uid("d"), name: name ?? (context.name ? context.name.slice(0, 60) : `DANDI:${context.dandisetId}`), context, widgets, created: now, updated: now };
}

// ---- share links: #d=<base64url(deflate(json))> ----
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(data: Uint8Array, t: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([data]).stream().pipeThrough(t));
  return new Uint8Array(await out.arrayBuffer());
}

export async function shareUrl(d: Dashboard): Promise<string> {
  const json = JSON.stringify({ name: d.name, context: d.context, widgets: d.widgets });
  const z = await pipe(new TextEncoder().encode(json), new CompressionStream("deflate-raw"));
  return `${location.origin}${location.pathname}#d=${b64(z)}`;
}

export async function fromShareHash(hash: string): Promise<Pick<Dashboard, "name" | "context" | "widgets"> | null> {
  const m = hash.match(/[#&]d=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  const json = new TextDecoder().decode(await pipe(unb64(m[1]), new DecompressionStream("deflate-raw")));
  const v = JSON.parse(json);
  if (!v?.context?.dandisetId || !Array.isArray(v.widgets)) throw new Error("This link doesn't hold a dashboard.");
  return v;
}

export function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
