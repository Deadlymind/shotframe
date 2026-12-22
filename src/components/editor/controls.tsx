"use client";
import { type ReactNode, useId, useState } from "react";
import { normalizeHex } from "@/lib/shot/color";

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

type NumberProps = { label: string; value: number; min: number; max: number; step?: number; unit?: string; whole?: boolean; onChange: (value: number) => void };

/** A number that can be typed. While somebody types, half a number is allowed; it counts as soon as it is a possible one. */
export function NumberField({ label, value, min, max, step = 1, unit, whole = false, onChange }: NumberProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const read = (text: string) => {
    const number = Number.parseFloat(text);
    return whole ? Math.round(number) : number;
  };
  return (
    <span className="number">
      <input
        type="number"
        className="num"
        inputMode={whole ? "numeric" : "decimal"}
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={typed ?? String(value)}
        onChange={(event) => {
          setTyped(event.target.value);
          const number = read(event.target.value);
          if (number >= min && number <= max) onChange(number);
        }}
        onBlur={() => {
          const number = read(typed ?? "");
          if (Number.isFinite(number)) onChange(clamp(number, min, max));
          setTyped(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {unit ? <i translate="no">{unit}</i> : null}
    </span>
  );
}

/** A slider that looks like a ruler, with the number beside it. */
export function Range(props: NumberProps) {
  const { label, value, min, max, step = 1, onChange } = props;
  return (
    <div className="range">
      <span aria-hidden="true">{label}</span>
      <NumberField {...props} />
      <input type="range" aria-label={label} min={min} max={max} step={step} value={clamp(value, min, max)} onChange={(event) => onChange(event.target.valueAsNumber)} />
    </div>
  );
}

/** A colour: the picker of the browser, its value to type or paste, and a few to choose from. */
export function Colour({ label, value, swatches, onChange }: { label: string; value: string; swatches?: readonly string[]; onChange: (color: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const group = useId();
  return (
    <div className="colour">
      <span aria-hidden="true">{label}</span>
      <span className="colour-value">
        <input type="color" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />
        <input
          type="text"
          className="num"
          data-ltr=""
          aria-label={label}
          spellCheck={false}
          maxLength={7}
          value={typed ?? value}
          onChange={(event) => {
            setTyped(event.target.value);
            const hex = event.target.value.trim().length >= 6 ? normalizeHex(event.target.value) : null;
            if (hex) onChange(hex);
          }}
          onBlur={() => {
            const hex = normalizeHex(typed ?? "");
            if (hex) onChange(hex);
            setTyped(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </span>
      {swatches ? (
        <span className="swatches" role="group" aria-label={label}>
          {swatches.map((swatch) => (
            <label key={swatch} translate="no">
              <input type="radio" className="unseen" name={group} aria-label={swatch} checked={value.toLowerCase() === swatch} onChange={() => onChange(swatch)} />
              <span className="pick" style={{ background: swatch }} />
            </label>
          ))}
        </span>
      ) : null}
    </div>
  );
}

type Option<T> = { id: T; name: string; icon?: ReactNode };

/** One of a few, side by side. */
export function Segments<T extends string>({ label, value, options, onChange, bare = false }: { label: string; value: T | null; options: readonly Option<T>[]; onChange: (id: T) => void; /** The name is only for screen readers. */ bare?: boolean }) {
  const group = useId();
  return (
    <fieldset className="field">
      <legend className={bare ? "unseen" : undefined}>{label}</legend>
      <div className="segments">
        {options.map(({ id, name, icon }) => (
          <label key={id} title={icon ? name : undefined}>
            <input type="radio" className="unseen" name={group} value={id} aria-label={icon ? name : undefined} checked={value === id} onChange={() => onChange(id)} />
            <span>{icon ?? name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

type WordsProps = {
  label: string;
  value: string;
  limit: number;
  rows?: number;
  placeholder?: string;
  /** For addresses and other text that never runs from right to left. */
  ltr?: boolean;
  /** Take the keyboard at once, with all words selected. */
  eager?: boolean;
  onChange: (value: string) => void;
};

export function Words({ label, value, limit, rows, placeholder, ltr = false, eager = false, onChange }: WordsProps) {
  const id = useId();
  const shared = {
    id,
    dir: ltr ? "ltr" : "auto",
    value,
    maxLength: limit,
    placeholder,
    autoFocus: eager,
    onFocus: eager ? (event: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => event.currentTarget.select() : undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {rows ? <textarea rows={rows} {...shared} /> : <input type="text" spellCheck={ltr ? false : undefined} {...shared} />}
    </div>
  );
}
