// ===== Simulación de 10 negocios usando CREDIBARRIO a la vez (herramienta de taller: NO se publica) =====
// Se corre en el navegador con el sitio en modo local (configuración «credibarrio-sin-nube», puerto 5512): NO toca Firebase.
// Diez dueños se registran, completan su negocio, cargan productos, registran a su cliente (y al cliente del negocio
// vecino, para probar la relación entre negocios), abren turno y caja, venden por la caja real, reciben pedidos de sus
// clientes, los preparan y entregan, emiten la tarjeta QR del cliente, anotan fiados y abonos, cierran caja dos veces
// (debe quedar un solo arqueo) y abren todas las secciones de la app como dueño y como cliente. Las operaciones de los
// diez negocios se hacen intercaladas, ronda por ronda, como si todos usaran el sitio al mismo tiempo.
// Al terminar deja el informe en window.SIM: ok (comprobaciones correctas), fallas (lo que no cuadró) y errores (de JavaScript).
(async function () {
  var DB = window.CREDI_DB, NU = DB.nucleo, IR = window.CREDI_PERFIL_IR;
  var R = { ok: 0, fallas: [], errores: [], negocios: [] };
  var esp = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  window.confirm = function () { return true; };
  window.prompt = function (m, d) { return d || "ok"; };
  window.alert = function (m) { R.fallas.push("Alerta en pantalla: " + m); };
  window.addEventListener("error", function (e) { R.errores.push("JS: " + e.message + " (" + String(e.filename || "").split("/").pop() + ":" + e.lineno + ")"); });
  window.addEventListener("unhandledrejection", function (e) { R.errores.push("Promesa: " + ((e.reason && e.reason.message) || e.reason)); });
  function dv(n) { var s = 0, m = 2; String(n).split("").reverse().forEach(function (c) { s += +c * m; m = m === 7 ? 2 : m + 1; }); var r = 11 - s % 11; return r === 11 ? "0" : r === 10 ? "K" : String(r); }
  function rut(b) { return b + "-" + dv(b); }
  function ok(nombre, cond, det) { if (cond) R.ok++; else R.fallas.push(nombre + (det ? " → " + det : "")); }
  async function paso(nombre, fn) { try { return await fn(); } catch (e) { R.fallas.push(nombre + " → " + e.message); return null; } }
  function modal() { return [].slice.call(document.querySelectorAll(".mdl-velo")).pop(); }
  function cerrarModales() { document.querySelectorAll(".mdl-velo").forEach(function (v) { v.remove(); }); }
  var FIRMA = (function () { var c = document.createElement("canvas"); c.width = 160; c.height = 50; var x = c.getContext("2d"); x.lineWidth = 2; x.beginPath(); x.moveTo(5, 40); x.bezierCurveTo(40, 0, 80, 50, 155, 12); x.stroke(); return c.toDataURL("image/png"); })();
  var NOMBRES = ["Almacén Las Rosas", "Minimarket El Sol", "Botillería Don Lucho", "Panadería La Espiga", "Verdulería Doña Ana",
    "Ferretería El Clavo", "Almacén Santa Marta", "Kiosko La Esquina", "Carnicería El Novillo", "Bazar Los Andes"];
  var DUENOS = ["Rosa Muñoz", "Sergio Pino", "Luis Tapia", "Elena Rojas", "Ana Fuentes", "Pedro Soto", "Marta Vega", "Jorge Lagos", "Nora Silva", "Iván Reyes"];
  var N = 10, S = [];
  var marca = Date.now().toString().slice(-4);

  // ---------- Ronda 1: los diez dueños crean su cuenta ----------
  for (var i = 0; i < N; i++) {
    var id = DB.nuevoIdNegocio(), rd = rut(12000000 + i * 731517 + 4823 + (+marca));
    var r1 = await paso("Registro del dueño " + (i + 1), function () {
      return DB.registrarNegocio({ id: id, nombre: DUENOS[i], rut: rd, correo: "dueno" + i + "." + marca + "@prueba.test", telefono: "9" + (71234560 + i), clave: "Clave1234" + i });
    });
    S.push({ i: i, neg: r1 ? r1.id : null, rutD: rd, dueno: DUENOS[i], nombre: NOMBRES[i] });
  }
  S = S.filter(function (x) { return x.neg; });
  ok("Se registraron los 10 dueños", S.length === N, S.length + " de " + N);

  // ---------- Ronda 2: cada dueño completa su negocio, horario, tienda y productos ----------
  var DIAS = [1, 2, 3, 4, 5, 6, 7].map(function (d) { return { dia: d, abre: "00:00", cierra: "23:59", cerrado: false }; });
  S.forEach(function (s) {
    DB.abrirSesion(s.neg);
    paso("Configurar " + s.nombre, function () {
      return DB.configurarNegocio(s.neg, { nombre: s.nombre, tipoSociedad: "Sociedad de responsabilidad limitada (Ltda.)", rutNegocio: rut(76100000 + s.i * 413297 + 771 + (+marca)),
        giro: { codigo: "472101", glosa: "Venta al por menor de alimentos" }, direccion: "Calle " + (s.i + 1) + " número 100", region: "Valparaíso", comuna: "Viña del Mar",
        telefono: "9" + (81234560 + s.i), representante: { nombre: s.dueno, rut: s.rutD } });
    });
    paso("Horario de " + s.nombre, function () { DB.guardarDatoNegocio(s.neg, "horarios", DIAS); DB.guardarDatoNegocio(s.neg, "tienda", { activa: true, modo: "abierta", preparacion: 30, ocultos: [] }); DB.guardarDatoNegocio(s.neg, "tipoNegocio", "productos"); });
    paso("Productos de " + s.nombre, function () {
      DB.guardarInventario(s.neg, [["Pan amasado", "PANADERÍA", 1500], ["Leche entera 1 L", "LÁCTEOS", 1190], ["Arroz 1 kg", "ABARROTES", 1690], ["Bebida 1,5 L", "BEBIDAS", 1990], ["Huevos docena", "ABARROTES", 3990], ["Producto propio " + s.i, "OTROS", 1000 + s.i * 100]]
        .map(function (x, k) { return { sku: "SKU-" + (1001 + k), nombre: x[0], categoria: x[1], valor: x[2], costo: Math.round(x[2] * .65), stock: 50, creado: new Date().toISOString(), bitacora: [] }; }), 1007);
    });
  });

  // ---------- Ronda 3: cada negocio registra a su cliente (con contrato) y al cliente del vecino (sin contrato) ----------
  S.forEach(function (s) { s.rutC = rut(17000000 + s.i * 517331 + 2711 + (+marca)); s.correoC = "cliente" + s.i + "." + marca + "@prueba.test"; s.telC = "9" + (61234560 + s.i); s.nomC = ["Cliente", "Número " + (s.i + 1)]; });
  S.forEach(function (s) {
    DB.abrirSesion(s.neg);
    paso("Registrar cliente en " + s.nombre, function () {
      return DB.guardarClienteDeNegocio(s.neg, { rut: s.rutC, nombre: s.nomC[0], apellido: s.nomC[1], correo: s.correoC, telefono: s.telC, monto: 150000, credito: "si", firma: { rut: s.rutC, imagen: FIRMA } });
    });
  });
  S.forEach(function (s) {
    var v = S[(s.i + 1) % S.length];
    DB.abrirSesion(v.neg);
    paso("Cliente " + (s.i + 1) + " también en " + v.nombre, function () {
      return DB.guardarClienteDeNegocio(v.neg, { rut: s.rutC, nombre: s.nomC[0], apellido: s.nomC[1], correo: s.correoC, telefono: s.telC, monto: 50000, sinContrato: true });
    });
  });

  // ---------- Ronda 4: los clientes activan su cuenta ----------
  for (var j = 0; j < S.length; j++) {
    var s4 = S[j];
    var c4 = await paso("Cuenta del cliente " + (j + 1), function () { return DB.registrarCliente({ negocioId: s4.neg, rut: s4.rutC, nombre: s4.nomC.join(" "), correo: s4.correoC, telefono: s4.telC, clave: "Cliente123" + j }); });
    s4.cli = c4 ? c4.id : null;
  }
  ok("Los 10 clientes activaron su cuenta", S.every(function (s) { return s.cli; }));

  // ---------- Ronda 5: cada dueño abre turno, se asigna la caja y vende por la caja real ----------
  async function vender(sku) {
    var c = document.getElementById("cx-cod"); if (!c) throw new Error("La caja no está abierta");
    c.value = sku; c.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await esp(300);
    var med = document.getElementById("cx-medio"); if (med) { med.value = "Efectivo"; med.dispatchEvent(new Event("change", { bubbles: true })); }
    document.getElementById("cx-cobrar").click(); await esp(250);
    // (auditoría 28-nov-2026) Toda venta pide confirmación: se confirma como lo haría el cajero
    var conf = document.querySelector("[data-cx-conf]"); if (conf) conf.click();
    await esp(700);
    var m = modal(), t = m && m.querySelector("h2") ? m.querySelector("h2").textContent : ""; cerrarModales();
    var e = document.getElementById("cx-error"); if (e && e.textContent.trim()) throw new Error(e.textContent.trim());
    return t;
  }
  for (var k = 0; k < S.length; k++) {
    var s5 = S[k];
    DB.abrirSesion(s5.neg); IR("turno"); await esp(400);
    await paso("Turno de " + s5.nombre, function () { DB.abrirTurnoTrabajo(s5.neg, s5.dueno, [{ id: "ADMIN", nombre: s5.dueno, rut: s5.rutD }]); IR("turno"); });
    await esp(400);
    await paso("Asignarse la caja en " + s5.nombre, async function () {
      var b = document.querySelector('[data-tt-asignar="0"]'); if (!b) throw new Error("No aparece «Asignar punto de venta» para el administrador");
      b.click(); await esp(350); var m = modal();
      m.querySelector("#pv-fondo").value = "20000"; m.querySelector("#pv-clave").value = "Clave1234" + s5.i; m.querySelector("form button[type=submit]").click(); await esp(700);
      var e = m.isConnected ? m.querySelector("#pv-err").textContent : ""; cerrarModales(); if (e) throw new Error(e);
    });
    var n5 = DB.sesionActual(), p5 = (n5.puestos || [])[0];
    ok("Sesión de caja con ID C+fecha+puesto en " + s5.nombre, p5 && /^C\d{4}-01$/.test(p5.sesion || ""), p5 && p5.sesion);
    s5.sesion = p5 && p5.sesion;
    IR("caja"); await esp(500);
    var v1 = await paso("Venta 1 en " + s5.nombre, function () { return vender("SKU-1001"); });
    var v2 = await paso("Venta 2 en " + s5.nombre, function () { return vender("SKU-1006"); });
    ok("Ventas cobradas en " + s5.nombre, /cobrada/.test(v1 || "") && /cobrada/.test(v2 || ""), v1 + " / " + v2);
  }

  // ---------- Ronda 6: los clientes hacen pedidos para retiro ----------
  var retiro = new Date(Date.now() + 45 * 60000); retiro.setSeconds(0, 0);
  if (retiro.getHours() === 23 && retiro.getMinutes() > 20) retiro = new Date(retiro.getTime() + 3600000);
  for (var p6 = 0; p6 < S.length; p6++) {
    var s6 = S[p6]; if (!s6.cli) continue;
    DB.abrirSesionCliente(s6.cli);
    var ped = await paso("Pedido del cliente " + (p6 + 1), function () { return DB.crearPedido(s6.neg, [{ sku: "SKU-1003", cantidad: 2 }, { sku: "SKU-1004", cantidad: 1 }], "Sin bolsa, por favor", retiro.toISOString()); });
    s6.pedido = ped && ped.id;
    ok("El cliente " + (p6 + 1) + " ve su pedido", s6.pedido && DB.pedidosDeCliente(s6.cli).some(function (x) { return x.id === s6.pedido; }));
    // Un pedido al negocio vecino (relación cliente ↔ dos negocios)
    var vec = S[(p6 + 1) % S.length];
    await paso("Pedido del cliente " + (p6 + 1) + " al negocio vecino", function () { return DB.crearPedido(vec.neg, [{ sku: "SKU-1002", cantidad: 1 }], "", retiro.toISOString()); });
  }
  DB.cerrarSesionCliente && DB.cerrarSesionCliente();

  // ---------- Ronda 7: cada negocio prepara y entrega el pedido (pantalla real de Pedidos) ----------
  for (var q7 = 0; q7 < S.length; q7++) {
    var s7 = S[q7]; if (!s7.pedido) continue;
    DB.abrirSesion(s7.neg);
    var stock0 = DB.inventarioDe(s7.neg).items.filter(function (x) { return x.sku === "SKU-1003"; })[0].stock;
    var ap0 = (DB.stockApartado(s7.neg) || {})["SKU-1003"] || 0;
    ok("Stock apartado por el pedido en " + s7.nombre, ap0 === 2, "apartado " + ap0);
    // (auditoría 28-nov-2026) «Listo» exige todo recolectado: sin recolectar, la base lo rechaza
    var errListo = ""; try { DB.cambiarEstadoPedido(s7.neg, s7.pedido, "preparacion", s7.dueno); DB.cambiarEstadoPedido(s7.neg, s7.pedido, "listo", s7.dueno); } catch (eL) { errListo = eL.message; }
    ok("Sin recolectar no se puede dejar listo (" + s7.nombre + ")", /recolectar/.test(errListo), errListo);
    await paso("Recolectar y dejar listo en " + s7.nombre, function () {
      var pd = DB.pedidosDeNegocio(s7.neg).filter(function (x) { return x.id === s7.pedido; })[0];
      pd.items.forEach(function (z) { DB.recolectarItemPedido(s7.neg, s7.pedido, z.sku, true, s7.dueno); });
      DB.cambiarEstadoPedido(s7.neg, s7.pedido, "listo", s7.dueno);
    });
    IR("pedidos"); await esp(500);
    await paso("Entregar pedido en " + s7.nombre, async function () {
      var b = null;
      for (var t7 = 0; t7 < 10 && !b; t7++) { b = document.querySelector('[data-pk="retirado"][data-pk-id="' + s7.pedido + '"]'); if (!b) { IR("pedidos"); await esp(300); } }
      if (!b) throw new Error("No aparece el botón para entregar el pedido " + s7.pedido);
      b.click(); await esp(700);   // «Entregar en caja»: el pedido pasa a la caja
      var med7 = document.getElementById("cx-medio"); if (!med7) throw new Error("La caja no se abrió con el pedido " + s7.pedido);
      med7.value = "Efectivo"; med7.dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("cx-cobrar").click(); await esp(300);
      var conf7 = document.querySelector("[data-cx-conf]"); if (!conf7) throw new Error("No apareció la confirmación del cobro: " + ((document.getElementById("cx-error") || {}).textContent || ""));
      conf7.click(); await esp(700); cerrarModales();
    });
    var pf = DB.pedidosDeNegocio(s7.neg).filter(function (x) { return x.id === s7.pedido; })[0];
    ok("Pedido entregado en " + s7.nombre, pf && pf.estado === "retirado", pf && pf.estado);
    var st1 = DB.inventarioDe(s7.neg).items.filter(function (x) { return x.sku === "SKU-1003"; })[0].stock;
    ok("Stock descontado al entregar en " + s7.nombre, st1 === stock0 - 2, stock0 + " → " + st1);
    ok("Sin stock apartado después de entregar en " + s7.nombre, !((DB.stockApartado(s7.neg) || {})["SKU-1003"]));
    var movs = (DB.clientesDeNegocio(s7.neg).filter(function (c) { return c.id === s7.cli; })[0] || {}).movs || {};
    var vp = (movs.compras || []).filter(function (x) { return x.pickup === s7.pedido; })[0];
    ok("Venta del pedido registrada en el cliente de " + s7.nombre, !!vp);
    ok("La venta del pedido lleva la sesión de caja en " + s7.nombre, vp && vp.sesionCaja === s7.sesion, vp && vp.sesionCaja);
    DB.abrirSesionCliente(s7.cli);
    var vistoCli = DB.pedidosDeCliente(s7.cli).filter(function (x) { return x.id === s7.pedido; })[0];
    ok("El cliente ve su pedido como retirado (" + s7.nombre + ")", vistoCli && vistoCli.estado === "retirado", vistoCli && vistoCli.estado);
  }

  // ---------- Ronda 8: tarjeta QR del cliente y lector ----------
  S.forEach(function (s) {
    if (!s.cli) return;
    DB.abrirSesion(s.neg);
    var t = null; try { t = DB.emitirTarjeta(s.cli, s.dueno, "Emisión") ; } catch (e) { R.fallas.push("Emitir tarjeta en " + s.nombre + " → " + e.message); }
    var num = t && (t.numero || (t.tarjeta && t.tarjeta.numero)) || ((DB.tarjetaDe(s.cli) || {}).numero);
    ok("El lector QR reconoce la tarjeta del cliente de " + s.nombre, num && DB.clientePorTarjeta("CREDIBARRIO:TK:" + num) && DB.clientePorTarjeta("CREDIBARRIO:TK:" + num).id === s.cli, num);
  });

  // ---------- Ronda 9: fiado y abono, y la deuda cuadra en todos lados ----------
  S.forEach(function (s) {
    if (!s.cli) return;
    DB.abrirSesion(s.neg);
    var c = DB.clientesDeNegocio(s.neg).filter(function (x) { return x.id === s.cli; })[0]; if (!c) return;
    var mv = JSON.parse(JSON.stringify(c.movs || { compras: [], pagos: [] }));
    mv.compras = (mv.compras || []).concat([{ id: "V-F" + s.i + marca, fecha: new Date().toISOString(), total: 12000, medio: "Crédito F", credito: 12000, cuotas: 2, periodo: "Mensual", asistente: s.dueno, items: [{ sku: "SKU-1005", nombre: "Huevos docena", cantidad: 3, valor: 4000 }] }]);
    mv.pagos = (mv.pagos || []).concat([{ id: "P-" + s.i + marca, fecha: new Date().toISOString(), monto: 5000, medio: "Efectivo", registradoPor: s.dueno }]);
    paso("Fiado y abono en " + s.nombre, function () { DB.guardarMovimientos(s.neg, s.cli, mv); });
    var d = DB.deudaDe(s.neg, s.cli), calc = NU.deuda(mv).deuda;
    ok("Deuda del cliente cuadra (base = núcleo) en " + s.nombre, d === calc, d + " vs " + calc);
    ok("Deuda esperada de $7.000 en " + s.nombre, d === 7000, String(d));
    DB.abrirSesionCliente(s.cli);
    var cli = DB.sesionCliente(), fila = cli && (cli.detalleNegocios || []).filter(function (x) { return x.id === s.neg; })[0];
    ok("El cliente ve la misma deuda en su cuenta (" + s.nombre + ")", fila && Number(fila.deuda) === d, fila && fila.deuda);
  });

  // ---------- Ronda 10: cierre de caja (dos clics: un solo arqueo con el ID de la sesión) ----------
  for (var c10 = 0; c10 < S.length; c10++) {
    var s10 = S[c10]; DB.abrirSesion(s10.neg); IR("turno"); await esp(400);
    await paso("Cierre de caja en " + s10.nombre, async function () {
      var b = document.querySelector('[data-pv-quitar="1"]'); if (!b) throw new Error("No aparece «Arqueo y cerrar sesión»");
      b.click(); await esp(350); var m = modal();
      m.querySelector("#cc-clave").value = "Clave1234" + s10.i; m.querySelector("#cc-p1 button[type=submit]").click(); await esp(600);
      m.querySelector("#cc-nota").value = "Cierre de la simulación";
      var bc = m.querySelector("#cc-cerrar"); bc.click(); bc.click(); await esp(400); cerrarModales();
    });
    var cs = (DB.sesionActual().cierres || []).filter(function (x) { return x.sesion === s10.sesion || x.id === s10.sesion; });
    ok("Un solo arqueo con el ID " + s10.sesion + " en " + s10.nombre, cs.length === 1, cs.length + " arqueos");
    ok("El arqueo es del administrador (ADMIN) en " + s10.nombre, cs[0] && cs[0].trabajadorId === "ADMIN");
  }

  // ---------- Ronda 11: cada negocio tiene solo su información ----------
  S.forEach(function (s) {
    var n = (DB.listarNegocios ? DB.listarNegocios() : []).filter(function (x) { return x.id === s.neg; })[0];
    var inv = DB.inventarioDe(s.neg).items, propio = inv.filter(function (x) { return /^Producto propio /.test(x.nombre); });
    ok("Productos propios solo del negocio " + s.nombre, propio.length === 1 && propio[0].nombre === "Producto propio " + s.i);
    var cl = DB.clientesDeNegocio(s.neg).map(function (c) { return c.id; }), vecino = S[(s.i - 1 + S.length) % S.length];
    ok("Clientes de " + s.nombre + ": el suyo y el del vecino, nada más", cl.length === 2 && cl.indexOf(s.cli) >= 0 && cl.indexOf(vecino.cli) >= 0, cl.join(", "));
    var tp = DB.tiendaPublica(s.neg);
    ok("Tienda en línea de " + s.nombre + " con sus 6 productos", tp && tp.catalogo && tp.catalogo.length === 6, tp && tp.catalogo && tp.catalogo.length);
    DB.abrirSesion(s.neg);
    var most = DB.sesionActual().mostrador || [];
    ok("Ventas de caja de " + s.nombre + " son solo suyas", most.length === 2 && most.every(function (v) { return v.asistenteId === "ADMIN" && v.sesionCaja === s.sesion; }), most.map(function (v) { return v.id + "/" + v.sesionCaja; }).join(" "));
  });

  // ---------- Ronda 12: dos dispositivos cambian la misma lista a la vez (la base junta los cambios) ----------
  var base = [{ id: "V-1", total: 100 }], dispA = base.concat([{ id: "V-2", total: 200 }]), dispB = base.concat([{ id: "V-3", total: 300 }]);
  var junta = DB.fusionar(base, dispA, dispB);
  ok("Dos cajas venden a la vez: no se pierde ninguna venta", junta.length === 3 && ["V-1", "V-2", "V-3"].every(function (x) { return junta.some(function (v) { return v.id === x; }); }), JSON.stringify(junta));
  var pBase = [{ id: "PV1-a", n: 1, cajero: "A", reservas: {} }, { id: "PV2-b", n: 2, cajero: "B", reservas: {} }];
  var pA = [{ id: "PV1-a", n: 1, cajero: "A", reservas: { "SKU-1": 2 } }, pBase[1]], pB = [pBase[0], { id: "PV2-b", n: 2, cajero: "B", reservas: { "SKU-2": 1 } }];
  var pJ = DB.fusionar(pBase, pA, pB);
  ok("Dos cajeros cambian su canasta a la vez: se guardan ambas", pJ.length === 2 && pJ[0].reservas["SKU-1"] === 2 && pJ[1].reservas["SKU-2"] === 1, JSON.stringify(pJ));

  // ---------- Ronda 13: todas las secciones abren, como dueño y como cliente ----------
  for (var u = 0; u < S.length; u++) {
    var s13 = S[u]; DB.abrirSesion(s13.neg); IR("resumen"); await esp(300);
    var ids = [].map.call(document.querySelectorAll("#perfil-menu a[data-perfil]:not(.menu-dev)"), function (a) { return a.getAttribute("data-perfil"); });
    for (var z = 0; z < ids.length; z++) {
      var antes = R.errores.length; try { window.CREDI_IR("perfil-" + ids[z]); } catch (ex) { R.errores.push(ids[z] + ": " + ex.message); }
      await esp(120);
      if (R.errores.length > antes) R.fallas.push("La sección «" + ids[z] + "» de " + s13.nombre + " tuvo errores");
      else R.ok++;
    }
    if (s13.cli) {
      DB.abrirSesionCliente(s13.cli); IR("resumen"); await esp(300);
      var idsC = [].map.call(document.querySelectorAll("#perfil-menu a[data-perfil]:not(.menu-dev)"), function (a) { return a.getAttribute("data-perfil"); });
      for (var y = 0; y < idsC.length; y++) {
        var a2 = R.errores.length; try { window.CREDI_IR("perfil-" + idsC[y]); } catch (ex2) { R.errores.push(idsC[y] + ": " + ex2.message); }
        await esp(120);
        if (R.errores.length > a2) R.fallas.push("La sección del cliente «" + idsC[y] + "» (" + s13.nombre + ") tuvo errores"); else R.ok++;
      }
      DB.cerrarSesionCliente && DB.cerrarSesionCliente();
    }
  }

  R.negocios = S.map(function (s) { return { negocio: s.neg, nombre: s.nombre, cliente: s.cli, sesionCaja: s.sesion, pedido: s.pedido }; });
  window.SIM = R;
  console.log("%cSimulación: " + R.ok + " comprobaciones correctas · " + R.fallas.length + " fallas · " + R.errores.length + " errores", "font-weight:bold;font-size:14px");
  return R;
})();
