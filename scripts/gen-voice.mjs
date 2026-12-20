// Pre-renders every spoken phrase into public/voice/<key>.mp3 and writes src/voice/manifest.ts.
// Usage:
//   npm run voice -- [--engine piper] [--voice anna|berta] [--force]      (default engine: piper)
//   npm run voice -- --engine gemini --voice Laomedeia [--force]
//   --yoga-length-scale N: Piper speaking speed of the yoga lines (default 1.25 = calmer than the 1.1 of the others).
//   --only-missing: render only phrases that have no mp3 yet (any voice); existing clips are never
//     touched or deleted and VOICE_NAME in the manifest stays as it is. Not combinable with --force.
// piper:  python3 -m piper, ffmpeg, models in $PIPER_DIR (default /tmp/piper).
// gemini: ffmpeg + curl. Google Gemini TTS (auth is injected by the network proxy, no key here).
//   Phrases are grouped by style and sent ~16 per request (free tier: 3 req/min, ~10 req/day), the
//   returned audio is split on long silences, validated (count + duration plausibility; on failure
//   retried with a smaller batch, then one request per phrase). Raw batch WAVs are cached in
//   $GEMINI_CACHE (default /tmp/gem/cache) so re-runs spend no requests. If the daily quota is hit the
//   run aborts BEFORE touching public/voice or the manifest.
import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const argVal = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const engine = argVal('engine', 'piper');
if (engine !== 'piper' && engine !== 'gemini') {
  console.error(`unknown --engine ${engine} (piper|gemini)`);
  process.exit(1);
}
const gemini = engine === 'gemini';
const voice = argVal('voice', gemini ? 'Laomedeia' : 'anna');
// name recorded in the manifest (and used to decide whether old clips can be reused)
const voiceName = gemini ? `${voice} (${process.env.GEMINI_MODEL?.includes('lite') ? 'Gemini Lite' : 'Gemini'})` : voice;
const force = args.includes('--force');
const onlyMissing = args.includes('--only-missing');
if (force && onlyMissing) {
  console.error('--force and --only-missing contradict each other');
  process.exit(1);
}
const piperDir = process.env.PIPER_DIR ?? '/tmp/piper';
const model = path.join(piperDir, `hu_HU-${voice}-medium.onnx`);
if (gemini ? !/^[A-Za-z]+$/.test(voice) : !/^[a-z]+$/.test(voice) || !fs.existsSync(model)) {
  if (!gemini) console.error(`voice model not found: ${model}`);
  else console.error(`bad voice name: ${voice}`);
  process.exit(1);
}
const yogaLengthScale = String(argVal('yoga-length-scale', '1.25'));
const outDir = path.join(root, 'public/voice');
const manifestPath = path.join(root, 'src/voice/manifest.ts');
fs.mkdirSync(outDir, { recursive: true });

const keyOf = (text) => createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 10);

