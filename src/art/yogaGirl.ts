/**
 * The yoga girl: the same cartoon girl as the dance mode (dancer.ts), rebuilt as a jointed
 * rig whose pose is a set of per-joint CSS transforms (see yogaPoses.ts). Switching the pose
 * only changes inline `transform`s, so CSS transitions glide the figure into the next pose
 * (~0.8 s ease). Idle motions (sway, hop, knee flap, trunk swing, tongue) live on separate
 * wrapper groups so they never fight the pose transforms. Breathing scales the dress.
 */
import { darken } from './color';
import { P } from './tiles';
import { DRESS, DRESS_LINE, HAIR, SHOE, SHOE_LINE, SKIN, SKIN_LINE, seg } from './dancer';
import { FIGURE_POSE_IDS } from '../data/yoga';
import { STATUE_IDS, type StatueId } from '../data/statues';
import { HIP_L, HIP_R, SHOULDER_L, SHOULDER_R, solvePose, type RigPoseId, type Solved } from './yogaPoses';

const O = (x: number, y: number) => `transform-origin:${x}px ${y}px`;

function arm(side: 'L' | 'R'): string {
  const sx = side === 'L' ? SHOULDER_L[0] : SHOULDER_R[0];
  return `<g data-p="aU${side}" style="${O(sx, 86)}">
    <g data-p="sU${side}" style="${O(sx, 86)}">${seg(sx, 86, sx, 113, 11)}</g>
    <g data-p="aF${side}" style="${O(sx, 113)}">
      <g data-p="sF${side}" style="${O(sx, 113)}">${seg(sx, 113, sx, 138, 10)}</g>
      <g data-p="hand${side}"><circle cx="${sx}" cy="140" r="7.4" fill="${SKIN}" stroke="${SKIN_LINE}" stroke-width="3.2"/></g>
    </g></g>`;
}

function leg(side: 'L' | 'R'): string {
  const s = side === 'L' ? 1 : -1;
  const hx = side === 'L' ? HIP_L : HIP_R;
  const sc = hx - s * 3;
  return `<g data-p="lg${side}" style="${O(hx, 136)}">
    <g data-p="tS${side}" style="${O(hx, 136)}">${seg(hx, 136, hx, 162, 12)}</g>
    <g data-p="sh${side}" style="${O(hx, 162)}">
      <g data-p="sS${side}" style="${O(hx, 162)}">${seg(hx, 162, hx, 187, 11)}</g>
      <g data-p="ft${side}" style="${O(hx, 187)}">
        <ellipse cx="${sc}" cy="192" rx="13.5" ry="7.2" fill="${SHOE}" stroke="${SHOE_LINE}" stroke-width="3.2"/>
        <g data-o="clasp"><circle cx="${sc - s * 5}" cy="189.5" r="7.4" fill="${SKIN}" stroke="${SKIN_LINE}" stroke-width="3.2"/></g>
      </g>
    </g></g>`;
}

/** The tree crown / wings reach above the 215-high figure box, so the default view has headroom. */
export const RIG_VIEWBOX = '0 -40 300 255';

const HUMP_FILL = `fill="${DRESS}"`;

/** Translucent butterfly wings behind her back (mirrored pair, flaps with the knees). */
function wingsArt(): string {
  const half = `
    <path d="M78 98 C62 58 22 16 -6 36 C-22 56 -2 102 36 108 C52 108 68 104 78 100 Z" fill="#FF8FC8" fill-opacity=".62" stroke="#E0509E" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M78 102 C58 106 14 106 12 134 C14 156 46 158 64 134 C72 124 76 112 78 106 Z" fill="#FFD25E" fill-opacity=".68" stroke="#E9A020" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M70 98 C58 72 34 48 14 52 C8 68 22 94 46 102 C56 104 64 102 70 100 Z" fill="#B89CFF" fill-opacity=".5"/>
    <circle cx="20" cy="76" r="9" fill="#fff" fill-opacity=".7"/><circle cx="40" cy="46" r="5.5" fill="#fff" fill-opacity=".7"/><circle cx="32" cy="130" r="7" fill="#fff" fill-opacity=".7"/>
    <circle cx="24" cy="120" r="3.5" fill="#fff" fill-opacity=".6"/>`;
  return `<g data-o="wings" class="k-wings"><g class="k-wingflap" style="${O(80, 104)}"><g>${half}</g><g transform="translate(160 0) scale(-1 1)">${half}</g></g></g>`;
}

