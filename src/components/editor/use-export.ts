"use client";
import { useMemo, useRef, useState } from "react";
import { locale, plural, t } from "@/i18n";
import { copy, fileName, save, toast } from "@/kit";
import { decode } from "@/lib/decode";
import { AS_SET, canvasesOf, firstOptions, keepOptions, loadOptions, settingsOf, toggled } from "@/lib/export-options";
import { useFonts, useMounted } from "@/lib/hooks";
import { sampleImage } from "@/lib/pictures";
import { exportBatch, type Job } from "@/lib/shot/batch";
import { exportImage, type ExportOptions, type ExportResult, exportSize, exportTooLarge, formatInfo } from "@/lib/shot/export";
import { croppedImage } from "@/lib/shot/image";
import { localizedDoc } from "@/lib/shot/text";
import type { Shot } from "@/lib/shot/types";
import { uniqueNames, writeZip } from "@/lib/shot/zip";
import { useDesk } from "./desk";
import { shotTitle, sizeText } from "./use-actions";

type Task = Job & { size: string | null };

/** Lets the button say that it is busy before the drawing starts. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 30));

export type Exporter = {
  options: ExportOptions;
  setOptions: (change: Partial<ExportOptions>) => void;
  /** Ids of the ticked sizes. */
  sizes: string[];
  toggleSize: (id: string) => void;
  /** Every screenshot on the bench, or only the one on the wall. */
  all: boolean;
  setAll: (all: boolean) => void;
  /** How many pictures the next export writes. */
  count: number;
  /** Pixels of the picture on the wall at the chosen scale. */
  size: { width: number; height: number };
  tooLarge: boolean;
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
  const canvases = canvasesOf(sizes);
  const count = shots.length * canvases.length;

  const pictureOf = async ({ source, name, crop }: Shot) => croppedImage(source.kind === "sample" ? sampleImage(source.id, locale(), fonts) : (await decode(source.blob, name)).image, crop);
  const tasks = (): Task[] =>
    shots.flatMap((one) =>
      canvases.map((canvas) => ({
        name: shotTitle(one),
        size: canvas?.id ?? null,
        make: async () => ({
          doc: localizedDoc({ ...bench.look, ...(canvas ? { canvas: settingsOf(canvas) } : {}), annotations: one.annotations }, t),
          assets: { image: await pictureOf(one), bgImage: bench.backdrop ? (await decode(bench.backdrop.blob, "")).image : null },
        }),
      })),
    );
  const nameOf = ({ name, size }: Pick<Task, "name" | "size">, { width, height, format }: Pick<ExportResult, "width" | "height" | "format">) =>
    fileName([name, size, `${width}x${height}`].filter(Boolean).join("-"), formatInfo[format].ext, "screenshot");
  const taskNamed = (list: readonly Task[]) => {
    const sizeOf = new Map<Job, string | null>(list.map((task) => [task, task.size]));
    return (job: Job, result: ExportResult) => nameOf({ name: job.name, size: sizeOf.get(job) ?? null }, result);
  };

  /** Browsers that cannot write a format hand over a PNG without a word. */
  const tellFormat = (written: boolean) => {
    if (written) return;
    toast.info(options.format === "webp" ? "This browser cannot write WebP, so a PNG was saved instead." : "This browser cannot write JPEG, so a PNG was saved instead.");
  };
  const failedToast = (reason: string) => toast.error("The export failed.", { description: reason });

  const start = async () => {
    if (running || !assets.image) return;
    const list = tasks();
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
      if (lost.length) toast.error(plural(lost.length, "{count} picture could not be made", "{count} pictures could not be made"), { description: `${lost[0].name}: ${t(lost[0].reason)}` });
      if (!files.length) return;
      const names = uniqueNames(files.map(({ name }) => name));
      const zip = await writeZip(files.map((file, i) => ({ ...file, name: names[i] })));
      save(zip, fileName(all ? "framed-screenshots" : `${shotTitle(shot)}-${files.length}-sizes`, "zip"));
      tellFormat(files.every(({ name }) => name.endsWith(`.${formatInfo[options.format].ext}`)));
    } catch (error) {
      failedToast(error instanceof Error ? error.message : "");
    } finally {
      stopper.current = null;
      setRunning(null);
    }
  };

  const size = exportSize(doc, assets, options.scale);
  return {
    options,
    setOptions: (change) => {
      const next = { ...options, ...change };
      setChosen(next);
      keepOptions(next);
    },
    sizes,
    toggleSize: (id) => setSizes((now) => toggled(now, id)),
    all,
    setAll: (next) => setOnlyThis(!next),
    count,
    size,
    tooLarge: exportTooLarge(doc, assets, options.scale),
    ready: assets.image !== null && !failed,
    running,
    stop: () => stopper.current?.abort(),
    start,
    copyImage: async () => {
      if (!assets.image) return;
      const png = exportImage(doc, assets, { ...options, format: "png" }).then(({ blob }) => blob);
      await copy(png, t("Copied a {size} PNG to the clipboard", { size: sizeText(size) }));
    },
    files: async () => {
      const list = tasks();
      const { files } = await exportBatch(list, options, taskNamed(list));
      const names = uniqueNames(files.map(({ name }) => name));
      return files.map(({ data }, i) => new File([data], names[i], { type: data instanceof Blob ? data.type : "" }));
    },
    like: { name: `picture.${formatInfo[options.format].ext}`, type: formatInfo[options.format].mime },
  };
}
