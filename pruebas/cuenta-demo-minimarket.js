// ===== Cuenta de demostración «Minimarket Lola» (herramienta de taller: NO se publica) =====
// Pedido del dueño (05-dic-2026): una cuenta de negocio completa para analizar y presentar el proyecto, con un cliente
// registrado y relacionado que también puede ingresar. Crea, usando las mismas funciones de js/db.js que usa el sitio:
//   · el administrador y el negocio (minimarket, vende productos), con logo, horario, tienda, meta y datos financieros;
//   · ~60 productos (varios por peso: pan, fiambres, frutas y verduras), con costo, código de barra, lotes y bitácora;
//   · 6 proveedores y sus recepciones semanales desde el 1 de enero de 2026 (algunas por pagar);
//   · 16 clientes (4 con contrato de fiado y firma, el resto sin contrato) y la cuenta de la clienta Alicy, con foto;
// (05-dic-2026, pedido del dueño) Negocio «Minimarket Lola», logo de un dulce, administradora Lola y clienta Alicy.
//   · el historial de ventas día a día desde el 1-ene-2026 hasta hoy (mostrador y clientes, por peso y por unidad,
//     efectivo, débito, transferencia y Crédito F), abonos, cierres de caja diarios y gastos mensuales.
// Las claves son el número del RUT sin dígito verificador (7 números: los RUT se eligieron bajo 10.000.000).
// Uso: con el sitio abierto (local 5512 para probar; 5510 o el sitio oficial para la nube real), cargar este archivo
// en la página y esperar window.DEMO (promesa). Deja el informe en window.DEMO_R.
// REPARAR (05-dic-2026): en la nube, guardados muy seguidos mientras sube el historial grande pueden perderse (así se
// perdieron los cierres, los gastos, la meta y las compras de los clientes la primera vez). Con
// window.DEMO_REPARAR = "<ID del negocio>" el script recalcula el MISMO historial (la semilla es fija) y guarda solo eso,
// una cosa a la vez, esperando que cada envío suba antes del siguiente. Correrlo el mismo día y antes de las 8:00.
window.DEMO = (async function () {
  var DB = window.CREDI_DB;
  if (!DB) throw new Error("No está CREDI_DB: abre el sitio primero.");
  if (DB.listo && DB.listo.then) await DB.listo;
  var R = { pasos: [], avisos: [] }, REPARAR = window.DEMO_REPARAR || "";
  // Espera a que la nube reciba todo lo pendiente (en modo local no hay pendientes)
  async function subir() { for (var i = 0; i < 90 && DB.estadoSync && DB.estadoSync().pendientes > 0; i++) await new Promise(function (r) { setTimeout(r, 1000); }); }
  function log(t) { R.pasos.push(t); console.log("[demo] " + t); }

  // ---------- Azar con semilla (el mismo resultado cada vez) ----------
  var semilla = 20260101;
  function az() { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; }
  function entre(a, b) { return a + Math.floor(az() * (b - a + 1)); }
  function elegir(l) { return l[Math.floor(az() * l.length)]; }
  function elegirPeso(l, peso) { var t = l.reduce(function (s, x) { return s + peso(x); }, 0), r = az() * t; for (var i = 0; i < l.length; i++) { r -= peso(l[i]); if (r <= 0) return l[i]; } return l[l.length - 1]; }

  // ---------- RUT ----------
  function dv(n) { var s = 0, m = 2; String(n).split("").reverse().forEach(function (c) { s += +c * m; m = m === 7 ? 2 : m + 1; }); var r = 11 - s % 11; return r === 11 ? "0" : r === 10 ? "K" : String(r); }
  function rut(b) { return b + "-" + dv(b); }
  var CUERPO_DUENO = "8274916", CUERPO_CLIENTA = "9150384";
  [CUERPO_DUENO, CUERPO_CLIENTA].forEach(function (c) { var p = DB.problemaClave(c); if (p) throw new Error("Clave " + c + ": " + p); });
  var RUT_DUENO = rut(CUERPO_DUENO), RUT_CLIENTA = rut(CUERPO_CLIENTA), RUT_NEGOCIO = rut(77418263);
  if (!REPARAR && DB.cuentaDeRut(RUT_DUENO, "negocio")) throw new Error("Ya existe una cuenta de negocio con el RUT " + RUT_DUENO + ": la demo ya fue creada.");

  // ---------- Imágenes dibujadas aquí (logo, foto de la clienta, foto del dueño y firmas) ----------
  function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
  function rr(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }
  // Logo: un caramelo envuelto (dulce), con «Lola» y «MINIMARKET»
  function logo() {
    var a = lienzo(512, 512), c = a[0], x = a[1];
    var g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, "#FF6FA5"); g.addColorStop(1, "#D9306F");
    rr(x, 0, 0, 512, 512, 110); x.fillStyle = g; x.fill();
    // Brillos de azúcar
    x.fillStyle = "rgba(255,255,255,.35)"; [[70, 80, 6], [440, 96, 5], [92, 300, 4], [430, 290, 6], [250, 60, 4]].forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], p[2], 0, 7); x.fill(); });
    x.save(); x.translate(256, 205); x.rotate(-0.18);
    // Puntas del envoltorio (dos moños)
    x.fillStyle = "#FFD23F";
    [-1, 1].forEach(function (s) { x.beginPath(); x.moveTo(s * 70, -10); x.lineTo(s * 165, -62); x.quadraticCurveTo(s * 140, 0, s * 165, 62); x.lineTo(s * 70, 10); x.closePath(); x.fill(); });
    x.strokeStyle = "#E0A800"; x.lineWidth = 4; [-1, 1].forEach(function (s) { x.beginPath(); x.moveTo(s * 95, -12); x.lineTo(s * 150, -40); x.moveTo(s * 95, 12); x.lineTo(s * 150, 40); x.stroke(); });
    // Cuerpo del caramelo con rayas
    x.beginPath(); x.ellipse(0, 0, 92, 74, 0, 0, Math.PI * 2); x.fillStyle = "#FFFFFF"; x.fill();
    x.save(); x.clip(); x.fillStyle = "#FF4F8B";
    for (var i = -6; i < 6; i++) { x.beginPath(); x.moveTo(i * 34, -80); x.lineTo(i * 34 + 16, -80); x.lineTo(i * 34 + 76, 80); x.lineTo(i * 34 + 60, 80); x.closePath(); x.fill(); }
    x.restore();
    x.lineWidth = 6; x.strokeStyle = "#FFFFFF"; x.beginPath(); x.ellipse(0, 0, 92, 74, 0, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.ellipse(-38, -38, 26, 12, -0.5, 0, Math.PI * 2); x.fill();
    x.restore();
    x.fillStyle = "#FFFFFF"; x.textAlign = "center"; x.font = "800 96px system-ui, Segoe UI, Arial"; x.fillText("Lola", 256, 410);
    x.font = "700 26px system-ui, Segoe UI, Arial"; x.fillStyle = "#FFE27A"; x.fillText("M I N I M A R K E T", 256, 456);
    return c.toDataURL("image/png");
  }
  function retrato(fondo, piel, pelo, ropa, largo) {
    var a = lienzo(320, 320), c = a[0], x = a[1];
    var g = x.createLinearGradient(0, 0, 320, 320); g.addColorStop(0, fondo[0]); g.addColorStop(1, fondo[1]); x.fillStyle = g; x.fillRect(0, 0, 320, 320);
    x.fillStyle = ropa; x.beginPath(); x.ellipse(160, 330, 120, 95, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = piel; x.fillRect(140, 200, 40, 40);
    if (largo) { x.fillStyle = pelo; x.beginPath(); x.ellipse(160, 165, 78, 98, 0, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = piel; x.beginPath(); x.ellipse(160, 150, 58, 70, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = pelo; x.beginPath(); x.ellipse(160, 100, 64, largo ? 40 : 30, 0, Math.PI, Math.PI * 2); x.fill();
    if (largo) { x.beginPath(); x.ellipse(118, 120, 22, 40, 0.3, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(205, 112, 26, 34, -0.5, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = "#2B2B2B"; x.beginPath(); x.arc(138, 150, 5, 0, 7); x.arc(182, 150, 5, 0, 7); x.fill();
    x.strokeStyle = "#A0524A"; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); x.arc(160, 172, 18, 0.2, Math.PI - 0.2); x.stroke();
    return c.toDataURL("image/jpeg", 0.85);
  }
  function firma(t) {
    var a = lienzo(320, 100), c = a[0], x = a[1];
    x.strokeStyle = "#1B2A4A"; x.lineWidth = 2.4; x.lineCap = "round"; x.beginPath(); x.moveTo(12, 70);
    for (var i = 0; i < 9; i++) x.bezierCurveTo(30 + i * 32, 10 + (i % 2) * 70, 40 + i * 32, 80 - (i % 3) * 25, 44 + i * 32, 55);
    x.stroke(); x.font = "italic 13px Georgia"; x.fillStyle = "#1B2A4A"; x.fillText(t, 14, 94);
    return c.toDataURL("image/png");
  }

  // ---------- Datos del negocio ----------
  var DUENO = { nombre: "Lola Valenzuela Soto", correo: "lola.valenzuela@minimarketlola.cl", telefono: "+56 9 6342 7815" };
  var NEG = { nombre: "Minimarket Lola", direccion: "Avenida Los Aromos 1458, local 2", region: "Región Metropolitana de Santiago", comuna: "Maipú", telefono: "+56 2 2745 3812" };
  var CAJERA = "Valentina Muñoz";

  // Proveedores
  var PROV = [
    ["pan", "Panificadora La Espiga Ltda.", 76583214, "Panadería y pastelería", "Héctor Morales", "+56 9 7612 4410", "pedidos@laespiga.cl", "Camino a Melipilla 9870, Maipú"],
    ["lac", "Distribuidora Lácteos del Sur SpA", 77125946, "Lácteos y fiambres", "Paula Gutiérrez", "+56 9 8834 2109", "ventas@lacteosdelsur.cl", "Av. Vicuña Mackenna 6233, La Florida"],
    ["aba", "Comercial Abarrotes Central S.A.", 76904417, "Abarrotes y despensa", "Miguel Ángel Rivas", "+56 2 2557 8820", "contacto@abarrotescentral.cl", "Av. Presidente Frei 3410, Renca"],
    ["beb", "Distribuidora de Bebidas Cordillera Ltda.", 76371558, "Bebidas, jugos y aguas", "Carolina Pérez", "+56 9 9021 3376", "pedidos@bebidascordillera.cl", "Av. Américo Vespucio 1720, Pudahuel"],
    ["fru", "Agrícola Santa Rosa Ltda.", 77260381, "Frutas y verduras", "Juan Carlos Henríquez", "+56 9 7345 6612", "ventas@agricolasantarosa.cl", "Parcela 14, Santa Rosa de Chena, San Bernardo"],
    ["ase", "Aseo y Snacks El Recreo SpA", 76812590, "Aseo, limpieza, snacks y dulces", "Fernanda Lagos", "+56 9 6120 8854", "ventas@elrecreo.cl", "Calle Nueva 2280, Quilicura"]
  ];
  // Productos: [nombre, categoría, precio, costo, proveedor, popularidad, medida, contenido, existencia ideal]
  var P = [
    ["Pan marraqueta", "PANADERÍA", 2290, 1350, "pan", 60, "kg", "", 40], ["Pan hallulla", "PANADERÍA", 2290, 1350, "pan", 45, "kg", "", 35],
    ["Pan amasado", "PANADERÍA", 2690, 1600, "pan", 14, "kg", "", 15], ["Pan integral molde 600 g", "PANADERÍA", 2590, 1690, "pan", 5, "", "600 g", 20],
    ["Queque de vainilla", "PANADERÍA", 3490, 2100, "pan", 3, "", "500 g", 10], ["Dobladitas", "PANADERÍA", 2490, 1450, "pan", 6, "kg", "", 8],
    ["Leche entera 1 L", "LÁCTEOS", 1190, 820, "lac", 28, "", "1 L", 120], ["Leche descremada 1 L", "LÁCTEOS", 1190, 820, "lac", 12, "", "1 L", 60],
    ["Yogur batido frutilla 125 g", "LÁCTEOS", 390, 250, "lac", 14, "", "125 g", 96], ["Mantequilla con sal 250 g", "LÁCTEOS", 2890, 2050, "lac", 7, "", "250 g", 30],
    ["Huevos blancos docena", "LÁCTEOS", 3990, 2900, "lac", 15, "", "12 unidades", 50], ["Queso gauda laminado", "LÁCTEOS", 11990, 8200, "lac", 16, "kg", "", 12],
    ["Jamón de pierna", "CARNES Y PESCADOS", 10990, 7400, "lac", 16, "kg", "", 10], ["Mortadela", "CARNES Y PESCADOS", 6990, 4500, "lac", 6, "kg", "", 6],
    ["Salchichas 20 unidades", "CARNES Y PESCADOS", 3290, 2300, "lac", 7, "", "1 kg", 30], ["Margarina 500 g", "LÁCTEOS", 2190, 1500, "lac", 5, "", "500 g", 24],
    ["Arroz grado 1 1 kg", "ABARROTES", 1690, 1150, "aba", 11, "", "1 kg", 60], ["Azúcar 1 kg", "ABARROTES", 1390, 980, "aba", 9, "", "1 kg", 60],
    ["Aceite maravilla 1 L", "ABARROTES", 2790, 1990, "aba", 8, "", "1 L", 40], ["Fideos spaghetti 400 g", "ABARROTES", 990, 620, "aba", 12, "", "400 g", 80],
    ["Harina con polvos 1 kg", "ABARROTES", 1390, 950, "aba", 5, "", "1 kg", 40], ["Té 100 bolsitas", "ABARROTES", 2490, 1690, "aba", 5, "", "100 unidades", 30],
    ["Café instantáneo 170 g", "ABARROTES", 5990, 4300, "aba", 4, "", "170 g", 20], ["Sal de mesa 1 kg", "ABARROTES", 590, 380, "aba", 3, "", "1 kg", 30],
    ["Atún lomitos en agua 160 g", "ABARROTES", 1790, 1200, "aba", 6, "", "160 g", 48], ["Porotos tórtola 1 kg", "ABARROTES", 2690, 1850, "aba", 3, "", "1 kg", 24],
    ["Lentejas 1 kg", "ABARROTES", 2390, 1650, "aba", 3, "", "1 kg", 24], ["Salsa de tomate 200 g", "ABARROTES", 690, 430, "aba", 8, "", "200 g", 72],
    ["Mayonesa 1 kg", "ABARROTES", 4290, 3000, "aba", 4, "", "1 kg", 18], ["Avena instantánea 900 g", "ABARROTES", 2290, 1550, "aba", 3, "", "900 g", 20],
    ["Bebida cola 3 L", "BEBIDAS", 3290, 2300, "beb", 14, "", "3 L", 48], ["Bebida cola 1,5 L", "BEBIDAS", 1990, 1350, "beb", 12, "", "1,5 L", 60],
    ["Bebida naranja 1,5 L", "BEBIDAS", 1890, 1280, "beb", 6, "", "1,5 L", 36], ["Agua mineral sin gas 1,6 L", "BEBIDAS", 990, 610, "beb", 9, "", "1,6 L", 60],
    ["Jugo néctar durazno 1 L", "BEBIDAS", 1290, 840, "beb", 6, "", "1 L", 36], ["Cerveza lager lata 470 cc", "BEBIDAS", 1190, 780, "beb", 10, "", "470 cc", 96],
    ["Bebida energética 473 cc", "BEBIDAS", 1690, 1100, "beb", 4, "", "473 cc", 36], ["Jugo en polvo sobre", "BEBIDAS", 290, 170, "beb", 7, "", "1 unidad", 120],
    ["Tomate", "FRUTAS Y VERDURAS", 1690, 990, "fru", 18, "kg", "", 30], ["Palta hass", "FRUTAS Y VERDURAS", 4990, 3400, "fru", 13, "kg", "", 20],
    ["Papa", "FRUTAS Y VERDURAS", 1290, 720, "fru", 12, "kg", "", 60], ["Cebolla", "FRUTAS Y VERDURAS", 1190, 650, "fru", 10, "kg", "", 35],
    ["Plátano", "FRUTAS Y VERDURAS", 1490, 900, "fru", 11, "kg", "", 30], ["Manzana roja", "FRUTAS Y VERDURAS", 1590, 950, "fru", 8, "kg", "", 30],
    ["Limón", "FRUTAS Y VERDURAS", 1990, 1200, "fru", 7, "kg", "", 15], ["Zanahoria", "FRUTAS Y VERDURAS", 990, 520, "fru", 5, "kg", "", 20],
    ["Lechuga escarola", "FRUTAS Y VERDURAS", 1190, 650, "fru", 5, "", "1 unidad", 15],
    ["Papel higiénico 4 rollos", "ASEO Y LIMPIEZA", 2690, 1850, "ase", 7, "", "4 rollos", 40], ["Detergente líquido 3 L", "ASEO Y LIMPIEZA", 7990, 5600, "ase", 3, "", "3 L", 14],
    ["Lavaloza 750 ml", "ASEO Y LIMPIEZA", 1790, 1150, "ase", 4, "", "750 ml", 24], ["Cloro 1 L", "ASEO Y LIMPIEZA", 990, 590, "ase", 4, "", "1 L", 30],
    ["Toalla de papel 2 rollos", "ASEO Y LIMPIEZA", 2290, 1550, "ase", 3, "", "2 rollos", 24], ["Jabón de tocador 3 unidades", "ASEO Y LIMPIEZA", 1990, 1300, "ase", 3, "", "3 x 90 g", 24],
    ["Papas fritas 250 g", "SNACKS Y DULCES", 2390, 1600, "ase", 7, "", "250 g", 36], ["Galletas de chocolate 120 g", "SNACKS Y DULCES", 790, 490, "ase", 9, "", "120 g", 60],
    ["Chocolate de leche 100 g", "SNACKS Y DULCES", 1390, 900, "ase", 6, "", "100 g", 40], ["Maní salado 200 g", "SNACKS Y DULCES", 1590, 1000, "ase", 4, "", "200 g", 24],
    ["Helado familiar 1 L", "SNACKS Y DULCES", 3490, 2300, "ase", 3, "", "1 L", 12], ["Chicles menta", "SNACKS Y DULCES", 390, 220, "ase", 6, "", "1 unidad", 80],
    ["Carbón vegetal 2,5 kg", "OTROS", 3990, 2600, "ase", 2, "", "2,5 kg", 15], ["Bolsa de hielo 2 kg", "OTROS", 1490, 800, "beb", 3, "", "2 kg", 12]
  ];
  var PRODUCTOS = P.map(function (p, i) {
    return { sku: "SKU-" + (1001 + i), nombre: p[0], categoria: p[1], valor: p[2], costo: p[3], prov: p[4], pop: p[5], medida: p[6], contenido: p[7], par: p[8],
      barra: p[6] === "kg" ? "200" + String(1001 + i) : "780" + String(4100000000 + i * 7919).slice(0, 10) };
  });
  function prod(sku) { return PRODUCTOS.filter(function (p) { return p.sku === sku; })[0]; }

  // Clientes: [nombre, apellido, cuerpo RUT, teléfono, correo, con contrato (cupo) o 0, frecuencia de compra por semana]
  var CLI = [
    ["Alicy", "Fuentes Araya", CUERPO_CLIENTA, "+56 9 7841 2360", "alicy.fuentes.araya@correo.cl", 180000, 3],
    ["Jorge", "Herrera Pizarro", "7340251", "+56 9 6218 9047", "jorge.herrera.p@correo.cl", 120000, 2.5],
    ["María José", "Castillo Vera", "9518237", "+56 9 8892 1453", "mjcastillo.vera@correo.cl", 150000, 2],
    ["Luis", "Contreras Díaz", "6823401", "+56 9 5531 7782", "luis.contreras.d@correo.cl", 90000, 2],
    ["Patricia", "Rojas Molina", "8061924", "+56 9 9304 6618", "patricia.rojas.m@correo.cl", 0, 1.5],
    ["Felipe", "Sepúlveda Lagos", "9703142", "+56 9 7120 3389", "felipe.sepulveda@correo.cl", 0, 1.2],
    ["Rosa", "Espinoza Cortés", "5492731", "+56 9 6644 0915", "rosa.espinoza.c@correo.cl", 0, 2],
    ["Diego", "Navarro Reyes", "9264175", "+56 9 8150 7426", "diego.navarro.r@correo.cl", 0, 1],
    ["Carmen", "Gallardo Bustos", "6170938", "+56 9 5873 2290", "carmen.gallardo@correo.cl", 0, 1.5],
    ["Ignacio", "Morales Tapia", "9831057", "+56 9 9467 1183", "ignacio.morales.t@correo.cl", 0, 0.8],
    ["Andrea", "Salinas Vidal", "8437102", "+56 9 7035 9921", "andrea.salinas.v@correo.cl", 0, 1],
    ["Héctor", "Figueroa Campos", "4918263", "+56 9 6392 4475", "hector.figueroa@correo.cl", 0, 1.3],
    ["Daniela", "Torres Olivares", "9375216", "+56 9 8721 6034", "daniela.torres.o@correo.cl", 0, 0.9],
    ["Manuel", "Jara Sandoval", "7602483", "+56 9 5216 8840", "manuel.jara.s@correo.cl", 0, 1],
    ["Francisca", "Muñoz Riquelme", "9042716", "+56 9 9183 2257", "francisca.munoz.r@correo.cl", 0, 0.7],
    ["Sergio", "Valdés Ortiz", "6295107", "+56 9 7710 4093", "sergio.valdes.o@correo.cl", 0, 1.1]
  ];
  CLI.forEach(function (c) { var m = DB.problemaRut ? DB.problemaRut(rut(c[2]), "persona") : ""; if (m) throw new Error("RUT de " + c[0] + ": " + m); });

  // ---------- 1. Administrador y negocio ----------
  var negId = REPARAR || DB.nuevoIdNegocio();
  var guardar = function (k, v) { try { DB.guardarDatoNegocio(negId, k, v); } catch (e) { R.avisos.push(k + ": " + e.message); } };
  if (!REPARAR) {
  await DB.registrarNegocio({ id: negId, nombre: DUENO.nombre, rut: RUT_DUENO, correo: DUENO.correo, telefono: DUENO.telefono, clave: CUERPO_DUENO });
  DB.abrirSesion(negId);
  log("Negocio creado: " + negId);
  DB.configurarNegocio(negId, { nombre: NEG.nombre, tipoSociedad: "Sociedad de responsabilidad limitada (Ltda.)", rutNegocio: RUT_NEGOCIO,
    giro: { codigo: "472101", glosa: "Venta al por menor de alimentos en comercios especializados (almacenes pequeños y minimarket)" },
    direccion: NEG.direccion, region: NEG.region, comuna: NEG.comuna, telefono: NEG.telefono, representante: { nombre: DUENO.nombre, rut: RUT_DUENO }, logo: logo() });
  try { DB.cambiarFoto("negocio", logo(), negId); } catch (e) { R.avisos.push("Logo como foto: " + e.message); }
  try { DB.cambiarFoto("dueno", retrato(["#FFF1D6", "#FBD9A8"], "#E8B894", "#2E1D16", "#D2477A", true)); } catch (e) { R.avisos.push("Foto del dueño: " + e.message); }
  guardar("tipoNegocio", "productos");
  guardar("horarios", [1, 2, 3, 4, 5, 6, 7].map(function (d) { return d === 7 ? { dia: 7, abre: "09:00", cierra: "14:00", cerrado: false } : { dia: d, abre: "08:00", cierra: "22:00", cerrado: false }; }));
  guardar("tienda", { activa: true, modo: "abierta", preparacion: 20, ocultos: [], mensaje: "Pan calentito todo el día y los dulces de Lola. Retira tu pedido en el local." });
  guardar("stockMinimo", 6);
  guardar("diasVence", 10);
  guardar("avisoCierre", { activo: true, minutos: 30 });
  guardar("datosFinancieros", { caja: 350000, banco: 4850000, otrosActivos: 300000, activoFijo: 9800000, pasivoCorriente: 1450000, pasivoLargo: 3200000, capital: 8000000 });
  guardar("cupones", [{ id: "CUTRIGAL10", codigo: "TRIGAL10", tipo: "general", descuento: { modo: "%", valor: 10 }, sku: "", nombreProducto: "", desde: "2026-03-01", hasta: "2026-12-31", usosMax: 0, usos: 0, activo: true,
    usosPorCliente: 1, minimo: 10000, bases: "10% de descuento en compras sobre $10.000. Uno por cliente.", para: "todos", clientes: [], creadoEn: "2026-03-01T12:00:00.000Z" }]);

  }   // fin de «si no es REPARAR» (paso 1)
  DB.abrirSesion(negId);
  // ---------- 2. Proveedores ----------
  var provs = PROV.map(function (p, i) {
    return { id: "PV" + p[0].toUpperCase() + (2601 + i), clave: p[0], nombre: p[1], rut: DB.formatearRut ? DB.formatearRut(rut(p[2])) : rut(p[2]), rubro: p[3], contacto: p[4], telefono: p[5], correo: p[6], direccion: p[7],
      notas: "Despacho semanal. Pago a 15 días con factura.", foto: "", creadoEn: "2025-12-20T13:00:00.000Z" };
  });
  function provDe(k) { return provs.filter(function (p) { return p.clave === k; })[0]; }
  if (!REPARAR) guardar("proveedores", provs.map(function (p) { var o = Object.assign({}, p); delete o.clave; return o; }));
  log("Proveedores: " + provs.length);

  // ---------- 3. Clientes ----------
  var clientesId = {};
  for (var ci = 0; ci < CLI.length && !REPARAR; ci++) {
    var c = CLI[ci], d = { rut: rut(c[2]), nombre: c[0], apellido: c[1], correo: c[4], telefono: c[3] };
    if (c[5]) Object.assign(d, { monto: c[5], credito: "si", firma: { rut: rut(c[2]), imagen: firma(c[0] + " " + c[1]) } });
    else Object.assign(d, { monto: 0, sinContrato: true });
    try { var r0 = DB.guardarClienteDeNegocio(negId, d); clientesId[c[2]] = (r0 && r0.id) || null; } catch (e) { R.avisos.push("Cliente " + c[0] + ": " + e.message); }
  }
  DB.clientesDeNegocio(negId).forEach(function (x) { var k = String(x.rut).replace(/[^0-9kK]/g, "").slice(0, -1); clientesId[k] = x.id; });   // sin el dígito verificador (también si es K)
  log("Clientes: " + Object.keys(clientesId).length);

  // ---------- 4. Historial día a día desde el 1-ene-2026 ----------
  var ahora = new Date(), inicio = new Date(2026, 0, 1);
  var folioV = 10000, folioP = 5000, folioRC = 0;
  var mostrador = [], movs = {}, cierres = [], recepciones = [], gastos = [];
  CLI.forEach(function (c) { movs[c[2]] = { compras: [], pagos: [], bitacora: [] }; });
  var stock = {}, vendidoDesde = {};
  PRODUCTOS.forEach(function (p) { stock[p.sku] = p.par; vendidoDesde[p.sku] = 0; });
  var ultimaRec = {};
  function redMonto(n) { return Math.round(n); }
  function cantidadPara(p) {
    if (p.medida === "kg") {
      if (/^Pan/.test(p.nombre) || p.nombre === "Dobladitas") return Math.round((0.25 + az() * 1.1) * 1000) / 1000;
      if (p.categoria === "FRUTAS Y VERDURAS") return Math.round((0.4 + az() * 1.6) * 1000) / 1000;
      return Math.round((0.15 + az() * 0.35) * 1000) / 1000;   // fiambres y quesos
    }
    return az() < 0.8 ? 1 : entre(2, 4);
  }
  function armarItems(n) {
    var items = [], usados = {};
    // El pan va en muchas compras (es lo que más se vende)
    if (az() < 0.45) { var pn = az() < 0.6 ? PRODUCTOS[0] : PRODUCTOS[1]; usados[pn.sku] = 1; items.push(pn); }
    while (items.length < n) { var p = elegirPeso(PRODUCTOS, function (x) { return usados[x.sku] ? 0 : x.pop; }); usados[p.sku] = 1; items.push(p); }
    return items.map(function (p) { var o = { nombre: p.nombre, sku: p.sku, cantidad: cantidadPara(p), valor: p.valor }; if (p.medida) o.medida = p.medida; return o; });
  }
  function totalDe(items) { return items.reduce(function (s, z) { return s + redMonto(z.cantidad * z.valor); }, 0); }
  function sesionDe(f) { return "C" + ("0" + f.getDate()).slice(-2) + ("0" + (f.getMonth() + 1)).slice(-2) + "-01"; }
  function iso(f) { return f.toISOString(); }
  function horaAl(f, minutos) { var x = new Date(f.getFullYear(), f.getMonth(), f.getDate(), 0, 0, 0); x.setMinutes(minutos); return x; }
  function horaVenta(f, dom) {
    // Más ventas en la mañana (pan) y al salir del trabajo
    var r = az(), m = dom ? 9 * 60 + az() * 290 : r < 0.35 ? 8 * 60 + az() * 180 : r < 0.6 ? 11 * 60 + az() * 300 : 17 * 60 + 30 + az() * 270;
    return horaAl(f, Math.round(m));
  }
  var eventos = [];   // todas las ventas, para darles folio en orden

  for (var dia = new Date(inicio); dia <= ahora; dia.setDate(dia.getDate() + 1)) {
    var f = new Date(dia), dom = f.getDay() === 0, sab = f.getDay() === 6, mes = f.getMonth();
    var base = dom ? 6 : sab ? 15 : 11;
    if (mes === 11) base += 3; if (mes === 8 && f.getDate() >= 16 && f.getDate() <= 19) base += 6; if (mes === 1) base -= 2;   // diciembre y fiestas patrias suben, febrero baja
    if (f.getMonth() === 0 && f.getDate() === 1) base = 3;   // 1 de enero
    var nVentas = Math.max(2, base + entre(-2, 3));
    var cajero = (f.getDay() >= 1 && f.getDay() <= 3) || dom ? DUENO.nombre : CAJERA;
    for (var v = 0; v < nVentas; v++) {
      var fv = horaVenta(f, dom); if (fv > ahora) continue;
      var items = armarItems(entre(1, 5) - (az() < 0.4 ? 1 : 0) || 1);
      eventos.push({ fecha: fv, items: items, cliente: null, cajero: cajero });
    }
    // Compras de los clientes registrados
    CLI.forEach(function (c) {
      if (az() < c[6] / 7) {
        var fc = horaVenta(f, dom); if (fc > ahora) return;
        eventos.push({ fecha: fc, items: armarItems(entre(2, 6)), cliente: c, cajero: cajero });
      }
    });
  }
  eventos.sort(function (a, b) { return a.fecha - b.fecha; });

  // Ventas con su medio de pago, stock y recepciones semanales
  var porDia = {};
  eventos.forEach(function (e) {
    // Recepción del lunes (o la primera venta de la semana) por cada proveedor: repone hasta la existencia ideal
    var lunes = new Date(e.fecha); lunes.setHours(7, 30, 0, 0); lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
    var claveSem = lunes.toISOString().slice(0, 10);
    PROV.forEach(function (pv, i) {
      var k = pv[0], cada = k === "pan" || k === "fru" ? 1 : k === "lac" ? 1 : 2;   // pan, frutas y lácteos cada semana; el resto cada 2
      var semN = Math.floor((lunes - inicio) / (7 * 864e5));
      if (semN % cada) return;
      var marca = claveSem + "|" + k; if (ultimaRec[marca]) return; ultimaRec[marca] = 1;
      var fRec = new Date(lunes.getTime() + i * 25 * 60000); if (fRec > ahora) return;
      var its = PRODUCTOS.filter(function (p) { return p.prov === k; }).map(function (p) {
        var falta = p.par * (cada === 2 ? 1.6 : 1.15) - stock[p.sku];
        if (falta <= 0.2) return null;
        var cant = p.medida === "kg" ? Math.round(falta * 10) / 10 : Math.ceil(falta);
        var antes = stock[p.sku]; stock[p.sku] = Math.round((antes + cant) * 1000) / 1000;
        return { sku: p.sku, nombre: p.nombre, cantidad: cant, costo: p.costo, stockAntes: Math.round(antes * 1000) / 1000, stockDespues: stock[p.sku], vence: "", lote: "" };
      }).filter(Boolean);
      if (!its.length) return;
      var prv = provDe(k), id = "RC-" + ("0000" + (++folioRC)).slice(-4), tot = its.reduce(function (s, z) { return s + Math.round(z.cantidad * z.costo); }, 0);
      var diasAtras = (ahora - fRec) / 864e5, porPagar = diasAtras < 12 && k !== "pan" && k !== "fru";
      recepciones.push({ id: id, fecha: iso(fRec), proveedorId: prv.id, proveedor: prv.nombre, documento: { tipo: k === "pan" || k === "fru" ? "Guía de despacho" : "Factura", numero: String(entre(10000, 99999)) }, docId: "",
        items: its, total: tot, recibidoPor: DUENO.nombre,
        pago: porPagar ? { estado: "por pagar", vence: new Date(fRec.getTime() + 15 * 864e5).toISOString().slice(0, 10) } : { estado: "pagada", pagadaEn: iso(new Date(fRec.getTime() + (k === "pan" || k === "fru" ? 0 : 10 * 864e5))), medio: k === "pan" || k === "fru" ? "Efectivo" : "Transferencia" },
        nota: "", registradaEn: iso(fRec) });
    });
    // La venta
    var x = { id: "V-" + (++folioV), fecha: iso(e.fecha), total: totalDe(e.items), medio: "Efectivo", asistente: e.cajero, asistenteId: e.cajero === DUENO.nombre ? "ADMIN" : "", sesionCaja: sesionDe(e.fecha), caja: true, puesto: 1, items: e.items };
    var r = az();
    if (e.cliente && e.cliente[5] && r < 0.55) { x.medio = "Crédito F"; x.credito = x.total; x.cuotas = x.total > 25000 ? 2 : 1; x.periodo = "Mensual"; }
    else if (r < 0.46) { var paga = Math.ceil(x.total / (x.total > 9000 ? 10000 : x.total > 4000 ? 5000 : 1000)) * (x.total > 9000 ? 10000 : x.total > 4000 ? 5000 : 1000); x.efectivo = { monto: x.total, paga: paga, vuelto: paga - x.total }; }
    else if (r < 0.84) x.medio = "Débito";
    else { x.medio = "Transferencia"; x.transferencia = { monto: x.total }; }
    e.items.forEach(function (z) { stock[z.sku] = Math.round((stock[z.sku] - z.cantidad) * 1000) / 1000; });
    if (e.cliente) movs[e.cliente[2]].compras.push(x); else mostrador.push(x);
    var kd = x.sesionCaja + "|" + x.fecha.slice(0, 10);
    var dd = new Date(e.fecha); dd.setHours(0, 0, 0, 0);
    var kDia = dd.getTime();
    (porDia[kDia] = porDia[kDia] || { ventas: [], abonos: [], cajero: e.cajero, fecha: dd }).ventas.push(x);
  });
  log("Ventas generadas: " + eventos.length + " (mostrador " + mostrador.length + ")");

  // Abonos de los clientes con fiado: pagan lo del mes anterior a inicio de mes (algunos dejan saldo)
  CLI.forEach(function (c) {
    if (!c[5]) return;
    var m = movs[c[2]], deuda = 0, cps = m.compras.slice().sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; }), j = 0;
    for (var mes = 1; mes <= ahora.getMonth(); mes++) {
      var corte = new Date(2026, mes, 1);
      while (j < cps.length && new Date(cps[j].fecha) < corte) { if (cps[j].credito) deuda += cps[j].credito; j++; }
      if (deuda <= 0) continue;
      var fp = new Date(2026, mes, entre(1, 6), entre(10, 19), entre(0, 59)); if (fp > ahora) continue;
      var monto = c[2] === CUERPO_CLIENTA ? deuda : Math.round(deuda * (0.7 + az() * 0.3) / 100) * 100;
      if (monto <= 0) continue;
      var pg = { id: "P-" + (++folioP), fecha: iso(fp), monto: monto, medio: az() < 0.6 ? "Efectivo" : "Transferencia", saldoAntes: deuda, saldo: deuda - monto, tipo: monto >= deuda ? "Pago total" : "Abono parcial", registradoPor: DUENO.nombre };
      deuda -= monto; m.pagos.push(pg);
      var dd = new Date(fp); dd.setHours(0, 0, 0, 0);
      if (porDia[dd.getTime()]) porDia[dd.getTime()].abonos.push(pg);
    }
  });

  // Cierres de caja diarios
  Object.keys(porDia).map(Number).sort().forEach(function (k) {
    var dd = porDia[k], f = dd.fecha; if (f.toDateString() === ahora.toDateString()) return;   // hoy la caja sigue abierta
    var medios = {}; dd.ventas.forEach(function (x) { medios[x.medio] = (medios[x.medio] || 0) + x.total; });
    var total = dd.ventas.reduce(function (s, x) { return s + x.total; }, 0), abEf = dd.abonos.filter(function (p) { return p.medio === "Efectivo"; }).reduce(function (s, p) { return s + p.monto; }, 0);
    var fondo = 30000, esperado = fondo + (medios.Efectivo || 0) + abEf, r = az(), dif = r < 0.08 ? -entre(1, 30) * 100 : r < 0.12 ? entre(1, 10) * 100 : 0;
    var cierre = new Date(f); cierre.setHours(f.getDay() === 0 ? 14 : 22, entre(5, 25), 0, 0);
    var desde = new Date(f); desde.setHours(f.getDay() === 0 ? 9 : 8, 0, 0, 0);
    var ses = sesionDe(f);
    cierres.push({ id: ses, sesion: ses, fecha: iso(cierre), desde: iso(desde), cajero: dd.cajero, rut: dd.cajero === DUENO.nombre ? RUT_DUENO : "", trabajadorId: dd.cajero === DUENO.nombre ? "ADMIN" : "", puesto: 1,
      ventas: dd.ventas.length, total: total, medios: medios, descuentos: 0, fondo: fondo, abonosEfectivo: abEf, devolucionesEfectivo: 0, devolucionesAnulacion: 0, abonosAnulados: 0, anulaciones: [],
      esperado: esperado, cerradoPor: DUENO.nombre, contado: esperado + dif, conteo: {}, diferencia: dif,
      nota: dif < 0 ? "Faltante menor: se revisó con la cajera, posible vuelto mal entregado." : dif > 0 ? "Sobrante menor: vuelto no retirado por un cliente." : "" });
  });
  log("Cierres de caja: " + cierres.length + " · recepciones: " + recepciones.length);

  // Gastos mensuales
  for (var gm = 0; gm <= ahora.getMonth(); gm++) {
    var fg = function (d) { return "2026-" + ("0" + (gm + 1)).slice(-2) + "-" + ("0" + d).slice(-2); };
    var fin = gm === ahora.getMonth();
    [["Arriendo", "Arriendo del local", 680000, 5, "Transferencia"], ["Luz", "Cuenta de luz (refrigeradores y vitrinas)", 128000 + entre(-15, 35) * 1000, 12, "Transferencia"],
     ["Agua", "Cuenta de agua", 24000 + entre(0, 9) * 1000, 14, "Transferencia"], ["Gas", "Gas para el horno de calentar pan", 32000 + entre(0, 8) * 1000, 9, "Efectivo"],
     ["Internet y teléfono", "Plan de internet y teléfono", 32990, 8, "Débito"], ["Sueldos", "Sueldo de " + CAJERA + " (cajera)", 620000, 30, "Transferencia"],
     ["Imposiciones", "Imposiciones de " + CAJERA, 118000, 10, "Transferencia"], ["Impuestos y contador", "Honorarios del contador", 85000, 15, "Transferencia"],
     ["Bolsas e insumos", "Bolsas, papel para pan y rollos de boleta", 28000 + entre(0, 12) * 1000, 3, "Efectivo"], ["Comisiones bancarias", "Comisión del pago con tarjeta", 38000 + entre(0, 20) * 1000, 28, "Débito"]]
      .forEach(function (g, i) {
        var f = fg(Math.min(g[3], 28)); if (fin && new Date(f) > ahora) return;
        gastos.push({ id: "G26" + ("0" + (gm + 1)).slice(-2) + i, fecha: f, categoria: g[0], detalle: g[1], monto: g[2], medio: g[4], quien: DUENO.nombre, creadoEn: f + "T12:00:00.000Z" });
      });
    if (gm === 4) gastos.push({ id: "G2605M", fecha: "2026-05-19", categoria: "Mantención y reparaciones", detalle: "Reparación del refrigerador de lácteos", monto: 145000, medio: "Transferencia", quien: DUENO.nombre, creadoEn: "2026-05-19T12:00:00.000Z" });
    if (gm === 8) gastos.push({ id: "G2609P", fecha: "2026-09-10", categoria: "Publicidad", detalle: "Volantes y lienzo para Fiestas Patrias", monto: 65000, medio: "Efectivo", quien: DUENO.nombre, creadoEn: "2026-09-10T12:00:00.000Z" });
  }

  // ---------- 5. Inventario final (con lo vendido y lo recibido) ----------
  var ultimaRecDe = {};
  recepciones.forEach(function (r) { r.items.forEach(function (z) { ultimaRecDe[z.sku] = { r: r, z: z }; }); });
  var inventario = PRODUCTOS.map(function (p, i) {
    var st = Math.max(p.medida === "kg" ? 0.5 : 1, Math.round(stock[p.sku] * (p.medida === "kg" ? 1000 : 1)) / (p.medida === "kg" ? 1000 : 1));
    if (i % 17 === 5) st = p.medida === "kg" ? 1.2 : 3;   // algunos con stock bajo, para ver las alertas
    var ur = ultimaRecDe[p.sku], bit = [{ fecha: "2025-12-28T10:00:00.000Z", quien: DUENO.nombre, texto: "Producto creado con stock inicial " + p.par + "." }];
    if (ur) bit.push({ fecha: ur.r.fecha, quien: DUENO.nombre, texto: "Recepción " + ur.r.id + " de " + ur.r.proveedor + " (" + ur.r.documento.tipo + " N.º " + ur.r.documento.numero + "): +" + ur.z.cantidad + " unidades (stock " + ur.z.stockAntes + " → " + ur.z.stockDespues + ")." });
    var o = { sku: p.sku, nombre: p.nombre, categoria: p.categoria, valor: p.valor, costo: p.costo, stock: st, barra: p.barra, creado: "2025-12-28T10:00:00.000Z", bitacora: bit,
      capas: ur ? [{ rec: ur.r.id, cantidad: ur.z.cantidad, queda: st, costo: p.costo, fecha: ur.r.fecha }] : [] };
    if (p.medida) o.medida = p.medida;
    if (p.contenido) o.contenido = p.contenido;
    if (p.categoria === "LÁCTEOS" && !p.medida && ur) { var ve = new Date(ahora.getTime() + (i % 3 === 0 ? 6 : 24) * 864e5); o.lotes = [{ vence: ve.toISOString().slice(0, 10), lote: "L" + (2600 + i), cantidad: ur.z.cantidad, queda: st, costo: p.costo, rec: ur.r.id, desde: ur.r.fecha }]; }
    return o;
  });
  if (!REPARAR) { DB.guardarInventario(negId, inventario, 1000 + PRODUCTOS.length); await subir(); }
  log("Productos: " + inventario.length);

  // ---------- 6. Guardar historial ----------
  mostrador.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
  if (!REPARAR) { DB.guardarMostrador(negId, mostrador); await subir(); guardar("recepciones", recepciones); await subir(); }
  guardar("cierres", cierres.slice(-500)); await subir();
  guardar("gastos", gastos); await subir();
  // Meta de ventas: un poco sobre el promedio real
  var totalAnual = eventos.reduce(function (s, e) { return s + totalDe(e.items); }, 0), dias = Object.keys(porDia).length || 1;
  guardar("metaVentas", { diaria: Math.round(totalAnual / dias * 1.08 / 1000) * 1000, mensual: Math.round(totalAnual / dias * 30 * 1.08 / 10000) * 10000 }); await subir();
  for (var mi = 0; mi < CLI.length; mi++) {
    var cm = CLI[mi], idm = clientesId[cm[2]]; if (!idm) continue;
    try { DB.guardarMovimientos(negId, idm, movs[cm[2]]); } catch (e) { R.avisos.push("Movimientos de " + cm[0] + ": " + e.message); }
    await subir();
  }
  log("Ventas totales: $" + totalAnual.toLocaleString("es-CL") + " en " + dias + " días");

  // ---------- 7. Cuenta de la clienta Alicy (con foto y tarjeta) ----------
  var camilaId = clientesId[CUERPO_CLIENTA];
  if (!REPARAR) {
  try { DB.emitirTarjeta(camilaId, DUENO.nombre, "Emisión"); } catch (e) { R.avisos.push("Tarjeta: " + e.message); }
  var cc = await DB.registrarCliente({ negocioRut: RUT_NEGOCIO, rut: RUT_CLIENTA, nombre: "Alicy Fuentes Araya", correo: "alicy.fuentes.araya@correo.cl", telefono: "+56 9 7841 2360", clave: CUERPO_CLIENTA });
  DB.abrirSesionCliente((cc && cc.id) || camilaId);
  try { DB.cambiarFoto("cliente", retrato(["#E3EEFC", "#BFD5F5"], "#F0C7A6", "#7A4A2A", "#2F6FD6", true)); } catch (e) { R.avisos.push("Foto de Alicy: " + e.message); }
  DB.cerrarSesionCliente && DB.cerrarSesionCliente();
  DB.abrirSesion(negId);
  log("Clienta con cuenta: " + camilaId);
  }

  window.DEMO_R = R;
  R.credenciales = { negocio: { id: negId, nombre: NEG.nombre, rut: RUT_DUENO, clave: CUERPO_DUENO }, cliente: { id: camilaId, nombre: "Alicy Fuentes Araya", rut: RUT_CLIENTA, clave: CUERPO_CLIENTA } };
  R.resumen = { ventas: eventos.length, mostrador: mostrador.length, total: totalAnual, cierres: cierres.length, recepciones: recepciones.length, gastos: gastos.length, clientes: Object.keys(clientesId).length };
  return R;
})();
