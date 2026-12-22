"use client";
import { type CSSProperties, useEffect, useRef } from "react";
import { SiteHeader } from "@/components/site/site-header";
import { t } from "@/i18n";
import { toast, useIntake } from "@/kit";
import { IMAGE_ACCEPT } from "@/lib/pictures";
import { PROJECT_ENDING } from "@/lib/shot/project";
import type { WallPaint } from "@/lib/shot/wall";
import { useLocale } from "@/use-locale";
import { Bar } from "./bar";
import { CropTable } from "./crop-table";
import { DeskContext, focusStage, useDesk } from "./desk";
import { Board, Placard, Shelf } from "./panel";
import { useSlip } from "./slips";
import { Stage } from "./stage";
import { Rail } from "./tools";
import { useDeskState } from "./use-desk";
import { useEditorCommands } from "./use-editor-commands";
import { useExport } from "./use-export";

/** The room where pictures are framed: one wall in the colour of the backdrop, and white woodwork around it. */
export function Editor() {
  const { desk, paint } = useDeskState();
  return (
    <DeskContext value={desk}>
      <Room paint={paint} />
    </DeskContext>
  );
}

/** Work that this browser cannot keep would be gone with the page, so it says so, once, and asks before it closes. */
function useCareForWork() {
  const { refused, canUndo, saveProject } = useDesk();
  const atRisk = refused && canUndo;
  const keep = useRef(saveProject);
  useEffect(() => {
    keep.current = saveProject;
  });
  useEffect(() => {
    if (!atRisk) return;
    toast.warning("This browser does not keep your work", {
      id: "refused",
      description: "Save a project before you close the page.",
      duration: 20_000,
      action: { label: "Save project", onClick: () => void keep.current() },
    });
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [atRisk]);
}

function Room({ paint }: { paint: WallPaint }) {
  useLocale();
  const desk = useDesk();
  const { section, opened, away, setAway, cropping, take, layout } = desk;
  const exporter = useExport();
  const slip = useSlip();
  const intake = useIntake({ accept: `${IMAGE_ACCEPT},.${PROJECT_ENDING}`, multiple: true, dropText: t("Drop to hang it on the wall"), onFiles: (files, how) => void take(files, how) });
  useEditorCommands(exporter, intake.pick);
  useCareForWork();

  // Until the browser has looked for a draft, the stylesheet knows the paint, for the light and the dark theme.
  const wall = opened ? ({ "--wall": paint.wall, "--on-wall": paint.on, "--off-wall": paint.other, "--shape": (layout.H / layout.W).toFixed(4) } as CSSProperties) : undefined;
  return (
    <div className="room on-wall" style={wall} data-away={away || undefined}>
      <SiteHeader />
      <Bar exporter={exporter} onPick={intake.pick} />
      <main id="main" className="floor" data-section={section ?? undefined} data-slip={slip ? "" : undefined} data-crop={cropping ? "" : undefined} data-card={slip || section ? "" : undefined}>
        <h1 className="unseen">Screenshot editor</h1>
        <Rail />
        <div className="wall">{cropping ? <CropTable /> : <Stage />}</div>
        <div className="dock">
          <Shelf onAdd={intake.pick} />
          <Placard />
        </div>
        <Board />
      </main>
      {away ? (
        <button
          type="button"
          className="btn come-back"
          autoFocus
          onClick={() => {
            setAway(false);
            focusStage();
          }}
        >
          Back to work
        </button>
      ) : null}
      {intake.field}
    </div>
  );
}
