// ===== Prueba del sitio completo de CREDIBARRIO (se corre dentro del navegador) =====
// Herramienta de taller: NO se publica (vive fuera de sitio-web).
// Cómo usarla: abre el sitio con una sesión iniciada (negocio o cliente), abre la consola del navegador (F12), pega todo
// este archivo y presiona Enter. Al terminar muestra el resultado (y lo deja en window.PRUEBA_SITIO).
// Qué revisa:
//   1. Que cada sección del menú abra sin errores.
//   2. Que los engranajes digan lo mismo en todas las pantallas: lo vendido hoy (Resumen, gráfico de 7 días y núcleo),
//      el efectivo de hoy (Resumen y núcleo) y la deuda de cada cliente (pantalla y base de datos).
(async function () {
  var DB = window.CREDI_DB, NU = DB && DB.nucleo, r = { ok: [], fallas: [], errores: [] };
  if (!DB || !NU) { console.error("La página no tiene CREDI_DB.nucleo: abre el sitio primero."); return; }
  function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function texto() { var c = document.getElementById("perfil-contenido"); return c ? c.innerText.replace(/\s+/g, " ") : ""; }
  function dinero(t) { return Number(String(t || "").replace(/[^\d-]/g, "")) || 0; }
  function igual(nombre, a, b) { (a === b ? r.ok : r.fallas).push(nombre + (a === b ? "" : " · " + a + " ≠ " + b)); }
  var errorAnt = window.onerror;
  window.addEventListener("error", function (e) { r.errores.push((e.message || "error") + " (" + String(e.filename || "").split("/").pop() + ":" + e.lineno + ")"); });
  window.addEventListener("unhandledrejection", function (e) { r.errores.push(String(e.reason)); });

  // 1. Todas las secciones abren
  var ids = Array.prototype.map.call(document.querySelectorAll("#perfil-menu [data-perfil]"), function (a) { return a.getAttribute("data-perfil"); });
  for (var i = 0; i < ids.length; i++) {
    var antes = r.errores.length;
    try { window.CREDI_IR("perfil-" + ids[i]); } catch (ex) { r.errores.push(ids[i] + ": " + ex.message); }
    await espera(250);
    if (r.errores.length > antes) r.fallas.push("La sección «" + ids[i] + "» tuvo errores al abrir");
    else if (texto().length < 15) r.fallas.push("La sección «" + ids[i] + "» quedó vacía");
    else r.ok.push("Abre «" + ids[i] + "»");
  }

  // 2. Las cifras coinciden entre pantallas (cuenta de negocio)
  var n = DB.sesionActual && DB.sesionActual();
  if (n && ids.indexOf("resumen") >= 0) {
    window.CREDI_IR("perfil-resumen"); await espera(700);
    var t = texto();
    var vendido = dinero((t.match(/VENDIDO HOY\s*(\$[\d.]+)/i) || [])[1]), barra = dinero((t.match(/(\$[\d.]+)\s*Hoy\b/) || [])[1]);
    var efectivo = dinero((t.match(/EFECTIVO HOY\s*(\$[\d.]+)/i) || [])[1]);
    var abonosHoy = dinero((t.match(/ABONOS HOY\s*(\$[\d.]+)/i) || [])[1]), stockBajo = Number((t.match(/STOCK BAJO\s*(\d+)/i) || [])[1]);
    // Lo mismo, calculado directo con el núcleo desde la base de datos
    var ventas = (n.mostrador || []).slice(), pagos = [], anulados = [];
    DB.clientesDeNegocio(n.id).forEach(function (c) { var m = c.movs || {}; ventas = ventas.concat(m.compras || []); pagos = pagos.concat(m.pagos || []); anulados = anulados.concat(m.pagosAnulados || []); });
    var col = []; (DB.colectivasDe ? DB.colectivasDe(n.id) : []).forEach(function (o) { col = col.concat(o.pagos || []); });
    var h0 = new Date(); h0.setHours(0, 0, 0, 0); var h1 = new Date(h0.getTime() + 86400000);
    var mov = { ventas: ventas, anuladas: n.ventasAnuladas || [], pagos: pagos, pagosAnulados: anulados, pagosColectivas: col };
    igual("Vendido hoy: Resumen = núcleo", vendido, NU.periodo(mov, h0, h1).neto);
    igual("Vendido hoy: gráfico de 7 días = Resumen", barra, vendido);
    igual("Efectivo hoy: Resumen = núcleo", efectivo, NU.efectivo(mov, h0, h1).neto);
    igual("Abonos hoy: Resumen = núcleo (sin devoluciones)", abonosHoy, NU.abonadoReal(pagos.filter(function (p) { var f = new Date(p.fecha); return f >= h0 && f < h1; })));
    // Stock bajo: lo que queda para vender (stock − apartado por pedidos) en el mínimo o menos
    var ap = DB.stockApartado(n.id), min = n.stockMinimo != null ? Number(n.stockMinimo) : 5;
    igual("Stock bajo: Resumen = núcleo (stock disponible)", stockBajo, DB.inventarioDe(n.id).items.filter(function (p) { return NU.stockDisponible(p.stock, ap[p.sku], 0) <= min; }).length);
    // La deuda de cada cliente: la ficha (pantalla) y la base de datos usan la misma cuenta
    DB.clientesDeNegocio(n.id).forEach(function (c, k) {
      var enBase = DB.deudaDe(n.id, c.id), calc = NU.deuda(c.movs || {}).deuda;
      igual("Deuda de " + c.nombre + ": base de datos = núcleo", enBase, calc);
    });
  }
  window.PRUEBA_SITIO = r;
  console.log("%c" + (r.fallas.length ? "✗ " + r.fallas.length + " problemas" : "✓ Todo cuadra") + " · " + r.ok.length + " comprobaciones correctas", "font-weight:bold;font-size:14px");
  if (r.fallas.length) console.table(r.fallas);
  if (r.errores.length) console.table(r.errores);
  return r;
})();
