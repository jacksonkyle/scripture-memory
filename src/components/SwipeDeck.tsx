import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";
import type { DiscoverVerse, SwipeDirection } from "../services/discover";
import { BUZZ_TAP, buzz } from "../utils/haptics";

interface SwipeDeckProps {
  /** Top card first. Only the first two are rendered. */
  verses: DiscoverVerse[];
  translation: string;
  /** Short reason this verse suits the reader, if there is one. */
  reasonFor: (verse: DiscoverVerse) => string | undefined;
  onSwipe: (verse: DiscoverVerse, direction: SwipeDirection) => void;
  onUndo?: () => void;
}

const COMMIT_DISTANCE = 100;
const FLICK_DISTANCE = 30;
const FLICK_SPEED = 0.5; // px per ms
const EXIT_MS = 260;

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
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState<SwipeDirection | null>(null);
  const start = useRef<{ id: number; x: number; time: number } | null>(null);
  const exitTimer = useRef<number | undefined>(undefined);

  const top = verses[0];

  useEffect(() => () => window.clearTimeout(exitTimer.current), []);

  function commit(direction: SwipeDirection) {
    if (!top || exiting) return;
    buzz(BUZZ_TAP);
    setExiting(direction);
    exitTimer.current = window.setTimeout(
      () => {
        setExiting(null);
        setDragX(0);
        onSwipe(top, direction);
      },
      reducedMotion ? 0 : EXIT_MS,
    );
  }

  function onPointerDown(event: React.PointerEvent) {
    if (exiting || start.current || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { id: event.pointerId, x: event.clientX, time: event.timeStamp };
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent) {
    if (start.current?.id !== event.pointerId) return;
    setDragX(event.clientX - start.current.x);
  }

  function onPointerUp(event: React.PointerEvent) {
    if (start.current?.id !== event.pointerId) return;
    const distance = event.clientX - start.current.x;
    const speed = Math.abs(distance) / Math.max(1, event.timeStamp - start.current.time);
    start.current = null;
    setDragging(false);
    const flicked = Math.abs(distance) > FLICK_DISTANCE && speed > FLICK_SPEED;
    if (Math.abs(distance) > COMMIT_DISTANCE || flicked) {
      commit(distance > 0 ? "keep" : "skip");
    } else {
      setDragX(0);
    }
  }

  // The browser takes over the pointer when the reader scrolls vertically.
  function onPointerCancel() {
    start.current = null;
    setDragging(false);
    setDragX(0);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      commit(event.key === "ArrowRight" ? "keep" : "skip");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const pull = exiting ? (exiting === "keep" ? 1 : -1) : Math.max(-1, Math.min(1, dragX / COMMIT_DISTANCE));

  function cardStyle(isTop: boolean): React.CSSProperties {
    const transition = dragging || reducedMotion ? "none" : `transform ${EXIT_MS}ms ease-out`;
    if (!isTop) {
      const lift = Math.abs(pull);
      return { transition, transform: `translateY(${14 - 14 * lift}px) scale(${0.95 + 0.05 * lift})` };
    }
    if (exiting) {
      const sign = exiting === "keep" ? 1 : -1;
      return { transition, transform: `translateX(${sign * 130}%) rotate(${sign * 18}deg)` };
    }
    return { transition, transform: `translateX(${dragX}px) rotate(${dragX / 22}deg)` };
  }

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
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? onPointerUp : undefined}
                onPointerCancel={isTop ? onPointerCancel : undefined}
                style={cardStyle(isTop)}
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
                    <Stamp side="left" opacity={Math.max(0, pull)}>
                      Memorize
                    </Stamp>
                    <Stamp side="right" opacity={Math.max(0, -pull)}>
                      Skip
                    </Stamp>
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
          onClick={() => commit("skip")}
          className="sm-tap rounded-xl bg-slate-200 px-4 py-3 font-semibold text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span aria-hidden="true">← </span>Skip
        </button>
        <button
          type="button"
          onClick={onUndo}
          disabled={!onUndo || exiting !== null}
          className="sm-tap rounded-xl px-3 py-3 text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40 dark:text-slate-400 dark:hover:text-slate-100"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={() => commit("keep")}
          className="sm-tap rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          Memorize<span aria-hidden="true"> →</span>
        </button>
      </div>
    </div>
  );
}

function Stamp({
  side,
  opacity,
  children,
}: {
  side: "left" | "right";
  opacity: number;
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ opacity }}
      className={`pointer-events-none absolute top-14 rounded-lg border-4 bg-black/40 px-3 py-1 text-2xl font-extrabold uppercase ${
        side === "left"
          ? "left-5 -rotate-12 border-emerald-300 text-emerald-200"
          : "right-5 rotate-12 border-white text-white"
      }`}
    >
      {children}
    </span>
  );
}
