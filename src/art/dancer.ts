/**
 * The dancing girl of "Táncolj velem!": the shared jointed rig (girl.ts) moved by the motion library
 * (girlMotion.ts) and the rig runtime (girlRig.ts), all on the beat. This module builds her markup:
 * live figures get their pose from a GirlRig each frame; `frozen` ones are baked at the move's
 * signature phase (next-move bubble, mode icon, debug sheet) and never move.
 */
import { darken } from './color';
import { girlSvg } from './girl';
import { motionOf } from './girlMotion';
import { settledPoses } from './girlRig';
import type { DanceFigure } from '../data/dance';

export { SKIN, SKIN_LINE, HAIR, DRESS, DRESS_LINE, SHOE, SHOE_LINE, seg } from './girl';

/** The classes of a dance figure's <svg> (the screenshots and tests read the move from `dance-<move>`). */
export function danceKidClass(figure: DanceFigure, frozen = false, extra = ''): string {
  return ['dance-kid', `dance-${figure}`, frozen ? 'frozen' : '', extra].filter(Boolean).join(' ');
}

/** The figure as an inline SVG string (standing at rest unless `frozen`). */
export function danceKidSvg(figure: DanceFigure, opts: { frozen?: boolean; cls?: string; phase?: number } = {}): string {
  const cls = danceKidClass(figure, opts.frozen, opts.cls);
  if (!opts.frozen) return girlSvg({ cls });
  const m = motionOf(figure);
  const [pose] = settledPoses(figure, [opts.phase ?? m.sig]);
  return girlSvg({ cls, pose });
}

/** Little floating decorations for the beat. */
export function heartSvg(fill: string, cls = 'art'): string {
  return `<svg class="${cls}" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M20 35 C4 24 4 9 14 8 C18 8 20 11 20 13 C20 11 22 8 26 8 C36 9 36 24 20 35 Z" fill="${fill}" stroke="${darken(fill, 0.28)}" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="13" cy="14" rx="3" ry="2" fill="#fff" opacity=".6"/></svg>`;
}

export function noteSvg(fill: string, cls = 'art'): string {
  return `<svg class="${cls}" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M17 29 V7 L31 11 V16 L22 13.5 V29" fill="${fill}" stroke="${darken(fill, 0.28)}" stroke-width="3" stroke-linejoin="round"/>
  <ellipse cx="13" cy="30" rx="7.5" ry="5.5" fill="${fill}" stroke="${darken(fill, 0.28)}" stroke-width="3"/></svg>`;
}
