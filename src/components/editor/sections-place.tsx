"use client";
import { ArrowLeftRight, RotateCcw } from "lucide-react";
import { type CSSProperties, type ReactNode, useDeferredValue, useMemo } from "react";
import { Scene } from "@/components/picture/scene";
import { t } from "@/i18n";
import { CANVAS_MAX, CANVAS_MIN, canvasPresets, defaultStyle } from "@/lib/shot/defaults";
import { computeLayout } from "@/lib/shot/geometry";
import type { CanvasSettings, LayoutSettings } from "@/lib/shot/types";
import { NumberField, Range } from "./controls";
import { useDesk } from "./desk";
import { Item, printOf, Row } from "./prints";
import { Inset } from "./sections-look";
import { shareText } from "./stage-note";

/* Margin and corners */

const margins = [
  { name: "None", padding: 0 },
  { name: "Narrow", padding: 4 },
  { name: "Normal", padding: 8 },
  { name: "Wide", padding: 13 },
  { name: "Very wide", padding: 20 },
];
const corners = [
  { name: "Square corners", radius: 0 },
  { name: "Soft corners", radius: 12 },
  { name: "Round corners", radius: 28 },
  { name: "Very round corners", radius: 56 },
];

export function SpacingShelf() {
  const { look, small, dress } = useDesk();
  const shown = useDeferredValue(look);
  const docs = useMemo(() => {
    const plain = { ...shown.layout, x: 0, y: 0, rotate: 0, tiltX: 0, tiltY: 0, scale: 100 };
    return {
      margins: margins.map(({ padding }) => printOf(shown, { layout: { ...plain, padding } })),
      corners: corners.map(({ radius }) => printOf(shown, { layout: { ...plain, radius } })),
    };
  }, [shown]);
  return (
    <>
      <Row name="Margin">
        {margins.map(({ name, padding }, i) => (
          <Item key={padding} row="margin" name={name} checked={look.layout.padding === padding} onPick={() => dress("layout", { padding })}>
            <Scene doc={docs.margins[i]} assets={small} />
          </Item>
        ))}
      </Row>
      <Row name="Corners">
        {corners.map(({ name, radius }, i) => (
          <Item key={radius} row="corners" name={name} checked={look.layout.radius === radius} onPick={() => dress("layout", { radius })}>
            <Scene doc={docs.corners[i]} assets={small} />
          </Item>
        ))}
      </Row>
    </>
  );
}

export function SpacingDetails() {
  const { look, dress } = useDesk();
  const { padding, radius } = look.layout;
  return (
    <>
      <Range label="Margin" value={padding} min={0} max={25} step={0.5} unit="%" onChange={(next) => dress("layout", { padding: next }, "margin")} />
      <Range label="Corner radius" value={radius} min={0} max={80} onChange={(next) => dress("layout", { radius: next }, "radius")} />
      <Inset />
    </>
  );
}

/* Where and how it hangs */

type Hanging = Pick<LayoutSettings, "scale" | "x" | "y" | "rotate" | "tiltX" | "tiltY" | "perspective">;
const { scale, x, y, rotate, tiltX, tiltY, perspective } = defaultStyle.layout;
const straight: Hanging = { scale, x, y, rotate, tiltX, tiltY, perspective };
const hangings: { name: string; how: Hanging }[] = [
  { name: "Straight", how: straight },
  { name: "Crooked", how: { ...straight, rotate: -4, scale: 94 } },
  { name: "Turned left", how: { ...straight, tiltY: 24, tiltX: 6, scale: 94 } },
  { name: "Turned right", how: { ...straight, tiltY: -24, tiltX: 6, scale: 94 } },
  { name: "Lying back", how: { ...straight, tiltX: 34, scale: 104, y: -2, perspective: 60 } },
  { name: "Flying", how: { ...straight, tiltX: 26, tiltY: -18, rotate: 14, scale: 92, perspective: 55 } },
  { name: "Close up", how: { ...straight, scale: 150, y: 24 } },
  { name: "Over the edge", how: { ...straight, scale: 122, x: 17, y: 18 } },
];
const hangsLike = (layout: LayoutSettings, how: Hanging) => (Object.keys(how) as (keyof Hanging)[]).every((key) => layout[key] === how[key]);

export const hangingName = (layout: LayoutSettings): string => hangings.find(({ how }) => hangsLike(layout, how))?.name ?? "Custom";

export function HangShelf() {
  const { look, small, dress } = useDesk();
  const shown = useDeferredValue(look);
  const docs = useMemo(() => hangings.map(({ how }) => printOf(shown, { layout: { ...shown.layout, ...how } })), [shown]);
  return (
    <Row name="Position">
      {hangings.map(({ name, how }, i) => (
        <Item key={name} row="hanging" name={name} checked={hangsLike(look.layout, how)} onPick={() => dress("layout", how)}>
          <Scene doc={docs[i]} assets={small} />
        </Item>
      ))}
    </Row>
  );
}

