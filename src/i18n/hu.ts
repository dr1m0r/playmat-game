/**
 * All Hungarian strings in one place: spoken prompts and parent UI text.
 * Spoken strings are pre-rendered to audio clips (see scripts/gen-voice.mjs).
 */
import { COLORS, TILES, colorInfo, tileInfo, type ColorId, type TileId } from '../data/tiles';
import { MOVES, moveInfo, type MoveId } from '../data/moves';
import { DANCE_MOVE_IDS, type DanceMoveId } from '../data/dance';
import { BREATH_CUES, YOGA_STORIES, isStarLine } from '../data/yoga';

/** Hungarian definite article: "az" before a vowel sound, otherwise "a". */
export function article(word: string): 'a' | 'az' {
  return /^[aeiouöüáéíóőúű]/i.test(word.trim()) ? 'az' : 'a';
}

/** "a kacsára", "az elefántra" */
export function withArticle(word: string): string {
  return `${article(word)} ${word}`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export type Target = { kind: 'tile'; id: TileId } | { kind: 'color'; id: ColorId };

/** Target in the "-ra/-re" form with article where needed ("a halra", "valami kékre"). */
export function ontoPhrase(target: Target): string {
  return target.kind === 'tile'
    ? withArticle(tileInfo(target.id).onto)
    : `valami ${colorInfo(target.id).onto}`;
}

/** Target in the "-on/-en/-ön" form ("a halon", "valami kéken"). */
export function onPhrase(target: Target): string {
  return target.kind === 'tile'
    ? withArticle(tileInfo(target.id).on)
    : `valami ${colorInfo(target.id).on}`;
}

/** The move instruction alone, e.g. "Dobbants a halra!" */
export function movePhrase(move: MoveId, target: Target): string {
  return moveInfo(move).phrase.replace('{x}', ontoPhrase(target));
}

/**
 * Full spoken cue prompt.
 * Pictures: "Hol a kacsa? Ugorj a kacsára!"   Colors: "Kék! Ugorj valami kékre!"
 * With 4-beat spacing only the action: "Ugorj a kacsára!"
 */
export function cuePrompt(target: Target, move: MoveId = 'jump', spacing: number = 8): string {
  const instruction = movePhrase(move, target);
  // 4-beat cards are too short for the full prompt: only the action part.
  if (spacing <= 4) return instruction;
  if (target.kind === 'tile') {
    const name = tileInfo(target.id).name;
    return `Hol ${withArticle(name)}? ${instruction}`;
  }
  return `${capitalize(colorInfo(target.id).name)}! ${instruction}`;
}

/** "Szobor a halon!" / "Szobor valami kéken!" */
export function freezeOnPrompt(target: Target): string {
  return `Szobor ${onPhrase(target)}!`;
}

export const speech = {
  dance: 'Táncolj!',
  freeze: 'Szobor!',
  celebrate: 'Hurrá! Ügyes voltál! Szuper tánc volt!',
} as const;

/** The spoken instruction of each "Táncolj velem!" move. */
export const DANCE_LINES: Record<DanceMoveId, string> = {
  clap: 'Tapsolj!',
  jump: 'Ugrálj!',
  spin: 'Forogj körbe!',
  wave: 'Integess!',
  stomp: 'Dobbants!',
  handsUp: 'Kezeket fel!',
  wiggle: 'Riszáld a csípőd!',
  squat: 'Guggolj le, és állj fel!',
  bird: 'Repülj, mint a madár!',
  tiptoe: 'Lábujjhegyen!',
};

export function danceLine(move: DanceMoveId): string {
  return DANCE_LINES[move];
}

/** Every line of the "Állat-jóga" stories (in story order) plus the two breathing cues. */
export function yogaPhrases(): { lines: string[]; cues: string[]; star: string[]; all: string[] } {
  const lines = [...new Set(YOGA_STORIES.flatMap((st) => st.steps.map((x) => x.line)))];
  const cues = [BREATH_CUES.in, BREATH_CUES.out];
  return { lines, cues, star: lines.filter(isStarLine), all: [...lines, ...cues] };
}

/** Spacings whose prompt differs: 4 = action only, anything longer = full prompt. */
const PROMPT_SPACINGS = [4, 8] as const;

/**
 * Every string the game can ever speak, deduplicated, in a stable order.
 * The voice generator renders exactly this list; a test checks that all
 * runtime prompt builders stay inside it.
 */
export function allSpokenPhrases(): string[] {
  const targets: Target[] = [
    ...TILES.map((t) => ({ kind: 'tile', id: t.id }) as Target),
    ...COLORS.map((c) => ({ kind: 'color', id: c.id }) as Target),
  ];
  const out = new Set<string>();
  for (const line of Object.values(speech)) out.add(line);
  for (const target of targets) {
    for (const move of MOVES) for (const sp of PROMPT_SPACINGS) out.add(cuePrompt(target, move.id, sp));
    out.add(freezeOnPrompt(target));
  }
  for (const id of DANCE_MOVE_IDS) out.add(danceLine(id));
  for (const p of yogaPhrases().all) out.add(p);
  return [...out];
}

/** Parent-facing UI text (start screen and parent corner). */
export const ui = {
  title: 'Táncszőnyeg',
  modeHeading: 'Játék',
  modes: { pictures: 'Képek', colors: 'Színek', freeze: 'Szobor-tánc', dance: 'Táncolj velem', yoga: 'Állat-jóga' },
  songHeading: 'Dal',
  storyHeading: 'Mese',
  breathsHeading: 'Lélegzetek',
  breathLengths: { 3: 'Rövid', 5: 'Közepes', 8: 'Hosszú' } as Record<number, string>,
  poseSeconds: (s: number) => `~${s} mp / póz`,
  fewerBreaths: 'Rövidebb pózok',
  moreBreaths: 'Hosszabb pózok',
  speedHeading: 'Sebesség',
  speeds: { slow: 'Teknős', normal: 'Nyuszi', fast: 'Gepárd' },
  details: 'Részletek',
  bpm: 'Tempó (BPM)',
  moves: 'Mozdulatok',
  voice: 'Hang',
  speakEveryCard: 'Minden kártyát mondja',
  cardsHeading: 'Kártyák',
  cards: { 16: 'Ritkán', 8: 'Közepesen', 4: 'Sűrűn' } as Record<number, string>,
  cardSeconds: (s: number) => `~${s} mp`,
  fewerCards: 'Ritkábban jöjjön kártya',
  moreCards: 'Gyakrabban jöjjön kártya',
  freezeOnTile: 'Szobor a csempén',
  play: 'Játék indítása',
  again: 'Újra',
  home: 'Főmenü',
  pause: 'Szünet',
  resume: 'Folytatás',
  end: 'Vége',
  fullscreen: 'Teljes képernyő',
  slower: 'Lassabb',
  faster: 'Gyorsabb',
  on: 'be',
  off: 'ki',
} as const;
