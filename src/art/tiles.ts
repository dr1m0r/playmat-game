/**
 * Hand-written SVG pictures for the nine mat tiles, the color blob, and the tile frame.
 * Pictures are drawn on a 200×200 canvas; chunky shapes, rounded joins, soft
 * same-hue outlines, small shines and friendly faces.
 */
import { colorInfo, tileInfo, type ColorId, type TileId } from '../data/tiles';
import { darken, lighten } from './color';

/** Palette: the six mat colors plus a few helper tones. */
export const P = {
  red: '#D93A5E',
  orange: '#F7894A',
  yellow: '#FFD84D',
  green: '#6CC46A',
  blue: '#2E8DE6',
  purple: '#9A82E0',
  darkRed: '#B3243F',
  darkGreen: '#3E8F4A',
  ink: '#3B2A3A',
  white: '#FFFFFF',
} as const;

/** Fill + soft darker outline attributes. */
function s(fill: string, width = 6): string {
  return `fill="${fill}" stroke="${darken(fill, 0.3)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
}

/** Two dot eyes with a tiny highlight, a smile and optional cheeks. */
export function face(cx: number, cy: number, scale = 1, cheeks = true): string {
  const e = 9 * scale;
  const r = 4.6 * scale;
  const eye = (x: number) =>
    `<circle cx="${x}" cy="${cy}" r="${r}" fill="${P.ink}"/><circle cx="${x + r * 0.35}" cy="${cy - r * 0.35}" r="${r * 0.36}" fill="#fff"/>`;
  const cheek = (x: number) =>
    `<ellipse cx="${x}" cy="${cy + 7 * scale}" rx="${5 * scale}" ry="${3.2 * scale}" fill="#FF8FA3" opacity=".55"/>`;
  return (
    eye(cx - e) +
    eye(cx + e) +
    (cheeks ? cheek(cx - e * 1.7) + cheek(cx + e * 1.7) : '') +
    `<path d="M${cx - 6 * scale} ${cy + 6 * scale} Q${cx} ${cy + 13 * scale} ${cx + 6 * scale} ${cy + 6 * scale}" fill="none" stroke="${P.ink}" stroke-width="${2.6 * scale}" stroke-linecap="round"/>`
  );
}

function shine(cx: number, cy: number, rx: number, ry: number, rot = -30): string {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity=".45"/>`;
}

function house(): string {
  const hexPts = '100,14 174,57 174,143 100,186 26,143 26,57';
  const pent = '100,50 150,86 131,145 69,145 50,86';
  return `
  <polygon points="${hexPts}" fill="none" stroke="${darken(P.purple, 0.3)}" stroke-width="20" stroke-linejoin="round"/>
  <polygon points="${hexPts}" fill="none" stroke="${P.purple}" stroke-width="12" stroke-linejoin="round"/>
  <polygon points="${pent}" ${s(P.green, 7)}/>
  <rect x="88" y="112" width="24" height="33" rx="9" fill="${P.darkGreen}"/>
  <circle cx="106" cy="130" r="2.4" fill="${P.yellow}"/>
  <rect x="76" y="86" width="20" height="20" rx="6" fill="${P.darkGreen}"/>
  <rect x="104" y="86" width="20" height="20" rx="6" fill="${P.darkGreen}"/>
  <path d="M80 90 h12 M108 90 h12" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>
  ${shine(80, 76, 12, 5, -35)}`;
}

function elephant(): string {
  const g = P.green;
  return `
  <g ${s(g, 6)}>
    <rect x="52" y="128" width="26" height="42" rx="12"/>
    <rect x="108" y="128" width="26" height="42" rx="12"/>
  </g>
  <path d="M46 112 q-22 -4 -18 -26" fill="none" stroke="${darken(g, 0.3)}" stroke-width="9" stroke-linecap="round"/>
  <path d="M46 112 q-22 -4 -18 -26" fill="none" stroke="${g}" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="94" cy="118" rx="58" ry="42" ${s(g, 6)}/>
  <g ${s(g, 6)}>
    <rect x="70" y="132" width="26" height="40" rx="12"/>
    <rect x="126" y="132" width="26" height="40" rx="12"/>
  </g>
  <path d="M150 104 C176 112 186 88 174 62" fill="none" stroke="${darken(g, 0.3)}" stroke-width="30" stroke-linecap="round"/>
  <path d="M150 104 C176 112 186 88 174 62" fill="none" stroke="${g}" stroke-width="20" stroke-linecap="round"/>
  <circle cx="138" cy="84" r="34" ${s(g, 6)}/>
  <ellipse cx="116" cy="92" rx="21" ry="29" ${s(P.orange, 6)}/>
  <ellipse cx="116" cy="92" rx="11" ry="19" fill="#FFB98A" opacity=".7"/>
  <circle cx="148" cy="76" r="5.5" fill="${P.ink}"/><circle cx="150" cy="74" r="1.9" fill="#fff"/>
  <path d="M152 100 q8 5 14 -2" fill="none" stroke="${P.ink}" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="140" cy="94" rx="5" ry="3" fill="#FF8FA3" opacity=".55"/>
  ${shine(76, 98, 16, 6, -20)}`;
}

