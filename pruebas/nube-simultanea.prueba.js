// ===== Prueba de simultaneidad con la nube (herramienta de taller: NO se publica) =====
// Se corre con Node:  node pruebas/nube-simultanea.prueba.js
// Carga el db.js REAL del sitio en varios «equipos» (cada uno con su memoria, su localStorage y su sesión) conectados a
// una nube simulada que se comporta como Firestore: cada equipo escucha los cambios en vivo, las escrituras llegan con
// demora (latencia de red), los lotes son atómicos y las transacciones se repiten si otro escribió entremedio.
// Así se reproduce lo que pasa cuando el cliente pide desde la app mientras la caja del negocio trabaja en el computador.
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm"), webcrypto = require("crypto").webcrypto;
var CODIGO = fs.readFileSync(process.env.DB_JS || path.join(__dirname, "..", "sitio-web", "js", "db.js"), "utf8");   // DB_JS=otro/db.js para comparar con una versión anterior
var LATENCIA = 120;   // ms de ida a la nube
var esp = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function copia(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

// ---------------------------------------------------------------- Nube simulada ----------------------------------------
var BORRAR = { __borrar: true };
var servidor = { docs: {}, version: {}, equipos: [] };   // docs["col/id"] = datos
function clave(col, id) { return col + "/" + id; }
function aplicarUpdate(d, campos) {
  Object.keys(campos).forEach(function (k) {
    var v = campos[k], partes = k.split("."), o = d;
    for (var i = 0; i < partes.length - 1; i++) { if (!o[partes[i]] || typeof o[partes[i]] !== "object") o[partes[i]] = {}; o = o[partes[i]]; }
    if (v === BORRAR) delete o[partes[partes.length - 1]]; else o[partes[partes.length - 1]] = copia(v);
  });
}
function sinBorrar(x) { var r = {}; Object.keys(x).forEach(function (k) { if (x[k] !== BORRAR) r[k] = x[k]; }); return r; }
// ops = [{ tipo: set|update|delete, col, id, datos }] aplicadas de una sola vez (atómico)
// (05-dic-2026) Como Firestore real, cada equipo ve «lo último que le llegó de la nube» + «sus escrituras aún en camino»
// (compensación local): una escritura normal se ve al instante con hasPendingWrites, y mientras esté pendiente los cambios
// que llegan de la nube para ese documento también vienen marcados así. Las transacciones NO tienen compensación local.
// autor/alConfirmar: el equipo que escribió recibe la confirmación junto con el cambio.
function aplicarEnServidor(ops, autor, alConfirmar) {
  for (var i = 0; i < ops.length; i++) if (ops[i].tipo === "update" && !servidor.docs[clave(ops[i].col, ops[i].id)]) { var e = new Error("No document to update"); e.code = "not-found"; throw e; }
  var tocados = {};
  ops.forEach(function (o) {
    var k = clave(o.col, o.id);
    if (o.tipo === "set") servidor.docs[k] = copia(sinBorrar(o.datos));
    else if (o.tipo === "update") aplicarUpdate(servidor.docs[k], o.datos);
    else delete servidor.docs[k];
    servidor.version[k] = (servidor.version[k] || 0) + 1;
    tocados[k] = copia(servidor.docs[k]) || null;
  });
  // Cada equipo recibe el cambio (también el que escribió: llega la confirmación sin «pendiente»)
  servidor.equipos.forEach(function (eq) {
    setTimeout(function () {
      if (eq === autor && alConfirmar) alConfirmar();
      Object.keys(tocados).forEach(function (k) { eq.visto[k] = tocados[k]; });
      eq.emitir(Object.keys(tocados));
    }, LATENCIA);
  });
}
function docSnap(id, datos, pendiente) {
  return { id: id, exists: !!datos, data: function () { return copia(datos); }, metadata: { hasPendingWrites: !!pendiente } };
}
function crearFirestore(equipo) {
  function ref(col, id) {
    return {
      id: id, _col: col,
      set: function (d) { return enviar([{ tipo: "set", col: col, id: id, datos: copia(d) }]); },
      update: function (d) { return enviar([{ tipo: "update", col: col, id: id, datos: d }]); },
      delete: function () { return enviar([{ tipo: "delete", col: col, id: id }]); }
    };
  }
  // (05-dic-2026) Como Firestore real: las escrituras normales salen EN FILA (una tras otra) y tardan según su tamaño
  // (un historial de 1 MB demora en subir); las transacciones no van en esa fila: leen y escriben directo en la nube.
  var fila = Promise.resolve();
  equipo.visto = {}; equipo.pend = [];
  servidor.equipos.push(equipo);
  function pendiente(k) { return equipo.pend.some(function (p) { return p.ops.some(function (o) { return clave(o.col, o.id) === k; }); }); }
  function vista(k) {
    var d = equipo.visto[k] ? copia(equipo.visto[k]) : null;
    equipo.pend.forEach(function (p) {
      p.ops.forEach(function (o) {
        if (clave(o.col, o.id) !== k) return;
        if (o.tipo === "set") d = copia(sinBorrar(o.datos));
        else if (o.tipo === "update") { if (d) aplicarUpdate(d, o.datos); }
        else d = null;
      });
    });
    return d;
  }
  equipo.emitir = function (keys) {
    equipo.oyentes.forEach(function (oy) {
      var cambios = keys.filter(function (k) { return k.split("/")[0] === oy.col; }).map(function (k) {
        var d = vista(k);
        return { type: d ? "modified" : "removed", doc: docSnap(k.split("/").slice(1).join("/"), d, pendiente(k)) };
      });
      if (cambios.length) oy.cb({ docChanges: function () { return cambios; } });
    });
  };
  function enviar(ops) {
    var p0 = { ops: ops }, keys = ops.map(function (o) { return clave(o.col, o.id); });
    equipo.pend.push(p0);
    setTimeout(function () { equipo.emitir(keys); }, 0);   // compensación local: se ve al tiro, marcado como pendiente
    var quitar = function () { var i = equipo.pend.indexOf(p0); if (i >= 0) equipo.pend.splice(i, 1); };
    if (equipo.sinRed) return new Promise(function () {});   // sin internet: queda en la fila del equipo
    var bytes = JSON.stringify(ops).length, demora = LATENCIA + Math.round(bytes / 400);
    var p = fila.then(function () {
      return new Promise(function (ok, mal) {
        setTimeout(function () {
          var revertir = function (e) { quitar(); equipo.emitir(keys); mal(e); };
          if (equipo.rechazar && ops.some(function (o) { return equipo.rechazar(o); })) { var e = new Error("Missing or insufficient permissions."); e.code = "permission-denied"; return revertir(e); }
          try { aplicarEnServidor(ops, equipo, function () { quitar(); ok(); }); } catch (e) { revertir(e); }
        }, demora);
      });
    });
    fila = p.catch(function () {});
    return p;
  }
  var db = {
    enablePersistence: function () { return Promise.resolve(); },
    collection: function (col) {
      return {
        doc: function (id) { return ref(col, id); },
        onSnapshot: function (op, cb) {
          var oy = { col: col, cb: cb };
          equipo.oyentes.push(oy);
          var keys = Object.keys(servidor.docs).filter(function (k) { return k.split("/")[0] === col; });
          keys.forEach(function (k) { equipo.visto[k] = copia(servidor.docs[k]); });
          var inicial = keys.map(function (k) { return { type: "added", doc: docSnap(k.split("/").slice(1).join("/"), vista(k), pendiente(k)) }; });
          setTimeout(function () { cb({ docChanges: function () { return inicial; } }); }, 5);
          return function () {};
        }
      };
    },
    batch: function () {
      var ops = [];
      return {
        set: function (r, d) { ops.push({ tipo: "set", col: r._col, id: r.id, datos: copia(d) }); },
        update: function (r, d) { ops.push({ tipo: "update", col: r._col, id: r.id, datos: d }); },
        delete: function (r) { ops.push({ tipo: "delete", col: r._col, id: r.id }); },
        commit: function () { return enviar(ops); }
      };
    },
    runTransaction: function (fn) {
      if (equipo.sinRed) { var e0 = new Error("offline"); e0.code = "unavailable"; return Promise.reject(e0); }
      var intento = 0;
      function correr() {
        intento++;
        var leidos = {}, ops = [];
        var tx = {
          get: function (r) {
            return esp(LATENCIA).then(function () { var k = clave(r._col, r.id); leidos[k] = servidor.version[k] || 0; return docSnap(r.id, servidor.docs[k], false); });
          },
          set: function (r, d) { ops.push({ tipo: "set", col: r._col, id: r.id, datos: copia(d) }); return tx; },
          update: function (r, d) { ops.push({ tipo: "update", col: r._col, id: r.id, datos: d }); return tx; },
          delete: function (r) { ops.push({ tipo: "delete", col: r._col, id: r.id }); return tx; }
        };
        return Promise.resolve(fn(tx)).then(function (res) {
          return esp(LATENCIA).then(function () {
            var choca = Object.keys(leidos).some(function (k) { return (servidor.version[k] || 0) !== leidos[k]; });
            if (choca) { if (intento >= 5) { var e = new Error("too much contention"); e.code = "aborted"; throw e; } return correr(); }
            if (equipo.rechazar && ops.some(function (o) { return equipo.rechazar(o); })) { var e2 = new Error("Missing or insufficient permissions."); e2.code = "permission-denied"; throw e2; }
            aplicarEnServidor(ops);
            equipo.transacciones = (equipo.transacciones || 0) + 1;
            // La respuesta de la transacción puede llegar DESPUÉS del aviso de la nube (como en Firestore real)
            return esp(LATENCIA + 40).then(function () { return res; });
          });
        });
      }
      return correr();
    }
  };
  return db;
}

// ---------------------------------------------------------------- Un «equipo» con el db.js real ----------------------
function nuevoEquipo(nombre) {
  var almacen = {}, sesionAlm = {}, eventos = {};
  var storage = function (m) { return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; }, clear: function () { Object.keys(m).forEach(function (k) { delete m[k]; }); } }; };
  var equipo = { nombre: nombre, oyentes: [], cambios: 0 };
  var win = {
    console: { log: function () {}, warn: function () {}, error: function () { equipo.errores = (equipo.errores || []).concat([[].slice.call(arguments).map(String).join(" ")]); }, info: function () {} },
    setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: function () { return 0; }, clearInterval: function () {},
    localStorage: storage(almacen), sessionStorage: storage(sesionAlm),
    navigator: { onLine: true, userAgent: "node" },
    location: { protocol: "https:", hostname: "credibarrio.test", href: "https://credibarrio.test/", hash: "", search: "", pathname: "/" },
    document: { addEventListener: function () {}, hidden: false, querySelector: function () { return null; }, querySelectorAll: function () { return []; }, body: null, createElement: function () { return { style: {}, setAttribute: function () {}, appendChild: function () {} }; } },
    crypto: webcrypto, TextEncoder: TextEncoder, TextDecoder: TextDecoder, atob: atob, btoa: btoa, Promise: Promise, JSON: JSON, Math: Math, Date: Date, Intl: Intl,
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
    StorageEvent: function (t, o) { this.type = t; this.key = o && o.key; },
    addEventListener: function (t, f) { (eventos[t] = eventos[t] || []).push(f); },
    removeEventListener: function () {},
    dispatchEvent: function (e) { if (e.type === "storage") equipo.cambios++; (eventos[e.type] || []).forEach(function (f) { try { f(e); } catch (x) {} }); }
  };
  win.window = win; win.self = win; win.globalThis = win;
  var fsFake = crearFirestore(equipo);
  win.firebase = { apps: [], initializeApp: function () { win.firebase.apps.push(1); }, firestore: Object.assign(function () { return fsFake; }, { FieldValue: { delete: function () { return BORRAR; } } }) };
  vm.createContext(win);
  vm.runInContext(CODIGO, win, { filename: "db.js" });
  equipo.win = win; equipo.DB = win.CREDI_DB;
  return equipo;
}

