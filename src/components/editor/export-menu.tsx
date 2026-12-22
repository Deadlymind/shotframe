"use client";

import { ClipboardCopy, Download, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { exportSize, exportTooLarge, formatInfo, type ExportFormat, type ExportOptions } from "@/lib/shot/export";
import { useEditor } from "./context";
import { FieldRow, Segmented, SliderField } from "./controls";

const formats: ExportFormat[] = ["png", "jpeg", "webp"];

export function ExportMenu({
  options,
  onOptions,
  onDownload,
  onCopy,
  busy,
}: {
  options: ExportOptions;
  onOptions: (options: ExportOptions) => void;
  onDownload: () => void;
  onCopy: () => void;
  busy: boolean;
}) {
  const { doc, assets } = useEditor();
  const disabled = !assets.image || busy;
  const size = exportSize(doc, assets, options.scale);
  const tooLarge = exportTooLarge(doc, assets, options.scale);
  return (
    <div className="flex items-center">
      <Button type="button" size="lg" aria-label="Export" disabled={disabled} onClick={onDownload} className="rounded-e-none bg-brand text-brand-foreground hover:bg-brand/90">
        <Download /> <span className="hidden sm:inline">Export</span>
        <span className="hidden text-xs font-normal opacity-80 md:inline">
          {formatInfo[options.format].label} · {options.scale}x
        </span>
      </Button>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            size="icon-lg"
            aria-label="Export options"
            className="rounded-s-none border-s border-s-brand-foreground/25 bg-brand text-brand-foreground hover:bg-brand/90"
          >
            <ChevronDown />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-1rem)] space-y-3 overflow-y-auto">
          <div>
            <div className="font-heading text-sm font-semibold">Export</div>
            <p className="text-xs text-muted-foreground">The file is made in your browser from the same drawing code as the preview.</p>
          </div>
          <FieldRow label="Format">
            <Segmented
              label="File format"
              value={options.format}
              options={formats.map((f) => ({ value: f, label: formatInfo[f].label }))}
              onChange={(format) => onOptions({ ...options, format })}
            />
          </FieldRow>
          <FieldRow label="Scale">
            <Segmented
              label="Export scale"
              value={String(options.scale) as "1" | "2" | "3"}
              options={[
                { value: "1", label: "1x" },
                { value: "2", label: "2x" },
                { value: "3", label: "3x" },
              ]}
              onChange={(s) => onOptions({ ...options, scale: Number(s) })}
            />
          </FieldRow>
          {options.format !== "png" ? (
            <SliderField
              label="Quality"
              value={Math.round(options.quality * 100)}
              min={40}
              max={100}
              suffix="%"
              onChange={(q) => onOptions({ ...options, quality: q / 100 })}
            />
          ) : null}
          <p className="tabular text-xs text-muted-foreground" data-testid="export-size">
            Output: <bdi dir="ltr">{size.width} × {size.height} px</bdi>
            {doc.background.kind === "transparent" ? (options.format === "jpeg" ? " · JPEG has no transparency, white is used" : " · transparent background") : ""}
          </p>
          {tooLarge ? <p className="text-xs text-destructive">That is too large for a browser canvas. Pick a smaller scale or canvas size.</p> : null}
          <div className="grid grid-cols-2 gap-2 [&_button]:h-auto [&_button]:min-h-8 [&_button]:py-1 [&_button]:whitespace-normal">
            <Button type="button" disabled={disabled || tooLarge} onClick={onDownload} className="bg-brand text-brand-foreground hover:bg-brand/90">
              <Download /> Download
            </Button>
            <Button type="button" variant="outline" disabled={disabled || tooLarge} onClick={onCopy}>
              <ClipboardCopy /> Copy image
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Copy always places a PNG on the clipboard, at the chosen scale.</p>
        </PopoverContent>
      </Popover>
    </div>
  );
}
