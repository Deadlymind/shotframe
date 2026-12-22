"use client";
import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Scene } from "@/components/picture/scene";
import { locale, t } from "@/i18n";
import { useMedia, useSeen } from "@/lib/hooks";
import { defaultDoc } from "@/lib/shot/defaults";
import { letterPixels, survivors } from "@/lib/shot/evidence";
import { exportImage } from "@/lib/shot/export";
import { croppedImage } from "@/lib/shot/image";
import { release } from "@/lib/shot/render";
import { makeSample, sampleKeyArea } from "@/lib/shot/samples";
import type { Doc, Rect, RedactAnn, ShotImage } from "@/lib/shot/types";
import { useLocale } from "@/use-locale";

/** The sample is drawn twice as fine as usual, because it is shown larger than usual here. */
const FINE = 2;
type Kind = RedactAnn["type"];
const kinds: { id: Kind; name: string }[] = [
  { id: "blur", name: "Blur" },
  { id: "pixelate", name: "Pixelate" },
  { id: "cover", name: "Cover" },
];

/** A piece of the code sample with the key in it, and where the key is, in its pixels. */
type Exhibit = { image: ShotImage; key: Rect; original: Uint8ClampedArray; letters: Uint32Array };

function makeExhibit(lang: string, across: number): Exhibit | null {
  const whole = makeSample("code", lang, FINE);
  const key = sampleKeyArea();
  const left = Math.max(372, key.x + key.w / 2 - across / 2);
  const image = croppedImage(whole, { x: (left * FINE) / whole.width, y: (104 * FINE) / whole.height, w: (across * FINE) / whole.width, h: (264 * FINE) / whole.height });
  release(whole.source);
  const original = image.source.getContext("2d", { willReadFrequently: true })?.getImageData(0, 0, image.width, image.height).data;
  if (!original) return null;
  const area = { x: Math.round((key.x - left) * FINE), y: Math.round((key.y - 104) * FINE), w: Math.round(key.w * FINE), h: Math.round(key.h * FINE) };
  return { image, key: area, original, letters: letterPixels({ data: original, width: image.width }, area) };
}

