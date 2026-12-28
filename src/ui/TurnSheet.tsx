import { useMemo, useState } from 'react';
import { MOVES } from '../data/moves';
import { POKEMON } from '../data/pokemon';
import {
  countEnergies, MAX_ENUMERATED_DICE, meetsCost, mostFrequentCount, rollDice, rollKoro, successProbability,
} from '../domain/dice';
import { BASE_DICE, currentDiceCount, opponentLastMoveDamage, type GameState, type TurnAction } from '../domain/game';
import { ENERGY_ZH, FACE_ZH, FACES } from '../domain/labels';
import { applyOverrides, type FaceOverrides } from '../domain/overrides';
import { resolveMove, type ParamNeed, type ResolveParams } from '../domain/resolve';
import type { DieFace, Face, Move } from '../domain/types';
import { MoveCard } from './MoveCard';
import { DieFaceView, FaceGlyph } from './Pips';

interface Props {
  state: GameState;
  moveId: string;
  overrides: FaceOverrides;
  onConfirm: (action: TurnAction) => void;
  onClose: () => void;
}

interface SimRoll {
  readonly dice: readonly DieFace[];
  readonly face: Face;
  readonly oppDice: readonly DieFace[];
}

type Outcome = { success: false } | { success: true; face: Face | null };

export function TurnSheet({ state, moveId, overrides, onConfirm, onClose }: Props) {
  const attacker = state.players[state.current];
  const defender = state.players[1 - state.current];
  const move = applyOverrides(MOVES[moveId], overrides);
  const diceCount = currentDiceCount(state);
  const isSim = state.mode === 'sim';

  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [roll, setRoll] = useState<SimRoll | null>(null);
  const [manualParams, setManualParams] = useState<ResolveParams>({});
  const [lockTarget, setLockTarget] = useState<string | null>(null);

  const probability = useMemo(
    () => successProbability(attacker.dice, diceCount, move.cost),
    [attacker.dice, diceCount, move.cost],
  );

  const params: ResolveParams = roll
    ? { rolledEnergy: countFor(move, roll.dice), psychoCount: mostFrequentCount(roll.oppDice) }
    : manualParams;

  const face = outcome?.success ? outcome.face : null;
  const resolution = outcome?.success && face !== null
    ? resolveMove({
      move,
      face,
      attackerHp: attacker.hp,
      defenderWeakness: POKEMON[defender.pokemonId].weakness,
      defenderShield: defender.shield,
      opponentLastMoveDamage: opponentLastMoveDamage(state),
      params,
    })
    : null;

  const doRoll = () => {
    const dice = rollDice(attacker.dice, diceCount);
    const koroFace = rollKoro();
    const oppDice = rollDice(defender.dice, 3);
    setRoll({ dice, face: koroFace, oppDice });
    setOutcome(meetsCost(dice, move.cost) ? { success: true, face: koroFace } : { success: false });
  };

  const needsLock = resolution?.lockOppMove ?? false;
  const missing = resolution?.needs ?? [];
  const canConfirm = outcome !== null
    && (!outcome.success || (face !== null && missing.length === 0 && (!needsLock || lockTarget !== null)));

  const confirm = () => {
    if (!outcome) return;
    onConfirm({
      moveId,
      success: outcome.success,
      face,
      resolution: resolution ?? undefined,
      lockTargetId: lockTarget ?? undefined,
    });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`使用 ${move.nameZh}`}>
        <div className="sheet-top">
          <span className="dice-count">
            本回合擲 <b>{diceCount}</b> 顆能量骰
            {diceCount > BASE_DICE && <small className="reroll">（先擲 {BASE_DICE} 顆，再擲 {diceCount - BASE_DICE} 顆）</small>}
          </span>
          {isSim && diceCount <= MAX_ENUMERATED_DICE && <span className="prob">成功率 {(probability * 100).toFixed(1)}%</span>}
          <button className="btn ghost small" onClick={onClose}>取消</button>
        </div>

        <MoveCard move={move} triggered={resolution?.triggered ?? []} activeFace={face} />

        {isSim ? (
          <SimStep roll={roll} outcome={outcome} onRoll={doRoll} showOpp={resolution ? paramsUsed(move, resolution.triggered).some((p) => p.key === 'psychoCount') : false} />
        ) : (
          <ManualStep outcome={outcome} move={move} onOutcome={(o) => { setOutcome(o); setLockTarget(null); }} />
        )}

        {!isSim && resolution && (
          <ParamInputs needs={paramsUsed(move, resolution.triggered)} params={manualParams} onChange={setManualParams} />
        )}

        {needsLock && (
          <div className="lock-pick">
            <p className="step-title">選對手 1 個招式，下一回合封住：</p>
            <div className="chip-row">
              {defender.moveIds.map((id) => (
                <button key={id} className={`chip ${lockTarget === id ? 'on' : ''}`} onClick={() => setLockTarget(id)}>
                  {MOVES[id].nameZh}
                </button>
              ))}
            </div>
          </div>
        )}

        {resolution && <Breakdown lines={resolution.breakdown} damage={resolution.damage} selfDamage={resolution.selfDamage} heal={resolution.heal} />}

        {outcome && (
          <button className="btn primary big" disabled={!canConfirm} onClick={confirm}>
            {outcome.success ? '確認，套用結果' : '確認失敗，換對手'}
          </button>
        )}
      </div>
    </div>
  );
}

