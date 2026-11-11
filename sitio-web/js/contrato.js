// ===== Contrato de registro en PDF (compartido por el perfil y la base de datos) =====
// Diseño de contrato (no de factura): encabezado con los logos, título, comparecencia, cláusulas justificadas,
// bloque de firmas al final (paso 1: RUT verificado, paso 2: firma dibujada) y pie con N.º de documento,
// área, responsable, fecha y código de barras en cada página. Detalles en el azul de la marca.
(function () {
  var AZUL = "#0096C7";

  function colorVar(n) { try { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); } catch (e) { return ""; } }
  function urlDeVariable(n) { var m = /url\(["']?(data:[^"')]+)["']?\)/.exec(colorVar(n)); return m ? m[1] : ""; }
  function hexRgb(hex) {
    var h = String(hex || AZUL).replace("#", "").trim();
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h.slice(0, 6), 16);
    return isNaN(n) ? [17, 17, 132] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // Cualquier imagen → JPEG sobre fondo blanco (el PDF la incrusta con DCTDecode). «pintar» tiñe una silueta.
  function jpeg(src, maxW, maxH, pintar) {
    return new Promise(function (ok) {
      if (!src) return ok(null);
      var img = new Image();
      img.onload = function () {
        try {
          var r = Math.min(maxW / img.width, maxH / img.height, 4), w = Math.max(1, Math.round(img.width * r)), h = Math.max(1, Math.round(img.height * r));
          var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
          var c = cv.getContext("2d");
          c.drawImage(img, 0, 0, w, h);
          if (pintar) { c.globalCompositeOperation = "source-in"; c.fillStyle = pintar; c.fillRect(0, 0, w, h); }
          var fondo = document.createElement("canvas"); fondo.width = w; fondo.height = h;
          var f = fondo.getContext("2d"); f.fillStyle = "#fff"; f.fillRect(0, 0, w, h); f.drawImage(cv, 0, 0);
          ok({ base64: fondo.toDataURL("image/jpeg", 0.92).split(",")[1], w: w, h: h });
        } catch (e) { ok(null); }
      };
      img.onerror = function () { ok(null); };
      img.src = src;
    });
  }
  // Code 39 para el código de barras del pie
  var C39 = { "0": "000110100", "1": "100100001", "2": "001100001", "3": "101100000", "4": "000110001", "5": "100110000", "6": "001110000", "7": "000100101", "8": "100100100", "9": "001100100",
    A: "100001001", B: "001001001", C: "101001000", D: "000011001", E: "100011000", F: "001011000", G: "000001101", H: "100001100", I: "001001100", J: "000011100", K: "100000011", L: "001000011", M: "101000010",
    N: "000010011", O: "100010010", P: "001010010", Q: "000000111", R: "100000110", S: "001000110", T: "000010110", U: "110000001", V: "011000001", W: "111000000", X: "010010001", Y: "110010000", Z: "011010000",
    "-": "010000101", ".": "110000100", " ": "011000100", "*": "010010100" };
  function codigo39(t) {
    var x = 0, barras = [];
    ("*" + String(t).toUpperCase().replace(/[^0-9A-Z. -]/g, "-") + "*").split("").forEach(function (ch, i) {
      if (i) x += 1;
      C39[ch].split("").forEach(function (b, k) { var w = b === "1" ? 2.5 : 1; if (k % 2 === 0) barras.push([x, w]); x += w; });
    });
    return { barras: barras, total: x };
  }
  function pesos(n) { return "$" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function fechaLarga(d) { return d.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" }); }
  function fechaHora(d) { return d.toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" }) + ", " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false }) + " h"; }

  // ===== Texto del acuerdo (única fuente: lo usan el registro de clientes, el PDF y las copias de contratos antiguos) =====
  // Es un acuerdo privado entre el negocio y su cliente: compraventa de productos con pago diferido (fiado), sin intereses
  // ni recargos, con un cupo personal e intransferible que solo sirve para comprar en ese negocio y nunca da dinero.
  // Base legal: Código Civil (compraventa, arts. 1793 y ss.; plazo, arts. 1494 y ss.; pago, arts. 1568 y ss.),
  // Ley 19.496 (consumidor y cobranza), Ley 19.628 (datos personales) y Ley 19.799 (firma electrónica).
  //
  // d = { nombre, id, rut, nacimiento, correo, telefono, monto, credito: "si"|"no", fecha,
  //       negocio: { nombre, rut, direccion, comuna, admin }, condiciones: { cuotas, periodos, diasGracia, notas } }
  function textoContrato(d) {
    var otorga = d.credito === "si" || Number(d.monto) > 0, n = d.negocio || {}, c = d.condiciones || {};
    var negocio = (n.nombre || "el negocio") + (n.rut ? ", RUT " + n.rut : "") + (n.direccion ? ", con domicilio en " + [n.direccion, n.comuna].filter(Boolean).join(", ") : "") + (n.admin ? ", representado por su administrador " + n.admin : "");
    var cliente = d.nombre + ", cédula de identidad N° " + d.rut + (d.nacimiento ? ", nacido el " + fechaLarga(new Date(d.nacimiento + "T12:00:00")) : "") +
      (d.correo ? ", correo electrónico " + d.correo : "") + (d.telefono ? ", teléfono " + d.telefono : "") + ", identificado en CREDIBARRIO con el ID " + d.id;
    var plazos = "En cada compra las partes acuerdan si el precio se paga en una sola fecha o en cuotas" +
      (c.cuotas && c.cuotas.length ? " (el NEGOCIO ofrece de " + Math.min.apply(null, c.cuotas) + " a " + Math.max.apply(null, c.cuotas) + " cuotas" + (c.periodos && c.periodos.length ? ", con pagos " + c.periodos.map(function (p) { return p.toLowerCase(); }).join(", ") : "") + ")" : "") +
      ". El CLIENTE puede pagar o abonar en cualquier momento, incluso por adelantado, sin ningún costo. Los abonos se aplican primero a la cuota más antigua y cada pago queda registrado con su fecha y medio de pago." +
      (c.diasGracia ? " Cada cuota tiene " + c.diasGracia + (c.diasGracia === 1 ? " día" : " días") + " de gracia después de su vencimiento." : "") +
      (c.notas ? " " + String(c.notas).trim() : "");
    return {
      titulo: "Acuerdo de compras con pago diferido (fiado)",
      lugarFecha: "En " + (n.comuna || "Chile") + ", a " + fechaLarga(new Date(d.fecha || Date.now())),
      intro: "Comparecen, por una parte, " + negocio + ", en adelante «el NEGOCIO»; y por la otra, " + cliente + ", en adelante «el CLIENTE». Ambos, mayores de edad y actuando de forma libre y voluntaria, celebran el siguiente acuerdo de compras con pago diferido, basado en la confianza entre el negocio y su cliente:",
      clausulas: [
        ["Primera: naturaleza del acuerdo", "Este acuerdo regula la venta de productos del NEGOCIO al CLIENTE con pago diferido, conocida como «fiado». Cada compra es una compraventa en la que el CLIENTE recibe los productos y paga su precio en una fecha posterior (artículos 1793 y siguientes del Código Civil). Las partes declaran que este acuerdo no es un préstamo ni una operación de crédito de dinero, que en ningún caso implica la entrega de dinero y que no constituye un servicio financiero. El NEGOCIO no actúa como banco, casa comercial, emisor de tarjetas ni entidad financiera. CREDIBARRIO es solo la herramienta tecnológica con la que las partes registran sus compras y pagos, y no es parte de este acuerdo."],
        ["Segunda: cupo de compras", otorga
          ? "El NEGOCIO autoriza al CLIENTE a mantener compras pendientes de pago hasta un monto máximo de " + pesos(d.monto) + " (el «cupo»). El cupo es un límite de confianza que el NEGOCIO fija libremente: no es dinero, no es un saldo a favor del CLIENTE y no le da derecho a exigir ventas. Cuando el CLIENTE paga, el cupo vuelve a quedar disponible en la misma medida."
          : "Por ahora el NEGOCIO no otorga al CLIENTE un cupo de compras con pago diferido (cupo de $0). El CLIENTE queda registrado y puede comprar al contado. Si en el futuro se le otorga un cupo, constará en una autorización firmada por ambas partes."],
        ["Tercera: uso exclusivo en el negocio", "El cupo es personal e intransferible. Solo puede usarlo el CLIENTE titular, para comprar productos que vende el NEGOCIO en su propio local. No puede cederse, venderse, prestarse ni usarse en otros comercios, y no puede canjearse por dinero en efectivo, transferencias, recargas, giros ni pagos a terceros: este acuerdo nunca permite obtener dinero. El NEGOCIO puede negarse a vender con pago diferido a cualquier persona distinta del CLIENTE."],
        ["Cuarta: precio sin intereses ni recargos", "Cada producto comprado con pago diferido tiene el mismo precio que al contado el día de la compra. Este acuerdo es gratuito: no se cobran intereses, comisiones, gastos de mantención, seguros, recargos ni multas por atraso. El CLIENTE solo paga el precio de lo que compró."],
        ["Quinta: registro de las compras", "Cada compra con pago diferido se registra en CREDIBARRIO con su fecha, productos, monto y forma de pago acordada. El CLIENTE puede revisar ese detalle en todo momento desde su cuenta. Si encuentra un error, puede informarlo al NEGOCIO dentro de los 30 días siguientes, y las partes lo corregirán de buena fe con los respaldos que existan."],
        ["Sexta: plazos y pagos", plazos],
        ["Séptima: atraso en los pagos", "Si el CLIENTE se atrasa, la única consecuencia que prevé este acuerdo es que el NEGOCIO puede suspender el cupo hasta que el CLIENTE se ponga al día, sin intereses ni recargos; el saldo adeudado sigue siendo exigible. El NEGOCIO cobrará de forma respetuosa y directamente al CLIENTE, en días hábiles y en horarios razonables, sin amenazas ni presiones, sin contactar a familiares, vecinos ni empleadores, sin exhibir listas de deudores y sin informar la deuda a registros de morosidad, conforme a la Ley N° 19.496 y a la Ley N° 19.628. Si el atraso continúa, el NEGOCIO podrá ejercer las acciones que la ley le otorga ante el tribunal competente."],
        ["Octava: cambios del cupo", "Un aumento del cupo requiere una autorización firmada por ambas partes en CREDIBARRIO. El NEGOCIO puede reducir o suspender el cupo cuando lo estime prudente, informándolo al CLIENTE; esto no cambia las condiciones de las compras ya realizadas."],
        ["Novena: respeto y convivencia", "Las partes se comprometen a tratarse con respeto y buena fe. El CLIENTE no debe amenazar, intimidar, insultar, agredir, acosar ni presionar al NEGOCIO, a su administrador, a sus cajeros ni a otros clientes, ni exigir ventas por sobre su cupo, ni causar daños en el local. Ante cualquiera de estas conductas, el NEGOCIO puede poner término inmediato a este acuerdo y dejar de venderle con pago diferido, dejando constancia en CREDIBARRIO, sin perjuicio de su derecho a cobrar lo adeudado y de denunciar los hechos ante Carabineros, la PDI o el Ministerio Público. El NEGOCIO, por su parte, tratará al CLIENTE con dignidad y sin discriminaciones arbitrarias."],
        ["Décima: datos personales", "El CLIENTE declara que sus datos son verdaderos y se compromete a mantenerlos actualizados. Sus datos se usarán solo para gestionar este acuerdo y para informarle su estado de cuenta, conforme a la Ley N° 19.628 y a las Políticas de privacidad de CREDIBARRIO. El detalle de la deuda solo lo ven el NEGOCIO y el CLIENTE, y no se comunica a terceros. El CLIENTE puede pedir acceso, rectificación, cancelación u oposición respecto de sus datos."],
        ["Undécima: firma electrónica y copias", "Las partes firman este acuerdo con firma electrónica simple, conforme a la Ley N° 19.799: el CLIENTE digita su RUT y dibuja su firma en pantalla, y ambos pasos quedan registrados con fecha y hora; el NEGOCIO lo acepta al registrarlo desde su cuenta. Este acuerdo tiene la misma validez que uno firmado en papel y no requiere firma ante notario. Ambas partes pueden descargar una copia en PDF en cualquier momento."],
        ["Duodécima: duración y término", "Este acuerdo dura indefinidamente. Cualquiera de las partes puede terminarlo cuando quiera, avisando a la otra, sin costo ni indemnización. Al terminar, el CLIENTE deja de comprar con pago diferido y paga el saldo pendiente en las fechas ya acordadas."],
        ["Decimotercera: derechos del consumidor y diferencias", "Nada de lo dispuesto en este acuerdo limita los derechos irrenunciables del CLIENTE como consumidor (Ley N° 19.496), como la garantía legal de los productos. Las partes intentarán resolver cualquier diferencia primero mediante una conversación directa y de buena fe. Si no lo logran, podrán recurrir al SERNAC o al Juzgado de Policía Local o tribunal competente de la comuna del NEGOCIO."],
        ["Decimocuarta: aceptación", "El CLIENTE declara haber leído y entendido este acuerdo, y lo acepta al marcar la casilla de aceptación y firmar en los dos pasos obligatorios: RUT y firma dibujada."]
      ]
    };
  }
  // Texto de una autorización de aumento de cupo (anexo del acuerdo)
  function textoAumento(doc) {
    var a = doc.aumento;
    return {
      titulo: "Autorización de aumento de cupo de compras",
      lugarFecha: "En " + (doc.negocio.comuna || "Chile") + ", a " + fechaLarga(new Date(a.solicitadoEn || Date.now())),
      intro: doc.negocio.nombre + " (RUT " + (doc.negocio.rut || "-") + "), en adelante «el NEGOCIO», y " + doc.cliente.nombre + " (RUT " + doc.cliente.rut + "), en adelante «el CLIENTE», como anexo de su acuerdo de compras con pago diferido, acuerdan:",
      clausulas: [
        ["Primero: aumento", "Aumentar el cupo de compras con pago diferido del CLIENTE en " + pesos(a.monto) + ", pasando de " + pesos(a.cupoAntes) + " a " + pesos(a.cupoNuevo) + "."],
        ["Segundo: mismas condiciones", "La base del cupo sigue siendo la del acuerdo firmado al registrarse (" + pesos(a.base) + "). El aumento se rige por ese acuerdo: sin intereses ni recargos, personal e intransferible, solo para comprar productos en el NEGOCIO y nunca canjeable por dinero."],
        ["Tercero: vigencia", "El aumento rige desde que ambas partes firman. El NEGOCIO puede reducirlo o suspenderlo informándolo al CLIENTE; los montos ya comprados siguen siendo exigibles en las fechas acordadas."]
      ]
    };
  }

  // Consentimiento de una compra con pago diferido (fiado): productos, monto, cuotas y el texto que firmó el cliente
  function textoFiado(doc) {
    var v = doc.compra || {}, f = doc.firma || {}, fv = new Date(v.fecha || f.fecha || Date.now());
    var cant = function (z) { var m = z.medida; if (m === "kg" || m === "g") { var g = m === "g" ? Math.round(z.cantidad) : Math.round(z.cantidad * 1000); return g >= 1000 ? String(g / 1000).replace(".", ",") + " kg" : g + " g"; } return String(z.cantidad); };
    var items = (v.items || []).map(function (z) { return cant(z) + " x " + z.nombre + ": " + pesos(Math.round((Number(z.cantidad) || 0) * (Number(z.valor) || 0))); }).join("; ");
    return {
      titulo: "Consentimiento de compra con pago diferido",
      lugarFecha: "En " + (doc.negocio.comuna || "Chile") + ", a " + fechaLarga(fv),
      intro: doc.cliente.nombre + " (RUT " + doc.cliente.rut + ", ID " + doc.cliente.id + "), en adelante «el CLIENTE», declara haber comprado en " + doc.negocio.nombre + (doc.negocio.rut ? " (RUT " + doc.negocio.rut + ")" : "") + ", en adelante «el NEGOCIO», los productos de la compra " + v.id + " y acepta pagarla con pago diferido (fiado), en los siguientes términos:",
      clausulas: [
        ["Primero: productos", (items || "Sin detalle de productos") + ". Total de la compra: " + pesos(v.total) + (v.descuento ? " (incluye un descuento de " + pesos(v.descuento.monto) + ")" : "") + "."],
        ["Segundo: monto y cuotas", "Queda debiendo " + pesos(v.credito || doc.monto) + ", que pagará en " + (v.cuotas || 1) + " cuota" + ((v.cuotas || 1) === 1 ? "" : "s") + " (" + String(v.periodo || "Mensual").toLowerCase() + "), sin intereses ni recargos." + (v.resto ? " El resto (" + pesos(v.resto.monto) + ") se pagó con " + v.resto.medio + "." : "")],
        ["Tercero: consentimiento firmado", f.texto || ("El CLIENTE reconoce que recibió los productos detallados y se compromete a pagar el monto indicado en las fechas acordadas" + (doc.sinContrato ? "." : ", según el acuerdo de compras con pago diferido firmado con el NEGOCIO."))],
        ["Cuarto: verificación", (f.modo === "huella"
          ? "El CLIENTE autorizó esta compra con la huella de su teléfono" + (f.dispositivo ? " (" + f.dispositivo + ")" : "") + ": el teléfono verificó su huella y firmó el resumen de la compra con una llave de acceso que solo existe en ese teléfono (estándar WebAuthn). La huella no sale del teléfono; CREDIBARRIO guarda la llave pública con la que se comprueba la firma"
          : "El CLIENTE escribió el monto exacto que queda debiendo, digitó su RUT (" + (f.rut || "-") + ") y dibujó su firma en pantalla") +
          (f.desdeCuenta ? ", desde su propia cuenta de CREDIBARRIO" : "") + (f.posterior ? ", después de registrada la compra (quedó pendiente de firma)" : "") + ". Resumen de la compra (SHA-256): " + (f.huella || "-") + ". Si alguien cambia después los productos o los montos, el resumen deja de coincidir."]
      ]
    };
  }

  // doc = { tipo: "contrato" | "aumento" | "fiado", folio, negocio: { id, nombre, rut, direccion, comuna, admin, foto }, cliente: { id, nombre, rut, ... },
  //         contrato: { titulo, lugarFecha, intro, clausulas } | null, firma: { modo, rut, imagen, fecha, nota } | null, firmaNegocio, reconstruido }
  function pdf(doc) {
    var azul = colorVar("--marca") || AZUL, rgb = hexRgb(azul).map(function (x) { return (x / 255).toFixed(3); }).join(" ");
    var texto = doc.contrato || (doc.tipo === "aumento" ? textoAumento(doc) : doc.tipo === "fiado" ? textoFiado(doc) : textoContrato(Object.assign({ fecha: doc.fecha }, doc.cliente, { monto: doc.monto, credito: doc.credito, negocio: doc.negocio })));
    return Promise.all([
      jpeg(doc.negocio.foto || urlDeVariable("--logo-cuadrado"), 96, 96, null),
      jpeg(urlDeVariable("--logo-marca"), 260, 42, azul),
      jpeg(doc.firma && doc.firma.imagen, 420, 140, null),
      jpeg(doc.firmaNegocio && doc.firmaNegocio.imagen, 420, 140, null)
    ]).then(function (im) { return armar(doc, texto, { local: im[0], marca: im[1], firma: im[2], firmaNeg: im[3] }, rgb); });
  }

  function armar(doc, t, im, rgb) {
    var W = 595.28, H = 841.89, M = 58, util = W - 2 * M, PIE = 92;
    function enc(s) {
      var out = "";
      String(s == null ? "" : s).split("").forEach(function (ch) {
        var c = ch.charCodeAt(0);
        if (ch === "(" || ch === ")" || ch === "\\") out += "\\" + ch;
        else if (c >= 32 && c < 127) out += ch;
        else if (c < 256) out += "\\" + ("00" + c.toString(8)).slice(-3);
        else if (ch === "·") out += "\\267"; else if (ch === "…") out += "..."; else if (ch === "—" || ch === "–") out += "-";
        else if (ch === "“" || ch === "”") out += '"'; else if (ch === "‘" || ch === "’") out += "'"; else if (ch === "✓") out += "v"; else out += "?";
      });
      return out;
    }
    // Ancho real del texto: Times New Roman y Arial tienen las mismas medidas que Times y Helvetica del PDF
    // Una sola tipografía moderna (Helvetica, la misma del encabezado) en normal y negrita
    var FUENTE = { F1: "100px Arial, Helvetica, sans-serif", F2: "bold 100px Arial, Helvetica, sans-serif", F3: "100px Arial, Helvetica, sans-serif", F4: "bold 100px Arial, Helvetica, sans-serif" };
    var FACT = { F1: .47, F2: .5, F3: .53, F4: .56 }, medidor = document.createElement("canvas").getContext("2d");
    function ancho(s, f, fs) {
      s = String(s);
      if (!medidor) return s.length * fs * FACT[f];
      medidor.font = FUENTE[f];
      return medidor.measureText(s).width / 100 * fs;
    }
    // Todo el texto va en negro (también las negritas); el azul queda solo en franjas, líneas y marcadores
    function txt(x, y, s, f, fs, color, tw) { return "0 0 0 rg BT /" + f + " " + fs + " Tf " + (tw || 0).toFixed(3) + " Tw " + x.toFixed(1) + " " + y.toFixed(1) + " Td (" + enc(s) + ") Tj ET\n"; }
    // Acentos del estilo del sitio: punto redondo, barra corta de esquinas redondeadas y rótulo pequeño en celeste
    var LINEA_SUAVE = "0.890 0.918 0.933";
    function punto(x, y) { return "1 J 5.5 w " + rgb + " RG " + x.toFixed(1) + " " + y.toFixed(1) + " m " + x.toFixed(1) + " " + y.toFixed(1) + " l S 0 J\n"; }
    function barra(x, y, w, h) { return "1 J " + h + " w " + rgb + " RG " + (x + h / 2).toFixed(1) + " " + (y + h / 2).toFixed(1) + " m " + (x + w - h / 2).toFixed(1) + " " + (y + h / 2).toFixed(1) + " l S 0 J\n"; }
    function puntoTxt(x, y, s, fs) { return rgb + " rg BT /F4 " + fs + " Tf " + x.toFixed(1) + " " + y.toFixed(1) + " Td (" + enc(s) + ") Tj ET\n"; }
    function linea(x1, y1, x2, y2, w, color) { return w + " w " + (color || rgb) + " RG " + x1.toFixed(1) + " " + y1.toFixed(1) + " m " + x2.toFixed(1) + " " + y2.toFixed(1) + " l S\n"; }
    function partir(s, f, fs, w) {
      var lineas = [], act = "";
      String(s).split(/\s+/).forEach(function (p) {
        var prueba = act ? act + " " + p : p;
        if (ancho(prueba, f, fs) > w && act) { lineas.push(act); act = p; } else act = prueba;
      });
      if (act) lineas.push(act);
      return lineas;
    }

    var paginas = [], c = "", y = 0;
    function nuevaPagina(primera) {
      if (c) paginas.push(c);
      c = ""; y = H - M + 18;
      // Sin franja de color: estilo claro del sitio, con un punto celeste como acento (en las páginas siguientes)
      if (primera) {
        if (im.local) c += "q 46 0 0 46 " + M + " " + (y - 46) + " cm /Im1 Do Q\n";
        if (im.marca) c += "q 132 0 0 " + (132 * im.marca.h / im.marca.w).toFixed(2) + " " + (W - M - 132) + " " + (y - 30) + " cm /Im2 Do Q\n";
        c += txt(M + 56, y - 18, doc.negocio.nombre, "F4", 10.5);
        c += txt(M + 56, y - 31, [doc.negocio.direccion, doc.negocio.comuna].filter(Boolean).join(", ") || ("RUT " + (doc.negocio.rut || "-")), "F3", 7.5, "0.4 0.45 0.55");
        y -= 74;
        var tit = String(t.titulo);
        var rotulo = doc.tipo === "fiado" ? "CONSENTIMIENTO" : "CONTRATO";
        c += puntoTxt((W - ancho(rotulo, "F4", 6.8)) / 2, y + 16, rotulo, 6.8);
        c += txt((W - ancho(tit, "F2", 16)) / 2, y, tit, "F2", 16);
        y -= 17;
        c += txt((W - ancho(t.lugarFecha, "F1", 9)) / 2, y, t.lugarFecha, "F1", 9);
        y -= 13;
        c += barra(W / 2 - 18, y, 36, 3); // acento celeste bajo el título
        y -= 24;
        if (doc.reconstruido) {
          partir("Copia reconstruida con el modelo de contrato vigente: este contrato se firmó antes de que CREDIBARRIO guardara el texto y la imagen de cada firma.", "F3", 7.5, util - 20).forEach(function (l) {
            c += txt(M + 10, y, l, "F3", 7.5, "0.55 0.35 0.1"); y -= 10;
          });
          y -= 8;
        }
      } else {
        c += txt(M, y - 6, String(t.titulo) + " · " + doc.cliente.nombre + " (continuación)", "F3", 7.5, "0.4 0.45 0.55");
        c += linea(M, y - 12, W - M, y - 12, .6, LINEA_SUAVE) + barra(M, y - 13, 28, 2.2);
        y -= 34;
      }
    }
    function espacio(n) { if (y - n < M + PIE - 14) nuevaPagina(false); }
    // Párrafo justificado
    function parrafo(s, f, fs, sangria) {
      var lh = fs * 1.42, l = partir(s, f, fs, util - (sangria || 0));
      l.forEach(function (ln, i) {
        espacio(lh);
        var ultima = i === l.length - 1, espacios = (ln.match(/ /g) || []).length;
        var tw = !ultima && espacios ? Math.max(0, Math.min(6, (util - (sangria || 0) - ancho(ln, f, fs)) / espacios)) : 0;
        c += txt(M + (sangria || 0), y, ln, f, fs, null, tw);
        y -= lh;
      });
    }

    nuevaPagina(true);
    parrafo(t.intro, "F1", 9.6);
    y -= 10;
    t.clausulas.forEach(function (cl) {
      // Las cláusulas guardadas son { titulo, texto }; las plantillas del sitio vienen como [titulo, texto]
      var tit = cl ? (cl.titulo != null ? cl.titulo : cl[0]) : "", cuerpo = cl ? (cl.texto != null ? cl.texto : cl[1]) : "";
      espacio(40);
      c += punto(M + 2.5, y + 2.5); // marcador celeste (redondo) de cada cláusula
      c += txt(M + 11, y, tit || "", "F2", 9.8);
      y -= 15;
      parrafo(cuerpo || "", "F1", 9.6);
      y -= 10;
    });

    // ---- Firmas al final del contrato ----
    var alto = 200;
    if (y - alto < M + PIE) nuevaPagina(false);
    y -= 6;
    c += punto(M + 2.5, y + 2.5) + txt(M + 11, y, "Firmas", "F2", 9.8) + linea(M + 56, y + 3, W - M, y + 3, .6, LINEA_SUAVE); y -= 22;
    var colW = (util - 30) / 2, x2 = M + colW + 30, top = y, f = doc.firma, fn = doc.firmaNegocio;
    function bloqueFirma(x, titulo, nombre, rut, firma, imagen, extra) {
      var yy = top;
      c += txt(x, yy, titulo, "F4", 8, "0.35 0.4 0.5"); yy -= 10;
      var caja = 62;
      if (imagen) {
        var r = Math.min((colW - 10) / imagen.w, caja / imagen.h), iw = imagen.w * r, ih = imagen.h * r;
        c += "q " + iw.toFixed(2) + " 0 0 " + ih.toFixed(2) + " " + (x + (colW - iw) / 2).toFixed(2) + " " + (yy - caja + (caja - ih) / 2).toFixed(2) + " cm " + imagen.ref + " Do Q\n";
      } else if (firma && firma.modo === "huella") {
        c += txt(x + 8, yy - 26, "Firmado con huella dactilar", "F4", 9) + txt(x + 8, yy - 39, "(teléfono del cliente · llave de acceso)", "F3", 7.5, "0.3 0.34 0.45");
      } else if (firma && firma.modo === "anterior") {
        c += txt(x + 8, yy - 30, "Firma anterior al registro de imágenes", "F3", 7.5, "0.55 0.35 0.1");
      } else if (!firma) {
        c += txt(x + 8, yy - 30, "Sin firma registrada", "F3", 7.5, "0.55 0.35 0.1");
      }
      yy -= caja + 4;
      c += linea(x, yy, x + colW, yy, .8, "0.2 0.22 0.3"); yy -= 12;
      c += txt(x, yy, nombre, "F2", 10); yy -= 12;
      c += txt(x, yy, "RUT " + (rut || "-"), "F1", 9.5); yy -= 14;
      (extra || []).forEach(function (e) { partir(e, "F3", 7.4, colW).forEach(function (l) { c += txt(x, yy, l, "F3", 7.4, "0.3 0.34 0.45"); yy -= 9.5; }); });
      return yy;
    }
    var extraCli = !f ? ["Este contrato no tiene firma registrada."] : doc.tipo === "fiado" && f.modo === "huella"
      ? ["Firmado con la huella de su teléfono" + (f.dispositivo ? " (" + f.dispositivo + ")" : ""), "Llave de acceso verificada (WebAuthn)", "Firmado el " + fechaHora(new Date(f.fecha))]
      : doc.tipo === "fiado"
      ? ["Monto verificado y RUT " + (f.rut || "-") + " digitado", "Firma dibujada en pantalla" + (f.desdeCuenta ? " desde su cuenta" : ""), "Firmado el " + fechaHora(new Date(f.fecha))]
      : f.modo === "rut+firma"
      ? ["Paso 1 · RUT digitado: " + f.rut + " (verificado)", "Paso 2 · Firma digital dibujada en pantalla", "Firmado el " + fechaHora(new Date(f.fecha))]
      : f.modo === "anterior" ? ["Modo: firma anterior (RUT o en pantalla)", "Registrado el " + fechaHora(new Date(f.fecha))]
      : ["Modo: " + (f.modo === "rut" ? "RUT digitado" : "firma en pantalla"), "Firmado el " + fechaHora(new Date(f.fecha))];
    var y1 = bloqueFirma(M, "EL CLIENTE", doc.cliente.nombre, doc.cliente.rut, f, im.firma && Object.assign({ ref: "/Im3" }, im.firma), extraCli);
    var extraNeg = doc.tipo === "aumento" && fn
      ? ["Firmado el " + fechaHora(new Date(fn.fecha)) + (fn.modo === "rut+firma" ? " con RUT y firma digital" : ""), "Administrador: " + (doc.negocio.admin || "-")]
      : doc.tipo === "fiado" ? ["Administrador: " + (doc.negocio.admin || "-"), "Venta " + ((doc.compra && doc.compra.id) || "") + " registrada en CREDIBARRIO", "ID del negocio: " + doc.negocio.id]
      : ["Administrador: " + (doc.negocio.admin || "-"), "Aceptado electrónicamente al registrar al cliente en CREDIBARRIO", "ID del negocio: " + doc.negocio.id];
    var y2 = bloqueFirma(x2, "EL NEGOCIO", doc.negocio.nombre, doc.negocio.rut, doc.tipo === "aumento" ? fn : { modo: "negocio" }, im.firmaNeg && Object.assign({ ref: "/Im4" }, im.firmaNeg), extraNeg);
    y = Math.min(y1, y2);
    paginas.push(c);

    // ---- Pie de página (sin cuadros) en cada hoja ----
    var fechaDoc = f ? fechaHora(new Date(f.fecha)) : fechaHora(new Date());
    var datosPie = [["N.º de documento", doc.folio], ["Área", doc.tipo === "aumento" ? "Compras diferidas · Autorizaciones" : doc.tipo === "fiado" ? "Compras con pago diferido" : "Contratos y compras diferidas"], ["Responsable", doc.negocio.admin || doc.negocio.nombre], ["Fecha", fechaDoc]];
    var cb = codigo39(doc.folio), anchoBarras = 150, mod = anchoBarras / cb.total;
    paginas = paginas.map(function (s, i) {
      var yp = M + 40, total = util - anchoBarras - 14, prop = [1.45, .95, 1, 1.1], suma = 4.5, xc = M;
      s += linea(M, yp, W - M, yp, .6, LINEA_SUAVE) + barra(M, yp - 1.1, 30, 2.2);
      datosPie.forEach(function (d, k) {
        var colP = total * prop[k] / suma;
        s += txt(xc, yp - 12, d[0].toUpperCase(), "F4", 5.6, "0.42 0.47 0.58");
        var v = String(d[1]), fsP = 7.2;
        while (fsP > 5.6 && ancho(v, "F3", fsP) > colP - 6) fsP -= .2; // primero achica la letra
        while (v.length > 3 && ancho(v, "F3", fsP) > colP - 6) v = v.slice(0, -2);
        s += txt(xc, yp - 23, v, "F3", fsP);
        xc += colP;
      });
      var xb = W - M - anchoBarras;
      s += "0 0 0 rg\n" + cb.barras.map(function (b) { return (xb + b[0] * mod).toFixed(2) + " " + (yp - 30) + " " + Math.max(.4, b[1] * mod).toFixed(2) + " 22 re f"; }).join("\n") + "\n";
      s += txt(xb + anchoBarras / 2 - ancho(doc.folio, "F3", 6) / 2, yp - 38, doc.folio, "F3", 6, "0.2 0.24 0.32");
      s += txt(M, M - 4, "Documento emitido por CREDIBARRIO · " + doc.negocio.nombre, "F3", 6.2, "0.45 0.5 0.6");
      s += txt(W - M - 56, M - 4, "Página " + (i + 1) + " de " + paginas.length, "F3", 6.2, "0.45 0.5 0.6");
      return s;
    });

    // ---- Ensamblado del PDF ----
    var objs = [];
    function obj(s) { objs.push(s); return objs.length; }
    var idCat = obj(""), idPags = obj("");
    var fuentes = { F1: "Helvetica", F2: "Helvetica-Bold", F3: "Helvetica", F4: "Helvetica-Bold" }, refF = "";
    Object.keys(fuentes).forEach(function (k) { refF += "/" + k + " " + obj("<< /Type /Font /Subtype /Type1 /BaseFont /" + fuentes[k] + " /Encoding /WinAnsiEncoding >>") + " 0 R "; });
    function imagen(x) {
      if (!x) return null;
      var bin = atob(x.base64);
      return obj("<< /Type /XObject /Subtype /Image /Width " + x.w + " /Height " + x.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + bin.length + " >>\nstream\n" + bin + "\nendstream");
    }
    var xo = "";
    [["Im1", im.local], ["Im2", im.marca], ["Im3", im.firma], ["Im4", im.firmaNeg]].forEach(function (p) { var id = imagen(p[1]); if (id) xo += "/" + p[0] + " " + id + " 0 R "; });
    var kids = paginas.map(function (s) {
      var idC = obj("<< /Length " + s.length + " >>\nstream\n" + s + "endstream");
      return obj("<< /Type /Page /Parent " + idPags + " 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /Font << " + refF + ">>" + (xo ? " /XObject << " + xo + ">>" : "") + " >> /Contents " + idC + " 0 R >>") + " 0 R";
    });
    objs[idCat - 1] = "<< /Type /Catalog /Pages " + idPags + " 0 R >>";
    objs[idPags - 1] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + kids.length + " >>";
    var out = "%PDF-1.4\n", offs = [];
    objs.forEach(function (o, k) { offs.push(out.length); out += (k + 1) + " 0 obj\n" + o + "\nendobj\n"; });
    var xref = out.length;
    out += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map(function (o) { return ("0000000000" + o).slice(-10) + " 00000 n \n"; }).join("");
    out += "trailer\n<< /Size " + (objs.length + 1) + " /Root " + idCat + " 0 R >>\nstartxref\n" + xref + "\n%%EOF";
    var bytes = new Uint8Array(out.length);
    for (var j = 0; j < out.length; j++) bytes[j] = out.charCodeAt(j) & 255;
    return new Blob([bytes], { type: "application/pdf" });
  }

  function descargar(doc) {
    return pdf(doc).then(function (blob) {
      var a = document.createElement("a"), url = URL.createObjectURL(blob);
      a.href = url; a.download = doc.folio.toLowerCase() + ".pdf";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
  }

  window.CREDI_CONTRATO = { texto: textoContrato, pdf: pdf, descargar: descargar };
})();
