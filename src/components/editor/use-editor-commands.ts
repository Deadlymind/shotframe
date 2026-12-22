"use client";
import { t } from "@/i18n";
import { isWriting, useCommands } from "@/kit";
import { holdsMore } from "@/lib/shot/clean";
import { builtInPresets, wearing } from "@/lib/shot/presets";
import { useLocale } from "@/use-locale";
import { focusStage, useDesk } from "./desk";
import { sections } from "./sections";
import { useSlip } from "./slips";
import { toolGroups, useTools } from "./tools";
import type { Exporter } from "./use-export";
import { useChosenMark } from "./use-marks";

/** Everything the keyboard and the command palette can do here. */
export function useEditorCommands(exporter: Exporter, pick: () => void): void {
  useLocale();
  const desk = useDesk();
  const { bench, shot, selected, assets, away, cropping } = desk;
  const { take } = useTools();
  const slip = useSlip();
  const mark = useChosenMark();
  const { shots } = bench;
  const turn = (step: number) => desk.show(shots[(shots.indexOf(shot) + step + shots.length) % shots.length].id);
  const ready = assets.image !== null;
  const [file, work, tools, marks, view, looks, change] = [t("File"), t("Work"), t("Tools"), t("Annotations"), t("View"), t("Look"), t("Settings")];

  const comeBack = () => {
    desk.setAway(false);
    focusStage();
  };
  /** One step back at a time: a sheet, a field, what is in hand, the empty room. */
  const escape = () => {
    const sheet = document.querySelector<HTMLElement>(":popover-open");
    if (sheet) sheet.hidePopover();
    else if (isWriting(document.activeElement)) focusStage();
    else if (slip) {
      slip.close();
      focusStage();
    } else comeBack();
  };

  useCommands([
    { id: "export", title: t("Export"), group: file, keys: "mod+s", when: exporter.ready && !exporter.running, run: () => void exporter.start(), also: "download save png jpeg webp" },
    { id: "copy", title: t("Copy image"), group: file, keys: "mod+shift+c", when: exporter.ready, run: () => void exporter.copyImage(), also: "clipboard" },
    { id: "add", title: t("Add screenshots"), group: file, keys: "mod+o", run: pick, also: "open image upload" },
    { id: "paste", title: t("Paste from clipboard"), group: file, run: () => void desk.pasteFromClipboard() },
    { id: "save-project", title: t("Save project"), group: file, keys: "mod+shift+s", run: () => void desk.saveProject() },
    { id: "save-clean", title: t("Save project without hidden areas"), group: file, when: shots.some(holdsMore), run: () => void desk.saveProject(true), also: "redacted share cropped" },
    { id: "again", title: t("Start again"), group: file, run: desk.startAgain, also: "new clear" },

    { id: "undo", title: t("Undo"), group: work, keys: "mod+z", when: desk.canUndo, run: desk.undo },
    { id: "redo", title: t("Redo"), group: work, keys: ["mod+shift+z", "mod+y"], when: desk.canRedo, run: desk.redo },
    { id: "delete", title: t("Delete the chosen mark"), group: work, keys: ["delete", "backspace"], when: selected !== null, run: mark.remove },
    { id: "duplicate", title: t("Duplicate the chosen mark"), group: work, keys: "mod+d", when: selected !== null, run: mark.duplicate },
    { id: "front", title: t("Bring to front"), group: work, when: selected !== null, run: () => mark.order("front") },
    { id: "back", title: t("Send to back"), group: work, when: selected !== null, run: () => mark.order("back") },
    { id: "escape", title: t("Close or deselect"), group: work, keys: "escape", when: slip !== null || away, run: escape, onlyKeys: true, whileWriting: true },

    // The first group on the rail works on the picture, the others draw on it.
    ...toolGroups.flatMap((tier, at) => {
      const [group, also] = at === 0 ? [tools, "tool"] : [marks, "tool mark draw"];
      return tier.map(({ id, name, key }) => ({ id: `tool-${id}`, title: t(name), group, keys: key, when: ready, run: () => take(id), also }));
    }),

    { id: "next", title: t("Next screenshot"), group: view, keys: ["]", "pagedown"], when: shots.length > 1 && !cropping, run: () => turn(1) },
    { id: "previous", title: t("Previous screenshot"), group: view, keys: ["[", "pageup"], when: shots.length > 1 && !cropping, run: () => turn(-1) },
    { id: "away", title: t("Preview"), group: view, keys: ".", when: ready && !cropping, run: () => (away ? comeBack() : desk.setAway(true)), also: "step back look full screen" },

    ...sections.map(({ id, name }) => ({ id: `section-${id}`, title: t(name), group: change, run: () => (desk.section === id ? undefined : desk.openSection(id)) })),
    { id: "keep-look", title: t("Save this look"), group: looks, run: () => desk.setKeeping(true), also: "preset own" },
    ...builtInPresets.map((preset) => ({
      id: `look-${preset.id}`,
      title: t("Look: {name}", { name: t(preset.name) }),
      group: looks,
      run: () => desk.edit((now) => ({ ...now, look: wearing(now.look, preset, desk.looks) })),
    })),
  ]);
}

