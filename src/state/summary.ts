import { create } from 'zustand';
import type { WorkoutSession } from '@/domain/types';
import type { FinishResult } from '@/services/training';

/** Result of the last finished session, shown by the summary screen. */
interface SummaryState {
  session: WorkoutSession | null;
  result: FinishResult | null;
  set: (session: WorkoutSession | null, result: FinishResult | null) => void;
}

export const useSummary = create<SummaryState>((set) => ({
  session: null,
  result: null,
  set: (session, result) => set({ session, result }),
}));
