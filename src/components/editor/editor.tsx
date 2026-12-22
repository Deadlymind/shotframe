"use client";

import { LanguageMenu } from "../../app/language";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { ClipboardCopy, ClipboardPaste, Frame, ImageUp, Layers, PencilLine, Sparkles, SwatchBook, Upload } from "lucide-react";
import { toast } from "sonner";
import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { localizedDoc } from "@/lib/shot/text";
import { Message } from "./message";
import { LogoMark } from "@/components/site/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { moveAnnotation } from "@/lib/shot/annotations";
import { annotationColors, defaultDoc, newId } from "@/lib/shot/defaults";
import { copyImage, downloadBlob, exportFileName, exportImage, formatInfo, type ExportOptions } from "@/lib/shot/export";
import { computeLayout } from "@/lib/shot/geometry";
import { historyReducer, initHistory } from "@/lib/shot/history";
import { isImageFile, loadImage } from "@/lib/shot/image";
import { loadUserPresets, saveUserPresets } from "@/lib/shot/presets";
import { isSampleId, makeSample, samples, type SampleId } from "@/lib/shot/samples";
import type { Annotation, Assets, Doc, ShotImage, StylePreset, Tool } from "@/lib/shot/types";
import { cn } from "@/lib/utils";
import { AnnotatePanel } from "./annotate-panel";
import { CanvasPanel } from "./canvas-panel";
import { EditorContext, type EditorApi } from "./context";
import { DesignPanel } from "./design-panel";
import { ExportMenu } from "./export-menu";
import { PresetsPanel } from "./presets-panel";
import { Stage } from "./stage";
import { Toolbar } from "./toolbar";
import { tools } from "./tools";

const noopSubscribe = () => () => {};
/** False on the server and during hydration, true afterwards. */
function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === "TEXTAREA" || target.tagName === "SELECT") return true;
  if (target.tagName === "INPUT") {
    const type = (target as HTMLInputElement).type;
    return !["checkbox", "radio", "range", "button", "color"].includes(type);
  }
  return false;
}

function inOverlay(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && !!target.closest('[role="menu"], [role="listbox"], [role="dialog"]');
}

export function Editor() {
  const ready = useIsClient();
  const sample = useSearchParams().get("sample");
  if (!ready) return <EditorShell />;
  return <EditorApp initialSample={isSampleId(sample) ? sample : null} />;
}

/** Shown while the page hydrates; the editor itself only renders in the browser. */
function EditorShell() {
  return (
    <div className="flex h-dvh flex-col" aria-busy="true">
      <div className="flex h-14 items-center gap-2 border-b px-3">
        <LogoMark />
        <span className="font-heading font-semibold">ShotFrame</span>
      </div>
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Loading the editor…</div>
    </div>
  );
}

