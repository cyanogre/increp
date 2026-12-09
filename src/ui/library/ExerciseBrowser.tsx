import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Map as MapIcon, Search, SlidersHorizontal, Star, X, Ban } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { EMPTY_FILTERS, activeFilterCount, matchesFilters, type LibraryFilters } from '@/domain/libraryFilter';
import { MUSCLE_BY_ID, isCompatible } from '@/domain/taxonomy';
import type { Exercise } from '@/domain/types';
import { useActiveProfile, useApp } from '@/state/app';
import { searchExercises, useLibrary } from '@/state/library';
import { BodyMap } from '../components/BodyMap';
import { Button } from '../components/Button';
import { EmptyState } from '../components/Feedback';
import { Chip } from '../components/Inputs';
import { Txt } from '../components/Text';
import { useTheme } from '../theme/ThemeProvider';
import { layout, radius, space } from '../theme/tokens';
import { ExerciseRow } from './ExerciseRow';
import { FilterSheet } from './FilterSheet';

export interface ExerciseBrowserProps {
  mode: 'browse' | 'pick';
  multi?: boolean;
  initialFilters?: Partial<LibraryFilters>;
  onOpen?: (id: string) => void;
  onConfirm?: (ids: string[]) => void;
  header?: React.ReactNode;
}

