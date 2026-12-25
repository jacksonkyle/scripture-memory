import { useEffect, useRef, useState } from "react";
import { BUZZ_TAP, buzz } from "../utils/haptics";
import { useReducedMotion } from "./useReducedMotion";

export type SwipeSide = "left" | "right";
type SwipePhase = "rest" | "dragging" | "returning" | "exiting";

interface SwipeOptions {
  /** Called once the card has flown off. */
  onSwipe: (side: SwipeSide) => void;
  /** A side that can't be swiped resists the drag and springs back. Both are allowed by default. */
  canSwipe?: (side: SwipeSide) => boolean;
}

const COMMIT_DISTANCE = 100;
const FLICK_DISTANCE = 30;
const FLICK_SPEED = 0.5; // px per ms
const DRAG_SLOP = 8; // px of movement before a press stops being a tap
export const SWIPE_MS = 260;

/**
 * Card swiping for touch and mouse. Spread `handlers` on the card (with the
 * touch-pan-y and select-none classes) and apply `transform` to it. Taps on
 * buttons inside the card still work: the drag only begins past a small slop.
 */
export function useSwipe({ onSwipe, canSwipe = () => true }: SwipeOptions) {
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<SwipePhase>("rest");
  const [exitSide, setExitSide] = useState<SwipeSide>("right");
  const [dragX, setDragX] = useState(0);
  const press = useRef<{ id: number; x: number; time: number; dragging: boolean } | null>(null);
  const exitTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(exitTimer.current), []);

  function commit(side: SwipeSide) {
    if (phase === "exiting" || !canSwipe(side)) return;
    press.current = null;
    buzz(BUZZ_TAP);
    setExitSide(side);
    setPhase("exiting");
    exitTimer.current = window.setTimeout(
      () => {
        setPhase("rest");
        setDragX(0);
        onSwipe(side);
      },
      reducedMotion ? 0 : SWIPE_MS,
    );
  }

  function release() {
    press.current = null;
    setPhase((current) => (current === "dragging" ? "returning" : current));
    setDragX(0);
  }

  const handlers = {
    onPointerDown(event: React.PointerEvent) {
      if (phase === "exiting" || press.current || event.button !== 0) return;
      press.current = { id: event.pointerId, x: event.clientX, time: event.timeStamp, dragging: false };
    },
    onPointerMove(event: React.PointerEvent) {
      const current = press.current;
      if (current?.id !== event.pointerId) return;
      const distance = event.clientX - current.x;
      if (!current.dragging) {
        if (event.buttons === 0) {
          // The mouse was let go outside the card.
          press.current = null;
          return;
        }
        if (Math.abs(distance) < DRAG_SLOP) return;
        current.dragging = true;
        // From here the release belongs to the card, so a button under the finger isn't clicked.
        event.currentTarget.setPointerCapture(event.pointerId);
        setPhase("dragging");
      }
      setDragX(canSwipe(distance > 0 ? "right" : "left") ? distance : distance * 0.2);
    },
    onPointerUp(event: React.PointerEvent) {
      const current = press.current;
      if (current?.id !== event.pointerId) return;
      const distance = event.clientX - current.x;
      const speed = Math.abs(distance) / Math.max(1, event.timeStamp - current.time);
      const flicked = Math.abs(distance) > FLICK_DISTANCE && speed > FLICK_SPEED;
      const side = distance > 0 ? "right" : "left";
      if (current.dragging && (flicked || Math.abs(distance) > COMMIT_DISTANCE) && canSwipe(side)) {
        commit(side);
      } else {
        release();
      }
    },
    // The browser takes over the pointer when the reader scrolls vertically.
    onPointerCancel: release,
  };

  const exitSign = exitSide === "right" ? 1 : -1;
  const exiting = phase === "exiting";

  return {
    handlers,
    commit,
    exiting,
    dragging: phase === "dragging",
    /** -1 (fully left) to 1 (fully right). */
    pull: exiting ? exitSign : Math.max(-1, Math.min(1, dragX / COMMIT_DISTANCE)),
    transform: exiting
      ? `translateX(calc(${exitSign} * (60% + 50vw))) rotate(${exitSign * 18}deg)`
      : dragX !== 0
        ? `translateX(${dragX}px) rotate(${dragX / 22}deg)`
        : "none",
    /** Set only while the card is moving on its own, so swapping its content never animates. */
    transition:
      !reducedMotion && (exiting || phase === "returning") ? `transform ${SWIPE_MS}ms ease-out` : "none",
  };
}
