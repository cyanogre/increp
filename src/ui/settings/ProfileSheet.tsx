import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { deleteProfile, saveProfile, type EquipmentProfile } from '@/data/repos/equipment';
import { EQUIPMENT_GROUPS, type EquipmentGroup } from '@/domain/taxonomy';
import { getDb, useApp } from '@/state/app';
import { Button } from '../components/Button';
import { confirmDialog, Sheet, toast } from '../components/Feedback';
import { Chip, TextField } from '../components/Inputs';
import { Txt } from '../components/Text';
import { space } from '../theme/tokens';

/** Create or edit an equipment profile: a name and the equipment available. Mount with a `key` per profile. */
export function ProfileSheet({ profile, visible, onClose }: { profile: EquipmentProfile | null; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const profiles = useApp((s) => s.profiles);
  // Mounted fresh for each edit (keyed by the caller), so state starts from props.
  const [name, setName] = useState(profile?.name ?? '');
  const [items, setItems] = useState<Set<string>>(() => new Set(profile?.equipment ?? []));
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) =>
    setItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    if (!name.trim()) {
      setError(t('settings.profileNameRequired'));
      return;
    }
    await saveProfile(getDb(), { id: profile?.id, name, equipment: [...items] });
    await useApp.getState().refreshProfiles();
    useApp.getState().touch();
    onClose();
  };

  const remove = async () => {
    if (!profile) return;
    if (profiles.length <= 1) {
      toast(t('settings.lastProfile'));
      return;
    }
    const ok = await confirmDialog({ title: t('settings.deleteProfileTitle', { name: profile.name }), confirmLabel: t('common.delete'), destructive: true });
    if (!ok) return;
    await deleteProfile(getDb(), profile.id);
    await useApp.getState().refreshProfiles();
    useApp.getState().touch();
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={profile ? profile.name : t('settings.newProfile')}
      testID="profile-sheet"
      footer={
        <View style={styles.footer}>
          {profile ? <Button label={t('settings.deleteProfile')} variant="danger" onPress={remove} style={styles.flex} /> : null}
          <Button label={t('common.save')} onPress={save} style={styles.flex} testID="profile-save" />
        </View>
      }
    >
      <TextField label={t('settings.profileName')} value={name} onChangeText={setName} error={error} maxLength={40} testID="profile-name" />
      {(Object.keys(EQUIPMENT_GROUPS) as EquipmentGroup[]).map((g) => (
        <View key={g} style={{ marginTop: space.lg }}>
          <Txt variant="label" color="textSecondary" style={{ marginBottom: space.sm }}>
            {t(`taxonomy.equipmentGroups.${g}`)}
          </Txt>
          <View style={styles.chips}>
            {EQUIPMENT_GROUPS[g].map((id) => (
              <Chip key={id} small label={t(`taxonomy.equipment.${id}`)} selected={items.has(id)} onPress={() => toggle(id)} />
            ))}
          </View>
        </View>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { flexDirection: 'row', gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
