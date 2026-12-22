"use client";
import { useSyncExternalStore } from "react";
import { useLocale } from "@/use-locale";
import { useFonts } from "./hooks";
import { makeSample } from "./shot/samples";
import type { SampleId, ShotImage } from "./shot/types";

/** What the file field, a drop and a paste may bring. The endings are what an error message lists. */
export const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.svg,image/*";

const never = () => () => undefined;
const drawn = new Map<SampleId, { key: string; image: ShotImage }>();

/** A sample in the language of the page. Drawn once and then kept until the language changes. */
export function sampleImage(id: SampleId, lang: string, fonts = 0): ShotImage {
  // Only these languages bring their own font file, and a sample may be drawn before it is there.
  const key = `${lang} ${["ar", "ur", "hi", "bn"].includes(lang) ? fonts : 0}`;
  const kept = drawn.get(id);
  if (kept?.key === key) return kept.image;
  const image = makeSample(id, lang);
  drawn.set(id, { key, image });
  return image;
}

/** Null on the server and while the page wakes up. */
export function useSample(id: SampleId): ShotImage | null {
  const lang = useLocale();
  const fonts = useFonts();
  return useSyncExternalStore(
    never,
    () => sampleImage(id, lang, fonts),
    () => null,
  );
}
