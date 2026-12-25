import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SwipeDeck } from "../components/SwipeDeck";
import { addScripture, deleteScripture, getAllScriptures } from "../db/repositories/scriptureRepository";
import { getSettings, updateSettings } from "../db/repositories/settingsRepository";
import { DEFAULT_DISCOVER, type DiscoverPreferences } from "../models";
import {
  buildDeck,
  learnFromSwipe,
  rankVerses,
  type DiscoverDeck,
  type DiscoverVerse,
  type SwipeDirection,
} from "../services/discover";
import { parseReference } from "../utils/reference";

interface Swipe {
  verse: DiscoverVerse;
  direction: SwipeDirection;
  previous: DiscoverPreferences;
  /** Set once the kept verse has been written to the library. */
  scriptureId?: string;
}

const FAVORITE_AFTER = 2;

export function DiscoverPage() {
  const [file, setFile] = useState<DiscoverDeck | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [preferences, setPreferences] = useState<DiscoverPreferences>(DEFAULT_DISCOVER);
  const [deck, setDeck] = useState<DiscoverVerse[]>([]);
  const [history, setHistory] = useState<Swipe[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const inLibrary = useRef(new Set<string>());
  // Writes run one at a time, so fast swiping and an immediate undo can't overlap.
  const writes = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`${import.meta.env.BASE_URL}discover-verses.json`).then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<DiscoverDeck>;
      }),
      getSettings(),
      getAllScriptures(),
    ])
      .then(([loaded, settings, scriptures]) => {
        if (cancelled) return;
        const saved = settings.discover ?? DEFAULT_DISCOVER;
        inLibrary.current = new Set(scriptures.map((s) => s.reference));
        setPreferences(saved);
        setDeck(buildDeck(loaded.verses, saved, inLibrary.current));
        setFile(loaded);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function enqueue(task: () => Promise<unknown>) {
    writes.current = writes.current.then(task).catch(() => setSaveFailed(true));
  }

  function savePreferences(next: DiscoverPreferences) {
    setPreferences(next);
    enqueue(() => updateSettings({ discover: next }));
  }

  function rebuild(next: DiscoverPreferences) {
    if (!file) return;
    savePreferences(next);
    setDeck(buildDeck(file.verses, next, inLibrary.current));
  }

  function toggleTopic(topic: string) {
    const topics = preferences.topics.includes(topic)
      ? preferences.topics.filter((t) => t !== topic)
      : [...preferences.topics, topic];
    rebuild({ ...preferences, topics });
  }

  function handleSwipe(verse: DiscoverVerse, direction: SwipeDirection) {
    if (!file) return;
    const swipe: Swipe = { verse, direction, previous: preferences };
    const next = learnFromSwipe(preferences, verse, direction);

    if (direction === "keep") {
      inLibrary.current.add(verse.reference);
      enqueue(async () => {
        const created = await addScripture({
          reference: verse.reference,
          ...parseReference(verse.reference),
          text: verse.text,
          translation: file.translation,
          collectionIds: [],
        });
        swipe.scriptureId = created.id;
      });
    }
    savePreferences(next);
    setHistory((past) => [...past, swipe]);
    // The next card is already visible, so only what's behind it gets reordered.
    setDeck(([, upcoming, ...rest]) =>
      upcoming ? [upcoming, ...rankVerses(rest, next.affinity)] : [],
    );
    setAnnouncement(
      direction === "keep" ? `${verse.reference} added to your library.` : `${verse.reference} skipped.`,
    );
  }

  function handleUndo() {
    const last = history[history.length - 1];
    if (!last) return;
    if (last.direction === "keep") {
      inLibrary.current.delete(last.verse.reference);
      enqueue(async () => {
        if (last.scriptureId) await deleteScripture(last.scriptureId);
      });
    }
    savePreferences({ ...last.previous, topics: preferences.topics });
    setHistory((past) => past.slice(0, -1));
    setDeck((current) => [
      last.verse,
      ...current.filter((verse) => verse.reference !== last.verse.reference),
    ]);
    setAnnouncement(`${last.verse.reference} is back.`);
  }

  function reasonFor(verse: DiscoverVerse): string | undefined {
    const favorite = verse.topics.find((t) => (preferences.affinity[t] ?? 0) >= FAVORITE_AFTER);
    return favorite && `Because you keep verses on ${favorite.toLowerCase()}`;
  }

  const keptCount = history.filter((swipe) => swipe.direction === "keep").length;

  return (
    <div className="mx-auto max-w-lg overflow-x-clip px-4 pb-24 pt-6 sm:pb-8">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Find a Verse</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Swipe right to memorize, left to skip. The deck learns what you keep.
      </p>

      {loadFailed && (
        <p className="mt-8 text-center text-slate-600 dark:text-slate-400">
          The verses couldn't be loaded. Check your connection and reopen this page, or{" "}
          <Link to="/library/new" className="text-blue-700 underline dark:text-blue-400">
            add a verse yourself
          </Link>
          .
        </p>
      )}

      {file && (
        <>
          <div
            role="group"
            aria-label="Topics"
            className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 py-1"
          >
            {file.topics.map((topic) => {
              const selected = preferences.topics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleTopic(topic)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    selected
                      ? "bg-blue-700 text-white dark:bg-blue-600"
                      : "bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  }`}
                >
                  {topic}
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            {deck.length > 0 ? (
              <SwipeDeck
                verses={deck}
                translation={file.translation}
                reasonFor={reasonFor}
                onSwipe={handleSwipe}
                onUndo={history.length > 0 ? handleUndo : undefined}
              />
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  You've been through every verse here.
                </p>
                <div className="mt-4 flex flex-col items-center gap-3 text-sm font-medium text-blue-700 dark:text-blue-400">
                  {preferences.topics.length > 0 && (
                    <button type="button" className="underline" onClick={() => rebuild({ ...preferences, topics: [] })}>
                      Show all topics
                    </button>
                  )}
                  {preferences.skipped.length > 0 && (
                    <button type="button" className="underline" onClick={() => rebuild({ ...preferences, skipped: [] })}>
                      Bring back skipped verses
                    </button>
                  )}
                  {history.length > 0 && (
                    <button type="button" className="underline" onClick={handleUndo}>
                      Undo last swipe
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {saveFailed && (
        <p role="alert" className="mt-4 text-center text-sm text-red-600 dark:text-red-400">
          Your last swipe couldn't be saved. This device may be out of storage.
        </p>
      )}

      {keptCount > 0 && (
        <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
          {keptCount} {keptCount === 1 ? "verse" : "verses"} added.{" "}
          <Link to="/review" className="font-semibold text-blue-700 underline dark:text-blue-400">
            Start memorizing
          </Link>
        </p>
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
