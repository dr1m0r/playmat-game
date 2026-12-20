import { describe, expect, it } from 'vitest';
import {
  BREATH_CUES,
  BREATH_ORDER,
  FIGURE_POSE_IDS,
  STORY_IDS,
  YOGA_ICON_IDS,
  YOGA_POSE_IDS,
  YOGA_STORIES,
  getStory,
  isStarLine,
} from '../src/data/yoga';
import { allSpokenPhrases, ui, yogaPhrases } from '../src/i18n/hu';
import { CLIPS } from '../src/voice/manifest';
import { yogaSong, YOGA_SONG_BARS } from '../src/audio/songs/yoga';
import { SONGS } from '../src/audio/songs/index';
import {
  BEATS_PER_BREATH,
  YOGA_BPM,
  breathSeconds,
  leadBeats,
  orderYogaSteps,
  shouldSpeakBreathCue,
  planYogaStep,
  stepBreathCount,
  stepBreaths,
  yogaBpm,
} from '../src/game/yoga';
import { DEFAULT_SETTINGS, MODES, loadSettings, sanitizeSettings, saveSettings, type StorageLike } from '../src/state/settings';
import { POSES, solvePose } from '../src/art/yogaPoses';
import { yogaGirlSvg } from '../src/art/yogaGirl';
import { yogaAnimalSvg } from '../src/art/yogaAnimals';
import { balloonSvg, yogaNightHtml, yogaSceneHtml } from '../src/art/yogaScenes';
import { midi } from './helpers';

const memory = (): StorageLike & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

describe('yoga stories: Hungarian text exactly as written', () => {
  it('story 1 "Reggel a tanyán"', () => {
    const st = getStory('farm');
    expect(st.name).toBe('Reggel a tanyán');
    expect(st.steps.map((x) => [x.figure, x.line])).toEqual([
      ['stand', 'Jó reggelt! Ébred a tanya. Gyere, jógázzunk együtt!'],
      ['mountain', 'Felkel a nap. Nyújtózz magasra, mint egy nagy hegy!'],
      ['cat', 'Ébred a cica. Domborítsd a hátad! Miaú!'],
      ['dog', 'Nyújtózik a kutyus. Popsit fel! Vau-vau!'],
      ['butterfly', 'Repül a pillangó. Csapkodj a lábaddal!'],
      ['tree', 'Fúj a szél, hajlik a fa. Légy te is egy fa!'],
      ['frog', 'Brekeg a béka. Guggolj le, és ugorj egy kicsit!'],
      ['snake', 'Napozik a kígyó. Hasra, és emeld fel a fejed! Sssss!'],
      ['turtle', 'Elfáradt a teknős. Bújj be a páncélodba!'],
      ['starLying', 'Feküdj le, mint egy csillag. Pihenj… Ügyes voltál!'],
    ]);
  });

  it('story 2 "Kaland a dzsungelben"', () => {
    const st = getStory('jungle');
    expect(st.name).toBe('Kaland a dzsungelben');
    expect(st.steps.map((x) => [x.figure, x.line])).toEqual([
      ['stand', 'Indulunk a dzsungelbe! Gyere velem!'],
      ['tree', 'Magas fák nőnek a dzsungelben. Légy te is egy nagy fa!'],
      ['elephant', 'Jön az elefánt. Hajolj le, és lógasd az ormányod!'],
      ['lion', 'Itt az oroszlán! Nyújtsd ki a nyelved, és ordíts nagyot!'],
      ['snake', 'Tekereg a kígyó. Hasra, fejet fel! Sssss!'],
      ['frog', 'Ugrál a béka a tó partján. Brekeke!'],
      ['butterfly', 'Színes pillangó repül. Csapkodj a lábaddal!'],
      ['cat', 'Egy kis vadmacska nyújtózik. Domborítsd a hátad!'],
      ['turtle', 'A teknős lassan hazaér. Bújj be a páncélodba!'],
      ['starLying', 'Feljöttek a csillagok. Feküdj le, mint egy csillag. Pihenj… Ügyes voltál!'],
    ]);
  });

  it('has the breathing cues', () => {
    expect(BREATH_CUES).toEqual({ in: 'Szívd be…', out: 'Fújd ki…' });
  });

  it('intro has no pose and one breath; the others use the setting; the last pose is the lying star', () => {
    for (const st of YOGA_STORIES) {
      expect(st.steps[0]).toMatchObject({ figure: 'stand', icon: null, breaths: 1 });
      expect(st.steps.slice(1).every((x) => x.breaths === null && x.icon !== null)).toBe(true);
      expect(st.steps[st.steps.length - 1]).toMatchObject({ figure: 'starLying', icon: 'star' });
      expect(st.steps.length).toBe(10);
    }
    expect(STORY_IDS).toEqual(['farm', 'jungle']);
    expect(getStory('nope' as never).id).toBe('farm');
  });

  it('together the two stories use all 11 poses', () => {
    const used = new Set(YOGA_STORIES.flatMap((st) => st.steps.map((x) => (x.figure === 'starLying' ? 'star' : x.figure))));
    for (const id of YOGA_POSE_IDS) expect(used.has(id as never), id).toBe(true);
    expect(YOGA_POSE_IDS).toHaveLength(11);
    expect(YOGA_ICON_IDS).toHaveLength(11);
  });

  it('has start-screen texts', () => {
    expect(ui.modes.yoga).toBe('Állat-jóga');
    expect(ui.storyHeading).toBe('Mese');
    expect(ui.breathsHeading).toBe('Lélegzetek');
    expect(ui.breathLengths).toEqual({ 3: 'Rövid', 5: 'Közepes', 8: 'Hosszú' });
    expect(YOGA_STORIES.map((x) => x.icon)).toEqual(['🌅', '🌴']);
  });
});

