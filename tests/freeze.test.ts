import { describe, expect, it } from 'vitest';
import { STATUE_IDS } from '../src/data/statues';
import { statueDeck } from '../src/game/cues';
import { STATUES, solvePose } from '../src/art/yogaPoses';
import { frozenStatueHtml, yogaGirlSvg } from '../src/art/yogaGirl';

describe('freeze statues', () => {
  it('has at least 8 statue poses, each with a spec', () => {
    expect(STATUE_IDS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(STATUE_IDS).size).toBe(STATUE_IDS.length);
    for (const id of STATUE_IDS) expect(STATUES[id], id).toBeTruthy();
  });

  it('every statue stands on the floor, fits the canvas and renders cleanly', () => {
    for (const id of STATUE_IDS) {
      const s = solvePose(id);
      expect(s.bbox[3], id).toBeCloseTo(199, 0);
      expect(s.bbox[0] + 70, id).toBeGreaterThan(20);
      expect(s.bbox[2] + 70, id).toBeLessThan(280);
      expect(s.bbox[1], id).toBeGreaterThan(-14);
      const svg = yogaGirlSvg(id, { still: true });
      expect(svg).not.toContain('NaN');
      expect(svg).not.toContain('undefined');
    }
  });

  it('the frozen statue has an ice tint layer and sparkles', () => {
    const html = frozenStatueHtml('hero');
    expect(html).toContain('statue-ice');
    expect(html).toContain('feColorMatrix');
    expect((html.match(/statue-sparkle/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });

  it('deck: all statues per cycle, shuffled, never the same twice in a row', () => {
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const deck = statueDeck(rng);
    const seq = Array.from({ length: STATUE_IDS.length * 6 }, () => deck.next());
    for (let c = 0; c < 6; c++) expect(new Set(seq.slice(c * STATUE_IDS.length, (c + 1) * STATUE_IDS.length)).size).toBe(STATUE_IDS.length);
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
  });
});
