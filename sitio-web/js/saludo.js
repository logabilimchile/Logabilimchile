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
  // (04-dic-2026) Negocio (administrador o trabajador) y cliente: RUT + clave de 7 números. Si la cuenta tiene una clave
  // antigua, se abre «Crea tu clave nueva» en el mismo formulario y el segundo envío la cambia y entra.
  if ((f.id === "form-negocio" || f.id === "form-cliente") && window.CREDI_DB) {
    var esNeg = f.id === "form-negocio";
    var error = document.getElementById(esNeg ? "negocio-error" : "cliente-error");
    var boton = f.querySelector('button[type="submit"]');
    var renovar = f.querySelector(".clave-renovar"), opc = null;
    error.textContent = "";
    if (renovar && !renovar.hidden) {
      var n1 = f.elements.clave_nueva.value, n2 = f.elements.clave_nueva2.value, mal = window.CREDI_DB.problemaClave(n1);
      if (mal) { error.textContent = mal; f.elements.clave_nueva.focus(); return; }
      if (n1 !== n2) { error.textContent = "Las claves nuevas no coinciden."; f.elements.clave_nueva2.focus(); return; }
      if (n1 === f.elements.clave.value) { error.textContent = "La clave nueva debe ser distinta de la antigua."; return; }
      opc = { claveNueva: n1 };
    }
    boton.disabled = true;
    if (window.CREDI_DB.ponerMantener) window.CREDI_DB.ponerMantener(!!(f.elements.mantener && f.elements.mantener.checked));
    window.CREDI_DB[esNeg ? "iniciarSesion" : "iniciarSesionCliente"](f.elements[esNeg ? "negocio_id" : "identificador"].value, f.elements.clave.value, opc)
      .then(function () {
        f.reset();
        if (renovar) { renovar.hidden = true; boton.textContent = boton.getAttribute("data-texto") || boton.textContent; }
        if (window.CREDI_IR) window.CREDI_IR("perfil-resumen");
      })
      .catch(function (err) {
        error.textContent = err.message;
        if (err.codigo === "clave-antigua" && renovar) {
          renovar.hidden = false;
          if (!boton.getAttribute("data-texto")) boton.setAttribute("data-texto", boton.textContent);
          boton.textContent = "Guardar clave nueva e ingresar";
          f.elements.clave_nueva.focus();
        }
      })
      .then(function () { boton.disabled = false; });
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
        ? err.message + " Si ya tienes cuenta, ingresa ahora con tu RUT y tu clave: tu Google quedará vinculado. Si eres nuevo, toca «Registrarse»."
        : err.message;
    })
    .then(function () { b.disabled = false; });
});
});

