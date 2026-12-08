// Logica pura dell'orologio da scacchi (nessuna dipendenza da React).

/** 0 = Bianco, 1 = Nero */
export type Side = 0 | 1;

/**
 * Modalità di controllo del tempo:
 * - none: "sudden death", nessun bonus
 * - fischer: incremento fisso aggiunto dopo ogni mossa
 * - bronstein: dopo ogni mossa si recupera il tempo usato, fino al massimo del bonus
 * - delay: ritardo semplice (US delay) – il tempo non scende per i primi N secondi della mossa
 */
export type Mode = 'none' | 'fischer' | 'bronstein' | 'delay';

export interface Stage2 {
  /** dopo quante mosse del giocatore viene aggiunto il tempo */
  afterMove: number;
  addMs: number;
}

export interface TimeControl {
  id: string;
  name: string;
  /** tempo base [Bianco, Nero] */
  baseMs: [number, number];
  mode: Mode;
  /** incremento / bonus / ritardo in ms */
  incMs: number;
  stage2: Stage2 | null;
}

export type Status = 'idle' | 'running' | 'paused' | 'flagged';

export interface GameState {
  tc: TimeControl;
  /** tempo residuo all'inizio del turno corrente (per l'attivo) o congelato (per l'altro) */
  remaining: [number, number];
  moves: [number, number];
  active: Side | null;
  status: Status;
  /** Date.now() quando è iniziato il segmento di corsa attuale */
  segmentStart: number | null;
  /** tempo già trascorso nel turno corrente prima dell'ultima pausa */
  elapsedBefore: number;
  flagged: Side | null;
}

export type Action =
  | { type: 'press'; side: Side; now: number }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | { type: 'tick'; now: number }
  | { type: 'adjust'; side: Side; deltaMs: number; now: number }
  | { type: 'reset'; tc: TimeControl };

export function newGame(tc: TimeControl): GameState {
  return {
    tc,
    remaining: [tc.baseMs[0], tc.baseMs[1]],
    moves: [0, 0],
    active: null,
    status: 'idle',
    segmentStart: null,
    elapsedBefore: 0,
    flagged: null,
  };
}

/** Tempo trascorso nel turno corrente */
export function turnElapsed(s: GameState, now: number): number {
  if (s.status === 'running' && s.segmentStart !== null) {
    return s.elapsedBefore + Math.max(0, now - s.segmentStart);
  }
  return s.elapsedBefore;
}

/** Tempo residuo "live" di un giocatore */
export function liveRemaining(s: GameState, side: Side, now: number): number {
  if (s.active !== side || s.status === 'flagged') return s.remaining[side];
  const e = turnElapsed(s, now);
  const used = s.tc.mode === 'delay' ? Math.max(0, e - s.tc.incMs) : e;
  return Math.max(0, s.remaining[side] - used);
}

/** Ritardo residuo (solo modalità delay) */
export function delayLeft(s: GameState, now: number): number {
  if (s.tc.mode !== 'delay' || s.active === null) return 0;
  return Math.max(0, s.tc.incMs - turnElapsed(s, now));
}

const other = (side: Side): Side => (side === 0 ? 1 : 0);

export function reducer(s: GameState, a: Action): GameState {
  switch (a.type) {
    case 'reset':
      return newGame(a.tc);

    case 'press': {
      // Avvio: chi preme fa partire il tempo dell'avversario (come sull'orologio fisico)
      if (s.status === 'idle') {
        return { ...s, status: 'running', active: other(a.side), segmentStart: a.now, elapsedBefore: 0 };
      }
      if (s.status !== 'running' || s.active !== a.side) return s;

      const e = turnElapsed(s, a.now);
      let rem = liveRemaining(s, a.side, a.now);
      if (rem <= 0) return flag(s, a.side);

      const { mode, incMs, stage2 } = s.tc;
      if (mode === 'fischer') rem += incMs;
      else if (mode === 'bronstein') rem += Math.min(e, incMs);

      const moves: [number, number] = [s.moves[0], s.moves[1]];
      moves[a.side] += 1;
      if (stage2 && moves[a.side] === stage2.afterMove) rem += stage2.addMs;

      const remaining: [number, number] = [s.remaining[0], s.remaining[1]];
      remaining[a.side] = rem;
      return {
        ...s,
        remaining,
        moves,
        active: other(a.side),
        segmentStart: a.now,
        elapsedBefore: 0,
      };
    }

    case 'pause':
      if (s.status !== 'running') return s;
      return { ...s, status: 'paused', elapsedBefore: turnElapsed(s, a.now), segmentStart: null };

    case 'resume':
      if (s.status !== 'paused') return s;
      return { ...s, status: 'running', segmentStart: a.now };

    case 'tick':
      if (s.status === 'running' && s.active !== null && liveRemaining(s, s.active, a.now) <= 0) {
        return flag(s, s.active);
      }
      return s;

    case 'adjust': {
      if (s.status === 'running') return s;
      const live = liveRemaining(s, a.side, a.now);
      const delta = Math.max(-live, a.deltaMs);
      const remaining: [number, number] = [s.remaining[0], s.remaining[1]];
      remaining[a.side] += delta;
      const next = { ...s, remaining };
      // Se si aggiunge tempo a chi era in bandierina, la partita torna in pausa
      if (s.status === 'flagged' && s.flagged === a.side && delta > 0) {
        return { ...next, status: 'paused', flagged: null, active: a.side, elapsedBefore: 0, segmentStart: null };
      }
      return next;
    }
  }
}

function flag(s: GameState, side: Side): GameState {
  const remaining: [number, number] = [s.remaining[0], s.remaining[1]];
  remaining[side] = 0;
  return { ...s, remaining, status: 'flagged', flagged: side, segmentStart: null, elapsedBefore: 0 };
}

/** Formattazione: h:mm:ss, m:ss, oppure s.d sotto i 10 secondi */
export function formatTime(ms: number): string {
  if (ms <= 0) return '0.0';
  if (ms < 10_000) {
    const t = Math.floor(ms / 100);
    return `${Math.floor(t / 10)}.${t % 10}`;
  }
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Etichetta compatta del controllo di tempo, es. "5+3", "90+30 | +30'@40" */
export function describeTc(tc: TimeControl, withStage2 = true): string {
  const fmtBase = (ms: number) => {
    const s = Math.round(ms / 1000);
    if (s % 60 === 0) return `${s / 60}`;
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const base =
    tc.baseMs[0] === tc.baseMs[1] ? fmtBase(tc.baseMs[0]) : `${fmtBase(tc.baseMs[0])}/${fmtBase(tc.baseMs[1])}`;
  const inc = Math.round(tc.incMs / 1000);
  let out = base;
  if (tc.mode === 'fischer') out += `+${inc}`;
  else if (tc.mode === 'bronstein') out += ` B${inc}`;
  else if (tc.mode === 'delay') out += ` d${inc}`;
  if (tc.stage2 && withStage2) out += ` · +${Math.round(tc.stage2.addMs / 60000)}' alla ${tc.stage2.afterMove}ª`;
  return out;
}

export const MODE_LABEL: Record<Mode, string> = {
  none: 'Nessuno',
  fischer: 'Incremento',
  bronstein: 'Bronstein',
  delay: 'Ritardo',
};
