"use client";
import { createContext, useContext } from "react";
import type { Layout } from "@/lib/shot/geometry";
import type { Annotation, Assets, Doc, Look, Rect, ShotImage, StylePreset, Tool } from "@/lib/shot/types";
import type { Actions } from "./use-actions";
import type { BenchState } from "./use-bench";

export type SectionId = "shots" | "look" | "backdrop" | "frame" | "spacing" | "hang" | "shadow" | "canvas" | "caption" | "watermark" | "marks";

/** Everything the parts of the workspace share. */
export type Desk = BenchState &
  Actions & {
    look: Look;
    /** What is drawn: the look and the marks, with the app's own texts in the language of the page. */
    doc: Doc;
    layout: Layout;
    assets: Assets;
    /** The same pictures, small enough for prints, and without what is hidden. */
    small: Assets;
    /** The screenshot before its crop. */
    whole: ShotImage | null;
    /** True when the file cannot be decoded. */
    failed: boolean;
    /** The visitor's own looks. */
    looks: StylePreset[];
    keepLooks: (looks: StylePreset[]) => boolean;

    /** Changes one part of the look. */
    dress: <K extends keyof Look>(part: K, change: Partial<Look[K]>, label?: string) => void;
    /** Changes the marks on this screenshot. */
    draw: (change: (marks: readonly Annotation[]) => Annotation[], label?: string) => void;
    /** The same while the pointer is still down. */
    sketch: (change: (marks: readonly Annotation[]) => Annotation[]) => void;

    tool: Tool;
    pickTool: (tool: Tool) => void;
    selected: Annotation | null;
    select: (id: string | null) => void;
    /** The text mark that has just been placed: its words are selected, ready to be replaced. */
    fresh: string | null;
    write: (id: string) => void;
    /** The colour of the next mark. */
    color: string;
    setColor: (color: string) => void;

    section: SectionId | null;
    /** Opens a section, or shuts it when it is open already and nothing else covers it. */
    openSection: (id: SectionId) => void;
    /** True until the visitor has opened or shut one. */
    resting: boolean;
    /** The settings of the open section are out. On a phone they take the place of the shelf, so they have to be asked for. */
    adjusting: boolean;
    setAdjusting: (on: boolean) => void;
    /** The visitor is giving the look a name, to keep it. */
    keeping: boolean;
    setKeeping: (on: boolean) => void;

    /** The area while somebody is cropping, as fractions of the whole picture. */
    cropping: Rect | null;
    setCropping: (area: Rect | null) => void;
    applyCrop: () => void;

    /** Only the wall and the picture. */
    away: boolean;
    setAway: (away: boolean) => void;
  };

/** Gives the keyboard to the picture, after something that had it has gone. */
export function focusStage(): void {
  const find = () => document.querySelector<HTMLElement>(".sheet-hand");
  const picture = find();
  // At once, or the next key would still be typed into the field that has just been left.
  if (picture) picture.focus({ preventScroll: true });
  // The crop table stood in its place, and it comes back with the next frame.
  else requestAnimationFrame(() => find()?.focus({ preventScroll: true }));
}

/** Gives the keyboard to something that appears with the next drawing of the page. */
export function focusSoon(selector: string): void {
  requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));
}

export const DeskContext = createContext<Desk | null>(null);

export function useDesk(): Desk {
  const desk = useContext(DeskContext);
  if (!desk) throw new Error("This part belongs inside the editor.");
  return desk;
}
