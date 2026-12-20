/**
 * Pose table + forward kinematics for the yoga girl rig (src/art/yogaGirl.ts).
 *
 * Angles are WORLD angles in CSS `rotate()` degrees (clockwise on screen):
 *  - limbs: 0 = pointing down, +90 = pointing screen-left, 180 = up, -90 = screen-right;
 *  - torso / head: 0 = upright, +90 = pointing right (the floor poses face right).
 * The solver turns them into joint-local CSS transforms, lowers the body so the lowest
 * point touches the floor, centres it, and optionally stretches the arms to reach the floor.
 */
import type { FigurePoseId } from '../data/yoga';
import type { StatueId } from '../data/statues';

/** Anything the rig can show: a yoga pose or a freeze-dance statue. */
export type RigPoseId = FigurePoseId | StatueId;

export interface PoseSpec {
  /** Body-width foreshortening for side views (1 = front view). */
  k?: number;
  /** Torso world angle. */
  t: number;
  /** Head world angle. */
  h: number;
  /** [upper arm, forearm] world angles of the screen-left / screen-right arm. */
  aL: [number, number];
  aR: [number, number];
  /** Arm stretch (0 = normal length). */
  e?: number;
  /** Stretch the arms (per arm) so the hands reach the floor. */
  floorArms?: boolean;
  /** Side views: how much of the shoulder width stays (1 = front view); pulls both shoulders together. */
  sw?: number;
  /** [thigh, shin] world angles. */
  lL: [number, number];
  lR: [number, number];
  /** Pull the hips together (side views), in units. */
  legShift?: number;
  /** Lower the torso relative to the legs (sitting on heels / on the floor). */
  drop?: number;
  /** Fixed horizontal offset (default: centre the bounding box). */
  dx?: number;
  hump?: number;
  shell?: number;
  /** Draw the legs in front of the dress (sitting poses). */
  front?: number;
  mane?: number;
  mouth?: 'smile' | 'open';
  eyes?: 'open' | 'closed';
  /** Lower the hips (legs) together with the torso (sitting poses). */
  legDrop?: number;
  /** Leg stretch (0 = normal length): longer legs for the sitting butterfly. */
  le?: number;
  /**
   * Screen-left leg given by its knee and ankle offsets from the hip (the right leg mirrors it): the angles and the
   * thigh / shin stretch follow, so the foot can stay planted while the knee moves.
   */
  kick?: { k: V; f: V };
  /** `false`: only the screen-left leg follows `kick` (flamingo); the right leg keeps lL/lR angles. */
  kickMirror?: boolean;
  /** Per-arm stretch overriding `e`. */
  eL?: number;
  eR?: number;
  /**
   * Hand targets (torso-local coordinates, or 'foot' = the foot of the same side). The arms are then
   * solved with 2-link IK (elbows out to the sides) and stretched when the target is out of reach.
   */
  aim?: { L?: V | 'foot' | 'knee'; R?: V | 'foot' | 'knee' };
  /** Outward / vertical offset of the 'foot' targets (hands beside the feet). */
  aimOff?: V;
  /** A second pose of the same figure the CSS blends to (knee flap, branches opening on the inhale). */
  alt?: Partial<PoseSpec>;
  /** Overlays: butterfly wings, tree trunk + crown, hero cape, robot antenna, hands on top of the head. */
  wings?: number;
  tree?: number;
  cape?: number;
  antenna?: number;
  /** Hand copies in front of the shoes (holding the feet). */
  clasp?: number;
  /** Draw the arms in front of the head (hands on the cheeks / on the head). */
  armsFront?: number;
}

