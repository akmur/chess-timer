import type { Side } from './clock';

export interface Options {
  sound: boolean;
  vibrate: boolean;
  /** soglia "tempo basso" in secondi (0 = disattivato) */
  lowTimeSec: number;
  showMoves: boolean;
  /** colore del giocatore in basso (o a destra in orizzontale) */
  bottomColor: Side;
  /** in verticale capovolge il display del giocatore in alto */
  rotateTop: boolean;
}

export const DEFAULT_OPTIONS: Options = {
  sound: true,
  vibrate: true,
  lowTimeSec: 10,
  showMoves: true,
  bottomColor: 0,
  rotateTop: true,
};
