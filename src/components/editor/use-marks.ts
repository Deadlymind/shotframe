"use client";
import { moveAnnotation } from "@/lib/shot/annotations";
import { newId } from "@/lib/shot/defaults";
import type { Annotation } from "@/lib/shot/types";
import { useDesk } from "./desk";

/** What the slip of a chosen mark and the keyboard do with it. */
export function useChosenMark() {
  const { selected, shot, draw, select } = useDesk();
  // The text of an untouched label is translated on screen. The stored one is what gets copied and changed.
  const stored = shot.annotations.find(({ id }) => id === selected?.id);
  return {
    change: (next: (mark: Annotation) => Annotation, label?: string) => {
      if (stored) draw((marks) => marks.map((mark) => (mark.id === stored.id ? next(mark) : mark)), label && `${label} ${stored.id}`);
    },
    duplicate: () => {
      if (!stored) return;
      const copy = { ...moveAnnotation(stored, 0.03, 0.03), id: newId() };
      draw((marks) => [...marks, copy]);
      select(copy.id);
    },
    /** Marks that are drawn later lie on top. */
    order: (place: "front" | "back") => {
      if (!stored) return;
      draw((marks) => {
        const others = marks.filter(({ id }) => id !== stored.id);
        return place === "front" ? [...others, stored] : [stored, ...others];
      });
    },
    remove: () => {
      if (!stored) return;
      draw((marks) => marks.filter(({ id }) => id !== stored.id));
      select(null);
    },
  };
}
