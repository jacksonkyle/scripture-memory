/** What the Discover deck knows about this reader. */
export interface DiscoverPreferences {
  /** Topics the reader picked. Empty means all topics. */
  topics: string[];
  /** Net swipes per topic: kept minus skipped. */
  affinity: Record<string, number>;
  /** References the reader passed on, left out of the deck until they start over. */
  skipped: string[];
}

export const DEFAULT_DISCOVER: DiscoverPreferences = { topics: [], affinity: {}, skipped: [] };

export interface UserSettings {
  id: "settings";
  preferredTranslation?: string;
  /** User-supplied api.bible key, stored locally only — never bundled into the app or synced anywhere. */
  apiBibleKey?: string;
  dailyNewScriptures: number;
  dailyReviewGoal: number;
  enableSpeechRecognition: boolean;
  enableNotifications: boolean;
  theme: "light" | "dark" | "system";
  /** Animation preference. Optional so existing stored settings keep working; absent means "system". */
  motion?: "system" | "full" | "off";
  /** Optional so existing stored settings and backups keep working. */
  discover?: DiscoverPreferences;
  reviewAlgorithmVersion: number;
}

export const DEFAULT_SETTINGS: UserSettings = {
  id: "settings",
  dailyNewScriptures: 2,
  dailyReviewGoal: 10,
  enableSpeechRecognition: false,
  enableNotifications: false,
  theme: "system",
  motion: "system",
  reviewAlgorithmVersion: 1,
};
