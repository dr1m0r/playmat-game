import { COLOR_IDS, TILE_IDS, type ColorId, type TileId } from '../data/tiles';
import { MOVE_IDS, type MoveId } from '../data/moves';
import { DANCE_MOVE_IDS, type DanceMoveId } from '../data/dance';
import { STATUE_IDS, type StatueId } from '../data/statues';
import type { Target } from '../i18n/hu';
import type { Settings } from '../state/settings';

export type Rng = () => number;

/** In-place Fisher–Yates shuffle returning the same array. */
export function shuffle<T>(items: T[], rng: Rng = Math.random): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

/**
 * Shuffled deck: cycles through every item before repeating, and never
 * returns the same item twice in a row (also across reshuffles).
 */
export class Deck<T> {
  private queue: T[] = [];
  private last: T | undefined;

  constructor(
    private readonly items: readonly T[],
    private readonly rng: Rng = Math.random,
  ) {
    if (items.length < 1) throw new Error('empty deck');
  }

  next(): T {
    if (this.queue.length === 0) this.refill();
    const item = this.queue.pop() as T;
    this.last = item;
    return item;
  }

  private refill(): void {
    this.queue = shuffle([...this.items], this.rng);
    // `pop` takes from the end; avoid it equalling the previous card.
    if (this.items.length > 1 && this.queue[this.queue.length - 1] === this.last) {
      const swapWith = Math.floor(this.rng() * (this.queue.length - 1));
      const end = this.queue.length - 1;
      [this.queue[end], this.queue[swapWith]] = [this.queue[swapWith]!, this.queue[end]!];
    }
  }
}

export interface CueSpec {
  target: Target;
  move: MoveId;
}

/** The pool of targets for a play mode (pictures: 9 tiles, colors: 6 colors). */
export function targetPool(kind: 'tile' | 'color'): Target[] {
  return kind === 'tile'
    ? TILE_IDS.map((id: TileId) => ({ kind: 'tile', id }) as Target)
    : COLOR_IDS.map((id: ColorId) => ({ kind: 'color', id }) as Target);
}

/** Live deck of cues: draws the next target (and move) when a card starts. */
export class CueDeck {
  private readonly targets: Deck<Target>;
  private readonly moves: Deck<MoveId>;

  constructor(
    kind: 'tile' | 'color',
    private readonly movesOn: boolean,
    rng: Rng = Math.random,
  ) {
    this.targets = new Deck(targetPool(kind), rng);
    this.moves = new Deck(MOVE_IDS, rng);
  }

  next(): CueSpec {
    return { target: this.targets.next(), move: this.movesOn ? this.moves.next() : 'jump' };
  }
}

/** Pre-generate a cue list (handy for tests). */
export function buildCues(
  count: number,
  kind: 'tile' | 'color',
  movesOn: boolean,
  rng: Rng = Math.random,
): CueSpec[] {
  const deck = new CueDeck(kind, movesOn, rng);
  return Array.from({ length: count }, () => deck.next());
}

/** Deck of "Táncolj velem!" moves: all 10 per cycle, never the same move twice in a row. */
export function danceDeck(rng: Rng = Math.random): Deck<DanceMoveId> {
  return new Deck<DanceMoveId>(DANCE_MOVE_IDS, rng);
}

/** Deck of freeze statues: all 10 per cycle, never the same statue twice in a row. */
export function statueDeck(rng: Rng = Math.random): Deck<StatueId> {
  return new Deck<StatueId>(STATUE_IDS, rng);
}

/** How a card announces itself. */
export interface CueAnnouncement {
  /** Speak the full prompt (the existing pre-rendered clip). */
  speak: boolean;
  /** The sound at the moment the card appears: the soft "pop" with the voice, the cheerful "new card" chime without. */
  sound: 'pop' | 'chime';
}

/**
 * Card modes talk less: only the first card of a game speaks its prompt (the child learns what to
 * look for), later cards only play the "new card" chime and the usual pop-in. The parent option
 * "Minden kártyát mondja" (`speakEveryCard`) brings the old behaviour back. With the voice switched
 * off nothing is spoken, so every card gets the chime as its only audible signal.
 */
export function speakCue(index: number, settings: Pick<Settings, 'voice' | 'speakEveryCard'>): boolean {
  return settings.voice && (index === 0 || settings.speakEveryCard);
}

export function cueAnnouncement(index: number, settings: Pick<Settings, 'voice' | 'speakEveryCard'>): CueAnnouncement {
  const speak = speakCue(index, settings);
  return { speak, sound: speak ? 'pop' : 'chime' };
}
