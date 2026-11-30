// ===== Documentos emitidos: copia sin datos personales y vista del documento en pantalla =====
// Lo usan el perfil del negocio (Documentos → Documentos emitidos) y la página pública «Verificar documentos».
// Los datos personales se REEMPLAZAN antes de guardar la copia pública (no se esconden con CSS): el navegador de quien
// verifica nunca recibe nombres, RUT, teléfonos, correos ni direcciones de personas. En pantalla se ven como una franja difuminada.
(function () {
  // Etiquetas (bloque de datos) y columnas (tabla) que contienen datos de personas
  var ET_PERSONAL = /cliente|^rut(?! del negocio)|rut del cliente|firmante|tel[eé]fono(?! del negocio)|correo|direcci[oó]n(?! del negocio)|cajero|asistente|responsable|nombre|representante|administrador|apellido|nacimiento/i;
  var COL_PERSONAL = /cliente|^rut|tel[eé]fono|correo|direcci|cajero|asistente|responsable|nombre|^id$|id cliente|firmante|apellido/i;
  var GRAF_PERSONAL = /cliente|cajero|deudor/i;
  function oculto(v) { return { oculto: Math.max(4, Math.min(18, String(v == null ? "" : v).length)) }; }
  function esOculto(v) { return v && typeof v === "object" && v.oculto; }

  // d = { titulo, tipo, negocio: { nombre, rut, direccion, comuna }, info: [[et, val]], columnas, filas, totales, kpis, graficos, pie }
  function redactar(d) {
    var p = JSON.parse(JSON.stringify(d));
    p.info = (p.info || []).map(function (x) { return [x[0], ET_PERSONAL.test(x[0]) && !/^Todos/.test(String(x[1])) ? oculto(x[1]) : x[1]]; });
    var cols = (p.columnas || []).map(function (c) { return COL_PERSONAL.test(c); });
    p.filas = (p.filas || []).map(function (f) { return f.map(function (v, k) { return cols[k] && v !== "" && v != null ? oculto(v) : v; }); });
    p.graficos = (p.graficos || []).map(function (g) {
      if (!GRAF_PERSONAL.test(g.titulo || "")) return g;
      g.datos = g.datos.map(function (x) { return [oculto(x[0]), x[1]]; }); return g;
    });
    if (p.pie) p.pie.responsable = oculto(p.pie.responsable);
    // (auditoría, punto 44) Tampoco en el título ni en ningún texto suelto: el título pasa a ser el nombre del tipo de
    // documento y se borran RUT, correos y teléfonos que hayan quedado escritos en cualquier parte
    p.titulo = formatoDe(p.tipo).rotulo;
    p = limpiarTextos(p);
    p.publico = true;
    return p;
  }
  var RX_RUT = /\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g, RX_CORREO = /[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/gi, RX_TEL = /(\+?56\s?)?(9\s?)?\d{4}\s?\d{4}\b/g;
  function limpiarTextos(x) {
    if (typeof x === "string") return x.replace(RX_CORREO, "█████").replace(RX_RUT, "█████").replace(RX_TEL, function (m) { return m.replace(/\d/g, "").length < m.length - 7 ? "█████" : m; });
    if (Array.isArray(x)) return x.map(limpiarTextos);
    if (x && typeof x === "object") { var o = {}; Object.keys(x).forEach(function (k) { o[k] = limpiarTextos(x[k]); }); return o; }
    return x;
  }
  // (auditoría, punto 44) Resultado de la verificación pública: un documento privado (ventas, cierres, inventario, deudas,
  // clientes…) solo confirma que es auténtico, quién lo emitió, cuándo y su folio; su contenido no se guarda ni se muestra.
  // Un documento público (por ejemplo la reputación que el cliente decidió compartir) muestra su contenido sin datos personales.
  function vista(x, o) {
    if (x && x.privado) {
      var f = new Date(x.emitidoEn);
      return '<div class="vd-sello"><span class="vd-sello-ico" aria-hidden="true">✓</span><div><b>Documento auténtico</b>' +
        '<p>Emitido por <strong>' + esc(x.negocio || "") + '</strong> el ' + esc(f.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })) + ', folio <b>' + esc(x.folio) + '</b>.</p>' +
        '<p>Su contenido es privado: solo lo ve el negocio que lo emitió.</p>' +
        '<small>Huella SHA-256: <code title="' + esc(x.huella) + '">' + esc(String(x.huella || "").slice(0, 16)) + '…</code></small></div></div>';
    }
    return sello(x) + render(x.datos, o);
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function val(v) { return esOculto(v) ? '<span class="vd-oculto" title="Dato personal oculto" aria-label="Dato personal oculto">' + new Array(v.oculto + 1).join("█") + '</span>' : esc(v); }
  function num(v) { return typeof v === "number" ? v : Number(String(v == null ? "" : v).replace(/[^\d-]/g, "")) || 0; }
  function pesos(n) { return "$" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function fmt(v, g) { return g && g.pesos ? pesos(v) : String(Math.round(v * 10) / 10).replace(".", ","); }
  var ACENTOS = ["#0064FF", "#7C3AED", "#DB2777", "#0EA5E9", "#14B8A6", "#F59E0B"];
  function grafico(g) {
    var datos = (g.datos || []).slice(0, 8), max = Math.max.apply(null, datos.map(function (d) { return Math.abs(num(d[1])); }).concat([1]));
    var h = '<div class="vd-graf"><b>' + esc(g.titulo) + '</b>' + (g.sub ? '<small>' + esc(g.sub) + '</small>' : '');
    if (g.tipo === "proporcion") {
      var tot = datos.reduce(function (s, d) { return s + Math.max(0, num(d[1])); }, 0) || 1;
      h += '<div class="vd-prop">' + datos.map(function (d, k) { return '<i style="width:' + (Math.max(0, num(d[1])) / tot * 100).toFixed(2) + '%;background:' + ACENTOS[k % 6] + '"></i>'; }).join("") + '</div>' +
        '<ul class="vd-ley">' + datos.map(function (d, k) { return '<li><i style="background:' + ACENTOS[k % 6] + '"></i><span>' + val(d[0]) + '</span><b>' + fmt(num(d[1]), g) + ' · ' + Math.round(Math.max(0, num(d[1])) / tot * 100) + '%</b></li>'; }).join("") + '</ul>';
    } else {
      h += '<ul class="vd-barras">' + datos.map(function (d, k) {
        var c = g.color != null ? ACENTOS[g.color] : ACENTOS[k % 6];
        return '<li><span>' + val(d[0]) + '</span><div><i style="width:' + Math.max(3, num(d[1]) / max * 100).toFixed(1) + '%;background:' + c + '"></i></div><b>' + fmt(num(d[1]), g) + '</b></li>';
      }).join("") + '</ul>';
    }
    return h + '</div>';
  }
  // (19-nov-2026) Formato enfocado por tipo de documento: el encabezado y el pie son siempre iguales
  // (logo y datos del negocio, marca CREDIBARRIO, folio, área, responsable y fecha) y lo demás cambia.
  var FORMATOS = {
    ventas:      { rotulo: "Informe de ventas", color: "#0E9F6E", cierre: "Informe de ventas emitido por el negocio. Los montos incluyen IVA salvo que la columna diga lo contrario." },
    libro:       { rotulo: "Libro diario · registro contable", color: "#0064FF", cierre: "Registro llevado en orden cronológico, día por día, mediante asientos de partida doble, conforme a los artículos 25 a 28 del Código de Comercio." },
    abonos:      { rotulo: "Informe de pagos y abonos", color: "#0E9F6E", cierre: "Comprobante de los pagos y abonos recibidos en el periodo." },
    deudas:      { rotulo: "Estado de deuda", color: "#D42518", cierre: "Estado de deuda a la fecha de emisión." },
    informe:     { rotulo: "Informe de cobranza", color: "#D97706", cierre: "Detalle de la deuda del cliente, cuota por cuota. Sin intereses ni recargos." },
    clientes:    { rotulo: "Informe de clientes", color: "#7C3AED", cierre: "Contiene datos personales: consérvalo con el cuidado que exige la ley 19.628." },
    inventario:  { rotulo: "Informe de inventario", color: "#0891B2", cierre: "Existencias a la fecha de emisión. Salen por orden de vencimiento y de llegada (FIFO)." },
    recepciones: { rotulo: "Recepción de mercadería", color: "#0891B2", cierre: "Comprobante de la mercadería recibida y revisada por el negocio." },
    proveedores: { rotulo: "Propuesta a proveedor", color: "#0064FF", cierre: "Propuesta comercial sin valor de orden de compra hasta su aceptación por escrito." },
    contrato:    { rotulo: "Contrato", color: "#0B2A3C", cierre: "Las partes declaran haber leído y aceptado este documento." },
    indicador:   { rotulo: "Reporte de indicadores", color: "#7C3AED", cierre: "Reporte calculado con los datos registrados en el sistema a la fecha de emisión." }
  };
  function formatoDe(tipo) { return FORMATOS[tipo] || { rotulo: "Documento", color: "", cierre: "" }; }
  // Documento en pantalla: encabezado, datos, indicadores, gráficos, tabla, totales y pie (como el PDF)
  function render(d, o) {
    o = o || {};
    var n = d.negocio || {}, max = o.maxFilas || 200, filas = d.filas || [];
    var fd = formatoDe(d.tipo);
    var esNum = (d.columnas || []).map(function (c, k) { return filas.length && filas.every(function (f) { return esOculto(f[k]) || typeof f[k] === "number" || /^\$?-?[\d.]+$/.test(String(f[k]).trim()); }); });
    return '<article class="vd-doc vd-tipo-' + esc(d.tipo || "otro") + '"' + (fd.color ? ' style="--vd-acento:' + esc(fd.color) + '"' : '') + '>' +
      '<header class="vd-cab"><div><b>' + esc(n.nombre || "") + '</b><small>' + esc([n.direccion, n.comuna].filter(Boolean).join(", ")) + '</small></div><span class="vd-marca" aria-label="CREDIBARRIO"></span></header>' +
      '<p class="vd-eyebrow">' + esc(fd.rotulo) + '</p><h2 class="vd-titulo">' + esc(d.titulo) + '</h2>' +
      ((d.info || []).length ? '<dl class="vd-info">' + d.info.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + val(x[1]) + '</dd></div>'; }).join("") + '</dl>' : '') +
      ((d.kpis || []).length ? '<p class="vd-eyebrow">Indicadores</p><div class="vd-kpis">' + d.kpis.map(function (k, i) { return '<div class="vd-kpi" style="--k:' + ACENTOS[i % 6] + '"><span>' + esc(k[0]) + '</span><b>' + esc(k[1]) + '</b>' + (k[2] ? '<small>' + esc(k[2]) + '</small>' : '') + '</div>'; }).join("") + '</div>' : '') +
      ((d.graficos || []).length ? '<div class="vd-grafs">' + d.graficos.map(grafico).join("") + '</div>' : '') +
      '<div class="vd-tabla-wrap"><table class="vd-tabla"><thead><tr>' + (d.columnas || []).map(function (c, k) { return '<th' + (esNum[k] ? ' class="num"' : '') + '>' + esc(c) + '</th>'; }).join("") + '</tr></thead><tbody>' +
        filas.slice(0, max).map(function (f) { return '<tr>' + f.map(function (v, k) { return '<td' + (esNum[k] ? ' class="num"' : '') + '>' + val(v) + '</td>'; }).join("") + '</tr>'; }).join("") +
        (filas.length > max ? '<tr><td colspan="' + d.columnas.length + '" class="vd-mas">… y ' + (filas.length - max) + ' filas más (están completas en el archivo descargado)</td></tr>' : '') +
      '</tbody></table></div>' +
      ((d.totales || []).length ? '<dl class="vd-totales">' + d.totales.map(function (t) { return '<div><dt>' + esc(t[0]) + '</dt><dd>' + esc(t[1]) + '</dd></div>'; }).join("") + '</dl>' : '') +
      (fd.cierre ? '<p class="vd-cierre"><b>Condiciones de este documento</b><span>' + esc(fd.cierre) + '</span></p>' : '') +
      (d.pie ? '<footer class="vd-pie">' + [["N.º de documento", d.pie.folio], ["Área", d.pie.area], ["Responsable", d.pie.responsable], ["Fecha", d.pie.fecha]].map(function (x) { return '<div><span>' + x[0] + '</span><b>' + val(x[1]) + '</b></div>'; }).join("") + '</footer>' : '') +
      '</article>';
  }
  // Sello de verificación: emisor, fecha, formato y huella
  function sello(x) {
    var f = new Date(x.emitidoEn);
    return '<div class="vd-sello"><span class="vd-sello-ico" aria-hidden="true">✓</span><div><b>Documento auténtico</b>' +
      '<p>Emitido por <strong>' + esc(x.negocio || (x.datos && x.datos.negocio && x.datos.negocio.nombre) || "") + '</strong> con CREDIBARRIO el ' +
      esc(f.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" }) + " a las " + f.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false })) + ' h · ' + esc(x.formato || "") + '</p>' +
      '<small>N.º <b>' + esc(x.folio) + '</b> · Huella SHA-256: <code title="' + esc(x.huella) + '">' + esc(String(x.huella || "").slice(0, 16)) + '…</code></small></div></div>';
  }
  window.CREDI_DOC = { redactar: redactar, render: render, sello: sello, vista: vista };
})();
