"use client";

import { useId, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { normalizeHex } from "@/lib/shot/color";
import { cn } from "@/lib/utils";

export function Section({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b px-4 py-4 last:border-b-0">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="font-sans text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2">
      <span className="text-[13px] leading-snug text-foreground/80 [overflow-wrap:anywhere]">{label}</span>
      <Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={(v) => onChange(v[0])} />
      <span dir="ltr" className="tabular text-right text-xs text-muted-foreground">
        {Number.isInteger(step) ? Math.round(value) : value.toFixed(1)}
        {suffix}
      </span>
    </div>
  );
}

export function SwitchField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id} className="text-[13px] font-normal text-foreground/80">
        {label}
      </Label>
      <Switch id={id} dir="ltr" checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      spacing={0}
      value={value}
      aria-label={label}
      onValueChange={(v) => {
        if (v) onChange(v as T);
      }}
      className={cn("w-full", className)}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          aria-label={o.title}
          title={o.title}
          className="h-auto min-h-7 min-w-0 flex-1 px-1 py-1 text-xs leading-tight whitespace-normal [overflow-wrap:anywhere] data-[state=on]:bg-brand-soft data-[state=on]:text-brand"
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** A colour well, a hex field and optional quick swatches. */
export function ColorField({
  label,
  value,
  onChange,
  swatches,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  swatches?: string[];
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[5.5rem_1fr] items-center gap-2">
        <Label htmlFor={id} className="text-[13px] leading-snug font-normal text-foreground/80 [overflow-wrap:anywhere]">
          {label}
        </Label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label={`${label} picker`}
            value={normalizeHex(value) ?? "#000000"}
            onChange={(e) => onChange(e.target.value)}
            className="color-well size-8 shrink-0 cursor-pointer rounded-md border bg-transparent p-0"
          />
          <Input
            id={id}
            dir="ltr"
            value={draft ?? value}
            spellCheck={false}
            maxLength={7}
            className="h-8 font-mono text-xs uppercase"
            onChange={(e) => {
              setDraft(e.target.value);
              const hex = normalizeHex(e.target.value);
              if (hex && e.target.value.replace("#", "").length === 6) onChange(hex);
            }}
            onBlur={() => {
              const hex = draft === null ? null : normalizeHex(draft);
              if (hex) onChange(hex);
              setDraft(null);
            }}
          />
        </div>
      </div>
      {swatches ? <Swatches label={label} colors={swatches} value={value} onPick={onChange} /> : null}
    </div>
  );
}

export function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string; onPick: (hex: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${label} swatches`}>
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          title={c}
          aria-label={`Use ${c}`}
          aria-pressed={value.toLowerCase() === c.toLowerCase()}
          onClick={() => onPick(c)}
          className={cn(
            "size-6 rounded-full border border-black/10 outline-offset-2 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-ring dark:border-white/20",
            value.toLowerCase() === c.toLowerCase() && "ring-2 ring-brand ring-offset-2 ring-offset-background",
          )}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}

export function FieldRow({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-center gap-2">
      <Label htmlFor={htmlFor} className="text-[13px] leading-snug font-normal text-foreground/80 [overflow-wrap:anywhere]">
        {label}
      </Label>
      {children}
    </div>
  );
}
