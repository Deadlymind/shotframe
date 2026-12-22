"use client";
import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef } from "react";
import { pixelRatio } from "@/components/picture/scene";
import { type BoxGrip, reshape } from "@/lib/box";
import { useSize } from "@/lib/hooks";
import { remapAnnotations } from "@/lib/shot/crop";
import { hiddenCopy, veilsOf } from "@/lib/shot/hide";
import type { Rect } from "@/lib/shot/types";
import type { View } from "@/lib/view";
import { useDesk } from "./desk";
import { CropNote } from "./stage-note";
import { useView } from "./use-view";

type Hold = { x: number; y: number } & ({ grip: BoxGrip; from: Rect } | { view: View });
const grips = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
/** Nothing smaller than this is left of a picture, in its pixels. */
export const LEAST = 16;
/** The screenshot is laid out with no more pixels than this. */
const MOST_PIXELS = 16_000_000;

/** The whole screenshot, laid flat, with the part that stays marked on it. */
export function CropTable() {
  const { whole, shot, cropping, setCropping, applyCrop } = useDesk();
  const table = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const room = useSize(table);
  const hold = useRef<Hold | null>(null);
  const letGo = () => {
    hold.current = null;
  };
  const look = useView({ wall: table, sheet, room, canvas: { w: whole?.width ?? 1, h: whole?.height ?? 1 }, about: shot.id, whole: !whole, onPinch: letGo });
  const { view } = look;
  const zoom = whole ? look.zoom : 0;
  const width = whole ? Math.floor(whole.width * zoom) : 0;
  const height = whole ? Math.floor(whole.height * zoom) : 0;
  // What is hidden on the wall is hidden here as well.
  const source = useMemo(() => {
    if (!whole) return null;
    const veils = veilsOf(remapAnnotations(shot.annotations, whole, shot.crop, null), whole.width, whole.height);
    return veils.length ? hiddenCopy(whole, veils, null).canvas : whole.source;
  }, [whole, shot.annotations, shot.crop]);
  const laidOut = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const target = canvas.current;
    if (!target || !whole || !source || width < 1 || height < 1) return;
    // More pixels than the screenshot has would show nothing more of it.
    const scale = Math.min(1, (width * pixelRatio()) / whole.width, Math.sqrt(MOST_PIXELS / (whole.width * whole.height)));
    const [w, h] = [Math.max(1, Math.round(whole.width * scale)), Math.max(1, Math.round(whole.height * scale))];
    const lay = () => {
      target.width = w;
      target.height = h;
      const ctx = target.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, w, h);
      laidOut.current = source;
    };
    if (laidOut.current !== source) {
      lay();
      return;
    }
    if (target.width === w && target.height === h) return;
    // While somebody zooms, the last one is stretched.
    const wait = setTimeout(lay, 90);
    return () => clearTimeout(wait);
  }, [whole, source, width, height]);

  // The keyboard goes with the tool.
  const area = useRef<HTMLDivElement>(null);
  const laid = zoom > 0;
  useEffect(() => {
    if (laid) area.current?.focus({ preventScroll: true });
  }, [laid]);

  if (!whole || !cropping || !laid) return <div ref={table} className="stage" />;
  const least = { x: Math.min(1, LEAST / whole.width), y: Math.min(1, LEAST / whole.height) };
  const everything = cropping.w >= 1 && cropping.h >= 1;

  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.button !== 0 && event.button !== 1) || !event.isPrimary) return;
    const at = { x: event.clientX, y: event.clientY };
    const grip = event.target instanceof HTMLElement ? (event.target.dataset.grip ?? null) : null;
    const onArea = event.target instanceof Node && Boolean(area.current?.contains(event.target));
    // Beside the area, and in one that cannot be moved, a drag moves the view.
    const cuts = event.button === 0 && onArea && (grip !== null || !everything);
    if (!cuts && !look.near) return;
    hold.current = cuts ? { ...at, grip, from: cropping } : { ...at, view };
    // The area keeps the keyboard and the second click.
    ((onArea && area.current) || event.currentTarget).setPointerCapture(event.pointerId);
  };
  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const now = hold.current;
    if (!now) return;
    const [dx, dy] = [event.clientX - now.x, event.clientY - now.y];
    if ("view" in now) look.shift({ x: dx, y: dy }, now.view);
    else setCropping(reshape(now.from, now.grip, dx / width, dy / height, least));
  };
  const type = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyCrop();
      return;
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!way) return;
    event.preventDefault();
    const step = event.shiftKey ? 20 : 2;
    setCropping(reshape(cropping, event.altKey ? "se" : null, (way[0] * step) / whole.width, (way[1] * step) / whole.height, least));
  };
  const part = (value: number) => `${value * 100}%`;
  const [left, top, right, bottom] = [cropping.x, cropping.y, cropping.x + cropping.w, cropping.y + cropping.h].map(part);
  // A hole in the shade, cut out along the area.
  const hole = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left} ${top}, ${left} ${bottom}, ${right} ${bottom}, ${right} ${top}, ${left} ${top})`;

  return (
    <div ref={table} className="stage" data-near={look.near || undefined} {...look.fingers}>
      <div className="window">
        <div
          ref={sheet}
          className="crop-table"
          style={{ width, height, translate: `${Math.round((0.5 - view.x) * width)}px ${Math.round((0.5 - view.y) * height)}px` }}
          onPointerDown={grab}
          onPointerMove={pull}
          onPointerUp={letGo}
          onPointerCancel={letGo}
        >
          <canvas ref={canvas} aria-hidden="true" />
          <i className="crop-shade" style={{ clipPath: hole }} />
          <div
            ref={area}
            className="crop-area"
            role="group"
            tabIndex={0}
            data-all={everything || undefined}
            aria-label="The part that stays. The arrow keys move it, Alt with an arrow key changes its size, Enter crops."
            style={{ left, top, width: part(cropping.w), height: part(cropping.h) }}
            onDoubleClick={applyCrop}
            onKeyDown={type}
          >
            {grips.map((grip) => (
              <i key={grip} data-grip={grip} />
            ))}
          </div>
        </div>
      </div>
      <CropNote look={look} width={width} height={height} room={room} whole={whole} area={cropping} />
    </div>
  );
}
