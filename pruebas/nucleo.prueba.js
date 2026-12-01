// ===== Prueba automática del núcleo de CREDIBARRIO =====
// Herramienta de taller: NO se publica (vive fuera de sitio-web). Se corre con:   node pruebas/nucleo.prueba.js
// Carga el js/db.js real (en modo local, sin la nube) y comprueba que los engranajes cuadren entre sí:
//   deuda, cupo, caja (efectivo), ventas del periodo, medios de pago, stock apartado, folios y guardado de dos cajas a la vez.
// Si algo no cuadra, dice qué y termina con código de error (sirve para revisarlo antes de cada publicación).
"use strict";
const fs = require("fs"), path = require("path");

// ---------- Un navegador mínimo para que db.js funcione en Node ----------
const almacen = {};
global.localStorage = { getItem: k => (k in almacen ? almacen[k] : null), setItem: (k, v) => { almacen[k] = String(v); }, removeItem: k => { delete almacen[k]; } };
global.sessionStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
global.StorageEvent = class { constructor(t, o) { this.type = t; Object.assign(this, o); } };
global.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
global.window = global; global.addEventListener = () => {}; global.dispatchEvent = () => {};
if (!global.navigator) global.navigator = { onLine: true };

// ---------- Datos de partida: un negocio con un cliente y su inventario ----------
const HOY = new Date(); HOY.setHours(12, 0, 0, 0);
const hace = (dias, h) => { const d = new Date(HOY); d.setDate(d.getDate() - dias); d.setHours(h == null ? 12 : h, 0, 0, 0); return d.toISOString(); };
const N = "RNEG900001", C = "C100001";
localStorage.setItem("credibarrio_bd", JSON.stringify({ version: 1, negocios: { [N]: {
  id: N, nombre: "Almacén de prueba", dueno: { rut: "11.111.111-1", nombre: "Dueña" }, condiciones: { cupoMaximo: 200000 },
  inventario: [{ sku: "A", nombre: "Arroz", stock: 10, valor: 1000 }, { sku: "B", nombre: "Pan", stock: 5, valor: 500 }],
  pedidos: [{ id: "PK-1", clienteId: C, estado: "listo", items: [{ sku: "A", cantidad: 3 }] }, { id: "PK-2", clienteId: C, estado: "cancelado", items: [{ sku: "A", cantidad: 9 }] }],
  mostrador: [], ventasAnuladas: [] } },
  clientes: { [C]: { id: C, nombre: "Ana", apellido: "Rojas", rut: "12.345.678-5", negocios: [N], fichas: { [N]: { monto: 50000, montoContrato: 50000, movs: { compras: [], pagos: [] } } } } },
  chats: {}, bajas: {}, ia: {}, conversaciones: {}, blog: {}, equipo: {}, ventas_activas: {} }));

// (30-nov-2026) db.js hace una limpieza única de la copia local (constante LIMPIEZA). Sin esta marca borraba los datos
// de partida de la prueba y todo lo demás fallaba («El negocio no existe»). Se lee la fecha vigente del propio db.js.
const fuenteDB = fs.readFileSync(path.join(__dirname, "..", "sitio-web", "js", "db.js"), "utf8");
const limpieza = /var LIMPIEZA = "([^"]+)"/.exec(fuenteDB);
if (limpieza) localStorage.setItem("credi_limpieza", limpieza[1]);
eval(fuenteDB);
const DB = window.CREDI_DB, NU = DB.nucleo;

// ---------- Mini marco de pruebas ----------
let ok = 0, mal = 0;
function igual(nombre, real, esperado) {
  const a = JSON.stringify(real), b = JSON.stringify(esperado);
  if (a === b) { ok++; console.log("  ✓ " + nombre); } else { mal++; console.log("  ✗ " + nombre + "\n      esperado: " + b + "\n      obtenido: " + a); }
}
function seccion(t) { console.log("\n" + t); }