function flower(): string {
  const petals = [0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx="100" cy="52" rx="25" ry="33" transform="rotate(${a} 100 100)" ${s(P.yellow, 6)}/>`)
    .join('');
  const shines = [0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx="94" cy="40" rx="6" ry="11" transform="rotate(${a} 100 100)" fill="#fff" opacity=".5"/>`)
    .join('');
  return `${petals}${shines}
  <circle cx="100" cy="100" r="30" ${s(P.darkRed, 6)}/>
  ${shine(90, 88, 10, 5, -35)}
  ${face(100, 102, 0.9, false)}`;
}

function duckling(x: number, y: number, fill: string, k: number): string {
  return `<g transform="translate(${x} ${y}) scale(${k})">
    <path d="M-30 4 L-42 -6 L-26 -8 Z" ${s(fill, 5)}/>
    <ellipse cx="0" cy="2" rx="28" ry="20" ${s(fill, 5)}/>
    <circle cx="20" cy="-18" r="15" ${s(fill, 5)}/>
    <ellipse cx="36" cy="-14" rx="9" ry="5" ${s(P.yellow, 4)}/>
    <circle cx="23" cy="-22" r="3.2" fill="${P.ink}"/>
    <path d="M-8 4 q10 10 22 0" fill="none" stroke="${darken(fill, 0.3)}" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

function duck(): string {
  return `
  <path d="M42 84 L18 64 L50 66 Z" ${s(P.green, 6)}/>
  <ellipse cx="96" cy="88" rx="56" ry="36" ${s(P.green, 6)}/>
  <circle cx="142" cy="50" r="26" ${s(P.green, 6)}/>
  <ellipse cx="168" cy="56" rx="14" ry="7.5" ${s(P.yellow, 5)}/>
  <circle cx="146" cy="44" r="5" fill="${P.ink}"/><circle cx="148" cy="42" r="1.7" fill="#fff"/>
  <path d="M70 84 q22 26 54 -2 q-8 -14 -26 -14 q-20 0 -28 16 Z" fill="${darken(P.green, 0.18)}" opacity=".8"/>
  ${shine(96, 66, 18, 6, -10)}
  ${duckling(58, 152, P.orange, 0.95)}
  ${duckling(130, 156, P.blue, 0.88)}`;
}

function egg(): string {
  const body = 'M100 52 C128 52 142 86 142 112 C142 138 124 154 100 154 C76 154 58 138 58 112 C58 86 72 52 100 52 Z';
  return `
  <rect x="26" y="26" width="148" height="148" rx="38" ${s(P.orange, 8)}/>
  <path d="${body}" ${s(P.blue, 6)}/>
  ${shine(84, 80, 11, 6, -50)}
  ${face(100, 112, 1)}`;
}

function rooster(): string {
  return `
  <g>
    <ellipse cx="46" cy="96" rx="13" ry="34" transform="rotate(-38 46 96)" ${s(P.yellow, 5)}/>
    <ellipse cx="38" cy="118" rx="13" ry="34" transform="rotate(-8 38 118)" ${s(P.yellow, 5)}/>
    <ellipse cx="48" cy="138" rx="13" ry="32" transform="rotate(26 48 138)" ${s(P.yellow, 5)}/>
  </g>
  <path d="M84 142 v26 M112 142 v26" stroke="${darken(P.blue, 0.3)}" stroke-width="13" stroke-linecap="round"/>
  <path d="M84 142 v26 M112 142 v26" stroke="${P.blue}" stroke-width="7" stroke-linecap="round"/>
  <rect x="62" y="164" width="76" height="16" rx="8" ${s(P.blue, 5)}/>
  <ellipse cx="98" cy="118" rx="44" ry="36" ${s(P.purple, 6)}/>
  <path d="M76 116 q14 30 44 6 q-6 -22 -24 -22 q-16 0 -20 16 Z" fill="${darken(P.purple, 0.2)}" opacity=".85"/>
  <circle cx="128" cy="68" r="27" ${s(P.green, 6)}/>
  <g ${s(P.orange, 5)}>
    <circle cx="114" cy="42" r="10"/><circle cx="128" cy="36" r="11"/><circle cx="142" cy="43" r="10"/>
  </g>
  <path d="M150 62 L172 70 L150 80 Z" ${s(P.yellow, 5)}/>
  <ellipse cx="146" cy="92" rx="7" ry="10" ${s(P.orange, 4)}/>
  <circle cx="132" cy="62" r="5" fill="${P.ink}"/><circle cx="134" cy="60" r="1.7" fill="#fff"/>
  ${shine(86, 100, 14, 5, -25)}`;
}

function heart(): string {
  const d = 'M100 172 C14 122 22 52 68 50 C88 49 100 64 100 74 C100 64 112 49 132 50 C178 52 186 122 100 172 Z';
  return `
  <path d="${d}" ${s(P.red, 8)}/>
  <g transform="translate(100 108) scale(.62) translate(-100 -108)">
    <path d="${d}" ${s(P.blue, 9)}/>
  </g>
  ${shine(62, 66, 12, 6, -45)}
  ${face(100, 104, 0.85)}`;
}

function fish(): string {
  return `
  <path d="M52 100 C40 82 26 66 14 62 C24 84 24 116 14 138 C26 134 40 118 52 100 Z" ${s(P.yellow, 6)}/>
  <path d="M76 66 C88 28 118 28 128 62 Z" ${s(P.blue, 6)}/>
  <path d="M84 134 C92 158 112 160 120 136 Z" ${s(P.blue, 6)}/>
  <ellipse cx="96" cy="100" rx="56" ry="40" ${s(P.yellow, 6)}/>
  <path d="M72 82 q8 18 0 36 M90 76 q8 24 0 48" fill="none" stroke="${darken(P.yellow, 0.18)}" stroke-width="4" stroke-linecap="round" opacity=".7"/>
  <circle cx="134" cy="100" r="30" ${s(P.orange, 6)}/>
  <circle cx="142" cy="92" r="9" fill="#fff"/><circle cx="144" cy="92" r="5.2" fill="${P.ink}"/><circle cx="145.6" cy="90.2" r="1.7" fill="#fff"/>
  <path d="M138 110 q8 7 16 -1" fill="none" stroke="${P.ink}" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="128" cy="108" rx="4.5" ry="3" fill="#FF8FA3" opacity=".6"/>
  <circle cx="176" cy="60" r="7" fill="#fff" opacity=".55"/><circle cx="186" cy="42" r="4.5" fill="#fff" opacity=".55"/>
  ${shine(86, 82, 16, 6, -15)}`;
}

function triangle(): string {
  return `
  <polygon points="30,48 170,48 100,172" ${s(P.orange, 8)}/>
  <polygon points="65,68.7 135,68.7 100,130.7" ${s(P.purple, 7)}/>
  ${face(100, 87, 0.78)}
  ${shine(52, 60, 12, 5, -10)}`;
}

const PICTURES: Record<TileId, () => string> = { house, elephant, flower, duck, egg, rooster, heart, fish, triangle };

/** Just the picture (no tile background), 200×200 viewBox. */
export function pictureSvg(id: TileId, cls = 'art'): string {
  return `<svg class="${cls}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${PICTURES[id]()}</svg>`;
}

