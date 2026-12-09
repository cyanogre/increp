import type { SetConfiguration, WeekModifier } from '@/domain/types';

type P = Partial<SetConfiguration>;

/** Ladder presets. Loads are left to the user (decided at the first session). */
export const L = {
  /** Strength: short ascending ladder at the same load, long rests. */
  strength: (startReps = 2, sets = 4, warmups = true): P => ({
    startReps,
    repIncrement: 1,
    setCount: sets,
    restSeconds: 180,
    targetRir: 2,
    warmups: warmups ? [{ reps: 6, loadPercent: 50 }, { reps: 3, loadPercent: 75 }] : [],
  }),
  /** Hypertrophy, compound lifts: 6-7-8-9. */
  hyperCompound: (warmup = false): P => ({
    startReps: 6,
    repIncrement: 1,
    setCount: 4,
    restSeconds: 120,
    targetRir: 2,
    warmups: warmup ? [{ reps: 8, loadPercent: 55 }] : [],
  }),
  /** Hypertrophy, secondary compounds: 8-9-10. */
  hyperSecondary: (): P => ({ startReps: 8, repIncrement: 1, setCount: 3, restSeconds: 90, targetRir: 2 }),
  /** Hypertrophy, isolation: 8-10-12. */
  hyperIso: (): P => ({ startReps: 8, repIncrement: 2, setCount: 3, restSeconds: 60, targetRir: 1 }),
  /** Beginner: 6-7-8 with generous reserve. */
  beginner: (startReps = 6): P => ({ startReps, repIncrement: 1, setCount: 3, restSeconds: 90, targetRir: 3 }),
  /** Muscular endurance: 10-12-14-16, short rests. */
  endurance: (startReps = 10, inc = 2, sets = 4): P => ({ startReps, repIncrement: inc, setCount: sets, restSeconds: 40, targetRir: 2 }),
  /** Calisthenics skill ladder: 2-3-4-5-6. */
  cali: (startReps = 2, sets = 5, rest = 90): P => ({ startReps, repIncrement: 1, setCount: sets, restSeconds: rest, targetRir: 1 }),
  /** Bodyweight / light work with bigger jumps. */
  bw: (startReps = 8, inc = 2, sets = 3, rest = 60): P => ({ startReps, repIncrement: inc, setCount: sets, restSeconds: rest, targetRir: 2 }),
  /** Time-based hold (seconds). */
  hold: (start = 20, inc = 10, sets = 3, rest = 45): P => ({ tracking: 'time', startReps: start, repIncrement: inc, setCount: sets, restSeconds: rest, targetRir: null }),
  calves: (): P => ({ startReps: 10, repIncrement: 2, setCount: 3, restSeconds: 60, targetRir: 1 }),
};

const mod = (kind: WeekModifier['kind'], p: Partial<Omit<WeekModifier, 'kind'>> = {}): WeekModifier => ({
  kind,
  repsDelta: 0,
  setsDelta: 0,
  loadPercent: 100,
  rirDelta: 0,
  ...p,
});

export const W = {
  base: () => mod('base'),
  /** Closer to failure, same structure. */
  build: () => mod('build', { rirDelta: -1 }),
  /** One more rep at the bottom of every ladder. */
  buildReps: () => mod('build', { repsDelta: 1 }),
  /** Heavier, shorter ladders. */
  peak: () => mod('peak', { repsDelta: -1, loadPercent: 105, rirDelta: -1 }),
  deload: () => mod('deload', { setsDelta: -1, loadPercent: 90, rirDelta: 1 }),
};

export function plan(...parts: [number, () => WeekModifier][]): WeekModifier[] {
  return parts.flatMap(([n, f]) => Array.from({ length: n }, f));
}

export function ex(exercise: string, config: Partial<SetConfiguration>, notes?: { es: string; en: string }) {
  return notes ? { exercise, config, notes } : { exercise, config };
}

export const loc = (es: string, en: string) => ({ es, en });
