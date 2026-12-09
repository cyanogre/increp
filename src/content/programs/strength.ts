import type { ProgramTemplate } from './types';
import { L, W, ex, loc, plan } from './presets';

/** Barbell strength with short ladders, long rests and a peaking block. */
export const fuerzaBase: ProgramTemplate = {
  id: 'fuerza-base',
  version: 1,
  name: loc('Fuerza Base', 'Strength Base'),
  summary: loc('Barra, escaleras cortas y descansos largos.', 'Barbell, short ladders and long rests.'),
  description: loc(
    'Tres días centrados en sentadilla, press de banca, peso muerto y press militar. Escaleras cortas con la misma carga (por ejemplo 2-3-4-5) para acumular repeticiones pesadas de calidad.',
    'Three days built around the squat, bench press, deadlift and overhead press. Short ladders at the same load (for example 2-3-4-5) to accumulate quality heavy reps.',
  ),
  goal: 'strength',
  level: 'intermediate',
  weeks: 9,
  daysPerWeek: 3,
  targetMinutes: 45,
  tags: ['gym'],
  strategy: loc(
    'Semanas 1 a 3 de base: la carga sube cuando completas la escalera con el margen previsto. Semanas 4 a 6 con una repetición menos en reserva. Semanas 7 y 8 de pico: escaleras una repetición más cortas y un 5 % más de carga. La semana 9 es de descarga.',
    'Weeks 1 to 3 are base weeks: load goes up when you complete the ladder with the planned reserve. Weeks 4 to 6 run with one rep less in reserve. Weeks 7 and 8 are peak weeks: ladders one rep shorter and 5% more load. Week 9 is a deload.',
  ),
  instructions: loc(
    'Haz las dos series de aproximación antes de cada básico (50 % y 75 % de la carga de trabajo). Descansa al menos tres minutos entre series pesadas. Usa un rack con seguros o un compañero en sentadilla y press de banca.',
    'Do both ramp-up sets before each main lift (50% and 75% of the working load). Rest at least three minutes between heavy sets. Use a rack with safety bars or a spotter for squats and bench press.',
  ),
  rationale: loc(
    'Las escaleras cortas reparten las repeticiones pesadas en series pequeñas, lo que mantiene la técnica estable y la fatiga controlada. El bloque de pico permite expresar la fuerza acumulada antes de descargar.',
    'Short ladders split heavy reps into small sets, which keeps technique stable and fatigue under control. The peak block lets you express the strength you built before deloading.',
  ),
  weekPlan: plan([3, W.base], [3, W.build], [2, W.peak], [1, W.deload]),
  days: [
    {
      name: loc('Día A · Sentadilla', 'Day A · Squat'),
      exercises: [
        ex('squat', L.strength(2, 4)),
        ex('bench-press', L.strength(2, 4)),
        ex('barbell-row', { startReps: 5, repIncrement: 1, setCount: 3, restSeconds: 120, targetRir: 2 }),
        ex('plank', L.hold(30, 10, 3, 60)),
      ],
    },
    {
      name: loc('Día B · Peso muerto', 'Day B · Deadlift'),
      exercises: [
        ex('deadlift', L.strength(1, 4)),
        ex('seated-barbell-overhead-press', L.strength(2, 4)),
        ex('pull-up', { startReps: 2, repIncrement: 1, setCount: 4, restSeconds: 120, targetRir: 2 }),
        ex('hanging-knee-raise', L.bw(6, 2, 3, 60)),
      ],
    },
    {
      name: loc('Día C · Volumen', 'Day C · Volume'),
      exercises: [
        ex('front-squat', L.strength(3, 3)),
        ex('close-grip-bench-press', L.strength(3, 3, false)),
        ex('pendlay-row', L.strength(3, 3, false)),
        ex('romanian-deadlift', { startReps: 5, repIncrement: 1, setCount: 3, restSeconds: 120, targetRir: 2 }),
        ex('side-plank', L.hold(20, 10, 2, 45), loc('Tiempo por lado.', 'Time per side.')),
      ],
    },
  ],
};