describe('yoga voice coverage', () => {
  it('every yoga line and cue is in allSpokenPhrases() and has a generated clip', () => {
    const inv = new Set(allSpokenPhrases());
    const { lines, cues, all } = yogaPhrases();
    expect(lines).toHaveLength(20);
    expect(cues).toEqual(['Szívd be…', 'Fújd ki…']);
    for (const p of all) {
      expect(inv.has(p), p).toBe(true);
      expect(CLIPS[p], p).toBeTruthy();
    }
    expect(new Set(allSpokenPhrases()).size).toBe(allSpokenPhrases().length);
  });

  it('only the two final star lines are the sleepy/whispering ones', () => {
    expect(yogaPhrases().star).toEqual([
      'Feküdj le, mint egy csillag. Pihenj… Ügyes voltál!',
      'Feljöttek a csillagok. Feküdj le, mint egy csillag. Pihenj… Ügyes voltál!',
    ]);
    expect(isStarLine('Ébred a cica. Domborítsd a hátad! Miaú!')).toBe(false);
  });
});

describe('breath timing', () => {
  it('one breath = 4 beats in + 4 out = ~5.3 s at the default 90 BPM', () => {
    expect(BEATS_PER_BREATH).toBe(8);
    expect(YOGA_BPM).toBe(90);
    expect(breathSeconds(90)).toBeCloseTo(5.33, 2);
    expect(yogaSong.defaultBpm).toBe(60);
  });

  it('speed presets are 72 / 90 / 112 BPM (6.7 / 5.3 / 4.3 s a breath)', () => {
    expect([yogaBpm('slow'), yogaBpm('normal'), yogaBpm('fast')]).toEqual([72, 90, 112]);
    expect(breathSeconds(yogaBpm('slow'))).toBeCloseTo(6.67, 2);
    expect(breathSeconds(yogaBpm('fast'))).toBeCloseTo(4.29, 2);
  });

  it('breath counts: short 3, medium 5 (default), long 8; live step stops at the ends', () => {
    expect(BREATH_ORDER).toEqual([3, 5, 8]);
    expect(DEFAULT_SETTINGS.breaths).toBe(5);
    expect(stepBreathCount(5, 1)).toBe(8);
    expect(stepBreathCount(5, -1)).toBe(3);
    expect(stepBreathCount(8, 1)).toBe(8);
    expect(stepBreathCount(3, -1)).toBe(3);
    expect(stepBreaths(1, 8)).toBe(1);
    expect(stepBreaths(null, 8)).toBe(8);
  });

  it('plans a pose: lead-in, N breaths of 4+4 beats, end chime, short rest', () => {
    const plan = planYogaStep(100, 8, 3);
    expect(plan.firstInhale).toBe(108);
    expect(plan.breaths).toEqual([
      { inhale: 108, exhale: 112 },
      { inhale: 116, exhale: 120 },
      { inhale: 124, exhale: 128 },
    ]);
    expect(plan.end).toBe(132);
    expect(plan.next).toBeGreaterThan(plan.end);
  });

  it('session length is poses × breaths, not song bars', () => {
    const story = getStory('farm');
    const total = (b: 3 | 5 | 8) =>
      story.steps.reduce((sum, st) => sum + planYogaStep(0, leadBeats(st.line), stepBreaths(st.breaths, b)).next, 0);
    expect(total(8)).toBeGreaterThan(total(5));
    expect(total(5)).toBeGreaterThan(total(3));
    // medium at 60 BPM: several minutes, longer than one 12-bar loop (48 s): the loop repeats
    expect(total(5)).toBeGreaterThan(YOGA_SONG_BARS * 4);
  });

  it('lead-in = the line at that tempo plus ~1 beat, never more than 6 beats', () => {
    for (const st of YOGA_STORIES) for (const step of st.steps) {
      for (const bpm of [72, 90, 112]) {
        const lead = leadBeats(step.line, bpm);
        expect(lead, step.line).toBeLessThanOrEqual(6);
        expect(lead, step.line).toBeGreaterThanOrEqual(2);
      }
    }
    expect(leadBeats('Hosszú, hosszú, hosszú, hosszú, hosszú, hosszú mondat, nagyon hosszú.', 112)).toBe(6);
    expect(leadBeats('Szia!', 72)).toBe(2);
    expect(leadBeats('Jó reggelt! Ébred a tanya.', 72)).toBeLessThan(leadBeats('Jó reggelt! Ébred a tanya.', 112));
  });
});

