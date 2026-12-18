import { Circle, Droplets, Grid3x3, Hash, Highlighter, MousePointer2, MoveUpRight, Square, Type, type LucideIcon } from "lucide-react";
import type { Tool } from "@/lib/shot/types";

export const tools: { id: Tool; label: string; key: string; icon: LucideIcon }[] = [
  { id: "select", label: "Select and move", key: "V", icon: MousePointer2 },
  { id: "arrow", label: "Arrow", key: "A", icon: MoveUpRight },
  { id: "rect", label: "Rectangle", key: "R", icon: Square },
  { id: "ellipse", label: "Ellipse", key: "O", icon: Circle },
  { id: "text", label: "Text label", key: "T", icon: Type },
  { id: "step", label: "Numbered step", key: "N", icon: Hash },
  { id: "highlight", label: "Highlighter", key: "H", icon: Highlighter },
  { id: "blur", label: "Blur a region", key: "B", icon: Droplets },
  { id: "pixelate", label: "Pixelate a region", key: "P", icon: Grid3x3 },
];
