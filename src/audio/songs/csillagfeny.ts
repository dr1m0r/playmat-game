import { buildPartySong } from './party';

/**
 * Csillagfény: the traditional "Twinkle Twinkle Little Star" tune (public domain) as a music box over a
 * light shuffle, F major, 84 BPM, 40 bars ≈ 114 s. intro → the tune (sparse) → a lively variation in 8th
 * notes (glockenspiel doubling the music box) → the tune once more a whole step higher with the full band → outro.
 */
const rest = 'r:16';

const tuneMelody = [
  'F4:4 F4:4 C5:4 C5:4 | D5:4 D5:4 C5:8',
  'Bb4:4 Bb4:4 A4:4 A4:4 | G4:4 G4:4 F4:8',
  'C5:4 C5:4 Bb4:4 Bb4:4 | A4:4 A4:4 G4:8',
  'C5:4 C5:4 Bb4:4 Bb4:4 | A4:4 A4:4 G4:8',
  'F4:4 F4:4 C5:4 C5:4 | D5:4 D5:4 C5:8',
  'Bb4:4 Bb4:4 A4:4 A4:4 | G4:4 G4:4 F4:8',
].join(' | ');
const tuneChords = ['F:16 | Dm:8 F:8', 'Bb:8 F:8 | Gm:8 F:8', 'F:8 Bb:8 | F:8 C:8', 'F:8 Bb:8 | F:8 C:8', 'F:16 | Dm:8 F:8', 'Bb:8 F:8 | Gm:8 F:8'].join(' | ');

const variationMelody = [
  'F4:2 A4:2 F4:2 A4:2 C5:2 E5:2 C5:2 E5:2 | D5:2 F5:2 D5:2 F5:2 C5:8',
  'Bb4:2 D5:2 Bb4:2 D5:2 A4:2 C5:2 A4:2 C5:2 | G4:2 Bb4:2 G4:2 Bb4:2 F4:8',
  'C5:2 E5:2 C5:2 E5:2 Bb4:2 D5:2 Bb4:2 D5:2 | A4:2 C5:2 A4:2 C5:2 G4:8',
  'C5:2 E5:2 C5:2 E5:2 Bb4:2 D5:2 Bb4:2 D5:2 | A4:2 C5:2 A4:2 C5:2 G4:8',
  'F4:2 A4:2 F4:2 A4:2 C5:2 E5:2 C5:2 E5:2 | D5:2 F5:2 D5:2 F5:2 C5:8',
  'Bb4:2 D5:2 Bb4:2 D5:2 A4:2 C5:2 A4:2 C5:2 | G4:2 Bb4:2 G4:2 Bb4:2 F4:8',
].join(' | ');

/** Sparkles in the long notes at the end of every line (the "twinkle"). */
const sparkles = (every: boolean) =>
  [
    rest,
    'r:8 A5:2 C6:2 F6:2 C6:2',
    rest,
    every ? 'r:8 C6:2 A5:2 F5:2 A5:2' : rest,
    rest,
    'r:8 E6:2 C6:2 G5:2 C6:2',
    rest,
    every ? 'r:8 G5:2 C6:2 E6:2 G6:2' : rest,
    rest,
    'r:8 A5:2 C6:2 F6:2 C6:2',
    rest,
    'r:8 F5:2 A5:2 C6:2 F6:2',
  ].join(' | ');

export const csillagfeny = buildPartySong({
  id: 'csillagfeny',
  name: 'Csillagfény',
  icon: '⭐',
  defaultBpm: 84,
  tonic: 'F',
  timbre: 'musicbox',
  groove: 'shuffle',
  swing: 0.55,
  sections: [
    { name: 'intro', bars: 2, melody: 'C5:4 A4:4 F4:8 | r:8 G4:4 E4:4', chords: 'F:16 | C:16', energy: 1 },
    { name: 'verse', bars: 12, melody: tuneMelody, chords: tuneChords, counter: sparkles(false), energy: 1 },
    { name: 'chorus', bars: 12, melody: variationMelody, chords: tuneChords, counter: sparkles(true), double: true, energy: 3 },
    {
      name: 'chorus',
      bars: 12,
      melody: tuneMelody,
      chords: tuneChords,
      counter: sparkles(true),
      double: true,
      energy: 4,
      lift: 2,
    },
    {
      name: 'outro',
      bars: 2,
      melody: 'C5:4 A4:4 G4:4 E4:4 | F4:12 r:4',
      chords: 'C:16 | F:16',
      counter: ['r:16', 'F5:2 A5:2 C6:2 F6:6 r:4'].join(' | '),
      energy: 3,
      lift: 2,
      finale: true,
    },
  ],
});
