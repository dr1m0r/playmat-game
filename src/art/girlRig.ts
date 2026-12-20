/**
 * Runtime of the girl rig.
 *
 *  - `GirlAnimator` (pure, no DOM): picks the current motion from the beat position, blends from the
 *    previous motion over ~0.4 s when the move changes, and adds the secondary motion on top of it:
 *    spring followers for the head, pigtails, bunny ears and skirt (they lag, overshoot and settle),
 *    a blink every few seconds and a faint breathing.
 *  - `GirlRig`: writes an animator's pose into the SVG (one CSS `transform` / `opacity` per part,
 *    only when it changed: no layout, no reflow).
 *  - `BeatClock` + `RigDriver`: turn the game's beat callbacks into a continuous beat position and
 *    run all rigs from one requestAnimationFrame loop.
 */
import { lerpPose, makePose, renderPose, type Pose } from './girl';
import { motionOf, poseOf, type MotionId } from './girlMotion';

/** How long switching from one move to the next takes. */
export const BLEND_SECONDS = 0.4;

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const smoother = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** Small deterministic rng (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A damped spring that chases a target: x'' = k (target - x) - c x'. */
class Follower {
  x = 0;
  v = 0;
  constructor(
    private readonly k: number,
    private readonly c: number,
  ) {}
  reset(x: number): void {
    this.x = x;
    this.v = 0;
  }
  step(target: number, dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.006));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (target - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
  }
}

export interface AnimatorOptions {
  /** Blink every few seconds (off for the deterministic debug sheet and tests). */
  blink?: boolean;
  /** Breathing and the idle head sway (off for the deterministic sheet). */
  life?: boolean;
  seed?: number;
  blend?: number;
}

interface Slot {
  id: MotionId;
  start: number;
}

export class GirlAnimator {
  private cur: Slot | null = null;
  private prev: Slot | null = null;
  private blendAge = 1;
  private lastT: number | null = null;
  private nextBlink: number;
  private blinkStart = -1;
  private readonly rand: () => number;
  private readonly useBlink: boolean;
  private readonly life: boolean;
  private readonly blendSeconds: number;
  /** Follow-through springs (see update()). */
  private readonly head = { x: new Follower(300, 17), y: new Follower(300, 17) };
  private readonly hair = { x: new Follower(95, 6.2), y: new Follower(95, 6.2) };
  private readonly ears = { x: new Follower(70, 4.2), y: new Follower(70, 4.2) };
  private readonly hem = { x: new Follower(150, 8.5), y: new Follower(150, 8.5) };
  private readonly flare = new Follower(120, 11);
  private lastYaw = 0;
  /** The most recent pose (the base motion with all secondary motion). */
  pose: Pose = makePose();

  constructor(opts: AnimatorOptions = {}) {
    this.rand = rng(opts.seed ?? 1);
    this.useBlink = opts.blink ?? true;
    this.life = opts.life ?? true;
    this.blendSeconds = opts.blend ?? BLEND_SECONDS;
    this.nextBlink = 1.2 + this.rand() * 2;
  }

  get motion(): MotionId | null {
    return this.cur?.id ?? null;
  }

  /** Start a motion; its loop phase 0 lies on beat `startBeat`. Switching blends from the previous motion. */
  setMotion(id: MotionId, startBeat: number): void {
    if (this.cur && this.cur.id === id) return;
    this.prev = this.cur;
    this.cur = { id, start: startBeat };
    this.blendAge = this.prev ? 0 : 1;
  }

  /** Blend progress 0..1 (1 = settled on the current motion). */
  get blendProgress(): number {
    return clamp(this.blendAge / this.blendSeconds, 0, 1);
  }

  /** The base pose of a slot at a beat position. */
  private base(slot: Slot, beatPos: number): Pose {
    const m = motionOf(slot.id);
    return poseOf(m, (((beatPos - slot.start) / m.beats) % 1 + 1) % 1);
  }

  /** The motion-only pose (blend included) at `beatPos`; no springs, no blinks. */
  basePose(beatPos: number): Pose {
    if (!this.cur) return makePose();
    const now = this.base(this.cur, beatPos);
    if (!this.prev || this.blendAge >= this.blendSeconds) return now;
    return lerpPose(this.base(this.prev, beatPos), now, smoother(this.blendAge / this.blendSeconds));
  }