// ---------------------------------------------------------------- Escenarios ------------------------------------------
var R = { ok: [], fallas: [] };
function ok(n, c, d) { (c ? R.ok : R.fallas).push(n + (c ? "" : (d ? " → " + d : ""))); }
function dv(n) { var s = 0, m = 2; String(n).split("").reverse().forEach(function (c) { s += +c * m; m = m === 7 ? 2 : m + 1; }); var r = 11 - s % 11; return r === 11 ? "0" : r === 10 ? "K" : String(r); }
function rut(b) { return b + "-" + dv(b); }
async function listos(eqs) { await Promise.all(eqs.map(function (e) { return e.DB.listo || Promise.resolve(); })); await esp(LATENCIA * 3); }

(async function () {
  // 1) Preparación: el dueño crea su negocio desde el computador (PC). El cliente usa la app (APP).
  var PC = nuevoEquipo("PC del negocio"), APP = nuevoEquipo("App del cliente"), TEL = nuevoEquipo("Teléfono del negocio");
  await listos([PC, APP, TEL]);
  var DB = PC.DB, nid = DB.nuevoIdNegocio(), rutD = rut(13581247);
  var neg = await DB.registrarNegocio({ id: nid, nombre: "Ana Prueba", rut: rutD, correo: "ana@prueba.test", telefono: "971234567", clave: "4827153" });
  nid = neg.id;
  DB.abrirSesion(nid);
  await DB.configurarNegocio(nid, { nombre: "Almacén Prueba", tipoSociedad: "Sociedad de responsabilidad limitada (Ltda.)", rutNegocio: rut(76318927),
    giro: { codigo: "472101", glosa: "Venta al por menor de alimentos" }, direccion: "Calle 1 número 100", region: "Valparaíso", comuna: "Viña del Mar",
    telefono: "981234567", representante: { nombre: "Ana Prueba", rut: rutD } });
  DB.guardarDatoNegocio(nid, "horarios", [1, 2, 3, 4, 5, 6, 7].map(function (d) { return { dia: d, abre: "00:00", cierra: "23:59", cerrado: false }; }));
  DB.guardarDatoNegocio(nid, "tienda", { activa: true, modo: "abierta", preparacion: 30, ocultos: [] });
  DB.guardarInventario(nid, ["Pan", "Leche", "Arroz", "Bebida"].map(function (x, k) { return { sku: "SKU-" + (1001 + k), nombre: x, categoria: "ABARROTES", valor: 1000 + k * 100, costo: 600, stock: 80, creado: new Date().toISOString(), bitacora: [] }; }), 1005);
  var rutC = rut(17482915);
  await DB.guardarClienteDeNegocio(nid, { rut: rutC, nombre: "Carla", apellido: "Cliente", correo: "carla@prueba.test", telefono: "961234567", monto: 150000, sinContrato: true });
  await esp(LATENCIA * 10);
  var cli = APP.DB.registrarCliente({ negocioRut: rut(76318927), rut: rutC, nombre: "Carla Cliente", correo: "carla@prueba.test", telefono: "961234567", clave: "5938264" });
  cli = cli && cli.then ? await cli : cli;
  // (30-nov-2026) Un cliente solo tiene un pedido abierto por negocio: para las pruebas de pedidos simultáneos se suman tres
  // clientes más, que se registran SOLOS con el ID del negocio (autorregistro, sin que el negocio los agregue antes)
  var otros = [cli.id];
  for (var k = 1; k <= 3; k++) {
    var rk = rut(17482915 + k * 101);
    var ck = APP.DB.registrarCliente({ negocioRut: rut(76318927), rut: rk, nombre: "Vecino Prueba" + k, correo: "vecino" + k + "@prueba.test", telefono: "96123450" + k, clave: "5938264" });
    ck = ck && ck.then ? await ck : ck;
    otros.push(ck.id);
  }
  var como = function (k) { APP.DB.abrirSesionCliente(otros[k]); };
  APP.DB.abrirSesionCliente(cli.id);
  TEL.DB.abrirSesion(nid);
  await esp(LATENCIA * 12);
  ok("Los tres equipos ven el mismo negocio", !!APP.DB.sesionCliente() && (TEL.DB.inventarioDe(nid).items || []).length === 4);
  ok("Autorregistro: los clientes que se registran solos con el ID aparecen en el negocio (PC)", otros.slice(1).every(function (id) { return PC.DB.clientesDeNegocio(nid).some(function (c) { return c.id === id; }); }));

  // (auditoría 28-nov-2026) La hora de retiro debe caer dentro del horario (00:00 a 23:59, último retiro 23:29). Antes era
  // siempre «en 50 minutos» y la prueba se caía si se corría después de las 22:39. Ahora, de noche, se pide para mañana a mediodía.
  var retiro = new Date(Date.now() + 50 * 60000); retiro.setSeconds(0, 0);
  if (retiro.getHours() * 60 + retiro.getMinutes() > 23 * 60 + 29 || retiro.getDate() !== new Date().getDate()) { retiro = new Date(); retiro.setDate(retiro.getDate() + 1); retiro.setHours(12, 0, 0, 0); }

  // 2) Pedido para retiro mientras el negocio, al mismo tiempo, cambia otra cosa de la misma lista (otro pedido)
  var p1 = APP.DB.crearPedido(nid, [{ sku: "SKU-1001", cantidad: 1 }], "", retiro.toISOString());
  await esp(LATENCIA * 12);
  ok("El negocio (PC) ve el primer pedido", PC.DB.pedidosDeNegocio(nid).some(function (p) { return p.id === p1.id; }));
  ok("El negocio (teléfono) ve el primer pedido", TEL.DB.pedidosDeNegocio(nid).some(function (p) { return p.id === p1.id; }));
  // (30-nov-2026) Un pedido abierto a la vez: mientras el primero está solicitado o en preparación, el cliente no puede
  // crear otro (lo que quiera sumar va a ese pedido). Cuando queda «listo para retiro», sí puede pedir de nuevo.
  var rechazado = "";
  try { APP.DB.crearPedido(nid, [{ sku: "SKU-1002", cantidad: 1 }], "", retiro.toISOString()); } catch (e) { rechazado = e.message; }
  ok("Con un pedido abierto no se puede crear otro (se suma al abierto)", /Ya tienes el pedido/.test(rechazado), rechazado);
  PC.DB.recolectarItemPedido(nid, p1.id, "SKU-1001", true, "Ana");
  PC.DB.cambiarEstadoPedido(nid, p1.id, "listo", "Ana");
  await esp(LATENCIA * 12);
  // Al mismo instante: el cliente pide de nuevo (el primero ya está listo) y el PC cancela el primero
  // (01-dic-2026, punto 40: desde «Listo para retirar» el chat queda cerrado, así que el cambio simultáneo es la cancelación)
  var p2 = APP.DB.crearPedido(nid, [{ sku: "SKU-1002", cantidad: 2 }], "", retiro.toISOString());
  PC.DB.cambiarEstadoPedido(nid, p1.id, "cancelado", "Ana", { motivo: "Prueba de simultaneidad" });
  await esp(LATENCIA * 20);
  var enNube = function (eq) { return eq.DB.pedidosDeNegocio(nid); };
  ok("Pedido nuevo hecho a la vez que el negocio cambiaba otro: no se pierde (PC)", enNube(PC).some(function (p) { return p.id === p2.id; }), JSON.stringify(enNube(PC).map(function (p) { return p.id + ":" + p.estado; })));
  ok("…y tampoco en el teléfono del negocio", enNube(TEL).some(function (p) { return p.id === p2.id; }));
  ok("…y la app del cliente lo sigue viendo", APP.DB.pedidosDeCliente(cli.id).some(function (p) { return p.id === p2.id; }));
  ok("El cambio del negocio en el otro pedido tampoco se pierde", (enNube(APP).filter(function (p) { return p.id === p1.id; })[0] || {}).estado === "cancelado");
  var chatCerrado = ""; try { PC.DB.mensajePedido(nid, p2.id, "hola, huevón", "Ana"); } catch (e) { chatCerrado = e.message; }
  ok("Chat del pedido: las groserías se tapan con negro", /■/.test(((PC.DB.pedidosDeNegocio(nid).filter(function (p) { return p.id === p2.id; })[0] || {}).chat || []).map(function (m) { return m.texto; }).join(" ")), chatCerrado);

  // 3) Dos cajas (PC y teléfono) venden a la vez: el stock baja por las dos ventas
  var stock0 = PC.DB.inventarioDe(nid).items.filter(function (x) { return x.sku === "SKU-1003"; })[0].stock;
  var vender = function (eq) {
    var inv = eq.DB.inventarioDe(nid).items.map(function (x) { return x.sku === "SKU-1003" ? Object.assign({}, x, { stock: x.stock - 1 }) : x; });
    eq.DB.guardarInventario(nid, inv, eq.DB.inventarioDe(nid).skuSeq);
  };
  vender(PC); vender(TEL);
  await esp(LATENCIA * 20);
  var s1 = PC.DB.inventarioDe(nid).items.filter(function (x) { return x.sku === "SKU-1003"; })[0].stock, s2 = TEL.DB.inventarioDe(nid).items.filter(function (x) { return x.sku === "SKU-1003"; })[0].stock;
  ok("Dos cajas venden a la vez: el stock descuenta las dos ventas", s1 === stock0 - 2 && s2 === stock0 - 2, "antes " + stock0 + ", PC " + s1 + ", teléfono " + s2);

  // 4) Misma cuenta en dos equipos: un solo punto de venta por persona
  var pv = [{ id: "PV1-a", n: 1, cajero: "Ana Prueba", trabajadorId: "ADMIN", desde: "2026-11-21T10:00:00.000Z", sesion: "C2111-01", reservas: {} }];
  PC.DB.guardarDatoNegocio(nid, "puestos", pv);
  await esp(LATENCIA * 10);
  PC.DB.guardarDatoNegocio(nid, "puestos", [Object.assign({}, pv[0], { reservas: { "SKU-1001": 1 }, visto: "2026-11-21T10:05:00.000Z" })]);
  TEL.DB.guardarDatoNegocio(nid, "puestos", [{ n: 1, cajero: "Ana Prueba", trabajadorId: "ADMIN", desde: "2026-11-21T10:00:00.000Z", sesion: "C2111-01-2", reservas: { "SKU-1002": 1 }, visto: "2026-11-21T10:05:01.000Z" }]);
  await esp(LATENCIA * 20);
  var pp = PC.DB.sesionActual().puestos || [], pt = TEL.DB.sesionActual().puestos || [];
  ok("La misma persona en PC y teléfono queda como UN solo punto de venta", pp.length === 1 && pt.length === 1, "PC " + pp.length + ", teléfono " + pt.length + " · " + JSON.stringify(pp.map(function (x) { return x.n + " " + x.cajero + " " + x.sesion; })));

  // 4b) Tres equipos escriben la misma lista a la vez: el cliente pide, el PC y el teléfono cambian otros pedidos
  como(1);
  var p4 = APP.DB.crearPedido(nid, [{ sku: "SKU-1001", cantidad: 1 }], "", retiro.toISOString());
  await esp(LATENCIA * 12);
  como(2);
  var p5 = APP.DB.crearPedido(nid, [{ sku: "SKU-1002", cantidad: 1 }], "", retiro.toISOString());
  PC.DB.cambiarEstadoPedido(nid, p2.id, "preparacion", "Ana");
  TEL.DB.cambiarEstadoPedido(nid, p4.id, "preparacion", "Ana");
  await esp(LATENCIA * 25);
  var est = function (eq, id) { return (eq.DB.pedidosDeNegocio(nid).filter(function (p) { return p.id === id; })[0] || {}).estado; };
  ok("Tres equipos a la vez: los tres cambios quedan en todos los equipos", [PC, TEL, APP].every(function (eq) { return est(eq, p5.id) === "solicitado" && est(eq, p2.id) === "preparacion" && est(eq, p4.id) === "preparacion"; }),
    [PC, TEL, APP].map(function (eq) { return eq.nombre + ": " + [p5.id, p2.id, p4.id].map(function (i) { return est(eq, i); }).join(","); }).join(" | "));
  // 4c) El cliente cancela mientras el negocio marca el mismo pedido «listo»: todos terminan con el mismo estado
  PC.DB.cambiarEstadoPedido(nid, p5.id, "preparacion", "Ana");
  await esp(LATENCIA * 12);
  APP.DB.cambiarEstadoPedido(nid, p5.id, "cancelado", "Carla");
  try { TEL.DB.cambiarEstadoPedido(nid, p5.id, "listo", "Ana"); } catch (e) {}
  await esp(LATENCIA * 25);
  var e5 = [PC, TEL, APP].map(function (eq) { return est(eq, p5.id); });
  ok("Cancelar y marcar listo a la vez: todos los equipos terminan con el mismo estado", e5[0] === e5[1] && e5[1] === e5[2], e5.join(","));
  // 4d) Los avisos del negocio (lista que crece desde varios equipos) no se pierden
  var avPC = (PC.DB.sesionActual().avisos || []).length, avTEL = (TEL.DB.sesionActual().avisos || []).length;
  ok("Los avisos del negocio coinciden en PC y teléfono", avPC === avTEL && avPC > 0, "PC " + avPC + ", teléfono " + avTEL);

  // 5) Sin internet: el cambio queda en el equipo y no se pierde lo demás
  TEL.sinRed = true;
  como(2);   // su pedido anterior (p5) quedó cancelado: puede pedir de nuevo
  var p3 = APP.DB.crearPedido(nid, [{ sku: "SKU-1004", cantidad: 1 }], "", retiro.toISOString());
  await esp(LATENCIA * 12);
  ok("Con el teléfono sin internet, el PC igual recibe el pedido", PC.DB.pedidosDeNegocio(nid).some(function (p) { return p.id === p3.id; }));
  TEL.sinRed = false;

  // 6) La nube rechaza un guardado (permisos): se avisa con el código y lo demás sigue
  PC.rechazar = function (o) { return o.col === "clientes"; };
  var antesErr = (PC.errores || []).length;
  try { PC.DB.guardarClienteDeNegocio(nid, { rut: rut(18627093), nombre: "Pedro", apellido: "Rechazo", correo: "pedro@prueba.test", telefono: "951234567", monto: 10000, sinContrato: true }); } catch (e) {}
  await esp(LATENCIA * 12);
  ok("Un rechazo de la nube queda registrado con su colección y código", (PC.errores || []).slice(antesErr).some(function (t) { return /clientes\//.test(t) && /permission/.test(t); }), (PC.errores || []).slice(antesErr).join(" | "));
  PC.rechazar = null;

  // ===================== 7) RELACIONES: lo que se elimina no deja nada vivo (28-nov-2026) =====================
  // 7a) Cuenta de trabajador: con la caja abierta no se puede; al eliminarla sale del turno, de cajeros y de su ficha,
  //     y su sesión abierta en otro equipo queda marcada como eliminada (la pantalla la cierra)
  var TRAB = nuevoEquipo("Teléfono del cajero");
  await listos([TRAB]);
  var rutT = rut(15937264), trab = await PC.DB.guardarTrabajador(nid, { nombre: "Pedro Cajero", rut: rutT, correo: "pedro.cajero@prueba.test", perfil: "cajero", permisos: ["ventas.registrar"] }, "6049375");
  PC.DB.guardarFichaCajero(nid, { nombre: "Pedro Cajero", rut: rutT, cargo: "Cajero", horarios: [] });
  try { PC.DB.abrirTurnoTrabajo(nid, "Ana Prueba", [{ id: "ADMIN", nombre: "Ana Prueba" }, { id: trab.id, nombre: "Pedro Cajero" }]); } catch (e) { PC.DB.activosDelTurno(nid, [{ id: "ADMIN", nombre: "Ana Prueba" }, { id: trab.id, nombre: "Pedro Cajero" }]); }
  PC.DB.guardarDatoNegocio(nid, "puestos", [{ id: "PV2-x", n: 2, cajero: "Pedro Cajero", trabajadorId: trab.id, desde: new Date().toISOString(), fondo: 0, reservas: {} }]);
  await esp(LATENCIA * 14);
  try { await TRAB.DB.iniciarSesion(rutT, "6049375"); } catch (e) {}
  ok("El cajero entra con su cuenta en su teléfono", !!(TRAB.DB.trabajadorSesion() && TRAB.DB.trabajadorSesion().id === trab.id));
  var errCaja = ""; try { PC.DB.cambiarEstadoTrabajador(nid, trab.id, "eliminar"); } catch (e) { errCaja = e.message; }
  ok("Con la caja abierta no se puede eliminar al cajero (primero su arqueo)", /caja abierta/.test(errCaja), errCaja || "se eliminó igual");
  PC.DB.guardarDatoNegocio(nid, "puestos", []);
  await esp(LATENCIA * 12);
  PC.DB.cambiarEstadoTrabajador(nid, trab.id, "eliminar");
  await esp(LATENCIA * 16);
  var nT = TEL.DB.sesionActual();
  ok("Cajero eliminado: ya no está en las cuentas, el turno, los cajeros ni las fichas (visto desde otro equipo)",
    !(nT.cuentasEquipo || []).some(function (x) { return x.id === trab.id; }) && !((nT.turno && nT.turno.activos) || []).some(function (a) { return a.id === trab.id; }) &&
    (nT.cajeros || []).indexOf("Pedro Cajero") < 0 && !(nT.fichasCajeros || []).some(function (f) { return f.nombre === "Pedro Cajero"; }),
    JSON.stringify({ cuentas: (nT.cuentasEquipo || []).length, activos: nT.turno && nT.turno.activos, cajeros: nT.cajeros }));
  ok("La sesión del cajero eliminado queda marcada como eliminada en su teléfono", (TRAB.DB.trabajadorSesion() || {}).estado === "eliminada", JSON.stringify(TRAB.DB.trabajadorSesion()));

  // 7b) Producto dado de baja: con pedidos abiertos que lo incluyen se avisa; al darlo de baja se limpian cupones y ofertas
  ok("Se detectan los pedidos abiertos que incluyen un producto", PC.DB.pedidosConProducto(nid, "SKU-1002").length > 0, JSON.stringify(PC.DB.pedidosConProducto(nid, "SKU-1002")));
  PC.DB.guardarDatoNegocio(nid, "cupones", [{ id: "CU1", codigo: "BEBIDA10", tipo: "producto", sku: "SKU-1004", activo: true, descuento: { modo: "%", valor: 10 } }, { id: "CU2", codigo: "TODO5", tipo: "general", activo: true, descuento: { modo: "%", valor: 5 } }]);
  var tiendaAhora = PC.DB.sesionActual().tienda || {};
  PC.DB.guardarDatoNegocio(nid, "tienda", Object.assign({}, tiendaAhora, { ofertas: [{ sku: "SKU-1004", precio: 900, hasta: "2099-01-01" }, { sku: "SKU-1003", precio: 800, hasta: "2099-01-01" }], destacados: ["SKU-1004", "SKU-1003"] }));
  await esp(LATENCIA * 12);
  PC.DB.limpiarProductoDadoDeBaja(nid, "SKU-1004", "Bebida");
  await esp(LATENCIA * 16);
  var nB = TEL.DB.sesionActual(), cu1 = (nB.cupones || []).filter(function (x) { return x.id === "CU1"; })[0], cu2 = (nB.cupones || []).filter(function (x) { return x.id === "CU2"; })[0];
  ok("Producto dado de baja: su cupón queda inactivo y los demás cupones siguen (visto desde otro equipo)", cu1 && cu1.activo === false && cu2 && cu2.activo !== false, JSON.stringify(nB.cupones));
  ok("Producto dado de baja: sale de las ofertas y destacados de la tienda, el resto queda", !(nB.tienda.ofertas || []).some(function (o) { return o.sku === "SKU-1004"; }) && (nB.tienda.ofertas || []).some(function (o) { return o.sku === "SKU-1003"; }) && (nB.tienda.destacados || []).join() === "SKU-1003", JSON.stringify(nB.tienda.ofertas) + " " + JSON.stringify(nB.tienda.destacados));

  // 7c) Cliente archivado: sus reservas vigentes se cancelan
  var rutC2 = rut(16283947);
  PC.DB.guardarClienteDeNegocio(nid, { rut: rutC2, nombre: "Rosa", apellido: "Reserva", correo: "rosa@prueba.test", telefono: "941234567", monto: 0, sinContrato: true });
  PC.DB.guardarDatoNegocio(nid, "servicios", [{ id: "SV1", nombre: "Asesoría", duracion: 30, precio: 5000, activo: true }]);
  await esp(LATENCIA * 12);
  var cli2 = (PC.DB.clientesDeNegocio(nid) || []).filter(function (x) { return x.nombre === "Rosa"; })[0];
  var maniana = new Date(Date.now() + 86400000); maniana.setHours(11, 0, 0, 0);
  var resv = null; try { resv = PC.DB.crearReserva(nid, { servicioId: "SV1", clienteId: cli2.id, inicio: maniana.toISOString(), sobrecupo: true }); } catch (e) { console.log("  (reserva: " + e.message + ")"); }
  await esp(LATENCIA * 12);
  PC.DB.actualizarClienteDeNegocio(nid, cli2.id, { eliminadoEn: new Date().toISOString() });
  await esp(LATENCIA * 16);
  var rv = ((TEL.DB.sesionActual().reservas) || []).filter(function (r) { return resv && r.id === resv.id; })[0];
  ok("Cliente archivado: su reserva vigente queda cancelada (visto desde otro equipo)", rv && rv.estado === "cancelada", JSON.stringify(rv));

  // 7e) Una sesión de caja en dos equipos (el administrador en el computador y en el teléfono): una sola venta en curso
  var SES = "C2811-01";
  var vaPC = PC.DB.nuevaVentaActiva(nid, { origen: "caja", cajero: "Admin", sesion: SES });
  await esp(LATENCIA * 12);
  var enTel = TEL.DB.ventasActivasDeSesion(nid, SES);
  ok("Caja en dos equipos: el teléfono encuentra la venta en curso de la misma sesión (mismo QR)", enTel.length === 1 && enTel[0].id === vaPC.id, JSON.stringify(enTel.map(function (v) { return v.id; })));
  ok("Caja en dos equipos: otra sesión (otro cajero) no ve esa venta", TEL.DB.ventasActivasDeSesion(nid, "C2811-02").length === 0, "");
  TEL.DB.actualizarVentaActiva(vaPC.id, { items: [{ sku: "SKU-1001", nombre: "Pan", cantidad: 2, valor: 500 }], total: 1000 });
  await esp(LATENCIA * 12);
  var vPC = PC.DB.ventaActiva(vaPC.id);
  ok("Caja en dos equipos: lo que se agrega en el teléfono llega al computador", vPC && vPC.items.length === 1 && vPC.total === 1000, JSON.stringify(vPC && vPC.items));
  var vaTel2 = TEL.DB.nuevaVentaActiva(nid, { origen: "caja", cajero: "Admin", sesion: SES });
  await esp(LATENCIA * 12);
  var lSes = PC.DB.ventasActivasDeSesion(nid, SES);
  ok("Caja en dos equipos: la venta que se inició primero va primero (manda)", lSes.length === 2 && lSes[0].id === vaPC.id, JSON.stringify(lSes.map(function (v) { return v.id; })));
  TEL.DB.borrarVentaActiva(vaTel2.id);
  PC.DB.actualizarVentaActiva(vaPC.id, { estado: "cerrada", ventaId: "V-1" });
  await esp(LATENCIA * 12);
  ok("Caja en dos equipos: al cobrar en uno, el otro ya no tiene venta en curso de esa sesión", TEL.DB.ventasActivasDeSesion(nid, SES).length === 0, JSON.stringify(TEL.DB.ventasActivasDeSesion(nid, SES)));

  // 7c-bis) (auditoría 28-nov-2026) QR de la caja: una compra abierta por cliente
  var qr1 = PC.DB.nuevaVentaActiva(nid, { origen: "caja", cajero: "Ana" }), qr2 = TEL.DB.nuevaVentaActiva(nid, { origen: "caja", cajero: "Ana" });
  await esp(LATENCIA * 12);
  var e1 = ""; try { APP.DB.vincularVentaActiva(qr1.id, cli.id); } catch (ex) { e1 = ex.message; }
  await esp(LATENCIA * 12);
  ok("QR: el cliente escanea la caja y la compra queda a su nombre", !e1 && (PC.DB.ventaActiva(qr1.id) || {}).clienteId === cli.id, e1);
  var e2 = ""; try { APP.DB.vincularVentaActiva(qr2.id, cli.id); } catch (ex) { e2 = ex.message; }
  ok("QR: con una compra abierta no puede escanear otra caja", /compra abierta/.test(e2), e2);
  var e3 = ""; try { APP.DB.nuevaVentaActiva(nid, { origen: "cliente", clienteId: cli.id }); } catch (ex) { e3 = ex.message; }
  ok("QR: con una compra abierta tampoco abre un autoservicio", /compra abierta/.test(e3), e3);
  var e4 = ""; try { APP.DB.vincularVentaActiva(qr1.id, cli.id); } catch (ex) { e4 = ex.message; }
  ok("QR: volver a escanear su misma compra sí se permite", !e4, e4);
  APP.DB.actualizarVentaActiva(qr1.id, { estado: "cancelada", canceladaEn: new Date().toISOString() });
  await esp(LATENCIA * 12);
  ok("QR: el cliente anula y la caja (PC) ve la compra anulada", (PC.DB.ventaActiva(qr1.id) || {}).estado === "cancelada");
  var e5 = ""; try { APP.DB.vincularVentaActiva(qr2.id, cli.id); } catch (ex) { e5 = ex.message; }
  ok("QR: anulada la anterior, ya puede escanear otra caja", !e5, e5);
  APP.DB.actualizarVentaActiva(qr2.id, { estado: "cancelada" }); TEL.DB.borrarVentaActiva(qr2.id); PC.DB.borrarVentaActiva(qr1.id);
  await esp(LATENCIA * 8);

  // 7c-ter) (auditoría 28-nov-2026) Retiro de pedidos: listo solo recolectado, entregado solo listo y con venta de caja
  como(3);
  var pr = APP.DB.crearPedido(nid, [{ sku: "SKU-1002", cantidad: 1 }, { sku: "SKU-1004", cantidad: 1 }], "", retiro.toISOString());
  await esp(LATENCIA * 12);
  var r1 = ""; try { PC.DB.cambiarEstadoPedido(nid, pr.id, "listo", "Ana"); } catch (ex) { r1 = ex.message; }
  ok("Retiro: sin recolectar no queda listo", /recolectar/.test(r1), r1);
  var r2 = ""; try { PC.DB.cambiarEstadoPedido(nid, pr.id, "retirado", "Ana", { ventaId: "V-9" }); } catch (ex) { r2 = ex.message; }
  ok("Retiro: no se entrega si no está listo", /no está listo/.test(r2), r2);
  PC.DB.recolectarItemPedido(nid, pr.id, "SKU-1002", true, "Ana"); PC.DB.recolectarItemPedido(nid, pr.id, "SKU-1004", true, "Ana");
  PC.DB.cambiarEstadoPedido(nid, pr.id, "listo", "Ana");
  for (var w = 0; w < 40 && est(TEL, pr.id) !== "listo"; w++) await esp(LATENCIA * 2);
  var r3 = ""; try { TEL.DB.cambiarEstadoPedido(nid, pr.id, "retirado", "Ana"); } catch (ex) { r3 = ex.message; }
  ok("Retiro: listo, pero sin venta de caja no se entrega", /caja/.test(r3), r3);
  var r4 = ""; try { TEL.DB.cambiarEstadoPedido(nid, pr.id, "retirado", "Ana", { ventaId: "V-77" }); } catch (ex) { r4 = ex.message; }
  await esp(LATENCIA * 12);
  ok("Retiro: listo y cobrado en caja queda retirado en todos los equipos", !r4 && [PC, TEL, APP].every(function (eq) { return est(eq, pr.id) === "retirado"; }), r4 || [PC, TEL, APP].map(function (eq) { return est(eq, pr.id); }).join(","));

  // 8) (05-dic-2026) Ráfaga de guardados en un mismo equipo, sin esperar a la nube: al armar la cuenta demo Minimarket Lola
  //    se perdieron arqueos, gastos, la meta y las compras de los clientes que se guardaron mientras subía el historial grande.
  var ventasR = [];
  for (var iv = 0; iv < 2500; iv++) ventasR.push({ id: "V-R" + iv, fecha: new Date(Date.UTC(2026, 0, 1) + iv * 3600000).toISOString(), total: 1000 + iv, medio: "Efectivo", asistente: "Ana", asistenteId: "ADMIN", caja: true, puesto: 1, sesionCaja: "C0101-01", items: [{ nombre: "Pan amasado", sku: "SKU-1001", cantidad: 0.75, valor: 1000 + iv, medida: "kg" }, { nombre: "Leche entera 1 litro", sku: "SKU-1002", cantidad: 1, valor: 1100 }] });
  PC.DB.guardarMostrador(nid, ventasR);
  var cierresR = [], gastosR = [];
  for (var ic = 0; ic < 60; ic++) cierresR.push({ id: "CI-R" + ic, sesion: "C" + ic, fecha: new Date(Date.UTC(2026, 0, 1 + ic)).toISOString(), cajero: "Ana", total: 50000 + ic, esperado: 50000 + ic, contado: 50000 + ic, diferencia: 0 });
  for (var ig = 0; ig < 30; ig++) gastosR.push({ id: "G-R" + ig, fecha: "2026-01-" + String(1 + ig).padStart(2, "0"), categoria: "Otros", detalle: "Gasto " + ig, monto: 1000 * (ig + 1), medio: "Efectivo" });
  PC.DB.guardarDatoNegocio(nid, "cierres", cierresR);
  PC.DB.guardarDatoNegocio(nid, "gastos", gastosR);
  PC.DB.guardarDatoNegocio(nid, "metaVentas", { diaria: 120000, mensual: 3600000 });
  var movR = PC.DB.clientesDeNegocio(nid).filter(function (x) { return x.id === cli.id; })[0];
  var movsR = copia((movR && movR.movs) || { compras: [], pagos: [], bitacora: [] });
  movsR.compras = (movsR.compras || []).concat([{ id: "V-RC1", fecha: "2026-01-03T12:00:00.000Z", total: 4500, medio: "Fiado", items: [{ nombre: "Pan amasado", sku: "SKU-1001", cantidad: 1.5, valor: 4500, medida: "kg" }] }]);
  PC.DB.guardarMovimientos(nid, cli.id, movsR);
  movsR = copia(movsR); movsR.pagos = (movsR.pagos || []).concat([{ id: "P-RC1", fecha: "2026-01-10T12:00:00.000Z", monto: 2000, medio: "Efectivo", tipo: "abono" }]);
  PC.DB.guardarMovimientos(nid, cli.id, movsR);
  // …y en la misma ráfaga: foto de la dueña, una clienta nueva y su tarjeta, todo sin esperar a la nube
  PC.DB.cambiarFoto("dueno", "data:image/png;base64,RAFAGA");
  var nuevaR = await PC.DB.guardarClienteDeNegocio(nid, { rut: rut(12873465), nombre: "Alicia", apellido: "Ráfaga", correo: "alicia@prueba.test", telefono: "931234567", monto: 50000, sinContrato: true });
  var idNR = ((PC.DB.clientesDeNegocio(nid) || []).filter(function (x) { return x.nombre === "Alicia"; })[0] || nuevaR || {}).id;
  try { PC.DB.emitirTarjeta(idNR, { nombre: "Ana", tipo: "negocio" }); } catch (e) { ok("Ráfaga: se puede emitir la tarjeta de la clienta nueva", false, e.message); }
  PC.DB.guardarDatoNegocio(nid, "metaVentas", { diaria: 125000, mensual: 3700000 });
  for (var wr = 0; wr < 100 && PC.DB.estadoSync().pendientes > 0; wr++) await esp(LATENCIA);
  await esp(LATENCIA * 12);
  var vista = function (eq) {
    var n = eq.DB.sesionActual ? (eq === APP ? null : eq.DB.sesionActual()) : null;
    var c = (eq.DB.clientesDeNegocio(nid) || []).filter(function (x) { return x.id === cli.id; })[0] || {};
    var m = c.movs || {};
    return { mostrador: n ? (n.mostrador || []).length : -1, cierres: n ? (n.cierres || []).length : -1, gastos: n ? (n.gastos || []).length : -1, meta: n ? !!n.metaVentas : null,
      compra: (m.compras || []).some(function (v) { return v.id === "V-RC1"; }), abono: (m.pagos || []).some(function (p) { return p.id === "P-RC1"; }) };
  };
  [PC, TEL].forEach(function (eq) {
    var v = vista(eq);
    ok("Ráfaga de guardados: no se pierde nada (" + eq.nombre + ")", v.mostrador >= 2500 && v.cierres >= 60 && v.gastos >= 30 && v.meta && v.compra && v.abono, JSON.stringify(v));
  });
  var srvN = servidor.docs[clave("negocios", nid)] || {};
  var srvNR = servidor.docs[clave("clientes", idNR)] || {};
  ok("Ráfaga de guardados: en la nube quedan la foto de la dueña, la clienta nueva y su tarjeta",
    (srvN.dueno || {}).foto === "data:image/png;base64,RAFAGA" && !!(srvNR.tarjeta && srvNR.tarjeta.numero) && ((TEL.DB.tarjetaDe(idNR) || {}).numero === srvNR.tarjeta.numero),
    JSON.stringify({ foto: (srvN.dueno || {}).foto, tarjeta: srvNR.tarjeta, id: idNR }));
  ok("Ráfaga de guardados: la meta queda con el último valor", (srvN.metaVentas || {}).diaria === 125000 && ((TEL.DB.sesionActual() || {}).metaVentas || {}).diaria === 125000, JSON.stringify(srvN.metaVentas));
  ok("Ráfaga de guardados: la nube tiene la meta y las partes de arqueos y gastos", !!srvN.metaVentas && !!servidor.docs[clave("negocios_partes", nid + "~cierres")] && !!servidor.docs[clave("negocios_partes", nid + "~gastos")], Object.keys(srvN).join(","));

  // 7d) Negocio cerrado: sus pedidos abiertos se cancelan, el cliente recibe aviso y ya no puede pedir
  como(0);
  var abiertosAntes = PC.DB.pedidosDeNegocio(nid).filter(function (p) { return p.estado !== "retirado" && p.estado !== "cancelado"; }).length;
  PC.DB.eliminarNegocio(nid);
  await esp(LATENCIA * 16);
  var abiertosDespues = APP.DB.pedidosDeCliente(cli.id).filter(function (p) { return p.estado !== "retirado" && p.estado !== "cancelado"; }).length;
  ok("Negocio cerrado: sus pedidos abiertos quedan cancelados para el cliente", abiertosAntes > 0 && abiertosDespues === 0, "antes " + abiertosAntes + ", después " + abiertosDespues);
  var errPed = ""; try { APP.DB.crearPedido(nid, [{ sku: "SKU-1001", cantidad: 1 }], "", retiro.toISOString()); } catch (e) { errPed = e.message; }
  ok("Negocio cerrado: el cliente ya no puede hacer pedidos", !!errPed, "se creó el pedido");

  console.log("\n=== Simultaneidad con la nube ===");
  R.ok.forEach(function (t) { console.log("  OK   " + t); });
  R.fallas.forEach(function (t) { console.log("  FALLA " + t); });
  console.log("\n" + R.ok.length + " correctas, " + R.fallas.length + " fallas. Transacciones: PC " + (PC.transacciones || 0) + ", teléfono " + (TEL.transacciones || 0) + ", app " + (APP.transacciones || 0));
  process.exit(R.fallas.length ? 1 : 0);
})().catch(function (e) { console.error("La prueba se cayó:", e && e.stack || e); process.exit(2); });
