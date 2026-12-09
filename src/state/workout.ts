/**
 * Active workout. Every action goes through the pure reducer and the whole
 * session is persisted right after (autosave), so a crash or a killed app
 * resumes exactly where it was. Undo keeps previous states in memory.
 */
import { create } from 'zustand';
import { saveSession } from '@/data/repos/sessions';
import { newId } from '@/domain/ids';
import { createSession, reduceWorkout, type CreateSessionInput, type WorkoutAction } from '@/domain/workout';
import type { WorkoutSession } from '@/domain/types';
import { consumeTemporaryAdjustments } from '@/data/repos/recommendations';
import { getDb, loadStepKg, useApp } from './app';

const UNDO_LIMIT = 40;
const NOT_UNDOABLE = new Set<WorkoutAction['type']>(['pause', 'resume', 'finish', 'abandon']);

interface WorkoutState {
  session: WorkoutSession | null;
  undoStack: WorkoutSession[];
  saving: boolean;
  lastSavedAt: number | null;
  saveError: string | null;
  start(input: CreateSessionInput & { temporaryIds?: string[] }): Promise<WorkoutSession>;
  restore(session: WorkoutSession): void;
  dispatch(action: WorkoutAction): WorkoutSession | null;
  undo(): boolean;
  clear(): void;
  flush(): Promise<void>;
}

// --- autosave queue: always persists the latest state, in order -----------
let pending: WorkoutSession | null = null;
let running: Promise<void> | null = null;

function persist(session: WorkoutSession) {
  pending = session;
  if (running) return;
  running = (async () => {
    useWorkout.setState({ saving: true });
    while (pending) {
      const s = pending;
      pending = null;
      try {
        await saveSession(getDb(), s);
        useWorkout.setState({ lastSavedAt: Date.now(), saveError: null });
      } catch (e) {
        useWorkout.setState({ saveError: e instanceof Error ? e.message : String(e) });
      }
    }
    useWorkout.setState({ saving: false });
    running = null;
  })();
}

const ctx = () => ({ now: Date.now(), newId, loadStep: loadStepKg(useApp.getState().prefs) });

export const useWorkout = create<WorkoutState>((set, get) => ({
  session: null,
  undoStack: [],
  saving: false,
  lastSavedAt: null,
  saveError: null,
  start: async (input) => {
    const session = createSession(input, ctx());
    set({ session, undoStack: [] });
    await saveSession(getDb(), session);
    if (input.temporaryIds?.length) await consumeTemporaryAdjustments(getDb(), input.temporaryIds);
    set({ lastSavedAt: Date.now() });
    return session;
  },
  restore: (session) => set({ session, undoStack: [] }),
  dispatch: (action) => {
    const prev = get().session;
    if (!prev) return null;
    const next = reduceWorkout(prev, action, ctx());
    if (next === prev) return prev;
    const undoStack = NOT_UNDOABLE.has(action.type) ? get().undoStack : [...get().undoStack, prev].slice(-UNDO_LIMIT);
    set({ session: next, undoStack });
    persist(next);
    return next;
  },
  undo: () => {
    const stack = get().undoStack;
    const prev = stack[stack.length - 1];
    const current = get().session;
    if (!prev || !current) return false;
    // Keep the clock state of the present (pauses are not undone).
    const restored: WorkoutSession = {
      ...prev,
      status: current.status,
      pausedAt: current.pausedAt,
      pausedTotalMs: current.pausedTotalMs,
      updatedAt: Date.now(),
    };
    set({ session: restored, undoStack: stack.slice(0, -1) });
    persist(restored);
    return true;
  },
  clear: () => set({ session: null, undoStack: [] }),
  flush: async () => {
    if (running) await running;
  },
}));
