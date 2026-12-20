/**
 * The cartoon girl rig: one jointed SVG figure shared by the dance mode ("Táncolj velem!") and the
 * move-card kid. Her pose is a handful of numbers (`Pose`): body squash/stretch, crouch, hip sway,
 * shoulder roll, head bob, face (mouth, squint), two-bone arms and legs (inverse kinematics keeps
 * the feet planted), plus follow-through values for pigtails, skirt and ears.
 *
 * `renderPose` turns a pose into one CSS transform (and opacity) per named part: pure maths, so it
 * can be tested, baked into static markup (frozen figures, icons) or applied every frame by the rig
 * (girlRig.ts). Only `transform` and `opacity` ever change: no layout, no reflow.
 */
import { darken } from './color';
import { P } from './tiles';

export const SKIN = '#FFD3B5';
export const SKIN_LINE = '#DDA384';
export const HAIR = '#7A4B2A';
export const HAIR_LINE = '#5A3519';
export const DRESS = '#FF8FB1';
export const DRESS_LINE = darken(DRESS, 0.25);
export const SHOE = '#E0554F';
export const SHOE_LINE = '#B23B38';
const WING = '#8EC9FF';
const WING_LINE = '#4A90D9';
const FROG = '#7fcf6e';

export const seg = (x1: number, y1: number, x2: number, y2: number, w: number) =>
  `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${SKIN_LINE}" stroke-width="${w + 4}" stroke-linecap="round"/>
   <path d="M${x1} ${y1} L${x2} ${y2}" stroke="${SKIN}" stroke-width="${w}" stroke-linecap="round"/>`;

/* ------------------------------------------------------------------ pose */

export interface Pose {
  /** Whole body: offset (px, y < 0 = up), lean (deg) and squash & stretch about her feet. */
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  /** Turn about the vertical axis in degrees (0 = facing us, 180 = back to us). */
  yaw: number;
  /** Pelvis drop in px (negative = up on the toes); the feet stay planted (leg IK). */
  crouch: number;
  /** Pelvis shifted sideways (px). */
  hipX: number;
  /** Skirt / hips swing about the waist (deg). */
  hips: number;
  /** Upper body lean (deg). */
  torso: number;
  /** Shoulder roll (deg) and shrug (px up). */
  shoulders: number;
  shrug: number;
  /** Head: tilt (deg), shift (px; headY < 0 = up). */
  head: number;
  headX: number;
  headY: number;
  /** Face: mouth 0 = smile .. 1 = wide open, joy 0..1 = happy squint (^ ^), brows raised (px), eyes look sideways (px), blink 0..1. */
  mouth: number;
  joy: number;
  brow: number;
  look: number;
  blink: number;
  /** Arms: upper-arm angle from hanging (deg, outward-positive, 180 = straight up) and the elbow bend (deg, negative folds inward). */
  aL: number;
  fL: number;
  aR: number;
  fR: number;
  /** Feet (ankle targets): sideways offset outward (px) and lift off the ground (px). */
  fxL: number;
  fyL: number;
  fxR: number;
  fyR: number;
  /** Up on the toes 0..1 (the shoe stands on its tip). */
  toeL: number;
  toeR: number;
  /** Follow-through (set by the rig's springs): pigtails and bunny ears (deg), skirt swing (deg), skirt squash (1 = rest), skirt flare (1 = rest). */
  pigL: number;
  pigR: number;
  ears: number;
  skirtRot: number;
  skirtSy: number;
  flare: number;
  /** Effects 0..1: clap sparkle, stomp dust (L / R), spin orbit, bird wings. */
  fxClap: number;
  fxStompL: number;
  fxStompR: number;
  fxSpin: number;
  wing: number;
}

export const REST: Readonly<Pose> = {
  x: 0, y: 0, rot: 0, sx: 1, sy: 1, yaw: 0, crouch: 0, hipX: 0, hips: 0, torso: 0, shoulders: 0, shrug: 0,
  head: 0, headX: 0, headY: 0, mouth: 0, joy: 0, brow: 0, look: 0, blink: 0,
  aL: 14, fL: 0, aR: 14, fR: 0,
  fxL: 0, fyL: 0, fxR: 0, fyR: 0, toeL: 0, toeR: 0,
  pigL: 0, pigR: 0, ears: 0, skirtRot: 0, skirtSy: 1, flare: 1,
  fxClap: 0, fxStompL: 0, fxStompR: 0, fxSpin: 0, wing: 0,
};