function run(cmd, cmdArgs, input) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, cmdArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve({ out, err }) : reject(new Error(`${cmd} exited ${code}: ${err.slice(-400)}`))));
    p.stdin.end(input ?? '');
  });
}
const ffmpeg = (a) => run('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...a]);

const TARGET_I = -16;
const TARGET_TP = -1.5;
const TARGET_LRA = 11;
// trim leading + trailing silence (reverse trick, so pauses inside a phrase survive), keep 40 ms of air
const TRIM = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04,areverse';

/** Trim, loudnorm to -16 LUFS, mono 24 kHz 48 kbps MP3 (shared by both engines). */
async function postProcess(raw, dest) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-voice-'));
  try {
    const trimmed = path.join(tmp, 'trim.wav');
    await ffmpeg(['-i', raw, '-af', TRIM, '-ac', '1', trimmed]);
    // two-pass loudnorm: measure, then apply linearly
    const lnBase = `loudnorm=I=${TARGET_I}:TP=${TARGET_TP}:LRA=${TARGET_LRA}`;
    const m = await run('ffmpeg', ['-hide_banner', '-nostdin', '-i', trimmed, '-af', `${lnBase}:print_format=json`, '-f', 'null', '-']);
    const json = JSON.parse(m.err.slice(m.err.lastIndexOf('{'), m.err.lastIndexOf('}') + 1));
    const ln2 = `${lnBase}:measured_I=${json.input_i}:measured_TP=${json.input_tp}:measured_LRA=${json.input_lra}:measured_thresh=${json.input_thresh}:offset=${json.target_offset}:linear=true`;
    await ffmpeg(['-i', trimmed, '-af', `${ln2},aresample=24000`, '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', dest]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function render(text, dest) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-voice-'));
  try {
    const raw = path.join(tmp, 'raw.wav');
    // yoga lines are spoken more slowly and calmly (Piper has no style control, only speed)
    const lengthScale = yogaSets.all.has(text) ? yogaLengthScale : '1.1';
    await run('python3', ['-m', 'piper', '-m', model, '--length-scale', lengthScale, '--sentence-silence', '0.35', '-f', raw], text.replace(/…/g, '.') + '\n');
    await postProcess(raw, dest);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/* ---------------- Gemini TTS ---------------- */

const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.8-flash-tts';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const CACHE_DIR = process.env.GEMINI_CACHE ?? '/tmp/gem/cache';
const MIN_GAP_MS = Number(process.env.GEMINI_MIN_GAP_MS ?? 21000); // free tier: 3 requests / minute
const BATCH_SIZE = Number(process.env.GEMINI_BATCH ?? 16);
const SEP = '\n<long pause>\n';
const GAP_D = Number(process.env.GEMINI_GAP ?? 0.8); // silence (s) that separates phrases; inner pauses are shorter
const GAP_DB = '-40dB';

// Without an explicit language, short phrases are sometimes read with English
// pronunciation rules. Pin the language and say it in every style prompt.
const GEMINI_LANG = process.env.GEMINI_LANG ?? 'hu-HU';
const HU = process.env.GEMINI_HU_PREFIX ?? 'native Hungarian speaker speaking Hungarian (magyarul) with authentic native Hungarian pronunciation and first-syllable stress, never English pronunciation; ';
const STYLES = {
  cue: HU + 'playful, warm and excited female kindergarten teacher talking to a 3-year-old, encouraging, smiling, clear and not too fast',
  freeze: HU + 'dramatic and funny, sudden and excited, like a playful freeze-dance game for a toddler',
  dance: HU + 'energetic, fun and inviting, like starting a dance party for a toddler',
  celebrate: HU + 'very excited, joyful, cheering and proud of a toddler, big smile',
  // "Állat-jóga" lines incl. the breathing cues ("Szívd be…", "Fújd ki…")
  yoga: HU + 'calm, soft, warm and gentle, like a kind yoga teacher guiding a toddler, slow and soothing, smiling',
  // the two final lying-star lines
  yogaStar: HU + 'very soft, sleepy and loving, almost whispering',
};
// filled from src/i18n/hu.ts yogaPhrases() once the phrase inventory is loaded (below)
const yogaSets = { all: new Set(), star: new Set() };
const styleOf = (t) =>
  yogaSets.star.has(t)
    ? 'yogaStar'
    : yogaSets.all.has(t)
      ? 'yoga'
      : t === 'Táncolj!' ? 'dance' : t.startsWith('Szobor') ? 'freeze' : t.startsWith('Hurrá!') ? 'celebrate' : 'cue';
// text actually sent (key stays the canonical phrase)
const sendText = (t) => (styleOf(t) === 'celebrate' ? `<laugh> ${t}` : t);

class QuotaError extends Error {}
// GEMINI_PARTIAL=1: on daily quota, keep what we have and leave other clips (e.g. Piper) in place
const PARTIAL = process.env.GEMINI_PARTIAL === '1';
let quotaHit = false;
let requests = 0;
let lastReq = 0;
const stats = { requests: 0, fallbackBatches: [], cacheHits: 0, odd: [] };

async function geminiRequest(text, style) {
  const body = JSON.stringify({
    contents: [{ parts: [{ text, speech_metadata: { style } }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { languageCode: GEMINI_LANG, voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
    },
  });
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = lastReq + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastReq = Date.now();
    stats.requests++;
    let out;
    try {
      out = (await run('curl', ['-sS', '--max-time', '180', '-X', 'POST', GEMINI_URL, '-H', 'Content-Type: application/json', '-d', '@-'], body)).out;
    } catch (e) {
      console.error(`  curl failed: ${e.message.slice(0, 200)}`);
      continue;
    }
    let j;
    try {
      j = JSON.parse(out);
    } catch {
      console.error(`  non-JSON response: ${out.slice(0, 200)}`);
      continue;
    }
    if (j.error) {
      const details = JSON.stringify(j.error.details ?? []);
      if (j.error.code === 429) {
        if (/PerDay/i.test(details)) throw new QuotaError(`daily quota exhausted: ${String(j.error.message).split('\n').pop()}`);
        const m = /"retryDelay":\s*"([\d.]+)s"/.exec(details);
        const secs = m ? Math.ceil(Number(m[1])) + 2 : 30;
        console.error(`  429, waiting ${secs}s`);
        await new Promise((r) => setTimeout(r, secs * 1000));
        continue;
      }
      console.error(`  API error ${j.error.code}: ${String(j.error.message).slice(0, 200)}`);
      continue;
    }
    const part = j.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!part?.data) {
      console.error('  response without audio');
      continue;
    }
    return Buffer.from(part.data, 'base64');
  }
  throw new Error('gemini request failed after retries');
}

/** Raw WAV for (style, texts), from cache or the API. */
async function rawBatch(styleName, texts) {
  const h = createHash('sha1').update(JSON.stringify([voice, STYLES[styleName], texts])).digest('hex').slice(0, 16);
  const file = path.join(CACHE_DIR, `${styleName}-${texts.length}-${h}.wav`);
  if (fs.existsSync(file)) {
    stats.cacheHits++;
    return file;
  }
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const wav = await geminiRequest(texts.join(SEP), STYLES[styleName]);
  fs.writeFileSync(file, wav);
  return file;
}

async function probeDuration(file) {
  const r = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(r.out.trim());
}

/** Segments [start,end] of speech, split where silence >= GAP_D. */
async function splitSegments(file) {
  const total = await probeDuration(file);
  const r = await run('ffmpeg', ['-hide_banner', '-nostdin', '-i', file, '-af', `silencedetect=noise=${GAP_DB}:d=${GAP_D}`, '-f', 'null', '-']);
  const sil = [];
  let cur = null;
  for (const line of r.err.split('\n')) {
    const a = /silence_start: ([\d.]+)/.exec(line);
    if (a) cur = { s: Number(a[1]) };
    const b = /silence_end: ([\d.]+)/.exec(line);
    if (b && cur) {
      cur.e = Number(b[1]);
      sil.push(cur);
      cur = null;
    }
  }
  if (cur) sil.push({ s: cur.s, e: total });
  const segs = [];
  let pos = 0;
  for (const g of sil) {
    if (g.s - pos > 0.05) segs.push([pos, g.s]);
    pos = g.e;
  }
  if (total - pos > 0.05) segs.push([pos, total]);
  return segs;
}

/** secs-per-char of every segment within 0.5x..1.8x of the batch median (and >= 0.4 s). */
function plausible(segs, texts) {
  if (segs.length !== texts.length) return `segment count ${segs.length} != ${texts.length}`;
  const rate = segs.map(([s, e], i) => (e - s) / texts[i].length);
  const med = [...rate].sort((a, b) => a - b)[Math.floor(rate.length / 2)];
  for (let i = 0; i < rate.length; i++) {
    const d = segs[i][1] - segs[i][0];
    if (d < 0.4 || rate[i] < med * 0.5 || rate[i] > med * 1.8) return `segment ${i} "${texts[i]}" implausible (${d.toFixed(2)}s, ${rate[i].toFixed(3)} s/char vs median ${med.toFixed(3)})`;
  }
  return null;
}

/** Cut segment i out of the raw wav with a little air around it. */
async function cutSegment(file, [s, e], dest) {
  await ffmpeg(['-i', file, '-ss', String(Math.max(0, s - 0.1)), '-to', String(e + 0.1), '-ac', '1', dest]);
}

/** Obtain one raw wav per phrase (batch -> smaller batch -> single). Returns Map phrase -> wav path. */
async function geminiSegments(styleName, phrasesOfStyle, tmp) {
  const result = new Map();
  const texts = (arr) => arr.map(sendText);
  async function tryBatch(arr, tag) {
    const file = await rawBatch(styleName, texts(arr));
    if (arr.length === 1) {
      result.set(arr[0], file);
      return true;
    }
    const segs = await splitSegments(file);
    const problem = plausible(segs, arr);
    if (problem) {
      console.error(`  [${tag}] validation failed: ${problem}`);
      return false;
    }
    for (let i = 0; i < arr.length; i++) {
      const dest = path.join(tmp, `${createHash('sha1').update(arr[i]).digest('hex').slice(0, 10)}.wav`);
      await cutSegment(file, segs[i], dest);
      result.set(arr[i], dest);
    }
    return true;
  }
  for (let i = 0; i < phrasesOfStyle.length; i += BATCH_SIZE) {
    const chunk = phrasesOfStyle.slice(i, i + BATCH_SIZE);
    const tag = `${styleName} #${i / BATCH_SIZE + 1} (${chunk.length})`;
    console.log(`batch ${tag}`);
    try {
      if (await tryBatch(chunk, tag)) continue;
    } catch (e) {
      if (PARTIAL && e instanceof QuotaError) {
        console.error(`  quota hit, keeping ${result.size} ${styleName} clips (PARTIAL)`);
        quotaHit = true;
        return result;
      }
      throw e;
    }
    stats.fallbackBatches.push(tag);
    const half = Math.ceil(chunk.length / 2);
    for (const sub of [chunk.slice(0, half), chunk.slice(half)].filter((c) => c.length)) {
      if (await tryBatch(sub, `${tag} half`)) continue;
      for (const t of sub) await tryBatch([t], `${tag} single`);
    }
  }
  return result;
}

// phrase inventory straight from the game's own source
const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
const hu = await server.ssrLoadModule('/src/i18n/hu.ts');
const phrases = hu.allSpokenPhrases();
{
  const y = hu.yogaPhrases();
  y.all.forEach((t) => yogaSets.all.add(t));
  y.star.forEach((t) => yogaSets.star.add(t));
}
await server.close();

// reuse existing clips when they were made with the same voice
let prevVoice = '';
try {
  prevVoice = /VOICE_NAME = ["']([^"']*)["']/.exec(fs.readFileSync(manifestPath, 'utf8'))?.[1] ?? '';
} catch {}
// --only-missing reuses every existing clip whatever voice made it, and keeps the recorded voice name
const reuse = !force && (onlyMissing || prevVoice === voiceName);
const manifestVoice = onlyMissing && prevVoice ? prevVoice : voiceName;

const keys = new Map();
for (const t of phrases) {
  const k = keyOf(t);
  if (keys.has(k)) throw new Error(`hash collision: ${t} / ${keys.get(k)}`);
  keys.set(k, t);
}

const failed = [];
const todo = phrases.filter((t) => !(reuse && fs.existsSync(path.join(outDir, `${keyOf(t)}.mp3`))));
console.log(`engine=${engine} voice=${voiceName}: ${phrases.length} phrases, ${phrases.length - todo.length} reused, ${todo.length} to render`);
let next = 0;
let done = 0;
if (gemini) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-gemini-'));
  try {
    const raws = new Map();
    // phase 1: all API work; nothing under public/ is touched until it has all succeeded
    // GEMINI_LAST: file listing phrase keys to render last (e.g. ones that already have a good clip)
    const lastKeys = new Set(process.env.GEMINI_LAST ? fs.readFileSync(process.env.GEMINI_LAST, 'utf8').split(/\s+/).filter(Boolean) : []);
    const order = ['yoga', 'yogaStar', 'freeze', 'dance', 'celebrate', 'cue'].filter((k) => k in STYLES);
    for (const st of [...order, ...Object.keys(STYLES).filter((k) => !order.includes(k))]) {
      const group = todo.filter((t) => styleOf(t) === st).sort((a, b) => Number(lastKeys.has(keyOf(a))) - Number(lastKeys.has(keyOf(b))));
      if (group.length && !quotaHit) for (const [t, f] of await geminiSegments(st, group, tmp)) raws.set(t, f);
    }
    // phase 2: post-process
    for (const t of todo) {
      if (PARTIAL && !raws.has(t)) continue;
      const dest = path.join(outDir, `${keyOf(t)}.mp3`);
      try {
        await postProcess(raws.get(t), dest);
        const d = await probeDuration(dest);
        if (d < 0.6 || d > 9) stats.odd.push(`${d.toFixed(2)}s "${t}"`);
      } catch (e) {
        failed.push(t);
        fs.rmSync(dest, { force: true });
        console.error(`FAILED "${t}": ${e.message}`);
      }
    }
  } catch (e) {
    if (e instanceof QuotaError) {
      console.error(`ABORTED, public/voice and manifest untouched: ${e.message}`);
      console.error(`requests spent: ${stats.requests}, cache hits: ${stats.cacheHits}`);
      process.exit(2);
    }
    throw e;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  next = todo.length;
}
async function worker() {
  while (next < todo.length) {
    const text = todo[next++];
    const dest = path.join(outDir, `${keyOf(text)}.mp3`);
    try {
      await render(text, dest);
    } catch (e) {
      failed.push(text);
      fs.rmSync(dest, { force: true });
      console.error(`FAILED "${text}": ${e.message}`);
    }
    if (++done % 20 === 0) console.log(`  ${done}/${todo.length}`);
  }
}
await Promise.all(Array.from({ length: Math.min(4, os.cpus().length) }, worker));

// drop stale clips, write the manifest (only phrases that have a clip)
if (!onlyMissing) for (const f of fs.readdirSync(outDir)) if (f.endsWith('.mp3') && !keys.has(f.slice(0, -4))) fs.rmSync(path.join(outDir, f));
const clips = phrases.filter((t) => fs.existsSync(path.join(outDir, `${keyOf(t)}.mp3`)));
const body = clips.map((t) => `  ${JSON.stringify(t)}: ${JSON.stringify(keyOf(t))},`).join('\n');
fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
fs.writeFileSync(
  manifestPath,
  `// GENERATED by scripts/gen-voice.mjs (npm run voice) — do not edit.\n// phrase text -> clip key (public/voice/<key>.mp3)\nexport const VOICE_NAME = ${JSON.stringify(manifestVoice)};\nexport const CLIPS: Record<string, string> = {\n${body}\n};\n`,
);
console.log(`wrote ${clips.length} clips, ${failed.length} failed`);
if (gemini) console.log(`requests: ${stats.requests}, cache hits: ${stats.cacheHits}, fallback batches: ${JSON.stringify(stats.fallbackBatches)}, odd durations: ${JSON.stringify(stats.odd)}`);
if (failed.length) process.exitCode = 1;
