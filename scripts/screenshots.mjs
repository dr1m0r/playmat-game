// Drives dist/index.html (file://) in headless Chrome and saves screenshots.
// Usage: npm run build && node scripts/screenshots.mjs
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = pathToFileURL(path.join(root, 'dist/index.html')).href;
const outDir = path.join(root, 'screenshots');
fs.mkdirSync(outDir, { recursive: true });
const KEY = 'tancszonyeg.settings.v1';
const base = { mode: 'pictures', songId: 'ugri-bugri', speed: 'normal', bpmOverride: 140, moves: false, spacing: 8, voice: true, speakEveryCard: false, freezeOnTile: false, story: 'farm', breaths: 5 };

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'],
});
const problems = [];

async function scenario(name, settings, { query = '?debug=1&bars=24', viewport = { width: 1280, height: 720 }, run }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`[${name}] console.${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`[${name}] pageerror: ${e.message}`));
  // seed once per tab (a reload keeps what the app saved, so persistence can be tested)
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } }, [KEY, JSON.stringify({ ...base, ...settings })]);
  await page.goto(dist + query);
  await run(page);
  await ctx.close();
}
const shot = (page, file) => page.screenshot({ path: path.join(outDir, file) });
const waitCue = (page) => page.waitForSelector('.card:not([hidden])', { timeout: 20000 });

await scenario('start', {}, {
  query: '',
  run: async (page) => {
    await page.waitForSelector('.start');
    await page.waitForTimeout(2000);
    await shot(page, 'start.png');
    if (await page.locator('#voice-note').count()) problems.push('[start] voice note still present');
    // every clip must load over file:// via a relative src (readyState / duration)
    const keys = [...new Set([...fs.readFileSync(path.join(root, 'src/voice/manifest.ts'), 'utf8').matchAll(/: "([0-9a-f]{10})",/g)].map((m) => m[1]))];
    const res = await page.evaluate(async (ks) => {
      const bad = [];
      let total = 0;
      await Promise.all(ks.map((k) => new Promise((resolve) => {
        const a = new Audio();
        a.preload = 'auto';
        const fin = () => { if (!(a.readyState >= 3 && a.duration > 0.3)) bad.push(k); else total += a.duration; resolve(); };
        a.addEventListener('canplaythrough', fin, { once: true });
        a.addEventListener('error', fin, { once: true });
        setTimeout(fin, 15000);
        a.src = `voice/${k}.mp3`;
      })));
      return { n: ks.length, bad, total };
    }, keys);
    console.log(`voice clips over file://: ${res.n - res.bad.length}/${res.n} loaded, ${res.total.toFixed(1)} s total`);
    if (res.bad.length) problems.push(`[start] clips failed to load: ${res.bad.join(',')}`);
  },
});

// pace: press → (more cards) during play; the setting must persist
await scenario('pace', { spacing: 8 }, {
  run: async (page) => {
    await page.click('#play', { force: true });
    await waitCue(page);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).spacing, KEY);
    console.log('pace: saved spacing after → =', saved);
    if (saved !== 4) problems.push('[pace] spacing not saved as 4');
    await page.mouse.move(60, 40);
    await page.waitForTimeout(900);
    await shot(page, 'play-pace.png');
  },
});

await scenario('pictures', {}, {
  run: async (page) => {
    await page.click('#play', { force: true });
    await waitCue(page);
    await page.waitForSelector('.dot.lit', { timeout: 10000 });
    await page.waitForTimeout(900);
    await shot(page, 'play-pictures.png');
    const nStars = await page.locator('.jar-star').count();
    console.log('pictures: stars so far', nStars);
  },
});

await scenario('colors', { mode: 'colors' }, {
  run: async (page) => {
    await page.click('#play', { force: true });
    await waitCue(page);
    await page.waitForTimeout(1500);
    await shot(page, 'play-colors.png');
  },
});

