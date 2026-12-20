const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** MIDI number from a note name like "F#4" or "Bb3". */
export function midi(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`bad note ${note}`);
  const [, letter, acc, oct] = m;
  return (Number(oct) + 1) * 12 + SEMITONES[letter!]! + (acc === '#' ? 1 : acc === 'b' ? -1 : 0);
}

export const debugCheck = {
  /** Number of melodic leaps wider than an octave. */
  bigLeaps(names: string[]): number {
    let n = 0;
    for (let i = 1; i < names.length; i++) if (Math.abs(midi(names[i]!) - midi(names[i - 1]!)) > 12) n++;
    return n;
  },
};

/** "bar:beat:sixteenth" (sixteenths may be fractional) → absolute sixteenth steps. */
export function steps(time: string): number {
  const [bar, beat, six] = time.split(':').map(Number) as [number, number, number];
  return bar * 16 + beat * 4 + (six ?? 0);
}

/** Pitch class (0..11) of a note name. */
export function pcOf(note: string): number {
  return ((midi(note) % 12) + 12) % 12;
}