export const POSES: Record<FigurePoseId, PoseSpec> = {
  stand: { t: 0, h: 0, aL: [12, 12], aR: [-12, -12], e: 0.05, lL: [0, 0], lR: [0, 0], dx: 0 },
  mountain: { t: 0, h: 0, aL: [181, 205], aR: [-181, -205], e: 0.5, lL: [-7, -3], lR: [7, 3], dx: 0 },
  tree: {
    t: 0, h: 0, aL: [184, 197], aR: [-184, -197], e: 0.8, lL: [0, 0], lR: [0, 0], kick: { k: [-34, 12], f: [-6, 29] }, kickMirror: false, legShift: 11, dx: 0, tree: 1,
    alt: { aL: [152, 170], aR: [-152, -170], e: 0.32 },
  },
  cat: { k: 0.55, sw: 0.25, t: 82, h: 36, aL: [0, 0], aR: [-8, -8], floorArms: true, lL: [0, 92], lR: [-2, 88], legShift: 6, hump: 1, mouth: 'smile' },
  dog: { k: 0.6, sw: 0.25, t: 106, h: 92, aL: [-8, -8], aR: [-14, -14], floorArms: true, lL: [16, 16], lR: [20, 20], legShift: 5 },
  snake: { k: 0.55, sw: 0.25, t: 60, h: 8, aL: [0, 0], aR: [-14, -14], floorArms: true, lL: [84, 86], lR: [80, 84], legShift: 6 },
  butterfly: {
    t: 0, h: 0, aL: [0, 0], aR: [0, 0], lL: [0, 0], lR: [0, 0], kick: { k: [-34, 24], f: [4, 38] }, legShift: 5, drop: 16, legDrop: 12, front: 1, dx: 0, wings: 1, clasp: 1, aim: { L: 'foot', R: 'foot' }, aimOff: [5, -2.5],
    alt: { kick: { k: [-36, 5], f: [4, 31] } },
  },
  frog: { t: 8, h: 0, aL: [-8, -8], aR: [8, 8], floorArms: true, lL: [100, -5], lR: [-100, 5], drop: 15, dx: 0 },
  turtle: { k: 0.6, sw: 0.4, t: 70, h: 95, aL: [95, 95], aR: [93, 93], lL: [-78, 92], lR: [-76, 90], legShift: 6, shell: 1, eyes: 'closed' },
  lion: { t: 0, h: 0, aL: [-4, -4], aR: [4, 4], e: 0.4, lL: [0, 180], lR: [0, 180], mouth: 'open', mane: 1, dx: 0 },
  elephant: { k: 0.7, sw: 0.35, t: 100, h: 128, aL: [0, 0], aR: [-2, -2], e: 0.1, lL: [4, 4], lR: [-4, -4], legShift: 4 },
  star: { t: 0, h: 0, aL: [125, 125], aR: [-125, -125], e: 0.2, lL: [22, 22], lR: [-22, -22], dx: 0 },
  starLying: { t: -90, h: -90, aL: [35, 35], aR: [145, 145], e: 0.2, lL: [-68, -68], lR: [-112, -112], eyes: 'closed' },
};

/**
 * Freeze-dance statues (the rig, front view). World angles as above (0 = down, 90 = screen-left, 180 = up).
 */
export const STATUES: Record<StatueId, PoseSpec> = {
  starUp: { t: 0, h: 0, aL: [143, 150], aR: [-143, -150], e: 0.22, lL: [24, 24], lR: [-24, -24], dx: 0, mouth: 'open' },
  flamingo: { t: 0, h: -6, aL: [104, 112], aR: [-104, -112], e: 0.12, lL: [0, 0], lR: [0, 0], kick: { k: [-34, -6], f: [-30, 22] }, kickMirror: false, legShift: 11, dx: 0 },
  handsHead: { t: 0, h: 0, aL: [118, 212], aR: [-118, -212], e: 0.12, lL: [8, 8], lR: [-8, -8], dx: 0, armsFront: 1 },
  airplane: { t: 10, h: 10, aL: [96, 96], aR: [-84, -84], e: 0.18, lL: [3, 3], lR: [-3, -3], dx: 0 },
  hero: { t: 0, h: -4, aL: [58, -16], aR: [-58, 16], lL: [12, 12], lR: [-12, -12], dx: 0, cape: 1 },
  ball: { t: 0, h: 28, aL: [0, 0], aR: [0, 0], lL: [168, -8], lR: [-168, 8], legShift: 11, drop: 40, legDrop: 40, front: 1, dx: 0, eyes: 'closed', aim: { L: 'knee', R: 'knee' }, aimOff: [13, 4] },
  scarecrow: { t: 0, h: -22, aL: [92, 62], aR: [-92, -62], e: 0.1, lL: [4, 4], lR: [-4, -4], dx: 0 },
  robot: { t: 0, h: 0, aL: [90, 180], aR: [-90, -180], e: 0.05, lL: [3, 3], lR: [-3, -3], dx: 0, antenna: 1 },
  surprised: { t: 0, h: 0, aL: [100, 215], aR: [-100, -215], lL: [6, 6], lR: [-6, -6], dx: 0, mouth: 'open', armsFront: 1 },
  ballerina: { t: 0, h: 6, aL: [150, 215], aR: [-150, -215], e: 0.4, lL: [3, 3], lR: [-45, 40], legShift: 3, dx: 0, armsFront: 1 },
};

