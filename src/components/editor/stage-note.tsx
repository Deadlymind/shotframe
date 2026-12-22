"use client";
import { Minus, Plus } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { locale, t } from "@/i18n";
import { useCommands } from "@/kit";
import { onlySample } from "@/lib/bench";
import type { Size } from "@/lib/hooks";
import { cropPixels } from "@/lib/shot/crop";
import { canvasName } from "@/lib/shot/describe";
import type { Rect } from "@/lib/shot/types";
import { seenOf } from "@/lib/view";
import { useLocale } from "@/use-locale";
import { useDesk } from "./desk";
import type { Look } from "./use-view";

const STEP = 1.5;

/** A share below one, for a screenshot that is drawn smaller than it is. Never "100%" for one that is not whole. */
export const shareText = (share: number): string => Math.min(0.99, share).toLocaleString(locale(), { style: "percent" });

type Props = {
  look: Look;
  /** The size of the picture and of the room around it, in pixels of the page. */
  width: number;
  height: number;
  room: Size;
};

/** One line below what lies on the wall, as wide as what is seen of it. How close one looks is always at its end. */
function Note({ look, width, height, room, children }: Props & { children: ReactNode }) {
  useLocale();
  const { away } = useDesk();
  const { view, near, nearest, zoom, step, showWhole } = look;
  const [across, down] = [seenOf(width, view.x, room.w), seenOf(height, view.y, room.h)];
  const closer = () => step(STEP);
  const back = () => step(1 / STEP);
  const [group, zoomIn, zoomOut, whole] = [t("View"), t("Zoom in"), t("Zoom out"), t("Show the whole picture")];
  useCommands([
    { id: "zoom-in", title: zoomIn, group, keys: ["plus", "="], when: !away, run: closer, also: "magnify closer" },
    { id: "zoom-out", title: zoomOut, group, keys: "-", when: !away, run: back },
    { id: "zoom-whole", title: whole, group, keys: "0", when: !away, run: showWhole, also: "fit zoom reset" },
  ]);
  return (
    <div className="below" style={{ width: across.size, height: down.size, translate: `${across.shift}px ${down.shift}px`, "--room": `${room.w}px` } as CSSProperties}>
      <div className="sheet-note" data-user-content="">
        {children}
        <span className="zoom" role="group" aria-label={t("Zoom")}>
          <button type="button" aria-label={zoomOut} title={zoomOut} aria-disabled={!near || undefined} onClick={back}>
            <Minus size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <button type="button" className="num" dir="ltr" title={whole} aria-disabled={!near || undefined} onClick={showWhole}>
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" aria-label={zoomIn} title={zoomIn} aria-disabled={nearest || undefined} onClick={closer}>
            <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </span>
      </div>
    </div>
  );
}

/** Below the picture: the size of its canvas. */
export function StageNote(props: Props) {
  const { doc, layout, bench, assets } = useDesk();
  const smaller = doc.canvas.mode === "fit" && assets.image !== null && layout.s < 1;
  const name = doc.canvas.mode === "preset" ? canvasName(doc.canvas) : "";
  return (
    <Note {...props}>
      <span>
        {name ? <bdi className={/^\d/.test(name) ? "num" : undefined}>{t(name)}</bdi> : null}{" "}
        <span className="num" dir="ltr">
          {layout.W} × {layout.H}
        </span>
        {smaller ? <span className="sheet-share"> {t("Screenshot at {percent}", { percent: shareText(layout.s) })}</span> : null}
      </span>
      {onlySample(bench) ? <span className="sheet-hint">{t("This one is made up. Paste, drop or add your own screenshot.")}</span> : null}
    </Note>
  );
}

/** Below the cutting table: how much of the screenshot stays. */
export function CropNote({ whole, area, ...props }: Props & { whole: { width: number; height: number }; area: Rect }) {
  const { w, h } = cropPixels(whole, area);
  return (
    <Note {...props}>
      <span className="num" dir="ltr">
        {w} × {h}
      </span>
    </Note>
  );
}