describe('yoga: random pose order and voice safety', () => {
  const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

  it('keeps intro, first pose and last two fixed; the middle is a permutation', () => {
    for (const st of YOGA_STORIES) {
      for (let seed = 1; seed <= 20; seed++) {
        const out = orderYogaSteps(st.steps, seeded(seed));
        const n = st.steps.length;
        expect(out).toHaveLength(n);
        expect(out.slice(0, 2)).toEqual(st.steps.slice(0, 2));
        expect(out.slice(n - 2)).toEqual(st.steps.slice(n - 2));
        expect(out.slice(n - 2).map((x) => x.figure)).toEqual(['turtle', 'starLying']);
        expect([...out.slice(2, n - 2)].sort((a, b) => a.line.localeCompare(b.line))).toEqual(
          [...st.steps.slice(2, n - 2)].sort((a, b) => a.line.localeCompare(b.line)),
        );
      }
    }
  });

  it('different seeds give different orders, and the source is not mutated', () => {
    const st = getStory('farm');
    const copy = [...st.steps];
    const orders = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) orders.add(orderYogaSteps(st.steps, seeded(seed)).map((x) => x.figure).join());
    expect(orders.size).toBeGreaterThan(5);
    expect(st.steps).toEqual(copy);
  });

  it('lead-in uses the real clip duration when known, capped at 6 beats', () => {
    expect(leadBeats('x'.repeat(100), 90, 2)).toBe(Math.ceil((2 * 90) / 60) + 1);
    expect(leadBeats('x', 90, 30)).toBe(6);
    expect(leadBeats('Szia!', 90, null)).toBe(leadBeats('Szia!', 90));
  });

  it('breath cues are skipped while the story line is still speaking', () => {
    expect(shouldSpeakBreathCue(true)).toBe(false);
    expect(shouldSpeakBreathCue(false)).toBe(true);
  });
});

describe('Jóga-dallam', () => {
  it('is a calm 12-bar loop at ~60 BPM in F major pentatonic with no drums', () => {
    expect(yogaSong.name).toBe('Jóga-dallam');
    expect(yogaSong.bars).toBe(YOGA_SONG_BARS);
    expect(yogaSong.bars).toBeGreaterThanOrEqual(8);
    expect(yogaSong.bars).toBeLessThanOrEqual(16);
    expect(yogaSong.tracks.drums.hits).toHaveLength(0);
    expect(yogaSong.timbre).toBe('musicbox');
    const pentatonic = new Set([5, 7, 9, 0, 2]); // F G A C D
    for (const [, note] of yogaSong.tracks.melody) expect(pentatonic.has(midi(note) % 12), note).toBe(true);
    expect(yogaSong.tracks.melody.length).toBeGreaterThan(30);
  });

  it('starts and ends on F so the loop is seamless, and is not one of the three party songs', () => {
    const names = yogaSong.tracks.melody.map((n) => n[1]);
    expect(names[0]).toBe('F4');
    expect(names[names.length - 1]!.replace(/\d/, '')).toBe('F');
    expect(SONGS.map((s) => s.id)).not.toContain(yogaSong.id);
  });

  it('keeps every note inside the loop', () => {
    for (const [time] of [...yogaSong.tracks.melody, ...yogaSong.tracks.bass, ...yogaSong.tracks.chords]) {
      expect(Number(time.split(':')[0])).toBeLessThan(yogaSong.bars);
    }
  });
});