await scenario('moves', { moves: true, songId: 'allatkert-buli' }, {
  run: async (page) => {
    await page.click('#play', { force: true });
    await waitCue(page);
    await page.waitForSelector('.dot.lit', { timeout: 10000 });
    await page.waitForTimeout(700);
    await shot(page, 'play-moves.png');
    // wait for the jump to see a star land and click-cheer
    await page.mouse.click(400, 300);
    await page.keyboard.press('Space');
    await page.keyboard.press('p');
    await page.waitForTimeout(300);
    const paused = await page.locator('.play.paused').count();
    console.log('moves: paused class present =', paused);
    await page.keyboard.press('p');
  },
});

await scenario('freeze', { mode: 'freeze', freezeOnTile: true, songId: 'csillagfeny' }, {
  query: '?debug=1&bars=40',
  run: async (page) => {
    await page.click('#play', { force: true });
    await page.waitForSelector('.dance:not([hidden])', { timeout: 20000 });
    await page.waitForTimeout(1500);
    await shot(page, 'dance.png');
    await page.keyboard.press('f');
    await page.waitForSelector('.freeze:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(900);
    await shot(page, 'freeze.png');
    const st = await page.evaluate(() => ({ statue: !!document.querySelector('.freeze .statue .yg-rig'), ice: !!document.querySelector('.freeze .statue-ice'), sparkles: document.querySelectorAll('.freeze .statue-sparkle').length, tile: !!document.querySelector('.freeze .freeze-card'), cube: !!document.querySelector('.freeze .ice') }));
    console.log('freeze:', JSON.stringify(st));
    if (!st.statue || !st.ice || st.sparkles < 4 || !st.tile || st.cube) problems.push('[freeze] statue / ice / tile missing ' + JSON.stringify(st));
    // the freeze holds 2 bars (~7.6 s at 63 bpm... bpmOverride 140 → ~3.4 s); expect thaw afterwards
    await page.waitForSelector('.freeze[hidden]', { state: 'attached', timeout: 15000 });
    console.log('freeze: thawed OK');
  },
});

// talking less: the "Minden kártyát mondja" option in Részletek (default off, persisted), and what it does in the game
await scenario('speak-option', {}, {
  query: '',
  run: async (page) => {
    await page.waitForSelector('.start');
    await page.click('#details-toggle');
    await page.waitForSelector('#speak-all');
    const state = () => page.evaluate((k) => ({ on: document.querySelector('#speak-all').getAttribute('aria-checked'), disabled: document.querySelector('#speak-all').disabled, saved: JSON.parse(localStorage.getItem(k) ?? '{}').speakEveryCard }), KEY);
    const s0 = await state();
    await page.screenshot({ path: path.join(outDir, 'start-details.png') });
    await page.click('#speak-all');
    const s1 = await state();
    await page.reload();
    await page.waitForSelector('.start');
    await page.click('#details-toggle');
    const s2 = await state();
    console.log('speak option: default', JSON.stringify(s0), '| after click', JSON.stringify(s1), '| after reload', JSON.stringify(s2));
    if (s0.on !== 'false' || s0.saved === true) problems.push('[speak-option] default is not off ' + JSON.stringify(s0));
    if (s0.disabled) problems.push('[speak-option] disabled in pictures mode');
    if (s1.on !== 'true' || s1.saved !== true) problems.push('[speak-option] click did not switch it on ' + JSON.stringify(s1));
    if (s2.on !== 'true') problems.push('[speak-option] not persisted over a reload ' + JSON.stringify(s2));
  },
});

// talking less, in the game: only the first card of a game is spoken (one clip played) unless "every card" is on
for (const every of [false, true]) {
  await scenario(`speech-${every ? 'every' : 'first'}`, { spacing: 4, speakEveryCard: every }, {
    run: async (page) => {
      await page.evaluate(() => {
        window.__plays = [];
        const orig = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function (...a) { window.__plays.push((this.currentSrc || this.src || '').split('/').pop()); return orig.apply(this, a); };
      });
      await page.click('#play', { force: true });
      await page.waitForSelector('.card:not([hidden])', { timeout: 20000 });
      // count the cards through their count-in dots being rebuilt
      await page.evaluate(() => {
        window.__cards = 0;
        new MutationObserver(() => window.__cards++).observe(document.querySelector('.dots'), { childList: true });
      });
      await page.waitForFunction(() => window.__cards >= 4, null, { timeout: 60000 });
      const plays = await page.evaluate(() => window.__plays);
      console.log(`speech (${every ? 'every card' : 'first card only'}): ${plays.length} clip(s) played over 5 cards`);
      if (!every && plays.length !== 1) problems.push(`[speech-first] expected exactly 1 clip for 5 cards, got ${plays.length}`);
      if (every && plays.length < 5) problems.push(`[speech-every] expected a clip per card (5), got ${plays.length}`);
    },
  });
}

// "Táncolj velem!": mid-move, the next-move bubble, and the pose contact sheet
await scenario('dance', { mode: 'dance', songId: 'ugri-bugri', spacing: 8 }, {
  query: '?debug=1&bars=24',
  run: async (page) => {
    await page.click('#play', { force: true });
    await page.waitForSelector('.dm-girl .dance-kid:not(.dance-idle)', { timeout: 20000 });
    await page.mouse.move(60, 40);
    await page.waitForTimeout(1100);
    await shot(page, 'dance-mode.png');
    await page.waitForSelector('.dm-next:not([hidden]) .dot.lit', { timeout: 20000 });
    await page.waitForTimeout(250);
    await shot(page, 'dance-next.png');
    const lit = await page.locator('.dm-next .dot.lit').count();
    const stars = await page.locator('.jar-star').count();
    console.log(`dance: bubble dots lit=${lit}, stars so far=${stars}`);
    if (stars < 1) problems.push('[dance] no star in the jar after a move');
  },
});

// a short dance run reaches the celebration by itself, switching moves without repeats
await scenario('dance-run', { mode: 'dance', bpmOverride: 140, spacing: 4 }, {
  query: '?debug=1&bars=12',
  run: async (page) => {
    const seen = [];
    await page.click('#play', { force: true });
    const poll = setInterval(async () => {
      try {
        const c = await page.evaluate(() => document.querySelector('.dm-girl .dance-kid')?.getAttribute('class') ?? '');
        const m = /dance-(?!kid)(\w+)/.exec(c)?.[1];
        if (m && seen[seen.length - 1] !== m) seen.push(m);
      } catch {}
    }, 100);
    await page.waitForSelector('.celebrate', { timeout: 40000 });
    clearInterval(poll);
    console.log('dance run: celebration reached; figures seen:', seen.join(' > '));
    const moves = seen.filter((m) => m !== 'idle');
    if (moves.length < 4) problems.push('[dance-run] too few moves seen: ' + moves.join(','));
    if (moves.some((m, i) => i > 0 && m === moves[i - 1])) problems.push('[dance-run] same move twice in a row');
  },
});

// contact sheet: every dance move at four phases of its loop (springs settled, no blinks)
await scenario('dance-phases', {}, {
  query: '?debug=1&poses=phases',
  viewport: { width: 1400, height: 1480 },
  run: async (page) => {
    await page.waitForSelector('.phases-sheet .phase-row');
    await page.waitForTimeout(400);
    const n = await page.locator('.phases-sheet .phase-row').count();
    const figs = await page.locator('.phases-sheet figure svg').count();
    console.log(`dance phases sheet: ${n} moves, ${figs} figures`);
    if (n !== 10 || figs !== 40) problems.push(`[dance-phases] expected 10 moves x 4 phases, got ${n} / ${figs}`);
    await shot(page, 'dance-phases.png');
  },
});

await scenario('kid-phases', {}, {
  query: '?debug=1&poses=kid',
  viewport: { width: 1400, height: 900 },
  run: async (page) => {
    await page.waitForSelector('.phases-sheet .phase-row');
    await page.waitForTimeout(400);
    const n = await page.locator('.phases-sheet .phase-row').count();
    if (n !== 6) problems.push(`[kid-phases] expected 6 card moves, got ${n}`);
    await shot(page, 'kid-phases.png');
  },
});

await scenario('poses', {}, {
  query: '?debug=1&poses=1',
  run: async (page) => {
    await page.waitForSelector('.poses .pose-cell');
    await page.waitForTimeout(400);
    await shot(page, 'poses.png');
  },
});

// "Állat-jóga": start screen with the yoga rows
await scenario('start-yoga', { mode: 'yoga' }, {
  query: '',
  run: async (page) => {
    await page.waitForSelector('.start');
    await page.waitForTimeout(1200);
    await shot(page, 'start-yoga.png');
    const visible = await page.evaluate(() => ({
      story: !document.querySelector('#story-block').hidden,
      breaths: !document.querySelector('#breaths-block').hidden,
      song: !document.querySelector('#song-block').hidden,
      cards: !document.querySelector('#cards-block').hidden,
      moves: !document.querySelector('#moves').hidden,
      modes: document.querySelectorAll('[data-mode]').length,
      // all five mode buttons inside the panel at 1280x720
      fit: [...document.querySelectorAll('[data-mode]')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }),
      panelFits: document.querySelector('.panel').getBoundingClientRect().bottom <= innerHeight,
    }));
    console.log('start-yoga:', JSON.stringify(visible));
    if (!visible.story || !visible.breaths || visible.song || visible.cards || visible.moves) problems.push('[start-yoga] wrong rows visible ' + JSON.stringify(visible));
    if (visible.modes !== 5 || !visible.fit || !visible.panelFits) problems.push('[start-yoga] five mode buttons do not fit 1280x720 ' + JSON.stringify(visible));
    // breath hints: 3 / 5 / 8 breaths at 8 s each
    const hints = await page.$$eval('[data-bhint]', (xs) => xs.map((x) => x.textContent));
    console.log('start-yoga: breath hints', hints.join(' | '));
  },
});

