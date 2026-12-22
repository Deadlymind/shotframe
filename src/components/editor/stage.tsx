"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { annBounds, annHandles, defaultAnnotationAt, hitTest, isBox, moveAnnotation, nudgeSize, resizeAnnotation, type HandleId } from "@/lib/shot/annotations";
import { createAnnotation } from "@/lib/shot/defaults";
import { canvasToImage, imageToCanvas } from "@/lib/shot/geometry";
import { createRenderCache, renderScene, type RenderCache } from "@/lib/shot/render";
import type { Annotation, Point } from "@/lib/shot/types";
import { cn } from "@/lib/utils";
import { useEditor } from "./context";

type Drag =
  | { kind: "create" | "move"; id: string; start: Annotation; from: Point; fromClient: Point; moved: boolean; tag: string }
  | { kind: "resize"; id: string; start: Annotation; handle: HandleId; tag: string }
  | { kind: "pan"; from: Point; fromClient: Point; x: number; y: number; moved: boolean; tag: string };

let dragCounter = 0;

/** The live preview, plus the pointer and keyboard handling for annotations. */
export function Stage() {
  const { doc, assets, layout, tool, setTool, selected, select, update, patch, annColor, annotationCreated } = useEditor();
  const wrapRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cacheRef = useRef<RenderCache | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [avail, setAvail] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setAvail({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { W, H } = layout;
  const zoom = avail.w > 0 && avail.h > 0 ? Math.max(0.02, Math.min(avail.w / W, avail.h / H, 1.25)) : 0;
  const dispW = Math.floor(W * zoom);
  const dispH = Math.floor(H * zoom);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || dispW < 1) return;
    const raf = requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cacheRef.current ??= createRenderCache();
      renderScene(canvas, doc, assets, (dispW * dpr) / W, { cache: cacheRef.current });
    });
    return () => cancelAnimationFrame(raf);
  }, [doc, assets, dispW, W]);

  const iw = layout.imageW;
  const ih = layout.imageH;

  const overlay = useMemo(() => {
    if (!selected || zoom === 0) return null;
    const b = annBounds(selected, iw, ih);
    const corner = (x: number, y: number) => imageToCanvas(layout, x / iw, y / ih);
    const outline =
      selected.type === "arrow"
        ? null
        : [corner(b.x, b.y), corner(b.x + b.w, b.y), corner(b.x + b.w, b.y + b.h), corner(b.x, b.y + b.h)].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const handles = annHandles(selected, iw, ih).map((h) => ({ id: h.id, ...corner(h.x, h.y) }));
    return { outline, handles, dashed: !isBox(selected) };
  }, [selected, layout, iw, ih, zoom]);

  const clientToCanvas = (e: { clientX: number; clientY: number }): Point => {
    const r = hitRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return { x: 0, y: 0 };
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const replace = (id: string, next: Annotation, tag: string) =>
    update((d) => ({ ...d, annotations: d.annotations.map((a) => (a.id === id ? next : a)) }), tag);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!assets.image || e.button !== 0) return;
    const c = clientToCanvas(e);
    const p = canvasToImage(layout, c.x, c.y);
    const fromClient = { x: e.clientX, y: e.clientY };
    dragCounter += 1;
    const tag = `drag:${dragCounter}`;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });

    if (tool !== "select") {
      const a = createAnnotation(tool, p.x, p.y, annColor, doc.annotations);
      update((d) => ({ ...d, annotations: [...d.annotations, a] }), tag);
      select(a.id);
      dragRef.current = { kind: a.type === "text" || a.type === "step" ? "move" : "create", id: a.id, start: a, from: p, fromClient, moved: false, tag };
      if (a.type === "text" || a.type === "step") {
        annotationCreated(a);
        if (a.type === "text") setTool("select");
      }
      return;
    }

    if (selected) {
      for (const h of annHandles(selected, iw, ih)) {
        const hc = imageToCanvas(layout, h.x / iw, h.y / ih);
        if (Math.hypot((hc.x - c.x) * zoom, (hc.y - c.y) * zoom) <= 11) {
          dragRef.current = { kind: "resize", id: selected.id, start: selected, handle: h.id, tag };
          return;
        }
      }
    }
    const tolerance = 6 / Math.max(0.001, zoom * layout.k * layout.s);
    const point = { x: p.x * iw, y: p.y * ih };
    for (let i = doc.annotations.length - 1; i >= 0; i--) {
      const a = doc.annotations[i];
      if (hitTest(a, point, iw, ih, tolerance)) {
        select(a.id);
        dragRef.current = { kind: "move", id: a.id, start: a, from: p, fromClient, moved: false, tag };
        return;
      }
    }
    select(null);
    dragRef.current = { kind: "pan", from: c, fromClient, x: doc.layout.x, y: doc.layout.y, moved: false, tag };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const c = clientToCanvas(e);
    const p = canvasToImage(layout, c.x, c.y);
    if (drag.kind === "resize") {
      replace(drag.id, resizeAnnotation(drag.start, drag.handle, p, iw, ih), drag.tag);
      return;
    }
    if (!drag.moved && Math.hypot(e.clientX - drag.fromClient.x, e.clientY - drag.fromClient.y) < 4) return;
    drag.moved = true;
    if (drag.kind === "pan") {
      const x = Math.max(-60, Math.min(60, drag.x + ((c.x - drag.from.x) / W) * 100));
      const y = Math.max(-60, Math.min(60, drag.y + ((c.y - drag.from.y) / H) * 100));
      patch("layout", { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }, drag.tag);
    } else if (drag.kind === "move") {
      replace(drag.id, moveAnnotation(drag.start, p.x - drag.from.x, p.y - drag.from.y), drag.tag);
    } else {
      replace(drag.id, resizeAnnotation(drag.start, drag.start.type === "arrow" ? "p2" : "se", p, iw, ih), drag.tag);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!drag || drag.kind !== "create") return;
    let made = drag.start;
    if (!drag.moved) {
      // A click without a drag places a ready-made shape.
      const sized = { ...defaultAnnotationAt(drag.start.type, drag.from.x, drag.from.y, drag.start.color, doc.annotations, iw, ih), id: drag.id };
      replace(drag.id, sized, drag.tag);
      made = sized;
    }
    annotationCreated(made);
    setTool("select");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!assets.image || e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter" && tool !== "select") {
      e.preventDefault();
      const a = defaultAnnotationAt(tool, tool === "text" ? 0.42 : 0.5, tool === "text" ? 0.46 : 0.5, annColor, doc.annotations, iw, ih);
      update((d) => ({ ...d, annotations: [...d.annotations, a] }));
      select(a.id);
      annotationCreated(a);
      if (tool !== "step") setTool("select");
      return;
    }
    if (!selected) return;
    const dir: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = dir[e.key];
    if (!d) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.025 : 0.005;
    if (e.altKey) replace(selected.id, nudgeSize(selected, d[0] * step, d[1] * step), `key-size:${selected.id}`);
    else replace(selected.id, moveAnnotation(selected, d[0] * step, d[1] * step), `key-move:${selected.id}`);
  };

  const handleSize = zoom > 0 ? 5 / zoom : 0;

  return (
    <div ref={wrapRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
      {dispW > 0 ? (
        <div
          ref={hitRef}
          role="application"
          tabIndex={0}
          aria-label="Preview canvas. With a drawing tool active, press Enter to add it in the middle. Arrow keys move the selected annotation, Alt plus arrow keys resize it, Delete removes it."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          className={cn(
            "bg-checker relative touch-none rounded-sm shadow-lg ring-1 shadow-black/10 ring-black/10 outline-none focus-visible:ring-2 focus-visible:ring-brand dark:shadow-black/50 dark:ring-white/10",
            tool !== "select" ? "cursor-crosshair" : "cursor-default",
          )}
          style={{ width: dispW, height: dispH }}
        >
          <canvas ref={canvasRef} data-testid="preview-canvas" className="block size-full select-none" />
          {overlay ? (
            <svg viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
              {overlay.outline ? (
                <>
                  <polygon points={overlay.outline} fill="none" stroke="#ffffff" strokeWidth={3} vectorEffect="non-scaling-stroke" />
                  <polygon points={overlay.outline} fill="none" stroke="#c026d3" strokeWidth={1.5} strokeDasharray={overlay.dashed ? "5 4" : undefined} vectorEffect="non-scaling-stroke" />
                </>
              ) : null}
              {overlay.handles.map((h) => (
                <rect
                  key={h.id}
                  x={h.x - handleSize}
                  y={h.y - handleSize}
                  width={handleSize * 2}
                  height={handleSize * 2}
                  rx={handleSize * 0.35}
                  fill="#ffffff"
                  stroke="#c026d3"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
