"use client";
import { useEffect, useRef, useState } from "react";
import { useFonts, useSize } from "@/lib/hooks";
import { computeLayout } from "@/lib/shot/geometry";
import { createRenderCache, renderScene } from "@/lib/shot/render";
import type { Assets, Doc } from "@/lib/shot/types";

/** Seen from close up, a picture is drawn with this many pixels and stretched from there on. */
const MOST_PIXELS = 16_000_000;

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
  /** Address of a picture that stands in until this one has been drawn. */
  first?: string;
  /** Called after every drawing. */
  onDrawn?: () => void;
};

/** A document drawn by the engine that also writes the files, at the size of its box on the page. */
export function Scene({ doc, assets, fill = false, className, label, first, onDrawn }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cache] = useState(createRenderCache);
  const { w, h } = useSize(canvas);
  const fonts = useFonts();
  const [drawn, setDrawn] = useState(false);
  const { image, bgImage } = assets;
  const tell = useRef(onDrawn);
  const last = useRef<unknown[]>([]);
  useEffect(() => {
    tell.current = onDrawn;
  });

  useEffect(() => {
    const target = canvas.current;
    if (!target || !doc || !image || w < 1 || h < 1) return;
    const shown = [doc, image, bgImage, fonts];
    const draw = () => {
      const sized = fill ? filling(doc, w, h) : doc;
      const { W, H } = computeLayout(sized, image);
      renderScene(target, sized, { image, bgImage }, Math.min((w * pixelRatio()) / W, Math.sqrt(MOST_PIXELS / (W * H))), { cache });
      last.current = shown;
      setDrawn(true);
      tell.current?.();
    };
    // While somebody zooms only the size changes. The drawing is stretched until that is over.
    if (!fill && shown.every((one, i) => one === last.current[i])) {
      const wait = setTimeout(draw, 90);
      return () => clearTimeout(wait);
    }
    const frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [doc, image, bgImage, fill, w, h, cache, fonts]);

  return (
    <>
      {first && !drawn ? <First src={first} /> : null}
      <canvas ref={canvas} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />
    </>
  );
}

/** A picture that was made earlier. It fills its box like the live one that will take its place. */
export function First({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- already as small as it can be, and the build has no image service
  return <img className="first" src={src} alt="" loading="lazy" decoding="async" />;
}
