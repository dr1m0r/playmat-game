import { describe, expect, it } from 'vitest';
import {
  allSpokenPhrases,
  article,
  cuePrompt,
  freezeOnPrompt,
  movePhrase,
  onPhrase,
  ontoPhrase,
  speech,
} from '../src/i18n/hu';
import { COLORS, TILES } from '../src/data/tiles';
import { MOVES } from '../src/data/moves';
import { CLIPS } from '../src/voice/manifest';

describe('Hungarian phrases from the brief', () => {
  it('builds the picture prompt exactly', () => {
    expect(cuePrompt({ kind: 'tile', id: 'duck' })).toBe('Hol a kacsa? Ugorj a kacsára!');
    expect(movePhrase('jump', { kind: 'tile', id: 'fish' })).toBe('Ugorj a halra!');
  });

  it('builds the color prompt exactly', () => {
    expect(cuePrompt({ kind: 'color', id: 'blue' })).toBe('Kék! Ugorj valami kékre!');
  });

  it('builds every move phrase', () => {
    const fish = { kind: 'tile', id: 'fish' } as const;
    expect(movePhrase('stomp', fish)).toBe('Dobbants a halra!');
    expect(movePhrase('tiptoe', fish)).toBe('Lábujjhegyen a halra!');
    expect(movePhrase('bunny', fish)).toBe('Nyuszi-ugrás a halra!');
    expect(movePhrase('sit', fish)).toBe('Ülj le a halra!');
    expect(movePhrase('frog', fish)).toBe('Brekk-brekk! Béka-ugrás a halra!');
  });

  it('uses "az" before vowels (elefánt, egg)', () => {
    expect(article('elefánt')).toBe('az');
    expect(article('ház')).toBe('a');
    expect(cuePrompt({ kind: 'tile', id: 'elephant' })).toBe('Hol az elefánt? Ugorj az elefántra!');
    expect(freezeOnPrompt({ kind: 'tile', id: 'elephant' })).toBe('Szobor az elefánton!');
  });

  it('gives all six color onto-forms', () => {
    expect(COLORS.map((c) => c.onto)).toEqual(['pirosra', 'narancssárgára', 'sárgára', 'zöldre', 'kékre', 'lilára']);
    expect(COLORS.map((c) => ontoPhrase({ kind: 'color', id: c.id }))).toEqual(
      COLORS.map((c) => `valami ${c.onto}`),
    );
  });

  it('builds freeze-on-tile phrases', () => {
    expect(freezeOnPrompt({ kind: 'tile', id: 'fish' })).toBe('Szobor a halon!');
    expect(freezeOnPrompt({ kind: 'color', id: 'blue' })).toBe('Szobor valami kéken!');
    expect(COLORS.map((c) => c.on)).toEqual(['pirosan', 'narancssárgán', 'sárgán', 'zöldön', 'kéken', 'lilán']);
    expect(TILES.map((t) => t.on)).toEqual([
      'házon', 'elefánton', 'virágon', 'kacsán', 'tojáson', 'kakason', 'szíven', 'halon', 'háromszögön',
    ]);
    expect(onPhrase({ kind: 'tile', id: 'triangle' })).toBe('a háromszögön');
  });

  it('speaks only the action part with 4-beat spacing', () => {
    expect(cuePrompt({ kind: 'tile', id: 'duck' }, 'jump', 4)).toBe('Ugorj a kacsára!');
    expect(cuePrompt({ kind: 'color', id: 'blue' }, 'jump', 4)).toBe('Ugorj valami kékre!');
    expect(cuePrompt({ kind: 'tile', id: 'duck' }, 'jump', 8)).toBe('Hol a kacsa? Ugorj a kacsára!');
    for (const m of MOVES) expect(cuePrompt({ kind: 'tile', id: 'fish' }, m.id, 4)).not.toContain('Hol');
  });

  it('keeps the fixed spoken strings', () => {
    expect(speech.dance).toBe('Táncolj!');
    expect(speech.freeze).toBe('Szobor!');
    expect(speech.celebrate).toBe('Hurrá! Ügyes voltál! Szuper tánc volt!');
  });

  it('every tile × move yields a non-empty prompt ending in "!"', () => {
    for (const t of TILES) for (const m of MOVES) {
      const p = cuePrompt({ kind: 'tile', id: t.id }, m.id);
      expect(p.endsWith('!')).toBe(true);
      expect(p).toContain(t.onto);
    }
  });
});

describe('spoken phrase inventory', () => {
  const targets = [
    ...TILES.map((t) => ({ kind: 'tile', id: t.id }) as const),
    ...COLORS.map((c) => ({ kind: 'color', id: c.id }) as const),
  ];

  it('is deduplicated and non-trivial', () => {
    const all = allSpokenPhrases();
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBeGreaterThan(150);
  });

  it('covers every runtime prompt (all targets × moves × spacings 4/8/16)', () => {
    const inv = new Set(allSpokenPhrases());
    for (const t of targets) {
      expect(inv.has(freezeOnPrompt(t))).toBe(true);
      for (const m of MOVES) for (const sp of [4, 8, 16]) expect(inv.has(cuePrompt(t, m.id, sp))).toBe(true);
    }
    for (const line of Object.values(speech)) expect(inv.has(line)).toBe(true);
  });

  it('has a generated clip for every phrase', () => {
    for (const p of allSpokenPhrases()) expect(CLIPS[p], p).toBeTruthy();
  });
});
