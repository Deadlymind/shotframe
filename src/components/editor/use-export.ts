"use client";
import { useMemo, useRef, useState } from "react";
import { plural, t } from "@/i18n";
import { copy, fileName, save, toast } from "@/kit";
import { decode } from "@/lib/decode";
import { AS_SET, type Choice, choicesFor, firstOptions, keepOptions, loadOptions, nameWith, onCanvas, toggled } from "@/lib/export-options";
import { useFonts, useMounted } from "@/lib/hooks";
import { pictureNow } from "@/lib/pictures";
import { type BatchReport, exportBatch, type Job } from "@/lib/shot/batch";
import { exportImage, type ExportOptions, type ExportResult, formatInfo, TOO_LARGE } from "@/lib/shot/export";
import { localizedDoc } from "@/lib/shot/text";
import { uniqueNames, writeZip } from "@/lib/shot/zip";
import { shotTitle, sizeText } from "@/lib/titles";
import { useDesk } from "./desk";

type Task = Job & { size: string | null };

/** Lets the button say that it is busy before the drawing starts. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 30));

export type Exporter = {
  options: ExportOptions;
  setOptions: (change: Partial<ExportOptions>) => void;
  /** Every size there is, with its pixels at the chosen scale. */
  choices: Choice[];
  /** Ids of the ticked ones. */
  sizes: string[];
  toggleSize: (id: string) => void;
  /** The ticked ones that can be written, and those that are too large at this scale. */
  fitting: Choice[];
  tooLarge: Choice[];
  /** Every screenshot on the bench, or only the one on the wall. */
  all: boolean;
  setAll: (all: boolean) => void;
  /** How many pictures the next export writes. */
  count: number;
  ready: boolean;
  running: { done: number; count: number } | null;
  stop: () => void;
  start: () => Promise<void>;
  copyImage: () => Promise<void>;
  /** The files for another app. */
  files: () => Promise<File[]>;
  /** Name of the first of them. */
  like: { name: string; type: string };
};

