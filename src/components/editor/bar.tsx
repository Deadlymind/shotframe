"use client";
import { ChevronDown, ChevronLeft, ChevronRight, CircleStop, ClipboardCopy, ClipboardPaste, Download, FolderOpen, Images, ImagePlus, ListRestart, Package, Redo2, Save, Undo2 } from "lucide-react";
import { closeFlyout, Flyout } from "@/components/site/flyout";
import { t } from "@/i18n";
import { PROJECT_ENDING } from "@/lib/shot/project";
import { formatInfo } from "@/lib/shot/export";
import { samples } from "@/lib/shot/samples";
import { useLocale } from "@/use-locale";
import { useDesk } from "./desk";
import { ExportPanel, exportLabel } from "./export-panel";
import { shotTitle } from "./use-actions";
import type { Exporter } from "./use-export";
import { useFilePicker } from "./use-file-picker";

/** Closes the sheet first, so that a file dialog or a message does not have to share the screen with it. */
const then = (run: () => void) => (event: { currentTarget: Element }) => {
  closeFlyout(event.currentTarget);
  run();
};

function AddMenu({ onPick }: { onPick: () => void }) {
  const { addSample, pasteFromClipboard } = useDesk();
  return (
    <Flyout
      className="btn bar-add"
      label="Add screenshots"
      title="Add screenshots"
      sheetClass="menu"
      button={
        <>
          <ImagePlus size={20} aria-hidden="true" />
          <span>Add screenshots</span>
        </>
      }
    >
      <button type="button" className="menu-item" onClick={then(onPick)}>
        <Images size={20} aria-hidden="true" />
        <span>
          Choose files <small>Several at once share one look</small>
        </span>
      </button>
      <button type="button" className="menu-item" onClick={then(() => void pasteFromClipboard())}>
        <ClipboardPaste size={20} aria-hidden="true" />
        <span>Paste from clipboard</span>
      </button>
      <p className="menu-title">Samples, all made up</p>
      {samples.map(({ id, label, hint }) => (
        <button key={id} type="button" className="menu-item" onClick={then(() => addSample(id))}>
          <span>
            <b>{label}</b> <small>{hint}</small>
          </span>
        </button>
      ))}
    </Flyout>
  );
}

function ProjectMenu() {
  useLocale();
  const { openProject, saveProject, startAgain, savedAt, refused } = useDesk();
  const picker = useFilePicker(`.${PROJECT_ENDING}`, (file) => void openProject(file));
  return (
    <>
      <Flyout
        className="btn bar-project"
        label="Project"
        title="Project"
        sheetClass="menu"
        button={
          <>
            <Package size={20} aria-hidden="true" />
            <span>Project</span>
          </>
        }
      >
        <button type="button" className="menu-item" onClick={then(picker.pick)}>
          <FolderOpen size={20} aria-hidden="true" />
          <span>Open project</span>
        </button>
        <button type="button" className="menu-item" onClick={then(() => void saveProject())}>
          <Save size={20} aria-hidden="true" />
          <span>
            Save project <small>One file with all screenshots, crops, marks and the look. It holds the originals, with everything you have hidden.</small>
          </span>
        </button>
        <button type="button" className="menu-item" onClick={then(startAgain)}>
          <ListRestart size={20} aria-hidden="true" />
          <span>Start again</span>
        </button>
        <p className="menu-note">
          {refused ? (
            "This browser does not keep your work. Save a project before you close the page."
          ) : savedAt ? (
            <span data-user-content="">{t("Kept in this browser, last at {time}", { time: new Date(savedAt).toLocaleTimeString(undefined, { timeStyle: "short" }) })}</span>
          ) : (
            "Your work is kept in this browser while you go."
          )}
        </p>
      </Flyout>
      {picker.field}
    </>
  );
}

/** Which of several screenshots hangs on the wall. */
function Switcher() {
  useLocale();
  const { bench, shot, show, openSection, section } = useDesk();
  const { shots } = bench;
  const at = shots.findIndex(({ id }) => id === shot.id);
  const many = shots.length > 1;
  const turn = (step: number) => show(shots[(at + step + shots.length) % shots.length].id);
  return (
    <div className="switcher" data-many={many || undefined}>
      {many ? (
        <button type="button" className="icon-button" aria-label="Previous screenshot" title="Previous screenshot" onClick={() => turn(-1)}>
          <ChevronLeft size={20} aria-hidden="true" className="flips" />
        </button>
      ) : null}
      <button type="button" className="switcher-name" onClick={() => (section === "shots" ? undefined : openSection("shots"))} title={t("Screenshots")}>
        <bdi data-user-content="">{shotTitle(shot)}</bdi>
        {many ? (
          <span className="num" data-user-content="">
            {t("{number} of {count}", { number: at + 1, count: shots.length })}
          </span>
        ) : null}
      </button>
      {many ? (
        <button type="button" className="icon-button" aria-label="Next screenshot" title="Next screenshot" onClick={() => turn(1)}>
          <ChevronRight size={20} aria-hidden="true" className="flips" />
        </button>
      ) : null}
    </div>
  );
}

/** What concerns the whole piece of work. The export is always at the end of it. */
export function Bar({ exporter, onPick }: { exporter: Exporter; onPick: () => void }) {
  useLocale();
  const { undo, redo, canUndo, canRedo } = useDesk();
  const { options, running, stop, start, copyImage, ready, tooLarge, count } = exporter;
  return (
    <div className="bar" role="group" aria-label="Work">
      <AddMenu onPick={onPick} />
      <ProjectMenu />
      <button type="button" className="icon-button" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}>
        <Undo2 size={20} aria-hidden="true" className="flips" />
      </button>
      <button type="button" className="icon-button" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={redo}>
        <Redo2 size={20} aria-hidden="true" className="flips" />
      </button>
      <Switcher />
      <button type="button" className="btn bar-copy" aria-label="Copy image" title="Copy image" disabled={!ready || tooLarge || running !== null} onClick={() => void copyImage()}>
        <ClipboardCopy size={20} aria-hidden="true" />
      </button>
      <div className="bar-export">
        {running ? (
          <button type="button" className="btn btn-main" onClick={stop}>
            <CircleStop size={20} aria-hidden="true" />
            <span className="num" data-user-content="">
              {running.count > 1 ? t("Stop, {done} of {count}", running) : t("Exporting…")}
            </span>
          </button>
        ) : (
          <button type="button" className="btn btn-main" disabled={!ready} onClick={() => void start()}>
            <Download size={20} aria-hidden="true" />
            <span data-user-content="">{exportLabel(count)}</span>
          </button>
        )}
        <Flyout
          className="btn bar-options"
          title="Export options"
          sheetClass="export-sheet"
          button={
            <>
              <span className="unseen">Export options</span>
              <span className="num" translate="no">
                {formatInfo[options.format].label} {options.scale}x
              </span>
              <ChevronDown size={18} aria-hidden="true" />
            </>
          }
        >
          <ExportPanel exporter={exporter} />
        </Flyout>
      </div>
    </div>
  );
}