/** Progressive calisthenics with a pull-up bar and a dip station. */
export const calistenia: ProgramTemplate = {
  id: 'calistenia-progresiva',
  version: 1,
  name: loc('Calistenia progresiva', 'Progressive Calisthenics'),
  summary: loc('Barra de dominadas, paralelas y tu peso.', 'Pull-up bar, dip bars and your bodyweight.'),
  description: loc(
    'Tres sesiones de calistenia con dominadas, fondos, flexiones avanzadas y trabajo de pierna a una pierna. Escaleras cortas de muchas series para sumar repeticiones de calidad.',
    'Three calisthenics sessions with pull-ups, dips, advanced push-ups and single-leg work. Short ladders with many sets to add up quality reps.',
  ),
  goal: 'calisthenics',
  level: 'intermediate',
  weeks: 8,
  daysPerWeek: 3,
  targetMinutes: 40,
  tags: ['calisthenics'],
  strategy: loc(
    'Las dominadas y los fondos usan escaleras de 2-3-4-5-6: muchas series cortas en lugar de pocas al fallo. Las semanas 4 y 7 empiezan cada escalera una repetición más arriba. Cuando la escalera completa te sobre, pasa a la variante más difícil desde la ficha del ejercicio.',
    'Pull-ups and dips use 2-3-4-5-6 ladders: many short sets rather than a few to failure. Weeks 4 and 7 start every ladder one rep higher. When the full ladder feels easy, move to a harder variation from the exercise page.',
  ),
  instructions: loc(
    'Puedes hacerlo en un parque de calistenia o con una barra en casa y unas paralelas. Si aún no haces dominadas completas, sustitúyelas por dominadas negativas o remo invertido con la opción de sustituir.',
    'You can run it in a calisthenics park or with a home bar and dip bars. If you cannot do full pull-ups yet, replace them with negative pull-ups or inverted rows using the substitute option.',
  ),
  rationale: loc(
    'En calistenia la carga es tu peso, así que la progresión llega con más repeticiones totales y variantes más exigentes. Las escaleras cortas acumulan volumen sin llegar al fallo, lo que protege la técnica de los ejercicios de tracción.',
    'In calisthenics the load is your bodyweight, so progress comes from more total reps and harder variations. Short ladders accumulate volume without reaching failure, which protects technique on pulling exercises.',
  ),
  weekPlan: plan([3, W.base], [1, W.buildReps], [2, W.base], [1, W.buildReps], [1, W.deload]),
  days: [
    {
      name: loc('Día A · Tirón y empuje', 'Day A · Pull and push'),
      exercises: [
        ex('pull-up', L.cali(2, 5, 120)),
        ex('dips', L.cali(3, 4, 120)),
        ex('pike-push-ups', L.cali(3, 3, 90)),
        ex('hanging-knee-raise', L.bw(6, 2, 3, 60)),
        ex('hollow-body-hold', L.hold(15, 5, 3, 45)),
      ],
    },
    {
      name: loc('Día B · Pierna, escápulas y core', 'Day B · Legs, scapulae and core'),
      exercises: [
        ex('scapular-pull-ups', L.bw(6, 2, 3, 60)),
        ex('jump-squat', L.bw(6, 2, 3, 75)),
        ex('split-squat', L.bw(8, 2, 3, 60), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('single-leg-glute-bridge', L.bw(8, 2, 3, 45), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('single-leg-calf-raise', L.calves(), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('hanging-leg-raise', L.bw(4, 2, 3, 60)),
        ex('side-plank', L.hold(20, 10, 2, 30), loc('Tiempo por lado.', 'Time per side.')),
      ],
    },
    {
      name: loc('Día C · Variantes', 'Day C · Variations'),
      exercises: [
        ex('chin-ups', L.cali(2, 5, 120)),
        ex('straight-bar-dips', L.cali(2, 4, 120)),
        ex('diamond-push-ups', L.bw(4, 2, 3, 75)),
        ex('archer-push-ups', L.cali(2, 3, 90), loc('Repeticiones por lado.', 'Reps per side.')),
        ex('dead-hang', L.hold(20, 10, 3, 60)),
      ],
    },
  ],
};