/** The picture alone, without frame, shadow or space around it: the file has the pixels of the screenshot. */
function plainDoc(mark: RedactAnn): Doc {
  const doc = defaultDoc();
  return {
    ...doc,
    canvas: { ...doc.canvas, mode: "fit" },
    background: { ...doc.background, kind: "transparent" },
    frame: { ...doc.frame, kind: "none" },
    layout: { ...doc.layout, padding: 0, inset: 0, radius: 0 },
    shadow: { ...doc.shadow, preset: "none" },
    annotations: [mark],
  };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const LEAST = 0.03;
type Grip = { corner: string | null; x: number; y: number; box: Rect };

/** Moves or resizes the box and keeps it inside the picture. */
function reshape({ corner, box }: Pick<Grip, "corner" | "box">, dx: number, dy: number): Rect {
  if (!corner) return { ...box, x: clamp(box.x + dx, 0, 1 - box.w), y: clamp(box.y + dy, 0, 1 - box.h) };
  let [x0, y0, x1, y1] = [box.x, box.y, box.x + box.w, box.y + box.h];
  if (corner.includes("w")) x0 = clamp(x0 + dx, 0, x1 - LEAST);
  if (corner.includes("e")) x1 = clamp(x1 + dx, x0 + LEAST, 1);
  if (corner.includes("n")) y0 = clamp(y0 + dy, 0, y1 - LEAST);
  if (corner.includes("s")) y1 = clamp(y1 + dy, y0 + LEAST, 1);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

type Finding = { left: number; all: number };

/** A box over a made-up key. After every move the PNG is written, opened again and searched for the key. */
export function Redaction() {
  const lang = useLocale();
  const section = useRef<HTMLElement>(null);
  const seen = useSeen(section, "600px");
  const narrow = useMedia("(max-width: 760px)");
  const exhibit = useMemo(() => (seen ? makeExhibit(lang, narrow ? 330 : 620) : null), [seen, lang, narrow]);
  const [kind, setKind] = useState<Kind>("pixelate");
  const [moved, setMoved] = useState<{ for: Exhibit; box: Rect } | null>(null);

  // It starts on the last part of the key, so that there is something to finish.
  const start = useMemo<Rect | null>(() => {
    if (!exhibit) return null;
    const { image, key } = exhibit;
    return { x: (key.x + key.w * 0.56) / image.width, y: (key.y - 14) / image.height, w: (key.w * 0.44 + 26) / image.width, h: (key.h + 26) / image.height };
  }, [exhibit]);
  const box = moved && moved.for === exhibit ? moved.box : start;
  const setBox = (next: Rect) => {
    if (exhibit) setMoved({ for: exhibit, box: next });
  };
  const doc = useMemo(() => (box ? plainDoc({ id: "box", type: kind, color: "#8e9bff", strength: 14, ...box }) : null), [box, kind]);

  const zoom = useRef<HTMLCanvasElement>(null);
  const [found, setFound] = useState<Finding | null>(null);
  const waiting = useRef<{ exhibit: Exhibit; doc: Doc } | null>(null);
  const busy = useRef(false);
  /** One file after the other, and always the newest state next: dragging never queues up work. */
  const inspect = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    while (waiting.current) {
      const { exhibit: piece, doc: wanted } = waiting.current;
      waiting.current = null;
      try {
        const { image, key, original, letters } = piece;
        const file = await exportImage(wanted, { image, bgImage: null }, { format: "png", scale: 1, quality: 1 });
        const opened = await createImageBitmap(file.blob);
        const canvas = document.createElement("canvas");
        canvas.width = opened.width;
        canvas.height = opened.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const glass = zoom.current;
        if (ctx && glass) {
          ctx.drawImage(opened, 0, 0);
          setFound({ left: survivors(original, ctx.getImageData(0, 0, canvas.width, canvas.height).data, letters), all: letters.length });
          const margin = 10;
          const part = { x: key.x - margin, y: key.y - margin, w: key.w + 2 * margin, h: key.h + 2 * margin };
          glass.width = Math.round(part.w);
          glass.height = Math.round(part.h);
          glass.getContext("2d")?.drawImage(canvas, part.x, part.y, part.w, part.h, 0, 0, part.w, part.h);
        }
        opened.close();
        release(canvas);
      } catch {
        setFound(null);
      }
    }
    busy.current = false;
  }, []);
  useEffect(() => {
    if (!exhibit || !doc) return;
    waiting.current = { exhibit, doc };
    void inspect();
  }, [exhibit, doc, inspect]);

  const grip = useRef<Grip | null>(null);
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !box) return;
    const corner = event.target instanceof HTMLElement ? (event.target.dataset.corner ?? null) : null;
    grip.current = { corner, x: event.clientX, y: event.clientY, box };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const bench = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!grip.current || !bench) return;
    setBox(reshape(grip.current, (event.clientX - grip.current.x) / bench.width, (event.clientY - grip.current.y) / bench.height));
  };
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.05 : 0.01;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step * 2], ArrowDown: [0, step * 2] }[event.key];
    if (!by || !box) return;
    event.preventDefault();
    setBox(reshape({ corner: event.altKey ? "se" : null, box }, by[0], by[1]));
  };
  const coverKey = () => {
    if (!exhibit) return;
    const { image, key } = exhibit;
    setBox({ x: (key.x - 12) / image.width, y: (key.y - 12) / image.height, w: (key.w + 24) / image.width, h: (key.h + 22) / image.height });
  };

  const gone = found?.left === 0;
  const figure = (value: number) => value.toLocaleString(locale());
  return (
    <section ref={section} className="hide" aria-labelledby="hide-title">
      <div className="hide-words">
        <h2 id="hide-title">Hidden means gone</h2>
        <p>Move the box over the key. Each time, ShotFrame writes a real PNG, opens it again and counts what is left of the letters.</p>
        <fieldset className="segments">
          <legend className="unseen">How to hide it</legend>
          {kinds.map(({ id, name }) => (
            <label key={id}>
              <input type="radio" className="unseen" name="hide" value={id} checked={kind === id} onChange={() => setKind(id)} />
              <span>{name}</span>
            </label>
          ))}
        </fieldset>
        <p className="quiet">Blurred or pixelated letters can sometimes be guessed from their shapes. For keys and passwords use Cover, which leaves nothing to guess from.</p>
      </div>
      <div className="bench">
        <div className="bench-picture" data-ltr="">
          <Scene doc={doc} assets={{ image: exhibit?.image ?? null, bgImage: null }} label={t("Made-up code with an API key in it")} />
          {box ? (
            <div
              className="hide-box"
              role="group"
              tabIndex={0}
              aria-label="Box that hides the key. Arrow keys move it, Alt with an arrow key changes its size."
              style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
              onPointerDown={grab}
              onPointerMove={pull}
              onPointerUp={() => (grip.current = null)}
              onPointerCancel={() => (grip.current = null)}
              onKeyDown={press}
            >
              {["nw", "ne", "se", "sw"].map((corner) => (
                <i key={corner} data-corner={corner} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className="opened" data-gone={gone || undefined}>
        <canvas ref={zoom} role="img" aria-label="The place of the key in the exported file, enlarged" />
        <p className="opened-count">
          <strong className="num" translate="no">
            {found ? figure(found.left) : "–"}
          </strong>
          <span data-user-content="">{found ? t("of {count} letter pixels are left in the exported PNG", { count: figure(found.all) }) : null}</span>
        </p>
        <button type="button" className="btn" onClick={coverKey}>
          Put the box over the key
        </button>
      </div>
    </section>
  );
}
