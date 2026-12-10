@AGENTS.md

# INCREP · notas para agentes

INCREP es una app de entrenamiento personal (Expo SDK 58, React Native 0.88,
TypeScript, Expo Router) centrada en las series ascendentes:
reps(i) = inicio + (i − 1) × incremento. Las escaleras pueden engancharse en
circuito (A₁ B₁ C₁ → A₂ B₂ C₂…): series cortas, transición breve y descanso
largo al cerrar la ronda (`src/domain/circuit.ts`). Filosofía: "You vs. You · Every set
goes further". No hay funciones sociales ni mecánicas de manipulación.

Consulta antes de trabajar:

- `DEVELOPMENT_STATUS.md`: qué funciona y está verificado, y qué falta.
- `README.md`: puesta en marcha, scripts y arquitectura.
- `THIRD_PARTY_LICENSES.md`: licencias.

## Reglas del proyecto (no negociables)

- **Catálogo:** RepDB es la única fuente. Sus datos e imágenes **nunca** se
  suben al repositorio (licencia, término 3). Se generan con
  `npm run catalog:sync` en carpetas ignoradas por git. Nunca alimentes
  modelos generativos con sus imágenes. La atribución "Exercise data by RepDB
  (repdb.co)" debe seguir visible en Ajustes y en `/licenses`.
- **wger** es AGPL: no copies su código ni sus datos. **ExerciseDB** no se usa.
- **Recursos:** no añadas fotos, ilustraciones, sonidos ni fuentes sin una
  licencia comercial verificada. Al añadir una dependencia, actualiza
  `THIRD_PARTY_LICENSES.md` y `src/ui/settings/licenses.ts`.
- **Privacidad:**
  - Sin analítica, publicidad, rastreo ni servicios de pago.
  - Ningún dato sale del dispositivo sin una acción explícita del usuario
    (compartir o descargar).
  - Sin credenciales en el repositorio.
- **Progresión:** el motor (`src/domain/progression.ts`) solo propone. Nada
  cambia sin aceptación explícita. Las plantillas oficiales son inmutables;
  el usuario trabaja sobre copias.
- **Cambios no destructivos:**
  - Las migraciones de `src/data/migrations.ts` solo se añaden al final de
    `MIGRATIONS`. Nunca se edita una ya publicada.
  - El formato de copia (`src/data/backup.ts`) debe poder leer copias de
    versiones anteriores.

## Dónde va cada cosa

| Necesito… | Ruta |
| --- | --- |
| Una pantalla nueva | `src/app/` (solo pantallas; nada de componentes ahí) |
| Lógica pura (cálculos, reglas) | `src/domain/`, con tests en `src/domain/__tests__/` |
| Acceso a SQLite | `src/data/repos/`. Las funciones reciben `db` y no conocen React. |
| Estado global o acciones | `src/state/` (Zustand) |
| UI reutilizable | `src/ui/components/` (Button, Txt, Surface, ListRow, Chip, Segmented, Stepper…) |
| Colores, tipografía, espaciado | `src/ui/theme/tokens.ts`. Nunca escribas colores sueltos en pantallas. |
| Textos | `src/i18n/es.ts` y `src/i18n/en.ts`, siempre los dos |

## Diseño

- **Estética japonesa cálida:**
  - Papel *kinari* y tinta *sumi*.
  - Acento caqui (`palette.accent`); para texto de acento, `palette.accentText`.
  - Índigo para información, matcha para éxito y carmesí para peligro.
  - Tipografía Lexend: usa las variantes de `Txt`, no `fontFamily` a mano.
  - Botones en píldora.
- **Tema:** claro y oscuro, siempre los dos. Comprueba el contraste AA del
  texto nuevo en ambos.
- **Mascota (`src/ui/mascot/`):**
  - Es el perrito del propietario del proyecto, en SVG propio.
  - El arte es solo datos (`art.ts`); `Mascot.tsx` lo anima con Reanimated.
  - Respeta `reduceMotion` del tema: la mascota se dibuja quieta si está
    activo.
  - Es decorativa: no transmite información y queda oculta a los lectores de
    pantalla.
- **Decoración:** `Seigaiha` y `Hanko` (`src/ui/decor/Decor.tsx`), con
  moderación.
- **Accesibilidad:**
  - Objetivos táctiles de 44 pt como mínimo.
  - Etiquetas en los botones de solo icono.
  - Los gráficos ofrecen una vista de tabla.
  - El texto escala con el ajuste de tamaño.
- **En web:** no anides botones (un `Pressable` dentro de otro `Pressable`
  produce `<button>` anidados). Coloca la acción secundaria al lado.

## Verificación antes de dar algo por hecho

Ejecuta los cuatro pasos:

```bash
npx tsc --noEmit
```

```bash
npx expo lint
```

```bash
npx vitest run
```

Por último, un recorrido real en web: `npx expo start --web` y Playwright, o
un navegador. Revisa también la consola y, si hay UI nueva, haz capturas en
claro y en oscuro.

Notas:

- Con `CI=1`, Expo Router no genera los tipos de rutas. Arranca el servidor
  sin esa variable.
- En la primera ejecución la app abre la bienvenida (`/onboarding`). En los
  recorridos automáticos, pulsa `onboarding-skip`.
- No declares terminada una función que solo tenga interfaz. No inventes
  resultados de pruebas. Actualiza `DEVELOPMENT_STATUS.md` con lo verificado.
- No ejecutes Prettier sobre el proyecto: no hay configuración y el estilo de
  la casa usa líneas anchas. ESLint (`eslint-config-expo`) es la referencia.
