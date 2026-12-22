"use client";
import { useEffect, useState } from "react";
import { plural, t } from "@/i18n";
import { readKey, removeKey, toast } from "@/kit";
import { DRAFT, DRAFT_PICTURES, noteDraft, type StoredBench } from "@/lib/draft";
import { HANDOVER } from "@/lib/handover";
import { clearUserPresets, loadUserPresets } from "@/lib/shot/presets";
import { useLocale } from "@/use-locale";

type Kept = { shots: number; looks: number };

/** How the kit stores a draft. */
type StoredDraft = { value?: Partial<StoredBench> };

/** Says what this browser keeps, and deletes it on request. */
export function SavedWork() {
  useLocale();
  const [kept, setKept] = useState<Kept | null>(null);

  useEffect(() => {
    let active = true;
    readKey<StoredDraft>(DRAFT)
      .catch(() => undefined)
      .then((draft) => {
        if (active) setKept({ shots: draft?.value?.shots?.length ?? 0, looks: loadUserPresets().length });
      });
    return () => {
      active = false;
    };
  }, []);

  const clearWork = async () => {
    try {
      await Promise.all([DRAFT, DRAFT_PICTURES, HANDOVER].map(removeKey));
      noteDraft(false);
      setKept((now) => now && { ...now, shots: 0 });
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

  const parts = kept && [kept.shots ? plural(kept.shots, "{count} screenshot with its look and marks", "{count} screenshots with their look and marks") : "", kept.looks ? plural(kept.looks, "{count} look of your own", "{count} looks of your own") : ""].filter(Boolean);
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
        <button type="button" className="btn" disabled={!kept?.shots} onClick={() => void clearWork()}>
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
