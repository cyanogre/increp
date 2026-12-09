/**
 * Static taxonomy for muscles and equipment. Ids follow the RepDB slugs so the
 * catalog maps 1:1. Display names live in the i18n resources.
 */

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'forearms'
  | 'core'
  | 'glutes'
  | 'legs'
  | 'calves';

export interface MuscleDef {
  id: string;
  group: MuscleGroup;
  /** Views of the body map where the muscle is drawn. */
  views: ('front' | 'back')[];
  /** Deep muscles are shown through the region that covers them. */
  deep?: boolean;
}

export const MUSCLES: MuscleDef[] = [
  { id: 'pectoralis_major', group: 'chest', views: ['front'] },
  { id: 'serratus_anterior', group: 'chest', views: ['front'] },
  { id: 'latissimus_dorsi', group: 'back', views: ['back'] },
  { id: 'trapezius', group: 'back', views: ['front', 'back'] },
  { id: 'rhomboids', group: 'back', views: ['back'] },
  { id: 'erector_spinae', group: 'back', views: ['back'] },
  { id: 'quadratus_lumborum', group: 'back', views: ['back'], deep: true },
  { id: 'infraspinatus_teres_minor', group: 'back', views: ['back'] },
  { id: 'anterior_deltoid', group: 'shoulders', views: ['front'] },
  { id: 'lateral_deltoid', group: 'shoulders', views: ['front', 'back'] },
  { id: 'posterior_deltoid', group: 'shoulders', views: ['back'] },
  { id: 'supraspinatus', group: 'shoulders', views: ['back'], deep: true },
  { id: 'biceps_brachii', group: 'arms', views: ['front'] },
  { id: 'brachialis', group: 'arms', views: ['front'] },
  { id: 'triceps_brachii', group: 'arms', views: ['back'] },
  { id: 'brachioradialis', group: 'forearms', views: ['front'] },
  { id: 'forearm_flexors', group: 'forearms', views: ['front'] },
  { id: 'forearm_extensors', group: 'forearms', views: ['back'] },
  { id: 'forearms', group: 'forearms', views: ['front', 'back'] },
  { id: 'rectus_abdominis', group: 'core', views: ['front'] },
  { id: 'obliques', group: 'core', views: ['front'] },
  { id: 'transverse_abdominis', group: 'core', views: ['front'], deep: true },
  { id: 'gluteus_maximus', group: 'glutes', views: ['back'] },
  { id: 'gluteus_medius', group: 'glutes', views: ['back'] },
  { id: 'hip_flexors', group: 'legs', views: ['front'], deep: true },
  { id: 'abductors', group: 'glutes', views: ['front', 'back'] },
  { id: 'adductors', group: 'legs', views: ['front', 'back'] },
  { id: 'quadriceps', group: 'legs', views: ['front'] },
  { id: 'hamstrings', group: 'legs', views: ['back'] },
  { id: 'gastrocnemius', group: 'calves', views: ['front', 'back'] },
  { id: 'soleus', group: 'calves', views: ['back'] },
  { id: 'tibialis_anterior', group: 'calves', views: ['front'] },
];

export const MUSCLE_BY_ID: Record<string, MuscleDef> = Object.fromEntries(MUSCLES.map((m) => [m.id, m]));

export const MUSCLE_GROUPS: MuscleGroup[] = ['chest', 'back', 'shoulders', 'arms', 'forearms', 'core', 'glutes', 'legs', 'calves'];

export function muscleGroupOf(id: string): MuscleGroup | null {
  return MUSCLE_BY_ID[id]?.group ?? null;
}

export type EquipmentGroup = 'free_weights' | 'benches_racks' | 'machines' | 'bodyweight_stations' | 'small_gear' | 'cardio';

