"use client";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { t } from "@/i18n";
import { toast, useIntake } from "@/kit";
import { giveToEditor } from "@/lib/handover";
import { IMAGE_ACCEPT, useSample } from "@/lib/pictures";
import { applyStyle, defaultLook, newId } from "@/lib/shot/defaults";
import { loadImage, ownCopy, stemOf } from "@/lib/shot/image";
import { wallPresets } from "@/lib/shot/presets";
import type { Background, Look, Shot, ShotImage } from "@/lib/shot/types";
import { useLocale } from "@/use-locale";
import { ContactSheet } from "./contact-sheet";
import { Paint } from "./paint";
import { Redaction } from "./redaction";
import { Shop } from "./shop";
import "@/styles/home.css";

/** A screenshot of the visitor: the picture to draw and the file to hand on. */
type Own = { image: ShotImage; blob: Blob; name: string };

/** The first picture hangs crooked, as every picture does until somebody straightens it. */
const CROOKED = -2.4;

export function Home() {
  useLocale();
  const router = useRouter();
  const sample = useSample("dashboard");
  const [own, setOwn] = useState<Own | null>(null);
  const [lookId, setLookId] = useState(wallPresets[0].id);
  const [angle, setAngle] = useState(CROOKED);
  const image = own?.image ?? sample;

  const base = useMemo(() => {
    const preset = wallPresets.find((one) => one.id === lookId) ?? wallPresets[0];
    return applyStyle(defaultLook(), preset.style, true);
  }, [lookId]);
  const look = useMemo<Look>(() => ({ ...base, layout: { ...base.layout, rotate: Math.round((base.layout.rotate + angle) * 10) / 10 } }), [base, angle]);

  const take = async (file: File) => {
    try {
      const blob = await ownCopy(file);
      const { image: picture } = await loadImage(blob, file.name);
      setOwn({ image: picture, blob, name: stemOf(file.name) || "screenshot" });
      setAngle(0);
      window.scrollTo({ top: 0 });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("That file could not be read as an image."));
    }
  };
  const intake = useIntake({
    accept: IMAGE_ACCEPT,
    dropText: t("Drop the screenshot to frame it"),
    onFiles: ([file]) => void take(file),
  });

  /** Goes to the editor with the picture and the look as they are here. */
  const open = useCallback(
    async (changes: Partial<Look> = {}) => {
      const source: Shot["source"] = own ? { kind: "file", blob: own.blob } : { kind: "sample", id: "dashboard" };
      const id = newId();
      try {
        await giveToEditor({ look: { ...look, ...changes }, backdrop: null, shots: [{ id, name: own?.name ?? "dashboard", source, crop: null, annotations: [] }], current: id });
      } catch {
        if (own) {
          toast.error(t("This browser does not let the page keep files, so your screenshot cannot travel with you."), { description: t("Open the editor and add it there.") });
          return;
        }
      }
      router.push("/editor/");
    },
    [look, own, router],
  );

  return (
    <>
      <SkipLink />
      {intake.field}
      <Shop
        image={image}
        look={look}
        lookId={lookId}
        angle={angle}
        own={own !== null}
        onLook={(id) => {
          setLookId(id);
          // Whoever puts on another frame hangs the picture straight again.
          setAngle(0);
        }}
        onAngle={setAngle}
        onOpen={() => void open()}
        onPick={intake.pick}
        onSample={() => setOwn(null)}
        header={<SiteHeader />}
      />
      <Paint image={image} look={base} onOpen={(background: Partial<Background>) => void open({ background: { ...look.background, ...background } })} />
      <Redaction />
      <ContactSheet image={image} look={base} name={own?.name ?? "dashboard"} />
      <SiteFooter />
    </>
  );
}
