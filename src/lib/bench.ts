import { canvasPresets, defaultLook, defaultStyle, newId } from "./shot/defaults";
import { same } from "./shot/describe";
import { builtInPresets, sameCanvas, wearing } from "./shot/presets";
import { MAX_SHOTS } from "./shot/project";
import type { CanvasSettings, Look, Project, SampleId, Shot } from "./shot/types";

/** What undo reaches: the look, the screenshots and their marks. Which one hangs on the wall is not part of it. */
export type Bench = Omit<Project, "current">;

/** The id is fixed, because the server draws the first screenshot too. */
export const FIRST = "first";

export const sampleShot = (id: SampleId, key = newId()): Shot => ({ id: key, name: id, source: { kind: "sample", id }, crop: null, annotations: [] });

export const freshBench = (sample: SampleId = "dashboard"): Bench => ({ look: defaultLook(), backdrop: null, shots: [sampleShot(sample, FIRST)] });

/** True while nothing but a sample is there and nobody has drawn on it. The first real screenshot takes its place. */
export const onlySample = ({ shots }: Bench): boolean => shots.length === 1 && shots[0].source.kind === "sample" && !shots[0].annotations.length && !shots[0].crop;

/** A look without the turn that anybody can give a picture in passing. */
const upright = (look: Look): Look => ({ ...look, layout: { ...look.layout, rotate: 0 } });

/** True for a bench on which there is no work that could be lost: the sample, in one of the built-in looks. */
export const untouched = (bench: Bench): boolean =>
  onlySample(bench) && !bench.backdrop && builtInPresets.some((preset) => same(upright(bench.look), upright(wearing(defaultLook(), preset, []))));

/**
 * The canvas for the first screenshot. On the wide one that every look starts with, a tall screenshot would be tiny.
 * A canvas that somebody has chosen stays.
 */
export function canvasFor({ width, height }: { width: number; height: number }, canvas: CanvasSettings): CanvasSettings {
  if (height <= width || !sameCanvas(canvas, defaultStyle.canvas)) return canvas;
  const tall = canvasPresets.find(({ id }) => id === "4:5");
  // A whole page would only be a strip on it.
  if (!tall || height > width * 2.4) return { ...canvas, mode: "fit" };
  return { mode: "preset", presetId: tall.id, width: tall.width, height: tall.height };
}

/** How many more screenshots fit. */
export const roomOn = (bench: Bench): number => MAX_SHOTS - (onlySample(bench) ? 0 : bench.shots.length);

export const withShots = (bench: Bench, added: readonly Shot[]): Bench => ({ ...bench, shots: [...(onlySample(bench) ? [] : bench.shots), ...added].slice(0, MAX_SHOTS) });

export const withShot = (bench: Bench, id: string, change: (shot: Shot) => Shot): Bench => ({ ...bench, shots: bench.shots.map((shot) => (shot.id === id ? change(shot) : shot)) });

/** Takes a screenshot away. After the last one the sample hangs there again: the wall is never empty. */
export function withoutShot(bench: Bench, id: string): Bench {
  const shots = bench.shots.filter((shot) => shot.id !== id);
  return { ...bench, shots: shots.length ? shots : [sampleShot("dashboard")] };
}

export const shotOf = (bench: Bench, id: string): Shot => bench.shots.find((shot) => shot.id === id) ?? bench.shots[0];

/** Which screenshot to show after a change: the one that has changed, or the neighbour of one that is gone. */
export function whereToLook(before: Bench, after: Bench, current: string): string {
  const old = new Map(before.shots.map((shot) => [shot.id, shot]));
  const changed = after.shots.filter((shot) => old.get(shot.id) !== shot);
  const there = after.shots.some((shot) => shot.id === current);
  if (there && (!changed.length || changed.some((shot) => shot.id === current))) return current;
  if (changed.length) return changed[0].id;
  const at = before.shots.findIndex((shot) => shot.id === current);
  return after.shots[Math.min(Math.max(0, at), after.shots.length - 1)].id;
}
