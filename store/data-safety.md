# Seguridad de los datos (Data safety) · respuestas

Play Console → Política → Contenido de la app → **Seguridad de los datos**.

## Recogida y uso compartido

| Pregunta | Respuesta |
| --- | --- |
| ¿Tu app recoge o comparte alguno de los tipos de datos de usuario obligatorios? | **No** |

Por qué es correcto (Google lo define así en su ayuda sobre este formulario):

- "Recoger" significa **transmitir datos fuera del dispositivo**. INCREP guarda
  todo en una base de datos local y no tiene servidores ni SDK de terceros que
  envíen datos. El procesamiento en el dispositivo no es recogida.
- Las exportaciones (copia de seguridad, CSV/JSON, compartir programa) solo
  ocurren cuando el usuario lo pide y el archivo va adonde él elige. Las
  transferencias iniciadas por el usuario a un destino que él elige no cuentan
  como "compartir".
- La copia de seguridad del sistema Android la hace el sistema con la cuenta
  del usuario, no la app.

Con "No", el formulario no pide más detalles de cifrado ni de eliminación.
Aun así la app permite borrar todos los datos (Ajustes → Eliminar todos mis
datos), y lo dice la política.

## Si algún día cambia

Si se añade cualquier servicio que envíe datos (sincronización, informes de
errores, analítica…), este formulario, la política de privacidad
(`src/content/legal/privacy.ts`) y `CLAUDE.md` deben actualizarse **antes**
de publicar esa versión.
