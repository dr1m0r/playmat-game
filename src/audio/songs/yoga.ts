import { buildSong } from './builder';

/**
 * Jóga-dallam: the calm loop of the "Állat-jóga" mode. Music box melody over a soft pad, no
 * drums, ~60 BPM, F major pentatonic (F G A C D). 12 bars (48 s at 60 BPM) that repeat until
 * the story ends: the session length comes from the story (poses × breaths), not from the bars.
 */
const rest16 = '0'.repeat(16);

export const YOGA_SONG_BARS = 12;

export const yogaSong = buildSong({
  id: 'joga-dallam',
  name: 'Jóga-dallam',
  icon: '🧘',
  defaultBpm: 60,
  key: 'F major pentatonic',
  timbre: 'musicbox',
  bassStyle: 'half',
  chordStyle: 'pad',
  drums: { kick: rest16, hat: rest16, clap: rest16, fromBar: 0, toBar: 0 },
  sections: [
    {
      // A: a gentle rising arpeggio
      bars: 4,
      melody: ['F4:4 A4:4 C5:4 A4:4', 'D4:4 F4:4 A4:8', 'G4:4 C5:4 D5:8', 'C5:8 A4:4 F4:4'].join(' | '),
      chords: 'F:16 | Dm:16 | C:16 | F:16',
    },
    {
      // B: higher and sparser, like bells far away
      bars: 4,
      melody: ['A4:4 C5:4 F5:8', 'C5:4 A4:4 G4:8', 'D5:4 C5:4 A4:4 F4:4', 'G4:8 C5:8'].join(' | '),
      chords: 'F:16 | Am:16 | Dm:16 | C:16',
    },
    {
      // C: back home, ending on the tonic so the loop restarts smoothly
      bars: 4,
      melody: ['F4:4 A4:4 C5:4 D5:4', 'F5:8 D5:4 C5:4', 'A4:4 G4:4 C5:8', 'A4:8 F4:8'].join(' | '),
      chords: 'F:16 | Dm:16 | C:16 | F:16',
    },
  ],
});
