/** Debug only (?debug=1&poses=1): all 10 dance poses paused mid-move in one grid, for review. */
import { danceKidSvg } from '../art/dancer';
import { girlSvg, type GirlVariant } from '../art/girl';
import type { MotionId } from '../art/girlMotion';
import { MOVE_IDS } from '../data/moves';
import { settledPoses } from '../art/girlRig';
import { DANCE_MOVE_IDS } from '../data/dance';
import { danceLine } from '../i18n/hu';
import { frozenStatueHtml, yogaGirlSvg } from '../art/yogaGirl';
import { FIGURE_POSE_IDS } from '../data/yoga';
import { STATUE_IDS } from '../data/statues';
import { solvePose } from '../art/yogaPoses';
import { yogaAnimalSvg } from '../art/yogaAnimals';
import { YOGA_ICON_IDS } from '../data/yoga';
import { h } from './dom';

export function mountPoses(root: HTMLElement): () => void {
  const el = h('div', { class: 'poses' });
  el.innerHTML = DANCE_MOVE_IDS.map(
    (id) => `<div class="pose-cell">${danceKidSvg(id, { frozen: true })}<b>${id}</b><small>${danceLine(id)}</small></div>`,
  ).join('');
  root.appendChild(el);
  return () => el.remove();
}

/** Debug only (?debug=1&poses=yoga): every yoga pose (and the lying star), static. */
export function mountYogaPoses(root: HTMLElement): () => void {
  const el = h('div', { class: 'poses yoga-poses' });
  el.innerHTML = FIGURE_POSE_IDS.filter((id) => id !== 'stand')
    .map((id) => `<div class="pose-cell"><div class="pose-fig">${yogaGirlSvg(id, { still: true })}</div><b>${id}</b><small>${solvePose(id).contacts.join(' ')}</small></div>`)
    .join('');
  root.appendChild(el);
  return () => el.remove();
}

/** Debug only (?debug=1&poses=icons): the eleven animal icons. */
export function mountYogaIcons(root: HTMLElement): () => void {
  const el = h('div', { class: 'poses yoga-poses' });
  el.innerHTML = YOGA_ICON_IDS.map((id) => `<div class="pose-cell"><div class="pose-fig">${yogaAnimalSvg(id)}</div><b>${id}</b></div>`).join('');
  root.appendChild(el);
  return () => el.remove();
}

/** Debug only (?debug=1&poses=freeze): the freeze-dance statues, frosted as in the game. */
export function mountFreezePoses(root: HTMLElement): () => void {
  const el = h('div', { class: 'poses yoga-poses freeze-poses' });
  el.innerHTML = STATUE_IDS.map(
    (id) => `<div class="pose-cell"><div class="pose-fig">${frozenStatueHtml(id)}</div><b>${id}</b></div>`,
  ).join('');
  root.appendChild(el);
  return () => el.remove();
}

/** The four loop phases the contact sheets show for every move. */
export const PHASE_SHEET = [0, 0.25, 0.5, 0.75] as const;

function phaseRow(id: MotionId, title: string, variant: GirlVariant): string {
  const figs = settledPoses(id, PHASE_SHEET)
    .map((pose, i) => `<figure>${girlSvg({ cls: 'dance-kid frozen', variant, pose })}<figcaption>${PHASE_SHEET[i]}</figcaption></figure>`)
    .join('');
  return `<section class="phase-row"><h3>${title}</h3><div class="phase-figs">${figs}</div></section>`;
}

/**
 * Debug only (?debug=1&poses=phases): every dance move at four phases of its loop (0, ¼, ½, ¾; phase 0 is the hit on
 * the beat), with the springs settled in as in the game. Deterministic: no blinks, no breathing.
 */
export function mountDancePhases(root: HTMLElement): () => void {
  const el = h('div', { class: 'poses phases-sheet' });
  el.innerHTML = DANCE_MOVE_IDS.map((id) => phaseRow(id, id, 'girl')).join('');
  root.appendChild(el);
  return () => el.remove();
}

/** Debug only (?debug=1&poses=kid): the six move-card moves (the card kid is the same rig) at four phases. */
export function mountKidPhases(root: HTMLElement): () => void {
  const el = h('div', { class: 'poses phases-sheet' });
  el.innerHTML = MOVE_IDS.map((id) => phaseRow(`card:${id}`, id, id === 'bunny' ? 'bunny' : id === 'frog' ? 'frog' : 'girl')).join('');
  root.appendChild(el);
  return () => el.remove();
}