function EmptyState({ onPick, onPaste, onSample }: { onPick: () => void; onPaste: () => void; onSample: (id: SampleId) => void }) {
  const [before, after] = t("Paste a screenshot with {shortcut}, drop a file anywhere or choose an image. It stays on this device.").split("{shortcut}");
  return (
    <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-4">
      <div className="bg-dotgrid my-auto w-full max-w-xl rounded-3xl border border-dashed border-brand/40 p-6 text-center sm:p-10">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand text-brand-foreground shadow-lg shadow-brand/30">
          <ImageUp className="size-7" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Add a screenshot</h1>
        <p translate="no" className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          {before}<bdi dir="ltr" className="whitespace-nowrap"><kbd className="rounded border px-1 font-mono text-xs">Ctrl</kbd> + <kbd className="rounded border px-1 font-mono text-xs">V</kbd></bdi>{after}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button type="button" size="lg" onClick={onPick} className="bg-brand text-brand-foreground hover:bg-brand/90">
            <Upload /> Choose an image
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={onPaste}>
            <ClipboardPaste /> Paste from clipboard
          </Button>
        </div>
        <div className="mt-8 border-t pt-5">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Or try a made-up sample</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {samples.map((s) => (
              <Button key={s.id} type="button" size="sm" variant="secondary" title={s.hint} onClick={() => onSample(s.id)}>
                <Sparkles /> {s.label}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Never repeats, even when the editor is left and opened again: the annotation panel remembers the last one it honoured. */
let textFocusRequests = 0;

function dimensions({ width, height }: { width: number; height: number }) {
  const size = `${width} × ${height}`;
  return rtl() ? `\u2066${size}\u2069` : size;
}

function EditorApp({ initialSample }: { initialSample: SampleId | null }) {
  const [history, dispatch] = useReducer(historyReducer, undefined, () => initHistory(defaultDoc()));
  const lang = useLocale();
  const [revision, setRevision] = useState(0);
  // Canvas pixels, unlike DOM text, do not update on their own when a script font finishes loading.
  useEffect(() => {
    if (!document.fonts) return;
    const repaint = () => setRevision((v) => v + 1);
    document.fonts.addEventListener("loadingdone", repaint);
    return () => document.fonts.removeEventListener("loadingdone", repaint);
  }, []);
  const labels = useMemo(() => ({
    lang, revision, windowTitle: t("Untitled"), headline: t("Your headline goes here"),
    watermark: t("Made with ShotFrame"), label: t("Label"),
  }), [lang, revision]);
  const [sampleId, setSampleId] = useState(initialSample);
  const [files, setAssets] = useState<Assets>({ image: null, bgImage: null });
  const sample = useMemo(() => sampleId ? makeSample(sampleId, labels.lang) : null, [sampleId, labels]);
  const assets = useMemo(() => sample ? { ...files, image: sample } : files, [files, sample]);
  const labelKey = samples.find((s) => s.id === sampleId)?.label ?? assets.image?.generatedLabel;
  const displayName = lang !== "en" && labelKey ? t(labelKey) : assets.image?.name;
  const [tool, setToolState] = useState<Tool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [annColor, setAnnColorState] = useState(annotationColors[0]);
  const [tab, setTab] = useState("design");
  const [userPresets, setUserPresetsState] = useState<StylePreset[]>(() => loadUserPresets());
  const [textFocus, setTextFocus] = useState(() => textFocusRequests);
  const [exportOptions, setExportOptions] = useState<ExportOptions>({ format: "png", scale: 2, quality: 0.92 });
  const [busy, setBusy] = useState(false);
  const [dropping, setDropping] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const doc = useMemo(() => localizedDoc(history.present, labels), [history.present, labels]);
  const layout = useMemo(() => computeLayout(doc, assets.image), [doc, assets.image]);
  const selected = useMemo(() => doc.annotations.find((a) => a.id === selectedId) ?? null, [doc.annotations, selectedId]);

  const update = useCallback((recipe: (d: Doc) => Doc, tag?: string) => dispatch({ type: "update", recipe, tag, at: performance.now() }), []);
  const patch = useCallback<EditorApi["patch"]>((key, value, tag) => update((d) => ({ ...d, [key]: { ...d[key], ...value } }), tag), [update]);
  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  const setTool = useCallback((next: Tool) => {
    setToolState(next);
    if (next !== "select") setSelectedId(null);
  }, []);

  const updateAnnotation = useCallback(
    (id: string, change: Partial<Annotation>, tag?: string) =>
      update((d) => ({ ...d, annotations: d.annotations.map((a) => (a.id === id ? ({ ...a, ...change } as Annotation) : a)) }), tag),
    [update],
  );
  const deleteAnnotation = useCallback(
    (id: string) => {
      update((d) => (d.annotations.some((a) => a.id === id) ? { ...d, annotations: d.annotations.filter((a) => a.id !== id) } : d));
      setSelectedId((current) => (current === id ? null : current));
    },
    [update],
  );
  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setTab("annotate");
  }, []);
  const setAnnColor = useCallback(
    (color: string) => {
      setAnnColorState(color);
      if (selected && selected.type !== "blur" && selected.type !== "pixelate") updateAnnotation(selected.id, { color }, `ann:${selected.id}:color`);
    },
    [selected, updateAnnotation],
  );
  const annotationCreated = useCallback((a: Annotation) => {
    setTab("annotate");
    if (a.type === "text") {
      textFocusRequests += 1;
      setTextFocus(textFocusRequests);
    }
  }, []);
  const setUserPresets = useCallback((presets: StylePreset[]) => {
    setUserPresetsState(presets);
    const saved = saveUserPresets(presets);
    if (!saved) toast.error(<Message text="Could not save presets in this browser's storage." />);
    return saved;
  }, []);

  const addFile = useCallback(async (file: Blob, name: string, target: "image" | "bgImage", fromClipboard = false) => {
    try {
      const { image, reduced } = await loadImage(file, name);
      if (fromClipboard) image.generatedLabel = "Pasted screenshot";
      setAssets((a) => ({ ...a, [target]: image }));
      if (target === "bgImage") {
        update((d) => ({ ...d, background: { ...d.background, kind: "image" } }));
      } else {
        setSampleId(null);
        const values = { size: dimensions(image) };
        if (reduced) toast.info(<Message text="That image was very large, so it was scaled down to {size}." values={values} />);
        else toast.success(<Message text="Added {size} screenshot" values={values} />);
      }
    } catch (error) {
      toast.error(<Message text={error instanceof Error && error.name === "Error" ? error.message : "That file could not be read as an image."} />);
    }
  }, [update]);

  const loadSample = useCallback((id: SampleId) => {
    setSampleId(id);
    setAssets((a) => ({ ...a, image: null }));
    toast.success(<Message text="Sample loaded. Everything in it is made up." />);
  }, []);

  const pasteFromClipboard = useCallback(async () => {
    const showShortcut = () => toast.info(<Message text="Press Ctrl+V (or ⌘V) to paste a screenshot here." />);
    if (!navigator.clipboard?.read) {
      showShortcut();
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) {
          await addFile(await item.getType(type), "pasted-screenshot", "image", true);
          return;
        }
      }
      toast.info(<Message text="There is no image on the clipboard. Copy a screenshot first." />);
    } catch {
      showShortcut();
    }
  }, [addFile]);

  const runExport = useCallback(
    async (mode: "download" | "copy") => {
      if (!assets.image || busy) return;
      setBusy(true);
      try {
        if (mode === "copy") {
          const result = await copyImage(doc, assets, exportOptions.scale);
          toast.success(<Message text="Copied a {size} PNG to the clipboard" values={{ size: dimensions(result) }} />);
        } else {
          const result = await exportImage(doc, assets, exportOptions);
          downloadBlob(result.blob, exportFileName(assets.image.name, result));
          if (result.format !== exportOptions.format) toast.info(<Message text={`This browser cannot write ${formatInfo[exportOptions.format].label}, so a PNG was saved instead.`} />);
          else toast.success(<Message text="Saved {format}, {size} px" values={{ format: formatInfo[result.format].label, size: dimensions(result) }} />);
        }
      } catch (error) {
        toast.error(<Message text={error instanceof Error && error.name === "Error" ? error.message : "The export failed."} />);
      } finally {
        setBusy(false);
      }
    },
    [assets, busy, doc, exportOptions],
  );

  const onPaste = useEffectEvent((e: ClipboardEvent) => {
    // A cell copied from a spreadsheet carries its text and a picture of it. Pasted into a text field, the
    // text is what was meant: it used to be dropped and the screenshot replaced by the picture.
    if (isEditable(e.target) && e.clipboardData?.types.includes("text/plain")) return;
    const file = Array.from(e.clipboardData?.files ?? []).find(isImageFile);
    if (!file) return;
    e.preventDefault();
    void addFile(file, file.name || "pasted-screenshot", "image", !file.name);
  });

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (isEditable(e.target) || inOverlay(e.target)) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (mod && key === "y") {
      e.preventDefault();
      redo();
    } else if (mod && key === "s") {
      e.preventDefault();
      void runExport("download");
    } else if (mod && e.shiftKey && key === "c") {
      e.preventDefault();
      void runExport("copy");
    } else if (mod && key === "d" && selected) {
      e.preventDefault();
      const copy = { ...moveAnnotation(selected, 0.03, 0.03), id: newId() };
      update((d) => ({ ...d, annotations: [...d.annotations, copy] }));
      setSelectedId(copy.id);
    } else if (!mod && !e.altKey && (e.key === "Delete" || e.key === "Backspace") && selected) {
      e.preventDefault();
      deleteAnnotation(selected.id);
    } else if (!mod && !e.altKey && e.key === "Escape") {
      if (tool !== "select") setToolState("select");
      else setSelectedId(null);
    } else if (!mod && !e.altKey && assets.image && key.length === 1) {
      const match = tools.find((t) => t.key.toLowerCase() === key);
      if (match) setTool(match.id);
    }
  });

  useEffect(() => {
    const paste = (e: ClipboardEvent) => onPaste(e);
    const keydown = (e: KeyboardEvent) => onKeyDown(e);
    document.addEventListener("paste", paste);
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("paste", paste);
      document.removeEventListener("keydown", keydown);
    };
  }, []);

  const api: EditorApi = {
    doc,
    labels,
    assets,
    layout,
    update,
    patch,
    tool,
    setTool,
    selectedId,
    selected,
    select,
    annColor,
    setAnnColor,
    updateAnnotation,
    deleteAnnotation,
    annotationCreated,
    pickImage: () => fileRef.current?.click(),
    pickBackground: () => bgFileRef.current?.click(),
    setBackgroundImage: (image: ShotImage | null) => setAssets((a) => ({ ...a, bgImage: image })),
    userPresets,
    setUserPresets,
    textFocus,
  };

  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  return (
    <EditorContext.Provider value={api}>
      <div
        className="relative flex h-dvh flex-col overflow-hidden"
        onDragEnter={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          dragDepth.current += 1;
          setDropping(true);
        }}
        onDragOver={(e) => {
          if (hasFiles(e)) e.preventDefault();
        }}
        onDragLeave={(e) => {
          if (!hasFiles(e)) return;
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDropping(false);
        }}
        onDrop={(e) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          dragDepth.current = 0;
          setDropping(false);
          const file = Array.from(e.dataTransfer.files).find(isImageFile);
          if (file) void addFile(file, file.name, "image");
          else toast.error(<Message text="Drop an image file: PNG, JPEG, WebP, GIF, BMP, AVIF or SVG." />);
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void addFile(file, file.name, "image");
            e.target.value = "";
          }}
        />
        <input
          ref={bgFileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void addFile(file, file.name, "bgImage");
            e.target.value = "";
          }}
        />

        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 max-[390px]:gap-0 max-[390px]:px-1">
          <Link href="/" className="flex items-center gap-2 font-heading text-[17px] font-semibold tracking-tight" aria-label="ShotFrame home">
            <LogoMark />
            <span className="hidden sm:inline">
              <bdi translate="no">Shot<span className="text-brand">Frame</span></bdi>
            </span>
          </Link>
          <nav className="ml-2 hidden items-center lg:flex [html:not([lang=en])_&]:max-xl:hidden!" aria-label="Site">
            <Link href="/faq/" className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              FAQ
            </Link>
            <Link href="/privacy/" className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              Privacy
            </Link>
          </nav>
          <div className="ms-auto flex items-center gap-1.5 max-[379px]:[&_.ld-design]:hidden!">
            <Button type="button" variant="outline" size="lg" className="max-[390px]:px-1.5" aria-label={assets.image ? "Replace" : "Add image"} onClick={api.pickImage}>
              <Upload /> <span className="hidden sm:inline [html:not([lang=en])_&]:max-lg:hidden!">{assets.image ? "Replace" : "Add image"}</span>
            </Button>
            <DropdownMenu dir={rtl() ? "rtl" : "ltr"}>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="lg" className="max-[390px]:px-1.5" aria-label="Load a sample screenshot">
                  <Sparkles /> <span className="hidden md:inline [html:not([lang=en])_&]:max-lg:hidden!">Samples</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>Made-up sample screenshots</DropdownMenuLabel>
                {samples.map((s) => (
                  <DropdownMenuItem key={s.id} onSelect={() => loadSample(s.id)} className="flex-col items-start gap-0">
                    <span>{s.label}</span>
                    <span className="text-xs text-muted-foreground">{s.hint}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <LanguageMenu />
            <ThemeToggle />
            <Button type="button" variant="outline" size="icon-lg" disabled={!assets.image || busy} aria-label="Copy image to clipboard" title="Copy image (Ctrl+Shift+C)" onClick={() => void runExport("copy")}>
              <ClipboardCopy />
            </Button>
            <ExportMenu options={exportOptions} onOptions={setExportOptions} onDownload={() => void runExport("download")} onCopy={() => void runExport("copy")} busy={busy} />
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <section className="bg-workspace flex h-[46dvh] shrink-0 flex-col lg:h-auto lg:min-w-0 lg:flex-1" aria-label="Preview">
            <Toolbar canUndo={history.past.length > 0} canRedo={history.future.length > 0} onUndo={undo} onRedo={redo} />
            {assets.image ? (
              <>
                <div className="flex min-h-0 flex-1 p-3 sm:p-5">
                  <Stage />
                </div>
                <div className="tabular flex shrink-0 items-center justify-between gap-3 border-t bg-background px-3 py-1 text-xs text-muted-foreground">
                  <span className="truncate">
                    <bdi translate="no">{displayName}</bdi> · <bdi dir="ltr">{assets.image.width} × {assets.image.height}</bdi>
                  </span>
                  <span className="shrink-0">
                    Canvas <bdi dir="ltr">{layout.W} × {layout.H}</bdi>
                  </span>
                </div>
              </>
            ) : (
              <EmptyState onPick={api.pickImage} onPaste={() => void pasteFromClipboard()} onSample={loadSample} />
            )}
          </section>

          <aside className="flex min-h-0 flex-1 flex-col border-t bg-background lg:w-[372px] lg:flex-none lg:border-t-0 lg:border-s" aria-label="Settings">
            <Tabs dir={rtl() ? "rtl" : "ltr"} value={tab} onValueChange={setTab} className="min-h-0 flex-1 gap-0">
              <div className="shrink-0 border-b px-3 py-2">
                <TabsList className={cn("w-full max-[370px]:[&_svg]:hidden", lang !== "en" && "min-h-8 items-stretch group-data-horizontal/tabs:h-auto [&_button]:h-auto [&_button]:min-w-0 [&_button]:px-1 [&_button]:whitespace-normal [&_svg]:hidden")}>
                  <TabsTrigger value="design" className="flex-1 gap-1.5 text-xs">
                    <SwatchBook className="size-3.5" /> Design
                  </TabsTrigger>
                  <TabsTrigger value="canvas" className="flex-1 gap-1.5 text-xs">
                    <Frame className="size-3.5" /> Canvas
                  </TabsTrigger>
                  <TabsTrigger value="annotate" className="flex-1 gap-1.5 text-xs">
                    <PencilLine className="size-3.5" /> Annotate
                  </TabsTrigger>
                  <TabsTrigger value="presets" className="flex-1 gap-1.5 text-xs">
                    <Layers className="size-3.5" /> Presets
                  </TabsTrigger>
                </TabsList>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <TabsContent value="design">
                  <DesignPanel />
                </TabsContent>
                <TabsContent value="canvas">
                  <CanvasPanel />
                </TabsContent>
                <TabsContent value="annotate">
                  <AnnotatePanel />
                </TabsContent>
                <TabsContent value="presets">
                  <PresetsPanel />
                </TabsContent>
              </div>
            </Tabs>
          </aside>
        </div>

        <div
          className={cn(
            "pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-brand/15 backdrop-blur-sm transition-opacity",
            dropping ? "opacity-100" : "opacity-0",
          )}
          aria-hidden="true"
        >
          <div className="rounded-2xl border-2 border-dashed border-brand bg-background px-8 py-6 text-lg font-semibold shadow-xl">Drop the screenshot to use it</div>
        </div>
      </div>
    </EditorContext.Provider>
  );
}