function countFor(move: Move, dice: readonly DieFace[]): number | undefined {
  const per = [...move.effects, ...move.koro.flatMap((k) => k.effects)].find((e) => e.kind === 'perRolledEnergy');
  return per && per.kind === 'perRolledEnergy' ? countEnergies(dice)[per.energy] ?? 0 : undefined;
}

/** 招式（或指定的觸發列）需要額外輸入的數值 */
function paramsUsed(move: Move, rows?: readonly number[]): ParamNeed[] {
  const koroRows = rows ? rows.map((i) => move.koro[i]) : move.koro;
  const effects = [...move.effects, ...koroRows.flatMap((k) => k.effects)];
  return effects.flatMap((e): ParamNeed[] => {
    if (e.kind === 'perRolledEnergy') return [{ key: 'rolledEnergy', energy: e.energy }];
    if (e.kind === 'psychokinesis') return [{ key: 'psychoCount' }];
    return [];
  });
}

function ManualStep({ outcome, move, onOutcome }: { outcome: Outcome | null; move: Move; onOutcome: (o: Outcome) => void }) {
  return (
    <div className="step">
      <p className="step-title">擲完實體骰子後：能量有湊齊嗎？</p>
      <div className="btn-row">
        <button className={`btn ok ${outcome?.success ? 'on' : ''}`} onClick={() => onOutcome({ success: true, face: null })}>成功</button>
        <button className={`btn ng ${outcome && !outcome.success ? 'on' : ''}`} onClick={() => onOutcome({ success: false })}>失敗</button>
      </div>
      {outcome?.success && (
        <>
          <p className="step-title">角色骰的朝向是？</p>
          <div className="face-grid">
            {FACES.map((f) => {
              const hits = move.koro.filter((k) => k.faces.includes(f)).length;
              return (
                <button key={f} className={`face-btn ${outcome.face === f ? 'on' : ''} ${hits ? 'has' : ''}`} onClick={() => onOutcome({ success: true, face: f })}>
                  <FaceGlyph face={f} size={44} />
                  <span>{FACE_ZH[f]}</span>
                  {hits > 0 && <small>有效果</small>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function SimStep({ roll, outcome, onRoll, showOpp }: { roll: SimRoll | null; outcome: Outcome | null; onRoll: () => void; showOpp: boolean }) {
  if (!roll) {
    return <button className="btn roll big" onClick={onRoll}>🎲 擲骰！</button>;
  }
  return (
    <div className="step roll-result">
      <div className="rolled">
        <span className="label">能量骰</span>
        {roll.dice.map((f, i) => <DieFaceView key={i} face={f} />)}
      </div>
      <div className="rolled">
        <span className="label">角色骰</span>
        <span className="face-chip on big"><FaceGlyph face={roll.face} size={36} />{FACE_ZH[roll.face]}</span>
      </div>
      {showOpp && (
        <div className="rolled">
          <span className="label">對手擲</span>
          {roll.oppDice.map((f, i) => <DieFaceView key={i} face={f} />)}
        </div>
      )}
      <p className={`verdict ${outcome?.success ? 'ok' : 'ng'}`}>{outcome?.success ? '成功！' : '失敗…能量不足'}</p>
    </div>
  );
}

function ParamInputs({ needs, params, onChange }: { needs: readonly ParamNeed[]; params: ResolveParams; onChange: (p: ResolveParams) => void }) {
  return (
    <div className="params">
      {needs.map((n) => {
        const key = n.key;
        const label = n.key === 'rolledEnergy' ? `擲出幾個${ENERGY_ZH[n.energy]}能量？` : '對手擲 3 顆能量骰，最多的那種能量有幾個？';
        const value = params[key] ?? 0;
        return (
          <div key={key} className="stepper">
            <span>{label}</span>
            <button className="btn small" onClick={() => onChange({ ...params, [key]: Math.max(0, value - 1) })}>−</button>
            <b className="num">{params[key] ?? '?'}</b>
            <button className="btn small" onClick={() => onChange({ ...params, [key]: value + 1 })}>＋</button>
          </div>
        );
      })}
    </div>
  );
}

function Breakdown({ lines, damage, selfDamage, heal }: { lines: readonly string[]; damage: number; selfDamage: number; heal: number }) {
  return (
    <div className="breakdown">
      <ul>{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
      <div className="totals">
        <span>對手 <b className="num dmg">-{damage}</b></span>
        {selfDamage > 0 && <span>自己 <b className="num dmg">-{selfDamage}</b></span>}
        {heal > 0 && <span>回復 <b className="num heal">+{heal}</b></span>}
      </div>
    </div>
  );
}
