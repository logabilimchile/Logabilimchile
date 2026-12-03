# IMPORTANTE · Activar la protección de cuentas de CREDIBARRIO

**Creado:** 01-12-2026 · **Versión vigente:** v112 (versión guardada `versiones/v62`)
**Origen:** auditoría general del 30-11-2026 (casos 1, 2 y 7: robo de cuentas)

---

## 1. Ahora, mientras sigues en desarrollo

Solo dos cosas:

1. **Subir a Netlify la carpeta `sitio-web`**, arrastrándola como siempre.
   (La copia exacta de esta versión también está en `versiones/v62/pagina`.)
2. **Instalar la app nueva:** `android-app/CREDIBARRIO.apk` (o `versiones/v62/app`).

**No tocar Firebase ni Netlify:** ni reglas, ni variables, ni cuentas de servicio.
Así no hay ningún problema para ingresar, cambiar claves, modificar ni mejorar el sitio: todo funciona igual que hoy,
con las mejoras de la auditoría (claves más seguras, página más liviana, letra más legible, etc.).

> **No subir la v111 (`versiones/v61`).** Su política de seguridad dejaba la app sin nube. Está corregido en la v112.

### Por qué todavía no se activa

- Al subir la carpeta arrastrándola, **Netlify no instala las funciones** (`recuperar`, `bienvenida`, `tipo-cambio`,
  `sesion`). Al 01-12-2026 todas respondían «no encontrado» en el sitio oficial.
- Por eso la v112 tiene un **modo desarrollo**: si no hay servidor, la recuperación de clave funciona como antes
  (directo en la nube y el correo con EmailJS desde el navegador). Cuando las funciones existan, se usa el servidor solo.
- Con las reglas nuevas, cambiar claves exige el servidor. En tu computador no lo hay, así que te estorbaría al probar.

---

## 2. Después, al salir a producción (hacerlo con Claude)

**El orden importa.** Si las reglas se pegan antes del paso 4, nadie podrá cambiar su clave ni sus datos de dueño.

1. **Publicar con funciones.** Arrastrar la carpeta no basta. Hay dos caminos:
   - Netlify CLI desde la carpeta `sitio-web` (`netlify deploy --prod`). Claude lo prepara; tú autorizas el acceso a tu
     cuenta de Netlify.
   - O conectar el proyecto a GitHub en Netlify (publica solo en cada cambio).
2. **Firebase** › Configuración del proyecto › Cuentas de servicio › **«Generar nueva clave privada»**.
   Se descarga un archivo JSON. **Es secreto: no compartirlo ni subirlo a ningún lado.**
3. **Netlify** › Site configuration › Environment variables › crear **`FIREBASE_SERVICE_ACCOUNT`** con el contenido
   completo de ese archivo. Volver a publicar.
4. **Comprobar** que `https://credibarriochile.netlify.app/.netlify/functions/sesion` muestre **`"servicio":true`**.
5. **Recién entonces:** copiar todo `firestore.rules` › Firebase › Firestore Database › pestaña «Reglas» › «Publicar».
6. La primera vez que cada persona abra el sitio, se le pedirá **volver a ingresar una sola vez** para recibir su
   credencial. Es normal.

### Qué queda protegido al activarlo

- La clave, los datos del dueño (incluido su correo) y las cuentas de trabajadores de un negocio solo los cambia el
  propio negocio, Soporte o el administrador.
- La cuenta y el correo de un cliente solo los cambia el cliente, su negocio, Soporte o el administrador.
- Los códigos de recuperación solo los crea y los canjea el servidor (huella HMAC, 20 intentos por dispositivo).
- El equipo de Soporte solo lo administra el administrador.

---

## 3. Si algo falla después de activar

Volver a las reglas anteriores (abiertas, como en desarrollo): pedir a Claude «dame las reglas anteriores de Firestore»
o sacarlas del historial de git (`git show 5cf00a2:firestore.rules`, las abiertas con «correos» permitido), pegarlas en Firebase › Reglas › «Publicar».
El sitio vuelve a funcionar como en desarrollo de inmediato.

---

## 4. Pendientes que no se activan con esto (proyectos aparte)

- **Que cada equipo descargue solo sus datos** (caso 3, fase 2): hoy el ingreso por RUT, el registro y la tienda
  pública necesitan la base completa en cada navegador.
- **Ingreso con huella en la app** (punto 8, 2-dic-2026): hoy comprueba la firma en el teléfono con la llave pública de
  la cuenta y abre la sesión sin credencial del servidor (igual que el ingreso con clave cuando el servidor no responde).
  Antes de activar las reglas, `netlify/functions/sesion.js` debe aceptar también una firma de huella (desafío entregado
  por el servidor) y entregar el token; si no, quien entre con huella no podrá escribir en la nube.
- **Ordenar el CSS** con `@layer` (caso 15), por pantalla y comprobando con `pruebas/huella-visual.js`.
- **Decisión de diseño:** en `css/13-v4.css` unas 190 líneas (indicadores sin recorte, tablas que caben) solo se aplican
  en pantallas anchas de menos de 700 px de alto. Aplicarlas siempre cambiaría el aspecto aprobado.

Informe completo con el cuadro comparativo: https://claude.ai/artifact/UpqYTpoSK6feEPtW38sEGe
