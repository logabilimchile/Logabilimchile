# Activar el correo de bienvenida

> **Configurado (7 de noviembre de 2026):** bienvenida = `template_g4mja0z`, recuperación de clave = `template_a36249j`, en `js/config-correo.js`. Si conectas el sitio a GitHub y usas el servidor, pon esos mismos ID en las variables `EMAILJS_TEMPLATE_BIENVENIDA` y `EMAILJS_TEMPLATE` de Netlify.

Con esto, cada vez que alguien se registra le llega un correo de bienvenida a su correo registrado:

| Cuándo | Quién lo recibe | Qué dice |
|---|---|---|
| Un administrador crea su cuenta de negocio | El administrador | Bienvenida, ID de la cuenta (RNEG…), tipo «Administrador de negocio» y próximos pasos |
| Un cliente activa su cuenta | El cliente | Bienvenida, ID de cliente (C…), su negocio de confianza y próximos pasos |
| Un negocio registra a un cliente | El cliente | Qué negocio lo registró, ID de cliente, con o sin contrato, cupo y cómo activar su cuenta |

El diseño (hoja blanca sobre fondo gris, títulos resaltados en verde lima, el **ID dentro del mismo cuadro punteado** que muestra el sitio al registrarse, tarjetas blancas y negras con los datos de la cuenta, bloque «Ver cómo funciona» y los próximos pasos en una tarjeta negra) está en `plantillas-correo/bienvenida.html`. El sitio **solo envía los datos**, nunca el HTML. Así nadie puede usar tu cuenta de EmailJS para mandar otro contenido.

Usa la misma cuenta de EmailJS de la recuperación de clave (ver `CONFIGURAR-RECUPERACION.md`). El plan gratis permite 200 correos al mes en total.

## 1. Crear la plantilla en EmailJS

1. En https://dashboard.emailjs.com: **Email Templates → Create New Template**.
2. Pestaña **Content**:
   - **Subject**: `{{asunto}}`
   - Presiona **Edit Content → Code editor**, borra lo que haya y pega **todo** el contenido de `plantillas-correo/bienvenida.html`.
3. Panel derecho:
   - **To Email**: `{{to_email}}`
   - **From Name**: `CREDIBARRIO`
   - **Reply To**: el correo de soporte, si tienes uno.
4. **Save**. Copia el **Template ID** (por ejemplo `template_ab12cd3`).

## Sobre el logo

Los programas de correo (Gmail, Outlook, Apple Mail) **no muestran imágenes incrustadas** en el mensaje: el logo tiene que estar publicado en internet. El correo lo carga desde `https://credibarrio.netlify.app/img/logo-correo-negro.png` (logo negro, sin fondo). Para que aparezca:
1. Publica el sitio arrastrando la carpeta **`sitio-web`** a Netlify (incluye la carpeta `img`).
2. La dirección del logo y de los enlaces fijos (Ayuda, Términos, Cómo funciona) ya viene escrita en la plantilla. Si algún día cambias la dirección del sitio, reemplaza `https://credibarrio.netlify.app` en `plantillas-correo/*.html` y vuelve a pegarlas en EmailJS.
3. Algunos programas de correo ocultan las imágenes hasta que la persona presiona «Mostrar imágenes». Mientras tanto se ve el texto «CREDIBARRIO».

El logo es un PNG de 7 KB. No se usa WebP porque Outlook para Windows y otras aplicaciones de correo no lo muestran.

## 2. Activarlo

**Forma rápida (funciona aunque publiques arrastrando la carpeta):** en `js/config-correo.js` pega el Template ID en `templateBienvenida`:

```js
templateBienvenida: "template_ab12cd3"
```

**Forma más segura (recomendada, si el sitio está conectado a GitHub):** en Netlify, en **Site configuration → Environment variables**, agrega:

| Variable | Valor |
|---|---|
| `EMAILJS_TEMPLATE_BIENVENIDA` | el Template ID |

Las demás variables (`EMAILJS_SERVICE`, `EMAILJS_PUBLIC`, `EMAILJS_PRIVATE`, `FIREBASE_API_KEY`, `SITIO_URL`) son las mismas de la recuperación de clave. Luego **Deploys → Trigger deploy**.

Con el servidor activo, el correo:
- se envía solo al correo **guardado en la cuenta** (no a uno que venga del navegador);
- se envía **una sola vez** por registro (queda anotado en la colección `correos`);
- solo sale para registros de las últimas 24 horas.

Para comprobarlo, abre `https://TU-SITIO/.netlify/functions/bienvenida`: debe mostrar `"correo":true`.

Si el servidor no está activo, el sitio usa la forma rápida desde el navegador. Si ninguna está configurada, el registro funciona igual, solo que sin correo.
