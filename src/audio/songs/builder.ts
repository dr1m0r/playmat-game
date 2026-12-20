/**
 * A compact notation for writing songs, compiled to the plain `Song` data format.
 *
 * Melody strings: space-separated `PITCH:LEN` tokens, `r:LEN` for rests, `|`
 * between bars. LEN is in sixteenths (4 = quarter note, 16 = one bar); every
 * bar must add up to exactly 16.
 * Chord strings: `SYMBOL:LEN` tokens, e.g. "C:16 | F:8 G:8".
 */
import type { ChordHit, DrumHit, Note, Song, Timbre } from './types';

export const STEPS_PER_BAR = 16;

/** Sixteenth-step index → "bar:beat:sixteenth". */
export function stepToTime(step: number): string {
  const bar = Math.floor(step / STEPS_PER_BAR);
  const rest = step % STEPS_PER_BAR;
  return `${bar}:${Math.floor(rest / 4)}:${rest % 4}`;
}

/** Length in sixteenths → "bars:beats:sixteenths" duration. */
export function lenToDuration(len: number): string {
  return `${Math.floor(len / STEPS_PER_BAR)}:${Math.floor((len % STEPS_PER_BAR) / 4)}:${len % 4}`;
}

export interface ParsedToken {
  step: number;
  /** Pitch, or null for a rest. */
  value: string | null;
  len: number;
}

/** Parse a bar-checked token string starting at `startStep`. */
export function parseTokens(text: string, startStep: number, expectedBars: number): ParsedToken[] {
  const bars = text.split('|').map((b) => b.trim());
  if (bars.length !== expectedBars) {
    throw new Error(`expected ${expectedBars} bars, found ${bars.length}: "${text.slice(0, 40)}"`);
  }
  const out: ParsedToken[] = [];
  let step = startStep;
  bars.forEach((bar, i) => {
    let sum = 0;
    for (const tok of bar.split(/\s+/).filter(Boolean)) {
      const [name, lenText] = tok.split(':');
      const len = Number(lenText);
      if (!name || !Number.isInteger(len) || len <= 0) throw new Error(`bad token "${tok}"`);
      out.push({ step: step + sum, value: name === 'r' ? null : name, len });
      sum += len;
    }
    if (sum !== STEPS_PER_BAR) throw new Error(`bar ${i + 1} sums to ${sum} in "${bar}"`);
    step += STEPS_PER_BAR;
  });
  return out;
}

interface ChordDef {
  root: string;
  fifth: string;
  tones: string[];
}

export const CHORDS: Record<string, ChordDef> = {
  C: { root: 'C2', fifth: 'G2', tones: ['E3', 'G3', 'C4'] },
  F: { root: 'F2', fifth: 'C3', tones: ['F3', 'A3', 'C4'] },
  G: { root: 'G2', fifth: 'D3', tones: ['G3', 'B3', 'D4'] },
  Am: { root: 'A2', fifth: 'E3', tones: ['A3', 'C4', 'E4'] },
  Dm: { root: 'D2', fifth: 'A2', tones: ['D3', 'F3', 'A3'] },
  Em: { root: 'E2', fifth: 'B2', tones: ['E3', 'G3', 'B3'] },
  Bb: { root: 'Bb2', fifth: 'F3', tones: ['D3', 'F3', 'Bb3'] },
  Gm: { root: 'G2', fifth: 'D3', tones: ['G3', 'Bb3', 'D4'] },
  D: { root: 'D2', fifth: 'A2', tones: ['D3', 'F#3', 'A3'] },
};

export type BassStyle = 'bounce' | 'half' | 'polka';
export type ChordStyle = 'pad' | 'stabs';

export interface Section {
  bars: number;
  melody: string;
  chords: string;
}

/** 16-character step patterns (one bar of sixteenths) of the old simple drum spec ('1' = hit). */
export interface SimpleDrums {
  kick: string;
  hat: string;
  clap: string;
  /** First bar (0-based) where the drums play. */
  fromBar?: number;
  /** Bar (exclusive) where the drums stop. */
  toBar?: number;
}

