"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

/** Toast content lives outside the editor tree. Keep it live while names remain opaque. */
export function Message({ text, values }: { text: string; values?: Record<string, string | number> }) {
  useLocale();
  return <span translate="no">{t(text, values)}</span>;
}
