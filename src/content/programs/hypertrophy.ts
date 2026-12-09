import type { ProgramTemplate } from './types';
import { L, W, ex, loc, plan } from './presets';

const perArm = loc('Repeticiones por brazo.', 'Reps per arm.');
const perLeg = loc('Repeticiones por pierna.', 'Reps per leg.');

/** Classic four-day upper/lower split in the gym. */
export const torsoPierna: ProgramTemplate = {
  id: 'torso-pierna',
  version: 1,
  name: loc('Torso / Pierna', 'Upper / Lower'),
  summary: loc('Cuatro días para ganar músculo en el gimnasio.', 'Four gym days to build muscle.'),
  description: loc(
    'Dos días de torso y dos de pierna por semana, cada uno con un enfoque distinto. Cada grupo muscular se entrena dos veces por semana con volumen moderado.',
    'Two upper-body and two lower-body days a week, each with a different emphasis. Every muscle group is trained twice a week with moderate volume.',
  ),
  goal: 'hypertrophy',
  level: 'intermediate',
  weeks: 10,
  daysPerWeek: 4,
  targetMinutes: 50,
  tags: ['upper_lower', 'gym'],
  strategy: loc(
    'Básicos con escaleras de 6-7-8-9, ejercicios secundarios de 8-9-10 y aislamientos de 8-10-12. Dos bloques de cuatro semanas: dos semanas base y dos con una repetición menos en reserva, seguidas de una semana de descarga.',
    'Main lifts use 6-7-8-9 ladders, secondary lifts 8-9-10 and isolation work 8-10-12. Two four-week blocks: two base weeks and two weeks with one rep less in reserve, each followed by a deload week.',
  ),
  instructions: loc(
    'Orden sugerido de la semana: Torso A, Pierna A, descanso, Torso B, Pierna B. Los ejercicios principales llevan una serie de aproximación antes de la escalera.',
    'Suggested week order: Upper A, Lower A, rest, Upper B, Lower B. Main lifts include a ramp-up set before the ladder.',
  ),
  rationale: loc(
    'Entrenar cada músculo dos veces por semana reparte mejor el volumen y mejora la calidad de las series. Alternar bloques de acumulación con descargas programadas permite sostener el esfuerzo durante diez semanas.',
    'Training each muscle twice a week spreads the volume better and keeps set quality high. Alternating accumulation blocks with planned deloads makes the effort sustainable for ten weeks.',
  ),
  weekPlan: plan([2, W.base], [2, W.build], [1, W.deload], [2, W.base], [2, W.build], [1, W.deload]),
  days: [
    {
      name: loc('Torso A', 'Upper A'),
      exercises: [
        ex('bench-press', L.hyperCompound(true)),
        ex('barbell-row', L.hyperCompound()),
        ex('seated-barbell-overhead-press', L.hyperSecondary()),
        ex('lat-pulldown', L.hyperSecondary()),
        ex('cable-lateral-raise', L.hyperIso(), perArm),
        ex('machine-triceps-extension', L.hyperIso()),
      ],
    },
    {
      name: loc('Pierna A', 'Lower A'),
      exercises: [
        ex('squat', L.hyperCompound(true)),
        ex('romanian-deadlift', L.hyperSecondary()),
        ex('leg-press', { ...L.hyperSecondary(), startReps: 10 }),
        ex('leg-curl', L.hyperIso()),
        ex('standing-calf-raise', L.calves()),
        ex('cable-crunch', L.hyperIso()),
      ],
    },
    {
      name: loc('Torso B', 'Upper B'),
      exercises: [
        ex('incline-bench-press', L.hyperCompound(true)),
        ex('seated-cable-row', L.hyperCompound()),
        ex('dumbbell-shoulder-press', L.hyperSecondary()),
        ex('v-bar-lat-pulldown', L.hyperSecondary()),
        ex('face-pull', L.hyperIso()),
        ex('incline-db-curl', L.hyperIso()),
        ex('cable-overhead-tricep-extension', L.hyperIso()),
      ],
    },
    {
      name: loc('Pierna B', 'Lower B'),
      exercises: [
        ex('hack-squat', L.hyperCompound(true)),
        ex('hip-thrust', L.hyperSecondary()),
        ex('bulgarian-split-squat', L.hyperSecondary(), perLeg),
        ex('seated-leg-curl', L.hyperIso()),
        ex('leg-extension', L.hyperIso()),
        ex('seated-calf-raise', L.calves()),
      ],
    },
  ],
};