export function specFor(id: RigPoseId): PoseSpec {
  return (POSES as Record<string, PoseSpec>)[id] ?? (STATUES as Record<string, PoseSpec>)[id]!;
}

/* ---------- rig geometry (standing, front view; matches dancer.ts) ---------- */
export const FLOOR_Y = 199;
export const HIP_C: V = [80, 136];
export const NECK: V = [80, 76];
export const SHOULDER_L: V = [63, 86];
export const SHOULDER_R: V = [97, 86];
export const HIP_L = 69;
export const HIP_R = 91;
export const UPPER_ARM = 27;
export const FORE_ARM = 25;
export const HAND_OFF = 27;
export const THIGH = 26;
export const SHIN = 25;

export type V = [number, number];
const rad = (a: number) => (a * Math.PI) / 180;
export const rot = (a: number, [x, y]: V): V => [x * Math.cos(rad(a)) - y * Math.sin(rad(a)), x * Math.sin(rad(a)) + y * Math.cos(rad(a))];
/** Unit vector of a limb pointing at world angle `a` (0 = down). */
export const dir = (a: number): V => [-Math.sin(rad(a)), Math.cos(rad(a))];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
const mul = (a: V, s: number): V => [a[0] * s, a[1] * s];

export interface Solved {
  /** CSS transform per rig part (`data-p`). */
  parts: Record<string, string>;
  /** The same parts in the alternate pose (knees up / branches open); equal to `parts` when there is none. */
  alt: Record<string, string>;
  /** Opacity per optional element (`data-o`). */
  opacity: Record<string, number>;
  /** Floor shadow: centre x and width scale. */
  shadow: { x: number; sx: number };
  /** Key joints in world coordinates (for tests / debugging). */
  joints: Record<string, V>;
  /** Same joints of the alternate pose. */
  altJoints: Record<string, V>;
  /** Names of the points touching the floor (within 2 units). */
  contacts: string[];
  bbox: [number, number, number, number];
}

interface Pt {
  name: string;
  p: V;
  /** Half extents used for the floor / bbox. */
  rx: number;
  ry: number;
}

