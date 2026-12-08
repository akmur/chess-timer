import type { Mode, TimeControl } from './clock';

const min = (m: number) => m * 60_000;
const sec = (s: number) => s * 1000;

function p(id: string, name: string, baseMin: number, incSec = 0, mode: Mode = incSec ? 'fischer' : 'none'): TimeControl {
  return { id, name, baseMs: [min(baseMin), min(baseMin)], mode, incMs: sec(incSec), stage2: null };
}

export interface PresetGroup {
  title: string;
  items: TimeControl[];
}

export const PRESET_GROUPS: PresetGroup[] = [
  {
    title: 'Bullet',
    items: [p('b1', 'Bullet', 1), p('b11', 'Bullet', 1, 1), p('b21', 'Bullet', 2, 1)],
  },
  {
    title: 'Blitz',
    items: [p('z3', 'Blitz', 3), p('z32', 'Blitz', 3, 2), p('z5', 'Blitz', 5), p('z53', 'Blitz', 5, 3)],
  },
  {
    title: 'Rapid',
    items: [
      p('r10', 'Rapid', 10),
      p('r105', 'Rapid', 10, 5),
      p('r1510', 'Rapid', 15, 10),
      p('r2510', 'Rapid', 25, 10),
      p('c30', 'Rapid', 30),
      p('c3020', 'Rapid', 30, 20),
    ],
  },
  {
    title: 'Classica',
    items: [
      p('c6030', 'Classica', 60, 30),
      { ...p('fide', 'FIDE', 90, 30), stage2: { afterMove: 40, addMs: min(30) } },
    ],
  },
];

export const DEFAULT_TC = PRESET_GROUPS[1].items[1]; // 3+2
