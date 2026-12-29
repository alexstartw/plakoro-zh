import type { Mode, PlayerIndex, PlayerSetup } from '../domain/game';
import type { FaceOverrides } from '../domain/overrides';
import { MOVES_PER_BATTLE } from '../domain/persist';
import { Disclaimer } from './Disclaimer';
import type { Photos } from './image';
import { isPlayerReady, newPlayerSetup, PlayerSetupPanel } from './PlayerSetupPanel';

export { MOVES_PER_BATTLE };

export interface SetupState {
  readonly mode: Mode;
  readonly players: readonly [PlayerSetup, PlayerSetup];
  readonly first: PlayerIndex | 'random';
}

export function initialSetup(): SetupState {
  return { mode: 'simple', players: [newPlayerSetup('pikachu'), newPlayerSetup('eevee')], first: 'random' };
}

interface Props {
  setup: SetupState;
  overrides: FaceOverrides;
  onChange: (s: SetupState) => void;
  onOverrides: (o: FaceOverrides) => void;
  onStart: () => void;
  onResume?: () => void;
  photos: Photos;
  onPhoto: (pokemonId: string, dataUrl: string | null) => void;
}

export function SetupScreen({ setup, overrides, onChange, onOverrides, onStart, onResume, photos, onPhoto }: Props) {
  const ready = setup.players.every(isPlayerReady);
  const setPlayer = (i: PlayerIndex, p: PlayerSetup) =>
    onChange({ ...setup, players: i === 0 ? [p, setup.players[1]] : [setup.players[0], p] });

  return (
    <div className="setup">
      <header className="hero">
        <h1><span className="logo">PLAKORO</span> 中文對戰輔助</h1>
        <p className="sub">選寶可夢、挑 4 張招式卡，開始骰子對戰</p>
      </header>

      <section className="mode-switch" role="radiogroup" aria-label="玩法">
        <ModeOption current={setup.mode} value="simple" title="簡易模式" desc="用實體骰子，App 幫你看招式、算傷害" onPick={(mode) => onChange({ ...setup, mode })} />
        <ModeOption current={setup.mode} value="sim" title="模擬擲骰" desc="App 依你的骰面設定擲骰，自動判定" onPick={(mode) => onChange({ ...setup, mode })} />
      </section>

      <div className="setup-players">
        {([0, 1] as const).map((i) => (
          <PlayerSetupPanel
            key={i}
            index={i}
            player={setup.players[i]}
            mode={setup.mode}
            overrides={overrides}
            photos={photos}
            onPhoto={onPhoto}
            onChange={(p) => setPlayer(i, p)}
            onOverrides={onOverrides}
          />
        ))}
      </div>

      <Disclaimer />

      <section className="start-bar">
        <div className="first-pick">
          <span>先攻</span>
          {(['random', 0, 1] as const).map((v) => (
            <button key={String(v)} className={`chip ${setup.first === v ? 'on' : ''}`} onClick={() => onChange({ ...setup, first: v })}>
              {v === 'random' ? '隨機' : `玩家 ${v + 1}`}
            </button>
          ))}
        </div>
        {onResume && <button className="btn big" onClick={onResume}>回到對戰</button>}
        <button className="btn primary big" disabled={!ready} onClick={onStart}>
          {ready ? '開始對戰！' : '雙方各選 4 張招式卡（含進化後）'}
        </button>
      </section>
    </div>
  );
}

function ModeOption({ current, value, title, desc, onPick }: { current: Mode; value: Mode; title: string; desc: string; onPick: (m: Mode) => void }) {
  return (
    <button role="radio" aria-checked={current === value} className={`mode-card ${current === value ? 'on' : ''}`} onClick={() => onPick(value)}>
      <strong>{title}</strong>
      <span>{desc}</span>
    </button>
  );
}
