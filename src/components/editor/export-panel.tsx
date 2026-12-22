"use client";
import { ClipboardCopy, Download } from "lucide-react";
import { useId } from "react";
import { closeFlyout } from "@/components/site/flyout";
import { locale, plural, t } from "@/i18n";
import { SendMenu } from "@/kit";
import { AS_SET, formats, scales, sizesToPick } from "@/lib/export-options";
import { useMedia, useMounted } from "@/lib/hooks";
import { formatInfo } from "@/lib/shot/export";
import { useLocale } from "@/use-locale";
import { Range, Segments } from "./controls";
import { useDesk } from "./desk";
import { sizeText } from "./use-actions";
import type { Exporter } from "./use-export";

/** "Export" for one picture, and the number of pictures when there are more. */
export const exportLabel = (count: number): string => plural(count, "Export", "Export {count} pictures");

/** Everything about the file: how many, which sizes, which format. */
export function ExportPanel({ exporter }: { exporter: Exporter }) {
  useLocale();
  const { bench, look, layout } = useDesk();
  const { options, setOptions, sizes, toggleSize, all, setAll, count, size, tooLarge, ready, running, start, copyImage, files, like } = exporter;
  const title = useId();
  // The list of apps depends on which one this is, and the server does not know that while it draws.
  const awake = useMounted();
  const clear = look.background.kind === "transparent";
  const blocked = !ready || running !== null;
  // On a phone the format would be far below eleven sizes, so they fold away and say what is ticked.
  const narrow = useMedia("(max-width: 899px), (max-width: 1080px) and (max-height: 500px)");
  const own = look.canvas.mode === "fit" ? "" : sizeText({ width: layout.W, height: layout.H });
  const ticked = [...(sizes.includes(AS_SET) ? ["As on the wall"] : []), ...sizesToPick.filter(({ id }) => sizes.includes(id)).map(({ label }) => label)].map((label) => t(label));
  const list = [{ id: AS_SET, label: "As on the wall", px: own }, ...sizesToPick.map(({ id, label, width, height }) => ({ id, label, px: sizeText({ width, height }) }))].map(({ id, label, px }) => (
    <label key={id} className="check">
      <input type="checkbox" checked={sizes.includes(id)} onChange={() => toggleSize(id)} />
      <span>{label}</span>
      <span className="num quiet" dir="ltr" data-user-content="">
        {px}
      </span>
    </label>
  ));
  return (
    <div className="export">
      <h2 id={title}>Export</h2>
      {bench.shots.length > 1 ? (
        <Segments
          label="Screenshots"
          value={all ? "all" : "one"}
          options={[
            { id: "all", name: "All on the bench" },
            { id: "one", name: "Only this one" },
          ]}
          onChange={(id) => setAll(id === "all")}
        />
      ) : null}
      {narrow ? (
        <details className="export-sizes">
          <summary>
            <b>Sizes</b>
            <span data-user-content="">{new Intl.ListFormat(locale(), { type: "unit" }).format(ticked)}</span>
          </summary>
          <fieldset className="field">
            <legend className="unseen">Sizes</legend>
            {list}
          </fieldset>
        </details>
      ) : (
        <fieldset className="field export-sizes">
          <legend>Sizes</legend>
          {list}
        </fieldset>
      )}
      <div className="export-file">
        <Segments label="File format" value={options.format} options={formats.map((id) => ({ id, name: formatInfo[id].label }))} onChange={(format) => setOptions({ format })} />
        <Segments label="Export scale" value={String(options.scale)} options={scales.map((scale) => ({ id: String(scale), name: `${scale}x` }))} onChange={(scale) => setOptions({ scale: Number(scale) })} />
        {options.format === "png" ? null : <Range label="Quality" value={Math.round(options.quality * 100)} min={40} max={100} unit="%" onChange={(quality) => setOptions({ quality: quality / 100 })} />}
        {tooLarge && sizes.includes(AS_SET) ? (
          <p className="export-warning" role="alert">
            That is too large for a browser canvas. Pick a smaller scale or canvas size.
          </p>
        ) : count > 1 ? (
          <p>One ZIP file with every picture, named after the screenshot and its size.</p>
        ) : (
          <p>
            <span>Pixels in the file</span>{" "}
            <strong className="num" dir="ltr" data-user-content="" data-testid="export-size">
              {sizes.includes(AS_SET) ? sizeText(size) : sizesToPick.filter(({ id }) => sizes.includes(id)).map(({ width, height }) => sizeText({ width: width * options.scale, height: height * options.scale }))}
            </strong>
          </p>
        )}
        {clear ? <p className="quiet">{options.format === "jpeg" ? "JPEG has no transparency, so the backdrop becomes white." : "The backdrop stays transparent."}</p> : null}
        <button
          type="button"
          className="btn btn-main"
          disabled={blocked || (tooLarge && count === 1)}
          onClick={(event) => {
            closeFlyout(event.currentTarget);
            void start();
          }}
        >
          <Download size={20} aria-hidden="true" />
          <span data-user-content="">{exportLabel(count)}</span>
        </button>
        <div className="export-more">
          <button type="button" className="btn" disabled={blocked || tooLarge} onClick={() => void copyImage()}>
            <ClipboardCopy size={20} aria-hidden="true" />
            <span>Copy image</span>
          </button>
          {awake ? <SendMenu like={like} make={files} className="btn" disabled={blocked || (tooLarge && count === 1)} /> : null}
        </div>
        <p className="quiet">Copy always places a PNG on the clipboard, at the chosen scale.</p>
      </div>
    </div>
  );
}
