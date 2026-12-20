/**
 * Offline mix check (run by scripts/mixcheck.mjs in headless Chrome): renders a song (or the "new card"
 * chime) with Tone.Offline through the real engine and reports peak / RMS levels and brightness.
 */
import * as Tone from 'tone';
import { AudioEngine } from '../src/audio/engine';
import { SONGS } from '../src/audio/songs/index';

type Stem = 'lead' | 'counter' | 'bass' | 'stabs' | 'pad' | 'drums';

const db = (x: number) => (x > 1e-9 ? 20 * Math.log10(x) : -180);

/** In-place radix-2 FFT magnitude spectrum of a real frame (Hann windowed). */
function spectrum(frame: Float32Array): Float32Array {
  const n = frame.length;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  for (let i = 0; i < n; i++) re[i] = frame[i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci;
        const ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr;
        im[b] = im[a]! - ti;
        re[a] = re[a]! + tr;
        im[a] = im[a]! + ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
  const mag = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i]!, im[i]!);
  return mag;
}

interface Stats {
  peakDb: number;
  rmsDb: number;
  /** Loudest 1-second window (RMS, dBFS). */
  loud1sDb: number;
  /** Median 400 ms window (RMS, dBFS): the "typical" level. */
  medianDb: number;
  /** Share of energy above 2 / 4 / 8 kHz (%) and the spectral centroid (Hz). */
  above2k: number;
  centroid: number;
  above4k: number;
  above8k: number;
  seconds: number;
}

function analyse(buf: AudioBuffer, from = 0, to = buf.duration): Stats {
  const sr = buf.sampleRate;
  const a = Math.floor(from * sr);
  const b = Math.min(buf.length, Math.floor(to * sr));
  const ch = [buf.getChannelData(0), buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)];
  let peak = 0;
  let sum = 0;
  const mono = new Float32Array(b - a);
  for (let i = a; i < b; i++) {
    const l = ch[0]![i]!;
    const r = ch[1]![i]!;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    sum += (l * l + r * r) / 2;
    mono[i - a] = (l + r) / 2;
  }
  const win = (sec: number) => {
    const w = Math.floor(sec * sr);
    const out: number[] = [];
    for (let s = 0; s + w <= mono.length; s += Math.floor(w / 2)) {
      let e = 0;
      for (let i = s; i < s + w; i++) e += mono[i]! * mono[i]!;
      out.push(Math.sqrt(e / w));
    }
    return out;
  };
  const w1 = win(1);
  const w4 = win(0.4).sort((x, y) => x - y);
  let tot = 0;
  let hi2 = 0;
  let hi4 = 0;
  let hi8 = 0;
  let cen = 0;
  const N = 4096;
  for (let s = 0; s + N <= mono.length; s += N * 4) {
    const mag = spectrum(mono.subarray(s, s + N));
    for (let k = 1; k < mag.length; k++) {
      const e = mag[k]! * mag[k]!;
      const f = (k * sr) / N;
      tot += e;
      cen += e * f;
      if (f > 2000) hi2 += e;
      if (f > 4000) hi4 += e;
      if (f > 8000) hi8 += e;
    }
  }
  return {
    peakDb: db(peak),
    rmsDb: db(Math.sqrt(sum / Math.max(1, b - a))),
    loud1sDb: db(Math.max(0, ...w1)),
    medianDb: db(w4[Math.floor(w4.length / 2)] ?? 0),
    above2k: tot > 0 ? (100 * hi2) / tot : 0,
    centroid: tot > 0 ? cen / tot : 0,
    above4k: tot > 0 ? (100 * hi4) / tot : 0,
    above8k: tot > 0 ? (100 * hi8) / tot : 0,
    seconds: (b - a) / sr,
  };
}

interface RenderOpts {
  songId: string;
  /** Default: the song's default tempo. */
  bpm?: number;
  stems?: Stem[];
  /** Seconds at which a "new card" chime is played. */
  chimes?: number[];
  /** Render only this many seconds (default: the whole song + tail). */
  seconds?: number;
}

async function render(o: RenderOpts): Promise<AudioBuffer> {
  const song = SONGS.find((s) => s.id === o.songId)!;
  const bpm = o.bpm ?? song.defaultBpm;
  const seconds = o.seconds ?? (song.bars * 4 * 60) / bpm + 2.5;
  const buf = await Tone.Offline(async () => {
    const e = new AudioEngine();
    await e.init();
    const solo = (e as unknown as { soloStems?: (s: Stem[] | null) => void }).soloStems;
    if (o.stems && solo) solo.call(e, o.stems);
    e.scheduleSong(song);
    const t = Tone.getTransport();
    t.bpm.value = bpm;
    t.timeSignature = 4;
    t.start(0);
    for (const at of o.chimes ?? []) t.schedule((time) => e.newCard(time), at);
  }, seconds, 2, 44100);
  return buf.get() as AudioBuffer;
}

(window as unknown as Record<string, unknown>).mix = {
  songs: SONGS.map((s) => ({ id: s.id, bpm: s.defaultBpm, bars: s.bars })),
  async stats(o: RenderOpts & { from?: number; to?: number }): Promise<Stats> {
    return analyse(await render(o), o.from, o.to);
  },
  /** Chime level against the music in the same window. */
  async chime(songId: string, at: number): Promise<Record<string, number>> {
    const music = await render({ songId, seconds: at + 2 });
    const both = await render({ songId, seconds: at + 2, chimes: [at] });
    const win = (b: AudioBuffer) => analyse(b, at, at + 0.9);
    const m = win(music);
    const c = win(both);
    // the chime alone: the difference of the two renders
    const diff = new AudioBuffer({ length: both.length, numberOfChannels: 2, sampleRate: both.sampleRate });
    for (let k = 0; k < 2; k++) {
      const x = both.getChannelData(k);
      const y = music.getChannelData(k);
      const d = diff.getChannelData(k);
      for (let i = 0; i < x.length; i++) d[i] = x[i]! - y[i]!;
    }
    const alone = analyse(diff, at, at + 0.9);
    return { musicRmsDb: m.rmsDb, withChimeRmsDb: c.rmsDb, chimeRmsDb: alone.rmsDb, chimePeakDb: alone.peakDb, musicPeakDb: m.peakDb, withChimePeakDb: c.peakDb, chimeAbove4k: alone.above4k };
  },
  /** A sound effect alone (pop, tick, boingTaDa, newCard, cheer, ...): level over its first 1.2 s. */
  async sfx(name: string): Promise<Stats> {
    const buf = await Tone.Offline(async () => {
      const e = new AudioEngine();
      await e.init();
      (e as unknown as Record<string, (t: number) => void>)[name]!.call(e, 0.05);
    }, 1.6, 2, 44100);
    return analyse(buf.get() as AudioBuffer, 0, 1.2);
  },
  /** Raw 16-bit mono WAV bytes (base64) of a render, for listening / spectrogram checks outside. */
  async wav(o: RenderOpts): Promise<string> {
    const b = await render(o);
    const n = b.length;
    const out = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (off: number, s: string) => [...s].forEach((ch, i) => out.setUint8(off + i, ch.charCodeAt(0)));
    w(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
    out.setUint32(24, b.sampleRate, true); out.setUint32(28, b.sampleRate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 4, true);
    const l = b.getChannelData(0);
    const r = b.getChannelData(1);
    for (let i = 0; i < n; i++) {
      out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i]!)) * 32767, true);
      out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i]!)) * 32767, true);
    }
    let bin = '';
    const bytes = new Uint8Array(out.buffer);
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  },
};
