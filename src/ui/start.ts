/** Parent start screen: pick mode, song, speed, options, then press the big green Play button. */
import { SONGS, getSong } from '../audio/songs/index';
import { ui } from '../i18n/hu';
import { TILE_IDS } from '../data/tiles';
import { tileSvg } from '../art/tiles';
import { danceKidSvg } from '../art/dancer';
import { yogaGirlSvg } from '../art/yogaGirl';
import { BREATH_ORDER, YOGA_STORIES, type BreathCount, type StoryId } from '../data/yoga';
import { breathSeconds, yogaBpm } from '../game/yoga';
import { balloonsIconSvg, cardsIconSvg, playIconSvg, rainbowDotsSvg, snowflakeSvg } from '../art/extras';
import {
  BPM_MAX,
  BPM_MIN,
  effectiveBpm,
  saveSettings,
  speedBpm,
  speedForBpm,
  SPACING_ORDER,
  type Mode,
  type Settings,
  type Spacing,
  type SpeedKey,
} from '../state/settings';
import { cueSeconds } from '../game/timeline';
import { h } from './dom';

export interface StartContext {
  settings: Settings;
  onPlay(settings: Settings): void;
}

const TITLE_COLORS = ['#D93A5E', '#F7894A', '#E8B800', '#4FAE4D', '#2E8DE6', '#9A82E0'];
const SPEED_ICONS: Record<SpeedKey, string> = { slow: '🐢', normal: '🐇', fast: '🐆' };
const MODE_ICON: Record<Mode, () => string> = {
  pictures: () => tileSvg('duck', 'icon'),
  colors: () => rainbowDotsSvg('icon'),
  freeze: () => snowflakeSvg('#fff', 'icon', '#6BBBE6'),
  dance: () => danceKidSvg('handsUp', { frozen: true }),
  yoga: () => yogaGirlSvg('tree', { still: true, viewBox: '62 4 176 208' }),
};

