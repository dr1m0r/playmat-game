/**
 * A play session: schedules the song, the cues (or freezes) on the Tone.js
 * Transport and reports visual events to the UI through `SessionHost`.
 * Everything is positioned in Transport ticks, so it stays on the beat at any tempo.
 */
import * as Tone from 'tone';
import { engine } from '../audio/engine';
import type { Song } from '../audio/songs/types';
import { CueDeck, Deck, cueAnnouncement, danceDeck, statueDeck, targetPool, type CueSpec, type Rng } from './cues';
import type { DanceMoveId } from '../data/dance';
import { BREATH_CUES, getStory, type YogaStep, type BreathCount } from '../data/yoga';
import { YOGA_OUTRO_BEATS, leadBeats, orderYogaSteps, planYogaStep, shouldSpeakBreathCue, stepBreaths } from './yoga';
import { BEATS_PER_BAR, DANCE_PREVIEW_BEATS, FIRST_CUE_BEAT, OUTRO_BARS, barsToSeconds, beatsToTicks, cueEvents, nextCueFits, planFreezes, type CueEvent } from './timeline';
import type { StatueId } from '../data/statues';
import { cuePrompt, danceLine, freezeOnPrompt, speech, type Target } from '../i18n/hu';
import { cancelSpeech, clipDuration, isSpeaking, speak } from '../speech';
import { BPM_MAX, SPACING_ORDER, type Settings, type Spacing } from '../state/settings';

export interface CueView {
  index: number;
  spec: CueSpec;
  /** Number of count-in dots that will follow. */
  dots: number;
}

/** A yoga pose begins (the girl glides into it, the voice tells the line). */
export interface YogaPoseInfo {
  index: number;
  count: number;
  step: YogaStep;
  breaths: number;
  /** Beats before the first inhale. */
  lead: number;
  /** Seconds per beat right now. */
  spb: number;
}

export interface SessionHost {
  onBeat(beat: number, beatSeconds: number): void;
  onCue(cue: CueView): void;
  onDot(dot: number, dots: number): void;
  onJump(cueIndex: number): void;
  onDanceStart(): void;
  /** "Táncolj velem!": the girl switches to `move` (null = happy idle in the intro/outro). */
  onDanceMove(move: DanceMoveId | null, index: number): void;
  /** The next-move bubble appears (count-in dots follow with onDanceDot). */
  onDanceNext(move: DanceMoveId, dots: number): void;
  onDanceDot(dot: number, dots: number): void;
  onYogaPose(info: YogaPoseInfo): void;
  onYogaBreath(phase: 'in' | 'out', breath: number, breaths: number, spb: number): void;
  /** One breath is finished: a "remaining" dot goes out. */
  onYogaBreathDone(breath: number): void;
  onYogaPoseEnd(): void;
  /** The last breath is over: night falls, the music softens and stops. */
  onYogaOutro(): void;
  onFreeze(target: Target | null, holdSeconds: number, statue: StatueId): void;
  onThaw(): void;
  onPauseChange(paused: boolean): void;
  onFinish(): void;
}

export interface SessionOptions {
  settings: Settings;
  song: Song;
  startBpm: number;
  /** Debug: shorten the song to this many bars. */
  barsOverride?: number;
  /** Debug: one breath per pose (use with a high tempo). */
  yogaFast?: boolean;
  rng?: Rng;
}

/** The slowest tempo a session accepts (yoga slow = 48 BPM; the parent slider stays at 50). */
const SESSION_BPM_MIN = 40;

/** Sound effects must never break the game. */
function safe(fn: () => void): void {
  try {
    fn();
  } catch (e) {
    console.warn('audio effect failed', e);
  }
}

export class GameSession {
  readonly bars: number;
  private paused = false;
  private frozen = false;
  private ended = false;
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  private holdRemainingMs = 0;
  private holdStartedAt = 0;
  private bpmTarget: number;
  private freezeDeck: Deck<Target>;
  private statues: Deck<StatueId>;
  private cueDeck: CueDeck;
  private moveDeck: Deck<DanceMoveId>;
  private spacing: Spacing;
  private breaths: BreathCount;
  private outroStarted = false;
  private yogaOutroFn: ((time: number) => void) | null = null;
  private readonly transport = Tone.getTransport();
  private readonly draw = Tone.getDraw();

