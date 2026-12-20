import { buildPartySong, type PartySection } from './party';

/**
 * Ugri-bugri: a bouncy jump song in C major (110 BPM, 44 bars ≈ 96 s).
 * intro → verse → chorus → verse → bridge (stripped, then a build) → last chorus a whole step higher → outro.
 * Verse chords I–IV–V–I; the chorus runs C–Am–F–G. Fills at the end of every 4- and 8-bar phrase.
 */
const rest = 'r:16';

/** Verse: the "E E G" jump motif, answered a fourth higher. */
const verseMelody = [
  'E4:2 E4:2 G4:4 E4:2 E4:2 G4:4',
  'G4:2 A4:2 G4:4 E4:8',
  'A4:2 A4:2 C5:4 A4:2 A4:2 C5:4',
  'D5:2 C5:2 B4:4 G4:8',
  'G4:2 G4:2 C5:4 G4:2 G4:2 C5:4',
  'C5:2 C5:2 A4:4 F4:8',
  'D5:2 D5:2 B4:4 D5:2 C5:2 B4:4',
  'G4:4 E4:2 G4:2 C5:8',
].join(' | ');
const verseChords = 'C:16 | C:16 | F:16 | G:16 | C:16 | F:16 | G:16 | C:16';

/** Glockenspiel answers in the long notes at the end of each 2-bar phrase. */
const verseAnswers = [
  rest,
  'r:8 E5:2 G5:2 E5:2 C5:2',
  rest,
  'r:8 D5:2 B4:2 G4:2 B4:2',
  rest,
  'r:8 A5:2 F5:2 C5:2 F5:2',
  rest,
  'r:8 E5:2 G5:2 C6:4',
].join(' | ');
const verse1Answers = [rest, rest, rest, 'r:8 D5:2 B4:2 G4:2 B4:2', rest, rest, rest, 'r:8 E5:2 G5:2 C6:4'].join(' | ');

/** Chorus: the same motif an octave up, then a singable climb. */
const chorusMelody = [
  'E5:2 E5:2 G5:4 E5:2 E5:2 G5:4',
  'A4:2 C5:2 E5:4 C5:4 A4:4',
  'C5:2 C5:2 F5:4 C5:2 C5:2 A4:4',
  'B4:4 D5:4 G5:8',
  'E5:2 E5:2 G5:4 E5:2 G5:2 E5:4',
  'A5:4 G5:2 E5:2 C5:8',
  'C5:2 C5:2 F5:4 A5:4 F5:4',
  'G5:4 D5:2 B4:2 C5:8',
].join(' | ');
const chorusChords = 'C:16 | Am:16 | F:16 | G:16 | C:16 | Am:16 | F:16 | G:8 C:8';
const chorusAnswers = [rest, rest, rest, 'r:8 D6:2 B5:2 G5:2 D5:2', rest, 'r:8 E5:2 A5:2 C6:2 E6:2', rest, 'r:8 E6:2 C6:2 G5:2 E5:2'].join(' | ');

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

export const ugriBugri = buildPartySong({
  id: 'ugri-bugri',
  name: 'Ugri-bugri',
  icon: '🐸',
  defaultBpm: 110,
  tonic: 'C',
  timbre: 'marimba',
  groove: 'bounce',
  sections: [
    { name: 'intro', bars: 2, melody: 'r:8 E4:2 E4:2 G4:4 | D5:4 B4:4 G4:4 r:4', chords: 'C:16 | G:16', energy: 1 },
    { name: 'verse', bars: 8, melody: verseMelody, chords: verseChords, counter: verse1Answers, energy: 2 },
    chorus({}),
    { name: 'verse', bars: 8, melody: verseMelody, chords: verseChords, counter: verseAnswers, energy: 2 },
    {
      // the band drops to a groove and a hand-clap, then builds
      name: 'bridge',
      bars: 4,
      melody: ['A4:4 C5:4 E5:4 C5:4', 'F5:4 C5:4 A4:8', 'G4:4 C5:4 E5:4 C5:4', 'D5:4 B4:4 G4:8'].join(' | '),
      chords: 'Am:16 | F:16 | C:16 | G:16',
      energy: 1,
      endFill: 'mini',
    },
    {
      name: 'bridge',
      bars: 4,
      melody: ['A4:4 C5:4 E5:4 A5:4', 'A5:4 F5:4 C5:8', 'B4:4 D5:4 G5:8', 'B4:2 B4:2 B4:2 B4:2 D5:2 D5:2 D5:2 D5:2'].join(' | '),
      chords: 'Am:16 | F:16 | G:16 | G:16',
      counter: [rest, rest, rest, 'r:8 G5:2 B5:2 D6:2 G6:2'].join(' | '),
      energy: 2,
      endFill: 'build',
    },
    // the last chorus: a whole step higher, every layer in
    chorus({ lift: 2, energy: 4 }),
    {
      name: 'outro',
      bars: 2,
      melody: ['A4:2 A4:2 C5:2 C5:2 F5:4 r:2 C5:2', 'C5:12 r:4'].join(' | '),
      chords: 'F:16 | C:16',
      counter: ['r:16', 'C5:2 E5:2 G5:2 C6:6 r:4'].join(' | '),
      energy: 3,
      lift: 2,
      finale: true,
    },
  ],
});
