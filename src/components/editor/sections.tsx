"use client";
import type { ComponentType } from "react";
import { plural, t } from "@/i18n";
import { fonts } from "@/lib/shot/defaults";
import { backdropFacts, canvasName, frameName, shadowName, wornLook } from "@/lib/shot/describe";
import { builtInPresets } from "@/lib/shot/presets";
import type { Desk, SectionId } from "./desk";
import { MarksDetails, MarksShelf, ShotsDetails } from "./sections-bench";
import { BackdropDetails, BackdropShelf, FrameDetails, FrameShelf, LookDetails, LookShelf, ShadowDetails, ShadowShelf } from "./sections-look";
import { CanvasDetails, CanvasShelf, HangDetails, hangingName, HangShelf, SpacingDetails, SpacingShelf } from "./sections-place";
import { CaptionDetails, CaptionShelf, WatermarkDetails, WatermarkShelf, watermarkPlace } from "./sections-words";
import { sizeText } from "./use-actions";

type Section = {
  id: SectionId;
  name: string;
  /** What is chosen at the moment, already in the language of the page. */
  now: (desk: Desk) => string;
  /** The things to choose from. The screenshots stand on a shelf of their own, because it can add some. */
  Shelf: ComponentType | null;
  /** The fine controls. */
  Details: ComponentType;
};

/** Everything that can be changed about the picture, in the order in which people usually need it. */
export const sections: Section[] = [
  { id: "shots", name: "Screenshots", now: ({ bench }) => plural(bench.shots.length, "{count} on the bench", "{count} on the bench"), Shelf: null, Details: ShotsDetails },
  {
    id: "look",
    name: "Look",
    now: ({ look, looks }) => {
      const worn = wornLook(look, [...looks, ...builtInPresets]);
      return worn ? (worn.builtIn ? t(worn.name) : worn.name) : t("Your own mix");
    },
    Shelf: LookShelf,
    Details: LookDetails,
  },
  { id: "backdrop", name: "Backdrop", now: ({ look }) => t(backdropFacts(look.background).name), Shelf: BackdropShelf, Details: BackdropDetails },
  { id: "frame", name: "Frame", now: ({ look }) => t(frameName(look.frame.kind)), Shelf: FrameShelf, Details: FrameDetails },
  { id: "spacing", name: "Spacing", now: ({ look }) => `${look.layout.padding}%`, Shelf: SpacingShelf, Details: SpacingDetails },
  { id: "hang", name: "Position", now: ({ look }) => t(hangingName(look.layout)), Shelf: HangShelf, Details: HangDetails },
  { id: "shadow", name: "Shadow and border", now: ({ look }) => t(shadowName(look.shadow)), Shelf: ShadowShelf, Details: ShadowDetails },
  {
    id: "canvas",
    name: "Canvas size",
    now: ({ look, layout }) => (look.canvas.mode === "fit" ? t(canvasName(look.canvas)) : sizeText({ width: layout.W, height: layout.H })),
    Shelf: CanvasShelf,
    Details: CanvasDetails,
  },
  { id: "caption", name: "Caption", now: ({ look }) => t(look.caption.enabled ? (fonts.find(({ id }) => id === look.caption.font)?.label ?? "None") : "None"), Shelf: CaptionShelf, Details: CaptionDetails },
  { id: "watermark", name: "Watermark", now: ({ look }) => t(watermarkPlace(look.watermark)), Shelf: WatermarkShelf, Details: WatermarkDetails },
  {
    id: "marks",
    name: "Annotations",
    now: ({ shot }) => (shot.annotations.length ? plural(shot.annotations.length, "{count} mark", "{count} marks") : t("None")),
    Shelf: MarksShelf,
    Details: MarksDetails,
  },
];
