/**
 * The motion library of the girl rig: every move is a pure function of its loop phase
 * (`at(ph)`, ph 0..1, ph 0 = the hit on the beat) that returns the *base pose* (no springs, no blinks:
 * those are added by the animator in girlRig.ts). Moves are authored as keyframe channels in beats,
 * so they follow the tempo exactly: the loop is `beats` beats long and ph = (beat - startBeat) / beats.
 *
 * Conventions (figure units, see Pose in girl.ts): y < 0 is up, crouch > 0 is down, rotations are
 * clockwise-positive, arm angles are measured from hanging (90 = out to the side, 180 = straight up).
 */
import { makePose, type Pose } from './girl';
import type { DanceFigure } from '../data/dance';
import type { MoveId } from '../data/moves';

/* ------------------------------------------------------------------ keyframe curves */

/** A key: [time, value, tangent]. Tangent: omitted = smooth (Catmull-Rom), a number scales it (0 = flat), 'c' = corner (sharp turn, e.g. a hit). */
export type Key = readonly [number, number, (number | 'c')?];

/**
 * Looping cubic Hermite curve through `keys` (times in [0, period], first key at 0 and last at `period`
 * with the same value for a seamless loop). Evaluated at time `t` (any real: wrapped).
 */
export function kf(t: number, period: number, keys: readonly Key[]): number {
  const n = keys.length;
  const tt = ((t % period) + period) % period;
  // segment i: keys[i] .. keys[i + 1]
  let i = 0;
  while (i < n - 2 && tt >= keys[i + 1]![0]) i++;
  const at = (j: number): [number, number, number | 'c' | undefined] => {
    // wrap neighbours around the loop (the last key repeats the first, so skip it)
    const m = n - 1;
    if (j < 0) return [keys[j + m]![0] - period, keys[j + m]![1], keys[j + m]![2]];
    if (j > n - 1) return [keys[j - m]![0] + period, keys[j - m]![1], keys[j - m]![2]];
    return [keys[j]![0], keys[j]![1], keys[j]![2]];
  };
  const k0 = at(i);
  const k1 = at(i + 1);
  const dt = k1[0] - k0[0] || 1e-6;
  const slope = (a: [number, number, unknown], b: [number, number, unknown]) => (b[1] - a[1]) / ((b[0] - a[0]) || 1e-6);
  const seg = slope(k0, k1);
  const tangent = (k: [number, number, number | 'c' | undefined], prev: [number, number, unknown], next: [number, number, unknown]) => {
    if (k[2] === 'c') return null;
    const s = k[2] === undefined ? 1 : k[2];
    return s * slope(prev, next);
  };
  const m0 = tangent(k0, at(i - 1), k1);
  const m1 = tangent(k1, k0, at(i + 2));
  const a = (m0 ?? seg) * dt;
  const b = (m1 ?? seg) * dt;
  const u = (tt - k0[0]) / dt;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * k0[1] + (u3 - 2 * u2 + u) * a + (-2 * u3 + 3 * u2) * k1[1] + (u3 - u2) * b;
}