// yoga: a mid-pose screenshot per story (fast debug tempo), waiting for a pose and the inflating balloon
for (const [story, pose, file] of [['farm', 'frog', 'yoga-farm.png'], ['jungle', 'lion', 'yoga-jungle.png'], ['farm', 'butterfly', 'yoga-butterfly.png'], ['jungle', 'tree', 'yoga-tree.png']]) {
  await scenario('yoga-' + story, { mode: 'yoga', story }, {
    query: '?debug=1&yoga=fast',
    run: async (page) => {
      await page.click('#play', { force: true });
      await page.waitForSelector(`.yg-girl .pose-${pose}`, { timeout: 60000, state: 'attached' });
      await page.waitForSelector('.play.ph-in', { timeout: 20000 });
      await page.mouse.move(60, 40);
      await page.waitForTimeout(420);
      await shot(page, file);
      const info = await page.evaluate(() => ({ icon: !document.querySelector('.yg-icon').hidden, dots: document.querySelectorAll('.yg-dots i').length, jar: getComputedStyle(document.querySelector('.jar')).display }));
      console.log(`${file}: ${JSON.stringify(info)}`);
      if (!info.icon || info.dots !== 1 || info.jar !== 'none') problems.push(`[${file}] unexpected yoga stage ${JSON.stringify(info)}`);
    },
  });
}

