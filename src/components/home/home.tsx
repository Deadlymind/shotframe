"use client";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { SiteHeader, SkipLink } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { plural, t } from "@/i18n";
import { type How, toast, useIntake } from "@/kit";
import { openShots } from "@/lib/arrivals";
import { canvasFor, sampleShot } from "@/lib/bench";
import { giveToEditor } from "@/lib/handover";
import { IMAGE_ACCEPT, useSample } from "@/lib/pictures";
import { applyStyle, defaultLook } from "@/lib/shot/defaults";
import { wallPresets } from "@/lib/shot/presets";
import type { Background, Look, Shot, ShotImage } from "@/lib/shot/types";
import { shotTitle } from "@/lib/titles";
import { useLocale } from "@/use-locale";
import { ContactSheet } from "./contact-sheet";
import { Paint } from "./paint";
import { Redaction } from "./redaction";
import { Shop } from "./shop";
import "@/styles/home.css";

/** The screenshots of the visitor. The first one hangs on the wall, and all of them go along to the editor. */
type Own = { image: ShotImage; shots: Shot[] };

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

  const take = async (files: File[], how: How) => {
    const arrived = await openShots(files, how);
    if (!arrived.length) return;
    setOwn({ image: arrived[0].image, shots: arrived.map(({ shot }) => shot) });
    setAngle(0);
    window.scrollTo({ top: 0 });
    const shrunk = arrived.filter(({ reduced }) => reduced).length;
    const news = [
      arrived.length > 1 && plural(arrived.length, "The first of {count} screenshots hangs here. All of them go to the editor with you.", "The first of {count} screenshots hangs here. All of them go to the editor with you."),
      shrunk > 0 && plural(shrunk, "{count} picture was very large, so it was scaled down.", "{count} pictures were very large, so they were scaled down."),
    ].filter(Boolean);
    if (news.length) toast.info(news[0], { id: "hung", description: news[1] || undefined });
  };
  const intake = useIntake({
    accept: IMAGE_ACCEPT,
    multiple: true,
    dropText: t("Drop screenshots to frame them"),
    onFiles: (files, how) => void take(files, how),
  });

  /** Goes to the editor with the picture and the look as they are here. */
  const open = useCallback(
    async (changes: Partial<Look> = {}) => {
      const shots = own?.shots ?? [sampleShot("dashboard")];
      const canvas = own ? canvasFor(own.image, look.canvas) : look.canvas;
      try {
        await giveToEditor({ look: { ...look, ...changes, canvas }, backdrop: null, shots, current: shots[0].id });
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
        own={own?.shots.length ?? 0}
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
      <ContactSheet image={image} look={base} name={own ? shotTitle(own.shots[0]) : null} />
      <SiteFooter />
    </>
  );
}
