/**
 * `[time "bar:beat:sixteenth", note, duration "bars:beats:sixteenths", velocity?]`.
 * Sixteenths may be fractional (swung notes sit at e.g. "0:0:2.4"); velocity is 0..1 (default 1).
 */
export type Note = [time: string, note: string, duration: string, velocity?: number];
/** A chord hit: several pitches at once (a strummed stab, a single arpeggio note or a sustained pad chord). */
export type ChordHit = [time: string, notes: string[], duration: string, velocity?: number];

/** Everything the soft drum kit can play. */
export type DrumKind = 'kick' | 'clap' | 'hat' | 'shaker' | 'tamb' | 'tomH' | 'tomM' | 'tomL' | 'crash';
/** `[time, kind, velocity 0..1]` */
export type DrumHit = [time: string, kind: DrumKind, velocity: number];

/** The drum performance of the whole song (grooves, fills and the ending hit, already expanded). */
export interface DrumPattern {
  hits: DrumHit[];
  /** First bar (0-based) with drums. */
  fromBar: number;
  /** Bar (exclusive) where the drums stop. */
  toBar: number;
}

export type Timbre = 'marimba' | 'musicbox' | 'brass';

export type SectionName = 'intro' | 'verse' | 'chorus' | 'bridge' | 'outro';

/** One arrangement section (metadata for tests and for the engine: the key at any bar). */
export interface SectionInfo {
  name: SectionName;
  startBar: number;
  bars: number;
  /** Tonic of this section, e.g. "C", "D", "F#" (a lifted final chorus is a whole step higher). */
  tonic: string;
  /** Pitch class (0..11) of the tonic. */
  tonicPc: number;
  /** Energy level 0..4: which layers play. */
  energy: number;
  /** The chord under every stretch of the section: absolute sixteenth step, length and chord pitch classes. */
  chords: { step: number; len: number; symbol: string; pcs: number[] }[];
}

/**
 * `calm`: the old sound (soft pad, simple bass; the yoga loop). `party`: the lively band (bouncy bass,
 * plucked chord stabs, glockenspiel, soft kit with fills).
 */
export type SongProfile = 'calm' | 'party';

export interface Song {
  id: string;
  /** Hungarian display name. */
  name: string;
  icon: string;
  defaultBpm: number;
  timeSignature: 4;
  bars: number;
  key: string;
  timbre: Timbre;
  profile: SongProfile;
  tracks: {
    /** The lead (marimba / music box / toy trumpet). */
    melody: Note[];
    /** Glockenspiel: octave doubling and call-and-response fills. */
    counter: Note[];
    bass: Note[];
    /** Sustained chords (the pad). */
    chords: ChordHit[];
    /** Rhythmic chord stabs / arpeggio plucks ("ska" offbeats, oom-pah, music-box arps). */
    stabs: ChordHit[];
    drums: DrumPattern;
  };
  sections: SectionInfo[];
}