// yoga: a whole fast run reaches the night ending by itself (no confetti), the buttons fade in after ~6 s
await scenario('yoga-end', { mode: 'yoga', story: 'jungle', breaths: 3 }, {
  query: '?debug=1&yoga=fast',
  run: async (page) => {
    const seen = [];
    await page.click('#play', { force: true });
    const poll = setInterval(async () => {
      try {
        const c = await page.evaluate(() => document.querySelector('.yg-girl .yg-rig')?.getAttribute('class') ?? '');
        const m = /pose-(\w+)/.exec(c)?.[1];
        if (m && seen[seen.length - 1] !== m) seen.push(m);
      } catch {}
    }, 80);
    const t0 = Date.now();
    await page.waitForSelector('.play.ending', { timeout: 90000, state: 'attached' });
    const tEnd = Date.now();
    await page.waitForSelector('.play.end-ready', { timeout: 20000, state: 'attached' });
    const gap = (Date.now() - tEnd) / 1000;
    clearInterval(poll);
    await page.waitForTimeout(3600); // let the buttons finish fading in
    await shot(page, 'yoga-end.png');
    const st = await page.evaluate(() => ({ confetti: !!document.querySelector('.confetti, .celebrate'), night: getComputedStyle(document.querySelector('.yg-night')).opacity, btn: getComputedStyle(document.querySelector('.yg-end')).opacity }));
    console.log(`yoga run: ending after ${((tEnd - t0) / 1000).toFixed(0)} s, buttons ${gap.toFixed(1)} s later; poses: ${seen.join(' > ')}; ${JSON.stringify(st)}`);
    if (st.confetti) problems.push('[yoga-end] confetti / celebration screen shown');
    if (st.night !== '1' || st.btn !== '1') problems.push('[yoga-end] night sky / buttons not fully visible ' + JSON.stringify(st));
    if (gap < 5 || gap > 8) problems.push('[yoga-end] buttons appeared ' + gap + ' s after the ending started (expected ~6)');
    if (seen[0] !== 'stand' || seen[seen.length - 1] !== 'starLying' || seen.length !== 10) problems.push('[yoga-end] unexpected pose sequence ' + seen.join(','));
    // "again" starts the story again
    await page.click('.yg-btn.again');
    await page.waitForSelector('.yg-girl .pose-stand', { timeout: 5000, state: 'attached' });
    console.log('yoga end: again restarts the story');
  },
});

