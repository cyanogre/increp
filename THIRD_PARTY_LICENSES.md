# Licencias de terceros · INCREP

Este documento recoge el software, los datos y los recursos de terceros que
INCREP incluye en la aplicación, con su licencia y la forma en que se usan. La
misma información aparece dentro de la app en **Ajustes → Licencias y créditos**
(`src/ui/settings/licenses.ts`).

Mantenimiento: al añadir o quitar una dependencia de `dependencies` en
`package.json`, actualiza esta tabla y `LICENSES` en
`src/ui/settings/licenses.ts`. Las versiones de abajo corresponden a las
instaladas cuando se redactó este documento (2026-12-09).

## Datos de ejercicios · RepDB

- **Atribución obligatoria:** "Exercise data by RepDB (repdb.co)". Se muestra
  en Ajustes → Licencias y créditos y en la pantalla de licencias.
- **Licencia:** RepDB Free Tier License. Permite el uso dentro de aplicaciones,
  incluidas las comerciales, con atribución.
- **Restricciones que INCREP respeta:**
  - No se redistribuye el conjunto de datos ni uno derivado "como dataset,
    repositorio de datos o API" (término 3). Por eso los datos y las imágenes
    **no se suben a este repositorio**. Se descargan desde la distribución
    oficial de RepDB con `npm run catalog:sync`, se normalizan en carpetas
    ignoradas por git (`assets/catalog/`, `src/catalog/generated/`) y se
    empaquetan solo dentro del binario de la app. Las exportaciones de la app
    (copias, CSV, JSON) no incluyen el catálogo.
  - Las imágenes no se usan para entrenar ni alimentar modelos generativos
    (término 5).
  - No se usan archivos de `premium-samples/` (término 6).
  - **Fondo de las imágenes:** el término 4 permite redimensionar, recortar y
    recolorear las imágenes para su uso en la app. Al sincronizar,
    `scripts/catalog/background.mjs` sustituye el fondo azul liso por
    transparencia con un algoritmo determinista (color de fondo por mediana del
    borde, relleno por conectividad y desmezcla del contorno). No interviene
    ningún modelo generativo. El resultado se trata como derivado de RepDB:
    tampoco se sube al repositorio ni sale de la app.
- **Fuentes:** <https://repdb.co> · <https://github.com/RepDB/exercise-dataset>
  · <https://exercise-dataset.com>

Fuentes estudiadas y **no** incluidas:

- **wger** (AGPL-3.0): solo se consultó como referencia de dominio. No se ha
  copiado código ni datos.
- **ExerciseDB**: no se usa. Sus condiciones de explotación comercial de GIF,
  imágenes y datos no son lo bastante claras.

## Tipografía

| Recurso | Licencia | Fuente |
| --- | --- | --- |
| Lexend (familia tipográfica) | SIL Open Font License 1.1 | <https://github.com/googlefonts/lexend> |
| @expo-google-fonts/lexend 0.4.1 (paquete que la distribuye) | MIT (código) y OFL-1.1 (fuentes) | <https://github.com/expo/google-fonts> |

La OFL permite incrustar y distribuir la fuente con software comercial. La
fuente no se vende por separado.

## Software incluido en la app

| Paquete | Versión | Licencia | Repositorio |
| --- | --- | --- | --- |
| expo y módulos `expo-*` (asset, audio, constants, crypto, document-picker, file-system, font, haptics, image, image-picker, keep-awake, linking, localization, notifications, router, sharing, splash-screen, sqlite, status-bar, system-ui) | 58.x | MIT | <https://github.com/expo/expo> |
| react, react-dom | 19.3.0 | MIT | <https://github.com/facebook/react> |
| react-native | 0.88.2 | MIT | <https://github.com/facebook/react-native> |
| react-native-web | 0.21.4 | MIT | <https://github.com/necolas/react-native-web> |
| react-native-reanimated | 4.7.1 | MIT | <https://github.com/software-mansion/react-native-reanimated> |
| react-native-worklets | 0.13.0 | MIT | <https://github.com/software-mansion/react-native-reanimated> |
| react-native-gesture-handler | 3.3.0 | MIT | <https://github.com/software-mansion/react-native-gesture-handler> |
| react-native-screens | 4.31.0 | MIT | <https://github.com/software-mansion/react-native-screens> |
| react-native-svg | 15.16.0 | MIT | <https://github.com/software-mansion/react-native-svg> |
| react-native-safe-area-context | 5.11.1 | MIT | <https://github.com/AppAndFlow/react-native-safe-area-context> |
| lucide-react-native (iconos) | 1.89.0 | ISC | <https://github.com/lucide-icons/lucide> |
| i18next | 27.2.11 | MIT | <https://github.com/i18next/i18next> |
| react-i18next | 18.0.3 | MIT | <https://github.com/i18next/react-i18next> |
| zustand | 5.1.0 | MIT | <https://github.com/pmndrs/zustand> |

Estas son las dependencias directas. Revisión del árbol de producción de npm
(`npm ls --omit=dev --all`, 606 paquetes, 2026-12-09):

- La gran mayoría usa licencias permisivas: MIT (535), ISC (29), BSD-2/3,
  Apache-2.0, 0BSD, BlueOak-1.0.0, CC0-1.0, Unlicense, Python-2.0, y CC-BY-4.0
  (datos de `caniuse-lite`, usado por herramientas de build).
- Hay tres excepciones, todas herramientas de compilación que se ejecutan en
  la máquina de build y no van dentro de la app:
  - `lightningcss` (MPL-2.0), vía `@expo/metro-config`.
  - `node-forge` (doble licencia BSD-3-Clause o GPL-2.0; se elige BSD-3-Clause),
    vía `@expo/cli`.
  - `@img/sharp-wasm32`, que aparece como paquete sobrante del entorno local y
    no forma parte del grafo de dependencias.

Antes de cada publicación conviene repetir esta revisión sobre el árbol
instalado.

Herramientas solo de desarrollo, no incluidas en la app: TypeScript
(Apache-2.0), ESLint y eslint-config-expo (MIT), Vitest (MIT), sharp
(Apache-2.0; solo genera iconos y procesa el catálogo en build) y @types/*
(MIT).

## Recursos propios (no son de terceros)

- **Mascota (el perrito):** personaje diseñado por el propietario del
  proyecto. La versión de la app se ha redibujado en SVG original
  (`src/ui/mascot/art.ts`) a partir de su diseño. No procede de bancos de
  imágenes ni de generadores de terceros.
- **Ilustraciones y fondos** (`assets/illustrations/`): creados por el
  propietario del proyecto con ChatGPT a partir de su propia mascota, y
  aportados por él al repositorio. Versiones WebP generadas con
  `npm run brand:illustrations`.
- **Logotipo, icono y splash:** dibujados en SVG para el proyecto
  (`assets/brand/mark.svg`) y rasterizados con `npm run brand:icons`.
- **Patrón seigaiha y sello hanko:** el seigaiha es un motivo tradicional
  japonés de dominio público. Ambos se dibujan con código desde cero
  (`src/ui/decor/Decor.tsx`).
- **Sonidos** (`assets/sounds/*.wav`): sintetizados por código para el
  proyecto con `npm run brand:sounds` (`scripts/brand/render-sounds.mjs`):
  golpes de madera, cuerdas pulsadas (Karplus-Strong) y una campana *rin*
  con parciales inarmónicos. No contienen muestras ni proceden de librerías
  de sonidos ni de generadores de terceros.
- **Plantillas de programas oficiales** (`src/content/programs/`): redactadas
  para INCREP.
