import { buildPartySong, type PartySection } from './party';

/**
 * Állatkert-buli: a playful oom-pah polka in G major with call-and-response (120 BPM, 48 bars ≈ 96 s).
 * The lead calls, the glockenspiel answers. intro → verse → chorus → verse → chorus → stop-time bridge →
 * last chorus a whole step higher → outro.
 */
const rest = 'r:16';

const verseMelody = [
  // call
  'G4:4 B4:4 D5:4 B4:4',
  'B4:4 G4:4 r:8',
  // response
  'D5:2 D5:2 C5:2 B4:2 A4:4 F#4:4',
  'F#4:4 A4:4 G4:8',
  // call (higher)
  'E5:4 G5:4 E5:4 C5:4',
  'D5:4 B4:4 G4:4 r:4',
  // response
  'C5:2 C5:2 B4:2 A4:2 A4:4 C5:4',
  'A4:4 F#4:4 G4:8',
].join(' | ');
const verseChords = 'G:16 | G:16 | D:16 | D:8 G:8 | C:16 | G:16 | Am:16 | D:8 G:8';
/** The glockenspiel answers the lead's calls (an octave up). */
const answers = (full: boolean) =>
  [
    rest,
    'r:8 G5:2 B5:2 D6:2 B5:2',
    rest,
    full ? 'r:8 B5:2 G5:2 D5:2 G5:2' : rest,
    rest,
    full ? 'r:12 B5:2 D6:2' : rest,
    rest,
    'r:8 D6:2 B5:2 G5:4',
  ].join(' | ');

const chorusMelody = [
  'G4:3 G4:1 G4:4 B4:4 D5:4',
  'E5:3 E5:1 D5:4 B4:8',
  'C5:3 C5:1 C5:4 E5:4 G5:4',
  'G5:4 E5:4 D5:8',
  'B4:4 E5:4 G5:4 E5:4',
  'A4:4 C5:4 E5:4 C5:4',
  'D5:4 F#5:4 A5:4 F#5:4',
  'F#5:4 D5:4 B4:4 G4:4',
].join(' | ');
const chorusChords = 'G:16 | Em:16 | C:16 | C:8 G:8 | Em:16 | Am:16 | D:16 | D:8 G:8';
const chorusAnswers = [rest, 'r:8 G5:2 E5:2 B5:2 G5:2', rest, 'r:8 B5:2 G5:2 D6:2 B5:2', rest, rest, rest, 'r:8 D6:2 B5:2 G5:4'].join(' | ');

const chorus = (extra: Partial<PartySection>): PartySection => ({
  name: 'chorus',
  bars: 8,
  melody: chorusMelody,
  chords: chorusChords,
  counter: chorusAnswers,
  double: true,
  energy: 3,
  ...extra,
});

export const allatkertBuli = buildPartySong({
  id: 'allatkert-buli',
  name: 'Állatkert-buli',
  icon: '🐘',
  defaultBpm: 120,
  tonic: 'G',
  timbre: 'brass',
  groove: 'polka',
  sections: [
    { name: 'intro', bars: 2, melody: 'G4:4 B4:4 D5:8 | A4:4 F#4:4 D4:8', chords: 'G:16 | D:16', energy: 1 },
    { name: 'verse', bars: 8, melody: verseMelody, chords: verseChords, counter: answers(false), energy: 2 },
    chorus({}),
    { name: 'verse', bars: 8, melody: verseMelody, chords: verseChords, counter: answers(true), energy: 2 },
    chorus({}),
    {
      // stop-time: the band hits on 1 and 3, the glockenspiel calls back in the gaps
      name: 'bridge',
      bars: 4,
      melody: ['B4:4 B4:4 E5:4 r:4', 'G4:4 G4:4 C5:4 r:4', 'D5:4 D5:4 G5:4 r:4', 'A4:2 A4:2 A4:2 A4:2 D5:2 D5:2 F#5:4'].join(' | '),
      chords: 'Em:16 | C:16 | G:16 | D:16',
      counter: ['r:12 B5:2 E6:2', 'r:12 G5:2 C6:2', 'r:12 D6:2 G6:2', rest].join(' | '),
      energy: 1,
      endFill: 'build',
    },
    chorus({ lift: 2, energy: 4 }),
    {
      name: 'outro',
      bars: 2,
      melody: ['C5:2 C5:2 E5:2 E5:2 G5:4 r:2 D5:2', 'G5:12 r:4'].join(' | '),
      chords: 'C:16 | G:16',
      counter: ['r:16', 'D5:2 G5:2 B5:2 D6:6 r:4'].join(' | '),
      energy: 3,
      lift: 2,
      finale: true,
    },
  ],
});
