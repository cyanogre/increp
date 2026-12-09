import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { usePicker } from '@/state/picker';
import { useLibrary } from '@/state/library';
import { Screen } from '@/ui/components/Layout';
import { ExerciseBrowser } from '@/ui/library/ExerciseBrowser';

/** Exercise picker. The caller sets a request in the picker store first. */
export default function PickExercise() {
  const { t } = useTranslation();
  const router = useRouter();
  const request = usePicker((s) => s.request);
  const { similar } = useLocalSearchParams<{ similar?: string }>();
  const target = useLibrary((s) => (similar ? s.byId.get(similar) : undefined));
  useEffect(() => () => usePicker.getState().set(null), []);
  return (
    <Screen title={request?.title ?? t('library.pick')} back scroll={false}>
      <ExerciseBrowser
        mode="pick"
        multi={request?.multi ?? false}
        initialFilters={target ? { muscles: target.primaryMuscles.slice(0, 1), compatibleOnly: true } : undefined}
        onConfirm={(ids) => {
          request?.onPick(ids);
          router.back();
        }}
      />
    </Screen>
  );
}
