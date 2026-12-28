import { describe, expect, it } from 'vitest';
import { validateDie } from '../domain/dice';
import { MOVE_LIST, MOVES } from './moves';
import { defaultDiceFor, POKEMON_LIST } from './pokemon';

describe('card data', () => {
  it('has unique move ids', () => {
    expect(new Set(MOVE_LIST.map((m) => m.id)).size).toBe(MOVE_LIST.length);
  });

  it('gives every starter pokemon 7 moves that exist', () => {
    for (const p of POKEMON_LIST) {
      expect(p.moveIds).toHaveLength(7);
      p.moveIds.forEach((id) => expect(MOVES[id]?.pokemonId).toBe(p.id));
    }
  });

  it('has Chinese text for every effect', () => {
    for (const m of MOVE_LIST) {
      expect(m.nameZh.length).toBeGreaterThan(0);
      if (m.effectJa) expect(m.effectZh).toBeTruthy();
      m.koro.forEach((k) => {
        expect(k.faces.length).toBeGreaterThan(0);
        expect(k.textZh.length).toBeGreaterThan(0);
      });
    }
  });

  it('builds valid default dice', () => {
    for (const p of POKEMON_LIST) {
      defaultDiceFor(p.id).forEach((d) => expect(validateDie(d)).toEqual([]));
    }
  });
});
