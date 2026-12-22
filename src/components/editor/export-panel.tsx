"use client";
import { ClipboardCopy, Download } from "lucide-react";
import { useId } from "react";
import { closeFlyout } from "@/components/site/flyout";
import { locale, plural, t } from "@/i18n";
import { SendMenu } from "@/kit";
import { AS_SET, formats, scales } from "@/lib/export-options";
import { PHONE, useMedia } from "@/lib/hooks";
import { formatInfo } from "@/lib/shot/export";
import { sizeText } from "@/lib/titles";
import { useLocale } from "@/use-locale";
import { Range, Segments } from "./controls";
import { useDesk } from "./desk";
import type { Exporter } from "./use-export";

/** "Export" for one picture, and the number of pictures when there are more. */
export const exportLabel = (count: number): string => plural(Math.max(1, count), "Export", "Export {count} pictures");

/** Closes the sheet first: the message that follows hangs in the same corner. */
const leave = (event: { currentTarget: Element }, run: () => Promise<void>) => {
  closeFlyout(event.currentTarget);
  void run();
};

/** Everything about the file: how many, which sizes, which format. */
export function ExportPanel({ exporter }: { exporter: Exporter }) {
  useLocale();
  const { bench, look } = useDesk();
  const { options, setOptions, choices, sizes, toggleSize, fitting, tooLarge, all, setAll, count, ready, running, start, copyImage, files, like } = exporter;
  const title = useId();
  const clear = look.background.kind === "transparent";
  const blocked = !ready || running !== null || !fitting.length;
  // On a phone the format would be far below eleven sizes, so they fold away and say what is ticked.
  const narrow = useMedia(PHONE);
  const names = (some: Exporter["choices"]) => new Intl.ListFormat(locale(), { type: "unit" }).format(some.map(({ label }) => t(label)));
  const list = choices.map((one) => (
    <label key={one.id} className="check" data-over={one.tooLarge || undefined}>
      <input type="checkbox" checked={sizes.includes(one.id)} onChange={() => toggleSize(one.id)} />
      <span>{one.label}</span>
      <span className="num quiet" dir="ltr" data-user-content="">
        {one.id === AS_SET && all && look.canvas.mode === "fit" ? "" : sizeText(one)}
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
            { id: "all", name: "All screenshots" },
            { id: "one", name: "Only this one" },
          ]}
          onChange={(id) => setAll(id === "all")}
        />
      ) : null}
      {narrow ? (
        <details className="export-sizes">
          <summary>
            <b>Sizes</b>
            <span data-user-content="">{names(choices.filter(({ id }) => sizes.includes(id)))}</span>
          </summary>
          <fieldset className="field">
            <legend className="unseen">Sizes in pixels</legend>
            {list}
          </fieldset>
        </details>
      ) : (
        <fieldset className="field export-sizes">
          <legend>Sizes in pixels</legend>
          {list}
        </fieldset>
      )}
      <div className="export-file">
        <Segments label="File format" value={options.format} options={formats.map((id) => ({ id, name: formatInfo[id].label }))} onChange={(format) => setOptions({ format })} />
        <Segments label="Export scale" value={String(options.scale)} options={scales.map((scale) => ({ id: String(scale), name: `${scale}x` }))} onChange={(scale) => setOptions({ scale: Number(scale) })} />
        {options.format === "png" ? null : <Range label="Quality" value={Math.round(options.quality * 100)} min={40} max={100} unit="%" onChange={(quality) => setOptions({ quality: quality / 100 })} />}
        {tooLarge.length ? (
          <p className="export-warning" role="alert">
            {fitting.length ? (
              <span data-user-content="">{t("Too large for a browser at this scale, so it is left out: {names}", { names: names(tooLarge) })}</span>
            ) : (
              "That is too large for a browser canvas. Pick a smaller scale or canvas size."
            )}
          </p>
        ) : null}
        {count > 1 ? (
          <p>One ZIP file with every picture, named after the screenshot and its size.</p>
        ) : fitting.length ? (
          <p>
            <span>Pixels in the file</span>{" "}
            <strong className="num" dir="ltr" data-user-content="" data-testid="export-size">
              {sizeText(fitting[0])}
            </strong>
          </p>
        ) : null}
        {clear ? <p className="quiet">{options.format === "jpeg" ? "JPEG has no transparency, so the backdrop becomes white." : "The backdrop stays transparent."}</p> : null}
        <button type="button" className="btn btn-main" disabled={blocked} onClick={(event) => leave(event, start)}>
          <Download size={20} aria-hidden="true" />
          <span data-user-content="">{exportLabel(count)}</span>
        </button>
        <div className="export-more">
          <button type="button" className="btn" disabled={blocked} onClick={(event) => leave(event, copyImage)}>
            <ClipboardCopy size={20} aria-hidden="true" />
            <span>Copy image</span>
          </button>
          <SendMenu like={like} make={files} className="btn" iconSize={20} disabled={blocked} />
        </div>
        <p className="quiet">
          {fitting.length > 1 ? (
            <span data-user-content="">{t("Copy takes only the first size, {name}, always as a PNG at the chosen scale.", { name: t(fitting[0].label) })}</span>
          ) : (
            "Copy always places a PNG on the clipboard, at the chosen scale."
          )}
        </p>
      </div>
    </div>
  );
}
