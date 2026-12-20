import { describe, expect, it } from 'vitest';
import { DANCE_MOVE_IDS } from '../src/data/dance';
import { danceDeck } from '../src/game/cues';
import { DANCE_LINES, allSpokenPhrases, danceLine } from '../src/i18n/hu';
import { CLIPS } from '../src/voice/manifest';
import { readDebug } from '../src/debug';
import { danceKidSvg } from '../src/art/dancer';

/** Small deterministic rng (mulberry32). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('dance move deck', () => {
  it('has the ten moves in the brief', () => {
    expect([...DANCE_MOVE_IDS]).toEqual(['clap', 'jump', 'spin', 'wave', 'stomp', 'handsUp', 'wiggle', 'squat', 'bird', 'tiptoe']);
  });

  it('never repeats a move back-to-back, also across reshuffles', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const deck = danceDeck(seeded(seed));
      let prev = '';
      for (let i = 0; i < 400; i++) {
        const m = deck.next();
        expect(m).not.toBe(prev);
        prev = m;
      }
    }
  });

  it('cycles through all 10 moves before any repeats', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const deck = danceDeck(seeded(seed));
      for (let cycle = 0; cycle < 5; cycle++) {
        const round = Array.from({ length: 10 }, () => deck.next());
        expect(new Set(round).size).toBe(10);
      }
    }
  });

  it('shuffles (not the same order every cycle)', () => {
    const deck = danceDeck(seeded(7));
    const a = Array.from({ length: 10 }, () => deck.next()).join();
    const b = Array.from({ length: 10 }, () => deck.next()).join();
    expect(a).not.toBe(b);
  });
});

describe('dance voice lines', () => {
  it('has the exact Hungarian lines', () => {
    expect(DANCE_LINES).toEqual({
      clap: 'Tapsolj!',
      jump: 'Ugrálj!',
      spin: 'Forogj körbe!',
      wave: 'Integess!',
      stomp: 'Dobbants!',
      handsUp: 'Kezeket fel!',
      wiggle: 'Riszáld a csípőd!',
      squat: 'Guggolj le, és állj fel!',
      bird: 'Repülj, mint a madár!',
      tiptoe: 'Lábujjhegyen!',
    });
  });

  it('are in the spoken inventory and have a pre-rendered clip', () => {
    const inv = new Set(allSpokenPhrases());
    for (const id of DANCE_MOVE_IDS) {
      expect(inv.has(danceLine(id))).toBe(true);
      expect(CLIPS[danceLine(id)], id).toBeTruthy();
    }
  });
});

describe('dance figure and debug flag', () => {
  it('renders every move as an svg with its class', () => {
    for (const id of [...DANCE_MOVE_IDS, 'idle' as const]) {
      const svg = danceKidSvg(id, { frozen: id !== 'idle' });
      expect(svg).toContain(`dance-${id}`);
      expect(svg.startsWith('<svg')).toBe(true);
    }
    expect(danceKidSvg('clap', { frozen: true })).toContain('frozen');
  });

  it('poses sheet only with debug=1', () => {
    expect(readDebug('?debug=1&poses=1').poses).toBe(true);
    expect(readDebug('?poses=1').poses).toBe(false);
    expect(readDebug('').poses).toBe(false);
  });
});