  /** Advance to beat position `beatPos` at wall time `t` (seconds). */
  update(beatPos: number, t: number): Pose {
    const dt = this.lastT === null ? 0 : clamp(t - this.lastT, 0, 0.05);
    const first = this.lastT === null;
    this.lastT = t;
    this.blendAge += dt;
    if (this.blendAge >= this.blendSeconds) this.prev = null;
    const p = this.basePose(beatPos);

    // where the head and the hips are in the figure frame (px)
    const hx = p.x + p.hipX + p.torso * 1.5 + p.rot * 2.6 + p.headX;
    const hy = p.y + p.crouch + p.headY;
    const px = p.x + p.hipX;
    const py = p.y + p.crouch;
    if (first) {
      this.head.x.reset(hx);
      this.head.y.reset(hy);
      this.hair.x.reset(hx);
      this.hair.y.reset(hy);
      this.ears.x.reset(hx);
      this.ears.y.reset(hy);
      this.hem.x.reset(px);
      this.hem.y.reset(py);
      this.flare.reset(1);
      this.lastYaw = p.yaw;
    }
    if (dt > 0) {
      this.head.x.step(hx, dt);
      this.head.y.step(hy, dt);
      this.hair.x.step(hx, dt);
      this.hair.y.step(hy, dt);
      this.ears.x.step(hx, dt);
      this.ears.y.step(hy, dt);
      this.hem.x.step(px, dt);
      this.hem.y.step(py, dt);
      const dyaw = ((((p.yaw - this.lastYaw) % 360) + 540) % 360) - 180;
      this.flare.step(1 + Math.min(0.5, Math.abs(dyaw / dt) / 1500), dt);
    }
    this.lastYaw = p.yaw;

    // the head lags behind the body and settles with a little overshoot
    p.headX += clamp((this.head.x.x - hx) * 0.32, -6, 6);
    p.headY += clamp((this.head.y.x - hy) * 0.3, -6, 6);
    // pigtails and ears swing from the same lag; they hang straight down against the head's tilt
    const hex = this.hair.x.x - hx;
    const hey = this.hair.y.x - hy;
    p.pigL = clamp(4 - p.head * 0.55 - hex * 1.7 - hey * 0.7, -28, 28);
    p.pigR = clamp(-4 - p.head * 0.55 - hex * 1.7 + hey * 0.7, -28, 28);
    p.ears = clamp(-(this.ears.x.x - hx) * 2.4 + p.head * 0.35 - (this.ears.y.x - hy) * 0.4, -30, 30);
    // the skirt trails the hips, stretches when she rises and flares when she turns
    const sx = this.hem.x.x - px;
    const sy = this.hem.y.x - py;
    p.skirtRot += clamp(-sx * 1.3, -16, 16);
    p.skirtSy = clamp(1 - sy * 0.014, 0.86, 1.14);
    p.flare = this.flare.x + Math.min(0.2, Math.abs(sy) * 0.012);

    if (this.life) {
      p.sy += 0.006 * Math.sin((TAU * t) / 2.9);
      p.head += 1.1 * Math.sin((TAU * t) / 3.7);
    }
    if (this.useBlink) p.blink = Math.max(p.blink, this.blinkAmount(t));
    this.pose = p;
    return p;
  }

  private blinkAmount(t: number): number {
    if (this.blinkStart < 0 && t >= this.nextBlink) this.blinkStart = t;
    if (this.blinkStart < 0) return 0;
    const prog = (t - this.blinkStart) / 0.17;
    if (prog >= 1) {
      this.blinkStart = -1;
      // sometimes a double blink
      this.nextBlink = t + (this.rand() < 0.22 ? 0.25 : 2.2 + this.rand() * 3);
      return 0;
    }
    return Math.sin(Math.PI * prog);
  }
}

