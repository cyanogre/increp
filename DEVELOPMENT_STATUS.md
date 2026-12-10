# INCREP · Estado del desarrollo

Última actualización: 2026-12-09 · Rama `claude/elegant-thompson-rccv5q`

Este documento refleja lo que **funciona y está verificado**, no lo planificado.
"Verificado en web" significa recorrido real con Playwright sobre el servidor de
desarrollo (Chromium, 390×844, es-ES) con capturas revisadas. Nada se ha probado
todavía en un dispositivo iOS/Android físico ni en un build nativo.

## Resumen por fases

| Fase | Estado | Verificación |
| --- | --- | --- |
| 1 · Fundamentos (dominio, SQLite, migraciones, importador RepDB, i18n) | Hecha | Tests unitarios y de persistencia |
| 2 · Biblioteca de ejercicios | Hecha | Tests + recorrido web |
| 3 · Programas (plantillas oficiales, constructor, import/export) | Hecha | Tests + recorrido web |
| 4 · Entrenamiento y resumen | Hecha (ver límites) | Tests + 3 recorridos web |
| 5 · Estadísticas, historial, detalle de sesión | Hecha | Tests + recorrido web |
| 6 · Hoy, onboarding, ajustes, copias, licencias, documentación | Hecha | Tests + recorridos web (claro y oscuro) |

Comprobaciones de la última iteración (ejecutadas, no supuestas):

- `npx vitest run` → 21 archivos, 198 tests, todos en verde.
- `npx tsc --noEmit` → sin errores.
- `npx expo lint` → sin errores ni avisos.
- Recorridos web sin errores de consola:
  - bienvenida completa → Hoy → Ajustes → Licencias, en tema claro y oscuro;
  - ciclo de datos: registrar una sesión, crear la copia, exportar CSV y
    JSON, borrar todo, restaurar la copia y comprobar que vuelven el programa,
    la siguiente sesión y el ajuste sugerido.

## Perfil corporal y tipografía (detalle)

Implementado y probado en web:

- **Perfil corporal opcional:** sexo, altura, peso y año de nacimiento, en la
  bienvenida (paso 3) y en Ajustes → Sobre ti. Se guarda solo en el
  dispositivo y se incluye en las copias.
- **Calorías por sesión** en el resumen:
  - MET de cada ejercicio de RepDB, ponderado por series hechas;
  - con sexo, edad, altura y peso se usa el MET corregido (Mifflin-St Jeor),
    y si falta algún dato, el MET estándar;
  - se muestra siempre como estimación.
- **IMC** solo como referencia, con la advertencia de que no distingue músculo
  de grasa.
- Lógica en `src/domain/body.ts`, con tests.
- **Tipografía Lexend** (SIL OFL 1.1) en lugar de Nunito: más legible para
  números a simple vista durante la serie.

## Tu camino (RPG), gelatina, crono y tarjeta de sellos (detalle)

Implementado, con tests, y recorrido en web en claro y en oscuro:

- **Tu camino** (`/character`, tarjeta en Hoy y bloque de XP en el resumen):
  - XP por terminar sesiones, series hechas, escaleras y circuitos completos y
    récords. Niveles con rangos de judo: del 10.º kyū (cinturón blanco) al
    1.º dan (cinturón negro) y más allá.
  - Seis atributos (Empuje, Tirón, Pierna, Núcleo, Brazos y Constancia) en un
    hexágono, con la misma información en lista para lectores de pantalla.
  - 14 sellos (*hanko*) con la fecha en que se consiguieron.
  - Todo se **deriva** de las sesiones completadas y de los récords
    (`src/domain/rpg.ts`, `recordImprovementsBySession`). No hay tablas nuevas
    ni migraciones, las copias no cambian y borrar una sesión recalcula todo.
  - Sin manipulación: sin rachas, vidas, moneda ni notificaciones. Descansar
    nunca quita nada y Constancia cuenta semanas activas en total, no
    seguidas.
- **Tarjeta de sellos:** el calendario (Progreso → Historial y Tu camino) pone
  un sello por día entrenado: ✓ normal, ↻ circuito completo y ★ récord. Los
  sellos son trazos SVG, no texto, para no depender de glifos de una fuente.
