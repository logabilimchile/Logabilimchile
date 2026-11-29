// ===== Envío de correos para «¿Olvidaste tu clave?» (EmailJS, gratis hasta 200 correos al mes) =====
// Con estos tres datos completos, el botón «Enviarme un código por correo» funciona de inmediato desde el navegador,
// aunque el sitio se publique arrastrando la carpeta a Netlify. Mientras estén vacíos, el botón aparece desactivado.
// Cómo obtenerlos (una sola vez; pasos completos en CONFIGURAR-RECUPERACION.md):
//   1. Crea una cuenta en https://www.emailjs.com y conecta el correo desde el que se enviará (por ejemplo Gmail).
//      Copia su «Service ID» → serviceId.
//   2. En «Email Templates» crea la plantilla (To email: {{to_email}}; usa {{to_name}}, {{codigo}}, {{enlace}} y {{minutos}}).
//      Copia su «Template ID» → templateId.
//   3. En «Account → General» copia tu «Public Key» → publicKey (es pública: puede ir en el sitio sin problema).
//      La «Private Key» NO va aquí: solo en las variables de entorno de Netlify.
window.CREDI_CORREO = {
  publicKey: "O6FoftCgEuL0cze1o",
  serviceId: "service_xdcqir9",
  templateId: "template_a36249j",
  // Plantilla del correo de bienvenida (registro de negocio, de cliente o cliente registrado por el negocio).
  // Créala en EmailJS con el HTML de plantillas-correo/bienvenida.html y pega aquí su «Template ID».
  // Pasos completos en CONFIGURAR-CORREO-BIENVENIDA.md. Mientras esté vacío, los registros funcionan igual, sin correo.
  templateBienvenida: "template_g4mja0z",
  // Dirección pública del sitio publicado, sin barra al final (ej. "https://credibarriochile.netlify.app").
  // Los correos cargan el logo desde aquí (img/logo-correo.png): los programas de correo no muestran imágenes incrustadas.
  // Si queda vacía, se usa la dirección desde donde se abrió el sitio (sirve cuando ya está publicado).
  sitioUrl: "https://credibarriochile.netlify.app"
};
