/**
 * The "party band" arrangement compiler. A song is written as a few sections (intro, verse, chorus,
 * bridge, outro): melody, chords and an optional call-and-response line in the compact notation of
 * builder.ts, plus an *energy* level per section. Everything else is generated, so it stays in key:
 *
 * - bass: bouncy patterns of chord degrees (root, octave, fifth, diatonic approach note)
 * - stabs: offbeat "ska" skanks, oom-pah hits or music-box arpeggios built from the chord tones
 * - drums: soft kick on 1 and 3 with 8th pickups, claps on 2 and 4, shaker / tambourine, a fill at the
 *   end of every 4- and 8-bar phrase, a crash into every bigger section and a hit to end the song
 * - glockenspiel: octave doubling of the melody plus the written fills (never overlapping each other)
 * - optional swing (shuffle) and a key lift (a whole step up) per section
 *
 * The output is the plain `Song` data (tests inspect it; the engine plays it).
 */
import { STEPS_PER_BAR, parseTokens, type ParsedToken } from './builder';
import type { ChordHit, DrumHit, DrumKind, Note, SectionInfo, SectionName, Song, Timbre } from './types';

/* ---------------------------------------------------------------- pitch helpers */

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];

export function noteToMidi(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`bad note "${note}"`);
  return (Number(m[3]) + 1) * 12 + (LETTER_PC[m[1] as string] as number) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function midiToNote(midi: number, flats = false): string {
  const names = flats ? FLAT_NAMES : SHARP_NAMES;
  return `${names[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

const pc = (n: number) => ((n % 12) + 12) % 12;

/** Keys with flats in them are spelled with flats (F major: Bb), the rest with sharps. */
function usesFlats(tonicPc: number): boolean {
  return [5, 10, 3, 8].includes(tonicPc);
}

export function pcName(p: number, flats = false): string {
  return (flats ? FLAT_NAMES : SHARP_NAMES)[pc(p)] as string;
}

export interface ChordInfo {
  rootPc: number;
  minor: boolean;
  /** Root, third, fifth. */
  pcs: number[];
}

/** "C", "F#", "Bb", "Am", "F#m" → root and triad pitch classes. */
export function parseChord(symbol: string): ChordInfo {
  const m = /^([A-G])([#b]?)(m?)$/.exec(symbol);
  if (!m) throw new Error(`unknown chord "${symbol}"`);
  const rootPc = pc((LETTER_PC[m[1] as string] as number) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0));
  const minor = m[3] === 'm';
  return { rootPc, minor, pcs: [rootPc, pc(rootPc + (minor ? 3 : 4)), pc(rootPc + 7)] };
}

/** A close voicing: every chord tone at its lowest pitch at or above `low` (MIDI), ascending. */
export function voicing(pcs: number[], low: number): number[] {
  return pcs.map((p) => low + pc(p - low)).sort((a, b) => a - b);
}

/* ---------------------------------------------------------------- spec */

/** 0 = nothing, 1 = intro / quiet, 2 = verse, 3 = chorus, 4 = last chorus. */
export type Energy = 1 | 2 | 3 | 4;
export type GrooveName = 'bounce' | 'polka' | 'shuffle';
export type FillName = 'none' | 'mini' | 'big' | 'build';

export interface PartySection {
  name: SectionName;
  bars: number;
  melody: string;
  chords: string;
  /** Call-and-response fills / countermelody (glockenspiel), same bars as the melody; `r` = rest. */
  counter?: string;
  /** The glockenspiel doubles the melody an octave up. */
  double?: boolean;
  energy: Energy;
  /** Key lift in semitones (a whole step = 2). */
  lift?: number;
  /** Fill on the last bar (default: "big"). */
  endFill?: FillName;
  /** Crash cymbal on the first beat (default: when the energy rises into a chorus). */
  crashIn?: boolean;
  /** The song's last bar: everybody hits the tonic chord together. */
  finale?: boolean;
}

export interface PartySpec {
  id: string;
  name: string;
  icon: string;
  defaultBpm: number;
  /** Home key, e.g. "C" (major). */
  tonic: string;
  timbre: Timbre;
  groove: GrooveName;
  /** 0 = straight, 1 = full triplet shuffle. */
  swing?: number;
  sections: PartySection[];
}

/* ---------------------------------------------------------------- grooves */

/** Drum lane digits: 0 none, 1 ghost, 2 normal, 3 accent. */
const LANE_VEL: Record<string, number> = { '0': 0, '1': 0.35, '2': 0.6, '3': 0.9 };

interface StabPattern {
  /** `[step, length, velocity]`: the whole chord, strummed. */
  chord?: [number, number, number][];
  /** `[step, length, velocity, voicing index 0..3]`: single notes of the chord (0..2 = chord tones, 3 = root an octave up). */
  arp?: [number, number, number, number][];
}

interface Groove {
  kick: string;
  clap: string;
  shaker: string;
  tamb: string;
  /** Bass tokens (see `bassToken`), one bar. */
  bass: string;
  stabs: StabPattern;
  pad: boolean;
  /** Lead velocity. */
  lead: number;
}

const NONE16 = '0000000000000000';
const SKANK = (len: number, vel: number): [number, number, number][] => [2, 6, 10, 14].map((s) => [s, len, vel]);
const POLKA_PAH = (vel: number): [number, number, number][] => [[4, 3, vel], [12, 3, vel]];

export const GROOVES: Record<GrooveName, Record<Energy, Groove>> = {
  // Ugri-bugri: a bouncy jump song, straight 8ths, ska/ukulele offbeats
  bounce: {
    1: { kick: '3000000020000000', clap: '0000200000002000', shaker: '1010101010101010', tamb: NONE16, bass: 'R:3 r:1 r:4 R:3 r:1 5:2 A:2', stabs: { chord: [[6, 2, 0.5], [14, 2, 0.5]] }, pad: false, lead: 0.8 },
    2: { kick: '3000001030000010', clap: '0000300000003000', shaker: '2030203020302030', tamb: NONE16, bass: 'R:2 r:2 O:2 r:2 R:2 r:2 5:2 A:2', stabs: { chord: SKANK(2, 0.7) }, pad: false, lead: 0.85 },
    3: { kick: '3000001030100010', clap: '0000300000003000', shaker: '2131213121312131', tamb: '0020002000200020', bass: 'R:2 O:2 r:2 R:2 5:2 O:2 r:2 A:2', stabs: { chord: SKANK(2, 0.78) }, pad: true, lead: 0.95 },
    4: { kick: '3000101030101010', clap: '0000300000003002', shaker: '2131213121312131', tamb: '0020202000202020', bass: 'R:2 O:2 R:2 O:2 5:2 O:2 5:2 A:2', stabs: { chord: [...SKANK(2, 0.78), [0, 1, 0.5]] }, pad: true, lead: 1 },
  },
  // Állatkert-buli: oom-pah polka / march with octave hops
  polka: {
    1: { kick: '3000000020000000', clap: '0000200000002000', shaker: '1010101010101010', tamb: NONE16, bass: 'R:3 r:5 5:3 r:3 A:2', stabs: { chord: POLKA_PAH(0.65) }, pad: false, lead: 0.8 },
    2: { kick: '3000001030000010', clap: '0000300000003000', shaker: '2030203020302030', tamb: NONE16, bass: 'R:3 r:1 r:4 5:3 r:1 O:2 A:2', stabs: { chord: [...POLKA_PAH(0.75), [6, 1, 0.4], [14, 1, 0.4]] }, pad: false, lead: 0.85 },
    3: { kick: '3000001030100010', clap: '0000300000003000', shaker: '2131213121312131', tamb: '0020002000200020', bass: 'R:2 O:2 r:4 5:2 O:2 r:2 A:2', stabs: { chord: [...POLKA_PAH(0.8), ...[2, 6, 10, 14].map((s): [number, number, number] => [s, 1, 0.5])] }, pad: true, lead: 0.95 },
    4: { kick: '3000101030101010', clap: '0000300000003002', shaker: '2131213121312131', tamb: '0020202000202020', bass: 'R:2 O:2 R:2 O:2 5:2 O:2 5:2 A:2', stabs: { chord: [[4, 2, 0.8], [12, 2, 0.8], ...[2, 6, 10, 14].map((s): [number, number, number] => [s, 1, 0.55])] }, pad: true, lead: 1 },
  },
  // Csillagfény: a light shuffle under a music box (swing is applied by the builder)
  shuffle: {
    1: { kick: '3000000010000000', clap: NONE16, shaker: '1010101010101010', tamb: NONE16, bass: 'R:4 r:2 5:2 r:4 5:2 A:2', stabs: { arp: [[0, 3, 0.45, 0], [4, 3, 0.4, 2], [8, 3, 0.4, 1], [12, 3, 0.4, 2]] }, pad: true, lead: 0.8 },
    2: { kick: '3000000030000000', clap: '0000100000001000', shaker: '2030203020302030', tamb: NONE16, bass: 'R:3 r:1 5:2 r:2 R:3 r:1 5:2 A:2', stabs: { arp: [0, 2, 4, 6, 8, 10, 12, 14].map((s, i): [number, number, number, number] => [s, 2, 0.5, [0, 2, 1, 2][i % 4] as number]) }, pad: false, lead: 0.85 },
    3: { kick: '3000001030000010', clap: '0000200000002000', shaker: '2131213121312131', tamb: '0020002000200020', bass: 'R:3 r:1 5:2 r:2 R:3 r:1 5:2 A:2', stabs: { arp: [0, 2, 4, 6, 8, 10, 12, 14].map((s, i): [number, number, number, number] => [s, 2, 0.55, [0, 2, 1, 3][i % 4] as number]) }, pad: false, lead: 0.95 },
    4: { kick: '3000001030100010', clap: '0000300000003000', shaker: '2131213121312131', tamb: '0020202000202020', bass: 'R:2 O:2 5:2 O:2 R:2 O:2 5:2 A:2', stabs: { chord: SKANK(2, 0.6), arp: [0, 4, 8, 12].map((s, i): [number, number, number, number] => [s, 3, 0.55, [0, 1, 2, 1][i] as number]) }, pad: true, lead: 1 },
  },
};

/** Fills replace the groove from `from` (kick / clap / tambourine only; the shaker keeps going). */
const FILLS: Record<Exclude<FillName, 'none'>, { from: number; hits: [number, DrumKind, number][] }> = {
  mini: { from: 12, hits: [[12, 'clap', 0.45], [14, 'clap', 0.5], [15, 'clap', 0.6]] },
  big: { from: 8, hits: [[8, 'kick', 0.8], [10, 'tomH', 0.6], [11, 'tomH', 0.5], [12, 'tomM', 0.65], [13, 'tomM', 0.55], [14, 'tomL', 0.75], [15, 'tomL', 0.65]] },
  build: {
    from: 4,
    hits: [[4, 'clap', 0.4], [8, 'clap', 0.45], [10, 'clap', 0.5], [11, 'clap', 0.55], [12, 'tomM', 0.6], [13, 'tomM', 0.65], [14, 'tomL', 0.75], [15, 'tomL', 0.8]],
  },
};

/* ---------------------------------------------------------------- compiler */

interface Seg {
  step: number;
  len: number;
  symbol: string;
  chord: ChordInfo;
}

export const num = (x: number): string => String(Math.round(x * 1000) / 1000);

/** Sixteenth-step position (maybe fractional) → "bar:beat:sixteenth". */
export function posToTime(pos: number): string {
  const bar = Math.floor(pos / STEPS_PER_BAR + 1e-9);
  const rest = pos - bar * STEPS_PER_BAR;
  const beat = Math.min(3, Math.floor(rest / 4 + 1e-9));
  return `${bar}:${beat}:${num(Math.max(0, rest - beat * 4))}`;
}

/** Length in sixteenths (maybe fractional) → "bars:beats:sixteenths". */
export function lenToTime(len: number): string {
  const bars = Math.floor(len / STEPS_PER_BAR + 1e-9);
  const rest = len - bars * STEPS_PER_BAR;
  const beats = Math.min(3, Math.floor(rest / 4 + 1e-9));
  return `${bars}:${beats}:${num(Math.max(0, rest - beats * 4))}`;
}

export function buildPartySong(spec: PartySpec): Song {
  const swing = spec.swing ?? 0;
  const homePc = parseChord(spec.tonic).rootPc;
  const scale = new Set(MAJOR_SCALE.map((d) => pc(homePc + d)));
  /** Swung 8th offbeats (and the 16th after them) sit later: 1 = triplet. */
  const off = (step: number): number => (step % 4 >= 2 ? swing * (2 / 3) : 0);
  const at = (step: number): number => step + off(step);

  const melody: Note[] = [];
  const counter: Note[] = [];
  const bass: Note[] = [];
  const chords: ChordHit[] = [];
  const stabs: ChordHit[] = [];
  const drums: DrumHit[] = [];
  const sections: SectionInfo[] = [];

  // pass 1: parse every section (chords are needed to look ahead for bass approach notes)
  let step = 0;
  const parsed = spec.sections.map((sec) => {
    const startStep = step;
    step += sec.bars * STEPS_PER_BAR;
    const segs: Seg[] = parseTokens(sec.chords, startStep, sec.bars).map((t) => {
      if (!t.value) throw new Error(`rest in chords of ${spec.id}`);
      return { step: t.step, len: t.len, symbol: t.value, chord: parseChord(t.value) };
    });
    return { sec, startStep, segs, lift: sec.lift ?? 0 };
  });
  const bars = step / STEPS_PER_BAR;
  const allSegs = parsed.flatMap((p) => p.segs.map((s) => ({ ...s, lift: p.lift })));
  const segAt = (s: number) => allSegs.find((g) => s >= g.step && s < g.step + g.len) as (typeof allSegs)[number];

  parsed.forEach(({ sec, startStep, segs, lift }, secIndex) => {
    const tonicPc = pc(homePc + lift);
    const flats = usesFlats(tonicPc);
    const prev = parsed[secIndex - 1];
    const groove = GROOVES[spec.groove][sec.energy];
    const tr = (note: string): string => midiToNote(noteToMidi(note) + lift, flats);
    const trPc = (p: number): number => pc(p + lift);
    const lastBar = sec.bars - 1;

    sections.push({
      name: sec.name,
      startBar: startStep / STEPS_PER_BAR,
      bars: sec.bars,
      tonic: pcName(tonicPc, flats),
      tonicPc,
      energy: sec.energy,
      chords: segs.map((g) => ({
        step: g.step,
        len: g.len,
        symbol: `${pcName(trPc(g.chord.rootPc), flats)}${g.chord.minor ? 'm' : ''}`,
        pcs: g.chord.pcs.map(trPc),
      })),
    });

    /* ---- melody and the glockenspiel line ---- */
    const noteLen = (t: ParsedToken): number => Math.max(0.5, at(t.step + t.len) - at(t.step) - (t.len > 2 ? 1 : 0));
    const melTokens = parseTokens(sec.melody, startStep, sec.bars).filter((t) => t.value);
    for (const t of melTokens) {
      const accent = t.step % 8 === 0 ? 0.08 : 0;
      melody.push([posToTime(at(t.step)), tr(t.value as string), lenToTime(noteLen(t)), Math.min(1, Math.round((groove.lead + accent) * 100) / 100)]);
    }
    const fills = sec.counter ? parseTokens(sec.counter, startStep, sec.bars).filter((t) => t.value) : [];
    for (const t of fills) counter.push([posToTime(at(t.step)), tr(t.value as string), lenToTime(noteLen(t)), 0.75]);
    if (sec.double) {
      for (const t of melTokens) {
        // a fill note takes over: the doubling stops before it or is skipped
        const clash = fills.find((f) => f.step < t.step + t.len && f.step + f.len > t.step);
        let len = t.len;
        if (clash) {
          if (clash.step <= t.step) continue;
          len = clash.step - t.step;
        }
        const d = { ...t, len };
        counter.push([posToTime(at(t.step)), tr(midiToNote(noteToMidi(t.value as string) + 12)), lenToTime(noteLen(d)), 0.5]);
      }
    }

    for (let b = 0; b < sec.bars; b++) {
      const s0 = startStep + b * STEPS_PER_BAR;
      const finale = !!sec.finale && b === lastBar;

      /* ---- bass ---- */
      const bassText = finale ? 'R:8 r:8' : groove.bass;
      for (const t of parseTokens(bassText, s0, 1)) {
        if (!t.value) continue;
        const seg = segAt(t.step);
        const root = 36 + seg.chord.rootPc; // C2..B2
        let midi: number;
        if (t.value === 'R') midi = root;
        else if (t.value === 'O') midi = root + 12;
        else if (t.value === '5') midi = root + 7;
        else if (t.value === '3') midi = root + (seg.chord.minor ? 3 : 4);
        else if (t.value === 'A') {
          const after = t.step + t.len;
          const nextSeg = after < bars * STEPS_PER_BAR ? segAt(after) : undefined;
          // the next chord's root as seen from this section's key
          const target = nextSeg ? 36 + pc(nextSeg.chord.rootPc + nextSeg.lift - seg.lift) : root;
          if (!nextSeg || pc(target) === pc(root)) midi = root + 7;
          else {
            const dir = root <= target ? -1 : 1;
            midi = target + dir;
            if (!scale.has(pc(midi))) midi = target + 2 * dir;
          }
        } else throw new Error(`bad bass degree "${t.value}"`);
        const len = Math.max(1, noteLen(t) - (t.len <= 2 ? 0.4 : 0));
        bass.push([posToTime(at(t.step)), midiToNote(midi + lift, flats), lenToTime(len), t.step % 8 === 0 ? 0.95 : 0.8]);
      }

      /* ---- chord stabs / arpeggios and the pad ---- */
      const hitChord = (rel: number, len: number, vel: number): void => {
        const s = s0 + rel;
        const seg = segAt(s);
        stabs.push([posToTime(at(s)), voicing(seg.chord.pcs, 55).map((m) => midiToNote(m + lift, flats)), lenToTime(Math.max(0.5, len * 0.8)), vel]);
      };
      const hitArp = (rel: number, len: number, vel: number, idx: number): void => {
        const s = s0 + rel;
        const seg = segAt(s);
        const v = voicing(seg.chord.pcs, 55);
        const m = idx === 3 ? (v[0] as number) + 12 : (v[idx] as number);
        stabs.push([posToTime(at(s)), [midiToNote(m + lift, flats)], lenToTime(Math.max(0.5, len * 0.9)), vel]);
      };
      if (finale) {
        const seg = segAt(s0);
        stabs.push([posToTime(s0), voicing(seg.chord.pcs, 55).map((m) => midiToNote(m + lift, flats)), lenToTime(8), 1]);
        chords.push([posToTime(s0), voicing(seg.chord.pcs, 48).map((m) => midiToNote(m + lift, flats)), lenToTime(15), 0.9]);
      } else {
        for (const [r, l, v] of groove.stabs.chord ?? []) hitChord(r, l, v);
        for (const [r, l, v, i] of groove.stabs.arp ?? []) hitArp(r, l, v, i);
        if (groove.pad) {
          for (const g of segs) {
            if (g.step < s0 || g.step >= s0 + STEPS_PER_BAR) continue;
            chords.push([posToTime(g.step), voicing(g.chord.pcs, 48).map((m) => midiToNote(m + lift, flats)), lenToTime(g.len - 1), 0.85]);
          }
        }
      }

      /* ---- drums ---- */
      const hits: [number, DrumKind, number][] = [];
      const lane = (pattern: string, kind: DrumKind): void => {
        for (let i = 0; i < 16; i++) {
          const v = LANE_VEL[pattern[i] as string] ?? 0;
          if (v > 0) hits.push([i, kind, v]);
        }
      };
      let fill: FillName = 'none';
      if (finale) {
        hits.push([0, 'kick', 1], [0, 'crash', 0.85], [0, 'clap', 0.7], [0, 'tomL', 0.75]);
      } else {
        if (b === lastBar) fill = sec.endFill ?? 'big';
        else if (sec.finale && b === lastBar - 1) fill = 'build'; // the bar before the ending hit
        else if ((b + 1) % 4 === 0) fill = 'mini';
        lane(groove.kick, 'kick');
        lane(groove.clap, 'clap');
        lane(groove.shaker, 'shaker');
        lane(groove.tamb, 'tamb');
        const crash = b === 0 && (sec.crashIn ?? (sec.energy >= 3 && (prev?.sec.energy ?? 0) < sec.energy));
        if (crash) hits.push([0, 'crash', 0.6]);
      }
      const keep =
        fill === 'none'
          ? hits
          : [...hits.filter(([i, kind]) => i < FILLS[fill as Exclude<FillName, 'none'>].from || kind === 'shaker'), ...FILLS[fill as Exclude<FillName, 'none'>].hits];
      keep.sort((a, c) => a[0] - c[0]);
      for (const [i, kind, vel] of keep) drums.push([posToTime(at(s0 + i)), kind, Math.round(vel * 100) / 100]);
    }
  });

  const last = sections[sections.length - 1] as SectionInfo;
  return {
    id: spec.id,
    name: spec.name,
    icon: spec.icon,
    defaultBpm: spec.defaultBpm,
    timeSignature: 4,
    bars,
    key: `${spec.tonic} major`,
    timbre: spec.timbre,
    profile: 'party',
    tracks: {
      melody,
      counter,
      bass,
      chords,
      stabs,
      drums: { hits: drums, fromBar: 0, toBar: last.startBar + last.bars },
    },
    sections,
  };
}
