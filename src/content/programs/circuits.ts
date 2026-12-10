import type { SetConfiguration } from '@/domain/types';
import type { ProgramTemplate, TemplateExercise } from './types';
import { W, loc, plan } from './presets';

/**
 * Circuit ladders: short ascending sets chained across exercises.
 * Round 1 is 3 pull-ups, 15 s, 3 push-ups, 15 s, 3 curls, 2 min; round 2 the
 * same with 4, and so on. Each exercise keeps its own ladder; the circuit only
 * changes the order and the rests (see domain/circuit.ts).
 */

/** Rung inside a circuit: short ladder with a short transition rest. */
const rung = (startReps: number, inc: number, sets: number, rest: number): Partial<SetConfiguration> => ({
  startReps,
  repIncrement: inc,
  setCount: sets,
  restSeconds: rest,
  targetRir: 2,
});

const inCircuit = (circuit: string, exercise: string, config: Partial<SetConfiguration>, notes?: { es: string; en: string }): TemplateExercise =>
  notes ? { exercise, config, notes, circuit } : { exercise, config, circuit };

const PER_LEG = loc('Repeticiones por pierna.', 'Reps per leg.');

export const escaleraEnganchada: ProgramTemplate = {
  id: 'escalera-enganchada',
  version: 1,
  name: loc('Escalera Enganchada', 'Chained Ladder'),
  summary: loc(
    'Series cortas encadenadas: 3 dominadas, 3 flexiones, 3 curls… y vuelta a empezar con 4.',
    'Short chained sets: 3 pull-ups, 3 push-ups, 3 curls… then round again with 4.',
  ),
  description: loc(
    'Tres días de cuerpo completo en circuitos. Haces una serie corta de cada ejercicio con 15 segundos entre ellos y descansas al cerrar la ronda. Cada ronda sube un peldaño. Necesitas una barra de dominadas y un par de mancuernas.',
    'Three full-body days in circuits. You do one short set of each exercise with 15 seconds between them and rest when the round closes. Every round climbs one rung. You need a pull-up bar and a pair of dumbbells.',
  ),
  goal: 'general',
  level: 'intermediate',
  weeks: 6,
  daysPerWeek: 3,
  targetMinutes: 35,
  tags: ['full_body', 'home'],
  strategy: loc(
    'Cada circuito es una escalera compartida: ronda 1 a 3 repeticiones, ronda 2 a 4, ronda 3 a 5… Entre ejercicios descansas 15 segundos y al terminar la ronda, el descanso del último ejercicio (90 a 120 segundos). Cuando completes todas las rondas con margen, el motor te propondrá una ronda más o empezar más arriba.',
    'Each circuit is a shared ladder: round 1 at 3 reps, round 2 at 4, round 3 at 5… Between exercises you rest 15 seconds, and when the round ends, the rest of the last exercise (90 to 120 seconds). When you complete every round with reserve, the engine will suggest an extra round or a higher start.',
  ),
  instructions: loc(
    'Las primeras rondas parecen fáciles: es a propósito. Mantén la técnica limpia y los 15 segundos de transición; el esfuerzo llega en las últimas rondas. Si una ronda no sale entera, apunta lo que hiciste y sigue.',
    'The first rounds feel easy on purpose. Keep the technique clean and the 15 second transitions; the effort comes in the last rounds. If a round falls short, log what you did and carry on.',
  ),
  rationale: loc(
    'Las series cortas y frecuentes acumulan mucho volumen de calidad sin llegar al fallo. Encadenar ejercicios que no compiten entre sí (tirón, empuje, brazos) deja descansar a cada músculo mientras trabajas el siguiente, así que la sesión es densa sin perder repeticiones.',
    'Short, frequent sets add up to a lot of quality volume without going to failure. Chaining exercises that do not compete (pull, push, arms) lets each muscle rest while you work the next one, so the session is dense without losing reps.',
  ),
  weekPlan: plan([2, W.base], [1, W.buildReps], [2, W.base], [1, W.deload]),
  days: [
    {
      name: loc('Día A · Tirón, empuje, bíceps', 'Day A · Pull, push, biceps'),
      exercises: [
        inCircuit('a', 'pull-up', rung(3, 1, 5, 15)),
        inCircuit('a', 'push-up', rung(3, 1, 5, 15)),
        inCircuit('a', 'bicep-curl', rung(3, 1, 5, 120)),
        inCircuit('b', 'db-goblet-squat', rung(6, 1, 4, 15)),
        inCircuit('b', 'dumbbell-romanian-deadlift', rung(6, 1, 4, 15)),
        inCircuit('b', 'lying-leg-raise', rung(4, 1, 4, 90)),
      ],
    },
    {
      name: loc('Día B · Hombro, tríceps y pierna', 'Day B · Shoulders, triceps and legs'),
      exercises: [
        inCircuit('a', 'chin-ups', rung(3, 1, 5, 15)),
        inCircuit('a', 'pike-push-ups', rung(3, 1, 5, 15)),
        inCircuit('a', 'bench-dips', rung(3, 1, 5, 120)),
        inCircuit('b', 'db-lunge', rung(4, 1, 4, 15), PER_LEG),
        inCircuit('b', 'single-leg-glute-bridge', rung(4, 1, 4, 15), PER_LEG),
        inCircuit('b', 'bicycle-crunch', rung(8, 2, 4, 90)),
      ],
    },
    {
      name: loc('Día C · Remo y pecho', 'Day C · Row and chest'),
      exercises: [
        inCircuit('a', 'bent-over-db-row', rung(4, 1, 5, 15)),
        inCircuit('a', 'db-bench-press', rung(4, 1, 5, 15)),
        inCircuit('a', 'hanging-leg-raise', rung(2, 1, 5, 120)),
        inCircuit('b', 'db-squat', rung(6, 1, 4, 15)),
        inCircuit('b', 'glute-bridge', rung(8, 2, 4, 15)),
        inCircuit('b', 'dumbbell-calf-raise', rung(8, 2, 4, 90)),
      ],
    },
  ],
};