/** Tree behind the standing girl: brown trunk along the standing leg, side branches, a leafy crown that breathes. */
function treeArt(): string {
  const blobs: [number, number, number][] = [[80, 6, 34], [44, 26, 30], [116, 26, 30], [80, 44, 36], [20, 62, 22], [140, 62, 22], [56, -8, 22], [106, -8, 22]];
  const dark = blobs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  return `<g data-o="tree" class="k-tree">
    <path d="M52 205 Q68 196 64 176 L64 118 L60 66 L100 66 L96 118 L96 176 Q92 196 108 205 Z" fill="#9A6A3D" stroke="#6B4423" stroke-width="4" stroke-linejoin="round"/>
    <path d="M74 190 L74 150 M86 184 L86 122 M80 112 L80 84" fill="none" stroke="#6B4423" stroke-width="3" stroke-linecap="round" opacity=".5"/>
    <path d="M70 122 Q44 112 24 80 M90 122 Q116 112 136 80" fill="none" stroke="#6B4423" stroke-width="16" stroke-linecap="round"/>
    <path d="M70 122 Q44 112 24 80 M90 122 Q116 112 136 80" fill="none" stroke="#9A6A3D" stroke-width="9" stroke-linecap="round"/>
    <g class="k-crownsway" style="${O(80, 110)}"><g class="k-crown" style="${O(80, 60)}">
      <g fill="#3F9A4A" stroke="#3F9A4A" stroke-width="9" stroke-linejoin="round">${dark}</g>
      <g fill="#6CC46B">${blobs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r - 1}"/>`).join('')}</g>
      <g fill="#97DB8A" opacity=".8"><circle cx="64" cy="-6" r="12"/><circle cx="34" cy="24" r="9"/><circle cx="100" cy="30" r="10"/><circle cx="124" cy="14" r="8"/><circle cx="14" cy="58" r="7"/></g>
      <g fill="#E8453C" stroke="#B02B26" stroke-width="2.5"><circle cx="48" cy="40" r="5.5"/><circle cx="112" cy="46" r="5.5"/><circle cx="82" cy="-14" r="5.5"/><circle cx="136" cy="66" r="5"/></g>
    </g></g>
  </g>`;
}

const CAPE = `<g data-o="cape"><path d="M62 82 Q80 74 98 82 L142 172 Q80 196 18 172 Z" fill="#E8453C" stroke="#A82A25" stroke-width="4" stroke-linejoin="round"/><path d="M44 150 Q80 170 116 150" fill="none" stroke="#FFD84D" stroke-width="4" stroke-linecap="round" opacity=".9"/></g>`;
const ANTENNA = `<g data-o="antenna"><path d="M80 15 L80 -2" stroke="#8A97A6" stroke-width="4" stroke-linecap="round"/><circle cx="80" cy="-5" r="6" fill="#E8453C" stroke="#A82A25" stroke-width="3"/><circle cx="50" cy="48" r="4.5" fill="#B7C2CE" stroke="#8A97A6" stroke-width="2.5"/><circle cx="110" cy="48" r="4.5" fill="#B7C2CE" stroke="#8A97A6" stroke-width="2.5"/></g>`;

const armsGroup = (name: 'armsB' | 'armsF') =>
  `<g data-o="${name}"><g class="k-swing" style="${O(80, 86)}"><g class="k-arms">${arm('L')}${arm('R')}</g></g></g>`;

/** The girl as an inline SVG string, already in `pose` (no transition). */
export function yogaGirlSvg(pose: RigPoseId, opts: { cls?: string; viewBox?: string; still?: boolean; ice?: string } = {}): string {
  const solved = solvePose(pose);
  const cls = ['yg-rig', `pose-${pose}`, opts.still ? 'still' : '', opts.cls ?? ''].filter(Boolean).join(' ');
  const svg = `<svg class="${cls}" viewBox="${opts.viewBox ?? RIG_VIEWBOX}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${opts.ice ? `<defs><filter id="${opts.ice}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .52  0 0 0 0 .8  0 0 0 0 .98  0 0 0 1 0"/></filter></defs>` : ''}
  <g transform="translate(70 0)"${opts.ice ? ` filter="url(#${opts.ice})"` : ''}>
  <ellipse data-sh class="k-shadow" cx="80" cy="201" rx="44" ry="6.5" fill="#5b3a29" opacity=".16" style="${O(80, 201)}"/>
  <g class="k-sway" style="${O(80, 199)}"><g class="k-hop" style="${O(80, 199)}">
  <g data-p="body">
    ${treeArt()}${CAPE}
    <g data-o="legsB">${leg('R')}${leg('L')}</g>
    <g data-p="torso" style="${O(80, 136)}">
      ${wingsArt()}
      <g data-o="lap"><path d="M47 132 Q80 146 113 132 L122 158 Q80 176 38 158 Z" fill="${DRESS}" stroke="${DRESS_LINE}" stroke-width="4" stroke-linejoin="round"/><path d="M52 150 Q80 164 108 150" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/></g>
      <g class="k-breath" style="${O(80, 112)}">
        <path d="M64 80 Q80 72 96 80 L113 134 Q80 148 47 134 Z" fill="${DRESS}" stroke="${DRESS_LINE}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M58 112 Q80 124 102 112" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/>
        <circle cx="80" cy="92" r="4" fill="#fff" fill-opacity=".8"/>
        <g data-o="shell" class="k-shell" style="${O(55, 108)}"><g data-p="shell" style="${O(55, 108)}">
          <path d="M62 80 C12 80 6 140 58 142 Z" fill="#8FD18A" stroke="#4C9E45" stroke-width="4" stroke-linejoin="round"/>
          <path d="M44 92 L34 104 L40 120 M36 112 L52 112" fill="none" stroke="#4C9E45" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>
        </g></g>
        <g data-o="hump" class="k-hump" style="${O(55.5, 108)}"><g data-p="hump" style="${O(55.5, 108)}">
          <path d="M60 84 C28 94 28 126 50 132 L56 120 Z" ${HUMP_FILL}/>
          <path d="M60 84 C28 94 28 126 50 132" fill="none" stroke="${DRESS_LINE}" stroke-width="4" stroke-linecap="round"/>
          <path d="M44 100 q-4 10 0 20" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3.5" stroke-linecap="round"/>
        </g></g>
      </g>
      ${armsGroup('armsB')}
      <g class="k-nod" style="${O(80, 76)}"><g data-p="head" style="${O(80, 76)}">
        <g data-o="mane" class="k-mane">
          ${Array.from({ length: 12 }, (_, i) => `<circle cx="${(80 + 37 * Math.cos((i * Math.PI) / 6)).toFixed(1)}" cy="${(44 + 37 * Math.sin((i * Math.PI) / 6)).toFixed(1)}" r="13" fill="#F7A24A" stroke="#C97A2A" stroke-width="3.5"/>`).join('')}
        </g>
        <g class="k-pig">
          <circle cx="47" cy="52" r="10" fill="${HAIR}"/><circle cx="113" cy="52" r="10" fill="${HAIR}"/>
          <circle cx="52" cy="40" r="5" fill="${P.red}"/><circle cx="108" cy="40" r="5" fill="${P.red}"/>
        </g>
        <circle cx="80" cy="44" r="29" fill="${SKIN}" stroke="${SKIN_LINE}" stroke-width="4"/>
        <g class="k-face">
          <g class="k-eyes-open"><circle cx="69" cy="48" r="3.8" fill="${P.ink}"/><circle cx="91" cy="48" r="3.8" fill="${P.ink}"/></g>
          <g data-o="eyesC" class="k-eyes-closed"><path d="M63.5 48.5 Q69 53 74.5 48.5 M85.5 48.5 Q91 53 96.5 48.5" fill="none" stroke="${P.ink}" stroke-width="3.2" stroke-linecap="round"/></g>
          <ellipse cx="60" cy="57" rx="5.5" ry="3.4" fill="#FF8FA3" opacity=".6"/><ellipse cx="100" cy="57" rx="5.5" ry="3.4" fill="#FF8FA3" opacity=".6"/>
          <path class="k-smile" d="M71 58 Q80 68 89 58" fill="none" stroke="${P.ink}" stroke-width="3.4" stroke-linecap="round"/>
          <g data-o="mouthO" class="k-mouth-o">
            <path d="M70 57 Q80 52 90 57 Q89 74 80 74 Q71 74 70 57 Z" fill="#B3243F" stroke="${P.ink}" stroke-width="3" stroke-linejoin="round"/>
            <g class="k-tongue" style="${O(80, 62)}"><path d="M74 64 Q74 80 80 80 Q86 80 86 64 Z" fill="#FF8FA3" stroke="#D9607B" stroke-width="2.6" stroke-linejoin="round"/><path d="M80 66 V74" stroke="#D9607B" stroke-width="2" stroke-linecap="round"/></g>
          </g>
        </g>
        <path d="M52 42 Q54 12 80 13 Q106 12 108 42 Q95 26 80 29 Q65 26 52 42 Z" fill="${HAIR}"/>
        ${ANTENNA}
      </g></g>
      ${armsGroup('armsF')}
    </g>
    <g data-o="legsF">${leg('R')}${leg('L')}</g>
  </g></g></g>
  </g></svg>`;
  return applyToString(svg, solved);
}

/** Bake a solved pose into the SVG string (inline transform / opacity per part). */
function applyToString(svg: string, solved: Solved): string {
  let out = svg.replace(/data-p="(\w+)"( style=")?/g, (_m, part: string, hasStyle: string | undefined) => {
    const tr = solved.parts[part] ?? 'none';
    const vars = `--dn:${tr};--up:${solved.alt[part] ?? tr};`;
    return hasStyle ? `data-p="${part}" style="transform:${tr};${vars}` : `data-p="${part}" style="transform:${tr};${vars}" `;
  });
  out = out.replace(/data-o="(\w+)"( class="[^"]*")?( style=")?/g, (_m, name: string, cls: string | undefined, hasStyle: string | undefined) => {
    const op = solved.opacity[name] ?? 1;
    return `data-o="${name}"${cls ?? ''}${hasStyle ? ` style="opacity:${op};` : ` style="opacity:${op}" `}`;
  });
  out = out.replace(/(<ellipse data-sh [^>]*?style=")/, `$1transform:translate(${solved.shadow.x}px,0) scale(${solved.shadow.sx},1);`);
  return out;
}

/** Glide an existing rig into `pose` (CSS transitions do the tweening). */
export function applyYogaPose(svg: SVGElement, pose: RigPoseId, instant = false): void {
  const solved = solvePose(pose);
  if (instant) svg.classList.add('still');
  for (const id of [...FIGURE_POSE_IDS, ...STATUE_IDS]) svg.classList.toggle(`pose-${id}`, id === pose);
  svg.querySelectorAll<SVGElement>('[data-p]').forEach((el) => {
    const part = el.dataset.p as string;
    const tr = solved.parts[part] ?? 'none';
    el.style.transform = tr;
    el.style.setProperty('--dn', tr);
    el.style.setProperty('--up', solved.alt[part] ?? tr);
  });
  svg.querySelectorAll<SVGElement>('[data-o]').forEach((el) => {
    el.style.opacity = String(solved.opacity[el.dataset.o as string] ?? 1);
  });
  const sh = svg.querySelector<SVGElement>('[data-sh]');
  if (sh) sh.style.transform = `translate(${solved.shadow.x}px,0) scale(${solved.shadow.sx},1)`;
  if (instant) {
    void svg.getBoundingClientRect();
    svg.classList.remove('still');
  }
}

export { darken };


/** Tighter view for statues (no tree / wings above the head). */
export const STATUE_VIEWBOX = '20 -14 260 230';

const SPARKLE = 'M0 -11 Q1.6 -1.6 11 0 Q1.6 1.6 0 11 Q-1.6 1.6 -11 0 Q-1.6 -1.6 0 -11 Z';
/** Where the ice sparkles sit on a frozen statue (percent of the box) and how big they are. */
const SPARKLES: [number, number, number][] = [[20, 26, 1.1], [78, 20, 1.4], [10, 58, 0.9], [88, 54, 1.2], [28, 86, 1.3], [74, 82, 1], [50, 8, 0.8]];

/** The girl as a frozen statue: her pose, a light-blue ice tint on top and a few ice sparkles. */
let iceSeq = 0;
export function frozenStatueHtml(pose: StatueId): string {
  const body = yogaGirlSvg(pose, { still: true, viewBox: STATUE_VIEWBOX });
  const ice = yogaGirlSvg(pose, { still: true, viewBox: STATUE_VIEWBOX, ice: `ice-tint-${++iceSeq}` });
  return `<div class="statue"><div class="statue-body">${body}</div><div class="statue-ice">${ice}</div>
    ${SPARKLES.map(([x, y, sc], i) => `<svg class="statue-sparkle" style="left:${x}%;top:${y}%;--sc:${sc};animation-delay:${(i % 4) * 0.35}s" viewBox="-12 -12 24 24" aria-hidden="true"><path d="${SPARKLE}" fill="#fff" stroke="#8FD3F4" stroke-width="1.6" stroke-linejoin="round"/></svg>`).join('')}</div>`;
}
