// ===== Soporte (header del perfil) =====
// Botón junto a Ajustes con: teléfono, Hablar con soporte, Chats, Notificaciones y Emergencias.
// Cada chat es una conversación (colección "conversaciones") que el equipo atiende en tiempo real desde
// base-de-datos.html: los dos lados escriben a la vez y cada uno ve avisos de lo que no ha leído.
//  · Hablar con soporte → abre el chat: "Conectando con soporte…" hasta que un ejecutivo lo toma
//    ("Francisco tomó tu conversación" y punto de conectado). Si ya hay un chat activo, se abre ese.
//  · Chats → historial de conversaciones (activas y cerradas); tocar una la abre.
//  · Notificaciones → avisos: chat activo, chat recibido, tomado, mensajes nuevos, chat cerrado.
//  · Emergencias → menú de motivos; al elegir uno se abre un chat prioritario, todo en rojo.
(function () {
  var TELEFONO = "+56989898989";
  var MOTIVOS = [
    "Suplantación de identidad",
    "Cuenta hackeada o acceso no autorizado",
    "No puedo ingresar a mi cuenta",
    "Borré información por error",
    "Ventas, pagos o movimientos que no reconozco",
    "Cobro o deuda incorrecta",
    "Otra emergencia con mi cuenta"
  ];
  var cab = document.querySelector(".perfil-cab");
  if (!cab || !window.CREDI_DB) return;
  var DB = window.CREDI_DB;

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function hora(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("es-CL", { day: "numeric", month: "short" }) + ", " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  var ICONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M19 20c0 1.5-2 2-5 2"/></svg>';

  // ---------- Botón y menú ----------
  var boton = document.createElement("button");
  boton.type = "button";
  boton.className = "ajustes-btn soporte-btn";
  boton.id = "soporte-btn";
  boton.setAttribute("aria-expanded", "false");
  boton.setAttribute("aria-label", "Soporte");
  boton.title = "Soporte";
  boton.innerHTML = ICONO + '<span>Soporte</span><b class="perfil-aviso-n" id="soporte-n" hidden></b>';
  var ajustes = cab.querySelector(".ajustes-btn");
  if (ajustes) ajustes.parentNode.insertBefore(boton, ajustes.nextSibling); else cab.appendChild(boton);

  var menu = document.createElement("div");
  menu.className = "soporte-menu";
  menu.id = "soporte-menu";
  menu.hidden = true;
  menu.setAttribute("role", "menu");
  menu.innerHTML =
    '<p class="soporte-tel">Llámanos: <b>' + TELEFONO + '</b></p>' +
    '<button type="button" role="menuitem" data-op="nuevo">Hablar con soporte</button>' +
    '<button type="button" role="menuitem" data-op="chats">Chats <small id="soporte-estado"></small></button>' +
    '<button type="button" role="menuitem" data-op="avisos">Notificaciones <b class="perfil-aviso-n" id="soporte-n2" hidden></b></button>' +
    '<button type="button" role="menuitem" data-op="emergencia" class="soporte-emergencia">Emergencias</button>' +
    '<button type="button" role="menuitem" data-op="sonido" class="soporte-sonido" id="soporte-sonido"></button>';
  cab.appendChild(menu);

  // ---------- Panel ----------
  var panel = document.createElement("section");
  panel.className = "soporte-panel";
  panel.id = "soporte-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Chat de soporte");
  panel.innerHTML =
    '<header class="sp-cab"><div><b id="sp-titulo">Soporte CREDIBARRIO</b><small id="sp-sub"></small></div>' +
    '<div class="sp-cab-acc"><button type="button" class="sp-terminar" id="sp-volver" hidden>← Chats</button>' +
    '<button type="button" class="sp-terminar" id="sp-terminar" hidden>Terminar chat</button>' +
    '<button type="button" class="sp-cerrar" id="sp-cerrar" aria-label="Cerrar">✕</button></div></header>' +
    '<div class="sp-alerta" id="sp-alerta" hidden></div>' +
    '<div class="sp-hilo" id="sp-hilo" aria-live="polite"></div>' +
    '<div class="sp-escribe" id="sp-escribe" aria-live="polite" hidden></div>' +
    '<div class="sp-valorar" id="sp-valorar" hidden></div>' +
    '<div class="sp-cerrada" id="sp-cerrada" hidden>Esta conversación está cerrada. <button type="button" class="rc-btn" id="sp-nuevo">Iniciar un chat nuevo</button></div>' +
    '<form class="sp-form" id="sp-form" novalidate><textarea id="sp-texto" maxlength="2000" rows="2" placeholder="Escribe tu mensaje… (Enter envía)"></textarea>' +
    '<button type="submit" class="rc-btn">Enviar</button></form>';
  document.body.appendChild(panel);

  var $ = function (id) { return document.getElementById(id); };
  // Vistas del panel: "chat" (conv = id), "chats" (historial), "avisos" (notificaciones), "emergencia" (menú de motivos)
  var vista = "chat", conv = null;

  function cuenta() { return DB.cuentaSoporte(); }
  function misConvs() { var c = cuenta(); return c ? DB.listarConversaciones(c.id).filter(function (x) { return x.tipo !== "interno"; }) : []; }
  function activaDe(tipo) { return misConvs().filter(function (x) { return x.estado === "activa" && (!tipo || x.tipo === tipo); })[0]; }
  // El contador es la cantidad de notificaciones sin leer: baja de a una al tocar cada notificación
  function noLeidos() { var c = cuenta(); return c ? DB.avisosSoporte(c.id).filter(function (a) { return a.nuevo; }).length : 0; }

  var clavesAntes = [], cuentaOida = null;
  function pintarAltavoz() {
    var S = window.CREDI_SONIDO, si = !S || S.activo(), b = $("soporte-sonido");
    if (!S) { b.hidden = true; return; }
    b.innerHTML = S.icono(si) + '<span>' + (si ? "Sonido activado" : "Sonido silenciado") + '</span>';
    b.classList.toggle("silenciado", !si);
    b.setAttribute("aria-pressed", String(!si));
    b.title = si ? "Silenciar los sonidos" : "Activar los sonidos";
  }
  function pintarContador() {
    var c = cuenta();
    boton.hidden = !c;
    if (!c) return;
    var avisos = DB.avisosSoporte(c.id).filter(function (a) { return a.nuevo; }), n = avisos.length, convs = misConvs();
    // Suena cuando llega algo nuevo del equipo (no al cargar la página ni al cambiar de cuenta):
    // sirena si viene de un chat de emergencia, gota si es del chat normal
    var claves = avisos.map(function (a) { return a.clave; });
    var llegan = cuentaOida === c.id ? avisos.filter(function (a) { return clavesAntes.indexOf(a.clave) < 0; }) : [];
    if (llegan.length && window.CREDI_SONIDO) {
      // Sirena solo cuando un ejecutivo toma la emergencia; los mensajes de la conversación suenan como un chat normal
      if (llegan.some(function (a) { return a.convTipo === "emergencia" && a.tipo === "tomado"; })) window.CREDI_SONIDO.emergencia(); else window.CREDI_SONIDO.gota();
    }
    cuentaOida = c.id; clavesAntes = claves;
    pintarAltavoz();
    [$("soporte-n"), $("soporte-n2")].forEach(function (b) { b.hidden = !n; b.textContent = n > 9 ? "9+" : String(n); });
    boton.classList.toggle("con-avisos", n > 0);
    boton.classList.toggle("emergencia", convs.some(function (x) { return x.tipo === "emergencia" && x.estado === "activa"; }));
    var cb = $("perfil-cuenta-btn");   // el menú «Mi cuenta» también avisa que hay mensajes de Soporte
    if (cb) cb.classList.toggle("con-avisos", n > 0);
    var act = convs.filter(function (x) { return x.estado === "activa"; }).length;
    $("soporte-estado").textContent = convs.length ? "(" + (act ? act + (act === 1 ? " activo" : " activos") : "historial") + ")" : "";
  }

  // Estado de conexión del chat: esperando ejecutivo / conectado con <nombre> / cerrado
  function estadoConexion(meta) {
    if (!meta || meta.estado === "cerrada") return '<span class="sp-punto off"></span>Chat cerrado' + (meta && meta.asignado ? " · te atendió " + esc(meta.asignado) : "");
    if (!meta.asignado) return '<span class="sp-punto espera"></span>Conectando con soporte<span class="sp-puntos"><i>.</i><i>.</i><i>.</i></span>';
    return '<span class="sp-punto on"></span>' + esc(meta.asignado) + ' · conectado';
  }

  function encabezado(titulo, sub, roja) {
    panel.classList.toggle("emergencia", !!roja);
    $("sp-titulo").textContent = titulo;
    $("sp-sub").innerHTML = sub;
  }
  function soloLista() { $("sp-escribe").hidden = true; escribeVisto = ""; $("sp-alerta").hidden = true; $("sp-terminar").hidden = true; $("sp-cerrada").hidden = true; $("sp-form").hidden = true; }

  function pintarPanel() {
    var c = cuenta();
    if (!c || panel.hidden) return;
    var hilo = $("sp-hilo");
    $("sp-volver").hidden = vista === "chats";
    if (vista === "avisos") {
      var avisos = DB.avisosSoporte(c.id), nuevos = avisos.filter(function (a) { return a.nuevo; });
      encabezado("Notificaciones de soporte", nuevos.length ? nuevos.length + (nuevos.length === 1 ? " sin leer · toca una para marcarla como leída" : " sin leer · toca cada una para marcarla como leída") : "Estás al día");
      soloLista();
      var fijos = avisos.filter(function (a) { return a.tipo === "activo"; });
      hilo.innerHTML = fijos.map(function (a) {
        return '<button type="button" class="sp-aviso fijo' + (a.convTipo === "emergencia" ? " emerg" : "") + '" data-conv="' + esc(a.conv) + '"><b>' + esc(a.texto) + '</b><span>Toca para continuar la conversación</span></button>';
      }).join("") + nuevos.map(function (a) {
        return '<div class="sp-aviso nuevo' + (a.convTipo === "emergencia" ? " emerg" : "") + '" role="button" tabindex="0" data-leer="' + esc(a.clave) + '" data-leer-conv="' + esc(a.conv) + '">' +
          '<b>' + esc(a.texto) + '</b><span>' + hora(a.fecha) + ' · toca para marcar como leída</span>' +
          '<button type="button" class="sp-ver" data-conv="' + esc(a.conv) + '" data-clave="' + esc(a.clave) + '">Ver chat</button></div>';
      }).join("") + (nuevos.length ? "" : '<p class="sp-vacio">No tienes notificaciones nuevas.</p>');
      return;
    }
    if (vista === "chats") {
      encabezado("Mis chats con soporte", "Historial: activos primero");
      soloLista();
      var convs = misConvs();
      hilo.innerHTML = '<button type="button" class="rc-btn sp-nuevo-btn" data-nuevo>+ Hablar con soporte</button>' + (convs.length ? convs.map(function (x) {
        var u = x.ultimo || {};
        return '<button type="button" class="sp-aviso' + (x.pendienteUsuario ? " nuevo" : "") + (x.tipo === "emergencia" ? " emerg" : "") + '" data-conv="' + esc(x.id) + '">' +
          '<b>' + (x.tipo === "emergencia" ? "Emergencia" + (x.motivo ? " · " + esc(x.motivo) : "") : "Chat de soporte") + ' · <span class="sp-estado ' + (x.estado === "activa" ? "act" : "") + '">' + (x.estado === "activa" ? "activo" : "cerrado") + '</span></b>' +
          '<span>' + hora(x.creadaEn || u.fecha) + (x.asignado ? " · " + esc(x.asignado) : (x.estado === "activa" ? " · esperando ejecutivo" : "")) + '</span>' +
          '<span>' + esc(u.texto || "Sin mensajes") + '</span></button>';
      }).join("") : '<p class="sp-vacio">Aún no tienes chats con soporte.</p>') +
      // (auditoría, punto 45) El dueño ve también los chats que abrió su equipo, cada uno a nombre de quien lo inició
      (function () {
        var cc = cuenta(); if (!cc || !cc.equipo) return "";
        var eq = DB.listarConversaciones(cc.id, true).filter(function (x) { return x.tipo !== "interno" && x.cuenta !== cc.id; });
        return eq.length ? '<p class="sp-sub">Chats de tu equipo</p>' + eq.map(function (x) { var u = x.ultimo || {};
          return '<button type="button" class="sp-aviso" data-conv-equipo="' + esc(x.id) + '"><b>' + esc(x.titulo || x.iniciadaPor || "Trabajador") + ' · <span class="sp-estado ' + (x.estado === "activa" ? "act" : "") + '">' + (x.estado === "activa" ? "activo" : "cerrado") + '</span></b>' +
            '<span>' + hora(x.creadaEn || u.fecha) + '</span><span>' + esc(u.texto || "Sin mensajes") + '</span></button>'; }).join("") : "";
      })();
      return;
    }
    if (vista === "emergencia") {
      var emerg = activaDe("emergencia"), otro = !emerg && activaDe();
      encabezado("EMERGENCIAS", "Elige qué está pasando: el equipo recibe una alerta inmediata", true);
      soloLista();
      $("sp-alerta").hidden = false;
      $("sp-alerta").innerHTML = 'Si es urgente, llama también al <b>' + TELEFONO + '</b>.';
      hilo.innerHTML = (emerg ? '<button type="button" class="sp-aviso emerg fijo" data-conv="' + esc(emerg.id) + '"><b>Continuar mi emergencia activa' + (emerg.motivo ? " · " + esc(emerg.motivo) : "") + '</b><span>' + (emerg.asignado ? "Te atiende " + esc(emerg.asignado) : "Esperando a un ejecutivo") + '</span></button>' : '') +
        (otro ? '<button type="button" class="sp-aviso fijo" data-conv="' + esc(otro.id) + '"><b>Tienes un chat de soporte abierto</b><span>Solo se puede tener un chat a la vez. Continúa ese chat o termínalo para abrir una emergencia.</span></button>' +
          '<button type="button" class="sp-motivo" data-terminar-otro="' + esc(otro.id) + '">Terminar el chat abierto y abrir una emergencia</button>' : '') +
        (emerg || otro ? '' : MOTIVOS.map(function (m) { return '<button type="button" class="sp-motivo" data-motivo="' + esc(m) + '">' + esc(m) + '</button>'; }).join(""));
      return;
    }
    // Vista de chat
    var meta = conv ? misConvs().filter(function (x) { return x.id === conv; })[0] : null;
    var tipo = meta ? meta.tipo : "normal", activa = !!meta && meta.estado === "activa";
    encabezado(tipo === "emergencia" ? "EMERGENCIA" : "Soporte CREDIBARRIO", estadoConexion(meta), tipo === "emergencia");
    $("sp-alerta").hidden = !(tipo === "emergencia" && activa);
    $("sp-alerta").innerHTML = (meta && meta.motivo ? '<b>' + esc(meta.motivo) + '</b> · ' : 'EMERGENCIA · ') + 'el equipo de soporte fue alertado y te responderá con prioridad. Si es urgente, llama al <b>' + TELEFONO + '</b>.';
    $("sp-terminar").hidden = !activa;
    $("sp-cerrada").hidden = activa;
    // Al terminar, el usuario valora la atención (se ve en el perfil del asistente en la base de datos)
    var val = $("sp-valorar");
    if (!activa && meta && meta.asignado && !meta.valoracion) {
      val.hidden = false;
      if (val.getAttribute("data-conv") !== conv) {
        val.setAttribute("data-conv", conv);
        val.innerHTML = '<p><b>¿Cómo te atendió ' + esc(meta.asignado) + '?</b></p><div class="sp-estrellas" role="radiogroup" aria-label="Valoración">' +
          [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" role="radio" aria-checked="false" data-estrella="' + n + '" title="' + n + (n === 1 ? " estrella" : " estrellas") + '">★</button>'; }).join("") +
          '</div><textarea id="sp-val-txt" rows="2" maxlength="300" placeholder="Comentario (opcional)"></textarea><button type="button" class="rc-btn" id="sp-val-enviar" disabled>Enviar valoración</button>';
      }
    } else if (!activa && meta && meta.valoracion) {
      val.hidden = false; val.removeAttribute("data-conv");
      val.innerHTML = '<p class="sp-val-ok">Gracias por tu valoración: ' + "★★★★★".slice(0, meta.valoracion.estrellas) + '<span>' + "★★★★★".slice(meta.valoracion.estrellas) + '</span></p>';
    } else { val.hidden = true; val.removeAttribute("data-conv"); }
    $("sp-form").hidden = !activa;
    var alFondo = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 40;
    var msgs = conv ? DB.mensajesDe(conv) : [];
    hilo.innerHTML = msgs.map(function (m) {
      if (m.de === "sistema") return '<p class="sp-sistema">' + esc(m.texto) + ' · ' + hora(m.fecha) + '</p>';
      return '<article class="sp-msg ' + (m.de === "usuario" ? "mio" : "suyo") + '"><header><b>' + esc(m.de === "usuario" ? "Tú" : m.autor) + '</b> ' + hora(m.fecha) + '</header><p>' + esc(m.texto) + '</p></article>';
    }).join("") + (activa && !meta.asignado ? '<p class="sp-vacio">Mientras un ejecutivo toma tu chat, ya puedes escribir qué necesitas.</p>' : '');
    if (alFondo) hilo.scrollTop = hilo.scrollHeight;
    if (meta) DB.marcarLeida(conv, "usuario");
    escribeVisto = null;
    pintarEscribe();
    pintarContador();
  }

  // "Escribiendo…" del ejecutivo (con puntos en movimiento)
  var PUNTOS = '<span class="escribe-puntos" aria-hidden="true"><i></i><i></i><i></i></span>';
  var escribeVisto = "";
  function pintarEscribe() {
    var x = !panel.hidden && vista === "chat" && conv ? DB.escribiendo(conv, "usuario") : null;
    var clave = x ? x.nombre : "";
    if (clave === escribeVisto) return;
    escribeVisto = clave;
    $("sp-escribe").hidden = !x;
    $("sp-escribe").innerHTML = x ? "<b>" + esc(x.nombre || "Soporte") + "</b> está escribiendo" + PUNTOS : "";
  }
  setInterval(pintarEscribe, 1000);
  // El usuario avisa que está escribiendo: se renueva cada 2,5 s y se apaga a los 4 s sin teclear
  var marcado = 0, apagar = null;
  function avisarEscribiendo(activo) {
    if (!conv) return;
    clearTimeout(apagar);
    if (activo) {
      if (Date.now() - marcado > 2500) { marcado = Date.now(); DB.marcarEscribiendo(conv, "usuario", (cuenta() || {}).nombre, true); }
      apagar = setTimeout(function () { avisarEscribiendo(false); }, 4000);
    } else if (marcado) { marcado = 0; DB.marcarEscribiendo(conv, "usuario", "", false); }
  }

  function abrir(v, convId) {
    if (conv && conv !== convId) avisarEscribiendo(false);
    vista = v; conv = convId || null;
    menu.hidden = true; boton.setAttribute("aria-expanded", "false");
    // (19-nov-2026) En pantalla completa solo se dibuja lo que está dentro del elemento a pantalla completa:
    // el panel se cuelga ahí para que se vea, y no quede abierto pero invisible.
    var pc = document.fullscreenElement;
    var lugar = pc && pc !== document.documentElement && pc !== document.body ? pc : document.body;
    if (panel.parentNode !== lugar) lugar.appendChild(panel);
    panel.hidden = false;
    pintarPanel();
    var hilo = $("sp-hilo");
    hilo.scrollTop = v === "chat" ? hilo.scrollHeight : 0;
    if (v === "chat" && !$("sp-form").hidden) $("sp-texto").focus();
  }
  // Hablar con soporte: si ya hay un chat activo se continúa; si no, se abre uno nuevo (el equipo lo ve al instante)
  function hablar() {
    var c = cuenta();
    if (!c) return;
    var act = activaDe();
    abrir("chat", act ? act.id : DB.abrirConversacion({ cuenta: c.id, tipo: "normal", de: "usuario", autor: c.titulo || c.nombre }));
  }
  // Abrir el chat con una persona de Soporte
  window.CREDI_SOPORTE_ABRIR = hablar;

  // Abre el menú de Soporte junto a otro botón (en el perfil se llega desde «Mi cuenta → Soporte»)
  window.CREDI_SOPORTE_MENU = function (ancla) { abrirMenuSoporte(ancla || boton, true); };
  boton.addEventListener("click", function (e) {
    e.stopPropagation();
    abrirMenuSoporte(boton, menu.hidden);
  });
  function abrirMenuSoporte(ancla, abrirMenu) {
    menu.hidden = !abrirMenu;
    boton.setAttribute("aria-expanded", String(abrirMenu));
    if (abrirMenu) {
      pintarContador();
      var r = ancla.getBoundingClientRect();
      var topDeseado = Math.round(r.bottom + 8), derDeseado = Math.max(10, Math.round(window.innerWidth - r.right));
      menu.style.top = topDeseado + "px";
      menu.style.right = derDeseado + "px";
      menu.style.left = ""; menu.style.maxHeight = "";
      // Si el menú queda dentro de un contenedor con desenfoque (la cabecera del perfil), «fixed» se mide desde ese
      // contenedor y no desde la pantalla: se corrige la diferencia y se mantiene completo dentro de la pantalla
      var m = menu.getBoundingClientRect();
      menu.style.top = (topDeseado + (topDeseado - m.top)) + "px";
      menu.style.right = (derDeseado + (m.right - (window.innerWidth - derDeseado))) + "px";
      m = menu.getBoundingClientRect();
      if (m.left < 8) menu.style.right = (parseFloat(menu.style.right) - (8 - m.left)) + "px";
      m = menu.getBoundingClientRect();
      if (m.bottom > window.innerHeight - 8) { menu.style.maxHeight = Math.max(160, window.innerHeight - m.top - 12) + "px"; menu.style.overflowY = "auto"; }
    }
  }
  menu.addEventListener("click", function (e) {
    var b = e.target.closest("[data-op]");
    if (!b) return;
    var op = b.getAttribute("data-op");
    if (op === "sonido") {
      if (!window.CREDI_SONIDO) return;
      window.CREDI_SONIDO.activar(!window.CREDI_SONIDO.activo());
      pintarAltavoz();
      window.CREDI_SONIDO.gota();   // muestra cómo suena al activarlo
      return;
    }
    if (op === "nuevo") hablar();
    else abrir(op === "avisos" ? "avisos" : op === "emergencia" ? "emergencia" : "chats");
  });
  document.addEventListener("click", function (e) {
    if (!menu.hidden && !e.target.closest("#soporte-menu, #soporte-btn")) { menu.hidden = true; boton.setAttribute("aria-expanded", "false"); }
  });
  $("sp-cerrar").addEventListener("click", function () { avisarEscribiendo(false); panel.hidden = true; pintarEscribe(); });
  $("sp-volver").addEventListener("click", function () { abrir("chats"); });
  $("sp-nuevo").addEventListener("click", hablar);
  $("sp-terminar").addEventListener("click", function () {
    if (conv && confirm("¿Terminar este chat? Ya no podrás seguir escribiendo en él.")) { DB.cerrarConversacion(conv, cuenta().nombre, "usuario"); pintarPanel(); }
  });
  $("sp-hilo").addEventListener("click", function (e) {
    // (auditoría, punto 45) Chat de un trabajador: el dueño lo lee (no escribe en nombre de otro)
    var eqb = e.target.closest("[data-conv-equipo]");
    if (eqb) {
      var msgs = DB.mensajesDe(eqb.getAttribute("data-conv-equipo")) || [];
      $("sp-hilo").innerHTML = '<button type="button" class="sp-motivo" data-volver-chats>← Volver a mis chats</button>' + msgs.map(function (x) {
        return '<p class="sp-sub"><b>' + esc(x.autor || "") + '</b> · ' + hora(x.fecha) + '</p><p>' + esc(x.texto) + '</p>'; }).join("");
      return;
    }
    if (e.target.closest("[data-volver-chats]")) { pintarPanel(); return; }
    var b = e.target.closest("[data-conv]"), n = e.target.closest("[data-nuevo]"), m = e.target.closest("[data-motivo]"), l = e.target.closest("[data-leer]"), to = e.target.closest("[data-terminar-otro]");
    if (to) {
      if (confirm("¿Terminar el chat abierto para poder abrir una emergencia?")) { DB.cerrarConversacion(to.getAttribute("data-terminar-otro"), (cuenta() || {}).nombre, "usuario"); pintarPanel(); }
      return;
    }
    // Notificación: se marca como leída (desaparece y el contador baja en uno); «Ver chat» además abre su chat
    if (b && b.getAttribute("data-clave")) DB.marcarAvisoSoporte(b.getAttribute("data-conv"), b.getAttribute("data-clave"));
    if (b) abrir("chat", b.getAttribute("data-conv"));
    else if (l) { DB.marcarAvisoSoporte(l.getAttribute("data-leer-conv"), l.getAttribute("data-leer")); pintarPanel(); pintarContador(); }
    else if (n) hablar();
    else if (m) {
      var c = cuenta(), motivo = m.getAttribute("data-motivo");
      if (!confirm("¿Abrir una emergencia por «" + motivo + "»? El equipo recibirá una alerta inmediata.")) return;
      abrir("chat", DB.abrirConversacion({ cuenta: c.id, tipo: "emergencia", de: "usuario", autor: c.titulo || c.nombre, motivo: motivo }));
      if (window.CREDI_SONIDO) window.CREDI_SONIDO.emergencia();
    }
  });

  $("sp-hilo").addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-leer]")) { e.preventDefault(); e.target.click(); }
  });
  var estrellasElegidas = 0;
  $("sp-valorar").addEventListener("click", function (e) {
    var s = e.target.closest("[data-estrella]");
    if (s) {
      estrellasElegidas = +s.getAttribute("data-estrella");
      this.querySelectorAll("[data-estrella]").forEach(function (b) { var on = +b.getAttribute("data-estrella") <= estrellasElegidas; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(+b.getAttribute("data-estrella") === estrellasElegidas)); });
      $("sp-val-enviar").disabled = false;
    }
    if (e.target.id === "sp-val-enviar" && conv && estrellasElegidas) {
      DB.valorarConversacion(conv, estrellasElegidas, ($("sp-val-txt") || {}).value);
      estrellasElegidas = 0;
      pintarPanel();
    }
  });
  $("sp-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var c = cuenta(), texto = $("sp-texto").value.trim();
    if (!c || !texto || !conv) return;
    clearTimeout(apagar); marcado = 0;
    // (auditoría, punto 47) El cuadro se vacía solo si el mensaje se envió: si falla, el texto queda para reintentar
    try { DB.enviarMensaje({ conv: conv, de: "usuario", autor: c.titulo || c.nombre, texto: texto }); }
    catch (err) { alert(err.message); return; }
    $("sp-texto").value = "";
    pintarPanel();
    $("sp-hilo").scrollTop = $("sp-hilo").scrollHeight;
  });
  $("sp-texto").addEventListener("input", function () { avisarEscribiendo(!!this.value.trim()); });
  $("sp-texto").addEventListener("blur", function () { avisarEscribiendo(false); });
  $("sp-texto").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("sp-form").requestSubmit(); }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") menu.hidden = true; });

  // Tiempo real: lo que escribe el equipo aparece al instante
  window.addEventListener("storage", function () { pintarContador(); pintarPanel(); });
  window.addEventListener("hashchange", function () {
    if (!document.body.classList.contains("ver-perfil")) { panel.hidden = true; menu.hidden = true; }
    pintarContador();
  });
  DB.listo.then(pintarContador);
})();