export const enganchadaCasa: ProgramTemplate = {
  id: 'enganchada-casa',
  version: 1,
  name: loc('Enganchada en Casa', 'Chained at Home'),
  summary: loc(
    'Circuitos de escaleras cortas sin material: flexiones, sentadillas y espalda, ronda a ronda.',
    'Short ladder circuits with no equipment: push-ups, squats and back, round after round.',
  ),
  description: loc(
    'Dos sesiones por semana en casa, solo con tu cuerpo. Cada sesión son dos circuitos de escaleras: una serie corta de cada ejercicio, 15 segundos entre ellos y un descanso al cerrar la ronda.',
    'Two sessions a week at home, bodyweight only. Each session is two ladder circuits: one short set of each exercise, 15 seconds between them and a rest when the round closes.',
  ),
  goal: 'endurance',
  level: 'beginner',
  weeks: 6,
  daysPerWeek: 2,
  targetMinutes: 30,
  tags: ['full_body', 'no_equipment', 'home', 'beginner_friendly'],
  strategy: loc(
    'Ronda 1 baja (por ejemplo 2 flexiones, 4 sentadillas, 3 supermanes) y cada ronda sube un peldaño. 15 segundos entre ejercicios y 60 a 90 segundos al cerrar la ronda. Cuando completes todas las rondas con margen, el motor te propondrá empezar más arriba.',
    'Round 1 is low (for example 2 push-ups, 4 squats, 3 supermans) and every round climbs one rung. 15 seconds between exercises and 60 to 90 seconds when the round closes. When you complete every round with reserve, the engine will suggest a higher start.',
  ),
  instructions: loc(
    'Si las flexiones completas aún cuestan, hazlas con las rodillas apoyadas y mantén la escalera. Las rondas finales son las que cuentan: llega a ellas con buena técnica.',
    'If full push-ups are still hard, do them from your knees and keep the ladder. The last rounds are the ones that count: reach them with good technique.',
  ),
  rationale: loc(
    'Empezar con pocas repeticiones y subir poco a poco permite acumular volumen sin llegar agotado al principio. Alternar empuje, pierna y espalda reparte la fatiga y mantiene el ritmo de la sesión.',
    'Starting with few reps and climbing gradually lets you build volume without burning out early. Alternating push, legs and back spreads the fatigue and keeps the session moving.',
  ),
  weekPlan: plan([2, W.base], [1, W.buildReps], [2, W.base], [1, W.deload]),
  days: [
    {
      name: loc('Día A', 'Day A'),
      exercises: [
        inCircuit('a', 'push-up', rung(2, 1, 6, 15)),
        inCircuit('a', 'bodyweight-squat', rung(4, 2, 6, 15)),
        inCircuit('a', 'superman', rung(3, 1, 6, 90)),
        inCircuit('b', 'lunge', rung(3, 1, 4, 15), PER_LEG),
        inCircuit('b', 'knee-push-ups', rung(4, 1, 4, 15)),
        inCircuit('b', 'reverse-crunches', rung(4, 2, 4, 60)),
      ],
    },
    {
      name: loc('Día B', 'Day B'),
      exercises: [
        inCircuit('a', 'pike-push-ups', rung(2, 1, 6, 15)),
        inCircuit('a', 'jump-squat', rung(3, 1, 6, 15)),
        inCircuit('a', 'back-extension', rung(4, 1, 6, 90)),
        inCircuit('b', 'plank-knee-tuck', rung(4, 1, 4, 15), loc('Repeticiones por lado.', 'Reps per side.')),
        inCircuit('b', 'bird-dog', rung(3, 1, 4, 15), loc('Repeticiones por lado.', 'Reps per side.')),
        inCircuit('b', 'bodyweight-calf-raise', rung(8, 2, 4, 60)),
      ],
    },
  ],
};
