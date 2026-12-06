(function () {
  var vista = document.getElementById("vista-registro");
  if (!vista) return;
  var botones = { negocio: document.getElementById("reg-negocio"), cliente: document.getElementById("reg-cliente") };
  var paneles = { negocio: document.getElementById("reg-panel-negocio"), cliente: document.getElementById("reg-panel-cliente") };
  var formNegocio = document.getElementById("form-reg-negocio");
  var formCliente = document.getElementById("form-reg-cliente");
  var exito = document.getElementById("registro-exito");

  // Cada formulario avanza por pasos cortos («Paso 1 de 3 · Tus datos») con barra de progreso
  function crearPasos(form, titulos) {
    var grupos = form.querySelectorAll(".reg-paso-grupo"), etiqueta = form.querySelector(".reg-etiqueta-paso"),
        barra = form.querySelector(".reg-progreso i"), actual = 0;
    function mostrar(i, enfocar) {
      actual = i;
      grupos.forEach(function (g, n) { g.hidden = n !== i; });
      if (etiqueta) etiqueta.textContent = "Paso " + (i + 1) + " de " + grupos.length + " · " + titulos[i];
      if (barra) barra.style.width = ((i + 1) / grupos.length * 100) + "%";
      if (enfocar) {
        var primero = grupos[i].querySelector("input:not([readonly]):not([type=checkbox]), select");
        if (primero) primero.focus({ preventScroll: false });
      }
    }
    form.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest(".reg-atras") && actual > 0) mostrar(actual - 1, true);
    });
    return { grupos: grupos, mostrar: mostrar, actual: function () { return actual; } };
  }
  var motorNegocio = crearPasos(formNegocio, ["Tus datos", "Contacto", "Tu clave"]);
  var motorCliente = crearPasos(formCliente, ["Tu negocio", "Tus datos", "Tu clave"]);

  var cuerpo = document.getElementById("registro-cuerpo");
  var registroEl = vista.querySelector(".registro");
  var estas = document.getElementById("reg-estas");
  var como = document.getElementById("reg-como");
  // «Volver»: con una opción elegida regresa a las dos opciones (igual que el botón atrás del navegador)
  var volverBarra = vista.querySelector(".barra .ayuda");
  function textoVolver(eligio) {
    volverBarra.setAttribute("data-pagina", eligio ? "registrar" : "");
    volverBarra.querySelector("span").textContent = eligio ? "Volver" : "Volver al inicio";
    volverBarra.setAttribute("aria-label", eligio ? "Volver a elegir el tipo de cuenta" : "Volver al inicio");
    volverBarra.title = volverBarra.getAttribute("aria-label");
  }
  window.CREDI_ENLAZAR_COMUNAS(document.getElementById("rcl-region"), document.getElementById("rcl-comuna"));

  function elegir(tipo) {
    Object.keys(botones).forEach(function (k) {
      botones[k].setAttribute("aria-pressed", String(k === tipo));
      botones[k].closest(".reg-eleccion").hidden = k !== tipo;
      paneles[k].hidden = k !== tipo;
    });
    como.textContent = botones[tipo].getAttribute("data-nombre");
    estas.hidden = false;
    var sub = document.getElementById("reg-sub");
    if (sub) sub.textContent = tipo === "negocio" ? "Crea tu cuenta de administrador. Apenas entres, registrarás tu primer negocio." : "Usa el ID que te dio tu negocio y tu RUT: completamos tus datos tal como los registró.";
    textoVolver(true);
    cuerpo.classList.add("eligio");
    registroEl.classList.add("eligio");
    var p = paneles[tipo];
    p.classList.remove("entra");
    void p.offsetWidth;
    p.classList.add("entra");
    document.body.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function volver(enfocar) {
    cuerpo.classList.remove("eligio");
    registroEl.classList.remove("eligio");
    estas.hidden = true;
    var sub = document.getElementById("reg-sub");
    if (sub) sub.textContent = "Elige el tipo de cuenta que quieres crear.";
    textoVolver(false);
    Object.keys(botones).forEach(function (k) {
      botones[k].setAttribute("aria-pressed", "false");
      botones[k].closest(".reg-eleccion").hidden = false;
      paneles[k].hidden = true;
    });
    if (enfocar === true) botones.negocio.focus({ preventScroll: true });
  }

  function validarGrupo(contenedor) {
    var form = contenedor.closest("form");
    var c1 = form.querySelector('input[name="clave"]');
    var c2 = form.querySelector('input[name="clave2"]');
    // (04-dic-2026) Clave de 7 números, sin 3 iguales seguidos ni 3 en escalera (regla en CREDI_DB.problemaClave)
    if (c1 && contenedor.contains(c1) && window.CREDI_DB && window.CREDI_DB.problemaClave) c1.setCustomValidity(c1.value ? window.CREDI_DB.problemaClave(c1.value) : "");
    if (c1 && c2 && contenedor.contains(c2)) {
      c2.setCustomValidity(c1.value !== c2.value ? "Las claves no coinciden" : "");
    }
    // RUT con dígito verificador correcto (y con formato 12.345.678-9)
    if (window.CREDI_DB) {
      contenedor.querySelectorAll('input[name="rut"], input[name="rut_negocio"]').forEach(function (r) {
        var ok = window.CREDI_DB.rutValido(r.value);
        if (ok) r.value = window.CREDI_DB.formatearRut(r.value);
        // En el registro de negocio el RUT del administrador pasa además la revisión estricta (no inventado, de persona)
        var mal = r.value && r.closest("#form-reg-negocio") ? window.CREDI_DB.problemaRut(r.value, "persona") : (r.value && !ok ? "El RUT no es válido. Revisa el dígito verificador." : "");
        // (28-nov-2026) Un RUT por tipo de cuenta: si ese RUT ya tiene una cuenta del MISMO tipo (administrador o cliente),
        // no se deja seguir. Sí puede tener una del otro tipo: ser administrador y cliente es algo personal.
        if (!mal && ok && r.name === "rut" && window.CREDI_DB.cuentaDeRut) {
          var tipoReg = r.closest("#form-reg-negocio") ? "negocio" : "cliente";
          var ya = window.CREDI_DB.cuentaDeRut(r.value, tipoReg);
          if (ya) mal = "Ese RUT ya tiene una cuenta de " + (tipoReg === "negocio" ? "administrador de negocio" : "cliente") + ". No puedes crear otra: ingresa con tu RUT y tu clave" + (tipoReg === "negocio" ? " (tus otros negocios se agregan desde «Mis negocios»)." : ".");
        }
        r.setCustomValidity(mal);
      });
    }
    var campos = contenedor.querySelectorAll("input, select, textarea");
    for (var i = 0; i < campos.length; i++) {
      if (!campos[i].checkValidity()) { campos[i].reportValidity(); return false; }
    }
    return true;
  }

  [formNegocio, formCliente].forEach(function (f) {
    f.addEventListener("input", function (e) {
      if (e.target.name === "clave" || e.target.name === "clave2") {
        var c2 = f.querySelector('input[name="clave2"]');
        if (c2) c2.setCustomValidity("");
        if (e.target.name === "clave") e.target.setCustomValidity("");
        e.target.value = e.target.value.replace(/\D/g, "").slice(0, 7);   // solo números, máximo 7
      }
      if (e.target.name === "rut" || e.target.name === "rut_negocio") e.target.setCustomValidity("");
      if (f === formNegocio) errorNegocio.textContent = "";
      if (f === formCliente) errorCliente.textContent = "";
      if (e.target.name === "negocio_id") e.target.value = e.target.value.toUpperCase();
    });
  });
  var errorCliente = document.getElementById("rcl-error");

  // RUT con puntos y guion mientras se escribe (12345678k → 12.345.678-K), sin mover el cursor
  function rutEnVivo(inp) {
    var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
    var antes = inp.value.slice(0, pos).replace(/[^0-9kK]/g, "").length;
    var f = window.CREDI_DB.formatearRut(inp.value.replace(/[^0-9kK]/g, "").slice(0, 9));
    inp.value = f;
    var nueva = f.length, n = 0;
    if (antes === 0) nueva = 0;
    else for (var i = 0; i < f.length; i++) { if (/[0-9K]/.test(f.charAt(i)) && ++n === antes) { nueva = i + 1; break; } }
    try { inp.setSelectionRange(nueva, nueva); } catch (e) {}
  }
  vista.querySelectorAll('input[name="rut"], input[name="rut_negocio"]').forEach(function (inp) {
    inp.maxLength = 12;
    inp.addEventListener("input", function () { rutEnVivo(inp); });
  });

  // Registro de cliente: con el RUT del negocio + el RUT propio se completan los datos que registró el negocio
  var avisoCliente = document.getElementById("reg-cli-aviso");
  var AVISO_INICIAL = avisoCliente.textContent;
  var autoCampos = ["nombre", "correo", "telefono"].map(function (n) { return formCliente.elements[n]; });
  var autocompletado = false;
  var nombreNegocioCli = document.getElementById("rcl-negocio-nombre");
  function autocompletar() {
    var rutNeg = formCliente.elements.negocio_rut.value;
    nombreNegocioCli.value = window.CREDI_DB.rutValido(rutNeg)
      ? (window.CREDI_DB.nombreNegocioPorRut(rutNeg) || "No existe un negocio con ese RUT")
      : "";
    var d = window.CREDI_DB.datosParaRegistro(rutNeg, formCliente.elements.rut.value);
    if (d && !d.yaTieneCuenta) {
      autoCampos[0].value = d.nombre; autoCampos[1].value = d.correo; autoCampos[2].value = d.telefono;
      autoCampos.forEach(function (c) { c.readOnly = true; c.setCustomValidity(""); });
      autocompletado = true;
      avisoCliente.textContent = "✓ Completamos tus datos tal como los registró el negocio. Si algo está mal, pídele que lo corrija.";
      return;
    }
    if (autocompletado) {
      autoCampos.forEach(function (c) { c.value = ""; c.readOnly = false; });
      autocompletado = false;
    }
    // (30-nov-2026) Ya no hace falta que el negocio te registre antes: con su RUT (obligatorio) te registras tú y quedas
    // como su cliente. Si el negocio ya te había registrado, tus datos se completan solos (arriba).
    var rut = formCliente.elements.rut.value, rutOk = window.CREDI_DB.rutValido(rut);
    var negOk = window.CREDI_DB.rutValido(rutNeg) && !!window.CREDI_DB.nombreNegocioPorRut(rutNeg);
    var mal = "", nuevo = rutOk && negOk && !d ? "Te registrarás como cliente nuevo de " + window.CREDI_DB.nombreNegocioPorRut(rutNeg) + ". Completa tus datos: el negocio te verá en su lista de clientes." : "";
    avisoCliente.classList.toggle("reg-aviso-mal", !!mal || !!(d && d.yaTieneCuenta));
    avisoCliente.textContent = mal || nuevo || (d && d.yaTieneCuenta
      ? "Ya tienes una cuenta. Ingresa con tu RUT y tu clave."
      : AVISO_INICIAL);
  }
  formCliente.elements.rut.addEventListener("input", autocompletar);
  formCliente.elements.negocio_rut.addEventListener("input", autocompletar);
  formCliente.addEventListener("reset", function () {
    autoCampos.forEach(function (c) { c.readOnly = false; });
    autocompletado = false;
    avisoCliente.textContent = AVISO_INICIAL;
    avisoCliente.classList.remove("reg-aviso-mal");
    nombreNegocioCli.value = "";
  });

  var campoId = document.getElementById("rn-id");
  var errorNegocio = document.getElementById("rn-error");
  var idRegistrado = document.getElementById("registro-id");
  // Cada formulario nuevo recibe un ID único de 7 números (interno: no sirve para ingresar)
  function asignarId() {
    try { campoId.value = window.CREDI_DB.nuevoIdNegocio(); }
    catch (err) { campoId.value = ""; errorNegocio.textContent = err.message; }
  }

  function irACuenta() {
    if (window.CREDI_IR) window.CREDI_IR("perfil-resumen");
  }

  // Al registrarse, la sesión ya queda iniciada: entra directo al perfil, donde se muestra la bienvenida con su ID
  function finalizar(tipo, registro) {
    try { sessionStorage.setItem("credi_bienvenida_cuenta", JSON.stringify({ tipo: tipo, id: registro.id, nombre: registro.nombre || "" })); } catch (e) {}
    // Correo de bienvenida al correo registrado (no bloquea: si no está configurado, se omite)
    if (window.CREDI_BIENVENIDA) window.CREDI_BIENVENIDA.enviar(tipo, registro.id);
    irACuenta();
  }

  function registrarNegocio() {
    var v = function (n) { var e = formNegocio.elements[n]; return e ? e.value : ""; };
    var boton = formNegocio.querySelector(".reg-enviar");
    boton.disabled = true;
    errorNegocio.textContent = "";
    window.CREDI_DB.registrarNegocio({
      id: v("id"), nombre: v("nombre"), rut: v("rut"), correo: v("correo"), telefono: v("telefono"), clave: v("clave")
    }).then(function (negocio) {
      window.CREDI_DB.abrirSesion(negocio.id);
      finalizar("negocio", { id: negocio.id, nombre: v("nombre") });
    }).catch(function (err) {
      errorNegocio.textContent = err.message;
    }).then(function () { boton.disabled = false; });
  }

  // (30-nov-2026) Modo app (teléfono y tablet), en tres pantallas: 1) elegir el tipo de cuenta, 2) «Estás registrándote
  // como…» con «Continuar con el registro» al final y 3) solo el formulario (#registrar-negocio-datos / -cliente-datos).
  // En computador las pantallas 2 y 3 se ven juntas, como siempre (el botón y el ocultar son solo del CSS de teléfono).
  var continuar = document.getElementById("reg-continuar"), elegido = "";
  function etapa(tipo, datos) {
    registroEl.classList.toggle("en-formulario", !!datos);
    continuar.hidden = !tipo || !!datos;
    textoVolver(!!tipo);
    if (datos) {   // desde el formulario, «Volver» regresa a «Estás registrándote como»
      volverBarra.setAttribute("data-pagina", "registrar-" + tipo);
      volverBarra.setAttribute("aria-label", "Volver a «Estás registrándote como»");
      volverBarra.title = volverBarra.getAttribute("aria-label");
    }
  }
  continuar.addEventListener("click", function () { if (elegido) window.CREDI_IR("registrar-" + elegido + "-datos"); });

  // tipo: "negocio" o "cliente" abre ese formulario (#registrar-negocio / #registrar-cliente); vacío muestra las dos opciones.
  // Con «-datos» (ej. "negocio-datos") se abre directo el formulario en modo app.
  function reiniciar(tipo) {
    var partes = String(tipo || "").split("-"), base = partes[0] === "negocio" || partes[0] === "cliente" ? partes[0] : "", datos = !!base && partes[1] === "datos";
    // Pasar entre «Estás registrándote como» y el formulario del mismo tipo no borra lo ya escrito
    if (base && base === elegido && !vista.classList.contains("exito")) { etapa(base, datos); return; }
    elegido = base;
    vista.classList.remove("exito");
    formNegocio.reset();
    formCliente.reset();
    errorNegocio.textContent = "";
    errorCliente.textContent = "";
    asignarId();
    volver();
    motorNegocio.mostrar(0, false);
    motorCliente.mostrar(0, false);
    if (base) elegir(base);
    etapa(base, datos);
  }

  // Cada opción es una pestaña propia: el botón atrás (del sitio o del navegador) devuelve a elegir
  botones.negocio.addEventListener("click", function () { window.CREDI_IR("registrar-negocio"); });
  botones.cliente.addEventListener("click", function () { window.CREDI_IR("registrar-cliente"); });

  // En los primeros pasos, «Continuar» (o Enter) valida el paso y avanza; en el último, valida todo y crea la cuenta
  function avanzarOEnviar(motor, enviar) {
    return function (e) {
      e.preventDefault();
      var i = motor.actual();
      if (i < motor.grupos.length - 1) {
        if (validarGrupo(motor.grupos[i])) motor.mostrar(i + 1, true);
        return;
      }
      for (var k = 0; k < motor.grupos.length; k++) {
        motor.mostrar(k, false);
        if (!validarGrupo(motor.grupos[k])) return;
      }
      enviar();
    };
  }
  formNegocio.addEventListener("submit", avanzarOEnviar(motorNegocio, registrarNegocio));
  formCliente.addEventListener("submit", avanzarOEnviar(motorCliente, registrarCliente));

  // El cliente activa su cuenta: sus datos deben coincidir con los que registró el negocio
  function registrarCliente() {
    var v = function (n) { var e = formCliente.elements[n]; return e ? e.value : ""; };
    var boton = formCliente.querySelector(".reg-enviar");
    boton.disabled = true;
    errorCliente.textContent = "";
    window.CREDI_DB.registrarCliente({
      negocioRut: v("negocio_rut"), nombre: v("nombre"), rut: v("rut"), correo: v("correo"), telefono: v("telefono"), clave: v("clave"),
      region: v("region"), comuna: v("comuna")
    }).then(function (cliente) {
      window.CREDI_DB.abrirSesionCliente(cliente.id);
      finalizar("cliente", cliente);
    }).catch(function (err) {
      errorCliente.textContent = err.message;
    }).then(function () { boton.disabled = false; });
  }

  // (14-nov-2026) Registro con Google: Google confirma quién eres. En el negocio completa tu nombre y tu correo; en el
  // cliente, tus datos siguen viniendo de los que registró el negocio. Al terminar el registro, tu cuenta de Google queda
  // vinculada (js/perfil.js) y desde entonces entras con «Continuar con Google». La clave se crea igual: se usa para
  // confirmar acciones importantes. Si esa cuenta de Google ya estaba vinculada, entra directo al perfil.
  vista.querySelectorAll('[data-google^="registro-"]').forEach(function (b) {
    b.addEventListener("click", function () {
      var tipo = b.getAttribute("data-google") === "registro-negocio" ? "negocio" : "cliente";
      var nota = document.getElementById(tipo === "negocio" ? "rn-google-nota" : "rcl-google-nota"), err = tipo === "negocio" ? errorNegocio : errorCliente;
      err.textContent = ""; b.disabled = true;
      window.CREDI_DB.iniciarSesionGoogle(tipo).then(irACuenta).catch(function (x) {
        if (x.codigo !== "sin-vinculo") { err.textContent = x.message; return; }
        var g = x.google;
        if (tipo === "negocio") {
          var nom = formNegocio.elements.nombre, cor = formNegocio.elements.correo;
          if (nom && !nom.value.trim() && g.nombre) nom.value = g.nombre;
          if (cor && !cor.value.trim() && g.correo) cor.value = g.correo;
        }
        nota.textContent = "✓ Cuenta de Google " + g.correo + " lista. " + (tipo === "negocio" ? "Completamos tu nombre y tu correo: revisa y termina el formulario. " : "Termina tu registro con el ID de tu negocio y tu RUT. ") +
          "Al crear tu cuenta quedará vinculada y podrás entrar con Google. Igual crea una clave: la usarás para confirmar acciones importantes.";
        nota.hidden = false;
      }).then(function () { b.disabled = false; });
    });
  });

  document.getElementById("registro-continuar").addEventListener("click", irACuenta);

  window.CREDI_REGISTRO_INICIAR = reiniciar;
  reiniciar();
})();
