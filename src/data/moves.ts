export type MoveId = 'jump' | 'stomp' | 'tiptoe' | 'bunny' | 'sit' | 'frog';

export interface MoveInfo {
  id: MoveId;
  /**
   * Phrase template. `{x}` is replaced by the onto-form target including its
   * article ("a halra", "az elefántra", "valami kékre").
   */
  phrase: string;
}

export const MOVES: readonly MoveInfo[] = [
  { id: 'jump', phrase: 'Ugorj {x}!' },
  { id: 'stomp', phrase: 'Dobbants {x}!' },
  { id: 'tiptoe', phrase: 'Lábujjhegyen {x}!' },
  { id: 'bunny', phrase: 'Nyuszi-ugrás {x}!' },
  { id: 'sit', phrase: 'Ülj le {x}!' },
  { id: 'frog', phrase: 'Brekk-brekk! Béka-ugrás {x}!' },
];

export const MOVE_IDS: readonly MoveId[] = MOVES.map((m) => m.id);

export function moveInfo(id: MoveId): MoveInfo {
  const m = MOVES.find((x) => x.id === id);
  if (!m) throw new Error(`unknown move ${id}`);
  return m;
}
