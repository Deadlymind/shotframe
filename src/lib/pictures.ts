"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { locale } from "@/i18n";
import { useLocale } from "@/use-locale";
import { decode, decodeSmall } from "./decode";
import { useFonts } from "./hooks";
import { croppedImage, reducedImage } from "./shot/image";
import { makeSample } from "./shot/samples";
import type { SampleId, Shot, ShotImage } from "./shot/types";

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

/** Null on the server, while the page wakes up, and when no sample is wanted. */
export function useSample(id: SampleId | null): ShotImage | null {
  const lang = useLocale();
  const fonts = useFonts();
  return useSyncExternalStore(
    never,
    () => (id ? sampleImage(id, lang, fonts) : null),
    () => null,
  );
}

/** The picture of a screenshot before its crop, opened for this moment only. */
export const wholeNow = async ({ source, name }: Shot, fonts: number): Promise<ShotImage> => (source.kind === "sample" ? sampleImage(source.id, locale(), fonts) : (await decode(source.blob, name)).image);
export const pictureNow = async (shot: Shot, fonts: number): Promise<ShotImage> => croppedImage(await wholeNow(shot, fonts), shot.crop);

type Opened = { image: ShotImage | null; failed: boolean };
const WAITING: Opened = { image: null, failed: false };

/** The picture in a file. `image` is null while it is being decoded, and stays so when that has failed. */
export function usePicture(blob: Blob | null, make: (blob: Blob) => Promise<ShotImage>): Opened {
  const [done, setDone] = useState<(Opened & { blob: Blob }) | null>(null);
  useEffect(() => {
    if (!blob) return;
    let active = true;
    make(blob)
      .then((image) => {
        if (active) setDone({ blob, image, failed: false });
      })
      .catch(() => {
        if (active) setDone({ blob, image: null, failed: true });
      });
    return () => {
      active = false;
    };
  }, [blob, make]);
  return done && done.blob === blob ? done : WAITING;
}

const wholePicture = (blob: Blob) => decode(blob, "").then(({ image }) => image);
const smallPicture = (blob: Blob) => decodeSmall(blob, "");
const fileOf = ({ source }: Shot) => (source.kind === "file" ? source.blob : null);
const sampleOf = ({ source }: Shot) => (source.kind === "sample" ? source.id : null);

/** The picture of a screenshot, before and after its crop. */
export function useShotPicture(shot: Shot): { whole: ShotImage | null; image: ShotImage | null; failed: boolean } {
  const sample = useSample(sampleOf(shot));
  const file = usePicture(fileOf(shot), wholePicture);
  const whole = sample ?? file.image;
  const image = useMemo(() => whole && croppedImage(whole, shot.crop), [whole, shot.crop]);
  return { whole, image, failed: file.failed };
}

export const useWholePicture = (blob: Blob | null): Opened => usePicture(blob, wholePicture);

/** A small copy of the part of a screenshot that is used. */
export function useShotPrint(shot: Shot): { image: ShotImage | null; failed: boolean } {
  const sample = useSample(sampleOf(shot));
  const reduced = useMemo(() => sample && reducedImage(sample, 420), [sample]);
  const file = usePicture(fileOf(shot), smallPicture);
  const whole = reduced ?? file.image;
  const image = useMemo(() => whole && croppedImage(whole, shot.crop), [whole, shot.crop]);
  return { image, failed: file.failed };
}
