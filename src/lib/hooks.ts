"use client";
import { type RefObject, useCallback, useEffect, useState, useSyncExternalStore } from "react";

const never = () => () => undefined;

/** False on the server and while the page wakes up, true from then on. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

export function useMedia(query: string): boolean {
  const listen = useCallback(
    (changed: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", changed);
      return () => list.removeEventListener("change", changed);
    },
    [query],
  );
  return useSyncExternalStore(
    listen,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Size = { w: number; h: number };

/** The size of an element in CSS pixels, kept up to date. Zero until it has been measured. */
export function useSize(ref: RefObject<Element | null>): Size {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      setSize((before) => (before.w === w && before.h === h ? before : { w, h }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** Turns true when the element comes near the window, and stays true. */
export function useSeen(ref: RefObject<Element | null>, margin = "400px"): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, seen, margin]);
  return seen;
}

let loadedFonts = 0;
const fontListeners = new Set<() => void>();
function listenForFonts(changed: () => void) {
  const loaded = () => {
    loadedFonts += 1;
    for (const listener of fontListeners) listener();
  };
  if (!fontListeners.size) document.fonts.addEventListener("loadingdone", loaded);
  fontListeners.add(changed);
  return () => {
    fontListeners.delete(changed);
    if (!fontListeners.size) document.fonts.removeEventListener("loadingdone", loaded);
  };
}

/** Goes up whenever a web font has arrived. Text on a canvas has to be painted again then. */
export function useFonts(): number {
  return useSyncExternalStore(
    listenForFonts,
    () => loadedFonts,
    () => 0,
  );
}
