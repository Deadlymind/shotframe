"use client";
import { ImageUp } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { filling, pixelRatio, Scene } from "@/components/picture/scene";
import { locale, plural, t } from "@/i18n";
import { firstPicture } from "@/lib/first";
import { calm, type Size, useMounted, useSize } from "@/lib/hooks";
import { drawBackground } from "@/lib/shot/backgrounds";
import { backdropFacts, frameName, shadowName } from "@/lib/shot/describe";
import { computeLayout } from "@/lib/shot/geometry";
import { reducedImage } from "@/lib/shot/image";
import { wallPresets } from "@/lib/shot/presets";
import { createRenderCache, release, renderScene } from "@/lib/shot/render";
import type { Background, Doc, Look, ShotImage, Style } from "@/lib/shot/types";
import { averageBackdrop, backdropColors, CHALK, INK, nightBackground, PERIWINKLE, textOn } from "@/lib/shot/wall";
import { useLocale } from "@/use-locale";
import { Sign } from "./sign";

const bare = { kind: "transparent" } as const;
const MOST = 14;
const LEAST = -MOST;
const hold = (angle: number) => Math.min(MOST, Math.max(LEAST, Math.round(angle * 10) / 10));

/** How far the picture hangs from straight, in words. */
function leaning(angle: number): string {
  if (!angle) return t("Straight");
  const degrees = Math.abs(angle).toLocaleString(locale(), { maximumFractionDigits: 1 });
  return angle < 0 ? t("{degrees}° to the left", { degrees }) : t("{degrees}° to the right", { degrees });
}

type Props = {
  image: ShotImage | null;
  /** The look on the wall, with the angle the visitor has turned the picture to. */
  look: Look;
  lookId: string;
  angle: number;
  /** How many screenshots of their own the visitor has brought. The first of them hangs there. */
  own: number;
  onLook: (id: string) => void;
  onAngle: (angle: number) => void;
  onOpen: () => void;
  onPick: () => void;
  onSample: () => void;
  header: ReactNode;
};

