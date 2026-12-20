/**
 * Hidden debug hooks, active only when the page is opened with `?debug=1`.
 * Optional `&bars=N` shortens the song. Keys (play screen): C = celebrate now,
 * F = force a freeze (freeze mode).
 */
export interface DebugConfig {
  enabled: boolean;
  bars: number | undefined;
  /** `&poses=1`: show the sheet of all dance poses instead of the game. */
  poses: boolean;
  /** `&poses=phases`: contact sheet of every dance move at four phases of its loop. */
  phases: boolean;
  /** `&poses=kid`: the same sheet for the six move-card moves. */
  kidPhases: boolean;
  /** `&poses=yoga`: the sheet of all yoga poses. */
  yogaPoses: boolean;
  /** `&poses=icons`: the sheet of the yoga animal icons. */
  yogaIcons: boolean;
  /** `&poses=freeze`: the sheet of the freeze-dance statues. */
  freezePoses: boolean;
  /** `&yoga=fast`: yoga with very short breaths (reaches the ending in about a minute). */
  yogaFast: boolean;
}

export function readDebug(search: string): DebugConfig {
  const q = new URLSearchParams(search);
  const enabled = q.get('debug') === '1';
  const bars = Number(q.get('bars'));
  return { enabled, bars: enabled && Number.isInteger(bars) && bars >= 4 ? bars : undefined, poses: enabled && q.get('poses') === '1', phases: enabled && q.get('poses') === 'phases', kidPhases: enabled && q.get('poses') === 'kid', yogaPoses: enabled && q.get('poses') === 'yoga', yogaIcons: enabled && q.get('poses') === 'icons', freezePoses: enabled && q.get('poses') === 'freeze', yogaFast: enabled && q.get('yoga') === 'fast' };
}

export const debug: DebugConfig = readDebug(typeof location === 'undefined' ? '' : location.search);