export function mountStart(root: HTMLElement, ctx: StartContext): () => void {
  const s = ctx.settings;
  const el = h('div', { class: 'start' });
  const letters = [...ui.title]
    .map((c, i) => `<span style="color:${TITLE_COLORS[i % TITLE_COLORS.length]};animation-delay:${i * 0.09}s">${c}</span>`)
    .join('');
  const grid = TILE_IDS.map((id, i) => `<div class="mini-tile" style="animation-delay:${(i % 3) * 0.12 + Math.floor(i / 3) * 0.18}s">${tileSvg(id)}</div>`).join('');

  const modeBtn = (m: Mode) =>
    `<button class="big-btn" data-mode="${m}"><span class="ico mode-ico mode-${m}">${MODE_ICON[m]()}</span><span class="lbl">${ui.modes[m]}</span></button>`;
  const songBtn = (id: string, icon: string, name: string) =>
    `<button class="big-btn" data-song="${id}"><span class="ico emoji">${icon}</span><span class="lbl">${name}</span></button>`;
  const speedBtn = (k: SpeedKey) =>
    `<button class="big-btn speed" data-speed="${k}"><span class="ico emoji">${SPEED_ICONS[k]}</span><span class="lbl">${ui.speeds[k]}</span></button>`;

  const CARD_ICON: Record<Spacing, 1 | 2 | 3> = { 16: 1, 8: 2, 4: 3 };
  const cardBtn = (n: Spacing) =>
    `<button class="big-btn speed" data-spacing="${n}"><span class="ico">${cardsIconSvg(CARD_ICON[n])}</span><span class="lbl">${ui.cards[n]}</span><span class="hint" data-hint="${n}"></span></button>`;

  const storyBtn = (id: StoryId, icon: string, name: string) =>
    `<button class="big-btn" data-story="${id}"><span class="ico emoji">${icon}</span><span class="lbl">${name}</span></button>`;
  const BREATH_ICON: Record<BreathCount, 1 | 2 | 3> = { 3: 1, 5: 2, 8: 3 };
  const breathBtn = (n: BreathCount) =>
    `<button class="big-btn speed" data-breaths="${n}"><span class="ico">${balloonsIconSvg(BREATH_ICON[n])}</span><span class="lbl">${ui.breathLengths[n]}</span><span class="hint" data-bhint="${n}"></span></button>`;

  el.innerHTML = `
  <section class="hero">
    <h1 class="title" aria-label="${ui.title}">${letters}</h1>
    <div class="mini-grid">${grid}</div>
    <button class="play-btn" id="play" aria-label="${ui.play}">${playIconSvg('icon')}</button>
  </section>
  <section class="panel">
    <h2>${ui.modeHeading}</h2>
    <div class="row modes">${(['pictures', 'colors', 'freeze', 'dance', 'yoga'] as Mode[]).map(modeBtn).join('')}</div>
    <div id="song-block">
      <h2>${ui.songHeading}</h2>
      <div class="row">${SONGS.map((x) => songBtn(x.id, x.icon, x.name)).join('')}</div>
    </div>
    <div id="story-block" hidden>
      <h2>${ui.storyHeading}</h2>
      <div class="row">${YOGA_STORIES.map((x) => storyBtn(x.id, x.icon, x.name)).join('')}</div>
    </div>
    <h2>${ui.speedHeading}</h2>
    <div class="row">${(['slow', 'normal', 'fast'] as SpeedKey[]).map(speedBtn).join('')}</div>
    <div id="cards-block">
      <h2>${ui.cardsHeading}</h2>
      <div class="row">${SPACING_ORDER.map(cardBtn).join('')}</div>
    </div>
    <div id="breaths-block" hidden>
      <h2>${ui.breathsHeading}</h2>
      <div class="row">${BREATH_ORDER.map(breathBtn).join('')}</div>
    </div>
    <div class="toggles">
      <button class="toggle" id="moves" role="switch"><span class="knob"></span>${ui.moves}</button>
      <button class="toggle" id="voice" role="switch"><span class="knob"></span>${ui.voice}</button>
      <button class="chip details-btn" id="details-toggle" aria-expanded="false">${ui.details} ▾</button>
    </div>
    <div class="details" id="details" hidden>
      <label class="slider-row">${ui.bpm}
        <input type="range" id="bpm" min="${BPM_MIN}" max="${BPM_MAX}" step="1" />
        <output id="bpm-out"></output>
      </label>
      <button class="toggle" id="speak-all" role="switch"><span class="knob"></span>${ui.speakEveryCard}</button>
      <button class="toggle" id="freeze-tile" role="switch"><span class="knob"></span>${ui.freezeOnTile}</button>
    </div>
  </section>`;
  root.appendChild(el);

  const q = <T extends HTMLElement>(sel: string) => el.querySelector(sel) as T;
  const qa = (sel: string) => [...el.querySelectorAll<HTMLElement>(sel)];

  const refresh = () => {
    const song = getSong(s.songId);
    const yoga = s.mode === 'yoga';
    const bpm = yoga ? yogaBpm(s.speed) : effectiveBpm(s, song.defaultBpm);
    const matched = yoga ? s.speed : speedForBpm(bpm, song.defaultBpm);
    qa('[data-story]').forEach((b) => b.classList.toggle('on', b.dataset.story === s.story));
    qa('[data-breaths]').forEach((b) => b.classList.toggle('on', Number(b.dataset.breaths) === s.breaths));
    qa('[data-bhint]').forEach((x) => {
      x.textContent = ui.poseSeconds(Math.round(Number(x.dataset.bhint) * breathSeconds(bpm)));
    });
    q('#song-block').hidden = yoga;
    q('#story-block').hidden = !yoga;
    q('#breaths-block').hidden = !yoga;
    q('#moves').hidden = yoga;
    q('#details-toggle').hidden = yoga;
    if (yoga) q('#details').hidden = true;
    qa('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === s.mode));
    qa('[data-song]').forEach((b) => b.classList.toggle('on', b.dataset.song === s.songId));
    qa('[data-speed]').forEach((b) => b.classList.toggle('on', b.dataset.speed === matched));
    qa('[data-spacing]').forEach((b) => b.classList.toggle('on', Number(b.dataset.spacing) === s.spacing));
    const setSwitch = (id: string, on: boolean, disabled = false) => {
      const b = q<HTMLButtonElement>(id);
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      b.disabled = disabled;
    };
    // moves (kid figure on the cards) and freeze-on-tile only make sense in their own modes
    const cardsless = s.mode === 'freeze' || s.mode === 'dance' || yoga;
    setSwitch('#moves', s.moves && !cardsless, cardsless);
    setSwitch('#voice', s.voice);
    setSwitch('#freeze-tile', s.freezeOnTile, s.mode !== 'freeze');
    setSwitch('#speak-all', s.speakEveryCard, s.mode !== 'pictures' && s.mode !== 'colors');
    q<HTMLInputElement>('#bpm').value = String(bpm);
    q('#bpm-out').textContent = String(bpm);
    q('#cards-block').hidden = s.mode === 'freeze' || yoga;
    qa('[data-hint]').forEach((x) => {
      x.textContent = ui.cardSeconds(Math.round(cueSeconds(Number(x.dataset.hint), bpm)));
    });
  };

  const change = (fn: () => void) => {
    fn();
    saveSettings(s);
    refresh();
  };

  el.addEventListener('click', (ev) => {
    const target = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!target || target.disabled) return;
    const d = target.dataset;
    if (d.mode) change(() => (s.mode = d.mode as Mode));
    else if (d.song) change(() => ((s.songId = d.song as string), (s.bpmOverride = null)));
    else if (d.speed) change(() => ((s.speed = d.speed as SpeedKey), (s.bpmOverride = null)));
    else if (d.story) change(() => (s.story = d.story as StoryId));
    else if (d.breaths) change(() => (s.breaths = Number(d.breaths) as BreathCount));
    else if (d.spacing) change(() => (s.spacing = Number(d.spacing) as Spacing));
    else if (target.id === 'moves') change(() => (s.moves = !s.moves));
    else if (target.id === 'voice') change(() => (s.voice = !s.voice));
    else if (target.id === 'speak-all') change(() => (s.speakEveryCard = !s.speakEveryCard));
    else if (target.id === 'freeze-tile') change(() => (s.freezeOnTile = !s.freezeOnTile));
    else if (target.id === 'details-toggle') {
      const box = q('#details');
      box.hidden = !box.hidden;
      target.setAttribute('aria-expanded', String(!box.hidden));
    } else if (target.id === 'play') {
      saveSettings(s);
      ctx.onPlay({ ...s });
    }
  });

  q<HTMLInputElement>('#bpm').addEventListener('input', (ev) => {
    const value = Number((ev.target as HTMLInputElement).value);
    const song = getSong(s.songId);
    change(() => {
      s.bpmOverride = value;
      s.speed = speedForBpm(value, song.defaultBpm) ?? s.speed;
      if (speedBpm(song.defaultBpm, s.speed) === value) s.bpmOverride = null;
    });
  });

  refresh();
  return () => {
    el.remove();
  };
}