// ---------- 1. Un día completo de negocio (calculado a mano) ----------
// V1: venta mixta $10.000 = $6.000 Fiado + $4.000 Efectivo, hoy 09:00
// V2: venta $3.000 en Efectivo, hoy 10:00; después se devuelven $1.000 en efectivo
// V3: venta $2.000 en Efectivo de AYER, anulada HOY devolviendo $2.000 en efectivo
// V4: venta $1.500 en Efectivo de hoy, anulada hoy y dejada como saldo a favor (el dinero se queda en la caja)
// Abono de $2.500 en efectivo hoy; abono de $700 en efectivo de ayer anulado hoy; pago de cuenta colectiva $800 en efectivo hoy
const V1 = { id: "V-1", fecha: hace(0, 9), total: 10000, medio: "Crédito F", credito: 6000, cuotas: 2, pagos: [{ medio: "Crédito F", monto: 6000 }, { medio: "Efectivo", monto: 4000 }] };
const V2 = { id: "V-2", fecha: hace(0, 10), total: 3000, medio: "Efectivo", devoluciones: [{ id: "D-1", fecha: hace(0, 11), monto: 1000, reembolso: "Efectivo" }] };
const V3 = { id: "V-3", fecha: hace(1, 15), total: 2000, medio: "Efectivo" };
const V4 = { id: "V-4", fecha: hace(0, 9), total: 1500, medio: "Efectivo" };
const anuladas = [{ venta: V3, anulada: { fecha: hace(0, 13), devueltoEf: 2000 } }, { venta: V4, anulada: { fecha: hace(0, 14), devueltoEf: 0, como: "favor" } }];
const pagos = [{ id: "P-1", fecha: hace(0, 12), monto: 2500, medio: "Efectivo" }];
const pagosAnulados = [{ id: "P-0", fecha: hace(1, 16), monto: 700, medio: "Efectivo", anulado: { fecha: hace(0, 15) } }];
const datos = { ventas: [V1, V2], anuladas, pagos, pagosAnulados, pagosColectivas: [{ fecha: hace(0, 16), monto: 800, medio: "Efectivo" }], fondo: 20000 };
const d0 = hace(0, 0), d1 = hace(0, 23);

seccion("1. Ventas pagadas con dos medios se reparten en sus partes");
igual("partes de V1", NU.partes(V1), [{ medio: "Crédito F", monto: 6000 }, { medio: "Efectivo", monto: 4000 }]);
const pm = NU.porMedio([V1, V2]);
igual("por medio: fiado", pm["Crédito F"].monto, 6000);
igual("por medio: efectivo", pm["Efectivo"].monto, 7000);
igual("la suma por medio es igual al total vendido", pm["Crédito F"].monto + pm["Efectivo"].monto, V1.total + V2.total);

seccion("2. Lo que ocurrió sigue habiendo ocurrido (ventas del periodo)");
const pHoy = NU.periodo(datos, d0, d1), pAyer = NU.periodo(datos, hace(1, 0), hace(1, 23));
igual("ayer: la venta V3 sigue contando en su día aunque se anuló hoy", pAyer.neto, 2000);
igual("hoy: ventas que ocurrieron (V1, V2 y V4)", pHoy.n, 3);
igual("hoy: neto = 10.000 + 3.000 + 1.500 − anulaciones 3.500 − devolución 1.000", pHoy.neto, 10000);
igual("hoy: lo fiado del día", pHoy.fiado, 6000);
const anulFiada = { ventas: [], anuladas: [{ venta: { id: "V-8", fecha: hace(0, 9), total: 3600, medio: "Crédito F", credito: 3600 }, anulada: { fecha: hace(0, 10), devueltoEf: 0 } }] };
igual("una venta fiada anulada el mismo día no deja fiado en el día", NU.periodo(anulFiada, d0, d1).fiado, 0);
igual("…pero sigue contando como fiado en su día si se anula otro día", NU.periodo({ ventas: [], anuladas: [{ venta: anulFiada.anuladas[0].venta, anulada: { fecha: hace(-1, 10) } }] }, d0, d1).fiado, 3600);

