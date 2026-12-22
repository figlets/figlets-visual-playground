# figlets lab

A calm playground for building dashboards from DANDI data with figlets widgets. Pick a dataset, get a board that's already laid out from what's inside, then drag widgets around, resize them, and ask an agent for other layouts. Save as many boards as you like and share any of them as a link.

## How it differs from Figlets Studio

| | Figlets Studio | figlets lab |
|---|---|---|
| A dashboard is | React code the agent writes | a small JSON spec over a widget registry |
| Time to first board | install + build in a WebContainer | instant, no build |
| Without an AI | starter template only | ready-made boards built from the data (Overview, Files, Session, On the clock) |
| Arranging | ask the agent to edit code | drag, drop and resize on a 12-column grid, undo with Cmd/Ctrl+Z |
| The agent | one design at a time | several boards side by side; try one on your board, keep it or go back |
| Agent mistakes | build errors | every widget is checked (types, required params, real paths); problems go back to the model to fix |
| Time widgets | per panel | one shared clock: every timeline and signal follows the same playhead |
| Saving and sharing | IndexedDB + figpack | localStorage, a share link (`#d=…`, the whole board compressed in the URL), JSON export/import |

The agent's data tools (search, dandiset info, file lists, NWB tree and reads) are Studio's own `dandi.ts`, so it explores the data the same way.

## Run

```bash
npm install
npm run dev        # http://localhost:5339
npm run build      # static site in dist/, works from any path
```

Uses `@figlets/lib1` 0.5.0 (the redesigned widgets from figlets-ui-experiments), bundled in `vendor/` so it installs on its own.

## The agent

Click **Agent off** in the top bar and paste either:

- an **OpenRouter** key (model left empty = the newest Claude Sonnet on OpenRouter), or
- an **Anthropic** key (default `claude-sonnet-5-5`; calls the API straight from the browser).

The key stays in this browser's localStorage and is only sent to the provider you chose. The agent looks around the dandiset and the file you're on, finds what has times (trials, signals, events), then calls `propose_variants`. Each board is validated before you see it.

## Using it

- **New board**: search any dandiset or open one of the examples.
- **Arrange / View**: Arrange shows the widget library and lets you drag panels by their header and resize from the corner. View is the clean board.
- Click an NWB file in a Files widget to make it the board's session; click a node in a Structure widget to make it the board's object. Widgets that need a file or object follow along.
- Keys: Delete removes the selected widget, Cmd/Ctrl+Z undoes, Esc deselects.
- **Dashboards** menu: switch, duplicate, export, import, delete.

## Adding a widget

1. Write a component taking `WidgetProps` in `src/widgets/` (any lib1 component works).
2. Add a `WidgetDef` to that file's export: `type`, `title`, `group`, `needs` (`dandiset` | `file` | `object`), `params`, default `size`, a one-line `describe` (the agent reads it).
3. It's in the library, the inspector and the agent's catalog. Nothing else to change.

## Layout

```
src/lib/       types, grid packing, storage and share links, data discovery, ready-made layouts, examples
src/widgets/   widget specs and components (dandiset, file, time, notes) + registry
src/agent/     providers, the agent loop and tools, DANDI exploration (from Studio)
src/ui/        App, Canvas (drag/resize grid), Panel, Library, Inspector, AgentPanel, ContextBar, StartSheet, Settings
```
