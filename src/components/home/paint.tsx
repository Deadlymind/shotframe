"use client";
import { type CSSProperties, useMemo, useRef, useState } from "react";
import { Coat } from "@/components/picture/coat";
import { Scene } from "@/components/picture/scene";
import { locale } from "@/i18n";
import { firstPaints, firstPicture, firstTones } from "@/lib/first";
import { useSeen } from "@/lib/hooks";
import { measurePalette } from "@/lib/shot/image";
import { suggestBackdrops, type Suggestion } from "@/lib/shot/palette";
import type { Background, Doc, Look, ShotImage } from "@/lib/shot/types";
import { textOn } from "@/lib/shot/wall";
import { useLocale } from "@/use-locale";

type Props = { image: ShotImage | null; look: Look; onOpen: (background: Partial<Background>) => void };

/** Measures the colours of the picture and opens five paints mixed from them, one at a time. */
export function Paint({ image, look, onOpen }: Props) {
  useLocale();
  const section = useRef<HTMLElement>(null);
  const seen = useSeen(section);
  const [picked, setPicked] = useState<Suggestion["id"]>("accent");
  const palette = useMemo(() => (image && seen ? measurePalette(image) : null), [image, seen]);
  const paints = useMemo(() => (palette?.length ? suggestBackdrops(palette, image?.edgeColor) : firstPaints), [palette, image]);
  const chosen = paints.find((paint) => paint.id === picked) ?? paints[0];
  const tones = (palette?.length ? palette : firstTones).filter(({ share }) => share >= 0.001);
  const percent = (share: number) => share.toLocaleString(locale(), { style: "percent", maximumFractionDigits: share < 0.1 ? 1 : 0 });

  return (
    <section ref={section} className="mix" aria-labelledby="mix-title">
      <div className="mix-words">
        <h2 id="mix-title">Paint mixed from the picture</h2>
        <p>ShotFrame counts the colours of the screenshot and mixes five backdrops that suit them. Put your own picture on the wall and these change with it.</p>
      </div>
      <div className="tones">
        <div className="tones-share" aria-hidden="true">
          {tones.map(({ hex, share }) => (
            <i key={hex} style={{ flexGrow: share, background: hex }} />
          ))}
        </div>
        <ol aria-label="Main colours of the picture">
          {tones.map(({ hex, share }) => (
            <li key={hex} className="num" translate="no">
              <i style={{ background: hex }} />
              <span dir="ltr">{hex}</span> <strong>{percent(share)}</strong>
            </li>
          ))}
        </ol>
      </div>
      <fieldset className="strips">
        <legend className="unseen">Backdrops mixed from the picture</legend>
        {paints.map((paint) => (
          <Strip key={paint.id} paint={paint} open={paint === chosen} look={look} image={seen ? image : null} onPick={() => setPicked(paint.id)} />
        ))}
      </fieldset>
      <button type="button" className="btn btn-main" onClick={() => onOpen(chosen.background)}>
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
      {/* As wide as an open strip. A closed one shows a part of it. */}
      <Coat background={background} className="strip-coat" />
      {open ? (
        <span className="strip-picture">
          <Scene doc={doc} assets={{ image, bgImage: null }} fill first={firstPicture("strip")} />
        </span>
      ) : null}
      <span className="strip-name">
        <strong>{paint.name}</strong>
        <span className="num" translate="no">
          <bdi dir="ltr">{paint.colors.join(" ")}</bdi>
        </span>
      </span>
    </label>
  );
}
