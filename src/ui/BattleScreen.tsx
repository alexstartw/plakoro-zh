import { useState, type CSSProperties } from 'react';
import { MOVES } from '../data/moves';
import { POKEMON } from '../data/pokemon';
import {
  availableMoves, currentDiceCount, type GameState, type PlayerIndex, type TurnAction,
} from '../domain/game';
import { ENERGY_COLOR, FACE_ZH, typeColor } from '../domain/labels';
import { applyOverrides, type FaceOverrides } from '../domain/overrides';
import { MoveCard, TypeBadge } from './MoveCard';
import { CostRow } from './Pips';
import { TurnSheet } from './TurnSheet';
import type { Photos } from './image';
import { KoroAvatar } from './Photo';

interface Props {
  state: GameState;
  overrides: FaceOverrides;
  photos: Photos;
  facing: boolean;
  canUndo: boolean;
  onAction: (a: TurnAction) => void;
  onEndTurn: () => void;
  onUndo: () => void;
  onRestart: () => void;
  onSetup: () => void;
  onToggleFacing: () => void;
}

type Sheet = { kind: 'turn'; moveId: string } | { kind: 'view'; moveId: string; owner: PlayerIndex } | { kind: 'log' };

export function BattleScreen(props: Props) {
  const { state, overrides, facing } = props;
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const activeFlipped = facing && state.current === 1;

  const area = (i: PlayerIndex) => (
    <PlayerArea
      index={i}
      state={state}
      overrides={overrides}
      photo={props.photos[state.players[i].pokemonId]}
      flipped={facing && i === 1}
      onPick={(moveId) => setSheet({ kind: 'turn', moveId })}
      onView={(moveId) => setSheet({ kind: 'view', moveId, owner: i })}
      onEndTurn={props.onEndTurn}
    />
  );

  return (
    <div className="battle">
      {area(1)}

      <div className="center-bar">
        <span className="turn-pill">第 {state.turn} 回合・玩家 {state.current + 1}</span>
        <span className="turn-dice">🎲 ×{currentDiceCount(state)}</span>
        <div className="center-actions">
          <button className="btn small ghost" onClick={props.onUndo} disabled={!props.canUndo}>↶ 復原</button>
          <button className="btn small ghost" onClick={() => setSheet({ kind: 'log' })}>紀錄</button>
          <button className="btn small ghost" onClick={props.onToggleFacing} title="對坐模式：上半部轉 180°">{facing ? '對坐' : '同向'}</button>
          <button className="btn small ghost" onClick={props.onSetup}>設定</button>
        </div>
      </div>

      {area(0)}

      {sheet?.kind === 'turn' && (
        <div className={activeFlipped ? 'flip-layer' : ''}>
          <TurnSheet
            key={`${state.turn}-${sheet.moveId}-${state.log.length}`}
            state={state}
            moveId={sheet.moveId}
            overrides={overrides}
            onClose={() => setSheet(null)}
            onConfirm={(a) => { props.onAction(a); setSheet(null); }}
          />
        </div>
      )}

      {sheet?.kind === 'view' && (
        <div className={facing && sheet.owner === 1 ? 'flip-layer' : ''}>
          <div className="sheet-backdrop" onClick={() => setSheet(null)}>
            <div className="sheet" onClick={(e) => e.stopPropagation()}>
              <MoveCard move={applyOverrides(MOVES[sheet.moveId], overrides)} />
              <button className="btn big" onClick={() => setSheet(null)}>關閉</button>
            </div>
          </div>
        </div>
      )}

      {sheet?.kind === 'log' && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>對戰紀錄</h3>
            <ol className="log">
              {state.log.length === 0 && <li className="muted">還沒有紀錄</li>}
              {[...state.log].reverse().map((l, i) => (
                <li key={i} className={`p${l.player + 1}`}><span className="muted">#{l.turn} P{l.player + 1}</span> {l.text}</li>
              ))}
            </ol>
            <button className="btn big" onClick={() => setSheet(null)}>關閉</button>
          </div>
        </div>
      )}

      {state.winner !== null && (
        <div className="winner">
          <div className="winner-card">
            <div className="winner-avatar">
              <KoroAvatar pokemonId={state.players[state.winner].pokemonId} photo={props.photos[state.players[state.winner].pokemonId]} size={96} />
            </div>
            <p className="winner-title">玩家 {state.winner + 1} 獲勝！</p>
            <p>{POKEMON[state.players[state.winner].pokemonId].nameZh} 把對手的 HP 打到 0 了</p>
            <div className="btn-row">
              <button className="btn primary big" onClick={props.onRestart}>再戰一場</button>
              <button className="btn big" onClick={props.onSetup}>重新組隊</button>
              <button className="btn ghost" onClick={props.onUndo}>復原上一步</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface AreaProps {
  index: PlayerIndex;
  state: GameState;
  overrides: FaceOverrides;
  photo?: string;
  flipped: boolean;
  onPick: (moveId: string) => void;
  onView: (moveId: string) => void;
  onEndTurn: () => void;
}

function PlayerArea({ index, state, overrides, photo, flipped, onPick, onView, onEndTurn }: AreaProps) {
  const player = state.players[index];
  const pokemon = POKEMON[player.pokemonId];
  const active = state.current === index && state.winner === null;
  const availability = active ? availableMoves(state) : player.moveIds.map((id) => ({ id, disabledReason: null }));
  const hpPct = Math.max(0, (player.hp / player.maxHp) * 100);
  const hpLevel = hpPct > 50 ? 'high' : hpPct > 20 ? 'mid' : 'low';

  return (
    <section
      className={`area p${index + 1} ${active ? 'active' : ''} ${flipped ? 'flipped' : ''}`}
      style={{ '--type': ENERGY_COLOR[pokemon.type] } as CSSProperties}
    >
      <header className="area-head">
        <div className="who">
          <KoroAvatar pokemonId={player.pokemonId} photo={photo} size={52} />
          <span className="player-tag">P{index + 1}</span>
          <strong>{pokemon.nameZh}</strong>
          <TypeBadge type={pokemon.type} />
          <span className="weak">弱點 <TypeBadge type={pokemon.weakness} /></span>
        </div>
        <div className="hp">
          <span className="num hp-num">{player.hp}</span>
          <span className="hp-max">/{player.maxHp}</span>
        </div>
      </header>
      <div className="hp-bar"><span className={hpLevel} style={{ width: `${hpPct}%` }} /></div>

      <Statuses state={state} index={index} />

      {active && state.repeatMoveId && (
        <div className="repeat-banner">
          <span>可以再使用「{MOVES[state.repeatMoveId].nameZh}」</span>
          <button className="btn small primary" onClick={() => onPick(state.repeatMoveId!)}>再使用</button>
          <button className="btn small" onClick={onEndTurn}>結束回合</button>
        </div>
      )}

      <div className="tiles">
        {availability.map(({ id, disabledReason }) => {
          const move = applyOverrides(MOVES[id], overrides);
          const usable = active && disabledReason === null;
          return (
            <button
              key={id}
              className={`tile ${usable ? 'usable' : ''} ${disabledReason ? 'disabled' : ''}`}
              style={{ '--type': typeColor(move.type) } as CSSProperties}
              onClick={() => (usable ? onPick(id) : onView(id))}
            >
              <span className="tile-name">{move.nameZh}</span>
              <span className="tile-dmg num">{move.damage ?? '—'}</span>
              <CostRow cost={move.cost} size="sm" />
              <span className="tile-hint">
                {move.effectZh && <span className="hint-row">{move.effectZh}</span>}
                {move.koro.map((k, i) => (
                  <span key={i} className="hint-row">
                    <b>{k.faces.map((f) => FACE_ZH[f]).join('・')}</b>　{k.textZh}
                  </span>
                ))}
              </span>
              {disabledReason && <span className="tile-lock">{disabledReason}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Statuses({ state, index }: { state: GameState; index: PlayerIndex }) {
  const p = state.players[index];
  const chips: string[] = [];
  if (p.shield > 0) chips.push(`🛡 減傷 ${p.shield}`);
  if (p.pendingDiceDelta !== 0) chips.push(`下回合能量骰 ${p.pendingDiceDelta > 0 ? '+' : ''}${p.pendingDiceDelta}`);
  if (state.current === index && p.turnDiceDelta !== 0) chips.push(`本回合能量骰 ${p.turnDiceDelta > 0 ? '+' : ''}${p.turnDiceDelta}`);
  if (p.pendingLockId) chips.push(`下回合封住：${MOVES[p.pendingLockId].nameZh}`);
  if (state.current === index && p.turnLockId) chips.push(`被封住：${MOVES[p.turnLockId].nameZh}`);
  if (chips.length === 0) return null;
  return <div className="statuses">{chips.map((c) => <span key={c} className="status">{c}</span>)}</div>;
}