  constructor(
    private readonly opts: SessionOptions,
    private readonly host: SessionHost,
  ) {
    this.bars = opts.barsOverride ?? opts.song.bars;
    this.bpmTarget = opts.startBpm;
    this.spacing = opts.settings.spacing;
    this.breaths = opts.settings.breaths;
    this.cueDeck = new CueDeck(opts.settings.mode === 'colors' ? 'color' : 'tile', opts.settings.moves, opts.rng);
    this.moveDeck = danceDeck(opts.rng);
    this.freezeDeck = new Deck<Target>([...targetPool('tile'), ...targetPool('color')], opts.rng);
    this.statues = statueDeck(opts.rng);
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get currentBpm(): number {
    return this.transport.bpm.value;
  }

  async start(): Promise<void> {
    const { settings, song, startBpm } = this.opts;
    await engine.init();
    const t = this.transport;
    t.stop();
    t.cancel(0);
    t.position = 0;
    t.timeSignature = BEATS_PER_BAR;
    t.bpm.cancelScheduledValues(0);
    t.bpm.value = startBpm;
    const yoga = settings.mode === 'yoga';
    engine.scheduleSong(song, yoga ? { loop: true, levelDb: -5 } : {});
    engine.muteMusic(false);

    const at = (beat: number) => `${beatsToTicks(beat, t.PPQ)}i`;
    const drawAt = (time: number, fn: () => void) => this.draw.schedule(() => !this.ended && fn(), time);

    // beat pulse for UI animation
    t.scheduleRepeat((time) => {
      const beat = Math.round(t.getTicksAtTime(time) / t.PPQ);
      drawAt(time, () => this.host.onBeat(beat, 60 / t.bpm.value));
    }, '4n', 0);

    if (settings.mode === 'freeze') this.scheduleFreezeMode(at, drawAt);
    else if (settings.mode === 'dance') this.scheduleDanceMode(at, drawAt);
    else if (yoga) this.scheduleYogaMode(at, drawAt);
    else this.schedulePlayMode(at, drawAt);

    // end of song (yoga: the loop repeats until the story ends; the story schedules its own ending)
    if (!yoga) {
      t.schedule((time) => {
        drawAt(time + 0.4, () => this.finish());
      }, at(this.bars * BEATS_PER_BAR));
    }

    t.start('+0.1');
  }

  private schedulePlayMode(at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    // A card that could not even fit the densest cycle never starts.
    if (nextCueFits(FIRST_CUE_BEAT, Math.min(...SPACING_ORDER), this.bars)) this.scheduleCue(FIRST_CUE_BEAT, 0, at, drawAt);
  }

  /**
   * Schedule one card at `beat`. When it starts it reads the *current* spacing,
   * draws its target from the live deck, schedules its dots/jump and the next
   * card at beat + spacing (so a spacing change applies from the next card on).
   */
  private scheduleCue(beat: number, index: number, at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    const t = this.transport;
    t.schedule((time) => {
      if (this.ended) return;
      // near the outro a long spacing is shortened so the cycle still fits
      const spacing = SPACING_ORDER.filter((sp) => sp <= this.spacing).find((sp) => nextCueFits(beat, sp, this.bars));
      if (spacing === undefined) return;
      const spec = this.cueDeck.next();
      const events = cueEvents(beat, spacing);
      const dots = events.filter((e) => e.type === 'dot').length;
      for (const ev of events) {
        // events at the card's own beat run now; later ones go on the Transport
        if (ev.beat <= beat) this.fireCueEvent(ev, index, spec, spacing, dots, time, drawAt);
        else
          t.schedule((tm) => {
            if (!this.ended) this.fireCueEvent(ev, index, spec, spacing, dots, tm, drawAt);
          }, at(ev.beat));
      }
      const next = beat + spacing;
      if (nextCueFits(next, Math.min(...SPACING_ORDER), this.bars)) this.scheduleCue(next, index + 1, at, drawAt);
    }, at(beat));
  }

  private fireCueEvent(
    ev: CueEvent,
    index: number,
    spec: CueSpec,
    spacing: Spacing,
    dots: number,
    time: number,
    drawAt: (t: number, f: () => void) => void,
  ): void {
    if (ev.type === 'cue') {
      // the first card speaks; later ones only chime (unless the parent wants every card spoken)
      const announce = cueAnnouncement(index, this.opts.settings);
      safe(() => (announce.sound === 'pop' ? engine.pop(time) : engine.newCard(time)));
      drawAt(time, () => {
        this.host.onCue({ index, spec, dots });
        if (announce.speak) speak(cuePrompt(spec.target, spec.move, spacing));
      });
    } else if (ev.type === 'dot') {
      safe(() => engine.tick(time));
      drawAt(time, () => this.host.onDot(ev.dot, ev.dots));
    } else {
      safe(() => engine.boingTaDa(time));
      drawAt(time, () => this.host.onJump(index));
    }
  }

  /**
   * "Táncolj velem!": the girl does 10 moves from a shuffled deck. Same dynamic,
   * tick-based chaining as the cards: a move reads the *current* spacing when it
   * starts, draws the next move, schedules the next-move bubble for its last
   * beats and the following move at beat + spacing.
   */
  private scheduleDanceMode(at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    const t = this.transport;
    t.schedule(this.once((time) => drawAt(time, () => this.host.onDanceMove(null, -1))), at(0));
    const limit = (this.bars - OUTRO_BARS) * BEATS_PER_BAR;
    // the outro: she stops moving and bounces happily again
    t.schedule(this.once((time) => drawAt(time, () => this.host.onDanceMove(null, -1))), at(limit));
    if (!nextCueFits(FIRST_CUE_BEAT, Math.min(...SPACING_ORDER), this.bars)) return;
    const first = this.moveDeck.next();
    this.scheduleDancePreview(FIRST_CUE_BEAT, first, at, drawAt);
    this.scheduleDanceMove(FIRST_CUE_BEAT, 0, first, at, drawAt);
  }

  /** Wrap a Transport callback so it runs at most once (Tone re-fires events at a paused tick on resume). */
  private once(fn: (time: number) => void): (time: number) => void {
    let fired = false;
    return (time) => {
      if (fired || this.ended) return;
      fired = true;
      fn(time);
    };
  }

  /** Show the "next move" bubble and its count-in dots in the last beats before `changeBeat`. */
  private scheduleDancePreview(changeBeat: number, next: DanceMoveId, at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    const t = this.transport;
    for (let d = 0; d < DANCE_PREVIEW_BEATS; d++) {
      t.schedule(
        this.once((time) => {
          if (d === 0) drawAt(time, () => this.host.onDanceNext(next, DANCE_PREVIEW_BEATS));
          safe(() => engine.tick(time));
          drawAt(time, () => this.host.onDanceDot(d, DANCE_PREVIEW_BEATS));
        }),
        at(changeBeat - DANCE_PREVIEW_BEATS + d),
      );
    }
  }

  private scheduleDanceMove(beat: number, index: number, move: DanceMoveId, at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    const t = this.transport;
    t.schedule(
      this.once((time) => {
        // near the outro a long spacing is shortened so the move still fits
        const spacing = SPACING_ORDER.filter((sp) => sp <= this.spacing).find((sp) => nextCueFits(beat, sp, this.bars));
        if (spacing === undefined) return;
        safe(() => engine.pop(time));
        drawAt(time, () => {
          this.host.onDanceMove(move, index);
          speak(danceLine(move));
        });
        const nextBeat = beat + spacing;
        if (nextCueFits(nextBeat, Math.min(...SPACING_ORDER), this.bars)) {
          const next = this.moveDeck.next();
          this.scheduleDancePreview(nextBeat, next, at, drawAt);
          this.scheduleDanceMove(nextBeat, index + 1, next, at, drawAt);
        }
      }),
      at(beat),
    );
  }

  /**
   * "Állat-jóga": the story's poses one after another. A pose reads the *current* breath count
   * when it starts (so ←/→ applies from the next pose), schedules its lead-in, chimes and
   * breaths, and chains the next pose. Every callback runs at most once (`once`).
   */
  private scheduleYogaMode(at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    const story = getStory(this.opts.settings.story);
    this.yogaOutroFn = (time) => this.beginYogaOutro(time, at, drawAt);
    this.scheduleYogaStep(orderYogaSteps(story.steps, this.opts.rng), 0, 0, at, drawAt);
  }

  private scheduleYogaStep(steps: readonly YogaStep[], index: number, beat: number, at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    const t = this.transport;
    t.schedule(
      this.once((time) => {
        const step = steps[index] as YogaStep;
        const breaths = this.opts.yogaFast ? 1 : stepBreaths(step.breaths, this.breaths);
        const lead = leadBeats(step.line, t.bpm.value, clipDuration(step.line));
        let breathCues = true; // false when the story line is still playing at the first breath
        const plan = planYogaStep(beat, lead, breaths);
        const spb = () => 60 / t.bpm.value;
        safe(() => engine.chimeStart(time));
        drawAt(time, () => {
          this.host.onYogaPose({ index, count: steps.length, step, breaths, lead, spb: spb() });
          speak(step.line);
        });
        plan.breaths.forEach((b, i) => {
          t.schedule(
            this.once((tm) =>
              drawAt(tm, () => {
                if (i > 0) this.host.onYogaBreathDone(i - 1);
                this.host.onYogaBreath('in', i, breaths, spb());
                if (i === 0) {
                  // only the first breath of a pose is spoken, and never over the story line
                  breathCues = shouldSpeakBreathCue(isSpeaking());
                  if (breathCues) speak(BREATH_CUES.in);
                }
              }),
            ),
            at(b.inhale),
          );
          t.schedule(
            this.once((tm) =>
              drawAt(tm, () => {
                this.host.onYogaBreath('out', i, breaths, spb());
                if (i === 0 && breathCues && shouldSpeakBreathCue(isSpeaking())) speak(BREATH_CUES.out);
              }),
            ),
            at(b.exhale),
          );
        });
        t.schedule(
          this.once((tm) => {
            safe(() => engine.chimeEnd(tm));
            drawAt(tm, () => {
              this.host.onYogaBreathDone(breaths - 1);
              this.host.onYogaPoseEnd();
            });
          }),
          at(plan.end),
        );
        if (index + 1 < steps.length) this.scheduleYogaStep(steps, index + 1, plan.next, at, drawAt);
        else t.schedule(this.once((tm) => this.yogaOutroFn?.(tm)), at(plan.end + 1));
      }),
      at(beat),
    );
  }

  /** Night falls: bells ring out, the loop fades, then everything stops (no confetti, no fanfare). */
  private beginYogaOutro(time: number, at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    if (this.outroStarted || this.ended) return;
    this.outroStarted = true;
    safe(() => engine.yogaOutro(time));
    drawAt(time, () => this.host.onYogaOutro());
    const t = this.transport;
    const nowBeat = Math.round(t.getTicksAtTime(time) / t.PPQ);
    t.schedule(this.once((tm) => drawAt(tm, () => this.end())), at(nowBeat + YOGA_OUTRO_BEATS));
  }

  /** Change how many breaths each following pose lasts. */
  setBreaths(n: BreathCount): void {
    this.breaths = n;
  }

  /** Change how often cards come; takes effect at the next card. */
  setSpacing(spacing: Spacing): void {
    this.spacing = spacing;
  }

  get currentSpacing(): Spacing {
    return this.spacing;
  }

  private scheduleFreezeMode(at: (b: number) => string, drawAt: (t: number, f: () => void) => void): void {
    const t = this.transport;
    t.schedule((time) => {
      drawAt(time, () => {
        this.host.onDanceStart();
        speak(speech.dance);
      });
    }, at(0));
    for (const bar of planFreezes(this.bars, this.opts.rng)) {
      // Resuming a paused Transport re-fires events at the tick it paused on,
      // so each freeze must only ever trigger once (otherwise it re-freezes forever).
      let fired = false;
      t.schedule((time) => {
        if (fired) return;
        fired = true;
        this.beginFreeze(time);
      }, at(bar * BEATS_PER_BAR));
    }
  }

  /** Cut the music on a bar line, show the freeze screen, and schedule the thaw. */
  private beginFreeze(time: number): void {
    if (this.ended || this.frozen) return;
    this.frozen = true;
    const t = this.transport;
    safe(() => {
      engine.muteMusic(true, time);
      engine.releaseAll(time);
      engine.freezeBrr(time);
    });
    t.pause(time);
    const target = this.opts.settings.freezeOnTile ? this.freezeDeck.next() : null;
    const statue = this.statues.next();
    const holdSeconds = barsToSeconds(2, t.bpm.value);
    this.draw.schedule(() => {
      this.host.onFreeze(target, holdSeconds, statue);
      speak(target ? freezeOnPrompt(target) : speech.freeze);
    }, time);
    this.holdRemainingMs = holdSeconds * 1000 + 100;
    this.startHold();
  }

  private startHold(): void {
    this.holdStartedAt = performance.now();
    this.holdTimer = setTimeout(() => this.endFreeze(), this.holdRemainingMs);
  }

  private endFreeze(): void {
    if (this.ended || !this.frozen) return;
    this.frozen = false;
    this.holdTimer = undefined;
    safe(() => {
      engine.muteMusic(false);
      engine.thaw();
    });
    this.transport.start('+0.05');
    this.host.onThaw();
    speak(speech.dance);
  }

  /** Parent cheer: a sound effect only, never speech. */
  cheer(): void {
    safe(() => (this.opts.settings.mode === 'yoga' ? engine.softSparkle() : engine.cheer()));
  }

  pause(): void {
    if (this.paused || this.ended) return;
    this.paused = true;
    cancelSpeech();
    if (this.frozen) {
      clearTimeout(this.holdTimer);
      this.holdRemainingMs = Math.max(0, this.holdRemainingMs - (performance.now() - this.holdStartedAt));
    } else {
      this.transport.pause();
      safe(() => {
        engine.muteMusic(true);
        engine.releaseAll();
      });
    }
    this.host.onPauseChange(true);
  }

  resume(): void {
    if (!this.paused || this.ended) return;
    this.paused = false;
    if (this.frozen) this.startHold();
    else {
      safe(() => engine.muteMusic(false));
      this.transport.start('+0.05');
    }
    this.host.onPauseChange(false);
  }

  togglePause(): void {
    if (this.paused) this.resume();
    else this.pause();
  }

  /** Change tempo live; the song keeps playing and ramps over 2 seconds. */
  setBpm(bpm: number): void {
    const clamped = Math.min(BPM_MAX, Math.max(SESSION_BPM_MIN, Math.round(bpm)));
    this.bpmTarget = clamped;
    this.transport.bpm.rampTo(clamped, 2);
  }

  /** Target tempo of the last `setBpm` (or the current one). */
  get targetBpm(): number {
    return this.bpmTarget;
  }

  /** Stop everything without celebrating. */
  end(): void {
    if (this.ended) return;
    this.ended = true;
    clearTimeout(this.holdTimer);
    cancelSpeech();
    const t = this.transport;
    t.stop();
    t.cancel(0);
    this.draw.cancel(0);
    safe(() => {
      engine.clearSong();
      engine.releaseAll();
      engine.muteMusic(false);
    });
  }

  private finish(): void {
    if (this.ended) return;
    this.end();
    this.host.onFinish();
  }

  /* ---- debug hooks (wired up only with ?debug=1) ---- */

  debugFinish(): void {
    if (this.opts.settings.mode === 'yoga') {
      this.yogaOutroFn?.(Tone.now() + 0.05);
      return;
    }
    this.finish();
  }

  debugFreeze(): void {
    if (this.opts.settings.mode === 'freeze' && !this.frozen && !this.paused) this.beginFreeze(Tone.now() + 0.05);
  }
}
