"use client";
import { ArrowDownToLine, ArrowUpToLine, Check as Tick, Copy, Scan, SquareDashed, Trash2 } from "lucide-react";
import { type ComponentType, type FormEvent, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { annotationLabel } from "@/lib/shot/annotations";
import { annotationColors, newId, styleOf } from "@/lib/shot/defaults";
import { cropPixels, WHOLE } from "@/lib/shot/crop";
import { findTrim } from "@/lib/shot/image";
import { loadUserPresets, MOST_LOOKS } from "@/lib/shot/presets";
import type { Annotation, Rect } from "@/lib/shot/types";
import { useLocale } from "@/use-locale";
import { Check, Colour, NumberField, Range, Words } from "./controls";
import { LEAST } from "./crop-table";
import { focusSoon, useDesk } from "./desk";
import { NextColour } from "./sections-bench";
import { toolOf } from "./tools";
import { useChosenMark } from "./use-marks";

/** The settings of one mark. */
function MarkSettings({ mark, fresh }: { mark: Annotation; /** Its words wait to be replaced. */ fresh: boolean }) {
  const { change } = useChosenMark();
  const colour = <Colour label="Colour" value={mark.color} swatches={annotationColors} onChange={(color) => change((one) => ({ ...one, color }), "colour")} />;
  const thickness = (width: number) => <Range label="Thickness" value={width} min={1} max={24} onChange={(next) => change((one) => ("width" in one ? { ...one, width: next } : one), "width")} />;
  const size = (value: number, min: number, max: number) => <Range label="Size" value={value} min={min} max={max} onChange={(next) => change((one) => ("size" in one ? { ...one, size: next } : one), "size")} />;
  const strength = (label: string, value: number, min: number, max: number, unit?: string) => <Range label={label} value={value} min={min} max={max} unit={unit} onChange={(next) => change((one) => ("strength" in one ? { ...one, strength: next } : one), "strength")} />;
  switch (mark.type) {
    case "arrow":
      return (
        <>
          {colour}
          {thickness(mark.width)}
        </>
      );
    case "rect":
    case "ellipse":
      return (
        <>
          {colour}
          {thickness(mark.width)}
          <Check label="Tinted fill" checked={mark.fill} onChange={(fill) => change((one) => ("fill" in one ? { ...one, fill } : one))} />
        </>
      );
    case "text":
      return (
        <>
          <Words label="Label text" value={mark.text} limit={300} rows={2} eager={fresh} onChange={(text) => change((one) => (one.type === "text" ? { ...one, text, autoText: false } : one), "text")} />
          {colour}
          {size(mark.size, 10, 240)}
          <Check label="Filled background" checked={mark.bg} onChange={(bg) => change((one) => (one.type === "text" ? { ...one, bg } : one))} />
        </>
      );
    case "step":
      return (
        <>
          <div className="range range-only">
            <span aria-hidden="true">Number</span>
            <NumberField label="Number" value={mark.n} min={0} max={999} whole onChange={(n) => change((one) => (one.type === "step" ? { ...one, n } : one), "number")} />
          </div>
          {colour}
          {size(mark.size, 18, 240)}
        </>
      );
    case "magnifier":
      return (
        <>
          <Range label="Enlargement" value={mark.zoom} min={1.5} max={6} step={0.5} unit="×" onChange={(zoom) => change((one) => (one.type === "magnifier" ? { ...one, zoom } : one), "zoom")} />
          {size(mark.size, 60, 800)}
          {colour}
          <p className="quiet">The small handle is the spot that the lens looks at. Drag it on its own.</p>
        </>
      );
    case "spotlight":
      return (
        <>
          {strength("Darkness", mark.strength, 10, 95, "%")}
          <Check label="Round" checked={mark.round} onChange={(round) => change((one) => (one.type === "spotlight" ? { ...one, round } : one))} />
          <p className="quiet">Several spotlights share one darkness: each keeps its own area bright.</p>
        </>
      );
    case "blur":
    case "pixelate":
      return (
        <>
          {mark.type === "blur" ? strength("Strength", mark.strength, 4, 48) : strength("Block size", mark.strength, 6, 48)}
          <p>Blurred or pixelated text can still be readable.</p>
          <button type="button" className="text-button" onClick={() => change((one) => (one.type === "blur" || one.type === "pixelate" ? { ...one, type: "cover", color: "#14153a" } : one))}>
            Cover it with one colour instead
          </button>
        </>
      );
    case "cover":
      return (
        <>
          {colour}
          <p className="quiet">The exported file holds this colour and nothing of what was below it.</p>
        </>
      );
    case "highlight":
      return colour;
  }
}

function MarkSlip() {
  const { selected, fresh } = useDesk();
  const { duplicate, order, remove } = useChosenMark();
  if (!selected) return null;
  const deeds = [
    { name: "Duplicate", Icon: Copy, run: duplicate },
    { name: "Bring to front", Icon: ArrowUpToLine, run: () => order("front") },
    { name: "Send to back", Icon: ArrowDownToLine, run: () => order("back") },
    { name: "Delete", Icon: Trash2, run: remove },
  ];
  return (
    <>
      {/* A label that is to be written anew takes the keyboard when it appears. */}
      <MarkSettings key={fresh === selected.id ? "fresh" : "calm"} mark={selected} fresh={fresh === selected.id} />
      <div className="mark-deeds">
        {deeds.map(({ name, Icon, run }) => (
          <button key={name} type="button" className="icon-button" aria-label={name} title={name} onClick={run}>
            <Icon size={20} aria-hidden="true" />
          </button>
        ))}
      </div>
    </>
  );
}

/** What the tool in hand does, and the colour it draws with. */
function ToolSlip() {
  const { tool, pickTool } = useDesk();
  if (tool === "select") return null;
  const colourful = ["arrow", "rect", "ellipse", "text", "step", "magnifier"].includes(tool);
  return (
    <>
      <p>{toolOf(tool).how}</p>
      <p className="by-key">Enter puts one in the middle.</p>
      {colourful ? <NextColour /> : null}
      <button type="button" className="text-button" onClick={() => pickTool("select")}>
        Put the tool away
      </button>
    </>
  );
}

function CropSlip() {
  const { whole, cropping, setCropping, applyCrop } = useDesk();
  if (!whole || !cropping) return null;
  const px = cropPixels(whole, cropping);
  const least = { w: Math.min(LEAST, whole.width), h: Math.min(LEAST, whole.height) };
  const cut = (change: Partial<Rect>) => {
    const w = Math.max(least.w, change.w ?? px.w);
    const h = Math.max(least.h, change.h ?? px.h);
    const x = Math.min(change.x ?? px.x, whole.width - w);
    const y = Math.min(change.y ?? px.y, whole.height - h);
    // Growing at the edge pushes the area back into the picture.
    setCropping({ x: Math.max(0, x) / whole.width, y: Math.max(0, y) / whole.height, w: w / whole.width, h: h / whole.height });
  };
  const field = (label: string, value: number, min: number, max: number, change: (value: number) => void) => (
    <span className="pair-field">
      <span aria-hidden="true">{label}</span>
      <NumberField label={label} value={value} min={min} max={max} whole unit="px" onChange={change} />
    </span>
  );
  const trim = () => {
    const inner = findTrim(whole);
    if (inner) setCropping(inner);
    else toast.info("There is no plain border around this screenshot.");
  };
  return (
    <>
      <div className="pair">
        {field("Width", px.w, least.w, whole.width, (w) => cut({ w }))}
        {field("Height", px.h, least.h, whole.height, (h) => cut({ h }))}
        {field("From the left", px.x, 0, whole.width - least.w, (x) => cut({ x }))}
        {field("From the top", px.y, 0, whole.height - least.h, (y) => cut({ y }))}
      </div>
      <div className="deeds">
        <button type="button" onClick={trim}>
          <Scan size={18} aria-hidden="true" />
          <span>Trim plain borders</span>
        </button>
        <button type="button" onClick={() => setCropping(WHOLE)}>
          <SquareDashed size={18} aria-hidden="true" />
          <span>Whole screenshot</span>
        </button>
      </div>
      <p className="quiet">The rest is only put aside. You can crop again at any time, and marks stay on their spot.</p>
      <div className="slip-end">
        <button type="button" className="btn" onClick={() => setCropping(null)}>
          Cancel
        </button>
        <button type="button" className="btn btn-main" onClick={applyCrop}>
          <Tick size={18} aria-hidden="true" />
          <span>Crop</span>
        </button>
      </div>
    </>
  );
}

/** Gives the look a name and keeps it in this browser. */
function KeepSlip() {
  const { look, keepLooks, setKeeping } = useDesk();
  const [name, setName] = useState("");
  const leave = () => {
    setKeeping(false);
    focusSoon(".item-keep");
  };
  const keep = (event: FormEvent) => {
    event.preventDefault();
    const title = name.trim() || t("My look");
    // Another tab may have saved one in the meantime.
    if (!keepLooks([...loadUserPresets(), { id: newId(), name: title, style: styleOf(look) }].slice(-MOST_LOOKS))) return;
    toast.success(t("Saved “{name}” on this device", { name: title }));
    leave();
  };
  return (
    <form className="keep" onSubmit={keep}>
      <p>The backdrop, the frame, the shadow and the canvas become a look of your own. It then stands on the shelf, for any screenshot.</p>
      <Words label="Name of your own look" value={name} limit={40} eager placeholder="My look" onChange={setName} />
      <div className="slip-end">
        <button type="button" className="btn" onClick={leave}>
          Cancel
        </button>
        <button type="submit" className="btn btn-main">
          <Tick size={18} aria-hidden="true" />
          <span>Save</span>
        </button>
      </div>
    </form>
  );
}

type Slip = { title: string; own: boolean; id: string; Body: ComponentType; close: () => void };

/** The slip about what the visitor has in hand, or null when that is nothing. */
export function useSlip(): Slip | null {
  useLocale();
  const { cropping, setCropping, selected, select, tool, pickTool, keeping, setKeeping } = useDesk();
  if (cropping) return { title: "Crop", own: false, id: "crop", Body: CropSlip, close: () => setCropping(null) };
  if (selected) return { title: annotationLabel(selected), own: true, id: selected.id, Body: MarkSlip, close: () => select(null) };
  if (tool !== "select") return { title: toolOf(tool).name, own: false, id: tool, Body: ToolSlip, close: () => pickTool("select") };
  if (keeping) return { title: "Save this look", own: false, id: "keep", Body: KeepSlip, close: () => setKeeping(false) };
  return null;
}