- **Gelatina** (`src/ui/motion/jelly.tsx`): los botones, botones de icono y
  chips se aplastan al pulsarlos y rebotan al soltarlos con muelles poco
  amortiguados. Los chips tiemblan al seleccionarse y los elementos nuevos
  entran con rebote. Medido en web: ×1,04 × 0,93 al pulsar, estirón al soltar
  y vuelta a 1. Con "Reducir movimiento" no se anima nada.
- **Crono de descanso:** esfera con marcas de segundos, arco que se vacía,
  respiración lenta y dígitos que saltan como gelatina en los últimos 5 s.
- **Perrito:** en web cada capa animada redondeaba a píxel por su cuenta y el
  dibujo "vibraba". Ahora las capas se componen en la GPU (`willChange`).

## Escaleras en circuito y fondo de las imágenes (detalle)

Implementado, con tests, y recorrido en web en claro y en oscuro:

- **Circuitos ("escaleras enganchadas"):** varios ejercicios seguidos pueden
  compartir circuito. Se entrenan por rondas: 3 dominadas, 15 s, 3 flexiones,
  15 s, 3 curls, 2 min, y vuelta a empezar con 4.
  - Cada ejercicio conserva su escalera; el circuito solo cambia el orden y los
    descansos. El descanso de cada ejercicio es la transición y el del último
    marca el descanso entre rondas (si un ejercicio acaba antes, al cerrar la
    ronda se usa igualmente el descanso de ronda).
  - Lógica pura en `src/domain/circuit.ts` y en `completeSet` de
    `src/domain/workout.ts` (`nextInCircuit`, `circuitRound`).
  - Migración 2 (`circuit_ladders`): columna `circuit` en `program_exercises` y
    `session_exercises`. Las copias antiguas siguen siendo legibles (columna
    nula = sin circuito). Exportar/importar programas conserva los circuitos.
  - Constructor: "Enganchar con el siguiente" / "Separar del siguiente" entre
    ejercicios. Mover un ejercicio lo saca de su circuito.
  - Entrenamiento: insignia "Ronda X de N · ejercicio Y de Z"; el descanso
    indica el siguiente ejercicio del circuito. Vista del día: grupo con
    rondas y descansos.
  - Plantillas oficiales nuevas: **Escalera Enganchada** (barra y mancuernas,
    3 días) y **Enganchada en Casa** (sin material, 2 días).
- **Fondo de las imágenes de RepDB:** el fondo azul se elimina al sincronizar
  el catálogo (`scripts/catalog/background.mjs`, determinista, permitido por
  el término 4 de la licencia). Las ilustraciones se ven sobre papel *washi*
  (`palette.mediaFrame`). La animación inicio/final hace un fundido cruzado
  para que no se transparenten las dos poses.

## Ilustraciones, movimiento y objetivo de pérdida de grasa (detalle)

Implementado y revisado en web, en claro y en oscuro:

- **Movimiento de los ejercicios:** la ficha y la pantalla de entrenamiento
  alternan las dos imágenes de RepDB (posición inicial y final) con un
  fundido en bucle (`ExerciseImage animate`). Si "Reducir movimiento" está
  activo se muestra la posición inicial quieta.
- **Ilustraciones del propietario** (`assets/illustrations/`), optimizadas a
  WebP con `npm run brand:illustrations` (de 10,3 MB a 0,7 MB):
  - GIF animados en las opciones de la bienvenida, los estados vacíos y las
    portadas de las plantillas;
  - fondos tipo *wallpaper* (claro y oscuro) en Hoy, Entrenamiento libre,
    las cabeceras de las pestañas, el descanso y el resumen.
  - Las animaciones se detienen con "Reducir movimiento"; son decorativas y
    quedan ocultas a los lectores de pantalla.
- **Objetivo "Perder grasa"** en la bienvenida, Ajustes y el constructor. Las
  recomendaciones priorizan plantillas de resistencia y generales.

## Sonidos, sin máquinas, zonas prioritarias y energía (detalle)

Implementado, con tests, y recorrido en web en claro y en oscuro:

