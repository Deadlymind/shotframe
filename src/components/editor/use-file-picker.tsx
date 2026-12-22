"use client";
import { type ReactNode, useRef } from "react";

/** Asks for one file for a purpose of its own, next to the picker that the whole page shares. */
export function useFilePicker(accept: string, onFile: (file: File) => void): { pick: () => void; field: ReactNode } {
  const input = useRef<HTMLInputElement>(null);
  return {
    pick: () => input.current?.click(),
    field: (
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // The same file can then be picked twice in a row.
          event.currentTarget.value = "";
          if (file) onFile(file);
        }}
      />
    ),
  };
}
