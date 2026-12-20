/**
 * Soft pastel scenes of the yoga stories (plain SVG + CSS, no images): a sunrise farm
 * with rolling hills and a jungle of big soft leaves, plus the night sky of the ending.
 * Slow drifting clouds / falling leaves are separate elements animated in yoga.css.
 */
import type { StoryId } from '../data/yoga';

/** Small deterministic generator, so the scene is the same every time. */
function lcg(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

const cloud = (cls: string, style: string) =>
  `<svg class="yg-cloud ${cls}" style="${style}" viewBox="0 0 220 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g fill="#fff" opacity=".92"><ellipse cx="70" cy="58" rx="56" ry="24"/><ellipse cx="116" cy="48" rx="46" ry="30"/><ellipse cx="156" cy="60" rx="50" ry="22"/><ellipse cx="100" cy="64" rx="86" ry="20"/></g></svg>`;

const leafShape = (fill: string, stroke: string) =>
  `<path d="M0 0 C-34 -30 -30 -96 0 -130 C30 -96 34 -30 0 0 Z" fill="${fill}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/><path d="M0 -4 V-118 M0 -40 L-16 -58 M0 -40 L16 -58 M0 -72 L-14 -88 M0 -72 L14 -88" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`;

function farmSvg(): string {
  return `<svg class="yg-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="yf-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE2F6"/><stop offset=".45" stop-color="#FFEFC9"/><stop offset=".75" stop-color="#FFD3B0"/><stop offset="1" stop-color="#FFC6B0"/></linearGradient>
    <radialGradient id="yf-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF6C4"/><stop offset=".5" stop-color="#FFE59A" stop-opacity=".75"/><stop offset="1" stop-color="#FFD9A0" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#yf-sky)"/>
  <circle class="yg-sun" cx="1150" cy="560" r="300" fill="url(#yf-sun)"/>
  <circle cx="1150" cy="560" r="86" fill="#FFF3B8"/>
  <path d="M-20 640 C200 560 380 580 560 630 C760 690 900 600 1120 590 C1320 584 1480 640 1640 610 L1640 900 L-20 900 Z" fill="#CFEBBF"/>
  <path d="M-20 700 C160 640 340 650 520 700 C720 756 900 690 1100 676 C1300 664 1480 720 1640 690 L1640 900 L-20 900 Z" fill="#B7E2A3"/>
  <g transform="translate(1290 628)"><rect x="0" y="0" width="96" height="70" rx="6" fill="#F4A0A0" stroke="#D97F7F" stroke-width="4"/><path d="M-10 4 L48 -38 L106 4 Z" fill="#E88C8C" stroke="#D97F7F" stroke-width="4" stroke-linejoin="round"/><rect x="34" y="26" width="28" height="44" rx="4" fill="#FFF3E0"/><path d="M34 26 L62 70 M62 26 L34 70" stroke="#D97F7F" stroke-width="3"/></g>
  <g transform="translate(420 660)"><rect x="-6" y="0" width="12" height="40" fill="#C99A6B"/><circle cx="0" cy="-8" r="34" fill="#8FD18A" stroke="#6BB36A" stroke-width="4"/></g>
  <g transform="translate(1480 690)"><rect x="-6" y="0" width="12" height="36" fill="#C99A6B"/><circle cx="0" cy="-8" r="28" fill="#8FD18A" stroke="#6BB36A" stroke-width="4"/></g>
  <path d="M-20 770 C200 716 420 730 640 770 C860 810 1080 740 1300 740 C1460 740 1560 770 1640 760 L1640 900 L-20 900 Z" fill="#9FD58C"/>
  <path d="M-20 836 C240 796 520 816 800 842 C1060 866 1300 806 1640 826 L1640 900 L-20 900 Z" fill="#8CCB7E"/>
  <g stroke="#E6C894" stroke-width="5" stroke-linecap="round" fill="none"><path d="M1180 706 h150 M1180 726 h150 M1196 696 v44 M1230 696 v44 M1264 696 v44 M1298 696 v44 M1330 696 v44"/></g>
  </svg>
  ${cloud('c1', 'top:9%;width:19vw;animation-duration:150s;animation-delay:-40s')}
  ${cloud('c2', 'top:20%;width:14vw;animation-duration:190s;animation-delay:-120s;opacity:.8')}
  ${cloud('c3', 'top:5%;width:11vw;animation-duration:230s;animation-delay:-20s;opacity:.7')}`;
}

function jungleSvg(): string {
  const rnd = lcg(7);
  const big = (x: number, y: number, rot: number, sc: number, fill: string, stroke: string) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sc})">${leafShape(fill, stroke)}</g>`;
  const leaves = [
    big(60, 900, 14, 2.6, '#9AD9A2', '#6CB77A'), big(150, 900, 36, 2.2, '#B4E6B0', '#82C58A'), big(10, 640, 70, 2.1, '#8ED09A', '#62AE72'),
    big(1560, 900, -16, 2.7, '#9AD9A2', '#6CB77A'), big(1470, 900, -38, 2.2, '#B4E6B0', '#82C58A'), big(1600, 620, -72, 2.2, '#8ED09A', '#62AE72'),
    big(220, 0, 168, 2.3, '#A7E0AA', '#74BD80'), big(360, -10, 190, 1.8, '#C2EBC0', '#8ACB92'), big(1380, 0, -168, 2.3, '#A7E0AA', '#74BD80'), big(1240, -10, -190, 1.8, '#C2EBC0', '#8ACB92'),
    big(560, 920, 6, 1.5, '#C8EEC4', '#95D09C'), big(1060, 920, -8, 1.6, '#C8EEC4', '#95D09C'),
  ].join('');
  const vines = [180, 1420, 330, 1290]
    .map((x, i) => `<path d="M${x} -10 C${x + (i % 2 ? 24 : -24)} 120 ${x + (i % 2 ? -18 : 18)} 200 ${x + (i % 2 ? 6 : -6)} ${210 + i * 46}" fill="none" stroke="#7FBF86" stroke-width="7" stroke-linecap="round"/><circle cx="${x + (i % 2 ? 6 : -6)}" cy="${214 + i * 46}" r="9" fill="#FFB3C6" stroke="#E88AA4" stroke-width="3"/>`)
    .join('');
  const flowers = Array.from({ length: 7 }, () => {
    const x = 80 + rnd() * 1440;
    const y = 780 + rnd() * 90;
    const c = ['#FFB3C6', '#FFE08A', '#D9C8FA'][Math.floor(rnd() * 3)] as string;
    return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><circle cx="0" cy="-8" r="9" fill="${c}"/><circle cx="9" cy="0" r="9" fill="${c}"/><circle cx="-9" cy="0" r="9" fill="${c}"/><circle cx="0" cy="9" r="9" fill="${c}"/><circle r="6" fill="#FFF3B8"/></g>`;
  }).join('');
  const fall = (cls: string, style: string, fill: string) =>
    `<svg class="yg-leaf ${cls}" style="${style}" viewBox="-30 -70 60 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g transform="scale(.5)">${leafShape(fill, '#6CB77A')}</g></svg>`;
  return `<svg class="yg-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="yj-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4F6DC"/><stop offset=".55" stop-color="#C6EBC6"/><stop offset="1" stop-color="#A5DBAF"/></linearGradient>
    <linearGradient id="yj-ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFBD0" stop-opacity=".7"/><stop offset="1" stop-color="#FFFBD0" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#yj-sky)"/>
  <g class="yg-rays"><path d="M520 0 L700 0 L440 900 L120 900 Z M860 0 L1000 0 L900 900 L640 900 Z M1160 0 L1260 0 L1340 900 L1100 900 Z" fill="url(#yj-ray)"/></g>
  <path d="M-20 760 C220 700 440 730 660 770 C900 810 1120 720 1340 740 C1480 752 1560 770 1640 760 L1640 900 L-20 900 Z" fill="#9ED8A4"/>
  <path d="M-20 826 C260 790 560 810 820 840 C1080 866 1320 800 1640 822 L1640 900 L-20 900 Z" fill="#86CC92"/>
  ${flowers}${vines}${leaves}
  </svg>
  ${fall('l1', 'left:22%;animation-duration:38s;animation-delay:-6s', '#B4E6B0')}
  ${fall('l2', 'left:58%;animation-duration:46s;animation-delay:-24s', '#FFE9A8')}
  ${fall('l3', 'left:80%;animation-duration:52s;animation-delay:-14s', '#C8EEC4')}
  ${fall('l4', 'left:40%;animation-duration:44s;animation-delay:-34s', '#FFD0DC')}`;
}

export function yogaSceneHtml(story: StoryId): string {
  return story === 'farm' ? farmSvg() : jungleSvg();
}

/** The night sky of the ending: deep blue, a moon, twinkling stars. */
export function yogaNightHtml(): string {
  const rnd = lcg(42);
  const stars = Array.from({ length: 46 }, (_, i) => {
    const x = rnd() * 100;
    const y = rnd() * 78;
    const size = 0.45 + rnd() * 1.0;
    const delay = (rnd() * 6).toFixed(2);
    const dur = (2.6 + rnd() * 3.4).toFixed(2);
    return `<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${size.toFixed(2)}vh;height:${size.toFixed(2)}vh;animation-delay:-${delay}s;animation-duration:${dur}s" class="${i % 5 === 0 ? 'big' : ''}"></i>`;
  }).join('');
  return `<div class="yg-night" aria-hidden="true">
    <div class="yg-night-sky"></div>
    <div class="yg-stars">${stars}</div>
    <svg class="yg-moon" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="ym-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF8D0" stop-opacity=".55"/><stop offset="1" stop-color="#FFF8D0" stop-opacity="0"/></radialGradient></defs>
      <circle cx="100" cy="100" r="98" fill="url(#ym-glow)"/>
      <path d="M128 40 A62 62 0 1 0 128 160 A50 50 0 1 1 128 40 Z" fill="#FFF3B8" stroke="#F0D77A" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="82" cy="110" r="7" fill="#F0D77A" opacity=".6"/><circle cx="96" cy="76" r="5" fill="#F0D77A" opacity=".5"/>
    </svg>
    <div class="yg-hills-night"></div>
  </div>`;
}

/** The breathing balloon: a big soft pastel balloon with a shine, a knot and a curly string. */
export function balloonSvg(): string {
  return `<svg class="yg-balloon-svg" viewBox="0 0 200 320" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="yb-body" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="#FFE3F0"/><stop offset=".55" stop-color="#FFB3D1"/><stop offset="1" stop-color="#E889BA"/></radialGradient>
  </defs>
  <path d="M100 300 C94 312 108 316 100 320" fill="none" stroke="#B9A0C8" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>
  <g class="yg-balloon-body">
    <path d="M100 8 C168 8 196 62 190 118 C184 172 140 222 112 240 L88 240 C60 222 16 172 10 118 C4 62 32 8 100 8 Z" fill="url(#yb-body)" stroke="#D874A8" stroke-width="5" stroke-linejoin="round"/>
    <path d="M86 240 L114 240 L124 258 Q100 266 76 258 Z" fill="#E889BA" stroke="#D874A8" stroke-width="5" stroke-linejoin="round"/>
    <path d="M100 262 C92 282 110 290 100 304" fill="none" stroke="#B9A0C8" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="62" cy="66" rx="20" ry="36" transform="rotate(24 62 66)" fill="#fff" opacity=".5"/>
    <ellipse cx="46" cy="116" rx="6" ry="10" transform="rotate(14 46 116)" fill="#fff" opacity=".4"/>
  </g></svg>`;
}
