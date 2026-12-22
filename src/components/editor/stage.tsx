"use client";
import { type KeyboardEvent, type MouseEvent, type PointerEvent, useMemo, useRef, useState } from "react";
import { Scene } from "@/components/picture/scene";
import { t } from "@/i18n";
import { firstPicture } from "@/lib/first";
import { onlySample } from "@/lib/bench";
import { PHONE, useMedia, useMounted, useSize } from "@/lib/hooks";
import { annBounds, annHandles, annotationAt, defaultAnnotationAt, evenly, type HandleId, hitTest, isBox, moveAnnotation, nudgeSize, paintedBounds, resizeAnnotation } from "@/lib/shot/annotations";
import { createAnnotation } from "@/lib/shot/defaults";
import { canvasToImage, clamp, imageToCanvas } from "@/lib/shot/geometry";
import type { Annotation, Point, Rect } from "@/lib/shot/types";
import { shotTitle } from "@/lib/titles";
import type { View } from "@/lib/view";
import { useDesk } from "./desk";
import { Grips } from "./grips";
import { StageNote } from "./stage-note";
import { useView } from "./use-view";

type Drag =
  | { kind: "make"; id: string; made: Annotation; start: Annotation; from: Point; client: Point; moved: boolean }
  | { kind: "move"; id: string; from: Point; client: Point; moved: boolean }
  /** `off` leads from the pointer to the corner it pulls, because a handle may lie beside its corner. */
  | { kind: "size"; id: string; start: Annotation; handle: HandleId; off: Point; client: Point; moved: boolean }
  | { kind: "pan"; from: Point; client: Point; moved: boolean }
  | { kind: "look"; from: View; client: Point; moved: boolean };

const cursors: Record<HandleId, string> = {
  nw: "nwse-resize",
  se: "nwse-resize",
  size: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  p1: "crosshair",
  p2: "crosshair",
  source: "move",
};

const hold = (value: number, limit: number) => clamp(value, -limit, limit);
/** Half the side of a handle, in pixels of the page. */
const HANDLE = 6;
/** The line around a mark leaves this much air, so that it covers neither its colour nor its edge. */
const AIR = 3.5;
/** A mark that is smaller than this on the page gets fewer handles, and they lie outside of it: it has to be seen what it covers. */
const SMALL_MARK = 72;
/** Two presses that are closer to each other than this, in milliseconds and in pixels, mean the same thing. */
const TWICE = { time: 500, way: 6 };
/** Below a narrower picture its size would run into the marks at the corners. */
const NARROW = { alone: 312, withHint: 572 };

/** A picture that is almost in the middle goes there. */
const settle = (value: number) => (Math.abs(value) < 0.6 ? 0 : Math.round(value * 10) / 10);

