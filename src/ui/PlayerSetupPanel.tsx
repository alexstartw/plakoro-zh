import { useState, type CSSProperties } from 'react';
import { MOVES } from '../data/moves';
import { defaultDiceFor, evolutionLine, POKEMON, STARTER_POKEMON } from '../data/pokemon';
import type { Mode, PlayerIndex, PlayerSetup } from '../domain/game';
import { typeColor } from '../domain/labels';
import { applyOverrides, isOverridden, resetOverride, toggleFace, type FaceOverrides } from '../domain/overrides';
import { MOVES_PER_BATTLE } from '../domain/persist';
import { DiceEditor } from './DiceEditor';
import type { Photos } from './image';
import { MoveCard, TypeBadge } from './MoveCard';
import { KoroAvatar, PhotoPicker } from './Photo';
import { CostRow } from './Pips';

const hasEvolveMove = (ids: readonly string[]) =>
  ids.some((id) => MOVES[id]?.effects.some((e) => e.kind === 'evolve'));

/** 最多進化到第幾階：evoMoveIds 有幾個型態就是幾階（0 = 不進化） */
export function evolveStageCount(p: PlayerSetup): number {
  const line = evolutionLine(p.pokemonId);
  const n = line.findIndex((s) => p.evoMoveIds?.[s.id] === undefined);
  return n === -1 ? line.length : n;
}

/** 設定最多進化到第 n 階：保留已選的卡，新的階段用預設（剛好 4 張就全選） */
export function withEvolveStages(p: PlayerSetup, n: number): PlayerSetup {
  const stages = evolutionLine(p.pokemonId).slice(0, n);
  const evoMoveIds = Object.fromEntries(stages.map((s) => [
    s.id,
    p.evoMoveIds?.[s.id] ?? (s.moveIds.length <= MOVES_PER_BATTLE ? [...s.moveIds] : []),
  ]));
  return { ...p, evoMoveIds };
}

export function isPlayerReady(p: PlayerSetup): boolean {
  if (p.moveIds.length !== MOVES_PER_BATTLE) return false;
  return evolutionLine(p.pokemonId)
    .slice(0, evolveStageCount(p))
    .every((s) => (p.evoMoveIds?.[s.id]?.length ?? 0) === MOVES_PER_BATTLE);
}

