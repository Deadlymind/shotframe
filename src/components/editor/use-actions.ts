"use client";
import { useEffect, useMemo, useRef } from "react";
import { plural, rtl, t } from "@/i18n";
import { fileName, type How, save, toast } from "@/kit";
import { type Bench, FIRST, freshBench, onlySample, roomOn, sampleShot, withoutShot, withShot, withShots } from "@/lib/bench";
import { decode } from "@/lib/decode";
import { remapAnnotations, tidyCrop, within } from "@/lib/shot/crop";
import { newId } from "@/lib/shot/defaults";
import { croppedImage, findTrim, ownCopy, stemOf } from "@/lib/shot/image";
import { MAX_SHOTS, packProject, PROJECT_ENDING, unpackProject } from "@/lib/shot/project";
import { samples } from "@/lib/shot/samples";
import type { Project, Rect, SampleId, Shot, ShotImage } from "@/lib/shot/types";
import type { BenchState } from "./use-bench";

/** "1440 × 900", kept in this order in right-to-left languages too. */
export function sizeText({ width, height }: { width: number; height: number }): string {
  const size = `${width} × ${height}`;
  return rtl() ? `\u2066${size}\u2069` : size;
}

/** The name of a screenshot as it is. Names that the app has given are translated. */
export function givenName(shot: Shot): string {
  if (shot.label) return t(shot.label);
  const { source, name } = shot;
  const sample = source.kind === "sample" && source.id === name ? samples.find(({ id }) => id === name) : undefined;
  return sample ? t(sample.label) : name;
}

/** What to call it, even after somebody has emptied its name. */
export const shotTitle = (shot: Shot): string => givenName(shot).trim() || t("Screenshot");

/** A border narrower than this is not worth a question. */
const WORTH_TRIMMING = 0.03;
const worthTrimming = (area: Rect) => Math.max(area.x, area.y, 1 - area.x - area.w, 1 - area.y - area.h) >= WORTH_TRIMMING;

const reasonOf = (error: unknown) => (error instanceof Error && error.name === "Error" ? error.message : "That file could not be read as an image.");
const isProject = (file: File) => file.name.toLowerCase().endsWith(`.${PROJECT_ENDING}`);

/** Gives a screenshot another crop and keeps its marks on the same pixels. */
export function recropped(shot: Shot, whole: { width: number; height: number }, area: Rect | null): Shot {
  const crop = tidyCrop(whole, area);
  return { ...shot, crop, annotations: remapAnnotations(shot.annotations, whole, shot.crop, crop) };
}

export type Actions = {
  /** Files from the picker, a drop, a paste, the system or another app. */
  take: (files: File[], how: How) => Promise<void>;
  pasteFromClipboard: () => Promise<void>;
  addSample: (id: SampleId) => void;
  replaceShot: (id: string, file: File) => Promise<void>;
  removeShot: (shot: Shot) => void;
  rename: (id: string, name: string) => void;
  /** Takes away borders of one plain colour. */
  trim: (shot: Shot, whole: ShotImage) => void;
  setBackdrop: (file: File) => Promise<void>;
  removeBackdrop: () => void;
  openProject: (file: File) => Promise<void>;
  saveProject: () => Promise<void>;
  startAgain: () => void;
};

