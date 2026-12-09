import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { RotateCcw, SkipForward, Trash } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { SessionSet } from '@/domain/types';
import type { WorkoutAction } from '@/domain/workout';
import { useApp } from '@/state/app';
import { Button } from '../components/Button';
import { Sheet } from '../components/Feedback';
import { Chip, ListRow, Stepper, ToggleRow } from '../components/Inputs';
import { Txt } from '../components/Text';
import { useFormat } from '../format';
import { space } from '../theme/tokens';

/**
 * Edit one set of the current exercise: planned values for pending sets,
 * recorded values for completed ones, plus skip / reopen / remove.
 */
export function SetSheet({
  set,
  title,
  timeBased,
  onClose,
  dispatch,
  historical = false,
}: {
  set: SessionSet | null;
  title: string;
  timeBased: boolean;
  onClose: () => void;
  dispatch: (a: WorkoutAction) => void;
  /** Saved session: only recorded results can be corrected. */
  historical?: boolean;
}) {
  return (
    <Sheet visible={!!set} onClose={onClose} title={title}>
      {set ? <Body key={set.id + set.status} set={set} timeBased={timeBased} onClose={onClose} dispatch={dispatch} historical={historical} /> : null}
    </Sheet>
  );
}

function Body({
  set,
  timeBased,
  onClose,
  dispatch,
  historical,
}: {
  set: SessionSet;
  timeBased: boolean;
  onClose: () => void;
  dispatch: (a: WorkoutAction) => void;
  historical: boolean;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const loadStep = useApp((s) => s.prefs.loadStep);
  const recorded = set.status === 'done' || set.status === 'partial';
  const [reps, setReps] = useState(recorded ? (set.actual.reps ?? set.planned.reps) : set.planned.reps);
  const [load, setLoad] = useState<number | null>(recorded ? set.actual.load : set.planned.load);
  const [rest, setRest] = useState(set.planned.restSeconds);
  const [rir, setRir] = useState<number | null>(recorded ? set.actual.rir : set.planned.rir);
  const [pain, setPain] = useState(set.pain);

  const save = () => {
    if (recorded) dispatch({ type: 'editSetResult', setId: set.id, reps, load, rir, pain });
    else if (set.status === 'pending') dispatch({ type: 'editPlannedSet', setId: set.id, reps, load, restSeconds: rest, rir });
    onClose();
  };

  return (
    <View style={{ gap: space.md }}>
      <Txt variant="small" color="textSecondary">
        {recorded ? t('workout.editRecordedHint') : set.status === 'pending' ? t('workout.editPlannedHint') : t('workout.statusSkipped')}
      </Txt>
      {set.status !== 'skipped' ? (
        <>
          <View style={styles.row}>
            <Stepper
              style={styles.flex}
              label={recorded ? (timeBased ? t('workout.actualSeconds') : t('workout.actualReps')) : timeBased ? t('workout.targetSeconds') : t('workout.targetReps')}
              value={reps}
              min={recorded ? 0 : 1}
              max={timeBased ? 3600 : 999}
              step={timeBased ? 5 : 1}
              format={timeBased ? (v) => f.clock(v) : undefined}
              onChange={(v) => v != null && setReps(v)}
            />
            <Stepper
              style={styles.flex}
              label={`${t('workout.load')} (${f.unit})`}
              value={load == null ? null : f.weightValue(load)}
              allowNull
              min={0}
              max={f.unit === 'kg' ? 1000 : 2200}
              step={loadStep}
              decimals={2}
              format={(v) => f.num(v, 2)}
              onChange={(v) => setLoad(v == null ? null : f.toKg(v))}
            />
          </View>
          {set.status === 'pending' ? (
            <Stepper label={t('workout.rest')} value={rest} min={0} max={1800} step={15} format={(v) => f.rest(v)} onChange={(v) => v != null && setRest(v)} />
          ) : null}
          {set.kind === 'work' ? (
            <View style={styles.rir}>
              <Txt variant="micro" caps color="textSecondary">
                {t('workout.rir')}
              </Txt>
              <View style={styles.chips}>
                {[0, 1, 2, 3, 4, 5].map((r) => (
                  <Chip key={r} small label={String(r)} selected={rir === r} onPress={() => setRir(rir === r ? null : r)} />
                ))}
              </View>
            </View>
          ) : null}
          {recorded ? <ToggleRow title={t('workout.pain')} subtitle={t('workout.painHint')} value={pain} onChange={setPain} /> : null}
          <Button label={t('common.save')} full onPress={save} testID="set-sheet-save" />
        </>
      ) : null}
      {historical ? null : (
        <View>
          {set.status === 'pending' ? (
            <ListRow
              title={t('workout.skipSet')}
              icon={SkipForward}
              onPress={() => {
                dispatch({ type: 'skipSet', setId: set.id });
                onClose();
              }}
            />
          ) : (
            <ListRow
              title={t('workout.reopenSet')}
              icon={RotateCcw}
              onPress={() => {
                dispatch({ type: 'reopenSet', setId: set.id });
                onClose();
              }}
            />
          )}
          {set.status === 'pending' ? (
            <ListRow
              title={t('workout.removeSet')}
              icon={Trash}
              destructive
              divider={false}
              onPress={() => {
                dispatch({ type: 'removeSet', setId: set.id });
                onClose();
              }}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  rir: { gap: space.xs },
  chips: { flexDirection: 'row', gap: space.xs, flexWrap: 'wrap' },
});
