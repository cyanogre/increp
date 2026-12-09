# INCREP

**You vs. You · Every set goes further.**

INCREP es una app de entrenamiento personal para iOS y Android, con versión web
de desarrollo, construida alrededor de las **series ascendentes**. Cada serie
pide algo más que la anterior:

```
reps(serie i) = reps iniciales + (i − 1) × incremento
```

Por ejemplo, 5 → 6 → 7 → 8. La escalera es configurable por ejercicio y
editable en cualquier momento, también a mitad de sesión.

Sin cuentas, sin red social, sin comparaciones, sin publicidad, sin analítica.
Tus datos viven en tu dispositivo y solo salen en los archivos que tú exportas.

## Qué hace

- **Hoy:** la siguiente sesión del programa activo, su progreso, los próximos
  días, los ajustes sugeridos, el último entrenamiento y los últimos 7 días.
  Puedes elegir qué bloques ver y en qué orden.
- **Biblioteca** de 708 ejercicios de RepDB, en español e inglés:
  - búsqueda tolerante a erratas;
  - filtros por músculo, grupo, equipamiento, categoría, nivel y mecánica;
  - ficha con mapa muscular y alternativas;
  - ejercicios propios.
- **Programas:**
  - plantillas oficiales inmutables (general, hipertrofia, fuerza, resistencia
    y calistenia);
  - constructor propio por días y semanas;
  - importación y exportación en JSON.
- **Entrenamiento:**
  - escalera INCREP grande y registro de una serie en un toque;
  - descanso con cuenta atrás;
  - edición, sustitución y deshacer;
  - recuperación exacta si la app se cierra.
- **Progresión transparente:** un motor determinista y local propone subir
  carga, reps o series, o mantener, y explica por qué. Nada cambia sin que lo
  aceptes, lo modifiques o lo descartes.
- **Progreso:** resumen por periodo, gráficos con vista de tabla, historial
  con calendario, récords y 1RM estimado, evolución por ejercicio y mapa
  muscular de calor por periodo.
- **Ajustes:**
  - perfil de entrenamiento y valores por defecto (unidades, incremento de
    carga, descanso, escalera);
  - perfiles de equipamiento;
  - tema claro u oscuro, idioma y tamaño de texto;
  - reducir animaciones;
  - copia de seguridad y restauración;
  - exportación CSV y JSON;
  - borrar todos los datos;
  - privacidad y licencias.
- **Bienvenida opcional:** seis preguntas, todas saltables, que sugieren
  programas compatibles con tu nivel, días, tiempo y equipamiento.
- **Mascota:** un perrito animado en SVG que respira en los descansos, levanta
  pesas al arrancar y celebra los récords. Se queda quieto si pides reducir
  animaciones.

El estado real y verificado de cada parte está en
[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

## Puesta en marcha

Requisitos: Node 22.13 o superior (los tests usan `node:sqlite`) y npm.

```bash
npm install
```

`npm install` ejecuta `postinstall`. Este paso descarga y prepara el catálogo de
RepDB; si no hay red, genera un stub para que la app compile con la biblioteca
vacía. Para descargar el catálogo a mano:

```bash
npm run catalog:sync
```

Para usar una copia local del dataset en lugar de la red:

```bash
REPDB_SOURCE_DIR=/ruta/a/exercise-dataset npm run catalog:sync
```

Arrancar en web (la forma más rápida de verlo):

```bash
npx expo start --web
```

Arrancar con Expo Go o un build de desarrollo:

```bash
npx expo start
```

La app usa módulos nativos (SQLite, notificaciones, háptica, audio). Para
probarla en un dispositivo, lo recomendable es un build de desarrollo con EAS.
EAS necesita una cuenta gratuita de Expo. La primera vez, crea `eas.json`:

```bash
npx eas-cli@latest build:configure
```

Después, lanza el build:

```bash
npx eas-cli@latest build --profile development --platform android
```

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run web` | Servidor de desarrollo en el navegador |
| `npm test` | Tests unitarios y de persistencia (Vitest con `node:sqlite`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `expo lint` |
| `npm run catalog:sync` | Descarga y normaliza el catálogo de RepDB |
| `npm run brand:icons` | Regenera icono, icono adaptativo, favicon y splash desde SVG |
| `npm run brand:illustrations` | Convierte las ilustraciones y fondos a WebP optimizado |
| `npm run brand:sounds` | Sintetiza los sonidos de la app en `assets/sounds/` |
| `npm run doctor` | `expo-doctor` |

Para añadir dependencias, usa `npx expo install <paquete>`: elige la versión
compatible con el SDK.

## Arquitectura

| Ruta | Contenido |
| --- | --- |
| `src/app/` | Pantallas (Expo Router). `(tabs)/` contiene Hoy, Programas, Ejercicios, Progreso y Ajustes. |
| `src/domain/` | Lógica pura y testeada: escaleras, progresión, récords, estadísticas, unidades y búsqueda. |
| `src/data/` | SQLite: migraciones, repositorios, importador del catálogo, copias de seguridad y exportación. |
| `src/state/` | Stores de Zustand (app, biblioteca, entrenamiento, resumen) y acciones de datos. |
| `src/content/programs/` | Plantillas oficiales y presets de equipamiento. |
| `src/ui/` | Componentes, tema (tokens claro/oscuro), gráficos, mascota y decoración. |
| `src/i18n/` | Textos en español e inglés. |
| `scripts/` | Sincronización del catálogo y generación de iconos. |

Detalles técnicos:

- **Stack:** Expo SDK 58, React Native 0.88, TypeScript estricto y Expo Router
  con rutas tipadas.
- **Persistencia:** `expo-sqlite`, que en web usa WebAssembly y requiere las
  cabeceras COOP/COEP configuradas en `metro.config.js`.
- **Animaciones:** Reanimated 4.
- **Gráficos:** `react-native-svg`, sin librería de gráficos.

## Privacidad

- Sin cuentas, servidores propios, analítica, publicidad ni rastreo.
- Las notificaciones de fin de descanso son locales. No hay push.
- Los datos solo salen del dispositivo en las copias y exportaciones que inicia
  el usuario, a través del menú de compartir del sistema o de una descarga en
  web.
- "Eliminar todos mis datos" borra sesiones, programas, récords, perfiles y
  preferencias. El catálogo de ejercicios se conserva.

## Datos y licencias

- Datos de ejercicios: **Exercise data by RepDB (repdb.co)**, bajo la RepDB
  Free Tier License. Los datos y las imágenes no se suben a este repositorio
  porque la licencia prohíbe redistribuir el dataset. Se generan en local con
  `npm run catalog:sync` y se empaquetan en la app.
- wger (AGPL) solo se ha estudiado. ExerciseDB no se usa.
- Tipografía Lexend (SIL OFL 1.1) e iconos Lucide (ISC).
- La mascota es un diseño del propietario del proyecto, redibujado en SVG
  original.

Inventario completo: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Aviso

INCREP no sustituye el consejo médico ni profesional. Consulta con un
profesional antes de empezar un programa de entrenamiento.
