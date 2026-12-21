"use client";

import { useEffect, useMemo, useRef } from "react";
import { t } from "@/i18n";
import { AppWindow, Ban, ImagePlus, Laptop, PanelTop, RotateCcw, Smartphone, Tablet, Trash2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { drawBackground, gradientPresets, meshPresets, patternPresets, solidSwatches } from "@/lib/shot/backgrounds";
import { defaultStyle, shadowPresets } from "@/lib/shot/defaults";
import { frameOptions } from "@/lib/shot/frames";
import type { Background, BackgroundKind, FrameKind, Shadow } from "@/lib/shot/types";
import { cn } from "@/lib/utils";
import { useEditor } from "./context";
import { ColorField, FieldRow, Section, Segmented, SliderField, SwitchField } from "./controls";

const kinds: { id: BackgroundKind; label: string }[] = [
  { id: "gradient", label: "Gradient" },
  { id: "mesh", label: "Mesh" },
  { id: "solid", label: "Solid" },
  { id: "pattern", label: "Pattern" },
  { id: "image", label: "Image" },
  { id: "transparent", label: "None" },
];

const frameIcons: Record<FrameKind, LucideIcon> = { none: Ban, browser: AppWindow, window: PanelTop, phone: Smartphone, tablet: Tablet, laptop: Laptop };

const base = defaultStyle.background;
const gradientThumbs = gradientPresets.map((g) => ({ preset: g, bg: { ...base, kind: "gradient" as const, gradient: { stops: g.stops, angle: g.angle } } }));
const meshThumbs = meshPresets.map((m) => ({ preset: m, bg: { ...base, kind: "mesh" as const, meshId: m.id } }));

/** A small live preview painted by the same code that paints the real background. */
function BackgroundThumb({ bg }: { bg: Background }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const W = 420;
    const H = 280;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground(ctx, bg, W, H, 0.55, null);
  }, [bg]);
  return <canvas ref={ref} width={96} height={64} className="block size-full" aria-hidden="true" />;
}

function ThumbButton({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "aspect-[3/2] overflow-hidden rounded-md border border-black/10 outline-offset-2 transition-transform hover:scale-[1.06] focus-visible:outline-2 focus-visible:outline-ring dark:border-white/15",
        active && "ring-2 ring-brand ring-offset-2 ring-offset-background",
      )}
    >
      {children}
    </button>
  );
}

function sameStops(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((c, i) => c.toLowerCase() === b[i].toLowerCase());
}