export const EQUIPMENT_GROUPS: Record<EquipmentGroup, string[]> = {
  free_weights: ['dumbbell', 'barbell', 'kettlebell', 'ez_bar', 'trap_bar', 'plates'],
  benches_racks: ['flat_bench', 'smith_machine', 'plyo_box'],
  machines: [
    'cable',
    'leg_press',
    'hack_squat',
    'leg_curl',
    'leg_extension',
    'lat_pulldown_machine',
    'seated_row_machine',
    'chest_press_machine',
    'chest_fly_machine',
    'pec_deck',
    'shoulder_press_machine',
    'plate_loaded_lateral_raise_machine',
    'reverse_fly_machine',
    'bicep_curl_machine',
    'preacher_curl_machine',
    'tricep_extension_machine',
    'dip_machine',
    'plate_loaded_dip_machine',
    'assisted_pullup_machine',
    'ab_crunch_machine',
    'back_extension_machine',
    'glute_ham_developer',
    'hip_thrust_machine',
    'hip_abduction_machine',
    'hip_adduction_machine',
    'standing_calf_raise_machine',
    'seated_calf_raise_machine',
    'donkey_calf_raise_machine',
    'shrug_machine',
  ],
  bodyweight_stations: ['pull_up_bar', 'dip_station', 'rings', 'suspension_trainer', 'climbing_rope'],
  small_gear: [
    'resistance_band',
    'loop_band',
    'ab_wheel',
    'bosu_ball',
    'stability_ball',
    'medicine_ball',
    'slam_ball',
    'wall_ball',
    'sandbag',
    'jump_rope',
    'battle_rope',
    'sled',
    'wrist_roller',
  ],
  cardio: ['treadmill', 'bicycle', 'stationary_bike', 'air_bike', 'elliptical', 'rower', 'ski_erg', 'stair_climber'],
};

export const ALL_EQUIPMENT: string[] = Object.values(EQUIPMENT_GROUPS).flat();

/**
 * Machines: everything a person may want to do without (selectorised and
 * plate-loaded stations, cables, the Smith machine and cardio machines). An
 * outdoor bicycle is not a machine here.
 */
export const MACHINE_EQUIPMENT: ReadonlySet<string> = new Set([
  ...EQUIPMENT_GROUPS.machines,
  'smith_machine',
  ...EQUIPMENT_GROUPS.cardio.filter((e) => e !== 'bicycle'),
]);

export const usesMachine = (equipment: readonly string[]) => equipment.some((e) => MACHINE_EQUIPMENT.has(e));

/** A full gym minus the machines: free weights, benches, racks, bars and small gear. */
export const NO_MACHINE_EQUIPMENT: string[] = ALL_EQUIPMENT.filter((e) => !MACHINE_EQUIPMENT.has(e));

export function equipmentGroupOf(id: string): EquipmentGroup | null {
  for (const [g, ids] of Object.entries(EQUIPMENT_GROUPS)) if (ids.includes(id)) return g as EquipmentGroup;
  return null;
}

export interface EquipmentProfileSeed {
  key: string;
  equipment: string[];
}

/** Default equipment profiles created on first launch (fully editable). */
export const DEFAULT_EQUIPMENT_PROFILES: EquipmentProfileSeed[] = [
  { key: 'gym', equipment: ALL_EQUIPMENT },
  { key: 'home', equipment: ['dumbbell', 'resistance_band', 'loop_band', 'flat_bench'] },
  { key: 'travel', equipment: ['dumbbell', 'cable', 'flat_bench', 'lat_pulldown_machine', 'leg_press', 'chest_press_machine', 'seated_row_machine', 'treadmill', 'stationary_bike'] },
  { key: 'outdoor', equipment: ['pull_up_bar', 'dip_station'] },
  { key: 'free', equipment: NO_MACHINE_EQUIPMENT },
];

/** An exercise is compatible when every piece of equipment it needs is available. */
export function isCompatible(required: string[], available: Set<string>): boolean {
  return required.every((e) => available.has(e));
}

export const BODY_PARTS = ['chest', 'back', 'shoulders', 'upper_arms', 'lower_arms', 'core', 'upper_legs', 'lower_legs', 'full_body'] as const;
export const CATEGORIES = ['strength', 'stretching', 'cardio', 'olympic', 'plyometrics'] as const;
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