// yoga: parent controls (normal tempo): ←/→ breaths persist, pause/resume, tempo, cheer without flying stars
await scenario('yoga-controls', { mode: 'yoga', breaths: 5 }, {
  query: '?debug=1',
  run: async (page) => {
    await page.click('#play', { force: true });
    await page.waitForSelector('.yg-girl .yg-rig', { timeout: 20000 });
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(150);
    const b1 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).breaths, KEY);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(150);
    const b2 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).breaths, KEY);
    console.log(`yoga controls: breaths 5 -> (→) ${b1} -> (←←) ${b2}`);
    if (b1 !== 8 || b2 !== 3) problems.push(`[yoga-controls] breaths ${b1}/${b2}, expected 8/3`);
    await page.keyboard.press('Space');
    await page.mouse.click(500, 300);
    await page.waitForTimeout(300);
    const flying = await page.locator('.spark, .jar-star').count();
    if (flying) problems.push('[yoga-controls] stars/sparks flew in yoga mode');
    await page.keyboard.press('p');
    await page.waitForSelector('.play.paused', { timeout: 2000 });
    await page.waitForTimeout(400);
    await page.keyboard.press('p');
    await page.waitForFunction(() => !document.querySelector('.play.paused'), null, { timeout: 2000 });
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(300);
    console.log('yoga controls: cheer / pause / resume / faster OK');
    if (await page.locator('.celebrate').count()) problems.push('[yoga-controls] unexpected celebration');
  },
});

await scenario('yoga-poses', {}, {
  query: '?debug=1&poses=yoga',
  run: async (page) => {
    await page.waitForSelector('.yoga-poses .pose-cell');
    const n = await page.locator('.yoga-poses .pose-cell').count();
    if (n !== 12) problems.push('[yoga-poses] expected 12 cells (11 poses + lying star), got ' + n);
    await page.waitForTimeout(500);
    await shot(page, 'yoga-poses.png');
  },
});

await scenario('freeze-poses', {}, {
  query: '?debug=1&poses=freeze',
  run: async (page) => {
    await page.waitForSelector('.freeze-poses .pose-cell');
    const n = await page.locator('.freeze-poses .pose-cell').count();
    if (n < 8) problems.push('[freeze-poses] expected at least 8 statues, got ' + n);
    await page.waitForTimeout(500);
    await shot(page, 'freeze-poses.png');
  },
});

await scenario('celebrate', {}, {
  run: async (page) => {
    await page.click('#play', { force: true });
    await waitCue(page);
    await page.waitForTimeout(500);
    await page.keyboard.press('c');
    await page.waitForSelector('.celebrate', { timeout: 5000 });
    await page.waitForTimeout(2200);
    await shot(page, 'celebrate.png');
  },
});

// natural end: a 4-bar song must end by itself and reach the celebration
await scenario('natural-end', { bpmOverride: 140 }, {
  query: '?debug=1&bars=4',
  run: async (page) => {
    await page.click('#play', { force: true });
    await page.waitForSelector('.celebrate', { timeout: 20000 });
    console.log('natural end: celebration reached');
  },
});

await browser.close();
if (problems.length) {
  console.log('PROBLEMS:\n' + problems.join('\n'));
  process.exitCode = 1;
} else console.log('no console errors or warnings');
