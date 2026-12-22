import { plural, t } from "@/i18n";
import { type How, toast } from "@/kit";
import { decode } from "./decode";
import { newId } from "./shot/defaults";
import { ownCopy, stemOf } from "./shot/image";
import { MAX_SHOTS } from "./shot/project";
import type { Shot, ShotImage } from "./shot/types";

/** A file that has become a screenshot. `reduced` says that it was too large to be kept as it was. */
export type Arrival = { shot: Shot; image: ShotImage; reduced: boolean };
type Refusal = { name: string; reason: string };

/** What went wrong with a file, in words for the visitor. */
export const reasonOf = (error: unknown): string => (error instanceof Error && error.name === "Error" ? error.message : "That file could not be read as an image.");

/**
 * Opens files as screenshots, one after the other, so that sixty of them never have to fit into memory at once.
 * `room` is how many more there is a place for. What cannot be used is said at once, with the reason.
 */
export async function openShots(files: readonly File[], how: How, room = MAX_SHOTS): Promise<Arrival[]> {
  const wanted = files.slice(0, room);
  const arrived: Arrival[] = [];
  const refused: Refusal[] = [];
  for (const [i, file] of wanted.entries()) {
    if (wanted.length > 3) toast.info(t("Opening {done} of {count}", { done: i + 1, count: wanted.length }), { id: "adding", duration: Number.POSITIVE_INFINITY });
    try {
      const blob = await ownCopy(file);
      const picture = await decode(blob, file.name);
      // Browsers call every picture on the clipboard "image.png".
      const nameless = how === "pasted" && /^image\.\w+$/i.test(file.name);
      arrived.push({ ...picture, shot: { id: newId(), name: nameless ? "pasted-screenshot" : stemOf(file.name) || "screenshot", ...(nameless ? { label: "Pasted screenshot" as const } : {}), source: { kind: "file", blob }, crop: null, annotations: [] } });
    } catch (error) {
      refused.push({ name: file.name, reason: reasonOf(error) });
    }
  }
  toast.dismiss("adding");
  if (refused.length === 1) toast.error(refused[0].reason, { description: refused[0].name });
  else if (refused.length) toast.error(plural(refused.length, "{count} file could not be opened", "{count} files could not be opened"), { description: refused.map(({ name }) => name).join(", ") });
  if (files.length > room) toast.info(t("There is room for {count} screenshots. The rest was left out.", { count: MAX_SHOTS }));
  return arrived;
}
