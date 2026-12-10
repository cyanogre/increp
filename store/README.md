# Publicar INCREP en Google Play

Guía paso a paso para la primera publicación en Android. Todo lo que se puede
preparar desde el código ya está en esta carpeta; lo que queda son pasos que
solo puede dar el titular de la cuenta de desarrollador.

> Play Console cambia de vez en cuando nombres y menús. Si algo no está donde
> dice esta guía, búscalo por su nombre en el buscador de la propia consola.

## Qué hay en esta carpeta

| Archivo | Para qué |
| --- | --- |
| `privacy-policy/index.html` | Política de privacidad (es + en) lista para publicar. Se genera con `npm run store:privacy` desde `src/content/legal/privacy.ts`, que es también lo que muestra la app en Ajustes → Política de privacidad. |
| `listing-es.md`, `listing-en.md` | Nombre, descripción breve y descripción completa, dentro de los límites de Play. |
| `data-safety.md` | Respuestas del formulario de Seguridad de los datos. |
| `app-content.md` | Respuestas del resto de declaraciones (incluida la de **apps de salud**), clasificación de contenido y público objetivo. |
| `graphics/icon-512.png` | Icono de alta resolución (512 × 512). `npm run store:graphics` |
| `graphics/feature-graphic.png` | Gráfico destacado (1024 × 500). `npm run store:graphics` |
| `screenshots/` | **No está en git.** Capturas de 1080 × 1920 generadas con `node scripts/store/screenshots.cjs es light` (con `npx expo start --web` arrancado). Muestran ilustraciones de RepDB, así que nunca se suben al repositorio. |

## 0. Antes de empezar (solo tú)

1. **Rellena tus datos de editor** en `src/content/legal/privacy.ts`
   (`PUBLISHER.name` y `PUBLISHER.email`). Usa un correo de contacto que no te
   importe que sea público: Play también lo muestra en la ficha. Después:
   `npm run store:privacy`.
2. **Publica la política** en una URL pública y estable. Opciones gratuitas:
   - Un repositorio **nuevo y público** en GitHub (por ejemplo
     `increp-legal`) con solo `index.html`, y GitHub Pages activado
     (Settings → Pages → rama `main`). Nunca hagas público el repositorio de la
     app.
   - Google Sites o Notion: copia el texto de la página.
3. **Revisa la licencia de RepDB** antes de publicar (uso comercial dentro de
   la app y aparición de sus ilustraciones en las capturas de la ficha). Si
   las capturas te generan duda, haz capturas de pantallas sin ilustraciones
   (Tu camino, crono, progreso).
4. **Prueba en un móvil real** el APK de `preview` o el AAB de pruebas internas:
   háptica, sonido, notificación de fin de descanso, compartir y abrir
   archivos, teclado y bordes de pantalla.

## 1. Crear la app en Play Console

Play Console → **Crear app**:

- Nombre: `INCREP: series ascendentes` (puedes cambiarlo luego).
- Idioma predeterminado: Español (España) – es-ES.
- App o juego: **App**. Gratuita o de pago: **Gratuita** (no se puede pasar
  de gratuita a de pago después).
- Acepta las declaraciones (políticas del programa y leyes de exportación de
  EE. UU.).

## 2. Requisito de pruebas cerradas (cuentas personales)

Si tu cuenta de desarrollador es **personal** y se creó después de noviembre
de 2023, Google exige, antes de poder publicar en Producción:

- Una **prueba cerrada** con al menos **12 testers** que se hayan unido,
- durante **14 días seguidos**.

Después aparece el botón **Solicitar acceso a producción**, con un pequeño
cuestionario (cómo reclutaste testers, qué feedback recibiste, por qué está
lista). Si tu cuenta es de organización, este requisito no aplica.

Cómo hacerlo: Probar y publicar → Pruebas → **Prueba cerrada** → crea una
pista, añade una lista de correos (cuentas de Google de tus testers), sube el
AAB (paso 4) y comparte el enlace de participación. Cada tester tiene que
aceptar desde ese enlace e instalar desde Play.

Mientras tanto puedes usar **Prueba interna** (hasta 100 testers, sin
revisión larga) para tus propias pruebas.

## 3. Contenido de la app (Policy → App content)

Rellena todas las secciones con las respuestas de `app-content.md` y
`data-safety.md`. Resumen:

- Política de privacidad: tu URL del paso 0.
- Acceso a la app: **toda la funcionalidad está disponible sin restricciones**
  (no hay inicio de sesión).
