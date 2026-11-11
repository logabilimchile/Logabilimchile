// ===== Correo de bienvenida de CREDIBARRIO =====
// Se envía al correo registrado cuando: (1) un administrador crea su cuenta de negocio, (2) un cliente activa su cuenta,
// o (3) un negocio registra a un cliente. El diseño vive en la plantilla de EmailJS (plantillas-correo/bienvenida.html):
// el sitio solo manda los datos (nombre, ID, tipo de cuenta…), nunca un HTML armado, para que nadie pueda usar la
// cuenta de correo para enviar otro contenido. Este mismo archivo lo usa la función de Netlify (netlify/functions/bienvenida.js).
(function (raiz) {
  function pesos(n) { return "$" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function fecha(iso) {
    var d = iso ? new Date(iso) : new Date();
    try { return d.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" }); }
    catch (e) { return d.toISOString().slice(0, 10); }
  }
  function primerNombre(s) { return String(s || "").trim().split(/\s+/)[0] || ""; }

  // d = { tipo: "negocio" | "cliente" | "cliente-negocio", id, nombre, correo, creadoEn, negocio, negocioId, cupo, sinContrato }
  // sitio = dirección pública del sitio (para el botón)
  function paramsBienvenida(d, sitio) {
    var base = String(sitio || "").replace(/\/$/, ""), nombre = primerNombre(d.nombre);
    var p = { to_email: d.correo, to_name: String(d.nombre || "").trim(), cuenta_id: d.id, fecha: fecha(d.creadoEn), anio: String(new Date().getFullYear()),
      logo_url: base + "/img/logo-correo.png" };   // el logo se carga desde el sitio publicado
    if (d.tipo === "negocio") {
      p.asunto = "Te damos la bienvenida a CREDIBARRIO · Cuenta " + d.id;
      p.saludo = "¡Hola" + (nombre ? ", " + nombre : "") + "! Te damos la bienvenida a CREDIBARRIO";
      p.mensaje = "Tu cuenta de administrador de negocio quedó creada. Desde ahora podrás registrar tus ventas, llevar los fiados y los cupos de tus clientes, controlar tu inventario y cuadrar tu caja, todo en un solo lugar.";
      p.tipo_cuenta = "Administrador de negocio";
      p.detalle_et = "Primer paso"; p.detalle = "Registrar los datos de tu negocio al ingresar";
      p.paso1 = "Ingresa con tu ID de cuenta (o tu RUT) y tu clave.";
      p.paso2 = "Registra tu negocio: nombre, RUT, giro del SII, dirección y logo.";
      p.paso3 = "Agrega tus productos y a tus clientes, y abre tu primera caja.";
      p.boton_texto = "Ingresar a mi cuenta"; p.enlace = base + "/";
    } else if (d.tipo === "cliente") {
      p.asunto = "Tu cuenta de cliente en CREDIBARRIO está activa · " + d.id;
      p.saludo = "¡Hola" + (nombre ? ", " + nombre : "") + "! Tu cuenta de cliente está lista";
      p.mensaje = "Activaste tu cuenta de cliente en CREDIBARRIO" + (d.negocio ? " con " + d.negocio : "") + ". Desde ahora puedes revisar lo que debes, tus pagos y tu cupo de compras, siempre al día y sin sorpresas.";
      p.tipo_cuenta = "Cliente";
      p.detalle_et = "Negocio de confianza"; p.detalle = d.negocio || "—";
      p.paso1 = "Ingresa con tu ID de cliente (o tu RUT) y tu clave.";
      p.paso2 = "Revisa tu estado de deuda, tus cuotas y tu cupo disponible.";
      p.paso3 = "Pide productos para retirar en el local y paga en efectivo al retirar.";
      p.boton_texto = "Ver mi cuenta"; p.enlace = base + "/";
    } else {
      // El negocio registró al cliente: aún no tiene cuenta; se le explica cómo activarla
      p.asunto = (d.negocio || "Tu negocio") + " te registró como cliente en CREDIBARRIO · ID " + d.id;
      p.saludo = "¡Hola" + (nombre ? ", " + nombre : "") + "! " + (d.negocio || "Tu negocio") + " te registró como cliente";
      p.mensaje = (d.negocio || "Tu negocio") + " te registró como cliente en CREDIBARRIO" + (d.sinContrato ? ", sin contrato." : ", con contrato de compras con pago diferido (sin intereses).") +
        " Activa tu cuenta para ver tus compras, lo que debes y tu cupo, desde tu celular.";
      p.tipo_cuenta = "Cliente" + (d.sinContrato ? " (sin contrato)" : " (con contrato)");
      p.detalle_et = "Cupo de compras"; p.detalle = Number(d.cupo) > 0 ? pesos(d.cupo) : "Sin cupo por ahora";
      p.paso1 = "Abre CREDIBARRIO y elige «Registrar» → «Cliente».";
      p.paso2 = "Escribe el ID del negocio " + (d.negocioId || "") + " y tu RUT: tus datos se completan solos.";
      p.paso3 = "Crea tu clave y listo: tu ID de cliente es " + d.id + ".";
      p.boton_texto = "Activar mi cuenta"; p.enlace = base + "/#registrar-cliente";
    }
    return p;
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { paramsBienvenida: paramsBienvenida }; return; }

  // ---------- En el navegador ----------
  // Dirección pública del sitio (para el logo y los botones del correo): la configurada o, si el sitio ya está
  // publicado, la dirección desde donde se abrió. En el computador local (localhost o archivo) no hay dirección pública.
  function baseSitio() {
    var cfg = raiz.CREDI_CORREO || {};
    if (cfg.sitioUrl) return String(cfg.sitioUrl).replace(/\/$/, "");
    if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(location.hostname)) return "";
    return (location.origin + location.pathname.replace(/\/[^/]*$/, "")).replace(/\/$/, "");
  }
  // Datos de la cuenta tal como quedaron guardados (no los del formulario)
  function datosDesdeBD(tipo, id, negocioId) {
    var db = raiz.CREDI_DB; if (!db) return null;
    if (tipo === "negocio") {
      var n = db.sesionActual(); if (!n || n.id !== id) return null;
      return { tipo: tipo, id: id, nombre: n.dueno.nombre, correo: n.dueno.correo, creadoEn: n.creadoEn };
    }
    if (tipo === "cliente") {
      var c = db.sesionCliente(); if (!c || c.id !== id) return null;
      var negs = c.detalleNegocios || [];
      return { tipo: tipo, id: id, nombre: c.nombre + " " + (c.apellido || ""), correo: c.correo, creadoEn: c.cuenta && c.cuenta.activadaEn, negocio: negs.length ? negs[0].nombre : "" };
    }
    var l = db.clientesDeNegocio(negocioId).filter(function (x) { return x.id === id; })[0];
    if (!l) return null;
    return { tipo: tipo, id: id, nombre: l.nombre + " " + (l.apellido || ""), correo: l.correo, creadoEn: l.creadoEn, negocio: db.nombreNegocio(negocioId), negocioId: negocioId, cupo: l.monto, sinContrato: !!l.sinContrato };
  }
  var cargaEmailJs = null;
  function emailJs() {
    if (raiz.emailjs) return Promise.resolve(raiz.emailjs);
    if (!cargaEmailJs) cargaEmailJs = new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4.4.1/dist/email.min.js";
      s.onload = function () { raiz.emailjs ? ok(raiz.emailjs) : mal(new Error("sin EmailJS")); };
      s.onerror = function () { cargaEmailJs = null; mal(new Error("no se pudo cargar EmailJS")); };
      document.head.appendChild(s);
    });
    return cargaEmailJs;
  }
  // Envía la bienvenida sin bloquear nada: primero el servidor (Netlify); si no está activo, desde el navegador con EmailJS.
  // Nunca lanza errores: si el correo no está configurado, solo queda anotado en la consola.
  function enviarBienvenida(tipo, id, negocioId) {
    var marca = "credi_bienvenida_" + tipo + "_" + id + (negocioId ? "_" + negocioId : "");
    try { if (localStorage.getItem(marca)) return Promise.resolve("ya-enviado"); } catch (e) {}
    var listo = function (via) { try { localStorage.setItem(marca, via); } catch (e) {} return via; };
    return fetch("/.netlify/functions/bienvenida", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo: tipo, id: id, negocioId: negocioId || "" }) })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("servidor " + r.status)); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || "sin envío"); return listo("servidor"); })
      .catch(function () {
        var cfg = raiz.CREDI_CORREO || {}, d = datosDesdeBD(tipo, id, negocioId);
        if (!cfg.templateBienvenida || !cfg.serviceId || !cfg.publicKey) { console.info("Correo de bienvenida: aún no está configurado (ver CONFIGURAR-CORREO-BIENVENIDA.md)."); return "sin-configurar"; }
        if (!d || !/@/.test(d.correo || "")) { console.info("Correo de bienvenida: la cuenta no tiene correo registrado."); return "sin-correo"; }
        return emailJs().then(function (ej) {
          return ej.send(cfg.serviceId, cfg.templateBienvenida, paramsBienvenida(d, baseSitio() || location.origin), { publicKey: cfg.publicKey });
        }).then(function () { return listo("navegador"); }, function (e) { console.warn("Correo de bienvenida no enviado:", e && (e.text || e.message) || e); return "error"; });
      });
  }
  raiz.CREDI_BIENVENIDA = { enviar: enviarBienvenida, params: paramsBienvenida, baseSitio: baseSitio };
})(typeof window !== "undefined" ? window : this);
