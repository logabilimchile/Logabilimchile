// ===== Ajustes para celular, tablet y pantallas grandes =====

// Cabecera del perfil: un solo menú emergente abierto a la vez.
// Se escucha en la fase de captura porque cada botón detiene la propagación de su clic.
(function () {
  function $(id) { return document.getElementById(id); }
  var cierres = {
    soporte: function () { var m = $("soporte-menu"); if (m && !m.hidden) { m.hidden = true; var b = $("soporte-btn"); if (b) b.setAttribute("aria-expanded", "false"); } },
    cuenta: function () { var l = $("perfil-cuenta-lista"); if (l && !l.hidden) { l.hidden = true; var b = $("perfil-cuenta-btn"); if (b) b.setAttribute("aria-expanded", "false"); } },
    mas: function () { var c = document.querySelector(".perfil-cab.mas-abierto"); if (c) { c.classList.remove("mas-abierto"); var b = $("perfil-mas"); if (b) b.setAttribute("aria-expanded", "false"); } },
    ia: function () { var p = $("ia-panel"); if (p && !p.hidden) { p.hidden = true; var b = $("ia-btn"); if (b) b.setAttribute("aria-expanded", "false"); } },
    buscar: function () { var r = $("pf-resultados"); if (r && !r.hidden) r.hidden = true; var i = $("pf-buscador"); if (i && document.activeElement === i) i.blur(); }
  };
  function grupo(el) {
    if (el.closest("#soporte-menu, #soporte-btn")) return "soporte";
    if (el.closest("#perfil-cuenta")) return "cuenta";
    if (el.closest("#perfil-mas, .perfil-nav")) return "mas";
    if (el.closest("#ia-btn, #ia-panel")) return "ia";
    if (el.closest("#pf-buscar")) return "buscar";
    if (el.closest("#perfil-hamb")) return "hamb";
    return null;
  }
  document.addEventListener("click", function (e) {
    var g = grupo(e.target);
    if (!g) return;
    Object.keys(cierres).forEach(function (k) { if (k !== g) cierres[k](); });
  }, true);
  document.addEventListener("focusin", function (e) {
    if (e.target && e.target.id === "pf-buscador") Object.keys(cierres).forEach(function (k) { if (k !== "buscar") cierres[k](); });
  });
  // Al cambiar de sección no queda ningún menú abierto encima de la nueva
  window.addEventListener("hashchange", function () { ["soporte", "cuenta", "mas"].forEach(function (k) { cierres[k](); }); });
})();
// Barra de estado del teléfono (donde está la cámara) del mismo color que el fondo del sitio,
// también al cambiar de tema o de paleta en Ajustes
(function () {
  var meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  function pintar() {
    // (14-nov-2026) En el teléfono y la tablet el perfil tiene el azul parejo del ícono: la franja del reloj y la
    // batería va del mismo color exacto, sin degradado, para que se vea como una sola superficie.
    if (document.body && document.body.classList.contains("ver-perfil") &&
        window.innerWidth <= 839 && document.documentElement.getAttribute("data-credi-modo") !== "oscuro") {
      meta.setAttribute("content", "#111184");
      return;
    }
    var c = getComputedStyle(document.body || document.documentElement).backgroundColor;
    if (!c || c === "rgba(0, 0, 0, 0)" || c === "transparent") c = getComputedStyle(document.documentElement).backgroundColor;
    if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") meta.setAttribute("content", c);
  }
  pintar();
  new MutationObserver(function () { setTimeout(pintar, 50); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-credi-tema", "data-credi-color", "data-credi-modo", "class", "style"] });
  if (document.body) new MutationObserver(function () { setTimeout(pintar, 50); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", function () { setTimeout(pintar, 120); });
})();
// ===================== App instalable (PWA) =====================
// Registra el service worker (permite instalar la app y abrirla sin señal) y muestra «Instalar app» cuando se puede.
// Android, Chrome y Edge: el navegador ofrece la instalación y el botón la lanza.
// iPhone y iPad (Safari): no hay instalación automática; el botón muestra los pasos «Compartir → Agregar a pantalla de inicio».
(function () {
  var seguro = location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if ("serviceWorker" in navigator && seguro) {
    // (auditoría, punto 43) La versión nueva se descarga completa en segundo plano y la app cambia de una sola vez.
    // (28-nov-2026) Sin aviso ni botón: se pidió que el sitio se actualice solo. La versión nueva se activa en un momento
    // seguro, para no cortar nada: al salir de la app o cambiar de pestaña, o tras 1 minuto sin tocar la pantalla, y nunca
    // con una ventana abierta, escribiendo en un campo o con una venta en curso en la caja.
    var recargando = false, swEnEspera = null, ultimoToque = Date.now();
    navigator.serviceWorker.addEventListener("controllerchange", function () { if (recargando) return; recargando = true; location.reload(); });
    ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (ev) { window.addEventListener(ev, function () { ultimoToque = Date.now(); }, { passive: true, capture: true }); });
    function ocupado() {
      try { if (window.CREDI_OCUPADO && window.CREDI_OCUPADO()) return true; } catch (e) {}
      if (document.querySelector(".mdl-velo, [role=dialog][aria-modal=true]")) return true;
      var f = document.activeElement;
      return !!(f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) && f.value);
    }
    function aplicar() {
      if (!swEnEspera || recargando) return;
      if (!document.hidden && (Date.now() - ultimoToque < 60000 || ocupado())) return;
      if (document.hidden && ocupado()) return;
      swEnEspera.postMessage({ tipo: "actualizar" });
      swEnEspera = null;
    }
    function avisarVersion(sw) {
      if (!sw) return;
      swEnEspera = sw;
      aplicar();
    }
    document.addEventListener("visibilitychange", aplicar);
    setInterval(aplicar, 15000);
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        // Al abrir la página con una versión nueva ya esperando: se cambia de inmediato (aún no hay nada en curso).
        // Antes, en el computador la pestaña quedaba en la versión vieja por días (recargar no la cambia) y la web se
        // comportaba distinto que la app.
        if (reg.waiting && navigator.serviceWorker.controller) { if (!ocupado()) reg.waiting.postMessage({ tipo: "actualizar" }); else avisarVersion(reg.waiting); }
        reg.addEventListener("updatefound", function () {
          var nuevo = reg.installing;
          if (!nuevo) return;
          nuevo.addEventListener("statechange", function () {
            // «installed» = la versión nueva ya está completa en el equipo; si ya había una versión abierta, se avisa
            if (nuevo.state === "installed" && navigator.serviceWorker.controller) avisarVersion(nuevo);
          });
        });
        // Revisa si se publicó una versión nueva al volver a la app y cada hora
        document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
        setInterval(function () { reg.update().catch(function () {}); }, 3600000);
      }).catch(function () {});
    });
  }
  var instalada = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  var esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var aviso = null;   // evento del navegador para lanzar la instalación
  function botones() { return document.querySelectorAll("[data-instalar-app]"); }
  function mostrar(si) { botones().forEach(function (b) { b.hidden = !si; }); }
  if (instalada) { document.documentElement.classList.add("app-instalada"); mostrar(false); return; }
  if (esIOS) mostrar(true);
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); aviso = e; mostrar(true); });
  window.addEventListener("appinstalled", function () { aviso = null; mostrar(false); });

  function guiaIOS() {
    var velo = document.createElement("div");
    velo.className = "mdl-velo";
    velo.innerHTML = '<div class="mdl mdl-chica mdl-instalar" role="dialog" aria-modal="true" aria-labelledby="ins-t">' +
      '<div class="ins-cab"><img src="img/app/icono-192.png" alt="" width="56" height="56"><div><h2 id="ins-t">Instala CREDIBARRIO</h2><p class="mdl-p">Queda en tu pantalla de inicio como cualquier app.</p></div></div>' +
      '<ol class="ins-pasos">' +
        '<li>Abre este sitio en <b>Safari</b>.</li>' +
        '<li>Toca el botón <b>Compartir</b> <span class="ins-ico" aria-hidden="true">⬆︎</span> (abajo en el iPhone, arriba en el iPad).</li>' +
        '<li>Elige <b>«Agregar a pantalla de inicio»</b> y luego <b>«Agregar»</b>.</li>' +
      '</ol>' +
      '<div class="mdl-acc"><button type="button" class="rc-btn" data-ins-cerrar>Entendido</button></div></div>';
    document.body.appendChild(velo);
    function cerrar() { velo.remove(); }
    velo.addEventListener("click", function (e) { if (e.target === velo || e.target.closest("[data-ins-cerrar]")) cerrar(); });
    document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { cerrar(); document.removeEventListener("keydown", esc); } });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-instalar-app]");
    if (!b) return;
    e.preventDefault();
    if (aviso) {
      aviso.prompt();
      aviso.userChoice.then(function (r) { if (r && r.outcome === "accepted") mostrar(false); aviso = null; });
    } else if (esIOS) guiaIOS();
  });
})();

