/** Child-facing play screen: no text, only pictures, colors, animation and sound. */
import { colorBlobSvg, tileSvg, pictureSvg } from '../art/tiles';
import { cardStepIconSvg, controlIconSvg, jarSvg, kidSvg, snowflakeSvg, starSvg } from '../art/extras';
import { danceKidClass, danceKidSvg, heartSvg, noteSvg } from '../art/dancer';
import { GirlRig, RigDriver } from '../art/girlRig';
import { DANCE_ANIMALS } from '../data/tiles';
import { frozenStatueHtml, yogaGirlSvg, applyYogaPose } from '../art/yogaGirl';
import { yogaAnimalSvg } from '../art/yogaAnimals';
import { balloonSvg, yogaNightHtml, yogaSceneHtml } from '../art/yogaScenes';
import { BREATH_ORDER } from '../data/yoga';
import { YOGA_END_BUTTONS_MS, stepBreathCount, yogaBpm } from '../game/yoga';
import { ui } from '../i18n/hu';
import type { Song } from '../audio/songs/types';
import { GameSession, type CueView, type SessionHost } from '../game/session';
import { jarSlot } from '../game/jar';
import type { Target } from '../i18n/hu';
import { debug } from '../debug';
import { preloadClips, setVoiceEnabled } from '../speech';
import { saveSettings, speedBpm, stepSpacing, type Settings, type SpeedKey } from '../state/settings';
import { toggleFullscreen, keepAwake } from '../wakelock';
import { againIconSvg, homeIconSvg } from '../art/extras';
import { animate, h } from './dom';
import { burst } from './fx';

export interface PlayContext {
  settings: Settings;
  song: Song;
  startBpm: number;
  onFinish(stars: number): void;
  onEnd(): void;
  /** Yoga: the ending's "again" button starts the same story once more. */
  onAgain?(): void;
}

const SPEED_ICONS: Record<SpeedKey, string> = { slow: '🐢', normal: '🐇', fast: '🐆' };

function targetArt(target: Target, cls = 'art'): string {
  return target.kind === 'tile' ? tileSvg(target.id, cls) : colorBlobSvg(target.id, cls);
}

function yogaMarkup(story: Settings['story']): string {
  return `
    <div class="yg-scene yg-${story}">${yogaSceneHtml(story)}</div>
    ${yogaNightHtml()}
    <div class="yg-stage">
      <div class="yg-icon" hidden></div>
      <div class="yg-girl">${yogaGirlSvg('stand')}</div>
      <div class="yg-balloon">${balloonSvg()}<div class="yg-dots"></div></div>
    </div>
    <div class="yg-end">
      <button class="yg-btn again" data-yg="again" aria-label="${ui.again}">${againIconSvg('icon')}</button>
      <button class="yg-btn home" data-yg="home" aria-label="${ui.home}" title="${ui.home}">${homeIconSvg('icon')}</button>
    </div>`;
}

