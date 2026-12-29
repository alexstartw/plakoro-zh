import { defaultDie } from '../domain/dice';
import type { Die, Energy, MoveType, Pokemon } from '../domain/types';
import { MOVE_LIST } from './moves';
import raw from './plakoro.json';

const movesOf = (id: string) => MOVE_LIST.filter((m) => m.pokemonId === id).map((m) => m.id);

const LIST: Pokemon[] = raw.pokemon.map((p) => {
  const evolvesFrom = raw.pokemon.find((x) => x.nameZh === p.evolvesFrom)?.id ?? null;
  const evolvesTo = raw.pokemon.find((x) => x.nameZh === p.evolvesTo)?.id ?? null;
  return {
    id: p.id,
    nameZh: p.nameZh,
    nameJa: p.nameJa,
    type: p.type as MoveType,
    hp: p.hp,
    weakness: p.weakness as MoveType,
    dice: p.dice,
    evolvesFrom,
    evolvesTo,
    moveIds: movesOf(p.id),
  };
});

export const POKEMON: Readonly<Record<string, Pokemon>> = Object.fromEntries(LIST.map((p) => [p.id, p]));
export const POKEMON_LIST: readonly Pokemon[] = LIST;
/** 可以直接選來對戰的寶可夢（進化後的型態要靠進化） */
export const STARTER_POKEMON: readonly Pokemon[] = LIST.filter((p) => p.evolvesFrom === null);

/** 整個進化家族的 ID（從最初型態到最終型態） */
export function evolutionFamily(pokemonId: string): string[] {
  let root = pokemonId;
  const seen = new Set<string>();
  while (POKEMON[root]?.evolvesFrom && !seen.has(root)) {
    seen.add(root);
    root = POKEMON[root].evolvesFrom as string;
  }
  return [root, ...evolutionLine(root).map((p) => p.id)];
}

/** 這隻寶可夢之後的進化型態（不含自己） */
export function evolutionLine(pokemonId: string): Pokemon[] {
  const line: Pokemon[] = [];
  let next = POKEMON[pokemonId]?.evolvesTo;
  while (next && POKEMON[next]) {
    line.push(POKEMON[next]);
    next = POKEMON[next].evolvesTo;
  }
  return line;
}

/** 依招式需求中最常出現的兩種能量，產生預設骰面 */
export function defaultDiceFor(pokemonId: string): Die[] {
  const counts = new Map<Energy, number>();
  for (const id of POKEMON[pokemonId]?.moveIds ?? []) {
    for (const c of MOVE_LIST.find((m) => m.id === id)?.cost ?? []) {
      if (c !== '無' && c !== '竜') counts.set(c, (counts.get(c) ?? 0) + 1);
    }
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([e]) => e);
  const main: Energy = ranked[0] ?? '空';
  const secondary: Energy = ranked.find((e) => e !== main) ?? '鋼';
  const die = defaultDie(main, secondary);
  return [die, die, die];
}