function BackgroundSection() {
  const { doc, patch, assets, labels, pickBackground, setBackgroundImage } = useEditor();
  const bg = doc.background;
  const patternThumbs = useMemo(
    () => patternPresets.map((p) => ({ preset: p, bg: { ...base, kind: "pattern" as const, pattern: { ...bg.pattern, id: p.id, scale: 100 } } })),
    [bg.pattern],
  );
  return (
    <Section title="Background">
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Background type">
        {kinds.map((k) => (
          <Button
            key={k.id}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={bg.kind === k.id}
            onClick={() => patch("background", { kind: k.id })}
            className={cn("h-auto min-h-7 px-1 py-1 text-xs leading-tight whitespace-normal", bg.kind === k.id && "border-brand/50 bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand")}
          >
            {k.label}
          </Button>
        ))}
      </div>

      {bg.kind === "gradient" ? (
        <>
          <div className="grid grid-cols-6 gap-1.5">
            {gradientThumbs.map(({ preset, bg: thumb }) => (
              <ThumbButton
                key={preset.id}
                label={`${preset.name} gradient`}
                active={sameStops(bg.gradient.stops, preset.stops)}
                onClick={() => patch("background", { gradient: { stops: [...preset.stops], angle: preset.angle } })}
              >
                <BackgroundThumb bg={thumb} />
              </ThumbButton>
            ))}
          </div>
          <SliderField
            label="Angle"
            value={bg.gradient.angle}
            min={0}
            max={360}
            step={5}
            suffix="°"
            onChange={(angle) => patch("background", { gradient: { ...bg.gradient, angle } }, "bg.angle")}
          />
          <FieldRow label="Colours">
            <div className="flex flex-wrap items-center gap-2">
              {bg.gradient.stops.map((stop, i) => (
                <input
                  key={i}
                  type="color"
                  aria-label={`Gradient colour ${i + 1}`}
                  value={stop}
                  onChange={(e) => {
                    const stops = bg.gradient.stops.map((s, j) => (j === i ? e.target.value : s));
                    patch("background", { gradient: { ...bg.gradient, stops } }, `bg.stop${i}`);
                  }}
                  className="color-well size-8 cursor-pointer rounded-md border bg-transparent p-0"
                />
              ))}
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => {
                  const stops = bg.gradient.stops.length > 2 ? bg.gradient.stops.slice(0, 2) : [...bg.gradient.stops, "#ffffff"];
                  patch("background", { gradient: { ...bg.gradient, stops } });
                }}
              >
                {bg.gradient.stops.length > 2 ? "Use 2 colours" : "Add a colour"}
              </Button>
            </div>
          </FieldRow>
        </>
      ) : null}

      {bg.kind === "mesh" ? (
        <div className="grid grid-cols-6 gap-1.5">
          {meshThumbs.map(({ preset, bg: thumb }) => (
            <ThumbButton key={preset.id} label={`${preset.name} mesh gradient`} active={bg.meshId === preset.id} onClick={() => patch("background", { meshId: preset.id })}>
              <BackgroundThumb bg={thumb} />
            </ThumbButton>
          ))}
        </div>
      ) : null}

      {bg.kind === "solid" ? (
        <ColorField label="Colour" value={bg.color} swatches={solidSwatches} onChange={(color) => patch("background", { color }, "bg.color")} />
      ) : null}

      {bg.kind === "pattern" ? (
        <>
          <div className="grid grid-cols-6 gap-1.5">
            {patternThumbs.map(({ preset, bg: thumb }) => (
              <ThumbButton
                key={preset.id}
                label={`${preset.name} pattern`}
                active={bg.pattern.id === preset.id}
                onClick={() => patch("background", { pattern: { ...bg.pattern, id: preset.id } })}
              >
                <BackgroundThumb bg={thumb} />
              </ThumbButton>
            ))}
          </div>
          <ColorField label="Base" value={bg.pattern.bg} onChange={(c) => patch("background", { pattern: { ...bg.pattern, bg: c } }, "bg.pbg")} />
          <ColorField label="Marks" value={bg.pattern.fg} onChange={(c) => patch("background", { pattern: { ...bg.pattern, fg: c } }, "bg.pfg")} />
          <SliderField
            label="Size"
            value={bg.pattern.scale}
            min={40}
            max={300}
            step={5}
            suffix="%"
            onChange={(scale) => patch("background", { pattern: { ...bg.pattern, scale } }, "bg.pscale")}
          />
        </>
      ) : null}

      {bg.kind === "image" ? (
        <>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={pickBackground} className="flex-1">
              <ImagePlus /> {assets.bgImage ? "Replace image" : "Choose an image"}
            </Button>
            {assets.bgImage ? (
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Remove background image" onClick={() => setBackgroundImage(null)}>
                <Trash2 />
              </Button>
            ) : null}
          </div>
          {assets.bgImage ? (
            <p className="truncate text-xs text-muted-foreground">
              <bdi translate="no">{labels.lang !== "en" && assets.bgImage.generatedLabel ? t(assets.bgImage.generatedLabel) : assets.bgImage.name}</bdi> · <bdi dir="ltr">{assets.bgImage.width} × {assets.bgImage.height}</bdi>
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">The image stays on your device. Until you add one, the solid colour is used.</p>
          )}
          <SliderField label="Blur" value={bg.imageBlur} min={0} max={60} onChange={(imageBlur) => patch("background", { imageBlur }, "bg.blur")} />
          <SliderField label="Dim" value={bg.imageDim} min={0} max={80} suffix="%" onChange={(imageDim) => patch("background", { imageDim }, "bg.dim")} />
        </>
      ) : null}

      {bg.kind === "transparent" ? (
        <p className="text-xs text-muted-foreground">
          No background is drawn. Export as PNG or WebP to keep the transparency; JPEG fills it with white.
        </p>
      ) : null}
    </Section>
  );
}