/** Writes the pictures: one, or a ZIP with every screenshot in every ticked size. */
export function useExport(): Exporter {
  const { bench, shot, doc, assets, failed } = useDesk();
  const mounted = useMounted();
  const fonts = useFonts();
  const [chosen, setChosen] = useState<ExportOptions | null>(null);
  const options = useMemo(() => chosen ?? (mounted ? loadOptions() : firstOptions), [chosen, mounted]);
  const [sizes, setSizes] = useState<string[]>([AS_SET]);
  const [onlyThis, setOnlyThis] = useState(false);
  const [running, setRunning] = useState<Exporter["running"]>(null);
  const stopper = useRef<AbortController | null>(null);

  const all = bench.shots.length > 1 && !onlyThis;
  const shots = all ? bench.shots : [shot];
  const choices = useMemo(() => choicesFor(doc, assets, options.scale), [doc, assets, options.scale]);
  const ticked = choices.filter(({ id }) => sizes.includes(id));
  // "Fit to image" gives every screenshot its own size, and only the one on the wall is known here.
  const known = ({ id }: Choice) => !(all && id === AS_SET && doc.canvas.mode === "fit");
  const fitting = ticked.filter((one) => !one.tooLarge || !known(one));
  const count = shots.length * fitting.length;

  const tasks = (): Task[] =>
    shots.flatMap((one) =>
      fitting.map(({ canvas }) => ({
        name: shotTitle(one),
        size: canvas?.id ?? null,
        make: async () => ({
          doc: onCanvas(localizedDoc({ ...bench.look, annotations: one.annotations }, t), canvas),
          assets: { image: await pictureNow(one, fonts), bgImage: bench.backdrop ? (await decode(bench.backdrop.blob, "")).image : null },
        }),
      })),
    );
  const nameOf = ({ name, size }: Pick<Task, "name" | "size">, { width, height, format }: Pick<ExportResult, "width" | "height" | "format">) =>
    fileName(nameWith(name, `${size ? `-${size}` : ""}-${width}x${height}`), formatInfo[format].ext, "screenshot");
  const taskNamed = (list: readonly Task[]) => {
    const sizeOf = new Map<Job, string | null>(list.map((task) => [task, task.size]));
    return (job: Job, result: ExportResult) => nameOf({ name: job.name, size: sizeOf.get(job) ?? null }, result);
  };

  /** Browsers that cannot write a format hand over a PNG without a word. */
  const tellFormat = (written: boolean) => {
    if (written) return;
    toast.info(options.format === "webp" ? "This browser cannot write WebP, so a PNG was saved instead." : "This browser cannot write JPEG, so a PNG was saved instead.");
  };
  const tellLost = (lost: BatchReport["failed"]) => {
    if (lost.length) toast.error(plural(lost.length, "{count} picture could not be made", "{count} pictures could not be made"), { description: `${lost[0].name}: ${t(lost[0].reason)}` });
  };
  const failedToast = (reason: string) => toast.error("The export failed.", { description: reason });

  const start = async () => {
    // Asked of the ref: a double click comes before the next drawing of the page.
    if (stopper.current || !assets.image) return;
    const list = tasks();
    if (!list.length) {
      failedToast(TOO_LARGE);
      return;
    }
    const abort = new AbortController();
    stopper.current = abort;
    setRunning({ done: 0, count: list.length });
    try {
      await document.fonts.ready;
      await breathe();
      if (list.length === 1) {
        const { doc: picture, assets: pictures } = await list[0].make();
        const result = await exportImage(picture, pictures, options);
        save(result.blob, nameOf(list[0], result));
        tellFormat(result.format === options.format);
        return;
      }
      const { files, failed: lost, stopped } = await exportBatch(list, options, taskNamed(list), { signal: abort.signal, onProgress: (done) => setRunning({ done, count: list.length }) });
      if (stopped) {
        toast.info("Stopped. Nothing was saved.");
        return;
      }
      tellLost(lost);
      if (!files.length) return;
      const names = uniqueNames(files.map(({ name }) => name));
      const zip = await writeZip(files.map((file, i) => ({ ...file, name: names[i] })));
      save(zip, fileName(all ? "framed-screenshots" : nameWith(shotTitle(shot), `-${files.length}-sizes`), "zip"));
      tellFormat(files.every(({ name }) => name.endsWith(`.${formatInfo[options.format].ext}`)));
    } catch (error) {
      failedToast(error instanceof Error ? error.message : "");
    } finally {
      stopper.current = null;
      setRunning(null);
    }
  };

  return {
    options,
    setOptions: (change) => {
      const next = { ...options, ...change };
      setChosen(next);
      keepOptions(next);
    },
    choices,
    sizes,
    toggleSize: (id) => setSizes((now) => toggled(now, id)),
    fitting,
    tooLarge: ticked.filter((one) => one.tooLarge && known(one)),
    all,
    setAll: (next) => setOnlyThis(!next),
    count,
    ready: assets.image !== null && !failed,
    running,
    stop: () => stopper.current?.abort(),
    start,
    copyImage: async () => {
      if (!assets.image) return;
      // The clipboard holds one picture: the screenshot on the wall in the first of the ticked sizes.
      const one = fitting.find((choice) => !choice.tooLarge);
      if (!one) {
        failedToast(TOO_LARGE);
        return;
      }
      const png = exportImage(onCanvas(doc, one.canvas), assets, { ...options, format: "png" }).then(({ blob }) => blob);
      const size = sizeText(one);
      await copy(png, fitting.length > 1 ? t("Copied “{name}” as a PNG, {size}", { name: t(one.label), size }) : t("Copied a {size} PNG to the clipboard", { size }));
    },
    files: async () => {
      const list = tasks();
      const { files, failed: lost } = await exportBatch(list, options, taskNamed(list));
      tellLost(lost);
      if (!files.length) throw new Error(TOO_LARGE);
      const names = uniqueNames(files.map(({ name }) => name));
      return files.map(({ data }, i) => new File([data], names[i], { type: data instanceof Blob ? data.type : "" }));
    },
    like: { name: `picture.${formatInfo[options.format].ext}`, type: formatInfo[options.format].mime },
  };
}
