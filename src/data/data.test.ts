import { describe, expect, it } from 'vitest';
import { validateDie } from '../domain/dice';
import { MOVE_LIST, MOVES } from './moves';
import { defaultDiceFor, evolutionLine, POKEMON, POKEMON_LIST, STARTER_POKEMON } from './pokemon';

describe('card data', () => {
  it('has all released pokemon and unique move ids', () => {
    expect(POKEMON_LIST).toHaveLength(29);
    expect(new Set(MOVE_LIST.map((m) => m.id)).size).toBe(MOVE_LIST.length);
  });

  it('gives every pokemon at least 4 moves that exist', () => {
    for (const p of POKEMON_LIST) {
      expect(p.moveIds.length, p.nameZh).toBeGreaterThanOrEqual(4);
      p.moveIds.forEach((id) => expect(MOVES[id]?.pokemonId).toBe(p.id));
    }
  });

  it('has Chinese text for every effect', () => {
    for (const m of MOVE_LIST) {
      expect(m.nameZh.length).toBeGreaterThan(0);
      if (m.effectJa) expect(m.effectZh, m.id).toBeTruthy();
      m.koro.forEach((k) => {
        expect(k.faces.length).toBeGreaterThan(0);
        expect(k.textZh.length).toBeGreaterThan(0);
      });
    }
  });

  it('builds valid default dice', () => {
    for (const p of POKEMON_LIST) {
      defaultDiceFor(p.id).forEach((d) => expect(validateDie(d), p.nameZh).toEqual([]));
    }
  });

  it('links evolution lines', () => {
    expect(evolutionLine('bulbasaur').map((p) => p.id)).toEqual(['ivysaur', 'venusaur']);
    expect(POKEMON.venusaur.hp).toBe(180);
    expect(POKEMON.venusaur.dice).toBe(5);
    expect(STARTER_POKEMON.some((p) => p.id === 'ivysaur')).toBe(false);
  });

  it('handles most effects automatically', () => {
    const texts = MOVE_LIST.flatMap((m) => [m.effects, ...m.koro.map((k) => k.effects)]).filter((e) => e.length > 0);
    const manual = texts.filter((e) => e.some((x) => x.kind === 'manual'));
    expect(manual.length / texts.length).toBeLessThan(0.15);
  });
});