/** The first screen: a painted wall with one picture on it, and eight small frames to choose from. */
export function Shop({ image, look, lookId, angle, own, onLook, onAngle, onOpen, onPick, onSample, header }: Props) {
  useLocale();
  const mounted = useMounted();
  const night = useTheme().resolvedTheme === "dark" && mounted;
  const backdrop = useMemo<Background>(() => (night ? nightBackground(look.background) : look.background), [look.background, night]);
  const paint = useMemo(() => {
    const on = textOn(backdropColors(backdrop) ?? [PERIWINKLE]);
    return { "--wall": averageBackdrop(backdrop) ?? PERIWINKLE, "--on-wall": on, "--off-wall": on === INK ? CHALK : INK } as CSSProperties;
  }, [backdrop]);

  const wall = useRef<HTMLDivElement>(null);
  const painted = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLCanvasElement>(null);
  const cover = useRef<HTMLCanvasElement>(null);
  const [cache] = useState(createRenderCache);
  const room = useSize(wall);
  const place = useSize(picture);
  /** The backdrop and the size the wall was last painted with. */
  const coat = useRef<{ backdrop: Background; room: Size } | null>(null);
  const [hung, setHung] = useState(false);

  useEffect(() => {
    const [paper, frame, old] = [painted.current, picture.current, cover.current];
    if (!paper || !frame || !old || !image || room.w < 1 || place.w < 1) return;
    let roll: Animation | null = null;
    const turn = requestAnimationFrame(() => {
      const ratio = pixelRatio();
      const before = coat.current;
      const rolls = before !== null && before.backdrop !== backdrop && !calm();
      if (rolls) {
        // What hung here a moment ago stays in front and is then rolled over.
        old.width = Math.round(room.w * ratio);
        old.height = Math.round(room.h * ratio);
        const from = paper.getBoundingClientRect();
        const at = frame.getBoundingClientRect();
        const ctx = old.getContext("2d");
        ctx?.scale(ratio, ratio);
        ctx?.drawImage(paper, 0, 0, from.width, from.height);
        ctx?.drawImage(frame, at.left - from.left, at.top - from.top, at.width, at.height);
      }
      if (before?.backdrop !== backdrop || before.room !== room) {
        // Only patterns have edges that need every pixel of the screen.
        const sharp = backdrop.kind === "pattern" ? ratio : 1;
        paper.width = Math.round(room.w * sharp);
        paper.height = Math.round(room.h * sharp);
        const ctx = paper.getContext("2d");
        ctx?.scale(sharp, sharp);
        if (ctx) drawBackground(ctx, backdrop, room.w, room.h, (room.w + room.h) / 3000, null);
        coat.current = { backdrop, room };
      }
      // The canvas is larger than the place of the picture, because its corners swing out when it is turned.
      const spill = -frame.offsetLeft;
      const across = place.w - 2 * spill;
      const doc = filling({ ...look, background: { ...look.background, ...bare }, annotations: [] }, across, place.h - 2 * spill);
      const { W } = computeLayout(doc, image);
      renderScene(frame, doc, { image, bgImage: null }, (across * ratio) / W, { cache, bleed: (spill * W) / across });
      setHung(true);
      if (rolls) {
        roll = old.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 0 100%)" }], { duration: 250, easing: "cubic-bezier(0.35, 0.1, 0.35, 1)", fill: "forwards" });
        roll.onfinish = () => release(old);
      }
    });
    return () => {
      cancelAnimationFrame(turn);
      roll?.finish();
    };
  }, [image, look, backdrop, room, place, cache]);

  // Turning the picture by hand.
  const grip = useRef<{ x: number; y: number; angle: number; rx: number; ry: number } | null>(null);
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    let rx = event.clientX - box.left - box.width / 2;
    let ry = event.clientY - box.top - box.height / 2;
    if (event.pointerType === "touch") {
      // Fingers move sideways here, up and down scrolls the page. Sideways turns best at the top or bottom.
      rx = 0;
      ry = (ry < 0 ? -1 : 1) * box.height * 0.5;
    }
    grip.current = { x: event.clientX, y: event.clientY, angle, rx, ry };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const start = grip.current;
    if (!start) return;
    const reach = Math.max(start.rx ** 2 + start.ry ** 2, (event.currentTarget.clientWidth * 0.3) ** 2);
    const turned = (start.rx * (event.clientY - start.y) - start.ry * (event.clientX - start.x)) / reach;
    onAngle(hold(start.angle + (turned * 180) / Math.PI));
  };
  const letGo = () => {
    if (!grip.current) return;
    grip.current = null;
    // Nobody can hang a picture to a tenth of a degree by hand.
    if (Math.abs(angle) < 0.5) onAngle(0);
  };
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 2 : 0.5;
    const next = { ArrowLeft: angle - step, ArrowDown: angle - step, ArrowRight: angle + step, ArrowUp: angle + step, Home: LEAST, End: MOST }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onAngle(hold(next));
  };

  const small = useMemo(() => image && reducedImage(image, 420), [image]);
  const current = wallPresets.find((preset) => preset.id === lookId) ?? wallPresets[0];
  const facts = backdropFacts(look.background);

  return (
    <div ref={wall} className="shop on-wall" style={mounted ? paint : undefined}>
      <canvas ref={painted} className="shop-paint" aria-hidden="true" />
      <canvas ref={cover} className="shop-cover" aria-hidden="true" />
      {header}
      <main id="main" className="shop-front">
        <Sign>Put a frame on it</Sign>
        <div className="shop-room">
          <div className="shop-words">
            <p aria-live="polite">
              {own > 1 ? (
                <span data-user-content="">{plural(own, "The first of {count} screenshots hangs here. All of them go to the editor with you.", "The first of {count} screenshots hangs here. All of them go to the editor with you.")}</span>
              ) : (
                "Try on one of the eight frames, or drop your own screenshot on this wall. It stays on your device."
              )}
            </p>
            {/* The loud one is the next step: first a picture of one's own, then the editor. */}
            <div className="shop-buttons">
              <button type="button" className={own ? "btn" : "btn btn-main"} onClick={onPick}>
                <ImageUp size={20} aria-hidden="true" />
                <span>{own ? "Use another screenshot" : "Use my own screenshot"}</span>
              </button>
              <Link
                className={own ? "btn btn-main" : "btn"}
                href="/editor/"
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  onOpen();
                }}
              >
                <span key={own > 1 ? "many" : "one"} data-user-content={own > 1 ? "" : undefined}>{own > 1 ? plural(own, "Open {count} screenshot in the editor", "Open {count} screenshots in the editor") : "Open this in the editor"}</span>
              </Link>
            </div>
          </div>
          <div
            className="hang"
            role="slider"
            tabIndex={0}
            aria-label="Angle of the picture"
            aria-valuemin={LEAST}
            aria-valuemax={MOST}
            aria-valuenow={angle}
            aria-valuetext={leaning(angle)}
            data-hung={hung || undefined}
            onPointerDown={grab}
            onPointerMove={pull}
            onPointerUp={letGo}
            onPointerCancel={letGo}
            onKeyDown={press}
          >
            {hung ? null : (
              <picture>
                <source media="(max-width: 1080px)" srcSet={firstPicture("wall-tall")} />
                <img className="first" src={firstPicture("wall-wide")} alt="" fetchPriority="high" />
              </picture>
            )}
            <canvas ref={picture} aria-hidden="true" />
          </div>
          <aside className="placard" aria-label="About this look">
            <h2>{current.name}</h2>
            <dl>
              <div>
                <dt>Backdrop</dt>
                <dd>
                  <span>{facts.name}</span>
                  <span className="chips" aria-hidden="true">
                    {facts.colors.map((color, i) => (
                      <i key={`${color} ${i}`} style={{ background: color }} />
                    ))}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Frame</dt>
                <dd>{frameName(look.frame.kind)}</dd>
              </div>
              <div>
                <dt>Shadow</dt>
                <dd>{shadowName(look.shadow)}</dd>
              </div>
              <div>
                <dt>Hangs</dt>
                <dd>
                  <span className={look.layout.rotate ? "num" : undefined} data-user-content="">
                    {leaning(look.layout.rotate)}
                  </span>
                  {angle ? (
                    <button type="button" className="text-button" onClick={() => onAngle(0)}>
                      Straighten
                    </button>
                  ) : null}
                </dd>
              </div>
            </dl>
            {own > 0 ? (
              <button type="button" className="text-button" onClick={onSample}>
                Back to the sample picture
              </button>
            ) : null}
          </aside>
        </div>
        <fieldset className="shelf">
          <legend className="unseen">Looks</legend>
          {wallPresets.map((preset, i) => (
            <label key={preset.id} className="shelf-item">
              <input type="radio" className="unseen" name="look" value={preset.id} checked={preset.id === lookId} onChange={() => onLook(preset.id)} />
              <span className="pick shelf-frame">
                <i style={{ backgroundImage: `url(${firstPicture("shelf")})`, backgroundPositionX: `${(i / (wallPresets.length - 1)) * 100}%` }} />
                <Thumb style={preset.style} image={small} />
              </span>
              <span className="shelf-name" data-long={isLong(t(preset.name)) || undefined}>
                {preset.name}
              </span>
            </label>
          ))}
        </fieldset>
      </main>
      <div className="skirting" aria-hidden="true" />
    </div>
  );
}

/** Some languages build long words. They are set narrower on a narrow shelf, so that they stay whole. */
const isLong = (name: string): boolean => name.split(/[\s-]+/).some((word) => word.length > 13);

const thumbCanvas = { mode: "custom", presetId: "", width: 1800, height: 1200 } as const;

/** A small print of a built-in look with the picture that hangs on the wall. */
function Thumb({ style, image }: { style: Style; image: ShotImage | null }) {
  const doc = useMemo<Doc>(
    () => ({ ...style, canvas: thumbCanvas, caption: { ...style.caption, enabled: false, title: "", subtitle: "" }, annotations: [] }),
    [style],
  );
  return <Scene doc={doc} assets={{ image, bgImage: null }} />;
}
