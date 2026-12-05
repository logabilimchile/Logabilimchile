// ===== Ajustes para celular, tablet y pantallas grandes =====

// (03-dic-2026) Al minimizar y restaurar el navegador la ventana cambia de tamaño un instante: el menú lateral y sus
// botones animaban su ancho desde el tamaño de teléfono y se veían «botones gigantes» por una fracción de segundo.
// Mientras la ventana cambia de tamaño (o vuelve de estar oculta) las transiciones y animaciones quedan congeladas.
(function () {
  var raiz = document.documentElement, t = null;
  function congelar(ms) {
    raiz.classList.add("sin-transiciones");
    clearTimeout(t);
    t = setTimeout(function () { raiz.classList.remove("sin-transiciones"); }, ms);
  }
  window.addEventListener("resize", function () { congelar(300); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { clearTimeout(t); raiz.classList.add("sin-transiciones"); } else congelar(400);
  });
})();

// Cabecera del perfil: un solo menú emergente abierto a la vez.
// Se escucha en la fase de captura porque cada botón detiene la propagación de su clic.
(function () {
  function $(id) { return document.getElementById(id); }
  var cierres = {
    cuenta: function () { var l = $("perfil-cuenta-lista"); if (l && !l.hidden) { l.hidden = true; var b = $("perfil-cuenta-btn"); if (b) b.setAttribute("aria-expanded", "false"); } },
    mas: function () { var c = document.querySelector(".perfil-cab.mas-abierto"); if (c) { c.classList.remove("mas-abierto"); var b = $("perfil-mas"); if (b) b.setAttribute("aria-expanded", "false"); } },
    ia: function () { var p = $("ia-panel"); if (p && !p.hidden) { p.hidden = true; var b = $("ia-btn"); if (b) b.setAttribute("aria-expanded", "false"); } },
    buscar: function () { var r = $("pf-resultados"); if (r && !r.hidden) r.hidden = true; var i = $("pf-buscador"); if (i && document.activeElement === i) i.blur(); }
  };
  function grupo(el) {
    if (el.closest("#soporte-btn")) return "soporte";   // abre el centro de soporte: cierra los demás menús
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
  window.addEventListener("hashchange", function () { ["cuenta", "mas"].forEach(function (k) { cierres[k](); }); });
})();
// Barra de estado del teléfono (donde está la cámara) del mismo color que el fondo del sitio,
// también al cambiar de tema o de paleta en Ajustes
(function () {
  var meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  function pintar() {
    // (29-nov-2026) En el teléfono y la tablet el encabezado del perfil es gris niebla (#F4F5F8): la franja del reloj y
    // la batería va del mismo color exacto, para que se vea como una sola superficie.
    if (document.body && document.body.classList.contains("ver-perfil") &&
        window.innerWidth <= 839 && document.documentElement.getAttribute("data-credi-modo") !== "oscuro") {
      meta.setAttribute("content", "#F4F5F8");
      return;
    }
    // (29-nov-2026) En la portada (teléfono y tablet) arriba se ve el panel azul: la franja del reloj va en ese azul
    var b = document.body;
    if (b && window.innerWidth <= 839 && !b.classList.contains("ver-perfil") && !b.classList.contains("ver-pagina") &&
        !b.classList.contains("ver-registro") && document.documentElement.getAttribute("data-credi-modo") !== "oscuro") {
      meta.setAttribute("content", "#1866E2");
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
      '<div class="ins-cab"><img src="img/app/icono-192.png" alt="" width="56" height="56"><div><h2 id="ins-t">Instala Logabilim</h2><p class="mdl-p">Queda en tu pantalla de inicio como cualquier app.</p></div></div>' +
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
    // La nube cerrada se avisa una sola vez, aunque la rechacen todas las colecciones
    var motivo = s.error.codigo === "nube-cerrada" ? "nube-cerrada" : s.error.codigo + "|" + (s.error.dato || "");
    if (motivosVistos[motivo]) return false;
    motivosVistos[motivo] = 1;
    var e = caja(); clearTimeout(ocultar);
    // (28-nov-2026) El sitio ya reintentó solo 3 veces antes de mostrar esto. Aviso con el diseño del sitio, el código del
    // error (para soporte) y dos acciones: «Reintentar» (vuelve a enviar lo pendiente) y cerrar.
    var txt = { "permission-denied": "La nube no aceptó el cambio (permisos).", "invalid-argument": "La nube no aceptó el formato del cambio.",
      "unauthenticated": "Tu sesión en la nube venció: cierra sesión y vuelve a entrar.", "preparar": "No se pudo preparar el envío.",
      "nube-cerrada": "La nube no está dando acceso (reglas de Firebase vencidas o cerradas): nada se comparte en vivo entre equipos hasta que el administrador publique las reglas." }[s.error.codigo] || "Parece un problema de conexión.";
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
// (auditoría 28-nov-2026) INDICADOR DE DESPLAZAMIENTO. Las tablas y listas más anchas que su caja (por ejemplo «Ventas del
// turno», con los botones Anular o Devolver fuera de la vista) escondían información sin avisar. Ahora, cuando hay más
// contenido hacia un lado, aparece en ese borde un difuminado con una flecha que desplaza la tabla, y la barra de
// desplazamiento queda visible. Vale para todo el sitio (perfil, ventanas y páginas): se detectan solas al dibujarse.
(function () {
  var SEL = ".rc-tabla-wrap, .vd-tabla-wrap, .bd-tabla-caja, .db-meses-wrap, .dl-lista, [data-desliza]";
  var FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  function marcar(el) {
    if (el.parentNode && el.parentNode.classList && el.parentNode.classList.contains("sx-marco")) return el.parentNode;
    var marco = document.createElement("div");
    marco.className = "sx-marco";
    el.parentNode.insertBefore(marco, el);
    marco.appendChild(el);
    // (30-nov-2026) El dueño prefiere la línea de desplazamiento a las flechas: ya no se agregan los botones «>»; la
    // barra fina de la marca queda siempre visible bajo todo lo que se desliza hacia el lado.
    el.addEventListener("scroll", function () { estado(el); }, { passive: true });
    return marco;
  }
  function estado(el) {
    var marco = el.parentNode; if (!marco || !marco.classList.contains("sx-marco")) return;
    var max = el.scrollWidth - el.clientWidth;
    marco.classList.toggle("sx-hay-izq", max > 2 && el.scrollLeft > 2);
    marco.classList.toggle("sx-hay-der", max > 2 && el.scrollLeft < max - 2);
  }
  var pendiente = false;
  function revisar() {
    pendiente = false;
    document.querySelectorAll(SEL).forEach(function (el) {
      if (!el.parentNode || el.closest(".sx-flecha")) return;
      // Solo se envuelve lo que de verdad se desborda (o ya está envuelto); lo demás queda intacto
      var ya = el.parentNode.classList && el.parentNode.classList.contains("sx-marco");
      if (!ya && el.scrollWidth - el.clientWidth <= 2) return;
      marcar(el); estado(el);
    });
  }
  function programar() { if (!pendiente) { pendiente = true; requestAnimationFrame(revisar); } }
  new MutationObserver(programar).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("resize", programar);
  programar();
})();
// ===================== App instalada: franja del reloj y botón «atrás» (29-nov-2026) =====================
// Franja del reloj: la barra de arriba del teléfono (hora, batería, señal) toma el color de lo que se ve
// pegado arriba de la pantalla (el encabezado del inicio, del perfil o de cada página, en modo claro u oscuro).
// Solo en la app (android-app/MainActivity.java instala window.CrediApp); en el navegador no hace nada.
(function () {
  if (!window.CrediApp || typeof window.CrediApp.barra !== "function") return;
  var ultimo = "";
  function rgba(txt) {
    var m = /rgba?\(([^)]+)\)/.exec(txt || ""); if (!m) return null;
    var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  // (30-nov-2026) Una capa que se está animando (el velo de Escanear que aparece o se va): cuánto le falta, para que
  // las barras del teléfono cambien de color al mismo ritmo en vez de saltar de golpe.
  var duracion = 0;
  function anotarAnimacion(el) {
    if (!el.getAnimations) return;
    el.getAnimations().forEach(function (an) {
      try {
        var t = an.effect.getComputedTiming();
        var resta = (t.endTime - (an.currentTime || 0)) / (an.playbackRate || 1);
        if (an.playState === "running" && isFinite(resta) && resta > duracion) duracion = Math.min(resta, 600);
      } catch (e) {}
    });
  }
  // Una ventana que se está cerrando (clase «saliendo») ya no cuenta: las barras van directo al color de lo que queda
  function saliendo(el) { return !!(el.closest && el.closest(".saliendo")); }
  // Color real de un punto: se suman las capas semitransparentes (encabezados de vidrio) hasta llegar a una opaca
  function colorEn(x, y) {
    var pila = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)], el = null, capas = [];
    for (var j = 0; j < pila.length; j++) {
      if (pila[j] && saliendo(pila[j])) { anotarAnimacion(pila[j].closest(".saliendo")); continue; }
      el = pila[j]; break;
    }
    for (; el && el.nodeType === 1; el = el.parentElement) {
      var cs = getComputedStyle(el);
      anotarAnimacion(el);
      // (30-nov-2026) Fondos dibujados en ::after / ::before que cubren todo el elemento (la barra de abajo pinta su
      // blanco en .bm::before para recortar el hueco del botón de escanear): sin esto la barra de gestos del teléfono
      // tomaba el gris de la página en vez del blanco de la barra.
      var pseudos = ["::after", "::before"];
      for (var q = 0; q < pseudos.length; q++) {
        var ps = getComputedStyle(el, pseudos[q]);
        if (!ps.content || ps.content === "none" || ps.display === "none") continue;
        if (!/^(absolute|fixed)$/.test(ps.position) || ps.top !== "0px" || ps.bottom !== "0px" || ps.left !== "0px" || ps.right !== "0px") continue;
        var pc = rgba(ps.backgroundColor);
        if (pc && pc.a > 0) capas.push(pc);
      }
      if (capas.length && capas[capas.length - 1].a >= .99) break;
      // (30-nov-2026) Un logo o ícono pintado con máscara (fondo azul recortado con la forma de las letras) no es el
      // fondo de la pantalla: con el teclado abierto el logo quedaba arriba y la franja del reloj se ponía azul.
      var mascara = cs.webkitMaskImage || cs.maskImage;
      if (mascara && mascara !== "none") continue;
      var c = rgba(cs.backgroundColor);
      if (c && c.a > 0) { capas.push(c); if (c.a >= .99) break; }
    }
    var oscuro = document.documentElement.getAttribute("data-credi-modo") === "oscuro";
    var r = oscuro ? 17 : 255, g = oscuro ? 17 : 255, b = oscuro ? 17 : 255;
    for (var i = capas.length - 1; i >= 0; i--) {
      var k = capas[i];
      r = k.r * k.a + r * (1 - k.a); g = k.g * k.a + g * (1 - k.a); b = k.b * k.a + b * (1 - k.a);
    }
    return [r, g, b].map(function (v) { return Math.round(v); });
  }
  function aHex(c) { return "#" + c.map(function (v) { return ("0" + v.toString(16)).slice(-2); }).join(""); }
  function esClaro(c) { return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000 > 150; }   // fondo claro → iconos oscuros
  // (30-nov-2026) Si la app trae «barras», la barra de gestos de abajo también toma el color de lo que se ve abajo
  // (en el registro azul, todo azul; con la barra blanca «Continuar con el registro», blanca).
  // (04-dic-2026) Lo que lleva data-bajo-barras (la pantalla inicial azul y el cielo estrellado del registro) se dibuja
  // también detrás de la franja del reloj y de la barra de gestos: el teléfono deja ver la continuación de la imagen en
  // vez de un color parejo. Se decide por cada borde: abajo, la barra blanca «Continuar con el registro» conserva su
  // barra de gestos blanca. La app pasa la altura de las barras en --app-arriba y --app-abajo (MainActivity.java).
  var bajoUltimo = "";
  function bajoBarras(x, y) {
    var el = document.elementFromPoint(x, y);
    return !!(el && el.closest && el.closest("[data-bajo-barras]") && !saliendo(el));
  }
  function pintar() {
    var x = Math.round(window.innerWidth / 2);
    duracion = 0;
    if (typeof window.CrediApp.bajoBarras === "function") {
      var bA = bajoBarras(x, 1), bB = bajoBarras(x, window.innerHeight - 1), clave = bA + "," + bB;
      if (clave !== bajoUltimo) { bajoUltimo = clave; try { window.CrediApp.bajoBarras(bA, bB); } catch (e) {} }
    }
    var arriba = colorEn(x, 2), hex = aHex(arriba);
    var dos = typeof window.CrediApp.barras === "function";
    var abajo = dos ? colorEn(x, window.innerHeight - 2) : null, hexAbajo = abajo ? aHex(abajo) : "";
    if (hex + hexAbajo === ultimo) return;
    ultimo = hex + hexAbajo;
    try {
      // Con una animación en curso (el velo de Escanear) las barras se tiñen en el mismo tiempo que el velo
      if (dos && typeof window.CrediApp.barrasSuave === "function") window.CrediApp.barrasSuave(hex, esClaro(arriba), hexAbajo, esClaro(abajo), Math.round(duracion));
      else if (dos) window.CrediApp.barras(hex, esClaro(arriba), hexAbajo, esClaro(abajo));
      else window.CrediApp.barra(hex, esClaro(arriba));
    } catch (e) {}
  }
  var pendiente = false;
  function programar() { if (!pendiente) { pendiente = true; requestAnimationFrame(function () { pendiente = false; pintar(); }); } }
  new MutationObserver(programar).observe(document.documentElement, { attributes: true, subtree: true, childList: true, attributeFilter: ["class", "hidden", "style", "data-credi-modo"] });
  window.addEventListener("hashchange", function () { programar(); setTimeout(programar, 400); });
  window.addEventListener("resize", programar);
  document.addEventListener("scroll", programar, true);
  // (30-nov-2026) Al terminar una animación (la hoja de presentación que sube, la pantalla de entrada que se
  // desvanece) se vuelve a medir: si no, las barras quedaban con el color de antes de que la hoja llegara.
  document.addEventListener("animationend", programar, true);
  document.addEventListener("transitionend", programar, true);
  window.addEventListener("load", programar);
  // (04-dic-2026) En estas revisiones se vuelve a mandar el color aunque no haya cambiado: al quitarse la pantalla azul
  // de Android, el sistema repone los iconos del tema (hora y batería oscuros) y había que corregirlos de nuevo.
  [300, 800, 1600, 3000, 3400, 5300].forEach(function (ms) { setTimeout(function () { ultimo = ""; programar(); }, ms); });
  programar();
})();

// Botón o gesto «atrás» del teléfono dentro de la app. MainActivity.java pregunta a window.CREDI_ATRAS():
// devuelve true si la app lo resolvió (cerró algo o volvió a la pantalla anterior) y false cuando ya está en la
// primera pantalla (el Resumen del perfil o el inicio sin sesión); entonces el teléfono pide otro toque para salir.
(function () {
  function visible(el) { return !!(el && !el.hidden && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden"); }
  var VENTANAS = ".mdl-velo, .cfg-velo, .foto-lupa, #ia-panel";
  window.CREDI_ATRAS = function () {
    // 1. Una ventana abierta: se cierra (igual que la tecla Escape; el chat de soporte, con su botón ✕)
    var abiertas = Array.prototype.filter.call(document.querySelectorAll(VENTANAS), visible);
    if (abiertas.length) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); return true; }
    if (visible(document.getElementById("soporte-panel")) && document.getElementById("sp-cerrar")) { document.getElementById("sp-cerrar").click(); return true; }
    // 2. El menú lateral abierto: se cierra
    var raiz = document.querySelector(".perfil");
    if (raiz && raiz.classList.contains("menu-abierto")) { var h = document.getElementById("perfil-hamb"); if (h) { h.click(); return true; } }
    var b = document.body.classList, hash = location.hash.replace(/^#/, "");
    // 2b. En el inicio, la hoja de presentación azul abierta: se baja con su X (js/saludo.js)
    var lamX = document.getElementById("in-lamina-x"), ini = document.querySelector(".inicio");
    if (ini && !ini.classList.contains("in-lamina-cerrada") && visible(lamX)) { lamX.click(); return true; }
    // 3. En el perfil: a la pantalla anterior; si no hay, al Resumen. En el Resumen ya no hay adónde volver.
    if (b.contains("ver-perfil")) {
      if (hash === "perfil-resumen" || hash === "perfil" || hash === "") return false;
      if (history.length > 1) history.back(); else if (window.CREDI_IR) window.CREDI_IR("perfil-resumen");
      return true;
    }
    // 4. Páginas y registro: de vuelta al inicio (o al perfil si hay sesión)
    if (b.contains("ver-pagina") || b.contains("ver-registro") || hash) {
      if (history.length > 1) history.back(); else if (window.CREDI_IR) window.CREDI_IR("");
      return true;
    }
    return false;
  };
})();
// ===================== Gestos táctiles (29-nov-2026) =====================
// En el teléfono, la tablet y la app instalada los gestos de siempre tienen efecto, como en una app nativa:
//  1. Deslizar desde el borde izquierdo hacia la derecha → volver a la pantalla anterior
//     (en el Resumen, que es la primera pantalla de la app, abre el menú).
//  2. Tirar hacia abajo estando arriba del todo → refrescar (trae lo último de la nube, como el logo del inicio).
//     Con una venta en curso en la caja no recarga la página: solo vuelve a dibujar la sección.
//  3. Con el menú abierto, deslizarlo hacia su borde → se cierra.
//  4. Ventana en forma de hoja (teléfono): bajarla desde arriba → se cierra (igual que la tecla Escape).
// Cada gesto acompaña al dedo y vibra suave al pasar el punto en que se activa. No actúa sobre campos de texto, firmas,
// mapas, ni nada marcado con data-sin-gestos. Solo con el dedo (el mouse y el lápiz no cambian).
(function () {
  if (!("ontouchstart" in window) && !(navigator.maxTouchPoints > 0)) return;
  var BORDE = 24, UMBRAL_ATRAS = 90, UMBRAL_REFRESCAR = 80, UMBRAL_MENU = 70, UMBRAL_HOJA = 110;
  // (30-nov-2026) La hoja de presentación de la portada tiene su propio gesto: arrastrarla hacia abajo la cierra
  // (js/saludo.js); ahí no debe además refrescar la página.
  var EXCLUIR = "input, textarea, select, canvas, [contenteditable], .mp-lienzo, .maplibregl-map, .rv-graf, [data-sin-gestos], .tk-pantalla, .inicio:not(.in-lamina-cerrada) .in-izq";
  var g = null, flecha = null, rueda = null;

  function vibrar() { if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) {} } }
  function raiz() { return document.querySelector(".perfil"); }
  function menuAbierto() { var r = raiz(); return !!(r && r.classList.contains("menu-abierto")); }
  function ladoDerecho() { return document.documentElement.getAttribute("data-menu-lado") === "derecha"; }
  function hojaAbierta() { var v = document.querySelectorAll(".mdl-velo"); return v.length ? v[v.length - 1] : null; }
  // (29-nov-2026) La zona que se desplaza: la del perfil o la de las páginas del sitio (ayuda, términos, blog…)
  function scroller() { return document.getElementById(document.body.classList.contains("ver-pagina") ? "vista-scroll" : "perfil-scroll"); }
  // (01-dic-2026, punto 33) «Arriba del todo» también mira la hoja o el panel que se está tocando (Configuración, menús,
  // listas con su propio desplazamiento): si cualquiera de ellos no está en su tope, tirar hacia abajo solo desplaza.
  // Antes solo miraba la página, y en Configuración refrescaba a mitad de la hoja.
  function arriba(obj) {
    var s = scroller(), d = document.scrollingElement || document.documentElement;
    if (!((!s || s.scrollTop <= 0) && d.scrollTop <= 0)) return false;
    for (var el = obj && obj.nodeType === 1 ? obj : null; el && el !== document.body; el = el.parentElement) {
      if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight + 1) return false;
    }
    return true;
  }
  function seccionActual() { var m = /^#perfil-(.+)$/.exec(location.hash); return m ? m[1] : ""; }

  function crearFlecha() {
    if (flecha) return flecha;
    flecha = document.createElement("div");
    flecha.className = "gs-atras"; flecha.setAttribute("aria-hidden", "true");
    flecha.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
    document.body.appendChild(flecha);
    return flecha;
  }
  function crearRueda() {
    if (rueda) return rueda;
    rueda = document.createElement("div");
    rueda.className = "gs-refrescar"; rueda.setAttribute("aria-hidden", "true");
    rueda.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/></svg>';
    document.body.appendChild(rueda);
    return rueda;
  }

  function atras() {
    var enPerfil = document.body.classList.contains("ver-perfil");
    if (enPerfil && (seccionActual() === "resumen" || seccionActual() === "" || history.length <= 1)) {
      var h = document.getElementById("perfil-hamb");
      if (h && getComputedStyle(h).display !== "none") h.click();
      return;
    }
    if (history.length > 1) history.back();
  }
  function refrescar() {
    var r = crearRueda();
    r.classList.add("girando");
    var ocupado = false;
    try { ocupado = !!(window.CREDI_OCUPADO && window.CREDI_OCUPADO()); } catch (e) {}
    if (ocupado && window.CREDI_PERFIL_IR && seccionActual()) {
      window.CREDI_PERFIL_IR(seccionActual());
      setTimeout(function () { r.classList.remove("girando", "listo"); r.style.cssText = ""; }, 500);
      return;
    }
    // (29-nov-2026) Refrescar deja a la persona en la MISMA página (sección del perfil o página del sitio): se anota antes
    // de recargar y js/navegacion.js la restaura si al volver la dirección llegara sin ella. Solo el logo lleva al inicio.
    // (01-dic-2026, punto 20) Si Configuración estaba abierta, se anota su sección para volver a abrirla en el mismo lugar
    var cfgSec = ""; try { cfgSec = window.CREDI_CONFIG_SEC ? window.CREDI_CONFIG_SEC() : ""; } catch (e) {}
    try { sessionStorage.setItem("credi_refresco", JSON.stringify({ h: location.hash.replace(/^#/, ""), t: Date.now(), cfg: cfgSec })); } catch (e) {}
    setTimeout(function () { location.reload(); }, 250);
  }

  document.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) { g = null; return; }
    var t = e.touches[0], obj = e.target;
    if (obj.closest && obj.closest(EXCLUIR)) { g = null; return; }
    g = { x: t.clientX, y: t.clientY, tipo: null, dx: 0, dy: 0, paso: false, obj: obj };
    var hoja = hojaAbierta();
    if (hoja) {
      var caja = hoja.querySelector(".mdl");
      if (caja && caja.contains(obj) && caja.scrollTop <= 0 && window.innerWidth <= 760) { g.tipo = "hoja?"; g.caja = caja; }
      return;
    }
    if (menuAbierto()) { g.tipo = "menu?"; g.menu = document.getElementById("perfil-lateral"); return; }
    // Con el menú a la derecha todo va en espejo: «volver» se desliza desde el borde derecho hacia la izquierda
    if (ladoDerecho() ? t.clientX >= window.innerWidth - BORDE : t.clientX <= BORDE) { g.tipo = "atras?"; return; }
    // (29-nov-2026) Tirar para refrescar en todo el sitio (perfil, páginas e inicio), también en la app y la tablet
    if (arriba(obj)) g.tipo = "refrescar?";
  }, { passive: true });

  document.addEventListener("touchmove", function (e) {
    if (!g || !g.tipo) return;
    var t = e.touches[0];
    g.dx = t.clientX - g.x; g.dy = t.clientY - g.y;
    // Se decide el gesto al moverse 10 px: si va en otra dirección, se suelta y la página se desplaza como siempre
    if (g.tipo.slice(-1) === "?") {
      if (Math.abs(g.dx) < 10 && Math.abs(g.dy) < 10) return;
      var horiz = Math.abs(g.dx) > Math.abs(g.dy);
      var base = g.tipo.slice(0, -1);
      if (base === "atras" && horiz && (ladoDerecho() ? g.dx < 0 : g.dx > 0)) g.tipo = "atras";
      else if (base === "menu" && horiz && (ladoDerecho() ? g.dx > 0 : g.dx < 0)) g.tipo = "menu";
      else if (base === "refrescar" && !horiz && g.dy > 0 && arriba(g.obj)) g.tipo = "refrescar";
      else if (base === "hoja" && !horiz && g.dy > 0) g.tipo = "hoja";
      else { g = null; return; }
    }
    if (e.cancelable) e.preventDefault();
    var d, lim;
    if (g.tipo === "atras") {
      d = Math.max(0, ladoDerecho() ? -g.dx : g.dx); lim = d >= UMBRAL_ATRAS;
      var f = crearFlecha(), der = ladoDerecho();
      f.classList.toggle("gs-der", der);
      f.style.transform = "translate(" + (der ? -Math.min(d * .5, 56) : Math.min(d * .5, 56)) + "px, " + (g.y - 22) + "px) scale(" + (lim ? 1.1 : 1) + ")" + (der ? " scaleX(-1)" : "");
      f.style.opacity = String(Math.min(1, d / UMBRAL_ATRAS));
      f.classList.toggle("listo", lim);
    } else if (g.tipo === "menu" && g.menu) {
      d = Math.abs(g.dx); lim = d >= UMBRAL_MENU;
      g.menu.style.setProperty("transition", "none", "important");
      g.menu.style.setProperty("transform", "translateX(" + (ladoDerecho() ? d : -d) + "px)", "important");
    } else if (g.tipo === "refrescar") {
      d = Math.max(0, g.dy); lim = d >= UMBRAL_REFRESCAR;
      var r = crearRueda(), baja = Math.min(d * .5, 70);
      r.style.transform = "translate(-50%, " + baja + "px) rotate(" + (d * 3) + "deg)";
      r.style.opacity = String(Math.min(1, d / UMBRAL_REFRESCAR));
      r.classList.toggle("listo", lim);
    } else if (g.tipo === "hoja" && g.caja) {
      d = Math.max(0, g.dy); lim = d >= UMBRAL_HOJA;
      g.caja.style.setProperty("transition", "none", "important");
      g.caja.style.setProperty("transform", "translateY(" + d + "px)", "important");
    }
    if (lim && !g.paso) vibrar();
    g.paso = !!lim;
  }, { passive: false });

  function soltar() {
    if (!g || !g.tipo || g.tipo.slice(-1) === "?") { g = null; return; }
    var hecho = g.paso, tipo = g.tipo, menu = g.menu, caja = g.caja;
    if (flecha) { flecha.style.opacity = "0"; flecha.classList.remove("listo"); }
    if (tipo === "menu" && menu) {
      menu.style.removeProperty("transition");
      if (hecho) { var h = document.getElementById("perfil-hamb"); if (h) h.click(); }
      setTimeout(function () { menu.style.removeProperty("transform"); }, hecho ? 0 : 10);
    }
    if (tipo === "hoja" && caja) {
      caja.style.setProperty("transition", "transform .2s ease", "important");
      if (hecho) {
        caja.style.setProperty("transform", "translateY(100%)", "important");
        setTimeout(function () { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); }, 180);
      } else {
        caja.style.setProperty("transform", "translateY(0)", "important");
        setTimeout(function () { caja.style.removeProperty("transform"); caja.style.removeProperty("transition"); }, 220);
      }
    }
    if (tipo === "refrescar") {
      if (hecho) refrescar();
      else if (rueda) { rueda.style.opacity = "0"; rueda.classList.remove("listo"); }
    }
    if (tipo === "atras" && hecho) atras();
    g = null;
  }
  document.addEventListener("touchend", soltar, { passive: true });
  document.addEventListener("touchcancel", function () { if (g) { g.paso = false; soltar(); } }, { passive: true });
})();

// ===== ÍCONOS CON DEGRADADO A LO LARGO DEL TRAZO (pedido del dueño, 30-nov-2026, variante B) =====
// Cada ícono de línea (viewBox 24×24) se lee como UNA sola línea dibujada de punta a punta, en el orden en que
// están sus trazos: el primer 70 % va en tinta y el último 30 % se tiñe hacia el azul de marca #1866E2.
// No es un degradado que barre la imagen: el color avanza siguiendo el trazo. Para lograrlo, el tramo final de cada
// trazo se repite en 8 copias que muestran solo un pedacito (stroke-dasharray) con un tono cada vez más azul.
// Solo se tiñen los íconos en tinta neutra oscura: los blancos sobre botones azules y los rojos/verdes con significado
// quedan como están. Los íconos con animación de trazo propia tampoco se tocan.
// (30-nov-2026, corrección) Se trabaja por lotes en dos fases: primero se LEEN todos los íconos nuevos (estilos y largos)
// y recién después se ESCRIBEN las copias. Antes se leía y escribía ícono por ícono, y cada lectura obligaba al navegador
// a recalcular los estilos de toda la página: cambiar de sección tardaba 8–10 s y en el teléfono parecía congelado.
// Un ícono ya teñido que solo se mueve de lugar no se vuelve a procesar.
(function () {
  // (01-dic-2026) El final del trazo toma el color de interfaz elegido (--marca-rgb), no siempre el azul
  function leerAzul() { try { var v = getComputedStyle(document.documentElement).getPropertyValue("--marca-rgb").match(/\d+/g); return v && v.length >= 3 ? [+v[0], +v[1], +v[2]] : [24, 102, 226]; } catch (e) { return [24, 102, 226]; } }
  var AZUL = null, TINTA = [17, 19, 46], CORTE = 0.7, BANDAS = 8, NS = "http://www.w3.org/2000/svg";
  var FORMAS = "path,circle,rect,line,polyline,polygon,ellipse";
  var mezclaCSS = window.CSS && CSS.supports && CSS.supports("color", "color-mix(in srgb, red 50%, blue)");
  function rgb(s) { var m = String(s).match(/[\d.]+/g); return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : null; }
  function tono(tinta, t, usarActual) {
    if (usarActual && mezclaCSS) return "color-mix(in srgb, var(--marca, #1866E2) " + Math.round(t * 100) + "%, currentColor)";
    if (!AZUL) AZUL = leerAzul();   // se lee al primer uso, con el CSS ya cargado
    return "rgb(" + tinta.map(function (v, i) { return Math.round(v + (AZUL[i] - v) * t); }).join(",") + ")";
  }
  function originales(svg) {
    return [].slice.call(svg.querySelectorAll(FORMAS)).filter(function (e) {
      return !e.classList.contains("ic-g") && !e.closest("defs,mask,clipPath,symbol,pattern");
    });
  }
  // Fase 1: solo lectura. Devuelve el plan de un ícono o null si no se tiñe.
  function leer(svg) {
    if (svg.getAttribute("viewBox") !== "0 0 24 24" || svg.closest("[data-sin-degradado]")) return null;
    var els = originales(svg);
    if (svg.__icgFirma && svg.__icgFirma.length === els.length && svg.__icgFirma.every(function (e, i) { return e === els[i]; })) return null;
    var cs = getComputedStyle(svg);
    if (cs.fill !== "none" || cs.stroke === "none") return null;
    var plan = { svg: svg, els: els, linea: true, tenir: false };
    var tinta = rgb(cs.stroke); if (!tinta) return plan;
    var eraAzul = Math.abs(tinta[0]) < 40 && Math.abs(tinta[1] - 100) < 40 && tinta[2] > 215;
    if (eraAzul) tinta = TINTA.slice();
    var mx = Math.max.apply(null, tinta), mn = Math.min.apply(null, tinta);
    var luz = (0.2126 * tinta[0] + 0.7152 * tinta[1] + 0.0722 * tinta[2]) / 255;
    if (luz > 0.72 || mx - mn > 70) return plan;                   // blanco, rojo o verde: se deja igual
    var trazos = [];
    for (var i = 0; i < els.length; i++) {
      var s = getComputedStyle(els[i]);
      if (s.stroke === "none" || s.display === "none") continue;
      var propio = !els[i].hasAttribute("data-icg");               // el guion que pusimos nosotros no cuenta
      if ((propio && s.strokeDasharray !== "none") || (s.animationName && s.animationName !== "none")) return plan;
      var L = 0; try { L = els[i].getTotalLength() || 0; } catch (x) { }
      trazos.push({ e: els[i], L: L });
    }
    if (!trazos.length) return plan;
    plan.tenir = true; plan.trazos = trazos; plan.tinta = tinta; plan.eraAzul = eraAzul;
    plan.usarActual = !eraAzul && cs.stroke === cs.color;
    return plan;
  }
  function limpiar(svg) {
    [].slice.call(svg.querySelectorAll(".ic-g")).forEach(function (c) { c.remove(); });
    [].slice.call(svg.querySelectorAll("[data-icg]")).forEach(function (e) {
      ["stroke", "stroke-dasharray", "stroke-dashoffset", "visibility"].forEach(function (p) { e.style.removeProperty(p); });
      e.removeAttribute("data-icg");
    });
  }
  // Fase 2: solo escritura.
  function escribir(p) {
    var svg = p.svg;
    svg.classList.add("ic-linea");
    limpiar(svg);
    svg.__icgFirma = p.els;
    if (!p.tenir) return;
    var total = p.trazos.reduce(function (a, t) { return a + t.L; }, 0); if (total <= 0) return;
    var corte = total * CORTE, paso = (total - corte) / BANDAS, acum = 0;
    p.trazos.forEach(function (t) {
      var e = t.e, L = t.L, a = acum, b = acum + L; acum = b;
      if (p.eraAzul) { e.setAttribute("data-icg", ""); e.style.setProperty("stroke", "rgb(17,19,46)", "important"); }
      if (b <= corte || L <= 0) return;
      e.setAttribute("data-icg", "");
      if (corte > a) e.style.setProperty("stroke-dasharray", (corte - a) + " " + (L * 2 + 1), "important");
      else e.style.setProperty("visibility", "hidden", "important");
      var ref = e;
      for (var n = 0; n < BANDAS; n++) {
        var s0 = Math.max(a, corte + paso * n), s1 = Math.min(b, corte + paso * (n + 1));
        if (s1 <= s0) continue;
        var c = e.cloneNode(false);
        c.removeAttribute("id"); c.removeAttribute("data-icg");
        c.setAttribute("class", "ic-g"); c.setAttribute("aria-hidden", "true");
        c.style.setProperty("visibility", "visible", "important");
        c.style.setProperty("stroke", tono(p.tinta, (n + 1) / BANDAS, p.usarActual), "important");
        c.style.setProperty("stroke-dasharray", (s1 - s0) + " " + (L * 2 + 1), "important");
        c.style.setProperty("stroke-dashoffset", String(-(s0 - a)), "important");
        ref.parentNode.insertBefore(c, ref.nextSibling); ref = c;
      }
    });
  }
  function juntar(raiz, lista) {
    if (!raiz || raiz.nodeType !== 1) return;
    if (raiz.namespaceURI === NS) { var s = raiz.closest("svg"); if (s && lista.indexOf(s) < 0) lista.push(s); return; }
    if (raiz.querySelectorAll) [].slice.call(raiz.querySelectorAll('svg[viewBox="0 0 24 24"]')).forEach(function (s) {
      if (lista.indexOf(s) < 0) lista.push(s);
    });
  }
  function procesarLote(svgs) {
    var planes = [];
    svgs.forEach(function (s) { var p = leer(s); if (p) planes.push(p); });   // todo lo que se lee, primero
    planes.forEach(escribir);                                                     // y después todo lo que se escribe
  }
  var obs = new MutationObserver(function (lista) {
    var svgs = [];
    lista.forEach(function (m) {
      [].slice.call(m.addedNodes).forEach(function (n) {
        if (n.nodeType === 1 && !(n.classList && n.classList.contains("ic-g"))) juntar(n, svgs);
      });
    });
    if (svgs.length) procesarLote(svgs);
    obs.takeRecords();                                             // descarta las copias que acabamos de insertar
  });
  function iniciar() {
    var svgs = []; juntar(document.body, svgs); procesarLote(svgs);
    obs.observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) iniciar(); else document.addEventListener("DOMContentLoaded", iniciar);
})();
