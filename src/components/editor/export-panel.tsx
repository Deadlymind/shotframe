"use client";
import { ClipboardCopy, Download } from "lucide-react";
import { useId } from "react";
import { closeFlyout } from "@/components/site/flyout";
import { plural } from "@/i18n";
import { SendMenu } from "@/kit";
import { AS_SET, formats, scales, sizesToPick } from "@/lib/export-options";
import { useMounted } from "@/lib/hooks";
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
      <fieldset className="field export-sizes">
        <legend>Sizes</legend>
        <label className="check">
          <input type="checkbox" checked={sizes.includes(AS_SET)} onChange={() => toggleSize(AS_SET)} />
          <span>As on the wall</span>
          <span className="num quiet" dir="ltr" data-user-content="">
            {look.canvas.mode === "fit" ? "" : sizeText({ width: layout.W, height: layout.H })}
          </span>
        </label>
        {sizesToPick.map(({ id, label, width, height }) => (
          <label key={id} className="check">
            <input type="checkbox" checked={sizes.includes(id)} onChange={() => toggleSize(id)} />
            <span>{label}</span>
            <span className="num quiet" dir="ltr" data-user-content="">
              {width} × {height}
            </span>
          </label>
        ))}
      </fieldset>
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
