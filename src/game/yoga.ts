/**
 * Pure beat-math of "Állat-jóga": one breath = 4 beats in + 4 beats out; a pose is
 * a lead-in (the girl moves into the pose while the voice tells the story line),
 * then N breaths, then a short rest before the next pose.
 */
import { BREATH_ORDER, type BreathCount, type YogaStep } from '../data/yoga';
import { shuffle, type Rng } from './cues';
import type { SpeedKey } from '../state/settings';

export const YOGA_BPM = 90;
export const BEATS_IN = 4;
export const BEATS_OUT = 4;
export const BEATS_PER_BREATH = BEATS_IN + BEATS_OUT;
/** Quiet beats between the end chime of one pose and the start chime of the next. */
export const YOGA_GAP_BEATS = 2;
/** After the last breath: music softens to a few bells (beats until the Transport stops). */
export const YOGA_OUTRO_BEATS = 8;
/** The again/home buttons fade in this long after the ending starts. */
export const YOGA_END_BUTTONS_MS = 6000;

/** Slow / normal / fast tempo (one breath = 6.7 / 5.3 / 4.3 s). */
const YOGA_TEMPOS: Record<SpeedKey, number> = { slow: 72, normal: YOGA_BPM, fast: 112 };

/** Yoga tempo (not clamped to the song BPM range: slow = 72). */
export function yogaBpm(speed: SpeedKey): number {
  return YOGA_TEMPOS[speed];
}

/** Seconds of one breath at a tempo (5.3 s at 90 BPM). */
export function breathSeconds(bpm: number): number {
  return (BEATS_PER_BREATH * 60) / bpm;
}

/** Rough speaking speed of the slow Piper clips (seconds per character of the line). */
const SECONDS_PER_CHAR = 0.125;
export const MAX_LEAD_BEATS = 6;

/**
 * Quiet beats before the first breath: the voice line (real clip duration when known, else a
 * char-based estimate) at this tempo plus one beat, never more than 6 beats.
 */
export function leadBeats(line: string, bpm: number = YOGA_BPM, clipSeconds: number | null = null): number {
  const seconds = clipSeconds !== null && Number.isFinite(clipSeconds) && clipSeconds > 0 ? clipSeconds : line.length * SECONDS_PER_CHAR;
  const beats = Math.ceil((seconds * bpm) / 60) + 1;
  return Math.max(2, Math.min(MAX_LEAD_BEATS, beats));
}

export function stepBreaths(fixed: number | null, setting: number): number {
  return fixed ?? setting;
}

export interface YogaStepPlan {
  /** Beat where the first inhale starts. */
  firstInhale: number;
  /** Per breath: beat of the inhale and of the exhale. */
  breaths: { inhale: number; exhale: number }[];
  /** Beat of the pose-end chime (right after the last exhale). */
  end: number;
  /** Beat where the next pose starts. */
  next: number;
}

export function planYogaStep(start: number, lead: number, breaths: number): YogaStepPlan {
  const firstInhale = start + lead;
  const list = Array.from({ length: breaths }, (_, i) => ({
    inhale: firstInhale + i * BEATS_PER_BREATH,
    exhale: firstInhale + i * BEATS_PER_BREATH + BEATS_IN,
  }));
  const end = firstInhale + breaths * BEATS_PER_BREATH;
  return { firstInhale, breaths: list, end, next: end + YOGA_GAP_BEATS };
}

/** One step toward longer (+1) or shorter (-1) poses; stays put at the ends. */
export function stepBreathCount(current: BreathCount, dir: 1 | -1): BreathCount {
  const i = BREATH_ORDER.indexOf(current);
  return BREATH_ORDER[Math.min(BREATH_ORDER.length - 1, Math.max(0, i + dir))] as BreathCount;
}

/** Intro + first pose stay first, the last two (turtle, lying star) stay last. */
const FIXED_HEAD = 2;
const FIXED_TAIL = 2;

/** A fresh play order: fixed head and tail, the poses in between shuffled. */
export function orderYogaSteps(steps: readonly YogaStep[], rng: Rng = Math.random): YogaStep[] {
  if (steps.length <= FIXED_HEAD + FIXED_TAIL) return [...steps];
  const middle = shuffle(steps.slice(FIXED_HEAD, steps.length - FIXED_TAIL), rng);
  return [...steps.slice(0, FIXED_HEAD), ...middle, ...steps.slice(steps.length - FIXED_TAIL)];
}

/** The "Szívd be…/Fújd ki…" cues are skipped while a story line is still being spoken. */
export function shouldSpeakBreathCue(speaking: boolean): boolean {
  return !speaking;
}
