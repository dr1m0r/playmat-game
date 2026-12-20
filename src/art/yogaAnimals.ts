/**
 * The little animal / thing shown next to the girl for each yoga pose, drawn in the house
 * style of the mat tiles (200×200, chunky shapes, soft same-hue outlines, friendly faces).
 */
import { darken } from './color';
import { P, face, pictureSvg } from './tiles';
import type { YogaIconId } from '../data/yoga';

const s = (fill: string, width = 6) =>
  `fill="${fill}" stroke="${darken(fill, 0.3)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const shine = (cx: number, cy: number, rx: number, ry: number, rot = -30) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity=".45"/>`;

function cat(): string {
  const c = '#F7A24A';
  return `
  <path d="M138 150 C186 150 186 100 160 96" fill="none" stroke="${darken(c, 0.3)}" stroke-width="22" stroke-linecap="round"/>
  <path d="M138 150 C186 150 186 100 160 96" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/>
  <ellipse cx="100" cy="146" rx="46" ry="36" ${s(c)}/>
  <ellipse cx="100" cy="158" rx="22" ry="20" fill="#FFE3B8"/>
  <path d="M52 70 L48 22 L88 48 Z" ${s(c)}/><path d="M148 70 L152 22 L112 48 Z" ${s(c)}/>
  <path d="M56 58 L55 36 L72 48 Z" fill="#FFB3C6"/><path d="M144 58 L145 36 L128 48 Z" fill="#FFB3C6"/>
  <ellipse cx="100" cy="84" rx="54" ry="46" ${s(c)}/>
  <path d="M86 40 v14 M100 36 v16 M114 40 v14" stroke="${darken(c, 0.25)}" stroke-width="5" stroke-linecap="round"/>
  ${face(100, 84, 0.95)}
  <path d="M94 100 L106 100 L100 107 Z" fill="#FF8FA3" stroke="${P.ink}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M60 96 l-26 -6 M60 104 l-26 6 M140 96 l26 -6 M140 104 l26 6" stroke="${P.ink}" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  ${shine(70, 62, 12, 5)}`;
}

function dog(): string {
  const c = '#C98B55';
  return `
  <ellipse cx="100" cy="152" rx="48" ry="36" ${s(c)}/>
  <ellipse cx="100" cy="160" rx="24" ry="22" fill="#F4DDBF"/>
  <ellipse cx="44" cy="82" rx="22" ry="40" transform="rotate(14 44 82)" ${s('#8A5A32')}/>
  <ellipse cx="156" cy="82" rx="22" ry="40" transform="rotate(-14 156 82)" ${s('#8A5A32')}/>
  <ellipse cx="100" cy="84" rx="52" ry="48" ${s(c)}/>
  <ellipse cx="100" cy="106" rx="30" ry="22" fill="#F4DDBF"/>
  <ellipse cx="100" cy="94" rx="11" ry="8" fill="${P.ink}"/><ellipse cx="97" cy="92" rx="3.4" ry="2" fill="#fff" opacity=".7"/>
  <circle cx="76" cy="74" r="6" fill="${P.ink}"/><circle cx="124" cy="74" r="6" fill="${P.ink}"/>
  <circle cx="78" cy="72" r="2" fill="#fff"/><circle cx="126" cy="72" r="2" fill="#fff"/>
  <path d="M100 102 v7 M100 109 Q88 120 80 110 M100 109 Q112 120 120 110" fill="none" stroke="${P.ink}" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M92 116 Q100 140 108 116 Z" fill="#FF8FA3" stroke="#D9607B" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="58" cy="98" rx="9" ry="5.5" fill="#FF8FA3" opacity=".55"/><ellipse cx="142" cy="98" rx="9" ry="5.5" fill="#FF8FA3" opacity=".55"/>
  ${shine(72, 56, 12, 5)}`;
}

function snake(): string {
  const g = '#6CC46A';
  const d = 'M40 160 C100 176 168 160 150 128 C134 100 50 124 60 86 C68 56 140 64 146 44';
  return `
  <path d="${d}" fill="none" stroke="${darken(g, 0.3)}" stroke-width="34" stroke-linecap="round"/>
  <path d="${d}" fill="none" stroke="${g}" stroke-width="24" stroke-linecap="round"/>
  <path d="${d}" fill="none" stroke="#B5E8A8" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 18" opacity=".9"/>
  <ellipse cx="146" cy="40" rx="27" ry="22" transform="rotate(-20 146 40)" ${s(g)}/>
  <circle cx="138" cy="32" r="6.5" fill="#fff"/><circle cx="158" cy="38" r="6.5" fill="#fff"/>
  <circle cx="139" cy="33" r="3.6" fill="${P.ink}"/><circle cx="159" cy="39" r="3.6" fill="${P.ink}"/>
  <path d="M136 52 Q148 60 160 50" fill="none" stroke="${P.ink}" stroke-width="3" stroke-linecap="round"/>
  <path d="M166 54 q14 6 22 2 M188 56 l6 -6 M188 56 l6 7" fill="none" stroke="#E8457A" stroke-width="3.4" stroke-linecap="round"/>
  <ellipse cx="128" cy="48" rx="6" ry="3.6" fill="#FF8FA3" opacity=".6"/>`;
}

