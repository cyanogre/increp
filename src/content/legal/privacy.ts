/**
 * Privacy policy: one source for the in-app screen (/privacy) and the public
 * web page (`npm run store:privacy` → store/privacy-policy/index.html).
 * Google Play requires it in both places. Keep it true to what the app does:
 * if a feature starts sending data anywhere, this text must change first.
 */
import type { Localized } from '../programs/types';

/** Publisher details shown in the policy. Fill these in before publishing. */
export const PUBLISHER = {
  /** Your name or your company's name. */
  name: '',
  /** A contact email (it will be public, also on the Play listing). */
  email: '',
};

export const PRIVACY_UPDATED = '2026-12-10';

export interface PolicySection {
  title: Localized;
  body: Localized[];
}

const loc = (es: string, en: string): Localized => ({ es, en });

export const PRIVACY_INTRO: Localized = loc(
  'INCREP es una app de entrenamiento que funciona sin cuenta y sin conexión. Esta política explica qué datos maneja la app y qué ocurre con ellos. En resumen: tus datos se quedan en tu dispositivo y nadie más, tampoco nosotros, tiene acceso a ellos.',
  'INCREP is a training app that works without an account and offline. This policy explains what data the app handles and what happens to it. In short: your data stays on your device and nobody else, including us, has access to it.',
);

export const PRIVACY_SECTIONS: PolicySection[] = [
  {
    title: loc('Qué datos guarda la app', 'What data the app stores'),
    body: [
      loc(
        'Lo que registras al usarla: entrenamientos y series, programas, récords personales, ajustes, ejercicios personalizados y, si eliges una, la imagen de un ejercicio personalizado.',
        'What you record while using it: workouts and sets, programs, personal records, settings, custom exercises and, if you pick one, the image of a custom exercise.',
      ),
      loc(
        'Datos corporales opcionales (peso, altura, sexo y año de nacimiento). Solo se usan para estimar las calorías de tus sesiones y una guía de energía orientativa. Puedes dejarlos en blanco.',
        'Optional body data (weight, height, sex and year of birth). They are only used to estimate the calories of your sessions and an indicative energy guide. You can leave them blank.',
      ),
    ],
  },
  {
    title: loc('Dónde se guardan', 'Where it is stored'),
    body: [
      loc(
        'Solo en una base de datos local de tu dispositivo. INCREP no tiene servidores, no usa cuentas y no se conecta a internet para funcionar.',
        'Only in a local database on your device. INCREP has no servers, uses no accounts and does not connect to the internet to work.',
      ),
      loc(
        'Si tienes activada la copia de seguridad del sistema (por ejemplo, la de Android en tu cuenta de Google), el sistema puede incluir los datos de la app en esa copia. La gestiona el proveedor del sistema con tu cuenta y tu configuración, no INCREP.',
        'If you have system backup turned on (for example, Android backup to your Google account), the system may include the app data in that backup. It is handled by the system provider under your account and settings, not by INCREP.',
      ),
    ],
  },
  {
    title: loc('Qué no hacemos', 'What we do not do'),
    body: [
      loc(
        'No recogemos, vendemos ni compartimos tus datos. No hay publicidad, analítica, rastreo, perfiles ni servicios de terceros que reciban información sobre ti o sobre tu uso de la app.',
        'We do not collect, sell or share your data. There is no advertising, analytics, tracking, profiling or third-party service receiving information about you or your use of the app.',
      ),
    ],
  },
  {
    title: loc('Cuando tú exportas', 'When you export'),
    body: [
      loc(
        'Puedes exportar una copia de seguridad o tu historial (CSV o JSON) y compartir programas. Solo ocurre cuando tú lo pides, y el archivo va adonde tú elijas (por ejemplo, otra app o tu almacenamiento). A partir de ahí se aplica la política de ese destino.',
        'You can export a backup or your history (CSV or JSON) and share programs. This only happens when you ask for it, and the file goes wherever you choose (for example, another app or your storage). From then on, that destination’s policy applies.',
      ),
    ],
  },
  {
    title: loc('Permisos', 'Permissions'),
    body: [
      loc(
        'Notificaciones: para avisarte cuando termina un descanso con la app en segundo plano. Vibración y sonido: respuesta al tocar y al completar series. Fotos: solo si eliges una imagen para un ejercicio personalizado; la app usa el selector del sistema y únicamente recibe la imagen que eliges.',
        'Notifications: to tell you when a rest ends while the app is in the background. Vibration and sound: feedback when tapping and completing sets. Photos: only if you pick an image for a custom exercise; the app uses the system picker and only receives the image you choose.',
      ),
    ],
  },
  {
    title: loc('Borrar tus datos', 'Deleting your data'),
    body: [
      loc(
        'En Ajustes → Eliminar todos mis datos se borra todo de forma inmediata. Desinstalar la app también elimina sus datos del dispositivo. Como no tenemos copia de nada, no hay nada más que borrar por nuestra parte.',
        'Settings → Delete all my data erases everything immediately. Uninstalling the app also removes its data from the device. Since we keep no copy of anything, there is nothing else to delete on our side.',
      ),
    ],
  },
  {
    title: loc('Salud y edad', 'Health and age'),
    body: [
      loc(
        'INCREP no es un dispositivo médico. Las calorías, la guía de energía y las propuestas de progresión son estimaciones orientativas, no consejo médico. Consulta a un profesional si tienes dudas sobre tu salud. La app está pensada para personas adultas.',
        'INCREP is not a medical device. Calories, the energy guide and progression suggestions are indicative estimates, not medical advice. Ask a professional if you have questions about your health. The app is intended for adults.',
      ),
    ],
  },
  {
    title: loc('Contenido de terceros', 'Third-party content'),
    body: [
      loc(
        'Los datos e ilustraciones de ejercicios proceden de RepDB (repdb.co) y van incluidos en la app. Mostrarlos no implica ninguna conexión con RepDB ni envío de datos.',
        'Exercise data and illustrations come from RepDB (repdb.co) and are bundled with the app. Showing them involves no connection to RepDB and no data sent.',
      ),
    ],
  },
  {
    title: loc('Cambios y contacto', 'Changes and contact'),
    body: [
      loc(
        'Si esta política cambia, la nueva versión se publicará aquí con su fecha. Para cualquier pregunta, escríbenos al correo indicado abajo.',
        'If this policy changes, the new version will be published here with its date. For any question, write to the email below.',
      ),
    ],
  },
];
