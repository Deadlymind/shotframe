import { exportImage, type ExportOptions, type ExportResult } from "./export";
import type { Assets, Doc } from "./types";
import type { ZipEntry } from "./zip";

/** One picture to export. `make` decodes it when its turn comes, so only one large picture is in memory at a time. */
export type Job = {
  name: string;
  make: () => Promise<{ doc: Doc; assets: Assets }>;
};

export type BatchReport = { files: ZipEntry[]; failed: { name: string; reason: string }[]; stopped: boolean };

type Render = (doc: Doc, assets: Assets, options: ExportOptions) => Promise<ExportResult>;

/** Lets the page paint and answer between two pictures. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

/**
 * Exports the jobs one after the other. A picture that fails is reported and does not stop the rest.
 * `fileNameOf` gets the real size, because "fit to image" gives every screenshot its own.
 */
export async function exportBatch(
  jobs: readonly Job[],
  options: ExportOptions,
  fileNameOf: (job: Job, result: ExportResult) => string,
  { onProgress, signal, render = exportImage }: { onProgress?: (done: number) => void; signal?: AbortSignal; render?: Render } = {},
): Promise<BatchReport> {
  const report: BatchReport = { files: [], failed: [], stopped: false };
  for (const [i, job] of jobs.entries()) {
    if (signal?.aborted) return { ...report, stopped: true };
    try {
      const { doc, assets } = await job.make();
      const result = await render(doc, assets, options);
      report.files.push({ name: fileNameOf(job, result), data: result.blob });
    } catch (error) {
      report.failed.push({ name: job.name, reason: error instanceof Error ? error.message : "The export failed." });
    }
    onProgress?.(i + 1);
    await breathe();
  }
  return report;
}
