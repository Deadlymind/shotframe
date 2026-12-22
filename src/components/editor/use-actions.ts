"use client";
import { useEffect, useMemo, useRef } from "react";
import { plural, t } from "@/i18n";
import { fileName, type How, readableSize, save, toast, type ToastOptions } from "@/kit";
import { type Arrival, openShots, reasonOf } from "@/lib/arrivals";
import { type Bench, canvasFor, FIRST, freshBench, onlySample, roomOn, sampleShot, withoutShot, withShot, withShots } from "@/lib/bench";
import { decode } from "@/lib/decode";
import { nameWith } from "@/lib/export-options";
import { useFonts } from "@/lib/hooks";
import { pictureNow, wholeNow } from "@/lib/pictures";
import { holdsMore, onlyVisible } from "@/lib/shot/clean";
import { remapAnnotations, tidyCrop, within } from "@/lib/shot/crop";
import { croppedImage, findTrim, ownCopy, stemOf } from "@/lib/shot/image";
import { packProject, PROJECT_ENDING, unpackProject } from "@/lib/shot/project";
import type { Project, Rect, SampleId, Shot, ShotImage } from "@/lib/shot/types";
import { shotTitle, sizeText } from "@/lib/titles";
import type { BenchState } from "./use-bench";

/** A border narrower than this is not worth a question. */
const WORTH_TRIMMING = 0.03;
const worthTrimming = (area: Rect) => Math.max(area.x, area.y, 1 - area.x - area.w, 1 - area.y - area.h) >= WORTH_TRIMMING;

const isProject = (file: File) => file.name.toLowerCase().endsWith(`.${PROJECT_ENDING}`);

const scaledDown = (image: ShotImage) => t("That image was very large, so it was scaled down to {size}.", { size: sizeText(image) });
/** Several whole sentences, one after the other. */
const said = (...sentences: (string | false | null | undefined)[]): string | undefined => sentences.filter(Boolean).join(" ") || undefined;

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
  /** A project holds the screenshots as they came in. `clean` leaves out what is hidden or cropped away, for good. */
  saveProject: (clean?: boolean) => Promise<void>;
  startAgain: () => void;
};

/** What can be done with whole screenshots and projects. Everything that takes something away can be undone. */
export function useActions(state: BenchState): Actions {
  // Files take a while to open, and the bench may have changed by then.
  const now = useRef(state);
  const fonts = useRef(0);
  const loaded = useFonts();
  useEffect(() => {
    now.current = state;
    fonts.current = loaded;
  });

  return useMemo<Actions>(() => {
    const edit = (change: (bench: Bench) => Bench) => now.current.edit(change);
    const takeBack = () => now.current.takeBack();
    const project = (): Project => ({ ...now.current.bench, current: now.current.shot.id });
    /** For the message about a whole project that has gone: a button that brings it back, whatever has been done since. */
    const bringBack = (before: Project) => ({ action: { label: "Bring back the last one", onClick: () => now.current.exchange(before) } });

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
        toast.success(t("Opened {name}", { name: file.name }), lost ? bringBack(before) : undefined);
      } catch (error) {
        toast.error(reasonOf(error));
      }
    };

    /** Says what has been added, and offers one thing to do about it. */
    const tellAdded = (arrived: readonly Arrival[], next: { description?: string; action?: ToastOptions["action"] } = {}) => {
      const [{ image, reduced }] = arrived;
      const shrunk = arrived.filter((one) => one.reduced).length;
      const text = arrived.length > 1 ? plural(arrived.length, "Added {count} screenshot", "Added {count} screenshots") : reduced ? scaledDown(image) : t("Added {size} screenshot", { size: sizeText(image) });
      const shrinking = arrived.length > 1 && shrunk > 0 && plural(shrunk, "{count} of them was very large, so it was scaled down.", "{count} of them were very large, so they were scaled down.");
      toast.success(text, { id: "adding", ...next, description: said(shrinking, next.description) });
    };

    const addShots = async (files: readonly File[], how: How) => {
      const arrived = await openShots(files, how, roomOn(now.current.bench));
      if (!arrived.length) return;
      const [{ shot: first, image }] = arrived;
      const { bench: before } = now.current;
      const { canvas } = before.look;
      const roomy = onlySample(before) ? canvasFor(image, canvas) : canvas;
      edit((bench) => {
        const next = withShots(
          bench,
          arrived.map(({ shot }) => shot),
        );
        return roomy === canvas ? next : { ...next, look: { ...next.look, canvas: roomy } };
      });

      const border = arrived.length === 1 ? findTrim(image) : null;
      if (roomy !== canvas) {
        tellAdded(arrived, {
          description: t(roomy.mode === "fit" ? "It is very tall, so the canvas now fits around it." : "It is taller than it is wide, so the canvas is 4:5 now."),
          action: { label: "Back to 16:9", onClick: () => edit((bench) => ({ ...bench, look: { ...bench.look, canvas } })) },
        });
      } else if (border && worthTrimming(border)) tellAdded(arrived, { description: t("It has a plain border around it."), action: { label: "Trim it", onClick: () => trim(first, image) } });
      else tellAdded(arrived);
    };

    const saveProject: Actions["saveProject"] = async (clean = false) => {
      const [all, title] = [project(), shotTitle(now.current.shot)];
      try {
        const file = await packProject(clean ? await onlyVisible(all, (shot) => pictureNow(shot, fonts.current), shotTitle) : all);
        const name = fileName(nameWith(title, clean ? "-redacted" : ""), PROJECT_ENDING, "screenshot");
        const more = !clean && all.shots.some(holdsMore);
        save(file, name, { quiet: more });
        // The kit's own message has no room for a warning.
        if (more)
          toast.warning(t("Saved {name}", { name }), {
            id: "saved",
            description: said(t("The file is {size} and still holds everything that is hidden or cropped away.", { size: readableSize(file.size) }), t("To share, export the picture.")),
            duration: 14_000,
            action: { label: "Save without it", onClick: () => void saveProject(true) },
          });
      } catch (error) {
        toast.error("The project could not be saved.", { description: error instanceof Error ? error.message : undefined });
      }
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
          const { image, reduced } = await decode(blob, file.name);
          const last = now.current.bench.shots.find((shot) => shot.id === id);
          if (!last) return;
          const before = await wholeNow(last, fonts.current);
          // The same screen once more is cropped the same way. In a picture of another size the crop would mean something else.
          const alike = before.width === image.width && before.height === image.height;
          edit((bench) =>
            withShot(bench, id, (shot) => {
              const { crop, annotations } = alike ? shot : recropped(shot, before, null);
              return { id, name: stemOf(file.name) || "screenshot", source: { kind: "file", blob }, crop, annotations };
            }),
          );
          toast.success("Replaced the screenshot", { description: said(reduced && scaledDown(image), last.annotations.length > 0 && t("The marks have stayed where they were.")), ...takeBack() });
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
      saveProject,
      startAgain: () => {
        const before = project();
        now.current.exchange({ ...freshBench(), current: FIRST });
        toast.success("Started again", bringBack(before));
      },
    };
  }, []);
}
