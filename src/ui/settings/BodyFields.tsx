import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Preferences } from '@/data/repos/preferences';
import { bmi, bmiBand, type Sex } from '@/domain/body';
import { fromDisplayWeight, roundDecimals, toDisplayWeight } from '@/domain/units';
import { Segmented, Stepper } from '@/ui/components/Inputs';
import { Txt } from '@/ui/components/Text';
import { space } from '@/ui/theme/tokens';

type SexChoice = Sex | 'unset';
const THIS_YEAR = new Date().getFullYear();

/** Sex, height, body weight and birth year. Every field is optional. */
export function BodyFields({ prefs, set }: { prefs: Preferences; set: (patch: Partial<Preferences>) => void }) {
  const { t } = useTranslation();
  const unit = prefs.units;
  const shownWeight = prefs.bodyWeightKg == null ? null : roundDecimals(toDisplayWeight(prefs.bodyWeightKg, unit), 1);
  const index = bmi(prefs.bodyWeightKg, prefs.heightCm);
  return (
    <View style={styles.wrap}>
      <View style={styles.field}>
        <Txt variant="label">{t('body.sex')}</Txt>
        <Segmented<SexChoice>
          testID="body-sex"
          value={prefs.sex ?? 'unset'}
          onChange={(v) => set({ sex: v === 'unset' ? null : v })}
          options={[
            { value: 'female', label: t('body.female') },
            { value: 'male', label: t('body.male') },
            { value: 'unset', label: t('body.unset') },
          ]}
        />
      </View>
      <View style={styles.grid}>
        <Stepper
          label={`${t('body.height')} (cm)`}
          value={prefs.heightCm}
          onChange={(v) => set({ heightCm: v })}
          allowNull
          startAt={170}
          min={100}
          max={250}
          testID="body-height"
          style={styles.cell}
        />
        <Stepper
          label={`${t('body.weight')} (${unit})`}
          value={shownWeight}
          onChange={(v) => set({ bodyWeightKg: v == null ? null : roundDecimals(fromDisplayWeight(v, unit), 2) })}
          allowNull
          startAt={unit === 'kg' ? 70 : 155}
          step={unit === 'kg' ? 0.5 : 1}
          decimals={1}
          min={unit === 'kg' ? 25 : 55}
          max={unit === 'kg' ? 350 : 770}
          testID="body-weight"
          style={styles.cell}
        />
      </View>
      <Stepper
        label={t('body.birthYear')}
        value={prefs.birthYear}
        onChange={(v) => set({ birthYear: v })}
        allowNull
        startAt={1995}
        min={1920}
        max={THIS_YEAR - 12}
        testID="body-birth-year"
      />
      {index != null ? (
        <Txt variant="small" color="textSecondary" testID="body-bmi">
          {t('body.bmi', { value: index.toFixed(1), band: t(`body.bmiBands.${bmiBand(index)}`) })} · {t('body.bmiNote')}
        </Txt>
      ) : null}
      <Txt variant="small" color="textSecondary">
        {t('body.why')}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  field: { gap: space.xs },
  grid: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1 },
});
