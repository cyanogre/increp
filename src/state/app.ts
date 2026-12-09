/**
 * Global app state: database handle, preferences, catalog info, equipment
 * profiles, favorites and exclusions. Screens read data through repositories
 * and re-query when `revision` changes (bumped after every mutation).
 */
import { create } from 'zustand';
import type { Db } from '@/data/db';
import { DEFAULT_PREFERENCES, savePreferences, type Preferences } from '@/data/repos/preferences';
import { listProfiles, type EquipmentProfile } from '@/data/repos/equipment';
import { listExclusions, listFavorites } from '@/data/repos/exercises';
import { lbToKg } from '@/domain/units';

export type BootStatus = 'booting' | 'importing' | 'ready' | 'error';

interface AppState {
  status: BootStatus;
  error: string | null;
  db: Db | null;
  prefs: Preferences;
  catalogVersion: string | null;
  catalogCount: number;
  profiles: EquipmentProfile[];
  favorites: Set<string>;
  exclusions: Set<string>;
  revision: number;
  setBoot(patch: Partial<Pick<AppState, 'status' | 'error' | 'db' | 'prefs' | 'catalogVersion' | 'catalogCount'>>): void;
  setPrefs(patch: Partial<Preferences>): Promise<void>;
  refreshProfiles(): Promise<void>;
  refreshLists(): Promise<void>;
  /** Signal that persisted data changed; screens depending on it reload. */
  touch(): void;
}

export const useApp = create<AppState>((set, get) => ({
  status: 'booting',
  error: null,
  db: null,
  prefs: DEFAULT_PREFERENCES,
  catalogVersion: null,
  catalogCount: 0,
  profiles: [],
  favorites: new Set(),
  exclusions: new Set(),
  revision: 0,
  setBoot: (patch) => set(patch),
  setPrefs: async (patch) => {
    const db = get().db;
    const prev = get().prefs;
    set({ prefs: { ...prev, ...patch } });
    if (!db) return;
    try {
      await savePreferences(db, patch);
    } catch (e) {
      set({ prefs: prev });
      throw e;
    }
  },
  refreshProfiles: async () => {
    const db = get().db;
    if (!db) return;
    set({ profiles: await listProfiles(db) });
  },
  refreshLists: async () => {
    const db = get().db;
    if (!db) return;
    const [fav, exc] = await Promise.all([listFavorites(db), listExclusions(db)]);
    set({ favorites: new Set(fav), exclusions: new Set(exc) });
  },
  touch: () => set((s) => ({ revision: s.revision + 1 })),
}));

/** Database accessor for event handlers (throws before boot completes). */
export function getDb(): Db {
  const db = useApp.getState().db;
  if (!db) throw new Error('database_not_ready');
  return db;
}

export function useActiveProfile(): EquipmentProfile | null {
  return useApp((s) => s.profiles.find((p) => p.isActive) ?? s.profiles[0] ?? null);
}

/** Smallest load jump in kg (the preference is stored in the display unit). */
export function loadStepKg(prefs: Preferences = useApp.getState().prefs): number {
  return prefs.units === 'lb' ? lbToKg(prefs.loadStep) : prefs.loadStep;
}