function butterfly(): string {
  return `
  <path d="M100 100 C70 30 14 40 22 88 C26 112 70 118 100 104 Z" ${s('#B58CF0')}/>
  <path d="M100 100 C130 30 186 40 178 88 C174 112 130 118 100 104 Z" ${s('#B58CF0')}/>
  <path d="M100 108 C66 112 36 134 50 164 C62 184 96 150 100 118 Z" ${s('#FF9AB3')}/>
  <path d="M100 108 C134 112 164 134 150 164 C138 184 104 150 100 118 Z" ${s('#FF9AB3')}/>
  <circle cx="54" cy="76" r="13" fill="#FFE27A" opacity=".9"/><circle cx="146" cy="76" r="13" fill="#FFE27A" opacity=".9"/>
  <circle cx="68" cy="152" r="8" fill="#fff" opacity=".7"/><circle cx="132" cy="152" r="8" fill="#fff" opacity=".7"/>
  <path d="M96 70 Q80 36 66 30 M104 70 Q120 36 134 30" fill="none" stroke="${P.ink}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="66" cy="30" r="5" fill="${P.ink}"/><circle cx="134" cy="30" r="5" fill="${P.ink}"/>
  <ellipse cx="100" cy="108" rx="14" ry="48" ${s('#7A5A8A')}/>
  <circle cx="100" cy="70" r="17" ${s('#7A5A8A')}/>
  ${face(100, 70, 0.7, false).replace(new RegExp(P.ink, 'g'), '#fff')}
  ${shine(60, 62, 12, 5, -40)}`;
}

function tree(): string {
  const g = '#6CC46A';
  return `
  <path d="M86 196 L90 130 L110 130 L114 196 Z" ${s('#B77A4B')}/>
  <path d="M100 150 L76 122 M100 142 L126 112" fill="none" stroke="${darken('#B77A4B', 0.3)}" stroke-width="7" stroke-linecap="round"/>
  <circle cx="64" cy="100" r="38" ${s(g)}/><circle cx="138" cy="100" r="38" ${s(g)}/>
  <circle cx="100" cy="62" r="46" ${s(g)}/><circle cx="100" cy="104" r="42" ${s(g)}/>
  <circle cx="64" cy="100" r="30" fill="${g}"/><circle cx="138" cy="100" r="30" fill="${g}"/><circle cx="100" cy="104" r="36" fill="${g}"/>
  <circle cx="72" cy="124" r="6" fill="#FF6F91"/><circle cx="136" cy="88" r="6" fill="#FF6F91"/><circle cx="104" cy="44" r="6" fill="#FFD84D"/>
  ${face(100, 86, 0.95)}
  ${shine(66, 64, 14, 6, -40)}`;
}

function frog(): string {
  const g = '#7FCF6E';
  return `
  <ellipse cx="100" cy="150" rx="58" ry="40" ${s(g)}/>
  <ellipse cx="100" cy="164" rx="32" ry="22" fill="#D5F2C4"/>
  <ellipse cx="46" cy="178" rx="26" ry="12" ${s(g)}/><ellipse cx="154" cy="178" rx="26" ry="12" ${s(g)}/>
  <ellipse cx="100" cy="102" rx="64" ry="48" ${s(g)}/>
  <circle cx="64" cy="58" r="24" ${s(g)}/><circle cx="136" cy="58" r="24" ${s(g)}/>
  <circle cx="64" cy="58" r="15" fill="#fff"/><circle cx="136" cy="58" r="15" fill="#fff"/>
  <circle cx="67" cy="60" r="8.5" fill="${P.ink}"/><circle cx="133" cy="60" r="8.5" fill="${P.ink}"/>
  <circle cx="70" cy="56" r="3" fill="#fff"/><circle cx="136" cy="56" r="3" fill="#fff"/>
  <path d="M54 110 Q100 148 146 110" fill="none" stroke="${P.ink}" stroke-width="5" stroke-linecap="round"/>
  <circle cx="90" cy="94" r="3.4" fill="${darken(g, 0.3)}"/><circle cx="110" cy="94" r="3.4" fill="${darken(g, 0.3)}"/>
  <ellipse cx="50" cy="104" rx="10" ry="6" fill="#FF8FA3" opacity=".55"/><ellipse cx="150" cy="104" rx="10" ry="6" fill="#FF8FA3" opacity=".55"/>
  ${shine(60, 96, 13, 5, -25)}`;
}

