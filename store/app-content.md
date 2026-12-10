# Contenido de la app · respuestas

Play Console → Política → **Contenido de la app**. Cada sección se guarda por
separado.

## Política de privacidad

La URL pública donde subas `privacy-policy/index.html`.

## Acceso a la app

**Toda la funcionalidad está disponible sin acceso especial.** No hay cuentas
ni inicio de sesión. (La primera vez se ve una bienvenida que se puede saltar.)

## Anuncios

**No, mi app no contiene anuncios.**

## Clasificación de contenido (cuestionario IARC)

- Correo: tu correo de contacto.
- Categoría: **Todos los demás tipos de apps** (no es juego, ni red social,
  ni de referencia o noticias). Si aparece "Referencia, noticias o educación",
  no es la adecuada: INCREP es una utilidad de entrenamiento.
- Violencia, miedo, sexualidad, lenguaje soez, sustancias controladas,
  apuestas: **No** a todo.
- ¿Los usuarios pueden interactuar o intercambiar contenido? **No** (exportar
  un archivo a otra app no es interacción entre usuarios dentro de la app).
- ¿Comparte la ubicación? **No**.
- ¿Permite compras digitales? **No**.
- ¿Es un navegador web o buscador? **No**.

Resultado esperado: PEGI 3 / Para todos (Everyone) o equivalente.

## Público objetivo y contenido

- Edades objetivo: **18 años o más** (solo esa franja).
  - La app da estimaciones de energía y pautas de entrenamiento pensadas para
    adultos, y lo dice la política. Elegir solo 18+ evita los requisitos de la
    Política de familias.
- ¿Atrae a niños sin querer? **No**. La mascota es un perrito, pero la ficha
  y el contenido son de entrenamiento de fuerza para adultos. Si Google lo
  pregunta, explica que no hay contenido orientado a niños.

## Apps de salud

Ver la sección "La declaración de apps de salud" en `README.md`:

- **Actividad y fitness**: sí.
- **Nutrición y control del peso**: sí (por la estimación de calorías y energía).
- Lo demás (médico, enfermedades, salud mental, medicación, salud
  reproductiva, investigación): no.
- Health Connect: no se usa.

## Otras declaraciones

| Sección | Respuesta |
| --- | --- |
| App de noticias | No |
| App gubernamental | No |
| Funciones financieras | Ninguna |
| VPN | No |
| ID de publicidad (Advertising ID) | **No** usa el ID de publicidad. Ninguna dependencia lo incluye; si una futura versión de Play lo detecta en el manifiesto, bloquea `com.google.android.gms.permission.AD_ID` en `app.json`. |
| Servicios en primer plano | No aplica: el permiso está bloqueado en `app.json`. |
| Permisos de fotos y vídeos | No aplica: se usa el selector del sistema, sin permiso de almacenamiento. |
| Permisos de alarmas exactas | No aplica. |
| Accesibilidad (AccessibilityService) | No. |