- **Sonidos propios** sintetizados con `npm run brand:sounds`: toque de
  madera en botones, selección en chips y pestañas, interruptores, serie
  hecha, cuenta atrás de los 3 últimos segundos del descanso, campana de fin
  de descanso, deshacer, fin de sesión y récord. Ajustes: "Sonidos" y
  "Sonidos de los botones". Se mezclan con la música y respetan el modo
  silencio. En web se comprobó que se cargan los ficheros; falta oírlos en
  un dispositivo real.
- **Sin máquinas:**
  - perfil "Gimnasio sin máquinas" (pesas libres, bancos, barras y
    accesorios), también en la bienvenida;
  - filtro rápido "Sin máquinas" en la biblioteca;
  - "Adaptar a mi material": propone sustitutos que trabajan los mismos
    músculos, sin subir más de un nivel de dificultad, y el usuario elige
    cuáles acepta en una hoja de revisión. Se ofrece al usar una plantilla y
    en el detalle de un programa incompatible.
- **Zonas prioritarias** (hasta dos: pecho, espalda, brazos, abdomen,
  glúteos, piernas) en la bienvenida y en Ajustes. Suben en las
  recomendaciones las plantillas que más series les dedican, y al usar una
  plantilla se propone añadir una serie a esos ejercicios.
- **Plantillas para perder grasa:** "Quema Libre" (gimnasio sin máquinas) y
  "Quema en Casa" (sin material). Los tests comprueban que no usan máquinas.
- **Calorías:** en vivo durante el entreno, en el detalle de cada sesión, el
  total del periodo en Progreso y la estimación por sesión en las tarjetas
  de plantillas. En Ajustes → Sobre ti, una guía diaria estimada: gasto en
  reposo, mantenimiento, rango para perder grasa o ganar músculo, y
  proteína. Lleva la advertencia de que no sustituye a un profesional.

## Fase 6 · Acabado (detalle)

Implementado y probado en web:

- **Bienvenida** (`/onboarding`):
  - aparece en el primer arranque y se puede saltar en un toque;
  - seis preguntas: objetivo, experiencia, equipamiento, días, tiempo y
    preferencias, y al final programas recomendados;
  - la recomendación (`src/ui/onboarding/recommend.ts`, con tests) descarta
    plantillas con equipamiento incompatible, de nivel superior, con más días
    de los disponibles o con más de 10 minutos sobre el tiempo elegido;
  - el equipamiento elegido activa el perfil correspondiente;
  - se puede repetir desde Ajustes.
- **Hoy:**
  - saludo según la hora y fecha larga;
  - tarjeta principal con mascota: retomar la sesión abierta, siguiente día
    del programa con "Empezar" y "Cambiar día", o "Sin programa activo";
  - bloques: progreso del programa, próximas sesiones, ajustes sugeridos,
    último entrenamiento, últimos 7 días y entrenamiento libre;
  - los bloques visibles y su orden se configuran en Ajustes.
- **Ajustes:**
  - perfil de entrenamiento;
  - valores por defecto: unidades kg/lb (las cargas se guardan en kg),
    incremento de carga, descanso, escalera, recomendaciones de progresión,
    techo de reps, sonidos, vibración, notificación de descanso (solo nativo)
    y pantalla encendida;
  - perfiles de equipamiento: crear, editar, activar y borrar, conservando
    siempre al menos uno;
  - tema, idioma, inicio de semana, métricas visibles y pantalla de inicio;
  - tamaño de texto y reducir animaciones.
- **Datos:**
  - copia de seguridad JSON (sin catálogo);
  - restauración atómica con confirmación; rechaza copias de una versión más
    nueva y archivos no válidos;
  - exportación del historial en CSV (con protección contra inyección de
    fórmulas) y en JSON;
  - "Eliminar todos mis datos" con confirmación: tras borrar, la app vuelve a
    la bienvenida.
- **Privacidad y licencias:**
  - sección de privacidad con la mascota;
  - atribución de RepDB, versión del catálogo y créditos;
  - pantalla `/licenses` con enlaces;
  - aviso médico y versión de la app.