/** What can be done with whole screenshots and projects. Everything that takes something away can be undone. */
export function useActions(state: BenchState): Actions {
  // Files take a while to open, and the bench may have changed by then.
  const now = useRef(state);
  useEffect(() => {
    now.current = state;
  });

  return useMemo<Actions>(() => {
    const edit = (change: (bench: Bench) => Bench) => now.current.edit(change);
    const takeBack = () => now.current.takeBack();
    const project = (): Project => ({ ...now.current.bench, current: now.current.shot.id });
    /** For the message about a whole project that has gone: a button that brings it back, whatever has been done since. */
    const bringBack = (before: Project, label: string) => ({ action: { label, onClick: () => now.current.exchange(before) } });

    const trim: Actions["trim"] = (shot, whole) => {
      const inner = findTrim(croppedImage(whole, shot.crop));
      if (!inner) {
        toast.info("There is no plain border around this screenshot.");
        return;
      }
      edit((bench) => withShot(bench, shot.id, (one) => recropped(one, whole, within(shot.crop, inner))));
      toast.success("Trimmed the plain border", takeBack());
    };

    const openProject: Actions["openProject"] = async (file) => {
      try {
        const next = await unpackProject(file);
        const [before, lost] = [project(), !onlySample(now.current.bench)];
        now.current.exchange(next);
        toast.success(t("Opened {name}", { name: file.name }), lost ? bringBack(before, "Bring back the last one") : undefined);
      } catch (error) {
        toast.error(reasonOf(error));
      }
    };

    const addShots = async (files: readonly File[], how: How) => {
      const room = roomOn(now.current.bench);
      const wanted = files.slice(0, room);
      const shots: Shot[] = [];
      const bad: { name: string; reason: string }[] = [];
      let last: { image: ShotImage; reduced: boolean } | null = null;
      for (const [i, file] of wanted.entries()) {
        if (wanted.length > 3) toast.info(t("Opening {done} of {count}", { done: i + 1, count: wanted.length }), { id: "adding", duration: Number.POSITIVE_INFINITY });
        try {
          const blob = await ownCopy(file);
          last = await decode(blob, file.name);
          // Browsers call every picture on the clipboard "image.png".
          const nameless = how === "pasted" && /^image\.\w+$/i.test(file.name);
          shots.push({ id: newId(), name: nameless ? "pasted-screenshot" : stemOf(file.name) || "screenshot", ...(nameless ? { label: "Pasted screenshot" as const } : {}), source: { kind: "file", blob }, crop: null, annotations: [] });
        } catch (error) {
          bad.push({ name: file.name, reason: reasonOf(error) });
        }
      }
      if (shots.length) edit((bench) => withShots(bench, shots));

      const [only] = shots;
      if (shots.length === 1 && last) {
        const { image, reduced } = last;
        const border = findTrim(image);
        toast.success(reduced ? t("That image was very large, so it was scaled down to {size}.", { size: sizeText(image) }) : t("Added {size} screenshot", { size: sizeText(image) }), {
          id: "adding",
          ...(border && worthTrimming(border) ? { description: "It has a plain border around it.", action: { label: "Trim it", onClick: () => trim(only, image) } } : {}),
        });
      } else if (shots.length) toast.success(plural(shots.length, "Added {count} screenshot", "Added {count} screenshots"), { id: "adding" });
      else toast.dismiss("adding");

      if (bad.length === 1) toast.error(bad[0].reason, { description: bad[0].name });
      else if (bad.length) toast.error(plural(bad.length, "{count} file could not be opened", "{count} files could not be opened"), { description: bad.map(({ name }) => name).join(", ") });
      if (files.length > room) toast.info(t("There is room for {count} screenshots. The rest was left out.", { count: MAX_SHOTS }));
    };

    const take: Actions["take"] = async (files, how) => {
      await now.current.whenOpened;
      const saved = files.find(isProject);
      if (saved) await openProject(saved);
      else await addShots(files, how);
    };

    return {
      take,
      trim,
      openProject,
      pasteFromClipboard: async () => {
        const askForKeys = () => toast.info("Press Ctrl+V (or ⌘V) to paste a screenshot here.");
        if (!navigator.clipboard?.read) {
          askForKeys();
          return;
        }
        try {
          const files: File[] = [];
          for (const item of await navigator.clipboard.read()) {
            const type = item.types.find((one) => one.startsWith("image/"));
            if (type) files.push(new File([await item.getType(type)], "image.png", { type }));
          }
          if (files.length) await take(files, "pasted");
          else toast.info("There is no image on the clipboard. Copy a screenshot first.");
        } catch {
          askForKeys();
        }
      },
      addSample: (id) => {
        edit((bench) => withShots(bench, [sampleShot(id)]));
        toast.success("Sample loaded. Everything in it is made up.");
      },
      replaceShot: async (id, file) => {
        try {
          const blob = await ownCopy(file);
          await decode(blob, file.name);
          edit((bench) => withShot(bench, id, ({ annotations }) => ({ id, name: stemOf(file.name) || "screenshot", source: { kind: "file", blob }, crop: null, annotations })));
          toast.success("Replaced the screenshot", { description: "The marks have stayed where they were.", ...takeBack() });
        } catch (error) {
          toast.error(reasonOf(error), { description: file.name });
        }
      },
      removeShot: (shot) => {
        edit((bench) => withoutShot(bench, shot.id));
        toast.success(t("Removed {name}", { name: shotTitle(shot) }), takeBack());
      },
      rename: (id, name) => now.current.edit((bench) => withShot(bench, id, (shot) => ({ ...shot, name, label: undefined })), `name ${id}`),
      setBackdrop: async (file) => {
        try {
          const blob = await ownCopy(file);
          await decode(blob, file.name);
          edit((bench) => ({ ...bench, backdrop: { blob, name: stemOf(file.name) || "backdrop" }, look: { ...bench.look, background: { ...bench.look.background, kind: "image" } } }));
        } catch (error) {
          toast.error(reasonOf(error), { description: file.name });
        }
      },
      removeBackdrop: () => edit((bench) => ({ ...bench, backdrop: null })),
      saveProject: async () => {
        const { name } = now.current.shot;
        save(await packProject(project()), fileName(name, PROJECT_ENDING, "screenshot"));
      },
      startAgain: () => {
        const before = project();
        now.current.exchange({ ...freshBench(), current: FIRST });
        toast.success("Started again", bringBack(before, "Undo"));
      },
    };
  }, []);
}
