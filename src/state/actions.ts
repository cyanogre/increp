/**
 * High-level actions used by screens: starting sessions, reloading the
 * library after edits. They combine stores, repositories and services.
 */
import i18n from '@/i18n';
import { getProgram } from '@/data/repos/programs';
import type { Program } from '@/domain/types';
import { habitualConfig, planProgramDay, planSingleExercise } from '@/services/training';
import { getDb, loadStepKg, useApp } from './app';
import { exerciseName, useLibrary } from './library';
import { useWorkout } from './workout';

const nameOf = (id: string) => exerciseName(useLibrary.getState().byId.get(id), i18n.language, id);

export function hasOpenSession(): boolean {
  const s = useWorkout.getState().session;
  return !!s && (s.status === 'active' || s.status === 'paused');
}

export async function startProgramDay(program: Program, dayIndex?: number) {
  const plan = await planProgramDay(getDb(), program, nameOf, loadStepKg(), dayIndex);
  await useWorkout.getState().start(plan);
  useApp.getState().touch();
}

export async function startProgramById(programId: string, dayIndex?: number) {
  const p = await getProgram(getDb(), programId);
  if (!p) throw new Error('program_not_found');
  await startProgramDay(p, dayIndex);
}

export async function startFreeWorkout(exerciseIds: string[] = []) {
  const db = getDb();
  const prefs = useApp.getState().prefs;
  const items = [];
  for (const id of exerciseIds) {
    const ex = useLibrary.getState().byId.get(id);
    if (ex) items.push(await planSingleExercise(db, ex, nameOf(id), prefs));
  }
  await useWorkout.getState().start({ name: i18n.t('workout.freeName'), items });
  useApp.getState().touch();
}

/** Add exercises to the open session (after the current one). */
export async function addExercisesToSession(exerciseIds: string[]) {
  const db = getDb();
  const prefs = useApp.getState().prefs;
  for (const id of exerciseIds) {
    const ex = useLibrary.getState().byId.get(id);
    if (!ex) continue;
    const item = await planSingleExercise(db, ex, nameOf(id), prefs);
    const s = useWorkout.getState().session;
    useWorkout.getState().dispatch({ type: 'addExercise', item, afterIndex: s ? s.exercises.length - 1 : undefined });
  }
}

export async function reloadLibrary() {
  await useLibrary.getState().load(getDb(), i18n.language);
  await useApp.getState().refreshLists();
  useApp.getState().touch();
}

export { habitualConfig, nameOf };

/** Append an exercise (with its habitual configuration) to a program day. */
export async function addExerciseToProgramDay(programId: string, dayId: string, exerciseId: string) {
  const { saveProgram } = await import('@/data/repos/programs');
  const { newId } = await import('@/domain/ids');
  const db = getDb();
  const p = await getProgram(db, programId);
  const ex = useLibrary.getState().byId.get(exerciseId);
  if (!p || !ex) return;
  const config = await habitualConfig(db, ex, useApp.getState().prefs);
  const days = p.days.map((d) =>
    d.id === dayId ? { ...d, exercises: [...d.exercises, { id: newId(), exerciseId, position: d.exercises.length, config, notes: '' }] } : d,
  );
  await saveProgram(db, { ...p, days });
  useApp.getState().touch();
}