- **Documentación:** `README.md`, `CLAUDE.md` y `THIRD_PARTY_LICENSES.md`,
  con la revisión de licencias del árbol de dependencias de producción.

Solo comprobado por tipos (sin prueba en dispositivo):

- Compartir archivos con `expo-sharing` y elegir la copia con
  `expo-document-picker` en iOS/Android. En web se usan descarga y selector
  de archivos, y sí están probados.
- Permiso de notificaciones al activar el aviso de fin de descanso.

## Fase 4 · Entrenamiento (detalle)

Implementado y probado en web:

- Pantalla `/workout`: escalera INCREP grande con estados por serie, registro
  de reps/carga/RIR/molestia con botones grandes, "Hecho" en un toque,
  descanso con cuenta atrás, ±15 s y saltar, siguiente serie anunciada.
- Editar cualquier serie tocando su peldaño (objetivo si está pendiente,
  resultado si ya está registrada), omitir, rehacer, eliminar pendientes,
  añadir series, cambiar descanso o carga de las series restantes, notas por
  ejercicio y por sesión, sustituir ejercicio (selector de alternativas),
  saltar o quitar ejercicio, añadir ejercicios durante la sesión.
- Deshacer (pila en memoria) y aviso "Serie registrada · Deshacer".
- Pausa/reanudar: el tiempo y el descanso se congelan.
- Autoguardado en SQLite tras cada acción y **recuperación exacta** tras
  recargar la app (verificado recargando a mitad de sesión).
- Barra persistente "entrenamiento en curso" sobre las pestañas para volver a
  una sesión minimizada.
- Finalizar antes de tiempo con confirmación: las series pendientes se guardan
  como no realizadas y no cuentan como fallo. Descartar guarda la sesión como
  abandonada (no cuenta para el programa).
- Resumen `/summary`: duración, series, reps, volumen registrado, comparación
  con la sesión equivalente anterior (mismo día de programa), récords nuevos o
  primeras marcas, recomendaciones con Aceptar / Modificar / Descartar y
  explicación, motivos de "Mantener" visibles, RPE de sesión opcional.

Solo comprobado por tipos (sin prueba en dispositivo):

- Pantalla siempre encendida (`expo-keep-awake`), vibración (`expo-haptics`),
  sonido de fin de descanso (`expo-audio`, sonido propio generado) y
  notificación local de fin de descanso (`expo-notifications`, sin push).
  En web estas funciones no hacen nada por diseño.

## Fase 5 · Progreso (detalle)

Implementado y probado en web:

- Pestaña Progreso con cuatro vistas:
  - **Resumen** por periodo (7 días, 30 días, 3 meses, 12 meses o rango
    personalizado con calendario): sesiones, series, reps, volumen y tiempo;
    gráfico de barras por día/semana/mes con selector de métrica y tabla de
    datos; mapa muscular de calor por periodo (toque un músculo para ver su
    valor) con series por grupo y frecuencia semanal; RPE y RIR medios; grado
    de cumplimiento del programa activo.
  - **Historial**: calendario mensual con días entrenados, filtro por día y
    sesiones agrupadas por mes.
  - **Ejercicios**: búsqueda y acceso a la evolución de cada ejercicio.
  - **Récords**: mejores marcas por ejercicio; el 1RM se marca como estimación.
- Evolución por ejercicio (`/stats/[id]`): carga máxima, 1RM estimado, mejor
  serie, volumen, reps; tendencia, récords y sesiones.
- Detalle de sesión (`/session/[id]`): series registradas, comparación con la
  anterior equivalente, edición de resultados, RPE y notas; eliminar sesión.
  Editar o borrar recalcula los récords.
- Los gráficos siguen una sola convención (barras ≤24 px, líneas de 2 px,
  rejilla fina, lectura del punto seleccionado, vista de tabla accesible).

Convenciones visibles en la app: una serie cuenta 1 para músculos principales y
0,5 para secundarios; el 1RM usa Epley con series de hasta 12 reps.

## Rediseño visual (estética japonesa)

