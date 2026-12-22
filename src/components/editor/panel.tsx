"use client";
import { SlidersHorizontal, X } from "lucide-react";
import { type ComponentType, useEffect, useRef, type WheelEvent } from "react";
import { rtl } from "@/i18n";
import { useLocale } from "@/use-locale";
import { focusSoon, useDesk } from "./desk";
import { sections } from "./sections";
import { ShotsShelf } from "./sections-bench";
import { useSlip } from "./slips";
import { Toolbar } from "./toolbar";

/** A wheel that only turns up and down moves a row sideways. */
function roll({ deltaX, deltaY, deltaMode, shiftKey, ctrlKey }: WheelEvent, row: Element | null | undefined): void {
  if (!row || deltaX || shiftKey || ctrlKey) return;
  const by = deltaMode === 1 ? deltaY * 24 : deltaY;
  row.scrollLeft += rtl() ? -by : by;
}

/** What stands on the skirting board: the things to choose from in the open section. */
export function Shelf({ onAdd }: { onAdd: () => void }) {
  const { section, setAdjusting } = useDesk();
  const shelf = useRef<HTMLDivElement>(null);
  const open = sections.find(({ id }) => id === section);

  // The chosen thing is in sight when a section opens.
  useEffect(() => {
    const box = shelf.current;
    const chosen = box?.querySelector<HTMLElement>(":checked + .pick, .pick[aria-pressed=true]");
    if (!box) return;
    if (!chosen) {
      box.scrollTo(0, 0);
      return;
    }
    const { left, top, width, height } = chosen.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    box.scrollBy(left + width / 2 - frame.left - frame.width / 2, top + height / 2 - frame.top - frame.height / 2);
  }, [section]);

  if (!open) return null;
  return (
    <div ref={shelf} className="shelf-row" role="region" aria-label={open.name} data-section={open.id} onWheel={(event) => roll(event, shelf.current)}>
      {open.Details ? (
        // Only on a phone. In a wide window the settings lie beside the picture anyway.
        <button
          type="button"
          className="item shelf-more"
          onClick={() => {
            setAdjusting(true);
            focusSoon(".placard .icon-button");
          }}
        >
          <span className="print">
            <SlidersHorizontal size={24} aria-hidden="true" />
          </span>
          <span className="item-name">Settings</span>
        </button>
      ) : null}
      {open.Shelf ? <open.Shelf /> : <ShotsShelf onAdd={onAdd} />}
    </div>
  );
}

type Card = { title: string; /** Written by the visitor. */ own: boolean; /** Something is in hand, and the card is about that. */ slip: boolean; /** Another one starts afresh. */ id: string; Body: ComponentType; close: () => void };

/** The card beside the picture: the settings of what is in hand, or else of the open section. */
export function useCard(): Card | null {
  const { section, openSection, adjusting, setAdjusting } = useDesk();
  const slip = useSlip();
  const open = sections.find(({ id }) => id === section);
  if (slip) return { ...slip, slip: true };
  if (!open?.Details || !adjusting) return null;
  const close = () => {
    // On a phone the shelf comes back. In a wide window it stands there all the time, so both go.
    if (document.querySelector(".shelf-row")?.getClientRects().length) openSection(open.id);
    else {
      setAdjusting(false);
      focusSoon(".shelf-more");
    }
  };
  return { title: open.name, own: false, slip: false, id: open.id, Body: open.Details, close };
}

export function Placard({ card }: { card: Card }) {
  const { title, own, id, Body, close } = card;
  return (
    <section className="placard card" aria-label="Settings">
      <header>
        <h2 data-user-content={own ? "" : undefined}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close" title="Close" onClick={close}>
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div className="card-body" key={id}>
        <Body />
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
