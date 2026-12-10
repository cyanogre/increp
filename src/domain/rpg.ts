/**
 * "Tu camino": a small RPG layer on top of real training.
 *
 * Everything here is *derived* from completed sessions and stored records, so
 * nothing new is persisted, backups need no change and deleting a session
 * recalculates the character. Design rules (no manipulation):
 *  - XP only grows by training; nothing is ever lost for resting or skipping
 *    days, and there are no streaks to protect.
 *  - Consistency counts active weeks in total, not consecutive ones.
 *  - No currency, no shop, no timers, no notifications.
 */
import { addGroupSets, type MetaLookup } from './analysis';
import { dayKey, startOfWeek } from './stats';
import type { MuscleGroup } from './taxonomy';
import type { SessionExercise, WorkoutSession } from './types';

const performed = (s: { status: string }) => s.status === 'done' || s.status === 'partial';

// ---------------------------------------------------------------------------
// XP
// ---------------------------------------------------------------------------

export const XP = {
  session: 40,
  setDone: 8,
  setPartial: 4,
  /** Every work set of a ladder done as planned (two or more sets). */
  ladder: 12,
  /** Every work set of a whole circuit done as planned. */
  circuit: 20,
  record: 30,
} as const;

export interface XpGain {
  total: number;
  sets: number;
  ladders: number;
  circuits: number;
  records: number;
}

function workSets(e: SessionExercise) {
  return e.sets.filter((s) => s.kind === 'work');
}

function ladderComplete(e: SessionExercise): boolean {
  const w = workSets(e);
  return w.length >= 2 && w.every((s) => s.status === 'done');
}

/** XP earned by one completed session. `records` = celebrated improvements. */
export function sessionXp(s: Pick<WorkoutSession, 'exercises'>, records = 0): XpGain {
  let setXp = 0;
  let ladders = 0;
  const circuits = new Map<string, boolean>();
  for (const e of s.exercises) {
    for (const st of workSets(e)) setXp += st.status === 'done' ? XP.setDone : st.status === 'partial' ? XP.setPartial : 0;
    if (ladderComplete(e)) ladders++;
    if (e.circuit) circuits.set(e.circuit, (circuits.get(e.circuit) ?? true) && workSets(e).length > 0 && workSets(e).every((x) => x.status === 'done'));
  }
  const circuitCount = [...circuits.values()].filter(Boolean).length;
  const gain = {
    sets: setXp,
    ladders: ladders * XP.ladder,
    circuits: circuitCount * XP.circuit,
    records: Math.max(0, records) * XP.record,
  };
  return { ...gain, total: XP.session + gain.sets + gain.ladders + gain.circuits + gain.records };
}

// ---------------------------------------------------------------------------
// Levels and belts (kyū → dan)
// ---------------------------------------------------------------------------

/** XP needed to go from `level` to `level + 1`. */
export const xpToNext = (level: number) => 150 + 50 * (Math.max(1, level) - 1);

/** Total XP at which `level` starts. */
export function levelStartXp(level: number): number {
  const n = Math.max(1, Math.floor(level)) - 1;
  return 150 * n + 25 * n * (n - 1);
}

export type Belt = 'white' | 'yellow' | 'orange' | 'green' | 'blue' | 'purple' | 'brown' | 'black';
const KYU_BELTS: Belt[] = ['white', 'white', 'yellow', 'yellow', 'orange', 'green', 'blue', 'purple', 'brown', 'brown'];

export interface LevelInfo {
  level: number;
  /** XP inside the current level and XP the level needs. */
  into: number;
  span: number;
  ratio: number;
  belt: Belt;
  /** 10 … 1 for kyū ranks, then 1, 2… for dan ranks. */
  rank: { kind: 'kyu' | 'dan'; n: number };
}

export function levelFor(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (levelStartXp(level + 1) <= xp) level++;
  const into = xp - levelStartXp(level);
  const span = xpToNext(level);
  const rank = level <= 10 ? { kind: 'kyu' as const, n: 11 - level } : { kind: 'dan' as const, n: level - 10 };
  return { level, into, span, ratio: into / span, belt: level <= 10 ? KYU_BELTS[level - 1] : 'black', rank };
}

// ---------------------------------------------------------------------------
// Attributes
// ---------------------------------------------------------------------------

export type Attribute = 'push' | 'pull' | 'arms' | 'legs' | 'core' | 'constancy';
export const ATTRIBUTES: Attribute[] = ['push', 'pull', 'legs', 'core', 'arms', 'constancy'];

const GROUP_ATTRIBUTE: Record<MuscleGroup, Exclude<Attribute, 'constancy'>> = {
  chest: 'push',
  shoulders: 'push',
  back: 'pull',
  arms: 'arms',
  forearms: 'arms',
  core: 'core',
  glutes: 'legs',
  legs: 'legs',
  calves: 'legs',
};

/** Attribute level from its points: 1 at 0, then slower and slower. */
export const attributeLevel = (points: number) => Math.floor(Math.sqrt(Math.max(0, points) / 3)) + 1;
/** Points where an attribute level starts (inverse of attributeLevel). */
export const attributeStart = (level: number) => 3 * (Math.max(1, level) - 1) ** 2;

export interface AttributeInfo {
  key: Attribute;
  points: number;
  level: number;
  /** Progress to the next attribute level, 0…1. */
  ratio: number;
}

// ---------------------------------------------------------------------------
// Stamps (hanko)
// ---------------------------------------------------------------------------

