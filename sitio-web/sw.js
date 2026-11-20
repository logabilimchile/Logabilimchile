// ===== Service worker de CREDIBARRIO (app instalable) =====
// - Hace que el sitio se pueda instalar en el telÃ©fono o el computador como una app.
// - Guarda una copia de los archivos del sitio para que la app abra aunque no haya seÃ±al.
// - Siempre intenta primero la versiÃ³n mÃ¡s nueva desde internet (red primero) y usa la copia solo si no hay conexiÃ³n,
//   asÃ­ cada vez que se publica el sitio en Netlify la app se actualiza sola.
// - No guarda datos personales: la base de datos (Firebase), los correos y las funciones de Netlify nunca pasan por aquÃ­.
var VERSION = "credibarrio-v69-2026-11-20";

var ARCHIVOS = [
  "./", "index.html", "manifest.webmanifest", "favicon.png",
  "img/app/icono-192.png", "img/app/icono-512.png", "img/app/icono-maskable-512.png", "img/app/apple-touch-icon.png",
  "img/logo-correo.png",
  "css/01-base.css", "css/02-registro.css", "css/04-perfil.css", "css/05-perfil-tablero.css", "css/06-ventas-inventario.css",
  "css/07-ajustes-visuales.css", "css/08-paginas.css", "css/09-diseno.css", "css/11-bienvenida.css", "css/12-esencia.css",
  "css/13-v4.css", "css/14-responsive.css", "css/15-renovacion.css",
  "js/tema-inicial.js", "js/db.js", "js/bienvenida.js", "js/saludo.js", "js/comunas.js", "js/registro.js",
  "js/config-correo.js", "js/correo-bienvenida.js", "js/verificar.js", "js/contrato.js", "js/perfil.js", "js/paginas.js",
  "js/navegacion.js", "js/responsive.js", "js/sonidos.js", "js/soporte.js"
];
// LibrerÃ­as externas que el sitio necesita (se guardan tal como llegan): Firebase para abrir, y las del QR y el lector de
// cÃ³digos para que la caja y las tarjetas funcionen sin internet
var EXTERNOS = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js",
  "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
  "https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js"
];
// Otras librerÃ­as y la letra del sitio: se guardan la primera vez que se usan
var HOSTS_EXTERNOS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com", "https://unpkg.com", "https://cdn.jsdelivr.net"];
// Con seÃ±al dÃ©bil no se espera indefinidamente: pasado este tiempo se usa la copia guardada (si existe)
var ESPERA_RED = 3000;

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (cache) {
    // Cada archivo por separado: si uno falla, la instalaciÃ³n igual sigue
    var propios = ARCHIVOS.map(function (u) { return cache.add(new Request(u, { cache: "reload" })).catch(function () {}); });
    var externos = EXTERNOS.map(function (u) { return fetch(u, { mode: "no-cors" }).then(function (r) { return cache.put(u, r); }).catch(function () {}); });
    return Promise.all(propios.concat(externos));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (l) {
    return Promise.all(l.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Â¿Se puede guardar copia de esta peticiÃ³n? Solo archivos del sitio y las librerÃ­as de Firebase; nunca datos ni servicios.
function guardable(req, url) {
  if (req.method !== "GET") return false;
  if (url.origin === self.location.origin) return url.pathname.indexOf("/.netlify/") !== 0;
  return EXTERNOS.indexOf(url.href) >= 0 || HOSTS_EXTERNOS.indexOf(url.origin) >= 0;
}

// Red primero, pero sin quedarse pegado: si la red no responde en ESPERA_RED y hay copia guardada, se usa la copia
// (la red sigue en segundo plano y actualiza la copia para la prÃ³xima vez). Sin conexiÃ³n, la copia al tiro.
function redOCopia(req, esPagina) {
  var copia = caches.match(req, { ignoreSearch: true }).then(function (r) { return r || (esPagina ? caches.match("index.html") : undefined); });
  var red = fetch(req).then(function (r) {
    if (r && (r.ok || r.type === "opaque")) { var c2 = r.clone(); caches.open(VERSION).then(function (c) { c.put(req, c2); }); }
    return r;
  });
  return new Promise(function (ok, mal) {
    var listo = false;
    function usar(r) { if (!listo && r) { listo = true; ok(r); return true; } return false; }
    var t = setTimeout(function () { copia.then(usar); }, ESPERA_RED);
    red.then(function (r) { clearTimeout(t); if (!usar(r)) return; }, function () {
      clearTimeout(t);
      copia.then(function (c) { if (!usar(c) && !listo) { listo = true; mal(new Error("sin conexiÃ³n y sin copia")); } });
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request, url = new URL(req.url);
  if (!guardable(req, url)) return;   // Firebase (datos), EmailJS, cÃ¡mara, etc.: directo a internet
  // PÃ¡ginas: si no hay conexiÃ³n, la portada guardada (la app abre igual y el menÃº funciona)
  e.respondWith(redOCopia(req, req.mode === "navigate"));
});
