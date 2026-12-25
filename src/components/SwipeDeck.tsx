import { useEffect } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { SWIPE_MS, useSwipe } from "../hooks/useSwipe";
import type { DiscoverVerse, SwipeDirection } from "../services/discover";
import { SwipeStamp } from "./SwipeStamp";

interface SwipeDeckProps {
  /** Top card first. Only the first two are rendered. */
  verses: DiscoverVerse[];
  translation: string;
  /** Short reason this verse suits the reader, if there is one. */
  reasonFor: (verse: DiscoverVerse) => string | undefined;
  onSwipe: (verse: DiscoverVerse, direction: SwipeDirection) => void;
  onUndo?: () => void;
}

const TOPIC_COLORS: Record<string, string> = {
  Peace: "from-sky-700 to-blue-950",
  Courage: "from-orange-700 to-red-950",
  Hope: "from-teal-700 to-cyan-950",
  Comfort: "from-indigo-700 to-violet-950",
  Wisdom: "from-emerald-700 to-green-950",
  Love: "from-rose-700 to-pink-950",
  Prayer: "from-violet-700 to-purple-950",
  Salvation: "from-blue-700 to-indigo-950",
  Strength: "from-slate-600 to-slate-900",
  Gratitude: "from-amber-700 to-orange-950",
};

export function SwipeDeck({ verses, translation, reasonFor, onSwipe, onUndo }: SwipeDeckProps) {
  const reducedMotion = useReducedMotion();
  const top = verses[0];
  const { handlers, commit, exiting, dragging, pull, transform, transition } = useSwipe({
    onSwipe: (side) => onSwipe(top, side === "right" ? "keep" : "skip"),
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      commit(event.key === "ArrowRight" ? "right" : "left");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const lift = Math.abs(pull);
  const nextCardStyle: React.CSSProperties = {
    transform: `translateY(${14 - 14 * lift}px) scale(${0.95 + 0.05 * lift})`,
    transition: dragging || reducedMotion ? "none" : `transform ${SWIPE_MS}ms ease-out`,
  };

  return (
    <div>
      <div className="grid">
        {verses
          .slice(0, 2)
          .map((verse, index) => {
            const isTop = index === 0;
            const reason = reasonFor(verse);
            return (
              <article
                key={verse.reference}
                aria-hidden={!isTop}
                data-testid={isTop ? "top-card" : undefined}
                {...(isTop ? handlers : {})}
                style={isTop ? { transform, transition } : nextCardStyle}
                className={`relative origin-bottom col-start-1 row-start-1 flex min-h-96 touch-pan-y flex-col rounded-3xl bg-linear-to-b p-6 text-white shadow-xl select-none ${
                  isTop ? "z-10 cursor-grab active:cursor-grabbing" : ""
                } ${TOPIC_COLORS[verse.topics[0]] ?? "from-blue-700 to-indigo-950"}`}
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-white/80">
                  {verse.topics.join(" · ")}
                </p>
                <div className="flex flex-1 flex-col justify-center py-6">
                  <p
                    className={`font-serif leading-snug text-balance ${
                      verse.text.length > 160 ? "text-xl" : "text-2xl sm:text-3xl"
                    }`}
                  >
                    {verse.text}
                  </p>
                  <h2 className="mt-4 text-sm font-semibold uppercase tracking-widest text-amber-200">
                    {verse.reference} <span className="font-normal text-white/70">· {translation}</span>
                  </h2>
                </div>
                <p className="min-h-5 text-sm text-white/80">{reason}</p>
                {isTop && (
                  <>
                    <SwipeStamp swipe="right" pull={pull}>
                      Memorize
                    </SwipeStamp>
                    <SwipeStamp swipe="left" pull={pull}>
                      Skip
                    </SwipeStamp>
                  </>
                )}
              </article>
            );
          })
          .reverse()}
      </div>

      <div className="mt-8 grid grid-cols-[1fr_auto_1fr] gap-3">
        <button
          type="button"
          onClick={() => commit("left")}
          className="sm-tap rounded-xl bg-slate-200 px-4 py-3 font-semibold text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span aria-hidden="true">← </span>Skip
        </button>
        <button
          type="button"
          onClick={onUndo}
          disabled={!onUndo || exiting}
          className="sm-tap rounded-xl px-3 py-3 text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40 dark:text-slate-400 dark:hover:text-slate-100"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={() => commit("right")}
          className="sm-tap rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Memorize<span aria-hidden="true"> →</span>
        </button>
      </div>
    </div>
  );
}
