"use client";

import { useEffect, useRef } from "react";
import { t } from "@/i18n";
import { ArrowDownToLine, ArrowUpToLine, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { annotationLabel, moveAnnotation } from "@/lib/shot/annotations";
import { annotationColors, newId } from "@/lib/shot/defaults";
import { cn } from "@/lib/utils";
import { useEditor } from "./context";
import { ColorField, FieldRow, Section, SliderField, SwitchField } from "./controls";
import { tools } from "./tools";

/** The last "focus the text field" request that was honoured, so remounting does not repeat it. */
let handledTextFocus = 0;

function SelectedSection() {
  const { selected, updateAnnotation, deleteAnnotation, update, select, textFocus } = useEditor();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const isText = selected?.type === "text";

  useEffect(() => {
    if (!isText || textFocus === handledTextFocus) return;
    handledTextFocus = textFocus;
    textRef.current?.focus();
    textRef.current?.select();
  }, [textFocus, isText]);

  if (!selected) {
    return (
      <Section title="Selected annotation">
        <p className="text-sm text-muted-foreground">
          Pick a tool above the preview, then drag on the screenshot. Click an annotation to select it; drag to move it, drag a handle to resize it.
        </p>
      </Section>
    );
  }
  const a = selected;
  const tag = (field: string) => `ann:${a.id}:${field}`;
  const reorder = (toFront: boolean) =>
    update((d) => {
      const rest = d.annotations.filter((x) => x.id !== a.id);
      return { ...d, annotations: toFront ? [...rest, a] : [a, ...rest] };
    });
  const duplicate = () => {
    const copy = { ...moveAnnotation(a, 0.03, 0.03), id: newId() };
    update((d) => ({ ...d, annotations: [...d.annotations, copy] }));
    select(copy.id);
  };

  return (
    <Section title={<span translate="no" className="normal-case [overflow-wrap:anywhere]">{annotationLabel(a)}</span>}>
      {a.type === "text" ? (
        <Textarea
          ref={textRef}
          aria-label="Label text"
          dir="auto"
          value={a.text}
          rows={2}
          maxLength={300}
          className="min-h-0 text-sm"
          onChange={(e) => updateAnnotation(a.id, { text: e.target.value, autoText: false }, tag("text"))}
        />
      ) : null}
      {a.type !== "blur" && a.type !== "pixelate" ? (
        <ColorField label="Colour" value={a.color} swatches={annotationColors} onChange={(color) => updateAnnotation(a.id, { color }, tag("color"))} />
      ) : null}
      {a.type === "arrow" || a.type === "rect" || a.type === "ellipse" ? (
        <SliderField label="Thickness" value={a.width} min={1} max={24} onChange={(width) => updateAnnotation(a.id, { width }, tag("width"))} />
      ) : null}
      {a.type === "rect" || a.type === "ellipse" ? (
        <SwitchField label="Tinted fill" checked={a.fill} onChange={(fill) => updateAnnotation(a.id, { fill })} />
      ) : null}
      {a.type === "text" ? (
        <>
          <SliderField label="Size" value={a.size} min={10} max={140} onChange={(size) => updateAnnotation(a.id, { size }, tag("size"))} />
          <SwitchField label="Filled background" checked={a.bg} onChange={(bg) => updateAnnotation(a.id, { bg })} />
        </>
      ) : null}
      {a.type === "step" ? (
        <>
          <FieldRow label="Number" htmlFor="step-number">
            <Input
              id="step-number"
              type="number"
              min={0}
              max={999}
              value={a.n}
              className="tabular h-8 w-24 text-xs"
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                if (Number.isFinite(n)) updateAnnotation(a.id, { n: Math.max(0, Math.min(999, n)) }, tag("n"));
              }}
            />
          </FieldRow>
          <SliderField label="Size" value={a.size} min={18} max={140} onChange={(size) => updateAnnotation(a.id, { size }, tag("size"))} />
        </>
      ) : null}
      {a.type === "blur" ? (
        <SliderField label="Strength" value={a.strength} min={4} max={48} onChange={(strength) => updateAnnotation(a.id, { strength }, tag("strength"))} />
      ) : null}
      {a.type === "pixelate" ? (
        <SliderField label="Block size" value={a.strength} min={6} max={48} onChange={(strength) => updateAnnotation(a.id, { strength }, tag("strength"))} />
      ) : null}
      {a.type === "blur" || a.type === "pixelate" ? (
        <p className="text-xs text-muted-foreground">
          The hidden pixels are replaced in the exported image, not covered by a layer.{" "}
          {a.type === "blur" ? "For passwords and keys, pixelate with a large block is harder to reverse than blur." : "Use a block size large enough that nothing is legible."}
        </p>
      ) : null}
      <div className="grid grid-cols-4 gap-1.5 pt-1">
        <Button type="button" size="sm" variant="outline" onClick={duplicate} title="Duplicate (Ctrl+D)">
          <Copy /> <span className="sr-only">Duplicate</span>
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => reorder(true)} title="Bring to front">
          <ArrowUpToLine /> <span className="sr-only">Bring to front</span>
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => reorder(false)} title="Send to back">
          <ArrowDownToLine /> <span className="sr-only">Send to back</span>
        </Button>
        <Button type="button" size="sm" variant="destructive" onClick={() => deleteAnnotation(a.id)} title="Delete (Del)">
          <Trash2 /> <span className="sr-only">Delete</span>
        </Button>
      </div>
    </Section>
  );
}

export function AnnotatePanel() {
  const { doc, selectedId, select, deleteAnnotation, annColor, setAnnColor, update, tool, setTool } = useEditor();
  const list = [...doc.annotations].reverse();
  return (
    <>
      <Section title="Tools">
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Annotation tools">
          {tools.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={tool === t.id}
              title={t.label}
              onClick={() => setTool(t.id)}
              className={cn("h-auto min-h-7 justify-start gap-1.5 px-2 py-1 text-xs", tool === t.id && "border-brand/50 bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand")}
            >
              <t.icon className="size-3.5" />
              <span className="min-w-0 text-start leading-tight whitespace-normal [overflow-wrap:anywhere]">{t.label.split(" ")[0]}</span>
            </Button>
          ))}
        </div>
        <ColorField label="New colour" value={annColor} swatches={annotationColors} onChange={setAnnColor} />
      </Section>
      <SelectedSection />
      <Section
        title={<span translate="no">{t("Annotations")} ({doc.annotations.length})</span>}
        action={
          doc.annotations.length > 0 ? (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => {
                update((d) => ({ ...d, annotations: [] }));
                select(null);
              }}
            >
              Clear all
            </Button>
          ) : null
        }
      >
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing yet. Arrows, shapes, labels, steps, highlights and hidden regions will be listed here.</p>
        ) : (
          <ul className="space-y-1">
            {list.map((a) => {
              const Icon = tools.find((t) => t.id === a.type)?.icon;
              return (
                <li key={a.id} className={cn("flex items-center gap-1 rounded-md border pe-1", selectedId === a.id && "border-brand/50 bg-brand-soft")}>
                  <button
                    type="button"
                    aria-pressed={selectedId === a.id}
                    onClick={() => select(a.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-start text-[13px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {Icon ? <Icon className="size-3.5 shrink-0 text-muted-foreground" /> : null}
                    <span className="truncate" translate="no">{annotationLabel(a)}</span>
                  </button>
                  <Button type="button" size="icon-xs" variant="ghost" translate="no" aria-label={t("Delete {label}", { label: annotationLabel(a) })} onClick={() => deleteAnnotation(a.id)}>
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