export const POSE_KEYS = Object.keys(REST) as (keyof Pose)[];

export function makePose(over: Partial<Pose> = {}): Pose {
  return { ...REST, ...over };
}

/** Angle keys that must blend along the shortest way round. */
const ANGLE_KEYS = new Set<keyof Pose>(['yaw']);

/** Linear blend of two poses (`t` 0 = a, 1 = b); the turn angle takes the short way round. */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = { ...a };
  for (const k of POSE_KEYS) {
    if (ANGLE_KEYS.has(k)) {
      let d = ((((b[k] - a[k]) % 360) + 540) % 360) - 180;
      if (d === -180) d = 180;
      out[k] = a[k] + d * t;
    } else out[k] = a[k] + (b[k] - a[k]) * t;
  }
  return out;
}

/* ------------------------------------------------------------------ geometry */

const SHOULDER_X = { L: 63, R: 97 } as const;
const SHOULDER_Y = 86;
const HIP_X = { L: 69, R: 91 } as const;
const HIP_Y = 136;
export const ARM_UPPER = 27;
export const ARM_FORE = 27;
export const LEG_UPPER = 26;
export const LEG_LOWER = 25;
const ANKLE_Y = 187;
/** How far the heel rises when she stands on her toes (px). */
export const TOE_RISE = 7;
const SIDE = { L: 1, R: -1 } as const;
type Side = 'L' | 'R';
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/**
 * Two-bone solver in a mirrored frame: `u` = distance outward from the root joint, `v` = distance
 * down. Returns the upper angle (from straight down, outward-positive) and the bend of the second
 * bone relative to the first. `bend` +1 pops the middle joint outward (elbows / knees out).
 */
export function twoBone(u: number, v: number, l1: number, l2: number, bend: 1 | -1 = 1): [number, number] {
  const d = Math.max(Math.min(Math.hypot(u, v), (l1 + l2) * 0.9995), Math.abs(l1 - l2) + 0.5, 0.001);
  const phi = Math.atan2(u, v);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const b = Math.acos(Math.max(-1, Math.min(1, (l2 * l2 + d * d - l1 * l1) / (2 * l2 * d))));
  return [deg(phi + bend * a), deg(-bend * (a + b))];
}

/** Arm angles that bring the hand to (x, y) in figure coordinates (hand centre). */
export function armTo(side: Side, x: number, y: number, bend: 1 | -1 = 1): { a: number; f: number } {
  const s = SIDE[side];
  const [a, f] = twoBone(s * (SHOULDER_X[side] - x), y - SHOULDER_Y, ARM_UPPER, ARM_FORE, bend);
  return { a, f };
}

/** Where the hand ends up for the arm angles of a pose (forward kinematics; used by tests and tuning). */
export function handPos(p: Pose, side: Side): [number, number] {
  const s = SIDE[side];
  const a = side === 'L' ? p.aL : p.aR;
  const f = side === 'L' ? p.fL : p.fR;
  const ex = ARM_UPPER * Math.sin(rad(a));
  const ey = ARM_UPPER * Math.cos(rad(a));
  const hx = ex + ARM_FORE * Math.sin(rad(a + f));
  const hy = ey + ARM_FORE * Math.cos(rad(a + f));
  return [SHOULDER_X[side] - s * hx, SHOULDER_Y + hy - p.shrug];
}

interface LegAngles {
  thigh: number;
  knee: number;
  foot: number;
  /** Distance the ankle target is from the hip (px) and the leg's full length: tests check the leg really reaches. */
  reach: number;
}

/** Leg IK in the figure frame: the pelvis sits `crouch` lower (and `hipX` aside), the ankle is on its target. */
export function legAngles(p: Pose, side: Side): LegAngles {
  const s = SIDE[side];
  const fx = side === 'L' ? p.fxL : p.fxR;
  const toe = side === 'L' ? p.toeL : p.toeR;
  // up on the toes the heel (and with it the ankle) is raised by TOE_RISE; the shoe stretches down to keep its tip on the floor
  const lift = (side === 'L' ? p.fyL : p.fyR) + TOE_RISE * toe;
  // mirrored frame: u outward from the hip, v down
  const u = fx + s * p.hipX;
  const v = ANKLE_Y - lift - (HIP_Y + p.crouch);
  const [thigh, rel] = twoBone(u, v, LEG_UPPER, LEG_LOWER, 1);
  return { thigh, knee: rel, foot: -(thigh + rel), reach: Math.hypot(u, v) };
}

