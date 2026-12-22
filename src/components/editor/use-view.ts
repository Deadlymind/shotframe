"use client";
import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";
import type { Size } from "@/lib/hooks";
import { clamp } from "@/lib/shot/geometry";
import type { Point, Rect } from "@/lib/shot/types";
import { closeTo, onPicture, shifted, type Sight, stepped, type View, WHOLE } from "@/lib/view";

/** Larger than this, a picture that fits anyway would only get blurry. */
const LARGEST = 1.25;
const between = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const apart = (a: Point, b: Point): number => Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));

type Asked = {
  wall: RefObject<HTMLElement | null>;
  sheet: RefObject<HTMLElement | null>;
  room: Size;
  canvas: Size;
  /** Another picture is seen afresh. */
  about: string;
  /** The part that fills the room until the visitor looks at it in another way. */
  close?: Rect | null;
  /** Show the whole picture, whatever has been asked for. */
  whole: boolean;
  /** Called when two fingers take over from one. */
  onPinch: () => void;
};

export type Look = {
  view: View;
  /** Pixels of the page for one of the canvas. Zero until the room has been measured. */
  zoom: number;
  near: boolean;
  nearest: boolean;
  /** Looks closer by a factor, at a point of the page or at the middle of the room. */
  step: (factor: number, at?: Point) => void;
  showWhole: () => void;
  /** Moves the picture by pixels of the page, from where it is or from where it was. */
  shift: (by: Point, from?: View) => void;
  /** Two fingers. For the element around the picture. */
  fingers: Record<"onPointerDownCapture" | "onPointerMoveCapture" | "onPointerUpCapture" | "onPointerCancelCapture", (event: PointerEvent) => void>;
};

/** How close the visitor looks: with the buttons, the keys, Ctrl and the mouse wheel, or two fingers. */
export function useView({ wall, sheet, room, canvas, about, close, whole, onPinch }: Asked): Look {
  const [asked, setAsked] = useState<View | null>(null);
  const [last, setLast] = useState(about);
  if (last !== about) {
    setLast(about);
    setAsked(null);
  }
  const fit = room.w > 1 && room.h > 1 ? Math.max(0.02, Math.min(room.w / canvas.w, room.h / canvas.h, LARGEST)) : 0;
  const sight: Sight = { canvas, room, fit, most: Math.max(2, fit * 3) };
  const rest = close && fit ? closeTo(close, sight) : WHOLE;
  const view = whole || !fit ? WHOLE : onPicture(asked ?? rest, sight);
  const change = (next: (now: View) => View) => {
    if (fit && !whole) setAsked((now) => next(onPicture(now ?? rest, sight)));
  };

  const fromMiddle = ({ x, y }: Point): Point => {
    const box = sheet.current?.getBoundingClientRect();
    return box ? { x: x - box.left - view.x * box.width, y: y - box.top - view.y * box.height } : { x: 0, y: 0 };
  };
  const step: Look["step"] = (factor, at) => {
    const spot = at ? fromMiddle(at) : { x: 0, y: 0 };
    change((now) => stepped(now, (now.zoom || fit) * factor, spot, sight));
  };
  const shift: Look["shift"] = (by, from) => change((now) => shifted(from ?? now, by, sight));

  // React listens for the wheel in a way that cannot keep the browser from zooming the whole page.
  const turn = useRef<(event: WheelEvent) => void>(() => undefined);
  useEffect(() => {
    turn.current = (event) => {
      const closer = event.ctrlKey || event.metaKey;
      if (!closer && !view.zoom) return;
      event.preventDefault();
      const by = event.deltaMode ? 16 : 1;
      if (closer) step(Math.exp(clamp(event.deltaY * by, -24, 24) / -80), { x: event.clientX, y: event.clientY });
      else shift({ x: -event.deltaX * by, y: -event.deltaY * by });
    };
  });
  useEffect(() => {
    const element = wall.current;
    if (!element) return;
    const listen = (event: WheelEvent) => turn.current(event);
    element.addEventListener("wheel", listen, { passive: false });
    return () => element.removeEventListener("wheel", listen);
  }, [wall]);

  const down = useRef(new Map<number, Point>());
  const pinch = useRef<{ apart: number; middle: Point; spot: Point; view: View } | null>(null);
  const place = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY });
  const lift = (event: PointerEvent) => {
    down.current.delete(event.pointerId);
    pinch.current = null;
  };
  return {
    view,
    zoom: view.zoom || fit,
    near: view.zoom > 0,
    nearest: view.zoom >= sight.most,
    step,
    showWhole: () => setAsked(WHOLE),
    shift,
    fingers: {
      onPointerDownCapture: (event) => {
        if (event.pointerType !== "touch") return;
        // A finger that left the window without a word must not count for ever.
        if (event.isPrimary) down.current.clear();
        down.current.set(event.pointerId, place(event));
        const [a, b, more] = down.current.values();
        if (!b || more) return;
        const middle = between(a, b);
        pinch.current = { apart: apart(a, b), middle, spot: fromMiddle(middle), view };
        onPinch();
      },
      onPointerMoveCapture: (event) => {
        if (!down.current.has(event.pointerId)) return;
        down.current.set(event.pointerId, place(event));
        const start = pinch.current;
        const [a, b] = down.current.values();
        if (!start || !b) return;
        const middle = between(a, b);
        const zoom = ((start.view.zoom || fit) * apart(a, b)) / start.apart;
        change(() => shifted(stepped(start.view, zoom, start.spot, sight), { x: middle.x - start.middle.x, y: middle.y - start.middle.y }, sight));
      },
      onPointerUpCapture: lift,
      onPointerCancelCapture: lift,
    },
  };
}
