/**
 * Tone.js setup: instruments, master bus and sound effects.
 * Music goes through `musicBus` (which freeze-dance can mute); sound effects
 * bypass it and share the master chain.
 */
import * as Tone from 'tone';
import type { Song, Note, ChordHit, Timbre, DrumKind } from './songs/types';

type Voice = Tone.PolySynth<Tone.Synth> | Tone.PolySynth<Tone.FMSynth>;

/** Transparent below 0.7, then smoothly bends towards a ceiling of 0.95 (about -0.4 dBFS). */
export function softClip(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.7) return x;
  return Math.sign(x) * (0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
}

/** The instrument groups of the party band, each with its own level control (used by the mix check). */
export type Stem = 'lead' | 'counter' | 'bass' | 'stabs' | 'pad' | 'drums';
export const STEMS: Stem[] = ['lead', 'counter', 'bass', 'stabs', 'pad', 'drums'];

/** Music level while a voice clip plays. */
export const DUCK_DB = -6;

export class AudioEngine {
  private ready = false;
  private musicBus!: Tone.Gain;
  private duckBus!: Tone.Gain;
  private sfxBus!: Tone.Gain;
  private melody!: Voice;
  private bass!: Tone.PolySynth<Tone.Synth>;
  private pad!: Tone.PolySynth<Tone.Synth>;
  private kick!: Tone.MembraneSynth;
  private hat!: Tone.NoiseSynth;
  private clap!: Tone.NoiseSynth;
  private bell!: Tone.PolySynth<Tone.FMSynth>;
  private blip!: Tone.PolySynth<Tone.Synth>;
  private boing!: Tone.Synth;
  private whistle!: Tone.Synth;
  private shiver!: Tone.NoiseSynth;
  private shiverFilter!: Tone.Filter;
  private horn!: Tone.PolySynth<Tone.Synth>;
  private chimeSynth!: Tone.PolySynth<Tone.Synth>;
  private parts: Tone.Part<unknown>[] = [];
  // the party band (bright lead, glockenspiel, bouncy bass, plucked stabs, soft kit); the calm yoga loop
  // keeps using the instruments above
  private partyBus!: Tone.Gain;
  private stems!: Record<Stem, Tone.Gain>;
  private lead!: Voice;
  private glock!: Tone.PolySynth<Tone.FMSynth>;
  private bounce!: Tone.PolySynth<Tone.Synth>;
  private pluck!: Tone.PolySynth<Tone.Synth>;
  private partyPad!: Tone.PolySynth<Tone.Synth>;
  private drumKick!: Tone.MembraneSynth;
  private tom!: Tone.MembraneSynth;
  private snap!: Tone.NoiseSynth;
  private shaker!: Tone.NoiseSynth;
  private tamb!: Tone.NoiseSynth;
  private crash!: Tone.NoiseSynth;
  private song: Song | null = null;
  // "new card" chime
  private mallet!: Tone.PolySynth<Tone.FMSynth>;
  private sparkleBell!: Tone.PolySynth<Tone.FMSynth>;
  private swoosh!: Tone.NoiseSynth;
  private swooshFilter!: Tone.Filter;