function FrameSection() {
  const { doc, patch, update } = useEditor();
  const frame = doc.frame;
  const option = frameOptions.find((f) => f.id === frame.kind) ?? frameOptions[0];
  return (
    <Section title="Frame">
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Frame">
        {frameOptions.map((f) => {
          const Icon = frameIcons[f.id];
          const active = frame.kind === f.id;
          return (
            <Button
              key={f.id}
              type="button"
              variant="outline"
              aria-pressed={active}
              onClick={() => {
                // A click on the frame already in use must not reset a radius the user has set.
                if (!active) update((d) => ({ ...d, frame: { ...d.frame, kind: f.id }, layout: { ...d.layout, radius: f.defaultRadius } }));
              }}
              className={cn("h-auto min-h-14 flex-col gap-1 px-1 py-1 text-xs leading-tight whitespace-normal", active && "border-brand/50 bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand")}
            >
              <Icon className="size-4" />
              {f.label}
            </Button>
          );
        })}
      </div>
      {option.themed ? (
        <FieldRow label="Colour">
          <Segmented
            label="Frame colour"
            value={frame.theme}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            onChange={(theme) => patch("frame", { theme })}
          />
        </FieldRow>
      ) : null}
      {frame.kind === "browser" ? (
        <FieldRow label="Address" htmlFor="frame-url">
          <Input id="frame-url" dir="ltr" value={frame.url} maxLength={120} spellCheck={false} className="h-8 text-xs" onChange={(e) => patch("frame", { url: e.target.value }, "frame.url")} />
        </FieldRow>
      ) : null}
      {frame.kind === "window" ? (
        <FieldRow label="Title" htmlFor="frame-title">
          <Input id="frame-title" dir="auto" value={frame.title} maxLength={80} className="h-8 text-xs" onChange={(e) => patch("frame", { title: e.target.value, autoTitle: false }, "frame.title")} />
        </FieldRow>
      ) : null}
    </Section>
  );
}

function LayoutSection() {
  const { doc, patch } = useEditor();
  const l = doc.layout;
  const moved = l.scale !== 100 || l.x !== 0 || l.y !== 0 || l.rotate !== 0 || l.tiltX !== 0 || l.tiltY !== 0;
  return (
    <>
      <Section title="Spacing and corners">
        <SliderField label="Padding" value={l.padding} min={0} max={25} step={0.5} suffix="%" onChange={(padding) => patch("layout", { padding }, "l.padding")} />
        <SliderField label="Inset" value={l.inset} min={0} max={80} onChange={(inset) => patch("layout", { inset }, "l.inset")} />
        {l.inset > 0 ? (
          <>
            <SwitchField label="Match the screenshot's edge colour" checked={l.insetColor === "auto"} onChange={(auto) => patch("layout", { insetColor: auto ? "auto" : "#ffffff" })} />
            {l.insetColor !== "auto" ? <ColorField label="Inset colour" value={l.insetColor} onChange={(insetColor) => patch("layout", { insetColor }, "l.insetColor")} /> : null}
          </>
        ) : null}
        <SliderField label="Radius" value={l.radius} min={0} max={80} onChange={(radius) => patch("layout", { radius }, "l.radius")} />
      </Section>
      <Section
        title="Size, position and 3D"
        action={
          moved ? (
            <Button type="button" size="xs" variant="ghost" onClick={() => patch("layout", { scale: 100, x: 0, y: 0, rotate: 0, tiltX: 0, tiltY: 0 })}>
              <RotateCcw /> Reset
            </Button>
          ) : null
        }
      >
        <SliderField label="Scale" value={l.scale} min={30} max={170} suffix="%" onChange={(scale) => patch("layout", { scale }, "l.scale")} />
        <SliderField label="Position X" value={l.x} min={-50} max={50} step={0.5} suffix="%" onChange={(x) => patch("layout", { x }, "l.x")} />
        <SliderField label="Position Y" value={l.y} min={-50} max={50} step={0.5} suffix="%" onChange={(y) => patch("layout", { y }, "l.y")} />
        <SliderField label="Rotation" value={l.rotate} min={-30} max={30} step={0.5} suffix="°" onChange={(rotate) => patch("layout", { rotate }, "l.rotate")} />
        <SliderField label="Tilt X" value={l.tiltX} min={-45} max={45} suffix="°" onChange={(tiltX) => patch("layout", { tiltX }, "l.tiltX")} />
        <SliderField label="Tilt Y" value={l.tiltY} min={-45} max={45} suffix="°" onChange={(tiltY) => patch("layout", { tiltY }, "l.tiltY")} />
        <SliderField label="Perspective" value={l.perspective} min={0} max={100} onChange={(perspective) => patch("layout", { perspective }, "l.perspective")} />
        <p className="text-xs text-muted-foreground">Tip: with the Select tool, drag the screenshot on the canvas to move it.</p>
      </Section>
    </>
  );
}

