import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  MODES,
  STORAGE_KEY,
  clampBpm,
  effectiveBpm,
  loadSettings,
  sanitizeSettings,
  saveSettings,
  speedBpm,
  speedForBpm,
  type StorageLike,
} from '../src/state/settings';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
}

describe('dance mode setting', () => {
  it('is a valid mode that persists', () => {
    expect(MODES).toContain('dance');
    const st = memoryStorage();
    saveSettings({ ...DEFAULT_SETTINGS, mode: 'dance', spacing: 4 }, st);
    expect(loadSettings(st).mode).toBe('dance');
    expect(loadSettings(st).spacing).toBe(4);
  });

  it('sanitizes unknown modes back to the default', () => {
    expect(sanitizeSettings({ mode: 'dance' }).mode).toBe('dance');
    expect(sanitizeSettings({ mode: 'Dance' }).mode).toBe(DEFAULT_SETTINGS.mode);
    expect(sanitizeSettings({ mode: 'tango' }).mode).toBe(DEFAULT_SETTINGS.mode);
  });
});

describe('speak-every-card setting', () => {
  it('defaults to off, persists, and survives bad stored values', () => {
    expect(DEFAULT_SETTINGS.speakEveryCard).toBe(false);
    const st = memoryStorage();
    saveSettings({ ...DEFAULT_SETTINGS, speakEveryCard: true }, st);
    expect(loadSettings(st).speakEveryCard).toBe(true);
    expect(sanitizeSettings({ speakEveryCard: 'yes' }).speakEveryCard).toBe(false);
    expect(sanitizeSettings({}).speakEveryCard).toBe(false);
    // settings saved before the option existed keep working
    expect(sanitizeSettings({ mode: 'colors', voice: false })).toMatchObject({ mode: 'colors', voice: false, speakEveryCard: false });
  });
});

describe('settings', () => {
  it('returns defaults when nothing is stored', () => {
    expect(loadSettings(memoryStorage())).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.spacing).toBe(8);
    expect(DEFAULT_SETTINGS.voice).toBe(true);
  });

  it('round-trips through storage', () => {
    const st = memoryStorage();
    const s = { ...DEFAULT_SETTINGS, mode: 'freeze' as const, songId: 'csillagfeny', bpmOverride: 66, moves: true, spacing: 16 as const, voice: false, freezeOnTile: true, speed: 'slow' as const };
    saveSettings(s, st);
    expect(loadSettings(st)).toEqual(s);
  });

  it('survives corrupt or hostile stored data', () => {
    expect(loadSettings(memoryStorage({ [STORAGE_KEY]: '{nope' }))).toEqual(DEFAULT_SETTINGS);
    const s = sanitizeSettings({ mode: 'x', songId: 'nope', speed: 9, bpmOverride: 'fast', spacing: 5, moves: 'yes', voice: 0 });
    expect(s).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps stored BPM into the slider range', () => {
    expect(sanitizeSettings({ bpmOverride: 500 }).bpmOverride).toBe(140);
    expect(sanitizeSettings({ bpmOverride: 3 }).bpmOverride).toBe(50);
    expect(clampBpm(99.6)).toBe(100);
  });

  it('does not throw when storage is unavailable', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(DEFAULT_SETTINGS, null)).not.toThrow();
    const broken: StorageLike = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadSettings(broken)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(DEFAULT_SETTINGS, broken)).not.toThrow();
  });

  it('computes tempo from speed buttons (0.8 / 1.0 / 1.25) and override', () => {
    expect(speedBpm(100, 'slow')).toBe(80);
    expect(speedBpm(100, 'normal')).toBe(100);
    expect(speedBpm(100, 'fast')).toBe(125);
    expect(speedBpm(112, 'fast')).toBe(140);
    expect(speedBpm(76, 'slow')).toBe(61);
    expect(effectiveBpm({ ...DEFAULT_SETTINGS, speed: 'fast' }, 100)).toBe(125);
    expect(effectiveBpm({ ...DEFAULT_SETTINGS, bpmOverride: 90 }, 100)).toBe(90);
    expect(speedForBpm(125, 100)).toBe('fast');
    expect(speedForBpm(90, 100)).toBeNull();
  });
});

import { stepSpacing } from '../src/state/settings';
describe('stepSpacing', () => {
  it('moves between 16 / 8 / 4 and stops at the ends', () => {
    expect(stepSpacing(8, 1)).toBe(4);
    expect(stepSpacing(8, -1)).toBe(16);
    expect(stepSpacing(4, 1)).toBe(4);
    expect(stepSpacing(16, -1)).toBe(16);
  });
});