/** Forward kinematics: every drawn point with its extent, for a given pose and offset. */
function fk(spec: PoseSpec, dx: number, dy: number, eL: number, eR: number, geo: LegGeo = legGeo(spec).geo): Pt[] {
  const k = spec.k ?? 1;
  const drop = spec.drop ?? 0;
  const legDrop = spec.legDrop ?? 0;
  const shift = spec.legShift ?? 0;
  const pts: Pt[] = [];
  const H: V = [HIP_C[0] + dx, HIP_C[1] + dy + drop];
  const toWorld = (p: V): V => add(H, rot(spec.t, [(p[0] - HIP_C[0]) * k, p[1] - HIP_C[1]]));
  // dress corners
  for (const [i, c] of ([[64, 80], [96, 80], [113, 134], [47, 134]] as V[]).entries()) pts.push({ name: `dress${i}`, p: toWorld(c), rx: 2, ry: 2 });
  const neck = toWorld(NECK);
  const headC = add(neck, rot(spec.h, [0, -32]));
  pts.push({ name: 'head', p: headC, rx: 31, ry: 31 });
  const arm = (name: string, sh: V, [u, f]: [number, number], e: number) => {
    const s = toWorld(sh);
    const elbow = add(s, mul(dir(u), UPPER_ARM * (1 + e)));
    const hand = add(elbow, mul(dir(f), HAND_OFF + FORE_ARM * e));
    pts.push({ name: `elbow${name}`, p: elbow, rx: 7, ry: 7 }, { name: `hand${name}`, p: hand, rx: 9, ry: 9 });
  };
  const pull = 17 * (1 - (spec.sw ?? 1));
  arm('L', [SHOULDER_L[0] + pull, SHOULDER_L[1]], spec.aL, eL);
  arm('R', [SHOULDER_R[0] - pull, SHOULDER_R[1]], spec.aR, eR);
  const leg = (name: string, hx: number, s: number, [th, sh]: [number, number], lt: number, ls: number) => {
    const hip: V = [hx + s * shift + dx, HIP_C[1] + dy + legDrop];
    const knee = add(hip, mul(dir(th), THIGH * (1 + lt)));
    const ankle = add(knee, mul(dir(sh), SHIN * (1 + ls)));
    const foot = add(ankle, [-3 * s, 5]);
    pts.push({ name: `knee${name}`, p: knee, rx: 8, ry: 8 }, { name: `foot${name}`, p: foot, rx: 15, ry: 8.6 });
  };
  leg('L', HIP_L, 1, spec.lL, geo.lt[0], geo.ls[0]);
  leg('R', HIP_R, -1, spec.lR, geo.lt[1], geo.ls[1]);
  return pts;
}

interface LegGeo { lt: [number, number]; ls: [number, number] }

/** Leg angles and per-leg thigh / shin stretch (from `kick` if present). */
function legGeo(spec: PoseSpec): { spec: PoseSpec; geo: LegGeo } {
  const le = spec.le ?? 0;
  if (!spec.kick) return { spec, geo: { lt: [le, le], ls: [le, le] } };
  const { k, f } = spec.kick;
  const sv: V = [f[0] - k[0], f[1] - k[1]];
  const th = angleOf(k);
  const sh = angleOf(sv);
  const lt = Math.hypot(k[0], k[1]) / THIGH - 1;
  const ls = Math.hypot(sv[0], sv[1]) / SHIN - 1;
  if (spec.kickMirror === false) return { spec: { ...spec, lL: [th, sh] }, geo: { lt: [lt, le], ls: [ls, le] } };
  return { spec: { ...spec, lL: [th, sh], lR: [-th, -sh] }, geo: { lt: [lt, lt], ls: [ls, ls] } };
}

const maxY = (pts: Pt[]) => Math.max(...pts.map((q) => q.p[1] + q.ry));
const f2 = (n: number) => Math.round(n * 100) / 100;
/** World angle of a vector, in the limb convention (0 = down, +90 = left). */
const angleOf = (v: V) => (Math.atan2(-v[0], v[1]) * 180) / Math.PI;

/** Two-link arm IK (elbow bent towards `bend`: +1 = screen-left side); stretches the arm if out of reach. */
export function armIK(shoulder: V, target: V, bend: 1 | -1): { u: number; f: number; e: number } {
  const v: V = [target[0] - shoulder[0], target[1] - shoulder[1]];
  const d = Math.hypot(v[0], v[1]);
  const phi = angleOf(v);
  const reach = UPPER_ARM + HAND_OFF;
  if (d >= reach) return { u: phi, f: phi, e: (d - reach) / (UPPER_ARM + FORE_ARM) };
  const cosA = (UPPER_ARM * UPPER_ARM + d * d - HAND_OFF * HAND_OFF) / (2 * UPPER_ARM * d);
  const A = (Math.acos(Math.max(-1, Math.min(1, cosA))) * 180) / Math.PI;
  const u = phi + bend * A;
  const elbow = add(shoulder, mul(dir(u), UPPER_ARM));
  return { u, f: angleOf([target[0] - elbow[0], target[1] - elbow[1]]), e: 0 };
}

interface Core {
  parts: Record<string, string>;
  pts: Pt[];
  dx: number;
  dy: number;
  eL: number;
  eR: number;
  spec: PoseSpec;
}