export interface SongSpec {
  id: string;
  name: string;
  icon: string;
  defaultBpm: number;
  key: string;
  timbre: Timbre;
  /** Sections in play order, including intro and outro. */
  sections: Section[];
  drums: SimpleDrums;
  bassStyle: BassStyle;
  chordStyle: ChordStyle;
}

interface Seg {
  step: number;
  len: number;
  chord: ChordDef;
}

const BASS_PATTERNS: Record<BassStyle, { offset: number; which: 'root' | 'fifth'; len: number }[]> = {
  bounce: [
    { offset: 0, which: 'root', len: 3 },
    { offset: 4, which: 'fifth', len: 3 },
    { offset: 8, which: 'root', len: 3 },
    { offset: 12, which: 'fifth', len: 3 },
  ],
  half: [
    { offset: 0, which: 'root', len: 7 },
    { offset: 8, which: 'root', len: 7 },
  ],
  polka: [
    { offset: 0, which: 'root', len: 3 },
    { offset: 8, which: 'fifth', len: 3 },
  ],
};

export function buildSong(spec: SongSpec): Song {
  const melody: Note[] = [];
  const segs: Seg[] = [];
  let step = 0;
  for (const sec of spec.sections) {
    for (const t of parseTokens(sec.melody, step, sec.bars)) {
      if (t.value) melody.push([stepToTime(t.step), t.value, lenToDuration(Math.max(1, t.len - (t.len > 2 ? 1 : 0)))]);
    }
    for (const t of parseTokens(sec.chords, step, sec.bars)) {
      const chord = t.value ? CHORDS[t.value] : undefined;
      if (!chord) throw new Error(`unknown chord "${t.value}" in song ${spec.id}`);
      segs.push({ step: t.step, len: t.len, chord });
    }
    step += sec.bars * STEPS_PER_BAR;
  }
  const bars = step / STEPS_PER_BAR;
  const segAt = (s: number): Seg => segs.find((g) => s >= g.step && s < g.step + g.len) as Seg;

  const bass: Note[] = [];
  for (let bar = 0; bar < bars; bar++) {
    for (const p of BASS_PATTERNS[spec.bassStyle]) {
      const s = bar * STEPS_PER_BAR + p.offset;
      const seg = segAt(s);
      const which = seg.step === s ? 'root' : p.which;
      bass.push([stepToTime(s), seg.chord[which], lenToDuration(p.len)]);
    }
  }

  const chords: ChordHit[] = [];
  if (spec.chordStyle === 'pad') {
    for (const g of segs) chords.push([stepToTime(g.step), g.chord.tones, lenToDuration(g.len - 1)]);
  } else {
    for (let bar = 0; bar < bars; bar++) {
      for (const offset of [4, 12]) {
        const s = bar * STEPS_PER_BAR + offset;
        chords.push([stepToTime(s), segAt(s).chord.tones, lenToDuration(3)]);
      }
    }
  }

  return {
    id: spec.id,
    name: spec.name,
    icon: spec.icon,
    defaultBpm: spec.defaultBpm,
    timeSignature: 4,
    bars,
    key: spec.key,
    timbre: spec.timbre,
    profile: 'calm',
    tracks: {
      melody,
      counter: [],
      bass,
      chords,
      stabs: [],
      drums: simpleDrums(spec.drums, bars),
    },
    sections: [],
  };
}

/** Expand the simple one-bar drum patterns into hits. */
function simpleDrums(d: SimpleDrums, bars: number): Song['tracks']['drums'] {
  const fromBar = d.fromBar ?? 2;
  const toBar = d.toBar ?? bars - 2;
  const hits: DrumHit[] = [];
  for (let bar = fromBar; bar < toBar; bar++) {
    const lanes: [string, DrumHit[1], number][] = [[d.kick, 'kick', 0.9], [d.hat, 'hat', 0.8], [d.clap, 'clap', 0.8]];
    for (const [pattern, kind, vel] of lanes) {
      for (let i = 0; i < 16; i++) {
        if (pattern[i] === '1') hits.push([`${bar}:${Math.floor(i / 4)}:${i % 4}`, kind, vel]);
      }
    }
  }
  return { hits, fromBar, toBar };
}
