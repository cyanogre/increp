/**
 * Confirm-then-apply flows that adapt a user's program: swapping exercises
 * the active equipment profile cannot cover, and adding a set to the chosen
 * priority areas. Nothing changes unless the user accepts the dialog.
 */
import type { TFunction } from 'i18next';
import { addFocusSets, applyEquipmentSwaps, focusExercises, proposeEquipmentSwaps } from '@/state/actions';
import { useApp } from '@/state/app';
import { confirmDialog, toast } from '../components/Feedback';
import { reviewSwaps } from './SwapReview';

export async function adaptToEquipmentFlow(programId: string, t: TFunction, opts: { quietWhenNothing?: boolean } = {}): Promise<boolean> {
  const swaps = await proposeEquipmentSwaps(programId);
  if (swaps.length === 0) {
    if (!opts.quietWhenNothing) toast(t('adapt.nothing'));
    return false;
  }
  if (!swaps.some((s) => s.toId)) {
    toast(t('adapt.noneFound'));
    return false;
  }
  const profile = useApp.getState().profiles.find((p) => p.isActive)?.name ?? '';
  const accepted = await reviewSwaps(profile, swaps);
  if (!accepted?.length) return false;
  const n = await applyEquipmentSwaps(programId, accepted);
  toast(t('adapt.done', { count: n }));
  return n > 0;
}

export async function boostFocusFlow(programId: string, t: TFunction): Promise<boolean> {
  const focus = useApp.getState().prefs.focusAreas;
  const items = await focusExercises(programId, focus);
  if (items.length === 0) return false;
  const ok = await confirmDialog({
    title: t('focus.extraSetTitle'),
    body: t('focus.extraSetBody', { count: items.length, areas: focus.map((a) => t(`focus.${a}`).toLowerCase()).join(` ${t('common.and')} `) }),
    confirmLabel: t('focus.extraSetConfirm'),
    cancelLabel: t('programs.later'),
  });
  if (!ok) return false;
  await addFocusSets(items);
  toast(t('focus.extraSetDone'));
  return true;
}
