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
| 5 · Estadísticas, historial, detalle de sesión | Pendiente | — |
| 6 · Hoy, onboarding, ajustes, copias, licencias, documentación | Pendiente | — |

Comprobaciones de la última iteración (ejecutadas, no supuestas):

- `npx vitest run` → 13 archivos, 141 tests, todos en verde.
- `npx tsc --noEmit` → solo falla la ruta tipada `/session/[id]` usada desde la
  ficha de ejercicio; la pantalla se crea en la Fase 5.
- `npx expo lint` → sin errores ni avisos.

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

## Pendiente conocido

Bloqueantes antes de publicar en tiendas:

- Pantalla de licencias en Ajustes con la atribución obligatoria de RepDB
  ("Exercise data by RepDB (repdb.co)") y `THIRD_PARTY_LICENSES.md`.
- Builds nativos (EAS) y prueba en dispositivos reales de háptica, sonido,
  notificaciones, teclado y áreas seguras.
- Fase 5 y Fase 6 completas (Hoy, Progreso, Ajustes y onboarding siguen siendo
  pantallas provisionales).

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
