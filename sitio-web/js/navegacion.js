(function () {
  var P = {"registrar": "Registrar", "olvido-clave": "¿Olvidaste tu clave?", "terminos": "Términos y condiciones", "ayuda": "Centro de ayuda", "instructivo": "Cómo funciona", "privacidad": "Política de privacidad", "cursos": "Cursos y financiamiento estatal", "nosotros": "Sobre Logabilim", "blog": "Blog y novedades", "verificar": "Verificación de documentos", "libreta": "Libreta familiar", "precios": "Planes y precios", "instagram": "Instagram", "facebook": "Facebook", "x": "X (Twitter)", "youtube": "YouTube", "ingreso-negocio": "Ingresar como negocio", "ingreso-cliente": "Ingresar como cliente"};
  var titulo = document.getElementById("vista-titulo");

  // (30-nov-2026, auditoría caso 10) El perfil (js/perfil.js, 2 MB) se descarga solo cuando se entra a él. En la portada
  // se adelanta con baja prioridad unos segundos después de cargar, para que el ingreso no espere.
  var cargaPerfil = null;
  function cargarPerfil() {
    if (window.CREDI_PERFIL_IR) return Promise.resolve();
    if (!cargaPerfil) cargaPerfil = new Promise(function (ok) {
      var s = document.createElement("script");
      s.src = "js/perfil.js";
      s.onload = function () { ok(); };
      s.onerror = function () { cargaPerfil = null; ok(); };   // sin señal: se reintenta en la próxima entrada
      document.body.appendChild(s);
    });
    return cargaPerfil;
  }
  window.CREDI_CARGAR_PERFIL = cargarPerfil;
  window.addEventListener("load", function () {
    // (5-dic-2026, rendimiento) Con ahorro de datos o señal lenta no se adelanta el perfil (2 MB) en la portada
    var red = navigator.connection || {};
    if (red.saveData || /(^|-)2g$|3g$/.test(red.effectiveType || "")) return;
    setTimeout(function () {
      if (window.CREDI_PERFIL_IR || document.querySelector('link[href="js/perfil.js"]')) return;
      var l = document.createElement("link"); l.rel = "prefetch"; l.as = "script"; l.href = "js/perfil.js"; document.head.appendChild(l);
    }, 4000);
  });

  // El perfil (de negocio o de cliente) solo se ve con la sesión iniciada.
  // Devuelve el rol al que le falta la sesión, o null si puede entrar.
  function rolSinSesion() {
    var db = window.CREDI_DB;
    var rol = db ? db.rolSesion() : "negocio";
    var ok = db && (rol === "cliente" ? db.sesionCliente() : db.sesionActual());
    return ok ? null : rol;
  }
  function pedirAcceso(rol) {
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    mostrar("");
    document.getElementById("rol-" + rol).checked = true;
    // (auditoría caso 2) Si la sesión se cerró para pedir la credencial nueva, se explica por qué
    var aviso = ""; try { aviso = sessionStorage.getItem("credi_aviso_ingreso") || ""; sessionStorage.removeItem("credi_aviso_ingreso"); } catch (e) {}
    document.getElementById(rol + "-error").textContent = aviso || (rol === "cliente"
      ? "Inicia sesión para entrar a tu cuenta de cliente."
      : "Inicia sesión para entrar al portal de tu negocio.");
    document.getElementById(rol + "-id").focus();
  }

  // Con la sesión iniciada, la página principal es el perfil: volver o ir al inicio lleva a la
  // última sección del perfil que se vio. Al inicio solo se vuelve después de cerrar sesión.
  // Con sesión, la página principal del perfil es el Resumen
  var ultimoPerfil = "perfil-resumen";
  function haySesion() { return !!(window.CREDI_DB && window.CREDI_DB.haySesion()); }

  function mostrar(n) {
    document.documentElement.removeAttribute("data-arranque");   // ver js/tema-inicial.js
    if (n === "" && haySesion()) {
      n = "perfil-resumen";
      try { history.replaceState(null, "", location.pathname + location.search + "#" + n); } catch (e) {}
    }
    if (n === "perfil" || n.indexOf("perfil-") === 0) ultimoPerfil = n;
    var falta = (n === "perfil" || n.indexOf("perfil-") === 0) ? rolSinSesion() : null;
    if (falta) { pedirAcceso(falta); return; }
    document.body.classList.remove("ver-pagina", "ver-registro", "ver-perfil");
    document.title = "Logabilim";
    if (n === "registrar" || n === "registrar-negocio" || n === "registrar-cliente" || n === "registrar-negocio-datos" || n === "registrar-cliente-datos") {
      document.body.classList.add("ver-registro");
      if (window.CREDI_REGISTRO_INICIAR) window.CREDI_REGISTRO_INICIAR(n.slice(10));
      document.title = "Registrar · Logabilim";
      document.body.scrollTop = 0;
      window.scrollTo(0, 0);
    } else if (n === "perfil" || n.indexOf("perfil-") === 0) {
      document.body.classList.add("ver-perfil");
      document.title = "Perfil · Logabilim";
      document.body.scrollTop = 0;
      window.scrollTo(0, 0);
      cargarPerfil().then(function () { if (window.CREDI_PERFIL_IR) window.CREDI_PERFIL_IR(n.slice(7)); });
    } else if (P[n]) {
      titulo.textContent = P[n];
      document.title = P[n] + " · Logabilim";
      document.body.classList.add("ver-pagina");
      if (window.CREDI_PAGINA) window.CREDI_PAGINA(n);
      window.scrollTo(0, 0);
      var vs = document.getElementById("vista-scroll");
      if (vs) vs.scrollTop = 0;
    }
  }
  function ir(url) {
    var n = String(url).replace(/^.*\//, "").replace(/\.html$/, "").replace(/^#/, "");
    try { location.hash = n; } catch (e) {}
    mostrar(n);
  }
  window.CREDI_IR = ir;
  document.addEventListener("click", function (e) {
    if (e.target.closest("a[data-sin-pagina]")) { e.preventDefault(); return; }
    // (28-nov-2026) El logo del inicio ya está en el inicio: sirve para refrescar el sitio (trae lo último de la nube)
    if (e.target.closest("a[data-recargar]")) { e.preventDefault(); try { history.replaceState(null, "", location.pathname + location.search); } catch (er) {} location.reload(); return; }
    var a = e.target.closest("a[data-pagina]");
    if (a) { e.preventDefault(); ir(a.getAttribute("data-pagina")); }
  });
  window.addEventListener("hashchange", function () { mostrar(location.hash.slice(1)); });
  // Sesión compartida entre pestañas: si se cierra en una, se cierra en todas; si se inicia o cambia de cuenta, las demás se ponen al día
  function cuentaDe(v) { try { var s = JSON.parse(v || "null"); return s && s.id ? s.tipo + ":" + s.id : ""; } catch (e) { return ""; } }
  window.addEventListener("storage", function (e) {
    if (e.key !== "credi_sesion_activa" && e.key !== null) return;
    var antes = cuentaDe(e.oldValue), ahora = cuentaDe(e.key === null ? null : e.newValue);
    if (e.key !== null && antes === ahora) return;   // solo se renovó el plazo de la misma sesión
    var enPerfil = document.body.classList.contains("ver-perfil");
    if (!ahora) {
      ultimoPerfil = "perfil-resumen";
      if (enPerfil || document.body.classList.contains("ver-pagina")) {
        try { history.replaceState(null, "", location.pathname + location.search); } catch (err) {}
        mostrar("");
      }
    } else if (enPerfil) {
      ir("perfil-resumen");
    } else if (!document.body.classList.contains("ver-pagina") && !document.body.classList.contains("ver-registro")) {
      ir("perfil-resumen");
    }
  });
  // (29-nov-2026) Refrescar (tirar hacia abajo en el teléfono, la tablet o la app) vuelve a la MISMA página: js/responsive.js
  // anota la página antes de recargar y, si la dirección vuelve sin ella, se restaura aquí. Solo el logo lleva al inicio.
  function paginaInicial() {
    var h = location.hash.slice(1), r = null;
    try { r = JSON.parse(sessionStorage.getItem("credi_refresco") || "null"); sessionStorage.removeItem("credi_refresco"); } catch (e) {}
    if (!h && r && r.h && Date.now() - (r.t || 0) < 60000) {
      h = r.h;
      try { history.replaceState(null, "", location.pathname + location.search + "#" + h); } catch (e) {}
    }
    // (01-dic-2026, punto 20) Si se refrescó con Configuración abierta, se vuelve a abrir en la misma sección apenas el perfil
    // (que carga después) está listo
    if (r && r.cfg && Date.now() - (r.t || 0) < 60000) {
      var intentos = 0, abrirCfg = setInterval(function () {
        intentos++;
        if (window.CREDI_CONFIG_ABRIR && document.body.classList.contains("ver-perfil")) { clearInterval(abrirCfg); setTimeout(function () { try { window.CREDI_CONFIG_ABRIR(r.cfg); } catch (e) {} }, 200); }
        else if (intentos > 60) clearInterval(abrirCfg);
      }, 150);
    }
    return h;
  }
  // El logo (del menú del perfil o de las páginas) lleva a la página principal y la refresca: el Resumen con la sesión
  // abierta o el inicio del sitio sin ella. El logo de la portada ya lo hace (data-recargar).
  document.addEventListener("click", function (e) {
    var logo = e.target.closest && e.target.closest(".perfil-lateral .perfil-marca, #pg-logo");
    if (!logo) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try { sessionStorage.removeItem("credi_refresco"); history.replaceState(null, "", location.pathname + location.search + (haySesion() ? "#perfil-resumen" : "")); } catch (er) {}
    location.reload();
  }, true);
  // La primera vista espera a que la base de datos termine de cargar desde la nube
  var inicial = paginaInicial();
  if (window.CREDI_DB && window.CREDI_DB.listo) window.CREDI_DB.listo.then(function () { mostrar(location.hash.slice(1) || inicial); });
  else mostrar(inicial);
})();