/** Resolve `aim` (hand targets) into arm angles / stretch. Targets are in torso-local coordinates. */
function withAim(spec: PoseSpec): PoseSpec {
  if (!spec.aim) return spec;
  const k = spec.k ?? 1;
  const pts = fk(spec, 0, 0, 0, 0);
  const H: V = [HIP_C[0], HIP_C[1] + (spec.drop ?? 0)];
  // world (dx = dy = 0) -> torso-local
  const local = (w: V): V => {
    const r = rot(-spec.t, [w[0] - H[0], w[1] - H[1]]);
    return [HIP_C[0] + r[0] / k, HIP_C[1] + r[1]];
  };
  const pull = 17 * (1 - (spec.sw ?? 1));
  const out: PoseSpec = { ...spec };
  for (const side of ['L', 'R'] as const) {
    const a = spec.aim[side];
    if (!a) continue;
    const off = spec.aimOff ?? [0, 0];
    const target: V = typeof a === 'string' ? (() => { const f = local((pts.find((q) => q.name === `${a}${side}`) as Pt).p); return [f[0] + (side === 'L' ? -off[0] : off[0]), f[1] + off[1]] as V; })() : a;
    const sh: V = side === 'L' ? [SHOULDER_L[0] + pull, SHOULDER_L[1]] : [SHOULDER_R[0] - pull, SHOULDER_R[1]];
    const r = armIK(sh, target, side === 'L' ? 1 : -1);
    if (side === 'L') { out.aL = [r.u + spec.t, r.f + spec.t]; out.eL = r.e; } else { out.aR = [r.u + spec.t, r.f + spec.t]; out.eR = r.e; }
  }
  return out;
}

function solveCore(input: PoseSpec, fixed?: { dx: number; dy: number }): Core {
  const { spec: legged, geo } = legGeo(input);
  const spec = withAim(legged);
  const k = spec.k ?? 1;
  const e = spec.e ?? 0;
  let eL = spec.eL ?? e;
  let eR = spec.eR ?? e;
  // 1. lower the body so the lowest non-arm point touches the floor
  let pts = fk(spec, 0, 0, eL, eR, geo);
  const support = (list: Pt[]) => list.filter((q) => !q.name.startsWith('hand') && !q.name.startsWith('elbow'));
  let dy = fixed ? fixed.dy : FLOOR_Y - maxY(spec.floorArms ? support(pts) : spec.aim ? support(pts) : pts);
  // 2. optionally stretch each arm so its hand reaches the floor (tangent to FLOOR_Y)
  if (spec.floorArms) {
    for (const side of ['L', 'R'] as const) {
      let lo = -0.62;
      let hi = 1.2;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        const probe = fk(spec, 0, dy, side === 'L' ? mid : eL, side === 'R' ? mid : eR, geo);
        const hand = probe.find((q) => q.name === `hand${side}`) as Pt;
        if (hand.p[1] + hand.ry < FLOOR_Y) lo = mid;
        else hi = mid;
      }
      if (side === 'L') eL = (lo + hi) / 2;
      else eR = (lo + hi) / 2;
    }
  }
  pts = fk(spec, 0, dy, eL, eR, geo);
  // 3. horizontal placement
  const minX = Math.min(...pts.map((q) => q.p[0] - q.rx));
  const maxX = Math.max(...pts.map((q) => q.p[0] + q.rx));
  const dx = fixed ? fixed.dx : (spec.dx ?? 80 - (minX + maxX) / 2);
  pts = fk(spec, dx, dy, eL, eR, geo);

  const parts: Record<string, string> = {};
  const drop = spec.drop ?? 0;
  const legDrop = spec.legDrop ?? 0;
  const shift = spec.legShift ?? 0;
  parts.body = `translate(${f2(dx)}px, ${f2(dy)}px)`;
  parts.torso = `translate(0px, ${drop}px) rotate(${spec.t}deg) scale(${k}, 1)`;
  parts.head = `scale(${f2(1 / k)}, 1) rotate(${spec.h - spec.t}deg)`;
  for (const [side, [u, f], ex] of [['L', spec.aL, eL], ['R', spec.aR, eR]] as const) {
    parts[`aU${side}`] = `translate(${side === 'L' ? f2(17 * (1 - (spec.sw ?? 1))) : -f2(17 * (1 - (spec.sw ?? 1)))}px, 0px) scale(${f2(1 / k)}, 1) rotate(${f2(u - spec.t)}deg)`;
    parts[`sU${side}`] = `scaleY(${f2(1 + ex)})`;
    parts[`aF${side}`] = `translate(0px, ${f2(UPPER_ARM * ex)}px) rotate(${f2(f - u)}deg)`;
    parts[`sF${side}`] = `scaleY(${f2(1 + ex)})`;
    parts[`hand${side}`] = `translate(0px, ${f2(FORE_ARM * ex)}px)`;
  }
  for (const [side, s, [th, sh]] of [['L', 1, spec.lL], ['R', -1, spec.lR]] as const) {
    parts[`lg${side}`] = `translate(${s * shift}px, ${legDrop}px) rotate(${th}deg)`;
    const lt = geo.lt[side === 'L' ? 0 : 1];
    const ls = geo.ls[side === 'L' ? 0 : 1];
    parts[`tS${side}`] = `scaleY(${f2(1 + lt)})`;
    parts[`sh${side}`] = `translate(0px, ${f2(THIGH * lt)}px) rotate(${f2(sh - th)}deg)`;
    parts[`sS${side}`] = `scaleY(${f2(1 + ls)})`;
    parts[`ft${side}`] = `translate(0px, ${f2(SHIN * ls)}px) rotate(${f2(-sh)}deg)`;
  }
  parts.hump = `scale(${f2(1 / k)}, 1)`;
  parts.shell = `scale(${f2(1 / k)}, 1)`;
  return { parts, pts, dx, dy, eL, eR, spec };
}