const shadowChoices: { id: Shadow["preset"]; label: string }[] = [...shadowPresets.map((p) => ({ id: p.id, label: p.label })), { id: "custom", label: "Custom" }];

function ShadowSection() {
  const { doc, patch } = useEditor();
  const sh = doc.shadow;
  return (
    <Section title="Shadow">
      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Shadow preset">
        {shadowChoices.map((p) => (
          <Button
            key={p.id}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={sh.preset === p.id}
            onClick={() => patch("shadow", { preset: p.id })}
            className={cn("h-auto min-h-7 px-1 py-1 text-xs leading-tight whitespace-normal", sh.preset === p.id && "border-brand/50 bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand")}
          >
            {p.label}
          </Button>
        ))}
      </div>
      {sh.preset !== "none" ? <ColorField label="Colour" value={sh.color} onChange={(color) => patch("shadow", { color }, "sh.color")} /> : null}
      {sh.preset === "custom" ? (
        <>
          <SliderField label="Opacity" value={sh.opacity} min={0} max={100} suffix="%" onChange={(opacity) => patch("shadow", { opacity }, "sh.opacity")} />
          <SliderField label="Blur" value={sh.blur} min={0} max={160} onChange={(blur) => patch("shadow", { blur }, "sh.blur")} />
          <SliderField label="Offset X" value={sh.x} min={-100} max={100} onChange={(x) => patch("shadow", { x }, "sh.x")} />
          <SliderField label="Offset Y" value={sh.y} min={-100} max={140} onChange={(y) => patch("shadow", { y }, "sh.y")} />
        </>
      ) : null}
    </Section>
  );
}

function BorderSection() {
  const { doc, patch } = useEditor();
  const b = doc.border;
  return (
    <Section title="Border">
      <SliderField label="Width" value={b.width} min={0} max={16} step={0.5} onChange={(width) => patch("border", { width }, "b.width")} />
      {b.width > 0 ? (
        <>
          <ColorField label="Colour" value={b.color} onChange={(color) => patch("border", { color }, "b.color")} />
          <SliderField label="Opacity" value={b.opacity} min={0} max={100} suffix="%" onChange={(opacity) => patch("border", { opacity }, "b.opacity")} />
        </>
      ) : null}
    </Section>
  );
}

export function DesignPanel() {
  return (
    <>
      <BackgroundSection />
      <FrameSection />
      <LayoutSection />
      <ShadowSection />
      <BorderSection />
    </>
  );
}
