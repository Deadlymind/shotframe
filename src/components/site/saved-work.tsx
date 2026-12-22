"use client";
import { useEffect, useState } from "react";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { clearWork, countWork } from "@/lib/kept";
import { clearUserPresets, loadUserPresets } from "@/lib/shot/presets";
import { useLocale } from "@/use-locale";

type Kept = { shots: number; other: boolean; looks: number };

/** Says what this browser keeps, and deletes it on request. */
export function SavedWork() {
  useLocale();
  const [kept, setKept] = useState<Kept | null>(null);

  useEffect(() => {
    let active = true;
    countWork()
      .catch(() => ({ shots: 0, other: false }))
      .then((work) => {
        if (active) setKept({ ...work, looks: loadUserPresets().length });
      });
    return () => {
      active = false;
    };
  }, []);

  const clear = async () => {
    try {
      await clearWork();
      setKept((now) => now && { ...now, shots: 0, other: false });
      toast.success(t("Cleared the saved work"));
    } catch {
      toast.error(t("This browser did not let the page delete it. Clear the site data in your browser settings."));
    }
  };
  const clearLooks = () => {
    clearUserPresets();
    setKept((now) => now && { ...now, looks: 0 });
    toast.success(t("Deleted your own looks"));
  };

  const parts =
    kept &&
    [
      kept.shots ? plural(kept.shots, "{count} screenshot with its look and marks", "{count} screenshots with their look and marks") : "",
      kept.other ? t("Another version, from a second tab") : "",
      kept.looks ? plural(kept.looks, "{count} look of your own", "{count} looks of your own") : "",
    ].filter(Boolean);
  return (
    <section className="saved-work" aria-labelledby="saved-title">
      <h2 id="saved-title">Saved in this browser</h2>
      {parts === null ? (
        <p className="quiet">Looking…</p>
      ) : parts.length ? (
        <ul data-user-content="">
          {parts.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
      ) : (
        <p className="quiet">No work and no looks of your own.</p>
      )}
      <div className="saved-work-buttons">
        <button type="button" className="btn" disabled={!kept?.shots && !kept?.other} onClick={() => void clear()}>
          Clear saved work
        </button>
        {kept?.looks ? (
          <button type="button" className="btn" onClick={clearLooks}>
            Delete your own looks
          </button>
        ) : null}
      </div>
    </section>
  );
}