export function solvePose(id: RigPoseId): Solved {
  const spec = specFor(id);
  const base = solveCore(spec);
  const alt = spec.alt ? solveCore({ ...spec, ...spec.alt }, { dx: base.dx, dy: base.dy }) : base;
  const pts = base.pts;
  const bx0 = Math.min(...pts.map((q) => q.p[0] - q.rx));
  const bx1 = Math.max(...pts.map((q) => q.p[0] + q.rx));
  const by0 = Math.min(...pts.map((q) => q.p[1] - q.ry));
  const by1 = maxY(pts);
  const cx = (bx0 + bx1) / 2;
  const shadowW = Math.max(88, bx1 - bx0 + 16);
  const jointsOf = (list: Pt[]) => {
    const joints: Record<string, V> = {};
    for (const q of list) joints[q.name] = [f2(q.p[0]), f2(q.p[1])];
    return joints;
  };
  const contacts = pts.filter((q) => FLOOR_Y - (q.p[1] + q.ry) <= 2.5 && !q.name.startsWith('dress')).map((q) => q.name);
  const armsFront = spec.armsFront ?? 0;
  return {
    parts: base.parts,
    alt: alt.parts,
    opacity: {
      hump: spec.hump ?? 0,
      shell: spec.shell ?? 0,
      mane: spec.mane ?? 0,
      legsF: spec.front ?? 0,
      legsB: 1 - (spec.front ?? 0),
      mouthO: spec.mouth === 'open' ? 1 : 0,
      eyesC: spec.eyes === 'closed' ? 1 : 0,
      wings: spec.wings ?? 0,
      lap: spec.wings ?? 0,
      tree: spec.tree ?? 0,
      cape: spec.cape ?? 0,
      antenna: spec.antenna ?? 0,
      clasp: spec.clasp ?? 0,
      armsF: armsFront,
      armsB: 1 - armsFront,
    },
    shadow: { x: f2(cx - 80), sx: f2(shadowW / 88) },
    joints: jointsOf(pts),
    altJoints: jointsOf(alt.pts),
    contacts,
    bbox: [f2(bx0), f2(by0), f2(bx1), f2(by1)],
  };
}
