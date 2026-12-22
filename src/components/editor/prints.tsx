"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { Coat } from "@/components/picture/coat";
import { pixelRatio } from "@/components/picture/scene";
import { useSize } from "@/lib/hooks";
import { drawCorner } from "@/lib/shot/frames";
import type { Assets, Background, Doc, Look, ShotImage } from "@/lib/shot/types";

/** Things to choose from that belong together. They stand next to each other on the skirting board. */
export function Row({ name, rows = 1, children }: { name: string; /** Small things stand in two rows. */ rows?: 1 | 2; children: ReactNode }) {
  return (
    <fieldset className="row" data-rows={rows}>
      <legend className="unseen">{name}</legend>
      {children}
    </fieldset>
  );
}

type ItemProps = {
  /** The row it belongs to: only one of them is chosen. */
  row: string;
  name: ReactNode;
  /** Given by the visitor or by a file, so nobody translates it. */
  own?: boolean;
  checked: boolean;
  onPick: () => void;
  /** Only for screen readers and as a tip, when there is no room for the name. */
  small?: boolean;
  className?: string;
  children: ReactNode;
};

export function Item({ row, name, own = false, checked, onPick, small = false, className = "print", children }: ItemProps) {
  return (
    <label className="item" title={small && typeof name === "string" ? name : undefined} data-user-content={own ? "" : undefined}>
      <input type="radio" className="unseen" name={row} checked={checked} onChange={onPick} />
      <span className={`pick ${className}`}>{children}</span>
      <span className={small ? "unseen" : "item-name"}>{name}</span>
    </label>
  );
}

const PRINT_CANVAS: Look["canvas"] = { mode: "custom", presetId: "", width: 1800, height: 1200 };

/** A look on a small print: no caption, no watermark and no marks, and always in the same proportions. */
export function printOf(look: Look, change: Partial<Look> = {}): Doc {
  return { ...look, caption: { ...look.caption, enabled: false }, watermark: { ...look.watermark, enabled: false }, ...change, canvas: PRINT_CANVAS, annotations: [] };
}

export function Paint({ background, image }: { background: Background; image?: ShotImage | null }) {
  return background.kind === "transparent" ? <i className="clear" /> : <Coat background={background} image={image} grain={0.32} />;
}

/** The corner of a frame, sawn off like the samples on the wall of a framing shop. */
export function Corner({ look, assets }: { look: Look; assets: Assets }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w, h } = useSize(canvas);
  const { image } = assets;
  useEffect(() => {
    const target = canvas.current;
    if (!target || w < 1 || h < 1) return;
    const ratio = pixelRatio();
    target.width = Math.round(w * ratio);
    target.height = Math.round(h * ratio);
    const ctx = target.getContext("2d");
    if (!ctx) return;
    // Pixels of the page for one unit of the frame: a moulding is shown closer than a window.
    const scale = look.frame.kind === "moulding" ? 0.9 : 0.6;
    ctx.scale(ratio * scale, ratio * scale);
    if (look.frame.kind === "laptop") ctx.translate(0, h / scale);
    const mat = look.layout.insetColor === "auto" ? (image?.edgeColor ?? "#ffffff") : look.layout.insetColor;
    drawCorner(ctx, { ...look, annotations: [] }, mat, image);
  }, [look, image, w, h]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