describe('yoga settings', () => {
  it('has the yoga mode, story and breaths, and persists them', () => {
    expect(MODES).toContain('yoga');
    expect(MODES).toHaveLength(5);
    expect(DEFAULT_SETTINGS.story).toBe('farm');
    const st = memory();
    saveSettings({ ...DEFAULT_SETTINGS, mode: 'yoga', story: 'jungle', breaths: 8 }, st);
    expect(loadSettings(st)).toMatchObject({ mode: 'yoga', story: 'jungle', breaths: 8 });
  });

  it('sanitizes bad stories and breath counts', () => {
    expect(sanitizeSettings({ story: 'moon', breaths: 4 })).toMatchObject({ story: 'farm', breaths: 5 });
    expect(sanitizeSettings({ story: 'jungle', breaths: 3 })).toMatchObject({ story: 'jungle', breaths: 3 });
    expect(sanitizeSettings({ mode: 'yoga' }).mode).toBe('yoga');
    // old stored settings without the new fields still load
    expect(sanitizeSettings({ mode: 'dance', spacing: 4 })).toMatchObject({ mode: 'dance', story: 'farm', breaths: 5 });
  });
});

describe('yoga art', () => {
  it('has a pose for every figure and renders an svg for each', () => {
    for (const id of FIGURE_POSE_IDS) {
      expect(POSES[id], id).toBeTruthy();
      const svg = yogaGirlSvg(id, { still: true });
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg).toContain(`pose-${id}`);
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
  });

  it('puts every pose on the floor and keeps it inside the canvas', () => {
    for (const id of FIGURE_POSE_IDS) {
      const s = solvePose(id);
      const [x0, y0, x1, y1] = s.bbox;
      expect(y1, id).toBeCloseTo(199, 0);
      expect(s.contacts.length, id).toBeGreaterThan(0);
      expect(x0 + 70, id).toBeGreaterThan(0);
      expect(x1 + 70, id).toBeLessThan(300);
      expect(y0, id).toBeGreaterThan(-24);
    }
  });

  it('floor poses support the body with hands and feet/knees (dog: feet + hands, cat: hands + knees)', () => {
    expect(solvePose('dog').contacts).toEqual(expect.arrayContaining(['handL', 'handR', 'footL', 'footR']));
    expect(solvePose('cat').contacts).toEqual(expect.arrayContaining(['handL', 'handR']));
    expect(solvePose('tree').contacts).toEqual(['footR']); // one straight leg on the floor, the other foot on its calf
  });

  it('draws each animal icon and the balloon and the scenes', () => {
    for (const id of YOGA_ICON_IDS) expect(yogaAnimalSvg(id)).toContain('<svg');
    expect(balloonSvg()).toContain('yg-balloon-body');
    for (const id of STORY_IDS) expect(yogaSceneHtml(id)).toContain('yg-bg');
    expect(yogaSceneHtml('farm')).toContain('yg-cloud');
    expect(yogaSceneHtml('jungle')).toContain('yg-leaf');
    expect(yogaNightHtml()).toContain('yg-moon');
    expect(yogaNightHtml().match(/<i /g)!.length).toBeGreaterThan(30);
  });
});

describe('tree and butterfly redraw', () => {
  it('butterfly: wings and hand clasp shown, knees flap while the feet stay together', () => {
    const s = solvePose('butterfly');
    expect(s.opacity.wings).toBe(1);
    expect(s.opacity.clasp).toBe(1);
    expect(s.alt.lgL).not.toBe(s.parts.lgL);
    expect(s.altJoints.kneeL![1]).toBeLessThan(s.joints.kneeL![1] - 15);
    expect(Math.abs(s.joints.footL![0] - s.joints.footR![0])).toBeLessThan(14);
    expect(s.joints.kneeL![0]).toBeLessThan(s.joints.footL![0] - 25);
    expect(yogaGirlSvg('butterfly')).toContain('k-wingflap');
  });

  it('tree: one straight leg, bent knee out with the foot on the calf, palms together, branches open on the inhale', () => {
    const s = solvePose('tree');
    expect(s.opacity.tree).toBe(1);
    expect(s.joints.kneeL![0]).toBeLessThan(s.joints.footR![0] - 25);
    expect(Math.abs(s.joints.footL![0] - s.joints.footR![0])).toBeLessThan(14);
    expect(s.joints.footL![1]).toBeLessThan(s.joints.footR![1] - 15);
    expect(Math.abs(s.joints.handL![0] - s.joints.handR![0])).toBeLessThan(4);
    expect(s.altJoints.handL![0]).toBeLessThan(s.joints.handL![0] - 20);
    expect(yogaGirlSvg('tree')).toContain('k-crown');
  });
});