export function mountPlay(root: HTMLElement, ctx: PlayContext): () => void {
  const { settings, song } = ctx;
  const yoga = settings.mode === 'yoga';
  const el = h('div', { class: `play mode-${settings.mode}` });
  el.innerHTML = `
    <div class="bg-decor"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="parent-corner" role="toolbar">
      <button data-act="pause" aria-label="${ui.pause}" title="${ui.pause} (P)">${controlIconSvg('pause')}</button>
      ${(['slow', 'normal', 'fast'] as SpeedKey[]).map((k) => `<button data-speed="${k}" aria-label="${ui.speeds[k]}" title="${ui.speeds[k]}">${SPEED_ICONS[k]}</button>`).join('')}
      ${settings.mode === 'freeze' ? '' : `<button data-act="fewer" aria-label="${yoga ? ui.fewerBreaths : ui.fewerCards}" title="${yoga ? ui.fewerBreaths : ui.fewerCards} (←)">${cardStepIconSvg('minus')}</button><button data-act="more" aria-label="${yoga ? ui.moreBreaths : ui.moreCards}" title="${yoga ? ui.moreBreaths : ui.moreCards} (→)">${cardStepIconSvg('plus')}</button>`}
      <button data-act="end" aria-label="${ui.end}" title="${ui.end} (Esc)">${controlIconSvg('stop')}</button>
      <button data-act="fullscreen" aria-label="${ui.fullscreen}" title="${ui.fullscreen}">${controlIconSvg('fullscreen')}</button>
    </div>
    <div class="stage">
      <div class="kid-slot"></div>
      <div class="card-slot"><div class="card" hidden><div class="card-art"></div></div></div>
      <div class="dots"></div>
    </div>
    ${settings.mode === 'dance' ? `<div class="dm-stage"><div class="dm-girl"></div><div class="dm-next" hidden><div class="dm-bubble"><div class="dm-mini"></div></div><div class="dots"></div></div></div>` : ''}
    <div class="dance" hidden></div>
    <div class="freeze" hidden></div>
    <div class="jar"><div class="jar-stars"></div>${jarSvg()}</div>
    ${yoga ? yogaMarkup(settings.story) : ''}
    <div class="fx-layer"></div>`;
  root.appendChild(el);

  const q = <T extends HTMLElement>(sel: string) => el.querySelector(sel) as T;
  const card = q('.card');
  const cardArt = q('.card-art');
  const kidSlot = q('.kid-slot');
  const dotsEl = q('.dots');
  const dance = q('.dance');
  const freeze = q('.freeze');
  const jarStars = q('.jar-stars');
  const fx = q('.fx-layer');
  const pauseBtn = q('[data-act="pause"]');
  const girl = el.querySelector<HTMLElement>('.dm-girl');
  const nextBox = el.querySelector<HTMLElement>('.dm-next');
  const nextFig = el.querySelector<HTMLElement>('.dm-mini');
  const nextDots = nextBox?.querySelector<HTMLElement>('.dots');
  /** The girls (dance mode and move card) are moved by rigs that follow the beat clock. */
  const rigs = new RigDriver();
  let girlRig: GirlRig | null = null;
  let kidRig: GirlRig | null = null;
  const beatNow = () => Math.round(rigs.clock.pos(performance.now()));
  if (girl) {
    girl.innerHTML = danceKidSvg('idle');
    girlRig = rigs.add(new GirlRig(girl.querySelector('svg')!));
    girlRig.setMotion('idle', 0);
  }
  let floaters = 0;
  let stars = 0;
  let beatParity = 0;
  let disposed = false;
  let endTimer: ReturnType<typeof setTimeout> | undefined;

  const centerOf = (node: Element) => {
    const r = node.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  const addStar = () => {
    const slot = jarSlot(stars);
    const star = h('span', { class: 'jar-star' }, starSvg(['#FFD84D', '#FFB347', '#FFE680'][stars % 3]));
    star.style.left = `${(slot.x / 160) * 100}%`;
    star.style.top = `${(slot.y / 220) * 100}%`;
    star.style.setProperty('--rot', `${slot.rot}deg`);
    star.style.setProperty('--s', String(slot.size));
    jarStars.appendChild(star);
    stars++;
  };

  /* ---------- dance stage (freeze mode) ---------- */
  const buildDance = () => {
    dance.hidden = false;
    dance.innerHTML = DANCE_ANIMALS.map(
      (id, i) =>
        `<div class="animal a${i}"><div class="sway"><div class="hop">${pictureSvg(id, 'art')}</div></div></div>`,
    ).join('') + `<div class="disco"><i></i><i></i><i></i><i></i><i></i></div>`;
  };

  const setAnimationsPlaying = (scope: Element, playing: boolean) => {
    scope
      .getAnimations({ subtree: true })
      // the frozen mini figures stay paused through pause/resume
      .filter((a) => !(a.effect as KeyframeEffect | null)?.target?.closest?.('.frozen'))
      .forEach((a) => (playing ? a.play() : a.pause()));
  };

  /** A heart or note floats up beside the girl on the beat. */
  const floatDecor = (spb: number) => {
    if (floaters >= 8) return;
    const n = h('span', { class: 'dm-float' }, Math.random() < 0.5 ? heartSvg(['#FF6F91', '#FF9AB3', '#E8457A'][stars % 3]!) : noteSvg(['#9A82E0', '#2E8DE6', '#4FAE4D'][stars % 3]!));
    const left = Math.random() < 0.5 ? 30 + Math.random() * 12 : 58 + Math.random() * 12;
    n.style.left = `${left}%`;
    n.style.top = `${42 + Math.random() * 22}%`;
    el.querySelector('.dm-stage')?.appendChild(n);
    floaters++;
    const dir = left < 50 ? -1 : 1;
    const a = animate(
      n,
      [
        { transform: 'translate(0,0) scale(.3) rotate(0deg)', opacity: 0 },
        { transform: `translate(${dir * 2}vw,-8vh) scale(1) rotate(${dir * 10}deg)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${dir * 5}vw,-26vh) scale(.9) rotate(${-dir * 12}deg)`, opacity: 0 },
      ],
      { duration: spb * 4000, easing: 'ease-out' },
    );
    const done = () => {
      n.remove();
      floaters--;
    };
    if (a) a.onfinish = done;
    else done();
  };

  const host: SessionHost = {
    onBeat(beat, spb) {
      rigs.clock.sync(beat, spb, performance.now());
      el.style.setProperty('--beat-s', `${spb}s`);
      el.style.setProperty('--beat', `${spb}s`);
      beatParity = beat % 2;
      if (girl) floatDecor(spb);
      if (!card.hidden) {
        animate(cardArt, [{ transform: 'scale(1)' }, { transform: 'scale(1.045) translateY(-1.2%)' }, { transform: 'scale(1)' }], {
          duration: spb * 700,
          easing: 'ease-out',
        });
      }
      if (settings.mode === 'freeze' && !dance.hidden && !el.classList.contains('frozen')) {
        dance.querySelectorAll<HTMLElement>('.hop').forEach((hop, i) => {
          const dir = (i + beatParity) % 2 === 0 ? 1 : -1;
          animate(
            hop,
            [
              { transform: 'translateY(0) rotate(0deg) scale(1,1)' },
              { transform: `translateY(-9vh) rotate(${dir * 9}deg) scale(.95,1.08)`, offset: 0.45 },
              { transform: 'translateY(0) rotate(0deg) scale(1.08,.92)', offset: 0.85 },
              { transform: 'translateY(0) rotate(0deg) scale(1,1)' },
            ],
            { duration: spb * 900, easing: 'ease-in-out' },
          );
        });
      }
    },

    onCue(cue: CueView) {
      card.hidden = false;
      cardArt.innerHTML = targetArt(cue.spec.target);
      animate(
        card,
        [
          { transform: 'scale(.15,.15) rotate(-8deg)', opacity: 0 },
          { transform: 'scale(1.22,.8) rotate(3deg)', opacity: 1, offset: 0.4 },
          { transform: 'scale(.9,1.14) rotate(-2deg)', offset: 0.65 },
          { transform: 'scale(1.04,.97)', offset: 0.85 },
          { transform: 'scale(1,1) rotate(0deg)' },
        ],
        { duration: 650, easing: 'ease-out' },
      );
      dotsEl.innerHTML = Array.from({ length: cue.dots }, () => '<span class="dot"></span>').join('');
      dotsEl.classList.remove('hidden');
      if (settings.moves) {
        kidSlot.hidden = false;
        kidSlot.innerHTML = kidSvg(cue.spec.move);
        rigs.remove(kidRig);
        kidRig = rigs.add(new GirlRig(kidSlot.querySelector('svg')!));
        kidRig.setMotion(`card:${cue.spec.move}`, beatNow());
        animate(kidSlot, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)' }], {
          duration: 500,
          easing: 'ease-out',
        });
      }
    },

    onDot(dot) {
      const d = dotsEl.children[dot] as HTMLElement | undefined;
      if (!d) return;
      d.classList.add('lit');
      animate(d, [{ transform: 'scale(.6)' }, { transform: 'scale(1.35)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
    },

    onJump() {
      const c = centerOf(card);
      animate(
        card,
        [
          { transform: 'translateY(0) scale(1,1)' },
          { transform: 'translateY(2%) scale(1.1,.88)', offset: 0.18 },
          { transform: 'translateY(-14%) scale(.94,1.12) rotate(-3deg)', offset: 0.5 },
          { transform: 'translateY(0) scale(1.1,.9)', offset: 0.78 },
          { transform: 'translateY(0) scale(1,1)' },
        ],
        { duration: 700, easing: 'ease-in-out' },
      );
      const flash = h('div', { class: 'flash' });
      flash.style.left = `${c.x}px`;
      flash.style.top = `${c.y}px`;
      fx.appendChild(flash);
      flash.addEventListener('animationend', () => flash.remove());
      burst(fx, c.x, c.y, 18, 1.4);
      dotsEl.querySelectorAll('.dot').forEach((d) => d.classList.add('lit'));
      addStar();
    },

    onDanceMove(move) {
      if (!girl || !girlRig) return;
      // the same figure keeps dancing: the rig blends from the previous move into the new one
      girlRig.svg.setAttribute('class', `girl girl-girl ${danceKidClass(move ?? 'idle')}`);
      girlRig.setMotion(move ?? 'idle', beatNow());
      nextBox!.hidden = true;
      if (!move) return;
      const c = centerOf(girl);
      burst(fx, c.x, c.y * 0.9, 18, 1.5);
      addStar();
    },

    onDanceNext(move, dots) {
      if (!nextBox || !nextFig || !nextDots) return;
      nextFig.innerHTML = danceKidSvg(move, { frozen: true });
      nextDots.innerHTML = Array.from({ length: dots }, () => '<span class="dot"></span>').join('');
      nextBox.hidden = false;
      animate(nextBox, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)' }], {
        duration: 420,
        easing: 'ease-out',
      });
    },

    onDanceDot(dot) {
      const d = nextDots?.children[dot] as HTMLElement | undefined;
      if (!d) return;
      d.classList.add('lit');
      animate(d, [{ transform: 'scale(.6)' }, { transform: 'scale(1.35)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
    },

    onDanceStart() {
      buildDance();
    },

    onYogaPose(info) {
      const rig = el.querySelector<SVGElement>('.yg-girl .yg-rig');
      el.style.setProperty('--breath', `${info.spb * 8}s`);
      el.classList.remove('ph-in', 'ph-out');
      if (rig) applyYogaPose(rig, info.step.figure);
      const icon = q('.yg-icon');
      if (info.step.icon) {
        icon.hidden = false;
        icon.innerHTML = yogaAnimalSvg(info.step.icon);
        animate(icon, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 900, easing: 'ease-out' });
      } else icon.hidden = true;
      q('.yg-dots').innerHTML = Array.from({ length: info.breaths }, () => '<i class="on"></i>').join('');
      // the last pose: the sky slowly turns to night while she lies there
      if (info.step.figure === 'starLying') {
        el.style.setProperty('--night-s', `${(info.lead + info.breaths * 8) * info.spb}s`);
        el.classList.add('night');
      }
    },

    onYogaBreath(phase, _breath, _breaths, spb) {
      el.style.setProperty('--ph', `${spb * 4}s`);
      el.style.setProperty('--breath', `${spb * 8}s`);
      el.classList.toggle('ph-in', phase === 'in');
      el.classList.toggle('ph-out', phase === 'out');
    },

    onYogaBreathDone(breath) {
      q('.yg-dots').children[breath]?.classList.remove('on');
    },

    onYogaPoseEnd() {
      el.classList.remove('ph-in');
      el.classList.add('ph-out');
    },

    onYogaOutro() {
      el.classList.add('night', 'ending');
      if (!el.style.getPropertyValue('--night-s')) el.style.setProperty('--night-s', '8s');
      endTimer = setTimeout(() => el.classList.add('end-ready'), YOGA_END_BUTTONS_MS);
    },

    onFreeze(target, _hold, statue) {
      el.classList.add('frozen');
      setAnimationsPlaying(dance, false);
      freeze.hidden = false;
      freeze.innerHTML = `
        <div class="frost"></div>
        <div class="ice-row ${target ? 'with-tile' : ''}">
          <div class="statue-wrap">${frozenStatueHtml(statue)}</div>
          ${target ? `<div class="freeze-card">${targetArt(target)}</div>` : ''}
        </div>
        <div class="flakes">${Array.from({ length: 9 }, (_, i) => `<span style="left:${6 + i * 11}%;animation-delay:${(i % 4) * 0.5}s">${snowflakeSvg('#fff', 'art', '#9ED8F2')}</span>`).join('')}</div>`;
      animate(freeze, [{ opacity: 0 }, { opacity: 1 }], { duration: 350, fill: 'both' });
      const ice = freeze.querySelector('.statue-wrap');
      if (ice) animate(ice, [{ transform: 'scale(.2) rotate(-12deg)' }, { transform: 'scale(1.15,.9)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 600, easing: 'ease-out' });
      const c = centerOf(freeze);
      burst(fx, c.x, c.y * 0.9, 16, 1.6);
      addStar();
    },

    onThaw() {
      el.classList.remove('frozen');
      const a = animate(freeze, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
      const done = () => {
        freeze.hidden = true;
        freeze.getAnimations().forEach((x) => x.cancel());
      };
      if (a) a.onfinish = done;
      else done();
      setAnimationsPlaying(dance, true);
      const c = centerOf(el);
      burst(fx, c.x, c.y, 14, 2);
    },

    onPauseChange(paused) {
      el.classList.toggle('paused', paused);
      pauseBtn.innerHTML = controlIconSvg(paused ? 'play' : 'pause');
      pauseBtn.setAttribute('aria-label', paused ? ui.resume : ui.pause);
      rigs.clock.setPaused(paused, performance.now());
      setAnimationsPlaying(el, !paused);
    },

    onFinish() {
      if (!disposed) ctx.onFinish(stars);
    },
  };

  setVoiceEnabled(settings.voice);
  if (settings.voice) preloadClips();
  const session = new GameSession(
    { settings, song, startBpm: ctx.startBpm, barsOverride: debug.bars, yogaFast: debug.yogaFast },
    host,
  );
  const releaseWake = keepAwake();
  if (settings.mode === 'yoga') el.style.setProperty('--ph', '4s');
  void session.start();

  /* ---------- parent interaction ---------- */
  const levelBpm = (key: SpeedKey) => (yoga ? yogaBpm(key) : speedBpm(song.defaultBpm, key));
  const setSpeed = (key: SpeedKey) => session.setBpm(levelBpm(key));
  const SPEED_ORDER: SpeedKey[] = ['slow', 'normal', 'fast'];
  const stepSpeed = (dir: 1 | -1) => {
    const levels = SPEED_ORDER.map(levelBpm);
    const now = session.targetBpm;
    const next = dir > 0 ? levels.find((b) => b > now) : [...levels].reverse().find((b) => b < now);
    if (next !== undefined) session.setBpm(next);
  };

  const stepCards = (dir: 1 | -1) => {
    if (settings.mode === 'freeze') return;
    if (yoga) {
      const nextB = stepBreathCount(settings.breaths, dir);
      if (nextB === settings.breaths) return;
      settings.breaths = nextB; // persists, applies from the next pose
      saveSettings(settings);
      session.setBreaths(nextB);
      syncCards();
      return;
    }
    const next = stepSpacing(settings.spacing, dir);
    if (next === settings.spacing) return;
    settings.spacing = next; // persists for the next game too
    saveSettings(settings);
    session.setSpacing(next);
    syncCards();
  };
  const syncCards = () => {
    const fewer = el.querySelector<HTMLButtonElement>('[data-act="fewer"]');
    const more = el.querySelector<HTMLButtonElement>('[data-act="more"]');
    if (yoga) {
      if (fewer) fewer.disabled = settings.breaths === BREATH_ORDER[0];
      if (more) more.disabled = settings.breaths === BREATH_ORDER[BREATH_ORDER.length - 1];
      return;
    }
    if (fewer) fewer.disabled = settings.spacing === 16;
    if (more) more.disabled = settings.spacing === 4;
  };
  syncCards();

  const cheer = (x: number, y: number) => {
    if (session.isPaused) return;
    session.cheer();
    if (!yoga) burst(fx, x, y, 12, 1); // yoga: a soft sparkle sound only, nothing flies
  };

  const onPointer = (ev: PointerEvent) => {
    if ((ev.target as HTMLElement).closest('.parent-corner, .yg-end')) return;
    cheer(ev.clientX, ev.clientY);
  };

  const onKey = (ev: KeyboardEvent) => {
    if (ev.repeat) return;
    const k = ev.key;
    if (k === ' ' || k === 'Spacebar') {
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      cheer(r.width * (0.3 + Math.random() * 0.4), r.height * (0.3 + Math.random() * 0.4));
    } else if (k === 'p' || k === 'P') session.togglePause();
    else if (k === 'Escape') ctx.onEnd();
    else if (k === 'ArrowDown') stepSpeed(-1);
    else if (k === 'ArrowUp') stepSpeed(1);
    else if (k === 'ArrowLeft') stepCards(-1);
    else if (k === 'ArrowRight') stepCards(1);
    else if (debug.enabled && (k === 'c' || k === 'C')) session.debugFinish();
    else if (debug.enabled && (k === 'f' || k === 'F')) session.debugFreeze();
  };

  const onCorner = (ev: MouseEvent) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.speed) setSpeed(b.dataset.speed as SpeedKey);
    else if (b.dataset.act === 'fewer') stepCards(-1);
    else if (b.dataset.act === 'more') stepCards(1);
    else if (b.dataset.act === 'pause') session.togglePause();
    else if (b.dataset.act === 'end') ctx.onEnd();
    else if (b.dataset.act === 'fullscreen') toggleFullscreen();
  };

  el.addEventListener('pointerdown', onPointer);
  q('.parent-corner').addEventListener('click', onCorner);
  el.querySelector('.yg-end')?.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!b || !el.classList.contains('end-ready')) return;
    if (b.dataset.yg === 'again') (ctx.onAgain ?? ctx.onEnd)();
    else ctx.onEnd();
  });
  window.addEventListener('keydown', onKey);

  return () => {
    disposed = true;
    rigs.dispose();
    clearTimeout(endTimer);
    session.end();
    releaseWake();
    window.removeEventListener('keydown', onKey);
    el.remove();
  };
}
