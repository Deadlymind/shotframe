"use client";

import { Redo2, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useEditor } from "./context";
import { tools } from "./tools";

export function Toolbar({ canUndo, canRedo, onUndo, onRedo }: { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void }) {
  const { tool, setTool, selected, deleteAnnotation, assets, annColor } = useEditor();
  const disabled = !assets.image;
  return (
    <div className="flex items-center gap-1 border-b bg-background px-2 py-1.5" role="toolbar" aria-label="Annotation tools">
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
      {tools.map((t) => (
        <Tooltip key={t.id}>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={disabled}
              aria-label={`${t.label} (${t.key})`}
              aria-pressed={tool === t.id}
              onClick={() => setTool(t.id)}
              className={cn("shrink-0", tool === t.id && "bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand")}
            >
              <t.icon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {t.label} <kbd className="ml-1 rounded border border-current/30 px-1 font-mono text-[10px]">{t.key}</kbd>
          </TooltipContent>
        </Tooltip>
      ))}
      <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
      <span className="size-4 shrink-0 rounded-full border border-black/10 dark:border-white/20" style={{ backgroundColor: annColor }} title="Colour for new annotations" aria-hidden="true" />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" size="icon" variant="ghost" disabled={!selected} aria-label="Delete selected annotation" onClick={() => selected && deleteAnnotation(selected.id)} className="shrink-0">
            <Trash2 />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Delete selected (Del)</TooltipContent>
      </Tooltip>
      </div>
      <span className="flex shrink-0 items-center gap-1 border-s ps-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" size="icon" variant="ghost" disabled={!canUndo} aria-label="Undo" onClick={onUndo}>
              <Undo2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" size="icon" variant="ghost" disabled={!canRedo} aria-label="Redo" onClick={onRedo}>
              <Redo2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Redo (Ctrl+Shift+Z)</TooltipContent>
        </Tooltip>
      </span>
    </div>
  );
}