- Anuncios: **No**.
- Clasificación de contenido: cuestionario IARC (respuestas en
  `app-content.md`).
- Público objetivo: **18 años o más**.
- Seguridad de los datos: **no se recogen ni comparten datos**.
- Apps de salud: ver más abajo.
- Apps de noticias, gubernamentales, financieras, VPN: **No**.

## 4. Subir el primer AAB

Play acepta **AAB**, no APK. El perfil `production` de `eas.json` genera un
AAB con `versionCode` autoincrementado.

```bash
EXPO_TOKEN=... npx eas-cli@latest build --platform android --profile production
```

La **primera** subida a Play tiene que ser manual: descarga el `.aab` desde
expo.dev y súbelo en la pista (prueba interna o cerrada) → Crear versión.
Acepta **Firma de apps de Play** (Play App Signing) cuando lo pida.

Las siguientes subidas pueden hacerse con `eas submit`, que necesita una clave
de cuenta de servicio de Google Cloud con acceso a Play Console. Esa clave es
una credencial: guárdala en EAS (`eas credentials`), **nunca** en el
repositorio.

## 5. Ficha de Play Store

Crecer → Presencia en Play Store → **Ficha principal**:

- Textos: `listing-es.md` (y añade la traducción `listing-en.md`).
- Icono: `graphics/icon-512.png`.
- Gráfico destacado: `graphics/feature-graphic.png`.
- Capturas de teléfono: de 2 a 8 desde `screenshots/es-light/` (y
  `en-light/` para la ficha en inglés).
- Categoría: **Salud y bienestar** (Health & Fitness).
- Correo de contacto: el mismo que pusiste en la política.
- Sitio web: opcional; puedes poner la URL de la política.

## 6. Publicar

1. Prueba cerrada 14 días con 12 testers → Solicitar acceso a producción.
2. Producción → Crear versión → el mismo AAB (o uno nuevo) → notas de la
   versión → Revisar y publicar.
3. La primera revisión suele tardar de unos días a una semana.

## La declaración de "apps de salud"

Desde 2025 **todas** las apps de Play tienen que rellenar la declaración de
**Apps de salud** (App content → Health apps), tengan o no funciones de salud.
No es un trámite médico ni pide documentación: solo marcas qué tipo de
funciones de salud tiene la app.

Para INCREP:

- Marca **Actividad y fitness** (Activity and fitness): registra
  entrenamientos y series, temporizador, progresión y récords.
- Marca también **Nutrición y control del peso** (Nutrition and weight
  management), porque la app estima calorías y un gasto energético diario con
  una referencia "para perder grasa". Es preferible declarar de más que de
  menos; si en tu consola esa opción describe solo registro de comidas o
  dietas, puedes dejarla sin marcar, pero entonces es coherente que la ficha
  no prometa nada sobre pérdida de peso.
- **No** marques funciones médicas, de enfermedades, salud mental,
  medicación, salud reproductiva ni investigación clínica.
- Si pregunta por **Health Connect**: INCREP **no** lo usa (no tiene ese
  permiso), así que no aplica.
- Si pregunta si es un **dispositivo médico** o si está regulado: **No**. La
  app ya lo dice en la ficha, en la política y junto a la estimación de
  energía.

Implicaciones de marcarlo: la app tiene que tener una política de privacidad
accesible (ya la tiene, dentro de la app y en web), no puede presentarse como
herramienta médica ni hacer promesas de salud engañosas (la ficha no lo hace),
y la Seguridad de los datos tiene que ser coherente: los datos corporales se
quedan en el dispositivo, así que no cuentan como "recogidos".

## Permisos de Android

`app.json` bloquea los permisos que las dependencias añaden pero la app no
usa (micrófono, servicio en primer plano, superposición, almacenamiento
heredado). Así no hace falta la declaración de **servicios en primer plano**,
que exige un vídeo. Tras cada build conviene comprobar el manifiesto:

```bash
aapt2 dump permissions app.apk
```

Quedan: Internet y estado de red (los pide el propio React Native; la app no
envía nada), notificaciones, vibración, alarma tras reinicio
(`RECEIVE_BOOT_COMPLETED`, para reprogramar avisos) y los internos de las
librerías. La imagen de un ejercicio personalizado se elige con el selector de
fotos del sistema, que no necesita permiso de almacenamiento; por eso tampoco
hace falta la declaración de **permisos de fotos y vídeos**.
