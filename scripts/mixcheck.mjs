// Offline mix check: renders the songs through the real engine (Tone.Offline in headless Chrome) and prints
// peak / RMS levels, the drums-vs-rest balance and the "new card" chime level over the music.
// Every render runs in its own page, a few at a time (a full song takes about two minutes to render).
// Usage: node scripts/mixcheck.mjs [--seconds N] [--jobs 4] [--wav DIR]
//   --seconds N  render only the first N seconds of each song (quick check; default: the whole song)
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const seconds = opt('--seconds') ? Number(opt('--seconds')) : undefined;
const jobs = Number(opt('--jobs') ?? 4);
const wavDir = opt('--wav');
const out = fs.mkdtempSync('/tmp/mixcheck-');
await build({
  root: path.join(root, 'scripts'),
  base: './',
  logLevel: 'error',
  plugins: [viteSingleFile()],
  build: { outDir: out, emptyOutDir: true, target: 'es2022', rollupOptions: { input: path.join(root, 'scripts/mix.html') } },
});
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
const problems = [];
const url = pathToFileURL(path.join(out, 'mix.html')).href;
/** Run `fn(window.mix)` in a fresh page. */
async function inPage(fn, arg) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.mix);
    return await page.evaluate(fn, arg);
  } finally {
    await page.close();
  }
}
const first = await browser.newPage();
await first.goto(url);
await first.waitForFunction(() => window.mix);
const songs = await first.evaluate(() => window.mix.songs);
await first.close();

const REST = ['lead', 'counter', 'bass', 'stabs', 'pad'];
const tasks = [];
for (const s of songs) {
  tasks.push({ key: `${s.id}:all`, run: () => inPage((o) => window.mix.stats(o), { songId: s.id, seconds }) });
  tasks.push({ key: `${s.id}:drums`, run: () => inPage((o) => window.mix.stats(o), { songId: s.id, seconds, stems: ['drums'] }) });
  tasks.push({ key: `${s.id}:rest`, run: () => inPage((o) => window.mix.stats(o), { songId: s.id, seconds, stems: REST }) });
  tasks.push({ key: `${s.id}:chime`, run: () => inPage(([id, at]) => window.mix.chime(id, at), [s.id, 14.2]) });
  if (wavDir) tasks.push({ key: `${s.id}:wav`, run: () => inPage((o) => window.mix.wav(o), { songId: s.id, seconds }) });
}
const res = {};
let next = 0;
await Promise.all(Array.from({ length: jobs }, async () => {
  while (next < tasks.length) {
    const t = tasks[next++];
    const t0 = Date.now();
    try { res[t.key] = await t.run(); } catch (e) { res[t.key] = { error: String(e).slice(0, 120) }; }
    process.stderr.write(`  ${t.key} done in ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
  }
}));
await browser.close();

const f = (x) => (typeof x === 'number' ? x.toFixed(1).padStart(6) : 'n/a'.padStart(6));
console.log(`mix check of ${root}${seconds ? ` (first ${seconds} s only)` : ' (whole songs)'}\n`);
console.log('song             bpm  secs   peak   rms  loud1s median  >4k%  >8k% | drums rms | rest rms | drums-rest');
for (const s of songs) {
  const all = res[`${s.id}:all`], dr = res[`${s.id}:drums`], rest = res[`${s.id}:rest`];
  if (all.error) { console.log(s.id, all.error); continue; }
  console.log(`${s.id.padEnd(16)} ${String(s.bpm).padStart(3)} ${all.seconds.toFixed(0).padStart(5)} ${f(all.peakDb)} ${f(all.rmsDb)} ${f(all.loud1sDb)} ${f(all.medianDb)} ${f(all.above4k)} ${f(all.above8k)} | ${f(dr.rmsDb)}    | ${f(rest.rmsDb)}   | ${f(dr.rmsDb - rest.rmsDb)}`);
  if (wavDir && res[`${s.id}:wav`] && !res[`${s.id}:wav`].error) {
    fs.mkdirSync(wavDir, { recursive: true });
    fs.writeFileSync(path.join(wavDir, `${s.id}.wav`), Buffer.from(res[`${s.id}:wav`], 'base64'));
  }
}
console.log('\n"new card" chime over the music (window 0.9 s from the chime, 14.2 s into the song):');
for (const s of songs) {
  const c = res[`${s.id}:chime`];
  if (c.error) { console.log(s.id, c.error); continue; }
  console.log(`${s.id.padEnd(16)} music rms ${f(c.musicRmsDb)}  with chime ${f(c.withChimeRmsDb)}  chime alone: rms ${f(c.chimeRmsDb)} peak ${f(c.chimePeakDb)} (>4k ${c.chimeAbove4k.toFixed(0)}%)  music peak ${f(c.musicPeakDb)}  with-chime peak ${f(c.withChimePeakDb)}`);
}
if (problems.length) console.log('\nconsole problems:\n' + [...new Set(problems)].join('\n'));