function turtle(): string {
  const g = '#6CC46A';
  return `
  <ellipse cx="46" cy="162" rx="20" ry="14" ${s('#B5E08C')}/><ellipse cx="146" cy="168" rx="20" ry="14" ${s('#B5E08C')}/>
  <path d="M30 150 q-16 -2 -14 10" fill="none" stroke="#9BCB72" stroke-width="9" stroke-linecap="round"/>
  <ellipse cx="170" cy="96" rx="26" ry="24" ${s('#B5E08C')}/>
  <circle cx="178" cy="90" r="4.4" fill="${P.ink}"/><circle cx="179.4" cy="88.6" r="1.4" fill="#fff"/>
  <path d="M168 104 Q178 112 188 102" fill="none" stroke="${P.ink}" stroke-width="3.2" stroke-linecap="round"/>
  <ellipse cx="164" cy="102" rx="6" ry="3.6" fill="#FF8FA3" opacity=".6"/>
  <path d="M26 156 C20 84 62 40 104 40 C150 40 180 86 170 156 Z" ${s('#8FB04A')}/>
  <path d="M42 150 C38 92 70 56 104 56 C140 56 162 94 156 150 Z" ${s(g)}/>
  <path d="M104 56 V150 M66 82 L104 98 L142 82 M52 124 L104 98 L152 124" fill="none" stroke="${darken(g, 0.3)}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  ${shine(70, 74, 14, 6, -40)}
  <rect x="24" y="150" width="148" height="14" rx="7" ${s('#D8C36A')}/>`;
}

function lion(): string {
  const mane = '#F7A24A';
  const petals = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return `<circle cx="${(100 + 62 * Math.cos(a)).toFixed(1)}" cy="${(102 + 62 * Math.sin(a)).toFixed(1)}" r="28" ${s(mane, 5)}/>`;
  }).join('');
  return `
  ${petals}
  <circle cx="100" cy="102" r="62" fill="${mane}"/>
  <circle cx="58" cy="52" r="15" ${s('#FFD08A')}/><circle cx="142" cy="52" r="15" ${s('#FFD08A')}/>
  <ellipse cx="100" cy="106" rx="50" ry="46" ${s('#FFD27A')}/>
  <ellipse cx="100" cy="124" rx="26" ry="20" fill="#FFF0CF"/>
  <path d="M90 106 L110 106 L100 117 Z" fill="#D9607B" stroke="${P.ink}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M100 117 v8 M100 125 Q88 134 80 124 M100 125 Q112 134 120 124" fill="none" stroke="${P.ink}" stroke-width="3.4" stroke-linecap="round"/>
  <circle cx="78" cy="90" r="6" fill="${P.ink}"/><circle cx="122" cy="90" r="6" fill="${P.ink}"/>
  <circle cx="80" cy="88" r="2" fill="#fff"/><circle cx="124" cy="88" r="2" fill="#fff"/>
  <ellipse cx="62" cy="108" rx="9" ry="5.5" fill="#FF8FA3" opacity=".55"/><ellipse cx="138" cy="108" rx="9" ry="5.5" fill="#FF8FA3" opacity=".55"/>
  ${shine(64, 70, 14, 6, -35)}`;
}

function mountain(): string {
  return `
  <circle cx="150" cy="56" r="26" ${s('#FFD84D')}/>
  <g stroke="#FFC13D" stroke-width="5" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M0 -34 L0 -44" transform="translate(150 56) rotate(${a})"/>`).join('')}</g>
  <path d="M8 178 L82 48 L156 178 Z" ${s('#9A82E0')}/>
  <path d="M90 178 L142 92 L196 178 Z" ${s('#7FB8F0')}/>
  <path d="M82 48 L58 90 L72 84 L82 98 L92 84 L106 90 Z" fill="#fff" stroke="#E6EEF8" stroke-width="3" stroke-linejoin="round"/>
  ${face(82, 132, 0.95)}
  <rect x="4" y="170" width="192" height="22" rx="11" ${s('#8EDB84')}/>`;
}

function star(): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 86 : 42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(100 + r * Math.cos(a)).toFixed(1)},${(108 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return `
  <polygon points="${pts}" ${s('#FFD84D', 7)}/>
  ${face(100, 112, 1.05)}
  ${shine(76, 62, 14, 6, -45)}`;
}

const ART: Record<Exclude<YogaIconId, 'elephant'>, () => string> = { cat, dog, snake, butterfly, tree, frog, turtle, lion, mountain, star };

export function yogaAnimalSvg(id: YogaIconId, cls = 'art'): string {
  if (id === 'elephant') return pictureSvg('elephant', cls);
  return `<svg class="${cls}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${ART[id]()}</svg>`;
}
