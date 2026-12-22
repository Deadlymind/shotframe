"use client";
import { X } from "lucide-react";
import { useEffect, useRef, type WheelEvent } from "react";
import { rtl } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useDesk } from "./desk";
import { sections } from "./sections";
import { ShotsShelf } from "./sections-bench";
import { CropSlip, MarkSlip, ToolSlip, useSlip } from "./slips";
import { Toolbar } from "./toolbar";

/** A wheel that only turns up and down moves a row sideways. */
function roll({ deltaX, deltaY, deltaMode, shiftKey, ctrlKey }: WheelEvent, row: Element | null | undefined): void {
  if (!row || deltaX || shiftKey || ctrlKey) return;
  const by = deltaMode === 1 ? deltaY * 24 : deltaY;
  row.scrollLeft += rtl() ? -by : by;
}

/** What stands on the skirting board: the things to choose from in the open section. */
export function Shelf({ onAdd }: { onAdd: () => void }) {
  const { section } = useDesk();
  const shelf = useRef<HTMLDivElement>(null);
  const open = sections.find(({ id }) => id === section);

  // The chosen thing is in sight when a section opens.
  useEffect(() => {
    const box = shelf.current;
    const chosen = box?.querySelector<HTMLElement>(":checked + .pick, .pick[aria-pressed=true]");
    if (!box) return;
    if (!chosen) {
      box.scrollLeft = 0;
      return;
    }
    const { left, width } = chosen.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    box.scrollLeft += left + width / 2 - frame.left - frame.width / 2;
  }, [section]);

  if (!open) return null;
  return (
    <div ref={shelf} className="shelf-row" role="region" aria-label={open.name} data-section={open.id} onWheel={(event) => roll(event, shelf.current)}>
      {open.Shelf ? <open.Shelf /> : <ShotsShelf onAdd={onAdd} />}
    </div>
  );
}

/** The card next to the picture: the fine controls of the open section, or of what is in hand. */
export function Placard() {
  const { section, openSection, cropping, selected } = useDesk();
  const slip = useSlip();
  const open = sections.find(({ id }) => id === section);
  if (!slip && !open) return null;
  const title = slip ? slip.title : (open?.name ?? "");
  return (
    <section className="placard card" aria-label="Settings" data-slip={slip ? "" : undefined}>
      <header>
        <h2 data-user-content={slip?.own ? "" : undefined}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close" title="Close" onClick={() => (slip ? slip.close() : open && openSection(open.id))}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div className="card-body" key={slip ? (selected?.id ?? title) : section}>
        {cropping ? <CropSlip /> : selected ? <MarkSlip /> : slip ? <ToolSlip /> : open ? <open.Details /> : null}
      </div>
    </section>
  );
}

/** The skirting board: one label for every section, with what is chosen there. */
export function Board() {
  useLocale();
  const desk = useDesk();
  const { section, openSection, cropping } = desk;
  const slip = useSlip();
  const board = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = board.current?.firstElementChild;
    const chosen = strip?.querySelector<HTMLElement>("[aria-expanded=true]");
    if (!strip || !chosen) return;
    const box = strip.getBoundingClientRect();
    const { left, right, width } = chosen.getBoundingClientRect();
    if (left < box.left || right > box.right) strip.scrollLeft += left + width / 2 - box.left - box.width / 2;
  }, [section]);

  return (
    <div ref={board} className="board" onWheel={(event) => roll(event, board.current?.firstElementChild)}>
      <Toolbar label="What to change" className="labels">
        {sections.map(({ id, name, now }) => (
          <button key={id} type="button" className="label pick" aria-expanded={section === id && !slip} data-picked={section === id && !cropping ? "" : undefined} onClick={() => openSection(id)}>
            <span>{name}</span>
            <small data-user-content="">{now(desk)}</small>
          </button>
        ))}
      </Toolbar>
    </div>
  );
}
