"use client";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { pixelRatio, Scene } from "@/components/picture/scene";
import { locale } from "@/i18n";
import { useSeen, useSize } from "@/lib/hooks";
import { drawBackground } from "@/lib/shot/backgrounds";
import { measurePalette } from "@/lib/shot/image";
import { suggestBackdrops, type Suggestion } from "@/lib/shot/palette";
import type { Background, Doc, Look, ShotImage } from "@/lib/shot/types";
import { textOn } from "@/lib/shot/wall";
import { useLocale } from "@/use-locale";

/** The backdrop itself, painted by the engine. It is as wide as an open strip; a closed one shows a part of it. */
function Coat({ background }: { background: Background }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { w, h } = useSize(canvas);
  useEffect(() => {
    const target = canvas.current;
    if (!target || w < 1) return;
    const ratio = pixelRatio();
    target.width = Math.round(w * ratio);
    target.height = Math.round(h * ratio);
    const ctx = target.getContext("2d");
    ctx?.scale(ratio, ratio);
    if (ctx) drawBackground(ctx, background, w, h, (w + h) / 2400, null);
  }, [background, w, h]);
  return <canvas ref={canvas} className="strip-coat" aria-hidden="true" />;
}

type Props = { image: ShotImage | null; look: Look; onOpen: (background: Partial<Background>) => void };

/** Measures the colours of the picture and opens five paints mixed from them, one at a time. */
export function Paint({ image, look, onOpen }: Props) {
  useLocale();
  const section = useRef<HTMLElement>(null);
  const seen = useSeen(section);
  const [picked, setPicked] = useState<Suggestion["id"]>("accent");
  const palette = useMemo(() => (image && seen ? measurePalette(image) : []), [image, seen]);
  const paints = useMemo(() => (palette.length ? suggestBackdrops(palette, image?.edgeColor) : []), [palette, image]);
  const chosen = paints.find((paint) => paint.id === picked) ?? paints[0];
  const percent = (share: number) => share.toLocaleString(locale(), { style: "percent", maximumFractionDigits: share < 0.1 ? 1 : 0 });

  return (
    <section ref={section} className="mix" aria-labelledby="mix-title">
      <div className="mix-words">
        <h2 id="mix-title">Paint mixed from the picture</h2>
        <p>ShotFrame counts the colours of the screenshot and mixes five backdrops that suit them. Put your own picture on the wall and these change with it.</p>
      </div>
      <ol className="tones" aria-label="Main colours of the picture">
        {palette.map(({ hex, share }) => (
          <li key={hex} style={{ "--part": Math.max(share, 0.035), background: hex, color: textOn([hex]) } as CSSProperties}>
            <span className="num" translate="no">
              {hex}
              <br />
              {percent(share)}
            </span>
          </li>
        ))}
      </ol>
      <fieldset className="strips">
        <legend className="unseen">Backdrops mixed from the picture</legend>
        {paints.map((paint) => (
          <Strip key={paint.id} paint={paint} open={paint === chosen} look={look} image={image} onPick={() => setPicked(paint.id)} />
        ))}
      </fieldset>
      <button type="button" className="btn btn-main" disabled={!chosen} onClick={() => chosen && onOpen(chosen.background)}>
        Open with this backdrop
      </button>
    </section>
  );
}

function Strip({ paint, open, look, image, onPick }: { paint: Suggestion; open: boolean; look: Look; image: ShotImage | null; onPick: () => void }) {
  const background = useMemo<Background>(() => ({ ...look.background, ...paint.background }), [look.background, paint]);
  const doc = useMemo<Doc>(() => ({ ...look, background: { ...background, kind: "transparent" }, annotations: [] }), [look, background]);
  return (
    <label className="strip" data-open={open || undefined} style={{ "--paint": paint.colors[0], "--on-paint": textOn(paint.colors) } as CSSProperties}>
      <input type="radio" className="unseen" name="paint" value={paint.id} checked={open} onChange={onPick} />
      <Coat background={background} />
      {open ? (
        <span className="strip-picture">
          <Scene doc={doc} assets={{ image, bgImage: null }} fill />
        </span>
      ) : null}
      <span className="strip-name">
        <strong>{paint.name}</strong>
        <span className="num" translate="no">
          {paint.colors.join(" ")}
        </span>
      </span>
    </label>
  );
}