const TAU = Math.PI * 2;
const frac = (x: number) => x - Math.floor(x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** 0..1 smooth step between a and b. */
export const ss = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** The balanced loop: 1 at t = 0 (mod period), -1 half a period later. */
const wave = (t: number, period: number) => Math.cos((TAU * t) / period);

/* ------------------------------------------------------------------ the motions */

export interface Motion {
  /** Loop length in beats. */
  beats: number;
  /** The phase that shows the move best (used for static figures: next-move bubble, mode icon). */
  sig: number;
  at(ph: number): Partial<Pose>;
}

/** Arm shapes (upper-arm angle, elbow bend) that are used by several moves. */
const AKIMBO = { a: 62, f: -105 }; // hands on the hips

const idle: Motion = {
  beats: 4,
  sig: 0.1,
  at(ph) {
    const t = ph * 4;
    const bf = t % 1;
    const sway = wave(t, 2);
    const dip = kf(bf, 1, [[0, 1], [0.5, 0], [1, 1]]);
    // a little hop on the last beat of the four, with an arm swing
    const hopU = t >= 3 ? t - 3 : -1;
    const hop = hopU >= 0 ? Math.sin(Math.PI * hopU) : 0;
    return {
      y: -13 * hop,
      hipX: 4.5 * sway,
      torso: -2.2 * sway,
      shoulders: 3.2 * sway,
      head: -3.5 * sway + 1.5,
      headY: 1.8 * dip - 1.2 * hop,
      crouch: 4 * dip - 4 * hop,
      sy: 1 - 0.018 * dip + 0.03 * hop,
      sx: 1 + 0.014 * dip - 0.02 * hop,
      aL: 24 - 7 * sway + 38 * hop,
      aR: 24 + 7 * sway + 38 * hop,
      fL: -8 - 10 * hop,
      fR: -8 - 10 * hop,
      fyL: 7 * hop,
      fyR: 7 * hop,
      mouth: 0.3 + 0.2 * dip + 0.25 * hop,
      brow: 1 + hop,
      toeL: hop * 0.6,
      toeR: hop * 0.6,
    };
  },
};

const clap: Motion = {
  beats: 2,
  sig: 0,
  at(ph) {
    const t = ph * 2;
    const bf = t % 1;
    // open: 0 = hands together (the clap, on the beat), 1 = wide open; slow out, fast and accelerating in
    const open = kf(bf, 1, [[0, 0, 'c'], [0.5, 1], [0.74, 1, 0], [1, 0, 'c']]);
    const hi = 0.5 - 0.5 * Math.cos(Math.PI * t); // clap low on the first beat, high on the second
    const aTog = 26 - 30 * hi;
    const fTog = -138 + 2 * hi;
    const a = aTog + (95 - aTog) * open;
    const f = fTog + (-45 - fTog) * open;
    const pop = kf(bf, 1, [[0, 1, 'c'], [0.3, 0], [1, 0]]);
    const bounce = kf(bf, 1, [[0, 1, 'c'], [0.4, 0], [0.85, 0.35], [1, 1, 'c']]);
    return {
      aL: a,
      aR: a,
      fL: f,
      fR: f,
      crouch: 5.5 * bounce - 1,
      sy: 1 - 0.03 * pop,
      sx: 1 + 0.025 * pop,
      hipX: 3.2 * wave(t, 2),
      torso: -2 * wave(t, 2) + 2 * open - 1,
      shoulders: 3 * wave(t, 2),
      head: 4.5 * wave(t + 0.25, 2),
      headY: 3 * bounce - 1.5 - 1.5 * open,
      mouth: 0.25 + 0.4 * pop + 0.15 * open,
      joy: 0.35 * pop,
      brow: 2 * open,
      fxClap: pop,
    };
  },
};

const jump: Motion = {
  beats: 1,
  sig: 0.38,
  at(ph) {
    const b = ph;
    const u = Math.max(0, (b - 0.24) / 0.76);
    const air = b >= 0.24 ? 1 - (2 * u - 1) ** 2 : 0; // parabola: apex at u = .5
    const sy = kf(b, 1, [[0, 1], [0.1, 0.86], [0.22, 1.11], [0.4, 1.04], [0.8, 0.98], [0.93, 1.05], [1, 1]]);
    return {
      y: -42 * air,
      crouch: kf(b, 1, [[0, 0], [0.1, 17], [0.22, -3], [0.5, -1], [0.88, -2], [1, 0]]),
      sy,
      sx: 1 + (1 - sy) * 0.85,
      fyL: kf(b, 1, [[0, 0], [0.22, 0], [0.42, 12], [0.7, 12], [0.92, 3], [1, 0]]),
      fyR: kf(b, 1, [[0, 0], [0.22, 0], [0.45, 9], [0.72, 11], [0.92, 2], [1, 0]]),
      fxL: kf(b, 1, [[0, 3], [0.1, 6], [0.4, 6], [1, 3]]),
      fxR: kf(b, 1, [[0, 3], [0.1, 6], [0.4, 6], [1, 3]]),
      toeL: kf(b, 1, [[0, 0], [0.18, 0], [0.26, 1], [0.5, 0.6], [0.9, 0], [1, 0]]),
      toeR: kf(b, 1, [[0, 0], [0.18, 0], [0.26, 1], [0.5, 0.6], [0.9, 0], [1, 0]]),
      aL: kf(b, 1, [[0, 36], [0.1, 18], [0.22, 78], [0.45, 142], [0.75, 150], [0.95, 92], [1, 36]]),
      aR: kf(b, 1, [[0, 36], [0.1, 18], [0.22, 78], [0.45, 142], [0.75, 150], [0.95, 92], [1, 36]]),
      fL: kf(b, 1, [[0, -6], [0.12, -12], [0.45, -8], [0.8, -8], [1, -6]]),
      fR: kf(b, 1, [[0, -6], [0.12, -12], [0.45, -8], [0.8, -8], [1, -6]]),
      torso: kf(b, 1, [[0, 2], [0.1, 5], [0.3, -2], [0.7, 0], [1, 2]]),
      headY: kf(b, 1, [[0, 1], [0.1, 5], [0.25, -3], [0.6, -1], [1, 1]]),
      head: 3 * wave(b, 1),
      mouth: kf(b, 1, [[0, 0.5], [0.3, 0.85], [0.7, 0.7], [1, 0.5]]),
      brow: 2 * air,
    };
  },
};

const spin: Motion = {
  beats: 2,
  sig: 0.62,
  at(ph) {
    const u = ph;
    const turn = ss(0.06, 0.94, u);
    const mid = Math.sin(Math.PI * clamp01((u - 0.04) / 0.92)) ** 1.2;
    return {
      yaw: 360 * turn,
      y: -9 * mid,
      crouch: -3 * mid + 3.5 * (1 - ss(0, 0.12, u)) + 3.5 * ss(0.88, 1, u),
      toeL: mid,
      toeR: mid,
      fyL: 4 * mid,
      fyR: 4 * mid,
      aL: 84 + 6 * mid,
      fL: -10,
      aR: 138 + 5 * mid,
      fR: -6,
      torso: -3 * mid,
      head: -5 * mid,
      shoulders: 4 * mid,
      mouth: 0.55 + 0.25 * mid,
      joy: 0.4 * mid,
      brow: 2,
      fxSpin: ss(0.08, 0.3, u) * (1 - ss(0.75, 0.95, u)),
      sy: 1 + 0.03 * mid,
      sx: 1 - 0.015 * mid,
    };
  },
};

const wave_: Motion = {
  beats: 2,
  sig: 0.07,
  at(ph) {
    const t = ph * 2;
    const bf = t % 1;
    const dip = kf(bf, 1, [[0, 1], [0.5, 0], [1, 1]]);
    const sway = wave(t, 2);
    const flap = Math.cos(TAU * 1.5 * t); // 1.5 waves per beat: 3 per loop
    return {
      aR: 146 + 6 * sway + 4 * flap,
      fR: -10 + 36 * flap,
      aL: 17 + 5 * sway,
      fL: -8,
      hipX: 4.2 * sway,
      torso: -3 * sway + 3,
      shoulders: 4 * sway,
      head: 6 - 3 * sway,
      headY: 1.2 * dip,
      crouch: 3.5 * dip,
      sy: 1 - 0.015 * dip,
      mouth: 0.5 + 0.15 * dip,
      joy: 0.6,
      brow: 1.5,
      look: 3 * sway,
    };
  },
};

const stomp: Motion = {
  beats: 2,
  sig: 0.9,
  at(ph) {
    const t = ph * 2;
    const bf = t % 1;
    // left foot stomps on beat 0, right foot on beat 1 (each lifts for the beat before)
    const lift = (x: number) => kf(x, 2, [[0, 0, 'c'], [1.1, 0], [1.4, 21], [1.85, 18], [2, 0, 'c']]);
    const L = lift(t);
    const R = lift(t + 1);
    const hit = kf(bf, 1, [[0, 1, 'c'], [0.3, 0], [1, 0]]);
    const bounce = kf(bf, 1, [[0, 9, 'c'], [0.25, 3], [0.7, 0], [1, 9, 'c']]);
    const weight = -wave(t - 0.5, 2); // + = on the right foot
    const pump = kf(bf, 1, [[0, 1, 'c'], [0.5, 0], [1, 1, 'c']]);
    return {
      fyL: L,
      fyR: R,
      fxL: 3 + 5 * (L / 21),
      fxR: 3 + 5 * (R / 21),
      crouch: bounce,
      sy: 1 - 0.05 * hit,
      sx: 1 + 0.04 * hit,
      hipX: 4.5 * weight,
      torso: -3 * weight,
      shoulders: 3 * weight,
      head: 4 * weight + 2,
      headY: 3.5 * hit,
      aL: AKIMBO.a + 9 * pump,
      aR: AKIMBO.a + 9 * pump,
      fL: AKIMBO.f - 6 * pump,
      fR: AKIMBO.f - 6 * pump,
      mouth: 0.5 * hit + 0.25,
      brow: -1 * hit + 1,
      fxStompL: kf(t, 2, [[0, 1, 'c'], [0.45, 0], [2, 0]]),
      fxStompR: kf(t, 2, [[0, 0], [1, 1, 'c'], [1.45, 0], [2, 0]]),
    };
  },
};

const handsUp: Motion = {
  beats: 2,
  sig: 0,
  at(ph) {
    const t = ph * 2;
    const bf = t % 1;
    const big = 0.5 + 0.5 * wave(t, 2); // the first beat of the two pumps highest
    const pumpA = kf(bf, 1, [[0, 1], [0.3, 0.45], [0.62, 0], [1, 1]]);
    return {
      aL: 106 + 46 * pumpA + 4 * big,
      aR: 106 + 46 * pumpA + 4 * big,
      fL: kf(bf, 1, [[0, -4], [0.3, -22], [0.62, -30], [1, -4]]),
      fR: kf(bf, 1, [[0, -4], [0.3, -22], [0.62, -30], [1, -4]]),
      crouch: kf(bf, 1, [[0, -4], [0.3, 3], [0.62, 5.5], [1, -4]]),
      y: kf(bf, 1, [[0, -4], [0.3, 0], [0.62, 0], [1, -4]]) - 3 * big * pumpA,
      toeL: pumpA ** 2,
      toeR: pumpA ** 2,
      fyL: 3 * pumpA ** 2,
      fyR: 3 * pumpA ** 2,
      hipX: 3 * wave(t, 2),
      torso: -1.5 * wave(t, 2),
      head: 3 * wave(t + 0.5, 2),
      headY: kf(bf, 1, [[0, -3.5], [0.4, 1], [1, -3.5]]),
      mouth: kf(bf, 1, [[0, 0.9], [0.4, 0.4], [1, 0.9]]),
      joy: kf(bf, 1, [[0, 0.85], [0.5, 0.25], [1, 0.85]]),
      brow: 3 * pumpA,
      sy: 1 + 0.025 * pumpA ** 2,
    };
  },
};

const wiggle: Motion = {
  beats: 2,
  sig: 0,
  at(ph) {
    const t = ph * 2;
    const bf = t % 1;
    const sw = wave(t, 2); // hips right on beat 0, left on beat 1
    const dip = kf(bf, 1, [[0, 1], [0.5, 0], [1, 1]]);
    return {
      hipX: 10 * sw,
      hips: -12 * sw,
      torso: -6 * sw,
      shoulders: -10 * sw,
      head: -8 * sw,
      headX: -2 * sw,
      headY: 1.5 * dip,
      crouch: 4 * dip + 1,
      sy: 1 - 0.02 * dip,
      fxL: 5.5,
      fxR: 5.5,
      fyL: 3.5 * Math.max(0, sw),
      fyR: 3.5 * Math.max(0, -sw),
      aL: AKIMBO.a + 6 * sw,
      aR: AKIMBO.a - 6 * sw,
      fL: AKIMBO.f,
      fR: AKIMBO.f,
      mouth: 0.4 + 0.2 * dip,
      joy: 0.35,
      brow: 1.5,
      look: -3 * sw,
    };
  },
};

const squat: Motion = {
  beats: 2,
  sig: 0.02,
  at(ph) {
    const t = ph * 2;
    const base = 0.5 + 0.5 * Math.cos(Math.PI * t); // 1 = deepest (beat 0), 0 = standing tall (beat 1)
    const s = Math.pow(base, 0.8);
    const up = (1 - s) ** 3;
    return {
      crouch: 31 * s - 3 * up,
      fxL: 4 + 12 * s,
      fxR: 4 + 12 * s,
      y: -9 * up,
      toeL: up,
      toeR: up,
      fyL: 6 * up,
      fyR: 6 * up,
      sy: 1 - 0.035 * s + 0.04 * up,
      torso: 3 * s,
      aL: 150 - 92 * s,
      aR: 150 - 92 * s,
      fL: -6 - 28 * s,
      fR: -6 - 28 * s,
      headY: 3 * s - 3 * up,
      head: 3 * Math.sin(Math.PI * t),
      mouth: 0.25 + 0.65 * up,
      joy: 0.7 * up,
      brow: 2 * up,
      hips: 6 * s,
    };
  },
};

const bird: Motion = {
  beats: 2,
  sig: 0.2,
  at(ph) {
    const t = ph * 2;
    const bf = t % 1;
    const a = kf(bf, 1, [[0, 128], [0.45, 38], [1, 128]]);
    const f = kf(bf, 1, [[0, 8], [0.3, -26], [0.55, -14], [0.85, 16], [1, 8]]);
    return {
      aL: a,
      aR: a,
      fL: f,
      fR: f,
      wing: 1,
      crouch: kf(bf, 1, [[0, 7], [0.3, -3], [0.6, 0], [1, 7]]),
      y: kf(bf, 1, [[0, 0], [0.3, -9], [0.55, -5], [0.9, 1], [1, 0]]),
      fyL: kf(bf, 1, [[0, 0], [0.3, 5], [0.55, 3], [1, 0]]),
      fyR: kf(bf, 1, [[0, 0], [0.3, 5], [0.55, 3], [1, 0]]),
      toeL: kf(bf, 1, [[0, 0], [0.3, 0.8], [0.7, 0.2], [1, 0]]),
      toeR: kf(bf, 1, [[0, 0], [0.3, 0.8], [0.7, 0.2], [1, 0]]),
      sy: kf(bf, 1, [[0, 0.97], [0.3, 1.04], [0.7, 1], [1, 0.97]]),
      headY: kf(bf, 1, [[0, 3.5], [0.4, -2.5], [1, 3.5]]),
      headX: 1.5 * wave(t, 2),
      head: 5 * wave(t, 2),
      rot: 2.2 * wave(t, 2),
      mouth: kf(bf, 1, [[0, 0.65], [0.25, 0.7], [0.55, 0.2], [1, 0.65]]),
      joy: 0.3,
      brow: 2,
    };
  },
};

const tiptoe: Motion = {
  beats: 2,
  sig: 0.3,
  at(ph) {
    const t = ph * 2;
    const bf = t % 1;
    const step = (x: number) => kf(x, 2, [[0, 0, 'c'], [0.5, 8], [1, 0, 'c'], [2, 0, 'c']]);
    const sw = wave(t, 2); // weight on the right foot on beat 0
    return {
      toeL: 1,
      toeR: 1,
      fyL: step(t + 1),
      fyR: step(t),
      crouch: -6.5 + kf(bf, 1, [[0, 3.5, 'c'], [0.5, -0.5], [1, 3.5, 'c']]),
      hipX: 3 * sw,
      torso: -2.2 * sw,
      shoulders: 3 * sw,
      head: 6 * sw + 2,
      headY: -1 + 1.5 * kf(bf, 1, [[0, 1], [0.5, 0], [1, 1]]),
      aL: 100 + 4 * sw,
      aR: 100 - 4 * sw,
      fL: -22 - 4 * sw,
      fR: -22 + 4 * sw,
      sy: 1.03,
      sx: 0.98,
      mouth: 0.12,
      joy: 0.55,
      brow: 2.5,
      look: 3 * sw,
    };
  },
};

/** A small hop for the bunny: paws up, ears flopping (the ears are the rig's springs). */
const bunny: Motion = {
  beats: 1,
  sig: 0.38,
  at(ph) {
    const b = ph;
    const u = Math.max(0, (b - 0.2) / 0.8);
    const air = b >= 0.2 ? 1 - (2 * u - 1) ** 2 : 0;
    const sy = kf(b, 1, [[0, 1], [0.1, 0.9], [0.2, 1.08], [0.45, 1.03], [0.9, 1.02], [1, 1]]);
    return {
      y: -24 * air,
      crouch: kf(b, 1, [[0, 0], [0.1, 12], [0.2, -2], [0.6, -1], [1, 0]]),
      sy,
      sx: 1 + (1 - sy) * 0.8,
      fyL: 7 * air,
      fyR: 7 * air,
      fxL: 4,
      fxR: 4,
      toeL: ss(0.15, 0.3, b) * (1 - ss(0.7, 0.95, b)) * 0.7,
      toeR: ss(0.15, 0.3, b) * (1 - ss(0.7, 0.95, b)) * 0.7,
      aL: 40 + 6 * air,
      aR: 40 + 6 * air,
      fL: -96 + 8 * air,
      fR: -96 + 8 * air,
      headY: kf(b, 1, [[0, 1], [0.1, 4], [0.28, -3], [0.7, 0], [1, 1]]),
      head: 4 * wave(b + 0.1, 1),
      mouth: 0.25 + 0.2 * air,
      brow: 1.5,
    };
  },
};

/** Sitting down and getting up again, slowly: 8 beats. */
const sit: Motion = {
  beats: 8,
  sig: 0.4,
  at(ph) {
    const t = ph * 8;
    const s = kf(t, 8, [[0, 0], [0.4, 0, 0], [1.5, 1.06], [2.1, 0.98], [2.6, 1], [5.9, 1], [6.8, 0], [7.2, -0.1], [7.7, 0], [8, 0]]);
    const settle = Math.min(1, Math.max(0, s));
    const rock = Math.sin(TAU * t / 2) * settle * (1 - ss(5.6, 6.2, t));
    return {
      crouch: 40 * s,
      fxL: 4 + 20 * s,
      fxR: 4 + 20 * s,
      fyL: 0,
      fyR: 0,
      y: s < 0 ? 12 * s : 0,
      toeL: Math.max(0, -s) * 4,
      toeR: Math.max(0, -s) * 4,
      sy: 1 - 0.03 * settle,
      hipX: 1.8 * rock,
      torso: 2 * rock,
      head: 4 * rock,
      aL: 24 + 36 * settle + 12 * Math.max(0, -s) * 8,
      aR: 24 + 36 * settle + 12 * Math.max(0, -s) * 8,
      fL: -10 - 20 * settle,
      fR: -10 - 20 * settle,
      mouth: 0.3,
      joy: 0.3 * settle,
      brow: 1,
    };
  },
};

/** The frog: deep squat, then a big leap on the beat. */
const frog: Motion = {
  beats: 2,
  sig: 0.62,
  at(ph) {
    const t = ph * 2;
    const u = Math.max(0, (t - 1.2) / 0.8);
    const air = t >= 1.2 ? 1 - (2 * u - 1) ** 2 : 0;
    const low = kf(t, 2, [[0, 1], [0.5, 0.88], [1.0, 1.0], [1.12, 0.9], [1.2, 0], [1.5, 0], [1.85, 0.2], [2, 1]]);
    const sy = kf(t, 2, [[0, 1], [0.15, 0.88], [0.5, 0.93], [1.0, 0.9], [1.2, 1.12], [1.6, 1.04], [1.9, 1.02], [2, 1]]);
    return {
      y: -38 * air,
      crouch: 24 * low,
      fxL: 5 + 14 * low + 5 * air,
      fxR: 5 + 14 * low + 5 * air,
      fyL: 16 * air,
      fyR: 16 * air,
      sy,
      sx: 1 + (1 - sy) * 0.9,
      aL: kf(t, 2, [[0, 28], [1.0, 22], [1.2, 70], [1.5, 100], [1.9, 60], [2, 28]]),
      aR: kf(t, 2, [[0, 28], [1.0, 22], [1.2, 70], [1.5, 100], [1.9, 60], [2, 28]]),
      fL: kf(t, 2, [[0, -14], [1.0, -6], [1.5, -30], [2, -14]]),
      fR: kf(t, 2, [[0, -14], [1.0, -6], [1.5, -30], [2, -14]]),
      headY: 3 * low - 3 * air,
      head: 3 * wave(t, 2),
      mouth: kf(t, 2, [[0, 0.9], [0.35, 0.2], [1.0, 0.2], [1.3, 0.8], [2, 0.9]]),
      joy: 0.3,
      brow: 2 * air + 1,
    };
  },
};

export const DANCE_MOTIONS: Record<DanceFigure, Motion> = {
  idle,
  clap,
  jump,
  spin,
  wave: wave_,
  stomp,
  handsUp,
  wiggle,
  squat,
  bird,
  tiptoe,
};

/** The move-card kid: the same rig, with the card moves (jump / stomp / tiptoe borrow the dance steps). */
export const CARD_MOTIONS: Record<MoveId, Motion> = {
  jump,
  stomp,
  tiptoe,
  bunny,
  sit,
  frog,
};

export type MotionId = DanceFigure | `card:${MoveId}`;

export function motionOf(id: MotionId): Motion {
  return id.startsWith('card:') ? CARD_MOTIONS[id.slice(5) as MoveId] : DANCE_MOTIONS[id as DanceFigure];
}

/** Keys that are fractions (0..1) and feet that cannot sink into the floor: curves may overshoot, the pose may not. */
const UNIT_KEYS = ['mouth', 'joy', 'blink', 'toeL', 'toeR', 'fxClap', 'fxStompL', 'fxStompR', 'fxSpin', 'wing'] as const;

/** The pose of a motion at a loop phase (rest values for everything it leaves out). */
export function poseOf(m: Motion, ph: number): Pose {
  const p = makePose(m.at(frac(ph)));
  for (const k of UNIT_KEYS) p[k] = clamp01(p[k]);
  p.y = Math.min(0, p.y); // never below the floor
  p.fyL = Math.max(0, p.fyL);
  p.fyR = Math.max(0, p.fyR);
  return p;
}

export function motionPose(id: MotionId, ph: number): Pose {
  return poseOf(motionOf(id), ph);
}
