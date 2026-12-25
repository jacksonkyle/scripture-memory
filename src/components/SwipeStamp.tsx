import type { ReactNode } from "react";

/** Label that fades in on a card as it is dragged. `pull` runs from -1 (left) to 1 (right). */
export function SwipeStamp({
  swipe,
  pull,
  children,
}: {
  swipe: "left" | "right";
  pull: number;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ opacity: Math.max(0, swipe === "right" ? pull : -pull) }}
      className={`pointer-events-none absolute top-14 z-10 rounded-lg border-4 bg-slate-950/70 px-3 py-1 text-2xl font-extrabold uppercase ${
        swipe === "right"
          ? "left-5 -rotate-12 border-emerald-300 text-emerald-200"
          : "right-5 rotate-12 border-white text-white"
      }`}
    >
      {children}
    </span>
  );
}
