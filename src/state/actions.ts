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

// ---------------------------------------------------------------------------
// Programs
// ---------------------------------------------------------------------------

/** Create an independent user program from an official template. */
export async function createProgramFromTemplate(templateId: string): Promise<{ id: string; missing: string[] }> {
  const { getTemplate, templateToProgramInput } = await import('@/content/programs');
  const { saveProgram } = await import('@/data/repos/programs');
  const tpl = getTemplate(templateId);
  if (!tpl) throw new Error('template_not_found');
  const byId = useLibrary.getState().byId;
  const { input, missing } = templateToProgramInput(tpl, i18n.language, (id) => byId.has(id));
  const id = await saveProgram(getDb(), input);
  useApp.getState().touch();
  return { id, missing };
}

export async function changeProgramStatus(id: string, status: Program['status']) {
  const { setProgramStatus } = await import('@/data/repos/programs');
  await setProgramStatus(getDb(), id, status);
  useApp.getState().touch();
}

function fileSlug(name: string) {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'program'
  );
}

export async function exportProgram(program: Program) {
  const { programToFile } = await import('@/data/repos/programs');
  const { exportTextFile, timestampForFile } = await import('@/services/files');
  const content = JSON.stringify(programToFile(program), null, 2);
  await exportTextFile(`increp-${fileSlug(program.name)}-${timestampForFile()}.json`, content, 'application/json');
}

/** Pick a program file and import it. Returns null when the user cancels. */
export async function importProgramFromFile(): Promise<{ id: string; missingExercises: string[] } | null> {
  const { importProgramFile } = await import('@/data/repos/programs');
  const { pickTextFile } = await import('@/services/files');
  const text = await pickTextFile(['application/json', 'text/plain', '*/*']);
  if (text == null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('invalid_program_file');
  }
  const res = await importProgramFile(getDb(), raw);
  useApp.getState().touch();
  return res;
}
