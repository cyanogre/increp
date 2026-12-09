import type { ProgramTemplate } from './types';
import { L, W, ex, loc, plan } from './presets';

/**
 * Fat loss with free weights only (no machines): full-body density work.
 * Strength exercises keep the muscle while the deficit does the rest; short
 * rests and a conditioning finisher raise the energy cost of each session.
 */
export const quemaLibre: ProgramTemplate = {
  id: 'quema-libre',
  version: 1,
  name: loc('Quema Libre', 'Free-Weight Burn'),
  summary: loc(
    'Perder grasa con pesas libres, sin máquinas.',
    'Fat loss with free weights, no machines.',
  ),
  description: loc(
    'Tres sesiones de cuerpo completo con mancuernas, kettlebell, banco y barra de dominadas. Descansos cortos y un final de acondicionamiento en cada sesión.',
    'Three full-body sessions with dumbbells, a kettlebell, a bench and a pull-up bar. Short rests and a conditioning finisher every session.',
  ),
  goal: 'fat_loss',
  level: 'beginner',
  weeks: 8,
  daysPerWeek: 3,
  targetMinutes: 40,
  tags: ['full_body', 'gym'],
  strategy: loc(
    'Escaleras de repeticiones medias-altas (por ejemplo 10-12-14) con descansos de 45 a 60 segundos. Cuando completes una escalera con margen, el motor te propondrá subir la carga. La semana 4 empieza cada escalera más arriba y la semana 8 es de descarga.',
    'Medium-to-high rep ladders (for example 10-12-14) with 45 to 60 second rests. When you complete a ladder with reserve, the engine will suggest a heavier load. Week 4 starts every ladder higher and week 8 is a deload.',
  ),
  instructions: loc(
    'Elige cargas que te dejen 2 o 3 repeticiones en reserva en la última serie. Mantén los descansos: forman parte del estímulo. El final de acondicionamiento se hace a ritmo alto pero con buena técnica.',
    'Pick loads that leave 2 or 3 reps in reserve on the last set. Keep the rests: they are part of the stimulus. Do the finisher at a high pace but with good technique.',
  ),
  rationale: loc(
    'Para perder grasa lo decisivo es el déficit calórico; el entrenamiento de fuerza ayuda a conservar el músculo mientras tanto. Los ejercicios multiarticulares con descansos cortos y un final metabólico aumentan el gasto de cada sesión sin depender de máquinas.',
    'For fat loss the deciding factor is the calorie deficit; strength training helps keep your muscle meanwhile. Compound lifts with short rests and a metabolic finisher raise the energy cost of each session without relying on machines.',
  ),
  weekPlan: plan([3, W.base], [1, W.buildReps], [3, W.base], [1, W.deload]),
  days: [
    {
      name: loc('Día A', 'Day A'),
      exercises: [
        ex('db-goblet-squat', L.endurance(10, 2, 3)),
        ex('bent-over-db-row', L.endurance(10, 2, 3)),
        ex('push-up', L.bw(6, 2, 3, 45)),
        ex('kettlebell-swing', L.endurance(12, 2, 4)),
        ex('mountain-climbers', L.bw(16, 4, 3, 30), loc('Repeticiones totales, contando ambas piernas.', 'Total reps, counting both legs.')),
        ex('plank', L.hold(25, 10, 3, 30)),
      ],
    },
    {
      name: loc('Día B', 'Day B'),
      exercises: [
        ex('dumbbell-romanian-deadlift', L.endurance(10, 2, 3)),
        ex('dumbbell-shoulder-press', L.endurance(8, 2, 3)),
        ex('chin-ups', L.cali(2, 4, 75)),
        ex('dumbbell-split-squat', L.endurance(8, 2, 3), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('burpees', L.bw(5, 1, 4, 45)),
        ex('bicycle-crunch', L.bw(12, 4, 3, 30)),
      ],
    },
    {
      name: loc('Día C', 'Day C'),
      exercises: [
        ex('kettlebell-goblet-lunge', L.endurance(8, 2, 3), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('db-bench-press', L.endurance(8, 2, 3)),
        ex('renegade-row', L.bw(6, 2, 3, 60), loc('Repeticiones por brazo.', 'Reps per arm.')),
        ex('dumbbell-clean-and-press', L.endurance(6, 2, 3)),
        ex('jump-squat', L.bw(8, 2, 3, 45)),
        ex('side-plank', L.hold(20, 5, 2, 30), loc('Tiempo por lado.', 'Time per side.')),
      ],
    },
  ],
};

/** Fat loss at home with no equipment: short bodyweight circuits. */
export const quemaCasa: ProgramTemplate = {
  id: 'quema-casa',
  version: 1,
  name: loc('Quema en Casa', 'Home Burn'),
  summary: loc(
    'Perder grasa en casa, solo con tu cuerpo, en menos de media hora.',
    'Fat loss at home, bodyweight only, in under half an hour.',
  ),
  description: loc(
    'Tres sesiones cortas que alternan fuerza con peso corporal y ejercicios de cardio sin impacto excesivo. Sin material y sin salir de casa.',
    'Three short sessions alternating bodyweight strength with cardio moves. No equipment and no need to leave home.',
  ),
  goal: 'fat_loss',
  level: 'beginner',
  weeks: 6,
  daysPerWeek: 3,
  targetMinutes: 25,
  tags: ['full_body', 'no_equipment', 'home', 'short'],
  strategy: loc(
    'Escaleras con saltos de 2 o 4 repeticiones y descansos de 30 a 45 segundos. Cuando completes una escalera con margen, el motor te propondrá empezarla más arriba. La semana 3 sube una repetición y la última semana es de descarga.',
    'Ladders that jump 2 or 4 reps with 30 to 45 second rests. When you complete a ladder with reserve, the engine will suggest starting it higher. Week 3 adds a rep and the last week is a deload.',
  ),
  instructions: loc(
    'Si los saltos te molestan, haz la versión sin salto (por ejemplo, sentadilla normal en lugar de sentadilla con salto). Respira de forma constante y para si notas mareo.',
    'If jumping bothers you, do the non-jumping version (for example, a regular squat instead of a jump squat). Breathe steadily and stop if you feel dizzy.',
  ),
  rationale: loc(
    'Sesiones cortas y frecuentes son más fáciles de mantener, y la constancia es lo que más pesa al perder grasa. Combinar fuerza con peso corporal y ejercicios de cardio eleva el gasto sin necesitar material.',
    'Short, frequent sessions are easier to stick to, and consistency matters most when losing fat. Pairing bodyweight strength with cardio moves raises energy use with no equipment needed.',
  ),
  weekPlan: plan([2, W.base], [1, W.buildReps], [2, W.base], [1, W.deload]),
  days: [
    {
      name: loc('Día A', 'Day A'),
      exercises: [
        ex('jumping-jacks', L.bw(20, 5, 3, 30)),
        ex('bodyweight-squat', L.bw(12, 2, 3, 45)),
        ex('knee-push-ups', L.bw(6, 2, 3, 45)),
        ex('superman', L.bw(10, 2, 3, 30)),
        ex('high-plank', L.hold(20, 10, 3, 30)),
      ],
    },
    {
      name: loc('Día B', 'Day B'),
      exercises: [
        ex('high-knees', L.bw(20, 4, 3, 30), loc('Repeticiones totales, contando ambas piernas.', 'Total reps, counting both legs.')),
        ex('walking-lunge', L.bw(6, 2, 3, 45), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('inchworm', L.bw(4, 1, 3, 45)),
        ex('back-extension', L.bw(10, 2, 3, 30)),
        ex('bicycle-crunch', L.bw(12, 4, 3, 30)),
      ],
    },
    {
      name: loc('Día C', 'Day C'),
      exercises: [
        ex('mountain-climbers', L.bw(16, 4, 3, 30), loc('Repeticiones totales, contando ambas piernas.', 'Total reps, counting both legs.')),
        ex('jump-squat', L.bw(6, 2, 3, 45)),
        ex('push-up', L.bw(4, 2, 3, 45)),
        ex('glute-bridge', L.bw(12, 2, 3, 30)),
        ex('burpees', L.bw(4, 1, 3, 45)),
        ex('bird-dog', L.bw(6, 2, 3, 30), loc('Repeticiones por lado.', 'Reps per side.')),
      ],
    },
  ],
};
