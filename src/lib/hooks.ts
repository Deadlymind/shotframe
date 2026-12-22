"use client";
import { type RefObject, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

const never = () => () => undefined;

/** False on the server and while the page wakes up, true from then on. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

/** Where the workspace is laid out for a phone or a small tablet. editor.css has the same line. */
export const PHONE = "(max-width: 899px), (max-width: 1080px) and (max-height: 500px)";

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

/** Changes whenever the visitor comes back to this tab or leaves it for another one. */
export function useReturns(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const turn = () => setCount((before) => before + 1);
    window.addEventListener("focus", turn);
    document.addEventListener("visibilitychange", turn);
    return () => {
      window.removeEventListener("focus", turn);
      document.removeEventListener("visibilitychange", turn);
    };
  }, []);
  return count;
}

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

/** Turns true when the element comes near the window, or earlier once the page has nothing better to do. */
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
    let idle = 0;
    const rest = setTimeout(() => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(() => setSeen(true));
      else setSeen(true);
    }, 300);
    return () => {
      observer.disconnect();
      clearTimeout(rest);
      if (idle) window.cancelIdleCallback(idle);
    };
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

/** Translates, and is another function after the language has changed, so that memos and effects notice. */
export function useSay(): (text: string) => string {
  const lang = useLocale();
  return useCallback((text: string) => (lang === "en" ? text : t(text)), [lang]);
}