/** The picture on the wall, with everything that can be done to it by hand. */
export function Stage() {
  const desk = useDesk();
  const { doc, layout, assets, tool, selected, shot } = desk;
  const { W, H, imageW: iw, imageH: ih } = layout;
  const wall = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const room = useSize(wall);
  const drag = useRef<Drag | null>(null);
  /** What the last press was on. A card that opens after a first click moves the picture away from under the second. */
  const last = useRef<{ id: string | null; time: number; client: Point }>({ id: null, time: -TWICE.time, client: { x: 0, y: 0 } });
  const [held, setHeld] = useState<string | null>(null);
  const [drawn, setDrawn] = useState(false);
  // Only a page that comes from the server has a picture that was made earlier. After a click on a link, the work is there at once.
  const awake = useMounted();
  const [stands] = useState(!awake);
  const giveUp = () => {
    drag.current = null;
    setHeld(null);
    desk.cancel();
  };
  // On a phone, marks are made on a screenshot that fills the wall. What is around it matters to the other sections.
  const phone = useMedia(PHONE);
  const marking = phone && (desk.section === "marks" || tool !== "select" || selected !== null);
  const close = useMemo(() => (marking && assets.image ? boundsOf([imageToCanvas(layout, 0, 0), imageToCanvas(layout, 1, 0), imageToCanvas(layout, 1, 1), imageToCanvas(layout, 0, 1)]) : null), [marking, assets.image, layout]);
  const look = useView({ wall, sheet, room, canvas: { w: W, h: H }, about: shot.id, close, whole: desk.away, onPinch: giveUp });
  const { zoom, view } = look;
  const [width, height] = [Math.floor(W * zoom), Math.floor(H * zoom)];

  const shown = held ? (doc.annotations.find(({ id }) => id === held) ?? null) : selected;
  const outline = useMemo(() => {
    if (!shown || !zoom) return null;
    const { x, y, w, h } = annBounds(shown, iw, ih);
    const on = (px: number, py: number) => imageToCanvas(layout, px / iw, py / ih);
    // Pixels of the page for one of the screenshot.
    const px = zoom * layout.k * layout.s;
    const small = shown.type !== "arrow" && Math.min(w, h) * px < SMALL_MARK;
    // A shape is painted on both sides of its edge.
    const by = (shown.type === "rect" || shown.type === "ellipse" ? x - paintedBounds(shown, iw, ih).x : 0) + AIR / px;
    const corners = [on(x - by, y - by), on(x + w + by, y - by), on(x + w + by, y + h + by), on(x - by, y + h + by)];
    const handles = annHandles(shown, iw, ih)
      .filter(({ id }) => !small || !isBox(shown) || id === "nw" || id === "se")
      .map(({ id, x: hx, y: hy }) => {
        const beyond = shown.type === "arrow" || id === "source" ? 0 : by + (small ? HANDLE / px : 0);
        const at = on(hx + Math.sign(hx - (x + w / 2)) * beyond, hy + Math.sign(hy - (y + h / 2)) * beyond);
        return { id, corner: { x: hx / iw, y: hy / ih }, ...at };
      });
    return { line: shown.type === "arrow" ? null : corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "), dashed: !isBox(shown), handles };
  }, [shown, layout, iw, ih, zoom]);

  /** Where a pointer is, in the units of the canvas. */
  const canvasPoint = (event: { clientX: number; clientY: number }): Point => {
    const box = sheet.current?.getBoundingClientRect();
    if (!box?.width) return { x: 0, y: 0 };
    return { x: ((event.clientX - box.left) / box.width) * W, y: ((event.clientY - box.top) / box.height) * H };
  };
  const under = (event: PointerEvent, canvas: Point): { handle: HandleId; corner: Point } | { mark: Annotation } | null => {
    const touch = event.pointerType === "touch";
    if (selected && !held) {
      const near = outline?.handles.find((handle) => Math.hypot(handle.x - canvas.x, handle.y - canvas.y) * zoom <= (touch ? 20 : 11));
      if (near) return { handle: near.id, corner: near.corner };
    }
    const p = canvasToImage(layout, canvas.x, canvas.y);
    const point = { x: p.x * iw, y: p.y * ih };
    const tolerance = (touch ? 14 : 6) / Math.max(0.001, zoom * layout.k * layout.s);
    // The mark that is already chosen stays in hand, even when another one lies on top of it.
    const mark = selected && hitTest(selected, point, iw, ih, tolerance) ? selected : annotationAt(doc.annotations, point, iw, ih, tolerance);
    return mark && { mark };
  };

  const finish = (made: Annotation) => {
    desk.draw((marks) => [...marks, made]);
    // Steps are placed in a row; everything else is made once and then looked at.
    if (made.type !== "step") desk.pickTool("select");
    if (made.type === "text") desk.write(made.id);
    else desk.select(made.id);
  };

  const press = (event: PointerEvent<HTMLDivElement>) => {
    // The middle button moves the view, with any tool in hand.
    const wheel = event.button === 1 && look.near;
    if ((event.button !== 0 && !wheel) || !event.isPrimary || !assets.image) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    const canvas = canvasPoint(event);
    const p = canvasToImage(layout, canvas.x, canvas.y);
    const client = { x: event.clientX, y: event.clientY };
    if (wheel) {
      drag.current = { kind: "look", from: view, client, moved: false };
      return;
    }
    const before = last.current;
    const again = event.timeStamp - before.time < TWICE.time && Math.hypot(client.x - before.client.x, client.y - before.client.y) < TWICE.way;
    if (tool !== "select") {
      // Nobody wants two steps on the same spot.
      if (again) return;
      const start = createAnnotation(tool, p.x, p.y, desk.color, shot.annotations);
      last.current = { id: start.id, time: event.timeStamp, client };
      drag.current = { kind: "make", id: start.id, made: start, start, from: p, client, moved: false };
      setHeld(start.id);
      if (tool === "text" || tool === "step") desk.sketch((marks) => [...marks, start]);
      return;
    }
    const same = again ? doc.annotations.find(({ id }) => id === before.id) : undefined;
    const hit = same ? { mark: same } : under(event, canvas);
    last.current = { id: hit && "mark" in hit ? hit.mark.id : null, time: event.timeStamp, client };
    if (hit && "handle" in hit && selected) drag.current = { kind: "size", id: selected.id, start: selected, handle: hit.handle, off: { x: hit.corner.x - p.x, y: hit.corner.y - p.y }, client, moved: false };
    else if (hit && "mark" in hit) {
      drag.current = { kind: "move", id: hit.mark.id, from: p, client, moved: false };
      setHeld(hit.mark.id);
    } else drag.current = look.near ? { kind: "look", from: view, client, moved: false } : { kind: "pan", from: canvas, client, moved: false };
  };

  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    const canvas = canvasPoint(event);
    if (!now) {
      if (event.pointerType === "touch") return;
      const hit = tool === "select" ? under(event, canvas) : null;
      event.currentTarget.style.cursor = tool !== "select" ? "crosshair" : !hit ? "grab" : "handle" in hit ? cursors[hit.handle] : "move";
      return;
    }
    if (!now.moved && Math.hypot(event.clientX - now.client.x, event.clientY - now.client.y) < 4) return;
    now.moved = true;
    if (now.kind === "look") {
      event.currentTarget.style.cursor = "grabbing";
      look.shift({ x: event.clientX - now.client.x, y: event.clientY - now.client.y }, now.from);
      return;
    }
    if (now.kind === "pan") {
      const { x, y } = { x: ((canvas.x - now.from.x) / W) * 100, y: ((canvas.y - now.from.y) / H) * 100 };
      event.currentTarget.style.cursor = "grabbing";
      desk.preview((bench) => {
        const { layout: before } = bench.look;
        return { ...bench, look: { ...bench.look, layout: { ...before, x: settle(hold(before.x + x, 60)), y: settle(hold(before.y + y, 60)) } } };
      });
      return;
    }
    const p = canvasToImage(layout, canvas.x, canvas.y);
    if (now.kind === "make") {
      const { start, from } = now;
      const end = event.shiftKey ? evenly(start.type, from, p, iw, ih) : p;
      const made =
        start.type === "text" || start.type === "step" || start.type === "magnifier"
          ? moveAnnotation(start, p.x - from.x, p.y - from.y)
          : resizeAnnotation(start, start.type === "arrow" ? "p2" : "se", end, iw, ih);
      now.made = made;
      desk.sketch((marks) => [...marks, made]);
      return;
    }
    desk.sketch((marks) =>
      marks.map((mark) => {
        if (mark.id !== now.id) return mark;
        if (now.kind === "move") return moveAnnotation(mark, p.x - now.from.x, p.y - now.from.y);
        // The app's own word may be longer or shorter in the language of the page, so the shown one is measured.
        const sized = resizeAnnotation(now.start, now.handle, { x: p.x + now.off.x, y: p.y + now.off.y }, iw, ih);
        return mark.type === "text" && sized.type === "text" ? { ...mark, size: sized.size } : sized;
      }),
    );
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    drag.current = null;
    setHeld(null);
    event.currentTarget.style.cursor = "";
    if (!now) return;
    if (event.type === "pointercancel") {
      desk.cancel();
      return;
    }
    if (now.kind === "make") {
      const { start, made, from, moved } = now;
      const placed = moved || start.type === "text" || start.type === "step" ? made : { ...defaultAnnotationAt(start.type, from.x, from.y, start.color, shot.annotations, iw, ih), id: start.id };
      finish(placed);
      return;
    }
    if (now.kind === "look") {
      if (!now.moved) desk.select(null);
      return;
    }
    if (now.moved) desk.commit();
    desk.select(now.kind === "pan" ? null : now.id);
  };

  const type = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!assets.image || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && drag.current) {
      event.preventDefault();
      giveUp();
      return;
    }
    if (event.key === "Enter" && tool !== "select") {
      event.preventDefault();
      const seen = look.near ? canvasToImage(layout, W * view.x, H * view.y) : tool === "text" ? { x: 0.42, y: 0.46 } : { x: 0.5, y: 0.5 };
      finish(defaultAnnotationAt(tool, clamp(seen.x, 0.04, 0.96), clamp(seen.y, 0.04, 0.96), desk.color, shot.annotations, iw, ih));
      return;
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!way) return;
    event.preventDefault();
    if (!selected && look.near) {
      const step = event.shiftKey ? -240 : -60;
      look.shift({ x: way[0] * step, y: way[1] * step });
      return;
    }
    if (!selected) {
      const step = event.shiftKey ? 2.5 : 0.5;
      desk.dress("layout", { x: hold(desk.look.layout.x + way[0] * step, 60), y: hold(desk.look.layout.y + way[1] * step, 60) }, "arrow keys");
      return;
    }
    const step = event.shiftKey ? 0.025 : 0.005;
    const change = event.altKey ? nudgeSize : moveAnnotation;
    desk.draw((marks) => marks.map((mark) => (mark.id === selected.id ? change(mark, way[0] * step, way[1] * step) : mark)), `${event.altKey ? "size" : "move"} ${selected.id}`);
  };

  /** A second click opens a text, and looks closer where there is no mark. */
  const twice = (event: MouseEvent) => {
    const mark = doc.annotations.find(({ id }) => id === last.current.id);
    if (mark?.type === "text") desk.write(mark.id);
    else if (mark || tool !== "select") return;
    else if (look.near) look.showWhole();
    else look.step(3, { x: event.clientX, y: event.clientY });
  };

  const reach = zoom ? HANDLE / zoom : 0;
  return (
    <div
      ref={wall}
      className="stage"
      data-near={look.near || undefined}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) desk.select(null);
      }}
      {...look.fingers}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- it stands in until the first drawing and is already small */}
      {drawn || !stands ? null : <img className="first" src={firstPicture("editor")} alt="" fetchPriority="high" />}
      {desk.opened && zoom ? (
        <>
          <div className="window">
            <div
              ref={sheet}
              className="sheet"
              data-clear={doc.background.kind === "transparent" || undefined}
              data-drawn={drawn || undefined}
              style={{ width, height, translate: `${Math.round((0.5 - view.x) * width)}px ${Math.round((0.5 - view.y) * height)}px` }}
            >
              <div
                role="application"
                tabIndex={0}
                className="sheet-hand"
                aria-label="Your picture. With a tool in hand, Enter adds a mark in the middle. The arrow keys move the chosen mark, Alt with an arrow key changes its size, Delete removes it."
                onPointerDown={press}
                onPointerMove={pull}
                onPointerUp={release}
                onPointerCancel={release}
                onDoubleClick={twice}
                onKeyDown={type}
              >
                <Scene doc={doc} assets={assets} label={t("{name}, framed", { name: shotTitle(shot) })} onDrawn={() => setDrawn(true)} />
                {outline ? (
                  <svg className="outline" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                    {outline.line ? (
                      <>
                        <polygon points={outline.line} />
                        <polygon points={outline.line} data-dashed={outline.dashed || undefined} />
                      </>
                    ) : null}
                    {outline.handles.map(({ id, x, y }) => (
                      <rect key={id} x={x - reach} y={y - reach} width={reach * 2} height={reach * 2} />
                    ))}
                  </svg>
                ) : null}
              </div>
              {tool === "select" && !shown && !marking ? <Grips zoom={zoom} /> : null}
              <CropMarks narrow={width < (onlySample(desk.bench) ? NARROW.withHint : NARROW.alone)} />
            </div>
          </div>
          <StageNote look={look} width={width} height={height} room={room} />
        </>
      ) : null}
      {desk.failed ? (
        <p className="stage-failed" role="alert">
          This picture cannot be opened. Replace it or remove it.
        </p>
      ) : null}
    </div>
  );
}

/** The smallest upright box around some points. */
function boundsOf(points: readonly Point[]): Rect {
  const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Where the exported picture ends, marked on the wall the way printers mark a sheet. */
function CropMarks({ narrow }: { narrow: boolean }) {
  return (
    <svg className="crop-marks" aria-hidden="true">
      <path d="M0-7V-19M-7 0H-19" />
      <svg x="100%" overflow="visible">
        <path d="M0-7V-19M7 0H19" />
      </svg>
      <svg y="100%" overflow="visible">
        <path d={narrow ? "M-7 0H-19" : "M0 7V19M-7 0H-19"} />
      </svg>
      <svg x="100%" y="100%" overflow="visible">
        <path d={narrow ? "M7 0H19" : "M0 7V19M7 0H19"} />
      </svg>
    </svg>
  );
}
