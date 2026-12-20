import { describe, expect, it } from 'vitest';
import { ARM_FORE, ARM_UPPER, LEG_LOWER, LEG_UPPER, POSE_KEYS, REST, armTo, girlSvg, handPos, legAngles, lerpPose, makePose, renderPose, twoBone, type Pose } from '../src/art/girl';
import { CARD_MOTIONS, DANCE_MOTIONS, kf, motionOf, motionPose, type MotionId } from '../src/art/girlMotion';
import { BLEND_SECONDS, BeatClock, GirlAnimator, settledPoses } from '../src/art/girlRig';
import { danceKidSvg } from '../src/art/dancer';
import { kidSvg } from '../src/art/extras';
import { DANCE_MOVE_IDS } from '../src/data/dance';
import { MOVE_IDS } from '../src/data/moves';

const ALL: MotionId[] = [...Object.keys(DANCE_MOTIONS), ...Object.keys(CARD_MOTIONS).map((m) => `card:${m}`)] as MotionId[];
const STEPS = 240;

/** Every pose of a motion over one loop (plus the first sample of the next loop). */
function loop(id: MotionId, steps = STEPS): Pose[] {
  return Array.from({ length: steps + 1 }, (_, i) => motionPose(id, i / steps));
}

describe('keyframe curves', () => {
  const keys = [[0, 0], [0.5, 1], [1, 0]] as const;
  it('loops and passes through its keys', () => {
    expect(kf(0, 1, keys)).toBeCloseTo(0, 9);
    expect(kf(0.5, 1, keys)).toBeCloseTo(1, 9);
    expect(kf(1, 1, keys)).toBeCloseTo(0, 9);
    expect(kf(2.5, 1, keys)).toBeCloseTo(kf(0.5, 1, keys), 9);
    expect(kf(-0.5, 1, keys)).toBeCloseTo(kf(0.5, 1, keys), 9);
  });
  it('a corner key turns sharply, a flat key does not move', () => {
    const c = [[0, 0, 'c'], [0.5, 1], [0.75, 1, 0], [1, 0, 'c']] as const;
    expect(kf(0.75, 1, c)).toBeCloseTo(1, 9);
    // approaching the corner the curve is still going down fast (no ease-out into the hit)
    expect(kf(0.99, 1, c) - kf(1, 1, c)).toBeGreaterThan(0.015);
    // a flat key: the neighbourhood is level
    expect(Math.abs(kf(0.76, 1, c) - kf(0.75, 1, c))).toBeLessThan(0.01);
  });
});

describe('two-bone IK', () => {
  const fk = (u: number, v: number, l1: number, l2: number, bend: 1 | -1) => {
    const [a, k] = twoBone(u, v, l1, l2, bend);
    const r = (d: number) => (d * Math.PI) / 180;
    return [l1 * Math.sin(r(a)) + l2 * Math.sin(r(a + k)), l1 * Math.cos(r(a)) + l2 * Math.cos(r(a + k))];
  };
  it('reaches any target inside the limb length', () => {
    for (const [u, v] of [[0, 50], [10, 40], [-12, 30], [30, 20], [25, 0], [4, 17], [18, 12]] as const) {
      for (const bend of [1, -1] as const) {
        const [x, y] = fk(u, v, LEG_UPPER, LEG_LOWER, bend);
        expect(x).toBeCloseTo(u, 3);
        expect(y).toBeCloseTo(v, 3);
      }
    }
  });
  it('clamps targets that are too far to the limb length', () => {
    const [x, y] = fk(0, 80, 26, 25, 1);
    expect(Math.hypot(x, y)).toBeLessThanOrEqual(51.01);
  });
  it('armTo puts the hand where asked (forward kinematics agrees)', () => {
    for (const side of ['L', 'R'] as const) {
      for (const [x0, y] of [[80, 100], [40, 90], [60, 120], [30, 60]] as const) {
        const x = side === 'L' ? x0 : 160 - x0; // targets on her own side
        const { a, f } = armTo(side, x, y);
        const p = makePose(side === 'L' ? { aL: a, fL: f } : { aR: a, fR: f });
        const [hx, hy] = handPos(p, side);
        expect(hx).toBeCloseTo(x, 2);
        expect(hy).toBeCloseTo(y, 2);
      }
    }
    expect(ARM_UPPER + ARM_FORE).toBe(54);
  });
  it('the feet stay planted: the ankle is on its target for every pose of every motion', () => {
    for (const id of ALL) {
      for (const p of loop(id, 60)) {
        for (const side of ['L', 'R'] as const) {
          const g = legAngles(p, side);
          expect(Number.isFinite(g.thigh + g.knee + g.foot)).toBe(true);
          // the shoe keeps its angle to the ground: thigh + knee + foot = 0
          expect(g.thigh + g.knee + g.foot).toBeCloseTo(0, 6);
          // the leg is long enough for the pose (otherwise the foot would be pulled off the floor)
          expect(g.reach, `${id}: leg too short for the pose (the foot would leave the floor)`).toBeLessThanOrEqual(LEG_UPPER + LEG_LOWER + 1.5); // at most 1.5 px of 'hover' when the leg is fully stretched
        }
      }
    }
  });
});

