/** Moves of the "Táncolj velem!" (dance with me) mode. */
export const DANCE_MOVE_IDS = [
  'clap',
  'jump',
  'spin',
  'wave',
  'stomp',
  'handsUp',
  'wiggle',
  'squat',
  'bird',
  'tiptoe',
] as const;

export type DanceMoveId = (typeof DANCE_MOVE_IDS)[number];

/** What the figure shows: a move, or the happy idle bounce (intro / outro). */
export type DanceFigure = DanceMoveId | 'idle';
