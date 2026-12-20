/**
 * Spoken Hungarian prompts. Pre-rendered Piper clips (public/voice/<key>.mp3,
 * see scripts/gen-voice.mjs) are played through HTMLAudioElement, which also
 * works from file://. A phrase without a clip falls back to speechSynthesis
 * (only with a Hungarian system voice), else stays silent. Failure is silent:
 * the visuals carry the game.
 */
import { CLIPS } from './voice/manifest';

export interface VoiceLike {
  lang: string;
  name: string;
}

const PREFERRED = ['mariska', 'tünde', 'tunde'];

/** Higher is better: Premium/Enhanced builds beat compact ones; Mariska/Tünde beat other names. */
function voiceScore(v: VoiceLike): number {
  const n = v.name.toLowerCase();
  let score = 0;
  if (n.includes('premium')) score += 20;
  else if (n.includes('enhanced')) score += 10;
  if (PREFERRED.some((p) => n.includes(p))) score += 5;
  return score;
}

/**
 * Pick the best Hungarian voice (lang "hu*"), or null when none is installed.
 * Never returns a non-Hungarian voice: an English voice mangles the prompts.
 * Premium > Enhanced > compact, then Mariska/Tünde by name, then list order.
 */
export function pickVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  let best: T | null = null;
  let bestScore = -1;
  for (const v of voices) {
    if (!/^hu([-_]|$)/i.test(v.lang)) continue;
    const sc = voiceScore(v);
    if (sc > bestScore) {
      best = v;
      bestScore = sc;
    }
  }
  return best;
}

export const SPEECH_RATE = 0.9;
export const SPEECH_PITCH = 1.15;

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

let voice: SpeechSynthesisVoice | null = null;
let enabled = true;

const listeners = new Set<() => void>();

function refreshVoice(): void {
  const s = synth();
  if (s) voice = pickVoice(s.getVoices());
  listeners.forEach((cb) => cb());
}

export function initSpeech(): void {
  const s = synth();
  if (!s) return;
  refreshVoice();
  s.addEventListener?.('voiceschanged', refreshVoice);
}

/** True when a Hungarian voice is currently available (voices load async). */
export function hasHungarianVoice(): boolean {
  const s = synth();
  if (s) voice = pickVoice(s.getVoices());
  return voice !== null;
}

/** Subscribe to voice list changes; returns an unsubscribe function. */
export function onVoicesChanged(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setVoiceEnabled(on: boolean): void {
  enabled = on;
  if (!on) cancelSpeech();
}

/* ---------------- pre-rendered clips ---------------- */

const clipCache = new Map<string, HTMLAudioElement>();
let current: HTMLAudioElement | null = null;
let duckHandler: ((ducked: boolean) => void) | null = null;

/** Register a callback that lowers/restores the music while a clip plays. */
export function setDuckHandler(fn: ((ducked: boolean) => void) | null): void {
  duckHandler = fn;
}

function duck(on: boolean): void {
  try {
    duckHandler?.(on);
  } catch {
    /* ignore */
  }
}

export function hasClip(text: string): boolean {
  return Object.prototype.hasOwnProperty.call(CLIPS, text);
}

function clipFor(text: string): HTMLAudioElement | null {
  if (!hasClip(text) || typeof Audio === 'undefined') return null;
  const key = CLIPS[text]!;
  let a = clipCache.get(key);
  if (!a) {
    a = new Audio();
    a.preload = 'auto';
    a.src = `voice/${key}.mp3`; // relative: resolves next to index.html, also on file://
    clipCache.set(key, a);
  }
  return a;
}

/** Real duration (seconds) of the clip for `text` once its metadata is loaded, else null. */
export function clipDuration(text: string): number | null {
  const d = clipFor(text)?.duration;
  return d !== undefined && Number.isFinite(d) && d > 0 ? d : null;
}

/** True while a clip (or the speech-synthesis fallback) is still talking. */
export function isSpeaking(): boolean {
  if (current && !current.paused && !current.ended) return true;
  try {
    return synth()?.speaking ?? false;
  } catch {
    return false;
  }
}

/** Start loading every clip (they are small). Call from the Play press. */
export function preloadClips(): void {
  for (const text of Object.keys(CLIPS)) clipFor(text)?.load();
}

function stopClip(): void {
  const a = current;
  current = null;
  if (a) {
    a.onended = a.onerror = null;
    try {
      a.pause();
      a.currentTime = 0;
    } catch {
      /* ignore */
    }
    duck(false);
  }
}

/** Speak a phrase, replacing whatever is being said. */
export function speak(text: string): void {
  if (!enabled) return;
  stopClip();
  const clip = clipFor(text);
  if (clip) {
    try {
      cancelSynth();
      clip.currentTime = 0;
      current = clip;
      const done = () => {
        if (current === clip) {
          current = null;
          duck(false);
        }
      };
      clip.onended = done;
      clip.onerror = done;
      duck(true);
      const p = clip.play();
      if (p) p.catch(done);
    } catch {
      stopClip();
    }
    return;
  }
  const s = synth();
  if (!s || !voice) return; // no Hungarian voice: stay silent rather than mispronounce
  try {
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'hu-HU';
    u.rate = SPEECH_RATE;
    u.pitch = SPEECH_PITCH;
    u.voice = voice;
    s.speak(u);
  } catch {
    /* ignore */
  }
}

function cancelSynth(): void {
  try {
    synth()?.cancel();
  } catch {
    /* ignore */
  }
}

export function cancelSpeech(): void {
  stopClip();
  try {
    synth()?.cancel();
  } catch {
    /* ignore */
  }
}
