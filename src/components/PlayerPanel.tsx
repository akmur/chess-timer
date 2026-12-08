import type { PointerEvent } from 'react';
import { delayLeft, formatTime, liveRemaining, type GameState, type Side } from '../clock';
import type { Options } from '../options';
import { FlagIcon } from './Icons';

interface Props {
  side: Side;
  state: GameState;
  now: number;
  options: Options;
  rotated: boolean;
  position: 'top' | 'bottom';
  onPress: (side: Side) => void;
  onAdjust: (side: Side, deltaMs: number) => void;
}

const ADJUSTS = [
  { label: '−1′', ms: -60_000 },
  { label: '−10″', ms: -10_000 },
  { label: '+10″', ms: 10_000 },
  { label: '+1′', ms: 60_000 },
];

export function PlayerPanel({ side, state, now, options, rotated, position, onPress, onAdjust }: Props) {
  const ms = liveRemaining(state, side, now);
  const isActive = state.active === side;
  const running = state.status === 'running';
  const flagged = state.flagged === side;
  const low = options.lowTimeSec > 0 && ms <= options.lowTimeSec * 1000 && state.status !== 'idle';
  const delay = isActive && running ? delayLeft(state, now) : 0;
  const text = formatTime(ms);
  const canAdjust = state.status === 'paused' || state.status === 'idle' || state.status === 'flagged';

  const classes = [
    'panel',
    position,
    rotated && 'rotated',
    isActive && running && 'active',
    isActive && state.status === 'paused' && 'paused-active',
    low && 'low',
    flagged && 'flagged',
    state.status === 'flagged' && !flagged && 'dimmed',
  ]
    .filter(Boolean)
    .join(' ');

  const handleDown = (e: PointerEvent) => {
    // Solo il tasto principale / dito
    if (e.button !== 0) return;
    onPress(side);
  };

  const name = side === 0 ? 'Bianco' : 'Nero';
  let hint = '';
  if (state.status === 'idle') hint = side === 1 ? 'Il Nero tocca per avviare' : 'Il Bianco muove per primo';
  else if (state.status === 'paused' && isActive) hint = 'In pausa';

  return (
    <section
      className={classes}
      onPointerDown={handleDown}
      role="button"
      aria-label={`Orologio ${name}: ${text}`}
      aria-pressed={isActive && running}
    >
      <div className="panel-inner">
        <div className="panel-top">
          <span className={`color-chip c${side}`} aria-hidden />
          <span className="player-name">{name}</span>
          {options.showMoves && <span className="moves">Mosse {state.moves[side]}</span>}
        </div>

        <div className={`time ${text.length > 5 ? 'long' : ''}`}>{text}</div>

        <div className="panel-bottom">
          {flagged ? (
            <span className="flag-msg">
              <FlagIcon width={22} height={22} /> Tempo scaduto
            </span>
          ) : delay > 0 ? (
            <span className="badge">Ritardo {(delay / 1000).toFixed(1)}s</span>
          ) : hint ? (
            <span className="hint">{hint}</span>
          ) : null}
        </div>

        {canAdjust && (
          <div className="adjust" onPointerDown={(e) => e.stopPropagation()}>
            {ADJUSTS.map((a) => (
              <button key={a.label} type="button" onClick={() => onAdjust(side, a.ms)}>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
