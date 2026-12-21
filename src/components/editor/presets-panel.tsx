"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { t } from "@/i18n";
import { localizedDoc } from "@/lib/shot/text";
import { Message } from "./message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applyStyle, defaultDoc, defaultStyle, newId, styleOf } from "@/lib/shot/defaults";
import { computeLayout } from "@/lib/shot/geometry";
import { builtInPresets, loadUserPresets } from "@/lib/shot/presets";
import { renderScene } from "@/lib/shot/render";
import type { ShotImage, StylePreset } from "@/lib/shot/types";
import { cn } from "@/lib/utils";
import { useEditor } from "./context";
import { Section } from "./controls";

/** A miniature of the current screenshot in the preset's style, drawn by the real renderer. */
function PresetThumb({ preset, image }: { preset: StylePreset; image: ShotImage | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { labels } = useEditor();
  const doc = useMemo(() => localizedDoc(applyStyle(defaultDoc(), preset.style, preset.builtIn), labels), [preset, labels]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const assets = { image, bgImage: null };
    const layout = computeLayout(doc, image);
    renderScene(canvas, doc, assets, 260 / Math.max(layout.W, layout.H));
  }, [doc, image]);
  return (
    <span className={cn("flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md border", preset.style.background.kind === "transparent" ? "bg-checker" : "bg-muted")}>
      <canvas ref={ref} className="max-h-full max-w-full" aria-hidden="true" />
    </span>
  );
}

function PresetCard({ preset, image, onApply, onDelete }: { preset: StylePreset; image: ShotImage | null; onApply: () => void; onDelete?: () => void }) {
  return (
    <div className="group relative">
      <button
        type="button"
        onClick={onApply}
        className="block w-full space-y-1 rounded-lg p-1 text-start outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <PresetThumb preset={preset} image={image} />
        <span translate="no" dir="auto" className="block truncate px-0.5 text-xs font-medium">{preset.builtIn ? t(preset.name) : preset.name}</span>
      </button>
      {onDelete ? (
        <Button type="button" size="icon-xs" variant="secondary" translate="no" aria-label={t("Delete preset {name}", { name: preset.name })} onClick={onDelete} className="absolute top-2 end-2 shadow-sm">
          <Trash2 />
        </Button>
      ) : null}
    </div>
  );
}

export function PresetsPanel() {
  const { doc, assets, update, userPresets, setUserPresets } = useEditor();
  const [name, setName] = useState("");
  // Styles another tab has saved since this one loaded its list: without them, saving here erased them.
  const othersSaved = () => loadUserPresets().filter((p) => !userPresets.some((u) => u.id === p.id));
  const apply = (preset: StylePreset) => {
    update((d) => applyStyle(d, preset.style, preset.builtIn));
    toast.success(preset.builtIn
      ? <Message text={`Applied “${preset.name}”`} />
      : <Message text="Applied “{name}”" values={{ name: preset.name }} />);
  };
  const save = () => {
    const label = name.trim() || `${t("My style")} ${userPresets.length + 1}`;
    const saved = setUserPresets([...othersSaved(), ...userPresets, { id: newId(), name: label.slice(0, 40), style: styleOf(doc) }]);
    setName("");
    if (saved) toast.success(<Message text="Saved “{name}” on this device" values={{ name: label }} />);
  };
  return (
    <>
      <Section title="Save the current style">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Input aria-label="Preset name" dir="auto" value={name} maxLength={40} placeholder="Name this style" className="h-8 text-xs" onChange={(e) => setName(e.target.value)} />
          <Button type="submit" size="sm">
            <Save /> Save
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">
          Presets keep the canvas size, background, frame, spacing, 3D, shadow, border and text styling. They are stored in this browser only.
          {doc.background.kind === "image" ? " A background image is not stored with a preset." : ""}
        </p>
      </Section>
      {userPresets.length > 0 ? (
        <Section title="Your presets">
          <div className="grid grid-cols-2 gap-1">
            {userPresets.map((p) => (
              <PresetCard
                key={p.id}
                preset={p}
                image={assets.image}
                onApply={() => apply(p)}
                onDelete={() => {
                  const saved = setUserPresets([...othersSaved(), ...userPresets].filter((x) => x.id !== p.id));
                  if (saved) toast(<Message text="Deleted “{name}”" values={{ name: p.name }} />);
                }}
              />
            ))}
          </div>
        </Section>
      ) : null}
      <Section
        title="Built-in styles"
        action={
          <Button type="button" size="xs" variant="ghost" onClick={() => update((d) => applyStyle(d, defaultStyle))}>
            <RotateCcw /> Reset style
          </Button>
        }
      >
        <div className="grid grid-cols-2 gap-1">
          {builtInPresets.map((p) => (
            <PresetCard key={p.id} preset={p} image={assets.image} onApply={() => apply(p)} />
          ))}
        </div>
      </Section>
    </>
  );
}
