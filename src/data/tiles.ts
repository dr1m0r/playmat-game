/** The mat: six colors and nine picture tiles, with their Hungarian word forms. */

export type ColorId = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple';
export type TileId =
  | 'house'
  | 'elephant'
  | 'flower'
  | 'duck'
  | 'egg'
  | 'rooster'
  | 'heart'
  | 'fish'
  | 'triangle';

export interface ColorInfo {
  id: ColorId;
  hex: string;
  /** nominative, e.g. "kék" */
  name: string;
  /** "-ra/-re" form, e.g. "kékre" */
  onto: string;
  /** "-on/-en/-ön" form, e.g. "kéken" */
  on: string;
}

export interface TileInfo {
  id: TileId;
  color: ColorId;
  name: string;
  /** "-ra/-re" form ("házra") */
  onto: string;
  /** "-on/-en/-ön" form ("házon") */
  on: string;
}

export const COLORS: readonly ColorInfo[] = [
  { id: 'red', hex: '#D93A5E', name: 'piros', onto: 'pirosra', on: 'pirosan' },
  { id: 'orange', hex: '#F7894A', name: 'narancssárga', onto: 'narancssárgára', on: 'narancssárgán' },
  { id: 'yellow', hex: '#FFD84D', name: 'sárga', onto: 'sárgára', on: 'sárgán' },
  { id: 'green', hex: '#6CC46A', name: 'zöld', onto: 'zöldre', on: 'zöldön' },
  { id: 'blue', hex: '#2E8DE6', name: 'kék', onto: 'kékre', on: 'kéken' },
  { id: 'purple', hex: '#9A82E0', name: 'lila', onto: 'lilára', on: 'lilán' },
];

/** Row-major, as laid out on the floor. */
export const TILES: readonly TileInfo[] = [
  { id: 'house', color: 'orange', name: 'ház', onto: 'házra', on: 'házon' },
  { id: 'elephant', color: 'purple', name: 'elefánt', onto: 'elefántra', on: 'elefánton' },
  { id: 'flower', color: 'blue', name: 'virág', onto: 'virágra', on: 'virágon' },
  { id: 'duck', color: 'purple', name: 'kacsa', onto: 'kacsára', on: 'kacsán' },
  { id: 'egg', color: 'green', name: 'tojás', onto: 'tojásra', on: 'tojáson' },
  { id: 'rooster', color: 'red', name: 'kakas', onto: 'kakasra', on: 'kakason' },
  { id: 'heart', color: 'yellow', name: 'szív', onto: 'szívre', on: 'szíven' },
  { id: 'fish', color: 'red', name: 'hal', onto: 'halra', on: 'halon' },
  { id: 'triangle', color: 'green', name: 'háromszög', onto: 'háromszögre', on: 'háromszögön' },
];

export const COLOR_IDS: readonly ColorId[] = COLORS.map((c) => c.id);
export const TILE_IDS: readonly TileId[] = TILES.map((t) => t.id);

export function colorInfo(id: ColorId): ColorInfo {
  const c = COLORS.find((x) => x.id === id);
  if (!c) throw new Error(`unknown color ${id}`);
  return c;
}

export function tileInfo(id: TileId): TileInfo {
  const t = TILES.find((x) => x.id === id);
  if (!t) throw new Error(`unknown tile ${id}`);
  return t;
}

/** The mat animals used in freeze-dance mode. */
export const DANCE_ANIMALS: readonly TileId[] = ['duck', 'rooster', 'fish', 'elephant'];

/** Picture tiles of a given color (border tiles are not modelled). */
export function tilesOfColor(color: ColorId): TileInfo[] {
  return TILES.filter((t) => t.color === color);
}