export function HangDetails() {
  const { look, dress } = useDesk();
  const { layout } = look;
  const range = (key: keyof Hanging, label: string, min: number, max: number, step: number, unit: string) => (
    <Range label={label} value={layout[key]} min={min} max={max} step={step} unit={unit} onChange={(value) => dress("layout", { [key]: value }, key)} />
  );
  return (
    <>
      <p>Drag the picture to move it. Pull a corner to change its size, or the nail above it to turn it.</p>
      {range("scale", "Scale", 30, 170, 1, "%")}
      {range("x", "Position X", -50, 50, 0.5, "%")}
      {range("y", "Position Y", -50, 50, 0.5, "%")}
      {range("rotate", "Rotation", -30, 30, 0.5, "°")}
      {range("tiltX", "Tilt X", -45, 45, 1, "°")}
      {range("tiltY", "Tilt Y", -45, 45, 1, "°")}
      {range("perspective", "Perspective", 0, 100, 1, "%")}
      {hangsLike(layout, straight) ? null : (
        <button type="button" className="text-button" onClick={() => dress("layout", straight)}>
          <RotateCcw size={16} aria-hidden="true" />
          <span>Hang it straight</span>
        </button>
      )}
    </>
  );
}

/* Canvas */

const groups = [
  { id: "ratio", name: "Aspect ratio" },
  { id: "social", name: "Made for" },
] as const;
/** The outline of the longest side, in pixels of the page. */
const OUTLINE = 58;
const outline = (width: number, height: number): CSSProperties => {
  const ratio = OUTLINE / Math.max(width, height);
  return { width: Math.round(width * ratio), height: Math.round(height * ratio) };
};

const sized = (name: ReactNode, width: number, height: number, share?: string) => (
  <>
    {name}{" "}
    <span className="num quiet" dir="ltr" data-user-content="">
      {width} × {height}
      {share ? `, ${share}` : ""}
    </span>
  </>
);

export function CanvasShelf() {
  const { look, doc, layout, assets, dress } = useDesk();
  const { canvas } = look;
  const { image } = assets;
  const fitted = useMemo(() => computeLayout({ ...doc, canvas: { ...doc.canvas, mode: "fit" } }, image), [doc, image]);
  const put = (next: Partial<CanvasSettings>) => dress("canvas", next);
  return (
    <>
      <Row name="Your own size">
        <Item row="canvas" name={sized(<span>Fit to image</span>, fitted.W, fitted.H, image && fitted.s < 1 ? shareText(fitted.s) : undefined)} className="outline-box" checked={canvas.mode === "fit"} onPick={() => put({ mode: "fit" })}>
          <i className="outline-fit" style={outline(fitted.W, fitted.H)} />
        </Item>
        {canvas.mode === "custom" ? (
          <Item row="canvas" name={sized(<span>Custom</span>, layout.W, layout.H)} className="outline-box" checked onPick={() => undefined}>
            <i style={outline(layout.W, layout.H)} />
          </Item>
        ) : null}
      </Row>
      {groups.map((group) => (
        <Row key={group.id} name={group.name}>
          {canvasPresets
            .filter((preset) => preset.group === group.id)
            .map(({ id, label, width, height }) => (
              <Item
                key={id}
                row="canvas"
                name={sized(<span translate={group.id === "ratio" ? "no" : undefined}>{label}</span>, width, height)}
                className="outline-box"
                checked={canvas.mode === "preset" && canvas.presetId === id}
                onPick={() => put({ mode: "preset", presetId: id, width, height })}
              >
                <i style={outline(width, height)} />
              </Item>
            ))}
        </Row>
      ))}
    </>
  );
}

export function CanvasDetails() {
  const { look, layout, assets, dress } = useDesk();
  const { canvas } = look;
  const fit = canvas.mode === "fit";
  const smaller = fit && assets.image !== null && layout.s < 1;
  const { W: width, H: height } = layout;
  const resize = (change: { width?: number; height?: number }, label?: string) => dress("canvas", { mode: "custom", presetId: "", width: Math.min(CANVAS_MAX, width), height: Math.min(CANVAS_MAX, height), ...change }, label);
  return (
    <>
      <div className="pair">
        <span className="pair-field">
          <span aria-hidden="true">Width</span>
          <NumberField label="Canvas width in pixels" value={width} min={CANVAS_MIN} max={CANVAS_MAX} whole unit="px" onChange={(next) => resize({ width: next }, "canvas width")} />
        </span>
        <span className="pair-field">
          <span aria-hidden="true">Height</span>
          <NumberField label="Canvas height in pixels" value={height} min={CANVAS_MIN} max={CANVAS_MAX} whole unit="px" onChange={(next) => resize({ height: next }, "canvas height")} />
        </span>
      </div>
      <button type="button" className="text-button" onClick={() => resize({ width: Math.min(CANVAS_MAX, height), height: Math.min(CANVAS_MAX, width) })}>
        <ArrowLeftRight size={16} aria-hidden="true" />
        <span>Swap width and height</span>
      </button>
      {smaller ? (
        <p data-user-content="">{t("The screenshot is drawn at {percent} of its size, because browsers cannot write a larger picture. A narrower margin helps.", { percent: shareText(layout.s) })}</p>
      ) : (
        <p className="quiet">{fit ? "The canvas wraps the screenshot at its original resolution. The margin decides how much of the backdrop shows." : "Every screenshot gets this size. Under Export you can also save several sizes at once."}</p>
      )}
    </>
  );
}

