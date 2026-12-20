/** Where each star sits inside the jar (jar SVG viewBox 160×220). Pure and deterministic. */

export interface JarSlot {
  x: number;
  y: number;
  /** degrees */
  rot: number;
  /** 0–1 size variation */
  size: number;
}

export const JAR_COLUMNS = 4;
export const JAR_ROWS = 6;
export const JAR_CAPACITY = JAR_COLUMNS * JAR_ROWS;

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Position of the i-th star; beyond capacity stars pile up on top of earlier ones. */
export function jarSlot(i: number): JarSlot {
  const k = i % JAR_CAPACITY;
  const row = Math.floor(k / JAR_COLUMNS);
  const col = k % JAR_COLUMNS;
  const lap = Math.floor(i / JAR_CAPACITY);
  const x = 42 + col * 26 + (row % 2) * 8 - 4 + (hash(i) - 0.5) * 5 + lap * 2;
  const y = 192 - row * 23 + (hash(i + 99) - 0.5) * 5 - lap * 4;
  return { x, y, rot: (hash(i + 7) - 0.5) * 50, size: 0.85 + hash(i + 3) * 0.3 };
}
