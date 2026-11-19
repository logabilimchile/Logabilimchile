(function () {
    var hora = new Date().getHours();
    var saludo;
    if (hora >= 5 && hora < 12) {
      saludo = "Buenos días";
    } else if (hora >= 12 && hora < 20) {
      saludo = "Buenas tardes";
    } else {
      saludo = "Buenas noches";
    }
    var resto = ", es un agrado tenerte aquí";
    var elSaludo = document.getElementById("saludo-hora");
    var elResto = document.getElementById("saludo-resto");
    var elPuntos = document.getElementById("saludo-puntos");
    var contenedor = document.getElementById("saludo");
    document.getElementById("saludo-lector").textContent = saludo + resto;
    // Molde invisible con el texto completo: reserva desde el inicio el ancho y el alto finales,
    // así la animación de escritura no hace subir y bajar el resto de la portada
    var molde = document.createElement("span");
    molde.className = "saludo-molde";
    molde.setAttribute("aria-hidden", "true");
    molde.textContent = saludo + resto + "...";
    contenedor.appendChild(molde);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elSaludo.textContent = saludo;
      elResto.textContent = resto;
      return;
    }

    var DURACION_CICLO = 10000;
    var VELOCIDAD_ESCRITURA = 65;
    var VELOCIDAD_PUNTOS = 450;
    var secuencia = [".", "..", "...", ""];
    var escritura = null;
    var puntos = null;

    function limpiar() {
      clearInterval(escritura);
      clearInterval(puntos);
      elSaludo.textContent = "";
      elResto.textContent = "";
      elPuntos.textContent = "";
    }

    function ciclo() {
      limpiar();
      contenedor.classList.add("escribiendo");
      var i = 0;
      var total = saludo.length + resto.length;

      escritura = setInterval(function () {
        i++;
        if (i <= saludo.length) {
          elSaludo.textContent = saludo.slice(0, i);
        } else {
          elSaludo.textContent = saludo;
          elResto.textContent = resto.slice(0, i - saludo.length);
        }
        if (i >= total) {
          clearInterval(escritura);
          var p = 0;
          elPuntos.textContent = secuencia[p];
          puntos = setInterval(function () {
            p = (p + 1) % secuencia.length;
            elPuntos.textContent = secuencia[p];
          }, VELOCIDAD_PUNTOS);
        }
      }, VELOCIDAD_ESCRITURA);
    }

    limpiar();
    setTimeout(function () {
      ciclo();
      setInterval(ciclo, DURACION_CICLO);
    }, 500);
  })();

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

// Inicio: «Ingresar» lleva a la tarjeta de ingreso y pone el cursor en el primer campo
var irIngreso = document.getElementById("in-ir-ingreso");
if (irIngreso) irIngreso.addEventListener("click", function (e) {
  e.preventDefault();
  var acc = document.querySelector(".inicio .acceso");
  if (acc) acc.scrollIntoView({ behavior: "smooth", block: "center" });
  var cliente = document.getElementById("rol-cliente");
  var campo = document.getElementById(cliente && cliente.checked ? "cliente-id" : "negocio-id");
  if (campo) setTimeout(function () { campo.focus({ preventScroll: true }); }, 350);
});