// (04-dic-2026) Ingreso: la casilla de RUT pone sola el guion antes del último número (dígito verificador) y los puntos:
// 2 → 2 · 20 → 2-0 · 205 → 20-5 · 2065 → 206-5 · 12345678K → 12.345.678-K. El cursor queda donde se estaba escribiendo.
document.querySelectorAll("#negocio-id, #cliente-id").forEach(function (inp) {
  inp.addEventListener("input", function () {
    var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
    var antes = inp.value.slice(0, pos).replace(/[^0-9kK]/g, "").length;
    var l = inp.value.replace(/[^0-9kK]/g, "").toUpperCase().slice(0, 9);
    l = l.slice(0, -1).replace(/K/g, "") + l.slice(-1);   // la K solo puede ir al final (dígito verificador)
    var f = l.length < 2 ? l : l.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + l.slice(-1);
    inp.value = f;
    var nueva = f.length, n = 0;
    if (antes === 0) nueva = 0;
    else for (var i = 0; i < f.length; i++) { if (/[0-9K]/.test(f.charAt(i)) && ++n === antes) { nueva = i + 1; break; } }
    try { if (document.activeElement === inp) inp.setSelectionRange(nueva, nueva); } catch (e) {}
    inp.setCustomValidity("");
  });
  inp.addEventListener("invalid", function () {
    inp.setCustomValidity(inp.value.trim() === "" ? "Escribe tu RUT." : "");
  });
});
// Las claves nuevas solo aceptan números (máximo 7). «¿Tu clave antigua tiene letras?» abre el teclado completo en el
// teléfono para escribir la clave de antes una última vez (luego se crea la de 7 números).
document.querySelectorAll('.clave-renovar input').forEach(function (inp) {
  inp.addEventListener("input", function () { var v = inp.value.replace(/\D/g, "").slice(0, 7); if (v !== inp.value) inp.value = v; });
});
document.querySelectorAll("[data-clave-letras]").forEach(function (a) {
  a.addEventListener("click", function (e) {
    e.preventDefault();
    var c = a.closest("form").elements.clave;
    c.setAttribute("inputmode", "text");
    c.placeholder = "Escribe tu clave antigua";
    c.focus();
  });
});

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
  // una pantalla tapa el perfil. Qué pedir lo decide js/db.js (appAlVolver); MainActivity.java avisa cuándo la app pasa
  // a segundo plano y vuelve.
  // (04-dic-2026, 2.ª ronda, pedido del dueño) Pantalla completa sobre el cielo estrellado, de arriba abajo: logo, «Hola,
  // Francisco», el nombre del negocio (nada si es cuenta cliente), los 6 puntos del PIN, un teclado numérico con la tecla
  // de huella y, al final, «Cerrar sesión» y «Olvidé mi clave» lado a lado. El lector de huella ya NO se abre solo: sale
  // solo al tocar la tecla de huella. Si la cuenta aún no tiene PIN en este teléfono, primero lo crea (dos veces, para
  // confirmarlo) y después se le ofrece registrar la huella. Sin sesión abierta no sale: se ve el formulario de ingreso.
  var DB = window.CREDI_DB;
  if (!esApp || !DB || !DB.appAlVolver || !window.CrediHuella) return;
  var SVG_HUELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.7A8.5 8.5 0 0 1 20.4 12M4.2 8.3A8.5 8.5 0 0 0 3.5 12v1.5M6.6 19.3A12 12 0 0 0 8 12a4 4 0 0 1 8 0c0 1.2-.1 2.4-.3 3.5M12 12c0 3.4-.8 6.6-2.3 9.4M15 19.4c-.3 1-.7 1.9-1.1 2.6M19.9 15.5c-.2 1.3-.5 2.6-.9 3.8"/></svg>';
  var SVG_BORRAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>';
  var capa = null, modoActual = null, pin = "", primerPin = "", ocupado = false, pidiendo = false;
  function quitarCapa() {
    if (!capa) return;
    capa.remove(); capa = null; modoActual = null; pin = ""; primerPin = "";
    document.documentElement.classList.remove("app-huella-abierta");
  }
  // Cierra la pantalla y deja el formulario de ingreso (con un aviso en la pestaña de la cuenta, si hay)
  function alIngreso(aviso, tipo) {
    quitarCapa();
    pintar();
    if (window.CREDI_IR) window.CREDI_IR(""); else location.hash = "";
    if (aviso) setTimeout(function () {
      var e = document.getElementById((tipo === "cliente" ? "cliente" : "negocio") + "-error");
      if (e) e.textContent = aviso;
      var r = document.getElementById(tipo === "cliente" ? "rol-cliente" : "rol-negocio"); if (r && !r.checked) r.click();
    }, 80);
  }
  function textoError(ex) {
    var n = ex && ex.name;
    return n === "NotAllowedError" ? "Se canceló o no se reconoció la huella. Inténtalo de nuevo o usa tu PIN."
      : n === "InvalidStateError" ? "Cambiaron las huellas de este teléfono. Usa tu PIN o ingresa con tu clave y vuelve a registrar tu huella."
      : (ex && ex.message) || "No se pudo usar la huella. Usa tu PIN.";
  }
  function tecla(extra) { return '<button type="button" class="ah-tecla' + (extra || "") + '" '; }
  function pantallaPin(modo) {
    var d = DB.datosIngresoApp ? DB.datosIngresoApp() : { nombre: "", negocio: "" };
    var conHuella = modo === "desbloquear" && DB.huellaAppLista && DB.huellaAppLista();
    var conPin = DB.tienePinApp && DB.tienePinApp();
    var texto = modo === "crear-pin" ? "Crea un PIN de 6 números para entrar a la app"
      : modo === "confirmar-pin" ? "Repite tu PIN para confirmarlo"
      : conPin && conHuella ? "Ingresa tu PIN o usa tu huella" : conPin ? "Ingresa tu PIN de 6 números" : "Toca la huella para entrar";
    var nums = "";
    for (var i = 1; i <= 9; i++) nums += tecla() + 'data-ah-num="' + i + '">' + i + '</button>';
    nums += conHuella ? tecla(" ah-tecla-huella") + 'data-ah="dedo" aria-label="Ingresar con mi huella">' + SVG_HUELLA + '</button>' : '<span class="ah-tecla-vacia" aria-hidden="true"></span>';
    nums += tecla() + 'data-ah-num="0">0</button>';
    nums += tecla(" ah-tecla-borrar") + 'data-ah="borrar" aria-label="Borrar un número">' + SVG_BORRAR + '</button>';
    return '<div class="ah-caja ah-pin">' +
      '<div class="ah-arriba"><span class="ah-logo" aria-hidden="true"></span>' +
        '<h2 class="ah-hola"></h2>' + (d.negocio ? '<p class="ah-negocio"></p>' : '') + '</div>' +
      '<div class="ah-medio"><p class="ah-texto">' + texto + '</p>' +
        '<div class="ah-puntos" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
        '<p class="ah-error" role="alert"></p></div>' +
      '<div class="ah-teclado" role="group" aria-label="Teclado del PIN">' + nums + '</div>' +
      '<div class="ah-pie"><button type="button" class="ah-pie-btn" data-ah="salir">Cerrar sesión</button>' +
        (modo === "desbloquear" ? '<button type="button" class="ah-pie-btn" data-ah="olvide">Olvidé mi clave</button>' : '') + '</div></div>';
  }
  function dibujar(modo, aviso) {
    if (!capa) {
      capa = document.createElement("div");
      capa.id = "app-huella";
      capa.setAttribute("role", "dialog");
      capa.setAttribute("aria-modal", "true");
      capa.setAttribute("data-bajo-barras", "");   // el cielo sigue detrás de la franja del reloj y de la barra de gestos
      document.body.appendChild(capa);
      document.documentElement.classList.add("app-huella-abierta");
    }
    if (modoActual === modo && !aviso) return;
    modoActual = modo; pin = ""; ocupado = false;
    if (modo === "esperar") { capa.innerHTML = '<div class="ah-caja"><span class="ah-logo" aria-hidden="true"></span></div>'; return; }
    if (modo === "ofrecer") {
      capa.setAttribute("aria-label", "Registra tu huella");
      capa.innerHTML = '<div class="ah-caja ah-ofrecer"><span class="ah-logo" aria-hidden="true"></span>' +
        '<span class="ah-dedo ah-dedo-quieto" aria-hidden="true">' + SVG_HUELLA + '</span>' +
        '<h2 class="ah-titulo">Registra tu huella</h2>' +
        '<p class="ah-texto">Tu PIN quedó listo. Si registras tu huella, también podrás entrar con tu dedo: toca la tecla de huella ' +
        'en el teclado y ponlo en el lector. Tu huella nunca sale del teléfono y tu PIN sigue funcionando igual.</p>' +
        '<p class="ah-error" role="alert"></p>' +
        '<button type="button" class="ah-btn" data-ah="registrar">Registrar mi huella</button>' +
        '<button type="button" class="ah-sec" data-ah="ahora-no">Ahora no</button>' +
        '<button type="button" class="ah-enlace" data-ah="nunca">No volver a preguntar</button></div>';
      return;
    }
    capa.setAttribute("aria-label", modo === "desbloquear" ? "Ingresa con tu PIN o tu huella" : "Crea tu PIN");
    capa.innerHTML = pantallaPin(modo);
    var d = DB.datosIngresoApp ? DB.datosIngresoApp() : { nombre: "", negocio: "" };
    capa.querySelector(".ah-hola").textContent = d.nombre ? "Hola, " + d.nombre : "Hola";
    if (d.negocio) capa.querySelector(".ah-negocio").textContent = d.negocio;
    if (aviso) capa.querySelector(".ah-error").textContent = aviso;
  }
  function puntos() {
    if (!capa) return;
    capa.querySelectorAll(".ah-puntos i").forEach(function (p, i) { p.classList.toggle("lleno", i < pin.length); });
  }
  function fallo(texto) {
    if (!capa) return;
    pin = ""; puntos();
    capa.querySelector(".ah-error").textContent = texto;
    var p = capa.querySelector(".ah-puntos");
    p.classList.remove("ah-mal"); void p.offsetWidth; p.classList.add("ah-mal");
    try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) {}
  }
  function pinCompleto() {
    var modo = modoActual, intento = pin;
    if (modo === "crear-pin") { primerPin = intento; dibujar("confirmar-pin"); return; }
    if (modo === "confirmar-pin") {
      if (intento !== primerPin) { primerPin = ""; dibujar("crear-pin", "Los PIN no coinciden. Créalo de nuevo."); return; }
      ocupado = true;
      DB.crearPinApp(intento).then(function () { if (DB.ofrecerHuellaApp && DB.ofrecerHuellaApp()) dibujar("ofrecer"); else quitarCapa(); },
        function (ex) { primerPin = ""; dibujar("crear-pin", ex.message); });
      return;
    }
    ocupado = true;
    DB.comprobarPinApp(intento).then(function (r) {
      ocupado = false;
      if (r.ok) { quitarCapa(); return; }
      if (r.bloqueado) { alIngreso("Pusiste mal tu PIN 5 veces: por seguridad cerramos tu sesión. Ingresa con tu clave.", (DB.datosIngresoApp() || {}).tipo); return; }
      fallo("PIN incorrecto. " + (r.quedan === 1 ? "Te queda 1 intento." : "Te quedan " + r.quedan + " intentos."));
    }, function (ex) { ocupado = false; fallo(ex.message); });
  }
  function numero(n) {
    if (!capa || ocupado || pin.length >= 6 || !/pin|desbloquear/.test(modoActual || "")) return;
    if (modoActual === "desbloquear" && !(DB.tienePinApp && DB.tienePinApp())) { fallo("Aún no creas tu PIN: entra con tu huella y luego lo creas."); return; }
    if (pin.length === 0) capa.querySelector(".ah-error").textContent = "";
    pin += n; puntos();
    if (pin.length === 6) setTimeout(pinCompleto, 120);   // se alcanza a ver el sexto punto
  }
  function borrar() { if (!capa || ocupado || !pin) return; pin = pin.slice(0, -1); puntos(); }
  function pedirDedo() {
    if (!capa || modoActual !== "desbloquear" || pidiendo) return;
    var err = capa.querySelector(".ah-error"), b = capa.querySelector('[data-ah="dedo"]');
    err.textContent = ""; pidiendo = true; if (b) b.disabled = true;
    DB.desbloquearApp().then(function () {
      // Entró con la huella pero aún no tiene PIN: lo crea ahora (ya se comprobó que es la persona)
      if (DB.tienePinApp && !DB.tienePinApp()) dibujar("crear-pin", "Listo. Ahora crea tu PIN para cuando no puedas usar la huella.");
      else quitarCapa();
    }, function (ex) { if (capa) capa.querySelector(".ah-error").textContent = textoError(ex); })
      .then(function () { pidiendo = false; if (b) b.disabled = false; });
  }
  document.addEventListener("click", function (e) {
    if (!capa || !e.target.closest) return;
    var nb = e.target.closest("#app-huella [data-ah-num]");
    if (nb) { numero(nb.getAttribute("data-ah-num")); return; }
    var a = e.target.closest("#app-huella [data-ah]");
    if (!a) return;
    var que = a.getAttribute("data-ah"), err = capa.querySelector(".ah-error"), tipo = (DB.datosIngresoApp() || {}).tipo;
    if (que === "dedo") pedirDedo();
    else if (que === "borrar") borrar();
    else if (que === "salir") { DB.salirDelPerfil(); alIngreso("", tipo); }
    else if (que === "olvide") { DB.olvidarPinApp(); alIngreso("Ingresa con la clave de tu cuenta. Al volver a la app crearás un PIN nuevo. Si tampoco recuerdas tu clave, toca «¿Olvidaste tu clave?».", tipo); }
    else if (que === "ahora-no") { DB.appVerificada(); quitarCapa(); }
    else if (que === "nunca") { DB.noUsarHuellaApp(); quitarCapa(); }
    else if (que === "registrar") {
      err.textContent = ""; a.disabled = true;
      DB.activarHuellaApp().then(function () { quitarCapa(); pintar(); }, function (ex) { a.disabled = false; err.textContent = textoError(ex); });
    }
  });
  // Teclado físico (o el del emulador): números y borrar
  document.addEventListener("keydown", function (e) {
    if (!capa) return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); numero(e.key); }
    else if (e.key === "Backspace") { e.preventDefault(); borrar(); }
  });
  function revisar() {
    var m = DB.appAlVolver();
    if (m) { if (!(m === "crear-pin" && modoActual === "confirmar-pin")) dibujar(m); }
    else if (modoActual === "esperar") quitarCapa();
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