describe('pose blending', () => {
  it('lerps every key and takes the short way round for the turn', () => {
    const a = makePose({ aL: 10, yaw: 350, crouch: 4 });
    const b = makePose({ aL: 30, yaw: 10, crouch: 8 });
    expect(lerpPose(a, b, 0)).toEqual(a);
    expect(lerpPose(a, b, 1).aL).toBe(30);
    const m = lerpPose(a, b, 0.5);
    expect(m.aL).toBe(20);
    expect(m.crouch).toBe(6);
    expect(((m.yaw % 360) + 360) % 360).toBeCloseTo(0, 6);
    expect(lerpPose(makePose({ yaw: 0 }), makePose({ yaw: 360 }), 0.5).yaw).toBeCloseTo(0, 6);
  });
  it('REST has every key and POSE_KEYS lists them', () => {
    expect(POSE_KEYS.length).toBe(Object.keys(REST).length);
  });
});

describe('the motions', () => {
  it('there is one for each dance move, the idle bounce and every card move', () => {
    for (const id of DANCE_MOVE_IDS) expect(DANCE_MOTIONS[id]).toBeDefined();
    expect(DANCE_MOTIONS.idle).toBeDefined();
    for (const id of MOVE_IDS) expect(CARD_MOTIONS[id]).toBeDefined();
    expect(ALL.length).toBe(11 + 6);
  });

  it('loop lengths are whole beats (1, 2, 4 or 8) so they stay on the beat at any tempo', () => {
    for (const id of ALL) expect([1, 2, 4, 8]).toContain(motionOf(id).beats);
  });

  it('are finite and inside sane limits (no limb flips, no squashed-flat body)', () => {
    for (const id of ALL) {
      for (const p of loop(id)) {
        for (const k of POSE_KEYS) expect(Number.isFinite(p[k]), `${id}.${k}`).toBe(true);
        expect(p.aL).toBeGreaterThan(-35);
        expect(p.aL).toBeLessThan(175);
        expect(p.aR).toBeGreaterThan(-35);
        expect(p.aR).toBeLessThan(175);
        expect(Math.abs(p.fL)).toBeLessThan(150);
        expect(Math.abs(p.fR)).toBeLessThan(150);
        expect(p.sy).toBeGreaterThan(0.8);
        expect(p.sy).toBeLessThan(1.2);
        expect(p.sx).toBeGreaterThan(0.88);
        expect(p.sx).toBeLessThan(1.2);
        expect(p.y).toBeGreaterThan(-50);
        expect(p.y).toBeLessThanOrEqual(0.0001);
        expect(p.crouch).toBeGreaterThan(-16);
        expect(p.crouch).toBeLessThan(46);
        expect(p.mouth).toBeGreaterThanOrEqual(0);
        expect(p.mouth).toBeLessThanOrEqual(1);
        expect(p.joy).toBeGreaterThanOrEqual(0);
        expect(p.joy).toBeLessThanOrEqual(1);
        expect(Math.abs(p.hipX)).toBeLessThan(14);
        expect(Math.abs(p.torso)).toBeLessThan(12);
        expect(Math.abs(p.head)).toBeLessThan(14);
        expect(p.fyL).toBeGreaterThanOrEqual(0);
        expect(p.fyR).toBeGreaterThanOrEqual(0);
        expect(p.fyL).toBeLessThan(30);
      }
    }
  });

  it('loop seamlessly: the last frame meets the first', () => {
    for (const id of ALL) {
      const a = motionPose(id, 0);
      const b = motionPose(id, 1);
      for (const k of POSE_KEYS) {
        const tol = k === 'yaw' ? 1e-6 : 1e-6 + 0.002 * (Math.abs(a[k]) + 1);
        const d = k === 'yaw' ? Math.abs((((a.yaw - b.yaw) % 360) + 540) % 360 - 180) : Math.abs(a[k] - b[k]);
        expect(d, `${id}.${k}: ${a[k]} vs ${b[k]}`).toBeLessThan(tol + 0.05);
      }
    }
  });

  it('move smoothly: no key jumps between neighbouring frames (1/120 of a loop is at most a fraction of a beat)', () => {
    const steps = 480;
    const limit: Partial<Record<keyof Pose, number>> = { aL: 22, aR: 22, fL: 24, fR: 24, yaw: 14, crouch: 5, y: 6, fyL: 5, fyR: 5, hipX: 2.5, torso: 2.5, head: 3 };
    for (const id of ALL) {
      const m = motionOf(id);
      const ps = loop(id, steps);
      // the limits are per 1/120 of a beat; one sample here is 1/framesPerBeat of a beat
      const per = 120 / (steps / m.beats);
      for (let i = 1; i < ps.length; i++) {
        for (const k of Object.keys(limit) as (keyof Pose)[]) {
          const d = k === 'yaw' ? Math.abs((((ps[i]!.yaw - ps[i - 1]!.yaw) % 360) + 540) % 360 - 180) : Math.abs(ps[i]![k] - ps[i - 1]![k]);
          expect(d, `${id}.${k} at ${i}`).toBeLessThan(limit[k]! * per);
        }
      }
    }
  });

  it('hit on the beat: phase 0 is the clap, the landing, the stomp', () => {
    expect(motionPose('clap', 0).fxClap).toBeCloseTo(1, 6);
    expect(motionPose('clap', 0).aL).toBeLessThan(40); // hands together
    expect(motionPose('clap', 0.25).aL).toBeGreaterThan(60); // wide open before the next clap
    expect(motionPose('jump', 0).y).toBeCloseTo(0, 6); // on the ground
    expect(motionPose('jump', 0.5).y).toBeLessThan(-35); // apex in the middle of the beat
    expect(motionPose('jump', 0.12).sy).toBeLessThan(0.92); // squash on the landing
    expect(motionPose('jump', 0.3).sy).toBeGreaterThan(1.02); // stretch on the way up
    expect(motionPose('stomp', 0).fxStompL).toBeCloseTo(1, 6);
    expect(motionPose('stomp', 0.5).fxStompR).toBeCloseTo(1, 6);
    expect(motionPose('stomp', 0).fyL).toBeCloseTo(0, 6); // the foot lands on the beat
    expect(motionPose('stomp', 0.75).fyL).toBeGreaterThan(8); // lifted before the beat (anticipation)
    expect(motionPose('squat', 0).crouch).toBeGreaterThan(25);
    expect(motionPose('squat', 0.5).crouch).toBeLessThan(2);
    expect(motionPose('handsUp', 0).aL).toBeGreaterThan(140);
    expect(motionPose('spin', 0.5).yaw).toBeCloseTo(180, 0); // her back to us in the middle
    expect(motionPose('bird', 0).aL).toBeGreaterThan(110);
    expect(motionPose('bird', 0.25).aL).toBeLessThan(60);
  });

  it('each dance move reads clearly: its loop spans a clear range on its signature channels', () => {
    const range = (id: MotionId, k: keyof Pose) => {
      const v = loop(id, 120).map((p) => p[k]);
      return Math.max(...v) - Math.min(...v);
    };
    expect(range('clap', 'aL')).toBeGreaterThan(50);
    expect(range('jump', 'y')).toBeGreaterThan(35);
    expect(range('spin', 'yaw')).toBeGreaterThan(300);
    expect(range('wave', 'fR')).toBeGreaterThan(50);
    expect(range('stomp', 'fyL')).toBeGreaterThan(15);
    expect(range('stomp', 'fyR')).toBeGreaterThan(15);
    expect(range('handsUp', 'aL')).toBeGreaterThan(35);
    expect(range('wiggle', 'hipX')).toBeGreaterThan(15);
    expect(range('squat', 'crouch')).toBeGreaterThan(28);
    expect(range('bird', 'aL')).toBeGreaterThan(70);
    expect(loop('bird')[0]!.wing).toBe(1);
    expect(range('tiptoe', 'fyL')).toBeGreaterThan(6);
    expect(Math.min(...loop('tiptoe').map((p) => p.toeL))).toBe(1);
    // the idle bounce is livelier than standing still, calmer than a dance move
    expect(range('idle', 'crouch')).toBeGreaterThan(3);
    expect(range('idle', 'y')).toBeGreaterThan(8);
  });

  it('the moves are all different from each other (signature poses are far apart)', () => {
    const feat = (p: Pose) => [p.aL, p.aR, p.fL, p.fR, p.crouch * 2, p.y * 2, p.fyL * 2, p.fyR * 2, p.hipX * 3, p.yaw / 3, p.fxL * 2, p.toeL * 20];
    const sigs = DANCE_MOVE_IDS.map((id) => ({ id, f: feat(settledPoses(id, [motionOf(id).sig])[0]!) }));
    for (let i = 0; i < sigs.length; i++) {
      for (let j = i + 1; j < sigs.length; j++) {
        const d = Math.hypot(...sigs[i]!.f.map((v, k) => v - sigs[j]!.f[k]!));
        expect(d, `${sigs[i]!.id} vs ${sigs[j]!.id}`).toBeGreaterThan(18);
      }
    }
  });

  it('the face gets bigger on big moves (open mouth / squint on the jumps and cheers)', () => {
    const maxMouth = (id: MotionId) => Math.max(...loop(id, 60).map((p) => p.mouth));
    expect(maxMouth('jump')).toBeGreaterThan(0.7);
    expect(maxMouth('handsUp')).toBeGreaterThan(0.8);
    expect(maxMouth('idle')).toBeLessThan(maxMouth('jump'));
    expect(Math.max(...loop('handsUp', 60).map((p) => p.joy))).toBeGreaterThan(0.6);
  });
});

