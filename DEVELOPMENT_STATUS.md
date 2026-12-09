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
| 6 · Hoy, onboarding, ajustes, copias, licencias, documentación | Pendiente | — |

Comprobaciones de la última iteración (ejecutadas, no supuestas):

- `npx vitest run` → 16 archivos, 160 tests, todos en verde.
- `npx tsc --noEmit` → sin errores.
- `npx expo lint` → sin errores ni avisos.
- Recorrido web: registrar una sesión, revisar Progreso (resumen, historial,
  ejercicios, récords), estadísticas de un ejercicio. Sin errores de consola.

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
- Tipografía Nunito (SIL OFL 1.1), redondeada, sin mayúsculas forzadas.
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

Bloqueantes antes de publicar en tiendas:

- Pantalla de licencias en Ajustes con la atribución obligatoria de RepDB
  ("Exercise data by RepDB (repdb.co)") y `THIRD_PARTY_LICENSES.md`.
- Builds nativos (EAS) y prueba en dispositivos reales de háptica, sonido,
  notificaciones, teclado y áreas seguras.
- Fase 6 completa (Hoy, Ajustes y onboarding siguen siendo pantallas
  provisionales).

Mejoras abiertas:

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
