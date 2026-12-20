/**
 * Pure beat-math: where cue events fall inside a song, and when freezes happen.
 * All positions are in beats (quarter notes) from the start of the song.
 */
import type { Rng } from './cues';
import type { Spacing } from '../state/settings';

export const BEATS_PER_BAR = 4;
export const INTRO_BARS = 2;
export const OUTRO_BARS = 2;

export interface CueLayout {
  /** Number of count-in dots. */
  dots: number;
  /** Beat (relative to the cue appearing) where the card jumps. */
  jumpBeat: number;
}

/**
 * Cue cycle of `spacing` beats: the card appears at 0, the count-in dots light
 * one per beat ending right before the jump, the card jumps at spacing/2 (a
 * downbeat for 8 and 16) and then stays until the next card appears.
 */
export function cueLayout(spacing: Spacing): CueLayout {
  return { dots: spacing === 4 ? 2 : 4, jumpBeat: spacing / 2 };
}

export type CueEvent =
  | { beat: number; type: 'cue' }
  | { beat: number; type: 'dot'; dot: number; dots: number }
  | { beat: number; type: 'jump' };

/** Beat of the first cue (right after the intro). */
export const FIRST_CUE_BEAT = INTRO_BARS * BEATS_PER_BAR;

/** True when a whole cue cycle starting at `startBeat` ends before the outro begins. */
export function nextCueFits(startBeat: number, spacing: number, bars: number): boolean {
  return startBeat + spacing <= (bars - OUTRO_BARS) * BEATS_PER_BAR;
}

/** Events (absolute beats, sorted) of one cue cycle that starts at `startBeat`. */
export function cueEvents(startBeat: number, spacing: Spacing): CueEvent[] {
  const { dots, jumpBeat } = cueLayout(spacing);
  const events: CueEvent[] = [{ beat: startBeat, type: 'cue' }];
  for (let d = 0; d < dots; d++) {
    events.push({ beat: startBeat + jumpBeat - dots + d, type: 'dot', dot: d, dots });
  }
  events.push({ beat: startBeat + jumpBeat, type: 'jump' });
  return events;
}

/** Approximate seconds between two cards. */
export function cueSeconds(spacing: number, bpm: number): number {
  return spacing * secondsPerBeat(bpm);
}

/** Song bar indices (0-based, on a bar line) where the music freezes. */
export function planFreezes(bars: number, rng: Rng = Math.random): number[] {
  const out: number[] = [];
  let bar = INTRO_BARS;
  for (;;) {
    bar += 2 + Math.floor(rng() * 3); // dance 2–4 bars
    if (bar > bars - OUTRO_BARS - 2) break; // leave room before the outro
    out.push(bar);
  }
  return out;
}

export function secondsPerBeat(bpm: number): number {
  return 60 / bpm;
}

/** Duration of `bars` bars at the given tempo, in seconds. */
export function barsToSeconds(bars: number, bpm: number): number {
  return bars * BEATS_PER_BAR * secondsPerBeat(bpm);
}

/** Beats → Transport ticks ("192i"-style) for a given PPQ. */
export function beatsToTicks(beats: number, ppq: number): number {
  return Math.round(beats * ppq);
}

/** Beats before a dance move change at which the next-move bubble appears (one count-in dot per beat). */
export const DANCE_PREVIEW_BEATS = 2;
