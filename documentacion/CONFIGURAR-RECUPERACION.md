# Activar el envío automático del código de recuperación

> **Configurado (7 de noviembre de 2026):** bienvenida = `template_g4mja0z`, recuperación de clave = `template_a36249j`, en `js/config-correo.js`. Si conectas el sitio a GitHub y usas el servidor, pon esos mismos ID en las variables `EMAILJS_TEMPLATE_BIENVENIDA` y `EMAILJS_TEMPLATE` de Netlify.

Con esto, en «¿Olvidaste tu clave?» la persona escribe su ID, RUT o correo y el código le llega solo a su correo, sin que nadie intervenga. Usa **EmailJS**, gratis hasta 200 correos al mes.

La otra opción de la página, «Ya tengo un código de recuperación», no necesita configuración: a los **clientes** el código se lo da el negocio donde están registrados (desde la ficha del cliente, «🔑 Código de recuperación»), y a los **negocios** se lo da el equipo de **Soporte** desde la ficha de la cuenta en la base de datos.

**Dos formas de activarlo:**
- **Rápida (hoy mismo):** haz solo el paso 1 (EmailJS) y escribe la Public Key, el Service ID y el Template ID en `js/config-correo.js`. El correo se envía desde el navegador y funciona aunque publiques arrastrando la carpeta.
- **Más segura (recomendada después):** pasos 1 a 4. El código se crea en el servidor y nunca pasa por el navegador. Cuando el servidor está activo, la página lo usa primero.

El código se crea en un pequeño servidor (la función `netlify/functions/recuperar.js`). Netlify solo la ejecuta si el sitio se publica **conectando un repositorio de GitHub** (arrastrar la carpeta a Netlify Drop no la activa).

---

## 1. Correo con EmailJS (gratis)

1. Crea una cuenta en https://www.emailjs.com (plan Free).
2. **Email Services → Add New Service → Gmail** (u otro) y conecta el correo que enviará los códigos. Anota el **Service ID**.
3. **Email Templates → Create New Template** (o abre la que ya tienes):
   - **To Email**: `{{to_email}}`
   - **Subject**: `Tu código de recuperación de CREDIBARRIO`
   - **Content**: presiona **Edit Content → Code editor**, borra todo y pega el contenido de `plantillas-correo/recuperacion.html`. Tiene el mismo diseño que la bienvenida: logo de CREDIBARRIO, el **código dentro del cuadro punteado**, el botón «Crear mi clave nueva», consejos de seguridad en una tarjeta negra y un bloque de ayuda.
   - Guarda y anota el **Template ID**. Si ya tenías una plantilla, se mantiene el mismo ID.
   - **El logo** se carga desde `https://credibarrio.netlify.app/img/logo-correo-negro.png`. Solo aparece cuando el sitio publicado incluye la carpeta `img`: vuelve a publicar el sitio arrastrando la carpeta `sitio-web` a Netlify. Si lo abres en tu computador (localhost) no hay dirección pública y el logo no puede cargarse.
4. **Account → General**: anota la **Public Key**.
5. **Account → Security**: activa **«Allow EmailJS API for non-browser applications»** y crea/copia la **Private Key** (es secreta: solo va en Netlify).

## 2. Subir el sitio a GitHub

1. Crea una cuenta en https://github.com y un repositorio nuevo **privado** llamado `credibarrio`.
2. En el repositorio: **Add file → Upload files** y arrastra **todo el contenido** de la carpeta `sitio-web` (incluidas las carpetas `css`, `js`, `netlify` y el archivo `netlify.toml`). **Commit changes**.

## 3. Conectar Netlify con GitHub

1. En https://app.netlify.com: **Add new site → Import an existing project → GitHub** y elige `credibarrio`.
2. No cambies nada (el archivo `netlify.toml` ya indica todo) y presiona **Deploy**.
3. Si ya tenías el sitio publicado con Drop, puedes conectar ese mismo sitio en **Site configuration → Build & deploy → Link repository** para conservar la dirección.

## 4. Variables de entorno en Netlify

**Site configuration → Environment variables → Add a variable**:

| Variable | Valor |
|---|---|
| `FIREBASE_PROJECT_ID` | `credibarrio` |
| `FIREBASE_API_KEY` | la `apiKey` que aparece en `js/db.js` |
| `SITIO_URL` | la dirección del sitio, sin barra al final (ej. `https://credibarrio.netlify.app`) |
| `EMAILJS_SERVICE` | Service ID |
| `EMAILJS_TEMPLATE` | Template ID |
| `EMAILJS_PUBLIC` | Public Key |
| `EMAILJS_PRIVATE` | Private Key (secreta) |

Luego **Deploys → Trigger deploy → Deploy site**. Para comprobarlo, abre `https://TU-SITIO/.netlify/functions/recuperar`: debe mostrar `"correo":true`.
