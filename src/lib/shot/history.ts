import type { Doc } from "./types";

/**
 * Undo and redo are snapshots of the whole document. Changes that share a `tag` and arrive
 * close together (a slider drag, a pointer drag, typing) collapse into one step.
 */
export type History = { past: Doc[]; present: Doc; future: Doc[]; tag: string | null; at: number };

export type HistoryAction =
  | { type: "update"; recipe: (doc: Doc) => Doc; tag?: string; at: number }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; doc: Doc };

const LIMIT = 120;
const MERGE_WINDOW_MS = 900;

export function initHistory(doc: Doc): History {
  return { past: [], present: doc, future: [], tag: null, at: 0 };
}

export function historyReducer(state: History, action: HistoryAction): History {
  switch (action.type) {
    case "update": {
      const doc = action.recipe(state.present);
      if (doc === state.present) return state;
      // A pointer drag ("drag:…") is always one step; other tagged changes merge while they keep coming.
      const sameTag = !!action.tag && action.tag === state.tag && state.past.length > 0;
      const merge = sameTag && (action.tag!.startsWith("drag:") || action.at - state.at < MERGE_WINDOW_MS);
      if (merge) return { ...state, present: doc, at: action.at };
      return {
        past: [...state.past, state.present].slice(-LIMIT),
        present: doc,
        future: [],
        tag: action.tag ?? null,
        at: action.at,
      };
    }
    case "undo": {
      if (state.past.length === 0) return state;
      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future],
        tag: null,
        at: 0,
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      return {
        past: [...state.past, state.present],
        present: state.future[0],
        future: state.future.slice(1),
        tag: null,
        at: 0,
      };
    }
    case "reset":
      return initHistory(action.doc);
  }
}