export function ExerciseBrowser({ mode, multi, initialFilters, onOpen, onConfirm, header }: ExerciseBrowserProps) {
  const { palette, type } = useTheme();
  const { t } = useTranslation();
  const exercises = useLibrary((s) => s.exercises);
  const byId = useLibrary((s) => s.byId);
  const loaded = useLibrary((s) => s.loaded);
  const favorites = useApp((s) => s.favorites);
  const exclusions = useApp((s) => s.exclusions);
  const profile = useActiveProfile();
  const catalogCount = useApp((s) => s.catalogCount);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [filters, setFilters] = useState<LibraryFilters>({ ...EMPTY_FILTERS, ...initialFilters });
  const [sheet, setSheet] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const available = useMemo(() => new Set(profile?.equipment ?? []), [profile]);
  const ctx = useMemo(() => ({ favorites, exclusions, available }), [favorites, exclusions, available]);
  const usedEquipment = useMemo(() => new Set(exercises.flatMap((e) => e.equipment)), [exercises]);

  const results = useMemo(() => {
    const base: Exercise[] = deferredQuery.trim()
      ? searchExercises(deferredQuery).map((id) => byId.get(id)).filter((e): e is Exercise => !!e)
      : exercises;
    return base.filter((e) => matchesFilters(e, filters, ctx));
  }, [deferredQuery, exercises, byId, filters, ctx]);

  const muscleCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const base = exercises.filter((e) => matchesFilters(e, { ...filters, muscles: [] }, ctx));
    for (const e of base) for (const m of e.primaryMuscles) counts[m] = (counts[m] ?? 0) + 1;
    const max = Math.max(1, ...Object.values(counts));
    return Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, 0.2 + (0.8 * v) / max]));
  }, [exercises, filters, ctx]);

  const selectedMuscle = filters.muscles.length === 1 ? filters.muscles[0] : null;
  const filterCount = activeFilterCount(filters);

  const onRowPress = useCallback(
    (id: string) => {
      if (mode === 'pick') {
        if (multi) setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
        else onConfirm?.([id]);
      } else onOpen?.(id);
    },
    [mode, multi, onConfirm, onOpen],
  );

  const listHeader = (
    <View>
      {header}
      <View style={[styles.search, { backgroundColor: palette.surface, borderColor: palette.lineStrong }]}>
        <Search size={18} color={palette.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('library.search')}
          placeholderTextColor={palette.textTertiary}
          accessibilityLabel={t('library.search')}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          style={[type.body, styles.searchInput, { color: palette.text }]}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.clear')} onPress={() => setQuery('')} hitSlop={10}>
            <X size={18} color={palette.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t('library.filters')} icon={SlidersHorizontal} selected={filterCount > 0} count={filterCount || undefined} onPress={() => setSheet(true)} />
        <Chip label={t('library.bodyMap')} icon={MapIcon} selected={showMap} onPress={() => setShowMap((v) => !v)} />
        <Chip label={t('library.favorites')} icon={Star} selected={filters.favorites} onPress={() => setFilters((f) => ({ ...f, favorites: !f.favorites }))} />
        <Chip label={t('library.noMachines')} icon={Ban} selected={filters.noMachines} onPress={() => setFilters((f) => ({ ...f, noMachines: !f.noMachines }))} testID="library-no-machines" />
        {profile ? (
          <Chip
            label={t('library.onlyCompatible', { profile: profile.name })}
            selected={filters.compatibleOnly}
            onPress={() => setFilters((f) => ({ ...f, compatibleOnly: !f.compatibleOnly }))}
          />
        ) : null}
        <Chip
          label={t('library.custom')}
          selected={filters.source.length === 1 && filters.source[0] === 'custom'}
          onPress={() => setFilters((f) => ({ ...f, source: f.source.length === 1 && f.source[0] === 'custom' ? [] : ['custom'] }))}
        />
      </ScrollView>
      {showMap ? (
        <View style={[styles.map, { borderColor: palette.line }]}>
          <BodyMap
            values={muscleCounts}
            selected={selectedMuscle}
            width={Math.min(360, layout.maxContentWidth)}
            onSelect={(m) => setFilters((f) => ({ ...f, muscles: f.muscles.length === 1 && f.muscles[0] === m ? [] : [m] }))}
          />
          <Txt variant="small" color="textSecondary" align="center">
            {selectedMuscle ? t(`taxonomy.muscles.${selectedMuscle}`) : t('library.tapMuscle')}
          </Txt>
          {selectedMuscle && MUSCLE_BY_ID[selectedMuscle]?.deep ? (
            <Txt variant="micro" color="textTertiary" align="center">
              {t('library.deepMuscle')}
            </Txt>
          ) : null}
        </View>
      ) : null}
      <Txt variant="label" color="textSecondary" style={styles.count}>
        {t('library.results', { count: results.length })}
      </Txt>
    </View>
  );

  return (
    <View style={styles.flex}>
      <FlatList
        data={results}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={listHeader}
        initialNumToRender={14}
        windowSize={11}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <ExerciseRow
            exercise={item}
            favorite={favorites.has(item.id)}
            selectable={mode === 'pick' && multi}
            selected={selected.includes(item.id)}
            compatible={isCompatible(item.equipment, available)}
            profileName={profile?.name}
            onPress={() => onRowPress(item.id)}
          />
        )}
        ListEmptyComponent={
          loaded ? (
            <EmptyState
              art="empty-search"
              title={catalogCount === 0 && exercises.length === 0 ? t('library.catalogMissing') : t('library.noResults')}
              action={filterCount || query ? <Button label={t('library.filter.clear')} variant="ghost" onPress={() => { setQuery(''); setFilters(EMPTY_FILTERS); }} /> : undefined}
            />
          ) : undefined
        }
      />
      {mode === 'pick' && multi ? (
        <View style={[styles.pickFooter, { borderTopColor: palette.line, backgroundColor: palette.bg }]}>
          <Button label={t('library.pickMany', { count: selected.length })} disabled={selected.length === 0} size="lg" full onPress={() => onConfirm?.(selected)} />
        </View>
      ) : null}
      <FilterSheet visible={sheet} onClose={() => setSheet(false)} filters={filters} onChange={setFilters} resultCount={results.length} usedEquipment={usedEquipment} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: layout.screenPadding, paddingBottom: 120, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 48 },
  searchInput: { flex: 1, paddingVertical: space.sm },
  chips: { gap: space.sm, paddingVertical: space.md },
  map: { alignItems: 'center', borderWidth: 1, borderRadius: radius.md, paddingVertical: space.md, gap: space.xs, marginBottom: space.sm },
  count: { marginTop: space.xs, marginBottom: space.xs },
  pickFooter: { borderTopWidth: StyleSheet.hairlineWidth, padding: space.md },
});
