"use client";

import { useState } from "react";
import { rtl } from "@/i18n";
import { AlignCenter, AlignLeft, AlignRight, Maximize } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CANVAS_MAX, CANVAS_MIN, canvasPresets, fonts } from "@/lib/shot/defaults";
import type { FontId, WatermarkPosition } from "@/lib/shot/types";
import { cn } from "@/lib/utils";
import { useEditor } from "./context";
import { ColorField, FieldRow, Section, Segmented, SliderField, SwitchField } from "./controls";

const ratioPresets = canvasPresets.filter((p) => p.group === "ratio");
const socialPresets = canvasPresets.filter((p) => p.group === "social");
const selected = "border-brand/50 bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand";
const textColors = ["#ffffff", "#f8fafc", "#111827", "#1e293b", "#3b0764", "#7c2d12"];

function SizeInput({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null) {
      const n = Number.parseInt(draft, 10);
      if (Number.isFinite(n)) onCommit(Math.min(CANVAS_MAX, Math.max(CANVAS_MIN, n)));
    }
    setDraft(null);
  };
  return (
    <Input
      aria-label={label}
      inputMode="numeric"
      value={draft ?? String(value)}
      className="tabular h-8 text-xs"
      onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
      }}
    />
  );
}

function SizeSection() {
  const { doc, patch, layout } = useEditor();
  const c = doc.canvas;
  return (
    <Section title="Canvas size" action={<span dir="ltr" className="tabular text-xs text-muted-foreground">{layout.W} × {layout.H} px</span>}>
      <div dir="ltr" className="grid grid-cols-6 gap-1.5" role="group" aria-label="Aspect ratio">
        {ratioPresets.map((p) => {
          const active = c.mode === "preset" && c.presetId === p.id;
          return (
            <Button
              key={p.id}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={active}
              title={`${p.width} × ${p.height}`}
              onClick={() => patch("canvas", { mode: "preset", presetId: p.id, width: p.width, height: p.height })}
              className={cn("px-0 text-xs", active && selected)}
            >
              {p.label}
            </Button>
          );
        })}
      </div>
      <FieldRow label="Made for">
        <Select
          dir={rtl() ? "rtl" : "ltr"}
          value={c.mode === "preset" && socialPresets.some((p) => p.id === c.presetId) ? c.presetId : ""}
          onValueChange={(id) => {
            const p = socialPresets.find((s) => s.id === id);
            if (p) patch("canvas", { mode: "preset", presetId: p.id, width: p.width, height: p.height });
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-full text-xs"
            aria-label="Social post and cover sizes"
            onKeyDown={(e) => {
              // Letters are tool shortcuts here; without this the closed list also picked a size by typeahead.
              if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
            }}
          >
            <SelectValue placeholder="Posts and covers…" />
          </SelectTrigger>
          <SelectContent>
            {socialPresets.map((p) => (
              <SelectItem key={p.id} value={p.id} className="text-xs">
                {p.label} · <bdi dir="ltr">{p.width} × {p.height}</bdi>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldRow>
      <FieldRow label="Custom">
        <div dir="ltr" className="flex items-center gap-1.5">
          <SizeInput label="Canvas width in pixels" value={c.mode === "fit" ? layout.W : c.width} onCommit={(width) => patch("canvas", { mode: "custom", presetId: "", width, height: c.mode === "fit" ? Math.min(CANVAS_MAX, layout.H) : c.height })} />
          <span className="text-xs text-muted-foreground">×</span>
          <SizeInput label="Canvas height in pixels" value={c.mode === "fit" ? layout.H : c.height} onCommit={(height) => patch("canvas", { mode: "custom", presetId: "", height, width: c.mode === "fit" ? Math.min(CANVAS_MAX, layout.W) : c.width })} />
        </div>
      </FieldRow>
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-pressed={c.mode === "fit"}
        onClick={() => patch("canvas", { mode: "fit", presetId: "" })}
        className={cn("w-full text-xs", c.mode === "fit" && selected)}
      >
        <Maximize /> Fit to image
      </Button>
      {c.mode === "fit" ? (
        <p className="text-xs text-muted-foreground">The canvas wraps the screenshot at its original resolution; padding decides how much background shows.</p>
      ) : null}
    </Section>
  );
}

function CaptionSection() {
  const { doc, patch } = useEditor();
  const c = doc.caption;
  return (
    <Section title="Caption">
      <SwitchField label="Show a title" checked={c.enabled} onChange={(enabled) => patch("caption", { enabled })} />
      {c.enabled ? (
        <>
          <Textarea
            dir="auto"
            aria-label="Title text"
            value={c.title}
            rows={2}
            maxLength={200}
            placeholder="Title"
            className="min-h-0 text-sm"
            onChange={(e) => patch("caption", { title: e.target.value, autoTitle: false }, "c.title")}
          />
          <Input
            aria-label="Subtitle text"
            dir="auto"
            value={c.subtitle}
            maxLength={200}
            placeholder="Subtitle (optional)"
            className="h-8 text-xs"
            onChange={(e) => patch("caption", { subtitle: e.target.value }, "c.subtitle")}
          />
          <FieldRow label="Place">
            <Segmented
              label="Caption position"
              value={c.position}
              options={[
                { value: "top", label: "Above" },
                { value: "bottom", label: "Below" },
              ]}
              onChange={(position) => patch("caption", { position })}
            />
          </FieldRow>
          <FieldRow label="Align">
            <Segmented
              label="Caption alignment"
              value={c.align}
              options={[
                { value: "left", label: <AlignLeft />, title: "Left" },
                { value: "center", label: <AlignCenter />, title: "Centre" },
                { value: "right", label: <AlignRight />, title: "Right" },
              ]}
              onChange={(align) => patch("caption", { align })}
            />
          </FieldRow>
          <FieldRow label="Font">
            <Segmented label="Caption font" value={c.font} options={fonts.map((f) => ({ value: f.id as FontId, label: f.label }))} onChange={(font) => patch("caption", { font })} />
          </FieldRow>
          <SliderField label="Size" value={c.size} min={20} max={120} onChange={(size) => patch("caption", { size }, "c.size")} />
          <ColorField label="Colour" value={c.color} swatches={textColors} onChange={(color) => patch("caption", { color }, "c.color")} />
        </>
      ) : null}
    </Section>
  );
}

const corners: { id: WatermarkPosition; label: string }[] = [
  { id: "tl", label: "Top left" },
  { id: "tc", label: "Top centre" },
  { id: "tr", label: "Top right" },
  { id: "bl", label: "Bottom left" },
  { id: "bc", label: "Bottom centre" },
  { id: "br", label: "Bottom right" },
];

function WatermarkSection() {
  const { doc, patch } = useEditor();
  const w = doc.watermark;
  return (
    <Section title="Watermark">
      <SwitchField label="Show a small watermark" checked={w.enabled} onChange={(enabled) => patch("watermark", { enabled })} />
      {w.enabled ? (
        <>
          <Input
            aria-label="Watermark text"
            value={w.text}
            maxLength={80}
            placeholder="Made with ShotFrame"
            className="h-8 text-xs"
            dir="auto"
            onChange={(e) => patch("watermark", { text: e.target.value, autoText: false }, "w.text")}
          />
          <FieldRow label="Corner">
            <div dir="ltr" className="grid w-24 grid-cols-3 gap-1" role="group" aria-label="Watermark position">
              {corners.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.label}
                  aria-label={p.label}
                  aria-pressed={w.position === p.id}
                  onClick={() => patch("watermark", { position: p.id })}
                  className={cn(
                    "h-5 rounded-sm border outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                    w.position === p.id && "border-brand bg-brand hover:bg-brand",
                  )}
                />
              ))}
            </div>
          </FieldRow>
          <SliderField label="Size" value={w.size} min={10} max={40} onChange={(size) => patch("watermark", { size }, "w.size")} />
          <SliderField label="Opacity" value={w.opacity} min={10} max={100} suffix="%" onChange={(opacity) => patch("watermark", { opacity }, "w.opacity")} />
          <ColorField label="Colour" value={w.color} swatches={textColors} onChange={(color) => patch("watermark", { color }, "w.color")} />
        </>
      ) : null}
    </Section>
  );
}

export function CanvasPanel() {
  return (
    <>
      <SizeSection />
      <CaptionSection />
      <WatermarkSection />
    </>
  );
}