/** Push / pull / legs once a week, three days. */
export const ppl3: ProgramTemplate = {
  id: 'ppl-3',
  version: 1,
  name: loc('Empuje · Tracción · Pierna', 'Push · Pull · Legs'),
  summary: loc('Tres días organizados por patrón de movimiento.', 'Three days organised by movement pattern.'),
  description: loc(
    'Un día de empuje, uno de tracción y uno de pierna. Cada sesión concentra el trabajo de un patrón, con más ejercicios por grupo que un cuerpo completo.',
    'One push day, one pull day and one leg day. Each session focuses on one pattern, with more exercises per muscle group than a full-body plan.',
  ),
  goal: 'hypertrophy',
  level: 'intermediate',
  weeks: 8,
  daysPerWeek: 3,
  targetMinutes: 45,
  tags: ['ppl', 'gym'],
  strategy: loc(
    'Escaleras de 6-7-8-9 en los básicos y de 8-10-12 en aislamientos. Semanas 3, 6 y 7 con una repetición menos en reserva; la semana 4 es de descarga intermedia y la 8 cierra el ciclo con otra descarga.',
    '6-7-8-9 ladders on main lifts and 8-10-12 on isolation work. Weeks 3, 6 and 7 run with one rep less in reserve; week 4 is a mid-cycle deload and week 8 closes the cycle with another one.',
  ),
  instructions: loc(
    'Puedes repetir la secuencia en días alternos o dejar un día de descanso entre sesiones. Si quieres más frecuencia, el programa Híbrido 5 días amplía esta estructura.',
    'You can run the sequence on alternate days or leave a rest day between sessions. If you want more frequency, the Hybrid 5-day program extends this structure.',
  ),
  rationale: loc(
    'Agrupar por patrón facilita la recuperación: los músculos que empujan descansan mientras entrenas tracción y pierna. Con tres días, cada grupo recibe un estímulo semanal concentrado.',
    'Grouping by pattern makes recovery easier: pushing muscles rest while you train pulling and legs. With three days, each group gets one focused stimulus a week.',
  ),
  weekPlan: plan([2, W.base], [1, W.build], [1, W.deload], [1, W.base], [2, W.build], [1, W.deload]),
  days: [
    {
      name: loc('Empuje', 'Push'),
      exercises: [
        ex('bench-press', L.hyperCompound(true)),
        ex('machine-shoulder-press', L.hyperSecondary()),
        ex('cable-fly', L.hyperIso()),
        ex('lateral-raise', L.hyperIso()),
        ex('cable-overhead-tricep-extension', L.hyperIso()),
        ex('machine-triceps-extension', L.hyperIso()),
      ],
    },
    {
      name: loc('Tracción', 'Pull'),
      exercises: [
        ex('lat-pulldown', L.hyperCompound()),
        ex('barbell-row', L.hyperCompound()),
        ex('seated-cable-row', L.hyperSecondary()),
        ex('face-pull', L.hyperIso()),
        ex('bicep-curl', L.hyperIso()),
        ex('hammer-curl', L.hyperIso()),
      ],
    },
    {
      name: loc('Pierna', 'Legs'),
      exercises: [
        ex('squat', L.hyperCompound(true)),
        ex('romanian-deadlift', L.hyperSecondary()),
        ex('leg-press', { ...L.hyperSecondary(), startReps: 10 }),
        ex('leg-curl', L.hyperIso()),
        ex('standing-calf-raise', L.calves()),
        ex('cable-crunch', L.hyperIso()),
      ],
    },
  ],
};

