// ===== Páginas de información: Ayuda, Instructivo, Cursos y financiamiento, Términos y Privacidad =====
// Son las mismas desde el header del perfil y desde el pie de página (data-pagina="ayuda", etc.).
// navegacion.js llama a CREDI_PAGINA(nombre) cada vez que se abre una de estas páginas.
(function () {
  var caja = document.getElementById("vista-contenido");
  if (!caja) return;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  var TELEFONO = "+56989898989";
  // Íconos de línea (mismo trazo que el menú del perfil): reemplazan a los emojis en temas, tarjetas y avisos
  var ICO = {
    inicio: '<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2 5.2-5.2 2 2-5.2z"/>',
    clientes: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18.5 14.6a6.5 6.5 0 0 1 3 5.4"/>',
    ventas: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    tarjeta: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    candado: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    chat: '<path d="M4 5h16v11.5H10.5L6 20v-3.5H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    lista: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    soporte: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    escudo: '<path d="M12 3l7.5 3v5.5c0 4.6-3 8-7.5 9.5-4.5-1.500-7.500-4.900-7.500-9.500V6z"/><path d="M8.8 12.200l2.300 2.300 4.200-4.600"/>',
    llave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2"/>',
    familia: '<circle cx="8" cy="7.5" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M2.5 19.500a5.500 5.500 0 0 1 11 0M14.500 19.500a4 4 0 0 1 7-2.600"/>',
    enlace: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
    negocio: '<path d="M3 10l1.6-5h14.800L21 10"/><path d="M3 10h18v1.500a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13.500V20h14v-6.500"/><path d="M10 20v-4h4v4"/>',
    persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'
  };
  function ico(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICO[n] || ICO.lista) + '</svg>'; }

  // ---------------------------------------------------------------- AYUDA
  // Cada tema: rol (negocio | cliente | todos), categoría, pregunta y respuesta
  var AYUDA = [
    { cat: "Primeros pasos", ico: "🚀", rol: "todos", items: [
      ["¿Qué es Logabilim?", "Una plataforma para que los negocios de barrio lleven el registro de sus clientes, ventas, inventario y fiado (Crédito F), y para que cada cliente vea en su perfil cuánto debe, su cupo y sus pagos."],
      ["¿Cómo registro mi negocio?", "En el inicio toca «Registrar», completa los datos del negocio y del administrador del negocio, y crea tu clave. Al terminar recibirás tu ID de negocio (7 números, de uso interno), que es el que usan tus clientes para vincularse."],
      ["¿Cómo me registro como cliente?", "Pídele a tu negocio su RUT (es obligatorio). En «Registrar» → Cliente escribe ese RUT y tu RUT. Si el negocio ya te había registrado, tus datos se completan solos; si no, los escribes tú y quedas como su cliente."],
      ["¿Con qué ingreso?", "Negocio: tu RUT (el del administrador o, si eres trabajador, el tuyo) y tu clave de 7 números. Cliente: tu RUT y tu clave de 7 números. El ID del negocio es interno y no sirve para ingresar. La sesión dura hasta que la cierres o pasen 3 días sin entrar."]
    ] },
    { cat: "Clientes y fiado", ico: "👥", rol: "negocio", items: [
      ["¿Cómo registro a un cliente?", "En el menú «Registrar cliente» completa sus datos, elige el cupo inicial y haz que firme el contrato en dos pasos (1. su RUT y 2. su firma digital en pantalla). El cupo firmado queda como base del contrato."],
      ["¿Qué significan los estados de un cliente?", "Recién agregado, Actualizado, Activo, Inactivo (no puede comprar fiado) y Archivado (sale de las listas activas y no puede comprar, pero sus ventas siguen en los informes; se puede restaurar durante 15 días). Se cambian desde el botón ⚙ de cada cliente."],
      ["¿Cómo aumento el cupo de un cliente?", "En «Cupos de compra» toca «Solicitar aumento», elige +$20.000, +$50.000, +$100.000, +$200.000, +$500.000 (máximo) u otra cantidad. El aumento queda en «Autorizaciones» y se aplica solo cuando lo firman el cliente y el negocio."],
      ["¿Puedo bajar o cambiar libremente el cupo?", "No. La base es la firmada en el contrato de registro y solo se suman aumentos autorizados por ambas partes."],
      ["¿Qué son las Condiciones de pago diferido?", "Montos de cupo sugeridos, cuotas y periodos permitidos, días de gracia y nota para el acuerdo. El fiado es siempre sin intereses ni recargos. Se aplican a los nuevos registros y ventas."]
    ] },
    { cat: "Ventas, inventario y pagos", ico: "🧾", rol: "negocio", items: [
      ["¿Cómo registro una venta?", "En «Registrar ventas» elige al cliente, agrega productos desde tu inventario, el medio de pago y, si es Crédito F, la cantidad de cuotas y el periodo."],
      ["¿Cómo registro un abono?", "En «Abonos y pagos» elige al cliente, el monto y el medio. La deuda baja, se libera cupo, se marcan las cuotas pagadas y el cliente recibe un aviso."],
      ["¿Cómo cobro a quien está atrasado?", "En «Deudas y cobros» usa el botón «Filtro» para ver atrasados o morosos y toca «Recordar»: el cliente recibe un aviso con lo que debe."],
      ["¿Cómo descargo reportes?", "En «Reportes» toca «Descargar reporte»: elige ventas, abonos, resumen por cliente o deudas, el periodo o un rango de fechas, un cliente o todos, y el formato CSV o PDF."],
      ["¿Cómo personalizo el tablero del Resumen?", "Toca «Personalizar tablero», mantén presionada una casilla y muévela donde quieras. Con sus botones cambias ancho, alto, tipo de gráfico u ocultarla. En «Otros indicadores» sumas más, como las Recomendaciones."]
    ] },
    { cat: "Mi deuda y mis pagos", ico: "💳", rol: "cliente", items: [
      ["¿Dónde veo cuánto debo?", "En «Mi estado de deuda» ves tu deuda en cada negocio, y en «Resumen» la próxima cuota y su fecha."],
      ["¿Dónde veo mi cupo?", "En «Mi cupo» ves el cupo de cada negocio, lo usado y lo disponible."],
      ["Un negocio me ofreció un aumento de cupo, ¿qué hago?", "Entra a «Autorizaciones», revisa el documento y fírmalo con tu RUT y tu firma digital en pantalla (ambos pasos son obligatorios). También puedes rechazarlo. El aumento se aplica solo cuando firman ambas partes."],
      ["No reconozco una compra o un cobro", "Habla primero con el negocio. Si no se resuelve, usa Soporte → Emergencias → «Ventas, pagos o movimientos que no reconozco»."]
    ] },
    { cat: "Cuenta y seguridad", ico: "🔒", rol: "todos", items: [
      ["¿Cómo cambio mis datos?", "En «Mi cuenta» (y «Mi negocio» para los datos del negocio). Los cambios se pueden hacer una vez cada 7 días. El ID, el RUT y el nombre del negocio no se pueden modificar."],
      ["Olvidé mi clave", "Usa «¿Olvidaste tu clave?» en la pantalla de ingreso o escribe a Soporte."],
      ["¿Qué pasa si desactivo o elimino mi cuenta?", "Desactivada queda en solo lectura hasta que la actives con tu clave. Eliminada deja de funcionar de inmediato y se borra por completo a los 15 días."],
      ["Creo que alguien entró a mi cuenta", "Cambia tu clave y abre Soporte → Emergencias → «Cuenta hackeada o acceso no autorizado». El equipo lo atiende con prioridad."]
    ] },
    { cat: "Soporte, chat y notificaciones", ico: "💬", rol: "todos", items: [
      ["¿Cómo hablo con una persona?", "Con sesión iniciada, botón «Soporte» del perfil → «Hablar con soporte». Verás «Conectando con soporte…» hasta que un ejecutivo tome tu chat. También puedes llamar al " + TELEFONO + "."],

      ["¿Cómo funcionan las notificaciones?", "El número rojo indica avisos sin leer. Toca cada aviso para marcarlo como leído: el contador baja de a uno."],
      ["¿Puedo silenciar los sonidos?", "Sí: en el menú Soporte toca el altavoz. Tachado significa silenciado."]
    ] }
  ];
  var filtroAyuda = { rol: "todos", q: "", cat: "" };
  // Ícono de cada tema de ayuda, en el mismo orden que AYUDA
  var ICO_AYUDA = ["inicio", "clientes", "ventas", "tarjeta", "candado", "chat"];
  function anclaAyuda(g, it) { return "ayuda-" + AYUDA.indexOf(g) + "-" + g.items.indexOf(it); }
  function paginaAyuda() {
    var roles = { todos: "Todo", negocio: "Negocios", cliente: "Clientes" };
    // Tres columnas: temas a la izquierda, preguntas al centro y contacto a la derecha
    return '<div class="pg-intro"><p>Respuestas claras sobre tu cuenta, las ventas, el fiado y los pagos. Busca por palabra o elige un tema.</p></div>' +
      '<div class="pg-bento pg-ayuda">' +
        '<aside class="pg-col-izq"><section class="pg-card pg-panel"><header class="pg-card-cab"><span class="pg-ico">' + ico("lista") + '</span><h2>Temas</h2></header>' +
          '<nav class="pg-temas" id="pg-ay-temas" aria-label="Temas de ayuda"></nav></section></aside>' +
        '<div class="pg-col-main"><div class="pg-barra"><div class="pg-buscar"><input type="search" id="pg-ay-q" placeholder="Buscar en la ayuda…" aria-label="Buscar en la ayuda"></div>' +
          '<div class="pg-chips" id="pg-ay-rol" role="group" aria-label="Mostrar ayuda para">' + Object.keys(roles).map(function (k) {
            return '<button type="button" data-rol="' + k + '" aria-pressed="' + (k === filtroAyuda.rol) + '">' + roles[k] + '</button>';
          }).join("") + '</div></div>' +
          '<div class="pg-ay-lista" id="pg-ay-grid"></div></div>' +
        '<aside class="pg-col-der"><section class="pg-card pg-oscura pg-contacto"><span class="pg-ico">' + ico("soporte") + '</span><h2>¿No encontraste lo que buscabas?</h2>' +
            '<p>Escríbenos desde el botón «Soporte» o llámanos al <b>' + TELEFONO + '</b>.</p>' +
            '<button type="button" class="rc-btn" data-abrir-soporte>Hablar con soporte</button></section>' +
          '<section class="pg-card pg-panel"><header class="pg-card-cab"><span class="pg-ico">' + ico("enlace") + '</span><h2>Más información</h2></header><nav class="pg-enlaces" aria-label="Más información">' +
            '<a href="#instructivo" data-pagina="instructivo">Cómo funciona</a><a href="#cursos" data-pagina="cursos">Cursos y financiamiento</a>' +
            '<a href="#terminos" data-pagina="terminos">Términos y condiciones</a><a href="#privacidad" data-pagina="privacidad">Política de privacidad</a></nav></section></aside>' +
      '</div>';
  }
  function pintarAyuda() {
    var q = norm(filtroAyuda.q), grid = document.getElementById("pg-ay-grid"), temas = document.getElementById("pg-ay-temas"), total = 0;
    var visibles = AYUDA.filter(function (g) { return filtroAyuda.rol === "todos" || g.rol === "todos" || g.rol === filtroAyuda.rol; });
    if (filtroAyuda.cat !== "" && visibles.indexOf(AYUDA[+filtroAyuda.cat]) < 0) filtroAyuda.cat = "";
    function coinciden(g) { return g.items.filter(function (it) { return !q || norm(it[0] + " " + it[1] + " " + g.cat).indexOf(q) >= 0; }); }
    var todas = visibles.reduce(function (n, g) { return n + coinciden(g).length; }, 0);
    // Lista de temas con la cantidad de respuestas de cada uno
    temas.innerHTML = '<button type="button" data-cat="" aria-pressed="' + (filtroAyuda.cat === "") + '"><span class="pg-ico">' + ico("lista") + '</span><span>Todos los temas</span><b>' + todas + '</b></button>' +
      visibles.map(function (g) {
        var i = AYUDA.indexOf(g);
        return '<button type="button" data-cat="' + i + '" aria-pressed="' + (String(filtroAyuda.cat) === String(i)) + '"><span class="pg-ico">' + ico(ICO_AYUDA[i]) + '</span><span>' + esc(g.cat) + '</span><b>' + coinciden(g).length + '</b></button>';
      }).join("");
    grid.innerHTML = visibles.filter(function (g) { return filtroAyuda.cat === "" || AYUDA.indexOf(g) === +filtroAyuda.cat; }).map(function (g) {
      var items = coinciden(g);
      total += items.length;
      if (!items.length) return "";
      return '<section class="pg-card pg-panel"><header class="pg-card-cab"><span class="pg-ico">' + ico(ICO_AYUDA[AYUDA.indexOf(g)]) + '</span><h2>' + esc(g.cat) + '</h2>' +
        '<span class="pg-cuenta">' + items.length + (items.length === 1 ? ' respuesta' : ' respuestas') + '</span></header>' + items.map(function (it) {
        return '<details id="' + anclaAyuda(g, it) + '"' + (q ? " open" : "") + '><summary>' + esc(it[0]) + '</summary><p>' + esc(it[1]) + '</p></details>';
      }).join("") + '</section>';
    }).join("") || "";
    if (!total) grid.innerHTML = '<p class="pg-vacio">No encontramos ayuda para «' + esc(filtroAyuda.q) + '». Prueba con otra palabra o escríbele a Soporte.</p>';
  }
  function iniciarAyuda() {
    document.getElementById("pg-ay-q").addEventListener("input", function () { filtroAyuda.q = this.value; pintarAyuda(); });
    document.getElementById("pg-ay-rol").addEventListener("click", function (e) {
      var b = e.target.closest("[data-rol]");
      if (!b) return;
      filtroAyuda.rol = b.getAttribute("data-rol");
      this.querySelectorAll("[data-rol]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      pintarAyuda();
    });
    document.getElementById("pg-ay-temas").addEventListener("click", function (e) {
      var b = e.target.closest("[data-cat]");
      if (!b) return;
      filtroAyuda.cat = b.getAttribute("data-cat");
      pintarAyuda();
    });
    var sop = caja.querySelector("[data-abrir-soporte]");
    if (sop) sop.addEventListener("click", function () { if (window.CREDI_CENTRO_SOPORTE) window.CREDI_CENTRO_SOPORTE(); });
    pintarAyuda();
  }

  // ---------------------------------------------------------------- INSTRUCTIVO
  function paginaInstructivo() {
    return '<div class="pg-grid dos">' +
      '<section class="pg-card pg-panel"><header class="pg-card-cab"><span class="pg-ico">' + ico("negocio") + '</span><h2>Si eres un negocio</h2><span class="pg-cuenta">9 pasos</span></header><ol class="pg-pasos">' +
        '<li><b>Registra tu negocio</b> desde «Registrar» y guarda tu ID (7 números). Para ingresar usarás tu RUT y tu clave de 7 números.</li>' +
        '<li><b>Completa Mi negocio</b>: foto o logo, rubro, horario, dirección y contacto.</li>' +
        '<li><b>Define tus Condiciones de pago diferido</b>: montos de cupo, cuotas, periodos y días de gracia.</li>' +
        '<li><b>Carga tu Inventario</b> con SKU, valor y stock.</li>' +
        '<li><b>Registra a tus clientes</b> y haz que firmen el contrato.</li>' +
        '<li><b>Registra ventas</b> (contado o Crédito F) y <b>abonos</b> a medida que pagan.</li>' +
        '<li><b>Revisa Deudas y cobros</b> y envía recordatorios a los atrasados.</li>' +
        '<li><b>Para subir un cupo</b>, solicita un aumento y fírmalo en Autorizaciones.</li>' +
        '<li><b>Mira el Resumen y los Reportes</b> para decidir con datos.</li></ol></section>' +
      '<section class="pg-card pg-panel"><header class="pg-card-cab"><span class="pg-ico">' + ico("persona") + '</span><h2>Si eres cliente</h2><span class="pg-cuenta">6 pasos</span></header><ol class="pg-pasos">' +
        '<li>Pide al negocio <b>su RUT</b> (no hace falta que te registre antes).</li>' +
        '<li>En «Registrar» → Cliente escribe <b>el RUT del negocio y tu RUT</b>, y crea tu clave.</li>' +
        '<li>En tu perfil revisa <b>Resumen, Mi estado de deuda, Mi cupo y Mis pagos</b>.</li>' +
        '<li>Si te ofrecen un aumento, <b>fírmalo en Autorizaciones</b>.</li>' +
        '<li>Activa las <b>notificaciones</b> para enterarte de compras, pagos y vencimientos.</li>' +
        '<li>¿Dudas? Usa el botón <b>Soporte</b> o revisa la <b>Ayuda</b>.</li></ol></section></div>';
  }

  // ---------------------------------------------------------------- CURSOS Y FINANCIAMIENTO
  // Programas públicos de Chile. Los cupos, montos y fechas cambian con cada convocatoria: siempre se remite al sitio oficial.
  var CURSOS = [
    { area: "Finanzas", t: "Educación financiera para emprendedores y personas", ent: "CMF Educa (Comisión para el Mercado Financiero)", d: "Material y cursos sobre presupuesto, crédito, endeudamiento, ahorro y derechos como cliente financiero.", mod: "En línea", costo: "Gratuito", url: "https://www.cmfchile.cl/educa" },
    { area: "Finanzas", t: "Finanzas para tu negocio: costos, precios y flujo de caja", ent: "Sercotec", d: "Cursos cortos para calcular costos, fijar precios, ordenar la caja y separar las finanzas personales de las del negocio.", mod: "En línea", costo: "Gratuito", url: "https://www.sercotec.cl" },
    { area: "Finanzas", t: "Consumo responsable y crédito", ent: "SERNAC", d: "Guías y charlas sobre derechos del consumidor, cobranza, créditos de consumo y cómo reclamar.", mod: "En línea", costo: "Gratuito", url: "https://www.sernac.cl" },
    { area: "Contabilidad y tributación", t: "Tributación para emprendedores y Mipymes", ent: "SII (Servicio de Impuestos Internos)", d: "Guías, videos y simuladores: inicio de actividades, boleta y factura electrónica, IVA (F29), Operación Renta (F22) y regímenes Pro Pyme.", mod: "En línea", costo: "Gratuito", url: "https://www.sii.cl" },
    { area: "Contabilidad y tributación", t: "Contabilidad básica y formalización", ent: "Sercotec", d: "Pasos para formalizar el negocio, llevar registros simples y cumplir obligaciones tributarias y municipales.", mod: "En línea / presencial", costo: "Gratuito", url: "https://www.sercotec.cl" },
    { area: "Computación", t: "Alfabetización digital y computación básica", ent: "BiblioRedes (Servicio Nacional del Patrimonio Cultural)", d: "Cursos de computación, internet, ofimática y trámites en línea, en bibliotecas públicas y en línea.", mod: "En línea / bibliotecas", costo: "Gratuito", url: "https://www.biblioredes.gob.cl" },
    { area: "Computación", t: "Capacitación en oficios y herramientas digitales", ent: "SENCE", d: "Becas y cursos en ofimática, herramientas digitales y oficios, para personas y trabajadores (según convocatoria).", mod: "En línea / presencial", costo: "Gratuito o con franquicia", url: "https://sence.gob.cl" },
    { area: "Inteligencia artificial y datos", t: "Programación, datos e inteligencia artificial", ent: "Talento Digital para Chile (alianza público-privada con SENCE)", d: "Bootcamps y cursos intensivos de desarrollo web, análisis de datos e IA aplicada, según convocatoria.", mod: "En línea", costo: "Gratuito con postulación", url: "https://talentodigitalparachile.cl" },
    { area: "Inteligencia artificial y datos", t: "Digitalización de pymes: ventas en línea e IA", ent: "Sercotec / Corfo", d: "Programas para digitalizar el negocio: redes sociales, comercio electrónico, medios de pago y uso práctico de herramientas de IA.", mod: "En línea", costo: "Gratuito o subsidiado", url: "https://www.corfo.cl" },
    { area: "Gestión y ventas", t: "Marketing digital y atención al cliente", ent: "Sercotec", d: "Cómo vender más con redes sociales, fidelizar clientes y mejorar la vitrina y la atención de tu local.", mod: "En línea", costo: "Gratuito", url: "https://www.sercotec.cl" },
    { area: "Emprendimiento", t: "Formación para emprender (Yo Emprendo)", ent: "FOSIS", d: "Talleres de plan de negocio y gestión que acompañan el financiamiento de FOSIS para personas en situación de vulnerabilidad.", mod: "Presencial / mixto", costo: "Gratuito", url: "https://www.fosis.gob.cl" },
    { area: "Emprendimiento", t: "Mujeres emprendedoras", ent: "SernamEG / BancoEstado", d: "Programas de formación, redes y mentoría para mujeres que emprenden o quieren hacer crecer su negocio.", mod: "En línea / presencial", costo: "Gratuito", url: "https://www.sernameg.gob.cl" }
  ];
  var FINANCIAMIENTO = [
    { para: "personas", tipo: "Subsidio", t: "Capital Semilla Emprende", ent: "Sercotec", d: "Subsidio no reembolsable para poner en marcha un negocio nuevo, con acompañamiento técnico.", req: "Personas mayores de 18 años sin inicio de actividades en primera categoría (revisar bases).", url: "https://www.sercotec.cl" },
    { para: "personas", tipo: "Subsidio", t: "Capital Abeja Emprende", ent: "Sercotec", d: "Igual que Capital Semilla, exclusivo para mujeres emprendedoras.", req: "Mujeres mayores de 18 años con una idea de negocio (revisar bases).", url: "https://www.sercotec.cl" },
    { para: "personas", tipo: "Subsidio", t: "Yo Emprendo Semilla / Yo Emprendo", ent: "FOSIS", d: "Financiamiento y capacitación para iniciar o fortalecer un emprendimiento.", req: "Personas del Registro Social de Hogares en los tramos que indique la convocatoria.", url: "https://www.fosis.gob.cl" },
    { para: "personas", tipo: "Crédito", t: "Microcréditos y Crece Mujer Emprendedora", ent: "BancoEstado", d: "Créditos para capital de trabajo o compra de equipos, y programa de apoyo a mujeres emprendedoras.", req: "Evaluación crediticia del banco.", url: "https://www.bancoestado.cl" },
    { para: "empresas", tipo: "Subsidio", t: "Crece – Fondo de Desarrollo de Negocios", ent: "Sercotec", d: "Subsidio para micro y pequeñas empresas en funcionamiento que quieran crecer o mejorar su gestión.", req: "Empresas con inicio de actividades y ventas dentro de los rangos de la convocatoria.", url: "https://www.sercotec.cl" },
    { para: "empresas", tipo: "Subsidio", t: "Almacenes de Chile", ent: "Sercotec", d: "Programa para almacenes de barrio: asesoría, mejora del local, gestión y subsidio para inversiones.", req: "Almacenes y minimarkets de barrio con inicio de actividades (revisar bases).", url: "https://www.sercotec.cl" },
    { para: "empresas", tipo: "Subsidio", t: "Ferias Libres, Juntos y Fortalecimiento Gremial", ent: "Sercotec", d: "Fondos para ferias libres, proyectos asociativos de empresas y fortalecimiento de gremios.", req: "Organizaciones o grupos de empresas según cada programa.", url: "https://www.sercotec.cl" },
    { para: "empresas", tipo: "Subsidio", t: "Semilla Inicia / Semilla Expande", ent: "Corfo", d: "Cofinanciamiento para emprendimientos innovadores con potencial de crecimiento.", req: "Emprendimientos innovadores; postulación según bases de cada llamado.", url: "https://www.corfo.cl" },
    { para: "empresas", tipo: "Garantía", t: "FOGAPE (Fondo de Garantía para Pequeños Empresarios)", ent: "Estado de Chile – administrado por BancoEstado", d: "Garantía estatal que respalda créditos de bancos e instituciones financieras a micro, pequeñas y medianas empresas.", req: "Se solicita a través del banco o institución financiera al pedir el crédito.", url: "https://www.fogape.cl" },
    { para: "empresas", tipo: "Crédito", t: "Créditos y garantías Corfo para Mipymes", ent: "Corfo", d: "Créditos y coberturas a través de intermediarios financieros para capital de trabajo e inversión.", req: "Postulación a través de los intermediarios financieros adheridos.", url: "https://www.corfo.cl" },
    { para: "ambos", tipo: "Crédito", t: "Créditos y programas para pequeños agricultores", ent: "INDAP", d: "Financiamiento, asesoría técnica e incentivos para la agricultura familiar campesina.", req: "Usuarios de INDAP según su reglamento.", url: "https://www.indap.gob.cl" },
    { para: "ambos", tipo: "Capacitación", t: "Franquicia tributaria y becas de capacitación", ent: "SENCE", d: "Las empresas pueden descontar de impuestos parte de lo que invierten en capacitar; las personas pueden postular a becas.", req: "Empresas contribuyentes de primera categoría / personas según cada beca.", url: "https://sence.gob.cl" }
  ];
  var vistaCursos = "cursos", areaCurso = "", paraFin = "", tipoFin = "";
  function paginaCursos() {
    return '<div class="pg-intro"><p>Capacitación gratuita o subsidiada y programas de financiamiento del Estado de Chile, reunidos en un solo lugar.</p>' +
      '<div class="pg-tabs" role="tablist"><button type="button" role="tab" data-tab="cursos" aria-selected="' + (vistaCursos === "cursos") + '">Cursos y capacitación</button>' +
      '<button type="button" role="tab" data-tab="fin" aria-selected="' + (vistaCursos === "fin") + '">Financiamiento estatal</button></div></div>' +
      '<div id="pg-cu-cuerpo"></div>' +
      '<p class="pg-nota">Los cupos, montos, requisitos y fechas cambian con cada convocatoria. Antes de postular, revisa siempre las bases en el sitio oficial de cada institución.</p>';
  }
  function pintarCursos() {
    var c = document.getElementById("pg-cu-cuerpo");
    if (vistaCursos === "cursos") {
      var areas = CURSOS.map(function (x) { return x.area; }).filter(function (a, i, l) { return l.indexOf(a) === i; });
      var lista = CURSOS.filter(function (x) { return !areaCurso || x.area === areaCurso; });
      c.innerHTML = '<div class="pg-chips" id="pg-cu-areas"><button type="button" data-area="" aria-pressed="' + !areaCurso + '">Todos los módulos</button>' + areas.map(function (a) {
        return '<button type="button" data-area="' + esc(a) + '" aria-pressed="' + (a === areaCurso) + '">' + esc(a) + '</button>';
      }).join("") + '</div>' +
        // Una sola grilla continua: todas las filas con la misma cantidad de tarjetas (cada una indica su módulo)
        '<div class="pg-grid">' + lista.map(function (x) {
          return '<article class="pg-card pg-curso" id="curso-' + CURSOS.indexOf(x) + '"><span class="pg-tag pg-modulo-tag">Módulo ' + (areas.indexOf(x.area) + 1) + ' · ' + esc(x.area) + '</span>' +
            '<span class="pg-ent">' + esc(x.ent) + '</span><h3>' + esc(x.t) + '</h3><p>' + esc(x.d) + '</p>' +
            '<div class="pg-meta"><span>' + esc(x.mod) + '</span><span>' + esc(x.costo) + '</span></div>' +
            '<a class="rc-sec pg-link" href="' + esc(x.url) + '" target="_blank" rel="noopener">Ir al sitio oficial ↗</a></article>';
        }).join("") + '</div>';
    } else {
      var tipos = ["Subsidio", "Crédito", "Garantía", "Capacitación"];
      var lf = FINANCIAMIENTO.filter(function (x) { return (!paraFin || x.para === paraFin || x.para === "ambos") && (!tipoFin || x.tipo === tipoFin); });
      var cuenta = function (p) { return FINANCIAMIENTO.filter(function (x) { return x.para === p || x.para === "ambos"; }).length; };
      c.innerHTML = '<div class="pg-kpis"><div><span>Programas</span><b>' + FINANCIAMIENTO.length + '</b></div><div><span>Para personas</span><b>' + cuenta("personas") + '</b></div>' +
        '<div><span>Para empresas y negocios</span><b>' + cuenta("empresas") + '</b></div><div><span>Subsidios (no se devuelven)</span><b>' + FINANCIAMIENTO.filter(function (x) { return x.tipo === "Subsidio"; }).length + '</b></div></div>' +
        '<div class="pg-chips" id="pg-fin-para"><button type="button" data-para="" aria-pressed="' + !paraFin + '">Todos</button><button type="button" data-para="personas" aria-pressed="' + (paraFin === "personas") + '">Personas</button>' +
        '<button type="button" data-para="empresas" aria-pressed="' + (paraFin === "empresas") + '">Empresas y negocios</button></div>' +
        '<div class="pg-chips" id="pg-fin-tipo"><button type="button" data-tipo="" aria-pressed="' + !tipoFin + '">Todo tipo</button>' + tipos.map(function (t) {
          return '<button type="button" data-tipo="' + t + '" aria-pressed="' + (t === tipoFin) + '">' + t + '</button>';
        }).join("") + '</div>' +
        '<div class="pg-grid">' + (lf.map(function (x) {
          return '<article class="pg-card pg-fin" id="fin-' + FINANCIAMIENTO.indexOf(x) + '"><div class="pg-fin-cab"><span class="pg-tag t-' + norm(x.tipo) + '">' + esc(x.tipo) + '</span><span class="pg-tag">' + (x.para === "ambos" ? "Personas y empresas" : x.para === "personas" ? "Personas" : "Empresas y negocios") + '</span></div>' +
            '<h3>' + esc(x.t) + '</h3><span class="pg-ent">' + esc(x.ent) + '</span><p>' + esc(x.d) + '</p><p class="pg-req"><b>Requisitos clave:</b> ' + esc(x.req) + '</p>' +
            '<a class="rc-sec pg-link" href="' + esc(x.url) + '" target="_blank" rel="noopener">Ver bases y postular ↗</a></article>';
        }).join("") || '<p class="pg-vacio">No hay programas con esos filtros.</p>') + '</div>';
    }
  }
  function iniciarCursos() {
    caja.addEventListener("click", function (e) {
      var t = e.target.closest("[data-tab]"), a = e.target.closest("[data-area]"), p = e.target.closest("[data-para]"), ti = e.target.closest("[data-tipo]");
      if (t) { vistaCursos = t.getAttribute("data-tab"); caja.querySelectorAll("[data-tab]").forEach(function (x) { x.setAttribute("aria-selected", String(x === t)); }); }
      else if (a) areaCurso = a.getAttribute("data-area");
      else if (p) paraFin = p.getAttribute("data-para");
      else if (ti) tipoFin = ti.getAttribute("data-tipo");
      else return;
      pintarCursos();
    });
    pintarCursos();
  }

  // ---------------------------------------------------------------- LEGAL (Chile)
  function acordeon(secciones, pref) {
    // Índice a la izquierda (lleva a cada sección) y el texto a la derecha
    return '<div class="pg-bento pg-legal-b"><aside class="pg-col-izq"><section class="pg-card pg-panel"><header class="pg-card-cab"><span class="pg-ico">' + ico("lista") + '</span><h2>Contenido</h2></header>' +
        '<nav class="pg-toc" aria-label="Contenido del documento">' + secciones.map(function (s, i) {
          return '<button type="button" data-toc="' + pref + '-' + i + '"><span>' + (i + 1) + '</span>' + esc(s[0]) + '</button>';
        }).join("") + '</nav></section></aside>' +
      '<div class="pg-col-main"><div class="pg-legal-acc"><button type="button" class="rc-sec" data-todo="abrir">Expandir todo</button><button type="button" class="rc-sec" data-todo="cerrar">Contraer todo</button></div>' +
      '<div class="pg-legal">' + secciones.map(function (s, i) {
        return '<details class="pg-sec" id="' + pref + '-' + i + '"' + (i === 0 ? " open" : "") + '><summary><span class="pg-num">' + (i + 1) + '</span>' + esc(s[0]) + '</summary><div class="pg-sec-cuerpo">' + s[1] + '</div></details>';
      }).join("") + '</div>' +
      '<p class="pg-nota">Última actualización: octubre de 2026. Este texto es informativo, resume la normativa chilena aplicable y no reemplaza la asesoría de un abogado.</p></div></div>';
  }
  var TERMINOS = [
    ["Aceptación de los términos", "<p>Al crear una cuenta o usar Logabilim aceptas estos términos y la Política de Privacidad. Si no estás de acuerdo, no uses la plataforma. Para usarla debes ser mayor de 18 años y tener capacidad legal para contratar.</p>"],
    ["Qué es Logabilim", "<p>Logabilim es una herramienta tecnológica para que los negocios registren clientes, ventas, inventario, pagos y compras fiadas, y para que los clientes consulten su información.</p><p><b>Logabilim no es un banco ni una institución financiera</b> y no otorga créditos. Los negocios tampoco: el fiado (registrado como Crédito F) es una compraventa de productos con pago diferido que cada negocio acuerda con sus clientes, bajo su propia responsabilidad.</p>"],
    ["Cuentas, claves y seguridad", "<ul><li>Eres responsable de mantener tu clave en secreto y de lo que se haga con tu cuenta.</li><li>Los datos de identificación (ID, RUT y nombre del negocio) no se pueden modificar; los demás datos, una vez cada 7 días.</li><li>Puedes desactivar tu cuenta (queda en solo lectura) o eliminarla (se borra en forma definitiva a los 15 días).</li><li>El acceso indebido a cuentas ajenas, la alteración de datos o el uso fraudulento pueden constituir delitos informáticos según la <b>Ley N° 21.459</b>.</li></ul>"],
    ["Fiado: compras con pago diferido entre negocio y cliente", "<p>El fiado no es un crédito ni un préstamo de dinero: es una <b>compraventa de productos con pago diferido</b> entre el negocio y su cliente. El cliente compra hoy y paga después, en las fechas y cuotas acordadas. Solo los bancos y las entidades autorizadas pueden otorgar créditos de dinero.</p><ul><li>La relación es entre el negocio y el cliente y se rige por el contrato de compras con pago diferido que firman al registrarse y por sus autorizaciones de aumento de cupo.</li><li>El cupo base es el firmado en el contrato; los aumentos requieren la firma de ambas partes.</li><li>El negocio no presta dinero: solo vende productos con pago posterior, <b>al mismo precio que al contado y sin intereses, comisiones ni recargos</b>.</li><li>El cupo es personal e intransferible, solo sirve para comprar en ese negocio y nunca se canjea por dinero.</li><li>El acuerdo se firma con firma electrónica simple (<b>Ley N° 19.799</b>), sin notario, y ambas partes pueden descargar su copia en PDF.</li><li>El negocio debe informar al cliente de forma clara el monto, las cuotas, las fechas de pago y cualquier recargo, según la <b>Ley N° 19.496</b> sobre Protección de los Derechos de los Consumidores.</li></ul>"],
    ["Derechos del consumidor", "<p>Los clientes de los negocios tienen los derechos de la <b>Ley N° 19.496</b> (Ley del Consumidor), reforzada por la <b>Ley N° 21.398 «Pro Consumidor»</b>, entre ellos:</p><ul><li>Recibir información veraz y oportuna sobre precios, condiciones y formas de pago, incluido el pago diferido.</li><li>No ser discriminado arbitrariamente.</li><li>Garantía legal: ante productos con fallas, elegir entre reparación, cambio o devolución del dinero dentro de los <b>6 meses</b> siguientes a la compra.</li><li>Reclamar ante el proveedor y, si no hay solución, ante el <b>SERNAC</b> o el Juzgado de Policía Local.</li></ul>"],
    ["Derecho a retracto", "<p>En compras a distancia o por medios electrónicos, la Ley del Consumidor (artículo 3 bis) contempla el derecho a retractarse dentro de <b>10 días</b> desde la recepción del producto o la contratación del servicio, en los casos y condiciones que la ley establece.</p><p>Las ventas presenciales en el local del negocio no tienen derecho a retracto salvo que el negocio lo ofrezca voluntariamente. La suscripción a Logabilim puede terminarse en cualquier momento eliminando la cuenta.</p>"],
    ["Cobranza", "<p>La cobranza extrajudicial debe respetar el <b>artículo 37 de la Ley N° 19.496</b>: no puede afectar la privacidad del hogar, la convivencia ni el trabajo del deudor, no puede comunicarse a terceros, debe hacerse en los días y horarios permitidos, y los gastos de cobranza solo pueden cobrarse después de 20 días de atraso y dentro de los topes legales.</p><p>Los recordatorios de Logabilim son avisos informativos dentro de la plataforma.</p>"],
    ["Contratos y firma electrónica", "<p>Los contratos de registro y las autorizaciones de aumento de cupo se aceptan electrónicamente en dos pasos obligatorios: digitando el RUT y firmando en pantalla. Según la <b>Ley N° 19.799</b> sobre documentos electrónicos y firma electrónica, estos actos tienen la misma validez que los firmados en papel, salvo las excepciones legales. Cada firma queda registrada en la ficha del cliente con su fecha, el modo de firma, el RUT verificado y la imagen de la firma.</p>"],
    ["Uso permitido", "<ul><li>Usar la plataforma solo para fines lícitos y con datos verdaderos.</li><li>No registrar a personas sin su consentimiento ni usar datos de terceros.</li><li>No intentar vulnerar la seguridad, copiar el sistema o sobrecargarlo.</li></ul>"],
    ["Propiedad intelectual", "<p>El software, la marca, los logos y los contenidos de Logabilim están protegidos por la <b>Ley N° 17.336</b> de Propiedad Intelectual y la Ley N° 19.039 de Propiedad Industrial. Los datos que cargas siguen siendo tuyos.</p>"],
    ["Responsabilidad", "<p>Logabilim se esfuerza por mantener el servicio disponible y seguro, pero no garantiza que funcione sin interrupciones. No es responsable de las decisiones de venta con pago diferido (fiado) de los negocios ni de las deudas entre negocio y cliente. Nada de lo anterior limita los derechos irrenunciables de los consumidores.</p>"],
    ["Suspensión y término", "<p>Podemos suspender cuentas que incumplan estos términos o la ley, avisando al titular cuando sea posible. Tú puedes terminar en cualquier momento eliminando tu cuenta.</p>"],
    ["Cambios a los términos", "<p>Si cambiamos estos términos lo informaremos en la plataforma. Los cambios relevantes se aplicarán desde su publicación y no afectan las operaciones ya realizadas.</p>"],
    ["Ley aplicable y contacto", "<p>Estos términos se rigen por las leyes de la República de Chile. Para dudas o reclamos escribe a Soporte desde tu perfil o llama al <b>" + TELEFONO + "</b>. También puedes acudir al SERNAC (sernac.cl).</p>"]
  ];
  var PRIVACIDAD = [
    ["Quiénes somos y alcance", "<p>Esta política explica cómo Logabilim trata los datos personales de negocios, sus administradores y clientes que usan la plataforma, conforme a la legislación chilena.</p>"],
    ["Marco legal", "<ul><li><b>Artículo 19 N° 4 de la Constitución</b>: protege la vida privada y los datos personales.</li><li><b>Ley N° 19.628</b> sobre Protección de la Vida Privada.</li><li><b>Ley N° 21.719</b>, que moderniza la protección de datos personales y crea la Agencia de Protección de Datos Personales (con plena vigencia desde diciembre de 2026). Logabilim adopta desde ya sus principios.</li><li><b>Ley N° 19.496</b> sobre Protección de los Derechos de los Consumidores, en lo aplicable.</li></ul>"],
    ["Datos que recopilamos", "<ul><li><b>Negocio y su administrador:</b> nombre, RUT, rubro, dirección, comuna, teléfono, correo, horario y foto o logo.</li><li><b>Clientes:</b> nombre, RUT, fecha de nacimiento, correo, teléfono, cupo, compras, pagos, cuotas y firmas de contratos y autorizaciones.</li><li><b>Uso:</b> fecha de último ingreso, estado de conexión y conversaciones con soporte.</li></ul><p>Las claves se guardan cifradas: nunca en texto legible.</p>"],
    ["Para qué los usamos", "<ul><li>Prestar el servicio: registrar ventas, deudas, pagos y cupos, y mostrarlos al negocio y al cliente.</li><li>Enviar notificaciones de compras, pagos, vencimientos y autorizaciones.</li><li>Atender solicitudes de soporte y emergencias de seguridad.</li><li>Mejorar la plataforma con información agregada.</li></ul><p><b>No vendemos tus datos</b> ni los usamos para publicidad de terceros.</p>"],
    ["Base legal del tratamiento", "<p>Tratamos los datos por tu <b>consentimiento</b> al registrarte, para <b>ejecutar el contrato</b> entre negocio y cliente, para cumplir <b>obligaciones legales</b> y por interés legítimo en la seguridad de la plataforma.</p>"],
    ["Datos financieros y comerciales", "<p>La información de deudas y pagos solo la ven el negocio que vendió con pago diferido y el propio cliente. Logabilim <b>no comunica deudas a bases de datos de morosidad</b> ni a terceros, en línea con las reglas de la Ley N° 19.628 sobre datos de carácter económico, financiero y comercial.</p>"],
    ["Con quién se comparten", "<ul><li>Entre el negocio y su cliente, solo lo de su relación comercial.</li><li>Con proveedores tecnológicos que alojan la información (Google Firebase), bajo obligaciones de confidencialidad y seguridad.</li>" +
      // (30-nov-2026, auditoría caso 20) Servicios externos que reciben datos puntuales al usar ciertas funciones
      "<li>Con servicios que ayudan en funciones puntuales, solo con el dato necesario: <b>OpenStreetMap (Nominatim)</b> recibe la dirección que se busca para ubicarla en el mapa; <b>Open Food Facts</b> recibe el código de barras de un producto para completar su nombre; <b>EmailJS</b> envía los correos de bienvenida y de recuperación de clave al correo registrado. Ninguno recibe nombres, RUT ni deudas.</li>" +
      "<li>Con autoridades, solo cuando la ley lo exija.</li></ul>"],
    ["Transferencia internacional", "<p>Los servidores del proveedor de nube pueden estar fuera de Chile. En esos casos se exigen estándares de protección adecuados, como lo pide la Ley N° 21.719.</p>"],
    ["Seguridad", "<p>Usamos cifrado de claves, conexión segura, control de acceso por cuenta, bloqueo de cuentas desactivadas y un canal de emergencias para casos de suplantación o acceso no autorizado. Si detectamos una vulneración que te afecte, te lo informaremos.</p>"],
    ["Cuánto tiempo los guardamos", "<ul><li>Mientras la cuenta esté activa.</li><li>Cuenta eliminada (solo sin deudas ni pendientes): a los 15 días se borran en forma definitiva el acceso y los datos de contacto.</li><li>Cliente archivado por un negocio: se puede restaurar durante 15 días.</li><li>Las compras, abonos y firmas ya realizados se conservan en los registros del negocio con lo mínimo que exige su respaldo (ID, nombre y RUT), porque son una obligación legal.</li><li>Lo que la ley obligue a conservar, por el plazo legal.</li></ul>"],
    ["Tus derechos", "<p>Puedes ejercer tus derechos de <b>acceso, rectificación, supresión (cancelación), oposición</b> y, con la Ley N° 21.719, <b>portabilidad</b> y bloqueo. Hazlo desde Mi cuenta (modificar, desactivar o eliminar) o escribiendo a Soporte. Responderemos dentro de los plazos legales. Si no quedas conforme, podrás reclamar ante la autoridad de protección de datos.</p>"],
    ["Almacenamiento en tu navegador", "<p>Guardamos en tu navegador la sesión (hasta 3 días sin uso), preferencias de tema, sonido y tablero. No usamos cookies de publicidad ni de seguimiento de terceros.</p>"],
    ["Menores de edad", "<p>Logabilim no está dirigido a menores de 18 años y no recopila sus datos a sabiendas.</p>"],
    ["Cambios y contacto", "<p>Avisaremos en la plataforma cualquier cambio relevante. Contacto: Soporte desde tu perfil o al <b>" + TELEFONO + "</b>.</p>"]
  ];
  function iniciarLegal() {
    caja.addEventListener("click", function (e) {
      var b = e.target.closest("[data-todo]");
      if (b) caja.querySelectorAll("details.pg-sec").forEach(function (d) { d.open = b.getAttribute("data-todo") === "abrir"; });
      var t = e.target.closest("[data-toc]");
      if (t) { var sec = document.getElementById(t.getAttribute("data-toc")); if (sec) { sec.open = true; sec.scrollIntoView({ behavior: "smooth", block: "start" }); } }
    });
  }

  // ---------------------------------------------------------------- NOSOTROS
  // Textos de la marca (el equipo puede editarlos aquí)
  var NOSOTROS = [
    { id: "historia", t: "Nuestra historia", ico: "📖", html: "<p>Logabilim nace en Chile mirando algo que existe desde siempre: el <b>fiado del almacén de barrio</b>. Ese cuaderno donde el administrador del negocio anota lo que cada vecino lleva y paga a fin de mes es, en el fondo, un sistema de confianza.</p><p>Quisimos conservar esa confianza y quitarle lo frágil: las hojas que se pierden, las cuentas que no cuadran y los cobros incómodos. Así creamos una plataforma simple, en español claro, para que cada negocio lleve a sus clientes, ventas, inventario y fiados, y cada cliente sepa siempre cuánto debe y cuánto puede comprar.</p>" },
    { id: "mision", t: "Misión", ico: "🎯", html: "<p>Dar a los negocios de barrio y a sus clientes una herramienta <b>simple, segura y gratuita de entender</b> para administrar el fiado de confianza, ordenar sus finanzas y tomar mejores decisiones con sus propios datos.</p>" },
    { id: "vision", t: "Visión", ico: "🔭", html: "<p>Ser la plataforma de referencia en Chile para el comercio de cercanía, donde cada almacén, verdulería o ferretería pueda crecer con información clara y donde el fiado sea una relación justa y transparente para ambas partes.</p>" },
    { id: "valores", t: "Valores", ico: "🤝", html: "<ul><li><b>Confianza:</b> la base del barrio y de todo lo que construimos.</li><li><b>Transparencia:</b> cada peso, cuota y firma queda a la vista de quien corresponde.</li><li><b>Simplicidad:</b> si no se entiende a la primera, lo rehacemos.</li><li><b>Respeto:</b> por los datos, el tiempo y el esfuerzo de cada persona.</li><li><b>Cercanía:</b> hablamos como se habla en el barrio.</li></ul>" },
    { id: "compromisos", t: "Compromisos", ico: "✍️", html: "<ul><li>Proteger los datos personales y financieros según la ley chilena.</li><li>No vender ni compartir información con terceros para publicidad.</li><li>Atender las emergencias de seguridad con prioridad.</li><li>Informar con anticipación cualquier cambio importante.</li><li>Escuchar a negocios y clientes para mejorar cada mes.</li></ul>" },
    { id: "sostenibilidad", t: "Sostenibilidad", ico: "🌱", html: "<p>Un barrio sostenible es uno donde el comercio local sobrevive. Apoyamos la <b>economía de cercanía</b>: compras a pie, menos traslados y dinero que se queda en la comunidad.</p><p>Además, reemplazamos cuadernos, boletas y papeles por registros digitales, e impulsamos la <b>educación financiera</b> con cursos y programas públicos en la sección de Cursos y financiamiento.</p>" },
    { id: "objetivos", t: "Objetivos", ico: "📌", html: "<ul><li>Que cada negocio sepa en segundos cuánto le deben y quién está atrasado.</li><li>Reducir la morosidad con recordatorios y acuerdos claros y firmados.</li><li>Que cada cliente vea su deuda, sus cuotas y su cupo sin tener que preguntar.</li><li>Acercar el financiamiento y la capacitación estatal a los emprendedores.</li></ul>" },
    { id: "metas", t: "Metas", ico: "🏁", html: "<ul><li><b>2026:</b> consolidar la plataforma con negocios de distintas comunas y un soporte en tiempo real.</li><li><b>2027:</b> sumar pagos digitales y reportes tributarios simples para el día a día.</li><li><b>2028:</b> acompañar a miles de negocios de barrio en todo Chile.</li></ul>" },
    { id: "equipo", t: "Equipo", ico: "👥", html: "<div class=\"pg-equipo\"><div><b>Administración</b><p>Administradores del sitio: definen el rumbo, las políticas y la seguridad de la plataforma.</p></div><div><b>Soporte y TI</b><p>Atienden los chats, las emergencias y mantienen el sistema funcionando.</p></div><div><b>Producto y diseño</b><p>Convierten las ideas de negocios y clientes en funciones simples.</p></div><div><b>Comunidad</b><p>Escriben el blog, preparan guías y acercan los cursos y fondos del Estado.</p></div></div>" }
  ];
  var nosotrosSel = "historia";
  var BOSQUE = '<svg class="pg-bosque" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
    '<path class="lejos" d="M0 170 L120 110 L210 150 L330 80 L450 140 L560 95 L690 150 L800 90 L930 140 L1050 100 L1200 150 V260 H0Z"/>' +
    '<g class="arboles">' + [60, 150, 240, 340, 430, 520, 610, 700, 790, 880, 970, 1060, 1150].map(function (x, i) {
      // Pino de dos pisos dibujado con una sola línea, más su tronco
      var h = 70 + (i % 3) * 22, y = 240 - h, w = h * 0.32;
      return '<path d="M' + x + ' ' + y + ' L' + (x - w * 0.7) + ' ' + (y + h * 0.5) + ' L' + (x - w * 0.35) + ' ' + (y + h * 0.5) + ' L' + (x - w) + ' ' + (y + h * 0.88) +
        ' L' + (x + w) + ' ' + (y + h * 0.88) + ' L' + (x + w * 0.35) + ' ' + (y + h * 0.5) + ' L' + (x + w * 0.7) + ' ' + (y + h * 0.5) + ' Z M' + x + ' ' + (y + h * 0.88) + ' V250"/>';
    }).join("") + '</g><path class="suelo" d="M0 250 H1200"/></svg>';
  function paginaNosotros() {
    // Secciones a la izquierda; a la derecha, la franja de la marca y el texto de la sección elegida
    return '<div class="pg-bento pg-nos-b"><aside class="pg-col-izq"><section class="pg-card pg-panel"><header class="pg-card-cab"><span class="pg-ico">' + ico("lista") + '</span><h2>Secciones</h2></header>' +
      '<nav class="pg-temas pg-nos-menu" aria-label="Sobre nosotros">' + NOSOTROS.map(function (s, i) {
        return '<button type="button" data-nos="' + s.id + '" aria-pressed="' + (s.id === nosotrosSel) + '"><span class="pg-orden">' + (i < 9 ? "0" : "") + (i + 1) + '</span><span>' + esc(s.t) + '</span></button>';
      }).join("") + '</nav></section></aside>' +
      '<div class="pg-col-main"><div class="pg-card pg-oscura pg-hero"><div class="pg-hero-txt"><h2>Hecho en Chile, para el barrio</h2><p>Personas que creen que la confianza del almacén de la esquina merece buenas herramientas.</p></div></div>' +
      '<article class="pg-card pg-panel pg-nos-cuerpo" id="pg-nos-cuerpo"></article></div></div>';
  }
  function pintarNosotros() {
    var s = NOSOTROS.filter(function (x) { return x.id === nosotrosSel; })[0] || NOSOTROS[0];
    document.getElementById("pg-nos-cuerpo").innerHTML = '<h2 id="nos-' + s.id + '">' + esc(s.t) + '</h2>' + s.html;
    caja.querySelectorAll("[data-nos]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-nos") === s.id)); });
  }
  function iniciarNosotros() {
    caja.addEventListener("click", function (e) {
      var b = e.target.closest("[data-nos]");
      if (b) { nosotrosSel = b.getAttribute("data-nos"); pintarNosotros(); }
    });
    pintarNosotros();
  }

  // ---------------------------------------------------------------- BLOG
  // Lo publica el equipo desde base-de-datos.html (pestaña Blog). Si aún no hay artículos, se muestran los de bienvenida.
  var BLOG_BASE = [
    { id: "base-1", titulo: "Bienvenidos al blog de Logabilim", categoria: "Novedades", imagen: "👋", destacado: true, autor: "Equipo Logabilim", publicadoEn: "2026-10-28T12:00:00.000Z",
      resumen: "Aquí contaremos las novedades, mejoras y consejos para tu negocio y tu cuenta.", cuerpo: "Este es el espacio donde el equipo de Logabilim publicará noticias, ajustes y modificaciones de la plataforma.\n\nTambién compartiremos guías prácticas para ordenar el fiado, cobrar a tiempo y aprovechar los cursos y fondos del Estado." },
    { id: "base-2", titulo: "Nuevo: aumentos de cupo con doble firma", categoria: "Funciones", imagen: "✍️", autor: "Equipo de producto", publicadoEn: "2026-10-28T11:00:00.000Z",
      resumen: "El cupo ahora parte de lo firmado en el contrato y solo sube cuando firman el cliente y el negocio.", cuerpo: "Desde Cupos de compra el negocio solicita un aumento (+$20.000 hasta +$500.000). La solicitud queda en Autorizaciones y se aplica solo cuando ambas partes la firman con su RUT y su firma digital.\n\nAsí el fiado de confianza queda claro y respaldado para los dos." },
    { id: "base-3", titulo: "5 consejos para cobrar el fiado sin incomodar", categoria: "Consejos", imagen: "💡", autor: "Comunidad Logabilim", publicadoEn: "2026-10-27T15:00:00.000Z",
      resumen: "Recordatorios a tiempo, cuotas claras y acuerdos firmados: pequeñas prácticas que cambian todo.", cuerpo: "1. Acuerda las cuotas y fechas desde el primer día.\n2. Envía recordatorios antes del vencimiento, no después.\n3. Revisa cada semana «Deudas y cobros».\n4. Premia a los clientes puntuales con más cupo.\n5. Conversa a tiempo con quien se atrasa: la mayoría quiere pagar." },
    { id: "base-4", titulo: "Mantenimiento y mejoras de octubre", categoria: "Ajustes", imagen: "🛠️", autor: "Soporte y TI", publicadoEn: "2026-10-26T10:00:00.000Z",
      resumen: "Filtros ocultos en todas las listas, tablas legibles en el teléfono y un tablero que se ordena arrastrando.", cuerpo: "Mejoramos la experiencia en el teléfono: las tablas ahora se leen hacia abajo. Las listas tienen un botón Filtro para no llenar la pantalla, y el tablero del Resumen se ordena manteniendo presionada cada casilla." }
  ];
  var blogCat = "", blogQ = "", blogAbierto = null;
  function postsBlog() { var l = window.CREDI_DB && window.CREDI_DB.listarBlog ? window.CREDI_DB.listarBlog() : []; return l.length ? l : BLOG_BASE; }
  function fechaPost(iso) { return new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" }); }
  function paginaBlog() { return '<div id="pg-blog"></div>'; }
  function pintarBlog() {
    var c = document.getElementById("pg-blog"), posts = postsBlog();
    if (blogAbierto) {
      var p = posts.filter(function (x) { return x.id === blogAbierto; })[0];
      if (p) {
        c.innerHTML = '<article class="pg-card pg-post" id="post-' + esc(p.id) + '"><button type="button" class="rc-sec" data-blog-volver>← Volver al blog</button>' +
          '<span class="pg-post-ico" data-cat="' + esc(p.categoria) + '" aria-hidden="true"></span><span class="pg-ent">' + esc(p.categoria) + ' · ' + fechaPost(p.publicadoEn) + '</span>' +
          '<h2>' + esc(p.titulo) + '</h2>' + (p.resumen ? '<p class="pg-post-res">' + esc(p.resumen) + '</p>' : '') +
          String(p.cuerpo || "").split(/\n{2,}/).map(function (par) { return '<p>' + esc(par).replace(/\n/g, "<br>") + '</p>'; }).join("") +
          '<p class="pg-post-autor">Por <b>' + esc(p.autor || "Equipo Logabilim") + '</b></p></article>';
        return;
      }
      blogAbierto = null;
    }
    var cats = posts.map(function (x) { return x.categoria; }).filter(function (x, i, l) { return x && l.indexOf(x) === i; });
    var q = norm(blogQ);
    var lista = posts.filter(function (x) { return (!blogCat || x.categoria === blogCat) && (!q || norm(x.titulo + " " + x.resumen + " " + x.cuerpo).indexOf(q) >= 0); });
    var dest = lista.filter(function (x) { return x.destacado; })[0] || lista[0];
    c.innerHTML = '<div class="pg-barra"><div class="pg-buscar">' +
      '<input type="search" id="pg-blog-q" placeholder="Buscar en el blog…" value="' + esc(blogQ) + '" aria-label="Buscar en el blog"></div>' +
      '<div class="pg-chips" id="pg-blog-cats"><button type="button" data-cat="" aria-pressed="' + !blogCat + '">Todo</button>' + cats.map(function (k) {
        return '<button type="button" data-cat="' + esc(k) + '" aria-pressed="' + (k === blogCat) + '">' + esc(k) + '</button>';
      }).join("") + '</div></div>' +
      (dest ? '<article class="pg-card pg-destacado" data-post="' + esc(dest.id) + '" tabindex="0"><span class="pg-post-ico grande" data-cat="' + esc(dest.categoria) + '" aria-hidden="true"></span><div>' +
        '<span class="pg-ent">Destacado · ' + esc(dest.categoria) + ' · ' + fechaPost(dest.publicadoEn) + '</span><h2>' + esc(dest.titulo) + '</h2><p>' + esc(dest.resumen || "") + '</p>' +
        '<span class="pg-leer">Leer artículo →</span></div></article>' : '<p class="pg-vacio">No hay artículos con esa búsqueda.</p>') +
      '<div class="pg-grid">' + lista.filter(function (x) { return x !== dest; }).map(function (x) {
        return '<article class="pg-card pg-post-card" data-post="' + esc(x.id) + '" id="post-' + esc(x.id) + '" tabindex="0"><span class="pg-post-ico" data-cat="' + esc(x.categoria) + '" aria-hidden="true"></span>' +
          '<span class="pg-ent">' + esc(x.categoria) + ' · ' + fechaPost(x.publicadoEn) + '</span><h3>' + esc(x.titulo) + '</h3><p>' + esc(x.resumen || "") + '</p><span class="pg-leer">Leer →</span></article>';
      }).join("") + '</div>';
  }
  function iniciarBlog() {
    caja.addEventListener("click", function (e) {
      var p = e.target.closest("[data-post]"), cat = e.target.closest("[data-cat]"), v = e.target.closest("[data-blog-volver]");
      if (p) { blogAbierto = p.getAttribute("data-post"); pintarBlog(); var vs = document.getElementById("vista-scroll"); if (vs) vs.scrollTop = 0; }
      else if (cat) { blogCat = cat.getAttribute("data-cat"); pintarBlog(); }
      else if (v) { blogAbierto = null; pintarBlog(); }
    });
    caja.addEventListener("keydown", function (e) { var p = e.target.closest("[data-post]"); if (p && e.key === "Enter") p.click(); });
    caja.addEventListener("input", function (e) {
      if (e.target.id !== "pg-blog-q") return;
      blogQ = e.target.value; pintarBlog();
      var i = document.getElementById("pg-blog-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
    });
    pintarBlog();
  }
  // Si el equipo publica algo mientras alguien lee el blog, se actualiza solo
  window.addEventListener("storage", function () { if (document.getElementById("pg-blog") && !blogAbierto) pintarBlog(); });

  // ---------------------------------------------------------------- REDES SOCIALES DE LA MARCA
  // Vitrina de solo lectura de lo que publica Logabilim en cada red: aquí no se inicia sesión ni se piden claves.
  // Las direcciones de los perfiles se cambian aquí cuando estén creadas las cuentas oficiales.
  var REDES = {
    x: { n: "X (Twitter)", usuario: "@credibarrio", url: "https://x.com/credibarrio", color: "#111111", accion: "Ver perfil en X",
      bio: "Fiado ordenado, barrio fuerte. Novedades, consejos y avisos de la plataforma para negocios de barrio y sus clientes." },
    facebook: { n: "Facebook", usuario: "Logabilim", url: "https://www.facebook.com/credibarrio", color: "#1877F2", accion: "Ver página en Facebook",
      bio: "La comunidad de almacenes, ferreterías y negocios de barrio que llevan su fiado con Logabilim. Guías, historias y novedades." },
    youtube: { n: "YouTube", usuario: "@credibarrio", url: "https://www.youtube.com/@credibarrio", color: "#FF0000", accion: "Ver canal en YouTube",
      bio: "Tutoriales cortos para usar Logabilim, educación financiera para emprendedores y noticias del equipo." },
    instagram: { n: "Instagram", usuario: "@credibarrio", url: "https://www.instagram.com/credibarrio", color: "#C13584", accion: "Ver perfil en Instagram",
      bio: "Historias de barrio, consejos rápidos y lo nuevo de Logabilim en imágenes." }
  };
  var ETIQUETAS = ["#Logabilim", "#FiadoDigital", "#NegociosDeBarrio", "#AlmacenesDeChile", "#EmprendimientoChile", "#EducacionFinanciera", "#FiadoDeConfianza"];
  var VIDEOS = [
    { t: "Cómo registrar tu negocio en 2 minutos", d: "Paso a paso para crear tu cuenta, obtener tu ID y dejar listo tu perfil.", dur: "2:10", ico: "🏪" },
    { t: "Registra un cliente y firma su contrato", d: "Cupo inicial, datos del cliente y firma con RUT y firma digital.", dur: "3:05", ico: "✍️" },
    { t: "Ventas con Crédito F: cuotas y periodos", d: "Cómo vender al fiado en 1 o más cuotas y qué ve tu cliente.", dur: "2:48", ico: "🧾" },
    { t: "Cobrar sin incomodar: Deudas y cobros", d: "Filtros, recordatorios y abonos para mantener tu cartera al día.", dur: "3:30", ico: "💬" },
    { t: "Aumentos de cupo con doble firma", d: "Solicitud, autorización del cliente y del negocio en Autorizaciones.", dur: "2:20", ico: "🔏" },
    { t: "Finanzas para tu almacén: costos y precios", d: "Educación financiera básica para emprendedores de barrio.", dur: "6:15", ico: "📊" }
  ];
  function publicacionesDe(red) {
    return postsBlog().map(function (p, i) {
      var tags = ETIQUETAS.filter(function (x, k) { return k === 0 || (k + i) % 3 === 0; }).slice(0, 3);
      var corto = String(p.resumen || p.cuerpo || "").slice(0, red === "x" ? 230 : 600);
      return { id: p.id, titulo: p.titulo, texto: corto, largo: p.cuerpo, fecha: p.publicadoEn, ico: p.imagen || "📰", tags: tags, cat: p.categoria };
    });
  }
  function paginaRed(red) {
    var r = REDES[red];
    var h = '<div class="pg-intro"><p>Lo que Logabilim publica en ' + r.n + ', en modo solo lectura.</p></div>' +
      '<section class="pg-card rd-perfil" style="--red:' + r.color + '"><div class="rd-portada"></div><div class="rd-cab">' +
        '<img class="rd-avatar" src="favicon.png" alt="Logo de Logabilim"><div class="rd-nombre"><h2>Logabilim <span class="rd-check" title="Cuenta oficial de la marca">✔</span></h2><span class="pg-ent">' + esc(r.usuario) + ' · ' + esc(r.n) + '</span></div>' +
        '<a class="rc-btn rd-ir" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.accion) + ' ↗</a></div>' +
        '<p class="rd-bio">' + esc(r.bio) + '</p>' +
        '<div class="pg-chips rd-tags">' + ETIQUETAS.map(function (t) { return '<button type="button" data-tag="' + esc(t) + '">' + esc(t) + '</button>'; }).join("") + '</div>' +
        '<p class="rd-seguro">Solo lectura: aquí no inicias sesión ni escribes datos. Logabilim nunca te pedirá tu clave por redes sociales ni por mensajes privados.</p></section>';
    if (red === "youtube") {
      h += '<div class="pg-grid">' + VIDEOS.map(function (v, i) {
        return '<article class="pg-card rd-video" id="red-' + red + '-' + i + '"><div class="rd-mini" style="--red:' + r.color + '"><span aria-hidden="true">' + v.ico + '</span><b class="rd-play" aria-hidden="true">▶</b><small>' + v.dur + '</small></div>' +
          '<h3>' + esc(v.t) + '</h3><p>' + esc(v.d) + '</p><span class="pg-ent">Logabilim · ' + (i + 1) * 37 + ' visualizaciones</span></article>';
      }).join("") + '</div>';
      return h;
    }
    var pubs = publicacionesDe(red);
    if (red === "instagram") {
      return h + '<div class="rd-grilla">' + pubs.concat(VIDEOS.map(function (v) { return { id: v.t, titulo: v.t, texto: v.d, ico: v.ico, tags: ETIQUETAS.slice(0, 2), fecha: null }; })).map(function (p) {
        return '<button type="button" class="rd-cuadro" data-red-post="' + esc(p.id) + '" style="--red:' + r.color + '"><span aria-hidden="true">' + esc(p.ico) + '</span><b>' + esc(p.titulo) + '</b></button>';
      }).join("") + '</div><div id="rd-detalle"></div>';
    }
    return h + '<div class="rd-feed" id="rd-feed">' + pubs.map(function (p) {
      return '<article class="pg-card rd-post" data-tags="' + esc(p.tags.join(" ")) + '"><header><img class="rd-avatar chico" src="favicon.png" alt=""><div><b>Logabilim</b> <span class="pg-ent">' + esc(r.usuario) + ' · ' + fechaPost(p.fecha) + '</span></div></header>' +
        (red === "facebook" ? '<h3>' + esc(p.titulo) + '</h3>' : '') +
        '<p>' + esc(p.texto) + '</p>' +
        '<p class="rd-post-tags">' + p.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join(" ") + '</p>' +
        '<footer><span>' + (p.texto.length % 17 + 2) + ' comentarios</span><span>' + (p.texto.length % 11 + 1) + ' compartidos</span><span>' + (p.texto.length % 53 + 12) + ' me gusta</span><span class="rd-solo">Solo lectura</span></footer></article>';
    }).join("") + '</div>';
  }
  function iniciarRed(red) {
    return function () {
      caja.addEventListener("click", function (e) {
        var t = e.target.closest("[data-tag]"), c = e.target.closest("[data-red-post]");
        if (t) {
          var tag = t.getAttribute("data-tag"), activa = t.getAttribute("aria-pressed") === "true";
          caja.querySelectorAll("[data-tag]").forEach(function (b) { b.setAttribute("aria-pressed", String(!activa && b === t)); });
          caja.querySelectorAll(".rd-post").forEach(function (a) { a.hidden = !activa && a.getAttribute("data-tags").indexOf(tag) < 0; });
        }
        if (c) {
          var p = publicacionesDe(red).filter(function (x) { return x.id === c.getAttribute("data-red-post"); })[0] ||
            VIDEOS.filter(function (v) { return v.t === c.getAttribute("data-red-post"); }).map(function (v) { return { titulo: v.t, largo: v.d, ico: v.ico, tags: ETIQUETAS.slice(0, 2) }; })[0];
          if (p) document.getElementById("rd-detalle").innerHTML = '<article class="pg-card rd-post"><h3>' + esc(p.titulo) + '</h3><p>' + esc(p.largo || p.texto || "") + '</p><p class="rd-post-tags">' + p.tags.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join(" ") + '</p></article>';
        }
      });
    };
  }

  // ---------------------------------------------------------------- ¿OLVIDASTE TU CLAVE?
  // Todo el proceso ocurre aquí: 1) buscar la cuenta, 2) recibir un enlace por correo o usar un código de recuperación
  // (que llega al correo, o lo entrega el negocio del cliente o el equipo de Soporte) y 3) crear la clave nueva.
  function escR(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function correoListo() { var c = window.CREDI_CORREO || {}; return !!(c.publicKey && c.serviceId && c.templateId); }
  function paginaOlvido() {
    return '<div class="pg-intro"><p>Recupera el acceso a tu cuenta de negocio o de cliente en tres pasos, sin salir de esta página.</p></div>' +
      '<div class="rec" id="rec">' +
        '<ol class="rec-pasos"><li data-paso="1" class="activo"><span>1</span>Tu cuenta</li><li data-paso="2"><span>2</span>Verificación</li><li data-paso="3"><span>3</span>Clave nueva</li></ol>' +
        '<div class="rec-panel" id="rec-panel"></div>' +
      '</div>';
  }
  function iniciarOlvido() {
    var panel = document.getElementById("rec-panel"), db = window.CREDI_DB, cuenta = null, codigoOk = null;
    function paso(n) { document.querySelectorAll(".rec-pasos li").forEach(function (li) { var k = +li.getAttribute("data-paso"); li.className = k < n ? "hecho" : k === n ? "activo" : ""; }); }
    function msg(t, ok) { var m = panel.querySelector(".rec-msg"); if (m) { m.className = "rec-msg " + (ok ? "ok" : "mal"); m.textContent = t; } }
    // Paso 1: buscar la cuenta por ID, RUT o correo
    function pantallaBuscar() {
      paso(1); cuenta = null;
      panel.innerHTML = '<form id="rec-f1" novalidate><label for="rec-dato">ID, RUT o correo de tu cuenta</label>' +
        '<div class="rec-fila"><input id="rec-dato" autocomplete="username" placeholder="Ej: 12.345.678-5 o tu correo"><button type="submit" class="rec-btn">Buscar mi cuenta</button></div>' +
        '<p class="rec-msg" role="status"></p></form>' +
        '<p class="rec-nota">¿Ya tienes un código de recuperación? <button type="button" class="rec-link" id="rec-tengo">Ingrésalo aquí</button></p>';
      panel.querySelector("#rec-f1").addEventListener("submit", function (e) {
        e.preventDefault();
        var l = db.cuentasParaRecuperar(panel.querySelector("#rec-dato").value);
        if (!l.length) return msg("No encontramos una cuenta con ese dato. Revisa que esté bien escrito.");
        if (l.length === 1) return pantallaMetodo(l[0]);
        panel.querySelector(".rec-msg").outerHTML = '<div class="rec-lista"><p>Encontramos más de una cuenta. ¿Cuál quieres recuperar?</p>' + l.map(function (c, i) {
          return '<button type="button" class="rec-opcion" data-i="' + i + '"><b>' + (c.tipo === "negocio" ? "Negocio" : "Cliente") + '</b><span>' + escR(c.nombre) + ' · ' + escR(c.id) + '</span></button>';
        }).join("") + '</div>';
        panel.querySelectorAll(".rec-opcion").forEach(function (b) { b.addEventListener("click", function () { pantallaMetodo(l[+b.getAttribute("data-i")]); }); });
      });
      panel.querySelector("#rec-tengo").addEventListener("click", function () { pantallaCodigo(null); });
      panel.querySelector("#rec-dato").focus();
    }
    // Envío automático del código desde el servidor (función de Netlify) al correo registrado en la cuenta
    function enviarCodigo(c, boton) {
      boton.disabled = true; msg("Enviando el código a tu correo…", true);
      fetch(db.urlFuncion("recuperar"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "enviar", tipo: c.tipo, id: c.id }) })
        .then(function (r) {
          if (r.status === 404 && !/json/.test(r.headers.get("content-type") || "")) throw { sinServidor: true };
          return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "No se pudo enviar el código."); return j; });
        })
        .then(function (j) { pantallaCodigo(c, j.destino ? "Te enviamos un código al correo " + j.destino + ". Vence en " + j.minutos + " minutos." : "Si la cuenta existe y tiene un correo registrado, te enviamos un código. Vence en " + j.minutos + " minutos."); },
          function (ex) {
            boton.disabled = false;
            if (ex instanceof TypeError) ex = { sinServidor: true };   // sin red o abierto desde el computador
            // Sin servidor (sitio publicado arrastrando la carpeta o en el computador): el correo puede usar el envío desde el navegador
            if (ex && ex.sinServidor && correoListo()) return enviarEnlaceNavegador(c, boton);
            msg(ex && ex.sinServidor ? "El envío por correo aún no está activo en este sitio. Pide un código " + (c.tipo === "cliente" ? "al negocio donde estás registrado." : "al equipo de Soporte.") : ex.message);
          });
    }
    // Envío desde el navegador con EmailJS (js/config-correo.js): funciona aunque el sitio no tenga la función de Netlify.
    // (1-dic-2026) Se mantiene mientras el sitio se publique arrastrando la carpeta (Netlify no instala funciones así).
    // Con las funciones activas no se usa: el servidor crea y envía el código (ver netlify/functions/recuperar.js).
    // Usa la misma plantilla que el servidor: {{codigo}}, {{enlace}}, {{minutos}}.
    function enviarEnlaceNavegador(c, b) {
      b.disabled = true; msg("Enviando el código a tu correo…", true);
      db.crearRecuperacion(c.tipo, c.id, "codigo", "Correo desde la página ¿Olvidaste tu clave?", 15).then(function (r) {
        var limpio = r.codigo.replace(/-/g, ""), cfg = window.CREDI_CORREO;
        var enlace = location.origin + location.pathname + "?recuperar=" + limpio + "#olvido-clave";
        // El logo se carga desde la dirección pública del sitio (los correos no muestran imágenes incrustadas)
        var base = window.CREDI_BIENVENIDA ? window.CREDI_BIENVENIDA.baseSitio() : "";
        return cargarEmailJs().then(function (ej) { ej.init({ publicKey: cfg.publicKey }); return ej.send(cfg.serviceId, cfg.templateId, { to_email: c.correo, to_name: c.nombre, codigo: r.codigo, enlace: enlace, minutos: 15, sitio: "Logabilim",
          logo_url: (base || location.origin) + "/img/logo-correo.png", anio: String(new Date().getFullYear()) }); });
      }).then(function () {
        pantallaCodigo(c, "Te enviamos un código al correo " + c.correoOculto + ". Vence en 15 minutos.");
      }, function (ex) { b.disabled = false; msg("No se pudo enviar el correo: " + ((ex && (ex.text || ex.message)) || "inténtalo de nuevo") + "."); });
    }
    // Paso 2: recibir el código en el correo o ingresar uno entregado por el negocio (clientes) o Soporte (negocios)
    function pantallaMetodo(c) {
      paso(2); cuenta = c;
      panel.innerHTML = '<p class="rec-cuenta">' + (c.tipo === "negocio" ? "Negocio" : "Cliente") + ' <b>' + escR(c.nombre) + '</b> · ' + escR(c.id) + '</p>' +
        '<div class="rec-metodos">' +
          '<button type="button" class="rec-metodo" id="rec-correo"' + (c.correo ? '' : ' disabled') + '><span class="rec-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.5 7.5l8.5 6 8.5-6"/></svg></span><b>Enviarme un código por correo</b>' +
            '<small>' + (c.correo ? 'Llegará a ' + escR(c.correoOculto) + '. Vence en 15 minutos.' : 'Tu cuenta no tiene correo registrado.') + '</small></button>' +
          '<button type="button" class="rec-metodo" id="rec-codigo"><span class="rec-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2"/></svg></span><b>Ya tengo un código de recuperación</b>' +
            '<small>' + (c.tipo === "cliente" ? 'Pídeselo al negocio donde estás registrado: lo genera desde tu ficha y te lo envía por WhatsApp.' : 'Lo entrega el equipo de Soporte de Logabilim después de verificar tu identidad.') + '</small></button>' +
        '</div><p class="rec-msg" role="status"></p><p class="rec-nota"><button type="button" class="rec-link" id="rec-volver">← Buscar otra cuenta</button>' +
        (c.tipo === "negocio" ? ' · <button type="button" class="rec-link" id="rec-soporte">Escribir a Soporte</button>' : '') + '</p>';
      panel.querySelector("#rec-volver").addEventListener("click", pantallaBuscar);
      var sop = panel.querySelector("#rec-soporte");
      if (sop) sop.addEventListener("click", function () { if (window.CREDI_CENTRO_SOPORTE) window.CREDI_CENTRO_SOPORTE(); });
      panel.querySelector("#rec-codigo").addEventListener("click", function () { pantallaCodigo(c); });
      var bCo = panel.querySelector("#rec-correo");
      bCo.addEventListener("click", function () { enviarCodigo(c, this); });
      // Si el servidor no tiene el correo configurado (ni hay respaldo desde el navegador), el botón queda desactivado
      correoActivo().then(function (ok) {
        if (!ok && !correoListo() && c.correo) { bCo.disabled = true; bCo.querySelector("small").textContent = "El envío por correo aún no está activado en este sitio."; }
      });
    }
    var correoPromesa = null;
    function correoActivo() {
      if (!correoPromesa) correoPromesa = fetch(db.urlFuncion("recuperar"), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
        .then(function (j) { return !!j.correo; });
      return correoPromesa;
    }
    // Paso 2 (siguiente): ingresar el código (el que llegó al correo o el que entregó Soporte)
    function pantallaCodigo(c, aviso) {
      paso(2);
      panel.innerHTML = (aviso ? '<p class="rec-aviso">' + escR(aviso) + '</p>' : '') + '<form id="rec-f2" novalidate><label for="rec-cod">Código de recuperación</label>' +
        '<div class="rec-fila"><input id="rec-cod" class="rec-cod" maxlength="9" autocomplete="one-time-code" placeholder="XXXX-XXXX" style="text-transform:uppercase"><button type="submit" class="rec-btn">Verificar</button></div>' +
        '<p class="rec-msg" role="status"></p></form><p class="rec-nota">El código tiene 8 caracteres y sirve una sola vez.' + (aviso ? ' ¿No llegó? Espera un minuto o revisa el correo no deseado.' : '') + ' <button type="button" class="rec-link" id="rec-volver">← Volver</button></p>';
      var inp = panel.querySelector("#rec-cod");
      inp.addEventListener("input", function () { var v = this.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 8); this.value = v.length > 4 ? v.slice(0, 4) + "-" + v.slice(4) : v; });
      panel.querySelector("#rec-volver").addEventListener("click", function () { if (c) pantallaMetodo(c); else pantallaBuscar(); });
      panel.querySelector("#rec-f2").addEventListener("submit", function (e) {
        e.preventDefault(); msg("Verificando…", true);
        db.verificarRecuperacion(inp.value).then(function (v) {
          if (c && (v.tipo !== c.tipo || v.cuentaId !== c.id)) throw new Error("Ese código es de otra cuenta.");
          pantallaClave(inp.value, v);
        }, function (ex) { msg(ex.message); });
      });
      inp.focus();
    }
    // Paso 3: clave nueva
    function pantallaClave(codigo, v) {
      paso(3); codigoOk = codigo;
      panel.innerHTML = '<p class="rec-cuenta">Verificado: ' + (v.tipo === "negocio" ? "Negocio" : "Cliente") + ' <b>' + escR(v.nombre) + '</b> · ' + escR(v.cuentaId) + '</p>' +
        '<form id="rec-f3" novalidate><label for="rec-c1">Clave nueva</label><div class="rec-fila"><input id="rec-c1" type="password" autocomplete="new-password" inputmode="numeric" maxlength="8" placeholder="Clave numérica de 5 a 8 dígitos">' +
        '<button type="button" class="rec-link" id="rec-ver">Mostrar</button></div><div class="rec-fuerza"><i id="rec-barra"></i></div><small class="rec-fuerza-t" id="rec-fuerza-t"></small>' +
        '<label for="rec-c2">Repite la clave nueva</label><input id="rec-c2" type="password" autocomplete="new-password" inputmode="numeric" maxlength="8">' +
        '<p class="rec-msg" role="status"></p><button type="submit" class="rec-btn ancho">Guardar clave nueva</button></form>';
      var c1 = panel.querySelector("#rec-c1"), c2 = panel.querySelector("#rec-c2");
      panel.querySelector("#rec-ver").addEventListener("click", function () { var t = c1.type === "password" ? "text" : "password"; c1.type = c2.type = t; this.textContent = t === "text" ? "Ocultar" : "Mostrar"; });
      c1.addEventListener("input", function () {
        // (04-dic-2026) Solo números (máximo 7); se avisa si no cumple la regla de las claves
        c1.value = c1.value.replace(/\D/g, "").slice(0, 7);
        var s = c1.value, mal = s ? db.problemaClave(s) : "", p = !s ? 0 : mal ? 1 : 5;
        panel.querySelector("#rec-barra").style.width = (p / 5 * 100) + "%"; panel.querySelector("#rec-barra").className = "f" + p; panel.querySelector("#rec-fuerza-t").textContent = s ? (mal || "La clave cumple la regla.") : "";
      });
      panel.querySelector("#rec-f3").addEventListener("submit", function (e) {
        e.preventDefault();
        if (db.problemaClave(c1.value)) return msg(db.problemaClave(c1.value));
        if (c1.value !== c2.value) return msg("Las dos claves no son iguales.");
        var b = this.querySelector('[type="submit"]'); b.disabled = true; msg("Guardando…", true);
        db.restablecerClave(codigoOk, c1.value).then(function (r) {
          try { history.replaceState(null, "", location.pathname + "#olvido-clave"); } catch (er) {}
          paso(4);
          panel.innerHTML = '<div class="rec-listo"><span class="rec-ico grande"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.7 2.7L16 9.5"/></svg></span><h3>¡Listo! Tu clave se cambió</h3><p>Ya puedes ingresar a ' + (r.tipo === "negocio" ? "tu negocio" : "tu cuenta") + ' con la clave nueva.</p>' +
            '<button type="button" class="rec-btn" id="rec-ingresar">Ingresar ahora</button></div>';
          panel.querySelector("#rec-ingresar").addEventListener("click", function () {
            if (window.CREDI_IR) window.CREDI_IR("");
            var rad = document.getElementById("rol-" + r.tipo); if (rad) rad.checked = true;
            var inp2 = document.getElementById(r.tipo + "-id"); if (inp2) { inp2.value = r.cuentaId; var cl = document.getElementById(r.tipo + "-clave"); if (cl) cl.focus(); }
          });
        }, function (ex) { b.disabled = false; msg(ex.message); });
      });
      c1.focus();
    }
    // Si se llegó desde el enlace del correo (?recuperar=…), se verifica de inmediato
    var token = new URLSearchParams(location.search).get("recuperar");
    if (token) {
      paso(2); panel.innerHTML = '<p class="rec-msg ok">Verificando tu enlace…</p>';
      db.listo.then(function () { return db.verificarRecuperacion(token); }).then(function (v) { pantallaClave(token, v); }, function (ex) {
        panel.innerHTML = '<div class="rec-listo"><span class="rec-ico grande"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2v.3"/></svg></span><h3>No pudimos usar este enlace</h3><p>' + escR(ex.message) + '</p><button type="button" class="rec-btn" id="rec-otra">Pedir uno nuevo</button></div>';
        panel.querySelector("#rec-otra").addEventListener("click", function () { try { history.replaceState(null, "", location.pathname + "#olvido-clave"); } catch (er) {} pantallaBuscar(); });
      });
    } else pantallaBuscar();
  }
  var emailJs = null;
  function cargarEmailJs() {
    if (window.emailjs) return Promise.resolve(window.emailjs);
    if (!emailJs) emailJs = new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4.4.1/dist/email.min.js";
      s.onload = function () { window.emailjs ? ok(window.emailjs) : mal(new Error("no se cargó el servicio de correo")); };
      s.onerror = function () { emailJs = null; mal(new Error("no se pudo conectar con el servicio de correo")); };
      document.head.appendChild(s);
    });
    return emailJs;
  }

  // ---------------------------------------------------------------- VERIFICAR DOCUMENTOS
  // Cualquiera escribe el N.º de un documento emitido con Logabilim y ve una copia sin datos personales (difuminados)
  function paginaVerificar() {
    return '<div class="pg-intro"><p>Comprueba la autenticidad de un documento emitido con Logabilim usando su número.</p></div>' +
      '<section class="vf-caja"><form class="vf-form" id="vf-form" novalidate><label for="vf-folio">N.º de documento</label>' +
        '<div class="vf-fila"><input id="vf-folio" placeholder="Ej.: CB-20261107-153012-K7Q" autocomplete="off" spellcheck="false" maxlength="40"><button type="submit" class="rec-btn">Verificar</button></div>' +
        '<p class="vf-ayuda">Lo encuentras en el pie del PDF o del Excel, junto al código de barras. Por privacidad, nombres, RUT, teléfonos, correos y direcciones de personas se muestran difuminados.</p>' +
        '<p class="vf-msg" id="vf-msg" role="status"></p></form></section>' +
      '<div id="vf-resultado" aria-live="polite"></div>';
  }
  function iniciarVerificar() {
    var form = document.getElementById("vf-form"), inp = document.getElementById("vf-folio"), msg = document.getElementById("vf-msg"), res = document.getElementById("vf-resultado");
    inp.addEventListener("input", function () { var p = inp.selectionStart; inp.value = inp.value.toUpperCase(); try { inp.setSelectionRange(p, p); } catch (e) {} msg.textContent = ""; });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var b = form.querySelector("button"); b.disabled = true; msg.className = "vf-msg"; msg.textContent = "Buscando el documento…"; res.innerHTML = "";
      var db = window.CREDI_DB;
      (db && db.listo ? db.listo : Promise.resolve()).then(function () { return db.verificarDocumento(inp.value); }).then(function (x) {
        msg.textContent = ""; b.disabled = false;
        res.innerHTML = window.CREDI_DOC.vista(x, { maxFilas: 120 });   // (auditoría, punto 44) privado: solo la autenticidad
        res.scrollIntoView({ behavior: "smooth", block: "start" });
      }, function (ex) { b.disabled = false; msg.className = "vf-msg mal"; msg.textContent = ex.message; });
    });
    // Enlace directo: …/?folio=CB-…#verificar
    var f = new URLSearchParams(location.search).get("folio");
    if (f) { inp.value = f.toUpperCase(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit")); } else inp.focus();
  }

  // ---------------------------------------------------------------- PRECIOS (suscripción)
  // Dos planes mensuales. «Suscribirme» deja la suscripción reservada (pendiente de pago): todavía no se cobra ni se pide medio de pago.
  var PLANES = [
    { id: "barrio", nombre: "Plan Barrio", precio: 5990, para: "Para almacenes y negocios que están partiendo", items: [
      "1 negocio en tu cuenta", "Hasta 100 clientes con fiado", "Caja, libro diario y cierres de caja", "Inventario con alertas de stock bajo",
      "Cupos, cuotas y cobranza con avisos de atraso", "Documentos PDF y Excel verificables", "Pedidos para retirar (pickup) con chat", "Soporte por chat"] },
    { id: "pro", nombre: "Plan Barrio Pro", precio: 9990, destacado: true, para: "Para negocios que crecen y tienen equipo", items: [
      "Todo lo del Plan Barrio", "Hasta 3 negocios en una misma cuenta", "Clientes con fiado sin límite", "Cajeros y turnos sin límite",
      "Asistente IA que conoce tus ventas y clientes", "Tablero e indicadores avanzados", "Contratos y firmas digitales", "Correos automáticos a tus clientes", "Soporte prioritario"] }
  ];
  function pesosP(n) { return "$" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function paginaPrecios() {
    return '<div class="pg-intro"><p>Dos planes mensuales en pesos chilenos. Elige el que se ajusta al tamaño de tu negocio.</p></div>' +
      '<div class="pr-planes">' + PLANES.map(function (p) {
        return '<article class="pr-plan' + (p.destacado ? ' destacado' : '') + '">' + (p.destacado ? '<span class="pr-insignia">Más completo</span>' : '') +
          '<h2>' + p.nombre + '</h2><p class="pr-para">' + p.para + '</p>' +
          '<p class="pr-precio"><b>' + pesosP(p.precio) + '</b><span>/ mes</span></p>' +
          '<button type="button" class="pr-btn" data-plan="' + p.id + '">Suscribirme al ' + p.nombre + '</button>' +
          '<p class="pr-incluye">Incluye</p><ul class="pr-lista">' + p.items.map(function (it) { return '<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>' + it + '</li>'; }).join("") + '</ul></article>';
      }).join("") + '</div>' +
      '<section class="pr-faq"><h2>Preguntas frecuentes</h2>' +
        '<details><summary>¿Cuándo se cobra la suscripción?</summary><p>Todavía no. Al suscribirte, tu plan queda reservado y te avisaremos al correo cuando el pago esté disponible. Recién ahí podrás elegir el medio de pago.</p></details>' +
        '<details><summary>¿Puedo cambiar de plan después?</summary><p>Sí. Podrás subir o bajar de plan cuando quieras desde tu cuenta.</p></details>' +
        '<details><summary>¿Qué pasa con mis datos si cambio de plan?</summary><p>Se mantienen todos: clientes, ventas, inventario y documentos siguen igual.</p></details>' +
      '</section>' +
      '<div class="pr-velo" id="pr-velo" hidden><div class="pr-mdl" role="dialog" aria-modal="true" aria-labelledby="pr-tit"></div></div>';
  }
  function iniciarPrecios() {
    var velo = document.getElementById("pr-velo"), mdl = velo.querySelector(".pr-mdl");
    function cerrar() { velo.hidden = true; mdl.innerHTML = ""; }
    velo.addEventListener("click", function (e) { if (e.target === velo || e.target.closest("[data-pr-cerrar]")) cerrar(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !velo.hidden) cerrar(); });
    caja.querySelectorAll("[data-plan]").forEach(function (b) { b.addEventListener("click", function () {
      var p = PLANES.filter(function (x) { return x.id === b.getAttribute("data-plan"); })[0], db = window.CREDI_DB, n = db && db.sesionActual ? db.sesionActual() : null;
      mdl.innerHTML = '<button type="button" class="pr-x" data-pr-cerrar aria-label="Cerrar">×</button>' +
        '<p class="pr-eyebrow">Suscripción</p><h2 id="pr-tit">' + p.nombre + ' · ' + pesosP(p.precio) + ' / mes</h2>' +
        '<p class="pr-nota">Reserva tu plan ahora. <b>No se realiza ningún cobro todavía:</b> te avisaremos a tu correo cuando el pago esté disponible.</p>' +
        '<form id="pr-form" novalidate><div class="pr-grid">' +
          '<label>Nombre completo<input name="nombre" required maxlength="80" autocomplete="name" value="' + escR(n && n.dueno ? n.dueno.nombre : "") + '"></label>' +
          '<label>Correo<input name="correo" type="email" required maxlength="120" autocomplete="email" value="' + escR(n && n.dueno ? n.dueno.correo : "") + '"></label>' +
          '<label>Teléfono<input name="telefono" type="tel" required maxlength="20" autocomplete="tel" placeholder="+56 9 1234 5678" value="' + escR(n && n.dueno ? n.dueno.telefono : "") + '"></label>' +
          '<label>Nombre del negocio<input name="negocio" required maxlength="80" autocomplete="organization" value="' + escR(n ? n.nombre : "") + '"></label>' +
        '</div><label class="pr-acepto"><input type="checkbox" name="acepto" required><span>Acepto los <a href="#terminos" data-pagina="terminos">términos y condiciones</a> y que me contacten por esta suscripción.</span></label>' +
        '<p class="pr-error" id="pr-error" role="alert"></p><div class="pr-acc"><button type="button" class="pr-sec" data-pr-cerrar>Cancelar</button><button type="submit" class="pr-btn">Confirmar suscripción</button></div></form>';
      velo.hidden = false;
      var f = mdl.querySelector("#pr-form"); setTimeout(function () { (f.nombre.value ? f.querySelector("[type=submit]") : f.nombre).focus(); }, 30);
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var err = mdl.querySelector("#pr-error"); err.textContent = "";
        for (var i = 0; i < f.elements.length; i++) { if (f.elements[i].willValidate && !f.elements[i].checkValidity()) { f.elements[i].reportValidity(); return; } }
        var bt = f.querySelector("[type=submit]"); bt.disabled = true; bt.textContent = "Reservando…";
        db.solicitarSuscripcion({ plan: p.id, nombrePlan: p.nombre, precio: p.precio, nombre: f.nombre.value, correo: f.correo.value, telefono: f.telefono.value, negocio: f.negocio.value })
          .then(function (s) {
            mdl.innerHTML = '<div class="pr-listo"><span class="pr-check" aria-hidden="true">✓</span><h2>¡Tu ' + p.nombre + ' quedó reservado!</h2>' +
              '<p>Te enviaremos las instrucciones de pago a <b>' + escR(f.correo.value) + '</b> cuando esté disponible. Todavía no se realizó ningún cobro.</p>' +
              '<p class="pr-num">N.º de solicitud: <b>' + escR(s.id) + '</b></p><button type="button" class="pr-btn" data-pr-cerrar>Entendido</button></div>';
          }, function (ex) { bt.disabled = false; bt.textContent = "Confirmar suscripción"; err.textContent = ex.message; });
      });
    }); });
  }

  // ---------------------------------------------------------------- LIBRETA FAMILIAR (pago a distancia)
  // Un familiar abre el enlace secreto que le compartió el cliente (…/?l=TOKEN#libreta): ve cuánto se debe, paga por
  // transferencia, avisa el pago (el negocio lo confirma al ver la plata) y puede poner reglas al fiado que paga.
  function tokenLibreta() { return new URLSearchParams(location.search).get("l") || ""; }
  function paginaLibreta() { return '<div id="lb-raiz" class="lb-raiz" aria-live="polite"><p class="lb-cargando">Cargando la libreta…</p></div>'; }
  function iniciarLibreta() {
    var raiz = document.getElementById("lb-raiz"), db = window.CREDI_DB, tok = tokenLibreta(), pestana = "pagar";
    function fecha(iso) { var d = new Date(iso); return d.toLocaleDateString("es-CL", { day: "numeric", month: "long" }); }
    function pintar(msg) {
      var x = db.libretaPorToken(tok);
      if (!x) { raiz.innerHTML = '<section class="lb-card"><h2>Este enlace no está activo</h2><p>Puede que lo hayan desactivado o que esté incompleto. Pídele a quien te lo envió un enlace nuevo.</p></section>'; return; }
      var n = x.negocio, tr = n.transferencia, r = x.reglas && x.reglas.activo ? x.reglas : null, quien = escR(x.cliente.nombre + (x.cliente.inicial ? " " + x.cliente.inicial + "." : ""));
      var EST = { "por-confirmar": "Por confirmar", confirmado: "✓ Recibido", rechazado: "No llegó" };
      var h = '<section class="lb-hero"><span class="lb-eti">Libreta de ' + quien + ' · ' + escR(n.nombre) + (n.comuna ? ', ' + escR(n.comuna) : '') + '</span>' +
        '<p class="lb-monto">' + pesosP(x.deuda) + '</p><p class="lb-sub">' + (x.deuda > 0 ? 'es lo que se debe hoy' + (x.vencido > 0 ? ' · <b>' + pesosP(x.vencido) + ' atrasado</b>' : '') : '¡Está al día! No se debe nada.') + '</p>' +
        (x.proxima ? '<p class="lb-prox">Próxima cuota: <b>' + pesosP(x.proxima.monto) + '</b> ' + (x.proxima.atrasada ? '(atrasada desde el ' : '(vence el ') + fecha(x.proxima.fecha) + ')</p>' : '') +
        (x.porConfirmar ? '<p class="lb-prox">Hay ' + pesosP(x.porConfirmar) + ' en transferencias avisadas que el negocio aún no confirma.</p>' : '') + '</section>' +
        '<div class="lb-tabs" role="tablist"><button type="button" role="tab" data-lb-tab="pagar" aria-selected="' + (pestana === "pagar") + '">Pagar</button><button type="button" role="tab" data-lb-tab="reglas" aria-selected="' + (pestana === "reglas") + '">Reglas del fiado</button></div>';
      if (msg) h += '<p class="lb-ok" role="status">' + msg + '</p>';
      if (pestana === "pagar") {
        h += '<section class="lb-card"><h2>1. Transfiere al negocio</h2>' + (tr ? '<table class="lb-tr">' + [["Titular", tr.titular], ["RUT", tr.rut], ["Banco", tr.banco], ["Tipo de cuenta", tr.tipo], ["N.º de cuenta", tr.numero], ["Correo", tr.correo]].filter(function (f) { return f[1]; }).map(function (f) { return '<tr><th>' + f[0] + '</th><td>' + escR(f[1]) + '</td></tr>'; }).join("") + '</table>' +
          '<button type="button" class="pr-btn lb-sec" id="lb-copiar">Copiar datos de transferencia</button>'
          : '<p>' + escR(n.nombre) + ' aún no publica sus datos de transferencia. Llama al negocio' + (n.telefono ? ' (' + escR(n.telefono) + ')' : '') + ' para pedirlos.</p>') + '</section>' +
          '<section class="lb-card"><h2>2. Avisa tu pago</h2><p>Así el negocio busca tu transferencia y la descuenta de la libreta. A ' + quien + ' le llega un aviso.</p>' +
          '<form id="lb-form" class="lb-form" novalidate><label>Tu nombre<input name="nombre" maxlength="60" autocomplete="name" required></label>' +
          '<label>¿Qué eres de ' + escR(x.cliente.nombre) + '?<input name="relacion" maxlength="30" placeholder="Ej.: hija, hermano, sobrina"></label>' +
          '<label>Monto transferido<input name="monto" type="number" min="100" inputmode="numeric" required value="' + (x.deuda > 0 ? Math.max(0, x.deuda - x.porConfirmar) : "") + '"></label>' +
          '<label class="lb-ancho">Mensaje (opcional)<input name="nota" maxlength="140" placeholder="Ej.: transferí desde mi cuenta del Banco Estado"></label>' +
          '<button type="submit" class="pr-btn"' + (x.deuda > 0 ? '' : ' disabled') + '>Avisar que transferí</button><p class="lb-err" id="lb-err" role="alert"></p></form></section>';
        if (x.pagos.length) h += '<section class="lb-card"><h2>Pagos avisados</h2><ul class="lb-pagos">' + x.pagos.map(function (p) { return '<li><span>' + fecha(p.fecha) + ' · ' + escR(p.nombre) + '</span><b>' + pesosP(p.monto) + '</b><em class="' + p.estado + '">' + EST[p.estado] + '</em></li>'; }).join("") + '</ul></section>';
      } else {
        var rr = r || { categorias: ["PANADERÍA", "LÁCTEOS", "FARMACIA Y REMEDIOS", "GAS Y COMBUSTIBLE", "ABARROTES"], sinAlcohol: true, sinTabaco: true, tope: 0, pagador: "", relacion: "" };
        h += '<section class="lb-card"><h2>¿Qué se puede fiar con tu ayuda?</h2><p>Si tú pagas la libreta, decides qué se puede anotar. La caja de ' + escR(n.nombre) + ' solo dejará fiar lo que marques; lo demás tendrá que pagarse al contado. ' + quien + ' verá las reglas en su cuenta.</p>' +
          (r ? '<p class="lb-ok">Reglas vigentes, puestas por ' + escR(r.pagador) + (r.relacion ? ' (' + escR(r.relacion) + ')' : '') + ' el ' + fecha(r.fecha) + '.</p>' : '') +
          '<form id="lb-reglas" class="lb-form" novalidate><fieldset class="lb-cats"><legend>Se puede fiar</legend>' + x.categorias.map(function (k) { return '<label><input type="checkbox" value="' + escR(k) + '"' + (rr.categorias.indexOf(k) >= 0 ? ' checked' : '') + '><span>' + escR(k.charAt(0) + k.slice(1).toLowerCase()) + '</span></label>'; }).join("") + '</fieldset>' +
          '<div class="lb-no"><label><input type="checkbox" name="alc"' + (rr.sinAlcohol !== false ? ' checked' : '') + '><span>Nada de alcohol</span></label><label><input type="checkbox" name="tab"' + (rr.sinTabaco !== false ? ' checked' : '') + '><span>Nada de cigarros</span></label></div>' +
          '<label>Máximo por compra (opcional)<input name="tope" type="number" min="0" step="500" inputmode="numeric" value="' + (rr.tope || "") + '" placeholder="Sin máximo"></label>' +
          '<label>Tu nombre<input name="pagador" maxlength="60" required value="' + escR(r && r.por === "familiar" ? r.pagador : "") + '"></label>' +
          '<label>¿Qué eres de ' + escR(x.cliente.nombre) + '?<input name="relacion" maxlength="30" value="' + escR(r ? r.relacion : "") + '" placeholder="Ej.: hija"></label>' +
          '<button type="submit" class="pr-btn">Guardar reglas</button>' + (r ? '<button type="button" class="pr-btn lb-sec" id="lb-quitar">Quitar las reglas</button>' : '') + '<p class="lb-err" id="lb-err" role="alert"></p></form></section>';
      }
      h += '<p class="lb-legal">Logabilim no es un banco ni recibe dinero: la transferencia va directo a la cuenta del negocio. Este enlace solo muestra lo necesario para pagar (sin RUT ni detalle de compras).</p>';
      raiz.innerHTML = h;
      var cp = document.getElementById("lb-copiar");
      if (cp) cp.addEventListener("click", function () {
        var t = "Transferencia a " + tr.titular + "\nRUT: " + tr.rut + "\nBanco: " + tr.banco + "\nTipo de cuenta: " + tr.tipo + "\nN.º de cuenta: " + tr.numero + (tr.correo ? "\nCorreo: " + tr.correo : "");
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { cp.textContent = "✓ Datos copiados"; }, function () { prompt("Copia los datos:", t); });
      });
      var f = document.getElementById("lb-form");
      if (f) f.addEventListener("submit", function (e) {
        e.preventDefault();
        try { db.avisarPagoFamiliar(tok, { nombre: f.nombre.value, relacion: f.relacion.value, monto: f.monto.value, nota: f.nota.value }); pintar("✓ ¡Gracias! Avisamos a " + escR(n.nombre) + " y a " + quien + (/\.$/.test(quien) ? " " : ". ") + "Se descontará cuando el negocio confirme la transferencia."); }
        catch (ex) { document.getElementById("lb-err").textContent = ex.message; }
      });
      var fr = document.getElementById("lb-reglas");
      if (fr) {
        fr.addEventListener("submit", function (e) {
          e.preventDefault();
          var cats = Array.prototype.map.call(fr.querySelectorAll(".lb-cats input:checked"), function (i) { return i.value; });
          try { db.guardarReglasFamilia({ token: tok }, { categorias: cats, sinAlcohol: fr.alc.checked, sinTabaco: fr.tab.checked, tope: fr.tope.value, pagador: fr.pagador.value, relacion: fr.relacion.value }, "familiar"); pintar("✓ Reglas guardadas. La caja las aplicará desde la próxima compra fiada."); }
          catch (ex) { document.getElementById("lb-err").textContent = ex.message; }
        });
        var q = document.getElementById("lb-quitar");
        if (q) q.addEventListener("click", function () { if (!confirm("¿Quitar las reglas del fiado?")) return; try { db.guardarReglasFamilia({ token: tok }, null, "familiar"); pintar("Reglas quitadas."); } catch (ex) { document.getElementById("lb-err").textContent = ex.message; } });
      }
      raiz.querySelectorAll("[data-lb-tab]").forEach(function (b) { b.addEventListener("click", function () { pestana = b.getAttribute("data-lb-tab"); pintar(); }); });
    }
    (db && db.listo ? db.listo : Promise.resolve()).then(function () { pintar(); });
  }

  // ---------------------------------------------------------------- Mostrar
  var PAGINAS = {
    precios: [paginaPrecios, iniciarPrecios],
    verificar: [paginaVerificar, iniciarVerificar],
    libreta: [paginaLibreta, iniciarLibreta],
    "olvido-clave": [paginaOlvido, iniciarOlvido],
    ayuda: [paginaAyuda, iniciarAyuda],
    instructivo: [paginaInstructivo, null],
    cursos: [paginaCursos, iniciarCursos],
    terminos: [function () { return '<div class="pg-intro"><p>Las condiciones de uso de la plataforma, redactadas conforme a la legislación chilena.</p></div>' + acordeon(TERMINOS, "terminos"); }, iniciarLegal],
    privacidad: [function () { return '<div class="pg-intro"><p>Qué datos tratamos, para qué los usamos y cómo los protegemos.</p></div>' + acordeon(PRIVACIDAD, "privacidad"); }, iniciarLegal],
    nosotros: [paginaNosotros, iniciarNosotros],
    blog: [paginaBlog, iniciarBlog],
    x: [function () { return paginaRed("x"); }, iniciarRed("x")],
    facebook: [function () { return paginaRed("facebook"); }, iniciarRed("facebook")],
    youtube: [function () { return paginaRed("youtube"); }, iniciarRed("youtube")],
    instagram: [function () { return paginaRed("instagram"); }, iniciarRed("instagram")]
  };
  var DESCRIPCIONES = {
    instructivo: "El recorrido completo, paso a paso, para negocios y para clientes.",
    nosotros: "La historia, la misión y el equipo detrás de la plataforma del comercio de barrio.",
    libreta: "Paga desde donde estés la libreta de un familiar y decide qué se puede fiar con tu ayuda.",
    blog: "Novedades de la plataforma, mejoras y consejos prácticos del equipo de Logabilim."
  };
  var GRUPO_PAGINA = {
    ayuda: "Soporte", "olvido-clave": "Acceso a tu cuenta", verificar: "Herramientas", libreta: "Libreta familiar",
    instructivo: "Guía de uso", cursos: "Capacitación", blog: "Novedades",
    terminos: "Documentos legales", privacidad: "Documentos legales", nosotros: "La empresa", precios: "Suscripción",
    x: "Redes sociales", facebook: "Redes sociales", youtube: "Redes sociales", instagram: "Redes sociales"
  };
  window.CREDI_PAGINA = function (n) {
    var p = PAGINAS[n];
    var centro = caja.closest(".pagina-centro");
    // Se reemplaza el nodo para que no se acumulen eventos de una página a otra
    var nueva = caja.cloneNode(false);
    caja.parentNode.replaceChild(nueva, caja);
    caja = nueva;
    centro.classList.toggle("rica", !!p);
    if (n !== "blog") blogAbierto = null;
    caja.innerHTML = p ? p[0]() : "";
    // La descripción de la página pasa al cuadro del título (junto a «Volver»)
    var desc = document.getElementById("vista-desc"), intro = caja.querySelector(".pg-intro > p");
    if (desc) { desc.textContent = intro ? intro.textContent : (DESCRIPCIONES[n] || ""); desc.hidden = !desc.textContent; }
    if (intro) intro.remove();
    // Etiqueta sobre el título (como la de la portada): a qué grupo pertenece la página
    var eb = document.getElementById("vista-eyebrow");
    if (eb) { eb.textContent = p ? (GRUPO_PAGINA[n] || "Logabilim") : ""; eb.hidden = !eb.textContent; }
    if (p && p[1]) p[1]();
    pintarHeader();
    // Navegación del encabezado: marca la sección abierta
    document.querySelectorAll("#pg-nav a").forEach(function (a) {
      if (a.getAttribute("data-pagina") === n) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    // Páginas con formulario: el formulario va en la tarjeta principal y, al lado, una tarjeta con la explicación
    var lado = PAGINAS_DIVIDIDAS[n], viejo = document.getElementById("pg-lado");
    if (viejo) viejo.remove();
    document.body.classList.remove("pg-dividida");
    if (lado) {
      var bento = document.createElement("div"), main = document.createElement("div"), aside = document.createElement("aside"), destino = main;
      bento.className = "pg-bento pg-form-b"; main.className = "pg-col-main"; aside.className = "pg-col-der"; aside.id = "pg-lado";
      if (!lado.sinTarjeta) {
        destino = document.createElement("section"); destino.className = "pg-card pg-panel pg-formulario";
        destino.innerHTML = '<header class="pg-card-cab"><span class="pg-ico">' + ico(lado.ico) + '</span><h2>' + lado.panel + '</h2><span class="pg-cuenta">' + lado.chip + '</span></header>';
        main.appendChild(destino);
      }
      while (caja.firstChild) destino.appendChild(caja.firstChild);
      aside.innerHTML = '<section class="pg-card pg-oscura"><span class="pg-ico">' + ico(lado.ico) + '</span><h2>' + lado.t + '</h2><ul class="pg-puntos">' +
        lado.items.map(function (x) { return '<li>' + x + '</li>'; }).join("") + '</ul></section>';
      bento.appendChild(main); bento.appendChild(aside); caja.appendChild(bento);
      var foco = caja.querySelector("#vf-folio, #rec-dato");
      if (foco && !foco.value && window.matchMedia("(hover: hover)").matches) foco.focus();
    }
  };
  var PAGINAS_DIVIDIDAS = {
    "olvido-clave": { panel: "Recupera tu acceso", chip: "En tres pasos", ico: "llave", t: "Cómo recuperas tu clave", items: [
      "Escribe el ID o el RUT de tu cuenta, de negocio o de cliente.",
      "Te enviamos un enlace a tu correo: dura 60 minutos.",
      "¿Sin acceso al correo? Pide un código a tu negocio o a Soporte: dura 24 horas.",
      "Creas tu clave nueva. El enlace y el código sirven una sola vez."] },
    verificar: { panel: "Verifica un documento", chip: "Con su N.º de documento", ico: "escudo", t: "Qué puedes comprobar", items: [
      "Que un documento PDF o Excel fue emitido con Logabilim, y ver su copia.",
      "El N.º de documento está en el pie, junto al código de barras.",
      "Por privacidad, nombres, RUT, teléfonos, correos y direcciones se ven difuminados."] },
    libreta: { panel: "Libreta del barrio", chip: "Pago a distancia", ico: "familia", sinTarjeta: true, t: "Pagar a distancia es seguro", items: [
      "Logabilim no recibe dinero: transfieres directo a la cuenta del negocio.",
      "Solo ves lo necesario para pagar, sin RUT ni detalle de compras.",
      "El negocio confirma tu transferencia y se descuenta de la libreta."] }
  };

  // ---------------------------------------------------------------- HEADER Y BUSCADOR GLOBAL DEL SITIO
  function haySesion() { return !!(window.CREDI_DB && window.CREDI_DB.haySesion && window.CREDI_DB.haySesion()); }
  function pintarHeader() { var s = document.getElementById("pg-salir"); if (s) s.hidden = !haySesion(); }
  function quitarHtml(h) { var d = document.createElement("div"); d.innerHTML = h; return d.textContent || ""; }
  // Índice de todo lo que se puede buscar: páginas, secciones, preguntas, políticas, cursos, fondos, blog y el perfil
  function indice() {
    var l = [];
    function add(tipo, t, d, ir) { l.push({ tipo: tipo, t: t, d: String(d || ""), ir: ir }); }
    add("Página", "Ayuda", "Centro de ayuda: preguntas frecuentes de negocios y clientes", { pagina: "ayuda" });
    add("Página", "Instructivo de uso", "Paso a paso para negocios y clientes", { pagina: "instructivo" });
    add("Página", "Cursos de finanzas y financiamiento estatal", "Cursos gratuitos y fondos del Estado", { pagina: "cursos" });
    add("Página", "Términos y condiciones", "Condiciones de uso según la ley chilena", { pagina: "terminos" });
    add("Página", "Políticas de privacidad", "Protección de datos personales: Ley 19.628 y Ley 21.719", { pagina: "privacidad" });
    add("Página", "Nosotros", "Historia, misión, visión, valores y equipo", { pagina: "nosotros" });
    add("Página", "Blog", "Noticias, ajustes y consejos del equipo", { pagina: "blog" });
    add("Página", "Precios", "Planes de suscripción: Plan Barrio $5.990 y Plan Barrio Pro $9.990 al mes, y qué incluye cada uno", { pagina: "precios" });
    add("Página", "Verificar documentos", "Comprueba que un documento (PDF o Excel) emitido con Logabilim es auténtico, con su número", { pagina: "verificar" });
    AYUDA.forEach(function (g) { g.items.forEach(function (it) { add("Ayuda · " + g.cat, it[0], it[1], { pagina: "ayuda", ancla: anclaAyuda(g, it) }); }); });
    TERMINOS.forEach(function (s, i) { add("Términos y condiciones", s[0], quitarHtml(s[1]), { pagina: "terminos", ancla: "terminos-" + i }); });
    PRIVACIDAD.forEach(function (s, i) { add("Políticas de privacidad", s[0], quitarHtml(s[1]), { pagina: "privacidad", ancla: "privacidad-" + i }); });
    CURSOS.forEach(function (c, i) { add("Curso · " + c.area, c.t, c.ent + " — " + c.d, { pagina: "cursos", ancla: "curso-" + i, tab: "cursos" }); });
    FINANCIAMIENTO.forEach(function (f, i) { add("Financiamiento · " + f.tipo, f.t, f.ent + " — " + f.d, { pagina: "cursos", ancla: "fin-" + i, tab: "fin" }); });
    NOSOTROS.forEach(function (s) { add("Nosotros", s.t, quitarHtml(s.html), { pagina: "nosotros", nos: s.id }); });
    postsBlog().forEach(function (p) { add("Blog · " + p.categoria, p.titulo, p.resumen + " " + p.cuerpo, { pagina: "blog", post: p.id }); });
    if (haySesion() && window.CREDI_PERFIL_SECCIONES) window.CREDI_PERFIL_SECCIONES().forEach(function (s) { add("Mi perfil", s.t, s.d, { perfil: s.id }); });
    return l;
  }
  function buscar(q) {
    var palabras = norm(q).split(/\s+/).filter(function (w) { return w.length > 1; });
    if (!palabras.length) return [];
    return indice().map(function (e) {
      var t = norm(e.t), d = norm(e.d), tipo = norm(e.tipo), pts = 0;
      palabras.forEach(function (w) {
        if (t.indexOf(w) >= 0) pts += t.indexOf(w) === 0 ? 6 : 4;
        else if (tipo.indexOf(w) >= 0) pts += 2;
        else if (d.indexOf(w) >= 0) pts += 1;
        else pts -= 3;
      });
      return { e: e, pts: pts };
    }).filter(function (x) { return x.pts > 0; }).sort(function (a, b) { return b.pts - a.pts; }).slice(0, 8).map(function (x) { return x.e; });
  }
  function fragmento(d, q) {
    var n = norm(d), w = norm(q).split(/\s+/).filter(Boolean)[0] || "", i = w ? n.indexOf(w) : -1;
    var ini = Math.max(0, i - 50), txt = d.slice(ini, ini + 140);
    return (ini > 0 ? "…" : "") + esc(txt) + (d.length > ini + 140 ? "…" : "");
  }
  function irA(ir) {
    var res = document.getElementById("pg-resultados");
    if (res) res.hidden = true;
    if (ir.perfil) { window.CREDI_IR("perfil-" + ir.perfil); return; }
    if (ir.tab) vistaCursos = ir.tab;
    if (ir.nos) nosotrosSel = ir.nos;
    if (ir.post) blogAbierto = ir.post;
    if (ir.pagina === "ayuda") { filtroAyuda.q = ""; filtroAyuda.rol = "todos"; filtroAyuda.cat = ""; }
    if (ir.pagina === "cursos") { areaCurso = ""; paraFin = ""; tipoFin = ""; }
    window.CREDI_IR(ir.pagina);
    if (!ir.ancla) return;
    setTimeout(function () {
      var el = document.getElementById(ir.ancla);
      if (!el) return;
      if (el.tagName === "DETAILS") el.open = true;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("pg-resaltado");
      setTimeout(function () { el.classList.remove("pg-resaltado"); }, 2400);
    }, 80);
  }
  // El buscador del perfil reutiliza este índice (páginas, ayuda, políticas, cursos, blog) y la misma navegación
  window.CREDI_BUSCAR_SITIO = function (q) { return buscar(q).filter(function (e) { return !e.ir.perfil; }); };
  // Todo el contenido del sitio (ayuda, instructivo, políticas, cursos, nosotros y blog), para el asistente IA
  window.CREDI_INDICE_SITIO = function () { return indice().filter(function (e) { return !e.ir.perfil; }); };
  window.CREDI_BUSCAR_IR = irA;
  var entrada = document.getElementById("pg-buscador"), lista = document.getElementById("pg-resultados"), ultimos = [];
  if (entrada) {
    entrada.addEventListener("input", function () {
      var q = entrada.value.trim();
      ultimos = buscar(q);
      lista.hidden = !q;
      entrada.setAttribute("aria-expanded", String(!!q));
      lista.innerHTML = !q ? "" : (ultimos.length ? ultimos.map(function (e, i) {
        return '<button type="button" role="option" data-res="' + i + '"><span class="pg-res-tipo">' + esc(e.tipo) + '</span><b>' + esc(e.t) + '</b><span class="pg-res-txt">' + fragmento(e.d, q) + '</span></button>';
      }).join("") : '<p class="pg-res-vacio">Sin resultados para «' + esc(q) + '». Prueba con otra palabra o escríbele a Soporte.</p>');
    });
    entrada.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && ultimos[0]) { e.preventDefault(); irA(ultimos[0].ir); entrada.blur(); }
      if (e.key === "Escape") { lista.hidden = true; }
      if (e.key === "ArrowDown") { var b = lista.querySelector("button"); if (b) { e.preventDefault(); b.focus(); } }
    });
    lista.addEventListener("keydown", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (e.key === "ArrowDown" && b.nextElementSibling) { e.preventDefault(); b.nextElementSibling.focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); (b.previousElementSibling || entrada).focus(); }
    });
    lista.addEventListener("click", function (e) {
      var b = e.target.closest("[data-res]");
      if (b) { irA(ultimos[+b.getAttribute("data-res")].ir); entrada.value = ""; }
    });
    document.addEventListener("click", function (e) { if (!e.target.closest(".pg-header-centro")) lista.hidden = true; });
  }
  var salir = document.getElementById("pg-salir");
  if (salir) salir.addEventListener("click", function () {
    if (!window.CREDI_DB) return;
    if (window.CREDI_DB.salirDelPerfil) window.CREDI_DB.salirDelPerfil(); else { window.CREDI_DB.cerrarSesion(); window.CREDI_DB.cerrarSesionCliente(); }   // (03-dic-2026) sin huella hasta ingresar con clave
    window.CREDI_IR("");
  });
  // (14-nov-2026) «Soporte» siempre muestra información: antes, sin sesión solo llevaba a la página Ayuda (y si ya estabas
  // ahí, no pasaba nada) y con sesión te sacaba de la página. Ahora abre el centro de soporte en la misma página: chatear
  // con un ejecutivo (con sesión), llamar, WhatsApp, emergencias y ayuda rápida. La ventana va dentro de #vista porque en
  // las páginas informativas todo lo que está fuera de #vista se oculta.
  // (30-nov-2026) Es el único menú de Soporte del sitio: lo abren también la foto del perfil, el botón Soporte del perfil,
  // el asistente IA y la Ayuda. Con sesión suma «Mis chats», «Notificaciones» y el sonido (los datos vienen de js/soporte.js).
  // En la app sube como hoja desde abajo y en computador queda centrado (lo decide el CSS de .mdl-velo).
  var TEL_SOPORTE = "+56989898989";
  function abrirCentroSoporte() {
    var previo = document.getElementById("cs-velo"); if (previo) previo.remove();
    var conSesion = haySesion(), dig = TEL_SOPORTE.replace(/\D/g, "");
    var est = conSesion && window.CREDI_SOPORTE_ESTADO ? window.CREDI_SOPORTE_ESTADO() : null, S = window.CREDI_SONIDO;
    var nAv = est ? est.avisos : 0;
    var textoSonido = function (si) { return S.icono(si) + '<span>' + (si ? "Sonido de soporte activado" : "Sonido de soporte silenciado") + '</span>'; };
    var velo = document.createElement("div"); velo.className = "mdl-velo cs-velo"; velo.id = "cs-velo";
    var op = function (ico, t, sub, attrs) { return '<' + (attrs.indexOf("href=") === 0 ? 'a ' : 'button type="button" ') + 'class="cs-op" ' + attrs + '><i aria-hidden="true">' + ico + '</i><b>' + t + '</b><small>' + sub + '</small></' + (attrs.indexOf("href=") === 0 ? 'a' : 'button') + '>'; };
    var temas = [["olvido-clave", "🔑", "Olvidé mi clave"], ["registrar", "📝", "Crear mi cuenta"], ["instructivo", "📘", "Cómo funciona"], ["ayuda", "❓", "Preguntas frecuentes"], ["precios", "💳", "Planes y precios"], ["verificar", "🔎", "Verificar un documento"]];
    velo.innerHTML = '<div class="mdl cs-mdl" role="dialog" aria-modal="true" aria-labelledby="cs-tit" tabindex="-1">' +
      '<div class="cs-cab"><span class="cs-ico" aria-hidden="true">🎧</span><div><h2 id="cs-tit">Soporte Logabilim</h2><p class="mdl-p">Estamos para ayudarte. Elige cómo prefieres que te atendamos.</p></div><button type="button" class="cs-cerrar" data-cs-cerrar aria-label="Cerrar">✕</button></div>' +
      '<div class="cs-ops">' +
        op("💬", "Chatear con un ejecutivo", conSesion ? "Te responde una persona del equipo" : "Inicia sesión para chatear", 'data-cs="chat"') +
        op("📞", "Llamar", TEL_SOPORTE, 'href="tel:' + TEL_SOPORTE + '"') +
        op("🟢", "WhatsApp", "Escríbenos por WhatsApp", 'href="https://wa.me/' + dig + '?text=' + encodeURIComponent("Hola, necesito ayuda con Logabilim.") + '" target="_blank" rel="noopener"') +
        op("🚨", "Emergencia con mi cuenta", "Acceso no autorizado, cobros que no reconoces…", 'data-cs="emergencia"') +
        (est ? op("🗂️", "Mis chats", est.chats ? est.chats + (est.chats === 1 ? " conversación" : " conversaciones") + (est.activos ? " · " + est.activos + (est.activos === 1 ? " activa" : " activas") : "") : "Aún no tienes chats", 'data-cs="chats"') +
          op("🔔", "Notificaciones" + (nAv ? ' <em class="perfil-aviso-n">' + (nAv > 9 ? "9+" : nAv) + '</em>' : ""), nAv ? nAv + " sin leer" : "Estás al día", 'data-cs="avisos"') : "") +
      '</div>' + (est && S ? '<button type="button" class="cs-sonido" data-cs-sonido aria-pressed="' + !S.activo() + '">' + textoSonido(S.activo()) + '</button>' : '') +
      '<h3 class="cs-sub">Ayuda rápida</h3><div class="cs-temas">' + temas.map(function (x) { return '<a href="#' + x[0] + '" data-cs-ir="' + x[0] + '"><span aria-hidden="true">' + x[1] + '</span>' + x[2] + '</a>'; }).join("") + '</div>' +
      '<p class="cs-pie">Nunca te pediremos tu clave por teléfono, chat ni WhatsApp.</p></div>';
    (document.body.classList.contains("ver-pagina") && document.getElementById("vista") ? document.getElementById("vista") : document.body).appendChild(velo);
    var cerrar = function () { velo.remove(); document.removeEventListener("keydown", tecla); };
    var tecla = function (e) { if (e.key === "Escape") cerrar(); };
    document.addEventListener("keydown", tecla);
    velo.addEventListener("click", function (e) {
      if (e.target === velo || e.target.closest("[data-cs-cerrar]")) return cerrar();
      var ir = e.target.closest("[data-cs-ir]");
      if (ir) { e.preventDefault(); cerrar(); window.CREDI_IR(ir.getAttribute("data-cs-ir")); return; }
      var sn = e.target.closest("[data-cs-sonido]");
      if (sn && S) {
        S.activar(!S.activo());
        sn.setAttribute("aria-pressed", String(!S.activo())); sn.innerHTML = textoSonido(S.activo());
        if (S.activo()) S.gota();   // muestra cómo suena al activarlo
        return;
      }
      var b = e.target.closest("[data-cs]"); if (!b) return;
      var que = b.getAttribute("data-cs");
      if (!conSesion) {
        if (que === "emergencia") { location.href = "tel:" + TEL_SOPORTE; return; }
        cerrar(); window.CREDI_IR("");
        setTimeout(function () { var acc = document.querySelector(".inicio .acceso"); if (acc) acc.scrollIntoView({ behavior: "smooth", block: "center" }); var c = document.getElementById("negocio-id"); if (c) c.focus({ preventScroll: true }); }, 350);
        return;
      }
      cerrar();
      var ver = function () { if (window.CREDI_SOPORTE_VER) window.CREDI_SOPORTE_VER(que); };
      // Dentro del perfil el chat se abre encima de la sección donde estás; desde las páginas, se entra al perfil
      if (document.body.classList.contains("ver-perfil")) ver();
      else { window.CREDI_IR("perfil-resumen"); setTimeout(ver, 300); }
    });
    var c0 = velo.querySelector(".cs-op"); if (c0) c0.focus({ preventScroll: true });
  }
  window.CREDI_CENTRO_SOPORTE = abrirCentroSoporte;
  var soporte = document.getElementById("pg-soporte");
  if (soporte) soporte.addEventListener("click", abrirCentroSoporte);
  // Flecha de volver: a la página anterior del sitio; si no hay, al inicio (o al Resumen con sesión)
  var atras = document.getElementById("pg-atras");
  if (atras) atras.addEventListener("click", function () {
    if (history.length > 1) history.back();
    else window.CREDI_IR(haySesion() ? "perfil-resumen" : "");
  });
  var logo = document.getElementById("pg-logo");
  if (logo) logo.addEventListener("click", function (e) { e.preventDefault(); window.CREDI_IR(haySesion() ? "perfil-resumen" : ""); });
})();