describe('GirlAnimator', () => {
  const SPB = 0.55;
  /** Run an animator for `seconds` at 60 fps and return all the poses. */
  function run(a: GirlAnimator, seconds: number, t0 = 0): Pose[] {
    const out: Pose[] = [];
    for (let t = t0; t < t0 + seconds; t += 1 / 60) out.push({ ...a.update(t / SPB, t) });
    return out;
  }

  it('follows the beat: a move started on beat 4 has its phase 0 there, whatever the tempo', () => {
    const a = new GirlAnimator({ blink: false, life: false });
    a.setMotion('jump', 4);
    expect(a.basePose(4).y).toBeCloseTo(0, 6);
    expect(a.basePose(4.5).y).toBeLessThan(-35);
    expect(a.basePose(5).y).toBeCloseTo(0, 6);
    expect(a.basePose(7.5).y).toBeCloseTo(a.basePose(4.5).y, 9); // same phase, 3 beats later
    const b = new GirlAnimator({ blink: false, life: false });
    b.setMotion('wiggle', 3);
    expect(b.basePose(3).hipX).toBeCloseTo(b.basePose(7).hipX, 9); // 2-beat loop
  });

  it('blends between moves over ~0.4 s with no jump in any key', () => {
    const a = new GirlAnimator({ blink: false, life: false });
    a.setMotion('clap', 0);
    const before = run(a, 2);
    a.setMotion('squat', Math.ceil(2 / SPB));
    expect(a.blendProgress).toBe(0);
    const after = run(a, 1.2, 2);
    // continuity at the switch
    const last = before[before.length - 1]!;
    const first = after[0]!;
    for (const k of ['aL', 'crouch', 'y', 'hipX', 'fxL', 'torso', 'head'] as const) expect(Math.abs(first[k] - last[k]), k).toBeLessThan(4);
    // largest frame-to-frame change while blending stays small (no pop)
    let worst = 0;
    for (let i = 1; i < after.length; i++) worst = Math.max(worst, Math.abs(after[i]!.crouch - after[i - 1]!.crouch), Math.abs(after[i]!.aL - after[i - 1]!.aL) / 4);
    expect(worst).toBeLessThan(3);
    expect(a.blendProgress).toBe(1);
    expect(BLEND_SECONDS).toBeGreaterThanOrEqual(0.3);
    expect(BLEND_SECONDS).toBeLessThanOrEqual(0.5);
    // at 0.2 s the pose is in between
    const mid = after[12]!;
    expect(mid.crouch).toBeGreaterThan(-5);
  });

  it('blend duration is ~0.4 s of wall time at every tempo', () => {
    const a = new GirlAnimator({ blink: false, life: false });
    a.setMotion('idle', 0);
    run(a, 1);
    a.setMotion('jump', 2);
    let t = 1;
    while (a.blendProgress < 1 && t < 3) {
      a.update(t / 0.4, t);
      t += 1 / 60;
    }
    expect(t - 1).toBeGreaterThan(0.38);
    expect(t - 1).toBeLessThan(0.47);
  });

  it('secondary motion: pigtails swing and settle, the skirt trails the hips and flares in a spin', () => {
    const a = new GirlAnimator({ blink: false, life: false });
    a.setMotion('jump', 0);
    const ps = run(a, 4);
    const pigs = ps.map((p) => p.pigL);
    expect(Math.max(...pigs) - Math.min(...pigs)).toBeGreaterThan(5);
    for (const p of ps) {
      expect(Math.abs(p.pigL)).toBeLessThanOrEqual(28);
      expect(Math.abs(p.pigR)).toBeLessThanOrEqual(28);
      expect(p.skirtSy).toBeGreaterThanOrEqual(0.86);
      expect(p.skirtSy).toBeLessThanOrEqual(1.14);
    }
    // settles when the move stops changing: idle without life ends in small swings
    const s = new GirlAnimator({ blink: false, life: false });
    s.setMotion('spin', 0);
    const sp = run(s, 3);
    expect(Math.max(...sp.map((p) => p.flare))).toBeGreaterThan(1.15);
    const b = new GirlAnimator({ blink: false, life: false });
    b.setMotion('tiptoe', 0);
    const bp = run(b, 6).slice(-120);
    expect(Math.max(...bp.map((p) => p.flare))).toBeLessThan(1.1);
  });

  it('the bunny ears flop', () => {
    const a = new GirlAnimator({ blink: false, life: false });
    a.setMotion('card:bunny', 0);
    const e = run(a, 3).map((p) => p.ears);
    expect(Math.max(...e) - Math.min(...e)).toBeGreaterThan(4);
  });

  it('blinks every few seconds (and only briefly), deterministic for a seed', () => {
    const blinks = (seed: number) => {
      const a = new GirlAnimator({ seed, life: false });
      a.setMotion('idle', 0);
      const ps = run(a, 40);
      let n = 0;
      let longest = 0;
      let cur = 0;
      ps.forEach((p, i) => {
        expect(p.blink).toBeGreaterThanOrEqual(0);
        expect(p.blink).toBeLessThanOrEqual(1);
        if (p.blink > 0.5 && !(i > 0 && ps[i - 1]!.blink > 0.5)) n++;
        if (p.blink > 0) cur++;
        else {
          longest = Math.max(longest, cur);
          cur = 0;
        }
      });
      return { n, longest };
    };
    const r = blinks(3);
    expect(r.n).toBeGreaterThanOrEqual(6);
    expect(r.n).toBeLessThanOrEqual(20);
    expect(r.longest).toBeLessThanOrEqual(14); // < 0.25 s
    expect(blinks(3)).toEqual(r);
    // no blinks when switched off (debug sheet)
    const off = new GirlAnimator({ blink: false });
    off.setMotion('idle', 0);
    expect(Math.max(...run(off, 20).map((p) => p.blink))).toBe(0);
  });

  it('settledPoses is deterministic (the contact sheet and static figures)', () => {
    for (const id of DANCE_MOVE_IDS) {
      const a = settledPoses(id, [0, 0.25, 0.5, 0.75]);
      const b = settledPoses(id, [0, 0.25, 0.5, 0.75]);
      expect(a).toEqual(b);
      expect(a.length).toBe(4);
      expect(a.every((p) => p.blink === 0)).toBe(true);
    }
  });
});