seccion("3. Efectivo de la caja: lo que de verdad entró y salió");
const ef = NU.efectivo(datos, d0, d1);
igual("ventas en efectivo (4.000 + 3.000 + 1.500)", ef.ventas, 8500);
igual("abonos en efectivo (2.500 + pago colectiva 800)", ef.abonos, 3300);
igual("salidas: devolución 1.000 + anulación de V3 2.000 + abono anulado 700", ef.salidas, 3700);
igual("la anulación con saldo a favor no saca dinero de la caja", ef.anulaciones, 2000);
igual("efectivo esperado = fondo 20.000 + 11.800 − 3.700", ef.esperado, 28100);
const efAyer = NU.efectivo(datos, hace(1, 0), hace(1, 23));
igual("ayer: el abono anulado hoy sigue contando como recibido ayer", efAyer.abonos, 700);

seccion("4. Deuda, abonos reales y cupo");
const movs = { compras: [V1, { id: "V-5", fecha: hace(0, 17), total: 2000, medio: "Fiado Lite", credito: 2000, devoluciones: [{ fecha: hace(0, 18), monto: 500, reembolso: "deuda" }] }],
  pagos: [{ monto: 2500, medio: "Efectivo" }, { monto: 500, medio: "Devolución" }] };
const dd = NU.deuda(movs);
igual("deuda = fiado 8.000 − pagado 3.000", dd.deuda, 5000);
igual("abonado real no incluye la devolución", dd.abonadoReal, 2500);
igual("fiado vigente de V-5 descuenta lo devuelto a la deuda", NU.fiadoVigente(movs.compras[1]), 1500);
igual("cupo disponible", NU.cupoDisponible(50000, dd.deuda), 45000);
igual("la deuda del sitio usa la misma función (deudaDe)", DB.deudaDe(N, C), 0);

igual("una devolución que supera la deuda saca efectivo por lo que sobra", NU.efectivo({ ventas: [{ fecha: hace(0, 9), total: 5000, medio: "Crédito F", credito: 5000, devoluciones: [{ fecha: hace(0, 10), monto: 5000, reembolso: "deuda", aDeuda: 3000, resto: { medio: "Efectivo", monto: 2000 } }] }] }, d0, d1).devoluciones, 2000);
igual("lo devuelto a la deuda deja de ser fiado vigente, lo devuelto en dinero no", NU.fiadoVigente({ credito: 5000, devoluciones: [{ monto: 5000, reembolso: "deuda", aDeuda: 3000, resto: { medio: "Efectivo", monto: 2000 } }] }), 2000);

seccion("5. Stock apartado por pedidos");
igual("solo el pedido abierto aparta (el cancelado no)", DB.stockApartado(N), { A: 3 });
igual("stock disponible = 10 − 3 apartados − 2 en otro puesto", NU.stockDisponible(10, 3, 2), 5);

seccion("6. Folios reservados en la base");
const f1 = DB.reservarFolio(N, "V", 10000), f2 = DB.reservarFolio(N, "V", 10000);
igual("dos ventas seguidas no repiten folio", f2, f1 + 1);