/** Picture on its tile-colored rounded square: looks like the mat tile. */
export function tileSvg(id: TileId, cls = 'art'): string {
  const bg = colorInfo(tileInfo(id).color).hex;
  return `<svg class="${cls}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="3" y="3" width="194" height="194" rx="34" fill="${bg}" stroke="${darken(bg, 0.22)}" stroke-width="5"/>
  <rect x="10" y="10" width="180" height="180" rx="28" fill="none" stroke="${lighten(bg, 0.35)}" stroke-opacity=".55" stroke-width="3"/>
  <g>${PICTURES[id]()}</g></svg>`;
}

/** A big friendly blob of a mat color, with eyes, smile and splashes. */
export function colorBlobSvg(color: ColorId, cls = 'art'): string {
  const hex = colorInfo(color).hex;
  const dark = darken(hex, 0.3);
  const splash = (cx: number, cy: number, r: number) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${hex}" stroke="${dark}" stroke-width="4"/>`;
  return `<svg class="${cls}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${splash(22, 40, 10)}${splash(176, 30, 8)}${splash(184, 120, 12)}${splash(14, 132, 7)}${splash(150, 186, 7)}${splash(40, 182, 9)}
  <path d="M100 18 C146 12 184 46 182 98 C180 150 144 184 98 182 C52 180 16 148 18 98 C20 52 56 22 100 18 Z" fill="${hex}" stroke="${dark}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M60 170 q-4 22 6 26 q10 -2 6 -24 Z" fill="${hex}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
  ${shine(62, 58, 22, 10, -35)}
  <circle cx="72" cy="94" r="15" fill="#fff"/><circle cx="128" cy="94" r="15" fill="#fff"/>
  <circle cx="75" cy="97" r="8.5" fill="${P.ink}"/><circle cx="131" cy="97" r="8.5" fill="${P.ink}"/>
  <circle cx="78" cy="93" r="3" fill="#fff"/><circle cx="134" cy="93" r="3" fill="#fff"/>
  <path d="M78 130 Q100 156 122 130" fill="#fff" stroke="${P.ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <ellipse cx="50" cy="122" rx="11" ry="7" fill="#fff" opacity=".4"/><ellipse cx="150" cy="122" rx="11" ry="7" fill="#fff" opacity=".4"/>
  </svg>`;
}
