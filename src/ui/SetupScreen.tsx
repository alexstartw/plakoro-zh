import { useState, type CSSProperties } from 'react';
import { MOVES } from '../data/moves';
import { defaultDiceFor, POKEMON, POKEMON_LIST } from '../data/pokemon';
import type { Mode, PlayerIndex, PlayerSetup } from '../domain/game';
import { ENERGY_COLOR } from '../domain/labels';
import type { FaceOverrides } from '../domain/overrides';
import { applyOverrides, isOverridden, resetOverride, toggleFace } from '../domain/overrides';
import { DiceEditor } from './DiceEditor';
import { MoveCard, TypeBadge } from './MoveCard';
import { CostRow } from './Pips';
import { Disclaimer } from './Disclaimer';
import type { Photos } from './image';
import { KoroAvatar, PhotoPicker } from './Photo';

import { MOVES_PER_BATTLE } from '../domain/persist';

export { MOVES_PER_BATTLE };

export interface SetupState {
  readonly mode: Mode;
  readonly players: readonly [PlayerSetup, PlayerSetup];
  readonly first: PlayerIndex | 'random';
}

export function initialSetup(): SetupState {
  const make = (id: string): PlayerSetup => ({ pokemonId: id, moveIds: [], dice: defaultDiceFor(id) });
  return { mode: 'simple', players: [make('ST04'), make('ST05')], first: 'random' };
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
  const ready = setup.players.every((p) => p.moveIds.length === MOVES_PER_BATTLE);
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
          {ready ? '開始對戰！' : '雙方各選 4 張招式卡'}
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

interface PanelProps {
  index: PlayerIndex;
  player: PlayerSetup;
  mode: Mode;
  overrides: FaceOverrides;
  onChange: (p: PlayerSetup) => void;
  onOverrides: (o: FaceOverrides) => void;
  photos: Photos;
  onPhoto: (pokemonId: string, dataUrl: string | null) => void;
}

function PlayerSetupPanel({ index, player, mode, overrides, onChange, onOverrides, photos, onPhoto }: PanelProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const pokemon = POKEMON[player.pokemonId];

  const pickPokemon = (id: string) => onChange({ pokemonId: id, moveIds: [], dice: defaultDiceFor(id) });
  const toggleMove = (id: string) => {
    const has = player.moveIds.includes(id);
    if (!has && player.moveIds.length >= MOVES_PER_BATTLE) return;
    onChange({ ...player, moveIds: has ? player.moveIds.filter((m) => m !== id) : [...player.moveIds, id] });
  };

  const previewMove = preview ? MOVES[preview] : null;

  return (
    <section className={`player-setup p${index + 1}`}>
      <h2>玩家 {index + 1}</h2>
      <div className="poke-grid">
        {POKEMON_LIST.map((p) => (
          <button
            key={p.id}
            className={`poke-tile ${p.id === player.pokemonId ? 'on' : ''}`}
            style={{ '--type': ENERGY_COLOR[p.type] } as CSSProperties}
            onClick={() => pickPokemon(p.id)}
          >
            {photos[p.id] && <KoroAvatar pokemonId={p.id} photo={photos[p.id]} size={34} />}
            <strong>{p.nameZh}</strong>
            <small>{p.nameJa}</small>
          </button>
        ))}
      </div>

      {pokemon && (
        <p className="poke-info">
          <TypeBadge type={pokemon.type} /> HP {pokemon.hp}・弱點 <TypeBadge type={pokemon.weakness} />
          <span className="muted">（{pokemon.set}）</span>
          <a className="link ext" href={`https://pla-koro.com/moves?p=${encodeURIComponent(pokemon.nameZh)}`} target="_blank" rel="noopener noreferrer">
            查看 PLAKORO 資料站 ↗
          </a>
        </p>
      )}
      {pokemon && (
        <PhotoPicker pokemonId={pokemon.id} photo={photos[pokemon.id]} onChange={(url) => onPhoto(pokemon.id, url)} />
      )}

      <h3 className="pick-title">
        招式卡 <span className="count">{player.moveIds.length} / {MOVES_PER_BATTLE}</span>
      </h3>
      <ul className="move-pick">
        {pokemon?.moveIds.map((id) => {
          const move = applyOverrides(MOVES[id], overrides);
          const on = player.moveIds.includes(id);
          const full = !on && player.moveIds.length >= MOVES_PER_BATTLE;
          return (
            <li key={id} className={`move-pick-row ${on ? 'on' : ''} ${full ? 'full' : ''}`}>
              <button className="pick-main" onClick={() => toggleMove(id)} aria-pressed={on}>
                <span className="check">{on ? '✓' : ''}</span>
                <span className="pick-name">{move.nameZh}</span>
                <CostRow cost={move.cost} size="sm" />
                <span className="pick-dmg">{move.damage ?? '—'}</span>
              </button>
              <button className="pick-info" onClick={() => setPreview(preview === id ? null : id)} aria-label="查看卡片">
                {preview === id ? '收起' : '看卡'}
              </button>
              {preview === id && previewMove && (
                <div className="pick-preview">
                  <MoveCard
                    move={applyOverrides(previewMove, overrides)}
                    overridden={isOverridden(overrides, id)}
                    onToggleFace={(row, face) => onOverrides(toggleFace(overrides, previewMove, row, face))}
                    onResetFaces={() => onOverrides(resetOverride(overrides, id))}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {mode === 'sim' && (
        <details className="dice-details">
          <summary>能量骰設定（照你實際裝的晶片調整）</summary>
          <DiceEditor dice={player.dice} onChange={(dice) => onChange({ ...player, dice })} />
        </details>
      )}
    </section>
  );
}