/* ------------------------------------------------------------------ rendering a pose */

const f2 = (n: number): string => String(Math.round(n * 100) / 100);
const tf = (x: number, y: number, r: number, sx = 1, sy = 1): string => `translate(${f2(x)}px,${f2(y)}px) rotate(${f2(r)}deg) scale(${f2(sx)},${f2(sy)})`;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export interface Rendered {
  /** CSS transform per part. */
  t: Record<string, string>;
  /** Opacity per part. */
  o: Record<string, number>;
}

/** Transform origins of the parts (user units of the 160 × 210 figure). */
export const ORIGINS: Record<string, [number, number]> = {
  root: [80, 201], shadow: [80, 201],
  legL: [69, 136], legR: [91, 136], shinL: [69, 162], shinR: [91, 162], footL: [69, 187], footR: [91, 187], shoeL: [66, 185], shoeR: [94, 185],
  upper: [80, 136], skirt: [80, 108], shoulders: [80, 86],
  armL: [63, 86], armR: [97, 86], foreL: [63, 113], foreR: [97, 113],
  neck: [80, 76], pigL: [49, 36], pigR: [111, 36], ears: [80, 26],
  eyes: [80, 48], mouthO: [80, 56], browL: [69, 36], browR: [91, 36], face: [80, 48],
  fxClap: [80, 96], fxStompL: [58, 196], fxStompR: [102, 196], fxSpin: [80, 140],
};

export function renderPose(p: Pose): Rendered {
  const t: Record<string, string> = {};
  const o: Record<string, number> = {};
  const cy = Math.cos(rad(p.yaw));
  const sy_ = Math.sin(rad(p.yaw));
  const widthScale = Math.abs(cy) < 0.07 ? (cy < 0 ? -0.07 : 0.07) : cy;
  t.root = tf(p.x, p.y, p.rot, p.sx * widthScale, p.sy);
  // the shadow shrinks and softens as she rises, widens a little on a squash
  const rise = clamp01(-p.y / 60);
  t.shadow = tf(p.x * 0.9, 0, 0, (1 - 0.35 * rise) * (1 + (p.sx - 1) * 1.2), 1 - 0.3 * rise);
  o.shadow = 1 - 0.45 * rise;

  for (const side of ['L', 'R'] as Side[]) {
    const g = legAngles(p, side);
    const toe = side === 'L' ? p.toeL : p.toeR;
    const s = SIDE[side];
    t[`leg${side}`] = tf(p.hipX, p.crouch, s * g.thigh);
    t[`shin${side}`] = tf(0, 0, s * g.knee);
    t[`foot${side}`] = tf(0, 0, s * g.foot);
    t[`shoe${side}`] = tf(0, 0, 0, 1 - 0.3 * toe, 1 + (TOE_RISE / 14.4) * toe);
    const a = side === 'L' ? p.aL : p.aR;
    const fo = side === 'L' ? p.fL : p.fR;
    t[`arm${side}`] = tf(0, 0, s * a);
    t[`fore${side}`] = tf(0, 0, s * fo);
  }

  t.upper = tf(p.hipX, p.crouch, p.torso);
  t.skirt = tf(0, 0, p.hips + p.skirtRot, p.flare / Math.sqrt(p.skirtSy), p.skirtSy);
  t.shoulders = tf(0, -p.shrug, p.shoulders);
  t.neck = tf(p.headX, p.headY, p.head);
  t.pigL = tf(0, 0, p.pigL);
  t.pigR = tf(0, 0, p.pigR);
  t.ears = tf(0, 0, p.ears);
  t.face = tf(p.look + 11 * sy_ * (cy > 0 ? 1 : 0), 0, 0);
  t.eyes = tf(0, 0, 0, 1, Math.max(0.08, 1 - 0.92 * p.blink));
  t.browL = tf(0, -p.brow, 0);
  t.browR = tf(0, -p.brow, 0);
  const open = smoothstep(0.03, 0.16, p.mouth);
  t.mouthO = tf(0, 0, 0, 1, Math.max(0.08, p.mouth));
  o.mouthOpen = open;
  o.smile = 1 - open;
  const joy = smoothstep(0.46, 0.54, p.joy); // the happy squint pops in: no muddy half-open eyes
  o.eyesOpen = (1 - joy) * (cy >= 0 ? 1 : 0);
  o.joyEyes = joy * (cy >= 0 ? 1 : 0);
  o.faceO = cy >= 0 ? 1 : 0;
  o.back = cy >= 0 ? 0 : 1;
  o.fxClap = p.fxClap;
  t.fxClap = tf(0, 0, 0, 0.6 + 0.6 * p.fxClap, 0.6 + 0.6 * p.fxClap);
  o.fxStompL = p.fxStompL;
  o.fxStompR = p.fxStompR;
  t.fxStompL = tf(0, 0, 0, 0.7 + 0.5 * p.fxStompL, 0.7 + 0.5 * p.fxStompL);
  t.fxStompR = tf(0, 0, 0, 0.7 + 0.5 * p.fxStompR, 0.7 + 0.5 * p.fxStompR);
  o.fxSpin = p.fxSpin;
  o.wingL = p.wing;
  o.wingR = p.wing;
  return { t, o };
}