- Paleta propia, sin relación con la anterior: papel *kinari* y tinta *sumi*
  (cálidos en lugar de blanco/negro puros), acento caqui (*kaki*), índigo
  (*ai*) para información, *matcha* para éxito y carmesí (*beni*) para peligro,
  distinto del acento. Tema claro y oscuro; contraste AA comprobado con script
  para todos los pares de texto. Rampa del mapa de calor validada con el
  validador de dataviz (monótona, un solo tono, extremo claro ≥ 2:1).
- Tipografía (hoy Lexend, SIL OFL 1.1), sin mayúsculas forzadas.
  Esquinas más suaves, botones en píldora, marca de color en los títulos de
  sección. Se retiran Barlow Condensed e Inter.
- Mascota: el perrito del autor redibujado en SVG original
  (`src/ui/mascot/art.ts`), con borde tipo pegatina para leerse en ambos temas.
  Poses animadas con Reanimated: descansando (respira, resopla, sueña con una
  mancuerna) en el descanso y estados vacíos; levantando (repeticiones,
  esfuerzo, sudor) en el arranque; celebrando (banzai, destellos) en el
  resumen. Sin movimiento si el sistema o la app piden reducir animaciones
  (verificado en web con `prefers-reduced-motion`).
- Detalles: patrón *seigaiha* (dominio público, dibujado desde cero) y sello
  *hanko* "PR" para récords. Icono y splash regenerados con el nuevo estilo.
- El tema por defecto sigue al sistema (antes forzaba oscuro).

## Pendiente conocido

Bloqueantes antes de publicar en tiendas (guía completa en `store/README.md`):

- Rellenar `PUBLISHER` en `src/content/legal/privacy.ts`, regenerar
  `store/privacy-policy/index.html` (`npm run store:privacy`) y publicarla en
  una URL pública (solo el propietario).
- Prueba en dispositivos reales del AAB/APK de EAS: háptica, sonido,
  notificaciones, compartir y abrir archivos, teclado y áreas seguras.
- Prueba cerrada de Play (12 testers, 14 días) si la cuenta es personal.
- Revisión legal final de la licencia de RepDB por el propietario antes de
  publicar, incluidas las capturas de la ficha.

Preparado para la publicación (verificado):

- Política de privacidad en la app (Ajustes → Política de privacidad, ruta
  `/privacy`) y en HTML estático, desde una sola fuente es/en. Verificada en
  web en claro y oscuro, sin errores de consola.
- `store/`: textos de ficha es/en dentro de los límites de Play, respuestas de
  Seguridad de los datos y del resto de Contenido de la app (incluida la
  declaración de apps de salud), icono 512 y gráfico destacado 1024×500
  (`npm run store:graphics`), y capturas 1080×1920 con
  `scripts/store/screenshots.cjs` (ignoradas por git: muestran RepDB).
- `app.json` bloquea permisos que la app no usa (micrófono, servicio en primer
  plano, superposición, almacenamiento) y la versión pasa a 1.0.0.
- EAS: `eas.json` con perfiles `preview` (APK) y `production` (AAB).

Ilustraciones animadas: `scripts/brand/harmonize-gifs.py` iguala los colores
planos entre fotogramas de los GIF (la deriva media baja en todos; p. ej.
`program-gym` 3,1 → 1,0) con una paleta común sin tramado. Copias de la app
regeneradas con `npm run brand:illustrations`. Revisado a ojo en
`focus-abs` y `program-gym`.

Mejoras abiertas:

- Oír los sonidos en dispositivos reales y ajustar volúmenes.

- Reordenar ejercicios por arrastre en el constructor (hoy: subir/bajar).
- Prueba visual del flujo de importación de programas.
- La pila de deshacer no sobrevive a un cierre de la app (el estado sí).

## Decisiones relevantes

- **RepDB** es la única fuente del catálogo. Sus datos e imágenes no se suben
  al repositorio (la licencia prohíbe redistribuir el dataset); se descargan y
  normalizan con `npm run catalog:sync` y se empaquetan en el binario.
- **wger** (AGPL) solo se ha estudiado; no se copia código ni datos.
  **ExerciseDB** no se usa.
- Sin cuentas, analítica, publicidad ni servicios externos: todo es local.
- El motor de progresión propone; nada cambia sin aceptación explícita y las
  plantillas oficiales nunca se modifican.
