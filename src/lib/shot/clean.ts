import { encode } from "./export";
import { hiddenCopy, isRedaction, veilsOf } from "./hide";
import { imageFromCanvas } from "./image";
import { release } from "./render";
import type { Annotation, Project, Shot, ShotImage } from "./types";

/** True when a screenshot holds more than its picture shows: something is hidden in it, or it is cropped. */
export const holdsMore = ({ crop, annotations }: Shot): boolean => crop !== null || annotations.some(isRedaction);

/** Reducing a picture spreads each of its pixels this far. */
const SPREAD = 2;

/** A small copy of a screenshot without what is hidden in the large one. */
export function withoutHidden(small: ShotImage, annotations: readonly Annotation[]): ShotImage {
  const veils = veilsOf(annotations, small.width, small.height, SPREAD);
  return veils.length ? { ...imageFromCanvas(hiddenCopy(small, veils, null).canvas, small.name), edgeColor: small.edgeColor } : small;
}

/**
 * The project with pictures that hold nothing but what can be seen. Hidden areas become part of the picture and the
 * rest of a crop is cut off, so nobody who gets the file can bring them back. All other marks stay marks.
 * `pictureOf` gives the cropped picture, `titleOf` the name, because a sample has none of its own.
 */
export async function onlyVisible(project: Project, pictureOf: (shot: Shot) => Promise<ShotImage>, titleOf: (shot: Shot) => string): Promise<Project> {
  const shots: Shot[] = [];
  for (const shot of project.shots) {
    if (!holdsMore(shot)) {
      shots.push(shot);
      continue;
    }
    const image = await pictureOf(shot);
    const { canvas } = hiddenCopy(image, veilsOf(shot.annotations, image.width, image.height), null);
    const blob = await encode(canvas, "image/png");
    release(canvas);
    if (!blob) throw new Error("The browser could not encode the image.");
    shots.push({ id: shot.id, name: titleOf(shot), source: { kind: "file", blob }, crop: null, annotations: shot.annotations.filter((mark) => !isRedaction(mark)) });
  }
  return { ...project, shots };
}
