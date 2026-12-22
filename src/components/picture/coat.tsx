"use client";
import { useEffect, useRef } from "react";
import { useSize } from "@/lib/hooks";
import { drawBackground } from "@/lib/shot/backgrounds";
import type { Background, ShotImage } from "@/lib/shot/types";
import { pixelRatio } from "./scene";

type Props = {
  background: Background;
  image?: ShotImage | null;
  className?: string;
  /** Canvas units for one pixel of the page: how fine the marks of a pattern are. */
  grain?: number;
};

/** A backdrop alone, painted by the engine at the size of its box. */
export function Coat({ background, image = null, className, grain }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w, h } = useSize(canvas);
  useEffect(() => {
    const target = canvas.current;
    if (!target || w < 1 || h < 1) return;
    const ratio = pixelRatio();
    target.width = Math.round(w * ratio);
    target.height = Math.round(h * ratio);
    const ctx = target.getContext("2d");
    ctx?.scale(ratio, ratio);
    if (ctx) drawBackground(ctx, background, w, h, grain ?? (w + h) / 2400, image);
  }, [background, image, grain, w, h]);
  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
