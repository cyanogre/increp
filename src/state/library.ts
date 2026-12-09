/**
 * In-memory exercise library (catalog + custom), with a typo-tolerant search
 * index. ~700 exercises fit comfortably in memory and make filtering instant.
 */
import { create } from 'zustand';
import type { Db } from '@/data/db';
import { loadExercises } from '@/data/repos/exercises';
import type { ExerciseMeta, MetaLookup } from '@/domain/analysis';
import { buildSearchIndex, search, type SearchIndex } from '@/domain/search';
import type { Exercise, ExerciseText } from '@/domain/types';
import es from '@/i18n/es';
import en from '@/i18n/en';

interface LibraryState {
  loaded: boolean;
  exercises: Exercise[];
  byId: Map<string, Exercise>;
  index: SearchIndex;
  lang: string;
  load(db: Db, lang: string): Promise<void>;
  setLang(lang: string): void;
}

const EMPTY_TEXT: ExerciseText = { name: '', aliases: [], description: null, instructions: [], tips: [] };

/** Localized text with fallbacks: requested language → English → Spanish → any. */
export function exerciseText(ex: Exercise | undefined | null, lang: string): ExerciseText {
  if (!ex) return EMPTY_TEXT;
  return ex.texts[lang] ?? ex.texts.en ?? ex.texts.es ?? Object.values(ex.texts)[0] ?? EMPTY_TEXT;
}

export function exerciseName(ex: Exercise | undefined | null, lang: string, fallback = ''): string {
  return exerciseText(ex, lang).name || fallback;
}

function buildIndex(exercises: Exercise[], lang: string): SearchIndex {
  const dicts = [es.taxonomy, en.taxonomy];
  const muscleNames = (ids: string[]) => ids.flatMap((id) => dicts.map((d) => (d.muscles as Record<string, string>)[id] ?? id));
  const equipNames = (ids: string[]) => ids.flatMap((id) => dicts.map((d) => (d.equipment as Record<string, string>)[id] ?? id));
  return buildSearchIndex(
    exercises
      .filter((e) => !e.deprecated)
      .map((e) => {
        const own = exerciseText(e, lang);
        const others = Object.entries(e.texts)
          .filter(([l]) => l !== lang)
          .map(([, t]) => t?.name ?? '');
        return {
          id: e.id,
          primary: [own.name, ...own.aliases, ...others].filter(Boolean),
          secondary: [
            ...muscleNames(e.primaryMuscles),
            ...muscleNames(e.secondaryMuscles),
            ...equipNames(e.equipment),
            ...(e.category ? dicts.map((d) => (d.categories as Record<string, string>)[e.category!] ?? '') : []),
          ].filter(Boolean),
        };
      }),
  );
}

export const useLibrary = create<LibraryState>((set, get) => ({
  loaded: false,
  exercises: [],
  byId: new Map(),
  index: { docs: [] },
  lang: 'es',
  load: async (db, lang) => {
    const exercises = await loadExercises(db);
    exercises.sort((a, b) => exerciseName(a, lang).localeCompare(exerciseName(b, lang), lang));
    set({ loaded: true, exercises, byId: new Map(exercises.map((e) => [e.id, e])), index: buildIndex(exercises, lang), lang });
  },
  setLang: (lang) => {
    const { exercises } = get();
    const sorted = exercises.slice().sort((a, b) => exerciseName(a, lang).localeCompare(exerciseName(b, lang), lang));
    set({ lang, exercises: sorted, index: buildIndex(sorted, lang) });
  },
}));

export function searchExercises(query: string, limit = 400): string[] {
  return search(useLibrary.getState().index, query, limit).map((h) => h.id);
}

export function toMeta(e: Exercise): ExerciseMeta {
  return {
    id: e.id,
    primaryMuscles: e.primaryMuscles,
    secondaryMuscles: e.secondaryMuscles,
    equipment: e.equipment,
    isUnilateral: e.isUnilateral,
    forceType: e.forceType,
    bodyPart: e.bodyPart,
    tracking: e.tracking,
  };
}

export function metaLookup(byId: Map<string, Exercise> = useLibrary.getState().byId): MetaLookup {
  return (id) => {
    const e = byId.get(id);
    return e ? toMeta(e) : undefined;
  };
}
