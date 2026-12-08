import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { describeTc, liveRemaining, newGame, reducer, type GameState, type Side, type TimeControl } from './clock';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PauseIcon, PlayIcon, ResetIcon, SettingsIcon, SoundOffIcon, SoundOnIcon } from './components/Icons';
import { PlayerPanel } from './components/PlayerPanel';
import { Settings } from './components/Settings';
import { UpdatePrompt } from './components/UpdatePrompt';
import { sounds, unlockAudio, vibrate } from './feedback';
import { DEFAULT_OPTIONS, type Options } from './options';
import { DEFAULT_TC } from './presets';
import { loadRaw, save, usePersisted } from './storage';
import { useWakeLock } from './useWakeLock';

function restoreGame(): GameState {
  const saved = loadRaw<GameState>('game');
  if (saved && saved.tc && Array.isArray(saved.remaining) && Array.isArray(saved.moves)) return saved;
  return newGame(loadRaw<TimeControl>('tc') ?? DEFAULT_TC);
}

/** Orario corrente aggiornato a ogni frame mentre `running` è true */
function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = () => {
      setNow(Date.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // rAF si ferma con l'app in background: al ritorno aggiorniamo subito
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [running]);
  return now;
}

export default function App() {
  const [options, setOptions] = usePersisted<Options>('options', DEFAULT_OPTIONS);
  const [customPresets, setCustomPresets] = usePersisted<TimeControl[]>('presets', []);
  const [state, dispatch] = useReducer(reducer, undefined, restoreGame);
  const [showSettings, setShowSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const running = state.status === 'running';
  const now = useNow(running);
  const inProgress = state.status !== 'idle';

  useWakeLock(state.status === 'running' || state.status === 'paused');

  // Salvataggio della partita (anche se l'app viene chiusa o ricaricata)
  useEffect(() => save('game', state), [state]);
  useEffect(() => save('tc', state.tc), [state.tc]);

  // Feedback via ref per non ricreare i callback
  const optRef = useRef(options);
  useEffect(() => {
    optRef.current = options;
  }, [options]);
  const fx = useCallback((kind: keyof typeof sounds, pattern?: number | number[]) => {
    if (optRef.current.sound) sounds[kind]();
    if (optRef.current.vibrate && pattern) vibrate(pattern);
  }, []);

  // Controllo bandierina e avviso tempo basso
  const lastLive = useRef<number | null>(null);
  useEffect(() => {
    if (!running || state.active === null) {
      lastLive.current = null;
      return;
    }
    const live = liveRemaining(state, state.active, now);
    if (live <= 0) {
      dispatch({ type: 'tick', now });
      return;
    }
    const thr = options.lowTimeSec * 1000;
    const prev = lastLive.current;
    if (thr > 0 && prev !== null && prev > thr && live <= thr) fx('warning', [80, 60, 80]);
    // "tic" negli ultimi 5 secondi
    if (prev !== null && live < 5000 && Math.ceil(prev / 1000) !== Math.ceil(live / 1000)) fx('tick');
    lastLive.current = live;
  }, [now, running, state, options.lowTimeSec, fx]);

  useEffect(() => {
    if (state.status === 'flagged') fx('flag', [400, 150, 400, 150, 400]);
  }, [state.status, fx]);

  const press = useCallback(
    (side: Side) => {
      unlockAudio();
      if (state.status === 'idle' || (state.status === 'running' && state.active === side)) {
        fx('click', 25);
        lastLive.current = null;
      }
      dispatch({ type: 'press', side, now: Date.now() });
    },
    [state.status, state.active, fx],
  );

  const togglePause = useCallback(() => {
    unlockAudio();
    const t = Date.now();
    if (state.status === 'running') dispatch({ type: 'pause', now: t });
    else if (state.status === 'paused') dispatch({ type: 'resume', now: t });
    else if (state.status === 'idle') press(1); // avvia il tempo del Bianco
  }, [state.status, press]);

  const applyTc = (tc: TimeControl) => {
    dispatch({ type: 'reset', tc });
    setShowSettings(false);
  };

  const openSettings = () => {
    if (state.status === 'running') dispatch({ type: 'pause', now: Date.now() });
    setShowSettings(true);
  };

  const askReset = () => {
    if (state.status === 'running') dispatch({ type: 'pause', now: Date.now() });
    if (inProgress) setConfirmReset(true);
    else dispatch({ type: 'reset', tc: state.tc });
  };

  // Tastiera (utile su tablet/PC)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showSettings || confirmReset) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (state.status === 'idle') press(1);
        else if (state.active !== null) press(state.active);
      } else if (e.key === 'p' || e.key === 'P') {
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSettings, confirmReset, state.status, state.active, press, togglePause]);

  const bottom = options.bottomColor;
  const top: Side = bottom === 0 ? 1 : 0;
  const adjust = (side: Side, deltaMs: number) => dispatch({ type: 'adjust', side, deltaMs, now: Date.now() });

  const panel = (side: Side, position: 'top' | 'bottom') => (
    <PlayerPanel
      side={side}
      state={state}
      now={now}
      options={options}
      rotated={position === 'top' && options.rotateTop}
      position={position}
      onPress={press}
      onAdjust={adjust}
    />
  );

  return (
    <main className="clock">
      {panel(top, 'top')}

      <nav className="controls" aria-label="Controlli">
        <button type="button" className="icon-btn" onClick={openSettings} aria-label="Impostazioni">
          <SettingsIcon />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={askReset}
          aria-label="Azzera"
          disabled={!inProgress && state.remaining[0] === state.tc.baseMs[0] && state.remaining[1] === state.tc.baseMs[1]}
        >
          <ResetIcon />
        </button>
        <button
          type="button"
          className="icon-btn play"
          onClick={togglePause}
          aria-label={running ? 'Pausa' : 'Avvia'}
          disabled={state.status === 'flagged'}
        >
          {running ? <PauseIcon /> : <PlayIcon />}
        </button>
        <span className="tc-label" title={describeTc(state.tc)}>
          {describeTc(state.tc, false)}
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setOptions({ ...options, sound: !options.sound })}
          aria-label={options.sound ? 'Disattiva suoni' : 'Attiva suoni'}
        >
          {options.sound ? <SoundOnIcon /> : <SoundOffIcon />}
        </button>
      </nav>

      {panel(bottom, 'bottom')}

      {showSettings && (
        <Settings
          current={state.tc}
          options={options}
          setOptions={setOptions}
          customPresets={customPresets}
          setCustomPresets={setCustomPresets}
          gameInProgress={inProgress}
          onApply={applyTc}
          onClose={() => setShowSettings(false)}
        />
      )}

      <UpdatePrompt hidden={running || showSettings || confirmReset} />

      {confirmReset && (
        <ConfirmDialog
          message="Azzerare l'orologio? La partita in corso andrà persa."
          confirmLabel="Azzera"
          onConfirm={() => {
            dispatch({ type: 'reset', tc: state.tc });
            setConfirmReset(false);
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </main>
  );
}
