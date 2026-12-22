"use client";
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import { rtl } from "@/i18n";

type Props = { label: string; className: string; /** The buttons stand below each other. */ upright?: boolean; children: ReactNode };

const buttonsIn = (bar: HTMLElement | null): HTMLElement[] => [...(bar?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [])].filter((button) => button.offsetParent !== null);
const isChosen = (button: HTMLElement) => button.getAttribute("aria-pressed") === "true" || button.getAttribute("aria-expanded") === "true";

/** Many buttons that are one stop for the Tab key. The arrow keys go from one to the next. */
export function Toolbar({ label, className, upright = false, children }: Props) {
  const bar = useRef<HTMLDivElement>(null);

  /** Leaves one button within reach of the Tab key: this one, or else the chosen one. */
  const settle = (reached?: HTMLElement) => {
    const buttons = buttonsIn(bar.current);
    const stop = reached ?? buttons.find((button) => button === document.activeElement) ?? buttons.find(isChosen) ?? buttons[0];
    for (const button of buttons) button.tabIndex = button === stop ? 0 : -1;
  };
  useEffect(() => settle());

  const go = (event: KeyboardEvent) => {
    const forward = rtl() ? "ArrowLeft" : "ArrowRight";
    const back = rtl() ? "ArrowRight" : "ArrowLeft";
    const step = { ArrowDown: 1, ArrowUp: -1, [forward]: 1, [back]: -1 }[event.key];
    const buttons = buttonsIn(bar.current);
    const at = buttons.findIndex((button) => button === document.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : step === undefined || at < 0 ? -1 : (at + step + buttons.length) % buttons.length;
    if (next < 0) return;
    event.preventDefault();
    settle(buttons[next]);
    buttons[next]?.focus();
  };

  return (
    <div ref={bar} role="toolbar" className={className} aria-label={label} aria-orientation={upright ? "vertical" : "horizontal"} onKeyDown={go}>
      {children}
    </div>
  );
}
