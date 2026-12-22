"use client";
import { Minus, Plus } from "lucide-react";
import { t } from "@/i18n";
import { useCommands } from "@/kit";
import { onlySample } from "@/lib/bench";
import { canvasName } from "@/lib/shot/describe";
import { useDesk } from "./desk";
import type { Look } from "./use-view";

const STEP = 1.5;

/** Below the picture: its size, and how close one looks at it. */
export function StageNote({ look }: { look: Look }) {
  const { doc, layout, bench, away } = useDesk();
  const { near, nearest, zoom, step, showWhole } = look;
  const closer = () => step(STEP);
  const back = () => step(1 / STEP);
  const [group, zoomIn, zoomOut, whole] = [t("View"), t("Zoom in"), t("Zoom out"), t("Show the whole picture")];
  useCommands([
    { id: "zoom-in", title: zoomIn, group, keys: ["plus", "="], when: !away, run: closer, also: "magnify closer" },
    { id: "zoom-out", title: zoomOut, group, keys: "-", when: !away, run: back },
    { id: "zoom-whole", title: whole, group, keys: "0", when: !away, run: showWhole, also: "fit zoom reset" },
  ]);

  return (
    <div className="sheet-note" data-user-content="">
      <span>
        {doc.canvas.mode === "preset" ? <bdi>{t(canvasName(doc.canvas))}</bdi> : null}{" "}
        <span className="num" dir="ltr">
          {layout.W} × {layout.H}
        </span>
      </span>
      {onlySample(bench) ? <span className="sheet-hint">{t("This one is made up. Paste, drop or add your own screenshot.")}</span> : null}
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
  );
}
