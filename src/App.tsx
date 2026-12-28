import { Component, useEffect, useState, type ReactNode } from 'react';
import { applyTurn, createGame, endTurn, type GameState, type PlayerIndex, type TurnAction } from './domain/game';
import type { FaceOverrides } from './domain/overrides';
import { isValidHistory, isValidOverrides, isValidPrefs, isValidSetup, MOVES_PER_BATTLE } from './domain/persist';
import { BattleScreen } from './ui/BattleScreen';
import { isValidPhotos, type Photos } from './ui/image';
import { initialSetup, SetupScreen, type SetupState } from './ui/SetupScreen';
import { KEYS, load, save } from './ui/storage';

const HISTORY_LIMIT = 60;

interface Prefs { readonly facing: boolean }

export function App() {
  const [setup, setSetup] = useState<SetupState>(() => load(KEYS.setup, initialSetup(), isValidSetup));
  const [history, setHistory] = useState<GameState[]>(() => load(KEYS.game, [], isValidHistory));
  const [overrides, setOverrides] = useState<FaceOverrides>(() => load(KEYS.overrides, {}, isValidOverrides));
  const [prefs, setPrefs] = useState<Prefs>(() => load(KEYS.prefs, { facing: true }, isValidPrefs));
  const [photos, setPhotos] = useState<Photos>(() => load(KEYS.photos, {}, isValidPhotos));
  const [screen, setScreen] = useState<'setup' | 'battle'>(() => (history.length > 0 ? 'battle' : 'setup'));

  useEffect(() => { save(KEYS.setup, setup); }, [setup]);
  useEffect(() => { save(KEYS.game, history); }, [history]);
  useEffect(() => { save(KEYS.overrides, overrides); }, [overrides]);
  useEffect(() => { save(KEYS.prefs, prefs); }, [prefs]);

  const updatePhoto = (pokemonId: string, dataUrl: string | null) => {
    const next = dataUrl
      ? { ...photos, [pokemonId]: dataUrl }
      : Object.fromEntries(Object.entries(photos).filter(([id]) => id !== pokemonId));
    if (save(KEYS.photos, next)) setPhotos(next);
    else window.alert('裝置儲存空間不足，照片沒有存起來。可以先移除其他寶可夢的照片。');
  };

  const game = history.at(-1);

  /** 永遠以最新一筆狀態計算，避免連點時套用到舊狀態 */
  const advance = (step: (g: GameState) => GameState) =>
    setHistory((h) => {
      const latest = h.at(-1);
      return latest ? [...h, step(latest)].slice(-HISTORY_LIMIT) : h;
    });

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
        photos={photos}
        facing={prefs.facing}
        canUndo={history.length > 1}
        onAction={(a: TurnAction) => advance((g) => applyTurn(g, a))}
        onEndTurn={() => advance(endTurn)}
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
      photos={photos}
      onPhoto={updatePhoto}
    />
  );
}

/** 發生未預期錯誤時，提供清除本機資料的出口 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[App] 未預期的錯誤', error);
  }

  reset = () => {
    Object.values(KEYS).forEach((k) => save(k, null));
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="winner">
        <div className="winner-card">
          <p className="winner-title">糟糕！</p>
          <p>畫面發生錯誤，可能是儲存的資料損毀了。</p>
          <button className="btn primary big" onClick={this.reset}>清除本機資料並重新開始</button>
        </div>
      </div>
    );
  }
}
