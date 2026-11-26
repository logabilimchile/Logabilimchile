// ===== Huella visual de CREDIBARRIO (se corre dentro del navegador) =====
// Herramienta de taller: NO se publica (vive fuera de sitio-web).
// Sirve para ordenar el CSS sin que cambie nada en pantalla: antes de tocar los estilos se toma una «huella» (cómo se ve
// cada elemento de cada sección: tamaño, espacios, colores, letras, bordes, sombras…) y después se compara con la de ahora.
// Si algo cambió, dice en qué sección, en qué elemento y qué propiedad.
//
// Uso (consola del navegador, con una sesión iniciada):
//   1. Pega este archivo y presiona Enter.
//   2. await HUELLA.tomar("antes")          → recorre todas las secciones del menú y guarda la huella
//   3. (cambia el CSS y recarga la página; vuelve a pegar este archivo)
//   4. await HUELLA.tomar("despues")
//   5. await HUELLA.comparar("antes", "despues")   → lista de diferencias (vacía = se ve idéntico)
// Se guarda en IndexedDB de este navegador, por vista: el nombre incluye el ancho (computador/teléfono) y el tema.
(function () {
  var PROPS = ["display", "position", "top", "left", "width", "height", "margin-top", "margin-right", "margin-bottom", "margin-left",
    "padding-top", "padding-right", "padding-bottom", "padding-left", "font-family", "font-size", "font-weight", "line-height", "letter-spacing",
    "text-align", "text-transform", "color", "background-color", "background-image", "border-top-width", "border-top-color", "border-bottom-width",
    "border-bottom-color", "border-left-width", "border-left-color", "border-right-width", "border-right-color", "border-top-left-radius",
    "border-bottom-right-radius", "box-shadow", "opacity", "visibility", "gap", "flex-direction", "justify-content", "align-items",
    "grid-template-columns", "overflow-x", "overflow-y", "z-index", "transform", "outline-style", "white-space"];
  var MAX = 900;
  function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function db() {
    return new Promise(function (ok, mal) {
      var r = indexedDB.open("credi-huella", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("huellas"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { mal(r.error); };
    });
  }
  function guardar(k, v) { return db().then(function (d) { return new Promise(function (ok, mal) { var t = d.transaction("huellas", "readwrite"); t.objectStore("huellas").put(v, k); t.oncomplete = ok; t.onerror = function () { mal(t.error); }; }); }); }
  function leer(k) { return db().then(function (d) { return new Promise(function (ok) { var q = d.transaction("huellas").objectStore("huellas").get(k); q.onsuccess = function () { ok(q.result); }; }); }); }
  function vista() { return (innerWidth < 760 ? "telefono" : "computador") + "-" + (matchMedia("(prefers-color-scheme: dark)").matches || document.documentElement.getAttribute("data-theme") === "dark" ? "oscuro" : "claro"); }
  // Ruta legible de un elemento (para saber cuál cambió)
  function ruta(el) {
    var p = [], x = el;
    for (var i = 0; x && x.nodeType === 1 && i < 4; i++, x = x.parentElement) p.unshift(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (x.classList.length ? "." + [].slice.call(x.classList).slice(0, 2).join(".") : ""));
    return p.join(" > ");
  }
  function foto() {
    var els = [].slice.call(document.querySelectorAll("#perfil-contenido, #perfil-contenido *")).slice(0, MAX)
      .concat([].slice.call(document.querySelectorAll(".perfil-lateral, .perfil-lateral *")).slice(0, 250))
      .concat([].slice.call(document.querySelectorAll(".perfil-cabecera, .perfil-cabecera *, header, header *")).slice(0, 150));
    return els.map(function (e) {
      var cs = getComputedStyle(e);
      return ruta(e) + "|" + PROPS.map(function (p) { var v = cs.getPropertyValue(p); return /^-?\d+(\.\d+)?px$/.test(v) ? Math.round(parseFloat(v)) + "px" : v; }).join("¦");
    });
  }
  // Se apagan animaciones y transiciones mientras se toma la foto (son propiedades que no se comparan)
  function quieto(si) {
    var s = document.getElementById("huella-quieto");
    if (si && !s) { s = document.createElement("style"); s.id = "huella-quieto"; s.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}"; document.head.appendChild(s); }
    if (!si && s) s.remove();
  }
  async function tomar(nombre) {
    quieto(true);
    var ids = [].map.call(document.querySelectorAll("#perfil-menu [data-perfil]"), function (a) { return a.getAttribute("data-perfil"); }), r = {};
    for (var i = 0; i < ids.length; i++) {
      try { window.CREDI_IR("perfil-" + ids[i]); } catch (e) {}
      await espera(350);
      (document.getElementById("perfil-contenido") || {}).scrollTop = 0; window.scrollTo(0, 0);
      r[ids[i]] = foto();
    }
    quieto(false);
    var clave = nombre + "@" + vista() + "@" + (window.CREDI_DB && window.CREDI_DB.sesionCliente && window.CREDI_DB.sesionCliente() ? "cliente" : "negocio");
    await guardar(clave, r);
    return { guardada: clave, secciones: ids.length, elementos: Object.keys(r).reduce(function (s, k) { return s + r[k].length; }, 0) };
  }
  // Cada elemento se empareja por su ruta (y su número de aparición), no por su posición: si aparece un elemento nuevo
  // (un contador, el reloj de la caja) el resto no se desalinea. «base2» es una segunda foto de «base» tomada sin cambiar nada:
  // lo que difiere entre las dos es contenido que cambia solo (horas, contadores) y no se cuenta como diferencia.
  function porClave(l) { var m = {}, n = {}; (l || []).forEach(function (x) { var k = x.split("|")[0]; n[k] = (n[k] || 0) + 1; m[k + "#" + n[k]] = x.split("|")[1]; }); return m; }
  async function comparar(a, b, base2) {
    var suf = "@" + vista() + "@" + (window.CREDI_DB && window.CREDI_DB.sesionCliente && window.CREDI_DB.sesionCliente() ? "cliente" : "negocio");
    var A = await leer(a + suf), B = await leer(b + suf), A2 = base2 ? await leer(base2 + suf) : null;
    if (!A || !B) return "Falta la huella «" + (!A ? a : b) + suf + "»";
    var dif = [];
    Object.keys(A).forEach(function (sec) {
      var x = porClave(A[sec]), y = porClave(B[sec]), z = A2 ? porClave(A2[sec]) : null;
      Object.keys(x).forEach(function (k) {
        if (z && z[k] !== x[k]) return;                       // cambia solo: no se compara
        if (!(k in y)) { if (!z || k in z) dif.push({ seccion: sec, elemento: k, cambio: "ya no está" }); return; }
        if (x[k] === y[k]) return;
        var vx = x[k].split("¦"), vy = y[k].split("¦"), c = [];
        PROPS.forEach(function (p, i) { if (vx[i] !== vy[i]) c.push(p + ": " + vx[i] + " → " + vy[i]); });
        dif.push({ seccion: sec, elemento: k, cambio: c.join(" · ") });
      });
      Object.keys(y).forEach(function (k) { if (!(k in x) && (!z || !(k in z))) dif.push({ seccion: sec, elemento: k, cambio: "elemento nuevo" }); });
    });
    return dif;
  }
  window.HUELLA = { tomar: tomar, comparar: comparar, vista: vista };
})();
