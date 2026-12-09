import { create } from 'zustand';
import type { SetConfiguration } from '@/domain/types';

/** In-memory clipboard for ladder configurations (builder copy/paste). */
interface ClipboardState {
  config: SetConfiguration | null;
  source: string | null;
  copy: (config: SetConfiguration, source: string) => void;
}

export const useConfigClipboard = create<ClipboardState>((set) => ({
  config: null,
  source: null,
  copy: (config, source) => set({ config: JSON.parse(JSON.stringify(config)) as SetConfiguration, source }),
}));
