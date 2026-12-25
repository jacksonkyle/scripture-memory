import type { DiscoverPreferences } from "../models";

export interface DiscoverVerse {
  reference: string;
  text: string;
  topics: string[];
}

export interface DiscoverDeck {
  translation: string;
  topics: string[];
  verses: DiscoverVerse[];
}

export type SwipeDirection = "keep" | "skip";

const MAX_AFFINITY = 5;

/** Relative chance of a verse coming up early. Always above zero, so no topic ever disappears. */
function weight(verse: DiscoverVerse, affinity: Record<string, number>): number {
  const total = verse.topics.reduce((sum, topic) => sum + (affinity[topic] ?? 0), 0);
  return 1.5 ** (total / verse.topics.length);
}

/** Random order that favors topics the reader has been keeping (weighted sampling without replacement). */
export function rankVerses(
  verses: DiscoverVerse[],
  affinity: Record<string, number>,
  random: () => number = Math.random,
): DiscoverVerse[] {
  return verses
    .map((verse) => ({ verse, key: random() ** (1 / weight(verse, affinity)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ verse }) => verse);
}

export function buildDeck(
  verses: DiscoverVerse[],
  preferences: DiscoverPreferences,
  inLibrary: Set<string>,
): DiscoverVerse[] {
  const skipped = new Set(preferences.skipped);
  const eligible = verses.filter(
    (verse) =>
      !inLibrary.has(verse.reference) &&
      !skipped.has(verse.reference) &&
      (preferences.topics.length === 0 || verse.topics.some((t) => preferences.topics.includes(t))),
  );
  return rankVerses(eligible, preferences.affinity);
}

export function learnFromSwipe(
  preferences: DiscoverPreferences,
  verse: DiscoverVerse,
  direction: SwipeDirection,
): DiscoverPreferences {
  const step = direction === "keep" ? 1 : -1;
  const affinity = { ...preferences.affinity };
  for (const topic of verse.topics) {
    const next = (affinity[topic] ?? 0) + step;
    affinity[topic] = Math.max(-MAX_AFFINITY, Math.min(MAX_AFFINITY, next));
  }
  return {
    ...preferences,
    affinity,
    skipped:
      direction === "skip" ? [...preferences.skipped, verse.reference] : preferences.skipped,
  };
}
