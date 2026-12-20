import { describe, expect, it } from 'vitest';
import { Deck, buildCues, cueAnnouncement, shuffle, speakCue } from '../src/game/cues';
import { DEFAULT_SETTINGS } from '../src/state/settings';
import { TILE_IDS, COLOR_IDS } from '../src/data/tiles';
import { MOVE_IDS } from '../src/data/moves';

/** Small deterministic PRNG (mulberry32). */
function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Deck', () => {
  it('cycles through every item before repeating', () => {
    const deck = new Deck(TILE_IDS, seeded(1));
    for (let cycle = 0; cycle < 5; cycle++) {
      const seen = Array.from({ length: TILE_IDS.length }, () => deck.next());
      expect(new Set(seen).size).toBe(TILE_IDS.length);
    }
  });

  it('never returns the same item twice in a row, even across reshuffles', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const deck = new Deck(COLOR_IDS, seeded(seed));
      let prev = deck.next();
      for (let i = 0; i < 100; i++) {
        const next = deck.next();
        expect(next).not.toBe(prev);
        prev = next;
      }
    }
  });

  it('works for a single-item deck and rejects empty ones', () => {
    expect(new Deck(['x']).next()).toBe('x');
    expect(() => new Deck([])).toThrow();
  });
});

describe('shuffle', () => {
  it('keeps all elements', () => {
    expect(shuffle([1, 2, 3, 4, 5], seeded(3)).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('buildCues', () => {
  it('uses only the 6 colors in color mode and all 9 tiles (incl. elephant) in picture mode', () => {
    const colors = buildCues(60, 'color', false, seeded(5));
    expect(new Set(colors.map((c) => c.target.id))).toEqual(new Set(COLOR_IDS));
    const tiles = buildCues(63, 'tile', false, seeded(5));
    const ids = new Set(tiles.map((c) => c.target.id));
    expect(ids).toEqual(new Set(TILE_IDS));
    expect(ids.has('elephant')).toBe(true);
  });

  it('always uses the jump move when move cards are off, and shuffles moves when on', () => {
    expect(buildCues(20, 'tile', false, seeded(2)).every((c) => c.move === 'jump')).toBe(true);
    const withMoves = buildCues(36, 'tile', true, seeded(2));
    expect(new Set(withMoves.map((c) => c.move))).toEqual(new Set(MOVE_IDS));
    for (let i = 1; i < withMoves.length; i++) {
      expect(withMoves[i]!.move).not.toBe(withMoves[i - 1]!.move);
      expect(withMoves[i]!.target.id).not.toBe(withMoves[i - 1]!.target.id);
    }
  });
});

describe('CueDeck (live)', () => {
  it('draws cues one at a time, never repeating target or move back-to-back', async () => {
    const { CueDeck } = await import('../src/game/cues');
    const deck = new CueDeck('tile', true, seeded(9));
    let prev = deck.next();
    for (let i = 0; i < 80; i++) {
      const c = deck.next();
      expect(c.target.id).not.toBe(prev.target.id);
      expect(c.move).not.toBe(prev.move);
      prev = c;
    }
  });
});

describe('talking less: speakCue / cueAnnouncement', () => {
  const quiet = { voice: true, speakEveryCard: false };
  const chatty = { voice: true, speakEveryCard: true };

  it('speaks only the first card of a game by default', () => {
    expect(speakCue(0, quiet)).toBe(true);
    for (let i = 1; i < 40; i++) expect(speakCue(i, quiet), `card ${i}`).toBe(false);
  });

  it('speaks every card when the parent asks for it ("Minden kártyát mondja")', () => {
    for (let i = 0; i < 40; i++) expect(speakCue(i, chatty)).toBe(true);
  });

  it('never speaks with the voice switched off', () => {
    for (let i = 0; i < 5; i++) {
      expect(speakCue(i, { voice: false, speakEveryCard: false })).toBe(false);
      expect(speakCue(i, { voice: false, speakEveryCard: true })).toBe(false);
    }
  });

  it('announces silent cards with the cheerful chime and spoken ones with the soft pop', () => {
    expect(cueAnnouncement(0, quiet)).toEqual({ speak: true, sound: 'pop' });
    expect(cueAnnouncement(1, quiet)).toEqual({ speak: false, sound: 'chime' });
    expect(cueAnnouncement(7, chatty)).toEqual({ speak: true, sound: 'pop' });
    // no voice: the chime is then the only audible signal, even on the first card
    expect(cueAnnouncement(0, { voice: false, speakEveryCard: false })).toEqual({ speak: false, sound: 'chime' });
  });

  it('is off by default (old behaviour is opt-in) and works with the real default settings', () => {
    expect(DEFAULT_SETTINGS.speakEveryCard).toBe(false);
    expect(speakCue(0, DEFAULT_SETTINGS)).toBe(true);
    expect(speakCue(3, DEFAULT_SETTINGS)).toBe(false);
  });

  it('is independent of the move cards: the move line is spoken with the first card only', async () => {
    const { cuePrompt } = await import('../src/i18n/hu');
    const cues = buildCues(6, 'tile', true, seeded(4));
    const spoken = cues.map((c, i) => (speakCue(i, quiet) ? cuePrompt(c.target, c.move, 8) : null));
    expect(spoken[0]).toMatch(/!$/);
    expect(spoken.slice(1).every((x) => x === null)).toBe(true);
  });
});
