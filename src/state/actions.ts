/**
 * High-level actions used by screens: starting sessions, reloading the
 * library after edits. They combine stores, repositories and services.
 */
import i18n from '@/i18n';
import { getProgram } from '@/data/repos/programs';
import type { Program, SetConfiguration, WorkoutSession } from '@/domain/types';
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

// ---------------------------------------------------------------------------
// Finishing a workout
// ---------------------------------------------------------------------------

/** Finish the open session: persist, records, recommendations, program advance. */
export async function finishWorkout(): Promise<boolean> {
  const { closeSession } = await import('@/services/training');
  const { cancelRestNotification } = await import('@/services/feedback');
  const { useSummary } = await import('./summary');
  const w = useWorkout.getState();
  const finished = w.dispatch({ type: 'finish' });
  if (!finished || finished.status !== 'completed') return false;
  await w.flush();
  const prefs = useApp.getState().prefs;
  const result = await closeSession(getDb(), finished, {
    progressionEnabled: prefs.progressionEnabled,
    loadStepKg: loadStepKg(prefs),
    maxLastSetReps: prefs.maxLastSetReps,
  });
  await cancelRestNotification();
  useSummary.getState().set(finished, result);
  useWorkout.getState().clear();
  useApp.getState().touch();
  return true;
}

/** Discard the open session. It is kept as "abandoned" (never counted). */
export async function abandonWorkout(): Promise<void> {
  const { closeSession } = await import('@/services/training');
  const { cancelRestNotification } = await import('@/services/feedback');
  const w = useWorkout.getState();
  const s = w.dispatch({ type: 'abandon' });
  await w.flush();
  if (s) {
    const prefs = useApp.getState().prefs;
    await closeSession(getDb(), s, { progressionEnabled: false, loadStepKg: loadStepKg(prefs), maxLastSetReps: prefs.maxLastSetReps });
  }
  await cancelRestNotification();
  useWorkout.getState().clear();
  useApp.getState().touch();
}

// ---------------------------------------------------------------------------
// Progression recommendations
// ---------------------------------------------------------------------------

/** Accept, reject or modify a recommendation. Nothing changes without this call. */
export async function resolveRecommendationById(
  id: string,
  decision: 'accepted' | 'rejected' | 'modified',
  changes?: Partial<SetConfiguration>,
): Promise<void> {
  const { resolveRecommendation } = await import('@/data/repos/recommendations');
  await resolveRecommendation(getDb(), id, decision, changes);
  useApp.getState().touch();
}

/** Save the optional session RPE asked on the summary screen. */
export async function saveSessionRpe(session: WorkoutSession, rpe: number | null): Promise<void> {
  const { saveSession } = await import('@/data/repos/sessions');
  await saveSession(getDb(), { ...session, sessionRpe: rpe, updatedAt: Date.now() });
  useApp.getState().touch();
}

// ---------------------------------------------------------------------------
// Saved sessions (history)
// ---------------------------------------------------------------------------

/** Persist an edited completed session and recompute affected records. */
export async function updateSavedSession(session: WorkoutSession, affectedExerciseIds: string[]): Promise<void> {
  const { saveSession } = await import('@/data/repos/sessions');
  const { rebuildRecords } = await import('@/data/repos/records');
  const db = getDb();
  await saveSession(db, { ...session, updatedAt: Date.now() });
  if (affectedExerciseIds.length) await rebuildRecords(db, [...new Set(affectedExerciseIds)]);
  useApp.getState().touch();
}

/** Delete a session from history and recompute the records it touched. */
export async function deleteSavedSession(id: string): Promise<void> {
  const { deleteSession } = await import('@/data/repos/sessions');
  const { rebuildRecords } = await import('@/data/repos/records');
  const db = getDb();
  const exerciseIds = await deleteSession(db, id);
  await rebuildRecords(db, exerciseIds);
  useApp.getState().touch();
}

// ---------------------------------------------------------------------------
// Adapting a program to the user (always proposed first, applied on accept)
// ---------------------------------------------------------------------------

export interface ProposedSwap {
  programExerciseId: string;
  fromId: string;
  toId: string | null;
  fromName: string;
  toName: string | null;
}

/** Replacements for the exercises the active equipment profile cannot cover. */
export async function proposeEquipmentSwaps(programId: string): Promise<ProposedSwap[]> {
  const { planEquipmentSwaps } = await import('@/domain/libraryFilter');
  const p = await getProgram(getDb(), programId);
  if (!p) return [];
  const { profiles, favorites, exclusions } = useApp.getState();
  const profile = profiles.find((x) => x.isActive) ?? profiles[0];
  if (!profile) return [];
  const { byId, exercises } = useLibrary.getState();
  const swaps = planEquipmentSwaps(p.days, byId, exercises, { favorites, exclusions, available: new Set(profile.equipment) });
  return swaps.map((s) => ({
    programExerciseId: p.days[s.day].exercises[s.slot].id,
    fromId: s.fromId,
    toId: s.toId,
    fromName: nameOf(s.fromId),
    toName: s.toId ? nameOf(s.toId) : null,
  }));
}

export async function applyEquipmentSwaps(programId: string, swaps: ProposedSwap[]): Promise<number> {
  const { replaceProgramExercises } = await import('@/data/repos/programs');
  const n = await replaceProgramExercises(
    getDb(),
    programId,
    swaps.filter((s) => s.toId).map((s) => ({ programExerciseId: s.programExerciseId, exerciseId: s.toId! })),
  );
  useApp.getState().touch();
  return n;
}

/** Program exercises whose primary muscles belong to the chosen focus areas. */
export async function focusExercises(programId: string, focus: readonly string[]): Promise<{ id: string; config: SetConfiguration }[]> {
  if (focus.length === 0) return [];
  const { muscleGroupOf } = await import('@/domain/taxonomy');
  const p = await getProgram(getDb(), programId);
  if (!p) return [];
  const byId = useLibrary.getState().byId;
  return p.days.flatMap((d) =>
    d.exercises
      .filter((x) => (byId.get(x.exerciseId)?.primaryMuscles ?? []).some((m) => focus.includes(muscleGroupOf(m) ?? '')))
      .filter((x) => x.config.setCount < 8)
      .map((x) => ({ id: x.id, config: x.config })),
  );
}

/** Add one set to each given program exercise (accepted by the user). */
export async function addFocusSets(items: { id: string; config: SetConfiguration }[]): Promise<void> {
  const { updateProgramExerciseConfig } = await import('@/data/repos/programs');
  for (const it of items) await updateProgramExerciseConfig(getDb(), it.id, { ...it.config, setCount: it.config.setCount + 1 });
  useApp.getState().touch();
}
