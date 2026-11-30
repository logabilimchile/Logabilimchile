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