/** The pose of a motion's loop phase *after* the springs have settled in: used by the debug sheet and static figures. */
export function settledPoses(id: MotionId, phases: readonly number[], opts: { spb?: number; fps?: number; loops?: number } = {}): Pose[] {
  const spb = opts.spb ?? 0.55;
  const fps = opts.fps ?? 60;
  const loops = opts.loops ?? 3;
  const m = motionOf(id);
  const a = new GirlAnimator({ blink: false, life: false });
  a.setMotion(id, 0);
  const out: Pose[] = [];
  const loopLen = m.beats * spb;
  const lastStart = (loops - 1) * loopLen;
  const times = phases.map((ph) => lastStart + ph * loopLen);
  const dt = 1 / fps;
  let i = 0;
  for (let n = 0; out.length < phases.length; n++) {
    const t = n * dt;
    const p = a.update(t / spb, t);
    while (i < times.length && t >= times[i]! - 1e-9) {
      out.push({ ...p });
      i++;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ DOM */

export class GirlRig {
  private readonly nodes = new Map<string, SVGElement>();
  private readonly cache = new Map<string, string>();
  readonly anim: GirlAnimator;

  constructor(
    readonly svg: Element,
    opts: AnimatorOptions = {},
  ) {
    this.anim = new GirlAnimator(opts);
    svg.querySelectorAll<SVGElement>('[data-r]').forEach((n) => this.nodes.set(n.getAttribute('data-r')!, n));
  }

  setMotion(id: MotionId, startBeat: number): void {
    this.anim.setMotion(id, startBeat);
  }

  /** One frame. */
  tick(beatPos: number, t: number): void {
    this.apply(this.anim.update(beatPos, t));
  }

  apply(pose: Pose): void {
    const r = renderPose(pose);
    for (const name in r.t) {
      const n = this.nodes.get(name);
      const v = r.t[name]!;
      if (n && this.cache.get(`t:${name}`) !== v) {
        this.cache.set(`t:${name}`, v);
        n.style.transform = v;
      }
    }
    for (const name in r.o) {
      const n = this.nodes.get(name);
      const v = String(Math.round(r.o[name]! * 100) / 100);
      if (n && this.cache.get(`o:${name}`) !== v) {
        this.cache.set(`o:${name}`, v);
        n.style.opacity = v;
      }
    }
  }
}

/** The beat position as a continuous number, from the game's once-a-beat callbacks. */
export class BeatClock {
  private beat = 0;
  private spb = 0.6;
  private t0 = 0;
  private last = 0;
  private frozen: number | null = null;
  private started = false;

  /** A beat has just begun. */
  sync(beat: number, spb: number, nowMs: number): void {
    this.beat = beat;
    this.spb = spb;
    this.t0 = nowMs;
    this.started = true;
    if (this.last < beat) this.last = beat;
  }

  get hasBeat(): boolean {
    return this.started;
  }

  setPaused(paused: boolean, nowMs: number): void {
    if (paused && this.frozen === null) this.frozen = this.pos(nowMs);
    else if (!paused && this.frozen !== null) {
      // continue from where it stood
      this.t0 = nowMs - Math.max(0, this.frozen - this.beat) * this.spb * 1000;
      this.frozen = null;
    }
  }

  /** Beat position now: never runs ahead of the next beat, never goes back. */
  pos(nowMs: number): number {
    if (this.frozen !== null) return this.frozen;
    if (!this.started) return 0;
    const raw = this.beat + clamp((nowMs - this.t0) / (this.spb * 1000), 0, 1);
    this.last = Math.max(this.last, raw);
    return this.last;
  }
}

/** One requestAnimationFrame loop for every rig of a play screen. */
export class RigDriver {
  readonly clock = new BeatClock();
  private readonly rigs = new Set<GirlRig>();
  private raf = 0;
  private running = false;

  add(rig: GirlRig): GirlRig {
    this.rigs.add(rig);
    const now = performance.now();
    rig.tick(this.clock.pos(now), now / 1000);
    this.start();
    return rig;
  }

  remove(rig: GirlRig | null | undefined): void {
    if (rig) this.rigs.delete(rig);
  }

  private start(): void {
    if (this.running || typeof requestAnimationFrame === 'undefined') return;
    this.running = true;
    const loop = (ms: number) => {
      if (!this.running) return;
      const pos = this.clock.pos(ms);
      this.rigs.forEach((r) => r.tick(pos, ms / 1000));
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.rigs.clear();
  }
}

