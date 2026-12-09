import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { EMPTY_FILTERS, type LibraryFilters } from '@/domain/libraryFilter';
import { BODY_PARTS, CATEGORIES, DIFFICULTIES, EQUIPMENT_GROUPS, MUSCLES, MUSCLE_GROUPS } from '@/domain/taxonomy';
import { Button } from '../components/Button';
import { Sheet } from '../components/Feedback';
import { Chip, ToggleRow } from '../components/Inputs';
import { Txt } from '../components/Text';
import { space } from '../theme/tokens';

type ArrayKey = 'muscles' | 'groups' | 'equipment' | 'categories' | 'difficulty' | 'bodyParts' | 'mechanic' | 'source';

export function FilterSheet({ visible, onClose, filters, onChange, resultCount, usedEquipment }: { visible: boolean; onClose: () => void; filters: LibraryFilters; onChange: (f: LibraryFilters) => void; resultCount: number; usedEquipment: Set<string> }) {
  const { t } = useTranslation();
  const toggle = (key: ArrayKey, value: string) => {
    const cur = filters[key] as string[];
    onChange({ ...filters, [key]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] });
  };
  const chips = (key: ArrayKey, values: readonly string[], label: (v: string) => string) => (
    <View style={styles.chips}>
      {values.map((v) => (
        <Chip key={v} small label={label(v)} selected={(filters[key] as string[]).includes(v)} onPress={() => toggle(key, v)} />
      ))}
    </View>
  );
  const muscles = useMemo(() => MUSCLES.filter((m) => !m.deep && m.id !== 'forearms'), []);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('library.filters')}
      footer={
        <View style={styles.footer}>
          <Button label={t('library.filter.clear')} variant="ghost" onPress={() => onChange({ ...EMPTY_FILTERS, favorites: filters.favorites, compatibleOnly: filters.compatibleOnly, noMachines: filters.noMachines })} style={styles.flex} />
          <Button label={t('library.filter.apply', { count: resultCount })} onPress={onClose} style={styles.flex} />
        </View>
      }
    >
      <Group title={t('library.filter.group')}>{chips('groups', MUSCLE_GROUPS, (v) => t(`taxonomy.groups.${v}`))}</Group>
      <Group title={t('library.filter.muscle')}>{chips('muscles', muscles.map((m) => m.id), (v) => t(`taxonomy.muscles.${v}`))}</Group>
      <ToggleRow title={t('exercise.musclesSecondary')} value={filters.includeSecondary} onChange={(v) => onChange({ ...filters, includeSecondary: v })} />
      <ToggleRow title={t('library.filter.bodyweightOnly')} value={filters.bodyweightOnly} onChange={(v) => onChange({ ...filters, bodyweightOnly: v })} />
      <ToggleRow title={t('library.noMachines')} subtitle={t('library.noMachinesHint')} value={filters.noMachines} onChange={(v) => onChange({ ...filters, noMachines: v })} />
      {Object.entries(EQUIPMENT_GROUPS).map(([g, ids]) => {
        const used = ids.filter((id) => usedEquipment.has(id));
        if (used.length === 0) return null;
        return (
          <Group key={g} title={`${t('library.filter.equipment')} · ${t(`taxonomy.equipmentGroups.${g}`)}`}>
            {chips('equipment', used, (v) => t(`taxonomy.equipment.${v}`))}
          </Group>
        );
      })}
      <Group title={t('library.filter.category')}>{chips('categories', CATEGORIES, (v) => t(`taxonomy.categories.${v}`))}</Group>
      <Group title={t('library.filter.difficulty')}>{chips('difficulty', DIFFICULTIES, (v) => t(`taxonomy.difficulty.${v}`))}</Group>
      <Group title={t('library.filter.bodyPart')}>{chips('bodyParts', BODY_PARTS, (v) => t(`taxonomy.bodyParts.${v}`))}</Group>
      <Group title={t('library.filter.mechanic')}>{chips('mechanic', ['compound', 'isolation'], (v) => t(`taxonomy.mechanic.${v}`))}</Group>
      <Group title={t('library.filter.source')}>{chips('source', ['repdb', 'custom'], (v) => t(`taxonomy.source.${v}`))}</Group>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Txt variant="label" color="textSecondary" style={{ marginBottom: space.sm }}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
  group: { marginTop: space.lg },
  footer: { flexDirection: 'row', gap: space.sm },
});
