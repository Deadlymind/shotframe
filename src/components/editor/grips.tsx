"use client";
import { type PointerEvent, useRef } from "react";
import { applyMat } from "@/lib/shot/geometry";
import type { LayoutSettings } from "@/lib/shot/types";
import { useDesk } from "./desk";

type Hold = { turns: boolean; x: number; y: number; angle: number; far: number; from: LayoutSettings };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const degrees = (radians: number) => (radians * 180) / Math.PI;

/** The nail and the wire turn the framed screenshot, its corners make it larger or smaller. The placard has the same as sliders. */
export function Grips({ zoom }: { zoom: number }) {
  const { layout, look, preview, commit, cancel } = useDesk();
  const { M, cardW, cardH } = layout;
  const hold = useRef<Hold | null>(null);
  const place = (x: number, y: number) => {
    const p = applyMat(M, x, y);
    return { x: p.x * zoom, y: p.y * zoom };
  };
  const middle = place(cardW / 2, cardH / 2);
  const top = place(cardW / 2, 0);
  const high = Math.hypot(top.x - middle.x, top.y - middle.y) || 1;
  // A picture as large as the canvas still has its nail on the wall and not behind the buttons above it.
  const nail = { x: top.x + ((top.x - middle.x) / high) * 34, y: Math.max(-14, top.y + ((top.y - middle.y) / high) * 34) };
  const wire = [place(cardW * 0.4, 0), nail, place(cardW * 0.6, 0)].map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

  const grab = (event: PointerEvent<HTMLElement>) => {
    const turns = event.currentTarget.className === "nail";
    const box = event.currentTarget.parentElement?.getBoundingClientRect();
    if (event.button !== 0 || !event.isPrimary || !box) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const x = box.left + middle.x;
    const y = box.top + middle.y;
    hold.current = { turns, x, y, angle: Math.atan2(event.clientY - y, event.clientX - x), far: Math.max(8, Math.hypot(event.clientX - x, event.clientY - y)), from: look.layout };
  };
  const pull = (event: PointerEvent<HTMLElement>) => {
    const now = hold.current;
    if (!now) return;
    const [dx, dy] = [event.clientX - now.x, event.clientY - now.y];
    let change: Partial<LayoutSettings>;
    if (now.turns) {
      let turned = degrees(Math.atan2(dy, dx) - now.angle);
      if (turned > 180) turned -= 360;
      if (turned < -180) turned += 360;
      const rotate = Math.round((now.from.rotate + turned) * 2) / 2;
      change = { rotate: Math.abs(rotate) < 1 ? 0 : clamp(rotate, -30, 30) };
    } else {
      const scale = Math.round((now.from.scale * Math.hypot(dx, dy)) / now.far);
      change = { scale: Math.abs(scale - 100) < 2 ? 100 : clamp(scale, 30, 170) };
    }
    preview((bench) => ({ ...bench, look: { ...bench.look, layout: { ...bench.look.layout, ...change } } }));
  };
  const letGo = (event: PointerEvent<HTMLElement>) => {
    if (!hold.current) return;
    hold.current = null;
    if (event.type === "pointercancel") cancel();
    else commit();
  };
  const hand = { onPointerDown: grab, onPointerMove: pull, onPointerUp: letGo, onPointerCancel: letGo };

  return (
    <div className="grips" aria-hidden="true">
      <svg>
        <polyline points={wire} />
      </svg>
      <i className="nail" style={{ left: nail.x, top: nail.y }} {...hand} />
      {[
        [0, 0, "nwse-resize"],
        [cardW, 0, "nesw-resize"],
        [cardW, cardH, "nwse-resize"],
        [0, cardH, "nesw-resize"],
      ].map(([x, y, cursor]) => {
        const at = place(Number(x), Number(y));
        return <i key={`${x} ${y}`} style={{ left: at.x, top: at.y, cursor: String(cursor) }} {...hand} />;
      })}
    </div>
  );
}
