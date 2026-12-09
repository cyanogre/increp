import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { IconButton } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Layout';
import { ExerciseBrowser } from '@/ui/library/ExerciseBrowser';
import { Banner } from '@/ui/illustrations/Illustration';
import { space } from '@/ui/theme/tokens';

export default function ExercisesTab() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen
      title={t('library.title')}
      large
      scroll={false}
      right={<IconButton icon={Plus} label={t('library.createCustom')} bordered onPress={() => router.push('/exercise/edit')} />}
    >
      <ExerciseBrowser mode="browse" header={<Banner name="exercises" height={96} style={{ marginBottom: space.md }} />} onOpen={(id) => router.push({ pathname: '/exercise/[id]', params: { id } })} />
    </Screen>
  );
}
