// The work in progress as it lies in this browser. The kit stores the look and the marks, and when ShotFrame is open in
// two tabs it puts the version of the other tab aside instead of writing over it. The pictures are stored here, in one
// place for both versions.
import { readKey, removeKey, writeKey } from "@/kit";
import { asideOf } from "@/kit/keep";
import { DRAFT, DRAFT_PICTURES, listOf, noteDraft, picturesOf, type StoredBench, type StoredPictures, unpackBench } from "./draft";
import { HANDOVER } from "./handover";

const OTHER = asideOf(DRAFT);
/** How the kit stores a draft. */
type StoredDraft = { value?: StoredBench };

/** The newest version and the one of another tab, if there are any. */
const versions = () => Promise.all([DRAFT, OTHER].map((key) => readKey<StoredDraft>(key)));

export async function readPictures(): Promise<StoredPictures> {
  return (await readKey<StoredPictures>(DRAFT_PICTURES)) ?? {};
}

let turn: Promise<void> = Promise.resolve();

/**
 * Stores these pictures together with those that the stored versions need, and lets go of all others. What lies there
 * is read each time, because another tab may have changed it. Nothing is written when everything is in its place: the
 * pictures can be many megabytes.
 */
export function storePictures(mine: StoredPictures): Promise<void> {
  turn = turn
    .catch(() => undefined)
    .then(async () => {
      const [there, stored] = await Promise.all([readPictures(), versions()]);
      const wanted = { ...picturesOf(...stored.map((draft) => unpackBench(draft?.value, there))), ...mine };
      if (listOf(wanted) !== listOf(there)) await writeKey(DRAFT_PICTURES, wanted);
    });
  return turn;
}

export async function countWork(): Promise<{ shots: number; other: boolean }> {
  const [newest, other] = await versions();
  return { shots: newest?.value?.shots?.length ?? 0, other: Boolean(other) };
}

export async function clearWork(): Promise<void> {
  await Promise.all([DRAFT, OTHER, DRAFT_PICTURES, HANDOVER].map((key) => removeKey(key)));
  noteDraft(false);
}
