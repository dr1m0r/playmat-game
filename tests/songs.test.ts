import { describe, expect, it } from 'vitest';
import { SONGS, getSong } from '../src/audio/songs/index';
import { buildSong, lenToDuration, parseTokens, stepToTime } from '../src/audio/songs/builder';
import { buildPartySong, midiToNote, noteToMidi, parseChord, posToTime, voicing } from '../src/audio/songs/party';
import type { ChordHit, DrumKind, Note, SectionInfo, Song } from '../src/audio/songs/types';
import { debugCheck, midi, pcOf, steps } from './helpers';

describe('notation helpers', () => {
  it('converts sixteenth steps to bar:beat:sixteenth', () => {
    expect(stepToTime(0)).toBe('0:0:0');
    expect(stepToTime(5)).toBe('0:1:1');
    expect(stepToTime(16)).toBe('1:0:0');
    expect(stepToTime(16 * 3 + 14)).toBe('3:3:2');
    expect(lenToDuration(4)).toBe('0:1:0');
    expect(lenToDuration(3)).toBe('0:0:3');
    expect(lenToDuration(16)).toBe('1:0:0');
  });

  it('rejects bars that do not add up to 16', () => {
    expect(() => parseTokens('C4:4 D4:4', 0, 1)).toThrow(/sums to 8/);
    expect(() => parseTokens('C4:16 | C4:16', 0, 1)).toThrow(/expected 1 bars/);
    expect(parseTokens('C4:8 r:8', 16, 1)).toEqual([
      { step: 16, value: 'C4', len: 8 },
      { step: 24, value: null, len: 8 },
    ]);
  });

  it('rejects unknown chords', () => {
    expect(() =>
      buildSong({
        id: 'x', name: 'x', icon: 'x', defaultBpm: 100, key: 'C', timbre: 'marimba', bassStyle: 'half', chordStyle: 'pad',
        drums: { kick: '0'.repeat(16), hat: '0'.repeat(16), clap: '0'.repeat(16) },
        sections: [{ bars: 1, melody: 'C4:16', chords: 'H:16' }],
      }),
    ).toThrow(/unknown chord/);
  });

  it('knows pitches, chords and swung times', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('Bb3')).toBe(58);
    expect(midiToNote(66)).toBe('F#4');
    expect(midiToNote(70, true)).toBe('Bb4');
    expect(parseChord('Am')).toEqual({ rootPc: 9, minor: true, pcs: [9, 0, 4] });
    expect(parseChord('Bb').pcs).toEqual([10, 2, 5]);
    expect(voicing([0, 4, 7], 55).map((m) => midiToNote(m))).toEqual(['G3', 'C4', 'E4']);
    expect(posToTime(16 * 2 + 6 + 0.667)).toBe('2:1:2.667');
    expect(() => parseChord('H')).toThrow();
  });
});

const TONIC_PC: Record<string, number> = { C: 0, D: 2, F: 5, G: 7, A: 9 };
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

