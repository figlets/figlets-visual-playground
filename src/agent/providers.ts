// Two ways to reach a model, both from this page with your own key: OpenRouter (any tool-capable model,
// OpenAI-style API) or Anthropic directly. Messages are kept in one shape here and converted per provider.

export type Provider = "openrouter" | "anthropic";
export type ToolDef = { name: string; description: string; parameters: Record<string, unknown> };
export type ToolCall = { id: string; name: string; args: Record<string, unknown> };
export type Msg =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; calls: ToolCall[] }
  | { role: "tool"; id: string; name: string; text: string };

export type AiSettings = { provider: Provider; key: string; model: string };

export const DEFAULT_MODEL: Record<Provider, string> = { openrouter: "", anthropic: "claude-sonnet-5-5" };

/** OpenRouter with no model set: the newest Claude Sonnet in its public catalog */
async function openrouterDefault(): Promise<string> {
  const r = await fetch("https://openrouter.ai/api/v1/models");
  const { data } = (await r.json()) as { data: { id: string; created?: number; supported_parameters?: string[] }[] };
  const pick = data.filter((m) => /^anthropic\/claude-.*sonnet/.test(m.id) && !m.id.includes(":") && m.supported_parameters?.includes("tools")).sort((a, b) => (b.created ?? 0) - (a.created ?? 0))[0];
  if (!pick) throw new Error("No Claude Sonnet on OpenRouter right now; set a model in Settings.");
  return pick.id;
}

export async function complete(ai: AiSettings, system: string, msgs: Msg[], tools: ToolDef[], signal: AbortSignal): Promise<{ text: string; calls: ToolCall[] }> {
  return ai.provider === "anthropic" ? anthropic(ai, system, msgs, tools, signal) : openrouter(ai, system, msgs, tools, signal);
}

async function fail(res: Response, who: string): Promise<never> {
  let detail = `${res.status} ${res.statusText}`;
  try { const j = await res.json(); detail = j?.error?.message ?? detail; } catch { /* not JSON */ }
  throw new Error(`${who}: ${detail}`);
}

async function openrouter(ai: AiSettings, system: string, msgs: Msg[], tools: ToolDef[], signal: AbortSignal) {
  const messages: unknown[] = [{ role: "system", content: system }];
  for (const m of msgs) {
    if (m.role === "user") messages.push({ role: "user", content: m.text });
    else if (m.role === "assistant") messages.push({ role: "assistant", content: m.text || null, ...(m.calls.length ? { tool_calls: m.calls.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: JSON.stringify(c.args) } })) } : {}) });
    else messages.push({ role: "tool", tool_call_id: m.id, content: m.text });
  }
  const model = ai.model || await openrouterDefault();
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST", signal,
    headers: { Authorization: `Bearer ${ai.key}`, "Content-Type": "application/json", "HTTP-Referer": location.origin, "X-Title": "figlets lab" },
    body: JSON.stringify({ model, messages, tools: tools.map((t) => ({ type: "function", function: t })) }),
  });
  if (!res.ok) await fail(res, "OpenRouter");
  const j = await res.json();
  const msg = j.choices?.[0]?.message ?? {};
  const calls: ToolCall[] = (msg.tool_calls ?? []).map((c: any, i: number) => ({ id: c.id || `call_${i}`, name: c.function?.name, args: safeJson(c.function?.arguments) }));
  return { text: msg.content ?? "", calls };
}

async function anthropic(ai: AiSettings, system: string, msgs: Msg[], tools: ToolDef[], signal: AbortSignal) {
  const messages: { role: "user" | "assistant"; content: unknown[] }[] = [];
  const push = (role: "user" | "assistant", block: unknown) => {
    const last = messages[messages.length - 1];
    if (last?.role === role) last.content.push(block); else messages.push({ role, content: [block] });
  };
  for (const m of msgs) {
    if (m.role === "user") push("user", { type: "text", text: m.text });
    else if (m.role === "assistant") {
      if (m.text) push("assistant", { type: "text", text: m.text });
      for (const c of m.calls) push("assistant", { type: "tool_use", id: c.id, name: c.name, input: c.args });
    } else push("user", { type: "tool_result", tool_use_id: m.id, content: m.text });
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", signal,
    headers: { "x-api-key": ai.key, "anthropic-version": "2023-06-01", "content-type": "application/json", "anthropic-dangerous-direct-browser-access": "true" },
    body: JSON.stringify({ model: ai.model, max_tokens: 8000, system, messages, tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })) }),
  });
  if (!res.ok) await fail(res, "Anthropic");
  const j = await res.json();
  const blocks = (j.content ?? []) as any[];
  return {
    text: blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n"),
    calls: blocks.filter((b) => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, args: b.input ?? {} })),
  };
}

function safeJson(s: string | undefined): Record<string, unknown> {
  try { return s ? JSON.parse(s) : {}; } catch { return { _unparsed: s }; }
}

const KEY = "figlets-lab:ai";
export function loadAi(): AiSettings | null { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } }
export function saveAi(a: AiSettings | null) { try { a ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY); } catch { /* none */ } }
