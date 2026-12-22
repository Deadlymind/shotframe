"use client";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from "react";
import { pixelRatio } from "@/components/picture/scene";
import { type BoxGrip, reshape } from "@/lib/box";
import { useSize } from "@/lib/hooks";
import type { Rect } from "@/lib/shot/types";
import { useDesk } from "./desk";

type Hold = { grip: BoxGrip; x: number; y: number; from: Rect };
const grips = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
/** Nothing smaller than this is left of a picture, in its pixels. */
export const LEAST = 16;

/** The whole screenshot, laid flat, with the part that stays marked on it. */
export function CropTable() {
  const { whole, cropping, setCropping, applyCrop } = useDesk();
  const table = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const room = useSize(table);
  const hold = useRef<Hold | null>(null);
  const zoom = whole && room.w > 1 && room.h > 1 ? Math.min(room.w / whole.width, room.h / whole.height, 2) : 0;
  const width = whole ? Math.floor(whole.width * zoom) : 0;
  const height = whole ? Math.floor(whole.height * zoom) : 0;

  useEffect(() => {
    const target = canvas.current;
    if (!target || !whole || width < 1 || height < 1) return;
    const ratio = pixelRatio();
    target.width = Math.round(width * ratio);
    target.height = Math.round(height * ratio);
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(whole.source, 0, 0, target.width, target.height);
  }, [whole, width, height]);

  // The keyboard goes with the tool.
  const area = useRef<HTMLDivElement>(null);
  const laid = zoom > 0;
  useEffect(() => {
    if (laid) area.current?.focus({ preventScroll: true });
  }, [laid]);

  if (!whole || !cropping) return <div ref={table} className="stage" />;
  const least = { x: Math.min(1, LEAST / whole.width), y: Math.min(1, LEAST / whole.height) };

  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const grip = event.target instanceof HTMLElement ? (event.target.dataset.grip ?? null) : null;
    hold.current = { grip, x: event.clientX, y: event.clientY, from: cropping };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const now = hold.current;
    if (now) setCropping(reshape(now.from, now.grip, (event.clientX - now.x) / width, (event.clientY - now.y) / height, least));
  };
  const letGo = () => {
    hold.current = null;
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
    <div ref={table} className="stage">
      <div className="crop-table" style={{ width, height }}>
        <canvas ref={canvas} aria-hidden="true" />
        <i className="crop-shade" style={{ clipPath: hole }} />
        <div
          ref={area}
          className="crop-area"
          role="group"
          tabIndex={0}
          aria-label="The part that stays. The arrow keys move it, Alt with an arrow key changes its size, Enter crops."
          style={{ left, top, width: part(cropping.w), height: part(cropping.h) }}
          onPointerDown={grab}
          onPointerMove={pull}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          onDoubleClick={applyCrop}
          onKeyDown={type}
        >
          {grips.map((grip) => (
            <i key={grip} data-grip={grip} />
          ))}
        </div>
      </div>
    </div>
  );
}
