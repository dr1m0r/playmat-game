/** Non-tile art: kid figure for move cards, ice cube, snowflake, star, jar, icons. */
import { darken } from './color';
import { P } from './tiles';
import { girlSvg } from './girl';
import type { MoveId } from '../data/moves';

/**
 * The kid of the move cards: the same jointed girl as in the dance mode (girl.ts), as a bunny or a frog
 * for those two moves. She is moved by the rig runtime (girlRig.ts) on the beat; the markup alone is her
 * standing pose.
 */
export function kidSvg(move: MoveId): string {
  return girlSvg({ cls: `kid move-${move}`, variant: move === 'bunny' ? 'bunny' : move === 'frog' ? 'frog' : 'girl' });
}

/** Six-armed snowflake. */
export function snowflakeSvg(color = '#fff', cls = 'art', stroke = '#7CC8EE'): string {
  const arms = [0, 60, 120, 180, 240, 300]
    .map(
      (a) => `<g transform="rotate(${a} 50 50)">
        <path d="M50 50 V8" /><path d="M50 26 L38 14 M50 26 L62 14" /><path d="M50 38 L42 31 M50 38 L58 31" />
      </g>`,
    )
    .join('');
  return `<svg class="${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g fill="none" stroke="${stroke}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round">${arms}</g>
  <g fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">${arms}</g>
  <circle cx="50" cy="50" r="6" fill="${color}" stroke="${stroke}" stroke-width="3"/></svg>`;
}

/** Cute ice-cube character wearing a snowflake. */
export function iceCubeSvg(cls = 'art'): string {
  return `<svg class="${cls}" viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs><linearGradient id="ice-g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#EAFBFF"/><stop offset="1" stop-color="#8FD3F4"/></linearGradient></defs>
  <ellipse cx="110" cy="204" rx="64" ry="9" fill="#2a6f99" opacity=".18"/>
  <rect x="34" y="44" width="152" height="152" rx="40" fill="url(#ice-g)" stroke="#5FB6E3" stroke-width="8" stroke-linejoin="round"/>
  <rect x="46" y="56" width="128" height="128" rx="30" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4"/>
  <path d="M52 76 q10 -16 28 -18" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".85"/>
  <path d="M150 176 q14 -4 20 -18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>
  <path d="M82 118 l16 6 -16 6 M138 118 l-16 6 16 6" fill="none" stroke="${P.ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <ellipse cx="68" cy="142" rx="12" ry="7" fill="#FF8FA3" opacity=".55"/><ellipse cx="152" cy="142" rx="12" ry="7" fill="#FF8FA3" opacity=".55"/>
  <path d="M94 148 Q110 164 126 148" fill="none" stroke="${P.ink}" stroke-width="5.5" stroke-linecap="round"/>
  <g transform="translate(68 -6) scale(.84)">${snowflakeSvg('#fff', 'flake', '#5FB6E3').replace(/<\/?svg[^>]*>/g, '')}</g>
  </svg>`;
}

/** Five-point star path. */
export function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function starSvg(fill: string = P.yellow, cls = 'star'): string {
  return `<svg class="${cls}" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <polygon points="${starPath(20, 21, 18, 8.6)}" fill="${fill}" stroke="${darken(fill, 0.28)}" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="${starPath(16, 15, 6, 2.8)}" fill="#fff" opacity=".55"/></svg>`;
}

/** Glass jar (the stars are HTML overlays positioned with jarSlot()). */
export function jarSvg(cls = 'jar-art'): string {
  return `<svg class="${cls}" viewBox="0 0 160 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M40 40 Q22 48 20 74 L20 196 Q20 212 38 212 L122 212 Q140 212 140 196 L140 74 Q138 48 120 40 Z" fill="#fff" fill-opacity=".38" stroke="#9CCBE0" stroke-width="6" stroke-linejoin="round"/>
  <rect x="38" y="14" width="84" height="28" rx="10" fill="#F7894A" stroke="#C9672E" stroke-width="5"/>
  <path d="M46 24 h68" stroke="#fff" stroke-opacity=".45" stroke-width="4" stroke-linecap="round"/>
  <path d="M34 80 Q32 140 36 190" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".7"/>
  </svg>`;
}

/* ---------- icons for the parent screens ---------- */

