"use client";
import { Download } from "lucide-react";
import { type CSSProperties, useMemo, useRef, useState } from "react";
import { Scene } from "@/components/picture/scene";
import { plural, t } from "@/i18n";
import { fileName, save, toast } from "@/kit";
import { nameWith } from "@/lib/export-options";
import { firstPicture } from "@/lib/first";
import { useSeen } from "@/lib/hooks";
import { exportBatch } from "@/lib/shot/batch";
import { canvasPresets, type CanvasPreset } from "@/lib/shot/defaults";
import { formatInfo } from "@/lib/shot/export";
import { writeZip } from "@/lib/shot/zip";
import type { Doc, Look, ShotImage } from "@/lib/shot/types";
import { useLocale } from "@/use-locale";

const sheet = ["story", "post-portrait", "post-square", "og", "thumbnail", "banner"].flatMap((id) => canvasPresets.find((preset) => preset.id === id) ?? []);

/** Drawn by hand with a grease pencil, as on a real contact sheet. */
function PencilMark() {
  return (
    <svg className="pencil" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M7 8C24-1 71-2 95 4 103 27 101 72 96 95 70 100 24 100 4 95-3 70-2 28 5 3 9-1 15 1 21 2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The picture of the wall in six social sizes, all at one scale. Marked ones are really exported. */
export function ContactSheet({ image, look, name }: { image: ShotImage | null; look: Look; /** Of the visitor's own screenshot, or null while the sample hangs there. */ name: string | null }) {
  useLocale();
  const section = useRef<HTMLElement>(null);
  const seen = useSeen(section);
  const [marked, setMarked] = useState<ReadonlySet<string>>(() => new Set(["og", "post-square", "story"]));
  const [done, setDone] = useState<number | null>(null);
  const title = name === null ? t("Monday, and the kettles sell themselves") : "";
  const stem = name ?? "dashboard";

  const docs = useMemo(() => {
    const doc: Doc = { ...look, caption: { ...look.caption, enabled: title !== "", title, autoTitle: false }, annotations: [] };
    return new Map(sheet.map(({ id, width, height }) => [id, { ...doc, canvas: { mode: "preset", presetId: id, width, height } } satisfies Doc]));
  }, [look, title]);

  const toggle = (id: string) => {
    const next = new Set(marked);
    if (!next.delete(id)) next.add(id);
    setMarked(next);
  };

  const download = async () => {
    const wanted = sheet.filter((size) => marked.has(size.id));
    if (!wanted.length || !image) return;
    setDone(0);
    const report = await exportBatch(
      wanted.map(({ id }) => ({ name: id, make: async () => ({ doc: docs.get(id) as Doc, assets: { image, bgImage: null } }) })),
      { format: "png", scale: 1, quality: 1 },
      (_, { width, height, format }) => fileName(nameWith(stem, `-${width}x${height}`), formatInfo[format].ext),
      { onProgress: setDone },
    );
    setDone(null);
    const [first] = report.files;
    if (!first) toast.error(report.failed[0]?.reason ?? t("The export failed."));
    else if (report.files.length === 1 && first.data instanceof Blob) save(first.data, first.name);
    else save(await writeZip(report.files), fileName(nameWith(stem, `-${report.files.length}-sizes`), "zip"));
  };

  const count = marked.size;
  return (
    <section ref={section} className="proofs" aria-labelledby="proofs-title">
      <div className="proofs-words">
        <h2 id="proofs-title">One picture, six sizes</h2>
        <p>The frame on the wall, laid out again for each place it may go to. All six are shown at the same scale. Mark the ones you need.</p>
      </div>
      <div className="proofs-sheet">
        {sheet.map((size) => (
          <Proof key={size.id} size={size} doc={seen ? (docs.get(size.id) ?? null) : null} image={image} marked={marked.has(size.id)} onToggle={() => toggle(size.id)} />
        ))}
        <div className="proofs-order">
          <button type="button" className="btn btn-main" onClick={() => void download()} disabled={!count || done !== null || !image}>
            <Download size={20} aria-hidden="true" />
            <span data-user-content="">
              {done !== null
                ? t("Drawing {done} of {count}", { done: Math.min(done + 1, count), count })
                : count
                  ? plural(count, "Download {count} marked size", "Download {count} marked sizes")
                  : t("Mark a size to download it")}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}

function Proof({ size, doc, image, marked, onToggle }: { size: CanvasPreset; doc: Doc | null; image: ShotImage | null; marked: boolean; onToggle: () => void }) {
  return (
    <label className="proof" data-size={size.id} style={{ "--w": size.width, "--h": size.height } as CSSProperties}>
      <input type="checkbox" className="unseen" checked={marked} onChange={onToggle} />
      <span className="proof-picture">
        <Scene doc={doc} assets={{ image, bgImage: null }} first={firstPicture(size.id)} />
        {marked ? <PencilMark /> : null}
      </span>
      <span className="proof-label">
        <span className="proof-name">{size.label}</span>
        <span className="num proof-size" dir="ltr" translate="no">
          {size.width} × {size.height}
        </span>
      </span>
    </label>
  );
}
