import { useEffect, useState } from 'react';
import { MOVES } from './data/moves';
import { POKEMON } from './data/pokemon';
import { validateDie } from './domain/dice';
import { applyTurn, createGame, endTurn, type GameState, type PlayerIndex, type TurnAction } from './domain/game';
import type { FaceOverrides } from './domain/overrides';
import { BattleScreen } from './ui/BattleScreen';
import { initialSetup, MOVES_PER_BATTLE, SetupScreen, type SetupState } from './ui/SetupScreen';
import { KEYS, load, save } from './ui/storage';

const HISTORY_LIMIT = 60;

interface Prefs { readonly facing: boolean }

function isValidPlayer(p: unknown): boolean {
  if (typeof p !== 'object' || p === null) return false;
  const { pokemonId, moveIds, dice } = p as Record<string, unknown>;
  return typeof pokemonId === 'string' && pokemonId in POKEMON
    && Array.isArray(moveIds) && moveIds.every((id) => typeof id === 'string' && MOVES[id]?.pokemonId === pokemonId)
    && Array.isArray(dice) && dice.length > 0 && dice.every((d) => Array.isArray(d) && validateDie(d).length === 0);
}

function isValidSetup(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (s.mode === 'simple' || s.mode === 'sim') && Array.isArray(s.players)
    && s.players.length === 2 && s.players.every(isValidPlayer);
}

function isValidHistory(v: unknown): boolean {
  return Array.isArray(v) && v.every((g) => {
    if (typeof g !== 'object' || g === null) return false;
    const s = g as Record<string, unknown>;
    return Array.isArray(s.players) && s.players.length === 2 && s.players.every(isValidPlayer)
      && typeof s.turn === 'number' && Array.isArray(s.log);
  });
}

const isObject = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);

export function App() {
  const [setup, setSetup] = useState<SetupState>(() => load(KEYS.setup, initialSetup(), isValidSetup));
  const [history, setHistory] = useState<GameState[]>(() => load(KEYS.game, [], isValidHistory));
  const [overrides, setOverrides] = useState<FaceOverrides>(() => load(KEYS.overrides, {}, isObject));
  const [prefs, setPrefs] = useState<Prefs>(() => load(KEYS.prefs, { facing: true }, isObject));
  const [screen, setScreen] = useState<'setup' | 'battle'>(() => (history.length > 0 ? 'battle' : 'setup'));

  useEffect(() => save(KEYS.setup, setup), [setup]);
  useEffect(() => save(KEYS.game, history), [history]);
  useEffect(() => save(KEYS.overrides, overrides), [overrides]);
  useEffect(() => save(KEYS.prefs, prefs), [prefs]);

  const game = history.at(-1);
  const push = (next: GameState) => setHistory((h) => [...h, next].slice(-HISTORY_LIMIT));

  const start = () => {
    if (!setup.players.every((p) => p.moveIds.length === MOVES_PER_BATTLE)) return;
    const first: PlayerIndex = setup.first === 'random' ? (Math.random() < 0.5 ? 0 : 1) : setup.first;
    setHistory([createGame(setup.mode, setup.players, first)]);
    setScreen('battle');
  };

  if (screen === 'battle' && game) {
    return (
      <BattleScreen
        state={game}
        overrides={overrides}
        facing={prefs.facing}
        canUndo={history.length > 1}
        onAction={(a: TurnAction) => push(applyTurn(game, a))}
        onEndTurn={() => push(endTurn(game))}
        onUndo={() => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h))}
        onRestart={start}
        onSetup={() => setScreen('setup')}
        onToggleFacing={() => setPrefs((p) => ({ ...p, facing: !p.facing }))}
      />
    );
  }

  return (
    <SetupScreen
      setup={setup}
      overrides={overrides}
      onChange={setSetup}
      onOverrides={setOverrides}
      onStart={start}
      onResume={game && game.winner === null ? () => setScreen('battle') : undefined}
    />
  );
}