/* ------------------------------------------------------------------ markup */

export type GirlVariant = 'girl' | 'bunny' | 'frog';

const part = (name: string, extra = ''): string => {
  const [ox, oy] = ORIGINS[name] ?? [0, 0];
  return `data-r="${name}" style="transform-origin:${ox}px ${oy}px;${extra ? `${extra};` : ''}"`;
};

function arm(side: Side, dress: string, dressLine: string): string {
  const s = SIDE[side];
  const sx = SHOULDER_X[side];
  const wing = `<path ${part(`wing${side}`, 'opacity:0')} d="M${sx} 84 Q${sx - s * 30} 104 ${sx - s * 16} 152 Q${sx - s * 4} 128 ${sx + s * 6} 108 Z" fill="${WING}" stroke="${WING_LINE}" stroke-width="3.5" stroke-linejoin="round"/>`;
  return `<g ${part(`arm${side}`)}>
    ${wing}${seg(sx, SHOULDER_Y, sx, 113, 11)}
    <g ${part(`fore${side}`)}>${seg(sx, 113, sx, 138, 10)}<circle cx="${sx}" cy="140" r="7.4" fill="${SKIN}" stroke="${SKIN_LINE}" stroke-width="3.2"/></g>
    <circle cx="${sx}" cy="90" r="8.6" fill="${dress}" stroke="${dressLine}" stroke-width="3.4"/></g>`;
}

function leg(side: Side): string {
  const s = SIDE[side];
  const hx = HIP_X[side];
  const sc = hx - s * 3;
  return `<g ${part(`leg${side}`)}>
    ${seg(hx, HIP_Y, hx, 162, 12)}
    <g ${part(`shin${side}`)}>
      ${seg(hx, 162, hx, ANKLE_Y, 11)}
      <g ${part(`foot${side}`)}>
        <g ${part(`shoe${side}`)}><ellipse cx="${sc}" cy="192" rx="13.5" ry="7.2" fill="${SHOE}" stroke="${SHOE_LINE}" stroke-width="3.2"/>
        <path d="M${sc - 8} 189 Q${sc} 186 ${sc + 8} 189" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/></g>
      </g>
    </g></g>`;
}

function pigtail(side: Side): string {
  const flip = side === 'R';
  // drawn for the left (screen) side, mirrored for the right
  const path = `<path d="M49 32 C35 34 25 54 31 74 C35 86 47 84 49 72 C51 60 55 46 49 32 Z" fill="${HAIR}" stroke="${HAIR_LINE}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M40 50 Q36 62 40 74" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M44 34 L38 28 L40 38 Z M54 34 L60 28 L58 38 Z" fill="${P.red}" stroke="${darken(P.red, 0.3)}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="49" cy="34" r="4.6" fill="${P.red}" stroke="${darken(P.red, 0.3)}" stroke-width="2.4"/>`;
  return `<g ${part(`pig${side}`)}>${flip ? `<g transform="translate(160 0) scale(-1 1)">${path}</g>` : path}</g>`;
}

