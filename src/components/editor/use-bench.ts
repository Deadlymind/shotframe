"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast, type ToastOptions, useDraft, useHistory } from "@/kit";
import { type Bench, FIRST, freshBench, shotOf, whereToLook } from "@/lib/bench";
import { DRAFT, listOf, noteDraft, packBench, picturesOf, type StoredBench, type StoredPictures, unpackBench } from "@/lib/draft";
import { takeHandover } from "@/lib/handover";
import { useReturns } from "@/lib/hooks";
import { readPictures, storePictures } from "@/lib/kept";
import { isSampleId } from "@/lib/shot/samples";
import type { Project, Shot } from "@/lib/shot/types";

/** How far undo reaches. */
const STEPS = 120;
/** The message that offers to take the last step back. There is never more than one. */
const LAST_STEP = "last-step";

export type BenchState = {
  /** What is on screen, together with a drag that is still going on. */
  bench: Bench;
  shot: Shot;
  /** False until the browser has been asked for the work of last time. */
  opened: boolean;
  /** Resolves when it has been. Files that arrive earlier wait for this. */
  whenOpened: Promise<void>;
  savedAt: number | null;
  /** This browser does not keep anything. */
  refused: boolean;
  /** One step for undo. Changes with the same label that follow each other quickly are one step together. */
  edit: (change: (bench: Bench) => Bench, label?: string) => void;
  /** Shows a change while the pointer is still down. It always starts from the last finished step. */
  preview: (change: (bench: Bench) => Bench) => void;
  /** Turns what the preview shows into one step. */
  commit: () => void;
  cancel: () => void;
  undo: () => void;
  redo: () => void;
  /** For the message about a step that has just been made: a button that takes it back. */
  takeBack: () => Pick<ToastOptions, "id" | "action">;
  canUndo: boolean;
  canRedo: boolean;
  show: (id: string) => void;
  /** Puts another project in the place of this one. That is one step, too. */
  exchange: (project: Project) => void;
};

const benchOf = ({ look, backdrop, shots }: Project): Bench => ({ look, backdrop, shots });
/** Without its pictures nothing can be shown, so null then. */
const wholeOf = async (stored: StoredBench): Promise<Project | null> => unpackBench(stored, await readPictures().catch((): StoredPictures => ({})));

/** What this visit starts with: the draft of last time, and what the home page or a link asks for. */
async function whatWasHere(found: StoredBench | null): Promise<{ last: Project | null; next: Project | null; keep: boolean }> {
  const handed = await takeHandover();
  const last = found && (await wholeOf(found));
  const address = new URL(location.href);
  const sample = address.searchParams.get("sample");
  if (sample !== null) {
    // Otherwise every reload would put the sample in the place of the work.
    address.searchParams.delete("sample");
    history.replaceState(history.state, "", address);
  }
  return { last, next: handed ?? (isSampleId(sample) ? { ...freshBench(sample), current: FIRST } : null), keep: Boolean(last ?? handed) };
}

function makeGate(): { promise: Promise<void>; open: () => void } {
  let open = () => undefined as void;
  const promise = new Promise<void>((done) => {
    open = done;
  });
  return { promise, open };
}

export function useBench(): BenchState {
  const { value, set, undo, redo, canUndo, canRedo, reset } = useHistory<Bench>(freshBench, STEPS);
  const [current, setCurrent] = useState(FIRST);
  const [live, setLive] = useState<Bench | null>(null);

  // Undo and redo turn to the screenshot they change, and so does everything that adds one.
  const [followed, setFollowed] = useState(value);
  if (followed !== value) {
    setFollowed(value);
    setCurrent(whereToLook(followed, value, current));
  }

  // The button in a message always takes back the newest step. So the message goes when another step follows, when its
  // own has been taken back some other way, and when the visitor leaves the page.
  const offered = useRef<{ result: Bench | null } | null>(null);
  useEffect(() => {
    const step = offered.current;
    if (!step) return;
    if (!step.result) step.result = value;
    else if (step.result !== value) {
      offered.current = null;
      toast.dismiss(LAST_STEP);
    }
  }, [value]);
  useEffect(() => () => toast.dismiss(LAST_STEP), []);
  const stepBack = useCallback(() => {
    setLive(null);
    undo();
  }, [undo]);
  const takeBack = useCallback(() => {
    offered.current = { result: null };
    return { id: LAST_STEP, action: { label: "Undo", onClick: stepBack } };
  }, [stepBack]);
  const exchange = useCallback(
    (project: Project) => {
      setLive(null);
      set(benchOf(project));
      setCurrent(project.current);
    },
    [set],
  );

  const [found, setFound] = useState<StoredBench | null>(null);
  const [opened, setOpened] = useState(false);
  const [restored, setRestored] = useState(false);
  const [full, setFull] = useState(false);
  const [gate] = useState(makeGate);
  const worth = opened && (restored || canUndo || canRedo);
  const stored = useMemo(() => (worth ? packBench(value, current) : null), [worth, value, current]);
  const turnTo = useCallback(
    async (version: StoredBench) => {
      const project = await wholeOf(version);
      if (project) exchange(project);
      else toast.error("That version is no longer in this browser.");
    },
    [exchange],
  );
  // First comes the work of last time. After that only what the visitor asks for: the version of another tab.
  const draft = useDraft<StoredBench>(DRAFT, stored, opened ? (version) => void turnTo(version) : setFound);
  const { savedAt } = draft;

  // Again after each save, because another tab may have cleared everything.
  useEffect(() => {
    if (opened) noteDraft(worth);
  }, [opened, worth, savedAt]);
  // The pictures go into the store as soon as one is new. After each save they are looked at once more: only then is it
  // certain which of them are still needed. And whenever the visitor comes back here, because the other tab may have
  // thrown out one of ours, and this one may be closed right after the next change.
  const returns = useReturns();
  const looked = useRef("");
  useEffect(() => {
    if (!worth) return;
    const pictures = picturesOf(value);
    const now = `${returns} ${savedAt} ${listOf(pictures)}`;
    if (now === looked.current) return;
    looked.current = now;
    storePictures(pictures).then(
      () => setFull(false),
      () => setFull(true),
    );
  }, [worth, value, savedAt, returns]);

  useEffect(() => {
    if (!draft.ready || opened) return;
    let active = true;
    void whatWasHere(found).then(({ last, next, keep }) => {
      if (!active) return;
      const start = last ?? next;
      if (start) {
        reset(benchOf(start));
        setCurrent(start.current);
        setRestored(keep);
      }
      if (last && next) {
        set(benchOf(next));
        setCurrent(next.current);
        toast.info("The work you had here is kept.", { action: { label: "Bring it back", onClick: () => exchange(last) } });
      }
      setOpened(true);
      gate.open();
    });
    return () => {
      active = false;
    };
  }, [draft.ready, opened, found, reset, set, exchange, gate]);

  const refused = draft.refused || full;
  const edit = useCallback<BenchState["edit"]>(
    (change, label) => {
      setLive(null);
      set(change, label);
    },
    [set],
  );
  const cancel = useCallback(() => setLive(null), []);
  const bench = live ?? value;

  return {
    bench,
    shot: shotOf(bench, current),
    opened,
    whenOpened: gate.promise,
    savedAt,
    refused,
    edit,
    preview: (change) => setLive(change(value)),
    commit: () => {
      if (live) edit(() => live);
    },
    cancel,
    undo: stepBack,
    redo: () => {
      setLive(null);
      redo();
    },
    takeBack,
    canUndo,
    canRedo,
    show: setCurrent,
    exchange,
  };
}
