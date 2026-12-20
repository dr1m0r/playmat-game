import { SONG_IDS } from '../audio/songs/index';
import { BREATH_ORDER, STORY_IDS, type BreathCount, type StoryId } from '../data/yoga';

export type Mode = 'pictures' | 'colors' | 'freeze' | 'dance' | 'yoga';
export type SpeedKey = 'slow' | 'normal' | 'fast';
export type Spacing = 4 | 8 | 16;

export interface Settings {
  mode: Mode;
  songId: string;
  speed: SpeedKey;
  /** Fine BPM slider value; null means "song default × speed factor". */
  bpmOverride: number | null;
  moves: boolean;
  spacing: Spacing;
  voice: boolean;
  /** Card modes: speak the prompt on every card (default: only on the first card, later cards just chime). */
  speakEveryCard: boolean;
  freezeOnTile: boolean;
  /** Állat-jóga: which story. */
  story: StoryId;
  /** Állat-jóga: breaths per pose (3 / 5 / 8). */
  breaths: BreathCount;
}

export const BPM_MIN = 50;
export const BPM_MAX = 140;
export const SPEED_FACTORS: Record<SpeedKey, number> = { slow: 0.8, normal: 1, fast: 1.25 };
export const STORAGE_KEY = 'tancszonyeg.settings.v1';

export const DEFAULT_SETTINGS: Settings = {
  mode: 'pictures',
  songId: SONG_IDS[0] ?? 'ugri-bugri',
  speed: 'normal',
  bpmOverride: null,
  moves: false,
  spacing: 8,
  voice: true,
  speakEveryCard: false,
  freezeOnTile: false,
  story: 'farm',
  breaths: 5,
};

export function clampBpm(bpm: number): number {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)));
}

/** BPM for a speed button relative to the song default. */
export function speedBpm(defaultBpm: number, speed: SpeedKey): number {
  return clampBpm(defaultBpm * SPEED_FACTORS[speed]);
}

/** The tempo the game will actually start at. */
export function effectiveBpm(s: Settings, defaultBpm: number): number {
  return s.bpmOverride !== null ? clampBpm(s.bpmOverride) : speedBpm(defaultBpm, s.speed);
}

/** Which speed button (if any) matches the current BPM. */
export function speedForBpm(bpm: number, defaultBpm: number): SpeedKey | null {
  const keys: SpeedKey[] = ['slow', 'normal', 'fast'];
  return keys.find((k) => speedBpm(defaultBpm, k) === Math.round(bpm)) ?? null;
}

/** Cue spacings from rarest to most frequent. */
export const SPACING_ORDER: Spacing[] = [16, 8, 4];

/** One step toward more (+1) or fewer (-1) cards; stays put at the ends. */
export function stepSpacing(current: Spacing, dir: 1 | -1): Spacing {
  const i = SPACING_ORDER.indexOf(current);
  return SPACING_ORDER[Math.min(SPACING_ORDER.length - 1, Math.max(0, i + dir))] as Spacing;
}

export const MODES: Mode[] = ['pictures', 'colors', 'freeze', 'dance', 'yoga'];
const SPEEDS: SpeedKey[] = ['slow', 'normal', 'fast'];
const SPACINGS: Spacing[] = [4, 8, 16];

/** Turn unknown stored data into valid settings, falling back per field. */
export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  if (typeof raw !== 'object' || raw === null) return { ...d };
  const r = raw as Record<string, unknown>;
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  return {
    mode: MODES.includes(r.mode as Mode) ? (r.mode as Mode) : d.mode,
    songId: SONG_IDS.includes(r.songId as string) ? (r.songId as string) : d.songId,
    speed: SPEEDS.includes(r.speed as SpeedKey) ? (r.speed as SpeedKey) : d.speed,
    bpmOverride:
      typeof r.bpmOverride === 'number' && Number.isFinite(r.bpmOverride)
        ? clampBpm(r.bpmOverride)
        : null,
    moves: bool(r.moves, d.moves),
    spacing: SPACINGS.includes(r.spacing as Spacing) ? (r.spacing as Spacing) : d.spacing,
    voice: bool(r.voice, d.voice),
    speakEveryCard: bool(r.speakEveryCard, d.speakEveryCard),
    freezeOnTile: bool(r.freezeOnTile, d.freezeOnTile),
    story: STORY_IDS.includes(r.story as StoryId) ? (r.story as StoryId) : d.story,
    breaths: BREATH_ORDER.includes(r.breaths as BreathCount) ? (r.breaths as BreathCount) : d.breaths,
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
}

export function loadSettings(storage: StorageLike | null = defaultStorage()): Settings {
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const text = storage.getItem(STORAGE_KEY);
    return sanitizeSettings(text ? JSON.parse(text) : null);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* ignore quota / privacy-mode errors */
  }
}
