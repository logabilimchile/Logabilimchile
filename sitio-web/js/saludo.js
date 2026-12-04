// Saludo de la portada: texto fijo según la hora del día.
(function () {
  var hora = new Date().getHours();
  var saludo = hora >= 5 && hora < 12 ? "Buenos días" : hora >= 12 && hora < 20 ? "Buenas tardes" : "Buenas noches";
  var el = document.getElementById("saludo");
  if (el) el.textContent = saludo + ", es un agrado tenerte aquí";
})();

// ===== Portada en el teléfono y la tablet (30-nov-2026) =====
// El panel azul («Fiado ordenado, barrio fuerte.») es una lámina sobre el formulario, con un margen borroso alrededor
// para que se note que detrás está el inicio de sesión. La X (o tocar el borde borroso) la quita; no vuelve a salir
// mientras dure la visita. Los enlaces del pie (Ayuda, Instructivo…) se despliegan con una pestaña chica.
// En el computador nada de esto se ve (css/15-renovacion.css, «PORTADA EN EL TELÉFONO»).
(function () {
  var inicio = document.querySelector(".inicio"); if (!inicio) return;
  var CLAVE = "credi_portada_lamina";
  // (30-nov-2026, 2.ª vuelta) La lámina es una hoja que sube desde abajo; la X la baja con animación.
  // Sale cada vez que se abre la app, pero solo de entrada: si ya se entró al perfil en esta visita, no vuelve.
  var recordar = function () { try { sessionStorage.setItem(CLAVE, "1"); } catch (e) {} };
  var cerrar = function () {
    recordar();
    if (inicio.classList.contains("in-lamina-cerrada") || inicio.classList.contains("in-lamina-saliendo")) return;
    var quieto = !window.matchMedia("(max-width: 839px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quieto) { inicio.classList.add("in-lamina-cerrada"); return; }
    inicio.classList.add("in-lamina-saliendo");
    setTimeout(function () { inicio.classList.remove("in-lamina-saliendo"); inicio.classList.add("in-lamina-cerrada"); }, 260);
  };
  try { if (sessionStorage.getItem(CLAVE) === "1") inicio.classList.add("in-lamina-cerrada"); } catch (e) {}
  var revisarPerfil = function () {
    if (document.body.classList.contains("ver-perfil")) { recordar(); inicio.classList.add("in-lamina-cerrada"); }
  };
  revisarPerfil();
  new MutationObserver(revisarPerfil).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  var x = document.getElementById("in-lamina-x");
  if (x) x.addEventListener("click", cerrar);
  // (30-nov-2026, pedido del dueño) En el teléfono la hoja también se quita arrastrándola hacia abajo, como cualquier
  // hoja del sistema: sigue al dedo y, si se suelta lejos (o con un tirón rápido), termina de bajar; si no, vuelve.
  var lam = inicio.querySelector(".in-izq");
  if (lam) {
    var arr = null;
    lam.addEventListener("touchstart", function (e) {
      if (!window.matchMedia("(max-width: 839px)").matches || inicio.classList.contains("in-lamina-cerrada") || e.touches.length !== 1) return;
      if (lam.scrollTop > 0) return;   // si la hoja está desplazada, primero se desplaza hasta arriba
      arr = { y: e.touches[0].clientY, t: Date.now(), dy: 0, activo: false };
    }, { passive: true });
    lam.addEventListener("touchmove", function (e) {
      if (!arr) return;
      var dy = e.touches[0].clientY - arr.y;
      if (!arr.activo) {
        if (dy < -6) { arr = null; return; }   // hacia arriba: se deja desplazar normal
        if (dy < 8) return;
        arr.activo = true; inicio.classList.add("in-lamina-arrastre");
      }
      arr.dy = Math.max(0, dy);
      lam.style.transform = "translateY(" + arr.dy + "px)";
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    var soltar = function () {
      if (!arr) return;
      var a = arr; arr = null;
      if (!a.activo) return;
      var rapido = a.dy / Math.max(1, Date.now() - a.t) > .6;
      lam.style.transition = "transform .24s cubic-bezier(.2, .8, .2, 1)";
      if (a.dy > lam.offsetHeight * .22 || (rapido && a.dy > 40)) {
        recordar();
        lam.style.transform = "translateY(100%)";
        inicio.classList.add("in-lamina-soltando");
        setTimeout(function () {
          inicio.classList.remove("in-lamina-arrastre", "in-lamina-soltando"); inicio.classList.add("in-lamina-cerrada");
          lam.style.transform = ""; lam.style.transition = "";
        }, 240);
      } else {
        lam.style.transform = "";
        setTimeout(function () { inicio.classList.remove("in-lamina-arrastre"); lam.style.transition = ""; }, 240);
      }
    };
    lam.addEventListener("touchend", soltar);
    lam.addEventListener("touchcancel", soltar);
  }
  // Tocar el margen borroso (fuera de la lámina) también la quita
  inicio.addEventListener("click", function (e) {
    if (e.target === inicio && !inicio.classList.contains("in-lamina-cerrada") && window.matchMedia("(max-width: 839px)").matches) cerrar();
  });
  var p = document.getElementById("pie-pestana");
  // Los enlaces se abren en una hoja que sube desde abajo, como «Más funciones» (la portada no se desplaza).
  // Se cierra con «Cerrar», tocando el velo de atrás o al elegir un enlace.
  if (p) {
    var pie = p.parentNode;
    var hoja = function (abrir) { p.setAttribute("aria-expanded", String(abrir)); pie.classList.toggle("pie-abierto", abrir); };
    p.addEventListener("click", function () { hoja(p.getAttribute("aria-expanded") !== "true"); });
    pie.addEventListener("click", function (e) {
      if (e.target === pie || e.target.closest("[data-pie-cerrar], #pie-inicio-nav a")) { if (pie.classList.contains("pie-abierto")) hoja(false); }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && pie.classList.contains("pie-abierto")) hoja(false); });
  }
})();

// ===== Ingreso: mostrar/ocultar la clave, formularios de acceso y «Continuar con Google» =====
document.querySelectorAll(".ver").forEach(function (boton) {
  boton.addEventListener("click", function () {
    var campo = boton.parentNode.querySelector("input");
    var visible = campo.type === "password";
    campo.type = visible ? "text" : "password";
    boton.textContent = visible ? "Ocultar" : "Mostrar";
    boton.setAttribute("aria-pressed", String(visible));
    boton.setAttribute("aria-label", visible ? "Ocultar clave" : "Mostrar clave");
  });
});

// Los formularios llevan a su página de destino (validando sus campos antes de avanzar)
document.querySelectorAll("form[data-destino]").forEach(function (f) {
f.addEventListener("submit", function (e) {
  e.preventDefault();
  var campos = f.querySelectorAll("input, select, textarea");
  for (var i = 0; i < campos.length; i++) {
    if (!campos[i].checkValidity()) {
      campos[i].reportValidity();
      return;
    }
  }
  // Negocio: el ID y la clave deben coincidir con un negocio registrado
  if (f.id === "form-negocio" && window.CREDI_DB) {
    var error = document.getElementById("negocio-error");
    var boton = f.querySelector('button[type="submit"]');
    error.textContent = "";
    boton.disabled = true;
    if (window.CREDI_DB.ponerMantener) window.CREDI_DB.ponerMantener(!!(f.elements.mantener && f.elements.mantener.checked));
    window.CREDI_DB.iniciarSesion(f.elements.negocio_id.value, f.elements.clave.value)
      .then(function () {
        f.reset();
        if (window.CREDI_IR) window.CREDI_IR("perfil-resumen");
      })
      .catch(function (err) { error.textContent = err.message; })
      .then(function () { boton.disabled = false; });
    return;
  }
  // Cliente: ID de cliente o RUT, y la clave que eligió al registrarse
  if (f.id === "form-cliente" && window.CREDI_DB) {
    var errorC = document.getElementById("cliente-error");
    var botonC = f.querySelector('button[type="submit"]');
    errorC.textContent = "";
    botonC.disabled = true;
    if (window.CREDI_DB.ponerMantener) window.CREDI_DB.ponerMantener(!!(f.elements.mantener && f.elements.mantener.checked));
    window.CREDI_DB.iniciarSesionCliente(f.elements.identificador.value, f.elements.clave.value)
      .then(function () {
        f.reset();
        if (window.CREDI_IR) window.CREDI_IR("perfil-resumen");
      })
      .catch(function (err) { errorC.textContent = err.message; })
      .then(function () { botonC.disabled = false; });
    return;
  }
  var destino = f.getAttribute("data-destino");
  if (window.CREDI_IR) { window.CREDI_IR(destino); } else { location.href = destino; }
});
f.addEventListener("input", function () {
  var error = f.querySelector(".form-error");
  if (error) error.textContent = "";
});
});

// (14-nov-2026) «Continuar con Google»: entra a la cuenta que tenga vinculada esa cuenta de Google. Si aún no está
// vinculada, se explica cómo: ingresando una vez con el ID o RUT y la clave (queda vinculada sola) o registrándose.
document.querySelectorAll('[data-google^="ingreso-"]').forEach(function (b) {
b.addEventListener("click", function () {
  var tipo = b.getAttribute("data-google") === "ingreso-negocio" ? "negocio" : "cliente";
  var error = document.getElementById(tipo + "-error");
  if (!window.CREDI_DB || !window.CREDI_DB.iniciarSesionGoogle) return;
  error.textContent = "";
  b.disabled = true;
  var fm = document.getElementById("form-" + tipo);
  if (window.CREDI_DB.ponerMantener) window.CREDI_DB.ponerMantener(!!(fm && fm.elements.mantener && fm.elements.mantener.checked));
  window.CREDI_DB.iniciarSesionGoogle(tipo)
    .then(function () { if (window.CREDI_IR) window.CREDI_IR("perfil-resumen"); })
    .catch(function (err) {
      error.textContent = err.codigo === "sin-vinculo"
        ? err.message + " Si ya tienes cuenta, ingresa ahora con tu " + (tipo === "negocio" ? "ID o RUT" : "ID de cliente o RUT") + " y tu clave: tu Google quedará vinculado. Si eres nuevo, toca «Registrarse»."
        : err.message;
    })
    .then(function () { b.disabled = false; });
});
});

// Ingreso del negocio: ID (se pasa a mayúsculas) o RUT
var idNegocio = document.getElementById("negocio-id");
if (idNegocio) {
idNegocio.addEventListener("input", function () {
  if (/^rneg/i.test(idNegocio.value) && idNegocio.value !== idNegocio.value.toUpperCase()) idNegocio.value = idNegocio.value.toUpperCase();
  idNegocio.setCustomValidity("");
});
idNegocio.addEventListener("invalid", function () {
  idNegocio.setCustomValidity(idNegocio.value.trim() === "" ? "Escribe el ID de tu negocio o tu RUT." : "");
});
}

// (auditoría 28-nov-2026) Se quitó el atajo del botón «Ingresar» (#in-ir-ingreso): ese botón ya no existe en la portada.
// (02-dic-2026, punto 8) Ingreso con huella en la app y «mantener sesión» solo en el sitio web.
// En la app la sesión queda abierta hasta «Cerrar sesión» y se protege con la huella al volver (más abajo), así que la
// casilla no se muestra. Si la última cuenta que ingresó en este
// teléfono tiene la huella activada aquí, junto a «Ingresar» aparece el botón de huella (en la pestaña Negocio o Cliente
// que corresponda). La huella se comprueba con la llave pública guardada en la cuenta (js/db.js, iniciarSesionHuella).
(function () {
  var esApp = !!(window.CrediHuella || window.CrediApp || window.Capacitor);
  if (esApp) document.querySelectorAll(".mantener-sesion").forEach(function (l) { l.hidden = true; });
  // (03-dic-2026, pedido del dueño) En el sitio web la casilla viene marcada o no según lo que se eligió la última vez en este
  // navegador, y se recuerda apenas se toca (no hace falta ingresar). Las pestañas Negocio y Cliente van sincronizadas.
  else {
    var cajas = document.querySelectorAll('.mantener-sesion input[name="mantener"]');
    var pref = !!(window.CREDI_DB && window.CREDI_DB.preferenciaMantener && window.CREDI_DB.preferenciaMantener());
    cajas.forEach(function (c) {
      c.checked = pref;
      c.addEventListener("change", function () {
        cajas.forEach(function (o) { o.checked = c.checked; });
        try { localStorage.setItem("credi_mantener_pref", c.checked ? "1" : "0"); } catch (e) {}
      });
    });
  }
  function pintar() {
    var h = window.CREDI_DB && window.CREDI_DB.huellaIngreso ? window.CREDI_DB.huellaIngreso() : null;
    document.querySelectorAll("[data-huella-ingreso]").forEach(function (b) {
      var si = !!h && b.getAttribute("data-huella-ingreso") === h.tipo;
      b.hidden = !si;
      if (si) { b.setAttribute("aria-label", "Ingresar con mi huella (" + h.nombre + ")"); b.title = "Ingresar con mi huella · " + h.nombre; }
    });
  }
  function errorTexto(ex) {
    var n = ex && ex.name;
    return n === "NotAllowedError" ? "Se canceló o no se reconoció la huella. Inténtalo de nuevo o ingresa con tu clave."
      : n === "InvalidStateError" ? "Cambiaron las huellas de este teléfono: ingresa con tu clave y vuelve a activar la huella en Configuración › Seguridad."
      : (ex && ex.message) || "No se pudo ingresar con la huella. Ingresa con tu clave.";
  }
  document.querySelectorAll("[data-huella-ingreso]").forEach(function (b) {
    b.addEventListener("click", function () {
      var tipo = b.getAttribute("data-huella-ingreso"), error = document.getElementById(tipo + "-error");
      if (error) error.textContent = "";
      b.disabled = true;
      window.CREDI_DB.iniciarSesionHuella()
        .then(function () { if (window.CREDI_IR) window.CREDI_IR("perfil-resumen"); })
        .catch(function (ex) { if (error) error.textContent = errorTexto(ex); })
        .then(function () { b.disabled = false; });
    });
  });
  pintar();
  // Los datos de la nube llegan después de abrir la página: se vuelve a mirar cuando cambian
  window.addEventListener("storage", pintar);
  window.addEventListener("hashchange", function () { setTimeout(pintar, 50); });
  if (window.CREDI_DB && window.CREDI_DB.listo) window.CREDI_DB.listo.then(pintar);

  // ===================== Al volver a la app con la sesión abierta (03-dic-2026, pedido del dueño) =====================
  // Como en las apps de los bancos: si no cerró sesión y vuelve a la app (la abre de nuevo, o regresa después de un rato),
  // una pantalla tapa el perfil y pide la huella. Si en este teléfono aún no la registró, le ofrece registrarla ahí mismo.
  // Qué pedir lo decide js/db.js (appAlVolver); MainActivity.java avisa cuándo la app pasa a segundo plano y vuelve.
  var DB = window.CREDI_DB;
  if (!esApp || !DB || !DB.appAlVolver || !window.CrediHuella) return;
  var SVG_HUELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.7A8.5 8.5 0 0 1 20.4 12M4.2 8.3A8.5 8.5 0 0 0 3.5 12v1.5M6.6 19.3A12 12 0 0 0 8 12a4 4 0 0 1 8 0c0 1.2-.1 2.4-.3 3.5M12 12c0 3.4-.8 6.6-2.3 9.4M15 19.4c-.3 1-.7 1.9-1.1 2.6M19.9 15.5c-.2 1.3-.5 2.6-.9 3.8"/></svg>';
  var capa = null, modoActual = null;
  function quitarCapa() {
    if (!capa) return;
    capa.remove(); capa = null; modoActual = null;
    document.documentElement.classList.remove("app-huella-abierta");
  }
  // Espera a que termine la pantalla azul de inicio (si la pide encima, el lector de huella la tapa)
  function trasPresentacion(fn) {
    var n = 0;
    (function mirar() { if (document.documentElement.hasAttribute("data-presentacion") && n++ < 30) setTimeout(mirar, 300); else fn(); })();
  }
  function salirConClave() {
    try { DB.cerrarSesion(); DB.cerrarSesionCliente(); } catch (e) {}
    quitarCapa();
    pintar();
    if (window.CREDI_IR) window.CREDI_IR(""); else location.hash = "";
  }
  function dibujar(modo) {
    if (!capa) {
      capa = document.createElement("div");
      capa.id = "app-huella";
      capa.setAttribute("role", "dialog");
      capa.setAttribute("aria-modal", "true");
      document.body.appendChild(capa);
      document.documentElement.classList.add("app-huella-abierta");
    }
    if (modoActual === modo) return;
    modoActual = modo;
    if (modo === "esperar") { capa.innerHTML = '<div class="ah-caja"><span class="ah-logo" aria-hidden="true"></span></div>'; return; }
    var h = DB.huellaIngreso ? DB.huellaIngreso() : null;
    if (modo === "desbloquear") {
      capa.setAttribute("aria-label", "Ingresa con tu huella");
      capa.innerHTML = '<div class="ah-caja"><span class="ah-logo" aria-hidden="true"></span>' +
        '<h2 class="ah-titulo">Ingresa con tu huella</h2>' +
        (h && h.nombre ? '<p class="ah-cuenta"></p>' : '') +
        '<button type="button" class="ah-dedo" data-ah="dedo" aria-label="Usar mi huella">' + SVG_HUELLA + '</button>' +
        '<p class="ah-texto">Toca el ícono y pon tu dedo en el lector del teléfono.</p>' +
        '<p class="ah-error" role="alert"></p>' +
        '<button type="button" class="ah-sec" data-ah="clave">Ingresar con mi clave</button></div>';
      if (h && h.nombre) capa.querySelector(".ah-cuenta").textContent = h.nombre;
      trasPresentacion(pedirDedo);
    } else {
      capa.setAttribute("aria-label", "Registra tu huella");
      capa.innerHTML = '<div class="ah-caja"><span class="ah-logo" aria-hidden="true"></span>' +
        '<span class="ah-dedo ah-dedo-quieto" aria-hidden="true">' + SVG_HUELLA + '</span>' +
        '<h2 class="ah-titulo">Registra tu huella</h2>' +
        '<p class="ah-texto">Tu sesión sigue abierta en este teléfono. Registra tu huella para protegerla: cada vez que vuelvas a la app ' +
        'entrarás con tu dedo, y también podrás ingresar con el botón de huella junto a «Ingresar». Tu huella nunca sale del teléfono y tu clave sigue funcionando igual.</p>' +
        '<p class="ah-error" role="alert"></p>' +
        '<button type="button" class="ah-btn" data-ah="registrar">Registrar mi huella</button>' +
        '<button type="button" class="ah-sec" data-ah="ahora-no">Ahora no</button>' +
        '<button type="button" class="ah-enlace" data-ah="nunca">No volver a preguntar</button></div>';
    }
  }
  function textoError(ex) {
    var n = ex && ex.name;
    return n === "NotAllowedError" ? "Se canceló o no se reconoció la huella. Inténtalo de nuevo o ingresa con tu clave."
      : n === "InvalidStateError" ? "Cambiaron las huellas de este teléfono. Ingresa con tu clave y vuelve a registrar tu huella."
      : (ex && ex.message) || "No se pudo usar la huella. Ingresa con tu clave.";
  }
  var pidiendo = false;
  function pedirDedo() {
    if (!capa || modoActual !== "desbloquear" || pidiendo) return;
    var err = capa.querySelector(".ah-error"), b = capa.querySelector('[data-ah="dedo"]');
    err.textContent = ""; pidiendo = true; b.disabled = true;
    DB.desbloquearApp().then(quitarCapa, function (ex) { err.textContent = textoError(ex); })
      .then(function () { pidiendo = false; if (b) b.disabled = false; });
  }
  document.addEventListener("click", function (e) {
    var a = capa && e.target.closest ? e.target.closest("#app-huella [data-ah]") : null;
    if (!a) return;
    var que = a.getAttribute("data-ah"), err = capa.querySelector(".ah-error");
    if (que === "dedo") pedirDedo();
    else if (que === "clave") salirConClave();
    else if (que === "ahora-no") { DB.appVerificada(); quitarCapa(); }
    else if (que === "nunca") { DB.noUsarHuellaApp(); quitarCapa(); }
    else if (que === "registrar") {
      err.textContent = ""; a.disabled = true;
      DB.activarHuellaApp().then(function () { quitarCapa(); pintar(); }, function (ex) { a.disabled = false; err.textContent = textoError(ex); });
    }
  });
  function revisar() {
    var m = DB.appAlVolver();
    if (m) dibujar(m); else if (modoActual === "esperar") quitarCapa();
    if (m === "esperar") DB.listo.then(revisar);
  }
  revisar();
  // La app pasa a segundo plano y vuelve (MainActivity.java; visibilitychange por si el aviso no llega)
  function pausa() { DB.appEnPausa(); }
  function vuelve() { DB.appDeVuelta(); revisar(); }
  window.addEventListener("credi-app-pausa", pausa);
  window.addEventListener("credi-app-vuelve", vuelve);
  document.addEventListener("visibilitychange", function () { if (document.hidden) pausa(); else vuelve(); });
})();