/** Five days: push, pull, legs, upper, lower. */
export const hibrido5: ProgramTemplate = {
  id: 'hibrido-5',
  version: 1,
  name: loc('Híbrido 5 días', 'Hybrid 5-Day'),
  summary: loc('Empuje, tracción, pierna, torso y pierna.', 'Push, pull, legs, upper and lower.'),
  description: loc(
    'Cinco sesiones que combinan un bloque empuje-tracción-pierna con un torso-pierna. Alto volumen semanal para quien ya entrena con constancia y se recupera bien.',
    'Five sessions combining a push-pull-legs block with an upper-lower block. High weekly volume for people who already train consistently and recover well.',
  ),
  goal: 'hypertrophy',
  level: 'advanced',
  weeks: 8,
  daysPerWeek: 5,
  targetMinutes: 45,
  tags: ['ppl', 'upper_lower', 'gym'],
  strategy: loc(
    'Escaleras de hipertrofia en todos los días salvo el peso muerto del día de pierna B, que usa una escalera corta de fuerza (2-3-4-5). Dos semanas base, dos con menos reserva, una base y dos de intensificación antes de la descarga final.',
    'Hypertrophy ladders every day except the deadlift on Lower B, which uses a short strength ladder (2-3-4-5). Two base weeks, two with less reserve, one base and two intensification weeks before the final deload.',
  ),
  instructions: loc(
    'Distribución sugerida: Empuje, Tracción, Pierna, descanso, Torso, Pierna B, descanso. Si una semana solo puedes entrenar cuatro días, el programa continúa donde lo dejaste.',
    'Suggested layout: Push, Pull, Legs, rest, Upper, Lower B, rest. If you can only train four days one week, the program continues where you left off.',
  ),
  rationale: loc(
    'Cada grupo muscular recibe dos estímulos semanales con ejercicios distintos, lo que permite acumular más volumen de calidad. Exige buena recuperación, por eso incluye una descarga final y está marcado como avanzado.',
    'Every muscle group gets two weekly stimuli with different exercises, which allows more quality volume. It demands good recovery, so it ends with a deload and is marked as advanced.',
  ),
  weekPlan: plan([2, W.base], [2, W.build], [1, W.base], [2, W.build], [1, W.deload]),
  days: [
    {
      name: loc('Empuje', 'Push'),
      exercises: [
        ex('bench-press', L.hyperCompound(true)),
        ex('seated-barbell-overhead-press', L.hyperSecondary()),
        ex('dips', { startReps: 6, repIncrement: 1, setCount: 3, restSeconds: 90, targetRir: 2 }),
        ex('lateral-raise', L.hyperIso()),
        ex('machine-triceps-extension', L.hyperIso()),
      ],
    },
    {
      name: loc('Tracción', 'Pull'),
      exercises: [
        ex('pull-up', { startReps: 4, repIncrement: 1, setCount: 4, restSeconds: 120, targetRir: 2 }),
        ex('pendlay-row', L.hyperCompound()),
        ex('seated-cable-row', L.hyperSecondary()),
        ex('face-pull', L.hyperIso()),
        ex('incline-db-curl', L.hyperIso()),
        ex('hammer-curl', L.hyperIso()),
      ],
    },
    {
      name: loc('Pierna A', 'Lower A'),
      exercises: [
        ex('squat', L.hyperCompound(true)),
        ex('romanian-deadlift', L.hyperSecondary()),
        ex('bulgarian-split-squat', L.hyperSecondary(), perLeg),
        ex('leg-extension', L.hyperIso()),
        ex('leg-curl', L.hyperIso()),
        ex('standing-calf-raise', L.calves()),
      ],
    },
    {
      name: loc('Torso', 'Upper'),
      exercises: [
        ex('close-grip-bench-press', L.hyperCompound()),
        ex('single-arm-db-row', L.hyperCompound(), perArm),
        ex('dumbbell-shoulder-press', L.hyperSecondary()),
        ex('cable-fly', L.hyperIso()),
        ex('cable-lateral-raise', L.hyperIso(), perArm),
        ex('bicep-curl', L.hyperIso()),
      ],
    },
    {
      name: loc('Pierna B', 'Lower B'),
      exercises: [
        ex('deadlift', L.strength(2, 4)),
        ex('front-squat', L.hyperSecondary()),
        ex('hip-thrust', L.hyperSecondary()),
        ex('seated-leg-curl', L.hyperIso()),
        ex('seated-calf-raise', L.calves()),
        ex('hanging-leg-raise', L.bw(6, 2, 3, 60)),
      ],
    },
  ],
};

