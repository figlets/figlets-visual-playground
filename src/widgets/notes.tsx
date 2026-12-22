// A note: markdown text on the dashboard (what you're looking for, what the agent found, a caption).
import { MarkdownText } from "@figlets/lib1/dandi";
import type { WidgetDef, WidgetProps } from "./spec";

function Note({ params }: WidgetProps) {
  return params.text ? <div className="lab-note"><MarkdownText text={params.text} /></div> : <p className="lab-empty">Write the note in the widget's settings.</p>;
}

export const NOTE_WIDGETS: WidgetDef[] = [
  { type: "note", title: "Note", group: "Notes", needs: "dandiset", Component: Note, size: { w: 4, h: 4 },
    params: [{ key: "text", label: "Text (markdown)", kind: "text", default: "" }],
    describe: "Markdown text: a question to answer, what a panel shows, what to look for. Keep notes short." },
];
