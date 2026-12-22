"use client";
import { Circle, Crop, Droplets, Eye, Grid3x3, Highlighter, type LucideIcon, MousePointer2, MoveUpRight, PaintRoller, Spotlight, Square, Type, ZoomIn } from "lucide-react";
import type { ComponentType } from "react";
import { WHOLE } from "@/lib/shot/crop";
import type { AnnotationType, Tool } from "@/lib/shot/types";
import { focusStage, useDesk } from "./desk";
import { Toolbar } from "./toolbar";

function StepIcon({ size = 20 }: { size?: number | string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <path d="M10 9.2 12.4 7.8V16.4" />
    </svg>
  );
}

type Icon = LucideIcon | ComponentType<{ size?: number | string }>;
export type ToolInfo = { id: Tool | "crop"; name: string; key: string; Icon: Icon; how: string };

/** The tools that hang on the door frame, in groups that belong together. */
export const toolGroups: ToolInfo[][] = [
  [
    { id: "select", name: "Select and move", key: "v", Icon: MousePointer2, how: "" },
    { id: "crop", name: "Crop", key: "c", Icon: Crop, how: "" },
  ],
  [
    { id: "arrow", name: "Arrow", key: "a", Icon: MoveUpRight, how: "Drag from where the arrow starts to what it points at." },
    { id: "rect", name: "Rectangle", key: "r", Icon: Square, how: "Drag a rectangle around what matters." },
    { id: "ellipse", name: "Ellipse", key: "o", Icon: Circle, how: "Drag an ellipse around what matters." },
    { id: "text", name: "Text label", key: "t", Icon: Type, how: "Click where the label should stand, then type." },
    { id: "step", name: "Numbered step", key: "n", Icon: StepIcon, how: "Click the places one after the other. The numbers go up by themselves." },
    { id: "highlight", name: "Highlighter", key: "h", Icon: Highlighter, how: "Drag over the words to mark." },
  ],
  [
    { id: "spotlight", name: "Spotlight", key: "s", Icon: Spotlight, how: "Drag a box around what should stay bright. Everything else gets darker." },
    { id: "magnifier", name: "Magnifier", key: "m", Icon: ZoomIn, how: "Press on a small detail and drag to where the lens should hang." },
  ],
  [
    { id: "blur", name: "Blur a region", key: "b", Icon: Droplets, how: "Drag over what should be blurred." },
    { id: "pixelate", name: "Pixelate a region", key: "p", Icon: Grid3x3, how: "Drag over what should be pixelated." },
    { id: "cover", name: "Cover a region", key: "x", Icon: PaintRoller, how: "Drag over a password, a key or a name. One solid colour takes its place." },
  ],
];

const all = toolGroups.flat();
export const toolOf = (id: AnnotationType): ToolInfo => all.find((tool) => tool.id === id) ?? all[0];

/** Takes a tool in hand. Crop is a tool to the visitor, but it works on the whole screenshot and not on the picture. */
export function useTools(): { inHand: ToolInfo["id"]; take: (id: ToolInfo["id"]) => void } {
  const { tool, pickTool, cropping, setCropping, shot, whole } = useDesk();
  return {
    inHand: cropping ? "crop" : tool,
    take: (id) => {
      if (id !== "crop") {
        pickTool(id);
        // The next key belongs to the picture: Enter puts a mark there.
        focusStage();
      } else if (whole) setCropping(cropping ? null : (shot.crop ?? WHOLE));
    },
  };
}

export function Rail() {
  const { inHand, take } = useTools();
  const { assets, setAway } = useDesk();
  const { image } = assets;
  return (
    <Toolbar className="rail" label="Tools" upright>
      {toolGroups.map((group) => (
        <div key={group[0].id}>
          {group.map(({ id, name, key, Icon }) => (
            <button key={id} type="button" className="rail-tool pick" aria-pressed={inHand === id} aria-keyshortcuts={key.toUpperCase()} disabled={!image} onClick={() => take(id)}>
              <Icon size={20} aria-hidden="true" />
              <span className="rail-name">
                {name} <kbd aria-hidden="true">{key.toUpperCase()}</kbd>
              </span>
            </button>
          ))}
        </div>
      ))}
      <button type="button" className="rail-tool rail-look" aria-keyshortcuts="." disabled={!image} onClick={() => setAway(true)}>
        <Eye size={20} aria-hidden="true" />
        <span className="rail-name">
          Preview <kbd aria-hidden="true">.</kbd>
        </span>
      </button>
    </Toolbar>
  );
}
