"use client";
import { useEffect, useRef, useState } from "react";
import { useFonts, useSize } from "@/lib/hooks";
import { computeLayout } from "@/lib/shot/geometry";
import { createRenderCache, renderScene } from "@/lib/shot/render";
import type { Assets, Doc } from "@/lib/shot/types";

/** Canvas units across a picture that fills its box. Frames, mats and shadows keep the size they have in a real export. */
const ACROSS = 1920;

/** The document with a canvas in the proportions of a box on the page. */
export function filling(doc: Doc, w: number, h: number): Doc {
  const across = w >= h ? ACROSS : Math.max(1080, Math.round((ACROSS * w) / h));
  return { ...doc, canvas: { mode: "custom", presetId: "", width: across, height: Math.round((across * h) / w) } };
}

export const pixelRatio = (): number => Math.min(2, window.devicePixelRatio || 1);

type Props = {
  doc: Doc | null;
  assets: Assets;
  /** Take the proportions of the box instead of those of the document. */
  fill?: boolean;
  className?: string;
  /** What the picture shows. Without it the canvas is decoration. */
  label?: string;
};

/** A document drawn by the engine that also writes the files, at the size of its box on the page. */
export function Scene({ doc, assets, fill = false, className, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cache] = useState(createRenderCache);
  const { w, h } = useSize(canvas);
  const fonts = useFonts();
  const { image, bgImage } = assets;

  useEffect(() => {
    const target = canvas.current;
    if (!target || !doc || !image || w < 1 || h < 1) return;
    const frame = requestAnimationFrame(() => {
      const sized = fill ? filling(doc, w, h) : doc;
      renderScene(target, sized, { image, bgImage }, (w * pixelRatio()) / computeLayout(sized, image).W, { cache });
    });
    return () => cancelAnimationFrame(frame);
  }, [doc, image, bgImage, fill, w, h, cache, fonts]);

  return <canvas ref={canvas} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}
