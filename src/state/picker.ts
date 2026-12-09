/** Hand-off between a screen that needs exercises and the picker route. */
import { create } from 'zustand';

export interface PickRequest {
  multi: boolean;
  title?: string;
  /** Pre-filter by the primary muscles of an exercise (substitution). */
  similarTo?: string;
  onPick: (ids: string[]) => void;
}

export const usePicker = create<{ request: PickRequest | null; set(r: PickRequest | null): void }>((set) => ({
  request: null,
  set: (request) => set({ request }),
}));
