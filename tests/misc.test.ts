import { describe, expect, it } from 'vitest';
import { pickVoice } from '../src/speech';
import { darken, lighten } from '../src/art/color';
import { JAR_CAPACITY, jarSlot } from '../src/game/jar';
import { readDebug } from '../src/debug';
import { tileSvg, colorBlobSvg } from '../src/art/tiles';
import { kidSvg } from '../src/art/extras';
import { TILE_IDS, COLOR_IDS, TILES, tilesOfColor } from '../src/data/tiles';
import { MOVE_IDS } from '../src/data/moves';
import { stepPiece } from '../src/ui/fx';

describe('voice picking', () => {
  it('prefers Mariska/Tünde, then any hu voice, else null', () => {
    const v = (lang: string, name: string) => ({ lang, name });
    expect(pickVoice([v('en-US', 'Samantha'), v('hu-HU', 'Other'), v('hu-HU', 'Mariska')])?.name).toBe('Mariska');
    expect(pickVoice([v('hu_HU', 'Tünde')])?.name).toBe('Tünde');
    expect(pickVoice([v('en-US', 'Samantha'), v('hu-HU', 'Whoever')])?.name).toBe('Whoever');
    expect(pickVoice([v('en-US', 'Samantha')])).toBeNull();
    expect(pickVoice([])).toBeNull();
  });

  it('prefers Premium/Enhanced hu voices over compact ones', () => {
    const v = (lang: string, name: string) => ({ lang, name });
    expect(pickVoice([v('hu-HU', 'Tünde'), v('hu-HU', 'Tünde (Enhanced)')])?.name).toBe('Tünde (Enhanced)');
    expect(pickVoice([v('hu-HU', 'Tünde (Enhanced)'), v('hu-HU', 'Tünde (Premium)')])?.name).toBe('Tünde (Premium)');
    expect(pickVoice([v('hu-HU', 'Mariska'), v('hu-HU', 'Other (Enhanced)')])?.name).toBe('Other (Enhanced)');
  });

  it('never returns a non-Hungarian voice', () => {
    const v = (lang: string, name: string) => ({ lang, name });
    expect(pickVoice([v('en-US', 'Tünde (Premium)'), v('en-GB', 'Daniel (Enhanced)')])).toBeNull();
    expect(pickVoice([v('en-US', 'Samantha (Premium)'), v('hu-HU', 'Plain')])?.lang).toBe('hu-HU');
  });
});

describe('colors', () => {
  it('darkens and lightens hex colors', () => {
    expect(darken('#ffffff', 0.5)).toBe('#808080');
    expect(darken('#D93A5E', 0)).toBe('#d93a5e');
    expect(lighten('#000000', 1)).toBe('#ffffff');
  });
});

describe('jar slots', () => {
  it('places the first stars at distinct spots inside the jar', () => {
    const seen = new Set<string>();
    for (let i = 0; i < JAR_CAPACITY; i++) {
      const s = jarSlot(i);
      expect(s.x).toBeGreaterThan(30);
      expect(s.x).toBeLessThan(130);
      expect(s.y).toBeGreaterThan(50);
      expect(s.y).toBeLessThan(205);
      seen.add(`${Math.round(s.x)},${Math.round(s.y)}`);
    }
    expect(seen.size).toBe(JAR_CAPACITY);
    expect(jarSlot(5)).toEqual(jarSlot(5));
  });
});

describe('debug flags', () => {
  it('are off by default and need ?debug=1', () => {
    expect(readDebug('')).toEqual({ enabled: false, bars: undefined, poses: false, phases: false, kidPhases: false, yogaPoses: false, yogaIcons: false, freezePoses: false, yogaFast: false });
    expect(readDebug('?bars=6').enabled).toBe(false);
    expect(readDebug('?bars=6').bars).toBeUndefined();
    expect(readDebug('?debug=1&bars=6')).toEqual({ enabled: true, bars: 6, poses: false, phases: false, kidPhases: false, yogaPoses: false, yogaIcons: false, freezePoses: false, yogaFast: false });
    expect(readDebug('?debug=1&bars=2').bars).toBeUndefined();
    expect(readDebug('?debug=1&poses=phases').phases).toBe(true);
    expect(readDebug('?debug=1&poses=kid').kidPhases).toBe(true);
    expect(readDebug('?poses=phases').phases).toBe(false);
  });
});

describe('data and art', () => {
  it('covers all six colors with picture tiles per the brief', () => {
    const byColor = Object.fromEntries(COLOR_IDS.map((c) => [c, tilesOfColor(c).map((t) => t.id).sort()]));
    expect(byColor).toEqual({
      red: ['fish', 'rooster'], orange: ['house'], yellow: ['heart'],
      green: ['egg', 'triangle'], blue: ['flower'], purple: ['duck', 'elephant'],
    });
    expect(TILES).toHaveLength(9);
  });

  it('renders SVG for every tile, color blob and move without any text nodes', () => {
    for (const id of TILE_IDS) {
      const svg = tileSvg(id);
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).not.toMatch(/<text/);
    }
    for (const c of COLOR_IDS) expect(colorBlobSvg(c)).not.toMatch(/<text/);
    for (const m of MOVE_IDS) expect(kidSvg(m)).toContain(`move-${m}`);
  });
});

describe('confetti physics', () => {
  it('falls, drifts and wraps to the top', () => {
    const p = { x: 0, y: 0, vx: 10, vy: 0, w: 1, h: 1, rot: 0, vr: 1, color: '#fff', round: false };
    const a = stepPiece(p, 0.1, 500);
    expect(a.y).toBeGreaterThan(0);
    expect(a.x).toBeCloseTo(1);
    const wrapped = stepPiece({ ...p, y: 600 }, 0.1, 500);
    expect(wrapped.y).toBe(-30);
  });
});
