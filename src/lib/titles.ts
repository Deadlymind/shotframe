import { rtl, t } from "@/i18n";
import { samples } from "./shot/samples";
import type { Shot } from "./shot/types";

/** "1440 × 900", kept in this order in right-to-left languages too. */
export function sizeText({ width, height }: { width: number; height: number }): string {
  const size = `${width} × ${height}`;
  return rtl() ? `\u2066${size}\u2069` : size;
}

/** The name of a screenshot as it is. Names that the app has given are translated. */
export function givenName(shot: Shot): string {
  if (shot.label) return t(shot.label);
  const { source, name } = shot;
  const sample = source.kind === "sample" && source.id === name ? samples.find(({ id }) => id === name) : undefined;
  return sample ? t(sample.label) : name;
}

/** What to call it, even after somebody has emptied its name. */
export const shotTitle = (shot: Shot): string => givenName(shot).trim() || t("Screenshot");
