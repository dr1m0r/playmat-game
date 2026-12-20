import { describe, expect, it } from 'vitest';
import { FIRST_CUE_BEAT, barsToSeconds, beatsToTicks, cueEvents, cueLayout, cueSeconds, nextCueFits, planFreezes } from '../src/game/timeline';
import { SONGS } from '../src/audio/songs/index';

/** Replay the dynamic scheduler in pure form: spacing may change between cards. */
function simulate(bars: number, spacingAt: (cueIndex: number) => 4 | 8 | 16) {
  const out: { start: number; spacing: number; events: ReturnType<typeof cueEvents> }[] = [];
  let beat = FIRST_CUE_BEAT;
  for (let i = 0; nextCueFits(beat, 4, bars); i++) {
    const spacing = ([16, 8, 4] as const).filter((x) => x <= spacingAt(i)).find((x) => nextCueFits(beat, x, bars));
    if (!spacing) break;
    out.push({ start: beat, spacing, events: cueEvents(beat, spacing) });
    beat += spacing;
  }
  return out;
}

describe('cue layout', () => {
  it('uses 4 dots (2 for 4-beat spacing) ending right before the jump', () => {
    expect(cueLayout(8)).toEqual({ dots: 4, jumpBeat: 4 });
    expect(cueLayout(16)).toEqual({ dots: 4, jumpBeat: 8 });
    expect(cueLayout(4)).toEqual({ dots: 2, jumpBeat: 2 });
  });

  it('keeps the jump on a downbeat for 8 and 16 spacing', () => {
    for (const spacing of [8, 16] as const) {
      const jump = cueEvents(8, spacing).find((x) => x.type === 'jump')!;
      expect(jump.beat % 4).toBe(0);
    }
  });
});

describe('cue events and fitting', () => {
  it('emits 1 cue, N dots on consecutive beats, 1 jump for one cycle', () => {
    expect(cueEvents(8, 8).map((e) => [e.type, e.beat])).toEqual([
      ['cue', 8], ['dot', 8], ['dot', 9], ['dot', 10], ['dot', 11], ['jump', 12],
    ]);
    expect(cueEvents(8, 4).filter((e) => e.type === 'dot')).toHaveLength(2);
    expect(cueEvents(0, 16).at(-1)).toMatchObject({ type: 'jump', beat: 8 });
  });

  it('nextCueFits leaves the 2-bar outro empty', () => {
    // 44 bars: outro starts at beat 168
    expect(nextCueFits(160, 8, 44)).toBe(true);
    expect(nextCueFits(164, 8, 44)).toBe(false);
    expect(nextCueFits(164, 4, 44)).toBe(true);
    expect(nextCueFits(FIRST_CUE_BEAT, 4, 4)).toBe(false);
  });

  it('approximates seconds between cards', () => {
    expect(cueSeconds(8, 120)).toBe(4);
    expect(cueSeconds(16, 100)).toBeCloseTo(9.6);
  });

  it('schedules a fixed spacing like before: 20 cards of 8 in a 44-bar song', () => {
    const cues = simulate(44, () => 8);
    expect(cues).toHaveLength(20);
    expect(cues[0]!.start).toBe(8);
    expect(simulate(44, () => 16)).toHaveLength(10);
    expect(simulate(44, () => 4)).toHaveLength(40);
  });

  it('a spacing change applies at the next card; cycles stay on the beat and inside the song', () => {
    const cues = simulate(44, (i) => (i < 3 ? 8 : i < 6 ? 16 : 4));
    expect(cues.slice(0, 3).map((c) => c.spacing)).toEqual([8, 8, 8]);
    expect(cues.slice(3, 6).map((c) => c.spacing)).toEqual([16, 16, 16]);
    for (let i = 1; i < cues.length; i++) expect(cues[i]!.start).toBe(cues[i - 1]!.start + cues[i - 1]!.spacing);
    for (const c of cues) {
      expect(Number.isInteger(c.start)).toBe(true);
      expect(Math.max(...c.events.map((e) => e.beat))).toBeLessThan((44 - 2) * 4);
    }
  });

  it('fits every cue cycle inside the song for all songs and spacings', () => {
    for (const song of SONGS) for (const sp of [4, 8, 16] as const) {
      const cues = simulate(song.bars, () => sp);
      expect(cues.length).toBeGreaterThan(0);
      for (const c of cues) expect(Math.max(...c.events.map((e) => e.beat))).toBeLessThan((song.bars - 2) * 4);
    }
  });
});

describe('freeze planning', () => {
  it('freezes on bar lines after 2–4 bars of dancing and leaves room before the outro', () => {
    for (let seed = 0; seed < 30; seed++) {
      let s = seed + 1;
      const rng = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
      const bars = planFreezes(44, rng);
      expect(bars.length).toBeGreaterThan(0);
      let prev = 2;
      for (const b of bars) {
        expect(Number.isInteger(b)).toBe(true);
        expect(b - prev).toBeGreaterThanOrEqual(2);
        expect(b - prev).toBeLessThanOrEqual(4);
        expect(b).toBeLessThanOrEqual(44 - 4);
        prev = b;
      }
    }
  });
});

describe('tempo math', () => {
  it('converts bars to seconds and beats to ticks', () => {
    expect(barsToSeconds(2, 120)).toBe(4);
    expect(barsToSeconds(2, 100)).toBeCloseTo(4.8);
    expect(beatsToTicks(8, 192)).toBe(1536);
  });
});