export function rainbowDotsSvg(cls = 'icon'): string {
  const cols = [P.red, P.orange, P.yellow, P.green, P.blue, P.purple];
  const dots = cols
    .map((c, i) => {
      const a = Math.PI + (i * Math.PI) / 5; // semicircle arc
      const x = 50 + 36 * Math.cos(a);
      const y = 66 + 36 * Math.sin(a);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="${c}" stroke="${darken(c, 0.25)}" stroke-width="3"/>`;
    })
    .join('');
  return `<svg class="${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${dots}
  <circle cx="50" cy="80" r="8" fill="${P.yellow}" opacity="0"/></svg>`;
}

export function playIconSvg(cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M34 20 L82 50 L34 80 Z" fill="#fff" stroke="#fff" stroke-width="14" stroke-linejoin="round"/></svg>`;
}

export function againIconSvg(cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M78 50 A28 28 0 1 1 64 25.5" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>
  <path d="M52 8 L74 26 L48 38 Z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>`;
}

export function homeIconSvg(cls = 'icon'): string {
  return `<svg class="${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M14 50 L50 18 L86 50" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M26 46 V82 H74 V46" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export type ControlIcon = 'pause' | 'play' | 'stop' | 'fullscreen';

export function controlIconSvg(kind: ControlIcon): string {
  const body: Record<ControlIcon, string> = {
    pause: '<rect x="24" y="18" width="18" height="64" rx="5"/><rect x="58" y="18" width="18" height="64" rx="5"/>',
    play: '<path d="M30 16 L84 50 L30 84 Z" stroke-linejoin="round" stroke="currentColor" stroke-width="8"/>',
    stop: '<rect x="20" y="20" width="60" height="60" rx="10"/>',
    fullscreen:
      '<path d="M14 36 V14 H36 M64 14 H86 V36 M86 64 V86 H64 M36 86 H14 V64" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  return `<svg class="ctl-icon" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" fill="currentColor" aria-hidden="true">${body[kind]}</svg>`;
}

/** Stacked cards: 1 = rare, 2 = medium, 3 = frequent. */
export function cardsIconSvg(n: 1 | 2 | 3, cls = 'icon'): string {
  const colors = ['#F7894A', '#4FAE4D', '#2E8DE6'];
  const cards = Array.from({ length: n }, (_, i) => {
    const off = (i - (n - 1) / 2) * 15;
    const rot = (i - (n - 1) / 2) * 12;
    return `<g transform="translate(${50 + off} 52) rotate(${rot})"><rect x="-20" y="-28" width="40" height="56" rx="9" fill="#fff" stroke="${colors[i]}" stroke-width="6"/><circle cx="0" cy="0" r="7" fill="${colors[i]}"/></g>`;
  }).join('');
  return `<svg class="${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${cards}</svg>`;
}

/** Single card with a minus or plus badge (parent corner). */
export function cardStepIconSvg(kind: 'minus' | 'plus'): string {
  const sign =
    kind === 'plus'
      ? '<path d="M70 62 V90 M56 76 H84" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>'
      : '<path d="M56 76 H84" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>';
  return `<svg class="ctl-icon" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true">
  <rect x="12" y="10" width="46" height="64" rx="10" stroke="currentColor" stroke-width="8"/>${sign}</svg>`;
}

/** 1 / 2 / 3 small balloons (breath length: short / medium / long). */
export function balloonsIconSvg(n: 1 | 2 | 3, cls = 'icon'): string {
  const colors = ['#FF9AB3', '#8FC8F6', '#B8A2F0'];
  const spots: Record<number, [number, number][]> = { 1: [[50, 46]], 2: [[34, 50], [66, 44]], 3: [[26, 56], [50, 38], [74, 56]] };
  const r = n === 1 ? 26 : n === 2 ? 22 : 19;
  const balloons = (spots[n] ?? []).map(([x, y], i) => `<g>
    <path d="M${x} ${y + r + 4} C${x - 6} ${y + r + 16} ${x + 6} ${y + r + 22} ${x} ${y + r + 34}" fill="none" stroke="#B9A0C8" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.12}" fill="${colors[i]}" stroke="${darken(colors[i] as string, 0.25)}" stroke-width="4"/>
    <path d="M${x - 4} ${y + r * 1.12 + 2} l4 6 l4 -6 Z" fill="${darken(colors[i] as string, 0.15)}"/>
    <ellipse cx="${x - r * 0.4}" cy="${y - r * 0.4}" rx="${r * 0.18}" ry="${r * 0.3}" transform="rotate(25 ${x - r * 0.4} ${y - r * 0.4})" fill="#fff" opacity=".6"/></g>`).join('');
  return `<svg class="${cls}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${balloons}</svg>`;
}
