// ===== Base de datos de Logabilim =====
// Los datos viven en la nube (Firebase Firestore, colecciones "negocios" y "clientes"), compartidos
// por todos los que abren el sitio. En la página se trabaja con una copia en memoria que se mantiene
// al día en tiempo real; cada cambio se sube a la nube. Si Firebase no carga (sin internet), el sitio
// sigue funcionando con la copia guardada en este navegador (localStorage).
// Todo el resto del sitio usa solo las funciones de window.CREDI_DB.
(function () {
  var CLAVE_BD = "credibarrio_bd";
  var VERSION = 1;
  // (19-nov-2026) Los dos modos de fiado: «Crédito F» es el fiado con acuerdo de pago diferido (cupo y contrato)
  // y «Fiado Lite» es el fiado que el negocio anota sin acuerdo previo. Los dos son deuda del cliente y los dos
  // generan cuotas y vencimientos.
  function esFiadoMedio(m) { return m === "Crédito F" || m === "Fiado Lite"; }
  // «ventas_activas»: compras en curso compartidas en tiempo real entre la caja del negocio y la cuenta del cliente
  var COLECCIONES = ["negocios", "clientes", "chats", "bajas", "ia", "conversaciones", "blog", "equipo", "ventas_activas"];
  // (30-nov-2026, auditoría caso 3) El equipo de Soporte (con las huellas de sus claves) solo lo usa base-de-datos.html:
  // la app y la portada ya no lo descargan en cada visita.
  if (typeof location !== "undefined" && location.pathname && !/base-de-datos\.html$/.test(location.pathname)) COLECCIONES = COLECCIONES.filter(function (c) { return c !== "equipo"; });

  var FIREBASE_CONFIG = {
    apiKey: "AIzaSyDkJgcfYqTHxHaPhbXWJxDdHNMoGVfP68M",
    authDomain: "credibarrio.firebaseapp.com",
    projectId: "credibarrio",
    storageBucket: "credibarrio.firebasestorage.app",
    messagingSenderId: "704166425815",
    appId: "1:704166425815:web:0daa9fcd65c6fd890b6c92"
  };

  function vacia() { return { version: VERSION, negocios: {}, clientes: {}, chats: {}, bajas: {}, ia: {}, conversaciones: {}, blog: {}, equipo: {}, ventas_activas: {} }; }
  function copia(x) { return JSON.parse(JSON.stringify(x)); }
  function leerLocal() {
    var bd = null;
    try { bd = JSON.parse(localStorage.getItem(CLAVE_BD) || "null"); } catch (e) {}
    if (!bd || bd.version !== VERSION) bd = vacia();
    if (!bd.negocios) bd.negocios = {};
    if (!bd.clientes) bd.clientes = {};
    if (!bd.chats) bd.chats = {};
    if (!bd.bajas) bd.bajas = {};
    if (!bd.ia) bd.ia = {};
    if (!bd.conversaciones) bd.conversaciones = {};
    if (!bd.blog) bd.blog = {};
    if (!bd.equipo || COLECCIONES.indexOf("equipo") < 0) bd.equipo = {};   // fuera del panel no se guarda copia del equipo
    if (!bd.ventas_activas) bd.ventas_activas = {};
    return bd;
  }
  // La copia en el navegador no lleva la copia cifrada de las claves (solo la usa la administración, y se lee de la nube).
  // Las huellas (sal + SHA-256) se mantienen para poder entrar sin conexión.
  function sinCopiaCifrada(v) {
    if (Array.isArray(v)) return v.map(sinCopiaCifrada);
    if (!v || typeof v !== "object") return v;
    var o = {};
    Object.keys(v).forEach(function (k) { if (k !== "cifrada") o[k] = sinCopiaCifrada(v[k]); });
    return o;
  }
  // (05-dic-2026, rendimiento) Escribir la copia del equipo es convertir la base entera a texto (más de 100 ms con 3 MB) y
  // se hacía con cada guardado y con cada aviso de la nube, varias veces por segundo. Con la nube activa se junta en una
  // sola escritura a los 2 s (lo que aún no sube ya queda a salvo en la cola de Firebase, enablePersistence) y se escribe
  // al tiro al ocultar o cerrar la página. Sin nube la copia del equipo es la única: se escribe en el momento.
  var localPendiente = null;
  function guardarLocalYa() {
    clearTimeout(localPendiente); localPendiente = null;
    try { localStorage.setItem(CLAVE_BD, JSON.stringify(sinCopiaCifrada(cache))); } catch (e) {}
  }
  // (06-dic-2026, rendimiento) Versión de la memoria: sube con cada cambio. Otras pantallas la usan para no recalcular
  // lo que no cambió (firmaDatos en perfil.js).
  var versionBD = 0;
  function version() { return versionBD; }
  function guardarLocal() {
    versionBD++;
    if (!nube) return guardarLocalYa();
    if (!localPendiente) localPendiente = setTimeout(guardarLocalYa, 2000);
  }
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", function () { if (document.hidden && localPendiente) guardarLocalYa(); });
    window.addEventListener("pagehide", function () { if (localPendiente) guardarLocalYa(); });
  }

  var cache = vacia();   // copia en memoria de toda la base
  var nube = null;       // Firestore (null = modo local)
  var modo = "local";

  // Avisa a la página que hubo cambios (las vistas ya escuchan el evento "storage")
  // (05-dic-2026, rendimiento) Los avisos que llegan juntos (al abrir llegan las 9 colecciones y las partes, una tras otra)
  // se juntan en uno solo: cada aviso hace repintar una docena de partes de la pantalla.
  var avisoPendiente = null;
  function avisarCambios() {
    versionBD++;
    if (avisoPendiente) return;
    avisoPendiente = setTimeout(function () {
      avisoPendiente = null;
      try { window.dispatchEvent(new StorageEvent("storage", { key: CLAVE_BD })); } catch (e) {}
    }, 80);
  }


  // JSON con las claves ordenadas: dos objetos iguales dan el mismo texto aunque sus campos vengan
  // en otro orden (Firestore los devuelve ordenados; los creados aquí, no)
  function estable(x) {
    if (x === undefined) return "undefined";
    if (x === null || typeof x !== "object") return JSON.stringify(x);
    if (Array.isArray(x)) return "[" + x.map(estable).join(",") + "]";
    return "{" + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ":" + estable(x[k]); }).join(",") + "}";
  }

  // Campos que cambiaron en un documento: { "campo": valor } y, en "fichas" (el cliente en cada
  // negocio), "fichas.RNEG…" negocio por negocio, para que dos equipos que cambian cosas distintas
  // no se pisen. El valor BORRAR indica un campo que se quitó.
  var BORRAR = {};
  var SUBCAMPOS = ["fichas", "folios"];
  function camposCambiados(antes, ahora) {
    var campos = {}, hay = false;
    function unir(a, b) { return Object.keys(a).concat(Object.keys(b)).filter(function (k, i, l) { return l.indexOf(k) === i; }); }
    unir(antes, ahora).forEach(function (k) {
      // (auditoría, punto 3) «folios» también va por partes: dos cajas que reservan V- y P- a la vez no se pisan
      if (SUBCAMPOS.indexOf(k) >= 0 && esObjeto(antes[k]) && esObjeto(ahora[k])) {
        unir(antes[k], ahora[k]).forEach(function (n) {
          if (estable(antes[k][n]) !== estable(ahora[k][n])) {
            campos[k + "." + n] = ahora[k][n] === undefined ? BORRAR : ahora[k][n];
            hay = true;
          }
        });
      } else if (estable(antes[k]) !== estable(ahora[k])) {
        campos[k] = ahora[k] === undefined ? BORRAR : ahora[k];
        hay = true;
      }
    });
    return hay ? campos : null;
  }
  function aplicarCampos(doc, campos) {
    Object.keys(campos).forEach(function (k) {
      var v = campos[k];
      var punto = k.indexOf("."), sc = punto > 0 ? k.slice(0, punto) : "";
      if (sc && SUBCAMPOS.indexOf(sc) >= 0) {
        if (!esObjeto(doc[sc])) doc[sc] = {};
        var n = k.slice(punto + 1);
        if (v === BORRAR) delete doc[sc][n]; else doc[sc][n] = copia(v);
      } else if (v === BORRAR) delete doc[k];
      else doc[k] = copia(v);
    });
  }
  function paraNube(campos) {
    var r = {};
    Object.keys(campos).forEach(function (k) { r[k] = campos[k] === BORRAR ? firebase.firestore.FieldValue.delete() : sinListasAnidadas(campos[k]); });
    return r;
  }
  // Firestore rechaza «listas dentro de listas» (y con eso fallaba todo el guardado, por ejemplo al firmar un contrato).
  // Antes de enviar, cada lista que esté dentro de otra lista se convierte en objeto { "0": …, "1": … }:
  // se sigue leyendo igual con x[0], x[1].
  // (20-nov-2026) Firestore también rechaza los valores «undefined» (por ejemplo «oferta: undefined» en los productos de un
  // pedido para retiro): el guardado se caía entero antes de salir y el pedido quedaba solo en el teléfono del cliente,
  // hasta que otro guardado (la cancelación) lo subía junto con todo. Ahora un campo undefined simplemente no se envía
  // y, dentro de una lista, se envía como null.
  function sinListasAnidadas(v, dentroDeLista) {
    if (Array.isArray(v)) {
      var l = v.map(function (x) { return x === undefined ? null : sinListasAnidadas(x, true); });
      if (!dentroDeLista) return l;
      var o = {}; l.forEach(function (x, i) { o[i] = x; }); return o;
    }
    if (v && typeof v === "object" && !(v instanceof Date) && Object.getPrototypeOf(v) === Object.prototype) {
      var r = {}; Object.keys(v).forEach(function (k) { if (v[k] !== undefined) r[k] = sinListasAnidadas(v[k], false); }); return r;
    }
    return v;
  }

  // ===================== Datos grandes del negocio en partes (20-nov-2026) =====================
  // Firestore acepta como máximo 1 MB por documento. Un negocio con mucho movimiento llegaba a ese límite (las ventas de
  // mostrador, los pedidos con su chat, los avisos, las reservas, el inventario con su historial…) y desde ese momento
  // ningún cambio del negocio se podía guardar. Ahora esas listas viven en la colección «negocios_partes»:
  //   «RNEG…~campo»            = índice { tipo: "indice", negocioId, campo, partes: [ids en orden], n }
  //   «RNEG…~campo~xxxx»       = parte  { tipo: "parte", negocioId, campo, items: [...] }   (≤ ~350 KB cada una)
  // El resto del sitio no se entera: en la memoria el negocio sigue completo. Los cortes entre partes dependen del
  // contenido (no de la posición), así que agregar una venta reescribe solo la parte que cambió.
  // Cada guardado va en un lote atómico (todo o nada): si las reglas de Firebase no permitieran esta colección, no se
  // pierde nada y se vuelve a guardar como antes, dentro del documento del negocio.
  // Si un equipo con una versión anterior escribe la lista dentro del documento, lo nuevo que traiga se suma.
  var PESADOS = ["mostrador", "pedidos", "avisos", "reservas", "inventario", "fiadoLite", "ventasAnuladas", "turnos", "cierres",
    "asientos", "recepciones", "gastos", "canastasLibres", "redPrestamos", "redGarantias", "monedaHistorial"];
  var NUEVOS_PRIMERO = { mostrador: 1 };   // listas donde lo nuevo va al principio
  var COL_PARTES = "negocios_partes", MAX_PARTE = 350000;
  var partes = {};          // partes[negocioId][campo] = { indice: [ids] | null, docs: { id: items } }
  var inlineRemoto = {};    // inlineRemoto[negocioId][campo] = true si la nube aún tiene esa lista dentro del documento
  var partesModo = null;    // null = aún no se sabe · true = se guarda en partes · false = las reglas no lo permiten
  function esPesado(campo) { return PESADOS.indexOf(campo) >= 0; }
  function hash32(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function claveItem(x) { return x && typeof x === "object" && (x.id || x.sku || x.folio) ? String(x.id || x.sku || x.folio) : estable(x); }
  // Corta la lista en partes: el corte va después de un elemento cuya clave cae en 1 de cada 24, o al pasar ~350 KB
  function cortarPartes(negocioId, campo, lista) {
    var out = [], actual = null, bytes = 0, usados = {};
    lista.forEach(function (x) {
      if (!actual) {
        var base = negocioId + "~" + campo + "~" + hash32(claveItem(x)).toString(36), id = base, k = 2;
        while (usados[id]) id = base + "-" + (k++);
        usados[id] = 1; actual = { id: id, items: [] }; bytes = 0; out.push(actual);
      }
      actual.items.push(x === undefined ? null : x);
      bytes += JSON.stringify(x === undefined ? null : x).length;
      if (bytes >= MAX_PARTE || hash32(claveItem(x)) % 24 === 0) actual = null;
    });
    return out;
  }
  // Lista completa armada desde sus partes (null si todavía falta alguna por llegar)
  function armarLista(negocioId, campo) {
    var p = partes[negocioId] && partes[negocioId][campo];
    if (!p || !p.indice) return null;
    var l = [];
    for (var i = 0; i < p.indice.length; i++) { var it = p.docs[p.indice[i]]; if (!it) return null; l = l.concat(it); }
    return l;
  }
  // Lo que un equipo con la versión anterior dejó dentro del documento y no está en las partes, se suma
  function unirListas(campo, dePartes, enDoc) {
    if (!Array.isArray(enDoc) || !enDoc.length) return dePartes;
    var ya = {}; dePartes.forEach(function (x) { ya[claveItem(x)] = 1; });
    var extra = enDoc.filter(function (x) { return !ya[claveItem(x)]; });
    if (!extra.length) return dePartes;
    return NUEVOS_PRIMERO[campo] ? extra.concat(dePartes) : dePartes.concat(extra);
  }
  // Un documento de negocio recién llegado de la nube, con sus listas grandes armadas desde las partes
  function negocioCompleto(negocioId, datos) {
    // (28-nov-2026) Puntos de venta que llegaron repetidos (la misma persona abierta en dos equipos): se ven unificados
    if (Array.isArray(datos.puestos)) datos.puestos = limpiarPuestos(datos.puestos);
    inlineRemoto[negocioId] = {};
    PESADOS.forEach(function (campo) {
      if (Array.isArray(datos[campo])) inlineRemoto[negocioId][campo] = true;
      var p = partes[negocioId] && partes[negocioId][campo];
      if (!p || !p.indice) return;
      var l = armarLista(negocioId, campo);
      if (l) datos[campo] = unirListas(campo, l, datos[campo]);
      else if (cache.negocios && cache.negocios[negocioId] && Array.isArray(cache.negocios[negocioId][campo]))
        datos[campo] = cache.negocios[negocioId][campo];   // las partes aún vienen en camino: se mantiene lo que ya había
    });
    return datos;
  }
  // Llega un cambio de «negocios_partes»: se guarda y se rearma la lista de ese negocio en la memoria
  function recibirParte(id, datos, borrado) {
    var trozos = id.split("~"), nid = trozos[0], campo = trozos[1];
    if (!nid || !campo || !esPesado(campo)) return false;
    if (!partes[nid]) partes[nid] = {};
    if (!partes[nid][campo]) partes[nid][campo] = { indice: null, docs: {} };
    var p = partes[nid][campo];
    if (trozos.length === 2) p.indice = borrado ? null : (datos.partes || []);
    else if (borrado) delete p.docs[id]; else p.docs[id] = datos.items || [];
    var l = armarLista(nid, campo);
    if (!l || !cache.negocios || !cache.negocios[nid]) return false;
    var nuevo = unirListas(campo, l, inlineRemoto[nid] && inlineRemoto[nid][campo] ? cache.negocios[nid][campo] : null);
    var propio = valorEnVuelo("negocios", nid, campo);   // (05-dic-2026) lo propio aún en camino va encima (ver encimaEnVuelo)
    if (propio !== undefined) nuevo = propio;
    if (estable(cache.negocios[nid][campo]) === estable(nuevo)) return false;
    cache.negocios[nid][campo] = nuevo;
    return true;
  }
  // Prepara en un lote las partes de una lista que cambió: solo las partes nuevas o distintas, el índice y las que sobran
  function partesAlLote(lote, negocioId, campo, lista) {
    if (!partes[negocioId]) partes[negocioId] = {};
    var p = partes[negocioId][campo] || (partes[negocioId][campo] = { indice: null, docs: {} });
    var tr = cortarPartes(negocioId, campo, lista), ids = tr.map(function (t) { return t.id; });
    tr.forEach(function (t) {
      if (p.docs[t.id] && estable(p.docs[t.id]) === estable(t.items)) return;
      lote.set(nube.collection(COL_PARTES).doc(t.id), { tipo: "parte", negocioId: negocioId, campo: campo, items: sinListasAnidadas(t.items) });
      p.docs[t.id] = copia(t.items);
    });
    (p.indice || []).forEach(function (id) { if (ids.indexOf(id) < 0) { lote.delete(nube.collection(COL_PARTES).doc(id)); delete p.docs[id]; } });
    if (!p.indice || p.indice.join("|") !== ids.join("|"))
      lote.set(nube.collection(COL_PARTES).doc(negocioId + "~" + campo), { tipo: "indice", negocioId: negocioId, campo: campo, partes: ids, n: lista.length });
    p.indice = ids;
  }
  // Envía el guardado de un negocio con sus listas grandes en partes. Devuelve la promesa, o null si no corresponde.
  function enviarNegocioEnPartes(c) {
    if (partesModo === false || !nube || !nube.batch) return null;
    var rp = respaldoPartes(c.id);
    var lote = nube.batch();
    if (!partesEnLote(lote, c, rp)) return null;
    rp.listo();
    return lote.commit().then(function () { partesModo = true; }, function (e) {
      // No se guardó nada (el lote es atómico): se deja todo como estaba para volver a intentarlo
      rp.volver();
      throw e;
    });
  }
  // (05-dic-2026) Respaldo de lo que un envío cambia en «lo que se sabe de las partes» de un negocio, para deshacerlo si el
  // envío falla o la transacción se repite. Antes se restauraban TODAS las partes del negocio a como estaban al empezar:
  // las que llegaban de la nube mientras tanto (por ejemplo el inventario recién subido desde otro equipo) se borraban de
  // la memoria y el equipo dejaba de ver esa lista. Ahora solo se deshace cada lista que tocó el envío, y si mientras
  // tanto llegó algo más nuevo de la nube para esa lista, eso se respeta.
  function respaldoPartes(nid) {
    var r = {};
    var estado = function (k) { return estable((partes[nid] && partes[nid][k]) || null); };
    return {
      antes: function (k) { if (!(k in r)) r[k] = { p: partes[nid] && partes[nid][k] ? copia(partes[nid][k]) : null, inl: !!(inlineRemoto[nid] && inlineRemoto[nid][k]) }; },
      listo: function () { Object.keys(r).forEach(function (k) { r[k].despues = estado(k); }); },
      volver: function () {
        Object.keys(r).forEach(function (k) {
          var x = r[k];
          if (x.despues !== undefined && estado(k) !== x.despues) return;   // ya llegó algo más nuevo de la nube
          if (!partes[nid]) partes[nid] = {};
          if (x.p) partes[nid][k] = copia(x.p); else delete partes[nid][k];
          if (!inlineRemoto[nid]) inlineRemoto[nid] = {};
          if (x.inl) inlineRemoto[nid][k] = true; else delete inlineRemoto[nid][k];
        });
        r = {};
      }
    };
  }
  // Agrega a un lote (o a una transacción: tienen las mismas operaciones) el guardado del negocio con sus listas grandes en
  // partes. Devuelve false si no hay listas grandes que tocar (entonces se guarda de la forma normal).
  function partesEnLote(lote, c, rp) {
    var nid = c.id, fuente = c.campos || c.completo || {};
    var pesados = Object.keys(fuente).filter(function (k) { return esPesado(k) && Array.isArray(fuente[k]); });
    // Si la nube aún tiene listas dentro del documento, se traspasan en este mismo guardado
    // (solo si este equipo tiene la lista completa: si sus partes aún no terminan de llegar, se espera a otro guardado)
    var completa = function (k) { var p = partes[nid] && partes[nid][k]; return !p || !p.indice || !!armarLista(nid, k); };
    pesados = pesados.filter(completa);
    var dentro = Object.keys(inlineRemoto[nid] || {}).filter(function (k) { return inlineRemoto[nid][k] && pesados.indexOf(k) < 0 && completa(k); });
    if (!pesados.length && !dentro.length) return false;
    var todos = pesados.concat(dentro), ref = nube.collection("negocios").doc(nid);
    todos.forEach(function (k) { if (rp) rp.antes(k); partesAlLote(lote, nid, k, (fuente[k] !== undefined ? fuente[k] : (cache.negocios[nid] || {})[k]) || []); });
    if (c.campos) {
      var resto = {};
      Object.keys(c.campos).forEach(function (k) { if (todos.indexOf(k) < 0) resto[k] = c.campos[k]; });   // lo que no va en partes, va como siempre
      todos.forEach(function (k) { resto[k] = BORRAR; });
      lote.update(ref, paraNube(resto));
    } else {
      var sinPesados = {};
      Object.keys(c.completo).forEach(function (k) { if (todos.indexOf(k) < 0) sinPesados[k] = c.completo[k]; });
      lote.set(ref, sinListasAnidadas(sinPesados));
    }
    if (!inlineRemoto[nid]) inlineRemoto[nid] = {};
    todos.forEach(function (k) { delete inlineRemoto[nid][k]; });
    return true;
  }

  // ===================== Guardado con fusión en la nube (28-nov-2026) =====================
  // EL PROBLEMA: cada equipo enviaba la lista completa tal como la tenía (pedidos, avisos, inventario, ventas…). Si dos
  // equipos guardaban la misma lista casi a la vez (el cliente pide desde la app mientras la caja del negocio marca otro
  // pedido, o dos cajas venden el mismo producto), el último en llegar a la nube pisaba al otro: el pedido nuevo
  // desaparecía de TODOS los equipos (también del cliente) y el stock descontaba una sola venta. Se comprobó con la
  // prueba pruebas/nube-simultanea.prueba.js.
  // LA SOLUCIÓN: con internet, cada guardado es una transacción de Firestore. Lee lo que hay en la nube en ese instante
  // (también las listas guardadas en partes) y fusiona en tres vías: lo que este equipo tenía antes de su cambio (base),
  // su cambio, y lo que hay ahora en la nube. Se conserva lo de los dos: lo que agregó cada uno, lo que cambió cada uno
  // (por elemento, según su id/sku/folio) y las cantidades se suman (dos ventas descuentan dos del stock). Si otro equipo
  // escribe entremedio, Firestore repite la transacción con lo nuevo. Sin internet se guarda como antes (queda en la fila
  // del equipo y se envía al volver la señal).
  function fusionable(v) { return v !== BORRAR && v !== null && typeof v === "object"; }
  function valorEn(doc, k) {
    if (!doc) return undefined;
    var punto = k.indexOf("."), sc = punto > 0 ? k.slice(0, punto) : "";
    if (sc && SUBCAMPOS.indexOf(sc) >= 0) return esObjeto(doc[sc]) ? doc[sc][k.slice(punto + 1)] : undefined;
    return doc[k];
  }
  function clavesFusion(c) {
    if (c.borrar || c.sinFusion || !nube || typeof nube.runTransaction !== "function" || !c.campos || !c.base || sync.enLinea === false) return [];
    return Object.keys(c.campos).filter(function (k) { return fusionable(c.campos[k]) && c.base[k] !== undefined; });
  }
  function enviarConFusion(c) {
    var claves = clavesFusion(c);
    if (!claves.length) return null;
    var esNeg = c.col === "negocios", nid = c.id, ref = nube.collection(c.col).doc(c.id);
    var rp = esNeg ? respaldoPartes(nid) : null;
    var final = null;
    return nube.runTransaction(function (tx) {
      // Cada intento parte del estado conocido (una repetición no arrastra lo del intento anterior)
      if (rp) rp.volver();
      return tx.get(ref).then(function (snap) {
        if (!snap.exists) { var e = new Error("El documento ya no está en la nube."); e.code = "not-found"; throw e; }
        var srv = snap.data();
        var enPartes = esNeg && partesModo !== false ? claves.filter(function (k) { return esPesado(k) && Array.isArray(c.campos[k]); }) : [];
        return Promise.all(enPartes.map(function (k) { return tx.get(nube.collection(COL_PARTES).doc(nid + "~" + k)); })).then(function (idx) {
          var pedir = [];
          idx.forEach(function (s, i) { if (s.exists) ((s.data() || {}).partes || []).forEach(function (pid) { pedir.push({ k: enPartes[i], pid: pid }); }); });
          return Promise.all(pedir.map(function (x) { return tx.get(nube.collection(COL_PARTES).doc(x.pid)); })).then(function (docs) {
            var enNube = {};
            claves.forEach(function (k) { enNube[k] = valorEn(srv, k); });
            enPartes.forEach(function (k, i) {
              if (!idx[i].exists) return;   // esa lista aún vive dentro del documento del negocio
              var ids = (idx[i].data() || {}).partes || [], porId = {};
              pedir.forEach(function (x, j) { if (x.k === k) porId[x.pid] = docs[j].exists ? ((docs[j].data() || {}).items || []) : null; });
              if (ids.some(function (pid) { return !porId[pid]; })) return;   // parte a medio escribir: se fusiona con lo que hay en el equipo
              var l = []; ids.forEach(function (pid) { l = l.concat(porId[pid]); });
              enNube[k] = unirListas(k, l, srv[k]);
              // Lo que hay en la nube pasa a ser lo conocido: así se reescriben solo las partes que cambian
              if (!partes[nid]) partes[nid] = {};
              rp.antes(k);
              partes[nid][k] = { indice: ids.slice(), docs: porId };
            });
            var fus = {};
            Object.keys(c.campos).forEach(function (k) {
              fus[k] = claves.indexOf(k) >= 0 && enNube[k] !== undefined ? fusionar3(c.base[k], c.campos[k], enNube[k]) : c.campos[k];
              if (c.col === "negocios" && k === "puestos") fus[k] = limpiarPuestos(fus[k]);   // una persona = un punto de venta, también tras fusionar
            });
            final = fus;
            var cf = { col: c.col, id: c.id, campos: fus, completo: c.completo };
            if (!(esNeg && partesModo !== false && partesEnLote(tx, cf, rp))) tx.update(ref, paraNube(fus));
            if (rp) rp.listo();
          });
        });
      });
    }).then(function () {
      if (esNeg) partesModo = partesModo === false ? false : true;
      // La memoria de este equipo queda con el resultado fusionado (lo suyo + lo de los demás)
      var doc = cache[c.col] && cache[c.col][c.id];
      if (doc && final) {
        var antes = estable(doc);
        Object.keys(final).forEach(function (k) {
          // Solo si la memoria sigue con lo de esta operación: si ya llegó algo de la nube, eso es más nuevo y manda
          if (estable(valorEn(doc, k)) !== estable(c.campos[k])) return;
          var o = {}; o[k] = final[k]; aplicarCampos(doc, o);
        });
        if (estable(doc) !== antes) { guardarLocal(); avisarCambios(); }
      }
    }, function (e) {
      if (rp) rp.volver();
      throw e;
    });
  }

  // Lectura: siempre una copia, para que el código pueda modificarla y luego guardarla.
  // Se recuerda cómo estaba al leerla, para guardar después solo lo que se cambió.
  // (05-dic-2026, rendimiento) Lectura perezosa. Antes cada lectura copiaba la base ENTERA dos veces (la copia y su base
  // para comparar): con 3,4 MB eran ~300 ms por lectura, y una pantalla hace decenas. Ahora la lectura entrega las mismas
  // colecciones con sus IDs, pero cada documento se copia (él y su base) recién cuando el código lo usa. Lo que no se toca
  // no se copia, y al guardar se sabe que no cambió. Para el código que lee y modifica no cambia nada.
  var bases = typeof WeakMap === "function" ? new WeakMap() : null;
  var lecturas = typeof WeakMap === "function" && typeof Object.defineProperty === "function" ? new WeakMap() : null;
  function sinTocar(col, id) { var d = Object.getOwnPropertyDescriptor(col, id); return !!(d && d.get); }
  // (06-dic-2026, rendimiento) Un negocio se lee CAMPO A CAMPO: cada campo (ventas, inventario, foto…) se copia solo
  // cuando el código lo toca. Antes se copiaba el negocio entero (MB) en cada lectura y cada guardado.
  var negVistas = typeof WeakMap === "function" && typeof Proxy === "function" ? new WeakMap() : null;   // vista -> estado
  function negocioPerezoso(col, id) {
    var st = { touched: {}, base: {}, target: {} };
    function src() { return cache[col] && cache[col][id]; }
    function tocar(k) {
      if (st.touched[k]) return;
      var d = src();
      var v = d === undefined || d === null || !Object.prototype.hasOwnProperty.call(d, k) ? undefined : copia(d[k]);
      st.base[k] = v === undefined ? undefined : copia(v);   // lo que había al leer (base de comparación)
      st.target[k] = v;                                       // lo que ve el código
      st.touched[k] = true;
    }
    var p = new Proxy(st.target, {
      get: function (t, k) {
        if (typeof k === "symbol" || k in Object.prototype) return Reflect.get(t, k);
        var d = src();
        if (!st.touched[k] && !(d && Object.prototype.hasOwnProperty.call(d, k))) return undefined;
        tocar(k);
        return st.target[k];
      },
      set: function (t, k, v) { tocar(k); st.target[k] = v; return true; },
      deleteProperty: function (t, k) { tocar(k); delete st.target[k]; return true; },
      defineProperty: function (t, k, desc) { tocar(k); return Reflect.defineProperty(st.target, k, desc); },
      has: function (t, k) { var d = src(); return Reflect.has(st.target, k) || !!(d && Object.prototype.hasOwnProperty.call(d, k) && !st.touched[k]) || (!!st.touched[k] && k in st.target); },
      ownKeys: function () {
        var d = src(), set = {};
        if (d) Object.keys(d).forEach(function (k) { if (!(st.touched[k] && !(k in st.target))) set[k] = 1; });
        Reflect.ownKeys(st.target).forEach(function (k) { set[k] = 1; });
        return Object.keys(set);
      },
      getOwnPropertyDescriptor: function (t, k) {
        if (Object.prototype.hasOwnProperty.call(st.target, k)) return Reflect.getOwnPropertyDescriptor(st.target, k);
        var d = src();
        if (!st.touched[k] && d && Object.prototype.hasOwnProperty.call(d, k)) return { value: d[k], writable: true, enumerable: true, configurable: true };
        return undefined;
      }
    });
    if (negVistas) negVistas.set(p, st);
    return p;
  }
  function docPerezoso(vista, bcol, col, id) {
    function fijar(v) { Object.defineProperty(vista, id, { value: v, writable: true, enumerable: true, configurable: true }); }
    function fotoBase() { var d = cache[col] && cache[col][id]; bcol[id] = d === undefined ? undefined : copia(d); return d; }
    Object.defineProperty(vista, id, {
      enumerable: true, configurable: true,
      get: function () {
        if (col === "negocios" && negVistas) { var p = negocioPerezoso(col, id); bcol[id] = negVistas.get(p).base; fijar(p); return p; }
        var d = fotoBase(), v = d === undefined ? undefined : copia(d); fijar(v); return v;
      },
      set: function (v) { fotoBase(); fijar(v); }
    });
  }
  // Cambios de un negocio leído campo a campo: solo los campos tocados (el resto no pudo cambiar)
  function camposTocados(st) {
    var ahora = {}, antes = {};
    Object.keys(st.touched).forEach(function (k) { antes[k] = st.base[k]; ahora[k] = st.target[k]; });
    return camposCambiados(antes, ahora);
  }
  function leerBD() {
    if (!lecturas) { var bd0 = copia(cache); if (bases) bases.set(bd0, copia(cache)); return bd0; }
    var bd = {}, vis = { base: {}, ids: {} };
    Object.keys(cache).forEach(function (col) {
      var fuente = cache[col];
      if (COLECCIONES.indexOf(col) < 0 || !fuente || typeof fuente !== "object" || Array.isArray(fuente)) { bd[col] = fuente === undefined ? undefined : copia(fuente); return; }
      var vista = {}, bcol = vis.base[col] = {};
      vis.ids[col] = Object.keys(fuente);
      vis.ids[col].forEach(function (id) { docPerezoso(vista, bcol, col, id); });
      bd[col] = vista;
    });
    lecturas.set(bd, vis);
    return bd;
  }

  // Escritura: solo lo que cambió esta operación, aplicado sobre la versión más reciente
  function guardarBD(bd) {
    var vis = lecturas && lecturas.get(bd);   // leída con leerBD (perezosa)
    var base = vis ? vis.base : ((bases && bases.get(bd)) || cache), envios = [];
    COLECCIONES.forEach(function (col) {
      var antes = base[col] || {}, ahora = bd[col] || {};
      if (!cache[col]) cache[col] = {};
      Object.keys(ahora).forEach(function (id) {
        if (vis && sinTocar(ahora, id)) return;   // ni se leyó: no cambió
        if (ahora[id] === undefined) return;      // se leyó cuando ya no existía y no se volvió a crear
        if (!antes[id] || !cache[col][id]) {
          cache[col][id] = copia(ahora[id]);
          envios.push({ col: col, id: id, completo: copia(ahora[id]) });
          return;
        }
        var stVista = negVistas && negVistas.get(ahora[id]);
        var campos = stVista ? camposTocados(stVista) : camposCambiados(antes[id], ahora[id]);
        if (!campos) return;
        // (28-nov-2026) Cómo estaba cada campo antes de este cambio: con eso la nube fusiona en vez de pisar (enviarConFusion).
        // Si a la memoria ya llegó algo de otro equipo desde que se leyó, también se fusiona aquí.
        var base0 = {};
        Object.keys(campos).forEach(function (k) {
          var b0 = valorEn(antes[id], k); base0[k] = b0 === undefined ? undefined : copia(b0);
          var actual = valorEn(cache[col][id], k);
          if (fusionable(campos[k]) && base0[k] !== undefined && actual !== undefined && estable(actual) !== estable(base0[k])) campos[k] = fusionar3(base0[k], campos[k], actual);
          if (col === "negocios" && k === "puestos") campos[k] = limpiarPuestos(campos[k]);
        });
        aplicarCampos(cache[col][id], campos);
        envios.push({ col: col, id: id, campos: campos, base: base0, completo: copia(cache[col][id]) });
      });
      (vis ? (vis.ids[col] || []) : Object.keys(antes)).forEach(function (id) {
        var quitado = vis ? !Object.prototype.hasOwnProperty.call(ahora, id) || (!sinTocar(ahora, id) && !ahora[id]) : !ahora[id];
        if (quitado && cache[col][id]) { delete cache[col][id]; envios.push({ col: col, id: id, borrar: true }); }
      });
    });
    // Si se vuelve a guardar el mismo objeto, se compara desde aquí
    if (vis) {
      COLECCIONES.forEach(function (col) {
        var ahora = bd[col];
        if (!ahora || typeof ahora !== "object") return;
        var bcol = vis.base[col] || (vis.base[col] = {});
        vis.ids[col] = Object.keys(ahora);
        vis.ids[col].forEach(function (id) {
          if (sinTocar(ahora, id)) return;
          var stNeg = negVistas && negVistas.get(ahora[id]);
          if (stNeg) { stNeg.base = {}; stNeg.touched = {}; bcol[id] = stNeg.base; return; }
          var d = cache[col] && cache[col][id];
          bcol[id] = d === undefined ? undefined : copia(d);
        });
      });
    } else if (bases) bases.set(bd, copia(cache));
    cache.version = VERSION;
    guardarLocal();
    if (nube) envios.forEach(function (c) { enFila(c, function () { return enviarUno(c); }); });
  }

  // ===================== Fila de envíos por documento (05-dic-2026) =====================
  // EL PROBLEMA: al armar la cuenta demo Minimarket Lola se guardaron muchas cosas seguidas mientras subía un historial
  // grande, y en la nube se perdieron arqueos, gastos, la meta, compras de clientes, una foto… sin ningún aviso. Los
  // guardados normales (lotes y escrituras) salen en la fila de Firebase, uno tras otro; las transacciones (guardado con
  // fusión) NO van en esa fila: leen y escriben directo en la nube. Entonces una transacción podía llegar ANTES que un
  // guardado anterior del mismo documento que aún venía subiendo, y cuando ese guardado viejo llegaba, pisaba lo nuevo
  // (por ejemplo la meta de ventas quedaba con el valor anterior). Se reprodujo en pruebas/nube-simultanea.prueba.js (8).
  // LA SOLUCIÓN: cada documento tiene su fila. Una transacción espera a que lleguen a la nube los guardados normales
  // anteriores de ese documento, y un guardado normal espera a las transacciones anteriores. Los del mismo tipo no se
  // esperan entre sí, y sin internet nada espera: Firebase los guarda en el equipo.
  // Para no quedar trabado nunca, la espera tiene un tope.
  // (05-dic-2026, tarde) PERO el tope no puede dejar que una transacción se adelante: con un historial grande subiendo, la
  // fila de Firebase tardó más de 20 s, la transacción con la meta nueva salió igual y el guardado normal con la meta
  // anterior llegó después y la pisó (la falla que quedaba en la prueba 8). Ahora, si se cumple el tope, ese guardado no
  // va como transacción sino como guardado normal: entra a la fila de Firebase DETRÁS del anterior y el orden se respeta.
  // Se pierde la fusión solo en ese caso raro; lo nuevo nunca queda debajo de lo viejo.
  var ESPERA_MAX = 20000, enVuelo = {};
  function enFila(c, lanzar) {
    var k = c.col + "/" + c.id, l = enVuelo[k] || (enVuelo[k] = []);
    var esTx = clavesFusion(c).length > 0;
    // Transacción tras guardado normal, o guardado normal tras transacción: se espera. Dos del mismo tipo no se esperan:
    // los normales ya salen en orden y dos transacciones se ordenan solas (si una cambia el documento, la otra se repite).
    var antes = l.filter(function (x) { return x.tx !== esTx; }).map(function (x) { return x.p; });
    var item = { tx: esTx, p: null, c: c };
    var arrancar = function () { var op = lanzar(); return op ? op.then(function () {}, function () {}) : Promise.resolve(); };
    if (!antes.length || sync.enLinea === false) item.p = arrancar();
    else {
      sync.pendientes++; avisarSync();
      var tope = new Promise(function (ok) { setTimeout(function () { ok("tope"); }, ESPERA_MAX); });
      item.p = Promise.race([Promise.all(antes), tope]).then(function (r) {
        sync.pendientes = Math.max(0, sync.pendientes - 1);
        // Una transacción que se cansó de esperar a un guardado normal anterior sale como guardado normal, en la fila
        if (r === "tope" && esTx) { c.sinFusion = true; item.tx = false; }
        return arrancar();
      });
    }
    l.push(item);
    item.p.then(function () { var i = l.indexOf(item); if (i >= 0) l.splice(i, 1); if (!l.length && enVuelo[k] === l) delete enVuelo[k]; });
  }
  // Mientras un documento tiene guardados propios en camino, lo que llega de la nube para él puede ser la versión de ANTES
  // de esos guardados (las transacciones no se ven por adelantado en la copia de Firebase, como los guardados normales).
  // Si se tomara tal cual, lo recién guardado desaparecería un momento de la pantalla y un guardado hecho en ese instante
  // partiría de datos viejos. Por eso lo que llega se toma al tiro (así se ve lo de los demás) y encima se ponen los
  // cambios propios que aún van en camino, en orden. Cuando llegan a la nube, el aviso siguiente ya los trae fusionados.
  function encimaEnVuelo(col, id, doc) {
    var l = enVuelo[col + "/" + id];
    if (l && doc) l.forEach(function (x) { if (x.c && x.c.campos) aplicarCampos(doc, x.c.campos); });
    return doc;
  }
  // El valor más reciente de un campo que este equipo tiene en camino (undefined si no hay)
  function valorEnVuelo(col, id, k) {
    var l = enVuelo[col + "/" + id], v;
    if (l) l.forEach(function (x) { if (x.c && x.c.campos && k in x.c.campos) v = x.c.campos[k] === BORRAR ? undefined : x.c.campos[k]; });
    return v === undefined ? undefined : copia(v);
  }
  // Toma en la memoria un documento que llegó de la nube. Devuelve true si cambió algo.
  function tomarDoc(col, id, borrado, datos) {
    if (!cache[col]) cache[col] = {};
    if (borrado) { if (cache[col][id]) { delete cache[col][id]; return true; } return false; }
    if (col === "negocios") datos = negocioCompleto(id, datos);
    encimaEnVuelo(col, id, datos);
    // Un aviso de solo metadatos, con los mismos datos que ya hay, no redibuja nada
    if (cache[col][id] && estable(cache[col][id]) === estable(datos)) return false;
    cache[col][id] = datos;
    return true;
  }
  // El documento tal como está ahora en este equipo (para volver a crearlo si ya no estaba en la nube)
  function docActual(c) { var d = cache[c.col] && cache[c.col][c.id]; return d ? copia(d) : c.completo; }
  // Envía un guardado a la nube. Devuelve la promesa de todo el envío (con sus planes B), o null si no se pudo preparar.
  function enviarUno(c) {
      var ref = nube.collection(c.col).doc(c.id), op;
      // Un error al preparar el envío nunca debe cortar lo que la persona estaba haciendo (firmar, vender…)
      var enPartes = false;
      // La forma de siempre: lote con partes (negocios) o escritura directa. Queda en la fila del equipo si no hay señal.
      var plano = function () {
        // (20-nov-2026) Los negocios guardan sus listas grandes en partes (ver «Datos grandes del negocio en partes»)
        var o = c.col === "negocios" && !c.borrar ? enviarNegocioEnPartes(c) : null;
        enPartes = !!o;
        return o || (c.borrar ? ref.delete() : (c.campos ? ref.update(paraNube(c.campos)) : ref.set(sinListasAnidadas(c.completo))));
      };
      try {
        // (28-nov-2026) Con internet: transacción que fusiona con lo que hay en la nube (ver «Guardado con fusión»). Si la
        // transacción no se puede hacer (se cortó la señal, demasiados equipos a la vez), se guarda de la forma de siempre.
        op = !c.borrar ? enviarConFusion(c) : null;
        if (op) op = op.catch(function (e) {
          // Las reglas pueden no permitir las partes de los negocios: se guarda dentro del documento, como antes
          if (e && e.code === "permission-denied" && c.col === "negocios" && partesModo !== false) { partesModo = false; return plano(); }
          if (e && (e.code === "permission-denied" || e.code === "not-found" || e.code === "invalid-argument")) throw e;
          console.warn("Logabilim: guardado con fusión no disponible (" + ((e && e.code) || e) + "); se guarda directo.");
          return plano();
        });
        else op = plano();
      }
      catch (e) {
        console.error("Logabilim: no se pudo preparar el guardado de " + c.col + "/" + c.id, e);
        // (20-nov-2026) Antes este error quedaba escondido y el cambio no llegaba a nadie: ahora se avisa en pantalla
        sync.error = { codigo: "preparar", fecha: Date.now(), dato: c.col + (c.borrar ? " (borrar)" : "") }; avisarSync(); return;
      }
      // Sin internet, Firebase guarda el cambio en este equipo y la promesa se cumple recién cuando llega a la nube
      sync.pendientes++; avisarSync();
      return op.then(function () { sync.pendientes = Math.max(0, sync.pendientes - 1); sync.ultimo = Date.now(); avisarSync(); }, function (e) {
        sync.pendientes = Math.max(0, sync.pendientes - 1); avisarSync();
        if (enPartes && e && e.code === "permission-denied") {
          // Las reglas de Firebase no dejan usar «negocios_partes»: no se perdió nada (el lote es atómico) y se guarda como antes
          console.warn("Logabilim: la nube no permite guardar en partes; se guarda dentro del documento del negocio.");
          partesModo = false;
          return c.campos ? ref.update(paraNube(c.campos)) : ref.set(sinListasAnidadas(c.completo));
        }
        // Si el documento ya no estaba en la nube, se vuelve a crear completo (tal como está AHORA en este equipo: con la fila
        // por documento, lo guardado después de este cambio también va incluido y nada vuelve atrás)
        if (enPartes && c.campos && e && e.code === "not-found") return enviarNegocioEnPartes({ id: c.id, completo: docActual(c) });
        if (c.campos && e && e.code === "not-found") return ref.set(sinListasAnidadas(docActual(c)));
        // (28-nov-2026) Un corte pasajero (red, servidor ocupado, tiempo agotado) se reintenta solo, hasta 3 veces, con la
        // versión más reciente del documento. Solo si sigue fallando se avisa en pantalla (con el código, para soporte).
        if (reintentarNube(c, e)) return;
        console.error("Logabilim: no se pudo guardar en la nube (" + c.col + "/" + c.id + ")", e);
        fallidos[c.col + "/" + c.id] = c;
        sync.error = { codigo: (e && e.code) || "desconocido", fecha: Date.now(), dato: c.col + (c.borrar ? " (borrar)" : "") }; avisarSync();
      });
  }

  // ===================== Reintentos de guardado (28-nov-2026) =====================
  var PASAJEROS = ["unavailable", "deadline-exceeded", "aborted", "resource-exhausted", "internal", "unknown", "cancelled"];
  var fallidos = {};
  // Vuelve a enviar el documento completo tal como está ahora en este equipo (los negocios, con sus listas en partes)
  // (05-dic-2026) Si el guardado traía campos, se reenvían SOLO esos campos (con su valor más reciente y fusionando con la
  // nube). Antes se reescribía el documento entero desde la memoria del equipo: si a esa memoria le faltaba algo que otro
  // equipo (u otro guardado en camino) ya había subido, el reintento lo borraba de la nube sin aviso.
  function reenviar(c) {
    if (!nube) return Promise.resolve();
    var col = c.col, id = c.id, actual = cache[col] && cache[col][id], ref = nube.collection(col).doc(id);
    if (!actual) return ref.delete();
    if (c.campos) {
      var campos = {};
      Object.keys(c.campos).forEach(function (k) { var v = valorEn(actual, k); campos[k] = v === undefined ? BORRAR : copia(v); });
      var c2 = { col: col, id: id, campos: campos, base: c.base, completo: copia(actual) };
      var tx = enviarConFusion(c2);
      if (tx) return tx;
      var lote = col === "negocios" ? enviarNegocioEnPartes(c2) : null;
      return lote || ref.update(paraNube(campos));
    }
    var op = col === "negocios" ? enviarNegocioEnPartes({ id: id, completo: copia(actual) }) : null;
    return op || ref.set(sinListasAnidadas(copia(actual)));
  }
  function reintentarNube(c, e) {
    var codigo = (e && e.code) || "unknown";
    if (PASAJEROS.indexOf(codigo) < 0 || (c.intentos || 0) >= 3) return false;
    c.intentos = (c.intentos || 0) + 1;
    sync.pendientes++; avisarSync();
    setTimeout(function () {
      reenviar(c).then(function () {
        sync.pendientes = Math.max(0, sync.pendientes - 1); sync.ultimo = Date.now(); delete fallidos[c.col + "/" + c.id]; avisarSync();
      }, function (e2) {
        sync.pendientes = Math.max(0, sync.pendientes - 1); avisarSync();
        if (reintentarNube(c, e2)) return;
        console.error("Logabilim: no se pudo guardar en la nube (" + c.col + "/" + c.id + ") tras reintentar", e2);
        fallidos[c.col + "/" + c.id] = c;
        sync.error = { codigo: (e2 && e2.code) || "desconocido", fecha: Date.now(), dato: c.col }; avisarSync();
      });
    }, 1500 * c.intentos);
    return true;
  }
  // Botón «Reintentar» del aviso: vuelve a enviar todo lo que no se pudo guardar
  function reintentarPendientes() {
    var l = Object.keys(fallidos).map(function (k) { return fallidos[k]; });
    if (!l.length) return Promise.resolve(true);
    sync.pendientes += l.length; avisarSync();
    return Promise.all(l.map(function (f) {
      return reenviar(f).then(function () { delete fallidos[f.col + "/" + f.id]; return true; }, function (e) { console.error("Logabilim: reintento sin éxito", f, e); sync.error = { codigo: (e && e.code) || "desconocido", fecha: Date.now(), dato: f.col }; return false; });
    })).then(function (r) { sync.pendientes = Math.max(0, sync.pendientes - l.length); if (r.every(Boolean)) { sync.error = null; sync.ultimo = Date.now(); } avisarSync(); return r.every(Boolean); });
  }

  // ===================== Funcionamiento sin internet =====================
  // Firebase guarda una copia de la base en este equipo (IndexedDB) y una fila de los cambios hechos sin señal.
  // Todo sigue funcionando (caja, fiado, abonos, inventario…) y los cambios se envían solos cuando vuelve la conexión,
  // aunque se haya cerrado o recargado la página entremedio.
  // sync: { pendientes (cambios de esta sesión aún sin llegar a la nube), anteriores (había cambios de una sesión
  //   anterior sin enviar), enLinea, persistente (copia en el equipo activa), ultimo (último envío confirmado) }
  var sync = { pendientes: 0, anteriores: false, enLinea: typeof navigator === "undefined" || navigator.onLine !== false, persistente: false, ultimo: 0 };
  var syncAviso = null;
  function avisarSync() {
    if (syncAviso) return;
    syncAviso = setTimeout(function () {
      syncAviso = null;
      try { window.dispatchEvent(new CustomEvent("credi-sync", { detail: estadoSync() })); } catch (e) {}
    }, 60);
  }
  function estadoSync() {
    return { enLinea: sync.enLinea, pendientes: sync.pendientes, anteriores: sync.anteriores, persistente: sync.persistente, ultimo: sync.ultimo, modo: modo, error: sync.error || null };
  }
  // Cuando vuelve la señal, se espera a que todo lo guardado en el equipo llegue a la nube
  function esperarEnvios() {
    if (!nube || !nube.waitForPendingWrites) return;
    nube.waitForPendingWrites().then(function () { sync.anteriores = false; sync.pendientes = 0; sync.ultimo = Date.now(); avisarSync(); }, function () {});
  }
  if (typeof window !== "undefined") {
    window.addEventListener("online", function () { sync.enLinea = true; avisarSync(); esperarEnvios(); });
    window.addEventListener("offline", function () { sync.enLinea = false; avisarSync(); });
  }
  // (30-nov-2026) Limpieza única de la base: en la nube quedó solo el negocio Markous. Cada equipo borra una vez su
  // copia vieja (la del navegador y la copia sin internet de Firebase) para que nada borrado vuelva a subir; después
  // se recarga limpia desde la nube. La sesión abierta y las preferencias del equipo se mantienen.
  // (04-dic-2026) Segunda limpieza: los negocios pasaron de «RNEG» + 6 números a un ID de 7 números (se renombraron en la
  // nube). Cada equipo descarta su copia con los ID antiguos para no volver a subirlos, y cierra una sesión que apunte a un
  // ID antiguo (se vuelve a entrar con RUT y clave).
  var LIMPIEZA = "2026-12-05";
  function limpiezaUnica() {
    var hecha = true;
    try { hecha = localStorage.getItem("credi_limpieza") === LIMPIEZA; } catch (e) {}
    if (hecha) return Promise.resolve();
    try {
      ["credi_sesion_activa", "credi_ultimo_ingreso", "credi_sesion_trabajador", "credi_pin_app"].forEach(function (k) {
        if (/RNEG\d{6}/.test(localStorage.getItem(k) || "")) localStorage.removeItem(k);
      });
    } catch (e) {}
    try {
      localStorage.removeItem(CLAVE_BD);
      localStorage.removeItem("credi_busquedas");
      localStorage.setItem("credi_migrado_nube", "1");   // lo que quedaba en el equipo no se vuelve a subir
    } catch (e) {}
    function borrarBase(nombre) {
      return new Promise(function (ok) {
        try { var r = indexedDB.deleteDatabase(nombre); r.onsuccess = r.onerror = r.onblocked = function () { ok(); }; } catch (e) { ok(); }
      });
    }
    var nombres = (window.indexedDB && indexedDB.databases)
      ? indexedDB.databases().then(function (l) { return l.map(function (d) { return d.name; }).filter(function (n) { return n && n.indexOf("firestore/") === 0; }); }, function () { return []; })
      : Promise.resolve(["firestore/[DEFAULT]/credibarrio/main"]);
    var borrado = window.indexedDB ? nombres.then(function (l) { return Promise.all(l.map(borrarBase)); }) : Promise.resolve();
    var tope = new Promise(function (ok) { setTimeout(ok, 3000); });
    return Promise.race([borrado, tope]).then(function () { try { localStorage.setItem("credi_limpieza", LIMPIEZA); } catch (e) {} });
  }
  // (30-nov-2026, auditoría general caso 8) Sin la nube y con la limpieza ya hecha, la copia del navegador queda
  // disponible al instante, como antes de la v106 (la espera de limpiezaUnica la dejaba vacía hasta el siguiente turno).
  try { if (!(window.firebase && firebase.firestore) && localStorage.getItem("credi_limpieza") === LIMPIEZA) cache = leerLocal(); } catch (e) {}
  // Conexión con Firestore: primera carga + cambios en tiempo real
  var listo = limpiezaUnica().then(function () { return new Promise(function (resolver) {
    var local = leerLocal();
    if (!window.firebase || !firebase.firestore) {
      console.warn("Logabilim: Firebase no cargó; se usa la copia de este navegador.");
      cache = local;
      return resolver();
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      nube = firebase.firestore();
    } catch (e) {
      console.error("Logabilim: no se pudo iniciar Firebase", e);
      cache = local;
      return resolver();
    }
    modo = "nube";
    var pendientes = COLECCIONES.length + 1, resuelto = false;   // + «negocios_partes»
    // Copia de la base en este equipo (debe activarse antes de leer): permite trabajar sin internet y no perder
    // los cambios hechos sin señal aunque se recargue la página. Con varias pestañas abiertas, se comparten.
    var persistir = nube.enablePersistence ? nube.enablePersistence({ synchronizeTabs: true }).then(function () { sync.persistente = true; })
      .catch(function (e) { console.warn("Logabilim: no se pudo activar el modo sin internet (" + ((e && e.code) || e) + ")."); }) : Promise.resolve();
    function terminar() {
      if (resuelto) return;
      resuelto = true;
      // Una sola vez por navegador: los negocios y clientes guardados aquí antes de usar la nube
      // (y que la nube no tiene) se suben, para no perder las cuentas ya creadas
      var migrado = false;
      try { migrado = localStorage.getItem("credi_migrado_nube") === "1"; } catch (e) {}
      var nuevo = leerBD(), subir = false;
      if (!migrado) {
        COLECCIONES.forEach(function (col) {
          Object.keys(local[col]).forEach(function (id) {
            if (!nuevo[col][id]) { nuevo[col][id] = local[col][id]; subir = true; }
          });
        });
        try { localStorage.setItem("credi_migrado_nube", "1"); } catch (e) {}
      }
      if (subir) guardarBD(nuevo);
      else guardarLocal();
      resolver();
    }
    persistir.then(function () {
    COLECCIONES.forEach(function (col) {
      var primera = true;
      // (20-nov-2026) Se escuchan también los cambios de «metadatos». Antes, si este equipo tenía un guardado propio
      // en camino (por ejemplo una venta en la caja) justo cuando llegaba un cambio de otra persona sobre el mismo
      // documento (un pedido para retiro que hizo el cliente), ese cambio se descartaba y Firebase no lo volvía a
      // mandar: el negocio no veía el pedido y su siguiente guardado podía borrarlo. Ahora, cuando el guardado
      // propio llega a la nube, se recibe el documento completo con lo de los demás y se toma.
      nube.collection(col).onSnapshot({ includeMetadataChanges: true }, function (snap) {
        var hubo = false;
        snap.docChanges({ includeMetadataChanges: true }).forEach(function (ch) {
          // Un cambio nuestro que aún se está subiendo ya está en la memoria: no se vuelve a copiar.
          // En la primera lectura sí se toma (son cambios hechos sin internet en una sesión anterior).
          if (!primera && ch.doc.metadata.hasPendingWrites) return;
          if (primera && ch.doc.metadata.hasPendingWrites) sync.anteriores = true;
          if (tomarDoc(col, ch.doc.id, ch.type === "removed", ch.type === "removed" ? null : ch.doc.data())) hubo = true;
        });
        if (primera) {
          primera = false;
          var yaEmpezo = resuelto;
          if (--pendientes === 0) { terminar(); if (sync.anteriores) { avisarSync(); esperarEnvios(); } }
          // Si la página ya había empezado con la copia local (la nube tardó), se actualiza con lo que llegó
          if (yaEmpezo && hubo) { guardarLocal(); avisarCambios(); }
        }
        else if (hubo) { guardarLocal(); avisarCambios(); }
      }, function (e) {
        console.error("Logabilim: error leyendo " + col + " desde la nube", e);
        // (28-nov-2026) Si la nube rechaza la lectura (reglas de Firestore vencidas o cerradas) nada funciona en vivo:
        // cada equipo queda solo con su copia. Antes pasaba en silencio; ahora se avisa en pantalla con su código.
        if (e && e.code === "permission-denied") { sync.error = { codigo: "nube-cerrada", fecha: Date.now(), dato: col }; avisarSync(); }
        if (!resuelto) { cache = local; nube = null; modo = "local"; resuelto = true; resolver(); }
      });
    });
    // (20-nov-2026) Las listas grandes de los negocios, guardadas en partes
    var primeraP = true;
    nube.collection(COL_PARTES).onSnapshot({ includeMetadataChanges: true }, function (snap) {
      var hubo = false;
      snap.docChanges({ includeMetadataChanges: true }).forEach(function (ch) {
        if (!primeraP && ch.doc.metadata.hasPendingWrites) return;
        if (recibirParte(ch.doc.id, ch.type === "removed" ? null : ch.doc.data(), ch.type === "removed")) hubo = true;
      });
      if (primeraP) {
        primeraP = false;
        var yaEmpezo = resuelto;
        if (--pendientes === 0) terminar();
        if (yaEmpezo && hubo) { guardarLocal(); avisarCambios(); }
      } else if (hubo) { guardarLocal(); avisarCambios(); }
    }, function (e) {
      // Sin permiso para leer las partes: se sigue guardando todo dentro del documento del negocio, como antes
      console.warn("Logabilim: no se pudieron leer las partes de los negocios (" + ((e && e.code) || e) + ").");
      partesModo = false;
      if (primeraP) { primeraP = false; if (--pendientes === 0) terminar(); }
    });
    });
    // Si la nube tarda demasiado, se sigue con la copia local
    setTimeout(function () {
      if (!resuelto) { console.warn("Logabilim: la nube no respondió a tiempo; se usa la copia local."); cache = local; resuelto = true; resolver(); }
    }, 10000);
  }); });
  // Al abrir cualquier página se borra para siempre lo eliminado hace más de 15 días
  listo.then(function () { try { purgarEliminados(); } catch (e) { console.error("Logabilim: no se pudo limpiar", e); } });

  // Las operaciones que se hacen desde formularios esperan a que la base esté cargada
  function trasCargar(fn) {
    return function () { var a = arguments; return listo.then(function () { return fn.apply(null, a); }); };
  }

  // ---------- RUT ----------
  function limpiarRut(v) { return String(v || "").replace(/[^0-9kK]/g, "").toUpperCase(); }
  function rutValido(v) {
    var l = limpiarRut(v);
    if (l.length < 8 || l.length > 9) return false;
    var cuerpo = l.slice(0, -1), suma = 0, m = 2;
    for (var i = cuerpo.length - 1; i >= 0; i--) { suma += parseInt(cuerpo.charAt(i), 10) * m; m = m === 7 ? 2 : m + 1; }
    var r = 11 - (suma % 11);
    return (r === 11 ? "0" : (r === 10 ? "K" : String(r))) === l.slice(-1);
  }
  function formatearRut(v) {
    var l = limpiarRut(v);
    if (l.length < 2) return l;
    return l.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + l.slice(-1);
  }
  // Revisión estricta para registros nuevos. Sin una fuente oficial (SII o Registro Civil) no se puede confirmar
  // a quién pertenece un RUT, pero sí descartar los inventados: dígito verificador, rango según el tipo y números de relleno.
  // tipo: "persona" (personas naturales, también la empresa individual con su RUT personal) · "sociedad" (personas jurídicas)
  // Devuelve "" si está bien o el motivo del rechazo.
  function problemaRut(v, tipo) {
    if (!rutValido(v)) return "El RUT no es válido. Revisa el número y el dígito verificador.";
    var cuerpo = limpiarRut(v).slice(0, -1), n = parseInt(cuerpo, 10);
    if (/^(\d)\1+$/.test(cuerpo) || "0123456789012345678".indexOf(cuerpo) >= 0 || "9876543210987654321".indexOf(cuerpo) >= 0 ||
        /0{5,}$/.test(cuerpo) || /^(\d\d)\1{3,}$/.test(cuerpo))
      return "Ese RUT parece de prueba o inventado (números repetidos o seguidos). Ingresa un RUT real.";
    if (tipo === "sociedad" && (n < 50000000 || n >= 100000000))
      return "El RUT de una sociedad o empresa va desde el 50.000.000 (por ejemplo 76.xxx.xxx-x o 77.xxx.xxx-x). Si eres persona natural con giro, elige ese tipo.";
    if (tipo !== "sociedad" && (n < 1000000 || n >= 50000000))
      return "Ese RUT no corresponde a una persona natural (va de 1.000.000 a 49.999.999).";
    return "";
  }

  // ---------- Clave: nunca se guarda tal cual, solo su huella (SHA-256 con sal) ----------
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function nuevaSal() {
    var a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return hex(a.buffer);
  }
  // Huella antigua (hasta el 30-nov-2026): un solo SHA-256 de «sal:clave». Solo se usa para comprobar claves guardadas así.
  function huella(clave, sal) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("Este navegador no permite proteger la clave. Prueba con Chrome o Edge actualizados."));
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(sal + ":" + clave)).then(hex);
  }
  // (30-nov-2026, auditoría caso 4) Huella lenta: PBKDF2-SHA256 con 150.000 vueltas. Un SHA-256 simple se prueba miles
  // de millones de veces por segundo; esta, unas pocas miles. La función de Netlify recuperar.js calcula la misma.
  // Clave guardada: { sal, huella, alg: "pbkdf2", it }. Las antiguas ({ sal, huella }) se mejoran al ingresar.
  var PBKDF2_VUELTAS = 150000;
  function derivarClave(clave, sal, vueltas) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("Este navegador no permite proteger la clave. Prueba con Chrome o Edge actualizados."));
    var t = new TextEncoder();
    return crypto.subtle.importKey("raw", t.encode(String(clave)), "PBKDF2", false, ["deriveBits"]).then(function (k) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: t.encode(String(sal)), iterations: vueltas || PBKDF2_VUELTAS }, k, 256);
    }).then(hex);
  }
  // Huella de «clave» calculada igual que la clave guardada «k» (nueva o antigua): se compara con k.huella
  function huellaDe(clave, k) { return k && k.alg === "pbkdf2" ? derivarClave(clave, k.sal, k.it) : huella(clave, k ? k.sal : ""); }
  function nuevaClave(clave) {
    var sal = nuevaSal();
    return derivarClave(clave, sal, PBKDF2_VUELTAS).then(function (h) { return { sal: sal, huella: h, alg: "pbkdf2", it: PBKDF2_VUELTAS }; });
  }
  function claveAntigua(k) { return !!k && k.alg !== "pbkdf2"; }
  // (06-dic-2026) Regla de las claves de acceso (web y app; negocios, trabajadores y clientes): de 5 a 8 números, sin el
  // mismo número 3 veces seguidas (444) ni 3 números en escalera (345 o 543). Devuelve el problema en palabras, o "" si sirve.
  function problemaClave(c) {
    c = String(c == null ? "" : c);
    if (!/^\d{5,8}$/.test(c)) return "La clave debe tener entre 5 y 8 números (sin letras ni espacios).";
    for (var i = 2; i < 7; i++) {
      var a = +c[i - 2], b = +c[i - 1], d = +c[i], t = c.slice(i - 2, i + 1);
      if (a === b && b === d) return "La clave no puede repetir el mismo número 3 veces seguidas (" + t + ").";
      if ((b - a === 1 && d - b === 1) || (a - b === 1 && b - d === 1)) return "La clave no puede tener 3 números seguidos en escalera (" + t + ").";
    }
    return "";
  }

  // (30-nov-2026, auditoría caso 5) Ya no se guarda una copia cifrada de la clave para la administración: nadie, ni el
  // administrador, debe poder leer la clave de otra persona. Si alguien la olvida, se le da un código de recuperación.

  // ---------- Recuperación de clave ----------
  // Colección «recuperaciones»: un documento por solicitud. Su ID es la huella SHA-256 del enlace o del código,
  // así el código nunca queda guardado tal cual. { tipo, cuentaId, via: "correo"|"codigo", creadoPor, creadaEn, expira, usada }
  // El enlace por correo vence en 60 minutos; el código que entrega el negocio o Soporte, en 24 horas. Ambos sirven una sola vez.
  function normRecuperacion(t) { return String(t || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); }
  function ocultarCorreo(c) {
    var m = /^([^@]+)@(.+)$/.exec(String(c || ""));
    if (!m) return "";
    var u = m[1], d = m[2].split(".");
    return u.slice(0, 2) + "•••@" + d[0].slice(0, 2) + "•••." + d.slice(1).join(".");
  }
  function ocultarTel(t) {
    var d = String(t || "").replace(/\D/g, "");
    if (d.length === 9) d = "56" + d;
    return d.length >= 11 ? "+" + d.slice(0, 2) + " " + d.slice(2, 3) + " •••• " + d.slice(-4) : "";
  }
  // Busca cuentas (negocio o cliente con cuenta) por ID, RUT o correo. Solo devuelve lo necesario para recuperar.
  function cuentasParaRecuperar(dato) {
    var bd = leerBD(), u = String(dato || "").trim(), uu = u.toUpperCase(), r = limpiarRut(u), correo = u.toLowerCase(), l = [], vistos = {};
    var esCorreo = correo.indexOf("@") > 0;
    Object.keys(bd.negocios).forEach(function (k) {
      var n = bd.negocios[k], d = n.dueno || {};
      if (!n.clave || n.estado === "eliminado") return;
      var ok = n.id === uu || (r.length >= 7 && (limpiarRut(n.rutNegocio) === r || limpiarRut(d.rut) === r)) || (esCorreo && (String(d.correo || "").toLowerCase() === correo || String(n.correo || "").toLowerCase() === correo));
      var clave = "n:" + limpiarRut(d.rut);
      if (ok && !vistos[clave]) { vistos[clave] = 1; l.push({ tipo: "negocio", id: n.id, nombre: n.nombre, correo: d.correo || n.correo || "", correoOculto: ocultarCorreo(d.correo || n.correo), telefono: d.telefono || n.telefono || "", telefonoOculto: ocultarTel(d.telefono || n.telefono) }); }
    });
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      if (!c.cuenta || !c.cuenta.clave || c.cuenta.estado === "eliminada") return;
      var ok = c.id === uu || (r.length >= 7 && limpiarRut(c.rut) === r) || (esCorreo && String(c.correo || "").toLowerCase() === correo);
      if (ok) l.push({ tipo: "cliente", id: c.id, nombre: c.nombre + " " + c.apellido, correo: c.correo || "", correoOculto: ocultarCorreo(c.correo), telefono: c.telefono || "", telefonoOculto: ocultarTel(c.telefono) });
    });
    return l;
  }
  // (30-nov-2026, auditoría casos 1 y 7) Crear, verificar y canjear códigos lo hace SOLO el servidor
  // (netlify/functions/recuperar.js). Antes el navegador escribía en «recuperaciones» y cualquiera podía fabricar un
  // código para cualquier cuenta. Crear un código pide una autorización: la clave del negocio o de su trabajador
  // ({ negocioId, clave, trabajadorId? }), la de un miembro de Soporte ({ correo, clave }) o la firma del administrador.
  // La app instalada no tiene servidor propio (sirve el sitio en https://localhost): usa el del sitio publicado.
  function urlFuncion(nombre) {
    var base = "";
    try { if (window.Capacitor || location.hostname === "localhost" && location.protocol === "https:") base = ((window.CREDI_CORREO && window.CREDI_CORREO.sitioUrl) || "https://logabilim.netlify.app").replace(/\/$/, ""); } catch (e) {}
    return base + "/.netlify/functions/" + nombre;
  }
  function llamarRecuperar(cuerpo) {
    return fetch(urlFuncion("recuperar"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) })
      .then(function (r) {
        if (r.status === 404 && !/json/.test(r.headers.get("content-type") || "")) { var e404 = new Error("sin servidor"); e404.sinServidor = true; throw e404; }
        return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "No se pudo completar la solicitud."); return j; });
      }, function () { var eRed = new Error("sin servidor"); eRed.sinServidor = true; throw eRed; });
  }
  // (1-dic-2026) MODO DESARROLLO: el sitio se publica arrastrando la carpeta y así Netlify no instala las funciones.
  // Sin servidor, la recuperación sigue funcionando como antes de la auditoría (directo en la nube, desde el navegador).
  // Cuando las funciones estén activas, se usa siempre el servidor y este respaldo deja de usarse solo.
  function conRespaldo(promesa, respaldo) {
    return promesa.catch(function (e) { if (e && e.sinServidor) return respaldo(); throw e; });
  }
  var ALFA_COD = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  function idRecuperacion(t) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode("credibarrio-recuperar:" + normRecuperacion(t))).then(hex); }
  function crearRecuperacionLocal(tipo, cuentaId, via, creadoPor, minutos) {
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos. Intenta de nuevo en un momento."));
    var a = new Uint8Array(8);
    crypto.getRandomValues(a);
    var token = Array.prototype.map.call(a, function (b) { return ALFA_COD[b % ALFA_COD.length]; }).join("");
    var ahora = Date.now(), vence = new Date(ahora + (minutos || 24 * 60) * 60000);
    return idRecuperacion(token).then(function (docId) {
      return nube.collection("recuperaciones").doc(docId).set({ tipo: tipo, cuentaId: cuentaId, via: via || "codigo", creadoPor: String(creadoPor || "").slice(0, 80),
        creadaEn: new Date(ahora).toISOString(), expira: vence.toISOString(), usada: false });
    }).then(function () { return { codigo: token.slice(0, 4) + "-" + token.slice(4), expira: vence }; });
  }
  function verificarRecuperacionLocal(t) {
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos."));
    return idRecuperacion(t).then(function (docId) { return nube.collection("recuperaciones").doc(docId).get({ source: "server" }).then(function (d) {
      if (!d.exists) throw new Error("El código o enlace no es válido. Revisa que esté bien escrito.");
      var x = d.data();
      if (x.usada) throw new Error("Este código o enlace ya se usó. Pide uno nuevo.");
      if (new Date(x.expira) < new Date()) throw new Error("Este código o enlace venció. Pide uno nuevo.");
      var bd = leerBD(), cuenta = x.tipo === "negocio" ? bd.negocios[x.cuentaId] : bd.clientes[x.cuentaId];
      if (!cuenta) throw new Error("La cuenta ya no existe.");
      return { docId: docId, tipo: x.tipo, cuentaId: x.cuentaId, nombre: x.tipo === "negocio" ? cuenta.nombre : cuenta.nombre + " " + cuenta.apellido, expira: x.expira };
    }); });
  }
  function restablecerClaveLocal(t, claveNueva) {
    var info;
    return verificarRecuperacionLocal(t).then(function (v) { info = v; return nuevaClave(claveNueva); }).then(function (nueva) {
      var bd = leerBD(), ahora = new Date().toISOString();
      if (info.tipo === "negocio") {
        // Todos los negocios del mismo administrador comparten la clave
        var rutDueno = bd.negocios[info.cuentaId].dueno.rut;
        Object.keys(bd.negocios).forEach(function (k) { var n = bd.negocios[k]; if (rutIgual(n.dueno.rut, rutDueno)) { n.clave = copia(nueva); agregarAviso(n, { tipo: "seguridad", texto: "Tu clave se restableció el " + new Date().toLocaleString("es-CL") + ". Si no fuiste tú, escribe a Soporte de inmediato." }); } });
      } else {
        var c = bd.clientes[info.cuentaId];
        c.cuenta.clave = nueva; c.cuenta.modificadoEn = ahora;
        agregarAviso(c, { tipo: "seguridad", texto: "Tu clave se restableció el " + new Date().toLocaleString("es-CL") + ". Si no fuiste tú, avisa a tu negocio o a Soporte." });
      }
      guardarBD(bd);
      return nube.collection("recuperaciones").doc(info.docId).update({ usada: true, usadaEn: ahora });
    }).then(function () { return { tipo: info.tipo, cuentaId: info.cuentaId, nombre: info.nombre }; });
  }
  // via y creadoPor se conservan por compatibilidad: el servidor decide la vigencia (24 h) y quién figura como emisor
  function crearRecuperacion(tipo, cuentaId, via, creadoPor, minutos, autoriza) {
    return conRespaldo(llamarRecuperar({ accion: "crear", tipo: tipo, id: cuentaId, autoriza: autoriza || null })
      .then(function (j) { return { codigo: j.codigo, expira: new Date(j.expira) }; }),
      function () { return crearRecuperacionLocal(tipo, cuentaId, via, creadoPor, minutos); });
  }
  function verificarRecuperacion(t) {
    if (normRecuperacion(t).length < 8) return Promise.reject(new Error("El código no es válido."));
    return conRespaldo(llamarRecuperar({ accion: "verificar", codigo: normRecuperacion(t) })
      .then(function (j) { return { docId: "", tipo: j.tipo, cuentaId: j.cuentaId, nombre: j.nombre, expira: j.expira }; }),
      function () { return verificarRecuperacionLocal(t); });
  }
  function restablecerClave(t, claveNueva) {
    claveNueva = String(claveNueva || "");
    if (problemaClave(claveNueva)) return Promise.reject(new Error(problemaClave(claveNueva)));
    return conRespaldo(llamarRecuperar({ accion: "restablecer", codigo: normRecuperacion(t), clave: claveNueva })
      .then(function (j) {
        // La copia de este equipo toma la clave nueva al instante (la nube ya la tiene; aquí no se vuelve a subir)
        if (j.clave && j.clave.huella) try {
          if (j.tipo === "negocio") {
            var n0 = cache.negocios[j.cuentaId], rut = n0 && n0.dueno && n0.dueno.rut;
            Object.keys(cache.negocios).forEach(function (k) { var n = cache.negocios[k]; if (n.id === j.cuentaId || (rut && n.dueno && rutIgual(n.dueno.rut, rut))) n.clave = copia(j.clave); });
          } else if (cache.clientes[j.cuentaId] && cache.clientes[j.cuentaId].cuenta) cache.clientes[j.cuentaId].cuenta.clave = copia(j.clave);
          guardarLocal();
        } catch (e) {}
        return { tipo: j.tipo, cuentaId: j.cuentaId, nombre: j.nombre };
      }), function () { return restablecerClaveLocal(t, claveNueva); });
  }

  // ---------- ID único del negocio: 7 números (04-dic-2026; antes «RNEG» + 6 números) ----------
  // Es solo para uso interno (enlaces, fichas, soporte). No empieza con 0.
  function esIdNegocio(v) { return /^[1-9]\d{6}$/.test(String(v == null ? "" : v)); }
  function nuevoIdNegocio() {
    var bd = leerBD(), id, n = 0;
    do {
      var a = new Uint32Array(1);
      crypto.getRandomValues(a);
      id = String(1000000 + (a[0] % 9000000));
      if (++n > 5000) throw new Error("No quedan IDs disponibles.");
    } while (bd.negocios[id]);
    return id;
  }

  // Datos públicos del negocio (sin la clave)
  function publico(n) {
    if (!n) return null;
    var c = {};
    Object.keys(n).forEach(function (k) { if (k !== "clave") c[k] = n[k]; });
    return c;
  }
  // (05-dic-2026, rendimiento) Como publico(copia(n)), pero cada campo se copia recién cuando se usa. La sesión del negocio
  // se pide varias veces por segundo (foto del menú, firma de cambios, selector de negocios) y copiar el negocio entero,
  // con todo su historial de ventas, tomaba cientos de milisegundos cada vez.
  function publicoPerezoso(n) {
    if (!n) return null;
    var c = {};
    Object.keys(n).forEach(function (k) {
      if (k === "clave") return;
      var v = n[k];
      if (v === null || typeof v !== "object") { c[k] = v; return; }
      Object.defineProperty(c, k, { enumerable: true, configurable: true,
        get: function () { var x = copia(v); Object.defineProperty(c, k, { value: x, writable: true, enumerable: true, configurable: true }); return x; },
        set: function (x) { Object.defineProperty(c, k, { value: x, writable: true, enumerable: true, configurable: true }); } });
    });
    return c;
  }

  // (28-nov-2026) UN RUT POR TIPO DE CUENTA. Una persona puede ser administrador de negocio y también cliente (son dos
  // cuentas personales distintas, cada una con su propio ingreso), pero no puede haber dos cuentas de administrador con el
  // mismo RUT ni dos cuentas de cliente con el mismo RUT. Devuelve la cuenta vigente de ESE tipo que ya tiene el RUT, o null.
  // tipo: "negocio" | "cliente" (sin tipo: la primera que encuentre, de cualquiera de los dos)
  function cuentaDeRut(rut, bd, tipo) {
    bd = bd || leerBD();
    if (!rutValido(rut)) return null;
    if (tipo !== "cliente") {
      var dn = negociosDelDueno(bd, rut).filter(function (n) { return n.dueno && n.dueno.estado !== "eliminada"; })[0];
      if (dn) return { tipo: "negocio", id: dn.id };
    }
    if (tipo !== "negocio") {
      var c = buscarPorRut(bd, rut);
      if (c && c.cuenta && c.cuenta.estado !== "eliminada") return { tipo: "cliente", id: c.id };
    }
    return null;
  }
  function errorCuentaExiste(x) {
    return new Error("Ese RUT ya tiene una cuenta de " + (x.tipo === "negocio" ? "administrador de negocio" : "cliente") + " (" + x.id + "). No se puede crear otra del mismo tipo: ingresa con tu RUT y tu clave" +
      (x.tipo === "negocio" ? " y agrega tus otros negocios desde «Mis negocios»." : ". Si olvidaste la clave, usa «¿Olvidaste tu clave?»."));
  }
  // Registra un negocio. Devuelve una promesa con el negocio guardado.
  function registrarNegocio(d) {
    var bd = leerBD();
    var id = String(d.id || "").trim();
    if (!esIdNegocio(id)) return Promise.reject(new Error("El ID del registro no es válido."));
    if (bd.negocios[id]) return Promise.reject(new Error("Ese ID ya está en uso. Recarga el formulario para obtener uno nuevo."));
    var malRut = problemaRut(d.rut, "persona");
    if (malRut) return Promise.reject(new Error("Tu RUT: " + malRut));
    // El registro crea la cuenta del administrador; los datos del negocio se completan después, dentro del perfil
    var conNegocio = !!String(d.rutNegocio || "").trim();
    if (conNegocio) {
      if (!rutValido(d.rutNegocio)) return Promise.reject(new Error("El RUT del negocio no es válido. Revisa el dígito verificador."));
      var rutNeg = limpiarRut(d.rutNegocio);
      var repetido = Object.keys(bd.negocios).some(function (k) { return limpiarRut(bd.negocios[k].rutNegocio) === rutNeg; });
      if (repetido) return Promise.reject(new Error("Ya existe un negocio registrado con ese RUT."));
    }
    // Un dueño tiene una sola cuenta: sus otros negocios se agregan desde "Mi negocio"
    if (negociosDelDueno(bd, d.rut).length) return Promise.reject(new Error("Ya tienes una cuenta de administrador de negocio con ese RUT. Ingresa a tu perfil y agrega este negocio desde Mi negocio."));
    var yaCuenta = cuentaDeRut(d.rut, bd, "negocio");
    if (yaCuenta) return Promise.reject(errorCuentaExiste(yaCuenta));
    if (problemaClave(d.clave)) return Promise.reject(new Error(problemaClave(d.clave)));

    var sal = nuevaSal();
    return nuevaClave(d.clave).then(function (kc) {
      var h = kc.huella;
      var negocio = {
        id: id,
        dueno: { nombre: String(d.nombre).trim(), rut: formatearRut(d.rut), correo: String(d.correo).trim().toLowerCase(), telefono: String(d.telefono).trim(), estado: "activa", creadoEn: new Date().toISOString() },
        estado: "activo",
        nombre: conNegocio ? String(d.negocio || "").trim() : "",
        rutNegocio: conNegocio ? formatearRut(d.rutNegocio) : "",
        configurado: conNegocio,
        rubro: d.rubro || "",
        direccion: String(d.direccion || "").trim(),
        region: String(d.region || "").trim(),
        comuna: String(d.comuna || "").trim(),
        telefono: String(d.telefonoNegocio || "").trim(),
        creadoEn: new Date().toISOString(),
        clave: kc
      };
      bd.negocios[id] = negocio;
      guardarBD(bd);
      pedirCredencial({ tipo: "negocio", id: id, clave: d.clave }, 3);
      return publico(negocio);
    });
  }

  // ===================== Dueños, estados de cuenta y bajas =====================
  // Un dueño (persona, por su RUT) puede tener varios negocios. Sus datos personales y su clave
  // se guardan iguales en cada uno de sus negocios (negocio.dueno y negocio.clave).
  //   negocio.dueno.estado:  "activa" | "desactivada" | "eliminada"   (la cuenta de la persona)
  //   negocio.estado:        "activo" | "desactivado" | "eliminado"   (cada negocio)
  // Las cuentas y negocios eliminados se borran por completo a los 15 días; queda solo una "baja"
  // con huellas (SHA-256) del ID, RUT y correo y la fecha, para avisar a quien intente ingresar.
  var DIAS_BAJA = 15;
  function rutIgual(a, b) { return limpiarRut(a) === limpiarRut(b); }
  function negociosDelDueno(bd, rutDueno) {
    return Object.keys(bd.negocios).map(function (k) { return bd.negocios[k]; })
      .filter(function (n) { return n.dueno && rutIgual(n.dueno.rut, rutDueno); })
      .sort(function (a, b) { return String(a.creadoEn).localeCompare(String(b.creadoEn)); });
  }
  function fechaTxt(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
  }
  function errorEliminada(fecha) {
    return new Error("Esta cuenta fue eliminada el día " + fechaTxt(fecha) +
      ". Si la cuenta era suya, comuníquese con un asistente humano en servicio al cliente.");
  }
  function sha(t) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(t))).then(hex); }
  function normId(v) {
    var s = String(v || "").trim();
    return rutValido(s) ? "rut:" + limpiarRut(s) : (s.indexOf("@") > 0 ? "correo:" + s.toLowerCase() : "id:" + s.toUpperCase());
  }
  // Busca una baja (cuenta eliminada) por ID, RUT o correo
  function buscarBaja(identificador) {
    return sha(normId(identificador)).then(function (h) {
      var bd = leerBD(), id = Object.keys(bd.bajas).filter(function (k) { return (bd.bajas[k].huellas || []).indexOf(h) >= 0; })[0];
      return id ? bd.bajas[id] : null;
    });
  }
  function registrarBaja(bd, tipo, ids, fecha) {
    return Promise.all(ids.filter(Boolean).map(function (x) { return sha(normId(x)); })).then(function (huellas) {
      bd.bajas["B" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36)] =
        { tipo: tipo, fecha: fecha, borrarEn: new Date(new Date(fecha).getTime() + DIAS_BAJA * 86400000).toISOString(), huellas: huellas };
    });
  }

  // (04-dic-2026) Las cuentas con una clave que no cumple la regla de 7 números (las creadas antes) entran una última vez
  // con su clave de siempre y, en el mismo paso, crean la nueva: el ingreso devuelve el error «clave-antigua» y el
  // formulario vuelve a llamar con opc.claveNueva. tipo: "negocio" (cuenta = un negocio del dueño) | "cliente" | "trabajador"
  // (cuenta = { id, negocioId }). Devuelve la clave con la que queda la cuenta.
  function errorClaveAntigua() {
    var e = new Error("Desde ahora las claves de acceso son de 7 números. Crea tu clave nueva para entrar.");
    e.codigo = "clave-antigua";
    return e;
  }
  function renovarClaveAlEntrar(tipo, cuenta, clave, opc) {
    if (!problemaClave(clave)) return Promise.resolve(clave);
    var nueva = String(opc && opc.claveNueva || "");
    if (!nueva) return Promise.reject(errorClaveAntigua());
    if (problemaClave(nueva)) return Promise.reject(new Error(problemaClave(nueva)));
    return nuevaClave(nueva).then(function (k) {
      var bd = leerBD(), ahora = new Date().toISOString();
      if (tipo === "negocio") negociosDelDueno(bd, cuenta.dueno.rut).forEach(function (n) { n.clave = copia(k); n.dueno.claveCambiadaEn = ahora; });
      else if (tipo === "cliente") { var c = bd.clientes[cuenta.id]; if (c && c.cuenta) { c.cuenta.clave = k; c.cuenta.claveCambiadaEn = ahora; } }
      else { var nn = bd.negocios[cuenta.negocioId]; ((nn && nn.cuentasEquipo) || []).forEach(function (y) { if (y.id === cuenta.id) { y.clave = copia(k); y.claveCambiadaEn = ahora; } }); }
      guardarBD(bd);
      return nueva;
    });
  }
  function errorSoloRut() {
    return new Error("Ingresa con tu RUT y su dígito verificador (por ejemplo 12.345.678-5).");
  }

  // Ingreso del administrador del negocio o de un trabajador (04-dic-2026): RUT (de la persona o del negocio) + clave de
  // 7 números. Con el RUT de un trabajador entra su cuenta de trabajador: mismo perfil
  // del negocio, con sus permisos. Si una persona es dueño y además trabajador de otro negocio, la clave decide cuál abre.
  function iniciarSesion(identificador, clave, opc) {
    var MAL = new Error("El RUT o la clave no coinciden con ninguna cuenta de negocio.");
    var bd = leerBD(), u = String(identificador || "").trim(), lista = [], trab = [];
    if (!rutValido(u)) return Promise.reject(errorSoloRut());
    var porNegocio = Object.keys(bd.negocios).map(function (k) { return bd.negocios[k]; }).filter(function (n) { return rutIgual(n.rutNegocio, u); });
    lista = porNegocio.length ? porNegocio : negociosDelDueno(bd, u);
    Object.keys(bd.negocios).forEach(function (k) {
      (bd.negocios[k].cuentasEquipo || []).forEach(function (x) { if (x.clave && rutIgual(x.rut, u)) trab.push(x.id); });
    });
    if (!lista.length && !trab.length) return buscarBaja(u).then(function (b) { if (b) throw errorEliminada(b.fecha); throw MAL; });
    // Prueba la clave en las cuentas de trabajador de ese RUT, una tras otra
    function comoTrabajador(i) {
      if (i >= trab.length) return Promise.reject(MAL);
      return iniciarSesionTrabajador(trab[i], clave, opc).catch(function (e) { if (e === MAL_TRABAJADOR) return comoTrabajador(i + 1); throw e; });
    }
    if (!lista.length) return comoTrabajador(0);
    var n = lista[0];
    return huellaDe(clave, n.clave).then(function (h) {
      if (h !== n.clave.huella) return comoTrabajador(0);
      if (n.dueno.estado === "eliminada") throw errorEliminada(n.dueno.eliminadaEn);
      // Se pidió un negocio puntual (por su RUT) que fue eliminado
      if (lista.length === 1 && n.estado === "eliminado" && !rutIgual(n.dueno.rut, u)) throw errorEliminada(n.eliminadoEn);
      // Si entró con su RUT, abre el último negocio que usó (o el primero que siga vigente)
      var vigentes = negociosDelDueno(bd, n.dueno.rut).filter(function (x) { return x.estado !== "eliminado"; });
      var elegido = lista.length === 1 && lista[0].estado !== "eliminado" ? lista[0]
        : (vigentes.filter(function (x) { return x.id === n.dueno.ultimoNegocio; })[0] || vigentes[vigentes.length - 1] || n);
      if (elegido.estado === "eliminado") throw errorEliminada(elegido.eliminadoEn);
      if (problemaClave(clave) && !(opc && opc.claveNueva)) throw errorClaveAntigua();
      return pedirCredencial({ tipo: "negocio", id: elegido.id, clave: clave }).then(function () {
        return renovarClaveAlEntrar("negocio", elegido, clave, opc);
      }).then(function (final) {
        abrirSesion(elegido.id);
        return completarCifrada("negocio", elegido.id, final);
      }).then(function () { return publico(elegido); });
    });
  }

  // ===================== Cuentas de trabajadores (12-nov-2026) =====================
  // negocio.cuentasEquipo = [{ id: "TR123456", nombre, rut, correo, departamento, perfil, permisos: [..], estado: "activa"|"suspendida",
  //   clave: { sal, huella }, creadoEn, modificadoEn, claveCambiadaEn }]
  // El trabajador entra con su RUT y su clave (04-dic-2026; antes con su ID TR…) al MISMO perfil del negocio donde fue creada su cuenta. Lo que puede hacer
  // (agregar, modificar, descargar…) depende de sus permisos; el resto solo lo puede ver (lo aplica js/perfil.js).
  // La sesión sigue siendo la del negocio; aparte se anota qué trabajador la abrió.
  var CLAVE_TRABAJADOR = "credi_sesion_trabajador";
  function leerTrabajador() { try { return JSON.parse(localStorage.getItem(CLAVE_TRABAJADOR) || "null"); } catch (e) { return null; } }
  function ponerTrabajador(negocioId, empId) {
    try { if (empId) localStorage.setItem(CLAVE_TRABAJADOR, JSON.stringify({ negocio: negocioId, id: empId })); else localStorage.removeItem(CLAVE_TRABAJADOR); } catch (e) {}
  }
  function trabajadorCrudo(bd) {
    var t = leerTrabajador(), nid = idSesion("negocio");
    if (!t || !nid || t.negocio !== nid || !bd.negocios[nid]) return null;
    return (bd.negocios[nid].cuentasEquipo || []).filter(function (x) { return x.id === t.id; })[0] || null;
  }
  function sinClave(x) { var c = copia(x); delete c.clave; return c; }
  // Trabajador con la sesión abierta (sin su clave) o null si quien entró es el administrador. Una cuenta suspendida o
  // eliminada queda sin ningún permiso (solo lectura) hasta que cierre la sesión.
  function trabajadorSesion() {
    var t = leerTrabajador(), nid = idSesion("negocio");
    if (!t || !nid || t.negocio !== nid) return null;
    var x = trabajadorCrudo(cache);
    if (!x) return { id: t.id, nombre: "Cuenta eliminada", negocio: nid, estado: "eliminada", perfil: "personalizado", permisos: [], departamento: "" };
    var p = sinClave(x); p.negocio = nid;
    if (p.estado === "suspendida") p.permisos = [];
    return p;
  }
  // (21-nov-2026) preferido: el ID que ya se le mostró al administrador al abrir el formulario (si sigue libre, se usa ese)
  function nuevoIdTrabajador(bd, preferido) {
    var id, usado = function (v) { return Object.keys(bd.negocios).some(function (k) { return (bd.negocios[k].cuentasEquipo || []).some(function (x) { return x.id === v; }); }); };
    if (/^TR\d{6}$/.test(preferido || "") && !usado(preferido)) return preferido;
    do { var a = new Uint32Array(1); crypto.getRandomValues(a); id = "TR" + ("000000" + (a[0] % 1000000)).slice(-6); } while (usado(id));
    return id;
  }
  // Crea o modifica una cuenta de trabajador del negocio indicado (solo el administrador). «clave» es obligatoria al crear;
  // al modificar, si viene vacía se conserva la anterior.
  function guardarTrabajador(negocioId, d, clave) {
    if (trabajadorSesion()) return Promise.reject(new Error("Solo el administrador del negocio puede crear o modificar cuentas."));
    var bd0 = leerBD();
    try { duenoDe(bd0, negocioId); } catch (e) { return Promise.reject(e); }
    var existente = (bd0.negocios[negocioId].cuentasEquipo || []).filter(function (x) { return x.id === d.id; })[0];
    // (28-nov-2026) Una cuenta de trabajador es de OTRA persona: no puede llevar el RUT ni el correo del administrador
    // (el administrador ya opera la caja con su propia cuenta), ni repetir el RUT o el correo de otro trabajador.
    var n0 = bd0.negocios[negocioId], du = n0.dueno || {}, rutT = limpiarRut(d.rut), correoT = String(d.correo || "").trim().toLowerCase();
    var rutsAdmin = [du.rut, n0.representante && n0.representante.rut].map(limpiarRut).filter(Boolean);
    if (rutT && rutsAdmin.indexOf(rutT) >= 0) return Promise.reject(new Error("Ese RUT es del administrador. La cuenta de trabajador es para otra persona: el administrador ya vende con su propia cuenta."));
    if (correoT && du.correo && correoT === String(du.correo).toLowerCase()) return Promise.reject(new Error("Ese correo es del administrador. Usa el correo del trabajador."));
    var otro = (n0.cuentasEquipo || []).filter(function (x) { return x.id !== d.id && ((rutT && limpiarRut(x.rut) === rutT) || (correoT && String(x.correo || "").toLowerCase() === correoT)); })[0];
    if (otro) return Promise.reject(new Error("Ya existe la cuenta " + otro.id + " (" + otro.nombre + ") con ese " + (rutT && limpiarRut(otro.rut) === rutT ? "RUT" : "correo") + "."));
    // (04-dic-2026) El trabajador ingresa con su RUT y una clave de 7 números: el RUT es obligatorio
    if (!rutValido(d.rut)) return Promise.reject(new Error("Escribe el RUT del trabajador con su dígito verificador: lo usará para ingresar."));
    clave = String(clave || "");
    if (!existente || !existente.clave) { if (problemaClave(clave)) return Promise.reject(new Error(problemaClave(clave))); }
    else if (clave && problemaClave(clave)) return Promise.reject(new Error(problemaClave(clave)));
    var sal = clave ? nuevaSal() : "";
    return (clave ? nuevaClave(clave) : Promise.resolve(null)).then(function (h) {
      var bd = leerBD(), n = duenoDe(bd, negocioId), l = n.cuentasEquipo || [], ahora = new Date().toISOString();
      var x = l.filter(function (y) { return y.id === d.id; })[0];
      if (!x) { x = { id: nuevoIdTrabajador(bd, d.idNuevo), estado: "activa", creadoEn: ahora }; l.push(x); }
      else { x.modificadoEn = ahora; if (!/^TR\d{6}$/.test(x.id)) x.id = nuevoIdTrabajador(bd); }   // las cuentas antiguas reciben su ID de trabajador
      ["nombre", "rut", "correo", "departamento", "perfil"].forEach(function (k) { x[k] = String(d[k] == null ? "" : d[k]).trim().slice(0, 120); });
      x.permisos = (d.permisos || []).map(String).slice(0, 60);
      // (19-nov-2026) Secciones del menú que esta cuenta no verá (página completa o solo su submenú)
      x.ocultas = (d.ocultas || []).map(String).slice(0, 80);
      if (h) { x.clave = h; x.claveCambiadaEn = ahora; }
      n.cuentasEquipo = l;
      guardarBD(bd);
      return sinClave(x);
    });
  }
  // (04-dic-2026) Lo usa iniciarSesion con el RUT del trabajador: el ID TR… es interno y ya no se escribe para ingresar.
  var MAL_TRABAJADOR = new Error("El RUT o la clave no coinciden con ninguna cuenta de trabajador.");
  function iniciarSesionTrabajador(id, clave, opc) {
    var MAL = MAL_TRABAJADOR;
    var bd = leerBD(), u = String(id || "").trim().toUpperCase(), n = null, x = null;
    Object.keys(bd.negocios).forEach(function (k) { (bd.negocios[k].cuentasEquipo || []).forEach(function (y) { if (y.id === u) { n = bd.negocios[k]; x = y; } }); });
    if (!n || !x || !x.clave) return Promise.reject(MAL);
    return huellaDe(clave, x.clave).then(function (h) {
      if (h !== x.clave.huella) throw MAL;
      if (x.estado === "suspendida") throw new Error("Tu cuenta de trabajador está suspendida. Habla con el administrador del negocio.");
      if (n.estado === "eliminado" || (n.dueno && n.dueno.estado === "eliminada")) throw new Error("El negocio de esta cuenta ya no está disponible.");
      if (problemaClave(clave) && !(opc && opc.claveNueva)) throw errorClaveAntigua();
      return pedirCredencial({ tipo: "trabajador", negocioId: n.id, id: x.id, clave: clave });
    }).then(function () {
      return renovarClaveAlEntrar("trabajador", { id: x.id, negocioId: n.id }, clave, opc);
    }).then(function (final) {
      var renovada = final !== clave;
      clave = final;
      // (caso 4) huella antigua → PBKDF2, con la clave recién comprobada
      if (!renovada && claveAntigua(x.clave)) nuevaClave(clave).then(function (k) { var bd2 = leerBD(); (bd2.negocios[n.id].cuentasEquipo || []).forEach(function (y) { if (y.id === x.id) y.clave = k; }); guardarBD(bd2); }).catch(function () {});
      ponerTrabajador(n.id, x.id);   // (01-dic-2026, punto 14) primero la marca: la sesión del trabajador no se anota como del administrador
      guardarSesion("negocio", n.id);
      return publico(n);
    });
  }
  function verificarClaveTrabajador(clave) {
    var x = trabajadorCrudo(cache);
    if (!x || !x.clave || x.estado === "suspendida") return Promise.resolve(false);
    return huellaDe(clave, x.clave).then(function (h) { return h === x.clave.huella; }).catch(function () { return false; });
  }
  function cambiarClaveTrabajador(actual, nueva) {
    if (problemaClave(nueva)) return Promise.reject(new Error(problemaClave(nueva)));
    return verificarClaveTrabajador(actual).then(function (ok) {
      if (!ok) throw new Error("Tu clave actual no es correcta.");
      var sal = nuevaSal();
      return nuevaClave(nueva).then(function (h) {
        var bd = leerBD(), x = trabajadorCrudo(bd);
        if (!x) throw new Error("No se encontró tu cuenta.");
        x.clave = h; x.claveCambiadaEn = new Date().toISOString();
        guardarBD(bd);
        return true;
      });
    });
  }

  // Negocios del dueño con la sesión abierta (para el selector y "Mi negocio")
  function negociosDeSesion() {
    var s = sesionActual();
    if (!s) return [];
    // (05-dic-2026, rendimiento) Se buscan en la memoria y se copian solo los del dueño
    return negociosDelDueno(cache, s.dueno.rut).filter(function (n) { return n.estado !== "eliminado"; }).map(publicoPerezoso);
  }
  function cambiarNegocio(id) {
    var bd = leerBD(), s = sesionActual(), n = bd.negocios[id];
    if (trabajadorSesion()) return false;   // una cuenta de trabajador solo sirve en el negocio donde fue creada
    if (!s || !n || !rutIgual(n.dueno.rut, s.dueno.rut) || n.estado === "eliminado") return false;
    negociosDelDueno(bd, n.dueno.rut).forEach(function (x) { x.dueno.ultimoNegocio = id; });
    guardarBD(bd);
    abrirSesion(id);
    return true;
  }

  // El dueño agrega otro negocio desde su perfil: comparte solo su cuenta (sus datos personales y su clave);
  // la información del negocio (clientes, productos, ventas, informes, ajustes) es propia de cada negocio
  function agregarNegocioDeDueno(d) {
    var bd = leerBD(), s = sesionActual();
    if (!s) return Promise.reject(new Error("Inicia sesión para agregar un negocio."));
    var base = bd.negocios[s.id];
    if (base.dueno.estado === "desactivada") return Promise.reject(new Error("Tu cuenta está desactivada. Actívala en Mi cuenta para agregar negocios."));
    if (!String(d.negocio || "").trim()) return Promise.reject(new Error("Escribe el nombre del negocio."));
    if (!rutValido(d.rutNegocio)) return Promise.reject(new Error("El RUT del negocio no es válido. Revisa el dígito verificador."));
    var repetido = Object.keys(bd.negocios).some(function (k) { return rutIgual(bd.negocios[k].rutNegocio, d.rutNegocio); });
    if (repetido) return Promise.reject(new Error("Ya existe un negocio registrado con ese RUT."));
    // Usa el ID que se mostró en el formulario si sigue libre; si no, uno nuevo (siempre único)
    var pedido = String(d.id || "").trim();
    var id = esIdNegocio(pedido) && !bd.negocios[pedido] ? pedido : nuevoIdNegocio();
    bd.negocios[id] = {
      id: id, dueno: copia(base.dueno), clave: copia(base.clave), estado: "activo",
      nombre: String(d.negocio).trim(), rutNegocio: formatearRut(d.rutNegocio), rubro: d.rubro || "",
      direccion: String(d.direccion || "").trim(), comuna: String(d.comuna || "").trim(),
      telefono: String(d.telefonoNegocio || "").trim(), correo: String(d.correoNegocio || "").trim().toLowerCase(),
      // (28-nov-2026) Cada negocio es único: parte vacío (sin clientes, productos ni informes de los otros) y con su propio
      // registro obligatorio (tipo de sociedad, giro, dirección, teléfono…) antes de usarlo
      configurado: false,
      creadoEn: new Date().toISOString()
    };
    guardarBD(bd);
    return Promise.resolve(publico(bd.negocios[id]));
  }

  // ---------- Mi cuenta (persona: dueño o cliente) ----------
  // (01-dic-2026, punto 18) Los datos de la cuenta y del negocio se pueden modificar hasta 3 veces por mes calendario
  // (antes, una vez cada 7 días). Cada cambio guarda su fecha en «ediciones» (solo las del mes en curso). Los registros
  // antiguos, que solo tienen «modificadoEn», cuentan como un cambio si fue este mes.
  var MAX_EDICIONES_MES = 3;
  function edicionesDelMes(lista, ultima) {
    var h = new Date(), l = Array.isArray(lista) && lista.length ? lista : (ultima ? [ultima] : []);
    return l.filter(function (f) { var d = new Date(f); return d.getFullYear() === h.getFullYear() && d.getMonth() === h.getMonth(); });
  }
  function proximaEdicion(ultima, lista) {
    if (edicionesDelMes(lista, ultima).length < MAX_EDICIONES_MES) return null;
    var h = new Date(); return new Date(h.getFullYear(), h.getMonth() + 1, 1, 0, 0, 0);
  }
  function edicionesRestantes(ultima, lista) { return Math.max(0, MAX_EDICIONES_MES - edicionesDelMes(lista, ultima).length); }
  function anotarEdicion(obj, ahora) { obj.ediciones = edicionesDelMes(obj.ediciones, obj.modificadoEn).concat([ahora]).slice(-MAX_EDICIONES_MES); obj.modificadoEn = ahora; }
  // Datos de la persona con la sesión abierta, en un formato común para la vista "Mi cuenta"
  function miCuenta() {
    var s = leerSesion();
    if (!s) return null;
    var bd = cache;   // (05-dic-2026, rendimiento) solo lectura: arma una ficha nueva y copia los ajustes
    if (s.tipo === "negocio") {
      var n = bd.negocios[s.id];
      if (!n) return null;
      var suyos = negociosDelDueno(bd, n.dueno.rut);
      return { tipo: "negocio", id: (suyos[0] || n).id, nombre: n.dueno.nombre, apellido: "", apodo: n.dueno.apodo || "", foto: n.dueno.foto || "",
        rut: n.dueno.rut, correo: n.dueno.correo, telefono: n.dueno.telefono,
        creadaEn: n.dueno.creadoEn || (suyos[0] && suyos[0].creadoEn), estado: n.dueno.estado || "activa",
        eliminadaEn: n.dueno.eliminadaEn, modificadoEn: n.dueno.modificadoEn, proxima: proximaEdicion(n.dueno.modificadoEn, n.dueno.ediciones), restantes: edicionesRestantes(n.dueno.modificadoEn, n.dueno.ediciones), claveCambiadaEn: n.dueno.claveCambiadaEn || "",
        ajustes: copia(n.dueno.ajustes || {}) };
    }
    var c = bd.clientes[s.id];
    if (!c || !c.cuenta) return null;
    return { tipo: "cliente", id: c.id, nombre: c.nombre, apellido: c.apellido, apodo: c.apodo || "", foto: c.foto || "",
      rut: c.rut, correo: c.correo, telefono: c.telefono, creadaEn: c.cuenta.activadaEn, estado: c.cuenta.estado || "activa",
      eliminadaEn: c.cuenta.eliminadaEn, modificadoEn: c.cuenta.modificadoEn, proxima: proximaEdicion(c.cuenta.modificadoEn, c.cuenta.ediciones), restantes: edicionesRestantes(c.cuenta.modificadoEn, c.cuenta.ediciones), claveCambiadaEn: c.cuenta.claveCambiadaEn || "",
      ajustes: copia(c.ajustes || {}) };
  }
  function verificarClaveSesion(clave) {
    var s = leerSesion(), bd = leerBD();
    var k = !s ? null : (s.tipo === "negocio" ? bd.negocios[s.id] && bd.negocios[s.id].clave : bd.clientes[s.id] && bd.clientes[s.id].cuenta && bd.clientes[s.id].cuenta.clave);
    if (!k) return Promise.resolve(false);
    return huellaDe(clave, k).then(function (h) { return h === k.huella; }).catch(function () { return false; });
  }
  // Foto de la cuenta o del negocio: se cambia o se elimina en cualquier momento (no usa la regla de 7 días)
  function cambiarFoto(que, foto, negocioId) {
    var bd = leerBD(), s = leerSesion();
    if (!s) throw new Error("Inicia sesión para cambiar la foto.");
    var valor = foto ? String(foto) : "";
    if (valor.length > 400000) throw new Error("La imagen es demasiado pesada.");
    if (que === "negocio") {
      var yo = sesionActual(), n = bd.negocios[negocioId];
      if (!yo || !n || !rutIgual(n.dueno.rut, yo.dueno.rut)) throw new Error("Este negocio no es tuyo.");
      if (n.estado === "desactivado" || n.dueno.estado === "desactivada") throw new Error("Este negocio o tu cuenta están desactivados.");
      if (valor) n.foto = valor; else delete n.foto;
    } else if (s.tipo === "negocio") {
      var n0 = bd.negocios[s.id];
      if (!n0) return;
      if (n0.dueno.estado === "desactivada") throw new Error("Tu cuenta está desactivada. Actívala para hacer cambios.");
      negociosDelDueno(bd, n0.dueno.rut).forEach(function (x) { if (valor) x.dueno.foto = valor; else delete x.dueno.foto; });
    } else {
      var c = bd.clientes[s.id];
      if (!c || !c.cuenta) return;
      if (c.cuenta.estado === "desactivada") throw new Error("Tu cuenta está desactivada. Actívala para hacer cambios.");
      if (valor) c.foto = valor; else delete c.foto;
    }
    guardarBD(bd);
  }
  // Ajustes personales de la cuenta (ventana «Configuración»): fecha de nacimiento, profesión, dirección, redes, género,
  // país/región/comuna, apariencia (tema y lado del menú), idioma, zona horaria, moneda y notificaciones.
  // No son datos de acceso: no usan la regla de 7 días. Se guardan en «dueno.ajustes» (todos sus negocios) o «cliente.ajustes».
  var AJUSTES_CUENTA = ["nacimiento", "profesion", "direccion", "redes", "genero", "pais", "region", "comuna", "tema", "menuLado",
    "idioma", "zona", "moneda", "notif", "modoUso", "acento"];
  function guardarAjustesCuenta(cambios) {
    var s = leerSesion();
    if (!s) throw new Error("Inicia sesión para guardar tus ajustes.");
    var bd = leerBD(), limpio = {};
    AJUSTES_CUENTA.forEach(function (k) { if (cambios && cambios[k] !== undefined) limpio[k] = JSON.parse(JSON.stringify(cambios[k])); });
    function aplicar(obj) { obj.ajustes = Object.assign({}, obj.ajustes || {}, limpio); }
    if (s.tipo === "negocio") {
      var n0 = bd.negocios[s.id];
      if (!n0) throw new Error("No se encontró tu cuenta.");
      negociosDelDueno(bd, n0.dueno.rut).forEach(function (n) { aplicar(n.dueno); });
    } else {
      var c = bd.clientes[s.id];
      if (!c || !c.cuenta) throw new Error("No se encontró tu cuenta.");
      aplicar(c);
    }
    guardarBD(bd);
    return true;
  }
  // Cambios de "Mi cuenta": se aplican en todo el sistema (en todos los negocios del administrador del negocio, o en el
  // cliente en todos sus negocios) y solo se permiten una vez cada 7 días. El ID nunca cambia.
  // (01-dic-2026, punto 32) ¿Otra cuenta ya usa ese apodo? Se compara sin mayúsculas ni la @. «yo» = la cuenta que lo pide.
  function normApodo(a) { return String(a || "").trim().replace(/^@+/, "").toLowerCase(); }
  function apodoOcupado(bd, apodo, yo) {
    var k = normApodo(apodo);
    if (!k) return false;
    var deCliente = Object.keys(bd.clientes).some(function (id) { return !(yo && yo.tipo === "cliente" && id === yo.id) && normApodo(bd.clientes[id].apodo) === k; });
    var deNegocio = Object.keys(bd.negocios).some(function (id) {
      var n = bd.negocios[id], mio = yo && yo.tipo === "negocio" && rutIgual(n.dueno.rut, yo.rut);
      return (!mio && normApodo(n.dueno.apodo) === k) || normApodo(n.apodo) === k;
    });
    return deCliente || deNegocio;
  }
  // @Apodo del negocio a partir de su nombre de fantasía (sin tildes ni espacios); si ya existe, se le suma un número
  function apodoParaNegocio(bd, nombre, propioId) {
    var base = String(nombre || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20) || "Negocio", ap = base, i = 1;
    function ocupado(a) {
      var k = normApodo(a);
      return Object.keys(bd.negocios).some(function (id) { return id !== propioId && (normApodo(bd.negocios[id].apodo) === k || normApodo(bd.negocios[id].dueno.apodo) === k); }) ||
        Object.keys(bd.clientes).some(function (id) { return normApodo(bd.clientes[id].apodo) === k; });
    }
    while (ocupado(ap) && i < 999) { i++; ap = base + i; }
    return "@" + ap;
  }
  function actualizarMiCuenta(cambios) {
    var cta = miCuenta();
    if (!cta) return Promise.reject(new Error("Inicia sesión para modificar tu cuenta."));
    if (cta.estado === "desactivada") return Promise.reject(new Error("Tu cuenta está desactivada. Actívala para hacer cambios."));
    if (cta.proxima) return Promise.reject(new Error("Ya hiciste los 3 cambios permitidos este mes. Podrás volver a modificar tu cuenta el " + fechaTxt(cta.proxima) + "."));
    var bd = leerBD(), c = {};
    // (01-dic-2026, punto 28) El nombre y el apellido registrados no se cambian desde la cuenta: se piden a Soporte, que
    // sigue su protocolo (igual que el RUT y los datos legales).
    if ((cambios.nombre != null && String(cambios.nombre).trim() !== String(cta.nombre || "").trim()) || (cambios.apellido != null && String(cambios.apellido).trim() !== String(cta.apellido || "").trim()))
      return Promise.reject(new Error("El nombre registrado no se puede cambiar desde aquí. Escríbele a Soporte: ellos siguen el protocolo para corregirlo."));
    ["telefono", "foto"].forEach(function (k) { if (cambios[k] != null) c[k] = String(cambios[k]).trim(); });
    if (cambios.apodo != null) {
      var ap = String(cambios.apodo).trim().replace(/^@+/, "").replace(/\s+/g, "");
      // (03-dic-2026, pedido del dueño) De 4 a 12 caracteres, solo letras minúsculas y números, y empieza con letra
      // (así no puede ser solo números ni empezar con número). Lo que llegue en mayúsculas se rechaza.
      if (ap && /[A-ZÑ]/.test(ap)) return Promise.reject(new Error("El apodo va solo en minúsculas."));
      if (ap && !/^[a-zñ][a-zñ0-9]{3,11}$/.test(ap)) return Promise.reject(new Error("El apodo debe tener de 4 a 12 letras minúsculas o números, y empezar con una letra."));
      c.apodo = ap ? "@" + ap : "";
      // (01-dic-2026, punto 32) Ningún usuario repite apodo (clientes, administradores ni el @ de un negocio)
      if (c.apodo && apodoOcupado(bd, c.apodo, cta)) return Promise.reject(new Error("El apodo " + c.apodo + " ya lo usa otra cuenta. Elige otro."));
      if (c.apodo === (cta.apodo || "")) delete c.apodo;
    }
    if (cambios.correo != null) {
      c.correo = String(cambios.correo).trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.correo)) return Promise.reject(new Error("El correo no es válido."));
      var ocupado = cta.tipo === "cliente"
        ? Object.keys(bd.clientes).some(function (k) { return k !== cta.id && bd.clientes[k].correo === c.correo; })
        : Object.keys(bd.negocios).some(function (k) { return bd.negocios[k].dueno.correo === c.correo && !rutIgual(bd.negocios[k].dueno.rut, cta.rut); });
      if (ocupado) return Promise.reject(new Error("Ese correo ya lo usa otra cuenta."));
    }
    if (c.nombre === "") return Promise.reject(new Error("El nombre no puede quedar vacío."));
    var nueva = cambios.claveNueva ? String(cambios.claveNueva) : "";
    if (nueva && problemaClave(nueva)) return Promise.reject(new Error(problemaClave(nueva)));
    if (!Object.keys(c).length && !nueva) return Promise.reject(new Error("No hay cambios para guardar."));
    return verificarClaveSesion(cambios.claveActual || "").then(function (ok) {
      if (!ok) throw new Error("Tu clave actual no es correcta.");
      if (!nueva) return null;
      var sal = nuevaSal();
      return nuevaClave(nueva);
    }).then(function (claveNueva) {
      var bd2 = leerBD(), ahora = new Date().toISOString();
      if (cta.tipo === "negocio") {
        negociosDelDueno(bd2, cta.rut).forEach(function (n) {
          Object.keys(c).forEach(function (k) { if (k !== "apellido") n.dueno[k] = c[k]; });
          anotarEdicion(n.dueno, ahora);
          if (claveNueva) n.clave = copia(claveNueva);
        });
      } else {
        var cl = bd2.clientes[cta.id];
        Object.keys(c).forEach(function (k) { cl[k] = c[k]; });
        anotarEdicion(cl.cuenta, ahora);
        if (claveNueva) cl.cuenta.clave = claveNueva;
      }
      guardarBD(bd2);
      return miCuenta();
    });
  }

  // Cambio de clave (Configuración de seguridad): se puede hacer cuando se quiera, sin la regla de 7 días de los datos.
  // Pide la clave actual; la nueva se guarda solo como huella SHA-256 con sal (y su copia cifrada para administración).
  function cambiarMiClave(actual, nueva) {
    var cta = miCuenta();
    if (!cta) return Promise.reject(new Error("Inicia sesión para cambiar tu clave."));
    if (cta.estado === "desactivada") return Promise.reject(new Error("Tu cuenta está desactivada. Actívala para hacer cambios."));
    nueva = String(nueva || "");
    if (problemaClave(nueva)) return Promise.reject(new Error(problemaClave(nueva)));
    if (nueva === String(actual || "")) return Promise.reject(new Error("La nueva clave debe ser distinta de la actual."));
    return verificarClaveSesion(actual || "").then(function (ok) {
      if (!ok) throw new Error("Tu clave actual no es correcta.");
      var sal = nuevaSal();
      return nuevaClave(nueva);
    }).then(function (k) {
      var bd2 = leerBD(), ahora = new Date().toISOString();
      if (cta.tipo === "negocio") negociosDelDueno(bd2, cta.rut).forEach(function (n) { n.clave = copia(k); n.dueno.claveCambiadaEn = ahora; });
      else { var cl = bd2.clientes[cta.id]; cl.cuenta.clave = k; cl.cuenta.claveCambiadaEn = ahora; }
      guardarBD(bd2);
      return ahora;
    });
  }

  // Desactivar (solo lectura hasta reactivar), reactivar o eliminar (se borra a los 15 días)
  function estadoMiCuenta(accion, clave) {
    var cta = miCuenta();
    if (!cta) return Promise.reject(new Error("Inicia sesión primero."));
    return verificarClaveSesion(clave || "").then(function (ok) {
      if (!ok) throw new Error("La clave no es correcta.");
      var bd = leerBD(), ahora = new Date().toISOString();
      if (cta.tipo === "negocio") {
        var suyos = negociosDelDueno(bd, cta.rut);
        if (accion === "eliminar") {
          var conClientes = suyos.filter(function (n) { return clientesActivosDe(bd, n.id) > 0; });
          if (conClientes.length) throw new Error("No puedes eliminar tu cuenta mientras tus negocios tengan clientes registrados (" + conClientes.map(function (n) { return n.nombre; }).join(", ") + ").");
        }
        suyos.forEach(function (n) {
          n.dueno.estado = accion === "desactivar" ? "desactivada" : (accion === "eliminar" ? "eliminada" : "activa");
          if (accion === "eliminar") n.dueno.eliminadaEn = ahora; else delete n.dueno.eliminadaEn;
        });
        if (accion !== "eliminar") { guardarBD(bd); return miCuenta(); }
        var ids = [cta.rut, cta.correo];
        suyos.forEach(function (n) { ids.push(n.id, n.rutNegocio); });
        return registrarBaja(bd, "dueno", ids, ahora).then(function () { guardarBD(bd); guardarSesion(null, null); return null; });
      }
      var c = bd.clientes[cta.id];
      if (accion === "eliminar") { var falta = pendientesCliente(bd, c); if (falta.length) throw new Error("Antes de eliminar tu cuenta tienes que saldar lo pendiente: " + falta.join(" · ") + "."); }
      c.cuenta.estado = accion === "desactivar" ? "desactivada" : (accion === "eliminar" ? "eliminada" : "activa");
      if (accion === "eliminar") c.cuenta.eliminadaEn = ahora; else delete c.cuenta.eliminadaEn;
      if (accion !== "eliminar") { guardarBD(bd); return miCuenta(); }
      // (28-nov-2026) Una cuenta eliminada no deja nada vivo: sus reservas vigentes se cancelan (cada negocio recibe el aviso)
      // y su tarjeta Logabilim queda bloqueada. Sus compras y pagos siguen en el historial de cada negocio.
      Object.keys(c.fichas || {}).forEach(function (nid) {
        var nx = bd.negocios[nid], k = 0;
        ((nx && nx.reservas) || []).forEach(function (r) { if (r.clienteId === c.id && reservaActiva(r)) { r.estado = "cancelada"; r.cambiadoEn = ahora; r.motivo = "El cliente eliminó su cuenta"; k++; } });
        if (k && nx) agregarAviso(nx, { tipo: "reserva", clienteId: c.id, texto: c.nombre + " " + (c.apellido || "") + " eliminó su cuenta: " + (k === 1 ? "su reserva quedó cancelada." : "sus " + k + " reservas quedaron canceladas.") });
      });
      if (c.tarjeta && c.tarjeta.estado === "activa") { c.tarjeta.estado = "bloqueada"; c.tarjeta.bloqueadaEn = ahora; c.tarjeta.motivo = "Cuenta eliminada"; }
      return registrarBaja(bd, "cliente", [c.id, c.rut, c.correo], ahora).then(function () {
        guardarBD(bd); marcarConexion(c.id, false); guardarSesion(null, null); return null;
      });
    });
  }

  // (auditoría, punto 17) Lo que impide eliminar la cuenta de un cliente o archivar su ficha: deuda, compras por firmar,
  // pedidos abiertos y acuerdos de pago vigentes. Se dice qué falta en cada negocio.
  function pendientesCliente(bd, c, soloNegocio) {
    var l = [];
    Object.keys(c.fichas || {}).forEach(function (nid) {
      if (soloNegocio && nid !== soloNegocio) return;
      var f = c.fichas[nid], n = bd.negocios[nid], nom = n ? n.nombre : nid, m = f.movs || {}, deuda = deudaDeFicha(f).deuda;
      if (f.eliminadoEn && !soloNegocio) return;
      if (deuda > 0) l.push("deuda de " + pesosTxt0(deuda) + " en " + nom);
      var porFirmar = (m.compras || []).filter(function (v) { return v && v.firmaPendiente && !v.firma; }).length;
      if (porFirmar) l.push(porFirmar + (porFirmar === 1 ? " compra por firmar" : " compras por firmar") + " en " + nom);
      if (acuerdoActivo(f) || acuerdoAbierto(f)) l.push("un acuerdo de pago vigente en " + nom);
      if ((f.aumentos || []).some(function (a) { return a.estado === "pendiente"; })) l.push("un aumento de cupo por firmar en " + nom);
      var ab = n ? (n.pedidos || []).filter(function (p) { return p.clienteId === c.id && p.estado !== "retirado" && p.estado !== "cancelado"; }).length : 0;
      if (ab) l.push(ab + (ab === 1 ? " pedido abierto" : " pedidos abiertos") + " en " + nom);
    });
    return l;
  }

  // ---------- Mi negocio (cada negocio del dueño) ----------
  function clientesActivosDe(bd, negocioId) {
    return Object.keys(bd.clientes).filter(function (k) { var f = bd.clientes[k].fichas && bd.clientes[k].fichas[negocioId]; return f && !f.eliminadoEn; }).length;
  }
  function clientesDeNegocioCuenta(negocioId) { return clientesActivosDe(leerBD(), negocioId); }
  // Cambios de un negocio: contacto, foto y rubro (nunca el RUT ni el ID), una vez cada 7 días
  // Condiciones de pago diferido del negocio (sin la regla de 7 días: el dueño las ajusta cuando quiera)
  function guardarCondiciones(id, cond) {
    var bd = leerBD(), s = sesionActual(), n = bd.negocios[id];
    if (!s || !n || !rutIgual(n.dueno.rut, s.dueno.rut)) return Promise.reject(new Error("Este negocio no es tuyo."));
    if (n.dueno.estado === "desactivada" || n.estado === "desactivado") return Promise.reject(new Error("Este negocio o tu cuenta están desactivados. Actívalos para hacer cambios."));
    n.condiciones = JSON.parse(JSON.stringify(cond));
    guardarBD(bd);
    return Promise.resolve(n.condiciones);
  }
  function actualizarNegocio(id, cambios) {    var bd = leerBD(), s = sesionActual(), n = bd.negocios[id];
    if (!s || !n || !rutIgual(n.dueno.rut, s.dueno.rut)) return Promise.reject(new Error("Este negocio no es tuyo."));
    if (n.dueno.estado === "desactivada" || n.estado === "desactivado") return Promise.reject(new Error("Este negocio o tu cuenta están desactivados. Actívalos para hacer cambios."));
    var prox = proximaEdicion(n.modificadoEn, n.ediciones);
    if (prox) return Promise.reject(new Error("Este negocio ya tuvo los 3 cambios permitidos este mes. Podrás volver a modificarlo el " + fechaTxt(prox) + "."));
    var hubo = false;
    // El ID, el RUT y el nombre del negocio no se pueden cambiar
    ["rubro", "direccion", "comuna", "telefono", "horario", "foto"].forEach(function (k) {
      if (cambios[k] != null && String(cambios[k]).trim() !== String(n[k] || "")) { n[k] = String(cambios[k]).trim(); hubo = true; }
    });
    if (cambios.correo != null && String(cambios.correo).trim().toLowerCase() !== String(n.correo || "")) {
      var co = String(cambios.correo).trim().toLowerCase();
      if (co && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(co)) return Promise.reject(new Error("El correo no es válido."));
      n.correo = co; hubo = true;
    }
    if (n.nombre === "") return Promise.reject(new Error("El nombre del negocio no puede quedar vacío."));
    if (!hubo) return Promise.reject(new Error("No hay cambios para guardar."));
    anotarEdicion(n, new Date().toISOString());
    guardarBD(bd);
    return Promise.resolve(publico(n));
  }
  // Primer negocio de la cuenta: se completa en el perfil apenas el administrador se registra (antes de usar las herramientas).
  // d = { nombre, tipoSociedad, rutNegocio, giro: { codigo, glosa }, direccion, region, comuna, telefono, logo, representante: { nombre, rut } }
  var TIPOS_SOCIEDAD = ["Persona natural con giro", "Empresa individual de responsabilidad limitada (EIRL)", "Sociedad de responsabilidad limitada (Ltda.)",
    "Sociedad por acciones (SpA)", "Sociedad anónima cerrada (S.A.)", "Sociedad anónima abierta (S.A.)", "Sociedad colectiva comercial", "Cooperativa", "Otra"];
  function configurarNegocio(id, d) {
    var bd = leerBD(), s = sesionActual(), n = bd.negocios[id];
    if (!s || !n || !rutIgual(n.dueno.rut, s.dueno.rut)) throw new Error("Este negocio no es tuyo.");
    var t = function (v, max) { return String(v || "").trim().slice(0, max || 120); };
    if (t(d.nombre).length < 2) throw new Error("Escribe el nombre del negocio.");
    if (TIPOS_SOCIEDAD.indexOf(d.tipoSociedad) < 0) throw new Error("Elige el tipo de sociedad.");
    var natural = d.tipoSociedad === "Persona natural con giro";
    var mal = problemaRut(d.rutNegocio, natural ? "persona" : "sociedad");
    if (mal) throw new Error("RUT del negocio: " + mal);
    var otro = Object.keys(bd.negocios).some(function (k) { return k !== id && rutIgual(bd.negocios[k].rutNegocio, d.rutNegocio); });
    if (otro) throw new Error("Ya existe un negocio registrado con ese RUT.");
    var g = d.giro || {};
    if (!/^\d{6}$/.test(String(g.codigo || ""))) throw new Error("Elige el giro (actividad económica del SII) o escribe su código de 6 dígitos.");
    if (t(d.direccion).length < 4) throw new Error("Escribe la dirección del negocio.");
    if (!t(d.region) || !t(d.comuna)) throw new Error("Elige la región y la comuna.");
    if (String(d.telefono || "").replace(/\D/g, "").length < 8) throw new Error("Escribe un teléfono válido del negocio.");
    var r = d.representante || {};
    if (t(r.nombre).length < 3) throw new Error("Escribe el nombre del representante legal.");
    var malRep = problemaRut(r.rut, "persona");
    if (malRep) throw new Error("RUT del representante legal: " + malRep);
    var logo = String(d.logo || "");
    if (logo && !/^data:image\/(png|jpeg|webp);base64,/.test(logo)) throw new Error("El logo debe ser una imagen.");
    if (logo.length > 400000) throw new Error("El logo es demasiado pesado. Usa una imagen más liviana.");
    // (01-dic-2026, punto 28) Ya configurado, el nombre y los datos legales (RUT, tipo de sociedad, giro) solo los corrige Soporte
    if (n.configurado && (t(d.nombre) !== n.nombre || !rutIgual(d.rutNegocio, n.rutNegocio) || d.tipoSociedad !== n.tipoSociedad || (n.giro && String(g.codigo) !== String(n.giro.codigo))))
      throw new Error("El nombre y los datos legales del negocio no se cambian desde aquí. Escríbele a Soporte: ellos siguen el protocolo para corregirlos.");
    n.nombre = t(d.nombre);
    // (01-dic-2026, punto 32) El negocio tiene su @apodo = su nombre de fantasía, único y no editable
    if (!n.apodo) n.apodo = apodoParaNegocio(bd, n.nombre, id);
    n.tipoSociedad = d.tipoSociedad; n.rutNegocio = formatearRut(d.rutNegocio);
    n.giro = { codigo: String(g.codigo), glosa: t(g.glosa, 200) }; n.rubro = t(g.glosa, 200);
    n.direccion = t(d.direccion, 160); n.region = t(d.region); n.comuna = t(d.comuna); n.telefono = t(d.telefono, 30);
    n.representante = { nombre: t(r.nombre), rut: formatearRut(r.rut) };
    if (logo) n.foto = logo;
    n.configurado = true; n.configuradoEn = new Date().toISOString();
    guardarBD(bd);
    return publico(n);
  }
  // (03-dic-2026) La dirección del local también se cambia en Configuración › Horarios y mapa (se escribe o se completa
  // sola al poner el marcador en el mapa)
  function guardarDireccionNegocio(id, direccion) {
    var bd = leerBD(), s = sesionActual(), n = bd.negocios[id];
    if (!s || !n || !rutIgual(n.dueno.rut, s.dueno.rut)) throw new Error("Este negocio no es tuyo.");
    if (n.estado === "desactivado") throw new Error("Este negocio está desactivado. Actívalo para hacer cambios.");
    var d = String(direccion || "").replace(/s+/g, " ").trim().slice(0, 160);
    if (d.length < 4) throw new Error("Escribe la dirección del local (calle y número).");
    n.direccion = d;
    guardarBD(bd);
    return d;
  }
  function estadoNegocio(id, accion, clave) {
    var s = sesionActual();
    var n0 = cache.negocios[id];
    if (!s || !n0 || !rutIgual(n0.dueno.rut, s.dueno.rut)) return Promise.reject(new Error("Este negocio no es tuyo."));
    return verificarClaveSesion(clave || "").then(function (ok) {
      if (!ok) throw new Error("La clave no es correcta.");
      var bd = leerBD(), n = bd.negocios[id], ahora = new Date().toISOString();
      if ((accion === "eliminar" || accion === "desactivar") && clientesActivosDe(bd, id) > 0)
        throw new Error("No puedes " + accion + " este negocio porque tiene clientes registrados. Elimina primero a sus clientes.");
      n.estado = accion === "desactivar" ? "desactivado" : (accion === "eliminar" ? "eliminado" : "activo");
      if (accion === "eliminar") n.eliminadoEn = ahora; else delete n.eliminadoEn;
      var otro = negociosDelDueno(bd, n.dueno.rut).filter(function (x) { return x.id !== id && x.estado !== "eliminado"; })[0];
      if (accion !== "eliminar") { guardarBD(bd); return { negocio: publico(n) }; }
      return registrarBaja(bd, "negocio", [n.id, n.rutNegocio], ahora).then(function () {
        guardarBD(bd);
        // Si el dueño tiene otro negocio, la sesión pasa a ese; si no, se cierra
        if (otro) abrirSesion(otro.id); else guardarSesion(null, null);
        return { negocio: null, siguiente: otro ? otro.id : null };
      });
    });
  }

  // Borra para siempre lo eliminado hace más de 15 días (corre al abrir cualquier página)
  function purgarEliminados() {
    var bd = leerBD(), limite = Date.now() - DIAS_BAJA * 86400000, hubo = false;
    function vencido(f) { return f && new Date(f).getTime() < limite; }
    // (auditoría, puntos 20, 30 y 46) Lo que es un hecho sigue siendo un hecho. Pasado el plazo único de 15 días, un negocio
    // eliminado queda como «Negocio cerrado»: sin acceso ni datos de contacto, fuera de búsquedas, tienda y red, pero con su
    // nombre en los historiales de los demás (préstamos, compras en conjunto, compensaciones, transferencias) y con las fichas
    // de sus clientes intactas. El borrado total queda solo para un negocio sin ningún movimiento.
    Object.keys(bd.negocios).forEach(function (k) {
      var n = bd.negocios[k];
      if (n.cerradoEn) return;
      if (vencido(n.eliminadoEn) || (n.dueno && n.dueno.estado === "eliminada" && vencido(n.dueno.eliminadaEn))) {
        hubo = true;
        borrarChatsDe(bd, k);
        if (!negocioConMovimientos(bd, n)) {
          delete bd.negocios[k];
          Object.keys(bd.clientes).forEach(function (ck) { var c = bd.clientes[ck]; if (c.fichas && c.fichas[k]) { delete c.fichas[k]; c.negocios = (c.negocios || []).filter(function (x) { return x !== k; }); } });
          return;
        }
        cerrarNegocioDatos(n);
      }
    });
    // Cuenta de cliente eliminada: pasado el plazo se borran el acceso y los datos de contacto. Sus compras, abonos y firmas
    // quedan en los registros de cada negocio con lo mínimo que exige el respaldo (ID, nombre y RUT), como permite la ley de
    // datos personales cuando hay una obligación legal. Si no tiene ningún movimiento en ningún negocio, se borra del todo.
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      if (c.cuenta && c.cuenta.estado === "eliminada" && vencido(c.cuenta.eliminadaEn) && !c.datosBorradosEn) {
        hubo = true;
        borrarChatsDe(bd, k);
        var conMov = Object.keys(c.fichas || {}).some(function (nid) { var m = c.fichas[nid].movs || {}; return (m.compras || []).length || (m.pagos || []).length || c.fichas[nid].firmaContrato; });
        if (!conMov) { delete bd.clientes[k]; return; }
        c.cuenta = { estado: "eliminada", eliminadaEn: c.cuenta.eliminadaEn };
        c.correo = ""; c.telefono = ""; delete c.nacimiento; delete c.avisos; delete c.huellas; delete c.tarjeta; delete c.conexion;
        c.datosBorradosEn = new Date().toISOString();
      }
    });
    // Ventas activas: las terminadas o anuladas se borran al día siguiente; las abiertas sin movimiento por 12 horas, también
    Object.keys(bd.ventas_activas || {}).forEach(function (k) {
      var v = bd.ventas_activas[k], t = new Date(v.actualizadoEn || v.creadoEn || 0).getTime();
      var limiteVa = v.estado === "cerrada" || v.estado === "cancelada" ? 86400000 : 12 * 3600000;
      if (!t || Date.now() - t > limiteVa) { delete bd.ventas_activas[k]; hubo = true; }
    });
    if (hubo) guardarBD(bd);
  }
  function negocioConMovimientos(bd, n) {
    if ((n.mostrador || []).length || (n.ventasAnuladas || []).length || (n.redPrestamos || []).length || (n.redGarantias || []).length || (n.cierres || []).length) return true;
    return Object.keys(bd.clientes).some(function (ck) { var f = (bd.clientes[ck].fichas || {})[n.id], m = f && f.movs; return !!(m && ((m.compras || []).length || (m.pagos || []).length)); });
  }
  // (28-nov-2026) Un negocio que se cierra no deja nada esperando a sus clientes: sus pedidos abiertos y reservas vigentes
  // se cancelan y cada cliente recibe el aviso. Lo ya vendido y retirado queda en el historial.
  function cancelarAbiertosDeNegocio(bd, n, motivo) {
    var ahora = new Date().toISOString(), porCliente = {};
    (n.pedidos || []).forEach(function (p) {
      if (p.estado === "retirado" || p.estado === "cancelado") return;
      p.estado = "cancelado"; p.canceladoPor = "negocio"; p.motivo = motivo;
      p.historial = (p.historial || []).concat([{ estado: "cancelado", fecha: ahora, quien: "Sistema" }]);
      (porCliente[p.clienteId] = porCliente[p.clienteId] || []).push("el pedido " + p.id);
    });
    (n.reservas || []).forEach(function (r) {
      if (!reservaActiva(r)) return;
      r.estado = "cancelada"; r.cambiadoEn = ahora; r.motivo = motivo;
      if (r.clienteId) (porCliente[r.clienteId] = porCliente[r.clienteId] || []).push("tu reserva");
    });
    Object.keys(porCliente).forEach(function (cid) {
      var c = bd.clientes[cid];
      if (c && c.cuenta) agregarAviso(c, { tipo: "estado", texto: (n.nombre || "El negocio") + " cerró: se cancelaron " + porCliente[cid].join(" y ") + ". No se te cobrará nada por ello." });
    });
  }
  function cerrarNegocioDatos(n) {
    // Para el resto del sitio sigue siendo un negocio eliminado (sin acceso, fuera de búsquedas, tienda y red); «cerrado» marca
    // que sus registros se conservan y que en los historiales de otros se muestra como «Negocio cerrado»
    n.estado = "eliminado"; n.cerrado = true; n.cerradoEn = new Date().toISOString();
    n.dueno = { rut: n.dueno && n.dueno.rut, nombre: n.dueno && n.dueno.nombre, estado: "eliminada", eliminadaEn: n.dueno && n.dueno.eliminadaEn };
    delete n.telefono; delete n.correo; delete n.clave; delete n.cuentasEquipo; delete n.transferencia; delete n.suscripcion;
    if (n.red) n.red.adherido = false;
    if (n.tienda) { n.tienda.activa = false; n.tienda.modo = "cerrada"; }
  }
  // (auditoría, punto 46) Desde la página de la base de datos: cerrar un negocio (queda como «Negocio cerrado») o archivar un
  // cliente. El borrado total se permite solo para datos sin movimientos.
  function cerrarNegocio(id) {
    var bd = leerBD(), n = bd.negocios[id];
    if (!n) return;
    if (!negocioConMovimientos(bd, n)) return eliminarNegocio(id);
    n.eliminadoEn = n.eliminadoEn || new Date().toISOString();
    cancelarAbiertosDeNegocio(bd, n, "El negocio cerró");
    cerrarNegocioDatos(n);
    guardarBD(bd);
  }
  function nombreNegocioHist(id) { var n = cache.negocios[id]; return n ? (n.nombre || id) + (n.cerrado || n.estado === "eliminado" ? " (negocio cerrado)" : "") : id + " (negocio cerrado)"; }

  // Confirma la clave del dueño (para eliminar o modificar datos sensibles desde el perfil)
  function verificarClaveNegocio(id, clave) {
    var n = cache.negocios[id];
    if (!n) return Promise.resolve(false);
    return huellaDe(clave, n.clave).then(function (h) { return h === n.clave.huella; }).catch(function () { return false; });
  }

  // (30-nov-2026, auditoría caso 5) Cuentas que aún tienen la copia cifrada antigua: al ingresar, se borra de la nube
  // y (caso 4) una clave con la huella antigua pasa a PBKDF2 con la clave que se acaba de comprobar.
  function completarCifrada(tipo, id, clave) {
    var bd = leerBD();
    var c = tipo === "negocio" ? bd.negocios[id] && bd.negocios[id].clave : bd.clientes[id] && bd.clientes[id].cuenta && bd.clientes[id].cuenta.clave;
    if (!c) return Promise.resolve();
    if (!claveAntigua(c) || !clave) {
      if ("cifrada" in c) { delete c.cifrada; try { guardarBD(bd); } catch (e) {} }
      return Promise.resolve();
    }
    return nuevaClave(clave).then(function (k) {
      var bd2 = leerBD();   // se relee por si cambió algo mientras se calculaba
      if (tipo === "negocio") {
        var rut = bd2.negocios[id] && bd2.negocios[id].dueno.rut;
        // Todos los negocios del mismo administrador comparten la clave
        negociosDelDueno(bd2, rut).forEach(function (n) { if (n.clave && n.clave.huella === c.huella) n.clave = copia(k); });
      } else if (bd2.clientes[id] && bd2.clientes[id].cuenta) bd2.clientes[id].cuenta.clave = k;
      guardarBD(bd2);
    }).catch(function () {});
  }

  // ===================== Credencial de ingreso (30-nov-2026, auditoría caso 2) =====================
  // Después de comprobar la clave, el servidor (netlify/functions/sesion.js) entrega un token firmado y este equipo entra
  // con él a Firebase Auth. Con eso las reglas de la nube (firestore.rules) saben qué cuenta escribe y solo ella puede
  // cambiar su clave, los datos de su dueño, sus trabajadores o su correo. Si el servidor no responde, el ingreso sigue
  // igual que antes (sin credencial) y se anota, para no volver a pedirla en cada visita.
  var CLAVE_SIN_CREDENCIAL = "credi_sin_credencial";
  function authLista() { return typeof firebase !== "undefined" && !!firebase.auth && !!firebase.apps && firebase.apps.length > 0; }
  function pedirCredencial(cuerpo, intentos) {
    if (!authLista()) return Promise.resolve(false);
    return fetch(urlFuncion("sesion"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (x.r.ok && x.j.token) return firebase.auth().signInWithCustomToken(x.j.token).then(function () {
          try { localStorage.removeItem(CLAVE_SIN_CREDENCIAL); } catch (e) {}
          return true;
        });
        // Recién registrado: la cuenta puede tardar un instante en llegar a la nube
        if (x.r.status === 403 && intentos > 0) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return pedirCredencial(cuerpo, intentos - 1); });
        throw new Error("sin credencial");
      })
      .catch(function () { try { localStorage.setItem(CLAVE_SIN_CREDENCIAL, String(Date.now())); } catch (e) {} return false; });
  }
  function soltarCredencial() { try { if (authLista() && firebase.auth().currentUser) firebase.auth().signOut().catch(function () {}); } catch (e) {} }
  // Al abrir el sitio con una sesión de antes (sin credencial, o de otra cuenta): si el servidor ya entrega credenciales,
  // se pide volver a ingresar una vez. Si el ingreso anterior no logró la credencial, no se insiste.
  function revisarCredencial() {
    if (!authLista() || !haySesion()) return;
    try { if (localStorage.getItem(CLAVE_SIN_CREDENCIAL)) return; } catch (e) {}
    var s = leerSesion(), auth = firebase.auth(), parar = auth.onAuthStateChanged(function (u) {
      parar();
      (u ? u.getIdTokenResult().then(function (t) { return t.claims; }) : Promise.resolve({})).then(function (c) {
        var ok = s.tipo === "cliente" ? c.cliente === s.id : (c.negocio === s.id || (c.negocios || []).indexOf(s.id) >= 0);
        if (ok) return;
        return fetch(urlFuncion("sesion"), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) {
          if (!j.servicio || !haySesion()) return;
          if (s.tipo === "cliente") cerrarSesionCliente(); else cerrarSesion();
          try { sessionStorage.setItem("credi_aviso_ingreso", "Por seguridad, vuelve a ingresar con tu clave (se actualizó la protección de tu cuenta)."); } catch (e) {}
          location.reload();
        });
      }).catch(function () {});
    });
  }

  // ---------- Sesión: queda abierta en este navegador hasta "Cerrar sesión" o 3 días sin entrar ----------
  // localStorage["credi_sesion_activa"] = { tipo: "negocio" | "cliente", id, ultimo }
  var CLAVE_SESION_ACTIVA = "credi_sesion_activa";
  var SESION_DIAS = 3, SESION_DIAS_MANTENER = 30;
  // (02-dic-2026, punto 8) La sesión se cierra al salir del navegador o de la app. Solo en el sitio web se puede marcar
  // «Mantener la sesión abierta en este dispositivo» al ingresar: entonces sigue la regla de antes (3 días sin entrar).
  // Sin esa marca, la sesión vive mientras la pestaña o la app sigan abiertas: lo anota sessionStorage, que el navegador
  // y la app borran al cerrarse. s.mantener: true (marcó la casilla), false (se cierra al salir) o sin dato (sesiones
  // abiertas antes de este cambio, que siguen como estaban hasta el próximo ingreso).
  // (03-dic-2026) En la app (APK) la sesión ya NO se cierra al salir: queda abierta hasta «Cerrar sesión» (o 3 días sin
  // entrar), como en las apps de los bancos. Al volver a la app se pide la huella, o se ofrece registrarla (ver «Al volver
  // a la app», más abajo, y js/saludo.js). Ahí sessionStorage["credi_sesion_viva"] significa «ya se comprobó en esta visita».
  var CLAVE_SESION_VIVA = "credi_sesion_viva", CLAVE_MANTENER = "credi_mantener_prox";
  function esApp() { return !!(window.CrediHuella || window.CrediApp || window.Capacitor); }
  // (03-dic-2026, pedido del dueño) La casilla está siempre en la portada, ANTES de ingresar, y este navegador recuerda lo
  // último que se eligió (credi_mantener_pref): marcada, la próxima visita entra directo al perfil; sin marcar, pide la clave.
  var CLAVE_MANTENER_PREF = "credi_mantener_pref";
  function ponerMantener(si) {
    try {
      if (si && !esApp()) sessionStorage.setItem(CLAVE_MANTENER, "1"); else sessionStorage.removeItem(CLAVE_MANTENER);
      if (!esApp()) localStorage.setItem(CLAVE_MANTENER_PREF, si ? "1" : "0");
    } catch (e) {}
  }
  function preferenciaMantener() { if (esApp()) return false; try { return localStorage.getItem(CLAVE_MANTENER_PREF) === "1"; } catch (e) { return false; } }
  function leerMantener() { if (esApp()) return true; try { return sessionStorage.getItem(CLAVE_MANTENER) === "1"; } catch (e) { return false; } }
  function sesionViva() { try { return sessionStorage.getItem(CLAVE_SESION_VIVA) === "1"; } catch (e) { return true; } }
  function leerSesion() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(CLAVE_SESION_ACTIVA) || "null"); } catch (e) {}
    if (!s || !s.id) return null;
    // (03-dic-2026) Con «mantener sesión» marcada en el sitio web, la sesión dura 30 días sin entrar (no 3)
    var dias = s.mantener === true && !esApp() ? SESION_DIAS_MANTENER : SESION_DIAS;
    if (Date.now() - (s.ultimo || 0) > dias * 86400000 || (s.mantener === false && !esApp() && !sesionViva())) {   // 3 días sin entrar, o se salió del navegador sin «mantener sesión»: se cierra sola
      try { localStorage.removeItem(CLAVE_SESION_ACTIVA); localStorage.removeItem(CLAVE_TRABAJADOR); } catch (e) {}
      return null;
    }
    return s;
  }
  function guardarSesion(tipo, id) {
    var antes = leerSesion(), nueva = !!id && (!antes || antes.id !== id || antes.tipo !== tipo);
    var s = { tipo: tipo, id: id, ultimo: Date.now() };
    if (nueva) s.mantener = leerMantener(); else if (antes && "mantener" in antes) s.mantener = antes.mantener;
    try {
      if (id) localStorage.setItem(CLAVE_SESION_ACTIVA, JSON.stringify(s));
      else localStorage.removeItem(CLAVE_SESION_ACTIVA);
      if (nueva) { sessionStorage.setItem(CLAVE_SESION_VIVA, "1"); sessionStorage.removeItem(CLAVE_MANTENER); }
    } catch (e) {}
    try { anotarSesionEquipo(antes, tipo, id); } catch (e) {}
    if (nueva) { try { anotarIngreso(tipo, id); } catch (e) {} if (window.Capacitor) pedirConfigApp(); }
  }
  // ===================== Sesiones por dispositivo (01-dic-2026, punto 14) =====================
  // Cada cuenta guarda sus sesiones: en qué dispositivo, cuándo empezó, la última actividad y su estado. Desde Seguridad se
  // ven y se puede cerrar la de otro dispositivo: ese dispositivo sale solo apenas lo nota. Las cuentas de trabajador usan la
  // sesión del negocio y no se anotan aquí. Se guardan las 30 más recientes.
  // cuenta.sesiones = [{ id, equipo, dispositivo, inicio, ultimo, estado: "abierta"|"cerrada"|"cerrada-remota", cerradaEn }]
  var CLAVE_SES_EQUIPO = "credi_ses_equipo";
  function equipoId() {
    try { var v = localStorage.getItem("credi_equipo"); if (!v) { v = "EQ" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); localStorage.setItem("credi_equipo", v); } return v; } catch (e) { return ""; }
  }
  function nombreEquipo() {
    var u = navigator.userAgent || "", so = /Android/i.test(u) ? "Android" : /iPhone|iPad|iPod/i.test(u) ? "iPhone o iPad" : /Windows/i.test(u) ? "Windows" : /Mac OS/i.test(u) ? "Mac" : /Linux/i.test(u) ? "Linux" : "Equipo";
    var nav = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "navegador";
    var app = window.CrediApp || window.CREDI_APP || /wv\)/.test(u) ? "app Logabilim" : nav;
    return so + " · " + app;
  }
  function docsDeSesion(bd, tipo, id) {
    if (tipo === "negocio") { var n = bd.negocios[id]; return n && n.dueno ? negociosDelDueno(bd, n.dueno.rut).map(function (x) { return x.dueno; }) : []; }
    var c = bd.clientes[id]; return c && c.cuenta ? [c.cuenta] : [];
  }
  function leerSesEquipo() { try { return JSON.parse(localStorage.getItem(CLAVE_SES_EQUIPO) || "null"); } catch (e) { return null; } }
  function anotarSesionEquipo(antes, tipo, id) {
    if (typeof leerTrabajador === "function" && leerTrabajador()) return;
    var reg = leerSesEquipo(), ahora = new Date().toISOString(), bd = null;
    // Cierre: la sesión anterior de este equipo queda «cerrada»
    if (antes && (!id || antes.id !== id) && reg && reg.cuenta === antes.tipo + ":" + antes.id) {
      bd = leerBD();
      docsDeSesion(bd, antes.tipo, antes.id).forEach(function (d) { (d.sesiones || []).forEach(function (x) { if (x.id === reg.ses && x.estado === "abierta") { x.estado = "cerrada"; x.cerradaEn = ahora; } }); });
      try { localStorage.removeItem(CLAVE_SES_EQUIPO); } catch (e) {} reg = null;
    }
    if (!id) { if (bd) guardarBD(bd); return; }
    var cuenta = tipo + ":" + id;
    // Misma sesión: solo se renueva la última actividad (cada 30 minutos, para no escribir en la nube en cada visita)
    if (reg && reg.cuenta === cuenta) {
      if (Date.now() - (reg.t || 0) < 30 * 60000) { if (bd) guardarBD(bd); return; }
      bd = bd || leerBD();
      docsDeSesion(bd, tipo, id).forEach(function (d) { (d.sesiones || []).forEach(function (x) { if (x.id === reg.ses && x.estado === "abierta") x.ultimo = ahora; }); });
      reg.t = Date.now();
    } else {
      bd = bd || leerBD();
      var nueva = { id: "SE" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(), equipo: equipoId(), dispositivo: nombreEquipo(), inicio: ahora, ultimo: ahora, estado: "abierta" };
      docsDeSesion(bd, tipo, id).forEach(function (d) {
        // Un mismo dispositivo no queda con dos sesiones abiertas: la anterior se da por cerrada
        (d.sesiones || []).forEach(function (x) { if (x.equipo && x.equipo === nueva.equipo && x.estado === "abierta") { x.estado = "cerrada"; x.cerradaEn = ahora; } });
        d.sesiones = (d.sesiones || []).concat([copia(nueva)]).slice(-30);
      });
      reg = { cuenta: cuenta, ses: nueva.id, t: Date.now() };
    }
    try { localStorage.setItem(CLAVE_SES_EQUIPO, JSON.stringify(reg)); } catch (e) {}
    guardarBD(bd);
  }
  // Las sesiones de la cuenta abierta (lo más reciente primero) y cuál es la de este equipo
  function sesionesDeMiCuenta() {
    var s = leerSesion(); if (!s) return [];
    var d = docsDeSesion(leerBD(), s.tipo, s.id)[0], reg = leerSesEquipo();
    return ((d && d.sesiones) || []).map(function (x) { return Object.assign(copia(x), { esta: !!(reg && reg.ses === x.id) }); })
      // (05-dic-2026, pedido del dueño) Primero las abiertas y después las cerradas; dentro de cada grupo, la más reciente arriba
      .sort(function (a, b) {
        var aa = a.estado === "abierta" ? 0 : 1, ab = b.estado === "abierta" ? 0 : 1;
        return aa - ab || String(b.ultimo || b.inicio).localeCompare(String(a.ultimo || a.inicio));
      });
  }
  // Cierra una sesión abierta de OTRO dispositivo (la de este equipo se cierra con «Cerrar sesión»)
  function cerrarSesionRemota(sesId) {
    var s = leerSesion(); if (!s) throw new Error("Inicia sesión primero.");
    var bd = leerBD(), hubo = false, ahora = new Date().toISOString();
    docsDeSesion(bd, s.tipo, s.id).forEach(function (d) { (d.sesiones || []).forEach(function (x) { if (x.id === sesId && x.estado === "abierta") { x.estado = "cerrada-remota"; x.cerradaEn = ahora; hubo = true; } }); });
    if (!hubo) throw new Error("Esa sesión ya estaba cerrada.");
    guardarBD(bd);
  }
  // ¿Cerraron la sesión de este equipo desde otro dispositivo? Entonces este equipo sale
  function sesionCerradaRemota() {
    var s = leerSesion(), reg = leerSesEquipo(); if (!s || !reg || reg.cuenta !== s.tipo + ":" + s.id) return false;
    var d = docsDeSesion(leerBD(), s.tipo, s.id)[0], x = d && (d.sesiones || []).filter(function (y) { return y.id === reg.ses; })[0];
    return !!(x && x.estado === "cerrada-remota");
  }
  // Cada visita renueva el plazo de 3 días
  function renovarSesion() {
    var s = leerSesion();
    if (s) guardarSesion(s.tipo, s.id);
  }
  function idSesion(tipo) { var s = leerSesion(); return s && s.tipo === tipo ? s.id : null; }
  // Rol de la sesión abierta ("negocio" o "cliente"); sin sesión, "negocio"
  function rolSesion() { var s = leerSesion(); return s ? s.tipo : "negocio"; }
  function haySesion() { return !!(sesionActual() || sesionCliente()); }

  // (abrir la sesión como administrador borra la marca de trabajador; la sesión de trabajador la abre iniciarSesionTrabajador)
  function abrirSesion(id) { ponerTrabajador(null, null); guardarSesion("negocio", id); }
  function cerrarSesion() { if (idSesion("negocio")) guardarSesion(null, null); ponerTrabajador(null, null); soltarCredencial(); }
  // Negocio con la sesión abierta (o null)
  function sesionActual() {
    var id = idSesion("negocio"), n = id ? cache.negocios[id] : null;
    if (!n || n.estado === "eliminado" || (n.dueno && n.dueno.estado === "eliminada")) return null;
    return publicoPerezoso(n);
  }

  // ===================== Clientes =====================
  // Un cliente existe una sola vez (por su RUT) y puede estar en varios negocios.
  // bd.clientes[C123456] = { id, nombre, apellido, rut, nacimiento, correo, telefono, creadoEn,
  //   negocios: [RNEG…], fichas: { RNEG…: { monto, credito, fecha, creadoEn, actualizadoEn, eliminadoEn } },
  //   cuenta: null | { clave: { sal, huella }, activadaEn } }

  function normTexto(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function pesosTxt(n) { return "$" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function normTel(t) { return String(t || "").replace(/\D/g, "").slice(-8); }

  // Datos del cliente sin la clave
  function publicoCliente(c) {
    if (!c) return null;
    var x = JSON.parse(JSON.stringify(c));
    x.cuenta = c.cuenta ? { activadaEn: c.cuenta.activadaEn, estado: c.cuenta.estado || "activa", eliminadaEn: c.cuenta.eliminadaEn, modificadoEn: c.cuenta.modificadoEn } : null;
    return x;
  }
  function buscarPorRut(bd, rut) {
    var r = limpiarRut(rut);
    var id = Object.keys(bd.clientes).filter(function (k) { return limpiarRut(bd.clientes[k].rut) === r; })[0];
    return id ? bd.clientes[id] : null;
  }

  // ID único del cliente: 7 números (06-dic-2026; antes «C» + 6 números)
  function nuevoIdCliente() {
    var bd = leerBD(), id, n = 0;
    do {
      var a = new Uint32Array(1);
      crypto.getRandomValues(a);
      id = String(1000000 + (a[0] % 9000000));
      if (++n > 5000) throw new Error("No quedan IDs de cliente disponibles.");
    } while (bd.clientes[id] || bd.negocios[id]);   // el ID de cliente no se repite con el de ningún negocio
    return id;
  }
  function clientePorRut(rut) { return publicoCliente(buscarPorRut(leerBD(), rut)); }

  // El negocio registra a un cliente (o vincula a uno que ya existe en otro negocio, con el mismo ID)
  function guardarClienteDeNegocio(negocioId, d) {
    var bd = leerBD();
    if (!bd.negocios[negocioId]) throw new Error("El negocio no existe.");
    if (!rutValido(d.rut)) throw new Error("El RUT del cliente no es válido.");
    var c = buscarPorRut(bd, d.rut);
    if (c && c.fichas[negocioId]) throw new Error("Este cliente ya está registrado en tu negocio.");
    if (!c) { var malRut = problemaRut(d.rut, "persona"); if (malRut) throw new Error(malRut); }
    if (!c) {
      var id = /^[1-9]\d{6}$/.test(d.id || "") && !bd.clientes[d.id] && !bd.negocios[d.id] ? d.id : nuevoIdCliente();
      c = { id: id, creadoEn: new Date().toISOString(), negocios: [], fichas: {}, cuenta: null };
    }
    // (auditoría, punto 42) Cada persona es dueña de sus datos: un cliente existe una sola vez (por su RUT) y un segundo
    // negocio que lo registra NO cambia su nombre, correo ni teléfono. Solo completa su ficha (cupo, contrato, día de pago).
    // Si el negocio ve un error en los datos, le envía al cliente una solicitud de corrección.
    var yaExistia = !!c.creadoEn && (c.negocios || []).length > 0;
    if (!yaExistia) {
      c.nombre = String(d.nombre).trim();
      c.apellido = String(d.apellido).trim();
      if (d.nacimiento) c.nacimiento = d.nacimiento;
      c.correo = String(d.correo || "").trim().toLowerCase();
      c.telefono = String(d.telefono || "").trim();
    }
    c.rut = formatearRut(d.rut);
    c.negocios.push(negocioId);
    // Dos tipos de cliente: con contrato (firma en dos pasos: 1. RUT digitado y 2. firma dibujada) o sin contrato
    // (para quien prefiere no firmar documentos: se le anotan los fiados igual y el negocio puede asignarle cupo después)
    if (d.sinContrato) {
      // (19-nov-2026) fiadoLite: el cliente nació de una venta con Fiado Lite en la caja (sin acuerdo previo)
      c.fichas[negocioId] = { monto: Number(d.monto) || 0, montoContrato: Number(d.monto) || 0, credito: d.credito || "no", fecha: d.fecha || "", creadoEn: new Date().toISOString(), sinContrato: true, fiadoLite: !!d.fiadoLite };
    } else {
      var fi = d.firma || {};
      if (limpiarRut(fi.rut) !== limpiarRut(d.rut)) throw new Error("El RUT de la firma no coincide con el RUT del cliente.");
      if (!/^data:image\/(png|jpeg);base64,/.test(fi.imagen || "")) throw new Error("Falta la firma digital del cliente.");
      if (fi.imagen.length > 120000) throw new Error("La firma es demasiado grande. Bórrala y vuelve a firmar.");
      c.fichas[negocioId] = { monto: Number(d.monto) || 0, montoContrato: Number(d.monto) || 0, credito: d.credito || "no", fecha: d.fecha || "", creadoEn: new Date().toISOString(),
        firmaContrato: { modo: "rut+firma", rut: formatearRut(fi.rut), imagen: fi.imagen, fecha: new Date().toISOString(), dispositivo: String(fi.dispositivo || "").slice(0, 160) } };
    }
    // Copia del texto exacto del contrato que firmó (para descargarlo después en PDF)
    var ct = d.contrato;
    if (ct && ct.clausulas && ct.clausulas.length) {
      var s = function (v, m) { return String(v || "").slice(0, m); };
      c.fichas[negocioId].contrato = { titulo: s(ct.titulo, 120), lugarFecha: s(ct.lugarFecha, 120), intro: s(ct.intro, 1500),
        // Firestore no admite listas dentro de listas: cada cláusula se guarda como objeto { titulo, texto }
        clausulas: ct.clausulas.slice(0, 20).map(function (x) {
          return Array.isArray(x) ? { titulo: s(x[0], 120), texto: s(x[1], 2000) } : { titulo: s(x && x.titulo, 120), texto: s(x && x.texto, 2000) };
        }) };
    }
    // Vecino que lo recomendó (Puntos Logabilim): debe ser cliente del mismo negocio
    if (d.referidoPor) { var rf = String(d.referidoPor).trim().toUpperCase(); if (bd.clientes[rf] && bd.clientes[rf].fichas && bd.clientes[rf].fichas[negocioId] && rf !== c.id) c.fichas[negocioId].referidoPor = rf; }
    // Cuándo recibe su plata (opcional): sus compras fiadas vencerán ese día
    if (d.diaPago && TIPOS_PAGO[d.diaPago.tipo]) {
      var dp0 = { tipo: d.diaPago.tipo, desde: new Date().toISOString(), por: "negocio" };
      if (d.diaPago.tipo === "pension" || d.diaPago.tipo === "dia-fijo") dp0.dia = Math.min(31, Math.max(1, Math.round(Number(d.diaPago.dia) || 1)));
      if (d.diaPago.tipo === "semanal") dp0.diaSemana = Math.min(6, Math.max(0, Math.round(Number(d.diaPago.diaSemana) || 5)));
      c.fichas[negocioId].diaPago = dp0;
    }
    bd.clientes[c.id] = c;
    // (auditoría, punto 48) El cliente también se entera: qué negocio lo registró, con qué cupo, qué tipo de fiado y su contrato
    var fN = c.fichas[negocioId], nN = bd.negocios[negocioId];
    agregarAviso(c, { tipo: "negocio", ref: { tipo: fN.sinContrato ? "negocio" : "contrato", id: negocioId, negocioId: negocioId },
      texto: (nN.nombre || negocioId) + " te registró como cliente" + (fN.monto ? ", con un cupo de " + pesosTxt0(fN.monto) : ", sin cupo por ahora") + ". " +
        (fN.sinContrato ? "Tipo de fiado: Fiado Lite (sin contrato): si te fían, cada compra se firma en el momento." : "Tipo de fiado: con acuerdo (Crédito F). Tu contrato firmado está en «Documentos».") +
        (yaExistia ? " Tus datos personales son los mismos en todos tus negocios: solo tú puedes cambiarlos desde tu cuenta." : "") });
    var cupo = "$" + String(c.fichas[negocioId].monto).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    agregarAviso(bd.negocios[negocioId], {
      tipo: "cliente-agregado", clienteId: c.id,
      texto: "Registraste a " + c.nombre + " " + c.apellido + " (" + c.id + ") como cliente" +
        (c.fichas[negocioId].monto ? ", con un cupo de " + cupo : ", sin cupo inicial") +
        (c.cuenta ? ". Ya tiene cuenta en Logabilim y verá tu negocio en su perfil." : ". Para crear su cuenta debe usar el RUT de tu negocio " + (bd.negocios[negocioId].rutNegocio || "") + ".")
    });
    guardarBD(bd);
    return publicoCliente(c);
  }

  // Cambios hechos por el negocio: datos personales y/o su ficha (cupo, actualizado, eliminado)
  function actualizarClienteDeNegocio(negocioId, id, cambios) {
    var bd = leerBD(), c = bd.clientes[id];
    if (!c || !c.fichas[negocioId]) return;
    // (auditoría, punto 42) Si el cliente tiene cuenta propia o está en otros negocios, sus datos personales solo los cambia él;
    // el negocio puede enviarle una solicitud de corrección (solicitarCorreccion). Si nadie más lo tiene y no tiene cuenta, el
    // negocio que lo registró todavía puede corregir lo que digitó.
    var propio = !c.cuenta && (c.negocios || []).filter(function (x) { return c.fichas[x] && !c.fichas[x].eliminadoEn; }).length <= 1;
    if (propio) ["nombre", "apellido", "correo", "telefono"].forEach(function (k) {
      if (cambios[k] != null) c[k] = k === "correo" ? String(cambios[k]).trim().toLowerCase() : String(cambios[k]).trim();
    });
    var f = c.fichas[negocioId];
    // El cupo ya no se cambia aquí: solo sube con aumentos firmados por el cliente y el negocio (solicitarAumento)
    delete cambios.monto;
    // Inactivar / reactivar: el cliente recibe un aviso
    if (cambios.inactivo != null && !!cambios.inactivo !== !!f.inactivo && bd.negocios[negocioId]) {
      agregarAviso(c, { tipo: "estado", texto: cambios.inactivo
        ? bd.negocios[negocioId].nombre + " dejó tu cuenta como inactiva: no puedes comprar con Crédito F (fiado), pero sí con otros medios de pago."
        : bd.negocios[negocioId].nombre + " reactivó tu cuenta: ya puedes volver a comprar con Crédito F (fiado)." });
    }
    if (cambios.inactivo != null) f.inactivo = !!cambios.inactivo;
    // (auditoría, punto 20) Archivar al cliente (antes «eliminar»): no se puede mientras tenga deuda u otros pendientes
    if (cambios.eliminadoEn && !f.eliminadoEn) {
      var pend = pendientesCliente(bd, c, negocioId);
      if (pend.length) throw new Error("No se puede archivar a " + c.nombre + " mientras tenga " + pend.join(" · ").replace(/ en [^·]+/g, "") + ".");
      f.archivado = { fecha: cambios.eliminadoEn, por: "negocio" };
      var nA = bd.negocios[negocioId];
      Object.keys((nA && nA.colectivas) || {}).forEach(function (k) {
        var col = nA.colectivas[k];
        if (col.cerrada || !(col.miembros || []).some(function (m) { return m.clienteId === c.id; })) return;
        var sale = col.miembros.filter(function (m) { return m.clienteId === c.id; })[0];
        col.miembros = col.miembros.filter(function (m) { return m.clienteId !== c.id; });
        col.exMiembros = (col.exMiembros || []).concat([Object.assign({}, sale, { salioEn: cambios.eliminadoEn })]).slice(-50);
        col.miembros.forEach(function (m) { var o = bd.clientes[m.clienteId]; if (o && o.cuenta) agregarAviso(o, { tipo: "colectiva", ref: { tipo: "colectiva", id: col.id, negocioId: negocioId }, texto: sale.nombre + " ya no es integrante de la cuenta colectiva «" + col.nombre + "». Sus compras y pagos anteriores siguen en el historial." }); });
      });
      // (28-nov-2026) Un cliente archivado no deja nada vivo en el negocio: sus reservas vigentes de la agenda se cancelan
      // (con aviso) y sus compras en vivo abiertas se cierran. Las reservas atendidas y su historial no se tocan.
      var canceladas = 0;
      ((nA && nA.reservas) || []).forEach(function (r) {
        if (r.clienteId !== c.id || !reservaActiva(r)) return;
        r.estado = "cancelada"; r.cambiadoEn = new Date().toISOString(); r.motivo = "El cliente fue archivado por el negocio";
        canceladas++;
      });
      if (canceladas && c.cuenta) agregarAviso(c, { tipo: "reserva", texto: (nA ? nA.nombre : "El negocio") + " archivó tu ficha de cliente: " + (canceladas === 1 ? "tu reserva quedó cancelada." : "tus " + canceladas + " reservas quedaron canceladas.") });
      Object.keys(bd.ventas_activas || {}).forEach(function (k) {
        var va = bd.ventas_activas[k];
        if (va && va.negocioId === negocioId && va.clienteId === c.id && va.estado !== "cerrada" && va.estado !== "cancelada") { va.estado = "cancelada"; va.cerradaEn = new Date().toISOString(); }
      });
    }
    if (cambios.eliminadoEn === null) delete f.archivado;
    ["monto", "actualizadoEn", "eliminadoEn"].forEach(function (k) {
      if (cambios[k] === null) delete f[k];
      else if (cambios[k] !== undefined) f[k] = cambios[k];
    });
    guardarBD(bd);
  }

  // (auditoría, punto 42) El negocio detecta un error en los datos del cliente: le envía una solicitud de corrección. El cliente
  // la ve como aviso y en «Mi cuenta», y decide si cambia sus datos (todos sus negocios ven el cambio).
  function datosEditablesPorNegocio(negocioId, clienteId) {
    var c = cache.clientes[clienteId];
    return !!c && !c.cuenta && (c.negocios || []).filter(function (x) { return c.fichas[x] && !c.fichas[x].eliminadoEn; }).length <= 1;
  }
  function solicitarCorreccion(negocioId, clienteId, propuesta, nota) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId];
    if (!c || !n || !c.fichas[negocioId]) throw new Error("El cliente no pertenece a este negocio.");
    var p = {};
    ["nombre", "apellido", "correo", "telefono"].forEach(function (k) { if (propuesta && propuesta[k] != null && String(propuesta[k]).trim() !== String(c[k] || "")) p[k] = String(propuesta[k]).trim().slice(0, 80); });
    if (!Object.keys(p).length && !String(nota || "").trim()) throw new Error("Indica qué dato está mal.");
    var s = { id: "CO" + Date.now().toString(36).toUpperCase(), negocioId: negocioId, negocio: n.nombre, propuesta: p, nota: String(nota || "").trim().slice(0, 200), fecha: new Date().toISOString(), estado: "pendiente" };
    c.correcciones = (c.correcciones || []).concat([s]).slice(-20);
    var det = Object.keys(p).map(function (k) { return k + ": «" + p[k] + "»"; }).join(", ");
    agregarAviso(c, { tipo: "correccion", ref: { tipo: "correccion", id: s.id, negocioId: negocioId }, texto: n.nombre + " cree que uno de tus datos está mal" + (det ? " (" + det + ")" : "") + (s.nota ? ": «" + s.nota + "»" : "") + ". Solo tú puedes cambiarlos: revísalos en «Mi cuenta»." });
    guardarBD(bd);
    return copia(s);
  }
  function responderCorreccion(clienteId, correccionId, acepta) {
    var bd = leerBD(), c = bd.clientes[clienteId], s = c && (c.correcciones || []).filter(function (x) { return x.id === correccionId; })[0];
    if (!s || s.estado !== "pendiente") throw new Error("La solicitud ya no está pendiente.");
    if (idSesion("cliente") !== clienteId) throw new Error("Solo el cliente responde la solicitud.");
    s.estado = acepta ? "aceptada" : "rechazada"; s.respondidaEn = new Date().toISOString();
    if (acepta) Object.keys(s.propuesta || {}).forEach(function (k) { c[k] = k === "correo" ? s.propuesta[k].toLowerCase() : s.propuesta[k]; });
    var n = bd.negocios[s.negocioId];
    if (n) agregarAviso(n, { tipo: "cliente", clienteId: c.id, texto: [c.nombre, c.apellido].join(" ").trim() + " " + (acepta ? "aceptó" : "no aceptó") + " la corrección de sus datos que le enviaste." });
    guardarBD(bd);
    return copia(s);
  }

  // Borra al cliente de un negocio (si no queda en ningún negocio y no tiene cuenta, se borra del todo)
  function quitarClienteDeNegocio(negocioId, id) {
    var bd = leerBD(), c = bd.clientes[id];
    if (!c || !c.fichas[negocioId]) return;
    // (auditoría, punto 20) Si la ficha tiene movimientos (compras, abonos, firmas), no se borra: queda archivada y sus
    // ventas siguen en todos los informes. Solo una ficha sin ningún movimiento se puede quitar del todo.
    var f = c.fichas[negocioId], m = f.movs || {};
    if ((m.compras || []).length || (m.pagos || []).length || f.firmaContrato || (f.aumentos || []).length) {
      if (!f.archivado) { f.archivado = { fecha: new Date().toISOString(), por: "negocio" }; f.eliminadoEn = f.eliminadoEn || f.archivado.fecha; guardarBD(bd); }
      return;
    }
    delete c.fichas[negocioId];
    c.negocios = c.negocios.filter(function (n) { return n !== negocioId; });
    if (!c.negocios.length && !c.cuenta) delete bd.clientes[id];
    guardarBD(bd);
  }

  // Clientes de un negocio, con los datos de su ficha en ese negocio
  // (30-nov-2026) ELIMINAR UN CLIENTE de la base del negocio (a pedido del dueño), solo si no tiene deuda ni pendientes.
  // Sin movimientos: su ficha se borra del todo. Con compras o abonos pasados: deja de aparecer en Clientes para siempre
  // (no se puede restaurar), pero esas ventas siguen en el historial, los informes y el Libro diario: son hechos contables.
  function eliminarClienteDeNegocio(negocioId, id) {
    var bd = leerBD(), c = bd.clientes[id];
    if (!c || !c.fichas[negocioId]) throw new Error("El cliente no está en tu negocio.");
    duenoDe(bd, negocioId);
    var pend = pendientesCliente(bd, c, negocioId);
    if (pend.length) throw new Error("No se puede eliminar a " + c.nombre + " mientras tenga " + pend.join(" · ").replace(/ en [^·]+/g, "") + ".");
    var f = c.fichas[negocioId], m = f.movs || {}, n = bd.negocios[negocioId];
    if (c.cuenta) agregarAviso(c, { tipo: "negocio", texto: ((n && n.nombre) || negocioId) + " te quitó de su lista de clientes. Tus compras y pagos anteriores siguen en tu historial." });
    if ((m.compras || []).length || (m.pagos || []).length || f.firmaContrato || (f.aumentos || []).length) {
      var ahora = new Date().toISOString();
      f.archivado = { fecha: ahora, por: "negocio", definitivo: true };
      f.eliminadoEn = f.eliminadoEn || ahora; f.eliminadoDef = ahora;
    } else {
      delete c.fichas[negocioId];
      c.negocios = c.negocios.filter(function (x) { return x !== negocioId; });
      if (!c.negocios.length && !c.cuenta) delete bd.clientes[id];
    }
    guardarBD(bd);
    return true;
  }
  function clientesDeNegocio(negocioId) {
    var bd = leerBD();
    return Object.keys(bd.clientes).map(function (k) { return bd.clientes[k]; })
      .filter(function (c) { return c.fichas[negocioId]; })
      .map(function (c) {
        var f = c.fichas[negocioId];
        return { id: c.id, nombre: c.nombre, apellido: c.apellido, rut: c.rut, nacimiento: c.nacimiento, correo: c.correo,
          telefono: c.telefono, monto: cupoDeFicha(f, bd.negocios[negocioId]), credito: f.credito, fecha: f.fecha, creadoEn: f.creadoEn,
          actualizadoEn: f.actualizadoEn, eliminadoEn: f.eliminadoEn, inactivo: !!f.inactivo, cuentaActiva: !!c.cuenta, movs: f.movs || null, saldoFavor: f.saldoFavor ? f.saldoFavor.saldo || 0 : 0, historialCupo: f.historialCupo || [], archivado: f.archivado || null,
          montoContrato: baseContrato(f), aumentos: f.aumentos || [], firmaContrato: f.firmaContrato || null, sinContrato: !!f.sinContrato,
          diaPago: f.diaPago || null, acuerdos: f.acuerdos || [], familia: f.familia || null, canasta: f.canasta || null, cupoGanado: f.cupoGanado || null };
      })
      .sort(function (a, b) { return String(a.creadoEn).localeCompare(String(b.creadoEn)); });
  }

  // ---------- Notificaciones del negocio ----------
  // negocio.avisos = [{ id, tipo, texto, clienteId, fecha, leido }]
  function agregarAviso(negocio, aviso) {
    if (!negocio.avisos) negocio.avisos = [];
    aviso.id = "A" + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    aviso.fecha = new Date().toISOString();
    aviso.leido = false;
    negocio.avisos.push(aviso);
    // (20-nov-2026) Los avisos crecían sin fin: se guardan los 400 más recientes
    if (negocio.avisos.length > 400) negocio.avisos = negocio.avisos.slice(-400);
  }
  // Avisos de un negocio, del más reciente al más antiguo
  // (05-dic-2026, rendimiento) Las lecturas que se repiten cada pocos segundos copian solo lo que devuelven
  function avisosDeNegocio(negocioId) {
    var n = cache.negocios[negocioId];
    return n && n.avisos ? copia(n.avisos).reverse() : [];
  }
  function marcarAvisosLeidos(negocioId) {
    var bd = leerBD(), n = bd.negocios[negocioId];
    if (!n || !n.avisos || !n.avisos.some(function (a) { return !a.leido; })) return;
    n.avisos.forEach(function (a) { a.leido = true; });
    guardarBD(bd);
  }

  // ¿Este RUT fue registrado como cliente por algún negocio? (sin revelar ningún otro dato)
  function esClienteRegistrado(rut) {
    if (!rutValido(rut)) return false;
    var c = buscarPorRut(cache, rut);
    return !!c && c.negocios.some(function (n) { return c.fichas[n] && !c.fichas[n].eliminadoEn; });
  }

  // Nombre del negocio de un ID (para que el cliente confirme que es su negocio)
  function nombreNegocio(id) {
    var n = leerBD().negocios[String(id || "").trim().toUpperCase()];
    return n ? n.nombre : "";
  }

  // (06-dic-2026) Los negocios se relacionan con sus clientes por el RUT del negocio (ya no por un ID). Devuelve la clave
  // interna del negocio (no se muestra a nadie) o "" si no hay un negocio vigente con ese RUT.
  function negocioPorRut(bd, rutNegocio) {
    if (!rutValido(rutNegocio)) return "";
    var r = limpiarRut(rutNegocio);
    return Object.keys(bd.negocios).filter(function (k) { var n = bd.negocios[k]; return n.estado !== "eliminado" && limpiarRut(n.rutNegocio) === r; })[0] || "";
  }
  function nombreNegocioPorRut(rutNegocio) {
    var bd = leerBD(), k = negocioPorRut(bd, rutNegocio);
    return k ? bd.negocios[k].nombre : "";
  }
  // Datos para autocompletar el registro del cliente. Solo responde si el RUT es cliente de ESE negocio.
  function datosParaRegistro(rutNegocio, rut) {
    var bd = leerBD(), id = negocioPorRut(bd, rutNegocio);
    if (!id || !rutValido(rut)) return null;
    var c = buscarPorRut(bd, rut);
    if (!c || !c.fichas[id] || c.fichas[id].eliminadoEn) return null;
    if (c.cuenta) return { yaTieneCuenta: true };
    return { nombre: c.nombre + " " + c.apellido, correo: c.correo, telefono: c.telefono };
  }

  // Registro del cliente en el sitio: sus datos deben coincidir con los que registró el negocio
  function registrarCliente(d) {
    var bd = leerBD();
    var negocioId = negocioPorRut(bd, d.negocioRut);
    var NO = new Error("Tus datos no coinciden con los que registró ese negocio. " +
      "Revisa tu nombre, RUT, correo y teléfono, o pídele al negocio que los confirme.");
    if (!negocioId) return Promise.reject(new Error("No existe un negocio con el RUT " + String(d.negocioRut || "") + ". Pídele su RUT a tu negocio."));
    if (!rutValido(d.rut)) return Promise.reject(new Error("Tu RUT no es válido. Revisa el dígito verificador."));
    var yaCuenta = cuentaDeRut(d.rut, bd, "cliente");
    if (yaCuenta) return Promise.reject(errorCuentaExiste(yaCuenta));
    var c = buscarPorRut(bd, d.rut);
    if (problemaClave(d.clave)) return Promise.reject(new Error(problemaClave(d.clave)));
    // (30-nov-2026) Dos caminos que terminan en lo mismo:
    //  · El negocio ya lo registró: sus datos deben coincidir con los que anotó el negocio (como siempre).
    //  · AUTORREGISTRO: el cliente se registra solo, con el RUT del negocio (requisito). Queda como cliente de ese negocio,
    //    sin cupo ni contrato (fiado solo si el negocio se lo asigna después) y el negocio lo ve en su lista de Clientes.
    var autoRegistro = !c || !c.fichas[negocioId] || c.fichas[negocioId].eliminadoEn;
    if (!autoRegistro) {
      if (normTexto(d.nombre) !== normTexto(c.nombre + " " + c.apellido) ||
          normTexto(d.correo) !== normTexto(c.correo) ||
          normTel(d.telefono) !== normTel(c.telefono)) return Promise.reject(NO);
    } else {
      var partes = String(d.nombre || "").trim().replace(/\s+/g, " ").split(" ");
      if (partes.length < 2) return Promise.reject(new Error("Escribe tu nombre y tu apellido."));
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.correo || "").trim())) return Promise.reject(new Error("Escribe un correo válido."));
      if (normTel(d.telefono).length < 8) return Promise.reject(new Error("Escribe un teléfono válido."));
      if (!c) {
        var malRutC = problemaRut(d.rut, "persona"); if (malRutC) return Promise.reject(new Error(malRutC));
        c = { id: nuevoIdCliente(), creadoEn: new Date().toISOString(), negocios: [], fichas: {}, cuenta: null,
          nombre: partes.length > 2 ? partes.slice(0, -2).join(" ") : partes[0], apellido: partes.length > 2 ? partes.slice(-2).join(" ") : partes[1],
          correo: String(d.correo).trim().toLowerCase(), telefono: String(d.telefono).trim(), rut: formatearRut(d.rut) };
        bd.clientes[c.id] = c;
      }
      if (c.negocios.indexOf(negocioId) < 0) c.negocios.push(negocioId);
      c.fichas[negocioId] = { monto: 0, montoContrato: 0, credito: "no", fecha: "", creadoEn: new Date().toISOString(), sinContrato: true, autoRegistro: true };
    }
    if (c.cuenta) return Promise.reject(new Error("Ya tienes una cuenta. Ingresa con tu RUT y tu clave."));
    var sal = nuevaSal();
    return nuevaClave(d.clave).then(function (r) {
      c.cuenta = { clave: r, activadaEn: new Date().toISOString() };
      if (d.region) c.region = String(d.region).trim();
      if (d.comuna) c.comuna = String(d.comuna).trim();
      agregarAviso(bd.negocios[negocioId], {
        tipo: "cliente-registrado", clienteId: c.id,
        texto: autoRegistro
          ? c.nombre + " " + c.apellido + " (" + c.id + ") se registró como cliente de tu negocio con el RUT de tu negocio. Ya aparece en Clientes, sin cupo: asígnale uno si quieres venderle con pago diferido."
          : c.nombre + " " + c.apellido + " (" + c.id + ") creó su cuenta en Logabilim con el RUT de tu negocio."
      });
      guardarBD(bd);
      pedirCredencial({ tipo: "cliente", id: c.id, clave: d.clave }, 3);
      return publicoCliente(c);
    });
  }

  // Ingreso del cliente (04-dic-2026; 06-dic-2026: clave de 5 a 8 números): su RUT y su clave.
  // opc.claveNueva: ver renovarClaveAlEntrar.
  function iniciarSesionCliente(usuario, clave, opc) {
    var MAL = new Error("El RUT o la clave no coinciden con ninguna cuenta de cliente.");
    var bd = leerBD(), u = String(usuario || "").trim();
    if (!rutValido(u)) return Promise.reject(new Error("Ingresa con tu RUT y su dígito verificador (por ejemplo 12.345.678-5)."));
    var c = buscarPorRut(bd, u);
    if (!c || !c.cuenta) return buscarBaja(u).then(function (b) { if (b) throw errorEliminada(b.fecha); throw MAL; });
    if (c.cuenta.estado === "eliminada") return Promise.reject(errorEliminada(c.cuenta.eliminadaEn));
    return huellaDe(clave, c.cuenta.clave).then(function (h) {
      if (h !== c.cuenta.clave.huella) throw MAL;
      if (problemaClave(clave) && !(opc && opc.claveNueva)) throw errorClaveAntigua();
      return pedirCredencial({ tipo: "cliente", id: c.id, clave: clave }).then(function () {
        return renovarClaveAlEntrar("cliente", c, clave, opc);
      }).then(function (final) {
        abrirSesionCliente(c.id);
        return completarCifrada("cliente", c.id, final);
      }).then(function () { return publicoCliente(c); });
    });
  }
  function abrirSesionCliente(id) { guardarSesion("cliente", id); }

  // ===================== Ingreso con Google (14-nov-2026) =====================
  // Google confirma quién es la persona (Firebase Authentication). Su identificador de Google (uid) queda vinculado a la
  // cuenta de Logabilim: negocio.dueno.google (en todos los negocios del dueño) o cliente.cuenta.google = { uid, correo, vinculadoEn }.
  // Para vincular hay que haber entrado antes con la clave (Configuración › Seguridad) o venir de registrarse con Google.
  // En el sitio se usa la ventana de Google; dentro de la app Android, la pieza nativa (@capacitor-firebase/authentication),
  // porque Google no permite su ventana dentro de una app.
  var CLAVE_GOOGLE_PEND = "credi_google_pendiente";
  function googleDisponible() {
    return typeof firebase !== "undefined" && !!firebase.auth && !!firebase.apps && firebase.apps.length > 0;
  }
  function pluginGoogleNativo() {
    var C = window.Capacitor;
    return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.FirebaseAuthentication ? C.Plugins.FirebaseAuthentication : null;
  }
  // Pide a Google que la persona elija su cuenta y devuelve { uid, correo, nombre }
  function identidadGoogle() {
    if (!googleDisponible()) return Promise.reject(new Error("El ingreso con Google no está disponible en este momento (sin conexión o en modo de prueba)."));
    // (30-nov-2026, auditoría caso 2) Google se consulta en una instancia aparte de Firebase («google»): así elegir la
    // cuenta de Google no cierra la credencial de ingreso de este equipo (por ejemplo al vincular Google estando dentro).
    var appG = firebase.apps.filter(function (a) { return a.name === "google"; })[0] || firebase.initializeApp(firebase.app().options, "google");
    var auth = appG.auth(), nativo = pluginGoogleNativo();
    var paso = nativo
      ? nativo.signInWithGoogle().then(function (r) {
          var tk = r && r.credential && r.credential.idToken;
          if (!tk) throw new Error("Google no entregó los datos de tu cuenta.");
          return auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(tk));
        })
      : (function () { var p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return auth.signInWithPopup(p); })();
    return paso.then(function (r) {
      var u = r && r.user;
      if (!u) throw new Error("No se pudo confirmar tu cuenta de Google.");
      var id = { uid: u.uid, correo: u.email || "", nombre: u.displayName || "" };
      // Token de Google para que el servidor confirme quién es y entregue la credencial de ingreso (netlify/functions/sesion.js)
      return u.getIdToken().then(function (t) { id.idToken = t; }, function () {}).then(function () { return auth.signOut(); }).catch(function () {}).then(function () { if (nativo && nativo.signOut) nativo.signOut().catch(function () {}); return id; });
    }, function (e) {
      var c = e && (e.code || "");
      if (/popup-closed|cancelled|canceled|12501/i.test(c + " " + (e.message || ""))) throw new Error("Cancelaste el ingreso con Google.");
      if (/popup-blocked/.test(c)) throw new Error("El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.");
      if (/unauthorized-domain/.test(c)) throw new Error("Este sitio aún no está autorizado para ingresar con Google (falta configurarlo en Firebase).");
      if (/operation-not-allowed/.test(c)) throw new Error("El ingreso con Google aún no está activado en Firebase.");
      throw new Error("No se pudo ingresar con Google" + (c ? " (" + c + ")" : "") + ".");
    });
  }
  function negociosConGoogle(bd, uid) { return Object.keys(bd.negocios).map(function (k) { return bd.negocios[k]; }).filter(function (n) { return n.dueno && n.dueno.google && n.dueno.google.uid === uid && n.estado !== "eliminado"; }); }
  function clienteConGoogle(bd, uid) { return Object.keys(bd.clientes).map(function (k) { return bd.clientes[k]; }).filter(function (c) { return c.cuenta && c.cuenta.google && c.cuenta.google.uid === uid && c.cuenta.estado !== "eliminada"; })[0] || null; }
  // Ingresar con Google como «negocio» o «cliente». Si la cuenta de Google no está vinculada, el error trae los datos
  // de Google (err.codigo = "sin-vinculo", err.google) para ofrecer registrarse o vincularla.
  function iniciarSesionGoogle(tipo) {
    return identidadGoogle().then(function (g) {
      var bd = leerBD();
      if (tipo === "negocio") {
        var l = negociosConGoogle(bd, g.uid);
        if (l.length) {
          var n0 = l[0];
          if (n0.dueno.estado === "eliminada") throw errorEliminada(n0.dueno.eliminadaEn);
          var elegido = l.filter(function (x) { return x.id === n0.dueno.ultimoNegocio; })[0] || l[l.length - 1];
          return pedirCredencial({ tipo: "google", rol: "negocio", idToken: g.idToken }).then(function () { abrirSesion(elegido.id); return publico(elegido); });
        }
      } else {
        var c = clienteConGoogle(bd, g.uid);
        if (c) return pedirCredencial({ tipo: "google", rol: "cliente", idToken: g.idToken }).then(function () { abrirSesionCliente(c.id); return publicoCliente(c); });
      }
      try { sessionStorage.setItem(CLAVE_GOOGLE_PEND, JSON.stringify({ tipo: tipo, uid: g.uid, correo: g.correo, nombre: g.nombre, en: Date.now() })); } catch (e) {}
      var err = new Error("Tu cuenta de Google (" + g.correo + ") aún no está vinculada a una cuenta de " + (tipo === "negocio" ? "negocio" : "cliente") + " de Logabilim.");
      err.codigo = "sin-vinculo"; err.google = g;
      throw err;
    });
  }
  function ponerGoogle(bd, g) {
    var s = leerSesion();
    if (!s) throw new Error("Ingresa primero a tu cuenta.");
    var dato = { uid: g.uid, correo: g.correo, vinculadoEn: new Date().toISOString() };
    if (s.tipo === "negocio") {
      if (trabajadorSesion()) throw new Error("Solo el administrador del negocio puede vincular Google.");
      var otro = negociosConGoogle(bd, g.uid).filter(function (n) { return !rutIgual(n.dueno.rut, bd.negocios[s.id].dueno.rut); })[0];
      if (otro) throw new Error("Esa cuenta de Google ya está vinculada a otro negocio.");
      negociosDelDueno(bd, bd.negocios[s.id].dueno.rut).forEach(function (n) { n.dueno.google = dato; });
    } else {
      var c0 = clienteConGoogle(bd, g.uid);
      if (c0 && c0.id !== s.id) throw new Error("Esa cuenta de Google ya está vinculada a otro cliente.");
      if (!bd.clientes[s.id] || !bd.clientes[s.id].cuenta) throw new Error("No se encontró tu cuenta.");
      bd.clientes[s.id].cuenta.google = dato;
    }
    guardarBD(bd);
    return dato;
  }
  // Vincula la cuenta de Google que la persona elija a la cuenta con la sesión abierta
  function vincularGoogle() { return identidadGoogle().then(function (g) { return ponerGoogle(leerBD(), g); }); }
  // Después de registrarse con Google (o de ingresar una vez con la clave tras intentar con Google): vincula sin pedir de nuevo
  function vincularGooglePendiente() {
    var p = null; try { p = JSON.parse(sessionStorage.getItem(CLAVE_GOOGLE_PEND) || "null"); } catch (e) {}
    var s = leerSesion();
    if (!p || !s || p.tipo !== s.tipo || Date.now() - (p.en || 0) > 30 * 60000) return null;
    try { sessionStorage.removeItem(CLAVE_GOOGLE_PEND); } catch (e) {}
    try { return ponerGoogle(leerBD(), p); } catch (e) { return null; }
  }
  function googlePendiente() { try { return JSON.parse(sessionStorage.getItem(CLAVE_GOOGLE_PEND) || "null"); } catch (e) { return null; } }
  function desvincularGoogle() {
    var bd = leerBD(), s = leerSesion();
    if (!s) throw new Error("Ingresa primero a tu cuenta.");
    if (s.tipo === "negocio") negociosDelDueno(bd, bd.negocios[s.id].dueno.rut).forEach(function (n) { delete n.dueno.google; });
    else if (bd.clientes[s.id] && bd.clientes[s.id].cuenta) delete bd.clientes[s.id].cuenta.google;
    guardarBD(bd);
  }
  function googleDeMiCuenta() {
    var bd = leerBD(), s = leerSesion(); if (!s) return null;
    var g = s.tipo === "negocio" ? (bd.negocios[s.id] && bd.negocios[s.id].dueno && bd.negocios[s.id].dueno.google) : (bd.clientes[s.id] && bd.clientes[s.id].cuenta && bd.clientes[s.id].cuenta.google);
    return g ? copia(g) : null;
  }
  function cerrarSesionCliente() {
    var id = idSesion("cliente");
    if (!id) return;
    guardarSesion(null, null);
    marcarConexion(id, false);
    soltarCredencial();
  }
  // Cliente con la sesión abierta, con los negocios a los que está vinculado
  function sesionCliente() {
    var id = idSesion("cliente");
    var bd = leerBD(), c = id ? bd.clientes[id] : null;
    if (!c || !c.cuenta || c.cuenta.estado === "eliminada") return null;
    var x = publicoCliente(c);
    x.detalleNegocios = c.negocios.filter(function (n) { return bd.negocios[n] && !c.fichas[n].eliminadoEn; }).map(function (n) {
      var f = c.fichas[n], movs = f.movs || { compras: [], pagos: [], deuda: 0 };
      var deuda = deudaDeFicha(f).deuda, rc = resumenCuotas(movs.compras, movs.pagos, acuerdoActivo(f)), cupoF = cupoDeFicha(f, bd.negocios[n]);
      var ng = bd.negocios[n];
      return { id: n, nombre: ng.nombre, rut: ng.rutNegocio || "", comuna: ng.comuna, direccion: ng.direccion || "", telefono: ng.telefono || (ng.dueno && ng.dueno.telefono) || "", horario: ng.horario || "",
        horarios: ng.horarios || null, ubicacion: ng.ubicacion || null, foto: ng.foto || "", monto: cupoF, desde: f.creadoEn, historialCupo: copia(f.historialCupo || []), anuladas: (ng.ventasAnuladas || []).filter(function (a) { return a.clienteId === c.id; }).map(function (a) { return { venta: copia(a.venta), anulada: { fecha: a.anulada.fecha, motivo: a.anulada.motivo || "" } }; }), saldoFavor: copia(f.saldoFavor || { saldo: 0, movimientos: [] }), sinContrato: !!f.sinContrato, solicitudHuella: f.solicitudHuella || null, diaPago: f.diaPago || null, acuerdos: copia(f.acuerdos || []), familia: copia(f.familia || null), canasta: copia(f.canasta || null),
        deuda: deuda, disponible: Math.max(0, cupoF - deuda), compras: movs.compras || [], pagos: movs.pagos || [],
        proxima: deuda > 0 ? rc.proxima : null, vencido: deuda > 0 ? rc.vencido : 0, cuotas: rc.cuotas };
    });
    return x;
  }

  // ===================== Inventario del negocio =====================
  function inventarioDe(negocioId) {
    var n = leerBD().negocios[negocioId];
    return { items: n && n.inventario ? n.inventario : [], skuSeq: n && n.skuSeq ? n.skuSeq : 1000 };
  }
  function guardarInventario(negocioId, items, skuSeq) {
    var bd = leerBD(), n = bd.negocios[negocioId];
    if (!n) return;
    // (auditoría, punto 2) Solo se aplica lo que cambió esta pantalla, sobre el inventario vigente: si otra caja vendió
    // entremedio, sus unidades restadas se respetan (las diferencias de stock se suman, no se reemplazan)
    n.inventario = aplicarSoloCambio("inv|" + negocioId, items, n.inventario || []);
    n.skuSeq = Math.max(Number(skuSeq) || 0, Number(n.skuSeq) || 0);
    guardarBD(bd);
    return copia(n.inventario);
  }

  // ===================== Guardar solo el cambio (auditoría, punto 2) =====================
  // Varias pantallas (inventario, ventas de mostrador, movimientos de cada cliente, listas del negocio) guardan la lista
  // completa que tienen en memoria. Antes, si otro equipo había cambiado esa lista entremedio, el último en guardar borraba
  // lo del otro. Ahora se compara con lo que esa pantalla recibió («vista») y solo se aplica su diferencia sobre el dato
  // vigente: lo que agregó se agrega, lo que quitó se quita, lo que cambió se cambia y las cantidades se suman
  // (vendí 2 aquí y otra caja vendió 1: el stock baja 3). Lo que no tocó queda como lo dejó el otro equipo.
  var vistas = {};
  function marcarVista(clave, valor) { vistas[clave] = valor === undefined ? undefined : copia(valor); }
  function esObjeto(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function indexarLista(l) {
    var m = {}, orden = [], cuenta = {};
    (l || []).forEach(function (x) { var k = claveItem(x); cuenta[k] = (cuenta[k] || 0) + 1; k += "#" + cuenta[k]; m[k] = x; orden.push(k); });
    return { m: m, orden: orden };
  }
  // (28-nov-2026) Contadores: cada cambio se suma SIEMPRE, aunque los dos equipos hayan hecho el mismo (dos cajas que venden
  // 1 unidad del mismo producto dejan el stock 80 → 78, no 79). El resto de los datos simples: si los dos pusieron lo mismo,
  // es un solo cambio (por ejemplo, el mismo precio nuevo).
  var CONTADORES = { stock: 1, usos: 1 };
  function fusionar3(base, mio, suyo) {
    var eb = estable(base), em = estable(mio), es = estable(suyo);
    if (em === eb) return copia(suyo);
    if (es === eb) return copia(mio);
    // Iguales en los dos lados: un dato simple es el mismo cambio; una lista u objeto se revisa por dentro (contadores)
    if (es === em && (mio === null || typeof mio !== "object")) return copia(mio);
    if (typeof mio === "number" && typeof suyo === "number" && typeof base === "number") return Math.round((suyo + (mio - base)) * 1000) / 1000;
    if (Array.isArray(mio) && Array.isArray(suyo)) return fusionarListas3(Array.isArray(base) ? base : [], mio, suyo);
    if (esObjeto(mio) && esObjeto(suyo)) {
      var b = esObjeto(base) ? base : {}, r = {};
      Object.keys(mio).concat(Object.keys(suyo)).forEach(function (k) {
        if (k in r) return;
        var enM = k in mio, enS = k in suyo, enB = k in b;
        if (enM && enS && CONTADORES[k] && typeof b[k] === "number" && typeof mio[k] === "number" && typeof suyo[k] === "number") r[k] = Math.round((suyo[k] + (mio[k] - b[k])) * 1000) / 1000;
        else if (enM && enS) r[k] = fusionar3(b[k], mio[k], suyo[k]);
        else if (enM) { if (!enB || estable(b[k]) !== estable(mio[k])) r[k] = copia(mio[k]); }   // el otro lo quitó: queda solo si yo lo cambié
        else if (!enB || estable(b[k]) !== estable(suyo[k])) r[k] = copia(suyo[k]);             // yo lo quité: queda solo si el otro lo cambió
      });
      return r;
    }
    return copia(mio);   // dato simple cambiado por los dos: gana el de esta operación
  }
  function fusionarListas3(base, mio, suyo) {
    var B = indexarLista(base), M = indexarLista(mio), S = indexarLista(suyo), out = [], alInicio = [];
    var primeraVieja = -1;
    M.orden.forEach(function (k, i) { if (primeraVieja < 0 && (k in B.m || k in S.m)) primeraVieja = i; });
    S.orden.forEach(function (k) {
      var enB = k in B.m, enM = k in M.m;
      if (enB && !enM) { if (estable(B.m[k]) !== estable(S.m[k])) out.push(copia(S.m[k])); return; }   // lo quité yo (salvo que el otro lo haya cambiado)
      if (!enM) { out.push(copia(S.m[k])); return; }                                                     // lo agregó el otro
      if (enB) { out.push(fusionar3(B.m[k], M.m[k], S.m[k])); return; }
      // Los dos agregaron algo con la misma clave (por ejemplo el mismo folio en dos cajas): se conservan los dos
      out.push(copia(S.m[k]));
      if (estable(M.m[k]) !== estable(S.m[k])) out.push(copia(M.m[k]));
    });
    M.orden.forEach(function (k, i) {
      if (k in S.m) return;
      if (k in B.m) { if (estable(B.m[k]) !== estable(M.m[k])) out.push(copia(M.m[k])); return; }   // el otro lo quitó: queda solo si yo lo cambié
      if (primeraVieja >= 0 && i < primeraVieja) alInicio.push(copia(M.m[k])); else out.push(copia(M.m[k]));
    });
    return alInicio.concat(out);
  }
  // mio: lo que la pantalla quiere guardar · vigente: lo que hay ahora en la base. Devuelve la lista a guardar.
  function aplicarSoloCambio(clave, mio, vigente) {
    var limpio = copia(mio == null ? [] : mio), base = vistas[clave], r;
    r = base === undefined ? limpio : fusionar3(base, limpio, vigente == null ? [] : copia(vigente));
    vistas[clave] = copia(r);
    if (base !== undefined && estable(r) !== estable(limpio)) setTimeout(avisarCambios, 0);   // la pantalla se pone al día con lo del otro equipo
    return r;
  }
  // La página avisa qué recibió: «datos» (listas del negocio) o «ventas» (inventario, mostrador y movimientos de cada cliente)
  function marcarVistaNegocio(negocioId, que) {
    var n = cache.negocios[negocioId];
    if (!n) return;
    if (que !== "ventas") CLAVES_NEGOCIO.concat(["pedidos", "reservas", "turnos"]).forEach(function (k) { if (Array.isArray(n[k])) marcarVista("dato|" + negocioId + "|" + k, n[k]); else marcarVista("dato|" + negocioId + "|" + k, undefined); });
    if (que !== "datos") {
      marcarVista("inv|" + negocioId, n.inventario || []);
      marcarVista("most|" + negocioId, n.mostrador || []);
      Object.keys(cache.clientes).forEach(function (k) { var f = (cache.clientes[k].fichas || {})[negocioId]; if (f) marcarVista("movs|" + k + "|" + negocioId, f.movs || { compras: [], pagos: [], bitacora: [] }); });
    }
  }

  // ===================== Folios reservados (auditoría, punto 3) =====================
  // El folio (V- venta, P- abono, D- devolución, CF- compra fiada…) se reserva en la base en el momento de cobrar: es el
  // siguiente al mayor que conoce la base (contador del negocio y todo lo ya registrado), así dos cajas no repiten número.
  // El contador vive en negocio.folios = { V: 10023, P: 5012, D: 4 } y cada tipo se guarda por separado.
  function mayorFolio(n, negocioId, prefijo) {
    var re = new RegExp("^" + prefijo + "-?(\\d+)$"), max = 0;
    function ver(id) { var m = re.exec(String(id || "")); if (m) max = Math.max(max, parseInt(m[1], 10)); }
    function venta(v) { if (!v) return; if (prefijo === "V") ver(v.id); (v.devoluciones || []).forEach(function (d) { if (prefijo === "D") ver(d.id); }); }
    (n.mostrador || []).forEach(venta);
    (n.ventasAnuladas || []).forEach(function (a) { venta(a.venta); });
    Object.keys(cache.clientes).forEach(function (k) {
      var f = (cache.clientes[k].fichas || {})[negocioId], m = f && f.movs;
      if (!m) return;
      (m.compras || []).forEach(venta);
      if (prefijo === "P") (m.pagos || []).forEach(function (p) { ver(p.id); });
    });
    return max;
  }
  function reservarFolio(negocioId, prefijo, minimo) {
    prefijo = String(prefijo || "V").toUpperCase();
    var bd = leerBD(), n = bd.negocios[negocioId];
    if (!n) throw new Error("El negocio no existe.");
    n.folios = n.folios || {};
    var sig = Math.max(Number(n.folios[prefijo]) || 0, Number(minimo) || 0, mayorFolio(cache.negocios[negocioId] || n, negocioId, prefijo)) + 1;
    n.folios[prefijo] = sig;
    guardarBD(bd);
    return sig;
  }

  // ===================== Ventas y deuda de cada cliente en un negocio =====================
  // fichas[RNEG…].movs = { compras: [...], pagos: [...], bitacora: [...], deuda }
  function guardarMovimientos(negocioId, clienteId, movs) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c || !c.fichas[negocioId]) return;
    // Compras fiadas nuevas de un cliente con «día de pago»: sus cuotas vencen en los días en que recibe su plata.
    // Se fijan aquí, una sola vez (también en los objetos de la página, para que se vean al tiro).
    var dp = c.fichas[negocioId].diaPago;
    if (dp && dp.tipo) (movs.compras || []).forEach(function (v) {
      if (v && !v.vencimientos && esFiadoMedio(v.medio) && v.cuotas && v.credito && new Date(v.fecha) >= new Date(dp.desde || 0))
        v.vencimientos = fechasCuotas(new Date(v.fecha), v.cuotas, v.periodo, dp).map(function (f) { return f.toISOString(); });
    });
    // (auditoría, punto 2) Solo lo que cambió esta pantalla: un abono hecho en otra caja entremedio no se pierde
    var r = aplicarSoloCambio("movs|" + clienteId + "|" + negocioId, movs, c.fichas[negocioId].movs || { compras: [], pagos: [], bitacora: [] });
    r.deuda = deudaDeFicha({ movs: r }).deuda;   // la deuda siempre se calcula, nunca se suma a ciegas
    c.fichas[negocioId].movs = r;
    guardarBD(bd);
    return copia(r);
  }

  // ===================== Día de pago del cliente («cuándo recibe su plata») =====================
  // ficha.diaPago = { tipo: "fin-mes"|"quincena"|"pension"|"dia-fijo"|"semanal", dia (1-31), diaSemana (0 dom … 6 sáb), desde, por }
  // Si el día cae sábado o domingo, se cobra el viernes anterior (así se paga en la práctica). La primera cuota queda
  // al menos 3 días después de la compra.
  var TIPOS_PAGO = { "fin-mes": "Fin de mes", quincena: "Quincena (día 15 y fin de mes)", pension: "Pago de la pensión", "dia-fijo": "Un día fijo del mes", semanal: "Un día de la semana" };
  var DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  function textoDiaPago(dp) {
    if (!dp || !dp.tipo) return "";
    if (dp.tipo === "fin-mes") return "Fin de mes";
    if (dp.tipo === "quincena") return "Quincena: el 15 y a fin de mes";
    if (dp.tipo === "pension") return "Pensión: el día " + dp.dia + " de cada mes";
    if (dp.tipo === "dia-fijo") return "El día " + dp.dia + " de cada mes";
    return "Cada " + DIAS_SEMANA[Number(dp.diaSemana) || 0];
  }
  function soloDia(f) { return new Date(f.getFullYear(), f.getMonth(), f.getDate(), 12, 0, 0); }
  function aHabil(f) { var d = f.getDay(); if (d === 6) f.setDate(f.getDate() - 1); else if (d === 0) f.setDate(f.getDate() - 2); return f; }
  // Los próximos n días de pago desde la fecha «desde» (incluida)
  function diasDePago(dp, desde, n) {
    var lista = [], ini = soloDia(desde);
    if (dp.tipo === "semanal") {
      var f = new Date(ini.getTime()), ds = Number(dp.diaSemana) || 0;
      while (f.getDay() !== ds) f.setDate(f.getDate() + 1);
      for (var k = 0; k < n; k++) { lista.push(new Date(f.getTime())); f.setDate(f.getDate() + 7); }
      return lista;
    }
    for (var m = 0; lista.length < n && m < 120; m++) {
      var y = ini.getFullYear(), mes = ini.getMonth() + m, ultimo = new Date(y, mes + 1, 0).getDate(), dias;
      if (dp.tipo === "fin-mes") dias = [ultimo];
      else if (dp.tipo === "quincena") dias = [15, ultimo];
      else dias = [Math.min(Math.max(1, Number(dp.dia) || 1), ultimo)];
      dias.forEach(function (d) { var x = aHabil(new Date(y, mes, d, 12, 0, 0)); if (x >= ini && lista.length < n && !lista.some(function (z) { return z.getTime() === x.getTime(); })) lista.push(x); });
    }
    return lista;
  }
  // Fechas de las cuotas de una compra: en los días de pago del cliente, o una por periodo desde la compra
  function fechasCuotas(fecha, n, periodo, dp) {
    if (dp && dp.tipo) { var ini = new Date(fecha.getTime()); ini.setDate(ini.getDate() + 3); return diasDePago(dp, ini, n); }
    var l = [];
    for (var k = 1; k <= n; k++) {
      var f = new Date(fecha.getTime());
      if (periodo === "Semanal") f.setDate(f.getDate() + 7 * k);
      else if (periodo === "Quincenal") f.setDate(f.getDate() + 15 * k);
      else f.setMonth(f.getMonth() + k);
      l.push(f);
    }
    return l;
  }
  function guardarDiaPago(negocioId, clienteId, dp, quien) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!f || !n) throw new Error("No se encontró el cliente en ese negocio.");
    if (!dp || !dp.tipo) { delete f.diaPago; guardarBD(bd); return null; }
    if (!TIPOS_PAGO[dp.tipo]) throw new Error("Elige cuándo recibe su plata.");
    var nuevo = { tipo: dp.tipo, desde: new Date().toISOString(), por: quien === "cliente" ? "cliente" : "negocio" };
    if (dp.tipo === "pension" || dp.tipo === "dia-fijo") { nuevo.dia = Math.round(Number(dp.dia)); if (!(nuevo.dia >= 1 && nuevo.dia <= 31)) throw new Error("Elige el día del mes (1 a 31)."); }
    if (dp.tipo === "semanal") { nuevo.diaSemana = Math.round(Number(dp.diaSemana)); if (!(nuevo.diaSemana >= 0 && nuevo.diaSemana <= 6)) throw new Error("Elige el día de la semana."); }
    f.diaPago = nuevo;
    var nombre = [c.nombre, c.apellido].join(" ").trim();
    if (quien === "cliente") agregarAviso(n, { tipo: "dia-pago", clienteId: c.id, texto: nombre + " (" + c.id + ") indicó su día de pago: " + textoDiaPago(nuevo) + ". Sus nuevas compras fiadas vencerán ese día." });
    else if (c.cuenta) agregarAviso(c, { tipo: "dia-pago", texto: (n.nombre || negocioId) + " registró tu día de pago: " + textoDiaPago(nuevo) + ". Tus nuevas compras fiadas vencerán ese día; puedes cambiarlo en «Mi estado de deuda»." });
    guardarBD(bd);
    return copia(nuevo);
  }
  // Recordatorio del día de pago (una sola vez por cuota y día): lo dispara la página del negocio al abrir
  function recordarCobro(negocioId, clienteId, clave, texto) {
    var bd = leerBD(), c = bd.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!f || f.recordado === clave) return false;
    f.recordado = clave;
    agregarAviso(c, { tipo: "cobro", texto: texto });
    guardarBD(bd);
    return true;
  }

  // ===================== Acuerdos de pago =====================
  // ficha.acuerdos = [{ id, estado: "propuesto" (lo propuso el negocio) | "contrapropuesta" (la propuso el cliente) | "activo" | "rechazado" | "anulado" | "reemplazado",
  //   monto, frecuencia: "semanal"|"quincenal"|"mensual"|"dia-pago", diaSemana, dia, inicio, nota, deuda (al proponer),
  //   aprobadoEn, pagadoAntes (abonos hasta la aprobación), plan: [{ fecha, monto }], historial: [{ fecha, quien, accion, texto }] }]
  // Un acuerdo activo reprograma la deuda pendiente a la fecha de aprobación: las compras hasta ese día dejan sus cuotas
  // y en su lugar quedan las del plan; los abonos anteriores se respetan y las compras posteriores siguen normales.
  var FRECUENCIAS = { semanal: "cada semana", quincenal: "cada quincena", mensual: "cada mes", "dia-pago": "en su día de pago" };
  function textoAcuerdo(a, dpCliente) {
    var cuando = a.frecuencia === "semanal" ? "cada " + DIAS_SEMANA[Number(a.diaSemana) || 0] : a.frecuencia === "quincenal" ? "cada quincena (15 y fin de mes)"
      : a.frecuencia === "mensual" ? "el día " + a.dia + " de cada mes" : "en su día de pago" + (dpCliente ? " (" + textoDiaPago(dpCliente).toLowerCase() + ")" : "");
    return pesosTxt0(a.monto) + " " + cuando;
  }
  function deudaDeFicha(f) { return NUCLEO.deuda((f && f.movs) || {}); }

  // =====================================================================================================================
  // ===================== NÚCLEO DE CÁLCULOS (etapa 2: un solo lugar para cada cifra) =====================
  // Cada cifra del sitio se calcula aquí y en ningún otro lado: las pantallas (perfil.js) solo la muestran. Así dos pantallas
  // nunca pueden decir números distintos para lo mismo. Son funciones puras: reciben los datos y devuelven el resultado, sin
  // leer ni guardar nada (por eso se pueden probar solas, ver pruebas/nucleo.prueba.js).
  // Reglas fieles a la realidad:
  //   · Una venta pagada con dos medios se reparte en sus dos partes (no se anota completa en el primer medio).
  //   · Lo que ocurrió sigue habiendo ocurrido: una venta anulada cuenta en su día y la anulación se resta el día en que se registró.
  //   · Una devolución baja la deuda, pero no es un abono del cliente.
  //   · El efectivo de un rango es lo que de verdad entró y salió de la caja.
  // =====================================================================================================================
  var NUCLEO = (function () {
    function num(x) { return Number(x) || 0; }
    function fecha(x) { return x instanceof Date ? x : new Date(x); }
    function dentro(f, d0, d1) { var t = fecha(f).getTime(); return (!d0 || t >= fecha(d0).getTime()) && (!d1 || t <= fecha(d1).getTime()); }
    function esFiado(m) { return m === "Crédito F" || m === "Fiado Lite"; }
    // Lo fiado de una venta: «credito» o, en ventas antiguas, el total si fue con fiado
    function credito(v) { return !v ? 0 : v.credito != null ? num(v.credito) : (esFiado(v.medio) ? num(v.total) : 0); }
    // Lo devuelto de una venta, separado por cómo se devolvió
    function devuelto(v) {
      var r = { total: 0, aDeuda: 0, porMedio: {} };
      ((v && v.devoluciones) || []).forEach(function (dv) {
        var m = num(dv.monto); r.total += m;
        if (dv.reembolso === "deuda") { var ad = dv.aDeuda != null ? num(dv.aDeuda) : m; r.aDeuda += ad; if (dv.resto) r.porMedio[dv.resto.medio] = (r.porMedio[dv.resto.medio] || 0) + num(dv.resto.monto); }
        else r.porMedio[dv.reembolso] = (r.porMedio[dv.reembolso] || 0) + m;
      });
      return r;
    }
    // Lo fiado que sigue vigente: lo fiado menos lo devuelto descontándolo de la deuda
    function fiadoVigente(v) { return Math.max(0, credito(v) - devuelto(v).aDeuda); }
    // Las partes con que se pagó la venta: [{ medio, monto }]
    function partes(v) {
      if (!v) return [];
      if (v.pagos && v.pagos.length) return v.pagos.map(function (p) { return { medio: p.medio, monto: num(p.monto) }; });
      if (v.resto) return [{ medio: v.medio, monto: esFiado(v.medio) ? credito(v) : num(v.total) - num(v.resto.monto) }, { medio: v.resto.medio, monto: num(v.resto.monto) }];
      return [{ medio: v.medio, monto: num(v.total) }];
    }
    function enMedio(v, medio) { return partes(v).filter(function (p) { return p.medio === medio; }).reduce(function (s, p) { return s + p.monto; }, 0); }
    // Deuda de un cliente en un negocio: lo fiado menos lo pagado (los abonos y lo descontado por devoluciones)
    function deuda(movs) {
      var fiado = (movs.compras || []).reduce(function (s, v) { return s + credito(v); }, 0);
      var pagado = (movs.pagos || []).reduce(function (s, p) { return s + num(p.monto); }, 0);
      return { fiado: fiado, abonado: pagado, abonadoReal: abonadoReal(movs.pagos), deuda: Math.max(0, fiado - pagado) };
    }
    // Lo que el cliente pagó de verdad (sin lo descontado por devoluciones)
    function abonadoReal(pagos) { return (pagos || []).filter(function (p) { return p.medio !== "Devolución"; }).reduce(function (s, p) { return s + num(p.monto); }, 0); }
    function cupoDisponible(cupo, deudaActual) { return Math.max(0, num(cupo) - num(deudaActual)); }
    // Totales por medio de pago, repartiendo cada venta según cómo se pagó: { medio: { n, monto } }
    function porMedio(ventas, base) {
      var r = {}; Object.keys(base || {}).forEach(function (k) { r[k] = { n: 0, monto: 0 }; });
      (ventas || []).forEach(function (v) { partes(v).forEach(function (p) { var m = r[p.medio] || (r[p.medio] = { n: 0, monto: 0 }); m.n++; m.monto += p.monto; }); });
      return r;
    }
    // Lo vigente de una venta anulada al momento de anularla (lo que quedaba sin devolver)
    function vigenteAlAnular(v) { return Math.max(0, num(v.total) - devuelto(v).total); }
    // Ventas de un periodo. d = { ventas: [venta vigente], anuladas: [{ venta, anulada: { fecha } }] }.
    // Devuelve las ventas del periodo (las vigentes y las que se anularon después, porque ocurrieron), las anulaciones
    // registradas en el periodo y el total neto: lo vendido en el periodo menos lo anulado en el periodo, menos lo devuelto.
    function periodo(d, d0, d1) {
      var vig = (d.ventas || []).filter(function (v) { return dentro(v.fecha, d0, d1); });
      var orig = (d.anuladas || []).filter(function (a) { return a.venta && dentro(a.venta.fecha, d0, d1); });
      var anul = (d.anuladas || []).filter(function (a) { return a.anulada && dentro(a.anulada.fecha, d0, d1); });
      var todas = vig.concat(orig.map(function (a) { return a.venta; }));
      var bruto = todas.reduce(function (s, v) { return s + num(v.total); }, 0);
      var anulado = anul.reduce(function (s, a) { return s + vigenteAlAnular(a.venta || {}); }, 0);
      // Las devoluciones se restan el día en que se hicieron (de cualquier venta, también de una anulada después)
      var devueltoP = 0;
      (d.ventas || []).concat((d.anuladas || []).map(function (a) { return a.venta || {}; })).forEach(function (v) {
        ((v && v.devoluciones) || []).forEach(function (dv) { if (dentro(dv.fecha, d0, d1)) devueltoP += num(dv.monto); });
      });
      // Fiado del periodo: lo fiado en las ventas del periodo, menos lo que se dejó de deber en el periodo (anulaciones y devoluciones a la deuda)
      var fiadoBruto = todas.reduce(function (s, v) { return s + credito(v); }, 0);
      var fiadoAnulado = anul.reduce(function (s, a) { return s + fiadoVigente(a.venta || {}); }, 0);
      var fiadoDevuelto = 0;
      (d.ventas || []).concat((d.anuladas || []).map(function (a) { return a.venta || {}; })).forEach(function (v) {
        ((v && v.devoluciones) || []).forEach(function (dv) { if (dv.reembolso === "deuda" && dentro(dv.fecha, d0, d1)) fiadoDevuelto += dv.aDeuda != null ? num(dv.aDeuda) : num(dv.monto); });
      });
      return { ventas: todas, n: todas.length, bruto: bruto, anuladas: orig, anulaciones: anul, anulado: anulado, devuelto: devueltoP,
        neto: bruto - anulado - devueltoP, fiadoBruto: fiadoBruto, fiado: Math.max(0, fiadoBruto - fiadoAnulado - fiadoDevuelto), porMedio: porMedio(todas) };
    }
    // Efectivo de la caja en un rango: lo que de verdad entró y salió.
    // d = { ventas, anuladas, pagos (abonos vigentes), pagosAnulados (con anulado.fecha), pagosColectivas, fondo }
    function efectivo(d, d0, d1) {
      var r = { fondo: num(d.fondo), ventas: 0, abonos: 0, devoluciones: 0, anulaciones: 0, abonosAnulados: 0 };
      var todas = (d.ventas || []).concat((d.anuladas || []).map(function (a) { return a.venta || {}; }));
      todas.forEach(function (v) {
        if (dentro(v.fecha, d0, d1)) r.ventas += enMedio(v, "Efectivo");   // la venta ocurrió: el efectivo entró ese día
        ((v.devoluciones) || []).forEach(function (dv) {
          if (!dentro(dv.fecha, d0, d1)) return;
          if (dv.reembolso === "Efectivo") r.devoluciones += num(dv.monto);
          if (dv.resto && dv.resto.medio === "Efectivo") r.devoluciones += num(dv.resto.monto);
        });
      });
      (d.anuladas || []).forEach(function (a) { if (a.anulada && dentro(a.anulada.fecha, d0, d1)) r.anulaciones += num(a.anulada.devueltoEf); });
      (d.pagos || []).concat(d.pagosAnulados || []).concat(d.pagosColectivas || []).forEach(function (p) { if (p.medio === "Efectivo" && dentro(p.fecha, d0, d1)) r.abonos += num(p.monto); });
      (d.pagosAnulados || []).forEach(function (p) { if (p.medio === "Efectivo" && p.anulado && dentro(p.anulado.fecha, d0, d1)) r.abonosAnulados += num(p.monto); });
      r.entradas = r.ventas + r.abonos; r.salidas = r.devoluciones + r.anulaciones + r.abonosAnulados;
      r.neto = r.entradas - r.salidas; r.esperado = r.fondo + r.neto;
      return r;
    }
    // Stock que se puede vender: el stock menos lo apartado por pedidos y lo que otros puestos tienen en su venta en curso
    function stockDisponible(stock, apartado, reservadoOtros) { return Math.max(0, Math.round((num(stock) - num(apartado) - num(reservadoOtros)) * 1000) / 1000); }

    // =================================================================================================
    // (21-nov-2026) LOS DOS INDICADORES DE CONFIANZA, con un mismo motor y datos distintos:
    //   · confianza(m): relación NEGOCIO ↔ CLIENTE (0 a 100). Puntaje de comportamiento (behavior scoring) de la banca y
    //     el retail: solo lo que pasó entre ese negocio y ese cliente. Sirve para decidir su fiado en ese negocio.
    //   · scoreRed(l): relación CLIENTE ↔ RED (0 a 1.000). Score tipo FICO (burós de crédito): su comportamiento en todos
    //     los negocios donde es cliente.
    // Reglas de la práctica mundial que se aplican a los dos:
    //   · Sin historial suficiente no hay número (menos de 3 cuotas vencidas): se muestra «Sin historial suficiente».
    //   · Lo reciente pesa más: cuotas de los últimos 6 meses ×1, de 6 a 12 meses ×0,5, más antiguas ×0,25.
    //   · Razones a la vista: los 3 factores que más le restan, con qué hacer para mejorar.
    //   · Pesos de experto para partir; con datos reales se recalibran (regresión logística).
    // m (una relación) = { cuotas: [{ fecha, aTiempo }], diasAtraso, cupo, deuda, debido, pagadoDeVencido, desde,
    //                      compras90, cumplidas, incumplidas }
    // =================================================================================================
    var MIN_CUOTAS = 3, DIA = 86400000;
    function puntualidadReciente(cuotas, hoy) {
      var w = 0, a = 0;
      (cuotas || []).forEach(function (q) {
        var edad = (hoy - new Date(q.fecha).getTime()) / DIA, p = edad <= 183 ? 1 : edad <= 365 ? 0.5 : 0.25;
        w += p; if (q.aTiempo) a += p;
      });
      return w ? a / w : null;
    }
    function tramoAtraso(d) { d = num(d); return d <= 0 ? 1 : d <= 30 ? 0.6 : d <= 60 ? 0.3 : d <= 90 ? 0.1 : 0; }
    function factorUso(u) { return u == null ? 0.7 : u <= 0.3 ? 1 : u <= 0.6 ? 0.75 : u <= 0.9 ? 0.45 : 0.2; }
    function mesesDesde(f, hoy) { return f ? Math.max(0, (hoy - new Date(f).getTime()) / (30.44 * DIA)) : 0; }
    function limitar(x) { return Math.max(0, Math.min(1, x)); }
    // Los 3 factores que más le restan, de mayor a menor (solo si restan algo que valga la pena)
    function razones(f, escala) {
      return f.map(function (x) { return { x: x, pierde: x.peso * (1 - x.v) }; }).filter(function (o) { return o.pierde * escala >= 1.5; })
        .sort(function (a, b) { return b.pierde - a.pierde; }).slice(0, 3).map(function (o) { return { t: o.x.t, mejora: o.x.mejora, pierde: Math.round(o.pierde * escala) }; });
    }
    var TRAMOS_CONFIANZA = [[0, 39, "Riesgosa", "vencido"], [40, 59, "Regular", "pronto"], [60, 79, "Buena", "aldia"], [80, 100, "Excelente", "aldia"]];
    var TRAMOS_SCORE = [[0, 399, "En riesgo", "#D9443A"], [400, 599, "Regular", "#E8862E"], [600, 749, "Bueno", "#D9A400"], [750, 899, "Muy bueno", "#1E9E63"], [900, 1000, "Excelente", "#0096C7"]];
    function tramoDe(l, v) { var r = l[0]; l.forEach(function (t) { if (v >= t[0]) r = t; }); return r; }
    // ----- Relación negocio ↔ cliente (0 a 100) -----
    function confianza(m, hoy) {
      hoy = hoy || Date.now(); m = m || {};
      var n = (m.cuotas || []).length, punt = puntualidadReciente(m.cuotas, hoy), cupo = num(m.cupo), deuda = num(m.deuda);
      var cumpl = num(m.debido) > 0 ? limitar(num(m.pagadoDeVencido) / num(m.debido)) : 0.7;
      cumpl = limitar(cumpl + 0.05 * Math.min(3, num(m.cumplidas)) - 0.15 * num(m.incumplidas));
      var f = [
        { id: "puntualidad", t: "Puntualidad de sus cuotas", peso: 35, v: punt == null ? 0.5 : punt, val: punt == null ? "Sin cuotas vencidas" : Math.round(punt * 100) + "% a tiempo (lo reciente pesa más)", mejora: "pagar sus próximas cuotas en su fecha" },
        { id: "atraso", t: "Atraso actual", peso: 25, v: tramoAtraso(m.diasAtraso), val: num(m.diasAtraso) > 0 ? m.diasAtraso + (num(m.diasAtraso) === 1 ? " día" : " días") + " de atraso" : "Al día", mejora: "ponerse al día con lo vencido" },
        { id: "uso", t: "Uso del cupo", peso: 15, v: factorUso(cupo > 0 ? deuda / cupo : null), val: cupo > 0 ? Math.round(deuda / cupo * 100) + "% de su cupo" : "Sin cupo asignado", mejora: "bajar su deuda a menos del 30% del cupo" },
        { id: "cumplimiento", t: "Cumplimiento", peso: 15, v: cumpl, val: (num(m.debido) > 0 ? Math.round(limitar(num(m.pagadoDeVencido) / num(m.debido)) * 100) + "% de lo vencido pagado" : "Sin montos vencidos") +
            (num(m.cumplidas) || num(m.incumplidas) ? " · promesas: " + num(m.cumplidas) + " cumplidas, " + num(m.incumplidas) + " incumplidas" : ""), mejora: "cumplir sus promesas de pago" },
        { id: "relacion", t: "Antigüedad y frecuencia", peso: 10, v: 0.5 * Math.min(mesesDesde(m.desde, hoy), 12) / 12 + 0.5 * Math.min(num(m.compras90), 6) / 6,
          val: Math.floor(mesesDesde(m.desde, hoy)) + " meses de cliente · " + num(m.compras90) + " compras en 90 días", mejora: "seguir comprando y pagando en el tiempo" }
      ];
      var total = Math.round(f.reduce(function (s, x) { return s + x.peso * x.v; }, 0)), tr = tramoDe(TRAMOS_CONFIANZA, total);
      return { suficiente: n >= MIN_CUOTAS, cuotas: n, faltan: Math.max(0, MIN_CUOTAS - n), puntaje: n >= MIN_CUOTAS ? total : null, calculado: total,
        nivel: n >= MIN_CUOTAS ? tr[2] : "Sin historial suficiente", cls: n >= MIN_CUOTAS ? tr[3] : "neutro", factores: f, razones: razones(f, 1) };
    }
    // ----- Relación cliente ↔ red (0 a 1.000), con los 5 factores de FICO -----
    function scoreRed(lista, hoy) {
      hoy = hoy || Date.now(); lista = lista || [];
      var cuotas = [], cupo = 0, deuda = 0, atraso = 0, desde = null, nuevos = 0, buenos = 0;
      lista.forEach(function (m) {
        cuotas = cuotas.concat(m.cuotas || []); cupo += num(m.cupo); deuda += num(m.deuda); atraso = Math.max(atraso, num(m.diasAtraso));
        if (m.desde && (!desde || new Date(m.desde) < new Date(desde))) desde = m.desde;
        if (m.desde && (hoy - new Date(m.desde).getTime()) / DIA <= 90) nuevos++;
        var p = puntualidadReciente(m.cuotas, hoy);
        if ((m.cuotas || []).length && num(m.diasAtraso) === 0 && p != null && p >= 0.75) buenos++;
      });
      var n = cuotas.length, punt = puntualidadReciente(cuotas, hoy), u = cupo > 0 ? deuda / cupo : null;
      var f = [
        { id: "historial", t: "Historial de pagos", peso: 350, v: 0.75 * (punt == null ? 0.5 : punt) + 0.25 * tramoAtraso(atraso),
          val: (punt == null ? "Sin cuotas vencidas" : Math.round(punt * 100) + "% de tus cuotas a tiempo") + (atraso > 0 ? " · " + atraso + " días de atraso hoy" : ""), mejora: "pagar cada cuota en su fecha o antes" },
        { id: "deuda", t: "Montos adeudados", peso: 300, v: factorUso(u), val: u == null ? "Sin cupo asignado" : Math.round(u * 100) + "% de tu cupo total en uso", mejora: "usar menos del 30% de tu cupo total" },
        { id: "antiguedad", t: "Antigüedad", peso: 150, v: Math.min(mesesDesde(desde, hoy), 24) / 24, val: Math.floor(mesesDesde(desde, hoy)) + " meses desde tu primer cupo", mejora: "mantener tus cuentas en el tiempo" },
        { id: "nuevos", t: "Cupos nuevos", peso: 100, v: nuevos === 0 ? 1 : nuevos === 1 ? 0.8 : nuevos === 2 ? 0.5 : 0.2, val: nuevos + (nuevos === 1 ? " negocio nuevo" : " negocios nuevos") + " en 90 días", mejora: "no abrir muchos cupos nuevos a la vez" },
        { id: "amplitud", t: "Amplitud", peso: 100, v: Math.min(buenos, 3) / 3, val: buenos + (buenos === 1 ? " negocio" : " negocios") + " donde pagas bien", mejora: "pagar bien en cada negocio donde compras fiado" }
      ];
      var total = Math.round(f.reduce(function (s, x) { return s + x.peso * x.v; }, 0)), tr = tramoDe(TRAMOS_SCORE, total);
      return { suficiente: n >= MIN_CUOTAS, cuotas: n, faltan: Math.max(0, MIN_CUOTAS - n), total: n >= MIN_CUOTAS ? total : null, calculado: total, tramo: tr,
        negocios: lista.length, cupo: cupo, deuda: deuda, factores: f, razones: razones(f, 1) };
    }
    return { credito: credito, devuelto: devuelto, fiadoVigente: fiadoVigente, partes: partes, enMedio: enMedio, deuda: deuda, abonadoReal: abonadoReal,
      cupoDisponible: cupoDisponible, porMedio: porMedio, vigenteAlAnular: vigenteAlAnular, periodo: periodo, efectivo: efectivo, stockDisponible: stockDisponible,
      confianza: confianza, scoreRed: scoreRed, puntualidadReciente: puntualidadReciente, MIN_CUOTAS: MIN_CUOTAS, TRAMOS_CONFIANZA: TRAMOS_CONFIANZA, TRAMOS_SCORE: TRAMOS_SCORE };
  })();
  function planAcuerdo(a, deuda, dpCliente) {
    var monto = Math.max(1, Math.round(Number(a.monto) || 0)), n = Math.min(60, Math.ceil(deuda / monto));
    var ini = a.inicio ? new Date(a.inicio + "T12:00:00") : new Date(Date.now() + 86400000);
    if (ini < soloDia(new Date())) ini = soloDia(new Date());
    var dp = a.frecuencia === "semanal" ? { tipo: "semanal", diaSemana: a.diaSemana } : a.frecuencia === "quincenal" ? { tipo: "quincena" }
      : a.frecuencia === "mensual" ? { tipo: "dia-fijo", dia: a.dia } : (dpCliente && dpCliente.tipo ? dpCliente : { tipo: "fin-mes" });
    var fechas = diasDePago(dp, ini, n), plan = [], resto = deuda;
    fechas.forEach(function (f, i) { var x = i === fechas.length - 1 ? resto : Math.min(monto, resto); if (x > 0) { plan.push({ fecha: f.toISOString(), monto: x }); resto -= x; } });
    return plan;
  }
  function acuerdoActivo(f) { var l = (f && f.acuerdos) || []; for (var i = l.length - 1; i >= 0; i--) if (l[i].estado === "activo") return l[i]; return null; }
  function acuerdoAbierto(f) { var l = (f && f.acuerdos) || []; for (var i = l.length - 1; i >= 0; i--) if (l[i].estado === "propuesto" || l[i].estado === "contrapropuesta") return l[i]; return null; }
  // quien: "negocio" | "cliente"
  function proponerAcuerdo(negocioId, clienteId, p, quien) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!f || !n) throw new Error("No se encontró el cliente en ese negocio.");
    var monto = Math.round(Number(p.monto) || 0), dd = deudaDeFicha(f);
    if (!(dd.deuda > 0)) throw new Error("No hay deuda pendiente para acordar.");
    if (!(monto >= 500)) throw new Error("El monto de cada pago debe ser de al menos $500.");
    if (!FRECUENCIAS[p.frecuencia]) throw new Error("Elige cada cuánto se paga.");
    var a = { id: "AC" + Date.now().toString(36).toUpperCase(), estado: quien === "cliente" ? "contrapropuesta" : "propuesto", monto: monto, frecuencia: p.frecuencia,
      diaSemana: p.frecuencia === "semanal" ? Math.round(Number(p.diaSemana) || 5) : undefined, dia: p.frecuencia === "mensual" ? Math.min(31, Math.max(1, Math.round(Number(p.dia) || 1))) : undefined,
      inicio: p.inicio || "", nota: String(p.nota || "").trim().slice(0, 200), deuda: dd.deuda, creadoEn: new Date().toISOString(), historial: [] };
    if (a.diaSemana === undefined) delete a.diaSemana; if (a.dia === undefined) delete a.dia;
    a.plan = planAcuerdo(a, dd.deuda, f.diaPago);
    if (a.plan.length > 52) throw new Error("Con ese monto serían " + a.plan.length + " pagos: sube el monto de cada pago.");
    // La propuesta anterior que seguía abierta queda reemplazada por esta (la conversación sigue en el historial)
    var abierta = acuerdoAbierto(f);
    if (abierta) { a.historial = (abierta.historial || []).concat([{ fecha: abierta.creadoEn, quien: abierta.estado === "propuesto" ? "negocio" : "cliente", accion: "propuso", texto: textoAcuerdo(abierta, f.diaPago) }]); abierta.estado = "reemplazado"; }
    f.acuerdos = (f.acuerdos || []).concat([a]).slice(-20);
    var nombre = [c.nombre, c.apellido].join(" ").trim(), txt = textoAcuerdo(a, f.diaPago);
    if (quien === "cliente") agregarAviso(n, { tipo: "acuerdo", clienteId: c.id, texto: nombre + " (" + c.id + ") propone pagar su deuda de " + pesosTxt0(dd.deuda) + " con " + txt + " (" + a.plan.length + " pagos). Apruébalo o responde en «Deudas y cobros»." });
    else agregarAviso(c, { tipo: "acuerdo", texto: (n.nombre || negocioId) + " te propone un acuerdo de pago: " + txt + " (" + a.plan.length + " pagos) para tu deuda de " + pesosTxt0(dd.deuda) + ". Acéptalo o propón otro en «Mi estado de deuda»." });
    guardarBD(bd);
    return copia(a);
  }
  // accion: "aceptar" | "rechazar" | "anular" (el negocio deja sin efecto un acuerdo activo)
  function responderAcuerdo(negocioId, clienteId, acuerdoId, accion, quien) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId], f = c && c.fichas ? c.fichas[negocioId] : null;
    var a = f ? (f.acuerdos || []).filter(function (x) { return x.id === acuerdoId; })[0] : null;
    if (!a) throw new Error("No se encontró el acuerdo.");
    var nombre = [c.nombre, c.apellido].join(" ").trim(), ahora = new Date().toISOString();
    if (accion === "anular") {
      if (a.estado !== "activo" || quien !== "negocio") throw new Error("Solo el negocio puede anular un acuerdo activo.");
      a.estado = "anulado"; a.anuladoEn = ahora;
      agregarAviso(c, { tipo: "acuerdo", texto: (n.nombre || negocioId) + " dejó sin efecto el acuerdo de pago (" + textoAcuerdo(a, f.diaPago) + "). Tus cuotas vuelven a las fechas originales." });
      guardarBD(bd); return copia(a);
    }
    var puede = (a.estado === "propuesto" && quien === "cliente") || (a.estado === "contrapropuesta" && quien === "negocio");
    if (!puede) throw new Error("Esta propuesta la debe responder la otra parte.");
    if (accion === "rechazar") {
      a.estado = "rechazado"; a.respondidoEn = ahora;
      if (quien === "cliente") agregarAviso(n, { tipo: "acuerdo", clienteId: c.id, texto: nombre + " (" + c.id + ") rechazó la propuesta de acuerdo de pago (" + textoAcuerdo(a, f.diaPago) + ")." });
      else agregarAviso(c, { tipo: "acuerdo", texto: (n.nombre || negocioId) + " no aprobó tu propuesta de pago (" + textoAcuerdo(a, f.diaPago) + ")." });
      guardarBD(bd); return copia(a);
    }
    // Aceptar: el plan se calcula con la deuda de hoy y reemplaza a las cuotas pendientes
    var dd = deudaDeFicha(f);
    if (!(dd.deuda > 0)) throw new Error("La deuda ya está pagada: no hace falta un acuerdo.");
    (f.acuerdos || []).forEach(function (x) { if (x.estado === "activo") { x.estado = "reemplazado"; x.reemplazadoEn = ahora; } });
    a.estado = "activo"; a.aprobadoEn = ahora; a.aprobadoPor = quien; a.deuda = dd.deuda; a.pagadoAntes = dd.abonado; a.plan = planAcuerdo(a, dd.deuda, f.diaPago);
    var txt = textoAcuerdo(a, f.diaPago), primero = a.plan[0] ? new Date(a.plan[0].fecha) : null;
    var cuando = primero ? " El primer pago es el " + primero.getDate() + "/" + (primero.getMonth() + 1) + "." : "";
    if (quien === "cliente") agregarAviso(n, { tipo: "acuerdo", clienteId: c.id, texto: nombre + " (" + c.id + ") aceptó el acuerdo de pago: " + txt + " (" + a.plan.length + " pagos)." + cuando });
    else agregarAviso(c, { tipo: "acuerdo", texto: (n.nombre || negocioId) + " aprobó tu acuerdo de pago: " + txt + " (" + a.plan.length + " pagos)." + cuando });
    guardarBD(bd);
    return copia(a);
  }

  // Fechas de pago de una venta con pago diferido: una cuota por periodo desde la fecha de la compra
  // (o en los días de pago del cliente, si la compra quedó con sus fechas fijadas en «vencimientos»)
  function vencimientos(venta) {
    if (!esFiadoMedio(venta.medio) || !venta.cuotas || !venta.credito) return [];
    var fechas = Array.isArray(venta.vencimientos) && venta.vencimientos.length === venta.cuotas
      ? venta.vencimientos.map(function (x) { return new Date(x); }) : fechasCuotas(new Date(venta.fecha), venta.cuotas, venta.periodo, null);
    var lista = [], monto = Math.round(venta.credito / venta.cuotas);
    fechas.forEach(function (f, i) { var k = i + 1; lista.push({ fecha: f, monto: k === venta.cuotas ? venta.credito - monto * (venta.cuotas - 1) : monto, n: k, de: venta.cuotas }); });
    return lista;
  }
  // Estado de todas las cuotas: los pagos se aplican a las cuotas en orden de vencimiento
  // (la más antigua primero). Cada cuota queda pagada, parcial, pendiente o atrasada.
  var DIA_MS = 86400000;
  // acuerdo (opcional): acuerdo de pago activo; reemplaza las cuotas de las compras hasta su aprobación por las de su plan
  function estadoCuotas(compras, pagos, acuerdo) {
    var cuotas = [], corte = acuerdo && acuerdo.estado === "activo" && acuerdo.aprobadoEn ? new Date(acuerdo.aprobadoEn) : null;
    (compras || []).forEach(function (v) {
      if (corte && new Date(v.fecha) <= corte) return;
      vencimientos(v).forEach(function (q) { q.venta = v.id; q.pagado = 0; q.pagadaEn = null; cuotas.push(q); });
    });
    if (corte) {
      // Lo abonado antes del acuerdo se descuenta primero (cuota «previa» que no se muestra)
      if (acuerdo.pagadoAntes > 0) cuotas.push({ fecha: new Date(0), monto: acuerdo.pagadoAntes, n: 0, de: 0, venta: "", pagado: 0, pagadaEn: null, previa: true });
      (acuerdo.plan || []).forEach(function (p, i) { cuotas.push({ fecha: new Date(p.fecha), monto: p.monto, n: i + 1, de: acuerdo.plan.length, venta: "Acuerdo de pago", acuerdo: acuerdo.id, pagado: 0, pagadaEn: null }); });
    }
    cuotas.sort(function (a, b) { return a.fecha - b.fecha; });
    var orden = (pagos || []).slice().sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });
    var i = 0;
    // (auditoría, punto 26) Una devolución baja la deuda, pero no es un pago: lo que cubre se anota aparte («pagadoDev»)
    // y la cuota pagada solo con devoluciones no cuenta como pagada a tiempo (no da puntos, racha ni cupo ganado)
    orden.forEach(function (p) {
      var resto = Number(p.monto) || 0, dev = p.medio === "Devolución";
      while (resto > 0 && i < cuotas.length) {
        var q = cuotas[i], falta = q.monto - q.pagado, usa = Math.min(falta, resto);
        q.pagado += usa; resto -= usa;
        if (dev) q.pagadoDev = (q.pagadoDev || 0) + usa;
        if (q.pagado >= q.monto) { q.pagadaEn = new Date(p.fecha); i++; }
      }
    });
    var hoy = Date.now();
    cuotas.forEach(function (q) {
      q.falta = q.monto - q.pagado;
      q.estado = q.falta <= 0 ? "pagada" : (q.fecha.getTime() < hoy ? "atrasada" : (q.pagado > 0 ? "parcial" : "pendiente"));
      q.real = q.pagado - (q.pagadoDev || 0);
      q.aTiempo = q.estado === "pagada" && q.pagadaEn <= q.fecha && q.real > 0;
    });
    return cuotas.filter(function (q) { return !q.previa; });
  }
  // Resumen de las cuotas: próxima a pagar, monto atrasado y puntualidad
  function resumenCuotas(compras, pagos, acuerdo) {
    var cuotas = estadoCuotas(compras, pagos, acuerdo), hoy = Date.now();
    var abiertas = cuotas.filter(function (q) { return q.estado !== "pagada"; });
    var atrasadas = abiertas.filter(function (q) { return q.estado === "atrasada"; });
    var vencidas = cuotas.filter(function (q) { return q.fecha.getTime() < hoy || q.estado === "pagada"; });
    var p = abiertas[0];
    return {
      cuotas: cuotas,
      proxima: p ? { fecha: p.fecha, monto: p.falta, n: p.n, de: p.de, venta: p.venta, atrasada: p.estado === "atrasada" } : null,
      vencido: atrasadas.reduce(function (s, q) { return s + q.falta; }, 0),
      diasAtraso: atrasadas.length ? Math.floor((hoy - atrasadas[0].fecha.getTime()) / DIA_MS) : 0,
      ciclos: vencidas.length,
      ciclosAlDia: vencidas.filter(function (q) { return q.aTiempo; }).length
    };
  }
  // Próxima cuota sin pagar (puede estar atrasada) entre todas las ventas con pago diferido
  function proximaCuota(compras, pagos, acuerdo) { return resumenCuotas(compras, pagos, acuerdo).proxima; }

  // ===================== Puntos Logabilim (dentro de cada almacén) =====================
  // Se ganan por ser buen pagador, no por comprar más. El negocio activa el programa (negocio.puntos) y el cliente se
  // une aceptando el reglamento (ficha.puntos.aceptadoEn). Los puntos se calculan con sus pagos reales:
  //   · cuota pagada a tiempo: 1 punto por cada $100 · pagada al menos 1 día antes del vencimiento: el doble
  //   · cada 4 cuotas seguidas al día: bono de 500 · cumpleaños: 300 de regalo · vecino recomendado que paga bien: 1.000 para los dos
  //   · Vecino de oro: puntos dobles en sus cuotas
  // Se canjean en la vitrina del mismo almacén (productos o descuentos): el canje deja un cupón con código para la caja.
  // negocio.puntos = { activo, desde, catalogo: [{ id, tipo: "producto"|"descuento", nombre, sku, emoji, foto, puntos, monto, stock, activo }] }
  // ficha.puntos = { aceptadoEn, canjes: [{ id, codigo, itemId, tipo, nombre, sku, puntos, monto, estado, creadoEn, venceEn, usadoEn, ventaId }] }
  // ficha.referidoPor = ID del cliente que lo recomendó
  var PUNTOS_REGLA = { porCada: 100, rachaCada: 4, rachaBono: 500, cumple: 300, referido: 1000, diasCupon: 15 };
  var NIVELES_PUNTOS = [
    { id: "vecino", nombre: "Vecino", desc: "El inicio: ganas puntos con cada pago a tiempo." },
    { id: "confianza", nombre: "Vecino de confianza", minGanados: 1000, minAlDia: 4, minPuntualidad: 0.75, desc: "Más cupo y más días para pagar (los otorga el almacén)." },
    { id: "oro", nombre: "Vecino de oro", minGanados: 5000, minAlDia: 12, minPuntualidad: 0.9, desc: "Puntos dobles, prioridad en pedidos para retirar y el cupo más alto." }
  ];
  function nivelPuntos(ganados, alDia, pagadas, diasAtraso) {
    var punt = pagadas ? alDia / pagadas : 0, n = "vecino";
    if (ganados >= 1000 && alDia >= 4 && punt >= 0.75) n = "confianza";
    if (ganados >= 5000 && alDia >= 12 && punt >= 0.9) n = "oro";
    // Un atraso actual baja el nivel mientras dure
    if (diasAtraso > 15) n = "vecino"; else if (diasAtraso > 0 && n === "oro") n = "confianza";
    return n;
  }
  // (21-nov-2026) Lo que el motor de confianza necesita de una relación negocio ↔ cliente (su ficha)
  function metricasFicha(f, hoy) {
    hoy = hoy || Date.now();
    var m = (f && f.movs) || {}, cuotas = estadoCuotas(m.compras, m.pagos, acuerdoActivo(f)).filter(function (q) { return !q.previa; });
    var vencidas = cuotas.filter(function (q) { return q.fecha.getTime() < hoy || q.estado === "pagada"; });
    var atrasadas = cuotas.filter(function (q) { return q.estado === "atrasada"; });
    var debido = vencidas.reduce(function (s, q) { return s + (Number(q.monto) || 0); }, 0), falta = vencidas.reduce(function (s, q) { return s + Math.max(0, Number(q.falta) || 0); }, 0);
    var compras90 = (m.compras || []).filter(function (x) { return (hoy - new Date(x.fecha).getTime()) / DIA_MS <= 90; }).length;
    return { cuotas: vencidas.map(function (q) { return { fecha: q.fecha.toISOString(), aTiempo: !!q.aTiempo }; }),
      diasAtraso: atrasadas.length ? Math.floor((hoy - atrasadas[0].fecha.getTime()) / DIA_MS) : 0,
      cupo: Number(f && f.monto) || 0, deuda: NUCLEO.deuda(m).deuda, debido: debido, pagadoDeVencido: debido - falta, desde: f && f.creadoEn, compras90: compras90 };
  }
  // Confianza de un negocio con su cliente (las promesas las cuenta el negocio: cumplidas e incumplidas)
  function confianzaDe(negocioId, clienteId, promesas) {
    var c = cache.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!f) return null;
    var m = metricasFicha(f);
    m.cumplidas = (promesas && promesas.cumplidas) || 0; m.incumplidas = (promesas && promesas.incumplidas) || 0;
    return NUCLEO.confianza(m);
  }
  // Score del cliente en la red: todas sus fichas vigentes. Lo ve completo el propio cliente; un negocio solo ve el
  // número y su tramo, y solo si el cliente comparte su reputación con la red.
  function scoreRedDe(clienteId, paraNegocio) {
    var c = cache.clientes[clienteId];
    if (!c) return null;
    if (paraNegocio && !(c.redReputacion && c.redReputacion.compartir)) return { compartido: false };
    var l = Object.keys(c.fichas || {}).filter(function (nid) { var f = c.fichas[nid]; return f && !f.eliminadoEn && cache.negocios[nid]; })
      .map(function (nid) { return metricasFicha(c.fichas[nid]); });
    var s = NUCLEO.scoreRed(l);
    s.compartido = true;
    if (paraNegocio) return { compartido: true, suficiente: s.suficiente, total: s.total, tramo: s.tramo, faltan: s.faltan, negocios: s.negocios };
    return s;
  }
  function cuotasALDia(f) {
    var m = f.movs || {};
    return estadoCuotas(m.compras, m.pagos, acuerdoActivo(f)).filter(function (q) { return q.estado === "pagada" && q.pagadaEn && q.real > 0; })
      .sort(function (a, b) { return a.pagadaEn - b.pagadaEn; });
  }
  function canjeVigente(cj) { return cj.estado === "usado" || (cj.estado === "pendiente" && new Date(cj.venceEn) > new Date()); }
  function puntosDe(negocioId, clienteId) {
    var n = cache.negocios[negocioId], c = cache.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!n || !f) return null;
    var prog = n.puntos || {}, p = f.puntos || {}, desde = p.aceptadoEn ? new Date(p.aceptadoEn) : null, ahora = new Date();
    var r = { activo: !!prog.activo, aceptado: !!desde, aceptadoEn: p.aceptadoEn || null, saldo: 0, ganados: 0, canjeados: 0, movimientos: [], canjes: copia(p.canjes || []),
      nivel: "vecino", racha: 0, alDia: 0, pagadas: 0, catalogo: copia((prog.catalogo || []).filter(function (x) { return x.activo !== false; })) };
    var todas = cuotasALDia(f), ev = [], nivel = "vecino", alDia = 0, pagadas = 0, racha = 0, ganados = 0;
    todas.forEach(function (q) {
      var cuenta = desde && q.pagadaEn >= desde;
      pagadas++;
      if (q.aTiempo) {
        alDia++; racha++;
        if (cuenta) {
          var antes = q.pagadaEn.getTime() <= q.fecha.getTime() - DIA_MS, fc = factorCampana(q.pagadaEn, n), pts = Math.floor(q.real / PUNTOS_REGLA.porCada) * (antes ? 2 : 1) * (nivel === "oro" ? 2 : 1) * fc;
          if (pts > 0) { ev.push({ fecha: q.pagadaEn, tipo: antes ? "antes" : "a-tiempo", puntos: pts, texto: (antes ? "Pago antes del vencimiento" : "Cuota pagada a tiempo") + " · " + pesosTxt0(q.monto) + (antes ? " · puntos dobles" : "") + (nivel === "oro" ? " · ×2 Vecino de oro" : "") + (fc > 1 ? " · ×" + fc + " Semana del buen pagador" : "") }); ganados += pts; }
          if (racha % PUNTOS_REGLA.rachaCada === 0) { ev.push({ fecha: q.pagadaEn, tipo: "racha", puntos: PUNTOS_REGLA.rachaBono, texto: "Bono por " + PUNTOS_REGLA.rachaCada + " cuotas seguidas al día" }); ganados += PUNTOS_REGLA.rachaBono; }
        }
      } else racha = 0;
      nivel = nivelPuntos(ganados, alDia, pagadas, 0);
    });
    if (desde) {
      // Cumpleaños desde que se unió
      if (c.nacimiento) for (var y = desde.getFullYear(); y <= ahora.getFullYear(); y++) {
        var cu = new Date(y + c.nacimiento.slice(4) + "T12:00:00");
        if (cu >= desde && cu <= ahora) { ev.push({ fecha: cu, tipo: "cumple", puntos: PUNTOS_REGLA.cumple, texto: "Regalo de cumpleaños 🎂" }); ganados += PUNTOS_REGLA.cumple; }
      }
      // Recomendaciones: cuando el vecino recomendado paga bien (2 cuotas a tiempo), ganan los dos
      var buenPagador = function (fx) { var l = cuotasALDia(fx).filter(function (q) { return q.aTiempo; }); return l.length >= 2 ? l[1].pagadaEn : null; };
      Object.keys(cache.clientes).forEach(function (k) {
        var o = cache.clientes[k], fo = o.fichas && o.fichas[negocioId];
        if (!fo || fo.referidoPor !== clienteId || fo.eliminadoEn) return;
        var cuando = buenPagador(fo);
        if (cuando && cuando >= desde) { ev.push({ fecha: cuando, tipo: "referido", puntos: PUNTOS_REGLA.referido, texto: "Recomendaste a " + o.nombre + ", que paga bien" }); ganados += PUNTOS_REGLA.referido; }
      });
      if (f.referidoPor && cache.clientes[f.referidoPor]) {
        var mio = buenPagador(f);
        if (mio && mio >= desde) { ev.push({ fecha: mio, tipo: "referido", puntos: PUNTOS_REGLA.referido, texto: "Llegaste recomendado por " + cache.clientes[f.referidoPor].nombre + " y pagas bien" }); ganados += PUNTOS_REGLA.referido; }
      }
      // Canjes (los cupones vencidos o cancelados devuelven los puntos)
      (p.canjes || []).forEach(function (cj) {
        if (canjeVigente(cj)) { ev.push({ fecha: new Date(cj.creadoEn), tipo: "canje", puntos: -cj.puntos, texto: "Canje: " + cj.nombre + (cj.estado === "usado" ? " (usado)" : " · cupón " + cj.codigo) }); r.canjeados += cj.puntos; }
      });
    }
    // (auditoría, punto 26) Si un abono o una compra se anuló, los puntos se recalculan solos (se cuentan solo pagos vigentes);
    // el cliente ve el ajuste anotado en su historial de puntos
    if (desde) {
      ((f.movs || {}).pagosAnulados || []).forEach(function (pa) { if (new Date(pa.anulado && pa.anulado.fecha) >= desde) ev.push({ fecha: new Date(pa.anulado.fecha), tipo: "ajuste", puntos: 0, texto: "Ajuste: se anuló el abono " + pa.id + " de " + pesosTxt0(pa.monto) + "; tus puntos se recalcularon sin ese pago" }); });
      (n.ventasAnuladas || []).forEach(function (a) { if (a.clienteId === clienteId && a.anulada && new Date(a.anulada.fecha) >= desde) ev.push({ fecha: new Date(a.anulada.fecha), tipo: "ajuste", puntos: 0, texto: "Ajuste: se anuló la compra " + (a.venta && a.venta.id) + "; tus cuotas y puntos se recalcularon" }); });
    }
    ev.sort(function (a, b) { return a.fecha - b.fecha; });
    var saldo = 0;
    ev.forEach(function (e) { saldo += e.puntos; e.saldo = saldo; e.fecha = e.fecha.toISOString(); });
    var rc = resumenCuotas((f.movs || {}).compras, (f.movs || {}).pagos, acuerdoActivo(f));
    r.ganados = ganados; r.saldo = Math.max(0, saldo); r.movimientos = ev.reverse(); r.alDia = alDia; r.pagadas = pagadas; r.racha = racha;
    r.nivel = nivelPuntos(ganados, alDia, pagadas, rc.diasAtraso || 0);
    // Cuánto falta para el siguiente nivel
    var sig = r.nivel === "vecino" ? NIVELES_PUNTOS[1] : r.nivel === "confianza" ? NIVELES_PUNTOS[2] : null;
    r.siguiente = sig ? { id: sig.id, nombre: sig.nombre, faltanPuntos: Math.max(0, sig.minGanados - ganados), faltanCuotas: Math.max(0, sig.minAlDia - alDia),
      progreso: Math.min(100, Math.round(Math.min(ganados / sig.minGanados, alDia / sig.minAlDia) * 100)) } : null;
    return r;
  }
  function duenoSesion(bd, negocioId) {
    var s = sesionActual(), n = bd.negocios[negocioId];
    if (!s || !n || !rutIgual(n.dueno.rut, s.dueno.rut)) throw new Error("Este negocio no es tuyo.");
    return n;
  }
  function activarPuntos(negocioId, activo) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId);
    n.puntos = Object.assign({ catalogo: [] }, n.puntos || {}, { activo: !!activo });
    if (activo && !n.puntos.desde) n.puntos.desde = new Date().toISOString();
    guardarBD(bd);
    return copia(n.puntos);
  }
  function guardarCatalogoPuntos(negocioId, items) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId);
    n.puntos = Object.assign({ activo: false }, n.puntos || {});
    n.puntos.catalogo = (items || []).slice(0, 60).map(function (x) {
      var o = { id: x.id || "PR" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 100), tipo: x.tipo === "descuento" ? "descuento" : "producto",
        nombre: String(x.nombre || "").trim().slice(0, 80), puntos: Math.max(1, Math.round(Number(x.puntos) || 0)), activo: x.activo !== false };
      if (o.tipo === "producto") { o.sku = String(x.sku || ""); o.emoji = x.emoji || "🎁"; if (x.foto) o.foto = String(x.foto).slice(0, 200000); }
      else o.monto = Math.max(1, Math.round(Number(x.monto) || 0));
      if (x.stock !== "" && x.stock != null && !isNaN(Number(x.stock))) o.stock = Math.max(0, Math.round(Number(x.stock)));
      return o;
    });
    guardarBD(bd);
    return copia(n.puntos.catalogo);
  }
  function aceptarPuntos(negocioId, clienteId) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!f || !n) throw new Error("No se encontró tu ficha en ese negocio.");
    if (!n.puntos || !n.puntos.activo) throw new Error("Este negocio aún no tiene el programa de puntos.");
    f.puntos = Object.assign({ canjes: [] }, f.puntos || {}, { aceptadoEn: new Date().toISOString() });
    agregarAviso(n, { tipo: "puntos", clienteId: c.id, texto: [c.nombre, c.apellido].join(" ").trim() + " (" + c.id + ") se unió a Puntos Logabilim aceptando el reglamento." });
    guardarBD(bd);
  }
  function codigoCanje(bd) {
    var usados = {}, L = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", cod;
    Object.keys(bd.clientes).forEach(function (k) { Object.keys(bd.clientes[k].fichas || {}).forEach(function (nid) { ((bd.clientes[k].fichas[nid].puntos || {}).canjes || []).forEach(function (x) { usados[x.codigo] = 1; }); }); });
    do { cod = "CJ-"; for (var i = 0; i < 6; i++) cod += L.charAt(Math.floor(Math.random() * L.length)); } while (usados[cod]);
    return cod;
  }
  function canjearPuntos(negocioId, clienteId, itemId) {
    var r = puntosDe(negocioId, clienteId);
    if (!r || !r.activo) throw new Error("Este negocio no tiene el programa de puntos activo.");
    if (!r.aceptado) throw new Error("Primero únete al programa aceptando el reglamento.");
    var bd = leerBD(), n = bd.negocios[negocioId], c = bd.clientes[clienteId], f = c.fichas[negocioId];
    var it = ((n.puntos || {}).catalogo || []).filter(function (x) { return x.id === itemId && x.activo !== false; })[0];
    if (!it) throw new Error("Ese premio ya no está en la vitrina.");
    if (it.stock != null && it.stock <= 0) throw new Error("Ese premio está agotado.");
    if (r.saldo < it.puntos) throw new Error("Te faltan " + (it.puntos - r.saldo) + " puntos para este canje.");
    var ahora = new Date(), vence = new Date(ahora.getTime() + PUNTOS_REGLA.diasCupon * DIA_MS);
    var cj = { id: "CN" + Date.now().toString(36).toUpperCase(), codigo: codigoCanje(bd), itemId: it.id, tipo: it.tipo, nombre: it.nombre, puntos: it.puntos,
      estado: "pendiente", creadoEn: ahora.toISOString(), venceEn: vence.toISOString() };
    if (it.tipo === "producto") cj.sku = it.sku || ""; else cj.monto = it.monto;
    if (it.stock != null) it.stock--;
    f.puntos = Object.assign({ canjes: [] }, f.puntos || {});
    f.puntos.canjes = (f.puntos.canjes || []).concat([cj]).slice(-100);
    agregarAviso(n, { tipo: "puntos", clienteId: c.id, texto: [c.nombre, c.apellido].join(" ").trim() + " (" + c.id + ") canjeó " + it.puntos + " puntos por «" + it.nombre + "». Cupón " + cj.codigo + " (vence el " + vence.getDate() + "/" + (vence.getMonth() + 1) + ")." });
    guardarBD(bd);
    return copia(cj);
  }
  function cancelarCanje(negocioId, clienteId, canjeId) {
    var bd = leerBD(), n = bd.negocios[negocioId], c = bd.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    var cj = f && f.puntos ? (f.puntos.canjes || []).filter(function (x) { return x.id === canjeId; })[0] : null;
    if (!cj || cj.estado !== "pendiente") throw new Error("Ese cupón ya no se puede cancelar.");
    cj.estado = "cancelado"; cj.canceladoEn = new Date().toISOString();
    var it = ((n.puntos || {}).catalogo || []).filter(function (x) { return x.id === cj.itemId; })[0];
    if (it && it.stock != null) it.stock++;
    guardarBD(bd);
    return copia(cj);
  }
  // Para la caja: el cupón de un canje por su código (solo si está vigente)
  function canjePorCodigo(negocioId, codigo) {
    var cod = String(codigo || "").trim().toUpperCase();
    if (!/^CJ-[A-Z0-9]{6}$/.test(cod)) return null;
    var ids = Object.keys(cache.clientes);
    for (var i = 0; i < ids.length; i++) {
      var f = (cache.clientes[ids[i]].fichas || {})[negocioId], cj = f && f.puntos ? (f.puntos.canjes || []).filter(function (x) { return x.codigo === cod; })[0] : null;
      if (cj) return { clienteId: ids[i], canje: copia(cj), vigente: cj.estado === "pendiente" && new Date(cj.venceEn) > new Date() };
    }
    // Cupón de la red: se ganó en otro almacén y se canjea en este
    for (var j = 0; j < ids.length; j++) {
      var fs = cache.clientes[ids[j]].fichas || {};
      for (var nid in fs) {
        var cr = ((fs[nid].puntos || {}).canjes || []).filter(function (x) { return x.codigo === cod && x.redNegocio === negocioId; })[0];
        if (cr) return { clienteId: ids[j], canje: copia(cr), vigente: cr.estado === "pendiente" && new Date(cr.venceEn) > new Date(), red: true, origen: nid };
      }
    }
    return null;
  }
  function usarCanje(negocioId, clienteId, codigo, ventaId) {
    var bd = leerBD(), c = bd.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    var cj = f && f.puntos ? (f.puntos.canjes || []).filter(function (x) { return x.codigo === codigo && !x.redNegocio; })[0] : null;
    // Cupón de la red: está en la ficha del almacén donde se ganaron los puntos
    if (!cj && c) Object.keys(c.fichas || {}).forEach(function (nid) { var x = ((c.fichas[nid].puntos || {}).canjes || []).filter(function (y) { return y.codigo === codigo && y.redNegocio === negocioId; })[0]; if (x) cj = x; });
    if (!cj || cj.estado !== "pendiente") return null;
    cj.estado = "usado"; cj.usadoEn = new Date().toISOString(); cj.ventaId = ventaId || "";
    agregarAviso(c, { tipo: "puntos", texto: "Usaste tu cupón " + codigo + " («" + cj.nombre + "») en la venta " + (ventaId || "") + ". ¡Gracias por ser buen pagador!" });
    guardarBD(bd);
    return copia(cj);
  }

  // (auditoría, punto 4) Al anular la venta en que se usó un cupón de canje, el canje se devuelve: vuelve a quedar
  // pendiente (si ya venció, sus puntos vuelven solos al saldo del cliente) y el cliente recibe el aviso
  function revertirCanje(negocioId, codigo, ventaId) {
    var bd = leerBD(), hecho = null;
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      Object.keys(c.fichas || {}).forEach(function (nid) {
        ((c.fichas[nid].puntos || {}).canjes || []).forEach(function (cj) {
          if (cj.codigo !== codigo || cj.estado !== "usado" || (ventaId && cj.ventaId !== ventaId)) return;
          if (nid !== negocioId && cj.redNegocio !== negocioId) return;
          cj.estado = "pendiente"; cj.devueltoEn = new Date().toISOString(); cj.ventaAnulada = cj.ventaId || ""; delete cj.usadoEn; delete cj.ventaId;
          var vencido = new Date(cj.venceEn) <= new Date();
          agregarAviso(c, { tipo: "canje", ref: { tipo: "canje", id: cj.codigo, negocioId: nid }, texto: "Se anuló la venta " + (cj.ventaAnulada || "") + " en que usaste tu cupón " + codigo + " («" + cj.nombre + "»). " +
            (vencido ? "Como el cupón ya venció, sus " + cj.puntos + " puntos volvieron a tu saldo." : "El cupón vuelve a estar disponible hasta el " + new Date(cj.venceEn).toLocaleDateString("es-CL") + ".") });
          hecho = copia(cj);
        });
      });
    });
    if (hecho) guardarBD(bd);
    return hecho;
  }

  // ===================== Saldo a favor del cliente (auditoría, punto 16) =====================
  // Si al anular o devolver una compra el cliente ya había pagado más de lo que debe, esa plata es suya: se le entrega en el
  // momento o queda guardada como saldo a favor, visible para él y usable en la caja como medio de pago «Saldo a favor».
  // ficha.saldoFavor = { saldo, movimientos: [{ id, fecha, monto (+ entra / − se usa), detalle, ref, por }] }
  function saldoFavorDe(negocioId, clienteId) {
    var c = cache.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    return f && f.saldoFavor ? copia(f.saldoFavor) : { saldo: 0, movimientos: [] };
  }
  function moverSaldoFavor(negocioId, clienteId, monto, detalle, ref, por) {
    var bd = leerBD(), c = bd.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null, n = bd.negocios[negocioId];
    if (!f || !n) throw new Error("No se encontró al cliente en este negocio.");
    monto = Math.round(Number(monto) || 0);
    if (!monto) return copia(f.saldoFavor || { saldo: 0, movimientos: [] });
    var sf = f.saldoFavor || { saldo: 0, movimientos: [] };
    if (sf.saldo + monto < 0) throw new Error("El saldo a favor del cliente es " + pesosTxt0(sf.saldo) + ": no alcanza para " + pesosTxt0(-monto) + ".");
    sf.saldo += monto;
    sf.movimientos = (sf.movimientos || []).concat([{ id: "SF" + Date.now().toString(36).toUpperCase(), fecha: new Date().toISOString(), monto: monto, detalle: String(detalle || "").slice(0, 200), ref: String(ref || "").slice(0, 40), por: String(por || "").slice(0, 60) }]).slice(-200);
    f.saldoFavor = sf;
    agregarAviso(c, { tipo: "saldo-favor", ref: { tipo: "saldo-favor", id: ref || "", negocioId: negocioId }, texto: (monto > 0 ? "Tienes " + pesosTxt0(monto) + " a tu favor en " + n.nombre + " (" + detalle + ")." : "Usaste " + pesosTxt0(-monto) + " de tu saldo a favor en " + n.nombre + " (" + detalle + ").") + " Saldo a favor: " + pesosTxt0(sf.saldo) + "." });
    guardarBD(bd);
    return copia(sf);
  }

  // ===================== Acuerdo de pago que se ajusta solo (auditoría, punto 25) =====================
  // Si se anula o devuelve una compra (o se anula un abono) que estaba dentro de un acuerdo de pago vigente, el plan se
  // recalcula con la deuda real: se recortan los últimos pagos (o se agrega lo que falte) y el cliente recibe las fechas y
  // montos nuevos. Así no quedan atrasos falsos por una deuda que ya no existe.
  function ajustarAcuerdo(negocioId, clienteId, motivo) {
    var bd = leerBD(), c = bd.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null, n = bd.negocios[negocioId];
    var a = f ? acuerdoActivo(f) : null;
    if (!a || !a.aprobadoEn) return null;
    var corte = new Date(a.aprobadoEn), m = f.movs || {};
    var fiadoAntes = (m.compras || []).filter(function (v) { return v && new Date(v.fecha) <= corte; }).reduce(function (s, v) { return s + (v.credito != null ? Number(v.credito) || 0 : (esFiadoMedio(v.medio) ? Number(v.total) || 0 : 0)); }, 0);
    var pagadoAntes = Math.min(Number(a.pagadoAntes) || 0, (m.pagos || []).filter(function (p) { return new Date(p.fecha) <= corte; }).reduce(function (s, p) { return s + (Number(p.monto) || 0); }, 0));
    var debe = Math.max(0, fiadoAntes - pagadoAntes), plan = a.plan || [], antes = plan.reduce(function (s, p) { return s + (Number(p.monto) || 0); }, 0);
    if (Math.round(debe) === Math.round(antes) && pagadoAntes === (Number(a.pagadoAntes) || 0)) return null;
    var nuevo = [], resto = debe;
    plan.forEach(function (p) { var x = Math.min(Number(p.monto) || 0, resto); if (x > 0) { nuevo.push({ fecha: p.fecha, monto: x }); resto -= x; } });
    if (resto > 0) nuevo = nuevo.concat(planAcuerdo(Object.assign({}, a, { inicio: "" }), resto, f.diaPago));   // la deuda subió: se agregan pagos al final
    a.historial = (a.historial || []).concat([{ fecha: new Date().toISOString(), quien: "sistema", accion: "ajuste", texto: (motivo || "Cambio en la deuda") + ": plan de " + pesosTxt0(antes) + " a " + pesosTxt0(debe) }]).slice(-30);
    a.plan = nuevo; a.pagadoAntes = pagadoAntes; a.deuda = debe;
    if (!nuevo.length) { a.estado = "cumplido"; a.cumplidoEn = new Date().toISOString(); }
    var prox = nuevo.filter(function (p) { return new Date(p.fecha) >= soloDia(new Date()); })[0];
    agregarAviso(c, { tipo: "acuerdo", ref: { tipo: "acuerdo", id: a.id, negocioId: negocioId }, texto: (n ? n.nombre : negocioId) + " ajustó tu acuerdo de pago porque " + String(motivo || "cambió tu deuda").toLowerCase() + ": ahora son " + nuevo.length + (nuevo.length === 1 ? " pago" : " pagos") + " por " + pesosTxt0(debe) +
      (prox ? "; el próximo es de " + pesosTxt0(prox.monto) + " el " + new Date(prox.fecha).getDate() + "/" + (new Date(prox.fecha).getMonth() + 1) : "") + "." });
    guardarBD(bd);
    return copia(a);
  }

  // ===================== Cupo que se gana =====================
  // El cupo sube solo por pagar al día: cada «cada» pagos seguidos a tiempo, +«monto» (hasta «tope», si hay). Si el cliente
  // está atrasado, el cupo queda congelado (no sube) hasta que se ponga al día; un pago atrasado reinicia la cuenta.
  // negocio.cupoGanado = { activo, monto, cada, tope, desde } · ficha.cupoGanado = { subidas: [{ fecha, de, a, pasos }] }
  var CUPO_GANADO_BASE = { monto: 5000, cada: 3, tope: 0 };
  function reglaCupoGanado(n) {
    var r = Object.assign({}, CUPO_GANADO_BASE, (n && n.cupoGanado) || {});
    r.activo = !!(n && n.cupoGanado && n.cupoGanado.activo);
    return r;
  }
  function cupoGanadoDe(negocioId, clienteId) {
    var n = cache.negocios[negocioId], c = cache.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!n || !f) return null;
    var r = reglaCupoGanado(n), subidas = (f.cupoGanado && f.cupoGanado.subidas) || [], ult = subidas[subidas.length - 1];
    // Se cuenta desde la última subida (con el avance que sobró) o desde que se activó el programa
    var desde = ult ? new Date(ult.fecha) : (r.desde ? new Date(r.desde) : null), racha = ult ? Number(ult.resto) || 0 : 0, ganadas = 0;
    cuotasALDia(f).forEach(function (q) {
      if (desde && q.pagadaEn <= desde) return;
      if (q.aTiempo) { racha++; if (racha >= r.cada) { ganadas++; racha = 0; } } else racha = 0;
    });
    var aplicadas = 0;
    var m = f.movs || {}, rc = resumenCuotas(m.compras, m.pagos, acuerdoActivo(f));
    var cupo = Number(f.monto) || 0, tope = Number(r.tope) || 0, sig = cupo + r.monto;
    if (tope > 0) sig = Math.min(sig, tope);
    return { activo: r.activo, regla: copia(r), cupo: cupo, racha: racha, faltan: Math.max(1, r.cada - racha), siguiente: sig,
      congelado: (rc.diasAtraso || 0) > 0 || !!f.inactivo, diasAtraso: rc.diasAtraso || 0, vencido: rc.vencido || 0,
      topeAlcanzado: tope > 0 && cupo >= tope, pendientes: Math.max(0, ganadas - aplicadas), ganadas: ganadas, subidas: copia(subidas) };
  }
  function configurarCupoGanado(negocioId, d) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), monto = Math.round(Number(d.monto) || 0), cada = Math.round(Number(d.cada) || 0), tope = Math.round(Number(d.tope) || 0);
    if (!(monto >= 1000)) throw new Error("Cada subida debe ser de al menos $1.000.");
    if (!(cada >= 1 && cada <= 24)) throw new Error("Indica cada cuántos pagos al día sube el cupo (1 a 24).");
    if (tope && tope < 10000) throw new Error("El tope debe ser de al menos $10.000 (o déjalo en 0 para no tener tope).");
    var antes = n.cupoGanado || {};
    n.cupoGanado = { activo: !!d.activo, monto: monto, cada: cada, tope: tope, desde: antes.desde || new Date().toISOString() };
    // Se cuenta desde que se activa: no hay subidas retroactivas por pagos anteriores
    if (d.activo && !antes.activo) n.cupoGanado.desde = new Date().toISOString();
    guardarBD(bd);
    return copia(n.cupoGanado);
  }
  // Lo dispara la página del negocio: aplica las subidas ganadas (una vez) y avisa al cliente
  function aplicarCupoGanado(negocioId) {
    var n0 = cache.negocios[negocioId];
    if (!n0 || !n0.cupoGanado || !n0.cupoGanado.activo) return [];
    var hechos = [];
    Object.keys(cache.clientes).forEach(function (k) {
      var f0 = (cache.clientes[k].fichas || {})[negocioId];
      if (!f0 || f0.eliminadoEn || f0.inactivo) return;
      var e = cupoGanadoDe(negocioId, k);
      if (e && e.pendientes > 0 && !e.congelado && !e.topeAlcanzado) hechos.push({ id: k, e: e });
    });
    if (!hechos.length) return [];
    var bd = leerBD(), n = bd.negocios[negocioId], out = [];
    hechos.forEach(function (h) {
      var c = bd.clientes[h.id], f = c.fichas[negocioId], de = Number(f.monto) || 0, tope = Number(h.e.regla.tope) || 0;
      if (f.montoContrato == null) f.montoContrato = baseContrato(f);
      var a = de + h.e.pendientes * h.e.regla.monto;
      if (tope > 0) a = Math.min(a, tope);
      // (auditoría, punto 18) Tampoco pasa el cupo máximo de las Condiciones del negocio
      var maxC = n.condiciones && Number(n.condiciones.cupoMaximo);
      if (maxC > 0) a = Math.max(de, Math.min(a, maxC));
      f.cupoGanado = { subidas: ((f.cupoGanado && f.cupoGanado.subidas) || []).concat([{ fecha: new Date().toISOString(), de: de, a: a, pasos: h.e.pendientes, resto: h.e.racha }]).slice(-40) };
      if (a <= de) return;
      f.monto = cupoDeFicha(f, n);
      cambioDeCupo(f, { de: de, a: f.monto, origen: "ganado", detalle: "Subida por pagar al día", por: "Sistema" });
      var nombre = [c.nombre, c.apellido].join(" ").trim();
      agregarAviso(c, { tipo: "cupo", texto: "¡Tu cupo subió! Por pagar al día, " + (n.nombre || negocioId) + " subió tu cupo de " + pesosTxt0(de) + " a " + pesosTxt0(a) + ". Sigue así." });
      agregarAviso(n, { tipo: "cupo", clienteId: c.id, texto: "Cupo que se gana: " + nombre + " (" + c.id + ") pagó al día y su cupo subió de " + pesosTxt0(de) + " a " + pesosTxt0(a) + "." });
      out.push({ clienteId: c.id, de: de, a: a });
    });
    guardarBD(bd);
    return out;
  }

  // ===================== Libreta familiar: pago a distancia y reglas del fiado =====================
  // El cliente (o el negocio) crea un enlace secreto para un familiar. Con él, el familiar —desde cualquier lugar y sin cuenta—
  // ve cuánto se debe, paga por transferencia y avisa el pago (el negocio lo confirma al ver la plata), y puede poner
  // reglas al fiado que él paga (qué se puede fiar y qué no). La caja hace cumplir las reglas.
  // ficha.familia = { token, activo, creadoEn, por, pagos: [{ id, nombre, relacion, monto, fecha, nota, estado, resueltoEn, pagoId }],
  //   reglas: { activo, categorias: [..], sinAlcohol, sinTabaco, tope, pagador, relacion, fecha, por } }
  // negocio.transferencia = { titular, rut, banco, tipo, numero, correo }
  var CATEGORIAS_FAMILIA = ["ABARROTES", "LÁCTEOS", "PANADERÍA", "CARNES Y PESCADOS", "FRUTAS Y VERDURAS", "FARMACIA Y REMEDIOS", "GAS Y COMBUSTIBLE", "ASEO Y LIMPIEZA", "BEBIDAS", "SNACKS Y DULCES"];
  function tokenAzar(n) {
    var L = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", a = new Uint8Array(n), s = "";
    crypto.getRandomValues(a);
    for (var i = 0; i < n; i++) s += L.charAt(a[i] % L.length);
    return s;
  }
  function fichaDe(bd, negocioId, clienteId) {
    var c = bd.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!f || f.eliminadoEn) throw new Error("No se encontró al cliente en ese negocio.");
    return { c: c, f: f, n: bd.negocios[negocioId] };
  }
  function familiaDe(negocioId, clienteId) {
    var c = cache.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    return f && f.familia ? copia(f.familia) : null;
  }
  // quien: "cliente" | "negocio". Si ya hay un enlace activo, se devuelve el mismo
  function crearLinkFamilia(negocioId, clienteId, quien) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId), fa = x.f.familia || {};
    if (!fa.token || !fa.activo) { fa.token = tokenAzar(22); fa.activo = true; fa.creadoEn = new Date().toISOString(); fa.por = quien === "negocio" ? "negocio" : "cliente"; }
    x.f.familia = Object.assign({ pagos: [] }, fa);
    guardarBD(bd);
    return copia(x.f.familia);
  }
  // Desactiva el enlace (deja de funcionar; uno nuevo tendrá otra dirección). Las reglas siguen vigentes.
  function desactivarLinkFamilia(negocioId, clienteId) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId);
    if (x.f.familia) { x.f.familia.activo = false; x.f.familia.token = ""; }
    guardarBD(bd);
  }
  function buscarToken(token) {
    var t = String(token || "").trim();
    if (!/^[A-Za-z0-9]{16,40}$/.test(t)) return null;
    var ids = Object.keys(cache.clientes);
    for (var i = 0; i < ids.length; i++) {
      var c = cache.clientes[ids[i]], fs = c.fichas || {};
      for (var nid in fs) if (fs[nid] && fs[nid].familia && fs[nid].familia.activo && fs[nid].familia.token === t && !fs[nid].eliminadoEn && cache.negocios[nid]) return { clienteId: c.id, negocioId: nid };
    }
    return null;
  }
  function categoriasNegocio(n) {
    var l = CATEGORIAS_FAMILIA.slice();
    (n.inventario || []).forEach(function (p) { var k = String(p.categoria || "").trim().toUpperCase(); if (k && l.indexOf(k) < 0 && !/ALCOH|CIGARR|TABACO/.test(k)) l.push(k); });
    return l;
  }
  // Lo que ve el familiar con el enlace: lo mínimo para pagar (sin RUT, teléfono ni detalle de compras)
  function libretaPorToken(token) {
    var u = buscarToken(token);
    if (!u) return null;
    var c = cache.clientes[u.clienteId], f = c.fichas[u.negocioId], n = cache.negocios[u.negocioId], m = f.movs || {};
    var rc = resumenCuotas(m.compras, m.pagos, acuerdoActivo(f)), deuda = deudaDeFicha(f).deuda, fa = f.familia || {};
    var porConfirmar = (fa.pagos || []).filter(function (p) { return p.estado === "por-confirmar"; });
    return { negocio: { id: n.id, nombre: n.nombre, comuna: n.comuna || "", direccion: n.direccion || "", telefono: n.telefono || (n.dueno && n.dueno.telefono) || "", transferencia: copia(n.transferencia || null) },
      cliente: { nombre: c.nombre, inicial: String(c.apellido || "").charAt(0) },
      deuda: deuda, vencido: deuda > 0 ? rc.vencido : 0, proxima: deuda > 0 && rc.proxima ? { fecha: rc.proxima.fecha.toISOString(), monto: rc.proxima.monto, atrasada: rc.proxima.atrasada } : null,
      porConfirmar: porConfirmar.reduce(function (s, p) { return s + p.monto; }, 0),
      pagos: copia((fa.pagos || []).slice(-10).reverse()), reglas: copia(fa.reglas || null), categorias: categoriasNegocio(n) };
  }
  function avisarPagoFamiliar(token, d) {
    var u = buscarToken(token);
    if (!u) throw new Error("Este enlace ya no está activo. Pide uno nuevo.");
    var bd = leerBD(), x = fichaDe(bd, u.negocioId, u.clienteId), deuda = deudaDeFicha(x.f).deuda;   // (auditoría, punto 31) la deuda de este momento
    var nombre = String(d.nombre || "").trim().slice(0, 60), relacion = String(d.relacion || "").trim().slice(0, 30), monto = Math.round(Number(d.monto) || 0);
    if (nombre.length < 2) throw new Error("Escribe tu nombre para que sepan quién pagó.");
    if (!(monto >= 100)) throw new Error("Indica el monto que transferiste.");
    var fa = x.f.familia, pend = (fa.pagos || []).filter(function (p) { return p.estado === "por-confirmar"; }).reduce(function (s, p) { return s + p.monto; }, 0);
    if (monto + pend > deuda) throw new Error("El monto supera lo que se debe (" + pesosTxt0(Math.max(0, deuda - pend)) + (pend ? ", descontando los pagos por confirmar" : "") + ").");
    var p = { id: "PF" + Date.now().toString(36).toUpperCase(), nombre: nombre, relacion: relacion, monto: monto, fecha: new Date().toISOString(), nota: String(d.nota || "").trim().slice(0, 140), estado: "por-confirmar" };
    fa.pagos = (fa.pagos || []).concat([p]).slice(-60);
    var quien = nombre + (relacion ? " (" + relacion + ")" : ""), cli = [x.c.nombre, x.c.apellido].join(" ").trim();
    agregarAviso(x.n, { tipo: "pago-familiar", clienteId: x.c.id, texto: quien + " avisó una transferencia de " + pesosTxt0(monto) + " para pagar la libreta de " + cli + " (" + x.c.id + "). Revisa tu cuenta y confírmala en «Libreta familiar»." });
    agregarAviso(x.c, { tipo: "pago-familiar", texto: quien + " avisó que transfirió " + pesosTxt0(monto) + " para tu libreta en " + (x.n.nombre || u.negocioId) + ". Se descontará cuando el negocio confirme la transferencia." });
    guardarBD(bd);
    return copia(p);
  }
  // estado: "confirmado" (el negocio recibió la plata y registró el pago) | "rechazado" (no llegó)
  function resolverPagoFamiliar(negocioId, clienteId, pagoFamId, estado, pagoId) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId), p = ((x.f.familia || {}).pagos || []).filter(function (y) { return y.id === pagoFamId; })[0];
    if (!p || p.estado !== "por-confirmar") throw new Error("Ese aviso de pago ya fue revisado.");
    p.estado = estado === "confirmado" ? "confirmado" : "rechazado"; p.resueltoEn = new Date().toISOString();
    if (pagoId) p.pagoId = pagoId;
    var quien = p.nombre + (p.relacion ? " (" + p.relacion + ")" : "");
    agregarAviso(x.c, { tipo: "pago-familiar", texto: p.estado === "confirmado"
      ? "¡" + quien + " pagó " + pesosTxt0(p.monto) + " de tu libreta en " + (x.n.nombre || negocioId) + "! El negocio confirmó la transferencia y ya se descontó de tu deuda."
      : (x.n.nombre || negocioId) + " no encontró la transferencia de " + pesosTxt0(p.monto) + " que avisó " + quien + ". Si se hizo, muéstrale el comprobante al negocio." });
    guardarBD(bd);
    return copia(p);
  }
  // Reglas del fiado. Las pone quien paga: el familiar (con el enlace) o el negocio en su nombre. ref = { token } o { negocioId, clienteId }
  function guardarReglasFamilia(ref, r, quien) {
    var u = ref.token ? buscarToken(ref.token) : { negocioId: ref.negocioId, clienteId: ref.clienteId };
    if (!u) throw new Error("Este enlace ya no está activo. Pide uno nuevo.");
    var bd = leerBD(), x = fichaDe(bd, u.negocioId, u.clienteId), fa = x.f.familia = Object.assign({ pagos: [] }, x.f.familia || {});
    var cli = [x.c.nombre, x.c.apellido].join(" ").trim();
    if (!r || r.activo === false) {
      fa.reglas = { activo: false, quitadas: new Date().toISOString(), por: quien };
      agregarAviso(x.c, { tipo: "reglas", texto: "Se quitaron las reglas de la familia para tu fiado en " + (x.n.nombre || u.negocioId) + "." });
      if (quien !== "negocio") agregarAviso(x.n, { tipo: "reglas", clienteId: x.c.id, texto: "Se quitaron las reglas de la familia del fiado de " + cli + " (" + x.c.id + ")." });
      guardarBD(bd); return copia(fa.reglas);
    }
    var cats = (r.categorias || []).map(function (k) { return String(k).trim().toUpperCase(); }).filter(function (k) { return k && !/ALCOH|CIGARR|TABACO/.test(k); }).slice(0, 30);
    if (!cats.length) throw new Error("Marca al menos una categoría que se pueda fiar.");
    var pagador = String(r.pagador || "").trim().slice(0, 60);
    if (quien === "familiar" && pagador.length < 2) throw new Error("Escribe tu nombre: las reglas quedan a nombre de quien paga.");
    fa.reglas = { activo: true, categorias: cats, sinAlcohol: r.sinAlcohol !== false, sinTabaco: r.sinTabaco !== false, tope: Math.max(0, Math.round(Number(r.tope) || 0)),
      pagador: pagador || "El negocio, a pedido de la familia", relacion: String(r.relacion || "").trim().slice(0, 30), fecha: new Date().toISOString(), por: quien };
    var txt = "fiar solo " + cats.map(function (k) { return k.toLowerCase(); }).join(", ") + (fa.reglas.sinAlcohol ? "; sin alcohol" : "") + (fa.reglas.sinTabaco ? "; sin cigarros" : "") + (fa.reglas.tope ? "; hasta " + pesosTxt0(fa.reglas.tope) + " por compra" : "");
    agregarAviso(x.c, { tipo: "reglas", texto: fa.reglas.pagador + (fa.reglas.relacion ? " (" + fa.reglas.relacion + ")" : "") + " puso reglas a tu fiado en " + (x.n.nombre || u.negocioId) + ": " + txt + ". La caja las aplica en cada compra fiada." });
    if (quien !== "negocio") agregarAviso(x.n, { tipo: "reglas", clienteId: x.c.id, texto: "Reglas de la familia para el fiado de " + cli + " (" + x.c.id + "): " + txt + ". La caja las aplicará sola." });
    guardarBD(bd);
    return copia(fa.reglas);
  }
  function guardarTransferencia(negocioId, t) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), s = function (v, m) { return String(v || "").trim().slice(0, m); };
    var o = { titular: s(t.titular, 80), rut: s(t.rut, 14), banco: s(t.banco, 60), tipo: s(t.tipo, 30), numero: s(t.numero, 30), correo: s(t.correo, 120) };
    if (!o.titular || !o.banco || !o.numero) throw new Error("Completa al menos el titular, el banco y el número de cuenta.");
    n.transferencia = o;
    guardarBD(bd);
    return copia(o);
  }

  // ===================== Canasta fija del barrio =====================
  // Una canasta programada (pan, leche…) que se anota sola como fiado los días elegidos y se paga junta en el día de pago.
  // ficha.canasta = { estado: "propuesta"|"activa"|"pausada", items: [{ sku, nombre, cantidad }], dias: [0-6], creadaEn, por,
  //   aceptadaEn, ultima: "AAAA-MM-DD", entregas: [{ dia, ventaId, total, entregada, entregadaEn }] }
  function guardarCanasta(negocioId, clienteId, d, quien) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId), antes = x.f.canasta || {};
    var items = (d.items || []).map(function (it) { return { sku: String(it.sku || ""), nombre: String(it.nombre || "").slice(0, 80), cantidad: Math.max(0.1, Math.round((Number(it.cantidad) || 1) * 100) / 100) }; })
      .filter(function (it) { return it.sku; }).slice(0, 25);
    var dias = (d.dias || []).map(Number).filter(function (k) { return k >= 0 && k <= 6; });
    if (!items.length) throw new Error("Agrega al menos un producto a la canasta.");
    if (!dias.length) throw new Error("Elige qué días se arma la canasta.");
    var activa = quien === "cliente" || !!d.autorizada;
    // (19-nov-2026) Horario de retiro: el negocio la prepara con un margen antes y la guarda un margen después.
    // Si no se retira dentro de ese plazo, se disuelve y el negocio puede vender esos productos a otra persona.
    var hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(d.hora || "")) ? String(d.hora) : (antes.hora || "");
    var hasta = d.hasta && /^\d{4}-\d{2}-\d{2}$/.test(String(d.hasta)) ? String(d.hasta) : (antes.hasta || "");
    x.f.canasta = { estado: activa ? "activa" : "propuesta", items: items, dias: dias, hora: hora, hasta: hasta,
      creadaEn: antes.creadaEn || new Date().toISOString(), modificadaEn: new Date().toISOString(), por: quien,
      aceptadaEn: activa ? new Date().toISOString() : "", autorizadaPor: quien === "negocio" && d.autorizada ? "negocio (el cliente lo autorizó en el local)" : "", ultima: antes.ultima || "", entregas: antes.entregas || [] };
    var cli = [x.c.nombre, x.c.apellido].join(" ").trim(), txt = items.map(function (it) { return it.cantidad + " " + it.nombre; }).join(", ") + " · " + dias.map(function (k) { return DIAS_SEMANA[k]; }).join(", ");
    if (quien === "cliente") agregarAviso(x.n, { tipo: "canasta", clienteId: x.c.id, texto: cli + " (" + x.c.id + ") programó su canasta fija: " + txt + ". Se anota sola como fiado esos días." });
    else if (activa) agregarAviso(x.c, { tipo: "canasta", texto: (x.n.nombre || negocioId) + " programó tu canasta fija: " + txt + ". Se anota como fiado esos días y la pagas junta en tu día de pago." });
    else agregarAviso(x.c, { tipo: "canasta", texto: (x.n.nombre || negocioId) + " te propone una canasta fija: " + txt + ". Acéptala en «Mi canasta fija»." });
    guardarBD(bd);
    return copia(x.f.canasta);
  }
  // accion: "aceptar" | "rechazar" | "pausar" | "reanudar" | "quitar"
  function accionCanasta(negocioId, clienteId, accion, quien) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId), k = x.f.canasta;
    if (!k) throw new Error("No hay canasta fija.");
    var cli = [x.c.nombre, x.c.apellido].join(" ").trim(), neg = x.n.nombre || negocioId;
    if (accion === "aceptar") { if (k.estado !== "propuesta" || quien !== "cliente") throw new Error("La propuesta la acepta el cliente."); k.estado = "activa"; k.aceptadaEn = new Date().toISOString(); agregarAviso(x.n, { tipo: "canasta", clienteId: x.c.id, texto: cli + " (" + x.c.id + ") aceptó su canasta fija." }); }
    else if (accion === "rechazar" || accion === "quitar") {
      delete x.f.canasta;
      if (quien === "cliente") agregarAviso(x.n, { tipo: "canasta", clienteId: x.c.id, texto: cli + " (" + x.c.id + ") " + (accion === "rechazar" ? "no aceptó" : "quitó") + " su canasta fija." });
      else agregarAviso(x.c, { tipo: "canasta", texto: neg + " quitó tu canasta fija." });
    } else if (accion === "pausar" || accion === "reanudar") {
      if (k.estado === "propuesta") throw new Error("Primero se debe aceptar la canasta.");
      k.estado = accion === "pausar" ? "pausada" : "activa";
      if (quien === "cliente") agregarAviso(x.n, { tipo: "canasta", clienteId: x.c.id, texto: cli + " (" + x.c.id + ") " + (accion === "pausar" ? "pausó" : "reanudó") + " su canasta fija." });
      else agregarAviso(x.c, { tipo: "canasta", texto: neg + " " + (accion === "pausar" ? "pausó" : "reanudó") + " tu canasta fija." });
    }
    guardarBD(bd);
    return x.f.canasta ? copia(x.f.canasta) : null;
  }
  function anotarCanasta(negocioId, clienteId, dia, v) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId), k = x.f.canasta;
    if (!k) return;
    k.ultima = dia;
    if (v) k.entregas = (k.entregas || []).concat([{ dia: dia, ventaId: v.id || "", total: v.total || 0, entregada: false, nota: v.nota || "" }]).slice(-60);
    guardarBD(bd);
  }
  function entregarCanasta(negocioId, clienteId, ventaId) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId), e = ((x.f.canasta || {}).entregas || []).filter(function (y) { return y.ventaId === ventaId; })[0];
    if (!e) throw new Error("No se encontró esa canasta.");
    e.entregada = true; e.entregadaEn = new Date().toISOString();
    agregarAviso(x.c, { tipo: "canasta", texto: "Tu canasta fija del " + e.dia.split("-").reverse().join("/") + " (" + pesosTxt0(e.total) + ") fue entregada por " + (x.n.nombre || negocioId) + "." });
    guardarBD(bd);
  }
  // (19-nov-2026) La canasta de ese día no se retiró dentro del plazo: se disuelve y queda anotado
  function marcarCanastaDisuelta(negocioId, clienteId, dia) {
    var bd = leerBD(), x = fichaDe(bd, negocioId, clienteId), e = ((x.f.canasta || {}).entregas || []).filter(function (y) { return y.dia === dia; })[0];
    if (!e || e.entregada) return;
    e.disuelta = true; e.disueltaEn = new Date().toISOString();
    guardarBD(bd);
  }
  // Aviso al negocio (el equivalente de avisarCliente)
  function avisarNegocio(negocioId, aviso) {
    var bd = leerBD(), n = bd.negocios[negocioId];
    if (!n) return;
    agregarAviso(n, aviso || {});
    guardarBD(bd);
  }

  // ===================== Cuenta colectiva (club, olla común, junta de vecinos) =====================
  // Una cuenta del negocio donde varios compran y varios pagan. negocio.colectivas = { CO…: { id, nombre, tipo, cupo, creadaEn,
  //   miembros: [{ clienteId, nombre, rol: "compra"|"paga"|"ambos" }], compras: [{ id, fecha, monto, detalle, por, nombrePor }],
  //   pagos: [{ id, fecha, monto, medio, por, nombrePor }], cerrada } }
  var TIPOS_COLECTIVA = { club: "Club deportivo", olla: "Olla común", junta: "Junta de vecinos", otra: "Otra organización" };
  function resumenColectiva(k) {
    var o = copia(k), comp = (o.compras || []).reduce(function (s, x) { return s + x.monto; }, 0), pag = (o.pagos || []).reduce(function (s, x) { return s + x.monto; }, 0);
    o.compras = o.compras || []; o.pagos = o.pagos || []; o.miembros = o.miembros || [];
    o.totalCompras = comp; o.totalPagos = pag; o.saldo = Math.max(0, comp - pag); o.disponible = Math.max(0, (Number(o.cupo) || 0) - o.saldo);
    o.porMiembro = {};
    o.miembros.forEach(function (m) { o.porMiembro[m.clienteId] = { compro: 0, pago: 0 }; });
    o.compras.forEach(function (x) { if (o.porMiembro[x.por]) o.porMiembro[x.por].compro += x.monto; });
    o.pagos.forEach(function (x) { if (o.porMiembro[x.por]) o.porMiembro[x.por].pago += x.monto; });
    return o;
  }
  function colectivasDe(negocioId) {
    var n = cache.negocios[negocioId];
    return Object.keys((n && n.colectivas) || {}).map(function (k) { return resumenColectiva(n.colectivas[k]); }).sort(function (a, b) { return String(b.creadaEn).localeCompare(String(a.creadaEn)); });
  }
  function colectivasDeCliente(clienteId) {
    var out = [];
    Object.keys(cache.negocios).forEach(function (nid) {
      var n = cache.negocios[nid];
      Object.keys(n.colectivas || {}).forEach(function (k) {
        var o = n.colectivas[k];
        if (!o.cerrada && (o.miembros || []).some(function (m) { return m.clienteId === clienteId; })) { var r = resumenColectiva(o); r.negocioId = nid; r.negocioNombre = n.nombre; out.push(r); }
      });
    });
    return out;
  }
  function guardarColectiva(negocioId, d) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), nombre = String(d.nombre || "").trim().slice(0, 60), cupo = Math.round(Number(d.cupo) || 0);
    if (nombre.length < 3) throw new Error("Escribe el nombre de la organización (ej.: Olla común Villa Esperanza).");
    if (!TIPOS_COLECTIVA[d.tipo]) throw new Error("Elige el tipo de cuenta.");
    if (!(cupo >= 1000)) throw new Error("El cupo de la cuenta debe ser de al menos $1.000.");
    var maxC = n.condiciones && Number(n.condiciones.cupoMaximo);
    if (maxC > 0 && cupo > maxC) throw new Error("El cupo de la cuenta supera el cupo máximo de tus Condiciones de pago diferido (" + pesosTxt0(maxC) + ").");
    // (auditoría, punto 37) Solo clientes vigentes: un cliente archivado no puede ser integrante
    var miembros = (d.miembros || []).filter(function (m) { var f = bd.clientes[m.clienteId] && bd.clientes[m.clienteId].fichas[negocioId]; return f && !f.eliminadoEn; }).map(function (m) {
      var c = bd.clientes[m.clienteId]; return { clienteId: c.id, nombre: [c.nombre, c.apellido].join(" ").trim(), rol: m.rol === "compra" || m.rol === "paga" ? m.rol : "ambos" };
    });
    if (miembros.length < 2) throw new Error("Una cuenta colectiva necesita al menos 2 integrantes.");
    if (!miembros.some(function (m) { return m.rol !== "paga"; })) throw new Error("Al menos un integrante debe poder comprar.");
    if (!miembros.some(function (m) { return m.rol !== "compra"; })) throw new Error("Al menos un integrante debe poder pagar.");
    n.colectivas = n.colectivas || {};
    var id = d.id && n.colectivas[d.id] ? d.id : "CO" + Date.now().toString(36).toUpperCase(), antes = n.colectivas[id] || {};
    var nuevos = miembros.filter(function (m) { return !(antes.miembros || []).some(function (y) { return y.clienteId === m.clienteId; }); });
    n.colectivas[id] = { id: id, nombre: nombre, tipo: d.tipo, cupo: cupo, miembros: miembros, compras: antes.compras || [], pagos: antes.pagos || [], creadaEn: antes.creadaEn || new Date().toISOString(), cerrada: false,
      exMiembros: (antes.exMiembros || []).concat((antes.miembros || []).filter(function (y) { return !miembros.some(function (m) { return m.clienteId === y.clienteId; }); })).slice(-50) };
    if (antes.cupo && antes.cupo !== cupo) miembros.forEach(function (m) { var c = bd.clientes[m.clienteId]; if (c && c.cuenta) agregarAviso(c, { tipo: "colectiva", ref: { tipo: "colectiva", id: id, negocioId: negocioId }, texto: "El cupo de la cuenta colectiva «" + nombre + "» en " + (n.nombre || negocioId) + " cambió de " + pesosTxt0(antes.cupo) + " a " + pesosTxt0(cupo) + "." }); });
    var ROL = { compra: "puedes comprar", paga: "puedes pagar", ambos: "puedes comprar y pagar" };
    nuevos.forEach(function (m) { var c = bd.clientes[m.clienteId]; if (c.cuenta) agregarAviso(c, { tipo: "colectiva", texto: (n.nombre || negocioId) + " te sumó a la cuenta colectiva «" + nombre + "» (" + TIPOS_COLECTIVA[d.tipo] + "): " + ROL[m.rol] + ". Mírala en «Cuentas colectivas»." }); });
    guardarBD(bd);
    return resumenColectiva(n.colectivas[id]);
  }
  // tipo: "compra" | "pago"
  function movColectiva(negocioId, colId, tipo, d) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), k = (n.colectivas || {})[colId];
    if (!k || k.cerrada) throw new Error("No se encontró la cuenta colectiva.");
    var m = (k.miembros || []).filter(function (y) { return y.clienteId === d.por; })[0], monto = Math.round(Number(d.monto) || 0), r = resumenColectiva(k);
    if (!m) throw new Error("Elige qué integrante " + (tipo === "compra" ? "compra" : "paga") + ".");
    // (auditoría, punto 37) En cada compra o pago se revisa que el integrante siga vigente en el negocio
    var fm = bd.clientes[m.clienteId] && bd.clientes[m.clienteId].fichas[negocioId];
    if (!fm || fm.eliminadoEn) throw new Error(m.nombre + " ya no es cliente vigente del negocio: no puede comprar ni pagar en esta cuenta.");
    if (tipo === "compra" && fm.inactivo) throw new Error(m.nombre + " está inactivo: no puede comprar fiado en la cuenta.");
    if (!(monto > 0)) throw new Error("Indica un monto mayor a $0.");
    if (tipo === "compra") {
      if (m.rol === "paga") throw new Error(m.nombre + " solo puede pagar en esta cuenta, no comprar.");
      if (monto > r.disponible) throw new Error("La compra supera el cupo disponible de la cuenta (" + pesosTxt0(r.disponible) + ").");
      k.compras = (k.compras || []).concat([{ id: "CC" + Date.now().toString(36).toUpperCase(), fecha: new Date().toISOString(), monto: monto, detalle: String(d.detalle || "").trim().slice(0, 120), por: m.clienteId, nombrePor: m.nombre, items: d.items || [], ventaId: d.ventaId || "" }]).slice(-300);
      if (!d.items) delete k.compras[k.compras.length - 1].items;
      if (!d.ventaId) delete k.compras[k.compras.length - 1].ventaId;
    } else {
      if (m.rol === "compra") throw new Error(m.nombre + " solo puede comprar en esta cuenta, no pagar.");
      if (monto > r.saldo) throw new Error("El pago supera la deuda de la cuenta (" + pesosTxt0(r.saldo) + ").");
      // (auditoría, punto 32) El pago entra a la caja del turno como un abono (queda con quién lo recibió)
      k.pagos = (k.pagos || []).concat([{ id: "CP" + Date.now().toString(36).toUpperCase(), fecha: new Date().toISOString(), monto: monto, medio: String(d.medio || "Efectivo").slice(0, 30), por: m.clienteId, nombrePor: m.nombre, recibidoPor: String(d.recibidoPor || "").slice(0, 60) }]).slice(-300);
    }
    var r2 = resumenColectiva(k), txt = "Cuenta «" + k.nombre + "» en " + (n.nombre || negocioId) + ": " + m.nombre + (tipo === "compra" ? " compró " : " pagó ") + pesosTxt0(monto) + ". Deuda de la cuenta: " + pesosTxt0(r2.saldo) + ".";
    (k.miembros || []).forEach(function (y) { var c = bd.clientes[y.clienteId]; if (c && c.cuenta) agregarAviso(c, { tipo: "colectiva", texto: txt }); });
    guardarBD(bd);
    return r2;
  }
  function cerrarColectiva(negocioId, colId) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), k = (n.colectivas || {})[colId];
    if (!k) throw new Error("No se encontró la cuenta colectiva.");
    if (resumenColectiva(k).saldo > 0) throw new Error("La cuenta todavía tiene deuda: se puede cerrar cuando quede en $0.");
    k.cerrada = true; k.cerradaEn = new Date().toISOString();
    guardarBD(bd);
  }

  // ===================== Panel de fidelización (para el dueño) =====================
  // Por mes: cuánto «costaron» los canjes de puntos, cuánto pagaron a tiempo los clientes y la morosidad
  // (parte de lo que vencía en el mes que no se pagó a tiempo).
  function claveMes(f) { return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0"); }
  function fidelizacionDe(negocioId) {
    var n = cache.negocios[negocioId];
    if (!n) return null;
    var ahora = new Date(), meses = {}, orden = [];
    for (var i = 5; i >= 0; i--) { var f = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1); var k = claveMes(f); meses[k] = { clave: k, inicio: f, vence: 0, tarde: 0, aTiempo: 0, canjes: 0, canjeValor: 0, canjePuntos: 0 }; orden.push(k); }
    var precio = {};
    (n.inventario || []).forEach(function (p) { precio[p.sku] = Number(p.valor) || 0; });
    var desde = n.puntos && n.puntos.desde ? new Date(n.puntos.desde) : null, antes = { vence: 0, tarde: 0 };
    var ini3 = desde ? new Date(desde.getFullYear(), desde.getMonth() - 3, 1) : null, fin3 = desde ? new Date(desde.getFullYear(), desde.getMonth(), 1) : null;
    Object.keys(cache.clientes).forEach(function (cid) {
      var fi = (cache.clientes[cid].fichas || {})[negocioId];
      if (!fi || fi.eliminadoEn) return;
      var m = fi.movs || {};
      estadoCuotas(m.compras, m.pagos, acuerdoActivo(fi)).forEach(function (q) {
        var vencida = q.fecha.getTime() < ahora.getTime(), tarde = vencida && !q.aTiempo;
        var mm = meses[claveMes(q.fecha)];
        if (mm && vencida) { mm.vence += q.monto; if (tarde) mm.tarde += q.monto; }
        if (q.aTiempo && q.pagadaEn) { var mp = meses[claveMes(q.pagadaEn)]; if (mp) mp.aTiempo += q.monto; }
        if (ini3 && vencida && q.fecha >= ini3 && q.fecha < fin3) { antes.vence += q.monto; if (tarde) antes.tarde += q.monto; }
      });
      ((fi.puntos || {}).canjes || []).forEach(function (cj) {
        if (cj.estado !== "usado" || !cj.usadoEn) return;
        var mc = meses[claveMes(new Date(cj.usadoEn))];
        if (!mc) return;
        mc.canjes++; mc.canjePuntos += cj.puntos || 0; mc.canjeValor += cj.tipo === "descuento" ? Number(cj.monto) || 0 : precio[cj.sku] || 0;
      });
    });
    var lista = orden.map(function (k) { var x = meses[k]; x.morosidad = x.vence ? Math.round(x.tarde / x.vence * 1000) / 10 : null; x.inicio = x.inicio.toISOString(); return x; });
    return { meses: lista, programaDesde: desde ? desde.toISOString() : null, antes: antes.vence ? Math.round(antes.tarde / antes.vence * 1000) / 10 : null };
  }

  // ===================== Etapa 4 · La red de barrio =====================
  // Los almacenes que se adhieren (negocio.red.adherido) forman una red: canje de puntos en cualquier almacén con cámara
  // de compensación mensual, reputación positiva del cliente (con su permiso), garantía para clientes nuevos, pulso de
  // precios y predicción de demanda, préstamo de stock, compras en conjunto, ofertas relámpago, campañas, puntos
  // solidarios y estrellas. Logabilim no guarda dinero: la compensación solo cruza cuentas entre almacenes.
  // negocio.red = { adherido, desde, aceptoEn, catalogo: [{ id, tipo: "producto"|"descuento", nombre, sku, valor, cupoSemana, activo }] }
  // negocio.redPrestamos = [{ id, a, producto, cantidad, nota, estado, creadoEn, respuesta, respondidoEn }]  (pedidos que hizo este negocio)
  // negocio.redConjuntas = [{ id, producto, unidad, precioObjetivo, proveedor, cierre, estado, creadoEn, participantes: [{ negocioId, nombre, cantidad }] }]
  // negocio.redOfertas = [{ id, sku, nombre, precio, antes, puntosExtra, hasta, creadaEn }]
  // negocio.redFondo = { movs: [{ id, tipo: "donacion"|"aporte"|"entrega", monto, quien, destino, fecha }] }
  // negocio.redCalif = { C…: { at, pr, tr, comentario, fecha } }
  // negocio.redGarantias = [{ id, clienteId, nombre, cupo, respaldo, fecha, estado: "vigente"|"activada"|"cerrada", activadaEn }]
  // cliente.redReputacion = { compartir, desde }
  var RED_GARANTIA = { porcentaje: 0.5, maximo: 30000, diasAtraso: 60 };
  var CAMPANAS_RED = [
    { id: "buen-pagador", nombre: "Semana del buen pagador", desc: "Puntos triples por cada cuota pagada a tiempo en toda la red.", meses: [2, 5, 8, 11], desde: 1, hasta: 7, factor: 3 },
    { id: "clases", nombre: "Vuelta a clases", desc: "Canjes especiales de útiles escolares en los almacenes de la red.", rango: [[1, 20], [2, 10]] },
    { id: "fiestas-patrias", nombre: "Fiestas Patrias", desc: "Canje especial por carne y bebidas para celebrar en familia.", rango: [[8, 10], [8, 20]] },
    { id: "navidad", nombre: "Navidad del barrio", desc: "Puntos solidarios dobles: lo que dones al fondo de tu almacén vale el doble.", rango: [[11, 15], [11, 24]], solidarioX: 2 }
  ];
  function campanaEn(f, c) {
    var m = f.getMonth(), d = f.getDate();
    if (c.meses) return c.meses.indexOf(m) >= 0 && d >= c.desde && d <= c.hasta;
    var a = c.rango[0], b = c.rango[1], v = m * 100 + d;
    return v >= a[0] * 100 + a[1] && v <= b[0] * 100 + b[1];
  }
  function campanasRed(fecha) {
    var f = fecha ? new Date(fecha) : new Date(), hoy = soloDia(f);
    return CAMPANAS_RED.map(function (c) {
      var activa = campanaEn(hoy, c), prox = null;
      for (var k = 0; k < 400 && !activa && !prox; k++) { var x = new Date(hoy.getTime() + k * DIA_MS); if (campanaEn(x, c)) prox = x; }
      return { id: c.id, nombre: c.nombre, desc: c.desc, activa: activa, proxima: prox ? prox.toISOString() : null, factor: c.factor || 1 };
    });
  }
  function factorCampana(f, n) {
    if (!n || !n.red || !n.red.adherido) return 1;
    var c = CAMPANAS_RED[0];
    return campanaEn(f, c) ? c.factor : 1;
  }
  function adheridos() { return Object.keys(cache.negocios).map(function (k) { return cache.negocios[k]; }).filter(function (n) { return n.red && n.red.adherido && n.estado !== "eliminado"; }); }
  function redDe(negocioId) { var n = cache.negocios[negocioId]; return n && n.red ? copia(n.red) : { adherido: false, catalogo: [] }; }
  function adherirRed(negocioId, si) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId);
    n.red = Object.assign({ catalogo: [] }, n.red || {}, { adherido: !!si });
    if (si) { n.red.aceptoEn = new Date().toISOString(); if (!n.red.desde) n.red.desde = n.red.aceptoEn; }
    if (si && !(n.puntos && n.puntos.activo)) n.puntos = Object.assign({ catalogo: [] }, n.puntos || {}, { activo: true, desde: (n.puntos && n.puntos.desde) || new Date().toISOString() });
    guardarBD(bd);
    return copia(n.red);
  }
  function guardarCatalogoRed(negocioId, items) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId);
    if (!n.red || !n.red.adherido) throw new Error("Primero únete a la red.");
    n.red.catalogo = (items || []).slice(0, 30).map(function (x) {
      var o = { id: x.id || "RC" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 100), tipo: x.tipo === "descuento" ? "descuento" : "producto",
        nombre: String(x.nombre || "").trim().slice(0, 80), valor: Math.max(100, Math.round(Number(x.valor) || 0)), cupoSemana: Math.max(1, Math.round(Number(x.cupoSemana) || 5)), activo: x.activo !== false };
      if (o.tipo === "producto") o.sku = String(x.sku || "");
      if (!o.nombre) throw new Error("Cada premio necesita un nombre.");
      return o;
    });
    guardarBD(bd);
    return copia(n.red.catalogo);
  }
  function inicioSemana(f) { var d = soloDia(f); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
  // Canjes de red de un item esta semana (todas las fichas)
  function usosSemanaRed(negocioId, itemId) {
    var ini = inicioSemana(new Date()), n = 0;
    Object.keys(cache.clientes).forEach(function (k) { var fs = cache.clientes[k].fichas || {}; Object.keys(fs).forEach(function (nid) {
      ((fs[nid].puntos || {}).canjes || []).forEach(function (cj) { if (cj.redNegocio === negocioId && cj.itemId === itemId && canjeVigente(cj) && new Date(cj.creadoEn) >= ini) n++; });
    }); });
    return n;
  }
  // El cliente canjea puntos ganados en «origenId» por un premio del catálogo de red de «canjeId». 1 punto = $1.
  function canjearEnRed(origenId, clienteId, canjeId, itemId) {
    var nO = cache.negocios[origenId], nC = cache.negocios[canjeId];
    if (!nO || !nC || !nO.red || !nO.red.adherido || !nC.red || !nC.red.adherido) throw new Error("Los dos almacenes deben ser parte de la red.");
    if (origenId === canjeId) throw new Error("En tu propio almacén canjea en su vitrina (tus puntos valen más ahí).");
    var r = puntosDe(origenId, clienteId);
    if (!r || !r.aceptado) throw new Error("Primero únete a Puntos Logabilim en tu almacén.");
    var it = (nC.red.catalogo || []).filter(function (x) { return x.id === itemId && x.activo !== false; })[0];
    if (!it) throw new Error("Ese premio ya no está disponible en la red.");
    if (r.saldo < it.valor) throw new Error("Te faltan " + (it.valor - r.saldo) + " puntos para este canje.");
    if (usosSemanaRed(canjeId, itemId) >= it.cupoSemana) throw new Error("Ese almacén ya entregó todos los canjes de «" + it.nombre + "» de esta semana. Prueba la próxima.");
    var bd = leerBD(), c = bd.clientes[clienteId], f = c.fichas[origenId], ahora = new Date(), vence = new Date(ahora.getTime() + PUNTOS_REGLA.diasCupon * DIA_MS);
    var cj = { id: "CN" + Date.now().toString(36).toUpperCase(), codigo: codigoCanje(bd), itemId: it.id, tipo: it.tipo, nombre: it.nombre + " · en " + nC.nombre, puntos: it.valor, valor: it.valor,
      estado: "pendiente", creadoEn: ahora.toISOString(), venceEn: vence.toISOString(), redNegocio: canjeId, redNombre: nC.nombre };
    if (it.tipo === "producto") cj.sku = it.sku || ""; else cj.monto = it.valor;
    f.puntos = Object.assign({ canjes: [] }, f.puntos || {});
    f.puntos.canjes = (f.puntos.canjes || []).concat([cj]).slice(-100);
    agregarAviso(bd.negocios[canjeId], { tipo: "red", texto: "Canje de la red: " + [c.nombre, c.apellido].join(" ").trim() + " viene a canjear «" + it.nombre + "» (" + pesosTxt0(it.valor) + ", cupón " + cj.codigo + "). Lo registras como venta normal: la red te lo compensa a fin de mes." });
    guardarBD(bd);
    return copia(cj);
  }
  // ----- Cámara de compensación: canjes de red usados (el almacén de origen le debe al que entregó) y garantías activadas
  function compensacionRed(negocioId, mesClave) {
    var mes = mesClave || claveMes(new Date()), flujos = [], nombres = {};
    Object.keys(cache.negocios).forEach(function (k) { nombres[k] = cache.negocios[k].nombre; });
    Object.keys(cache.clientes).forEach(function (cid) { var fs = cache.clientes[cid].fichas || {}; Object.keys(fs).forEach(function (nid) {
      ((fs[nid].puntos || {}).canjes || []).forEach(function (cj) {
        if (!cj.redNegocio || cj.estado !== "usado" || !cj.usadoEn || claveMes(new Date(cj.usadoEn)) !== mes) return;
        flujos.push({ de: nid, a: cj.redNegocio, monto: Number(cj.valor) || Number(cj.monto) || 0, tipo: "canje", texto: cj.nombre, fecha: cj.usadoEn });
      });
    }); });
    var red = adheridos().map(function (n) { return n.id; });
    Object.keys(cache.negocios).forEach(function (nid) {
      (cache.negocios[nid].redGarantias || []).forEach(function (g) {
        if (g.estado !== "activada" || !g.activadaEn || claveMes(new Date(g.activadaEn)) !== mes || !red.length) return;
        // (auditoría, punto 39) Pagan todos los almacenes de la red menos el que activa la garantía: el respaldo se divide
        // entre ellos, así suman exactamente el monto prometido
        var pagan = red.filter(function (o) { return o !== nid; });
        if (!pagan.length) return;
        var parte = g.respaldo / pagan.length;
        pagan.forEach(function (o) { flujos.push({ de: o, a: nid, monto: parte, tipo: "garantia", texto: "Garantía de la red · " + g.nombre, fecha: g.activadaEn }); });
      });
    });
    var neto = {};
    flujos.forEach(function (x) {
      if (x.de === negocioId) neto[x.a] = (neto[x.a] || 0) - x.monto;
      if (x.a === negocioId) neto[x.de] = (neto[x.de] || 0) + x.monto;
    });
    var lineas = Object.keys(neto).map(function (k) { return { negocioId: k, nombre: nombres[k] || k, neto: Math.round(neto[k]) }; }).filter(function (x) { return x.neto !== 0; }).sort(function (a, b) { return b.neto - a.neto; });
    return { mes: mes, lineas: lineas, saldo: lineas.reduce(function (s, x) { return s + x.neto; }, 0),
      movimientos: copia(flujos.filter(function (x) { return x.de === negocioId || x.a === negocioId; })).map(function (x) { x.otro = nombres[x.de === negocioId ? x.a : x.de]; x.signo = x.a === negocioId ? 1 : -1; x.monto = Math.round(x.monto); return x; }) };
  }
  // ----- Reputación de buen pagador (solo positiva y con permiso del cliente)
  function compartirReputacion(clienteId, si) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c) throw new Error("No se encontró la cuenta.");
    c.redReputacion = { compartir: !!si, desde: si ? new Date().toISOString() : "" };
    guardarBD(bd);
    return copia(c.redReputacion);
  }
  function resumenPagosCliente(c) {
    var negs = 0, desde = null, pagadas = 0, aTiempo = 0, atrasoActual = 0;
    Object.keys(c.fichas || {}).forEach(function (nid) {
      var f = c.fichas[nid]; if (!f || f.eliminadoEn || !cache.negocios[nid]) return;
      negs++; if (f.creadoEn && (!desde || f.creadoEn < desde)) desde = f.creadoEn;
      cuotasALDia(f).forEach(function (q) { pagadas++; if (q.aTiempo) aTiempo++; });
      var m = f.movs || {}, rc = resumenCuotas(m.compras, m.pagos, acuerdoActivo(f)); if (rc.diasAtraso > atrasoActual) atrasoActual = rc.diasAtraso;
    });
    var punt = pagadas ? aTiempo / pagadas : 0;
    var nivel = aTiempo >= 12 && punt >= 0.9 ? "oro" : aTiempo >= 4 && punt >= 0.75 ? "confianza" : "vecino";
    return { negocios: negs, desde: desde, pagadas: pagadas, aTiempo: aTiempo, puntualidad: punt, nivel: nivel, atrasoActual: atrasoActual };
  }
  // Lo que ve otro almacén al consultar por RUT o ID. Nunca muestra deudas ni atrasos: si no hay algo positivo que mostrar, no muestra nada.
  function reputacionRed(dato) {
    var bd = cache, u = String(dato || "").trim(), c = bd.clientes[u.toUpperCase()] || (rutValido(u) ? buscarPorRut(bd, u) : null);
    if (!c) return { encontrado: false };
    if (!c.redReputacion || !c.redReputacion.compartir) return { encontrado: true, compartida: false, nombre: c.nombre };
    var r = resumenPagosCliente(c), mostrable = r.aTiempo >= 3 && r.puntualidad >= 0.75 && r.atrasoActual === 0;
    if (!mostrable) return { encontrado: true, compartida: true, mostrable: false, nombre: c.nombre };
    return { encontrado: true, compartida: true, mostrable: true, clienteId: c.id, nombre: c.nombre + " " + String(c.apellido || "").charAt(0) + ".", negocios: r.negocios, desde: r.desde,
      aTiempo: r.aTiempo, puntualidad: Math.round(r.puntualidad * 100), nivel: r.nivel, garantia: r.nivel === "oro" };
  }
  // (12-nov-2026) Resumen de pagos del propio cliente para su score personal (Mi reputación). Lo ve solo él:
  // no depende de que comparta su reputación con la red.
  function miReputacion(clienteId) {
    var c = cache.clientes[clienteId];
    if (!c) return null;
    var r = resumenPagosCliente(c);
    r.puntualidad = Math.round(r.puntualidad * 100);
    return r;
  }
  function registrarGarantia(negocioId, clienteId, cupo) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), rep = reputacionRed(clienteId);
    if (!n.red || !n.red.adherido) throw new Error("Primero únete a la red.");
    if (!rep.mostrable || !rep.garantia) throw new Error("La garantía de la red es para clientes «Vecino de oro» que comparten su reputación.");
    var c = bd.clientes[clienteId], cp = Math.round(Number(cupo) || 0);
    if (!c || !c.fichas[negocioId]) throw new Error("Primero registra al cliente en tu negocio.");
    if (!(cp >= 5000)) throw new Error("Indica el primer cupo que le darás (mínimo $5.000).");
    if ((n.redGarantias || []).some(function (g) { return g.clienteId === clienteId && g.estado === "vigente"; })) throw new Error("Este cliente ya tiene una garantía vigente en tu negocio.");
    var g = { id: "GR" + Date.now().toString(36).toUpperCase(), clienteId: clienteId, nombre: [c.nombre, c.apellido].join(" ").trim(), cupo: cp, respaldo: Math.min(RED_GARANTIA.maximo, Math.round(cp * RED_GARANTIA.porcentaje)), fecha: new Date().toISOString(), estado: "vigente" };
    n.redGarantias = (n.redGarantias || []).concat([g]).slice(-100);
    if (c.cuenta) agregarAviso(c, { tipo: "red", texto: (n.nombre || negocioId) + " te dio un primer cupo de " + pesosTxt0(cp) + " gracias a tu reputación de buen pagador en la red. ¡Bienvenido!" });
    guardarBD(bd);
    return copia(g);
  }
  function activarGarantia(negocioId, garantiaId) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), g = (n.redGarantias || []).filter(function (x) { return x.id === garantiaId; })[0];
    if (!g || g.estado !== "vigente") throw new Error("Esa garantía no está vigente.");
    var f = (cache.clientes[g.clienteId] || {}).fichas, fi = f ? f[negocioId] : null, m = fi ? fi.movs || {} : {}, rc = resumenCuotas(m.compras, m.pagos, fi ? acuerdoActivo(fi) : null);
    if (!(rc.diasAtraso > RED_GARANTIA.diasAtraso)) throw new Error("La garantía se activa cuando el cliente lleva más de " + RED_GARANTIA.diasAtraso + " días de atraso.");
    g.estado = "activada"; g.activadaEn = new Date().toISOString();
    adheridos().forEach(function (o) { if (o.id !== negocioId) agregarAviso(bd.negocios[o.id], { tipo: "red", texto: "Garantía de la red activada por " + (n.nombre || negocioId) + ": el fondo común respalda " + pesosTxt0(g.respaldo) + ". Tu parte se cruza en la compensación de este mes." }); });
    guardarBD(bd);
    return copia(g);
  }
  function cerrarGarantia(negocioId, garantiaId) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), g = (n.redGarantias || []).filter(function (x) { return x.id === garantiaId; })[0];
    if (!g || g.estado !== "vigente") throw new Error("Esa garantía no está vigente.");
    g.estado = "cerrada"; g.cerradaEn = new Date().toISOString();
    guardarBD(bd);
  }
  // ----- Pulso de precios: compara con el promedio anónimo de la comuna (o de toda la red si en la comuna hay pocos)
  function normProd(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
  function pulsoPrecios(negocioId) {
    var n = cache.negocios[negocioId]; if (!n) return [];
    var otros = Object.keys(cache.negocios).map(function (k) { return cache.negocios[k]; }).filter(function (o) { return o.id !== negocioId && o.estado !== "eliminado" && (o.inventario || []).length; });
    return (n.inventario || []).filter(function (p) { return !p.inactivo && Number(p.valor) > 0; }).map(function (p) {
      var clave = normProd(p.nombre), barra = String(p.barra || "").trim();
      function precios(lista) { var v = []; lista.forEach(function (o) { var q = (o.inventario || []).filter(function (x) { return !x.inactivo && Number(x.valor) > 0 && ((barra && x.barra === barra) || normProd(x.nombre) === clave); })[0]; if (q) v.push(Number(q.valor)); }); return v; }
      var comuna = precios(otros.filter(function (o) { return normProd(o.comuna) === normProd(n.comuna); })), zona = "tu comuna", v = comuna;
      if (comuna.length < 2) { v = precios(otros); zona = "Logabilim"; }
      if (v.length < 2) return { sku: p.sku, nombre: p.nombre, precio: Number(p.valor), muestras: v.length };
      var prom = Math.round(v.reduce(function (s, x) { return s + x; }, 0) / v.length);
      return { sku: p.sku, nombre: p.nombre, precio: Number(p.valor), promedio: prom, diferencia: Number(p.valor) - prom, muestras: v.length, zona: zona };
    });
  }
  // ----- Predicción de demanda: ventas propias de las últimas 8 semanas + calendario (fin de mes, pensión, fiestas, calor)
  var TEMPORADAS = [
    { nombre: "Fiestas Patrias", rango: [[8, 10], [8, 19]], factor: 1.8, pista: /carne|longaniza|chorizo|bebida|cerveza|carbon|vino|pan|choclo/ },
    { nombre: "Vuelta a clases", rango: [[1, 20], [2, 10]], factor: 1.6, pista: /cuaderno|lapiz|util|colacion|jugo|galleta|leche/ },
    { nombre: "Navidad y Año Nuevo", rango: [[11, 15], [11, 31]], factor: 1.5, pista: /bebida|helado|dulce|pan|carne|vino|cerveza/ },
    { nombre: "Calor de verano", rango: [[11, 20], [1, 28]], factor: 1.4, pista: /bebida|agua|helado|hielo|jugo|cerveza/ }
  ];
  function prediccionDemanda(negocioId) {
    var n = cache.negocios[negocioId]; if (!n) return null;
    var hoy = soloDia(new Date()), desde = new Date(hoy.getTime() - 56 * DIA_MS), vend = {};
    function sumar(v) { if (!v || new Date(v.fecha) < desde) return; (v.items || []).forEach(function (it) { var k = it.sku || normProd(it.nombre); vend[k] = vend[k] || { sku: it.sku, nombre: it.nombre, u: 0, dias: {} }; vend[k].u += Number(it.cantidad) || 0; vend[k].dias[String(v.fecha).slice(0, 10)] = 1; }); }
    Object.keys(cache.clientes).forEach(function (cid) { var f = (cache.clientes[cid].fichas || {})[negocioId]; if (f && f.movs) (f.movs.compras || []).forEach(sumar); });
    (n.mostrador || []).forEach(sumar);
    var proximos = [], temporada = null;
    for (var k = 0; k < 7; k++) { var d = new Date(hoy.getTime() + k * DIA_MS); TEMPORADAS.forEach(function (t) { var v = d.getMonth() * 100 + d.getDate(), a = t.rango[0], b = t.rango[1], ini = a[0] * 100 + a[1], fin = b[0] * 100 + b[1]; if ((ini <= fin ? v >= ini && v <= fin : v >= ini || v <= fin) && !temporada) temporada = t; }); }
    var finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0), diasAFin = Math.round((finMes - hoy) / DIA_MS), quincena = hoy.getDate() <= 15 && 15 - hoy.getDate() <= 6;
    var pago = diasAFin <= 6 || quincena;
    var inv = {}; (n.inventario || []).forEach(function (p) { inv[p.sku] = p; });
    var lista = Object.keys(vend).map(function (k) {
      var x = vend[k], diario = x.u / 56, f = 1, motivos = [];
      if (pago) { f *= 1.25; motivos.push(diasAFin <= 6 ? "fin de mes" : "quincena"); }
      if (temporada && temporada.pista.test(normProd(x.nombre))) { f *= temporada.factor; motivos.push(temporada.nombre); }
      var semana = Math.ceil(diario * 7 * f), p = inv[x.sku], stock = p ? Number(p.stock) || 0 : null;
      return { sku: x.sku, nombre: p ? p.nombre : x.nombre, semana: semana, stock: stock, comprar: stock == null ? null : Math.max(0, semana - stock), motivos: motivos, dias: Object.keys(x.dias).length };
    }).filter(function (x) { return x.semana > 0; }).sort(function (a, b) { return (b.comprar || 0) - (a.comprar || 0) || b.semana - a.semana; }).slice(0, 25);
    // Tendencia de la red: lo que más sube en las últimas 2 semanas en todos los almacenes (anónimo)
    var hace14 = new Date(hoy.getTime() - 14 * DIA_MS), hace28 = new Date(hoy.getTime() - 28 * DIA_MS), red = {};
    Object.keys(cache.clientes).forEach(function (cid) { var fs = cache.clientes[cid].fichas || {}; Object.keys(fs).forEach(function (nid) { ((fs[nid].movs || {}).compras || []).forEach(function (v) {
      var f = new Date(v.fecha); if (f < hace28) return; (v.items || []).forEach(function (it) { var k = normProd(it.nombre); red[k] = red[k] || { nombre: it.nombre, ahora: 0, antes: 0 }; if (f >= hace14) red[k].ahora += Number(it.cantidad) || 0; else red[k].antes += Number(it.cantidad) || 0; });
    }); }); });
    var tendencias = Object.keys(red).map(function (k) { return red[k]; }).filter(function (x) { return x.ahora >= 5 && x.ahora > x.antes * 1.2; }).sort(function (a, b) { return (b.ahora - b.antes) - (a.ahora - a.antes); }).slice(0, 6);
    return { lista: lista, temporada: temporada ? temporada.nombre : "", pago: pago, diasAFin: diasAFin, tendencias: tendencias };
  }
  // ----- Préstamo de stock entre vecinos
  function buscarStockRed(negocioId, texto) {
    var q = normProd(texto); if (q.length < 2) return [];
    var n = cache.negocios[negocioId] || {}, out = [];
    adheridos().forEach(function (o) {
      if (o.id === negocioId) return;
      (o.inventario || []).forEach(function (p) { if (!p.inactivo && Number(p.stock) > 0 && normProd(p.nombre).indexOf(q) >= 0) out.push({ negocioId: o.id, sku: p.sku, negocio: o.nombre, comuna: o.comuna || "", direccion: o.direccion || "", telefono: o.telefono || (o.dueno && o.dueno.telefono) || "", producto: p.nombre, hay: Number(p.stock) > 10 ? "Hay harto" : "Quedan pocos", mismaComuna: normProd(o.comuna) === normProd(n.comuna) }); });
    });
    return out.sort(function (a, b) { return b.mismaComuna - a.mismaComuna; }).slice(0, 20);
  }
  // (auditoría, punto 35) El préstamo se hace con un producto del inventario del que presta. Al entregarlo («aceptado»), sale
  // de su stock y entra al del que pide (si no lo tiene, se crea en su inventario), con una línea en la bitácora de los dos.
  // Al devolverlo («devuelto»), el movimiento se invierte. Los dos negocios ven el estado del préstamo.
  function bitacoraInv(p, quien, texto) { p.bitacora = (p.bitacora || []).concat([{ fecha: new Date().toISOString(), quien: quien, texto: texto }]).slice(-200); }
  function moverStockRed(desde, hacia, p, cant, motivo) {
    var src = (desde.inventario || []).filter(function (x) { return x.sku === p.sku; })[0] || (desde.inventario || []).filter(function (x) { return normProd(x.nombre) === normProd(p.producto); })[0];
    if (!src) throw new Error(desde.nombre + " ya no tiene «" + p.producto + "» en su inventario.");
    if ((Number(src.stock) || 0) < cant && !desde.venderSinStock) throw new Error(desde.nombre + " tiene solo " + (Number(src.stock) || 0) + " de «" + src.nombre + "».");
    var dst = (hacia.inventario || []).filter(function (x) { return (src.barra && x.barra === src.barra) || normProd(x.nombre) === normProd(src.nombre); })[0];
    if (!dst) {
      hacia.skuSeq = (Number(hacia.skuSeq) || 1000) + 1;
      dst = { sku: "SKU-" + hacia.skuSeq, nombre: src.nombre, barra: src.barra || "", valor: Number(src.valor) || 0, costo: Number(src.costo) || 0, stock: 0, categoria: src.categoria || "", medida: src.medida || "un", emoji: src.emoji || "📦", bitacora: [] };
      hacia.inventario = (hacia.inventario || []).concat([dst]);
    }
    var a1 = Number(src.stock) || 0, a2 = Number(dst.stock) || 0;
    src.stock = Math.round((a1 - cant) * 1000) / 1000; dst.stock = Math.round((a2 + cant) * 1000) / 1000;
    bitacoraInv(src, "Red de barrio", motivo + ": salen " + cant + " hacia " + hacia.nombre + " (stock " + a1 + " → " + src.stock + ").");
    bitacoraInv(dst, "Red de barrio", motivo + ": entran " + cant + " desde " + desde.nombre + " (stock " + a2 + " → " + dst.stock + ").");
    return { sku: src.sku, skuDestino: dst.sku };
  }
  function pedirPrestamo(negocioId, a, d) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), o = bd.negocios[a];
    if (!o || !o.red || !o.red.adherido) throw new Error("Ese almacén no está en la red.");
    var cant = Math.max(1, Math.round(Number(d.cantidad) || 1)), prod = String(d.producto || "").trim().slice(0, 80);
    if (!prod) throw new Error("Indica el producto.");
    var item = (o.inventario || []).filter(function (x) { return !x.inactivo && (x.sku === d.sku || normProd(x.nombre) === normProd(prod)); })[0];
    if (!item) throw new Error("Elige un producto que esté en el inventario de " + o.nombre + ".");
    var p = { id: "PS" + Date.now().toString(36).toUpperCase(), a: a, aNombre: o.nombre, sku: item.sku, producto: item.nombre, cantidad: cant, nota: String(d.nota || "").trim().slice(0, 160), estado: "pendiente", creadoEn: new Date().toISOString() };
    n.redPrestamos = (n.redPrestamos || []).concat([p]).slice(-100);
    agregarAviso(o, { tipo: "red", texto: (n.nombre || negocioId) + " (red de barrio) te pide " + cant + " × " + prod + (p.nota ? " · «" + p.nota + "»" : "") + ". Respóndele en «Préstamos entre vecinos»." });
    guardarBD(bd);
    return copia(p);
  }
  function prestamosRecibidos(negocioId) {
    var out = [];
    Object.keys(cache.negocios).forEach(function (k) { (cache.negocios[k].redPrestamos || []).forEach(function (p) { if (p.a === negocioId) { var x = copia(p); x.de = k; x.deNombre = cache.negocios[k].nombre; x.deTelefono = cache.negocios[k].telefono || (cache.negocios[k].dueno && cache.negocios[k].dueno.telefono) || ""; out.push(x); } }); });
    return out.sort(function (a, b) { return String(b.creadoEn).localeCompare(String(a.creadoEn)); });
  }
  function responderPrestamo(negocioId, de, prestamoId, acepta, respuesta) {
    var bd = leerBD(); duenoSesion(bd, negocioId);
    var o = bd.negocios[de], p = o ? (o.redPrestamos || []).filter(function (x) { return x.id === prestamoId && x.a === negocioId; })[0] : null;
    if (!p || p.estado !== "pendiente") throw new Error("Ese pedido ya fue respondido.");
    var yo = bd.negocios[negocioId];
    if (acepta) { var mv = moverStockRed(yo, o, p, p.cantidad, "Préstamo " + p.id + " a " + o.nombre); p.skuDestino = mv.skuDestino; p.sku = mv.sku; }
    p.estado = acepta ? "aceptado" : "rechazado"; p.respuesta = String(respuesta || "").trim().slice(0, 160); p.respondidoEn = new Date().toISOString();
    agregarAviso(o, { tipo: "red", ref: { tipo: "prestamo", id: p.id, negocioId: de }, texto: (yo.nombre || negocioId) + (acepta ? " te prestó " : " no puede prestarte ") + p.cantidad + " × " + p.producto + (p.respuesta ? ": «" + p.respuesta + "»" : ".") + (acepta ? " Ya entraron a tu inventario; cuando los devuelvas, márcalo en «Préstamos entre vecinos»." : "") });
    guardarBD(bd);
  }
  // El que pidió devuelve lo prestado: el movimiento de stock se invierte en los dos inventarios
  function devolverPrestamo(negocioId, prestamoId) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), p = (n.redPrestamos || []).filter(function (x) { return x.id === prestamoId; })[0];
    if (!p || p.estado !== "aceptado") throw new Error("Solo se devuelve un préstamo entregado.");
    var o = bd.negocios[p.a];
    if (!o) throw new Error("El almacén que prestó ya no está en el sitio.");
    moverStockRed(n, o, { sku: p.skuDestino, producto: p.producto }, p.cantidad, "Devolución del préstamo " + p.id);
    p.estado = "devuelto"; p.devueltoEn = new Date().toISOString();
    agregarAviso(o, { tipo: "red", ref: { tipo: "prestamo", id: p.id, negocioId: p.a }, texto: (n.nombre || negocioId) + " devolvió el préstamo de " + p.cantidad + " × " + p.producto + ": ya volvieron a tu inventario." });
    guardarBD(bd);
    return copia(p);
  }
  // ----- Compras en conjunto a proveedores
  function crearConjunta(negocioId, d) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId);
    if (!n.red || !n.red.adherido) throw new Error("Primero únete a la red.");
    var prod = String(d.producto || "").trim().slice(0, 80), cant = Math.max(1, Math.round(Number(d.cantidad) || 0));
    if (!prod) throw new Error("Indica el producto.");
    if (!d.cierre) throw new Error("Indica hasta cuándo se suman pedidos.");
    var k = { id: "CJ" + Date.now().toString(36).toUpperCase(), producto: prod, unidad: String(d.unidad || "unidades").slice(0, 30), precioObjetivo: Math.max(0, Math.round(Number(d.precioObjetivo) || 0)),
      proveedor: String(d.proveedor || "").trim().slice(0, 80), cierre: d.cierre, estado: "abierta", creadoEn: new Date().toISOString(), participantes: [{ negocioId: negocioId, nombre: n.nombre, cantidad: cant }] };
    n.redConjuntas = (n.redConjuntas || []).concat([k]).slice(-60);
    adheridos().forEach(function (o) { if (o.id !== negocioId && normProd(o.comuna) === normProd(n.comuna)) agregarAviso(bd.negocios[o.id], { tipo: "red", texto: "Compra en conjunto: " + (n.nombre || negocioId) + " junta pedidos de " + prod + " hasta el " + d.cierre.split("-").reverse().join("/") + ". Súmate en «Compras en conjunto»." }); });
    guardarBD(bd);
    return copia(k);
  }
  function conjuntaVencida(k) { var h = new Date(), iso = h.getFullYear() + "-" + ("0" + (h.getMonth() + 1)).slice(-2) + "-" + ("0" + h.getDate()).slice(-2); return !!k.cierre && k.cierre < iso; }
  // Al llegar la fecha, la compra queda cerrada para sumarse y el organizador recibe el aviso para confirmarla con el proveedor
  function vencerConjuntas() {
    var bd = leerBD(), hubo = false;
    Object.keys(bd.negocios).forEach(function (k) {
      var n = bd.negocios[k];
      (n.redConjuntas || []).forEach(function (c) {
        if (c.estado !== "abierta" || !conjuntaVencida(c)) return;
        c.estado = "por-confirmar"; c.vencidaEn = new Date().toISOString(); hubo = true;
        var total = c.participantes.reduce(function (s, p) { return s + p.cantidad; }, 0);
        agregarAviso(n, { tipo: "red", ref: { tipo: "conjunta", id: c.id, negocioId: k }, texto: "Llegó la fecha de cierre de la compra en conjunto de " + c.producto + ": " + total + " " + c.unidad + " entre " + c.participantes.length + " almacenes. Confírmala con el proveedor en «Compras en conjunto»." });
      });
    });
    if (hubo) guardarBD(bd);
  }
  function conjuntasRed() {
    var out = [];
    Object.keys(cache.negocios).forEach(function (k) { (cache.negocios[k].redConjuntas || []).forEach(function (c) { var x = copia(c); x.organizador = k; x.organizadorNombre = cache.negocios[k].nombre; x.comuna = cache.negocios[k].comuna || ""; x.total = x.participantes.reduce(function (s, p) { return s + p.cantidad; }, 0); out.push(x); }); });
    return out.sort(function (a, b) { return String(b.creadoEn).localeCompare(String(a.creadoEn)); });
  }
  function sumarseConjunta(negocioId, organizador, conjuntaId, cantidad) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), o = bd.negocios[organizador], k = o ? (o.redConjuntas || []).filter(function (x) { return x.id === conjuntaId; })[0] : null;
    if (!k || k.estado !== "abierta") throw new Error("Esa compra en conjunto ya cerró.");
    if (conjuntaVencida(k)) throw new Error("La fecha para sumarse a esta compra en conjunto ya pasó (" + String(k.cierre).split("-").reverse().join("/") + ").");
    if (!n.red || !n.red.adherido) throw new Error("Para sumarte, tu negocio debe estar en la red.");
    if (!o.red || !o.red.adherido || o.estado === "eliminado") throw new Error("El organizador ya no está en la red.");
    var cant = Math.round(Number(cantidad) || 0), ya = k.participantes.filter(function (p) { return p.negocioId === negocioId; })[0];
    if (cant <= 0) { k.participantes = k.participantes.filter(function (p) { return p.negocioId !== negocioId || negocioId === organizador; }); }
    else if (ya) ya.cantidad = cant; else k.participantes.push({ negocioId: negocioId, nombre: n.nombre, cantidad: cant });
    if (organizador !== negocioId) agregarAviso(o, { tipo: "red", texto: (n.nombre || negocioId) + (cant > 0 ? " se sumó con " + cant + " " + k.unidad : " se retiró") + " a la compra en conjunto de " + k.producto + "." });
    guardarBD(bd);
  }
  function cerrarConjunta(negocioId, conjuntaId) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), k = (n.redConjuntas || []).filter(function (x) { return x.id === conjuntaId; })[0];
    if (!k || (k.estado !== "abierta" && k.estado !== "por-confirmar")) throw new Error("Esa compra ya está cerrada.");
    k.estado = "cerrada"; k.cerradaEn = new Date().toISOString();
    var total = k.participantes.reduce(function (s, p) { return s + p.cantidad; }, 0);
    k.participantes.forEach(function (p) { if (p.negocioId !== negocioId && bd.negocios[p.negocioId]) agregarAviso(bd.negocios[p.negocioId], { tipo: "red", texto: "Se cerró la compra en conjunto de " + k.producto + ": " + total + " " + k.unidad + " entre " + k.participantes.length + " almacenes. Tu parte: " + p.cantidad + ". " + (n.nombre || negocioId) + " te contactará para el pedido." }); });
    guardarBD(bd);
  }
  // ----- Ofertas relámpago
  function publicarOferta(negocioId, d) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId);
    if (!n.red || !n.red.adherido) throw new Error("Primero únete a la red.");
    var p = (n.inventario || []).filter(function (x) { return x.sku === d.sku; })[0];
    if (!p) throw new Error("Elige un producto de tu inventario.");
    var precio = Math.round(Number(d.precio) || 0), extra = Math.max(0, Math.round(Number(d.puntosExtra) || 0));
    if (!(precio > 0 && precio < Number(p.valor)) && !extra) throw new Error("Pon un precio menor al normal (" + pesosTxt0(p.valor) + ") o puntos extra.");
    var horas = Math.min(72, Math.max(1, Number(d.horas) || 6));
    var o = { id: "OF" + Date.now().toString(36).toUpperCase(), sku: p.sku, nombre: p.nombre, emoji: p.emoji || "", antes: Number(p.valor), precio: precio > 0 && precio < Number(p.valor) ? precio : Number(p.valor),
      puntosExtra: extra, nota: String(d.nota || "").trim().slice(0, 80), hasta: new Date(Date.now() + horas * 3600000).toISOString(), creadaEn: new Date().toISOString() };
    n.redOfertas = (n.redOfertas || []).filter(function (x) { return new Date(x.hasta) > new Date(); }).concat([o]).slice(-30);
    Object.keys(bd.clientes).forEach(function (k) { var c = bd.clientes[k], f = (c.fichas || {})[negocioId]; if (f && !f.eliminadoEn && c.cuenta) agregarAviso(c, { tipo: "red", texto: "⚡ Oferta relámpago en " + (n.nombre || negocioId) + ": " + p.nombre + (o.precio < o.antes ? " a " + pesosTxt0(o.precio) + " (antes " + pesosTxt0(o.antes) + ")" : "") + (extra ? " + " + extra + " puntos extra" : "") + ". Válida por " + horas + " h." }); });
    guardarBD(bd);
    return copia(o);
  }
  function quitarOferta(negocioId, ofertaId) { var bd = leerBD(), n = duenoSesion(bd, negocioId); n.redOfertas = (n.redOfertas || []).filter(function (x) { return x.id !== ofertaId; }); guardarBD(bd); }
  function ofertasVigentes(n) { return (n.redOfertas || []).filter(function (x) { return new Date(x.hasta) > new Date(); }); }
  // ----- Puntos solidarios y fondo solidario de cada almacén
  function donarPuntos(negocioId, clienteId, puntos, destino) {
    var r = puntosDe(negocioId, clienteId), pts = Math.round(Number(puntos) || 0);
    if (!r || !r.aceptado) throw new Error("Primero únete a Puntos Logabilim en ese almacén.");
    if (!(pts >= 100)) throw new Error("Dona al menos 100 puntos.");
    if (pts > r.saldo) throw new Error("Tienes " + r.saldo + " puntos disponibles.");
    var bd = leerBD(), c = bd.clientes[clienteId], f = c.fichas[negocioId], n = bd.negocios[negocioId], ahora = new Date().toISOString();
    var x2 = campanaEn(new Date(), CAMPANAS_RED[3]) ? 2 : 1, dest = String(destino || "Fondo solidario").trim().slice(0, 60);
    f.puntos = Object.assign({ canjes: [] }, f.puntos || {});
    f.puntos.canjes = (f.puntos.canjes || []).concat([{ id: "DN" + Date.now().toString(36).toUpperCase(), codigo: "DONACION", tipo: "donacion", nombre: "Donación solidaria · " + dest, puntos: pts, estado: "usado", creadoEn: ahora, venceEn: ahora, usadoEn: ahora }]).slice(-100);
    n.redFondo = n.redFondo || { movs: [] };
    n.redFondo.movs = (n.redFondo.movs || []).concat([{ id: "FD" + Date.now().toString(36).toUpperCase(), tipo: "donacion", monto: pts * x2, quien: c.nombre + " " + String(c.apellido || "").charAt(0) + ".", destino: dest, fecha: ahora }]).slice(-300);
    agregarAviso(n, { tipo: "red", texto: "💛 " + c.nombre + " donó " + pts + " puntos" + (x2 > 1 ? " (valen el doble por la campaña)" : "") + " al fondo solidario: «" + dest + "»." });
    guardarBD(bd);
    return pts * x2;
  }
  // (auditoría, punto 36) La entrega del fondo solidario se registra con los productos que salen del inventario
  // (d.items = [{ sku, cantidad }]): su valor se descuenta del fondo y queda como salida «Donación» en la bitácora de cada
  // producto y en el Libro diario (negocio.donaciones).
  function movFondo(negocioId, tipo, d) {
    var bd = leerBD(), n = duenoSesion(bd, negocioId), monto = Math.round(Number(d.monto) || 0), salida = [];
    if (tipo === "entrega" && Array.isArray(d.items) && d.items.length) {
      monto = 0;
      d.items.forEach(function (z) {
        var p = (n.inventario || []).filter(function (x) { return x.sku === z.sku; })[0], cant = Math.round((Number(z.cantidad) || 0) * 1000) / 1000;
        if (!p || !(cant > 0)) return;
        if ((Number(p.stock) || 0) < cant && !n.venderSinStock) throw new Error("No hay stock suficiente de " + p.nombre + " (quedan " + (Number(p.stock) || 0) + ").");
        var antes = Number(p.stock) || 0, valor = Math.round(cant * (Number(p.costo) || Number(p.valor) || 0));
        p.stock = Math.round((antes - cant) * 1000) / 1000;
        bitacoraInv(p, String(d.quien || "Administrador").slice(0, 60), "Donación del fondo solidario" + (d.destino ? " a " + d.destino : "") + ": salen " + cant + " (stock " + antes + " → " + p.stock + ").");
        salida.push({ sku: p.sku, nombre: p.nombre, cantidad: cant, valor: valor });
        monto += valor;
      });
      if (!salida.length) throw new Error("Elige los productos que salen del inventario.");
    }
    if (!(monto > 0)) throw new Error("Indica un monto.");
    n.redFondo = n.redFondo || { movs: [] };
    var saldo = (n.redFondo.movs || []).reduce(function (s, m) { return s + (m.tipo === "entrega" ? -m.monto : m.monto); }, 0);
    if (tipo === "entrega" && monto > saldo) throw new Error("El fondo tiene " + pesosTxt0(saldo) + ".");
    var mov = { id: "FD" + Date.now().toString(36).toUpperCase(), tipo: tipo === "entrega" ? "entrega" : "aporte", monto: monto, quien: tipo === "entrega" ? String(d.quien || "") : (n.nombre || ""), destino: String(d.destino || "").trim().slice(0, 80), fecha: new Date().toISOString() };
    if (salida.length) mov.items = salida;
    n.redFondo.movs = (n.redFondo.movs || []).concat([mov]).slice(-300);
    if (salida.length) n.donaciones = (n.donaciones || []).concat([{ id: mov.id, fecha: mov.fecha, destino: mov.destino, items: salida, monto: monto, quien: mov.quien }]).slice(-500);
    guardarBD(bd);
    return copia(mov);
  }
  function fondoDe(negocioId) {
    var n = cache.negocios[negocioId], movs = copia(((n && n.redFondo) || {}).movs || []);
    return { saldo: movs.reduce(function (s, m) { return s + (m.tipo === "entrega" ? -m.monto : m.monto); }, 0), donado: movs.filter(function (m) { return m.tipo === "donacion"; }).reduce(function (s, m) { return s + m.monto; }, 0), movs: movs.reverse() };
  }
  // ----- Estrellas del negocio
  function calificar(negocioId, clienteId, d) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId];
    if (!c || !c.fichas[negocioId]) throw new Error("Solo puedes calificar almacenes donde eres cliente.");
    var v = function (x) { var k = Math.round(Number(x) || 0); if (k < 1 || k > 5) throw new Error("Califica de 1 a 5 estrellas cada aspecto."); return k; };
    n.redCalif = n.redCalif || {};
    n.redCalif[clienteId] = { at: v(d.at), pr: v(d.pr), tr: v(d.tr), comentario: String(d.comentario || "").trim().slice(0, 200), fecha: new Date().toISOString() };
    guardarBD(bd);
  }
  function estrellasDe(negocioId) {
    var n = cache.negocios[negocioId], m = (n && n.redCalif) || {}, l = Object.keys(m).map(function (k) { return m[k]; });
    if (!l.length) return { n: 0, prom: 0, at: 0, pr: 0, tr: 0, comentarios: [] };
    var p = function (k) { return Math.round(l.reduce(function (s, x) { return s + x[k]; }, 0) / l.length * 10) / 10; };
    var at = p("at"), pr = p("pr"), tr = p("tr");
    return { n: l.length, prom: Math.round((at + pr + tr) / 3 * 10) / 10, at: at, pr: pr, tr: tr,
      comentarios: l.filter(function (x) { return x.comentario; }).sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); }).slice(0, 10).map(function (x) { return { texto: x.comentario, fecha: x.fecha, prom: Math.round((x.at + x.pr + x.tr) / 3 * 10) / 10 }; }) };
  }
  // ----- Mapa de la red para el cliente
  function mapaRed(clienteId) {
    var c = cache.clientes[clienteId] || {}, mias = Object.keys(c.fichas || {}), comunas = mias.map(function (k) { return cache.negocios[k] ? normProd(cache.negocios[k].comuna) : ""; });
    return adheridos().map(function (n) {
      var e = estrellasDe(n.id);
      return { id: n.id, nombre: n.nombre, comuna: n.comuna || "", direccion: n.direccion || "", telefono: n.telefono || (n.dueno && n.dueno.telefono) || "", horario: n.horario || "", ubicacion: copia(n.ubicacion || null),
        foto: n.foto || "", estrellas: e, catalogo: copia((n.red.catalogo || []).filter(function (x) { return x.activo !== false; })), ofertas: copia(ofertasVigentes(n)),
        soyCliente: mias.indexOf(n.id) >= 0, cerca: comunas.indexOf(normProd(n.comuna)) >= 0, miCalif: copia(((n.redCalif || {})[clienteId]) || null) };
    }).sort(function (a, b) { return (b.cerca - a.cerca) || (b.estrellas.prom - a.estrellas.prom) || a.nombre.localeCompare(b.nombre); });
  }

  // ===================== Conexión del cliente =====================
  // Mientras el cliente tiene su perfil abierto y a la vista, avisa cada 2 minutos (c.vistoEn; js/perfil.js, latido).
  // Se considera conectado si el último aviso fue hace menos de 2,5 minutos.
  // (05-dic-2026, rendimiento) Antes era cada 30 s: cada aviso es un guardado que llega a todos los equipos abiertos.
  var CONECTADO_MS = 150000;
  function marcarConexion(clienteId, conectado) {
    var actual = cache.clientes[clienteId];
    if (!actual || (!conectado && !actual.vistoEn)) return;   // ya figuraba desconectado: no se guarda nada
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (conectado) c.vistoEn = new Date().toISOString();
    else { c.ultimaConexion = c.vistoEn || c.ultimaConexion; c.vistoEn = null; }
    guardarBD(bd);
  }
  // Solo lee (no copia la base): se llama por cada cliente de la lista, cada 15 s y con cada aviso de la nube
  function estadoConexion(clienteId) {
    var c = cache.clientes[clienteId];
    if (!c) return { conectado: false, ultima: null };
    var visto = c.vistoEn ? new Date(c.vistoEn) : null;
    var on = !!visto && Date.now() - visto.getTime() < CONECTADO_MS;
    return { conectado: on, ultima: on ? visto : (visto || (c.ultimaConexion ? new Date(c.ultimaConexion) : null)), cuenta: !!c.cuenta };
  }

  // ===================== Notificaciones del cliente =====================
  // (auditoría, punto 13) ref = { tipo, id } de lo que anuncia (venta, abono, pedido…): el aviso lleva directo a ese registro
  function avisarCliente(clienteId, texto, tipo, ref) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c) return;
    var a = { tipo: tipo || "movimiento", texto: texto };
    if (ref && ref.id) a.ref = { tipo: String(ref.tipo || ""), id: String(ref.id), negocioId: ref.negocioId || idSesion("negocio") || "" };
    agregarAviso(c, a);
    guardarBD(bd);
  }
  function avisosDeCliente(clienteId) {
    var c = cache.clientes[clienteId];   // solo lectura: se copia lo que se devuelve
    return c && c.avisos ? copia(c.avisos).reverse() : [];
  }
  // ===================== Pedidos para retiro en el local (pickup) =====================
  // negocio.pedidos = [{ id, clienteId, cliente, items: [{ sku, nombre, cantidad, valor, emoji, medida }], total, pago: "Se paga en el negocio al retirar",
  //   nota, estado: "solicitado"|"preparacion"|"listo"|"retirado"|"cancelado", historial: [{ estado, fecha, quien }], creadoEn, ventaId }]
  var ESTADOS_PEDIDO = ["solicitado", "preparacion", "listo", "retirado", "cancelado"];
  // Productos que el cliente puede pedir: activos y con stock (o todos si el negocio vende sin stock)
  function catalogoNegocio(negocioId) {
    var n = leerBD().negocios[negocioId];
    if (!n) return [];
    // Tienda online (perfil › Tienda online): cerrada = sin productos para pedir; los productos ocultos no se muestran
    var tienda = n.tienda || {}, ocultos = tienda.ocultos || [];
    if (!estadoTienda(n).abierta) return [];
    var ap = apartadoN(n);
    return (n.inventario || []).filter(function (p) { return !p.inactivo && ocultos.indexOf(p.sku) < 0 && (n.venderSinStock || disponibleN(p, ap) > 0); })
      .map(function (p) { return { sku: p.sku, nombre: p.nombre, valor: Number(p.valor) || 0, stock: disponibleN(p, ap), apartado: ap[p.sku] || 0, emoji: p.emoji || "📦", foto: p.foto || "", categoria: p.categoria || "", medida: p.medida || "un" }; });
  }
  // ===================== Stock apartado por pedidos para retiro (auditoría, punto 22) =====================
  // Al confirmar un pedido, sus productos quedan apartados: salen del stock disponible para la tienda y la caja. Al retirarse y
  // cobrarse pasan a venta (la venta descuenta el stock y el pedido deja de apartar). Si se cancela, vuelven solos al disponible.
  function pedidoAparta(p) { return p && p.estado !== "retirado" && p.estado !== "cancelado" && !p.ventaId; }
  function apartadoN(n, exceptoPedidoId) {
    var ap = {};
    (n.pedidos || []).forEach(function (p) {
      if (!pedidoAparta(p) || p.id === exceptoPedidoId) return;
      (p.items || []).forEach(function (z) { ap[z.sku] = Math.round(((ap[z.sku] || 0) + (Number(z.cantidad) || 0)) * 1000) / 1000; });
    });
    return ap;
  }
  function disponibleN(p, ap) { return Math.max(0, Math.round(((Number(p.stock) || 0) - ((ap && ap[p.sku]) || 0)) * 1000) / 1000); }
  function stockApartado(negocioId, exceptoPedidoId) { var n = cache.negocios[negocioId]; return n ? apartadoN(n, exceptoPedidoId) : {}; }
  // (auditoría, puntos 23 y 24) Una sola regla de cantidad y de precio para crear y para editar un pedido:
  // los productos por peso o volumen se piden en gramos o mililitros (0,3 kg = 300 g); el resto, en unidades enteras.
  // El precio es el de la caja; si el negocio definió en su catálogo un precio solo para la tienda, se usa ese y se indica.
  function porPesoN(p) { var m = p && p.medida; return m === "kg" || m === "g" || m === "l" || m === "ml"; }
  function cantidadPedido(p, cant) {
    var x = Number(cant) || 0;
    if (p && (p.medida === "kg" || p.medida === "l")) return Math.max(0.001, Math.min(999, Math.round(x * 1000) / 1000));
    return Math.max(1, Math.min(999, Math.round(x)));
  }
  function precioPedido(n, p) {
    var normal = Number(p.valor) || 0, of = ofertaVigente(n.tienda, p.sku);
    return of && Number(of.precio) < normal ? { valor: Number(of.precio), oferta: true, soloTienda: true, normal: normal } : { valor: normal, oferta: false, normal: normal };
  }
  function lineaPedido(n, p, cant) {
    var pr = precioPedido(n, p), c = cantidadPedido(p, cant);
    return { sku: p.sku, nombre: p.nombre, cantidad: c, valor: pr.valor, emoji: p.emoji || "📦", medida: p.medida || "un", ubicacion: p.ubicacion || "", oferta: pr.oferta, precioTienda: !!pr.soloTienda, precioNormal: pr.normal };
  }
  function totalPedido(lineas) { return lineas.reduce(function (s, z) { return s + Math.round(z.cantidad * z.valor); }, 0); }
  // (13-nov-2026) Tienda online con aspecto de tienda: precio de oferta vigente, datos públicos y horario de retiro.
  // negocio.tienda += { ofertas: [{ sku, precio, hasta }], destacados: [sku], banners: [{ id, titulo, texto, color, destino }],
  //   secciones: [{ id, on }], color, preparacion (minutos), retiroDesde, retiroHasta ("HH:MM", si no hay horarios del local) }
  // pedido += { retiro: ISO (hora elegida), retiroHasta: ISO (retiro + 2 h) }. Si no se retira antes de retiroHasta, se anula solo.
  var PLAZO_RETIRO_MS = 2 * 3600000;
  function ofertaVigente(t, sku) {
    var hoy = new Date(), iso = hoy.getFullYear() + "-" + ("0" + (hoy.getMonth() + 1)).slice(-2) + "-" + ("0" + hoy.getDate()).slice(-2);
    return ((t && t.ofertas) || []).filter(function (o) { return o.sku === sku && Number(o.precio) > 0 && (!o.hasta || o.hasta >= iso); })[0] || null;
  }
  // ===================== Tienda online: modo y horario propio de pedidos con retiro =====================
  // La tienda tiene su propio horario, distinto del horario de atención presencial del local:
  //   tienda.horarioRetiro = [{ dia: 1..7, abre: "HH:MM", cierra: "HH:MM", cerrado }]  (si no lo define, usa el del local)
  // y un modo que decide si recibe pedidos:
  //   «abierta»     → recibe pedidos siempre (los retiros, dentro de su horario)
  //   «cerrada»     → no recibe pedidos
  //   «automatica»  → recibe pedidos solo mientras está dentro de su horario; se abre y se cierra sola
  // Una sola función (estadoTienda) lo decide para todo el sitio: la tienda del cliente, la vista previa, el panel del
  // negocio y la validación al hacer un pedido.
  var DIAS_TXT = ["", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  function modoTienda(t) { t = t || {}; return t.modo === "abierta" || t.modo === "cerrada" || t.modo === "automatica" ? t.modo : (t.activa === false ? "cerrada" : "abierta"); }
  // De dónde sale el horario de la tienda: el propio, el del local o (en negocios antiguos) un rango «desde / hasta» diario
  function horarioTienda(n) {
    var t = n.tienda || {};
    if (Array.isArray(t.horarioRetiro) && t.horarioRetiro.length) return { fuente: "tienda", dias: t.horarioRetiro };
    if (Array.isArray(n.horarios) && n.horarios.length) return { fuente: "local", dias: n.horarios };
    return { fuente: "simple", dias: [1, 2, 3, 4, 5, 6, 7].map(function (d) { return { dia: d, abre: t.retiroDesde || "09:00", cierra: t.retiroHasta || "21:00", cerrado: false }; }) };
  }
  // (01-dic-2026, punto 17) Un día puede tener un ENTRETIEMPO (pausa): { desde, hasta } dentro del horario. En ese rato el
  // local no atiende: no se retiran pedidos ni se reservan horas.
  function pausaValida(h) { var z = h && h.pausa; return z && z.desde && z.hasta && z.desde < z.hasta && z.desde > h.abre && z.hasta < h.cierra ? { desde: z.desde, hasta: z.hasta } : null; }
  function enPausa(h, hm) { return !!(h && h.pausa && hm >= h.pausa.desde && hm < h.pausa.hasta); }
  function diaDe(lista, dia) { var h = (lista || []).filter(function (x) { return Number(x.dia) === dia; })[0]; return h && !h.cerrado && h.abre && h.cierra && h.abre < h.cierra ? { abre: h.abre, cierra: h.cierra, pausa: pausaValida(h) } : null; }
  // Horario de retiro de un día (1 = lunes … 7 = domingo)
  function horarioRetiroDia(n, dia) { return diaDe(horarioTienda(n).dias, dia); }
  // Horario de atención presencial del local (la agenda de servicios se rige por este, no por el de la tienda)
  function horarioLocalDia(n, dia) { return Array.isArray(n.horarios) && n.horarios.length ? diaDe(n.horarios, dia) : horarioRetiroDia(n, dia); }
  function hhmm(d) { return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function negocioOperativo(n) {
    return !!n && n.estado !== "desactivado" && n.estado !== "eliminado" && !n.cerrado && !(n.dueno && (n.dueno.estado === "desactivada" || n.dueno.estado === "eliminada"));
  }
  function estadoTienda(n, ahora) {
    var t = n.tienda || {}, modo = modoTienda(t), d = ahora || new Date(), hoy = d.getDay() || 7, hm = hhmm(d), h = horarioRetiroDia(n, hoy);
    var base = { modo: modo, fuenteHorario: horarioTienda(n).fuente };
    // (28-nov-2026) Un negocio desactivado o eliminado (o con la cuenta del dueño desactivada) no recibe pedidos ni reservas
    if (!negocioOperativo(n)) return Object.assign(base, { abierta: false, texto: "Este negocio no está disponible por ahora: no recibe pedidos ni reservas." });
    if (modo === "cerrada") return Object.assign(base, { abierta: false, texto: "Cerrada: el negocio la cerró y no recibe pedidos por ahora." });
    // Próxima apertura según el horario (para «automática» y para avisar cuándo se puede retirar)
    var proxima = null;
    for (var i = 0; i < 8 && !proxima; i++) {
      var dd = ((hoy - 1 + i) % 7) + 1, hx = horarioRetiroDia(n, dd);
      if (!hx || (i === 0 && hm >= hx.abre)) continue;
      proxima = { dia: dd, abre: hx.abre, texto: i === 0 ? "hoy a las " + hx.abre : i === 1 ? "mañana a las " + hx.abre : "el " + DIAS_TXT[dd] + " a las " + hx.abre };
    }
    var dentro = !!h && hm >= h.abre && hm < h.cierra && !enPausa(h, hm);
    if (modo === "abierta") return Object.assign(base, { abierta: true, dentroHorario: dentro, hasta: dentro ? h.cierra : null, proxima: proxima,
      texto: "Abierta: recibe pedidos" + (dentro ? " (retiro hoy hasta las " + h.cierra + ")" : proxima ? " para retirar desde " + proxima.texto : "") + "." });
    if (dentro) return Object.assign(base, { abierta: true, dentroHorario: true, hasta: h.cierra, texto: "Abierta según su horario, hasta las " + h.cierra + "." });
    return Object.assign(base, { abierta: false, dentroHorario: false, proxima: proxima,
      texto: proxima ? "Cerrada ahora según su horario: abre " + proxima.texto + "." : "Cerrada: no tiene días con horario de pedidos." });
  }
  function validarRetiro(n, iso) {
    var d = new Date(iso), t = n.tienda || {}, prep = Math.max(0, Number(t.preparacion) || 30);
    if (!iso || isNaN(d.getTime())) throw new Error("Elige el día y la hora en que pasarás a retirar.");
    if (d.getTime() < Date.now() + prep * 60000 - 60000) throw new Error("Elige una hora de retiro con al menos " + prep + " minutos de anticipación (el tiempo para preparar tu pedido).");
    if (d.getTime() > Date.now() + 7 * 86400000) throw new Error("Puedes programar el retiro hasta 7 días adelante.");
    var h = horarioRetiroDia(n, d.getDay() || 7), hm = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    if (!h) throw new Error("Ese día el local está cerrado. Elige otro día.");
    // (auditoría, punto 27) La última hora de retiro es el cierre menos el tiempo de preparación: no se puede pedir para la hora de cierre
    var cc = h.cierra.split(":"), ult = new Date(d); ult.setHours(+cc[0], +cc[1] - prep, 0, 0);
    var ultTxt = ("0" + ult.getHours()).slice(-2) + ":" + ("0" + ult.getMinutes()).slice(-2);
    if (hm < h.abre || d.getTime() > ult.getTime()) throw new Error("Ese día se retira entre " + h.abre + " y " + ultTxt + " h (el local cierra a las " + h.cierra + " h).");
    if (enPausa(h, hm)) throw new Error("Entre las " + h.pausa.desde + " y las " + h.pausa.hasta + " h el local está en entretiempo. Elige otra hora.");
    return d;
  }
  // Los pedidos que no se retiraron dentro de las 2 horas siguientes a la hora elegida se anulan solos (con aviso a ambos)
  var ultimaRevisionRetiros = 0;
  function vencerPedidosAtrasados() {
    if (Date.now() - ultimaRevisionRetiros < 30000) return 0;
    ultimaRevisionRetiros = Date.now();
    // (06-dic-2026, rendimiento) Primero se mira la base sin copiarla: casi siempre no hay pedidos vencidos, y así
    // no se recorre ni se copia toda la base cada 30 segundos.
    var ahoraChk = Date.now();
    var hayVencidos = Object.keys(cache.negocios || {}).some(function (k) {
      var n = cache.negocios[k];
      return !!n && (n.pedidos || []).some(function (p) {
        return p && p.retiroHasta && p.estado !== "retirado" && p.estado !== "cancelado" && new Date(p.retiroHasta).getTime() <= ahoraChk;
      });
    });
    if (!hayVencidos) return 0;
    var bd = leerBD(), ahora = new Date(), n0 = 0;
    Object.keys(bd.negocios || {}).forEach(function (k) {
      var n = bd.negocios[k];
      (n.pedidos || []).forEach(function (p) {
        if (!p.retiroHasta || p.estado === "retirado" || p.estado === "cancelado" || new Date(p.retiroHasta) > ahora) return;
        // (auditoría, punto 27) Un pedido «Listo» que no se retiró a tiempo no se anula solo: las dos partes reciben el aviso
        // (una sola vez) y el negocio decide si esperar o cancelar. Sus productos siguen apartados mientras tanto.
        if (p.estado === "listo") {
          if (p.avisoVencido) return;
          p.avisoVencido = ahora.toISOString();
          var cl = bd.clientes[p.clienteId];
          if (cl) agregarAviso(cl, { tipo: "pedido", pedidoId: p.id, texto: "Tu pedido " + p.id + " en " + n.nombre + " está listo y pasó la hora de retiro. El negocio lo guardará mientras decide; si ya no lo necesitas, cancélalo." });
          agregarAviso(n, { tipo: "pedido", pedidoId: p.id, texto: "El pedido " + p.id + " de " + p.cliente + " está listo pero no se retiró a tiempo. Decide si esperar o cancelarlo." });
          n0++;
          return;
        }
        p.estado = "cancelado"; p.motivo = "No se retiró dentro de las 2 horas siguientes al horario elegido";
        p.historial = (p.historial || []).concat([{ estado: "cancelado", fecha: ahora.toISOString(), quien: "Sistema (plazo de retiro vencido)" }]);
        var cli = bd.clientes[p.clienteId];
        if (cli) agregarAviso(cli, { tipo: "pedido", pedidoId: p.id, texto: "Tu pedido " + p.id + " en " + n.nombre + " se anuló porque no se retiró dentro de las 2 horas siguientes al horario elegido." });
        agregarAviso(n, { tipo: "pedido", pedidoId: p.id, texto: "El pedido " + p.id + " de " + p.cliente + " se anuló: no se retiró a tiempo." });
        n0++;
      });
    });
    if (n0) guardarBD(bd);
    return n0;
  }
  // Todo lo que muestra la tienda al cliente (y al negocio en la vista previa)
  function tiendaPublica(negocioId) {
    var n = leerBD().negocios[negocioId];
    if (!n) return null;
    var t = copia(n.tienda || {}), vend = {};
    (n.pedidos || []).forEach(function (p) { if (p.estado !== "cancelado") (p.items || []).forEach(function (z) { vend[z.sku] = (vend[z.sku] || 0) + (Number(z.cantidad) || 0); }); });
    var cat = catalogoNegocio(negocioId).map(function (p) {
      var o = ofertaVigente(t, p.sku); p.vendidos = vend[p.sku] || 0;
      if (o && Number(o.precio) < p.valor) { p.precioNormal = p.valor; p.valor = Number(o.precio); p.ofertaHasta = o.hasta || ""; }
      return p;
    });
    var tipo = n.tipoNegocio || "productos";
    var est = estadoTienda(n);
    var servicios = tipo === "productos" || !est.abierta ? [] : (n.servicios || []).filter(function (s) { return s.activo !== false && s.enTienda !== false; })
      .map(function (s) { return { id: s.id, nombre: s.nombre, duracion: Number(s.duracion) || 30, precio: Number(s.precio) || 0, tipoPrecio: s.tipoPrecio || "fijo", modalidad: s.modalidad || "local", categoria: s.categoria || "", descripcion: s.descripcion || "", emoji: s.emoji || "🛠️" }; });
    return { id: negocioId, nombre: n.nombre, foto: n.foto || "", direccion: n.direccion || "", comuna: n.comuna || "", telefono: n.telefono || "",
      horarios: Array.isArray(n.horarios) ? copia(n.horarios) : null, tienda: t, activa: est.abierta, estado: est, horarioRetiro: copia(horarioTienda(n)), tipo: tipo,
      catalogo: tipo === "servicios" ? [] : cat, servicios: servicios };
  }
  // ===================== Servicios y reservas (14-nov-2026) =====================
  // negocio.reservas = [{ id, servicioId, servicio, duracion, precio, clienteId, cliente, telefono, inicio, fin (ISO),
  //   estado: "reservada"|"confirmada"|"atendida"|"cancelada"|"noasistio", nota, origen: "cliente"|"negocio", creadoEn, ventaId, motivo }]
  // La agenda usa el horario del local (Mi negocio › Horarios, o el de retiro de la tienda). «capacidad» = cuántas personas
  // se pueden atender a la vez (por defecto 1). El cliente reserva desde la tienda; el negocio, desde Agenda.
  var ESTADOS_RESERVA = ["reservada", "confirmada", "atendida", "cancelada", "noasistio"];
  function agendaDe(n) { var a = n.agenda || {}; return { capacidad: Math.max(1, Math.min(20, Number(a.capacidad) || 1)), anticipacion: Math.max(0, Number(a.anticipacion) || 60), intervalo: [15, 30, 60].indexOf(Number(a.intervalo)) >= 0 ? Number(a.intervalo) : 30 }; }
  function reservaActiva(r) { return r.estado === "reservada" || r.estado === "confirmada"; }
  // Horas de inicio libres para un servicio en un día (AAAA-MM-DD)
  function huecosAgendaN(n, servicioId, diaIso) {
    var s = (n.servicios || []).filter(function (x) { return x.id === servicioId && x.activo !== false; })[0];
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(diaIso || "")) return [];
    var p = diaIso.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]), h = horarioLocalDia(n, d.getDay() || 7);
    if (!h) return [];
    var ag = agendaDe(n), dur = Math.max(5, Number(s.duracion) || 30) * 60000, a = h.abre.split(":"), c = h.cierra.split(":");
    var ini = new Date(d); ini.setHours(+a[0], +a[1], 0, 0); var fin = new Date(d); fin.setHours(+c[0], +c[1], 0, 0);
    var desde = Date.now() + ag.anticipacion * 60000, paso = ag.intervalo * 60000, l = [];
    var ocupadas = (n.reservas || []).filter(reservaActiva).map(function (r) { return [new Date(r.inicio).getTime(), new Date(r.fin).getTime()]; });
    for (var t = ini.getTime(); t + dur <= fin.getTime(); t += paso) {
      if (t < desde) continue;
      // (01-dic-2026, punto 17) La atención no puede caer dentro del entretiempo
      if (h.pausa) { var pd = h.pausa.desde.split(":"), ph = h.pausa.hasta.split(":"), p0 = new Date(d).setHours(+pd[0], +pd[1], 0, 0), p1 = new Date(d).setHours(+ph[0], +ph[1], 0, 0); if (t < p1 && t + dur > p0) continue; }
      var cruces = ocupadas.filter(function (o) { return o[0] < t + dur && o[1] > t; }).length;
      if (cruces < ag.capacidad) l.push(new Date(t).toISOString());
    }
    return l;
  }
  function huecosAgenda(negocioId, servicioId, diaIso) { var n = leerBD().negocios[negocioId]; return n ? huecosAgendaN(n, servicioId, diaIso) : []; }
  function reservasDeNegocio(negocioId) { var n = leerBD().negocios[negocioId]; return n && n.reservas ? copia(n.reservas) : []; }
  function reservasDeCliente(clienteId) {
    var bd = leerBD(), l = [];
    Object.keys(bd.negocios).forEach(function (k) { (bd.negocios[k].reservas || []).forEach(function (r) { if (r.clienteId === clienteId) l.push(Object.assign(copia(r), { negocioId: k, negocio: bd.negocios[k].nombre })); }); });
    return l.sort(function (a, b) { return a.inicio < b.inicio ? -1 : 1; });
  }
  function fechaHoraTxt(d) { return d.getDate() + "/" + (d.getMonth() + 1) + " a las " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) + " h"; }
  // d = { servicioId, inicio (ISO), nota, clienteId? (solo el negocio), cliente?, telefono? (persona sin cuenta, solo el negocio) }
  function crearReserva(negocioId, d) {
    var bd = leerBD(), n = bd.negocios[negocioId], cid = idSesion("cliente"), c = null;
    if (!n) throw new Error("El negocio no existe.");
    if (cid) {
      c = bd.clientes[cid];
      if (!c || !c.cuenta || c.negocios.indexOf(negocioId) < 0 || !c.fichas[negocioId] || c.fichas[negocioId].eliminadoEn) throw new Error("Solo puedes reservar en tus negocios vinculados.");
      if (!negocioOperativo(n)) throw new Error(n.nombre + " no está disponible por ahora: no recibe reservas.");
    } else {
      duenoDe(bd, negocioId);
      if (d.clienteId) c = bd.clientes[d.clienteId] || null;
    }
    var s = (n.servicios || []).filter(function (x) { return x.id === d.servicioId && x.activo !== false; })[0];
    if (!s) throw new Error("Ese servicio ya no está disponible.");
    var inicio = new Date(d.inicio);
    if (isNaN(inicio.getTime())) throw new Error("Elige el día y la hora.");
    // El negocio puede agendar en cualquier hora libre del horario; el cliente, solo en las que ofrece la agenda
    var libres = huecosAgendaN(n, s.id, inicio.getFullYear() + "-" + ("0" + (inicio.getMonth() + 1)).slice(-2) + "-" + ("0" + inicio.getDate()).slice(-2));
    if (cid && libres.indexOf(inicio.toISOString()) < 0) throw new Error("Esa hora ya no está disponible. Elige otra.");
    // (auditoría, punto 34) El negocio también ve si la hora ya está ocupada: puede agendar igual (sobrecupo) solo a propósito
    var ag0 = agendaDe(n), finN = inicio.getTime() + (Number(s.duracion) || 30) * 60000;
    var cruces = (n.reservas || []).filter(reservaActiva).filter(function (x) { return new Date(x.inicio).getTime() < finN && new Date(x.fin).getTime() > inicio.getTime(); }).length;
    var sobrecupo = !cid && cruces >= ag0.capacidad;
    if (sobrecupo && !d.sobrecupo) { var eS = new Error("A esa hora ya hay " + cruces + (cruces === 1 ? " reserva" : " reservas") + " y tu agenda atiende " + ag0.capacidad + " a la vez."); eS.sobrecupo = true; throw eS; }
    var nombre = c ? (c.nombre + " " + (c.apellido || "")).trim() : String(d.cliente || "").trim().slice(0, 80);
    if (!nombre) throw new Error("Escribe el nombre de la persona.");
    // (14-nov-2026) Servicios a domicilio (gasfíter, electricista, constructor…) y a cotizar
    var modo = s.modalidad || "local", enDomicilio = modo === "domicilio" || (modo === "ambos" && !!d.enDomicilio);
    var direccion = String(d.direccion || "").trim().slice(0, 160);
    if (enDomicilio && direccion.length < 5) throw new Error("Escribe la dirección donde se hará el trabajo.");
    var r = { id: "RS-" + Date.now().toString(36).toUpperCase().slice(-6), servicioId: s.id, servicio: s.nombre, duracion: Number(s.duracion) || 30, precio: Number(s.precio) || 0,
      tipoPrecio: s.tipoPrecio || "fijo", enDomicilio: enDomicilio, direccion: enDomicilio ? direccion : "",
      clienteId: c ? c.id : "", cliente: nombre, telefono: c ? (c.telefono || "") : String(d.telefono || "").trim().slice(0, 20), inicio: inicio.toISOString(),
      fin: new Date(inicio.getTime() + (Number(s.duracion) || 30) * 60000).toISOString(), estado: cid ? "reservada" : "confirmada", nota: String(d.nota || "").trim().slice(0, 200),
      origen: cid ? "cliente" : "negocio", creadoEn: new Date().toISOString() };
    if (sobrecupo) r.sobrecupo = true;
    n.reservas = (n.reservas || []).concat([r]).slice(-2000);
    if (cid) agregarAviso(n, { tipo: "reserva", texto: "Nueva reserva " + r.id + ": " + r.servicio + " para " + r.cliente + " el " + fechaHoraTxt(inicio) + "." });
    else if (c) agregarAviso(c, { tipo: "reserva", texto: n.nombre + " te agendó «" + r.servicio + "» el " + fechaHoraTxt(inicio) + "." });
    guardarBD(bd);
    return copia(r);
  }
  function cambiarEstadoReserva(negocioId, id, estado, extra) {
    if (ESTADOS_RESERVA.indexOf(estado) < 0) throw new Error("Estado no válido.");
    var bd = leerBD(), n = bd.negocios[negocioId], cid = idSesion("cliente");
    if (!n) throw new Error("El negocio no existe.");
    if (!cid) duenoDe(bd, negocioId);
    var r = (n.reservas || []).filter(function (x) { return x.id === id; })[0];
    if (!r || (cid && r.clienteId !== cid)) throw new Error("La reserva no existe.");
    if (cid && (estado !== "cancelada" || !reservaActiva(r))) throw new Error("Solo puedes cancelar una reserva vigente.");
    // (auditoría, punto 40) Cancelada, no asistió y atendida son estados finales: no se transforman en otros. Para atender
    // a alguien con una reserva cancelada se crea una reserva o una venta nueva. Única excepción: si se anula la venta con
    // que se atendió, la reserva vuelve a «confirmada» (punto 4).
    var porAnulacion = !!(extra && extra.porAnulacion);
    if (porAnulacion) { if (r.estado !== "atendida" || estado !== "confirmada") throw new Error("Esta reserva no se puede reabrir."); }
    else if (!reservaActiva(r)) throw new Error("Esta reserva ya está cerrada (" + r.estado + "). Si necesitas atender a la persona, crea una reserva o una venta nueva.");
    if (porAnulacion) { r.ventaAnulada = r.ventaId || ""; delete r.ventaId; }
    r.estado = estado; r.cambiadoEn = new Date().toISOString();
    if (extra && extra.ventaId) r.ventaId = extra.ventaId;
    if (extra && extra.motivo) r.motivo = String(extra.motivo).slice(0, 200);
    var cli = r.clienteId ? bd.clientes[r.clienteId] : null, cuando = fechaHoraTxt(new Date(r.inicio));
    var txt = { confirmada: porAnulacion ? "anuló la venta " + (r.ventaAnulada || "") + " de tu reserva de «" + r.servicio + "» del " + cuando + ": la reserva vuelve a quedar confirmada" : "confirmó tu reserva de «" + r.servicio + "» para el " + cuando, cancelada: "canceló tu reserva de «" + r.servicio + "» del " + cuando + (r.motivo ? " (" + r.motivo + ")" : "") }[estado];
    if (cli && txt && !cid) agregarAviso(cli, { tipo: "reserva", texto: n.nombre + " " + txt + "." });
    if (cid) agregarAviso(n, { tipo: "reserva", texto: r.cliente + " canceló su reserva de «" + r.servicio + "» del " + cuando + "." });
    guardarBD(bd);
    return copia(r);
  }
  // ===================== Promesas de pago del cliente (14-nov-2026) =====================
  // ficha.promesas = [{ id, monto, fecha (AAAA-MM-DD), nota, creadaEn, pagadoAlCrear }]. El cliente avisa cuánto podrá abonar y
  // cuándo; el negocio la ve en la ficha. Se cumple si, desde que la hizo, pagó ese monto antes de la fecha (lo calcula js/perfil.js).
  function crearPromesaPago(negocioId, d) {
    var cid = idSesion("cliente"), bd = leerBD(), c = cid ? bd.clientes[cid] : null, n = bd.negocios[negocioId];
    if (!c || !n || !c.fichas[negocioId]) throw new Error("Solo puedes avisar pagos en tus negocios vinculados.");
    var f = c.fichas[negocioId], movs = f.movs || {}, monto = Math.round(Number(d.monto) || 0), deuda = deudaDeFicha(f).deuda;
    if (!(monto > 0)) throw new Error("Escribe cuánto podrás pagar.");
    if (monto > deuda) throw new Error("Es más de lo que debes (" + pesosTxt0(deuda) + ").");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || "")) throw new Error("Elige la fecha en que pagarás.");
    var pagado = (movs.pagos || []).reduce(function (s, p) { return s + (Number(p.monto) || 0); }, 0);
    var pr = { id: "PP-" + Date.now().toString(36).toUpperCase().slice(-5), monto: monto, fecha: d.fecha, nota: String(d.nota || "").trim().slice(0, 160), creadaEn: new Date().toISOString(), pagadoAlCrear: pagado };
    f.promesas = (f.promesas || []).concat([pr]).slice(-50);
    agregarAviso(n, { tipo: "promesa", clienteId: c.id, texto: c.nombre + " " + (c.apellido || "") + " avisa que pagará " + pesosTxt0(monto) + " el " + d.fecha.split("-").reverse().join("/") + (pr.nota ? " («" + pr.nota + "»)" : "") + "." });
    guardarBD(bd);
    return copia(pr);
  }
  function promesasDe(clienteId, negocioId) { var c = leerBD().clientes[clienteId], f = c && c.fichas[negocioId]; return f && f.promesas ? copia(f.promesas) : []; }
  // ===================== Resumen de todos los negocios del dueño (14-nov-2026) =====================
  function resumenSucursales() {
    var s = sesionActual(); if (!s) return [];
    var bd = leerBD(), h0 = new Date(); h0.setHours(0, 0, 0, 0); var m0 = new Date(h0.getFullYear(), h0.getMonth(), 1);
    return negociosDelDueno(bd, s.dueno.rut).filter(function (n) { return n.estado !== "eliminado"; }).map(function (n) {
      // (etapa 2) Del núcleo: las mismas cifras que el Resumen de cada negocio (las ventas que ocurrieron, menos lo anulado
      // y devuelto). La deuda incluye a los clientes archivados: si deben, la deuda existe.
      var ventas = (n.mostrador || []).slice(), deuda = 0, fin = new Date(Date.now() + 60000);
      Object.keys(bd.clientes).forEach(function (k) { var f = bd.clientes[k].fichas && bd.clientes[k].fichas[n.id]; if (!f || !f.movs) return; ventas = ventas.concat(f.movs.compras || []); deuda += deudaDeFicha(f).deuda; });
      var mov = { ventas: ventas, anuladas: n.ventasAnuladas || [] }, pHoy = NUCLEO.periodo(mov, h0, fin), pMes = NUCLEO.periodo(mov, m0, fin);
      var hoy = pHoy.neto, mes = pMes.neto, nv = pHoy.n;
      return { id: n.id, nombre: n.nombre || "Negocio", hoy: hoy, mes: mes, ventasHoy: nv, deuda: deuda, pedidos: (n.pedidos || []).filter(function (p) { return p.estado !== "retirado" && p.estado !== "cancelado"; }).length,
        reservasHoy: (n.reservas || []).filter(function (r) { var f = new Date(r.inicio); return reservaActiva(r) && f >= h0 && f < new Date(h0.getTime() + 86400000); }).length, tipo: n.tipoNegocio || "productos" };
    });
  }
  function pedidosDeNegocio(negocioId) { var n = cache.negocios[negocioId]; return n && n.pedidos ? copia(n.pedidos) : []; }
  function pedidosDeCliente(clienteId) {
    var bd = leerBD(), l = [];
    Object.keys(bd.negocios).forEach(function (k) {
      (bd.negocios[k].pedidos || []).forEach(function (p) { if (p.clienteId === clienteId) l.push(Object.assign(copia(p), { negocioId: k, negocio: bd.negocios[k].nombre })); });
    });
    return l.sort(function (a, b) { return a.creadoEn < b.creadoEn ? 1 : -1; });
  }
  // El cliente (con sesión) pide productos a un negocio al que está vinculado. Pago: solo efectivo al retirar.
  function crearPedido(negocioId, items, nota, retiro) {
    var cid = idSesion("cliente"), bd = leerBD(), c = cid ? bd.clientes[cid] : null, n = bd.negocios[negocioId];
    if (!c || !c.cuenta) throw new Error("Inicia sesión como cliente para hacer un pedido.");
    if (!n || c.negocios.indexOf(negocioId) < 0 || !c.fichas[negocioId] || c.fichas[negocioId].eliminadoEn) throw new Error("Solo puedes pedir en tus negocios vinculados.");
    var estT = estadoTienda(n);
    if (!estT.abierta) throw new Error("La tienda de " + n.nombre + " no recibe pedidos ahora. " + estT.texto);
    // (30-nov-2026) Un pedido abierto a la vez por negocio: mientras el anterior está «solicitado» o «en preparación», lo que
    // el cliente quiera sumar o cambiar se hace en ESE pedido. Cuando está «listo para retiro», ya puede hacer otro.
    var abierto = (n.pedidos || []).filter(function (x) { return x.clienteId === c.id && (x.estado === "solicitado" || x.estado === "preparacion"); })[0];
    if (abierto) throw new Error("Ya tienes el pedido " + abierto.id + " abierto en " + n.nombre + ". Agrega o cambia los productos en ese pedido; podrás hacer otro cuando esté listo para retiro.");
    var horaRetiro = validarRetiro(n, retiro);
    var inv = {}; (n.inventario || []).forEach(function (p) { inv[p.sku] = p; });
    var ap = apartadoN(n);
    var lineas = (items || []).map(function (z) {
      var p = inv[z.sku];
      if (!p || p.inactivo) throw new Error("Un producto ya no está disponible. Actualiza tu pedido.");
      var l = lineaPedido(n, p, z.cantidad), disp = disponibleN(p, ap);
      if (!n.venderSinStock && l.cantidad > disp) throw new Error("No hay stock suficiente de " + p.nombre + " (quedan " + disp + (porPesoN(p) ? " " + p.medida : "") + ").");
      return l;
    });
    if (!lineas.length) throw new Error("Agrega al menos un producto a tu pedido.");
    var totalP = totalPedido(lineas), minimo = Number((n.tienda || {}).minimo) || 0;
    if (minimo && totalP < minimo) throw new Error("El pedido mínimo en esta tienda es de " + pesosTxt0(minimo) + ".");
    var ahora = new Date().toISOString();
    var pedido = { id: "PK-" + Date.now().toString(36).toUpperCase().slice(-6), clienteId: c.id, cliente: (c.nombre + " " + (c.apellido || "")).trim(),
      telefono: c.telefono || "", items: lineas, total: totalP, pago: "Se paga en el negocio al retirar",
      retiro: horaRetiro.toISOString(), retiroHasta: new Date(horaRetiro.getTime() + PLAZO_RETIRO_MS).toISOString(),
      nota: String(nota || "").trim().slice(0, 300), estado: "solicitado", historial: [{ estado: "solicitado", fecha: ahora, quien: "Cliente" }], creadoEn: ahora, apartaStock: true };
    n.pedidos = (n.pedidos || []).concat([pedido]).slice(-300);
    var hr = ("0" + horaRetiro.getHours()).slice(-2) + ":" + ("0" + horaRetiro.getMinutes()).slice(-2);
    agregarAviso(n, { tipo: "pedido", pedidoId: pedido.id, texto: "Nuevo pedido " + pedido.id + " de " + pedido.cliente + " por " + pesosTxt0(pedido.total) + " para retiro el " +
      horaRetiro.getDate() + "/" + (horaRetiro.getMonth() + 1) + " a las " + hr + " h (se paga en el negocio al retirar)." });
    guardarBD(bd);
    return copia(pedido);
  }
  // El negocio (o el cliente, solo para cancelar mientras está «solicitado») cambia el estado del pedido
  function cambiarEstadoPedido(negocioId, pedidoId, estado, quien, extra) {
    if (ESTADOS_PEDIDO.indexOf(estado) < 0) throw new Error("Estado no válido.");
    var bd = leerBD(), n = bd.negocios[negocioId], cid = idSesion("cliente");
    if (!n) throw new Error("El negocio no existe.");
    if (!cid) duenoDe(bd, negocioId);
    var p = (n.pedidos || []).filter(function (x) { return x.id === pedidoId; })[0];
    if (!p) throw new Error("El pedido no existe.");
    // (auditoría, punto 27) Derecho a retracto: el cliente puede cancelar su pedido mientras no lo haya retirado
    if (cid && (p.clienteId !== cid || estado !== "cancelado")) throw new Error("Solo puedes cancelar tu pedido.");
    // (auditoría, punto 40) Los estados finales no se transforman en otros. La única excepción es la anulación de la venta
    // con que se retiró: el pedido pasa a «cancelado: venta anulada» (punto 4).
    var porAnulacion = !!(extra && extra.porAnulacion);
    if (p.estado === "cancelado" || (p.estado === "retirado" && !(porAnulacion && estado === "cancelado"))) throw new Error("Este pedido ya está cerrado.");
    if (porAnulacion) p.ventaAnulada = extra.ventaId || p.ventaId || "";
    // (auditoría 28-nov-2026) RETIRO PROFESIONAL: un pedido queda «Listo» solo con TODOS sus productos recolectados, y se
    // entrega solo si está «Listo» y con su venta cobrada en la caja (la caja es la única puerta de cobro: medio de pago real,
    // arqueo del cajero y boleta). Así no se entrega una bolsa incompleta ni un pedido sin pagar.
    var faltanRec = (p.items || []).filter(function (z) { return !z.recogido; }).length;
    if (estado === "listo" && faltanRec) throw new Error("Faltan " + faltanRec + (faltanRec === 1 ? " producto" : " productos") + " por recolectar: márcalos en la lista del pedido antes de dejarlo listo para retiro.");
    if (estado === "retirado") {
      if (p.estado !== "listo") throw new Error("El pedido " + p.id + " todavía no está listo para retiro: primero se recolectan todos sus productos.");
      if (faltanRec) throw new Error("Faltan " + faltanRec + (faltanRec === 1 ? " producto" : " productos") + " por recolectar en el pedido " + p.id + ".");
      if (!extra || !extra.ventaId) throw new Error("La entrega se registra en la caja, con su cobro: usa «Entregar en caja».");
      // (01-dic-2026, punto 45) Una entrega se une a UNA sola venta: si ya tiene una, no se acepta otra
      if (p.ventaId && p.ventaId !== extra.ventaId) throw new Error("El pedido " + p.id + " ya está unido a la venta " + p.ventaId + ".");
    }
    p.estado = estado;
    if (estado === "cancelado") p.canceladoPor = cid ? "cliente" : "negocio";
    p.historial = (p.historial || []).concat([{ estado: estado, fecha: new Date().toISOString(), quien: String(quien || "").slice(0, 60) }]);
    if (extra && extra.ventaId && !porAnulacion) p.ventaId = extra.ventaId;
    if (extra && extra.motivo) p.motivo = String(extra.motivo).slice(0, 200);
    var txt = { preparacion: "está en preparación", listo: "está listo para retiro. ¡Te esperamos!", retirado: "fue retirado. ¡Gracias por tu compra!", cancelado: porAnulacion ? "quedó cancelado porque se anuló la venta " + (p.ventaAnulada || "") : "fue cancelado" }[estado];
    var cli = bd.clientes[p.clienteId];
    if (cli && txt && !cid) agregarAviso(cli, { tipo: "pedido", pedidoId: p.id, texto: "Tu pedido " + p.id + " en " + n.nombre + " " + txt + (p.motivo && estado === "cancelado" ? " (" + p.motivo + ")" : "") });
    if (cid) agregarAviso(n, { tipo: "pedido", pedidoId: p.id, texto: "El cliente " + p.cliente + " canceló el pedido " + p.id + (p.estado === "listo" ? " (estaba listo)" : "") + ". Sus productos volvieron al stock disponible." });
    guardarBD(bd);
    return copia(p);
  }
  // Pedido abierto sobre el que puede actuar el cliente dueño del pedido (con sesión) o el dueño del negocio
  function pedidoAbierto(bd, negocioId, pedidoId) {
    var n = bd.negocios[negocioId], cid = idSesion("cliente");
    if (!n) throw new Error("El negocio no existe.");
    if (!cid) duenoDe(bd, negocioId);
    var p = (n.pedidos || []).filter(function (x) { return x.id === pedidoId; })[0];
    if (!p || (cid && p.clienteId !== cid)) throw new Error("El pedido no existe.");
    if (p.estado === "retirado" || p.estado === "cancelado") throw new Error("Este pedido ya está cerrado.");
    return { n: n, p: p, cid: cid };
  }
  function notaChat(p, texto) {
    p.chat = (p.chat || []).concat([{ de: "sistema", quien: "", texto: texto, fecha: new Date().toISOString() }]).slice(-150);
  }
  // Lista de recolección: el negocio marca cada producto a medida que lo junta. Al marcar el primero, el pedido pasa a «En preparación».
  // pedido.items[i].recogido = true|false · recogidoEn (ISO) · recogidoPor
  function recolectarItemPedido(negocioId, pedidoId, sku, recogido, quien) {
    var bd = leerBD(), r = pedidoAbierto(bd, negocioId, pedidoId), p = r.p;
    if (r.cid) throw new Error("Solo el negocio marca los productos recolectados.");
    if (p.estado === "listo") throw new Error("El pedido ya está listo para retiro.");
    var z = p.items.filter(function (x) { return x.sku === sku; })[0];
    if (!z) throw new Error("Ese producto ya no está en el pedido (el cliente lo cambió).");
    if (recogido && z.noDisponible) throw new Error(z.nombre + " está marcado como no disponible: espera la respuesta del cliente.");
    z.recogido = !!recogido;
    z.recogidoEn = recogido ? new Date().toISOString() : "";
    z.recogidoPor = recogido ? String(quien || "").slice(0, 60) : "";
    if (recogido && p.estado === "solicitado") {
      p.estado = "preparacion";
      p.historial = (p.historial || []).concat([{ estado: "preparacion", fecha: new Date().toISOString(), quien: String(quien || "").slice(0, 60) }]);
      var cli = bd.clientes[p.clienteId];
      if (cli) agregarAviso(cli, { tipo: "pedido", pedidoId: p.id, texto: "Tu pedido " + p.id + " en " + r.n.nombre + " está en preparación" });
    }
    guardarBD(bd);
    return copia(p);
  }
  // (01-dic-2026, punto 40) PRODUCTO NO DISPONIBLE EN LA RECOLECCIÓN. Si al juntar el pedido un producto no está (aunque el
  // stock dijera que sí), el negocio lo marca «no disponible» y puede ofrecer el producto más parecido (escaneándolo o
  // digitándolo). El cliente acepta el reemplazo o quita el producto del pedido. Mientras no responda, el pedido no puede
  // quedar «Listo para retirar» (ese producto no está recolectado).
  // item.noDisponible = { fecha, quien, reemplazo: { sku, nombre, valor, cantidad, emoji, medida } | null }
  function marcarNoDisponible(negocioId, pedidoId, sku, reemplazoSku, cantidad, quien) {
    var bd = leerBD(), r = pedidoAbierto(bd, negocioId, pedidoId), p = r.p, n = r.n;
    if (r.cid) throw new Error("Solo el negocio marca un producto como no disponible.");
    if (p.estado === "listo") throw new Error("El pedido ya está listo para retiro.");
    var z = p.items.filter(function (x) { return x.sku === sku; })[0];
    if (!z) throw new Error("Ese producto ya no está en el pedido.");
    if (z.recogido) throw new Error("Ese producto ya está recolectado.");
    var rem = null;
    if (reemplazoSku) {
      var x = (n.inventario || []).filter(function (y) { return y.sku === reemplazoSku || (y.barra && y.barra === reemplazoSku); })[0];
      if (!x || x.inactivo) throw new Error("No se encontró el producto de reemplazo en tu inventario.");
      if (x.sku === sku) throw new Error("El reemplazo debe ser un producto distinto.");
      if (p.items.some(function (y) { return y.sku === x.sku; })) throw new Error(x.nombre + " ya está en el pedido: cambia su cantidad con el cliente por el chat.");
      var l = lineaPedido(n, x, Number(cantidad) || z.cantidad), disp = disponibleN(x, apartadoN(n, p.id));
      if (!n.venderSinStock && l.cantidad > disp) throw new Error("No hay stock suficiente de " + x.nombre + " (quedan " + disp + ").");
      rem = { sku: l.sku, nombre: l.nombre, valor: l.valor, cantidad: l.cantidad, emoji: l.emoji || "", medida: l.medida || "" };
    }
    z.noDisponible = { fecha: new Date().toISOString(), quien: String(quien || "").slice(0, 60), reemplazo: rem };
    var txt = z.nombre + " no está disponible." + (rem ? " El negocio te ofrece " + rem.cantidad + " × " + rem.nombre + " (" + pesosTxt0(Math.round(rem.cantidad * rem.valor)) + ") en su lugar: acéptalo o quítalo del pedido." : " Quítalo del pedido para seguir con la recolección.");
    notaChat(p, txt);
    var cli = bd.clientes[p.clienteId];
    if (cli) agregarAviso(cli, { tipo: "pedido", pedidoId: p.id, texto: "Pedido " + p.id + " en " + n.nombre + ": " + txt });
    guardarBD(bd);
    return copia(p);
  }
  // El cliente responde: accion = "aceptar" (el reemplazo entra al pedido) | "quitar" (el producto sale del pedido)
  function responderNoDisponible(negocioId, pedidoId, sku, accion) {
    var bd = leerBD(), r = pedidoAbierto(bd, negocioId, pedidoId), p = r.p, n = r.n;
    if (!r.cid) throw new Error("Lo responde el cliente desde su cuenta.");
    var i = -1; p.items.forEach(function (x, k) { if (x.sku === sku) i = k; });
    var z = i >= 0 ? p.items[i] : null;
    if (!z || !z.noDisponible) throw new Error("Ese producto ya no tiene nada por responder.");
    var rem = z.noDisponible.reemplazo, txt;
    if (accion === "aceptar") {
      if (!rem) throw new Error("No hay un reemplazo ofrecido.");
      p.items[i] = { sku: rem.sku, nombre: rem.nombre, valor: rem.valor, cantidad: rem.cantidad, emoji: rem.emoji, medida: rem.medida, reemplazaA: z.nombre, recogido: false, recogidoEn: "", recogidoPor: "" };
      txt = "El cliente aceptó " + rem.cantidad + " × " + rem.nombre + " en lugar de " + z.nombre + ".";
    } else {
      if (p.items.length === 1) throw new Error("Es el único producto del pedido: si ya no lo necesitas, cancela el pedido.");
      p.items.splice(i, 1);
      txt = "El cliente quitó " + z.nombre + " del pedido (no estaba disponible).";
    }
    var antes = p.total;
    p.total = totalPedido(p.items);
    txt += " Nuevo total: " + pesosTxt0(p.total) + (antes !== p.total ? " (antes " + pesosTxt0(antes) + ")" : "") + ".";
    notaChat(p, txt);
    agregarAviso(n, { tipo: "pedido", pedidoId: p.id, texto: "Pedido " + p.id + " de " + p.cliente + ": " + txt });
    guardarBD(bd);
    return copia(p);
  }
  // El cliente cambia, agrega o quita productos que el negocio todavía no recolecta (solo con el pedido solicitado o en preparación).
  // items = [{ sku, cantidad }] (la lista completa como debe quedar)
  function editarItemsPedido(negocioId, pedidoId, items) {
    var bd = leerBD(), r = pedidoAbierto(bd, negocioId, pedidoId), p = r.p, n = r.n;
    if (!r.cid) throw new Error("Solo el cliente puede cambiar los productos de su pedido.");
    if (p.estado !== "solicitado" && p.estado !== "preparacion") throw new Error("El pedido ya está listo: no se pueden cambiar los productos. Escríbele al negocio por el chat.");
    var inv = {}; (n.inventario || []).forEach(function (x) { inv[x.sku] = x; });
    var antes = {}; p.items.forEach(function (z) { antes[z.sku] = z; });
    var pedidos = {};
    (items || []).forEach(function (z) { var c = Number(z.cantidad) || 0; if (z.sku && c > 0) pedidos[z.sku] = Math.min(999, Math.round(((pedidos[z.sku] || 0) + c) * 1000) / 1000); });
    // Lo que el negocio ya recolectó no se puede tocar
    p.items.forEach(function (z) {
      if (z.recogido && pedidos[z.sku] !== z.cantidad) throw new Error("El negocio ya recolectó " + z.nombre + ": ese producto no se puede cambiar ni quitar.");
    });
    var apOtros = apartadoN(n, p.id);   // lo que apartan los demás pedidos (el propio se puede reacomodar)
    var lineas = Object.keys(pedidos).map(function (sku) {
      var a = antes[sku], x = inv[sku];
      if (a && a.recogido) return a;
      if (!x || x.inactivo) throw new Error("Un producto ya no está disponible. Actualiza tu pedido.");
      var l = lineaPedido(n, x, pedidos[sku]), disp = disponibleN(x, apOtros);
      if (!n.venderSinStock && l.cantidad > disp) throw new Error("No hay stock suficiente de " + x.nombre + " (quedan " + disp + ").");
      // Lo que ya estaba en el pedido conserva el precio con que se pidió
      if (a) { l.valor = a.valor; l.oferta = !!a.oferta; l.precioTienda = !!a.precioTienda; }
      l.recogido = false; l.recogidoEn = ""; l.recogidoPor = "";
      return l;
    });
    if (!lineas.length) throw new Error("Tu pedido quedaría vacío. Si ya no lo necesitas, cancélalo.");
    var partes = [];
    lineas.forEach(function (z) {
      var a = antes[z.sku];
      if (!a) partes.push("agregó " + z.cantidad + " × " + z.nombre);
      else if (a.cantidad !== z.cantidad) partes.push(z.nombre + ": " + a.cantidad + " → " + z.cantidad);
    });
    p.items.forEach(function (a) { if (!pedidos[a.sku]) partes.push("quitó " + a.nombre); });
    if (!partes.length) throw new Error("No hiciste cambios en el pedido.");
    var totalAntes = p.total;
    p.items = lineas;
    p.total = totalPedido(lineas);
    p.editadoEn = new Date().toISOString();
    var txt = "El cliente cambió el pedido: " + partes.join(" · ") + ". Nuevo total: " + pesosTxt0(p.total) + (totalAntes !== p.total ? " (antes " + pesosTxt0(totalAntes) + ")" : "") + ".";
    notaChat(p, txt);
    agregarAviso(n, { tipo: "pedido", pedidoId: p.id, texto: "Pedido " + p.id + " de " + p.cliente + ": " + txt.replace("El cliente cambió el pedido: ", "") });
    guardarBD(bd);
    return copia(p);
  }
  // Chat del pedido entre el cliente y el negocio, mientras el pedido está abierto. pedido.chat = [{ de: "cliente"|"negocio"|"sistema", quien, texto, fecha }]
  // (01-dic-2026, punto 40) Groserías en el chat: se tapan con negro (■) en vez de bloquear el mensaje, así cada uno sigue
  // escribiendo libremente pero nadie lee el insulto. Se comparan sin tildes ni mayúsculas y por palabra completa.
  var GROSERIAS = ["huevon", "huevona", "hueon", "hueona", "weon", "weona", "aweonao", "aweonado", "ahueonao", "conchetumare", "conchetumadre", "conchesumadre", "ctm", "csm", "chucha", "puta", "puto", "putas", "putos",
    "mierda", "culiao", "culia", "culiado", "culiada", "maricon", "maricona", "maraco", "hijueputa", "pendejo", "pendeja", "cabron", "cabrona", "imbecil", "estupido", "estupida", "idiota", "tarado", "tarada", "pelotudo", "pelotuda", "gil", "saco wea", "wea", "weas"];
  function censurarTexto(t) {
    return String(t || "").replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g, function (w) {
      var k = w.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      return GROSERIAS.indexOf(k) >= 0 ? new Array(w.length + 1).join("■") : w;
    });
  }
  function mensajePedido(negocioId, pedidoId, texto, quien) {
    var t = censurarTexto(String(texto || "").trim().slice(0, 400));
    if (!t) throw new Error("Escribe un mensaje.");
    var bd = leerBD(), r = pedidoAbierto(bd, negocioId, pedidoId), p = r.p;
    // (01-dic-2026, punto 40) Desde «Listo para retirar» en adelante ya no se envían mensajes
    if (p.estado === "listo") throw new Error("El pedido ya está listo para retirar: el chat quedó cerrado.");
    p.chat = (p.chat || []).concat([{ de: r.cid ? "cliente" : "negocio", quien: String(quien || (r.cid ? p.cliente : r.n.nombre)).slice(0, 60), texto: t, fecha: new Date().toISOString() }]).slice(-150);
    guardarBD(bd);
    return copia(p);
  }
  // ===================== Ventas de mostrador (sin cliente), registradas desde el Libro diario =====================
  // negocio.mostrador = [{ id, fecha, total, medio, asistente, items, libro: true }]
  function mostradorDe(negocioId) { var n = leerBD().negocios[negocioId]; return n && n.mostrador ? copia(n.mostrador) : []; }
  function guardarMostrador(negocioId, ventas) {
    var bd = leerBD(), n = bd.negocios[negocioId];
    if (!n) return;
    n.mostrador = aplicarSoloCambio("most|" + negocioId, ventas, n.mostrador || []).slice(0, 5000);   // (auditoría, punto 2)
    guardarBD(bd);
  }
  // ===================== Turno del negocio: cajero asignado =====================
  // negocio.turno = { cajero, rut, inicio } (el turno abierto) · negocio.turnos = [{ cajero, rut, inicio, fin }] · negocio.cajeros = [nombres]
  function duenoDe(bd, negocioId) {
    var s = sesionActual(), n = bd.negocios[negocioId];
    if (!s || !n || !rutIgual(n.dueno.rut, s.dueno.rut)) throw new Error("Este negocio no es tuyo.");
    return n;
  }
  // apertura (opcional) = { fondo, detalle: { "10": n, "50": n, … } }: dinero con que parte la caja del turno
  function resumenTurno(t, fin) {
    var r = { cajero: t.cajero, rut: t.rut || "", inicio: t.inicio, fin: fin };
    if (t.fondo != null) r.fondo = t.fondo;
    if (t.cierreId) r.cierreId = t.cierreId;
    return r;
  }
  function iniciarTurno(negocioId, cajero, rut, apertura) {
    cajero = String(cajero || "").trim().slice(0, 60);
    if (!cajero) throw new Error("Escribe el nombre del cajero de turno.");
    var bd = leerBD(), n = duenoDe(bd, negocioId), ahora = new Date().toISOString();
    if (n.turno) n.turnos = (n.turnos || []).concat([resumenTurno(n.turno, ahora)]).slice(-200);
    n.turno = { cajero: cajero, rut: String(rut || "").trim().slice(0, 12), inicio: ahora };
    if (apertura) {
      n.turno.fondo = Math.max(0, Math.round(Number(apertura.fondo) || 0));
      n.turno.apertura = {};
      Object.keys(apertura.detalle || {}).forEach(function (k) { var c = Math.max(0, Math.round(Number(apertura.detalle[k]) || 0)); if (c) n.turno.apertura[k] = c; });
    }
    var lista = n.cajeros || [];
    if (lista.indexOf(cajero) < 0) n.cajeros = lista.concat([cajero]).slice(-50);
    guardarBD(bd);
    return n.turno;
  }
  // cierreId (opcional): el cierre de caja con que terminó el turno (queda en el registro de turnos del cajero)
  function terminarTurno(negocioId, cierreId) {
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    if (!n.turno) return;
    if (cierreId) n.turno.cierreId = String(cierreId).slice(0, 30);
    n.turnos = (n.turnos || []).concat([resumenTurno(n.turno, new Date().toISOString())]).slice(-200);
    delete n.turno;
    guardarBD(bd);
  }
  // (21-nov-2026) TURNO = registro de quién está trabajando (asistencia). No abre la caja ni autoriza a vender: para vender
  // hay que asignar al trabajador a un punto de venta (con su fondo). «responsable»: quien inició el turno.
  function limpiarActivos(l) {
    var t = function (v, m) { return String(v || "").trim().slice(0, m); };
    return (l || []).slice(0, 60).map(function (a) { return { id: t(a.id, 12), nombre: t(a.nombre, 60), rut: t(a.rut, 12), desde: t(a.desde, 30) || new Date().toISOString() }; }).filter(function (a) { return a.nombre; });
  }
  function abrirTurnoTrabajo(negocioId, responsable, activos) {
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    if (n.turno) throw new Error("Ya hay un turno abierto.");
    n.turno = { cajero: String(responsable || "Administrador").trim().slice(0, 60), rut: "", inicio: new Date().toISOString(), activos: limpiarActivos(activos), trabajo: true };
    guardarBD(bd);
    return n.turno;
  }
  function activosDelTurno(negocioId, activos) {
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    if (!n.turno) throw new Error("No hay un turno abierto.");
    n.turno.activos = limpiarActivos(activos);
    guardarBD(bd);
    return n.turno;
  }
  // (21-nov-2026) Con varios cajeros en el turno, si se va el que abrió la caja, el turno sigue a nombre de otro de ellos
  function cajeroDelTurno(negocioId, cajero, rut) {
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    if (!n.turno) return null;
    n.turno.cajero = String(cajero || "").trim().slice(0, 60) || n.turno.cajero;
    n.turno.rut = String(rut || "").trim().slice(0, 12);
    guardarBD(bd);
    return n.turno;
  }
  function quitarCajero(negocioId, nombre) {
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    n.cajeros = (n.cajeros || []).filter(function (x) { return x !== nombre; });
    guardarBD(bd);
  }
  // ===================== Datos varios del negocio =====================
  // negocio.cupones = [{ id, codigo, tipo: "general"|"producto"|"cumpleanos", descuento: { modo: "%"|"$", valor }, sku, desde, hasta,
  //   usosMax, usos, activo, para: "todos"|"elegidos", clientes: [ids], enviadoA, enviadoEn, creadoEn }]
  // negocio.stockMinimo = 5 · negocio.horarios = [{ dia: 1..7, abre, cierra, cerrado }] · negocio.ubicacion = { referencia, mapa }
  // negocio.documentos = [{ id, nombre, categoria, mime, tamano, fecha, nota, subidoEn }] (el archivo va en la colección «archivos»)
  // negocio.cierres = [{ id, fecha, desde, cajero, ventas, total, medios: { medio: monto }, descuentos, fondo, abonosEfectivo, esperado, contado, diferencia, nota }]
  // negocio.proveedores = [{ id, nombre, rut, contacto, telefono, correo, direccion, rubro, notas, creadoEn }]
  // negocio.recepciones = [{ id, fecha, proveedorId, proveedor, documento: { tipo, numero }, docId, items: [{ sku, nombre, cantidad, costo, stockAntes, stockDespues }],
  //   total, recibidoPor, pago: { estado: "pagada"|"por pagar", vence, pagadaEn }, nota, registradaEn }]
  // «ajustes» (correo, nombre de fantasía, redes, moneda, peso, separadores), «cuentasEquipo» (cuentas de empleados con
  // permisos), «suscripcion» (plan, historial de facturación y medios de pago) y «tienda» (tienda online): ventana «Configuración»
  var CLAVES_NEGOCIO = ["cupones", "stockMinimo", "horarios", "ubicacion", "documentos", "cierres", "proveedores", "recepciones", "venderSinStock",
    "ajustes", "cuentasEquipo", "suscripcion", "tienda",
    "categorias",   // categorías de productos creadas por el negocio (Inventario › Categorías)
    "subcategorias",   // (30-nov-2026) subcategorías por categoría { CATEGORÍA: [subs] }, las crea el negocio
    // (13-nov-2026) diasVence = con cuántos días de anticipación se avisa que un producto vence (por defecto 15) ·
    // metaVentas = { diaria, mensual } · gastos = [{ id, fecha, categoria, detalle, monto, medio, creadoEn }] ·
    // datosFinancieros = { caja, banco, otrosActivos, activoFijo, pasivoCorriente, pasivoLargo, capital, … } (lo que el negocio
    // declara a mano) · indicadores = [{ id, nombre, formula, formato, enResumen }] (indicadores financieros propios)
    "diasVence", "metaVentas", "gastos", "datosFinancieros", "indicadores",
    // (14-nov-2026) tipoNegocio = "productos"|"servicios"|"mixto" · servicios = [{ id, nombre, duracion (min), precio, categoria,
    // descripcion, emoji, activo, enTienda }] · agenda = { capacidad, anticipacion (min), intervalo (min) }
    "tipoNegocio", "servicios", "agenda",
    // (19-nov-2026) avisoCierre = { activo, minutos } recordatorio de cierre de caja antes de que cierre el local ·
    // asientos = [{ id, fecha, glosa, origen, lineas: [{ cuenta, nombre, debe, haber }] }] del Libro diario (partida doble) ·
    // puestos = [{ n, cajero, rut, desde }] puntos de venta abiertos a la vez · canastasReglas = { antes, despues, aviso } ·
    // fiadoLite = [{ id, rut, nombre, ventaId, monto, cuotas, periodo, fecha, firma }] fiados sin acuerdo previo
    // canastasLibres = canastas de clientes sin RUT (anónimos, con nombre o apodo): se pagan en la caja con
    // cualquier medio, porque sin RUT no se puede fiar
    "avisoCierre", "asientos", "puestos", "canastasReglas", "fiadoLite", "canastasLibres",
    "ventasAnuladas",   // (20-nov-2026) ventas anuladas: salen de las ventas, la deuda y el stock, y quedan aquí como constancia
    "bajasInventario",   // (28-nov-2026) productos dados de baja: motivo, detalle, quién, cantidad y valor al costo (Libro diario)
    "ajustesInventario"];   // (28-nov-2026) cambios de stock a mano (editar producto o asiento manual): motivo, antes → después y valor al costo (Libro diario)
  // (28-nov-2026) PUNTOS DE VENTA SIN REPETIDOS. Una persona es UNA sesión de caja aunque tenga la misma cuenta abierta
  // en el computador y en el teléfono. Antes, cuando los dos equipos tocaban el puesto a la vez (su venta en curso, su ID de
  // sesión), la fusión de cambios lo veía como dos puestos distintos (los puestos de un traspaso no tenían «id») y quedaba
  // «01 · Francisco» dos veces. Ahora: cada puesto tiene id fijo, hay uno solo por persona (trabajador o nombre) y uno solo
  // por número; si se juntaron dos copias se conserva la original (la primera abierta) con la venta en curso más reciente.
  function limpiarPuestos(lista) {
    var porPersona = {}, orden = [];
    (Array.isArray(lista) ? lista : []).forEach(function (p) {
      if (!p || typeof p !== "object" || !String(p.cajero || "").trim()) return;
      var x = JSON.parse(JSON.stringify(p));
      if (!x.id) x.id = "PV" + (x.n || 0) + "-" + (Date.parse(x.desde) || 0).toString(36);
      var k = x.trabajadorId ? "t:" + x.trabajadorId : "n:" + String(x.cajero).trim().toLowerCase();
      var y = porPersona[k];
      if (!y) { porPersona[k] = x; orden.push(k); return; }
      var viejo = (Date.parse(x.desde) || 0) < (Date.parse(y.desde) || 0) || ((Date.parse(x.desde) || 0) === (Date.parse(y.desde) || 0) && (x.n || 99) < (y.n || 99)) ? x : y;
      var otro = viejo === x ? y : x, reciente = String(otro.visto || "") > String(viejo.visto || "") ? otro : viejo;
      var unido = Object.assign({}, viejo, { reservas: reciente.reservas || {}, visto: reciente.visto || viejo.visto });
      if (!unido.sesion && otro.sesion) unido.sesion = otro.sesion;
      if (unido.visto === undefined) delete unido.visto;
      porPersona[k] = unido;
    });
    var l = orden.map(function (k) { return porPersona[k]; }).sort(function (a, b) { return (a.n || 0) - (b.n || 0) || String(a.desde || "").localeCompare(String(b.desde || "")); });
    var usados = {};
    l.forEach(function (p) {   // dos personas distintas con el mismo número (abiertas a la vez en dos equipos): la segunda pasa al siguiente libre
      var n = Number(p.n) || 1;
      if (usados[n]) { while (usados[n]) n++; p.n = n; }
      usados[n] = 1;
    });
    return l;
  }
  function guardarDatoNegocio(negocioId, clave, valor) {
    if (CLAVES_NEGOCIO.indexOf(clave) < 0) throw new Error("Dato no permitido.");
    if ((clave === "cuentasEquipo" || clave === "suscripcion") && trabajadorSesion()) throw new Error("Solo el administrador del negocio puede cambiar esto.");
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    if (clave === "puestos") valor = limpiarPuestos(valor);
    // (auditoría, punto 2) Las listas (cupones, cierres, gastos, anulaciones…) se guardan aplicando solo el cambio
    n[clave] = Array.isArray(valor) ? aplicarSoloCambio("dato|" + negocioId + "|" + clave, valor, n[clave] || []) : JSON.parse(JSON.stringify(valor));
    if (clave === "puestos") { n[clave] = limpiarPuestos(n[clave]); vistas["dato|" + negocioId + "|puestos"] = copia(n[clave]); }
    guardarBD(bd);
    return n[clave];
  }
  // ===================== Moneda del negocio (14-nov-2026) =====================
  // La moneda se elige en Configuración › Mi negocio. Al cambiarla, los montos ya registrados se convierten UNA SOLA
  // VEZ con el valor que el dueño confirma, y quedan guardados así: NO se vuelven a calcular con el tipo de cambio del
  // día, por lo que un producto no cambia de precio solo (ni por el dólar ni por el IPC). En el historial de cada
  // producto queda anotado cuánto valía antes, y el negocio guarda la lista de los cambios en negocio.monedaHistorial.
  var MONEDA_DECIMALES = { CLP: 0, COP: 0, ARS: 0, PYG: 0, USD: 2, EUR: 2, PEN: 2, MXN: 2, UF: 2 };
  function decimalesMoneda(cod) { var d = MONEDA_DECIMALES[String(cod || "CLP").toUpperCase()]; return d == null ? 0 : d; }
  function cambiarMonedaNegocio(negocioId, d) {
    if (trabajadorSesion()) throw new Error("Solo el administrador del negocio puede cambiar la moneda.");
    d = d || {};
    var bd = leerBD(), n = duenoDe(bd, negocioId), aj = n.ajustes || {};
    // «desde» permite guardar primero los demás ajustes y convertir después, sin perder cuál era la moneda anterior
    var origen = String(d.desde || aj.moneda || "CLP").toUpperCase(), destino = String(d.moneda || origen).toUpperCase();
    var tasa = Number(d.tasa), convertir = !!d.convertir && destino !== origen;
    if (convertir && !(tasa > 0)) throw new Error("Escribe cuánto vale 1 " + origen + " en " + destino + ".");
    var dec = decimalesMoneda(destino), pot = Math.pow(10, dec), tocados = 0;
    function m(v) { tocados++; return Math.round(v * tasa * pot) / pot; }
    function mm(o, claves) { if (!o || typeof o !== "object") return; claves.forEach(function (k) { if (typeof o[k] === "number" && isFinite(o[k])) o[k] = m(o[k]); }); }
    function ml(arr, claves, fn) { if (!Array.isArray(arr)) return; arr.forEach(function (x) { if (!x || typeof x !== "object") return; mm(x, claves); if (fn) fn(x); }); }
    if (convertir) {
      var hoy = new Date().toISOString(), quien = (n.dueno && n.dueno.nombre) || "";
      // Productos: en su historial queda cuánto valían antes del cambio
      (n.inventario || []).forEach(function (p) {
        var vA = p.valor, cA = p.costo;
        mm(p, ["valor", "costo"]);
        p.bitacora = (p.bitacora || []).concat([{ fecha: hoy, quien: quien,
          texto: "Cambio de moneda de " + origen + " a " + destino + ": el precio de venta pasó de " + vA + " " + origen + " a " + p.valor + " " + destino +
            (cA ? ", y el costo de " + cA + " a " + p.costo : "") + " (1 " + origen + " = " + tasa + " " + destino + "). El monto queda fijo: no cambia con el tipo de cambio del día." }]);
      });
      ml(n.servicios, ["precio"]);
      ml(n.cupones, [], function (c) { if (c.descuento && c.descuento.modo === "$") mm(c.descuento, ["valor"]); });
      if (n.condiciones) {
        mm(n.condiciones, ["montoBase", "cupoMaximo"]);
        if (Array.isArray(n.condiciones.montos)) n.condiciones.montos = n.condiciones.montos.map(function (x) { return typeof x === "number" ? m(x) : x; });
      }
      mm(n.cupoGanado, ["monto", "tope"]);
      mm(n.metaVentas, ["monto", "meta", "diaria", "mensual"]);
      ml(n.gastos, ["monto"]);
      ml(n.documentos, ["monto"]);
      ml(n.cierres, ["total", "descuentos", "fondo", "abonosEfectivo", "esperado", "contado", "diferencia"], function (c) {
        if (c.medios) Object.keys(c.medios).forEach(function (k) { if (typeof c.medios[k] === "number") c.medios[k] = m(c.medios[k]); });
      });
      ml(n.recepciones, ["total"], function (r) { ml(r.items, ["costo"]); });
      ml(n.pedidos, ["total"], function (p) { ml(p.items, ["valor"]); });
      ml(n.reservas, ["precio"]);
      ml(n.mostrador, ["total"], function (v) { ml(v.items, ["valor"]); mm(v.efectivo, ["monto", "paga", "vuelto"]); });
      ml(n.colectivas, ["tope"], function (k) { ml(k.compras, ["monto"]); ml(k.pagos, ["monto"]); });
      if (n.tienda) { mm(n.tienda, ["minimo"]); ml(n.tienda.ofertas, ["precio"]); }
      if (n.puntos) ml(n.puntos.catalogo, ["monto"]);
      ml(n.redOfertas, ["precio", "antes"]);
      ml(n.redGarantias, ["cupo", "respaldo"]);
      ml(n.redConjuntas, ["precioObjetivo"]);
      if (n.redFondo) ml(n.redFondo.movs, ["monto"]);
      // Clientes de este negocio: su cupo, su deuda, sus compras, sus pagos y sus acuerdos
      Object.keys(bd.clientes || {}).forEach(function (cid) {
        var c = bd.clientes[cid], f = c && c.fichas && c.fichas[negocioId];
        if (!f) return;
        mm(f, ["monto", "montoContrato"]);
        var mv = f.movs || {};
        mm(mv, ["deuda"]);
        ml(mv.compras, ["total", "credito", "abonado", "pagado"], function (x) { ml(x.items, ["valor"]); mm(x.efectivo, ["monto", "paga", "vuelto"]); });
        ml(mv.pagos, ["monto"]);
        ml(f.acuerdos, ["monto", "deuda", "pagadoAntes"], function (a) { ml(a.plan, ["monto"]); });
        if (f.familia && f.familia.reglas) mm(f.familia.reglas, ["tope"]);
        if (f.canasta) ml(f.canasta.entregas, ["total"]);
        mm(f.cupoGanado, ["monto"]);
      });
      n.monedaHistorial = (n.monedaHistorial || []).concat([{ de: origen, a: destino, tasa: tasa, fecha: hoy, montos: tocados }]).slice(-20);
    }
    n.ajustes = Object.assign({}, aj, { moneda: destino, unidadMoneda: String(d.simbolo || aj.unidadMoneda || "$").slice(0, 4), decimalesMoneda: dec });
    guardarBD(bd);
    return { origen: origen, destino: destino, tasa: convertir ? tasa : 0, convertidos: tocados, decimales: dec };
  }

  // Envía un cupón a clientes del negocio: les llega como aviso en su cuenta
  function enviarCupon(negocioId, cuponId, clienteIds) {
    var bd = leerBD(), n = duenoDe(bd, negocioId), cu = (n.cupones || []).filter(function (x) { return x.id === cuponId; })[0];
    if (!cu) throw new Error("El cupón no existe.");
    var ok = [];
    (clienteIds || []).forEach(function (id) {
      var c = bd.clientes[id];
      if (!c || !c.fichas || !c.fichas[negocioId] || c.fichas[negocioId].eliminadoEn) return;
      // (auditoría, punto 28) El cliente ve las bases del cupón junto al código
      var porCli = cu.usosPorCliente == null ? 1 : Number(cu.usosPorCliente) || 0;
      agregarAviso(c, { tipo: "cupon", negocioId: negocioId, codigo: cu.codigo,
        bases: { vigencia: (cu.desde ? "desde el " + cu.desde.split("-").reverse().join("-") : "") + (cu.hasta ? " hasta el " + cu.hasta.split("-").reverse().join("-") : " sin fecha de término"),
          porCliente: porCli ? String(porCli) : "sin límite", total: cu.usosMax ? String(cu.usosMax) : "", minimo: Number(cu.minimo) || 0, condiciones: String(cu.bases || "").slice(0, 400) },
        texto: n.nombre + " te envía el cupón " + cu.codigo + ": " + (cu.descuento.modo === "%" ? cu.descuento.valor + "% de descuento" : pesosTxt0(cu.descuento.valor) + " de descuento") +
          (cu.tipo === "cumpleanos" ? " por tu cumpleaños 🎂" : "") + (cu.hasta ? ". Válido hasta el " + cu.hasta.split("-").reverse().join("-") : "") + ". Muéstralo al pagar." });
      ok.push(id);
    });
    cu.enviadoA = (cu.enviadoA || []).concat(ok).filter(function (x, i, l) { return l.indexOf(x) === i; }).slice(-1000);
    cu.enviadoEn = new Date().toISOString();
    guardarBD(bd);
    return ok.length;
  }
  // Archivos del local: el contenido va en la colección «archivos» (un documento por archivo, se lee solo al abrirlo)
  var MAX_ARCHIVO = 700000;
  function subirArchivo(negocioId, meta, dataUrl) {
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos: no se puede subir el archivo."));
    if (String(dataUrl).length > MAX_ARCHIVO) return Promise.reject(new Error("El archivo es muy grande (máximo cerca de 500 KB). Usa una foto más liviana o un PDF comprimido."));
    var id = "DOC" + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    var m = { id: id, nombre: String(meta.nombre || "Documento").slice(0, 120), categoria: String(meta.categoria || "Otro").slice(0, 40), mime: String(meta.mime || "").slice(0, 60),
      tamano: Number(meta.tamano) || 0, fecha: String(meta.fecha || "").slice(0, 10), nota: String(meta.nota || "").slice(0, 300), monto: Number(meta.monto) || 0, subidoEn: new Date().toISOString() };
    return nube.collection("archivos").doc(id).set({ negocioId: negocioId, nombre: m.nombre, mime: m.mime, data: dataUrl, subidoEn: m.subidoEn }).then(function () {
      var bd2 = leerBD(), n2 = bd2.negocios[negocioId];
      n2.documentos = (n2.documentos || []).concat([m]).slice(-300);
      guardarBD(bd2);
      return m;
    });
  }
  function leerArchivo(id) {
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos."));
    return nube.collection("archivos").doc(id).get().then(function (d) { if (!d.exists) throw new Error("El archivo ya no existe."); return d.data(); });
  }
  function borrarArchivo(negocioId, id) {
    var bd = leerBD(), n = duenoDe(bd, negocioId);
    n.documentos = (n.documentos || []).filter(function (x) { return x.id !== id; });
    guardarBD(bd);
    return nube ? nube.collection("archivos").doc(id).delete() : Promise.resolve();
  }
  // ===================== Documentos emitidos (descargados) y su verificación pública =====================
  // Cada PDF o Excel que se descarga queda registrado con su N.º de documento (folio):
  //   «emitidos/{folio}»       copia completa: solo la abre el negocio, después de la clave del administrador
  //   «verificaciones/{folio}» copia SIN datos personales (se reemplazan antes de guardarse): la ve cualquiera en «Verificar documentos»
  //   negocio.emitidos          lista liviana para la sección Documentos → Documentos emitidos (los últimos 500)
  // Ambas copias llevan la huella SHA-256 del documento completo: si alguien altera una copia impresa, no coincide.
  function registrarEmitido(negocioId, meta, completo, publico) {
    if (!nube) return Promise.resolve(null);
    var datos = JSON.stringify(completo);
    if (datos.length > 800000) datos = JSON.stringify(Object.assign({}, completo, { filas: completo.filas.slice(0, 1500), recortado: true }));
    return sha(datos).then(function (huella) {
      var m = { folio: String(meta.folio).slice(0, 40), titulo: String(meta.titulo || "Documento").slice(0, 120), tipo: String(meta.tipo || "").slice(0, 30),
        categoria: String(meta.categoria || "Otros").slice(0, 40), formato: meta.formato === "pdf" ? "PDF" : "Excel", filas: Number(meta.filas) || 0,
        responsable: String(meta.responsable || "").slice(0, 80), emitidoEn: new Date().toISOString(), huella: huella };
      var bd = leerBD(), n = bd.negocios[negocioId];
      // (auditoría, punto 44) Todo documento es privado salvo que se emita como público a propósito (por ejemplo la reputación
      // que el cliente autorizó compartir). La verificación de uno privado guarda solo quién lo emitió, cuándo, el folio y la
      // huella: ni el título ni el contenido.
      m.visibilidad = meta.visibilidad === "publico" ? "publico" : "privado";
      var pub = JSON.stringify(publico), ver;
      if (m.visibilidad === "privado") ver = { folio: m.folio, formato: m.formato, emitidoEn: m.emitidoEn, huella: huella, negocio: n ? n.nombre : "", privado: true };
      else ver = { folio: m.folio, titulo: (publico && publico.titulo) || "Documento", tipo: m.tipo, categoria: m.categoria, formato: m.formato, emitidoEn: m.emitidoEn,
          huella: huella, negocio: n ? n.nombre : "", datos: pub.length > 800000 ? JSON.stringify(Object.assign({}, publico, { filas: publico.filas.slice(0, 1500), recortado: true })) : pub };
      return Promise.all([
        nube.collection("emitidos").doc(m.folio).set(Object.assign({ negocioId: negocioId, datos: datos }, m)),
        nube.collection("verificaciones").doc(m.folio).set(ver)
      ]).then(function () {
        var bd2 = leerBD(), n2 = bd2.negocios[negocioId];
        if (n2) { n2.emitidos = (n2.emitidos || []).concat([m]).slice(-500); guardarBD(bd2); }
        return m;
      });
    });
  }
  // Copia completa (para el negocio dueño del documento)
  function leerEmitido(negocioId, folio) {
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos."));
    return nube.collection("emitidos").doc(String(folio).trim().toUpperCase()).get().then(function (d) {
      if (!d.exists) throw new Error("No existe un documento con ese número.");
      var x = d.data();
      if (x.negocioId !== negocioId) throw new Error("Ese documento lo emitió otro negocio.");
      x.datos = JSON.parse(x.datos || "{}");
      return x;
    });
  }
  // Verificación pública: solo la copia sin datos personales
  function verificarDocumento(folio) {
    var f = String(folio || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]{2}-[0-9A-Z-]{6,36}$/.test(f)) return Promise.reject(new Error("Escribe el número del documento tal como aparece en su pie (por ejemplo CB-20261107-153012-K7Q)."));
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos. Revisa tu internet e intenta de nuevo."));
    return nube.collection("verificaciones").doc(f).get().then(function (d) {
      if (!d.exists) throw new Error("No encontramos un documento con el número " + f + ". Revisa que esté bien escrito.");
      var x = d.data(); x.datos = JSON.parse(x.datos || "{}");
      if (x.privado) { x.titulo = "Documento privado"; x.datos = {}; }
      return x;
    });
  }
  // ===================== Firma del cliente en cada compra fiada (Crédito F) =====================
  // La imagen de la firma va en su propia colección «firmas_ventas/{negocioId}_{ventaId}» (así la ficha del cliente,
  // que guarda todas sus compras, no crece con cada firma). En la venta queda solo la referencia: RUT, fecha y huella.
  function guardarFirmaVenta(negocioId, clienteId, ventaId, f) {
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos: no se pudo guardar la firma."));
    var ref = String(negocioId) + "_" + String(ventaId);
    var doc = { ref: ref, negocioId: String(negocioId), clienteId: String(clienteId), ventaId: String(ventaId),
      rut: String(f.rut || "").slice(0, 14), imagen: String(f.imagen || ""), fecha: f.fecha || new Date().toISOString(),
      huella: String(f.huella || ""), monto: Number(f.monto) || 0, texto: String(f.texto || "").slice(0, 1200), modo: String(f.modo || "pantalla") };
    // Firma con huella: la prueba criptográfica del teléfono (WebAuthn) para poder verificarla después
    if (f.webauthn) doc.webauthn = { credencial: String(f.webauthn.credencial || "").slice(0, 400), datosAutenticador: String(f.webauthn.datosAutenticador || "").slice(0, 2000),
      datosCliente: String(f.webauthn.datosCliente || "").slice(0, 3000), firma: String(f.webauthn.firma || "").slice(0, 1000), desafio: String(f.webauthn.desafio || "").slice(0, 200) };
    if (doc.imagen.length > 200000) return Promise.reject(new Error("La imagen de la firma es demasiado grande."));
    return nube.collection("firmas_ventas").doc(ref).set(doc).then(function () { return ref; });
  }
  function leerFirmaVenta(ref) {
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos."));
    return nube.collection("firmas_ventas").doc(String(ref)).get().then(function (d) {
      if (!d.exists) throw new Error("No se encontró la imagen de esta firma.");
      return d.data();
    });
  }
  // Firma posterior de una compra que quedó «pendiente de firma» (venta antigua registrada sin el cliente presente).
  // La usa el cliente desde su cuenta; queda la firma en la compra y un aviso para el negocio.
  function firmarCompraPendiente(negocioId, clienteId, ventaId, firma) {
    var bd = leerBD(), c = bd.clientes[clienteId], f = c && c.fichas ? c.fichas[negocioId] : null;
    if (!f || !f.movs || !Array.isArray(f.movs.compras)) throw new Error("No se encontró la compra.");
    var v = f.movs.compras.filter(function (x) { return x && x.id === ventaId; })[0];
    if (!v) throw new Error("No se encontró la compra " + ventaId + ".");
    if (v.firma) throw new Error("Esta compra ya está firmada.");
    v.firma = firma; delete v.firmaPendiente;
    if (bd.negocios[negocioId]) agregarAviso(bd.negocios[negocioId], { tipo: "firma-compra", clienteId: clienteId, ref: { tipo: "compra-fiada", id: ventaId, negocioId: negocioId },
      texto: [c.nombre, c.apellido].join(" ").trim() + " (" + clienteId + ") firmó la compra " + ventaId + " que estaba pendiente de firma." });
    guardarBD(bd);
    return copia(v);
  }
  // Compras fiadas firmadas de todos los clientes (para la pestaña «Firmas» de la base de datos)
  function firmasDeCompras() {
    var bd = leerBD(), l = [];
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      Object.keys(c.fichas || {}).forEach(function (nid) {
        var f = c.fichas[nid], n = bd.negocios[nid] || {}, movs = f.movs || {};
        (movs.compras || []).forEach(function (v) {
          if (!v || !v.firma) return;
          l.push({ clienteId: c.id, cliente: [c.nombre, c.apellido].join(" ").trim(), rutCliente: c.rut, negocioId: nid, negocio: n.nombre || nid,
            documento: "Compra con pago diferido " + v.id, folio: v.id, monto: v.credito || v.total, firma: v.firma, fechaDoc: v.fecha });
        });
      });
    });
    return l;
  }

  // ===================== Ventas activas (compra en curso, en vivo) =====================
  // «ventas_activas/{negocioId}_{numero}». La crea la caja (cada venta que se está cobrando, con su QR) o el cliente
  // (autoservicio desde su cuenta). Estados:
  //   «cliente»: el cliente agrega los productos desde su teléfono · «caja»: la maneja el cajero (el cliente solo mira)
  //   «cerrada»: se cobró (ventaId) · «cancelada»: se anuló
  // { id, negocioId, negocioNombre, numero, origen, estado, clienteId, clienteNombre, items, total, creadoEn, actualizadoEn,
  //   autorizacion: { firma, credito, cuotas, periodo, total, clave, fecha } (Crédito F autorizado por el cliente desde su cuenta) }
  // (auditoría 28-nov-2026) Compra todavía abierta de un cliente (escaneó el QR de una caja o armó un autoservicio), salvo
  // «menosId». Mientras exista, no puede escanear otro QR ni abrir otra compra: primero se cobra o se anula (en la caja o
  // desde su teléfono). Así se evita que su perfil acumule compras vacías.
  function compraAbiertaDe(bd, clienteId, menosId) {
    var l = bd.ventas_activas || {};
    return Object.keys(l).map(function (k) { return l[k]; }).filter(function (v) {
      return v && v.id !== menosId && v.clienteId === clienteId && (v.estado === "caja" || v.estado === "cliente");
    }).sort(porActualizacion)[0] || null;
  }
  function avisoCompraAbierta(v) {
    return "Ya tienes una compra abierta (" + v.numero + " en " + (v.negocioNombre || "un negocio") + "). Termínala o anúlala en «Compras abiertas» (o pídele al cajero que la anule) antes de empezar otra.";
  }
  function nuevaVentaActiva(negocioId, op) {
    op = op || {};
    var bd = leerBD(), n = bd.negocios[negocioId];
    if (!n) throw new Error("No se encontró el negocio.");
    var c = op.clienteId ? bd.clientes[op.clienteId] : null;
    if (op.clienteId && (!c || !c.fichas || !c.fichas[negocioId] || c.fichas[negocioId].eliminadoEn)) throw new Error("No estás registrado como cliente en ese negocio.");
    // (auditoría 28-nov-2026) El cliente no abre otra compra (autoservicio) mientras tenga una sin terminar
    var abiertaCli = op.clienteId && op.origen === "cliente" ? compraAbiertaDe(bd, op.clienteId, "") : null;
    if (abiertaCli) throw new Error(avisoCompraAbierta(abiertaCli));
    var numero, id, intentos = 0;
    do { numero = "VA-" + String(Math.floor(1000 + Math.random() * 9000)); id = negocioId + "_" + numero; intentos++; } while (bd.ventas_activas[id] && intentos < 50);
    var ahora = new Date().toISOString();
    // origen «firma»: solicitud de firma con huella para una venta registrada fuera de la caja (Registrar ventas, Libro diario…)
    bd.ventas_activas[id] = { id: id, negocioId: negocioId, negocioNombre: n.nombre || negocioId, numero: numero, origen: op.origen === "cliente" || op.origen === "firma" ? op.origen : "caja",
      estado: op.origen === "cliente" ? "cliente" : "caja", clienteId: c ? c.id : "", clienteNombre: c ? [c.nombre, c.apellido].join(" ").trim() : "",
      items: [], total: 0, cajero: op.cajero || "", sesion: String(op.sesion || ""), creadoEn: ahora, actualizadoEn: ahora };
    guardarBD(bd);
    return copia(bd.ventas_activas[id]);
  }
  // (28-nov-2026) Ventas en curso de una sesión de caja (el mismo cajero abierto en el computador y en el teléfono), de la
  // más antigua a la más nueva: la primera es la que manda (la que se inició primero) y los demás equipos se unen a ella.
  function ventasActivasDeSesion(negocioId, sesion) {
    if (!sesion) return [];
    var l = cache.ventas_activas || {};
    return Object.keys(l).map(function (k) { return l[k]; }).filter(function (v) { return v.negocioId === negocioId && v.sesion === sesion && v.estado === "caja"; })
      .map(copia).sort(function (a, b) { return String(a.creadoEn).localeCompare(String(b.creadoEn)) || String(a.id).localeCompare(String(b.id)); });
  }
  function ventaActiva(id) { var v = cache.ventas_activas && cache.ventas_activas[id]; return v ? copia(v) : null; }
  function porActualizacion(a, b) { return String(b.actualizadoEn).localeCompare(String(a.actualizadoEn)); }
  // Ventas que los clientes están armando en su teléfono (para el botón «Ventas activas» de la caja)
  function ventasActivasDe(negocioId) {
    var l = cache.ventas_activas || {};
    return Object.keys(l).map(function (k) { return l[k]; }).filter(function (v) { return v.negocioId === negocioId && v.estado === "cliente"; }).map(copia).sort(porActualizacion);
  }
  function ventasActivasDeCliente(clienteId) {
    var l = cache.ventas_activas || {};
    return Object.keys(l).map(function (k) { return l[k]; }).filter(function (v) { return v.clienteId === clienteId; }).map(copia).sort(porActualizacion);
  }
  // cambios: campos a reemplazar (undefined = quitar el campo)
  function actualizarVentaActiva(id, cambios) {
    var bd = leerBD(), v = bd.ventas_activas[id];
    if (!v) return null;
    Object.keys(cambios || {}).forEach(function (k) { if (cambios[k] === undefined) delete v[k]; else v[k] = copia(cambios[k]); });
    v.actualizadoEn = new Date().toISOString();
    guardarBD(bd);
    return copia(v);
  }
  // El cliente escanea el QR de la caja: la compra queda a su nombre (la caja completa sus datos sola)
  function vincularVentaActiva(id, clienteId) {
    var bd = leerBD(), v = bd.ventas_activas[id], c = bd.clientes[clienteId];
    if (!v || v.estado === "cerrada" || v.estado === "cancelada") throw new Error("Esta compra ya terminó o no existe. Pide al cajero que muestre el código de la venta actual.");
    if (!c || !c.fichas || !c.fichas[v.negocioId] || c.fichas[v.negocioId].eliminadoEn) throw new Error("No estás registrado como cliente en " + (v.negocioNombre || "este negocio") + ". Pide que te registren para usar tu cuenta en su caja.");
    if (v.clienteId && v.clienteId !== clienteId) throw new Error("Esta compra ya está a nombre de otro cliente.");
    // (auditoría 28-nov-2026) Una compra abierta a la vez por cliente: así su perfil no se llena de compras vacías
    var otra = compraAbiertaDe(bd, clienteId, id);
    if (otra) throw new Error(avisoCompraAbierta(otra));
    v.clienteId = clienteId; v.clienteNombre = [c.nombre, c.apellido].join(" ").trim(); v.vinculadaEn = new Date().toISOString();
    v.actualizadoEn = v.vinculadaEn;
    guardarBD(bd);
    return copia(v);
  }
  function borrarVentaActiva(id) {
    var bd = leerBD();
    if (!bd.ventas_activas[id]) return;
    delete bd.ventas_activas[id];
    guardarBD(bd);
  }

  // ===================== Firma con huella (voluntaria) =====================
  // La huella NUNCA sale del teléfono: el lector del teléfono la compara y, si coincide, firma con una llave que vive
  // dentro del teléfono (estándar WebAuthn / llaves de acceso). Aquí solo se guarda la llave PÚBLICA de esa firma:
  //   clientes/{id}.huellas = [{ id, clave (SPKI en base64), alg, rpId, dispositivo, creadoEn }]
  //   negocios/{id}.huellasClientes[clienteId] = { credenciales: [id…], registradaEn }   (copia de referencia para el negocio)
  // Con la llave pública cualquiera puede comprobar que una autorización la hizo ese teléfono, pero nadie puede firmar con ella.
  function huellasDe(clienteId) {
    var c = cache.clientes[clienteId];
    return c && Array.isArray(c.huellas) ? copia(c.huellas) : [];
  }
  // (01-dic-2026, punto 9) Una cuenta puede tener la huella en varios dispositivos, pero no dos veces en el mismo.
  // «equipo» es el identificador que cada navegador o app guarda para sí (no cambia aunque se renueve la llave).
  function sinEquipoRepetido(lista, nueva) {
    var otra = nueva.equipo ? (lista || []).filter(function (x) { return x.equipo === nueva.equipo && x.id !== nueva.id; })[0] : null;
    if (otra) throw new Error("Este dispositivo ya tiene la huella registrada en tu cuenta (" + (otra.dispositivo || "este teléfono") + "). Para cambiarla, quítala primero.");
  }
  // (05-dic-2026, pedido del dueño) Cada huella sirve solo para lo que se activó:
  //   «ingreso»   = entrar a la app con el dedo. Se activa ÚNICAMENTE en Configuración › Acceso app (dentro de la app).
  //   «autorizar» = confirmar acciones y compras dentro del sitio (en vez de la clave). Solo funciona en la app; en el
  //                 sitio web se autoriza siempre con la clave. Se activa en Configuración › Seguridad o, al activar la
  //                 huella de ingreso, aceptando también este uso.
  // Las huellas anteriores a este cambio (sin «usos») sirven para autorizar y, si se registraron en la app, también para entrar.
  function usosValidos(u) {
    var l = (Array.isArray(u) && u.length ? u : ["autorizar"]).filter(function (x) { return x === "ingreso" || x === "autorizar"; });
    return l.filter(function (x, i) { return l.indexOf(x) === i; });
  }
  function usosHuella(h) { return !h ? [] : Array.isArray(h.usos) ? h.usos.slice() : /\(app\)$/.test(h.dispositivo || "") ? ["ingreso", "autorizar"] : ["autorizar"]; }
  function huellaPara(h, uso) { return usosHuella(h).indexOf(uso) >= 0; }
  function registrarHuella(clienteId, h) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c || !c.cuenta) throw new Error("Inicia sesión en tu cuenta para activar la huella.");
    if (!h || !h.id || !h.clave) throw new Error("El teléfono no entregó la llave de la huella.");
    var nueva = { id: String(h.id).slice(0, 400), clave: String(h.clave).slice(0, 1200), alg: Number(h.alg) || -7, rpId: String(h.rpId || "").slice(0, 120),
      dispositivo: String(h.dispositivo || "").slice(0, 120), equipo: String(h.equipo || "").slice(0, 64), usos: usosValidos(h.usos), creadoEn: new Date().toISOString() };
    sinEquipoRepetido(c.huellas, nueva);
    c.huellas = (c.huellas || []).filter(function (x) { return x.id !== nueva.id; }).concat([nueva]).slice(-3);
    var nombre = [c.nombre, c.apellido].join(" ").trim();
    Object.keys(c.fichas || {}).forEach(function (nid) {
      var n = bd.negocios[nid], f = c.fichas[nid];
      if (!n || f.eliminadoEn) return;
      delete f.solicitudHuella;
      if (!n.huellasClientes) n.huellasClientes = {};
      n.huellasClientes[clienteId] = { credenciales: c.huellas.map(function (x) { return x.id; }), registradaEn: nueva.creadoEn, dispositivo: nueva.dispositivo };
      agregarAviso(n, { tipo: "huella", clienteId: clienteId, texto: nombre + " (" + clienteId + ") activó la firma con huella: ahora puede autorizar sus compras fiadas con la huella de su teléfono." });
    });
    guardarBD(bd);
    return copia(nueva);
  }
  function quitarHuella(clienteId, credId) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c) return;
    c.huellas = (c.huellas || []).filter(function (x) { return credId && x.id !== credId; });
    Object.keys(c.fichas || {}).forEach(function (nid) {
      var n = bd.negocios[nid];
      if (!n || !n.huellasClientes) return;
      if (c.huellas.length) n.huellasClientes[clienteId] = Object.assign({}, n.huellasClientes[clienteId], { credenciales: c.huellas.map(function (x) { return x.id; }) });
      else delete n.huellasClientes[clienteId];
    });
    if (!c.huellas.length) delete c.huellas;
    guardarBD(bd);
  }
  // ===================== Tarjeta del cliente (QR + código de barra) =====================
  // clientes/{id}.tarjeta = { numero: "TK12345678", estado: "activa"|"bloqueada", emitidaEn, emitidaPor, bloqueadaEn, motivo,
  //   anteriores: [{ numero, emitidaEn, bloqueadaEn, motivo, por }], solicitudes: [{ id, negocioId, negocioNombre, fecha, nota, estado, atendidaEn, por }] }
  // La tarjeta solo IDENTIFICA al cliente en la caja (reemplaza escribir el RUT); las compras fiadas se siguen firmando.
  // Sirve en todos los negocios Logabilim donde el cliente está registrado. No lleva el RUT.
  function nombreCli(c) { return [c.nombre, c.apellido].join(" ").trim(); }
  function numeroTarjetaNuevo(bd) {
    var usados = {};
    Object.keys(bd.clientes).forEach(function (k) { var t = bd.clientes[k].tarjeta; if (t) { usados[t.numero] = 1; (t.anteriores || []).forEach(function (a) { usados[a.numero] = 1; }); } });
    var n; do { n = "TK" + String(Math.floor(10000000 + Math.random() * 90000000)); } while (usados[n]);
    return n;
  }
  function tarjetaDe(clienteId) { var c = cache.clientes[clienteId]; return c && c.tarjeta ? copia(c.tarjeta) : null; }
  // Avisos a la otra parte: lo que hace el cliente lo ven sus negocios, y lo que hace un negocio lo ve el cliente
  function avisosTarjeta(bd, c, texto, por) {
    if (por.tipo !== "cliente") agregarAviso(c, { tipo: "tarjeta", texto: texto });
    Object.keys(c.fichas || {}).forEach(function (nid) {
      var n = bd.negocios[nid];
      if (n && !c.fichas[nid].eliminadoEn && (por.tipo === "cliente" || nid !== por.negocioId)) agregarAviso(n, { tipo: "tarjeta", clienteId: c.id, texto: texto });
    });
  }
  // por = { tipo: "cliente"|"negocio", nombre, negocioId }
  function emitirTarjeta(clienteId, por, motivo) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c) throw new Error("No se encontró el cliente.");
    var ahora = new Date().toISOString(), t = c.tarjeta || { anteriores: [], solicitudes: [] };
    if (t.numero) t.anteriores = (t.anteriores || []).concat([{ numero: t.numero, emitidaEn: t.emitidaEn, bloqueadaEn: t.bloqueadaEn || ahora, motivo: t.motivo || motivo || "Reemplazada por una tarjeta nueva", por: t.bloqueadaPor || por.nombre }]).slice(-20);
    t.numero = numeroTarjetaNuevo(bd); t.estado = "activa"; t.emitidaEn = ahora; t.emitidaPor = por.nombre || "";
    delete t.bloqueadaEn; delete t.motivo; delete t.bloqueadaPor;
    c.tarjeta = t;
    avisosTarjeta(bd, c, (por.tipo === "cliente" ? nombreCli(c) + " (" + c.id + ") emitió" : (por.nombre || "Tu negocio") + " emitió") + " una tarjeta Logabilim nueva" + (por.tipo === "cliente" ? "" : " para ti") + " (N.º " + t.numero + ")." + (t.anteriores.length ? " La tarjeta anterior quedó bloqueada." : ""), por);
    guardarBD(bd);
    return copia(t);
  }
  function bloquearTarjeta(clienteId, por, motivo) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c || !c.tarjeta || !c.tarjeta.numero) throw new Error("Este cliente aún no tiene tarjeta.");
    if (c.tarjeta.estado === "bloqueada") throw new Error("La tarjeta ya está bloqueada.");
    var ahora = new Date().toISOString();
    c.tarjeta.estado = "bloqueada"; c.tarjeta.bloqueadaEn = ahora; c.tarjeta.motivo = String(motivo || "Bloqueada").slice(0, 120); c.tarjeta.bloqueadaPor = por.nombre || "";
    avisosTarjeta(bd, c, (por.tipo === "cliente" ? nombreCli(c) + " (" + c.id + ") bloqueó su tarjeta" : (por.nombre || "Tu negocio") + " bloqueó tu tarjeta") + " N.º " + c.tarjeta.numero + " (" + c.tarjeta.motivo + "). Ya no sirve en la caja.", por);
    guardarBD(bd);
    return copia(c.tarjeta);
  }
  function reactivarTarjeta(clienteId, por) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c || !c.tarjeta || c.tarjeta.estado !== "bloqueada") throw new Error("No hay una tarjeta bloqueada para reactivar.");
    c.tarjeta.estado = "activa"; delete c.tarjeta.bloqueadaEn; delete c.tarjeta.motivo; delete c.tarjeta.bloqueadaPor;
    avisosTarjeta(bd, c, (por.tipo === "cliente" ? nombreCli(c) + " (" + c.id + ") reactivó su tarjeta" : (por.nombre || "Tu negocio") + " reactivó tu tarjeta") + " N.º " + c.tarjeta.numero + ".", por);
    guardarBD(bd);
    return copia(c.tarjeta);
  }
  // El cliente pide a uno de sus negocios que le imprima la tarjeta (ideal para quien no tiene impresora)
  function solicitarImpresionTarjeta(clienteId, negocioId, nota) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId];
    if (!c || !n || !c.fichas || !c.fichas[negocioId] || c.fichas[negocioId].eliminadoEn) throw new Error("Solo puedes pedirla a un negocio donde estás registrado.");
    if (!c.tarjeta || !c.tarjeta.numero || c.tarjeta.estado !== "activa") throw new Error("Primero necesitas una tarjeta activa.");
    var t = c.tarjeta;
    if ((t.solicitudes || []).some(function (s) { return s.negocioId === negocioId && s.estado === "pendiente"; })) throw new Error("Ya tienes una solicitud pendiente en " + (n.nombre || negocioId) + ".");
    var s = { id: "TS" + Date.now().toString(36).toUpperCase(), negocioId: negocioId, negocioNombre: n.nombre || negocioId, fecha: new Date().toISOString(), nota: String(nota || "").trim().slice(0, 200), estado: "pendiente", numero: t.numero };
    t.solicitudes = (t.solicitudes || []).concat([s]).slice(-30);
    agregarAviso(n, { tipo: "tarjeta", clienteId: c.id, texto: nombreCli(c) + " (" + c.id + ") te pide imprimir su tarjeta Logabilim N.º " + t.numero + (s.nota ? ": «" + s.nota + "»" : ".") + " Está en su ficha, en «Tarjeta del cliente»." });
    guardarBD(bd);
    return copia(s);
  }
  // El negocio marca la solicitud: «lista» (impresa, para retirar), «entregada» o «rechazada»; el cliente recibe el aviso
  function atenderSolicitudTarjeta(clienteId, solicitudId, estado, negocioId) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId];
    var s = c && c.tarjeta ? (c.tarjeta.solicitudes || []).filter(function (x) { return x.id === solicitudId; })[0] : null;
    if (!s) throw new Error("No se encontró la solicitud.");
    if (["lista", "entregada", "rechazada", "cancelada"].indexOf(estado) < 0) throw new Error("Estado no válido.");
    s.estado = estado; s.atendidaEn = new Date().toISOString();
    var txt = { lista: "Tu tarjeta Logabilim está impresa y lista para retirar en " + s.negocioNombre + ".", entregada: s.negocioNombre + " marcó tu tarjeta como entregada.",
      rechazada: s.negocioNombre + " no pudo imprimir tu tarjeta por ahora.", cancelada: "" }[estado];
    if (estado === "cancelada") { if (n) agregarAviso(n, { tipo: "tarjeta", clienteId: c.id, texto: nombreCli(c) + " (" + c.id + ") canceló su solicitud de impresión de tarjeta." }); }
    else agregarAviso(c, { tipo: "tarjeta", texto: txt });
    guardarBD(bd);
    return copia(s);
  }
  // Cliente activo con esa tarjeta (para escanearla en la caja); null si no existe o está bloqueada
  function clientePorTarjeta(numero) {
    var t = String(numero || "").trim().toUpperCase().replace(/^CREDIBARRIO:TK:/, "");
    if (!/^TK\d{8}$/.test(t)) return null;
    var ids = Object.keys(cache.clientes);
    for (var i = 0; i < ids.length; i++) { var x = cache.clientes[ids[i]].tarjeta; if (x && x.numero === t) return { id: ids[i], estado: x.estado }; }
    for (var j = 0; j < ids.length; j++) { var y = cache.clientes[ids[j]].tarjeta; if (y && (y.anteriores || []).some(function (a) { return a.numero === t; })) return { id: ids[j], estado: "reemplazada" }; }
    return null;
  }

  // Huella del administrador del negocio (cuenta empresa): reemplaza la clave de administrador en las acciones protegidas.
  // Se guarda igual que la del cliente (solo la llave pública), en el dueño de cada uno de sus negocios: negocios/{id}.dueno.huellas
  function huellasDueno(negocioId) {
    var n = cache.negocios[negocioId];
    return n && n.dueno && Array.isArray(n.dueno.huellas) ? copia(n.dueno.huellas) : [];
  }
  function registrarHuellaDueno(h) {
    var cta = miCuenta();
    if (!cta || cta.tipo !== "negocio") throw new Error("Inicia sesión con tu cuenta de negocio para activar la huella.");
    if (!h || !h.id || !h.clave) throw new Error("El teléfono no entregó la llave de la huella.");
    var bd = leerBD(), nueva = { id: String(h.id).slice(0, 400), clave: String(h.clave).slice(0, 1200), alg: Number(h.alg) || -7, rpId: String(h.rpId || "").slice(0, 120),
      dispositivo: String(h.dispositivo || "").slice(0, 120), equipo: String(h.equipo || "").slice(0, 64), usos: usosValidos(h.usos), creadoEn: new Date().toISOString() };
    sinEquipoRepetido((negociosDelDueno(bd, cta.rut)[0] || { dueno: {} }).dueno.huellas, nueva);
    negociosDelDueno(bd, cta.rut).forEach(function (n) { n.dueno.huellas = (n.dueno.huellas || []).filter(function (x) { return x.id !== nueva.id; }).concat([nueva]).slice(-3); });
    guardarBD(bd);
    return copia(nueva);
  }
  function quitarHuellaDueno(credId) {
    var cta = miCuenta();
    if (!cta || cta.tipo !== "negocio") return;
    var bd = leerBD();
    negociosDelDueno(bd, cta.rut).forEach(function (n) {
      n.dueno.huellas = (n.dueno.huellas || []).filter(function (x) { return x.id !== credId; });
      if (!n.dueno.huellas.length) delete n.dueno.huellas;
    });
    guardarBD(bd);
  }
  // (29-nov-2026) Huella propia del trabajador: reemplaza SU clave en las acciones que se la piden. Solo la llave pública,
  // en su cuenta del equipo: negocios/{id}.cuentasEquipo[i].huellas (como la del dueño). Antes el trabajador veía la del administrador.
  function huellasTrabajador() {
    var x = trabajadorCrudo(cache);
    return x && Array.isArray(x.huellas) ? copia(x.huellas) : [];
  }
  function registrarHuellaTrabajador(h) {
    if (!h || !h.id || !h.clave) throw new Error("El teléfono no entregó la llave de la huella.");
    var bd = leerBD(), x = trabajadorCrudo(bd);
    if (!x) throw new Error("Inicia sesión con tu cuenta de trabajador para activar la huella.");
    if (x.estado === "suspendida") throw new Error("Tu cuenta de trabajador está suspendida.");
    var nueva = { id: String(h.id).slice(0, 400), clave: String(h.clave).slice(0, 1200), alg: Number(h.alg) || -7, rpId: String(h.rpId || "").slice(0, 120),
      dispositivo: String(h.dispositivo || "").slice(0, 120), equipo: String(h.equipo || "").slice(0, 64), usos: usosValidos(h.usos), creadoEn: new Date().toISOString() };
    sinEquipoRepetido(x.huellas, nueva);
    x.huellas = (x.huellas || []).filter(function (y) { return y.id !== nueva.id; }).concat([nueva]).slice(-3);
    guardarBD(bd);
    return copia(nueva);
  }
  function quitarHuellaTrabajador(credId) {
    var bd = leerBD(), x = trabajadorCrudo(bd);
    if (!x) return;
    x.huellas = (x.huellas || []).filter(function (y) { return y.id !== credId; });
    if (!x.huellas.length) delete x.huellas;
    guardarBD(bd);
  }

  // ===================== Huella dentro de la app: puente y verificación (02-dic-2026, punto 8) =====================
  // La app Android (MainActivity.java, window.CrediHuella) pide el dedo y firma con la llave que vive en el teléfono; la
  // respuesta llega por window.__crediHuella. Vive aquí (no en js/perfil.js) porque también se usa en la portada, antes
  // de entrar al perfil. js/perfil.js usa estas mismas funciones para firmar compras y confirmar acciones.
  var pedidosHuella = {};
  window.__crediHuella = function (pedido, datos, error) {
    var p = pedidosHuella[pedido]; if (!p) return;
    delete pedidosHuella[pedido];
    if (error) { var ex = new Error(""); ex.name = error; p.no(ex); } else p.si(JSON.parse(datos));
  };
  function pedirHuellaApp(metodo, args) {
    return new Promise(function (si, no) {
      var app = window.CrediHuella;
      if (!app || typeof app[metodo] !== "function") { var ex = new Error("La huella para ingresar solo funciona en la app instalada."); ex.name = "NotSupportedError"; return no(ex); }
      var id = "h" + Date.now() + Math.random().toString(36).slice(2, 7);
      pedidosHuella[id] = { si: si, no: no };
      try { app[metodo].apply(app, [id].concat(args)); } catch (e) { delete pedidosHuella[id]; no(e); }
    });
  }
  function hB64u(buf) { var s = ""; new Uint8Array(buf).forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function hDesdeB64u(t) { t = String(t || "").replace(/-/g, "+").replace(/_/g, "/"); while (t.length % 4) t += "="; var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function hSha256(datos) { return crypto.subtle.digest("SHA-256", typeof datos === "string" ? new TextEncoder().encode(datos) : datos).then(function (b) { return new Uint8Array(b); }); }
  // Firma ECDSA en formato DER → r||s (lo que espera WebCrypto)
  function hDerARaw(der) {
    var i = 2; if (der[1] & 0x80) i += der[1] & 0x7f;
    function entero() { i++; var l = der[i++], v = der.slice(i, i + l); i += l; while (v.length > 32 && v[0] === 0) v = v.slice(1); var o = new Uint8Array(32); o.set(v, 32 - v.length); return o; }
    var r = entero(), s = entero(), out = new Uint8Array(64); out.set(r, 0); out.set(s, 32); return out;
  }
  // Comprueba con la llave pública guardada que la firma es auténtica, para ese desafío, con la huella verificada (UV)
  function verificarFirmaHuella(prueba, huellas) {
    try {
      var h = (huellas || []).filter(function (x) { return x.id === prueba.credencial; })[0];
      if (!h) return Promise.resolve(false);
      var cdBytes = hDesdeB64u(prueba.datosCliente), cd = JSON.parse(new TextDecoder().decode(cdBytes)), ad = hDesdeB64u(prueba.datosAutenticador);
      if (cd.type !== "webauthn.get" || cd.challenge !== prueba.desafio) return Promise.resolve(false);
      if (!(ad[32] & 0x01) || !(ad[32] & 0x04)) return Promise.resolve(false);   // presencia y huella verificada
      return Promise.all([hSha256(h.rpId || location.hostname), hSha256(cdBytes)]).then(function (r) {
        for (var k = 0; k < 32; k++) if (r[0][k] !== ad[k]) return false;
        var datos = new Uint8Array(ad.length + 32); datos.set(ad, 0); datos.set(r[1], ad.length);
        var rsa = Number(h.alg) === -257, firma = hDesdeB64u(prueba.firma);
        return crypto.subtle.importKey("spki", hDesdeB64u(h.clave), rsa ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } : { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])
          .then(function (llave) { return crypto.subtle.verify(rsa ? { name: "RSASSA-PKCS1-v1_5" } : { name: "ECDSA", hash: "SHA-256" }, llave, rsa ? firma : hDerARaw(firma), datos); });
      }).catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  // ===================== Ingreso con huella en la app (02-dic-2026, punto 8) =====================
  // Este dispositivo recuerda la última cuenta que ingresó:
  //   localStorage["credi_ultimo_ingreso"] = { tipo: "negocio"|"trabajador"|"cliente", id, negocioId }
  // En la app, si esa cuenta tiene una huella activada EN ESTE dispositivo, junto a «Ingresar» aparece el botón de huella.
  // (05-dic-2026) La huella para entrar se registra solo en Configuración › Acceso app.
  var CLAVE_ULTIMO_INGRESO = "credi_ultimo_ingreso";
  function leerUltimoIngreso() { try { return JSON.parse(localStorage.getItem(CLAVE_ULTIMO_INGRESO) || "null"); } catch (e) { return null; } }
  function anotarIngreso(tipo, id) {
    var t = tipo === "negocio" ? leerTrabajador() : null;
    var k = tipo === "cliente" ? "cliente" : t && t.negocio === id ? "trabajador" : "negocio", cid = k === "trabajador" ? t.id : id;
    var u = { tipo: k, id: cid, negocioId: tipo === "negocio" ? id : null };
    try { localStorage.setItem(CLAVE_ULTIMO_INGRESO, JSON.stringify(u)); } catch (e) {}
  }
  // Huellas de esa cuenta activadas en este mismo dispositivo (y para este sitio o app)
  function huellasDelUltimo(u) {
    if (!u) return [];
    var hs = [];
    if (u.tipo === "cliente") hs = huellasDe(u.id);
    else if (u.tipo === "negocio") hs = huellasDueno(u.negocioId);
    else { var n = cache.negocios[u.negocioId], x = n && (n.cuentasEquipo || []).filter(function (y) { return y.id === u.id; })[0]; hs = x && Array.isArray(x.huellas) ? copia(x.huellas) : []; }
    var eq = equipoId();
    return hs.filter(function (h) { return eq && h.equipo === eq && (!h.rpId || h.rpId === location.hostname) && huellaPara(h, "ingreso"); });
  }
  // Para la portada: { tipo: "negocio"|"cliente", nombre } si se puede ingresar con huella en este dispositivo, o null
  function huellaIngreso() {
    if (!window.CrediHuella || typeof window.CrediHuella.firmar !== "function") return null;
    var u = leerUltimoIngreso();
    if (!u || u.cerro || !huellasDelUltimo(u).length) return null;
    var n = u.negocioId ? cache.negocios[u.negocioId] : null, c = u.tipo === "cliente" ? cache.clientes[u.id] : null;
    var x = u.tipo === "trabajador" && n ? (n.cuentasEquipo || []).filter(function (y) { return y.id === u.id; })[0] : null;
    var nombre = c ? [c.nombre, c.apellido].join(" ").trim() : x ? (x.nombre || x.id) + " · " + (n.nombre || n.id) : n ? n.nombre || n.id : u.id;
    return { tipo: u.tipo === "cliente" ? "cliente" : "negocio", nombre: nombre };
  }
  // Pide el dedo y comprueba la firma con la llave pública de la cuenta (para ingresar o para desbloquear la app)
  function comprobarHuellaIngreso(hs) {
    if (!hs.length) return Promise.reject(new Error("Este teléfono ya no tiene la huella activada para ingresar. Ingresa con tu clave."));
    var desafio = hB64u(crypto.getRandomValues(new Uint8Array(32)));
    return pedirHuellaApp("firmar", [JSON.stringify(hs.map(function (h) { return h.id; })), location.hostname, location.origin, desafio])
      .then(function (p) { return verificarFirmaHuella(p, hs); })
      .then(function (ok) { if (!ok) throw new Error("No se pudo comprobar la huella. Inténtalo de nuevo o ingresa con tu clave."); });
  }
  function iniciarSesionHuella() {
    var u = leerUltimoIngreso();
    if (u && u.cerro) return Promise.reject(new Error("Cerraste tu sesión: ingresa con tu clave."));
    return comprobarHuellaIngreso(huellasDelUltimo(u))
      .then(function () {
        var bd = leerBD(), MAL = new Error("La cuenta de esta huella ya no está disponible. Ingresa con tu clave.");
        if (u.tipo === "cliente") {
          var c = bd.clientes[u.id];
          if (!c || !c.cuenta) throw MAL;
          if (c.cuenta.estado === "eliminada") throw errorEliminada(c.cuenta.eliminadaEn);
          abrirSesionCliente(c.id);
          return publicoCliente(c);
        }
        var n = bd.negocios[u.negocioId];
        if (!n) throw MAL;
        if (n.dueno && n.dueno.estado === "eliminada") throw errorEliminada(n.dueno.eliminadaEn);
        if (n.estado === "eliminado") throw errorEliminada(n.eliminadoEn);
        if (u.tipo === "trabajador") {
          var x = (n.cuentasEquipo || []).filter(function (y) { return y.id === u.id; })[0];
          if (!x) throw MAL;
          if (x.estado === "suspendida") throw new Error("Tu cuenta de trabajador está suspendida. Habla con el administrador del negocio.");
          ponerTrabajador(n.id, x.id);
          guardarSesion("negocio", n.id);
        } else abrirSesion(n.id);
        return publico(n);
      });
  }
  // ===================== Al volver a la app con la sesión abierta (03-dic-2026, pedido del dueño) =====================
  // Como en las apps de los bancos: quien no cerró sesión y vuelve a la app (la abre de nuevo, o regresa después de
  // APP_MINUTOS_BLOQUEO minutos en segundo plano) debe poner su PIN o su huella para ver el perfil (la huella
  // de ingreso se activa solo en Configuración › Acceso app). La pantalla la dibuja js/saludo.js; MainActivity.java avisa cuándo la app pasa a segundo plano y vuelve.
  var CLAVE_APP_PAUSA = "credi_app_pausa", APP_MINUTOS_BLOQUEO = 2, baseCargada = false;
  listo.then(function () { baseCargada = true; });
  // (06-dic-2026, pedido del dueño) Configuración de la app: solo al ingresar con RUT y clave por primera vez en la app
  // (después de instalarla), se pide crear el PIN de 4 números y registrar la huella. Queda pendiente hasta terminar.
  var CLAVE_CONFIG_APP = "credi_config_app";
  function configAppPendiente() { try { return localStorage.getItem(CLAVE_CONFIG_APP) === "1"; } catch (e) { return false; } }
  function pedirConfigApp() {
    try { localStorage.setItem(CLAVE_CONFIG_APP, "1"); } catch (e) {}
    window.dispatchEvent(new Event("credi-app-configurar"));
  }
  function terminarConfigApp() { try { localStorage.removeItem(CLAVE_CONFIG_APP); } catch (e) {} }
  // null (nada que pedir) | "desbloquear" (tiene huella aquí) | "crear-pin" (aún no tiene PIN en este teléfono) |
  // "esperar" (hay que comprobar, pero los datos de la cuenta aún no llegan: se tapa el perfil mientras tanto)
  function appAlVolver() {
    if (!window.CrediHuella || typeof window.CrediHuella.firmar !== "function") return null;
    var s = leerSesion();
    if (configAppPendiente()) {
      if (!s) { terminarConfigApp(); return null; }
      if (!tienePinApp()) return "crear-pin";
      terminarConfigApp();   // ya tiene PIN: la configuración quedó hecha
    }
    if (!s || sesionViva()) return null;
    if (!baseCargada) return "esperar";
    var u = leerUltimoIngreso();
    if (!u || (u.tipo === "cliente") !== (s.tipo === "cliente") || (u.tipo === "cliente" ? u.id : u.negocioId) !== s.id) return null;
    // (04-dic-2026, 2.ª ronda, pedido del dueño) Con la sesión abierta SIEMPRE sale la pantalla de ingreso: con PIN o huella
    // («desbloquear»); si la cuenta aún no tiene PIN en este teléfono ni huella, primero lo crea («crear-pin»). La oferta
    // de registrar la huella sale después de crear el PIN (js/saludo.js).
    if (tienePinApp() || huellasDelUltimo(u).length) return "desbloquear";
    return "crear-pin";
  }
  // ===================== PIN de 4 números de la app (06-dic-2026, pedido del dueño: 4 números, sin más reglas) =====================
  // Como en las apps de los bancos: además de la huella, la app se abre con un PIN de 4 números. Vive SOLO en este
  // teléfono (localStorage «credi_pin_app»), atado a la cuenta del último ingreso, y se guarda como huella criptográfica
  // (PBKDF2-SHA256 con sal propia), nunca el número. Tras 5 intentos fallidos se cierra la sesión y hay que entrar con
  // la clave de la cuenta. «Olvidé mi clave» en esa pantalla borra el PIN y lleva al ingreso con clave.
  var CLAVE_PIN_APP = "credi_pin_app", PIN_INTENTOS = 5;
  function cuentaPin() { var u = leerUltimoIngreso(); return u ? u.tipo + ":" + u.id : null; }
  function leerPinApp() {
    try { var p = JSON.parse(localStorage.getItem(CLAVE_PIN_APP) || "null"); return p && p.cuenta === cuentaPin() ? p : null; } catch (e) { return null; }
  }
  function tienePinApp() { return !!leerPinApp(); }
  function hashPin(pin, sal) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey("raw", enc.encode(String(pin)), "PBKDF2", false, ["deriveBits"])
      .then(function (k) { return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(sal), iterations: 120000 }, k, 256); })
      .then(hB64u);
  }
  function crearPinApp(pin) {
    if (!/^\d{4}$/.test(String(pin))) return Promise.reject(new Error("El PIN debe tener 4 números."));
    var cta = cuentaPin(); if (!cta) return Promise.reject(new Error("Inicia sesión para crear tu PIN."));
    var sal = hB64u(crypto.getRandomValues(new Uint8Array(16)));
    return hashPin(pin, sal).then(function (h) {
      try { localStorage.setItem(CLAVE_PIN_APP, JSON.stringify({ cuenta: cta, sal: sal, hash: h, fallos: 0 })); } catch (e) { throw new Error("No se pudo guardar el PIN en este teléfono."); }
      appVerificada();
    });
  }
  // { ok: true } | { ok: false, quedan: n } | { ok: false, bloqueado: true } (en ese caso la sesión ya quedó cerrada)
  function comprobarPinApp(pin) {
    var p = leerPinApp(); if (!p) return Promise.reject(new Error("Aún no creas tu PIN en este teléfono."));
    return hashPin(pin, p.sal).then(function (h) {
      if (h === p.hash) { p.fallos = 0; try { localStorage.setItem(CLAVE_PIN_APP, JSON.stringify(p)); } catch (e) {} appVerificada(); return { ok: true }; }
      p.fallos = (p.fallos || 0) + 1;
      if (p.fallos >= PIN_INTENTOS) { try { localStorage.removeItem(CLAVE_PIN_APP); } catch (e) {} salirDelPerfil(); return { ok: false, bloqueado: true }; }
      try { localStorage.setItem(CLAVE_PIN_APP, JSON.stringify(p)); } catch (e) {}
      return { ok: false, quedan: PIN_INTENTOS - p.fallos };
    });
  }
  function olvidarPinApp() { try { localStorage.removeItem(CLAVE_PIN_APP); } catch (e) {} salirDelPerfil(); }
  // (05-dic-2026, pedido del dueño) «Cambiar mi PIN» desde Configuración › Acceso app: borra el PIN de este teléfono sin
  // cerrar la sesión y vuelve a pedir el ingreso (huella si la tiene) para crear uno nuevo en la pantalla de la app.
  function reiniciarPinApp() { try { localStorage.removeItem(CLAVE_PIN_APP); sessionStorage.removeItem(CLAVE_SESION_VIVA); } catch (e) {} }
  // Para el saludo de la pantalla de ingreso: { nombre: "Francisco", negocio: "Almacén…" } (negocio vacío si es cuenta cliente)
  function datosIngresoApp() {
    var u = leerUltimoIngreso(); if (!u) return { nombre: "", negocio: "", tipo: "negocio" };
    var primero = function (t) { return String(t || "").trim().split(/\s+/)[0] || ""; };
    if (u.tipo === "cliente") { var c = cache.clientes[u.id]; return { nombre: primero(c && c.nombre), negocio: "", tipo: "cliente" }; }
    var n = cache.negocios[u.negocioId] || null;
    var x = u.tipo === "trabajador" && n ? (n.cuentasEquipo || []).filter(function (y) { return y.id === u.id; })[0] : null;
    return { nombre: primero(x ? x.nombre : n && n.dueno && n.dueno.nombre), negocio: n ? n.nombre || "" : "", tipo: "negocio" };
  }
  function huellaAppLista() { return !!huellasDelUltimo(leerUltimoIngreso()).length; }
  function appVerificada() { try { sessionStorage.setItem(CLAVE_SESION_VIVA, "1"); sessionStorage.removeItem(CLAVE_APP_PAUSA); } catch (e) {} }
  function appEnPausa() { try { if (sesionViva()) sessionStorage.setItem(CLAVE_APP_PAUSA, String(Date.now())); } catch (e) {} }
  // Al volver del segundo plano: si pasó el rato, la próxima mirada de appAlVolver() vuelve a pedir la huella
  function appDeVuelta() {
    try {
      var t = Number(sessionStorage.getItem(CLAVE_APP_PAUSA) || 0);
      sessionStorage.removeItem(CLAVE_APP_PAUSA);
      if (t && Date.now() - t > APP_MINUTOS_BLOQUEO * 60000) sessionStorage.removeItem(CLAVE_SESION_VIVA);
    } catch (e) {}
  }
  function desbloquearApp() {
    return comprobarHuellaIngreso(huellasDelUltimo(leerUltimoIngreso())).then(function () { appVerificada(); });
  }
  // Listas de huellas de la cuenta con la sesión abierta (el dueño las tiene repetidas en cada uno de sus negocios)
  function listasHuellasSesion(bd) {
    var s = leerSesion(); if (!s) return [];
    if (s.tipo === "cliente") { var c = bd.clientes[s.id]; return c ? [c] : []; }
    var x = trabajadorCrudo(bd); if (x) return [x];
    var cta = miCuenta(); if (!cta || cta.tipo !== "negocio") return [];
    return negociosDelDueno(bd, cta.rut).map(function (n) { return n.dueno; });
  }
  // La huella de la cuenta registrada en ESTE teléfono (una por dispositivo), con sus usos; o null
  function huellaDeEsteEquipo() {
    var eq = equipoId(); if (!eq) return null;
    var l = listasHuellasSesion(leerBD())[0];
    var h = l && (l.huellas || []).filter(function (x) { return x.equipo === eq && (!x.rpId || x.rpId === location.hostname); })[0];
    return h ? Object.assign(copia(h), { usos: usosHuella(h) }) : null;
  }
  // Quita la huella de la cuenta y borra su llave del teléfono
  function quitarHuellaSesion(credId) {
    var s = leerSesion(); if (!s) return;
    if (s.tipo === "cliente") quitarHuella(s.id, credId); else if (trabajadorCrudo(cache)) quitarHuellaTrabajador(credId); else quitarHuellaDueno(credId);
    try { if (window.CrediHuella && window.CrediHuella.quitar) window.CrediHuella.quitar(credId); } catch (e) {}
  }
  // Suma o quita un uso («ingreso» o «autorizar») a una huella de la cuenta. Si se queda sin usos, se quita entera.
  function usoDeHuella(credId, uso, poner) {
    var bd = leerBD(), quedan = null;
    listasHuellasSesion(bd).forEach(function (o) {
      (o.huellas || []).forEach(function (h) {
        if (h.id !== credId) return;
        var u = usosHuella(h).filter(function (x) { return x !== uso; });
        if (poner) u.push(uso);
        h.usos = u; quedan = u;
      });
    });
    if (quedan === null) throw new Error("No se encontró esa huella en tu cuenta.");
    if (quedan.length) { guardarBD(bd); return quedan; }
    quitarHuellaSesion(credId);
    return [];
  }
  // Crea una llave nueva en este teléfono (pide el dedo) y la guarda en la cuenta con los usos indicados
  function crearHuellaAppCon(usos, reemplaza) {
    var s = leerSesion();
    if (!s) return Promise.reject(new Error("Inicia sesión para registrar tu huella."));
    var x = s.tipo === "negocio" ? trabajadorCrudo(cache) : null, cta = x ? { id: x.id, nombre: x.nombre || x.id } : miCuenta();
    if (!cta) return Promise.reject(new Error("No se encontró tu cuenta. Ingresa con tu clave."));
    var nombre = ((cta.nombre || "") + " " + (cta.apellido || "")).trim() || cta.id;
    return pedirHuellaApp("crear", [nombre]).then(function (h) {
      var nueva = { id: h.id, clave: h.clave, alg: -7, rpId: location.hostname, dispositivo: (/Android/i.test(navigator.userAgent) ? "Teléfono Android" : "Este teléfono") + " (app)", equipo: equipoId(), usos: usos };
      try {
        if (reemplaza) quitarHuellaSesion(reemplaza);   // la llave nueva ya existe: recién ahora se borra la anterior
        if (s.tipo === "cliente") registrarHuella(s.id, nueva); else if (x) registrarHuellaTrabajador(nueva); else registrarHuellaDueno(nueva);
      } catch (ex) { try { window.CrediHuella.quitar(h.id); } catch (e) {} throw ex; }
      appVerificada();
    });
  }
  // Huella para ENTRAR a la app: solo desde Configuración › Acceso app. Si este teléfono ya tenía la huella para autorizar,
  // se confirma con el dedo y se le suma el ingreso (una sola huella por dispositivo).
  function activarHuellaApp() {
    if (!leerSesion()) return Promise.reject(new Error("Inicia sesión para registrar tu huella."));
    var ya = huellaDeEsteEquipo();
    if (ya && huellaPara(ya, "ingreso")) return Promise.resolve();
    if (ya) return comprobarHuellaIngreso([ya]).then(function () { usoDeHuella(ya.id, "ingreso", true); appVerificada(); });
    return crearHuellaAppCon(["ingreso"]);
  }
  // «Cambiar mi huella»: registra una llave nueva (con los mismos usos) y borra la anterior
  function cambiarHuellaApp() {
    var ya = huellaDeEsteEquipo();
    return crearHuellaAppCon(ya ? usosHuella(ya) : ["ingreso"], ya ? ya.id : null);
  }
  // «Quitar huella» de Acceso app: deja de servir para entrar (si también autorizaba, sigue autorizando)
  function quitarHuellaApp() { var ya = huellaDeEsteEquipo(); if (ya) usoDeHuella(ya.id, "ingreso", false); }
  // Usar (o dejar de usar) la huella de este teléfono para autorizar dentro del sitio. Al sumarla se confirma con el dedo.
  function autorizarConHuellaApp(poner) {
    var ya = huellaDeEsteEquipo();
    if (!ya) return Promise.reject(new Error("Primero registra tu huella en este teléfono."));
    if (!poner) { usoDeHuella(ya.id, "autorizar", false); return Promise.resolve(); }
    if (huellaPara(ya, "autorizar")) return Promise.resolve();
    return comprobarHuellaIngreso([ya]).then(function () { usoDeHuella(ya.id, "autorizar", true); });
  }
  // (03-dic-2026, pedido del dueño) «Cerrar sesión» desde el perfil: la huella deja de servir para ingresar hasta el próximo
  // ingreso con clave (anotarIngreso crea el registro de nuevo, sin la marca). Salir de la app sin cerrar sesión no la quita;
  // desinstalar la app borra todo lo guardado en el teléfono, así que tampoco queda. Las huellas registradas en la cuenta no
  // se borran: al volver a ingresar con la clave, la app vuelve a pedirla al volver.
  function salirDelPerfil() {
    var u = leerUltimoIngreso();
    if (u) { u.cerro = true; try { localStorage.setItem(CLAVE_ULTIMO_INGRESO, JSON.stringify(u)); } catch (e) {} }
    cerrarSesion(); cerrarSesionCliente();
  }
  // El negocio invita al cliente a activar la huella (la activación siempre la hace el cliente, en su propio teléfono)
  function pedirHuella(negocioId, clienteId) {
    var bd = leerBD(), c = bd.clientes[clienteId], n = bd.negocios[negocioId];
    if (!c || !n || !c.fichas || !c.fichas[negocioId]) throw new Error("No se encontró el cliente.");
    if (!c.cuenta) throw new Error("Este cliente aún no crea su cuenta en Logabilim: la huella se activa desde su cuenta, en su teléfono.");
    c.fichas[negocioId].solicitudHuella = { fecha: new Date().toISOString() };
    agregarAviso(c, { tipo: "huella", texto: (n.nombre || negocioId) + " te invita a activar la firma con huella: así autorizas tus compras fiadas con la huella de tu teléfono, sin firmar en pantalla ni escribir tu RUT. Es voluntario: actívala en la app, en Configuración › Seguridad." });
    guardarBD(bd);
  }

  // ===================== Suscripciones (página Precios) =====================
  // «suscripciones/{SUS-…}»: plan reservado, estado «pendiente-pago». Todavía no hay cobro ni medio de pago.
  function solicitarSuscripcion(d) {
    var corto = function (v, m) { return String(v || "").trim().slice(0, m); };
    var correo = corto(d.correo, 120).toLowerCase(), tel = corto(d.telefono, 20);
    if (corto(d.nombre, 80).length < 3) return Promise.reject(new Error("Escribe tu nombre completo."));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return Promise.reject(new Error("Revisa el correo: no parece válido."));
    if (tel.replace(/\D/g, "").length < 8) return Promise.reject(new Error("Revisa el teléfono: debe tener al menos 8 dígitos."));
    if (!corto(d.negocio, 80)) return Promise.reject(new Error("Escribe el nombre de tu negocio."));
    if (["barrio", "pro"].indexOf(d.plan) < 0) return Promise.reject(new Error("Elige un plan."));
    if (!nube) return Promise.reject(new Error("Sin conexión con la base de datos. Revisa tu internet e intenta de nuevo."));
    var ahora = new Date(), p2 = function (x) { return String(x).padStart(2, "0"); };
    var id = "SUS-" + ahora.getFullYear() + p2(ahora.getMonth() + 1) + p2(ahora.getDate()) + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
    var s = idSesion("negocio");
    var doc = { id: id, plan: d.plan, nombrePlan: corto(d.nombrePlan, 40), precio: d.plan === "pro" ? 9990 : 5990, moneda: "CLP", periodo: "mensual",
      nombre: corto(d.nombre, 80), correo: correo, telefono: tel, negocio: corto(d.negocio, 80), negocioId: s || null,
      estado: "pendiente-pago", creadaEn: ahora.toISOString() };
    return nube.collection("suscripciones").doc(id).set(doc).then(function () { return doc; });
  }
  // Ficha de cada cajero: negocio.fichasCajeros = [{ nombre, rut, telefono, correo, direccion, cargo, ingreso, notas,
  //   horarios: [{ desde, hasta, dias: [1..7], entrada, salida }] }]. Las ventas se enlazan por el nombre (venta.asistente).
  // (28-nov-2026) RELACIONES DE UN PRODUCTO DADO DE BAJA. Lo que apunta a un producto que ya no existe se limpia en el mismo
  // guardado: ofertas, destacados y ocultos de la tienda, ofertas relámpago de la red, cupones de ese producto (quedan
  // inactivos, con constancia), canastas fijas de clientes (se quita el producto; si quedan vacías se pausan y el cliente
  // recibe aviso) y canastas libres. Ventas, devoluciones y el Libro diario no se tocan.
  // pedidosConProducto: los pedidos abiertos que lo incluyen (con ellos no se puede dar de baja: se resuelven primero).
  function pedidosConProducto(negocioId, sku) {
    var n = (leerBD().negocios || {})[negocioId];
    return ((n && n.pedidos) || []).filter(function (p) { return p.estado !== "retirado" && p.estado !== "cancelado" && (p.items || []).some(function (z) { return z.sku === sku; }); }).map(function (p) { return p.id; });
  }
  function limpiarProductoDadoDeBaja(negocioId, sku, nombre) {
    var bd = leerBD(), n = duenoDe(bd, negocioId), ahora = new Date().toISOString(), r = { cupones: 0, canastas: 0, ofertas: 0 };
    var t = n.tienda;
    if (t) {
      var antesO = (t.ofertas || []).length;
      t.ofertas = (t.ofertas || []).filter(function (o) { return o.sku !== sku; }); r.ofertas += antesO - t.ofertas.length;
      if (Array.isArray(t.destacados)) t.destacados = t.destacados.filter(function (s) { return s !== sku; });
      if (Array.isArray(t.ocultos)) t.ocultos = t.ocultos.filter(function (s) { return s !== sku; });
    }
    var antesR = (n.redOfertas || []).length;
    n.redOfertas = (n.redOfertas || []).filter(function (o) { return o.sku !== sku; }); r.ofertas += antesR - n.redOfertas.length;
    (n.cupones || []).forEach(function (cu) {
      if (cu.tipo === "producto" && cu.sku === sku && cu.activo !== false) { cu.activo = false; cu.desactivadoEn = ahora; cu.motivo = "El producto se dio de baja"; r.cupones++; }
    });
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k], f = c.fichas && c.fichas[negocioId], cn = f && f.canasta;
      if (!cn || !(cn.items || []).some(function (z) { return z.sku === sku; })) return;
      cn.items = cn.items.filter(function (z) { return z.sku !== sku; });
      var vacia = !cn.items.length;
      if (vacia && cn.estado === "activa") cn.estado = "pausada";
      r.canastas++;
      if (c.cuenta) agregarAviso(c, { tipo: "canasta", texto: n.nombre + " dejó de vender «" + (nombre || sku) + "»: se quitó de tu canasta fija" + (vacia ? ", que quedó pausada porque no le quedan productos." : ".") });
    });
    (n.canastasLibres || []).forEach(function (cl) { if ((cl.items || []).some(function (z) { return z.sku === sku; })) { cl.items = cl.items.filter(function (z) { return z.sku !== sku; }); r.canastas++; } });
    guardarBD(bd);
    return r;
  }
  // (28-nov-2026) RELACIONES DE UNA CUENTA DE TRABAJADOR. Eliminarla (o suspenderla) no puede dejar rastros vivos: sale del
  // turno en curso, de la lista de cajeros y de su ficha de cajero; su sesión abierta en otro equipo se cierra (perfil.js).
  // Lo que ya hizo NO se toca: sus ventas, arqueos y movimientos siguen en el historial con su nombre.
  // Si tiene la caja abierta (un punto de venta asignado) no se puede: primero su arqueo, porque hay dinero que cuadrar.
  function puestoAbiertoDe(n, x) {
    return (n.puestos || []).filter(function (p) { return p && p.cajero && ((x.id && p.trabajadorId === x.id) || String(p.cajero).toLowerCase() === String(x.nombre || "").toLowerCase()); })[0] || null;
  }
  function desvincularTrabajador(n, x, eliminar) {
    var nom = String(x.nombre || "").toLowerCase();
    if (n.turno && Array.isArray(n.turno.activos)) n.turno.activos = n.turno.activos.filter(function (a) { return !((a.id && a.id === x.id) || String(a.nombre || "").toLowerCase() === nom); });
    if (!eliminar) return;
    n.fichasCajeros = (n.fichasCajeros || []).filter(function (f) { return String(f.nombre || "").toLowerCase() !== nom; });
    n.cajeros = (n.cajeros || []).filter(function (c) { return String(c).toLowerCase() !== nom; });
  }
  // estado: "eliminar" | "suspendida" | "activa"
  function cambiarEstadoTrabajador(negocioId, id, estado) {
    if (trabajadorSesion()) throw new Error("Solo el administrador del negocio puede cambiar cuentas.");
    var bd = leerBD(), n = duenoDe(bd, negocioId), x = (n.cuentasEquipo || []).filter(function (c) { return c.id === id; })[0];
    if (!x) throw new Error("La cuenta ya no existe.");
    if (estado !== "activa") {
      var p = puestoAbiertoDe(n, x);
      if (p) throw new Error(x.nombre + " tiene la caja abierta en el punto de venta " + ("0" + p.n).slice(-2) + ". Primero haz su arqueo y cierra su caja (Caja › Opciones › Cierre de caja); después podrás " + (estado === "eliminar" ? "eliminar" : "suspender") + " la cuenta.");
      desvincularTrabajador(n, x, estado === "eliminar");
    }
    if (estado === "eliminar") n.cuentasEquipo = n.cuentasEquipo.filter(function (c) { return c.id !== id; });
    else { x.estado = estado; x.modificadoEn = new Date().toISOString(); }
    guardarBD(bd);
  }
  function guardarFichaCajero(negocioId, ficha) {
    var nombre = String(ficha.nombre || "").trim().slice(0, 60);
    if (!nombre) throw new Error("Escribe el nombre del cajero.");
    var bd = leerBD(), n = duenoDe(bd, negocioId), corto = function (v, m) { return String(v || "").trim().slice(0, m); };
    // Horario «fijo»: días de la semana + entrada/salida (con periodo opcional). Horario «periodo»: fechas puntuales del calendario,
    // cada una con su entrada/salida (o la misma para todas)
    var horarios = (ficha.horarios || []).slice(0, 20).map(function (h) {
      if (h.modo === "periodo") return { modo: "periodo", fechas: (h.fechas || []).slice(0, 120).map(function (x) { return { f: corto(x.f, 10), entrada: corto(x.entrada, 5), salida: corto(x.salida, 5) }; }).filter(function (x) { return x.f; }) };
      return { modo: "fijo", desde: corto(h.desde, 10), hasta: corto(h.hasta, 10), dias: (h.dias || []).filter(function (d) { return d >= 1 && d <= 7; }), entrada: corto(h.entrada, 5), salida: corto(h.salida, 5) };
    });
    var previa = (n.fichasCajeros || []).filter(function (f) { return f.nombre === nombre; })[0] || {};
    var contrato = ficha.contrato === null ? null : (ficha.contrato || previa.contrato || null);
    var nueva = { nombre: nombre, rut: corto(ficha.rut, 12), telefono: corto(ficha.telefono, 20), correo: corto(ficha.correo, 80), direccion: corto(ficha.direccion, 120),
      cargo: corto(ficha.cargo, 40), ingreso: corto(ficha.ingreso, 10), notas: corto(ficha.notas, 400), horarios: horarios, actualizado: new Date().toISOString() };
    if (contrato) nueva.contrato = { id: corto(contrato.id, 40), nombre: corto(contrato.nombre, 120), mime: corto(contrato.mime, 60), subidoEn: corto(contrato.subidoEn, 30) };
    // Se guarda como lista (no como mapa) para que nombres con puntos no rompan las rutas de Firestore
    n.fichasCajeros = (n.fichasCajeros || []).filter(function (f) { return f.nombre !== nombre; }).concat([nueva]).slice(-100);
    if ((n.cajeros || []).indexOf(nombre) < 0) n.cajeros = (n.cajeros || []).concat([nombre]).slice(-50);
    guardarBD(bd);
    return nueva;
  }
  // ===================== Aumentos de cupo con autorización firmada =====================
  // fichas[RNEG].montoContrato = cupo firmado en el contrato de registro (la base; nunca cambia)
  // fichas[RNEG].aumentos = [{ id, monto, base, cupoAntes, cupoNuevo, solicitadoEn, estado: "pendiente" | "aprobado" | "rechazado" | "anulado",
  //   firmaCliente: { modo: "rut" | "dibujo", rut, imagen, fecha } | null, firmaNegocio: {…} | null, resueltoEn, motivo }]
  // El cupo vigente = base del contrato + suma de los aumentos aprobados (firmados por el cliente y por el negocio).
  var AUMENTO_MAX = 500000;
  function pesosTxt0(n) { return "$" + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  // (auditoría, punto 18) El cupo tiene tres partes que se guardan por separado y siempre se suman:
  //   base del contrato + aumentos firmados por las dos partes + subidas ganadas por pagar al día.
  // Antes, al aprobar un aumento el cupo se recalculaba sin las subidas ganadas y estas se perdían.
  function aumentosFirmados(f) { return (f.aumentos || []).filter(function (a) { return a.estado === "aprobado"; }).reduce(function (s, a) { return s + (Number(a.monto) || 0); }, 0); }
  function cupoGanadoAcumulado(f) { return ((f.cupoGanado && f.cupoGanado.subidas) || []).reduce(function (s, x) { return s + Math.max(0, (Number(x.a) || 0) - (Number(x.de) || 0)); }, 0); }
  function baseContrato(f) {
    if (f.montoContrato != null) return Number(f.montoContrato) || 0;
    return Math.max(0, (Number(f.monto) || 0) - aumentosFirmados(f) - cupoGanadoAcumulado(f));
  }
  function cupoConAumentos(f) { return baseContrato(f) + aumentosFirmados(f); }
  // Cupo total, igual en todas las pantallas. Las subidas ganadas no pasan el máximo de las Condiciones del negocio
  // (los aumentos firmados que el administrador autorizó sobre el máximo se respetan).
  function cupoDeFicha(f, n) {
    var conAum = cupoConAumentos(f), total = conAum + cupoGanadoAcumulado(f);
    var max = n && n.condiciones && Number(n.condiciones.cupoMaximo);
    if (max > 0 && total > max) total = Math.max(conAum, max);
    return total;
  }
  function cambioDeCupo(f, d) {
    f.historialCupo = (f.historialCupo || []).concat([{ fecha: new Date().toISOString(), de: d.de, a: d.a, origen: d.origen, detalle: String(d.detalle || "").slice(0, 160), por: String(d.por || "").slice(0, 60) }]).slice(-80);
  }
  // autorizado = true cuando el administrador del negocio confirmó su clave para pasar el máximo permitido
  function solicitarAumento(negocioId, clienteId, monto, autorizado) {
    var bd = leerBD(), n = bd.negocios[negocioId], c = bd.clientes[clienteId], f = c && c.fichas[negocioId];
    if (!n || !f) throw new Error("El cliente no pertenece a este negocio.");
    monto = Math.round(Number(monto));
    if (!(monto >= 1000)) throw new Error("El aumento mínimo es de $1.000.");
    if (monto > AUMENTO_MAX && !autorizado) throw new Error("El aumento máximo permitido es de " + pesosTxt0(AUMENTO_MAX) + " por solicitud. Para pasarlo se necesita la clave del administrador del negocio.");
    if (monto % 1000) throw new Error("Indica el aumento en miles de pesos (número entero, ej.: 75000).");
    if (f.eliminadoEn) throw new Error("El cliente está eliminado.");
    if ((f.aumentos || []).some(function (a) { return a.estado === "pendiente"; })) throw new Error("Ya hay un aumento esperando firmas. Espera a que se resuelva o anúlalo en Autorizaciones.");
    if (f.montoContrato == null) f.montoContrato = baseContrato(f);
    var max = n.condiciones && n.condiciones.cupoMaximo;
    var antes = cupoDeFicha(f, n);
    if (max && antes + monto > max && !autorizado) throw new Error("Con este aumento el cupo quedaría sobre el máximo de " + pesosTxt0(max) + " de tus Condiciones de pago diferido.");
    var a = { id: "AU" + Date.now().toString(36) + Math.floor(Math.random() * 1000), monto: monto, base: f.montoContrato, cupoAntes: antes, cupoNuevo: antes + monto,
      solicitadoEn: new Date().toISOString(), estado: "pendiente", firmaCliente: null, firmaNegocio: null, sobreMaximo: !!autorizado && monto > AUMENTO_MAX };
    f.aumentos = (f.aumentos || []).concat([a]);
    agregarAviso(c, { tipo: "autorizacion", texto: n.nombre + " te ofrece un aumento de cupo de " + pesosTxt0(monto) + " (de " + pesosTxt0(antes) + " a " + pesosTxt0(antes + monto) + "). Revísalo y fírmalo en Autorizaciones." });
    guardarBD(bd);
    return a;
  }
  // Clientes sin contrato: el negocio fija su cupo directamente (no hay contrato que firmar). Lo autoriza el administrador con su clave.
  function asignarCupoSinContrato(negocioId, clienteId, monto, autorizado) {
    var bd = leerBD(), n = bd.negocios[negocioId], c = bd.clientes[clienteId], f = c && c.fichas[negocioId];
    if (!n || !f) throw new Error("El cliente no pertenece a este negocio.");
    duenoDe(bd, negocioId);
    if (!f.sinContrato) throw new Error("Este cliente tiene contrato: su cupo se sube con una solicitud de aumento firmada.");
    if (f.eliminadoEn) throw new Error("El cliente está eliminado.");
    monto = Math.round(Number(monto));
    if (!(monto >= 0) || monto % 1000) throw new Error("Indica el cupo en miles de pesos (número entero, ej.: 50000). Usa 0 para dejarlo sin cupo.");
    var max = n.condiciones && n.condiciones.cupoMaximo;
    if (max && monto > max && !autorizado) throw new Error("El cupo supera el máximo de " + pesosTxt0(max) + " de tus Condiciones de pago diferido.");
    var antes = Number(f.monto) || 0;
    if (monto === antes) throw new Error("El cupo ya es " + pesosTxt0(monto) + ".");
    // (auditoría, punto 18) El negocio fija el cupo total: la base es lo que queda sin lo ganado ni los aumentos firmados
    f.monto = monto; f.montoContrato = Math.max(0, monto - aumentosFirmados(f) - cupoGanadoAcumulado(f)); f.credito = monto > 0 ? "si" : "no"; f.actualizadoEn = new Date().toISOString();
    f.cupoCambios = (f.cupoCambios || []).concat([{ antes: antes, monto: monto, fecha: f.actualizadoEn }]).slice(-50);
    cambioDeCupo(f, { de: antes, a: monto, origen: "asignado", detalle: "Cupo fijado por el negocio (sin contrato)", por: "Administrador" });
    agregarAviso(c, { tipo: "cupo", texto: n.nombre + " " + (monto > antes ? "te asignó" : "ajustó") + " un cupo de compras de " + pesosTxt0(monto) + " (antes " + pesosTxt0(antes) + ")." });
    guardarBD(bd);
    return { antes: antes, monto: monto };
  }
  function firmarAumento(negocioId, clienteId, aumentoId, quien, firma) {
    var bd = leerBD(), n = bd.negocios[negocioId], c = bd.clientes[clienteId], f = c && c.fichas[negocioId];
    var a = f && (f.aumentos || []).filter(function (x) { return x.id === aumentoId; })[0];
    if (!a) throw new Error("La solicitud no existe.");
    if (a.estado !== "pendiente") throw new Error("Esta solicitud ya fue resuelta.");
    firma = firma || {};
    // Siempre las dos: 1. RUT digitado y 2. firma digital dibujada
    var esperado = quien === "cliente" ? c.rut : n.rutNegocio;
    if (limpiarRut(firma.rut) !== limpiarRut(esperado)) throw new Error(quien === "cliente" ? "El RUT no coincide con el RUT del cliente." : "El RUT no coincide con el RUT del negocio.");
    if (!/^data:image\/(png|jpeg);base64,/.test(firma.imagen || "")) throw new Error("Falta la firma digital.");
    if (firma.imagen.length > 120000) throw new Error("La firma es demasiado grande. Bórrala y vuelve a firmar.");
    var registro = { modo: "rut+firma", rut: esperado, imagen: firma.imagen, fecha: new Date().toISOString() };
    if (quien === "cliente") a.firmaCliente = registro; else a.firmaNegocio = registro;
    if (a.firmaCliente && a.firmaNegocio) {
      if (f.montoContrato == null) f.montoContrato = baseContrato(f);
      var cupoAntes = Number(f.monto) || 0;
      a.estado = "aprobado"; a.resueltoEn = registro.fecha;
      f.monto = cupoDeFicha(f, n);
      a.cupoNuevo = f.monto;
      f.actualizadoEn = registro.fecha;
      cambioDeCupo(f, { de: cupoAntes, a: f.monto, origen: "aumento", detalle: "Aumento firmado " + a.id + " (+" + pesosTxt0(a.monto) + ")", por: "Cliente y negocio" });
      var gan = cupoGanadoAcumulado(f);
      agregarAviso(c, { tipo: "cupo", ref: { tipo: "aumento", id: a.id, negocioId: negocioId }, texto: "Aumento de cupo aprobado en " + n.nombre + ": tu cupo ahora es " + pesosTxt0(f.monto) + " (base del contrato " + pesosTxt0(baseContrato(f)) + " + aumentos firmados " + pesosTxt0(aumentosFirmados(f)) + (gan ? " + cupo ganado " + pesosTxt0(gan) : "") + ")." });
      agregarAviso(n, { tipo: "cupo", clienteId: c.id, texto: "Aumento de cupo aprobado para " + c.nombre + " " + c.apellido + ": +" + pesosTxt0(a.monto) + ", nuevo cupo " + pesosTxt0(f.monto) + "." });
    } else if (quien === "cliente") {
      agregarAviso(n, { tipo: "autorizacion", clienteId: c.id, texto: c.nombre + " " + c.apellido + " firmó el aumento de cupo de " + pesosTxt0(a.monto) + ". Falta tu firma en Autorizaciones." });
    }
    guardarBD(bd);
    return a;
  }
  function rechazarAumento(negocioId, clienteId, aumentoId, quien, motivo) {
    var bd = leerBD(), n = bd.negocios[negocioId], c = bd.clientes[clienteId], f = c && c.fichas[negocioId];
    var a = f && (f.aumentos || []).filter(function (x) { return x.id === aumentoId; })[0];
    if (!a || a.estado !== "pendiente") return;
    a.estado = quien === "cliente" ? "rechazado" : "anulado"; a.resueltoEn = new Date().toISOString(); a.motivo = String(motivo || "").slice(0, 200);
    if (quien === "cliente") agregarAviso(n, { tipo: "autorizacion", clienteId: c.id, texto: c.nombre + " " + c.apellido + " rechazó el aumento de cupo de " + pesosTxt0(a.monto) + "." });
    else agregarAviso(c, { tipo: "autorizacion", texto: n.nombre + " anuló la solicitud de aumento de cupo de " + pesosTxt0(a.monto) + "." });
    guardarBD(bd);
  }
  // Solicitudes de un negocio (todas sus fichas) o de un cliente (todos sus negocios), pendientes primero
  function aumentosDe(rol, id) {
    var bd = leerBD(), l = [];
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      Object.keys(c.fichas || {}).forEach(function (neg) {
        if (rol === "negocio" ? neg !== id : c.id !== id) return;
        var f = c.fichas[neg], n = bd.negocios[neg];
        (f.aumentos || []).forEach(function (a) {
          l.push({ a: copia(a), negocioId: neg, negocio: n ? n.nombre : neg, rutNegocio: n ? n.rutNegocio : "", clienteId: c.id, cliente: c.nombre + " " + c.apellido, rutCliente: c.rut,
            base: baseContrato(f), cupo: Number(f.monto) || 0 });
        });
      });
    });
    return l.sort(function (x, y) {
      var px = x.a.estado === "pendiente", py = y.a.estado === "pendiente";
      return px !== py ? (px ? -1 : 1) : String(y.a.solicitadoEn).localeCompare(String(x.a.solicitadoEn));
    });
  }
  // ===================== Blog del sitio (colección "blog"), lo gestiona el equipo desde base-de-datos.html =====================
  // blog[id] = { titulo, resumen, cuerpo, categoria, autor, imagen (emoji), destacado, publicadoEn, actualizadoEn }
  function listarBlog() {
    var bd = leerBD();
    return Object.keys(bd.blog || {}).map(function (k) { var p = copia(bd.blog[k]); p.id = k; return p; })
      .sort(function (a, b) { return String(b.publicadoEn).localeCompare(String(a.publicadoEn)); });
  }
  function guardarPost(p) {
    if (!p || !String(p.titulo || "").trim()) throw new Error("El artículo necesita un título.");
    if (!String(p.cuerpo || "").trim()) throw new Error("Escribe el contenido del artículo.");
    var bd = leerBD(), id = p.id || nuevaId("B"), ahora = new Date().toISOString(), antes = bd.blog[id] || {};
    bd.blog[id] = { titulo: String(p.titulo).trim().slice(0, 140), resumen: String(p.resumen || "").trim().slice(0, 300), cuerpo: String(p.cuerpo).trim().slice(0, 20000),
      categoria: String(p.categoria || "Novedades").slice(0, 40), autor: String(p.autor || "Equipo Logabilim").slice(0, 60), imagen: String(p.imagen || "📰").slice(0, 8),
      destacado: !!p.destacado, publicadoEn: antes.publicadoEn || ahora, actualizadoEn: ahora };
    guardarBD(bd);
    return id;
  }
  function borrarPost(id) { var bd = leerBD(); if (bd.blog[id]) { delete bd.blog[id]; guardarBD(bd); } }
  // ===================== Equipo del sitio (colección "equipo"): usuarios de la base de datos, permisos y turnos =====================
  // equipo[id] = { nombre, correo, rol: "jefe" | "asistente" | "editor", permisos: { negocios, clientes, borrar, chat, asignar, blog, ia, equipo },
  //   clave: { sal, huella }, activo, creadoEn, turno: { inicio } | null, turnos: [{ inicio, fin }] }
  var PERMISOS_ROL = {
    jefe: { negocios: true, clientes: true, borrar: false, chat: true, asignar: true, blog: true, ia: true, equipo: false },
    asistente: { negocios: true, clientes: true, borrar: false, chat: true, asignar: false, blog: false, ia: true, equipo: false },
    editor: { negocios: false, clientes: false, borrar: false, chat: false, asignar: false, blog: true, ia: true, equipo: false }
  };
  function listarEquipo() {
    var bd = leerBD();
    return Object.keys(bd.equipo || {}).map(function (k) { var m = copia(bd.equipo[k]); m.id = k; delete m.clave; return m; })
      .sort(function (a, b) { return String(a.nombre).localeCompare(String(b.nombre), "es"); });
  }
  function guardarMiembro(m) {
    var nombre = String(m.nombre || "").trim(), correo = String(m.correo || "").trim().toLowerCase();
    if (!nombre) return Promise.reject(new Error("Escribe el nombre del miembro del equipo."));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return Promise.reject(new Error("El correo no es válido."));
    var bd = leerBD(), id = m.id || nuevaId("E"), antes = bd.equipo[id];
    if (Object.keys(bd.equipo).some(function (k) { return k !== id && bd.equipo[k].correo === correo; })) return Promise.reject(new Error("Ese correo ya lo usa otro miembro."));
    if (!antes && String(m.clave || "").length < 8) return Promise.reject(new Error("La clave debe tener al menos 8 caracteres."));
    var rol = PERMISOS_ROL[m.rol] ? m.rol : "asistente";
    var dato = { nombre: nombre.slice(0, 60), correo: correo, rol: rol, permisos: m.permisos || copia(PERMISOS_ROL[rol]), activo: m.activo !== false,
      creadoEn: antes ? antes.creadoEn : new Date().toISOString(), turno: antes ? antes.turno || null : null, turnos: antes ? antes.turnos || [] : [], clave: antes ? antes.clave : null };
    if (!m.clave) { bd.equipo[id] = dato; guardarBD(bd); return Promise.resolve(id); }
    var sal = nuevaSal();
    return nuevaClave(m.clave).then(function (h) { dato.clave = h; var bd2 = leerBD(); bd2.equipo[id] = dato; guardarBD(bd2); return id; });
  }
  function borrarMiembro(id) { var bd = leerBD(); if (bd.equipo[id]) { delete bd.equipo[id]; guardarBD(bd); } }
  // Ingreso de un miembro a la base de datos con su correo y su clave
  function verificarMiembro(correo, clave) {
    var bd = leerBD(), c = String(correo || "").trim().toLowerCase();
    var id = Object.keys(bd.equipo).filter(function (k) { return bd.equipo[k].correo === c; })[0], m = id && bd.equipo[id];
    var MAL = new Error("El correo o la clave no coinciden con ningún miembro del equipo.");
    if (!m || !m.clave) return Promise.reject(MAL);
    if (m.activo === false) return Promise.reject(new Error("Este usuario está desactivado. Pídele al administrador del sitio que lo active."));
    return huellaDe(clave, m.clave).then(function (h) {
      if (h !== m.clave.huella) throw MAL;
      if (claveAntigua(m.clave)) nuevaClave(clave).then(function (k) { var bd2 = leerBD(); if (bd2.equipo[id]) { bd2.equipo[id].clave = k; guardarBD(bd2); } }).catch(function () {});
      var r = copia(m); r.id = id; delete r.clave; return r; });
  }
  function turnoMiembro(id, abrir) {
    var bd = leerBD(), m = bd.equipo[id];
    if (!m) throw new Error("El miembro no existe.");
    var ahora = new Date().toISOString();
    if (abrir) { if (!m.turno) m.turno = { inicio: ahora }; }
    else if (m.turno) { m.turnos = (m.turnos || []).concat([{ inicio: m.turno.inicio, fin: ahora }]).slice(-200); m.turno = null; }
    guardarBD(bd);
  }
  // El jefe de asistentes asigna un chat a un asistente de turno: el usuario ve "<nombre> tomó tu conversación"
  function asignarConversacion(convId, miembroId, porNombre) {
    var bd = leerBD(), m = bd.equipo[miembroId];
    if (!m) throw new Error("Elige un asistente de turno.");
    tomarConversacion(convId, m.nombre);
    var bd2 = leerBD(), meta = bd2.conversaciones[convId];
    if (meta) { meta.asignadoId = miembroId; meta.asignadoPor = String(porNombre || "").slice(0, 60); guardarBD(bd2); }
  }
  // Valoración del chat que deja el usuario al terminar (1 a 5 estrellas y un comentario)
  function valorarConversacion(convId, estrellas, comentario) {
    var bd = leerBD(), meta = bd.conversaciones[convId];
    if (!meta) return;
    meta.valoracion = { estrellas: Math.max(1, Math.min(5, Math.round(Number(estrellas) || 0))), comentario: String(comentario || "").trim().slice(0, 300), fecha: new Date().toISOString() };
    guardarBD(bd);
  }
  // Detalle de las sesiones de chat: tiempo de respuesta (hasta la primera respuesta del equipo), duración y valoración
  function detalleSesiones() {
    var bd = leerBD();
    return listarConversaciones().filter(function (c) { return c.tipo !== "interno"; }).map(function (c) {
      var msgs = mensajesDe(c.id), primeroU = msgs.filter(function (m) { return m.de === "usuario"; })[0];
      var resp = msgs.filter(function (m) { return m.de === "asistente" && (!primeroU || m.fecha >= primeroU.fecha); })[0];
      var ini = c.creadaEn || (msgs[0] && msgs[0].fecha), meta = bd.conversaciones[c.id] || {};
      return { id: c.id, cuenta: c.cuenta, tipo: c.tipo, estado: c.estado, motivo: c.motivo, asignado: c.asignado, asignadoId: meta.asignadoId, asignadoPor: meta.asignadoPor,
        inicio: ini, fin: c.cerradaEn || null, respuestaSeg: resp && ini ? Math.max(0, Math.round((new Date(resp.fecha) - new Date(ini)) / 1000)) : null,
        mensajes: msgs.filter(function (m) { return m.de !== "sistema"; }).length, valoracion: meta.valoracion || null };
    });
  }
  // Marca como leída una sola notificación (del negocio o del cliente)
  function marcarAvisoLeido(rol, cuentaId, avisoId) {
    var bd = leerBD(), d = rol === "cliente" ? bd.clientes[cuentaId] : bd.negocios[cuentaId];
    var a = d && d.avisos ? d.avisos.filter(function (x) { return x.id === avisoId; })[0] : null;
    if (!a || a.leido) return;
    a.leido = true;
    guardarBD(bd);
  }
  function marcarAvisosClienteLeidos(clienteId) {
    var bd = leerBD(), c = bd.clientes[clienteId];
    if (!c || !c.avisos || !c.avisos.some(function (a) { return !a.leido; })) return;
    c.avisos.forEach(function (a) { a.leido = true; });
    guardarBD(bd);
  }

  // ===================== Administración (página base-de-datos.html) =====================
  // Elimina un negocio y lo desvincula de sus clientes (los que quedan sin negocios y sin cuenta se borran)
  function eliminarNegocio(id) {
    var bd = leerBD();
    if (!bd.negocios[id]) return;
    // (auditoría, punto 46) Con movimientos no se borra: queda como «Negocio cerrado» y sus registros se conservan
    if (negocioConMovimientos(bd, bd.negocios[id])) { bd.negocios[id].eliminadoEn = bd.negocios[id].eliminadoEn || new Date().toISOString(); cancelarAbiertosDeNegocio(bd, bd.negocios[id], "El negocio cerró"); cerrarNegocioDatos(bd.negocios[id]); borrarChatsDe(bd, id); guardarBD(bd); return "cerrado"; }
    delete bd.negocios[id];
    borrarChatsDe(bd, id);
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      if (!c.fichas || !c.fichas[id]) return;
      delete c.fichas[id];
      c.negocios = (c.negocios || []).filter(function (n) { return n !== id; });
      if (!c.negocios.length && !c.cuenta) delete bd.clientes[k];
    });
    guardarBD(bd);
  }
  // Elimina un cliente por completo (de todos sus negocios, con su cuenta y sus chats de soporte)
  function eliminarCliente(id) {
    var bd = leerBD(), c = bd.clientes[id];
    if (!c) return;
    // (auditoría, punto 46) Si tiene compras, abonos o firmas, se archiva: se borran su acceso y sus datos de contacto, y
    // sus registros quedan en cada negocio con su ID, nombre y RUT. Sin movimientos, se borra del todo.
    var conMov = Object.keys(c.fichas || {}).some(function (nid) { var m = c.fichas[nid].movs || {}; return (m.compras || []).length || (m.pagos || []).length || c.fichas[nid].firmaContrato; });
    if (conMov) {
      var ahora = new Date().toISOString();
      Object.keys(c.fichas).forEach(function (nid) { var f = c.fichas[nid]; if (!f.archivado) f.archivado = { fecha: ahora, por: "base de datos" }; f.eliminadoEn = f.eliminadoEn || ahora; });
      c.cuenta = c.cuenta ? { estado: "eliminada", eliminadaEn: ahora } : null;
      c.correo = ""; c.telefono = ""; delete c.nacimiento; delete c.avisos; delete c.huellas; delete c.tarjeta; c.datosBorradosEn = ahora;
      borrarChatsDe(bd, id); guardarBD(bd); return "archivado";
    }
    delete bd.clientes[id];
    borrarChatsDe(bd, id);
    guardarBD(bd);
  }
  function borrarChatsDe(bd, cuenta) {
    Object.keys(bd.chats).forEach(function (k) { if (bd.chats[k].cuenta === cuenta) delete bd.chats[k]; });
    Object.keys(bd.conversaciones).forEach(function (k) { if (bd.conversaciones[k].cuenta === cuenta) delete bd.conversaciones[k]; });
  }
  // ===================== Conversaciones de soporte (colección "conversaciones") =====================
  // conv[id] = { cuenta, tipo: "normal" | "emergencia" | "interno", estado: "activa" | "cerrada",
  //   creadaEn, creadaPor: "usuario" | "asistente", cerradaEn, ultimo: { fecha, de, texto },
  //   pendienteAdmin: true si el usuario escribió y el equipo no lo ha visto,
  //   pendienteUsuario: n.º de mensajes del equipo que el usuario no ha visto }
  // Cada mensaje (colección "chats") lleva conv = id de su conversación. Los mensajes antiguos sin
  // conversación se agrupan solos en "L-<cuenta>" (y "L-general" es el canal interno del equipo).
  function idConv(m) { return m.conv || ("L-" + m.cuenta); }
  function nuevaId(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function convDe(bd, id) {
    var c = bd.conversaciones[id];
    if (c) return c;
    var cuenta = id.indexOf("L-") === 0 ? id.slice(2) : null;
    return cuenta ? { cuenta: cuenta, tipo: cuenta === "general" ? "interno" : "normal", estado: "activa" } : null;
  }
  function resumenConvs(bd) {
    var r = {};
    Object.keys(bd.chats).forEach(function (k) {
      var m = bd.chats[k], id = idConv(m), c = r[id];
      if (!c) { c = r[id] = copia(convDe(bd, id) || { cuenta: m.cuenta, tipo: "normal", estado: "activa" }); c.id = id; c.n = 0; }
      c.n++;
      if (!c.ultimo || m.fecha > c.ultimo.fecha) c.ultimo = { fecha: m.fecha, de: m.de || "asistente", texto: m.texto };
      if (!c.creadaEn || m.fecha < c.creadaEn) c.creadaEn = c.creadaEn && c.creadaEn < m.fecha ? c.creadaEn : m.fecha;
    });
    Object.keys(bd.conversaciones).forEach(function (id) { if (!r[id]) { r[id] = copia(bd.conversaciones[id]); r[id].id = id; r[id].n = 0; } });
    return r;
  }
  // Todas las conversaciones (o las de una cuenta): primero emergencias activas, luego por último mensaje
  function listarConversaciones(cuenta, conEquipo) {
    var r = resumenConvs(leerBD());
    return Object.keys(r).map(function (k) { return r[k]; })
      .filter(function (c) { return !cuenta || c.cuenta === cuenta || (conEquipo && String(c.cuenta).indexOf(cuenta + "~") === 0); })
      .sort(function (a, b) {
        var ea = a.tipo === "emergencia" && a.estado === "activa", eb = b.tipo === "emergencia" && b.estado === "activa";
        if (ea !== eb) return ea ? -1 : 1;
        return String((b.ultimo || {}).fecha || b.creadaEn).localeCompare(String((a.ultimo || {}).fecha || a.creadaEn));
      });
  }
  function mensajesDe(convId) {
    var bd = leerBD();
    return Object.keys(bd.chats).map(function (k) { var m = bd.chats[k]; m.id = k; return m; })
      .filter(function (m) { return idConv(m) === convId; })
      .sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); });
  }
  // Abre una conversación nueva (desde el perfil o desde la base de datos), con un primer mensaje opcional
  function abrirConversacion(d) {
    if (!d.cuenta) throw new Error("Falta la cuenta.");
    // Un usuario tiene un solo chat abierto a la vez (normal o de emergencia)
    if (d.de === "usuario" && listarConversaciones(d.cuenta).some(function (c) { return c.tipo !== "interno" && c.estado === "activa"; }))
      throw new Error("Ya tienes un chat abierto con soporte. Termínalo antes de abrir otro.");
    var bd = leerBD(), id = nuevaId("V"), ahora = new Date().toISOString(), de = d.de === "usuario" ? "usuario" : "asistente";
    bd.conversaciones[id] = { cuenta: d.cuenta, tipo: d.tipo === "emergencia" ? "emergencia" : "normal", estado: "activa",
      creadaEn: ahora, creadaPor: de, pendienteAdmin: de === "usuario", pendienteUsuario: de === "usuario" ? 0 : 1 };
    if (de === "usuario") { var cs = cuentaSoporte(); if (cs && cs.id === d.cuenta) { bd.conversaciones[id].titulo = cs.titulo; bd.conversaciones[id].iniciadaPor = cs.nombre; if (cs.negocioId) bd.conversaciones[id].negocioId = cs.negocioId; } }
    if (d.motivo) bd.conversaciones[id].motivo = String(d.motivo).slice(0, 120);
    // Si la abre el equipo, quien la abre ya queda a cargo
    if (de === "asistente" && d.autor) { bd.conversaciones[id].asignado = String(d.autor).trim().slice(0, 60); bd.conversaciones[id].asignadoEn = ahora; }
    if (de === "usuario") {
      var txt0 = d.tipo === "emergencia" ? "Emergencia" + (d.motivo ? " · " + d.motivo : "") + ". Conectando con soporte de emergencia…" : "Chat iniciado. Conectando con soporte…";
      bd.chats[nuevaId("M")] = { conv: id, cuenta: d.cuenta, autor: "Sistema", texto: txt0, fecha: ahora, de: "sistema" };
      bd.conversaciones[id].ultimo = { fecha: ahora, de: "sistema", texto: txt0 };
    }
    guardarBD(bd);
    if (d.texto && String(d.texto).trim()) enviarMensaje({ conv: id, de: de, autor: d.autor, texto: d.texto });
    return id;
  }
  // Envía un mensaje a una conversación activa y deja el aviso de no leído al otro lado
  function enviarMensaje(d) {
    var texto = String(d.texto || "").trim();
    if (!texto) throw new Error("Escribe un mensaje.");
    var bd = leerBD(), c = convDe(bd, d.conv);
    if (!c) throw new Error("La conversación no existe.");
    if (c.estado === "cerrada") throw new Error("Esta conversación está cerrada. Inicia un chat nuevo.");
    var de = d.de === "usuario" ? "usuario" : "asistente", ahora = new Date().toISOString();
    if (de === "asistente" && !c.asignado && c.tipo !== "interno") { tomarConversacion(d.conv, d.autor); bd = leerBD(); c = convDe(bd, d.conv); }
    bd.chats[nuevaId("M")] = { conv: d.conv, cuenta: c.cuenta, autor: String(d.autor || (de === "usuario" ? "Usuario" : "Soporte")).trim().slice(0, 60),
      texto: texto.slice(0, 2000), fecha: ahora, de: de, emergencia: c.tipo === "emergencia" };
    var meta = bd.conversaciones[d.conv] || (bd.conversaciones[d.conv] = copia(c));
    meta.ultimo = { fecha: ahora, de: de, texto: texto.slice(0, 140) };
    if (de === "usuario") { meta.pendienteAdmin = true; meta.escUsuario = null; }
    else { meta.pendienteUsuario = (meta.pendienteUsuario || 0) + 1; meta.escAsistente = null; }
    guardarBD(bd);
  }
  // "Escribiendo…": cada lado marca que está escribiendo (se renueva cada ~2,5 s mientras teclea)
  function marcarEscribiendo(convId, lado, nombre, activo) {
    var bd = leerBD(), meta = bd.conversaciones[convId];
    if (!meta || meta.estado === "cerrada") return;
    var campo = lado === "usuario" ? "escUsuario" : "escAsistente";
    if (!activo && !meta[campo]) return;
    meta[campo] = activo ? { nombre: String(nombre || "").trim().slice(0, 60), fecha: new Date().toISOString() } : null;
    guardarBD(bd);
  }
  // ¿Está escribiendo el otro lado? Se mide con la hora en que llegó el aviso a este equipo
  // (no con el reloj del otro dispositivo), y se apaga solo si deja de renovarse.
  var vistoEsc = {};
  function escribiendo(convId, quienMira) {
    var meta = leerBD().conversaciones[convId];
    if (!meta || meta.estado === "cerrada") return null;
    var campo = quienMira === "usuario" ? "escAsistente" : "escUsuario", x = meta[campo];
    if (!x || Math.abs(Date.now() - new Date(x.fecha).getTime()) > 120000) return null;
    var k = convId + campo, v = vistoEsc[k];
    if (!v || v.fecha !== x.fecha) v = vistoEsc[k] = { fecha: x.fecha, local: Date.now() };
    return Date.now() - v.local < 6000 ? x : null;
  }
  // Un ejecutivo toma la conversación: al usuario le aparece "<nombre> tomó tu conversación" y el punto de conectado
  function tomarConversacion(convId, autor) {
    autor = String(autor || "").trim().slice(0, 60);
    if (!autor) throw new Error("Escribe tu nombre de asistente para tomar la conversación.");
    var bd = leerBD(), c = convDe(bd, convId);
    if (!c) throw new Error("La conversación no existe.");
    if (c.estado === "cerrada") throw new Error("Esta conversación está cerrada.");
    if (c.asignado === autor) return;
    var meta = bd.conversaciones[convId] || (bd.conversaciones[convId] = copia(c)), ahora = new Date().toISOString();
    var txt = autor + (c.asignado ? " continúa con tu conversación (antes: " + c.asignado + ")." : " tomó tu conversación.");
    meta.asignado = autor; meta.asignadoEn = ahora;
    bd.chats[nuevaId("M")] = { conv: convId, cuenta: c.cuenta, autor: "Sistema", texto: txt, fecha: ahora, de: "sistema" };
    meta.ultimo = { fecha: ahora, de: "sistema", texto: txt };
    meta.pendienteUsuario = (meta.pendienteUsuario || 0) + 1;
    guardarBD(bd);
  }
  // Notificaciones de soporte de una cuenta (avisos, no chats): chat activo, chat recibido, tomado, mensajes nuevos, cerrado
  // Cada aviso tiene su clave y se marca como leído uno por uno (meta.leidosUsuario). Los anteriores a
  // AVISOS_DESDE (cuando empezó este sistema) cuentan como leídos.
  var AVISOS_DESDE = "2026-10-28T06:30:00.000Z";
  function avisosSoporte(cuenta) {
    var bd = leerBD(), l = [];
    listarConversaciones(cuenta).filter(function (c) { return c.tipo !== "interno"; }).forEach(function (c) {
      var nombre = c.tipo === "emergencia" ? "emergencia" + (c.motivo ? " (" + c.motivo + ")" : "") : "chat con soporte";
      var leidos = (bd.conversaciones[c.id] || {}).leidosUsuario || [];
      function poner(clave, fecha, tipo, texto) {
        var contable = tipo !== "activo" && tipo !== "iniciado";
        l.push({ clave: clave, conv: c.id, convTipo: c.tipo, fecha: fecha, tipo: tipo, texto: texto,
          nuevo: contable && String(fecha) > AVISOS_DESDE && leidos.indexOf(clave) < 0 });
      }
      if (c.creadaPor === "asistente") poner("r-" + c.id, c.creadaEn, "recibido", "Recibiste un chat de soporte" + (c.asignado ? " de " + c.asignado : "") + ".");
      else poner("i-" + c.id, c.creadaEn, "iniciado", "Iniciaste un " + nombre + ".");
      mensajesDe(c.id).forEach(function (m) {
        if (m.de === "sistema" && / tomó tu conversación| continúa con tu conversación/.test(m.texto)) poner("t-" + m.id, m.fecha, "tomado", m.texto);
        else if (m.de === "sistema" && / cerró la conversación/.test(m.texto)) poner("c-" + m.id, m.fecha, "cerrado", "Tu " + nombre + " se ha cerrado. " + m.texto);
        else if (m.de === "asistente") poner("m-" + m.id, m.fecha, "mensaje", m.autor + " te escribió: «" + String(m.texto).slice(0, 80) + (m.texto.length > 80 ? "…" : "") + "»");
      });
      if (c.estado === "activa") poner("a-" + c.id, new Date().toISOString(), "activo", "Tienes un " + nombre + " activo · " + (c.asignado ? "te atiende " + c.asignado : "esperando a un ejecutivo") + ".");
    });
    return l.sort(function (a, b) { return a.tipo === "activo" && b.tipo !== "activo" ? -1 : b.tipo === "activo" && a.tipo !== "activo" ? 1 : String(b.fecha).localeCompare(String(a.fecha)); });
  }
  function marcarAvisoSoporte(convId, clave) {
    var bd = leerBD(), c = convDe(bd, convId);
    if (!c) return;
    var meta = bd.conversaciones[convId] || (bd.conversaciones[convId] = copia(c));
    var l = (meta.leidosUsuario || []).slice();
    if (l.indexOf(clave) >= 0) return;
    l.push(clave);
    meta.leidosUsuario = l.slice(-300);
    guardarBD(bd);
  }
  function cerrarConversacion(convId, autor, quien) {
    var bd = leerBD(), c = convDe(bd, convId);
    if (!c || c.estado === "cerrada") return;
    var meta = bd.conversaciones[convId] || (bd.conversaciones[convId] = copia(c)), ahora = new Date().toISOString();
    meta.estado = "cerrada"; meta.cerradaEn = ahora;
    var txt = (quien === "usuario" ? "El usuario" : String(autor || "Soporte")) + " cerró la conversación.";
    bd.chats[nuevaId("M")] = { conv: convId, cuenta: c.cuenta, autor: "Sistema", texto: txt, fecha: ahora, de: "sistema" };
    meta.ultimo = { fecha: ahora, de: "sistema", texto: txt };
    if (quien !== "usuario") meta.pendienteUsuario = (meta.pendienteUsuario || 0) + 1;
    guardarBD(bd);
  }
  function marcarLeida(convId, lado) {
    var bd = leerBD(), meta = bd.conversaciones[convId];
    if (!meta) return;
    if (lado === "admin" && meta.pendienteAdmin) { meta.pendienteAdmin = false; guardarBD(bd); }
    if (lado === "usuario" && (meta.pendienteUsuario || !meta.vistoUsuario || (meta.ultimo && meta.ultimo.fecha > meta.vistoUsuario))) {
      meta.pendienteUsuario = 0; meta.vistoUsuario = new Date().toISOString(); guardarBD(bd);
    }
  }
  // Compatibilidad: notas sueltas del equipo (canal General o registro de una cuenta)
  function agregarMensajeChat(m) {
    var conv = m.conv || ("L-" + (m.cuenta || "general"));
    enviarMensaje({ conv: conv, de: m.de, autor: m.autor, texto: m.texto });
    return conv;
  }
  // Emergencias sin cerrar (alerta roja en la página de base de datos)
  function emergenciasActivas() {
    return listarConversaciones().filter(function (c) { return c.tipo === "emergencia" && c.estado === "activa"; });
  }
  function atenderEmergencia(convId, autor) { cerrarConversacion(convId, autor, "asistente"); }
  // ===================== Aprendizaje de la IA (colección "ia") =====================
  // ia[id] = { tipo: "pregunta", texto, fecha, veces }                 → lo que no supo responder
  //        | { tipo: "aprendida", pregunta, respuesta, autor, fecha }  → lo que le enseñó el equipo
  function normPregunta(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim(); }
  function iaRegistrarPregunta(texto) {
    var bd = leerBD(), n = normPregunta(texto);
    if (!n) return;
    var ya = Object.keys(bd.ia).filter(function (k) { return bd.ia[k].tipo === "pregunta" && normPregunta(bd.ia[k].texto) === n; })[0];
    if (ya) { bd.ia[ya].veces = (bd.ia[ya].veces || 1) + 1; bd.ia[ya].fecha = new Date().toISOString(); }
    else bd.ia["Q" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36)] = { tipo: "pregunta", texto: String(texto).trim().slice(0, 500), fecha: new Date().toISOString(), veces: 1 };
    guardarBD(bd);
  }
  function iaAprendido() {
    var bd = leerBD();
    return Object.keys(bd.ia).map(function (k) { var x = bd.ia[k]; x.id = k; return x; }).filter(function (x) { return x.tipo === "aprendida"; });
  }
  function iaPendientes() {
    var bd = leerBD();
    return Object.keys(bd.ia).map(function (k) { var x = bd.ia[k]; x.id = k; return x; }).filter(function (x) { return x.tipo === "pregunta"; })
      .sort(function (a, b) { return (b.veces || 1) - (a.veces || 1) || String(b.fecha).localeCompare(String(a.fecha)); });
  }
  // El equipo enseña: responde una pregunta pendiente (o agrega una nueva) y la IA la usa desde ese momento
  function iaEnsenar(d) {
    var pregunta = String(d.pregunta || "").trim(), respuesta = String(d.respuesta || "").trim();
    if (!pregunta || !respuesta) throw new Error("Escribe la pregunta y la respuesta.");
    var bd = leerBD();
    if (d.id && bd.ia[d.id]) delete bd.ia[d.id];
    bd.ia["A" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36)] =
      { tipo: "aprendida", pregunta: pregunta.slice(0, 500), respuesta: respuesta.slice(0, 2000), autor: String(d.autor || "Equipo").slice(0, 60), fecha: new Date().toISOString() };
    guardarBD(bd);
  }
  function iaBorrar(id) { var bd = leerBD(); if (bd.ia[id]) { delete bd.ia[id]; guardarBD(bd); } }

  // Cuenta del usuario con la sesión abierta, para el chat de soporte (el negocio en uso o el cliente)
  // (auditoría, punto 45) Cada chat queda a nombre de la persona que lo inicia, con su rol y su negocio
  // («María Soto · Cajera de Almacén X»). El trabajador tiene su propia cuenta de soporte («RNEG…~TR…»): ve solo sus chats;
  // el dueño ve los suyos y los de su equipo.
  var ROL_TRAB = { cajero: "Cajero/a", vendedor: "Vendedor/a", bodega: "Bodeguero/a", cobranza: "Cobranza", supervisor: "Encargado/a de ventas", administrador: "Administrador/a", personalizado: "Trabajador/a" };
  function cuentaSoporte() {
    var s = leerSesion();
    if (!s) return null;
    var t = s.tipo === "negocio" ? trabajadorSesion() : null;
    if (t) {
      var nt = cache.negocios[s.id], rolT = ROL_TRAB[t.perfil] || t.departamento || "Trabajador/a";
      return nt ? { id: nt.id + "~" + t.id, tipo: "trabajador", negocioId: nt.id, nombre: t.nombre || t.usuario || "Trabajador", rol: rolT, titulo: (t.nombre || "Trabajador") + " · " + rolT + " de " + nt.nombre } : null;
    }
    var cta = miCuenta();
    var nombre = cta ? [cta.nombre, cta.apellido].join(" ").trim() : s.id;
    if (s.tipo === "negocio") { var n = cache.negocios[s.id]; return n ? { id: n.id, tipo: "negocio", nombre: nombre, rol: "Administrador/a", titulo: nombre + " · Administrador/a de " + n.nombre, equipo: true } : null; }
    return { id: s.id, tipo: "cliente", nombre: nombre, rol: "Cliente", titulo: nombre + " · Cliente" };
  }
  function eliminarMensajeChat(id) {
    var bd = leerBD();
    if (!bd.chats[id]) return;
    delete bd.chats[id];
    guardarBD(bd);
  }
  // Mensajes del chat (de una cuenta o todos), del más antiguo al más nuevo, como una conversación
  function listarChat(cuenta) {
    var bd = leerBD();
    return Object.keys(bd.chats).map(function (k) { var m = bd.chats[k]; m.id = k; return m; })
      .filter(function (m) { return !cuenta || m.cuenta === cuenta; })
      .sort(function (a, b) { return String(a.fecha).localeCompare(String(b.fecha)); });
  }

  // (30-nov-2026, auditoría caso 5) Ya no hay claves legibles para la administración: se mantiene la función vacía
  // para que una página vieja guardada en caché no falle.
  function clavesCifradas() { return { negocios: {}, clientes: {} }; }

  // Listados para la página de administración (sin claves), del más reciente al más antiguo
  function porFecha(a, b) { return String(b.creadoEn).localeCompare(String(a.creadoEn)); }
  function listarNegocios() {
    var bd = leerBD();
    return Object.keys(bd.negocios).map(function (k) { return publico(bd.negocios[k]); }).sort(porFecha);
  }
  function listarClientes() {
    var bd = leerBD();
    return Object.keys(bd.clientes).map(function (k) { return publicoCliente(bd.clientes[k]); }).sort(porFecha);
  }

  // ===================== Registro de firmas =====================
  // Todas las firmas de los clientes: contrato de registro (fichas[RNEG].firmaContrato) y aumentos de cupo (aumentos[].firmaCliente)
  function listarFirmas() {
    var bd = leerBD(), l = [];
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      Object.keys(c.fichas || {}).forEach(function (nid) {
        var f = c.fichas[nid], n = bd.negocios[nid] || {};
        var base = { clienteId: c.id, cliente: [c.nombre, c.apellido].join(" ").trim(), rutCliente: c.rut, negocioId: nid, negocio: n.nombre || nid };
        if (!f.sinContrato) l.push(Object.assign({ documento: "Contrato de registro", folio: "CT-" + c.id + "-" + nid, cupo: baseContrato(f), firma: f.firmaContrato || null, fechaDoc: f.creadoEn || c.creadoEn }, base));
        (f.aumentos || []).forEach(function (a) {
          if (a.firmaCliente) l.push(Object.assign({ documento: "Aumento de cupo +" + pesosTxt0(a.monto), folio: "AU-" + c.id + "-" + String(a.id).toUpperCase().replace(/[^0-9A-Z]/g, "").slice(-8),
            cupo: a.cupoNuevo, firma: a.firmaCliente, fechaDoc: a.solicitadoEn, estado: a.estado }, base));
        });
      });
    });
    return l.sort(function (a, b) { return String((b.firma && b.firma.fecha) || b.fechaDoc).localeCompare(String((a.firma && a.firma.fecha) || a.fechaDoc)); });
  }
  // Documentos firmados por un cliente (contratos de registro y autorizaciones de aumento), del más nuevo al más antiguo.
  // Cada uno trae lo necesario para generar su PDF (js/contrato.js).
  function documentosDeCliente(clienteId) {
    var bd = leerBD(), c = bd.clientes[clienteId], l = [];
    if (!c) return l;
    var cli = { id: c.id, nombre: [c.nombre, c.apellido].join(" ").trim(), rut: c.rut, correo: c.correo || "", telefono: c.telefono || "", nacimiento: c.nacimiento || "" };
    Object.keys(c.fichas || {}).forEach(function (nid) {
      var f = c.fichas[nid], n = bd.negocios[nid] || {};
      var neg = { id: nid, nombre: n.nombre || nid, rut: n.rutNegocio || "", direccion: n.direccion || "", comuna: n.comuna || "", admin: n.dueno ? n.dueno.nombre : "", foto: n.foto || "" };
      var fc = f.firmaContrato || null;
      if (!f.sinContrato) l.push({ tipo: "contrato", folio: "CT-" + c.id + "-" + nid, titulo: "Contrato de registro de cliente y compras con pago diferido", negocio: neg, cliente: cli,
        monto: baseContrato(f), credito: f.credito || (baseContrato(f) > 0 ? "si" : "no"), fecha: (fc && fc.modo !== "anterior" && fc.fecha) || f.creadoEn || c.creadoEn,
        firma: fc, contrato: f.contrato ? copia(f.contrato) : null, reconstruido: !f.contrato, eliminado: !!f.eliminadoEn });
      (f.aumentos || []).forEach(function (a) {
        if (!a.firmaCliente) return;
        l.push({ tipo: "aumento", folio: "AU-" + c.id + "-" + String(a.id).toUpperCase().replace(/[^0-9A-Z]/g, "").slice(-8), titulo: "Autorización de aumento de cupo +" + pesosTxt0(a.monto),
          negocio: neg, cliente: cli, monto: a.monto, fecha: a.firmaCliente.fecha, firma: a.firmaCliente, firmaNegocio: a.firmaNegocio || null, aumento: copia(a), estado: a.estado, contrato: null });
      });
      // Consentimientos firmados de las compras fiadas (en la caja, en Registrar ventas o desde la cuenta del cliente)
      ((f.movs && f.movs.compras) || []).forEach(function (v) {
        if (!v || !v.firma) return;
        l.push({ tipo: "fiado", folio: "CF-" + c.id + "-" + String(v.id).toUpperCase().replace(/[^0-9A-Z]/g, ""), titulo: "Compra con pago diferido " + v.id + " · " + pesosTxt0(v.credito || v.total),
          negocio: neg, cliente: cli, monto: v.credito || v.total, fecha: v.firma.fecha || v.fecha, firma: copia(v.firma), compra: copia(v), contrato: null, eliminado: !!f.eliminadoEn });
      });
    });
    return l.sort(function (x, y) { return String(y.fecha).localeCompare(String(x.fecha)); });
  }
  // Clientes registrados antes de guardar las firmas: se deja constancia de la firma del contrato con lo que sí se conoce
  // (fecha del registro y RUT del cliente). No se inventa una imagen: esa firma no se guardó en su momento.
  function registrarFirmasAntiguas() {
    var bd = leerBD(), n = 0, ahora = new Date().toISOString();
    Object.keys(bd.clientes).forEach(function (k) {
      var c = bd.clientes[k];
      Object.keys(c.fichas || {}).forEach(function (nid) {
        var f = c.fichas[nid];
        if (f.firmaContrato || f.sinContrato) return;   // los clientes sin contrato no tienen firma que registrar
        f.firmaContrato = { modo: "anterior", rut: c.rut || "", imagen: null, fecha: f.creadoEn || c.creadoEn || ahora, fechaTexto: f.fecha || "", registradoEn: ahora,
          nota: "Contrato firmado antes de que Logabilim guardara las firmas (en ese momento se firmaba con el RUT o en pantalla). Se registra la fecha y el RUT del cliente; la imagen no se guardó." };
        n++;
      });
    });
    if (n) guardarBD(bd);
    return n;
  }

  // (auditoría caso 2) Con la base lista, se revisa que la sesión abierta tenga su credencial de ingreso
  listo.then(function () { setTimeout(revisarCredencial, 0); });

  window.CREDI_DB = {
    listo: listo,
    modo: function () { return modo; },
    estadoSync: estadoSync,
    listarNegocios: listarNegocios,
    listarClientes: listarClientes,
    clavesCifradas: clavesCifradas,
    eliminarNegocio: eliminarNegocio,
    eliminarCliente: eliminarCliente,
    agregarMensajeChat: agregarMensajeChat,
    eliminarMensajeChat: eliminarMensajeChat,
    listarChat: listarChat,
    emergenciasActivas: emergenciasActivas,
    listarConversaciones: listarConversaciones,
    mensajesDe: mensajesDe,
    abrirConversacion: abrirConversacion,
    enviarMensaje: enviarMensaje,
    cerrarConversacion: cerrarConversacion,
    marcarLeida: marcarLeida,
    atenderEmergencia: atenderEmergencia,
    tomarConversacion: tomarConversacion,
    marcarEscribiendo: marcarEscribiendo,
    escribiendo: escribiendo,
    avisosSoporte: avisosSoporte,
    cuentaSoporte: cuentaSoporte,
    iaRegistrarPregunta: iaRegistrarPregunta,
    iaAprendido: iaAprendido,
    iaPendientes: iaPendientes,
    iaEnsenar: iaEnsenar,
    iaBorrar: iaBorrar,
    nuevoIdNegocio: nuevoIdNegocio,
    esIdNegocio: esIdNegocio,
    problemaClave: problemaClave,
    registrarNegocio: trasCargar(registrarNegocio),
    cuentaDeRut: function (rut, tipo) { return cuentaDeRut(rut, null, tipo); },
    iniciarSesion: trasCargar(iniciarSesion),
    verificarClaveNegocio: verificarClaveNegocio,
    negociosDeSesion: negociosDeSesion,
    cambiarNegocio: cambiarNegocio,
    agregarNegocioDeDueno: agregarNegocioDeDueno,
    miCuenta: miCuenta,
    actualizarMiCuenta: actualizarMiCuenta,
    guardarAjustesCuenta: guardarAjustesCuenta,
    cambiarMiClave: cambiarMiClave,
    estadoMiCuenta: estadoMiCuenta,
    actualizarNegocio: actualizarNegocio,
    edicionNegocio: function (n) { return n ? { proxima: proximaEdicion(n.modificadoEn, n.ediciones), restantes: edicionesRestantes(n.modificadoEn, n.ediciones) } : { proxima: null, restantes: MAX_EDICIONES_MES }; },
    guardarCondiciones: guardarCondiciones,
    estadoNegocio: estadoNegocio,
    clientesDeNegocioCuenta: clientesDeNegocioCuenta,
    verificarClaveSesion: verificarClaveSesion,
    abrirSesion: abrirSesion,
    cerrarSesion: cerrarSesion,
    sesionActual: sesionActual,
    rolSesion: rolSesion,
    haySesion: haySesion,
    renovarSesion: renovarSesion,
    sesionesDeMiCuenta: sesionesDeMiCuenta,
    cerrarSesionRemota: cerrarSesionRemota,
    sesionCerradaRemota: sesionCerradaRemota,
    nuevoIdCliente: nuevoIdCliente,
    clientePorRut: clientePorRut,
    guardarClienteDeNegocio: guardarClienteDeNegocio,
    actualizarClienteDeNegocio: actualizarClienteDeNegocio,
    quitarClienteDeNegocio: quitarClienteDeNegocio,
    eliminarClienteDeNegocio: eliminarClienteDeNegocio,
    clientesDeNegocio: clientesDeNegocio,
    nombreNegocio: nombreNegocio,
    esClienteRegistrado: esClienteRegistrado,
    inventarioDe: inventarioDe,
    guardarInventario: guardarInventario,
    guardarMovimientos: guardarMovimientos,
    vencimientos: vencimientos,
    TIPOS_PAGO: TIPOS_PAGO,
    textoDiaPago: textoDiaPago,
    diasDePago: diasDePago,
    fechasCuotas: fechasCuotas,
    guardarDiaPago: guardarDiaPago,
    recordarCobro: recordarCobro,
    textoAcuerdo: textoAcuerdo,
    planAcuerdo: planAcuerdo,
    acuerdoActivo: acuerdoActivo,
    acuerdoAbierto: acuerdoAbierto,
    proponerAcuerdo: proponerAcuerdo,
    responderAcuerdo: responderAcuerdo,
    PUNTOS_REGLA: PUNTOS_REGLA,
    NIVELES_PUNTOS: NIVELES_PUNTOS,
    puntosDe: puntosDe,
    activarPuntos: activarPuntos,
    guardarCatalogoPuntos: guardarCatalogoPuntos,
    aceptarPuntos: aceptarPuntos,
    canjearPuntos: canjearPuntos,
    cancelarCanje: cancelarCanje,
    cupoGanadoDe: cupoGanadoDe, configurarCupoGanado: configurarCupoGanado, aplicarCupoGanado: aplicarCupoGanado, reglaCupoGanado: function (id) { return reglaCupoGanado(cache.negocios[id]); },
    familiaDe: familiaDe, crearLinkFamilia: crearLinkFamilia, desactivarLinkFamilia: desactivarLinkFamilia, libretaPorToken: libretaPorToken, avisarPagoFamiliar: avisarPagoFamiliar,
    resolverPagoFamiliar: resolverPagoFamiliar, guardarReglasFamilia: guardarReglasFamilia, guardarTransferencia: guardarTransferencia, CATEGORIAS_FAMILIA: CATEGORIAS_FAMILIA,
    guardarCanasta: guardarCanasta, accionCanasta: accionCanasta, anotarCanasta: anotarCanasta, entregarCanasta: entregarCanasta,
    marcarCanastaDisuelta: marcarCanastaDisuelta, avisarNegocio: avisarNegocio,
    TIPOS_COLECTIVA: TIPOS_COLECTIVA, colectivasDe: colectivasDe, colectivasDeCliente: colectivasDeCliente, guardarColectiva: guardarColectiva, movColectiva: movColectiva, cerrarColectiva: cerrarColectiva,
    fidelizacionDe: fidelizacionDe, transferenciaDe: function (id) { var n = cache.negocios[id]; return n && n.transferencia ? copia(n.transferencia) : null; },
    campanasRed: campanasRed, adheridos: function () { return copia(adheridos()); }, redDe: redDe, adherirRed: adherirRed, guardarCatalogoRed: guardarCatalogoRed, canjearEnRed: canjearEnRed, usosSemanaRed: usosSemanaRed,
    compensacionRed: compensacionRed, compartirReputacion: compartirReputacion, reputacionRed: reputacionRed, miReputacion: miReputacion,
    trabajadorSesion: trabajadorSesion, guardarTrabajador: guardarTrabajador, verificarClaveTrabajador: verificarClaveTrabajador, cambiarClaveTrabajador: cambiarClaveTrabajador,
    registrarGarantia: registrarGarantia, activarGarantia: activarGarantia, cerrarGarantia: cerrarGarantia,
    garantiasDe: function (id) { return copia(((cache.negocios[id] || {}).redGarantias) || []); }, pulsoPrecios: pulsoPrecios, prediccionDemanda: prediccionDemanda, buscarStockRed: buscarStockRed, pedirPrestamo: pedirPrestamo,
    prestamosEnviados: function (id) { return copia(((cache.negocios[id] || {}).redPrestamos) || []).reverse(); }, prestamosRecibidos: prestamosRecibidos, responderPrestamo: responderPrestamo,
    crearConjunta: crearConjunta, conjuntasRed: conjuntasRed, sumarseConjunta: sumarseConjunta, cerrarConjunta: cerrarConjunta, publicarOferta: publicarOferta, quitarOferta: quitarOferta,
    ofertasDe: function (id) { return copia(ofertasVigentes(cache.negocios[id] || {})); }, donarPuntos: donarPuntos, movFondo: movFondo, fondoDe: fondoDe, calificar: calificar, estrellasDe: estrellasDe, mapaRed: mapaRed, RED_GARANTIA: RED_GARANTIA,
    nucleo: NUCLEO, fusionar: function (base, mio, suyo) { return fusionar3(base, mio, suyo); },
    confianzaDe: confianzaDe, scoreRedDe: scoreRedDe,
    canjePorCodigo: canjePorCodigo, devolverPrestamo: devolverPrestamo, vencerConjuntas: vencerConjuntas, revertirCanje: revertirCanje, saldoFavorDe: saldoFavorDe, moverSaldoFavor: moverSaldoFavor, ajustarAcuerdo: ajustarAcuerdo,
    marcarVistaNegocio: marcarVistaNegocio, solicitarCorreccion: solicitarCorreccion, responderCorreccion: responderCorreccion, datosEditablesPorNegocio: datosEditablesPorNegocio,
    clienteExistentePorRut: function (rut) { var c = buscarPorRut(cache, rut); return c ? { id: c.id, nombre: c.nombre, apellido: c.apellido, correo: c.correo ? ocultarCorreo(c.correo) : "", telefono: c.telefono ? ocultarTel(c.telefono) : "", nacimiento: c.nacimiento ? "registrado" : "" } : null; }, cerrarNegocio: cerrarNegocio, nombreNegocioHist: nombreNegocioHist, pendientesCliente: function (clienteId, negocioId) { var bd = leerBD(), c = bd.clientes[clienteId]; return c ? pendientesCliente(bd, c, negocioId) : []; }, reservarFolio: reservarFolio, stockApartado: stockApartado, cupoDeFicha: function (negocioId, clienteId) { var c = cache.clientes[clienteId], f = c && c.fichas[negocioId]; return f ? cupoDeFicha(f, cache.negocios[negocioId]) : 0; },
    reintentarNube: reintentarPendientes,
    deudaDe: function (negocioId, clienteId) { var c = cache.clientes[clienteId], f = c && c.fichas[negocioId]; return f ? deudaDeFicha(f).deuda : 0; },
    usarCanje: usarCanje,
    proximaCuota: proximaCuota,
    estadoCuotas: estadoCuotas,
    resumenCuotas: resumenCuotas,
    avisarCliente: avisarCliente,
    marcarConexion: marcarConexion,
    estable: estable,
    version: version,
    estadoConexion: estadoConexion,
    avisosDeCliente: avisosDeCliente,
    marcarAvisosClienteLeidos: marcarAvisosClienteLeidos,
    marcarAvisoLeido: marcarAvisoLeido,
    cambiarFoto: cambiarFoto,
    PERMISOS_ROL: PERMISOS_ROL,
    listarFirmas: listarFirmas,
    documentosDeCliente: documentosDeCliente,
    nuevaVentaActiva: nuevaVentaActiva,
    huellasDe: huellasDe,
    huellasDueno: huellasDueno,
    tarjetaDe: tarjetaDe,
    emitirTarjeta: emitirTarjeta,
    bloquearTarjeta: bloquearTarjeta,
    reactivarTarjeta: reactivarTarjeta,
    solicitarImpresionTarjeta: solicitarImpresionTarjeta,
    atenderSolicitudTarjeta: atenderSolicitudTarjeta,
    clientePorTarjeta: clientePorTarjeta,
    registrarHuellaDueno: registrarHuellaDueno,
    quitarHuellaDueno: quitarHuellaDueno,
    huellasTrabajador: huellasTrabajador, registrarHuellaTrabajador: registrarHuellaTrabajador, quitarHuellaTrabajador: quitarHuellaTrabajador,
    pedirHuellaApp: pedirHuellaApp, verificarFirmaHuella: verificarFirmaHuella,
    huellaIngreso: huellaIngreso, iniciarSesionHuella: iniciarSesionHuella, appAlVolver: appAlVolver, appVerificada: appVerificada, appEnPausa: appEnPausa, appDeVuelta: appDeVuelta, desbloquearApp: desbloquearApp, activarHuellaApp: activarHuellaApp, cambiarHuellaApp: cambiarHuellaApp, quitarHuellaApp: quitarHuellaApp,
    autorizarConHuellaApp: autorizarConHuellaApp, huellaDeEsteEquipo: huellaDeEsteEquipo, huellaPara: huellaPara, usoDeHuella: usoDeHuella,
    terminarConfigApp: terminarConfigApp, tienePinApp: tienePinApp, crearPinApp: crearPinApp, comprobarPinApp: comprobarPinApp, olvidarPinApp: olvidarPinApp, reiniciarPinApp: reiniciarPinApp, datosIngresoApp: datosIngresoApp, huellaAppLista: huellaAppLista,
    guardarDireccionNegocio: guardarDireccionNegocio, ponerMantener: ponerMantener, preferenciaMantener: preferenciaMantener, salirDelPerfil: salirDelPerfil,
    registrarHuella: registrarHuella,
    quitarHuella: quitarHuella,
    pedirHuella: pedirHuella,
    ventaActiva: ventaActiva,
    ventasActivasDe: ventasActivasDe,
    ventasActivasDeCliente: ventasActivasDeCliente,
    ventasActivasDeSesion: ventasActivasDeSesion,
    actualizarVentaActiva: actualizarVentaActiva,
    vincularVentaActiva: vincularVentaActiva,
    borrarVentaActiva: borrarVentaActiva,
    registrarFirmasAntiguas: registrarFirmasAntiguas,
    listarEquipo: listarEquipo,
    guardarMiembro: guardarMiembro,
    borrarMiembro: borrarMiembro,
    verificarMiembro: verificarMiembro,
    turnoMiembro: turnoMiembro,
    asignarConversacion: asignarConversacion,
    valorarConversacion: valorarConversacion,
    detalleSesiones: detalleSesiones,
    listarBlog: listarBlog,
    guardarPost: guardarPost,
    borrarPost: borrarPost,
    solicitarAumento: solicitarAumento,
    iniciarTurno: iniciarTurno,
    mostradorDe: mostradorDe,
    guardarMostrador: guardarMostrador,
    terminarTurno: terminarTurno,
    cajeroDelTurno: cajeroDelTurno,
    abrirTurnoTrabajo: abrirTurnoTrabajo,
    activosDelTurno: activosDelTurno,
    reservarIdTrabajador: function () { return nuevoIdTrabajador(leerBD()); },
    quitarCajero: quitarCajero,
    guardarFichaCajero: guardarFichaCajero,
    catalogoNegocio: catalogoNegocio,
    tiendaPublica: tiendaPublica,
    huecosAgenda: huecosAgenda,
    reservasDeNegocio: reservasDeNegocio,
    reservasDeCliente: reservasDeCliente,
    crearReserva: crearReserva,
    cambiarEstadoReserva: cambiarEstadoReserva,
    crearPromesaPago: crearPromesaPago,
    promesasDe: promesasDe,
    resumenSucursales: resumenSucursales,
    googleDisponible: googleDisponible,
    iniciarSesionGoogle: iniciarSesionGoogle,
    vincularGoogle: vincularGoogle,
    vincularGooglePendiente: vincularGooglePendiente,
    googlePendiente: googlePendiente,
    desvincularGoogle: desvincularGoogle,
    googleDeMiCuenta: googleDeMiCuenta,
    vencerPedidosAtrasados: vencerPedidosAtrasados,
    horarioRetiroDia: function (negocioId, dia) { var n = leerBD().negocios[negocioId]; return n ? horarioRetiroDia(n, dia) : null; },
    estadoTienda: function (negocioId) { var n = cache.negocios[negocioId]; return n ? estadoTienda(n) : null; },
    horarioTienda: function (negocioId) { var n = cache.negocios[negocioId]; return n ? copia(horarioTienda(n)) : null; },
    pedidosDeNegocio: pedidosDeNegocio,
    pedidosDeCliente: pedidosDeCliente,
    crearPedido: crearPedido,
    cambiarEstadoPedido: cambiarEstadoPedido,
    recolectarItemPedido: recolectarItemPedido,
    editarItemsPedido: editarItemsPedido,
    mensajePedido: mensajePedido,
    marcarNoDisponible: marcarNoDisponible,
    responderNoDisponible: responderNoDisponible,
    guardarDatoNegocio: guardarDatoNegocio,
    cambiarEstadoTrabajador: cambiarEstadoTrabajador,
    pedidosConProducto: pedidosConProducto,
    limpiarProductoDadoDeBaja: limpiarProductoDadoDeBaja,
    limpiarPuestos: limpiarPuestos,
    cambiarMonedaNegocio: cambiarMonedaNegocio, decimalesMoneda: decimalesMoneda,
    cuentasParaRecuperar: cuentasParaRecuperar,
    crearRecuperacion: crearRecuperacion,
    verificarRecuperacion: verificarRecuperacion,
    restablecerClave: restablecerClave,
    urlFuncion: urlFuncion,
    enviarCupon: enviarCupon,
    subirArchivo: subirArchivo,
    leerArchivo: leerArchivo,
    borrarArchivo: borrarArchivo,
    firmarAumento: firmarAumento,
    rechazarAumento: rechazarAumento,
    aumentosDe: aumentosDe,
    AUMENTO_MAX: AUMENTO_MAX,
    marcarAvisoSoporte: marcarAvisoSoporte,
    pesos: pesosTxt,
    avisosDeNegocio: avisosDeNegocio,
    marcarAvisosLeidos: marcarAvisosLeidos,
    datosParaRegistro: datosParaRegistro,
    registrarCliente: trasCargar(registrarCliente),
    iniciarSesionCliente: trasCargar(iniciarSesionCliente),
    abrirSesionCliente: abrirSesionCliente,
    cerrarSesionCliente: cerrarSesionCliente,
    sesionCliente: sesionCliente,
    rutValido: rutValido,
    problemaRut: problemaRut,
    registrarEmitido: registrarEmitido,
    leerEmitido: leerEmitido,
    verificarDocumento: verificarDocumento,
    solicitarSuscripcion: solicitarSuscripcion,
    guardarFirmaVenta: guardarFirmaVenta,
    leerFirmaVenta: leerFirmaVenta,
    firmasDeCompras: firmasDeCompras,
    firmarCompraPendiente: firmarCompraPendiente,
    configurarNegocio: configurarNegocio,
    TIPOS_SOCIEDAD: TIPOS_SOCIEDAD,
    asignarCupoSinContrato: asignarCupoSinContrato,
    formatearRut: formatearRut
  };
})();