seccion("7. Dos cajas guardan a la vez: se aplica solo el cambio de cada una");
// Foto que tenían las dos cajas: arroz 10, pan 5. La otra caja vendió 2 de arroz y agregó un producto; esta vendió 1 de arroz y 1 de pan.
const foto = [{ sku: "A", stock: 10 }, { sku: "B", stock: 5 }];
const otra = [{ sku: "A", stock: 8 }, { sku: "B", stock: 5 }, { sku: "C", stock: 4 }];
const esta = [{ sku: "A", stock: 9 }, { sku: "B", stock: 4 }];
igual("se suman las dos ventas y no se pierde el producto nuevo", DB.fusionar(foto, esta, otra), [{ sku: "A", stock: 7 }, { sku: "B", stock: 4 }, { sku: "C", stock: 4 }]);
const vFoto = [{ id: "V-2" }], vOtra = [{ id: "V-3" }, { id: "V-2" }], vEsta = [{ id: "V-4" }, { id: "V-2" }];
igual("las ventas de mostrador de las dos cajas quedan las dos", DB.fusionar(vFoto, vEsta, vOtra).map(v => v.id), ["V-4", "V-3", "V-2"]);
igual("si los dos usaron el mismo folio, se guardan las dos ventas", DB.fusionar([], [{ id: "V-9", total: 1 }], [{ id: "V-9", total: 2 }]).length, 2);

seccion("8. Los dos indicadores de confianza (mismo motor, datos distintos)");
const ahora = HOY.getTime(), cuota = (dias, aTiempo) => ({ fecha: hace(dias), aTiempo: aTiempo });
const perfecto = { cuotas: [10, 40, 70, 100, 130, 160].map(d => cuota(d, true)), diasAtraso: 0, cupo: 50000, deuda: 10000, debido: 60000, pagadoDeVencido: 60000,
  desde: hace(400), compras90: 8, cumplidas: 0, incumplidas: 0 };
igual("con menos de 3 cuotas no hay número (sin historial suficiente)", [NU.confianza({ cuotas: [cuota(5, true), cuota(20, true)] }, ahora).puntaje, NU.confianza({ cuotas: [cuota(5, true)] }, ahora).faltan], [null, 2]);
igual("un pagador perfecto con ese negocio tiene 100 de confianza", NU.confianza(perfecto, ahora).puntaje, 100);
const atrasado = Object.assign({}, perfecto, { diasAtraso: 45 });
igual("45 días de atraso hoy bajan la confianza y es lo primero en las razones", [NU.confianza(atrasado, ahora).puntaje < 85, NU.confianza(atrasado, ahora).razones[0].t], [true, "Atraso actual"]);
const atrasoViejo = Object.assign({}, perfecto, { cuotas: [cuota(10, true), cuota(40, true), cuota(70, true), cuota(400, false), cuota(430, false), cuota(460, false)] });
const atrasoNuevo = Object.assign({}, perfecto, { cuotas: [cuota(10, false), cuota(40, false), cuota(70, false), cuota(400, true), cuota(430, true), cuota(460, true)] });
igual("lo reciente pesa más: atrasarse este mes resta más que hace un año", NU.confianza(atrasoNuevo, ahora).puntaje < NU.confianza(atrasoViejo, ahora).puntaje, true);
igual("score de la red: sin historial suficiente no hay número", NU.scoreRed([{ cuotas: [cuota(5, true)] }], ahora).total, null);
const red = NU.scoreRed([perfecto, Object.assign({}, perfecto, { desde: hace(500) })], ahora);
igual("score de la red: pagador perfecto en dos negocios queda «Excelente»", [red.tramo[2], red.total >= 900], ["Excelente", true]);
const nuevos = NU.scoreRed([perfecto, Object.assign({}, perfecto, { desde: hace(20) }), Object.assign({}, perfecto, { desde: hace(30) }), Object.assign({}, perfecto, { desde: hace(40) })], ahora);
igual("abrir muchos cupos nuevos a la vez resta en el score de la red", nuevos.total < red.total, true);
igual("mismo motor: la puntualidad pesa igual en los dos (35% del total)", [NU.confianza(perfecto, ahora).factores[0].peso / 100, NU.scoreRed([perfecto], ahora).factores[0].peso / 1000], [0.35, 0.35]);

console.log("\n" + (mal ? "✗ " + mal + " de " + (ok + mal) + " comprobaciones fallaron." : "✓ Las " + ok + " comprobaciones cuadran."));
process.exit(mal ? 1 : 0);