export type StampId =
  | 'first_session'
  | 'sessions_10'
  | 'sessions_50'
  | 'sessions_100'
  | 'first_ladder'
  | 'ladders_25'
  | 'first_circuit'
  | 'first_record'
  | 'records_10'
  | 'reps_1000'
  | 'reps_10000'
  | 'weeks_4'
  | 'weeks_12'
  | 'first_dan';

export const STAMPS: StampId[] = [
  'first_session',
  'first_ladder',
  'first_circuit',
  'first_record',
  'sessions_10',
  'weeks_4',
  'reps_1000',
  'ladders_25',
  'records_10',
  'sessions_50',
  'weeks_12',
  'reps_10000',
  'first_dan',
  'sessions_100',
];

export interface Character {
  xp: number;
  level: LevelInfo;
  attributes: AttributeInfo[];
  /** Earned stamps with the time of the session that earned them. */
  stamps: Partial<Record<StampId, number>>;
  totals: { sessions: number; reps: number; ladders: number; circuits: number; records: number; weeks: number };
}

/**
 * Build the character from completed sessions (any order). `recordsOf` gives
 * the number of celebrated record improvements of a session.
 */
export function buildCharacter(
  sessions: WorkoutSession[],
  lookup: MetaLookup,
  recordsOf: (sessionId: string) => number = () => 0,
): Character {
  const done = sessions.filter((s) => s.status === 'completed').sort((a, b) => a.startedAt - b.startedAt);
  const points: Record<string, number> = {};
  const weeks = new Set<number>();
  const stamps: Partial<Record<StampId, number>> = {};
  const t = { sessions: 0, reps: 0, ladders: 0, circuits: 0, records: 0, weeks: 0 };
  let xp = 0;
  const earn = (id: StampId, ok: boolean, at: number) => {
    if (ok && stamps[id] == null) stamps[id] = at;
  };
  for (const s of done) {
    const at = s.endedAt ?? s.startedAt;
    const records = recordsOf(s.id);
    const gain = sessionXp(s, records);
    xp += gain.total;
    t.sessions++;
    t.records += records;
    t.ladders += gain.ladders / XP.ladder;
    t.circuits += gain.circuits / XP.circuit;
    weeks.add(startOfWeek(s.startedAt));
    t.weeks = weeks.size;
    for (const e of s.exercises) {
      const sets = workSets(e).filter(performed);
      for (const st of sets) t.reps += st.actual.reps ?? 0;
      const groups: Record<string, number> = {};
      addGroupSets(groups, lookup(e.exerciseId), sets.length);
      for (const [g, v] of Object.entries(groups)) {
        const a = GROUP_ATTRIBUTE[g as MuscleGroup];
        if (a) points[a] = (points[a] ?? 0) + v;
      }
    }
    earn('first_session', t.sessions >= 1, at);
    earn('sessions_10', t.sessions >= 10, at);
    earn('sessions_50', t.sessions >= 50, at);
    earn('sessions_100', t.sessions >= 100, at);
    earn('first_ladder', t.ladders >= 1, at);
    earn('ladders_25', t.ladders >= 25, at);
    earn('first_circuit', t.circuits >= 1, at);
    earn('first_record', t.records >= 1, at);
    earn('records_10', t.records >= 10, at);
    earn('reps_1000', t.reps >= 1000, at);
    earn('reps_10000', t.reps >= 10000, at);
    earn('weeks_4', t.weeks >= 4, at);
    earn('weeks_12', t.weeks >= 12, at);
    earn('first_dan', levelFor(xp).level >= 11, at);
  }
  // Constancy: four points per active week, so it grows at a similar pace.
  points.constancy = weeks.size * 4;
  const attributes = ATTRIBUTES.map((key): AttributeInfo => {
    const p = Math.round((points[key] ?? 0) * 10) / 10;
    const level = attributeLevel(p);
    const from = attributeStart(level);
    return { key, points: p, level, ratio: (p - from) / (attributeStart(level + 1) - from) };
  });
  return { xp, level: levelFor(xp), attributes, stamps, totals: t };
}

/** What changed between two characters (for the session summary). */
export function characterDelta(before: Character, after: Character) {
  return {
    xp: after.xp - before.xp,
    levelUp: after.level.level > before.level.level,
    beltUp: after.level.belt !== before.level.belt,
    stamps: STAMPS.filter((id) => after.stamps[id] != null && before.stamps[id] == null),
    attributes: after.attributes.filter((a, i) => a.level > (before.attributes[i]?.level ?? 1)).map((a) => a.key),
  };
}

// ---------------------------------------------------------------------------
// Stamp card (calendar)
// ---------------------------------------------------------------------------

export type DayStamp = 'check' | 'loop' | 'star';
const STAMP_RANK: Record<DayStamp, number> = { check: 0, loop: 1, star: 2 };

/**
 * One stamp per trained day: a star when a record was set, a loop when a whole
 * circuit was completed, otherwise a tick.
 */
export function dayStamps(sessions: WorkoutSession[], recordsOf: (sessionId: string) => number = () => 0): Map<string, DayStamp> {
  const out = new Map<string, DayStamp>();
  for (const s of sessions) {
    if (s.status !== 'completed') continue;
    const stamp: DayStamp = recordsOf(s.id) > 0 ? 'star' : sessionXp(s).circuits > 0 ? 'loop' : 'check';
    const k = dayKey(s.startedAt);
    const prev = out.get(k);
    if (!prev || STAMP_RANK[stamp] > STAMP_RANK[prev]) out.set(k, stamp);
  }
  return out;
}
