import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ImagePlus, Trash } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { saveCustomExercise } from '@/data/repos/exercises';
import { CATEGORIES, EQUIPMENT_GROUPS, MUSCLES } from '@/domain/taxonomy';
import type { Exercise, ExerciseCategory, TrackingMode } from '@/domain/types';
import { persistImage } from '@/services/files';
import { reloadLibrary } from '@/state/actions';
import { getDb } from '@/state/app';
import { exerciseText, useLibrary } from '@/state/library';
import { Button } from '@/ui/components/Button';
import { ExerciseImage } from '@/ui/components/ExerciseImage';
import { toast } from '@/ui/components/Feedback';
import { Chip, Segmented, TextField, ToggleRow } from '@/ui/components/Inputs';
import { Row, Screen, Section } from '@/ui/components/Layout';
import { space } from '@/ui/theme/tokens';

export default function EditCustomExercise() {
  const { id, basedOn } = useLocalSearchParams<{ id?: string; basedOn?: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const byId = useLibrary((s) => s.byId);
  const source: Exercise | undefined = (id && byId.get(id)) || (basedOn && byId.get(basedOn)) || undefined;
  const text = exerciseText(source, i18n.language);
  const [name, setName] = useState(id ? text.name : basedOn ? `${text.name} (${t('exercise.customBadge').toLowerCase()})` : '');
  const [aliases, setAliases] = useState(id ? text.aliases.join(', ') : '');
  const [description, setDescription] = useState(text.description ?? '');
  const [instructions, setInstructions] = useState(text.instructions.join('\n'));
  const [tips, setTips] = useState(text.tips.join('\n'));
  const [primary, setPrimary] = useState<string[]>(source?.primaryMuscles ?? []);
  const [secondary, setSecondary] = useState<string[]>(source?.secondaryMuscles ?? []);
  const [equipment, setEquipment] = useState<string[]>(source?.equipment ?? []);
  const [category, setCategory] = useState<ExerciseCategory | null>(source?.category ?? 'strength');
  const [tracking, setTracking] = useState<TrackingMode>(source?.tracking ?? 'reps');
  const [unilateral, setUnilateral] = useState(source?.isUnilateral ?? false);
  const [imageUri, setImageUri] = useState<string | null>(id ? (source?.images.customUri ?? null) : null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const muscles = useMemo(() => MUSCLES.filter((m) => m.id !== 'forearms'), []);
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
      if (res.canceled || !res.assets?.[0]) return;
      setImageUri(await persistImage(res.assets[0].uri));
    } catch {
      toast(t('customExercise.imageUnavailable'));
    }
  };

  const save = async () => {
    if (!name.trim()) {
      setError(t('customExercise.nameRequired'));
      return;
    }
    setSaving(true);
    try {
      const newId = await saveCustomExercise(getDb(), {
        id: id || undefined,
        name: name.trim(),
        locale: i18n.language,
        aliases: aliases.split(',').map((a) => a.trim()).filter(Boolean),
        description: description.trim() || null,
        instructions: lines(instructions),
        tips: lines(tips),
        category,
        forceType: source?.forceType ?? null,
        mechanic: source?.mechanic ?? null,
        difficulty: source?.difficulty ?? null,
        bodyPart: source?.bodyPart ?? null,
        primaryMuscles: primary,
        secondaryMuscles: secondary.filter((m) => !primary.includes(m)),
        equipment,
        isUnilateral: unilateral,
        tracking,
        customImageUri: imageUri,
        basedOn: basedOn || source?.basedOn || null,
      });
      await reloadLibrary();
      toast(t('customExercise.saved'));
      router.replace({ pathname: '/exercise/[id]', params: { id: newId } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen back title={id ? t('customExercise.editTitle') : t('customExercise.newTitle')} footer={<Button label={t('common.save')} size="lg" full loading={saving} onPress={save} />}>
      <View style={styles.gap}>
        <TextField label={t('customExercise.name')} value={name} onChangeText={(v) => { setName(v); setError(null); }} error={error} autoFocus={!id && !basedOn} />
        <TextField label={t('customExercise.aliases')} value={aliases} onChangeText={setAliases} />
        <Row>
          <ExerciseImage exercise={{ images: imageUri ? { customUri: imageUri } : basedOn && source ? source.images : {} }} size={88} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Button label={t('customExercise.pickImage')} icon={ImagePlus} variant="secondary" onPress={pickImage} />
            {imageUri ? <Button label={t('customExercise.removeImage')} icon={Trash} variant="ghost" onPress={() => setImageUri(null)} /> : null}
          </View>
        </Row>
        <Segmented
          value={tracking}
          onChange={setTracking}
          options={[
            { value: 'reps', label: t('sets.trackingReps') },
            { value: 'time', label: t('sets.trackingTime') },
          ]}
        />
        <ToggleRow title={t('exercise.unilateral')} value={unilateral} onChange={setUnilateral} />
      </View>

      <Group title={t('customExercise.primary')}>
        {muscles.map((m) => (
          <Chip key={m.id} small label={t(`taxonomy.muscles.${m.id}`)} selected={primary.includes(m.id)} onPress={() => toggle(primary, setPrimary, m.id)} />
        ))}
      </Group>
      <Group title={t('customExercise.secondary')}>
        {muscles
          .filter((m) => !primary.includes(m.id))
          .map((m) => (
            <Chip key={m.id} small label={t(`taxonomy.muscles.${m.id}`)} selected={secondary.includes(m.id)} onPress={() => toggle(secondary, setSecondary, m.id)} />
          ))}
      </Group>
      {Object.entries(EQUIPMENT_GROUPS).map(([g, ids]) => (
        <Group key={g} title={`${t('customExercise.equipment')} · ${t(`taxonomy.equipmentGroups.${g}`)}`}>
          {ids.map((q) => (
            <Chip key={q} small label={t(`taxonomy.equipment.${q}`)} selected={equipment.includes(q)} onPress={() => toggle(equipment, setEquipment, q)} />
          ))}
        </Group>
      ))}
      <Group title={t('customExercise.category')}>
        {CATEGORIES.map((c) => (
          <Chip key={c} small label={t(`taxonomy.categories.${c}`)} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />
        ))}
      </Group>

      <Section title={t('exercise.description')}>
        <View style={styles.gap}>
          <TextField label={t('customExercise.description')} value={description} onChangeText={setDescription} multiline />
          <TextField label={t('customExercise.instructions')} value={instructions} onChangeText={setInstructions} multiline />
          <TextField label={t('customExercise.tips')} value={tips} onChangeText={setTips} multiline />
        </View>
      </Section>
    </Screen>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Section title={title}>
      <View style={styles.chips}>{children}</View>
    </Section>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
});
