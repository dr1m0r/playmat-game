/** End-of-song celebration: confetti, parading tiles, overflowing jar, fanfare, big "again" button. */
import { againIconSvg, homeIconSvg, jarSvg, starSvg } from '../art/extras';
import { tileSvg } from '../art/tiles';
import { TILE_IDS } from '../data/tiles';
import { engine } from '../audio/engine';
import { jarSlot } from '../game/jar';
import { speech } from '../i18n/hu';
import { ui } from '../i18n/hu';
import { cancelSpeech, speak } from '../speech';
import { h } from './dom';
import { burst, Confetti } from './fx';

export interface CelebrateContext {
  stars: number;
  onAgain(): void;
  onHome(): void;
}

export function mountCelebrate(root: HTMLElement, ctx: CelebrateContext): () => void {
  const el = h('div', { class: 'celebrate' });
  const parade = TILE_IDS.map((id, i) => {
    const lane = i % 3;
    const dur = 11 + (i % 4) * 1.5;
    const delay = -((i * 1.37) % dur);
    return `<div class="parade-tile lane${lane}" style="animation-duration:${dur}s;animation-delay:${delay}s"><div class="dancer" style="animation-delay:${(i % 3) * 0.12}s">${tileSvg(id)}</div></div>`;
  }).join('');
  el.innerHTML = `
    <canvas class="confetti"></canvas>
    <div class="parade">${parade}</div>
    <div class="big-jar"><div class="jar-stars"></div>${jarSvg()}</div>
    <div class="fx-layer"></div>
    <button class="again-btn" id="again" aria-label="${ui.again}">${againIconSvg('icon')}</button>
    <button class="home-btn" id="home" aria-label="${ui.home}" title="${ui.home}">${homeIconSvg('icon')}</button>`;
  root.appendChild(el);

  const q = <T extends HTMLElement>(sel: string) => el.querySelector(sel) as T;
  const confetti = new Confetti(q<HTMLCanvasElement>('.confetti'));
  confetti.start();

  // fill the jar, then keep stars popping out of the top ("overflow")
  const jarStars = q('.jar-stars');
  const total = Math.max(ctx.stars, 12);
  for (let i = 0; i < Math.min(total, 40); i++) {
    const slot = jarSlot(i);
    const star = h('span', { class: 'jar-star static' }, starSvg(['#FFD84D', '#FFB347', '#FFE680'][i % 3]));
    star.style.left = `${(slot.x / 160) * 100}%`;
    star.style.top = `${(slot.y / 220) * 100}%`;
    star.style.setProperty('--rot', `${slot.rot}deg`);
    star.style.setProperty('--s', String(slot.size));
    jarStars.appendChild(star);
  }
  const fx = q('.fx-layer');
  const popOut = () => {
    const r = q('.big-jar').getBoundingClientRect();
    burst(fx, r.left + r.width / 2, r.top + r.height * 0.1, 8, 1.8);
  };
  popOut();
  const interval = setInterval(popOut, 900);

  try {
    engine.fanfare();
  } catch {
    /* sound is optional */
  }
  const voiceTimer = setTimeout(() => speak(speech.celebrate), 700);

  el.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('button');
    if (b?.id === 'again') ctx.onAgain();
    else if (b?.id === 'home') ctx.onHome();
  });

  return () => {
    clearInterval(interval);
    clearTimeout(voiceTimer);
    confetti.stop();
    cancelSpeech();
    el.remove();
  };
}