function sectionAt(song: Song, bar: number): SectionInfo {
  return song.sections.find((s) => bar >= s.startBar && bar < s.startBar + s.bars) as SectionInfo;
}
function tonicPc(sec: SectionInfo): number {
  const letter = sec.tonic.replace(/[#b]/, '');
  return (TONIC_PC[letter] as number) + (sec.tonic.includes('#') ? 1 : sec.tonic.includes('b') ? -1 : 0);
}
function chordAt(song: Song, step: number) {
  const sec = sectionAt(song, Math.floor(step / 16));
  return sec.chords.find((c) => step >= c.step && step < c.step + c.len) as SectionInfo['chords'][number];
}
const noteSteps = (n: Note) => ({ start: steps(n[0]), len: steps(n[2]) });

/** Every pitch of every pitched track with the bar it is in. */
function pitched(song: Song): { track: string; note: string; start: number }[] {
  const out: { track: string; note: string; start: number }[] = [];
  for (const n of song.tracks.melody) out.push({ track: 'melody', note: n[1], start: steps(n[0]) });
  for (const n of song.tracks.counter) out.push({ track: 'counter', note: n[1], start: steps(n[0]) });
  for (const n of song.tracks.bass) out.push({ track: 'bass', note: n[1], start: steps(n[0]) });
  for (const h of [...song.tracks.stabs, ...song.tracks.chords] as ChordHit[]) for (const note of h[1]) out.push({ track: 'chords', note, start: steps(h[0]) });
  return out;
}

describe('the three songs', () => {
  it('match the brief', () => {
    expect(SONGS.map((s) => [s.id, s.name, s.icon, s.defaultBpm])).toEqual([
      ['ugri-bugri', 'Ugri-bugri', '🐸', 110],
      ['csillagfeny', 'Csillagfény', '⭐', 84],
      ['allatkert-buli', 'Állatkert-buli', '🐘', 120],
    ]);
    expect(getSong('nope').id).toBe('ugri-bugri');
    expect(SONGS.every((s) => s.profile === 'party' && s.timeSignature === 4)).toBe(true);
  });

  for (const song of SONGS) {
    const { melody, counter, bass, chords, stabs, drums } = song.tracks;
    const lastBar = song.bars - 1;

    describe(song.name, () => {
      it('is 40–48 bars, i.e. about 1.5–2 minutes at its default tempo', () => {
        expect(song.bars).toBeGreaterThanOrEqual(40);
        expect(song.bars).toBeLessThanOrEqual(48);
        const seconds = (song.bars * 4 * 60) / song.defaultBpm;
        expect(seconds).toBeGreaterThanOrEqual(90);
        expect(seconds).toBeLessThanOrEqual(125);
      });

      it('is arranged intro → verse → bigger chorus → … → outro, with a lifted last chorus', () => {
        const secs = song.sections;
        expect(secs[0]).toMatchObject({ name: 'intro', startBar: 0, bars: 2 });
        expect(secs[secs.length - 1]).toMatchObject({ name: 'outro', bars: 2, startBar: song.bars - 2 });
        let bar = 0;
        for (const s of secs) {
          expect(s.startBar).toBe(bar); // no gaps or overlaps
          bar += s.bars;
        }
        expect(bar).toBe(song.bars);
        const choruses = secs.filter((s) => s.name === 'chorus');
        expect(choruses.length).toBeGreaterThanOrEqual(2);
        expect(secs.some((s) => s.name === 'verse')).toBe(true);
        const home = tonicPc(secs[0]!);
        const last = choruses[choruses.length - 1]!;
        expect(tonicPc(last)).toBe((home + 2) % 12); // up a whole step
        expect(tonicPc(secs[secs.length - 1]!)).toBe((home + 2) % 12);
        expect(last.energy).toBe(4);
        expect(Math.max(...secs.map((s) => s.energy))).toBe(4);
        // choruses are bigger than the verses before them
        const firstChorus = choruses[0]!;
        const verseBefore = secs.filter((s) => s.name === 'verse' && s.startBar < firstChorus.startBar);
        for (const v of verseBefore) expect(firstChorus.energy).toBeGreaterThan(v.energy);
      });

      it('has every note inside the song and every track filled', () => {
        for (const p of pitched(song)) {
          expect(Math.floor(p.start / 16)).toBeGreaterThanOrEqual(0);
          expect(Math.floor(p.start / 16)).toBeLessThan(song.bars);
        }
        expect(melody.length).toBeGreaterThan(80);
        expect(counter.length).toBeGreaterThan(30);
        expect(bass.length).toBeGreaterThan(song.bars * 3);
        expect(stabs.length).toBeGreaterThan(song.bars * 3);
        expect(chords.length).toBeGreaterThan(song.bars / 4);
      });

      it('keeps every pitch in the key of its section (the last chorus is a whole step up)', () => {
        for (const p of pitched(song)) {
          const sec = sectionAt(song, Math.floor(p.start / 16));
          const scale = MAJOR.map((d) => (tonicPc(sec) + d) % 12);
          expect(scale, `${p.track} ${p.note} at ${p.start} in ${sec.tonic}`).toContain(pcOf(p.note));
        }
      });

      it('has the right sharps/flats spelling (F major is spelled with Bb, never A#)', () => {
        for (const p of pitched(song)) {
          const sec = sectionAt(song, Math.floor(p.start / 16));
          if (sec.tonic === 'F') expect(p.note).not.toMatch(/#/);
        }
      });

      it('has no overlapping notes in the lead, the glockenspiel line or the bass', () => {
        for (const [name, track] of [['melody', melody], ['counter', counter], ['bass', bass]] as const) {
          const sorted = [...track].sort((a, b) => steps(a[0]) - steps(b[0]));
          for (let i = 1; i < sorted.length; i++) {
            const prev = noteSteps(sorted[i - 1]!);
            const cur = noteSteps(sorted[i]!);
            expect(prev.start + prev.len, `${name} note ${i} ${sorted[i]![0]}`).toBeLessThanOrEqual(cur.start + 1e-6);
          }
        }
      });

      it('has a melody that sits on the chords: strong beats and long notes are chord tones', () => {
        let strong = 0;
        for (const n of melody) {
          const { start, len } = noteSteps(n);
          const nominalLen = len + (len > 1.5 ? 1 : 0);
          const onStrong = Math.round(start) % 8 === 0 && Math.abs(start - Math.round(start)) < 1e-6;
          if (!(onStrong && nominalLen > 2) && nominalLen < 8) continue;
          strong++;
          expect(chordAt(song, Math.round(start)).pcs, `melody ${n[1]} at ${n[0]} over ${chordAt(song, Math.round(start)).symbol}`).toContain(pcOf(n[1]));
        }
        expect(strong).toBeGreaterThan(60);
      });

      it('resolves its phrases: every section ends on a chord tone and the song ends on its (lifted) tonic', () => {
        for (const sec of song.sections) {
          const inSec = melody.filter((n) => Math.floor(steps(n[0]) / 16) >= sec.startBar && Math.floor(steps(n[0]) / 16) < sec.startBar + sec.bars);
          const last = inSec[inSec.length - 1]!;
          expect(chordAt(song, Math.round(steps(last[0]))).pcs, `${sec.name} @${sec.startBar} ends on ${last[1]}`).toContain(pcOf(last[1]));
        }
        const finalSec = song.sections[song.sections.length - 1]!;
        const lastNote = melody[melody.length - 1]!;
        expect(pcOf(lastNote[1])).toBe(tonicPc(finalSec));
        expect(Math.floor(steps(lastNote[0]) / 16)).toBe(lastBar);
        // the closing chord is the tonic
        expect(chordAt(song, lastBar * 16).pcs[0]).toBe(tonicPc(finalSec));
      });

      it('has a melody that moves in small steps (no leaps wider than an octave)', () => {
        expect(debugCheck.bigLeaps(melody.map((n) => n[1]))).toBe(0);
        expect(Math.min(...melody.map((n) => midi(n[1])))).toBeGreaterThanOrEqual(58);
        expect(Math.max(...melody.map((n) => midi(n[1])))).toBeLessThanOrEqual(88);
        expect(Math.max(...counter.map((n) => midi(n[1])))).toBeLessThanOrEqual(96); // glockenspiel stays below C7
      });

      it('has a bouncy bass of chord tones, octave jumps and diatonic approach notes', () => {
        const byBar = new Map<number, Note[]>();
        for (const n of bass) byBar.set(Math.floor(steps(n[0]) / 16), [...(byBar.get(Math.floor(steps(n[0]) / 16)) ?? []), n]);
        let octaveJumps = 0;
        let approaches = 0;
        for (const [bar, notes] of byBar) {
          notes.sort((a, b) => steps(a[0]) - steps(b[0]));
          notes.forEach((n, i) => {
            const m = midi(n[1]);
            expect(m).toBeGreaterThanOrEqual(36);
            expect(m).toBeLessThanOrEqual(62);
            const chord = chordAt(song, Math.floor(steps(n[0])));
            if (!chord.pcs.includes(pcOf(n[1]))) {
              approaches++;
              // only the last note of a bar may be a passing/approach tone, and it leans on the next root
              expect(i, `bar ${bar} ${n[1]}`).toBe(notes.length - 1);
            }
            const prev = notes[i - 1];
            if (prev && Math.abs(m - midi(prev[1])) === 12) octaveJumps++;
          });
        }
        expect(octaveJumps).toBeGreaterThan(song.bars / 2);
        expect(approaches).toBeGreaterThan(5);
        // not a drone of whole notes: several notes in most bars
        expect([...byBar.values()].filter((v) => v.length >= 3).length).toBeGreaterThan(song.bars * 0.7);
      });

      it('has chord stabs / arpeggios that only use the notes of the chord underneath', () => {
        for (const h of stabs) {
          const chord = chordAt(song, Math.floor(steps(h[0])));
          for (const note of h[1]) expect(chord.pcs, `stab ${note} at ${h[0]} over ${chord.symbol}`).toContain(pcOf(note));
        }
        for (const h of chords) {
          const chord = chordAt(song, Math.floor(steps(h[0])));
          for (const note of h[1]) expect(chord.pcs).toContain(pcOf(note));
        }
      });

      it('has soft drums: kick on 1 and 3, claps on 2 and 4, shaker, tambourine in the choruses', () => {
        expect(drums.fromBar).toBe(0);
        expect(drums.toBar).toBe(song.bars);
        const byBar = (bar: number) => drums.hits.filter((h) => Math.floor(steps(h[0]) / 16) === bar);
        const stepsOf = (hits: typeof drums.hits, kind: DrumKind) => hits.filter((h) => h[1] === kind).map((h) => Math.round(steps(h[0])) % 16);
        for (const h of drums.hits) {
          expect(h[2]).toBeGreaterThan(0);
          expect(h[2]).toBeLessThanOrEqual(1);
          expect(Math.floor(steps(h[0]) / 16)).toBeLessThan(song.bars);
        }
        for (let bar = 0; bar < song.bars; bar++) {
          const hits = byBar(bar);
          const sec = sectionAt(song, bar);
          expect(stepsOf(hits, 'kick'), `kick bar ${bar}`).toContain(0);
          if (bar === lastBar) continue;
          expect(stepsOf(hits, 'shaker').length, `shaker bar ${bar}`).toBeGreaterThanOrEqual(8);
          const fillBar = (bar - sec.startBar + 1) % 4 === 0 || bar === sec.startBar + sec.bars - 1 || bar === lastBar - 1;
          if (!fillBar) expect(stepsOf(hits, 'kick'), `kick 3 bar ${bar}`).toContain(8);
          if (!fillBar && sec.energy >= 2) {
            expect(stepsOf(hits, 'clap'), `claps bar ${bar}`).toEqual(expect.arrayContaining([4, 12]));
          }
          if (sec.energy >= 3 && !fillBar) expect(stepsOf(hits, 'tamb').length).toBeGreaterThanOrEqual(4);
        }
        // drums get busier as the energy rises
        const perBar = (name: string) => {
          const bars = song.sections.filter((s) => s.name === name).flatMap((s) => Array.from({ length: s.bars }, (_, i) => s.startBar + i));
          return bars.reduce((n, b) => n + byBar(b).length, 0) / bars.length;
        };
        expect(perBar('chorus')).toBeGreaterThan(perBar('verse') > 0 ? perBar('verse') : 0);
        expect(perBar('chorus')).toBeGreaterThan(perBar('intro'));
      });

      it('plays a drum fill at the end of every 4- and 8-bar phrase and a crash into each chorus', () => {
        const kindsIn = (bar: number, from: number) =>
          drums.hits.filter((h) => Math.floor(steps(h[0]) / 16) === bar && Math.round(steps(h[0])) % 16 >= from && /^(tom|clap)/.test(h[1]));
        for (const sec of song.sections) {
          if (sec.name === 'outro') continue;
          for (let b = 3; b < sec.bars; b += 4) {
            expect(kindsIn(sec.startBar + b, 12).length, `fill at bar ${sec.startBar + b}`).toBeGreaterThanOrEqual(3);
          }
          const last = sec.startBar + sec.bars - 1;
          expect(kindsIn(last, 8).length, `fill at the end of ${sec.name} @${sec.startBar}`).toBeGreaterThanOrEqual(3);
        }
        for (const sec of song.sections.filter((s) => s.name === 'chorus')) {
          const crash = drums.hits.filter((h) => h[1] === 'crash' && Math.floor(steps(h[0]) / 16) === sec.startBar);
          expect(crash.length, `crash into chorus @${sec.startBar}`).toBe(1);
        }
      });

      it('ends with a fun hit: everyone plays the closing chord together on the last bar line', () => {
        const hits = drums.hits.filter((h) => Math.floor(steps(h[0]) / 16) === lastBar);
        expect(hits.map((h) => h[1]).sort()).toEqual(['clap', 'crash', 'kick', 'tomL']);
        expect(hits.every((h) => steps(h[0]) === lastBar * 16)).toBe(true);
        expect(stabs.some((h) => steps(h[0]) === lastBar * 16 && h[1].length === 3)).toBe(true);
        expect(chords.some((h) => steps(h[0]) === lastBar * 16)).toBe(true);
        expect(bass.some((h) => steps(h[0]) === lastBar * 16)).toBe(true);
        // and the build-up in the bar before
        const before = drums.hits.filter((h) => Math.floor(steps(h[0]) / 16) === lastBar - 1);
        expect(before.filter((h) => /^(tom|clap)/.test(h[1])).length).toBeGreaterThanOrEqual(6);
      });

      it('uses velocities in range', () => {
        for (const n of [...melody, ...counter, ...bass]) expect(n[3] ?? 1).toBeGreaterThan(0), expect(n[3] ?? 1).toBeLessThanOrEqual(1);
        for (const h of [...stabs, ...chords]) expect(h[3] ?? 1).toBeGreaterThan(0), expect(h[3] ?? 1).toBeLessThanOrEqual(1);
      });
    });
  }

  it('lets Csillagfény swing: off-beat 8ths sit late, the other two songs are straight', () => {
    const offbeat = (song: Song) =>
      song.tracks.drums.hits.filter((h) => h[1] === 'shaker' && Math.round(steps(h[0])) % 4 === 2).map((h) => steps(h[0]) % 4);
    expect(offbeat(getSong('csillagfeny')).every((x) => x > 2.3 && x < 2.5)).toBe(true);
    for (const id of ['ugri-bugri', 'allatkert-buli']) expect(offbeat(getSong(id)).every((x) => x === 2)).toBe(true);
  });

  it('compiles deterministic, serialisable data', () => {
    const again = buildPartySong({ id: 'x', name: 'x', icon: 'x', defaultBpm: 100, tonic: 'C', timbre: 'marimba', groove: 'bounce', sections: [{ name: 'intro', bars: 1, melody: 'C4:16', chords: 'C:16', energy: 1 }] });
    expect(again.bars).toBe(1);
    expect(JSON.parse(JSON.stringify(again))).toEqual(again);
    expect(again.tracks.melody[0]![0]).toBe('0:0:0');
  });
});
