// ===== Service worker de Logabilim (app instalable) =====
// - Hace que el sitio se pueda instalar en el teléfono o el computador como una app.
// - Guarda una copia COMPLETA de cada versión publicada para que la app abra aunque no haya señal.
// - (auditoría, punto 43) El sitio es uno solo: la app abre siempre una versión entera, la última que tiene completa, con o
//   sin internet. Nunca mezcla archivos de versiones distintas (antes decidía archivo por archivo entre internet y la copia,
//   y con señal débil podía abrir un perfil.js nuevo con un db.js viejo).
//   · La versión nueva se descarga entera en segundo plano (si falta un solo archivo, no se instala y se reintenta después).
//   · (28-nov-2026) Cuando está completa, el sitio cambia solo, sin aviso, en un momento seguro (al abrir, al salir de la
//     app o tras un minuto sin uso; nunca con una venta en curso). Ver responsive.js.
// - No guarda datos personales: la base de datos (Firebase), los correos y las funciones de Netlify nunca pasan por aquí.
// - Al publicar, se cambia VERSION: es lo que le dice a la app que hay una versión nueva.
var VERSION = "credibarrio-v136-2026-12-06";

var ARCHIVOS = [
  "./", "index.html", "base-de-datos.html", "manifest.webmanifest", "favicon.png",
  "img/app/favicon-32.png", "img/app/icono-192.png", "img/app/icono-512.png", "img/app/icono-maskable-512.png", "img/app/apple-touch-icon.png",
  "img/logo-correo.png", "img/rostro-halftone.webp", "img/fondo-estrellas.webp",
  "css/01-base.css", "css/02-registro.css", "css/04-perfil.css", "css/05-perfil-tablero.css", "css/06-ventas-inventario.css",
  "css/07-ajustes-visuales.css", "css/08-paginas.css", "css/09-diseno.css", "css/10-bd.css", "css/11-bienvenida.css", "css/12-esencia.css",
  "css/13-v4.css", "css/14-responsive.css", "css/15-renovacion.css",
  "js/tema-inicial.js", "js/db.js", "js/bienvenida.js", "js/saludo.js", "js/comunas.js", "js/registro.js",
  "js/config-correo.js", "js/correo-bienvenida.js", "js/verificar.js", "js/contrato.js", "js/perfil.js", "js/paginas.js",
  "js/navegacion.js", "js/responsive.js", "js/sonidos.js", "js/soporte.js", "js/propuesta-cifrada.js"
];
// (auditoría 28-nov-2026) Faltaban css/10-bd.css, js/propuesta-cifrada.js (los usa base-de-datos.html) y el ícono de 32 px:
// sin internet, la base de datos abría sin estilos y la pestaña sin ícono.
// Librerías externas que el sitio necesita (se guardan tal como llegan): Firebase para abrir, y las del QR y el lector de
// códigos para que la caja y las tarjetas funcionen sin internet. Si alguna no se puede bajar, la versión igual se instala.
var EXTERNOS = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js",
  // (auditoría 28-nov-2026) index.html también carga el de inicio de sesión con Google: sin él, sin señal, la consola marcaba error
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
  "https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js"
];
// Otras librerías y la letra del sitio: se guardan la primera vez que se usan (no son parte de la versión del sitio)
var HOSTS_EXTERNOS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com", "https://unpkg.com", "https://cdn.jsdelivr.net"];
var CACHE_EXTERNOS = "credibarrio-externos";

// Instalación: todos los archivos del sitio o ninguno. «addAll» falla entero si falta uno, y entonces esta versión no se
// instala: la app sigue con la versión completa que ya tenía.
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (cache) {
    return cache.addAll(ARCHIVOS.map(function (u) { return new Request(u, { cache: "reload" }); })).then(function () {
      return caches.open(CACHE_EXTERNOS).then(function (ce) {
        return Promise.all(EXTERNOS.map(function (u) {
          return ce.match(u).then(function (ya) { return ya || fetch(u, { mode: "no-cors" }).then(function (r) { return ce.put(u, r); }); }).catch(function () {});
        }));
      });
    });
  }));
  // No se activa sola aquí: la página le pide cambiar cuando es seguro (responsive.js) o al cerrarse todas las pestañas
});

// La página pide cambiar de versión (el usuario tocó «Actualizar»)
self.addEventListener("message", function (e) {
  if (e.data && e.data.tipo === "actualizar") self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (l) {
    return Promise.all(l.filter(function (k) { return k !== VERSION && k !== CACHE_EXTERNOS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function esDelSitio(url) { return url.origin === self.location.origin && url.pathname.indexOf("/.netlify/") !== 0; }
function guardableExterno(req, url) { return req.method === "GET" && (EXTERNOS.indexOf(url.href) >= 0 || HOSTS_EXTERNOS.indexOf(url.origin) >= 0); }

self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  if (esDelSitio(url)) {
    // Archivos del sitio: siempre de la versión completa activa. Lo que no es parte de la versión (por ejemplo una imagen
    // nueva) va a internet. Las páginas sin copia abren la portada de esta misma versión.
    e.respondWith(caches.open(VERSION).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (r) {
        if (r) return r;
        return fetch(req).catch(function () { return req.mode === "navigate" ? cache.match("index.html") : Response.error(); });
      });
    }));
    return;
  }
  if (!guardableExterno(req, url)) return;   // Firebase (datos), EmailJS, cámara, etc.: directo a internet
  // Librerías externas: la copia guardada y, si no está, internet (y se guarda para la próxima vez)
  e.respondWith(caches.open(CACHE_EXTERNOS).then(function (ce) {
    return ce.match(req).then(function (r) {
      return r || fetch(req).then(function (res) { if (res && (res.ok || res.type === "opaque")) ce.put(req, res.clone()); return res; });
    });
  }));
});