/** Four-day upper/lower with dumbbells only, at home. */
export const mancuernasTorsoPierna: ProgramTemplate = {
  id: 'mancuernas-torso-pierna',
  version: 1,
  name: loc('Mancuernas Torso / Pierna', 'Dumbbell Upper / Lower'),
  summary: loc('Cuatro días de hipertrofia solo con mancuernas.', 'Four hypertrophy days with dumbbells only.'),
  description: loc(
    'Un torso-pierna de cuatro días diseñado para casa: mancuernas ajustables y un banco plano. Más volumen y especificidad que el programa de cuerpo completo con mancuernas.',
    'A four-day upper/lower split designed for home: adjustable dumbbells and a flat bench. More volume and focus than the full-body dumbbell program.',
  ),
  goal: 'hypertrophy',
  level: 'intermediate',
  weeks: 8,
  daysPerWeek: 4,
  targetMinutes: 45,
  tags: ['upper_lower', 'home', 'dumbbells'],
  strategy: loc(
    'Como los saltos de carga con mancuernas son grandes, la progresión prioriza repeticiones: el motor propondrá empezar la escalera más arriba antes de subir de peso. Los ejercicios unilaterales aumentan la exigencia sin necesitar más material.',
    'Because dumbbell load jumps are large, progression favours reps: the engine will suggest starting the ladder higher before moving up in weight. Single-side exercises raise the difficulty without needing more equipment.',
  ),
  instructions: loc(
    'Orden sugerido: Torso A, Pierna A, descanso, Torso B, Pierna B. Ajusta las mancuernas antes de cada ejercicio.',
    'Suggested order: Upper A, Lower A, rest, Upper B, Lower B. Set up the dumbbells before each exercise.',
  ),
  rationale: loc(
    'Dividir en torso y pierna permite dedicar más series a cada grupo con el mismo material limitado. Las variantes a una pierna y un brazo compensan la falta de cargas altas.',
    'Splitting into upper and lower days allows more sets per muscle group with the same limited equipment. Single-leg and single-arm variations make up for the lack of heavy loads.',
  ),
  weekPlan: plan([2, W.base], [2, W.build], [2, W.base], [1, W.build], [1, W.deload]),
  days: [
    {
      name: loc('Torso A', 'Upper A'),
      exercises: [
        ex('db-bench-press', L.hyperCompound()),
        ex('single-arm-db-row', L.hyperCompound(), perArm),
        ex('dumbbell-shoulder-press', L.hyperSecondary()),
        ex('lateral-raise', L.hyperIso()),
        ex('bicep-curl', L.hyperIso()),
        ex('db-skull-crusher', L.hyperIso()),
      ],
    },
    {
      name: loc('Pierna A', 'Lower A'),
      exercises: [
        ex('dumbbell-romanian-deadlift', L.hyperCompound()),
        ex('db-goblet-squat', L.hyperSecondary()),
        ex('bulgarian-split-squat', L.hyperSecondary(), perLeg),
        ex('dumbbell-hip-thrust', L.hyperSecondary()),
        ex('dumbbell-calf-raise', L.calves()),
        ex('dead-bug', L.bw(6, 2, 3, 45)),
      ],
    },
    {
      name: loc('Torso B', 'Upper B'),
      exercises: [
        ex('bent-over-db-row', L.hyperCompound()),
        ex('db-bench-press', L.hyperSecondary()),
        ex('seated-dumbbell-lateral-raise', L.hyperIso()),
        ex('dumbbell-face-pull', L.hyperIso()),
        ex('hammer-curl', L.hyperIso()),
        ex('overhead-tricep-extension', L.hyperIso()),
      ],
    },
    {
      name: loc('Pierna B', 'Lower B'),
      exercises: [
        ex('dumbbell-front-squat', L.hyperCompound()),
        ex('reverse-lunge', L.hyperSecondary(), perLeg),
        ex('dumbbell-romanian-deadlift', L.hyperSecondary()),
        ex('single-leg-glute-bridge', L.bw(8, 2, 3, 60), perLeg),
        ex('single-leg-calf-raise', L.calves(), perLeg),
        ex('side-plank', L.hold(20, 5, 2, 30), loc('Tiempo por lado.', 'Time per side.')),
      ],
    },
  ],
};