// ===== Aviso de conexión: sin internet, sincronizando y «todo sincronizado» =====
// Sin señal la caja, el fiado, los abonos y el inventario siguen funcionando: los cambios se guardan en el equipo y
// se envían solos al volver la conexión. Este aviso le muestra al almacenero en qué estado está.
(function () {
  var el = null, ocultar = null, demora = null, estabaPendiente = false;
  function caja() {
    if (!el) {
      el = document.createElement("div");
      el.className = "sync-aviso"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    return el;
  }
  // 11-nov-2026: el aviso ya no se ve en pantalla (se pidió quitar «Sincronizando / Todo sincronizado»). El guardado sin
  // internet sigue igual; el texto queda solo para lectores de pantalla («solo-lector»), sin cuadro flotante.
  function mostrar(cls, html) { var e = caja(); clearTimeout(ocultar); e.innerHTML = html; e.className = "sync-aviso solo-lector " + cls; }
  // Sin número: una sola venta guarda varias cosas (venta, stock, avisos) y «6 cambios» confundía
  function texto(n, anteriores) { return n || anteriores ? "tus ventas y cambios quedan guardados" : ""; }
  // (20-nov-2026) Un guardado que la nube rechazó sí se muestra (una vez por error): el cambio quedó solo en este equipo
  var errorVisto = 0, motivosVistos = {};
  function avisarError(s) {
    if (!s.error || s.error.fecha === errorVisto) return false;
    errorVisto = s.error.fecha;
    // (28-nov-2026) Un mismo rechazo (mismo código y mismo dato) se avisa una sola vez por sesión: no cada vez que se guarda
    var motivo = s.error.codigo + "|" + (s.error.dato || "");
    if (motivosVistos[motivo]) return false;
    motivosVistos[motivo] = 1;
    var e = caja(); clearTimeout(ocultar);
    // (28-nov-2026) El sitio ya reintentó solo 3 veces antes de mostrar esto. Aviso con el diseño del sitio, el código del
    // error (para soporte) y dos acciones: «Reintentar» (vuelve a enviar lo pendiente) y cerrar.
    var txt = { "permission-denied": "La nube no aceptó el cambio (permisos).", "invalid-argument": "La nube no aceptó el formato del cambio.",
      "unauthenticated": "Tu sesión en la nube venció: cierra sesión y vuelve a entrar.", "preparar": "No se pudo preparar el envío." }[s.error.codigo] || "Parece un problema de conexión.";
    e.innerHTML = '<svg class="sync-ico-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4 4 0 0 1-.5 7.97"/><path d="M12 12v4M12 19.5v.01"/></svg>' +
      '<div class="sync-txt"><b>No se pudo guardar en la nube</b><span>El último cambio quedó guardado en este equipo. ' + txt + ' <small>Código: ' + String(s.error.codigo).replace(/[<>&"]/g, "") + (s.error.dato ? ' · dato: ' + String(s.error.dato).replace(/[<>&"]/g, "") : '') + '</small></span></div>' +
      '<div class="sync-acc"><button type="button" class="sync-reintentar">Reintentar</button><button type="button" class="sync-cerrar" aria-label="Cerrar el aviso">×</button></div>';
    e.className = "sync-aviso error visible"; e.setAttribute("role", "alert");
    var cerrar = function () { e.className = "sync-aviso"; e.setAttribute("role", "status"); };
    e.querySelector(".sync-cerrar").addEventListener("click", cerrar);
    e.querySelector(".sync-reintentar").addEventListener("click", function () {
      var b = this; b.disabled = true; b.textContent = "Enviando…";
      (window.CREDI_DB && window.CREDI_DB.reintentarNube ? window.CREDI_DB.reintentarNube() : Promise.resolve(false)).then(function (bien) {
        if (bien) { e.querySelector(".sync-txt").innerHTML = "<b>Listo: se guardó en la nube</b><span>Tus cambios ya están en todos tus equipos.</span>"; e.querySelector(".sync-acc").remove(); e.className = "sync-aviso ok-nube visible"; ocultar = setTimeout(cerrar, 3500); }
        else { b.disabled = false; b.textContent = "Reintentar"; }
      });
    });
    ocultar = setTimeout(cerrar, 20000);
    return true;
  }
  function pintar(s) {
    if (!s) return;
    if (avisarError(s)) return;
    var pend = s.pendientes > 0 || s.anteriores;
    clearTimeout(demora);
    if (!s.enLinea) {
      estabaPendiente = estabaPendiente || pend;
      mostrar("off", '<span class="sync-ico" aria-hidden="true">📴</span><span><b>Sin internet</b> · todo sigue funcionando' + (pend ? ' · ' + texto(s.pendientes, s.anteriores) + ' en este equipo' : '') +
        (s.persistente || s.modo !== "nube" ? '' : ' (no cierres esta pestaña hasta que vuelva la señal)') + '</span>');
      return;
    }
    if (pend) {
      // Con señal, un guardado normal tarda menos de un segundo: el aviso aparece solo si demora
      demora = setTimeout(function () {
        estabaPendiente = true;
        mostrar("sync", '<span class="sync-ico gira" aria-hidden="true">⟳</span><span><b>Sincronizando</b> · enviando a la nube lo que se hizo sin internet…</span>');
      }, 1500);
      return;
    }
    if (estabaPendiente || (el && /\b(off|sync)\b/.test(el.className))) {
      estabaPendiente = false;
      mostrar("ok", '<span class="sync-ico" aria-hidden="true">✓</span><span><b>Todo sincronizado</b> · tus cambios ya están en la nube</span>');
      ocultar = setTimeout(function () { el.className = "sync-aviso"; }, 4000);
    }
  }
  window.addEventListener("credi-sync", function (e) { pintar(e.detail); });
  if (window.CREDI_DB && window.CREDI_DB.listo) window.CREDI_DB.listo.then(function () { if (window.CREDI_DB.estadoSync) pintar(window.CREDI_DB.estadoSync()); });
})();