/** 新選的寶可夢預設只準備到 1 階進化 */
export function newPlayerSetup(pokemonId: string): PlayerSetup {
  const base: PlayerSetup = { pokemonId, moveIds: [], dice: defaultDiceFor(pokemonId), evoMoveIds: {} };
  return withEvolveStages(base, Math.min(1, evolutionLine(pokemonId).length));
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

export function PlayerSetupPanel({ index, player, mode, overrides, onChange, onOverrides, photos, onPhoto }: PanelProps) {
  const pokemon = POKEMON[player.pokemonId];
  const line = evolutionLine(player.pokemonId);
  const stageCount = evolveStageCount(player);
  const stages = line.slice(0, stageCount);

  const setEvoMoves = (stageId: string, ids: string[]) =>
    onChange({ ...player, evoMoveIds: { ...player.evoMoveIds, [stageId]: ids } });

  return (
    <section className={`player-setup p${index + 1}`}>
      <h2>玩家 {index + 1}</h2>
      <div className="poke-strip" role="listbox" aria-label="選擇寶可夢">
        {STARTER_POKEMON.map((p) => (
          <button
            key={p.id}
            role="option"
            aria-selected={p.id === player.pokemonId}
            className={`poke-tile ${p.id === player.pokemonId ? 'on' : ''}`}
            style={{ '--type': typeColor(p.type) } as CSSProperties}
            onClick={() => onChange(newPlayerSetup(p.id))}
          >
            <KoroAvatar pokemonId={p.id} photo={photos[p.id]} size={52} />
            <strong>{p.nameZh}</strong>
          </button>
        ))}
      </div>

      {pokemon && (
        <div className="poke-info">
          <KoroAvatar pokemonId={pokemon.id} photo={photos[pokemon.id]} size={64} />
          <div>
            <strong className="poke-name">{pokemon.nameZh} <small>{pokemon.nameJa}</small></strong>
            <div className="poke-meta">
              <TypeBadge type={pokemon.type} /> HP {pokemon.hp}・弱點 <TypeBadge type={pokemon.weakness} />
              {line.length > 0 && <span className="muted">・可進化：{line.map((s) => s.nameZh).join(' → ')}</span>}
            </div>
            <a className="link" href={`https://pla-koro.com/moves?p=${encodeURIComponent(pokemon.nameZh)}`} target="_blank" rel="noopener noreferrer">
              查看 PLAKORO 資料站 ↗
            </a>
          </div>
        </div>
      )}
      {pokemon && (
        <details className="photo-details">
          <summary>使用自己拍的角色骰照片</summary>
          <PhotoPicker pokemonId={pokemon.id} photo={photos[pokemon.id]} onChange={(url) => onPhoto(pokemon.id, url)} />
        </details>
      )}

      <MovePicker
        title="招式卡"
        candidates={pokemon?.moveIds ?? []}
        selected={player.moveIds}
        overrides={overrides}
        onOverrides={onOverrides}
        onChange={(ids) => onChange({ ...player, moveIds: ids })}
      />

      {line.length > 0 && (
        <div className="evo-plan">
          <p className="step-title">這場最多進化到</p>
          <div className="chip-row">
            {[0, ...line.map((_, i) => i + 1)].map((n) => (
              <button key={n} className={`chip ${stageCount === n ? 'on' : ''}`} onClick={() => onChange(withEvolveStages(player, n))}>
                {n === 0 ? '不進化' : `${n} 階・${line[n - 1].nameZh}`}
              </button>
            ))}
          </div>
          {stageCount > 0 && (
            <p className="evo-hint">
              {hasEvolveMove(player.moveIds)
                ? '進化後會換成下面選的招式卡。'
                : '要進化的話，記得在上面選「進化機會！」。'}
              {stageCount < line.length && `進化到${stages[stageCount - 1].nameZh}後就不會再進化。`}
            </p>
          )}
        </div>
      )}
      {stages.map((stage, i) => (
        <MovePicker
          key={stage.id}
          title={`${i + 1} 階進化：${stage.nameZh}（HP ${stage.hp}・能量骰 ${stage.dice} 顆）`}
          candidates={stage.moveIds}
          selected={player.evoMoveIds?.[stage.id] ?? []}
          overrides={overrides}
          onOverrides={onOverrides}
          onChange={(ids) => setEvoMoves(stage.id, ids)}
        />
      ))}

      {mode === 'sim' && (
        <details className="dice-details">
          <summary>能量骰設定（照你實際裝的晶片調整）</summary>
          <DiceEditor dice={player.dice} onChange={(dice) => onChange({ ...player, dice })} />
        </details>
      )}
    </section>
  );
}

interface PickerProps {
  title: string;
  candidates: readonly string[];
  selected: readonly string[];
  overrides: FaceOverrides;
  onOverrides: (o: FaceOverrides) => void;
  onChange: (ids: string[]) => void;
}

/** 依取得途徑分組的招式卡清單，最多選 4 張 */
function MovePicker({ title, candidates, selected, overrides, onOverrides, onChange }: PickerProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const groups = new Map<string, string[]>();
  for (const id of candidates) {
    const g = MOVES[id]?.groups[0] ?? '其他';
    groups.set(g, [...(groups.get(g) ?? []), id]);
  }

  const toggle = (id: string) => {
    const has = selected.includes(id);
    if (!has && selected.length >= MOVES_PER_BATTLE) return;
    onChange(has ? selected.filter((m) => m !== id) : [...selected, id]);
  };

  return (
    <div className="move-picker">
      <h3 className="pick-title">
        {title} <span className="count">{selected.length} / {MOVES_PER_BATTLE}</span>
      </h3>
      {[...groups.entries()].map(([group, ids]) => (
        <div key={group} className="move-group">
          <p className="group-title">{group}</p>
          <ul className="move-pick">
            {ids.map((id) => {
              const base = MOVES[id];
              const move = applyOverrides(base, overrides);
              const on = selected.includes(id);
              const full = !on && selected.length >= MOVES_PER_BATTLE;
              return (
                <li key={id} className={`move-pick-row ${on ? 'on' : ''} ${full ? 'full' : ''}`}>
                  <button className="pick-main" onClick={() => toggle(id)} aria-pressed={on}>
                    <span className="check">{on ? '✓' : ''}</span>
                    <span className="pick-name">{move.nameZh}</span>
                    <CostRow cost={move.cost} size="sm" />
                    <span className="pick-dmg">{move.damage ?? '—'}</span>
                  </button>
                  <button className="pick-info" onClick={() => setPreview(preview === id ? null : id)} aria-label="查看卡片">
                    {preview === id ? '收起' : '看卡'}
                  </button>
                  {preview === id && (
                    <div className="pick-preview">
                      <MoveCard
                        move={move}
                        overridden={isOverridden(overrides, id)}
                        onToggleFace={(row, face) => onOverrides(toggleFace(overrides, base, row, face))}
                        onResetFaces={() => onOverrides(resetOverride(overrides, id))}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
