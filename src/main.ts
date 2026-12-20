import './fonts.css';
import './styles.css';
import './dance.css';
import './yoga.css';
import * as Tone from 'tone';
import { engine } from './audio/engine';
import { getSong } from './audio/songs/index';
import { yogaSong } from './audio/songs/yoga';
import { yogaBpm } from './game/yoga';
import { debug } from './debug';
import { initSpeech, setDuckHandler } from './speech';
import { effectiveBpm, loadSettings, type Settings } from './state/settings';
import { mountCelebrate } from './ui/celebrate';
import { mountPlay } from './ui/play';
import { mountDancePhases, mountKidPhases, mountFreezePoses, mountPoses, mountYogaIcons, mountYogaPoses } from './ui/poses';
import { mountStart } from './ui/start';

const root = document.getElementById('app') as HTMLElement;
let dispose: (() => void) | null = null;
let lastRun: Settings | null = null;

function show(mount: () => () => void): void {
  dispose?.();
  dispose = mount();
}

function showStart(): void {
  show(() => mountStart(root, { settings: loadSettings(), onPlay: showPlay }));
}

function showPlay(settings: Settings): void {
  lastRun = settings;
  const yoga = settings.mode === 'yoga';
  const song = yoga ? yogaSong : getSong(settings.songId);
  // yoga: tempo = breath length (60 BPM → 8 s a breath); the debug flag makes breaths very short
  const startBpm = yoga ? (debug.yogaFast ? 420 : yogaBpm(settings.speed)) : effectiveBpm(settings, song.defaultBpm);
  show(() =>
    mountPlay(root, {
      settings,
      song,
      startBpm,
      onFinish: (stars) => showCelebrate(stars),
      onEnd: showStart,
      onAgain: () => showPlay(settings),
    }),
  );
}

function showCelebrate(stars: number): void {
  show(() =>
    mountCelebrate(root, {
      stars,
      onAgain: () => lastRun && showPlay(lastRun),
      onHome: showStart,
    }),
  );
}

initSpeech();
setDuckHandler((on) => engine.duckMusic(on));
if (debug.freezePoses) show(() => mountFreezePoses(root));
else if (debug.yogaPoses) show(() => mountYogaPoses(root));
else if (debug.yogaIcons) show(() => mountYogaIcons(root));
else if (debug.phases) show(() => mountDancePhases(root));
else if (debug.kidPhases) show(() => mountKidPhases(root));
else if (debug.poses) show(() => mountPoses(root));
else showStart();

if (debug.enabled) {
  (window as unknown as { __debug: unknown }).__debug = { showCelebrate, showStart, Tone };
}
