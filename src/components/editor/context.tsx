"use client";

import { createContext, useContext } from "react";
import type { Layout } from "@/lib/shot/geometry";
import type { CanvasLabels } from "@/lib/shot/text";
import type { Annotation, Assets, Doc, ShotImage, StylePreset, Tool } from "@/lib/shot/types";

export type EditorApi = {
  doc: Doc;
  labels: CanvasLabels;
  assets: Assets;
  layout: Layout;
  /** Applies a change. Changes with the same tag that arrive close together are one undo step. */
  update: (recipe: (doc: Doc) => Doc, tag?: string) => void;
  /** Shallow-merges values into one section of the document. */
  patch: <K extends Exclude<keyof Doc, "annotations">>(key: K, value: Partial<Doc[K]>, tag?: string) => void;
  tool: Tool;
  setTool: (tool: Tool) => void;
  selectedId: string | null;
  selected: Annotation | null;
  select: (id: string | null) => void;
  annColor: string;
  setAnnColor: (color: string) => void;
  updateAnnotation: (id: string, change: Partial<Annotation>, tag?: string) => void;
  deleteAnnotation: (id: string) => void;
  /** Called after an annotation is created on the canvas. */
  annotationCreated: (a: Annotation) => void;
  pickImage: () => void;
  pickBackground: () => void;
  setBackgroundImage: (image: ShotImage | null) => void;
  userPresets: StylePreset[];
  setUserPresets: (presets: StylePreset[]) => boolean;
  /** Bumped to ask the annotation panel to focus its text field. */
  textFocus: number;
};

export const EditorContext = createContext<EditorApi | null>(null);

export function useEditor(): EditorApi {
  const api = useContext(EditorContext);
  if (!api) throw new Error("useEditor must be used inside the editor");
  return api;
}