describe('BeatClock', () => {
  it('runs continuously between beats, never ahead of the next beat, never backwards', () => {
    const c = new BeatClock();
    expect(c.pos(100)).toBe(0);
    c.sync(4, 0.5, 1000);
    expect(c.pos(1000)).toBeCloseTo(4, 9);
    expect(c.pos(1250)).toBeCloseTo(4.5, 9);
    expect(c.pos(5000)).toBeCloseTo(5, 9); // waits for the next beat
    c.sync(5, 0.5, 1010); // the beat arrives a little late
    expect(c.pos(1010)).toBeCloseTo(5, 9);
    c.sync(6, 0.5, 1490); // ... and the next a little early: it must not go back
    expect(c.pos(1490)).toBeGreaterThanOrEqual(5.9);
    const seq = [1495, 1600, 1800].map((t) => c.pos(t));
    expect(seq).toEqual([...seq].sort((a, b) => a - b));
  });

  it('pause freezes the position, resume continues from there', () => {
    const c = new BeatClock();
    c.sync(2, 1, 0);
    expect(c.pos(400)).toBeCloseTo(2.4, 9);
    c.setPaused(true, 400);
    expect(c.pos(9000)).toBeCloseTo(2.4, 9);
    c.setPaused(false, 9000);
    expect(c.pos(9000)).toBeCloseTo(2.4, 9);
    expect(c.pos(9300)).toBeCloseTo(2.7, 9);
  });
});

