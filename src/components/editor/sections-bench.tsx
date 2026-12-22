"use client";
import { Crop, ImagePlus, Replace, Scan, Trash2, X } from "lucide-react";
import { useDeferredValue, useMemo } from "react";
import { Scene } from "@/components/picture/scene";
import { t } from "@/i18n";
import { IMAGE_ACCEPT, useShotPrint } from "@/lib/pictures";
import { annotationLabel } from "@/lib/shot/annotations";
import { withoutHidden } from "@/lib/shot/clean";
import { annotationColors } from "@/lib/shot/defaults";
import { MAX_SHOTS } from "@/lib/shot/project";
import type { Annotation, Look, Shot } from "@/lib/shot/types";
import { givenName, shotTitle } from "@/lib/titles";
import { useLocale } from "@/use-locale";
import { Colour, Words } from "./controls";
import { useDesk } from "./desk";
import { Item, printOf, Row } from "./prints";
import { toolOf, useTools } from "./tools";
import { useFilePicker } from "./use-file-picker";

/* Screenshots */

function ShotPrint({ shot, look }: { shot: Shot; look: Look }) {
  const { bgImage } = useDesk().small;
  const { image, failed } = useShotPrint(shot);
  const doc = useMemo(() => ({ ...printOf(look), annotations: shot.annotations }), [look, shot.annotations]);
  const assets = useMemo(() => ({ image: image && withoutHidden(image, shot.annotations), bgImage }), [image, shot.annotations, bgImage]);
  return failed ? <X className="print-failed" aria-hidden="true" /> : <Scene doc={doc} assets={assets} />;
}

export function ShotsShelf({ onAdd }: { onAdd: () => void }) {
  useLocale();
  const { bench, shot: current, look, show, removeShot } = useDesk();
  const shown = useDeferredValue(look);
  return (
    <Row name="Screenshots">
      {bench.shots.map((shot) => (
        <span key={shot.id} className="shot">
          <Item row="shots" name={shotTitle(shot)} own checked={shot.id === current.id} onPick={() => show(shot.id)}>
            <ShotPrint shot={shot} look={shown} />
          </Item>
          {bench.shots.length > 1 ? (
            <button type="button" className="shot-off" data-user-content="" aria-label={t("Remove {name}", { name: shotTitle(shot) })} onClick={() => removeShot(shot)}>
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </span>
      ))}
      {bench.shots.length < MAX_SHOTS ? (
        <button type="button" className="item item-add" onClick={onAdd}>
          <span className="print">
            <ImagePlus size={24} aria-hidden="true" />
          </span>
          <span className="item-name">Add screenshots</span>
        </button>
      ) : null}
    </Row>
  );
}

export function ShotsDetails() {
  useLocale();
  const { shot, whole, bench, rename, replaceShot, removeShot, trim } = useDesk();
  const { take } = useTools();
  const picker = useFilePicker(IMAGE_ACCEPT, (file) => void replaceShot(shot.id, file));
  const only = bench.shots.length === 1;
  const sample = only && shot.source.kind === "sample";
  return (
    <>
      <Words label="Name" value={givenName(shot)} limit={80} onChange={(name) => rename(shot.id, name)} />
      <div className="deeds">
        <button type="button" onClick={picker.pick}>
          <Replace size={18} aria-hidden="true" />
          <span>Replace, keep the marks</span>
        </button>
        <button type="button" disabled={!whole} onClick={() => take("crop")}>
          <Crop size={18} aria-hidden="true" />
          <span>Crop</span>
        </button>
        <button type="button" disabled={!whole} onClick={() => whole && trim(shot, whole)}>
          <Scan size={18} aria-hidden="true" />
          <span>Trim plain borders</span>
        </button>
        {sample ? null : (
          <button type="button" onClick={() => removeShot(shot)}>
            <Trash2 size={18} aria-hidden="true" />
            <span>Remove</span>
          </button>
        )}
      </div>
      <p className="quiet">All screenshots share one look. Each keeps its own crop and marks, and Export saves them together.</p>
      {picker.field}
    </>
  );
}

/* Annotations. In sentences they are called marks. */

export function MarksShelf() {
  useLocale();
  const { doc, selected, select, draw } = useDesk();
  const marks = [...doc.annotations].reverse();
  if (!marks.length) return <p className="shelf-empty">Nothing yet. Take a tool and draw on the picture: arrows, labels, steps, a spotlight, or a cover over what is private.</p>;
  return (
    <ul className="marks" aria-label="Annotations">
      {marks.map((mark) => {
        const { Icon } = toolOf(mark.type);
        const label = annotationLabel(mark);
        return (
          <li key={mark.id} data-user-content="">
            <button type="button" className="mark pick" aria-pressed={selected?.id === mark.id} onClick={() => select(mark.id)}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </button>
            <button type="button" className="icon-button" aria-label={t("Delete {label}", { label })} onClick={() => draw((all) => all.filter(({ id }) => id !== mark.id))}>
              <X size={18} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const keepsColor = ({ type }: Annotation) => type === "blur" || type === "pixelate" || type === "spotlight";

/** The colour that the next marks get, and the chosen mark at once. */
export function NextColour() {
  const { color, setColor, selected, draw } = useDesk();
  return (
    <Colour
      label="Colour for new marks"
      value={color}
      swatches={annotationColors}
      onChange={(next) => {
        setColor(next);
        if (selected && !keepsColor(selected)) draw((marks) => marks.map((mark) => (mark.id === selected.id ? { ...mark, color: next } : mark)), "mark colour");
      }}
    />
  );
}

export function MarksDetails() {
  const { shot, draw } = useDesk();
  return (
    <>
      <NextColour />
      {shot.annotations.length ? (
        <>
          <p className="quiet">Click a mark to move it, to pull its corners or to change its settings.</p>
          <button type="button" className="text-button" onClick={() => draw(() => [])}>
            Clear all
          </button>
        </>
      ) : null}
    </>
  );
}
