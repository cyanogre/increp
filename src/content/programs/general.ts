import type { ProgramTemplate } from './types';
import { L, W, ex, loc, plan } from './presets';

/** Full body in the gym for people who are starting out. */
export const baseTotal: ProgramTemplate = {
  id: 'base-total',
  version: 1,
  name: loc('Base Total', 'Total Foundation'),
  summary: loc(
    'Cuerpo completo en el gimnasio para empezar con buen pie.',
    'Full-body gym plan to start on solid ground.',
  ),
  description: loc(
    'Tres sesiones de cuerpo completo con máquinas, mancuernas y polea. Escaleras cortas con mucho margen para aprender la técnica y encontrar tus cargas sin prisa.',
    'Three full-body sessions with machines, dumbbells and cables. Short ladders with plenty of reserve so you can learn the technique and find your loads without rushing.',
  ),
  goal: 'general',
  level: 'beginner',
  weeks: 8,
  daysPerWeek: 3,
  targetMinutes: 35,
  tags: ['full_body', 'gym', 'beginner_friendly'],
  strategy: loc(
    'Cada ejercicio sube 1 repetición por serie (por ejemplo 6-7-8) con la misma carga. Cuando completes la escalera con el margen previsto, el motor de progresión te propondrá un pequeño aumento de carga y tú decides si lo aceptas. La semana 4 empieza cada escalera una repetición más arriba y la semana 8 es de descarga: una serie menos y el 90 % de la carga.',
    'Each exercise adds 1 rep per set (for example 6-7-8) at the same load. When you complete the ladder with the planned reserve, the progression engine will suggest a small load increase and you decide whether to accept it. Week 4 starts every ladder one rep higher and week 8 is a deload: one set fewer and 90% of the load.',
  ),
  instructions: loc(
    'Elige en la primera sesión una carga que te permita terminar la última serie con unas 3 repeticiones en reserva. Descansa lo indicado y prioriza la técnica sobre la carga. Si un ejercicio no está disponible, sustitúyelo por una alternativa del mismo grupo muscular.',
    'In the first session pick a load that lets you finish the last set with about 3 reps in reserve. Rest as indicated and favour technique over load. If an exercise is not available, swap it for an alternative that trains the same muscles.',
  ),
  rationale: loc(
    'Tres sesiones de cuerpo completo permiten practicar cada patrón (sentadilla, bisagra de cadera, empuje y tracción) varias veces por semana, que es lo que más acelera el aprendizaje técnico al principio. Las máquinas y mancuernas reducen la complejidad sin renunciar a ejercicios básicos.',
    'Three full-body sessions let you practise every pattern (squat, hip hinge, push and pull) several times a week, which is what speeds up technical learning the most at the start. Machines and dumbbells reduce complexity without giving up the fundamental movements.',
  ),
  weekPlan: plan([3, W.base], [1, W.buildReps], [3, W.base], [1, W.deload]),
  days: [
    {
      name: loc('Día A', 'Day A'),
      exercises: [
        ex('db-goblet-squat', L.beginner(8)),
        ex('db-bench-press', L.beginner(6)),
        ex('lat-pulldown', L.beginner(8)),
        ex('dumbbell-romanian-deadlift', L.beginner(8)),
        ex('plank', L.hold(20, 10, 3, 45)),
      ],
    },
    {
      name: loc('Día B', 'Day B'),
      exercises: [
        ex('leg-press', L.beginner(8)),
        ex('seated-cable-row', L.beginner(8)),
        ex('dumbbell-shoulder-press', L.beginner(6)),
        ex('leg-curl', L.beginner(8)),
        ex('dead-bug', L.bw(6, 2, 3, 45)),
      ],
    },
    {
      name: loc('Día C', 'Day C'),
      exercises: [
        ex('reverse-lunge', L.beginner(6), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('chest-press-machine', L.beginner(8)),
        ex('single-arm-db-row', L.beginner(8), loc('Repeticiones por brazo.', 'Reps per arm.')),
        ex('face-pull', L.hyperIso()),
        ex('standing-calf-raise', L.calves()),
        ex('side-plank', L.hold(15, 5, 2, 30), loc('Tiempo por lado.', 'Time per side.')),
      ],
    },
  ],
};

/** Full body at home with a pair of adjustable dumbbells and a bench. */
export const casaMancuernas: ProgramTemplate = {
  id: 'casa-mancuernas',
  version: 1,
  name: loc('Casa con mancuernas', 'Dumbbells at Home'),
  summary: loc(
    'Cuerpo completo en casa con mancuernas y un banco.',
    'Full body at home with dumbbells and a bench.',
  ),
  description: loc(
    'Tres sesiones completas que solo necesitan un par de mancuernas ajustables y un banco plano. Combina ejercicios a dos piernas y a una pierna para sacar partido a cargas moderadas.',
    'Three complete sessions that only need a pair of adjustable dumbbells and a flat bench. Mixes bilateral and single-leg work to make the most of moderate loads.',
  ),
  goal: 'general',
  level: 'intermediate',
  weeks: 8,
  daysPerWeek: 3,
  targetMinutes: 45,
  tags: ['full_body', 'home', 'dumbbells'],
  strategy: loc(
    'Los ejercicios principales usan escaleras de 6-7-8-9 y los accesorios de 8-10-12. Con mancuernas los saltos de carga son grandes, así que primero se progresa en repeticiones: el motor te propondrá empezar la escalera una repetición más arriba antes de cambiar de mancuerna. Semanas 3 y 6 con algo menos de reserva; la semana 8 es de descarga.',
    'Main lifts use 6-7-8-9 ladders and accessories 8-10-12. Dumbbell load jumps are large, so progress comes from reps first: the engine will suggest starting the ladder one rep higher before moving to heavier dumbbells. Weeks 3 and 6 run with a little less reserve; week 8 is a deload.',
  ),
  instructions: loc(
    'Ajusta las mancuernas antes de cada ejercicio para no perder tiempo de descanso. En los ejercicios a una pierna o un brazo, completa todas las repeticiones de un lado antes de cambiar.',
    'Set up the dumbbells before each exercise so you do not lose rest time. On single-leg or single-arm exercises, finish all reps on one side before switching.',
  ),
  rationale: loc(
    'En casa la carga máxima es limitada; las variantes unilaterales (sentadilla búlgara, remo a un brazo, zancada) multiplican la dificultad con el mismo peso. Repartir el trabajo en tres días mantiene las sesiones por debajo de una hora.',
    'At home the maximum load is limited; single-side variations (Bulgarian split squat, one-arm row, lunges) make the same weight much harder. Spreading the work across three days keeps sessions under an hour.',
  ),
  weekPlan: plan([2, W.base], [1, W.build], [2, W.base], [1, W.build], [1, W.base], [1, W.deload]),
  days: [
    {
      name: loc('Día A', 'Day A'),
      exercises: [
        ex('db-goblet-squat', L.hyperCompound()),
        ex('db-bench-press', L.hyperCompound()),
        ex('single-arm-db-row', L.hyperSecondary(), loc('Repeticiones por brazo.', 'Reps per arm.')),
        ex('dumbbell-romanian-deadlift', L.hyperSecondary()),
        ex('lateral-raise', L.hyperIso()),
        ex('dead-bug', L.bw(6, 2, 3, 45)),
      ],
    },
    {
      name: loc('Día B', 'Day B'),
      exercises: [
        ex('bulgarian-split-squat', L.beginner(6), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('dumbbell-shoulder-press', L.hyperCompound()),
        ex('bent-over-db-row', L.hyperCompound()),
        ex('dumbbell-hip-thrust', L.hyperSecondary()),
        ex('hammer-curl', L.hyperIso()),
        ex('overhead-tricep-extension', L.hyperIso()),
      ],
    },
    {
      name: loc('Día C', 'Day C'),
      exercises: [
        ex('dumbbell-front-squat', L.hyperSecondary()),
        ex('push-up', L.bw(6, 2, 4, 75)),
        ex('chest-supported-db-row', L.hyperSecondary()),
        ex('reverse-lunge', L.hyperSecondary(), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('db-skull-crusher', L.hyperIso()),
        ex('dumbbell-calf-raise', L.calves()),
      ],
    },
  ],
};

/** No equipment at all: floor and bodyweight only. */
export const sinMaterial: ProgramTemplate = {
  id: 'sin-material',
  version: 1,
  name: loc('Sin material', 'No Equipment'),
  summary: loc('Solo tu peso corporal, en cualquier sitio.', 'Just your bodyweight, anywhere.'),
  description: loc(
    'Tres sesiones de cuerpo completo sin ningún material: piernas, empuje, cadena posterior y core. Pensado para empezar en casa, de viaje o al aire libre.',
    'Three full-body sessions with no equipment at all: legs, pushing, posterior chain and core. Built for starting at home, while travelling or outdoors.',
  ),
  goal: 'general',
  level: 'beginner',
  weeks: 6,
  daysPerWeek: 3,
  targetMinutes: 30,
  tags: ['full_body', 'no_equipment', 'home', 'beginner_friendly'],
  strategy: loc(
    'Sin carga externa, la progresión llega por repeticiones y por variantes más difíciles. Las escaleras suben de 2 en 2 (por ejemplo 6-8-10) y los isométricos suben 10 segundos por serie. Cuando la última serie se vuelva fácil, el motor propondrá empezar más arriba; cuando llegues muy alto, prueba una variante más exigente desde la ficha del ejercicio.',
    'With no external load, progress comes from reps and harder variations. Ladders rise by 2 (for example 6-8-10) and holds add 10 seconds per set. When the last set becomes easy the engine will suggest starting higher; once reps get very high, try a harder variation from the exercise page.',
  ),
  instructions: loc(
    'Usa una esterilla o una superficie cómoda. Si las flexiones de rodillas se quedan cortas, cámbialas por flexiones completas. Mantén un ritmo controlado: sin carga, la calidad de cada repetición marca la diferencia.',
    'Use a mat or a comfortable surface. If knee push-ups get too easy, switch to full push-ups. Keep a controlled tempo: without load, the quality of each rep makes the difference.',
  ),
  rationale: loc(
    'El peso corporal cubre bien piernas, empuje y core. La tracción es la parte difícil sin material: aquí se trabaja la cadena posterior con extensiones y puentes. Si consigues una barra de dominadas, el programa de calistenia es el siguiente paso natural.',
    'Bodyweight covers legs, pushing and core well. Pulling is the hard part without equipment: here the posterior chain is trained with extensions and bridges. If you get access to a pull-up bar, the calisthenics program is the natural next step.',
  ),
  weekPlan: plan([2, W.base], [1, W.buildReps], [2, W.base], [1, W.deload]),
  days: [
    {
      name: loc('Día A', 'Day A'),
      exercises: [
        ex('bodyweight-squat', L.bw(10, 2, 3, 60)),
        ex('knee-push-ups', L.bw(6, 2, 3, 60)),
        ex('superman', L.bw(8, 2, 3, 45)),
        ex('glute-bridge', L.bw(10, 2, 3, 45)),
        ex('plank', L.hold(20, 10, 3, 45)),
      ],
    },
    {
      name: loc('Día B', 'Day B'),
      exercises: [
        ex('split-squat', L.bw(6, 2, 3, 60), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('push-up', L.bw(4, 2, 3, 75)),
        ex('back-extension', L.bw(8, 2, 3, 45)),
        ex('bird-dog', L.bw(6, 2, 3, 30), loc('Repeticiones por lado.', 'Reps per side.')),
        ex('side-plank', L.hold(15, 5, 2, 30), loc('Tiempo por lado.', 'Time per side.')),
      ],
    },
    {
      name: loc('Día C', 'Day C'),
      exercises: [
        ex('walking-lunge', L.bw(6, 2, 3, 60), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('pike-push-ups', L.bw(3, 1, 3, 75)),
        ex('single-leg-glute-bridge', L.bw(6, 2, 3, 45), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('reverse-plank', L.hold(15, 10, 3, 45)),
        ex('dead-bug', L.bw(6, 2, 3, 45)),
        ex('bodyweight-calf-raise', L.bw(12, 3, 3, 45)),
      ],
    },
  ],
};

/** Two short gym sessions per week for busy weeks. */
export const express30: ProgramTemplate = {
  id: 'express-30',
  version: 1,
  name: loc('Express 30', 'Express 30'),
  summary: loc('Dos sesiones de menos de 30 minutos a la semana.', 'Two sessions of under 30 minutes a week.'),
  description: loc(
    'Para semanas con poco tiempo: dos sesiones de cuerpo completo con cuatro ejercicios cada una. Lo imprescindible para mantener fuerza y masa muscular.',
    'For busy weeks: two full-body sessions with four exercises each. The essentials to maintain strength and muscle.',
  ),
  goal: 'general',
  level: 'beginner',
  weeks: 8,
  daysPerWeek: 2,
  targetMinutes: 25,
  tags: ['full_body', 'short', 'gym', 'beginner_friendly'],
  strategy: loc(
    'Tres series por ejercicio con escaleras de 8-9-10 y descansos contenidos. Las semanas 4 y 7 se trabaja con algo menos de reserva. Las recomendaciones del motor se centran en la carga para no alargar las sesiones.',
    'Three sets per exercise with 8-9-10 ladders and moderate rests. Weeks 4 and 7 run with a little less reserve. Engine recommendations focus on load so sessions do not get longer.',
  ),
  instructions: loc(
    'Prepara el material del siguiente ejercicio durante el descanso. Si un día tienes aún menos tiempo, puedes quitar la última serie de cada ejercicio: la sesión se sigue registrando con normalidad.',
    'Set up the next exercise during the rest. If you have even less time one day, drop the last set of each exercise: the session is still logged normally.',
  ),
  rationale: loc(
    'Con dos sesiones semanales, cada patrón principal (sentadilla o prensa, bisagra, empuje horizontal y vertical, tracción) aparece al menos una vez. Es un volumen bajo pero suficiente para mantener y, al principio, progresar.',
    'With two sessions a week every main pattern (squat or press, hinge, horizontal and vertical push, pull) appears at least once. It is a low volume, but enough to maintain and, at first, to progress.',
  ),
  weekPlan: plan([3, W.base], [1, W.build], [2, W.base], [1, W.build], [1, W.deload]),
  days: [
    {
      name: loc('Sesión 1', 'Session 1'),
      exercises: [
        ex('leg-press', { startReps: 8, repIncrement: 1, setCount: 3, restSeconds: 90, targetRir: 2 }),
        ex('db-bench-press', { startReps: 8, repIncrement: 1, setCount: 3, restSeconds: 90, targetRir: 2 }),
        ex('lat-pulldown', { startReps: 8, repIncrement: 1, setCount: 3, restSeconds: 75, targetRir: 2 }),
        ex('plank', L.hold(20, 10, 2, 30)),
      ],
    },
    {
      name: loc('Sesión 2', 'Session 2'),
      exercises: [
        ex('dumbbell-romanian-deadlift', { startReps: 8, repIncrement: 1, setCount: 3, restSeconds: 90, targetRir: 2 }),
        ex('seated-cable-row', { startReps: 8, repIncrement: 1, setCount: 3, restSeconds: 75, targetRir: 2 }),
        ex('machine-shoulder-press', { startReps: 8, repIncrement: 1, setCount: 3, restSeconds: 75, targetRir: 2 }),
        ex('cable-crunch', { startReps: 10, repIncrement: 2, setCount: 2, restSeconds: 45, targetRir: 2 }),
      ],
    },
  ],
};

/** High-rep ladders with short rests to build muscular endurance. */
export const resistencia: ProgramTemplate = {
  id: 'resistencia-muscular',
  version: 1,
  name: loc('Resistencia muscular', 'Muscular Endurance'),
  summary: loc('Escaleras largas y descansos cortos.', 'Long ladders and short rests.'),
  description: loc(
    'Tres sesiones de cuerpo completo con escaleras de muchas repeticiones (10-12-14-16) y descansos de 30 a 45 segundos. Mejora la capacidad de trabajo sin necesidad de cargas altas.',
    'Three full-body sessions with high-rep ladders (10-12-14-16) and 30 to 45 second rests. Builds work capacity without heavy loads.',
  ),
  goal: 'endurance',
  level: 'intermediate',
  weeks: 6,
  daysPerWeek: 3,
  targetMinutes: 30,
  tags: ['full_body', 'gym'],
  strategy: loc(
    'Las cargas son ligeras y la escalera sube 2 repeticiones por serie. La progresión principal es empezar más arriba: las semanas 3 y 5 añaden una repetición al inicio de cada escalera. La última semana reduce una serie para consolidar.',
    'Loads are light and the ladder adds 2 reps per set. The main progression is starting higher: weeks 3 and 5 add one rep at the bottom of every ladder. The last week removes one set to consolidate.',
  ),
  instructions: loc(
    'Elige cargas con las que puedas completar la última serie con dos repeticiones en reserva. Respeta los descansos cortos; si necesitas más, auméntalos desde la pantalla de entrenamiento sin culpa: queda registrado.',
    'Choose loads that let you complete the last set with two reps in reserve. Keep rests short; if you need more, extend them from the workout screen without guilt: it is recorded.',
  ),
  rationale: loc(
    'Las series largas con descansos breves mejoran la resistencia local del músculo y la tolerancia al esfuerzo. Alternar tren inferior, empuje y tracción permite descansar cada zona mientras trabaja la siguiente.',
    'Long sets with short rests improve local muscular endurance and effort tolerance. Alternating lower body, pushing and pulling lets each area recover while the next one works.',
  ),
  weekPlan: plan([2, W.base], [1, W.buildReps], [1, W.base], [1, W.buildReps], [1, W.deload]),
  days: [
    {
      name: loc('Día A', 'Day A'),
      exercises: [
        ex('leg-press', L.endurance(10, 2, 4)),
        ex('push-up', L.endurance(6, 2, 4)),
        ex('seated-cable-row', L.endurance(10, 2, 4)),
        ex('walking-lunge', L.endurance(8, 2, 3), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('plank', L.hold(30, 10, 3, 30)),
      ],
    },
    {
      name: loc('Día B', 'Day B'),
      exercises: [
        ex('db-goblet-squat', L.endurance(10, 2, 4)),
        ex('chest-press-machine', L.endurance(10, 2, 4)),
        ex('lat-pulldown', L.endurance(10, 2, 4)),
        ex('kettlebell-swing', L.endurance(10, 4, 3)),
        ex('side-plank', L.hold(20, 5, 2, 30), loc('Tiempo por lado.', 'Time per side.')),
      ],
    },
    {
      name: loc('Día C', 'Day C'),
      exercises: [
        ex('step-ups', L.endurance(8, 2, 3), loc('Repeticiones por pierna.', 'Reps per leg.')),
        ex('dumbbell-shoulder-press', L.endurance(8, 2, 3)),
        ex('single-arm-db-row', L.endurance(10, 2, 3), loc('Repeticiones por brazo.', 'Reps per arm.')),
        ex('burpees', L.endurance(4, 2, 3)),
        ex('reverse-crunches', L.endurance(8, 2, 3)),
      ],
    },
  ],
};