export interface GirlMarkup {
  /** CSS classes of the <svg>. */
  cls?: string;
  variant?: GirlVariant;
  /** Bake this pose into the markup (static figure); default: the rest pose. */
  pose?: Pose;
}

/** The figure as an inline SVG string, posed by `opts.pose` (default: standing). */
export function girlSvg(opts: GirlMarkup = {}): string {
  const variant = opts.variant ?? 'girl';
  const frog = variant === 'frog';
  const bunny = variant === 'bunny';
  const dress = frog ? FROG : DRESS;
  const dressLine = frog ? '#4c9e45' : DRESS_LINE;
  const r = renderPose(opts.pose ?? REST);
  const svg = `<svg class="girl girl-${variant} ${opts.cls ?? ''}" viewBox="0 0 160 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="overflow:visible">
  <ellipse ${part('shadow')} cx="80" cy="201" rx="40" ry="6.5" fill="#5b3a29" opacity=".16"/>
  <g ${part('root')}>
    ${leg('R')}${leg('L')}
    <g ${part('upper')}>
      <path d="M64 80 Q80 72 96 80 L99 114 Q80 120 61 114 Z" fill="${dress}" stroke="${dressLine}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M72 78 Q80 86 88 78" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3.2" stroke-linecap="round"/>
      <g ${part('skirt')}>
        <path d="M58 108 Q80 118 102 108 L119 139 Q109 146 99 141 Q89 147 80 142 Q71 147 61 141 Q51 146 41 139 Z" fill="${dress}" stroke="${dressLine}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M49 129 Q80 143 111 129" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>
        <circle cx="66" cy="121" r="3" fill="#fff" fill-opacity=".7"/><circle cx="95" cy="124" r="3" fill="#fff" fill-opacity=".7"/><circle cx="80" cy="128" r="3" fill="#fff" fill-opacity=".7"/>
      </g>
      <circle cx="80" cy="96" r="4" fill="#fff" fill-opacity=".85"/>
      <g ${part('neck')}>
        <g ${part('ears', bunny ? '' : 'opacity:0')}>
          <ellipse cx="66" cy="-2" rx="8.5" ry="25" fill="#fff" stroke="#D9C9C9" stroke-width="3"/><ellipse cx="66" cy="0" rx="3.6" ry="15" fill="#FFB3C6"/>
          <ellipse cx="94" cy="-2" rx="8.5" ry="25" fill="#fff" stroke="#D9C9C9" stroke-width="3"/><ellipse cx="94" cy="0" rx="3.6" ry="15" fill="#FFB3C6"/>
        </g>
        <g style="opacity:${bunny ? 0 : 1}">${pigtail('L')}${pigtail('R')}</g>
        <ellipse cx="80" cy="41" rx="33" ry="32" fill="${HAIR}" stroke="${HAIR_LINE}" stroke-width="3"/>
        <circle cx="80" cy="44" r="29" fill="${SKIN}" stroke="${SKIN_LINE}" stroke-width="4"/>
        <g ${part('faceO', 'opacity:1')}><g ${part('face')}>
          <path ${part('browL')} d="M62 40 Q69 35 76 39" fill="none" stroke="${HAIR_LINE}" stroke-width="2.8" stroke-linecap="round"/>
          <path ${part('browR')} d="M84 39 Q91 35 98 40" fill="none" stroke="${HAIR_LINE}" stroke-width="2.8" stroke-linecap="round"/>
          <g ${part('eyesOpen', 'opacity:1')}><g ${part('eyes')}><circle cx="69" cy="48" r="4.2" fill="${P.ink}"/><circle cx="91" cy="48" r="4.2" fill="${P.ink}"/><circle cx="70.4" cy="46.4" r="1.3" fill="#fff"/><circle cx="92.4" cy="46.4" r="1.3" fill="#fff"/></g></g>
          <g ${part('joyEyes', 'opacity:0')}><path d="M63.5 50 Q69 42.5 74.5 50 M85.5 50 Q91 42.5 96.5 50" fill="none" stroke="${P.ink}" stroke-width="3.4" stroke-linecap="round"/></g>
          <ellipse cx="60" cy="57" rx="5.5" ry="3.4" fill="#FF8FA3" opacity=".6"/><ellipse cx="100" cy="57" rx="5.5" ry="3.4" fill="#FF8FA3" opacity=".6"/>
          <path ${part('smile', 'opacity:1')} d="M71 58 Q80 68 89 58" fill="none" stroke="${P.ink}" stroke-width="3.4" stroke-linecap="round"/>
          <g ${part('mouthOpen', 'opacity:0')}><g ${part('mouthO')}>
            <path d="M69 56 Q80 53 91 56 Q90 77 80 77 Q70 77 69 56 Z" fill="#B3243F" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>
            <path d="M73 70 Q80 63 87 70 Q86 76 80 76 Q74 76 73 70 Z" fill="#FF8FA3"/>
          </g></g>
        </g></g>
        <g ${part('back', 'opacity:0')}><circle cx="80" cy="44" r="29" fill="${HAIR}" stroke="${HAIR_LINE}" stroke-width="4"/>
          <path d="M66 30 Q80 22 94 30" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="4" stroke-linecap="round"/><circle cx="80" cy="66" r="4.4" fill="${P.red}"/></g>
        <path d="M51 44 Q50 12 80 12.5 Q110 12 109 44 Q97 25 80 28 Q63 25 51 44 Z" fill="${HAIR}" stroke="${HAIR_LINE}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M62 20 Q72 14 82 15" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3.4" stroke-linecap="round"/>
        <g style="opacity:${frog ? 1 : 0}">
          <circle cx="62" cy="15" r="10.5" fill="${P.green}" stroke="${darken(P.green, 0.3)}" stroke-width="3"/><circle cx="98" cy="15" r="10.5" fill="${P.green}" stroke="${darken(P.green, 0.3)}" stroke-width="3"/>
          <circle cx="62" cy="15" r="5.4" fill="#fff"/><circle cx="98" cy="15" r="5.4" fill="#fff"/><circle cx="63" cy="16" r="2.8" fill="${P.ink}"/><circle cx="99" cy="16" r="2.8" fill="${P.ink}"/>
        </g>
      </g>
      <!-- arms in front of the head: raised hands stay visible beside it -->
      <g ${part('shoulders')}>${arm('L', dress, dressLine)}${arm('R', dress, dressLine)}</g>
      <g ${part('fxClap', 'opacity:0')} fill="none" stroke="#FFB300" stroke-width="4" stroke-linecap="round">
        ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0 -13 L0 -22" transform="translate(80 96) rotate(${a})"/>`).join('')}
      </g>
    </g>
  </g>
  <g ${part('fxStompL', 'opacity:0')} fill="none" stroke="#C9A27A" stroke-width="4" stroke-linecap="round"><path d="M42 190 l-12 -6 M40 197 l-14 0 M42 204 l-12 6"/></g>
  <g ${part('fxStompR', 'opacity:0')} fill="none" stroke="#C9A27A" stroke-width="4" stroke-linecap="round"><path d="M118 190 l12 -6 M120 197 l14 0 M118 204 l12 6"/></g>
  <g ${part('fxSpin', 'opacity:0')} fill="none" stroke="#B58CF0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M14 126 Q80 164 146 126" stroke-dasharray="14 12"/><path d="M146 126 L131 128 M146 126 L142 141"/>
    <path d="M146 112 Q80 76 14 112" stroke-dasharray="14 12"/><path d="M14 112 L29 110 M14 112 L18 97"/></g>
  </svg>`;
  return bake(svg, r);
}

/** Write the rendered transforms / opacities into the markup (inline `style`, so the string is a complete static figure). */
function bake(svg: string, r: Rendered): string {
  return svg.replace(/data-r="(\w+)" style="([^"]*)"/g, (_m, name: string, style: string) => {
    let st = style;
    const tr = r.t[name];
    if (tr) st += `transform:${tr};`;
    const op = r.o[name];
    if (op !== undefined) st = st.replace(/opacity:[^;]*;?/g, '') + `opacity:${f2(op)};`;
    return `data-r="${name}" style="${st}"`;
  });
}