describe('girl markup', () => {
  const names = (svg: string) => [...svg.matchAll(/data-r="(\w+)"/g)].map((m) => m[1]!);

  it('has a node for every transform / opacity the renderer writes', () => {
    const svg = girlSvg();
    const have = new Set(names(svg));
    const r = renderPose(makePose());
    for (const k of Object.keys(r.t)) expect(have.has(k), `transform part ${k}`).toBe(true);
    for (const k of Object.keys(r.o)) expect(have.has(k), `opacity part ${k}`).toBe(true);
  });

  it('only ever writes transforms and opacities (no layout properties)', () => {
    const r = renderPose(makePose({ crouch: 20, yaw: 120, aL: 100, mouth: 0.7 }));
    for (const v of Object.values(r.t)) expect(v).toMatch(/^translate\(.+\) rotate\(.+\) scale\(.+\)$/);
    for (const v of Object.values(r.o)) expect(v >= 0 && v <= 1).toBe(true);
  });

  it('no tag carries two style attributes (the browser would drop the second)', () => {
    for (const svg of [girlSvg(), girlSvg({ variant: 'bunny' }), girlSvg({ variant: 'frog' }), danceKidSvg('jump', { frozen: true })]) {
      expect(svg).not.toMatch(/<[^>]*\sstyle="[^"]*"[^>]*\sstyle=/);
      expect(svg).not.toMatch(/opacity:[0-9.]+transform/); // missing semicolon
    }
  });

  it('bakes a pose into static markup (frozen figures)', () => {
    const svg = girlSvg({ pose: makePose({ crouch: 20, aL: 120, mouth: 0.9, joy: 1 }) });
    const root = /data-r="root" style="([^"]*)"/.exec(svg)![1]!;
    expect(root).toContain('transform:');
    expect(/data-r="legL" style="([^"]*)"/.exec(svg)![1]).toContain('translate(0px,20px)');
    expect(/data-r="mouthOpen" style="([^"]*)"/.exec(svg)![1]).toContain('opacity:1');
    expect(/data-r="joyEyes" style="([^"]*)"/.exec(svg)![1]).toContain('opacity:1');
    expect(/data-r="smile" style="([^"]*)"/.exec(svg)![1]).toContain('opacity:0');
  });

  it('turning away shows the back of her head', () => {
    const back = renderPose(makePose({ yaw: 180 })).o;
    expect(back.back).toBe(1);
    expect(back.faceO).toBe(0);
    const front = renderPose(makePose({ yaw: 0 })).o;
    expect(front.back).toBe(0);
    expect(front.faceO).toBe(1);
  });

  it('dance figures keep the class names the tests and screenshots read', () => {
    for (const id of [...DANCE_MOVE_IDS, 'idle'] as const) {
      const live = danceKidSvg(id);
      const still = danceKidSvg(id, { frozen: true });
      expect(live.startsWith('<svg')).toBe(true);
      expect(live).toContain(`dance-${id}`);
      expect(live).not.toContain('frozen');
      expect(still).toContain('frozen');
    }
  });

  it('the move-card kid is the same rig: bunny ears, frog dress', () => {
    for (const m of MOVE_IDS) {
      const svg = kidSvg(m);
      expect(svg).toContain(`move-${m}`);
      expect(names(svg)).toContain('legL');
    }
    expect(/data-r="ears" style="([^"]*)"/.exec(kidSvg('bunny'))![1]).not.toContain('opacity:0');
    expect(/data-r="ears" style="([^"]*)"/.exec(kidSvg('jump'))![1]).toContain('opacity:0');
    expect(kidSvg('frog')).toContain('#7fcf6e');
    expect(kidSvg('jump')).not.toContain('#7fcf6e');
  });
});