  /** Must be called from a user gesture (the Play button). */
  async init(): Promise<void> {
    await Tone.start();
    if (this.ready) return;
    // limiter, then a safety soft-clip so even a limiter overshoot can never reach full scale
    const clip = new Tone.WaveShaper(softClip, 2048).toDestination();
    clip.oversample = '2x';
    const limiter = new Tone.Limiter(-3).connect(clip);
    const reverb = new Tone.Reverb({ decay: 1.8, preDelay: 0.01, wet: 0.16 });
    await reverb.ready;
    reverb.connect(limiter);
    // musicBus (freeze mute) -> duckBus (lowered while a voice clip plays) -> reverb/dry
    this.duckBus = new Tone.Gain(1).connect(reverb);
    this.sfxBus = new Tone.Gain(0.9).connect(reverb);
    const dry = new Tone.Gain(1).connect(limiter);
    this.duckBus.connect(dry);
    this.musicBus = new Tone.Gain(1).connect(this.duckBus);
    this.sfxBus.connect(dry);

    this.melody = this.makeMelody('marimba');
    this.bass = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.25 },
      volume: -9,
    }).connect(this.musicBus);
    this.pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.08, decay: 0.3, sustain: 0.6, release: 0.7 },
      volume: -22,
    }).connect(this.musicBus);
    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.03,
      octaves: 4,
      envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.1 },
      volume: -12,
    }).connect(this.musicBus);
    const hatFilter = new Tone.Filter(7000, 'highpass').connect(this.musicBus);
    this.hat = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.01 },
      volume: -28,
    }).connect(hatFilter);
    const clapFilter = new Tone.Filter(1600, 'bandpass').connect(this.musicBus);
    this.clap = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.05 },
      volume: -22,
    }).connect(clapFilter);

    // sound effects
    this.bell = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 6,
      envelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.4 },
      modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.2 },
      volume: -14,
    }).connect(this.sfxBus);
    this.blip = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.12, sustain: 0, release: 0.1 },
      volume: -8,
    }).connect(this.sfxBus);
    this.boing = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.005, decay: 0.3, sustain: 0, release: 0.1 },
      volume: -6,
    }).connect(this.sfxBus);
    this.whistle = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.6, release: 0.1 },
      volume: -8,
    }).connect(this.sfxBus);
    this.horn = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.02, decay: 0.2, sustain: 0.5, release: 0.6 },
      volume: -10,
    }).connect(this.sfxBus);
    // soft, long, pure chimes for the yoga mode
    this.chimeSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.008, decay: 1.4, sustain: 0, release: 1.8 },
      volume: -17,
    }).connect(this.sfxBus);
    this.shiverFilter = new Tone.Filter(6000, 'lowpass').connect(this.sfxBus);
    const trem = new Tone.Tremolo(16, 0.9).start().connect(this.shiverFilter);
    this.shiver = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.02, decay: 0.9, sustain: 0, release: 0.2 },
      volume: -16,
    }).connect(trem);
    this.initPartyBand();
    this.initCardChime();
    this.ready = true;
  }

  private makeMelody(timbre: Timbre): Voice {
    const presets = {
      marimba: { harmonicity: 3.5, modulationIndex: 2.2, decay: 0.35, sustain: 0.05, volume: -9 },
      musicbox: { harmonicity: 5.01, modulationIndex: 1.4, decay: 0.7, sustain: 0.02, volume: -10 },
      brass: { harmonicity: 1, modulationIndex: 1.6, decay: 0.25, sustain: 0.35, volume: -11 },
    }[timbre];
    return new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: presets.harmonicity,
      modulationIndex: presets.modulationIndex,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.006, decay: presets.decay, sustain: presets.sustain, release: 0.5 },
      modulationEnvelope: { attack: 0.004, decay: 0.25, sustain: 0.1, release: 0.3 },
      volume: presets.volume,
    }).connect(this.musicBus);
  }

  /** The party lead: the same family of sounds, but brighter and snappier (and rounded off by a low-pass). */
  private makePartyLead(timbre: Timbre): Voice {
    const presets = {
      marimba: { harmonicity: 3.5, modulationIndex: 2.7, decay: 0.4, sustain: 0.05, volume: -7 },
      musicbox: { harmonicity: 5.01, modulationIndex: 1.9, decay: 0.8, sustain: 0.02, volume: -9 },
      brass: { harmonicity: 1, modulationIndex: 2.1, decay: 0.26, sustain: 0.35, volume: -10 },
    }[timbre];
    const soften = new Tone.Filter(5200, 'lowpass').connect(this.stems.lead);
    return new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: presets.harmonicity,
      modulationIndex: presets.modulationIndex,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.005, decay: presets.decay, sustain: presets.sustain, release: 0.45 },
      modulationEnvelope: { attack: 0.003, decay: 0.22, sustain: 0.1, release: 0.3 },
      volume: presets.volume,
    }).connect(soften);
  }

  /** Instruments of the party band: every group has its own stem gain, all go through one gentle compressor. */
  private initPartyBand(): void {
    // gentle glue compression, then a limiter, so the band's peaks stay well below the master limiter
    const ceiling = new Tone.Limiter(-6).connect(this.musicBus);
    const glue = new Tone.Compressor({ threshold: -18, ratio: 3.5, attack: 0.006, release: 0.15 }).connect(ceiling);
    this.partyBus = new Tone.Gain(0.85).connect(glue);
    const stem = (): Tone.Gain => new Tone.Gain(1).connect(this.partyBus);
    this.stems = { lead: stem(), counter: stem(), bass: stem(), stabs: stem(), pad: stem(), drums: stem() };

    this.glock = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 5.07,
      modulationIndex: 1.1,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.85, sustain: 0, release: 0.5 },
      modulationEnvelope: { attack: 0.002, decay: 0.35, sustain: 0, release: 0.2 },
      volume: -11,
    }).connect(new Tone.Filter(6500, 'lowpass').connect(this.stems.counter));
    this.bounce = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.004, decay: 0.24, sustain: 0.18, release: 0.12 },
      volume: -16,
    }).connect(new Tone.Filter(1100, 'lowpass').connect(this.stems.bass));
    this.pluck = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.06 },
      volume: -15,
    }).connect(new Tone.Filter(4200, 'lowpass').connect(this.stems.stabs));
    this.partyPad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.1, decay: 0.3, sustain: 0.6, release: 0.7 },
      volume: -23,
    }).connect(this.stems.pad);

    // the soft kit
    this.drumKick = new Tone.MembraneSynth({
      pitchDecay: 0.028,
      octaves: 5,
      envelope: { attack: 0.001, decay: 0.24, sustain: 0, release: 0.1 },
      volume: -14,
    }).connect(new Tone.Filter(700, 'lowpass').connect(this.stems.drums));
    this.tom = new Tone.MembraneSynth({
      pitchDecay: 0.05,
      octaves: 2.2,
      envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.1 },
      volume: -15,
    }).connect(new Tone.Filter(900, 'lowpass').connect(this.stems.drums));
    this.snap = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.03 },
      volume: -20,
    }).connect(new Tone.Filter(1700, 'bandpass').connect(this.stems.drums));
    this.shaker = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.006, decay: 0.05, sustain: 0, release: 0.02 },
      volume: -27,
    }).connect(new Tone.Filter(6500, 'bandpass').connect(this.stems.drums));
    this.tamb = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.002, decay: 0.1, sustain: 0, release: 0.04 },
      volume: -29,
    }).connect(new Tone.Filter(8000, 'bandpass', -12).connect(this.stems.drums));
    this.crash = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.003, decay: 1.0, sustain: 0, release: 0.4 },
      volume: -30,
    }).connect(new Tone.Filter(2500, 'highpass').connect(new Tone.Filter(9000, 'lowpass').connect(this.stems.drums)));
  }

  /** The cheerful "new card!" chime: a little swoosh, then a bright rising marimba triad with a glockenspiel sparkle. */
  private initCardChime(): void {
    this.mallet = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 3,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.42, sustain: 0, release: 0.3 },
      modulationEnvelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.2 },
      volume: 0.5,
    }).connect(this.sfxBus);
    this.sparkleBell = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 5.07,
      modulationIndex: 1.4,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.9, sustain: 0, release: 0.5 },
      modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.2 },
      volume: -7,
    }).connect(this.sfxBus);
    this.swooshFilter = new Tone.Filter({ frequency: 500, type: 'bandpass', Q: 1.3 }).connect(this.sfxBus);
    this.swoosh = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.025, decay: 0.15, sustain: 0, release: 0.05 },
      volume: -16,
    }).connect(this.swooshFilter);
  }

  /** Pitch class of the key at `time` (follows the lifted last chorus). */
  private tonicAt(time: number): number {
    const song = this.song;
    if (!song) return 0;
    const t = Tone.getTransport();
    const bar = Math.floor(t.getTicksAtTime(time) / (t.PPQ * 4));
    const sec = song.sections.find((x) => bar >= x.startBar && bar < x.startBar + x.bars) ?? song.sections[song.sections.length - 1];
    return sec ? sec.tonicPc : 0;
  }

  /* ---------------- music ---------------- */

  /** Schedule every track of a song on the Transport. */
  scheduleSong(song: Song, opts: { loop?: boolean; levelDb?: number } = {}): void {
    this.clearSong();
    this.song = song;
    if (song.profile === 'party') this.schedulePartySong(song);
    else this.scheduleCalmSong(song, opts);
  }

  private part<V extends object>(events: ({ time: string } & V)[], cb: (time: number, v: { time: string } & V) => void): Tone.Part<unknown> {
    return new Tone.Part<{ time: string } & V>((time, v) => cb(time, v as { time: string } & V), events).start(0) as unknown as Tone.Part<unknown>;
  }

  /** The original soft arrangement (pad, simple bass): the yoga loop. */
  private scheduleCalmSong(song: Song, opts: { loop?: boolean; levelDb?: number }): void {
    this.melody.dispose();
    this.melody = this.makeMelody(song.timbre);
    const level = opts.levelDb ?? 0;
    this.melody.volume.value += level;
    this.bass.volume.value = -9 + level;
    this.pad.volume.value = -22 + level;
    const { melody, bass, chords, drums } = song.tracks;
    const asNotes = (notes: Note[]) => notes.map(([time, note, dur]) => ({ time, note, dur }));
    const asChords = (hits: ChordHit[]) => hits.map(([time, notes, dur]) => ({ time, notes, dur }));

    this.parts.push(
      this.part<{ note: string; dur: string }>(asNotes(melody), (time, v) => this.melody.triggerAttackRelease(v.note, v.dur, time)),
      this.part<{ note: string; dur: string }>(asNotes(bass), (time, v) => this.bass.triggerAttackRelease(v.note, v.dur, time)),
      this.part<{ notes: string[]; dur: string }>(asChords(chords), (time, v) => this.pad.triggerAttackRelease(v.notes, v.dur, time)),
      this.part<{ kind: DrumKind }>(
        drums.hits.map(([time, kind]) => ({ time, kind })),
        (time, v) => {
          if (v.kind === 'kick') this.kick.triggerAttackRelease('C1', '8n', time);
          else if (v.kind === 'hat') this.hat.triggerAttackRelease('32n', time);
          else if (v.kind === 'clap') this.clap.triggerAttackRelease('16n', time);
        },
      ),
    );
    if (opts.loop) this.loopParts(song.bars);
  }

  /** The party band: bright lead + glockenspiel, bouncy bass, plucked stabs, soft pad and kit. */
  private schedulePartySong(song: Song): void {
    this.lead?.dispose();
    this.lead = this.makePartyLead(song.timbre);
    const { melody, counter, bass, chords, stabs, drums } = song.tracks;
    const asNotes = (notes: Note[]) => notes.map(([time, note, dur, vel]) => ({ time, note, dur, vel: vel ?? 1 }));
    const asChords = (hits: ChordHit[]) => hits.map(([time, notes, dur, vel]) => ({ time, notes, dur, vel: vel ?? 1 }));
    type N = { note: string; dur: string; vel: number };
    type C = { notes: string[]; dur: string; vel: number };
    this.parts.push(
      this.part<N>(asNotes(melody), (time, v) => this.lead.triggerAttackRelease(v.note, v.dur, time, v.vel)),
      this.part<N>(asNotes(counter), (time, v) => this.glock.triggerAttackRelease(v.note, v.dur, time, v.vel)),
      this.part<N>(asNotes(bass), (time, v) => this.bounce.triggerAttackRelease(v.note, v.dur, time, v.vel)),
      this.part<C>(asChords(chords), (time, v) => this.partyPad.triggerAttackRelease(v.notes, v.dur, time, v.vel)),
      // chord stabs are strummed a few milliseconds apart, like a ukulele
      this.part<C>(asChords(stabs), (time, v) => v.notes.forEach((n, i) => this.pluck.triggerAttackRelease(n, v.dur, time + i * 0.011, v.vel))),
      this.part<{ kind: DrumKind; vel: number }>(
        drums.hits.map(([time, kind, vel]) => ({ time, kind, vel })),
        (time, v) => this.drum(v.kind, time, v.vel),
      ),
    );
  }

  /** One hit of the soft kit; kick and toms are tuned to the key of the moment. */
  private drum(kind: DrumKind, time: number, vel: number): void {
    const tonic = 36 + this.tonicAt(time); // C2..B2
    const hz = (midi: number) => Tone.Frequency(midi, 'midi').toFrequency();
    switch (kind) {
      case 'kick':
        this.drumKick.triggerAttackRelease(hz(tonic), '8n', time, vel);
        break;
      case 'tomH':
        this.tom.triggerAttackRelease(hz(tonic + 19), '8n', time, vel);
        break;
      case 'tomM':
        this.tom.triggerAttackRelease(hz(tonic + 12), '8n', time, vel);
        break;
      case 'tomL':
        this.tom.triggerAttackRelease(hz(tonic + 7), '8n', time, vel);
        break;
      case 'clap':
        // a quick double burst
        this.snap.triggerAttackRelease(0.05, time, vel);
        this.snap.triggerAttackRelease(0.09, time + 0.014, vel * 0.8);
        break;
      case 'shaker':
        this.shaker.triggerAttackRelease(0.05, time, vel);
        break;
      case 'tamb':
        this.tamb.triggerAttackRelease(0.08, time, vel);
        this.tamb.triggerAttackRelease(0.05, time + 0.03, vel * 0.6);
        break;
      case 'crash':
        this.crash.triggerAttackRelease(1.2, time, vel);
        break;
      case 'hat':
        this.hat.triggerAttackRelease('32n', time, vel);
        break;
    }
  }

  /** Solo some instrument groups of the party band (mix check); `null` brings everything back. */
  soloStems(names: Stem[] | null): void {
    for (const k of STEMS) this.stems[k].gain.value = names === null || names.includes(k) ? 1 : 0;
  }

  /** Repeat every scheduled part forever (the yoga loop), `bars` bars long. */
  private loopParts(bars: number): void {
    for (const p of this.parts) {
      p.loop = true;
      p.loopEnd = `${bars}m`;
    }
  }

  clearSong(): void {
    for (const p of this.parts) p.dispose();
    this.parts = [];
  }

  /** Silence everything immediately (used on end/pause/freeze). */
  releaseAll(time?: number): void {
    const t = time ?? Tone.now();
    for (const v of [this.melody, this.bass, this.pad, this.lead, this.glock, this.bounce, this.pluck, this.partyPad]) v?.releaseAll(t);
  }

  /** Mute/unmute the music bus (freeze dance). Effects stay audible. */
  muteMusic(muted: boolean, time: number = Tone.now()): void {
    const g = this.musicBus.gain;
    g.cancelScheduledValues(time);
    g.setValueAtTime(g.value, time);
    g.linearRampToValueAtTime(muted ? 0 : 1, time + (muted ? 0.03 : 0.12));
  }

  /** Lower the music by `DUCK_DB` while a voice clip plays (independent of freeze muting). */
  duckMusic(ducked: boolean): void {
    if (!this.duckBus) return;
    const g = this.duckBus.gain;
    const now = Tone.now();
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(ducked ? Tone.dbToGain(DUCK_DB) : 1, now + (ducked ? 0.08 : 0.3));
  }

  /* ---------------- sound effects ---------------- */

  /** Card appears: a soft bubbly "pop". */
  pop(time: number = Tone.now()): void {
    this.blip.triggerAttackRelease('G4', '16n', time, 0.8);
    this.blip.triggerAttackRelease('D5', '16n', time + 0.07, 0.8);
  }

  /**
   * A new card appears (later cards are not announced by voice): a short swoosh, then a bright rising
   * "ta-da-ding" on the marimba (the major triad of the current key) with a glockenspiel sparkle on top.
   * Distinct from the pop / tick / boing.
   */
  newCard(time: number = Tone.now()): void {
    const pcNow = this.tonicAt(time);
    const root = 72 + pcNow > 77 ? 60 + pcNow : 72 + pcNow;
    const f = (m: number) => Tone.Frequency(m, 'midi').toFrequency();
    this.swooshFilter.frequency.cancelScheduledValues(time);
    this.swooshFilter.frequency.setValueAtTime(500, time);
    this.swooshFilter.frequency.exponentialRampToValueAtTime(3600, time + 0.15);
    this.swoosh.triggerAttackRelease(0.17, time, 0.9);
    this.mallet.triggerAttackRelease(f(root + 4), '16n', time + 0.1, 0.8);
    this.mallet.triggerAttackRelease(f(root + 7), '16n', time + 0.19, 0.85);
    this.mallet.triggerAttackRelease(f(root + 12), '4n', time + 0.28, 1);
    this.sparkleBell.triggerAttackRelease(f(root + 24), '8n', time + 0.28, 0.8);
    this.sparkleBell.triggerAttackRelease(f(root + 28), '8n', time + 0.37, 0.6);
  }

  /** Count-in tick. */
  tick(time: number = Tone.now()): void {
    this.blip.triggerAttackRelease('A5', '32n', time, 0.35);
  }

  /** Big jump moment: boing then a little ta-da. */
  boingTaDa(time: number = Tone.now()): void {
    this.boing.triggerAttack(180, time);
    this.boing.frequency.setValueAtTime(180, time);
    this.boing.frequency.exponentialRampToValueAtTime(620, time + 0.16);
    this.boing.triggerRelease(time + 0.2);
    this.horn.triggerAttackRelease(['C5', 'E5', 'G5'], '8n', time + 0.18, 0.7);
    this.horn.triggerAttackRelease(['E5', 'G5', 'C6'], '4n', time + 0.34, 0.8);
    this.sparkle(time + 0.2);
  }

  sparkle(time: number = Tone.now()): void {
    const notes = ['C6', 'E6', 'G6', 'B6', 'C7'];
    notes.forEach((n, i) => this.bell.triggerAttackRelease(n, '16n', time + i * 0.05, 0.5));
  }

  private lastCheer = -1;

  /** Parent cheer: a rising "ju-hú!" whistle plus sparkles. */
  cheer(time: number = Tone.now()): void {
    // the whistle is monophonic: a second cheer in the same instant (click + Space) would throw
    if (time < this.lastCheer + 0.1) return;
    this.lastCheer = time;
    this.whistle.triggerAttack(520, time);
    this.whistle.frequency.setValueAtTime(520, time);
    this.whistle.frequency.exponentialRampToValueAtTime(880, time + 0.12);
    this.whistle.frequency.setValueAtTime(700, time + 0.16);
    this.whistle.frequency.exponentialRampToValueAtTime(1320, time + 0.36);
    this.whistle.triggerRelease(time + 0.4);
    this.sparkle(time + 0.3);
  }

  /** Freeze: icy "brrr" swoosh and a falling chime. */
  freezeBrr(time: number = Tone.now()): void {
    this.shiverFilter.frequency.cancelScheduledValues(time);
    this.shiverFilter.frequency.setValueAtTime(7000, time);
    this.shiverFilter.frequency.exponentialRampToValueAtTime(500, time + 1);
    this.shiver.triggerAttackRelease(1, time);
    ['E6', 'B5', 'G5'].forEach((n, i) => this.bell.triggerAttackRelease(n, '8n', time + i * 0.09, 0.6));
  }

  /** Thaw: bouncy upward chime. */
  thaw(time: number = Tone.now()): void {
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => this.blip.triggerAttackRelease(n, '16n', time + i * 0.07, 0.8));
    this.sparkle(time + 0.28);
  }

  /** Yoga: a pose begins, two soft rising chime notes. */
  chimeStart(time: number = Tone.now()): void {
    this.chimeSynth.triggerAttackRelease('G5', '2n', time, 0.55);
    this.chimeSynth.triggerAttackRelease('D6', '2n', time + 0.28, 0.45);
  }

  /** Yoga: a pose is done, a gentle falling chime. */
  chimeEnd(time: number = Tone.now()): void {
    this.chimeSynth.triggerAttackRelease('A5', '2n', time, 0.45);
    this.chimeSynth.triggerAttackRelease('F5', '1n', time + 0.34, 0.4);
  }

  /** Yoga cheer: a very soft little sparkle (never loud). */
  softSparkle(time: number = Tone.now()): void {
    if (time < this.lastCheer + 0.15) return;
    this.lastCheer = time;
    ['C6', 'E6', 'G6'].forEach((n, i) => this.chimeSynth.triggerAttackRelease(n, '8n', time + i * 0.09, 0.3));
  }

  /** Yoga ending: the loop fades away while a few bell notes ring out. */
  yogaOutro(time: number = Tone.now()): void {
    const g = this.musicBus.gain;
    g.cancelScheduledValues(time);
    g.setValueAtTime(g.value, time);
    g.linearRampToValueAtTime(0, time + 6);
    [
      ['F5', 0.3, 0.4],
      ['A5', 1.9, 0.34],
      ['C6', 3.5, 0.3],
      ['F6', 5.3, 0.24],
    ].forEach(([n, at, vel]) => this.chimeSynth.triggerAttackRelease(n as string, '1n', time + (at as number), vel as number));
  }

  /** End-of-song fanfare (scheduled from "now", independent of the Transport). */
  fanfare(time: number = Tone.now()): void {
    const hit = (notes: string[], at: number, dur: string) => this.horn.triggerAttackRelease(notes, dur, time + at, 0.85);
    hit(['G4', 'C5', 'E5'], 0, '8n');
    hit(['G4', 'C5', 'E5'], 0.2, '8n');
    hit(['G4', 'C5', 'E5'], 0.4, '8n');
    hit(['A4', 'D5', 'F5'], 0.6, '4n');
    hit(['G4', 'B4', 'D5'], 0.95, '8n');
    hit(['C5', 'E5', 'G5', 'C6'], 1.15, '2n');
    for (let i = 0; i < 8; i++) this.bell.triggerAttackRelease(['C6', 'E6', 'G6', 'C7'][i % 4] as string, '16n', time + 1.2 + i * 0.09, 0.5);
  }
}

export const engine = new AudioEngine();
