"use client";
import { useCallback, useMemo, useState } from "react";
import { useTheme } from "next-themes";
import { toast } from "@/kit";
import { withShot } from "@/lib/bench";
import { PHONE, useMedia, useMounted, useSay } from "@/lib/hooks";
import { useShotPicture, useWholePicture } from "@/lib/pictures";
import { withoutHidden } from "@/lib/shot/clean";
import { average } from "@/lib/shot/color";
import { annotationColors } from "@/lib/shot/defaults";
import { computeLayout } from "@/lib/shot/geometry";
import { isRedaction } from "@/lib/shot/hide";
import { measurePalette, reducedImage } from "@/lib/shot/image";
import { loadUserPresets, saveUserPresets } from "@/lib/shot/presets";
import { localizedDoc } from "@/lib/shot/text";
import type { Annotation, Assets, Rect, ShotImage, StylePreset, Tool } from "@/lib/shot/types";
import { averageBackdrop, type WallPaint, wallPaint } from "@/lib/shot/wall";
import { type Desk, focusStage, type SectionId } from "./desk";
import { recropped, useActions } from "./use-actions";
import { useBench } from "./use-bench";

const PRINT = 420;
const smaller = (image: ShotImage | null) => image && reducedImage(image, PRINT);

/** Puts the parts of the workspace together: the bench, the pictures, and what the visitor has in hand. */
export function useDeskState(): { desk: Desk; paint: WallPaint } {
  const say = useSay();
  const state = useBench();
  const actions = useActions(state);
  const { bench, shot, edit, preview } = state;
  const { look } = bench;

  const { whole, image, failed } = useShotPicture(shot);
  const wall = useWholePicture(bench.backdrop?.blob ?? null).image;
  const doc = useMemo(() => localizedDoc({ ...look, annotations: shot.annotations }, say), [look, shot.annotations, say]);
  const layout = useMemo(() => computeLayout(doc, image), [doc, image]);
  const assets = useMemo<Assets>(() => ({ image, bgImage: wall }), [image, wall]);
  // A text, so that the prints are only made again when something else is hidden.
  const hidden = JSON.stringify(state.settled.annotations.filter(isRedaction));
  const smallImage = useMemo(() => smaller(image), [image]);
  const smallWall = useMemo(() => smaller(wall), [wall]);
  const small = useMemo<Assets>(() => ({ image: smallImage && withoutHidden(smallImage, JSON.parse(hidden) as Annotation[]), bgImage: smallWall }), [smallImage, smallWall, hidden]);

  const [tool, setTool] = useState<Tool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [color, setColor] = useState(annotationColors[0]);
  const phone = useMedia(PHONE);
  // A wide window starts with the looks. A phone starts with nothing but the wall and the picture.
  const [chosen, setChosen] = useState<SectionId | null>();
  const section = chosen === undefined ? (phone ? null : "look") : chosen;
  const [asked, setAsked] = useState(false);
  const [keeping, setKeeping] = useState(false);
  const [cropping, setCropping] = useState<Rect | null>(null);
  const [away, setAway] = useState(false);
  const [looks, setLooks] = useState<StylePreset[] | null>(null);
  const mounted = useMounted();
  const own = useMemo(() => looks ?? (mounted ? loadUserPresets() : []), [looks, mounted]);
  const selected = doc.annotations.find(({ id }) => id === selectedId) ?? null;

  const night = useTheme().resolvedTheme === "dark" && mounted;
  const wallColor = useMemo(() => wall && average(measurePalette(wall).map(({ hex, share }) => ({ hex, weight: share }))), [wall]);
  const paint = useMemo(() => wallPaint(averageBackdrop(look.background, wallColor ?? undefined), night), [look.background, wallColor, night]);

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    setFresh(null);
    if (id) setKeeping(false);
  }, []);
  const pickTool = (next: Tool) => {
    setTool(next);
    setCropping(null);
    if (next === "select") return;
    select(null);
    setKeeping(false);
  };
  const dress = useCallback<Desk["dress"]>((part, change, label) => edit((now) => ({ ...now, look: { ...now.look, [part]: { ...now.look[part], ...change } } }), label), [edit]);

  const desk: Desk = {
    ...state,
    ...actions,
    look,
    doc,
    layout,
    assets,
    small,
    whole,
    failed,
    looks: own,
    keepLooks: (next) => {
      const kept = saveUserPresets(next);
      if (kept) setLooks(next);
      else toast.error("Could not save presets in this browser's storage.");
      return kept;
    },
    dress,
    draw: (change, label) => edit((now) => withShot(now, shot.id, (one) => ({ ...one, annotations: change(one.annotations) })), label),
    sketch: (change) => preview((now) => withShot(now, shot.id, (one) => ({ ...one, annotations: change(one.annotations) }))),
    tool,
    pickTool,
    selected,
    select,
    fresh,
    write: (id) => {
      select(id);
      setFresh(id);
    },
    color,
    setColor,
    section,
    openSection: (id) => {
      const busy = selected !== null || tool !== "select" || cropping !== null || keeping || (phone && asked);
      setChosen(section === id && !busy ? null : id);
      setAsked(false);
      setKeeping(false);
      pickTool("select");
      select(null);
    },
    resting: chosen === undefined,
    adjusting: !phone || asked,
    setAdjusting: setAsked,
    keeping,
    setKeeping: (on) => {
      if (on) {
        pickTool("select");
        select(null);
      }
      setKeeping(on);
    },
    cropping,
    setCropping: (area) => {
      if (area && !cropping) {
        setTool("select");
        select(null);
        setKeeping(false);
      }
      setCropping(area);
    },
    applyCrop: () => {
      if (whole && cropping) edit((now) => withShot(now, shot.id, (one) => recropped(one, whole, cropping)));
      setCropping(null);
      focusStage();
    },
    away,
    setAway,
  };
  return { desk, paint };
}
