// ===== Prueba automática del servidor: recuperación de clave (recuperar.js) y credencial de ingreso (sesion.js) =====
// Herramienta de taller: NO se publica. Se corre con:   node pruebas/recuperar.prueba.js
// Usa una nube de mentira en memoria (imita la API REST de Firestore): no toca Firebase ni envía correos.
// (30-nov-2026, auditoría casos 1, 2, 4 y 7)
"use strict";
const crypto = require("crypto");

// ---------- Nube de mentira ----------
const docs = {};   // "col/id" → objeto plano
// Cuenta de servicio de prueba (la nube de mentira acepta cualquier token)
const cuentaPrueba = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ client_email: "prueba@credibarrio.iam.gserviceaccount.com",
  private_key: cuentaPrueba.privateKey.export({ type: "pkcs8", format: "pem" }) });
const N0 = require("../sitio-web/netlify/nube-servidor.js");
function campos(f) { return N0.dec({ mapValue: { fields: f || {} } }); }
function ponerRuta(o, ruta, v) { const p = ruta.split("."); let x = o; p.slice(0, -1).forEach((k) => { x[k] = x[k] || {}; x = x[k]; }); x[p[p.length - 1]] = v; }
function leerRuta(o, ruta) { return ruta.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o); }
global.fetch = async (url, op) => {
  op = op || {};
  const u = new URL(url), ruta = decodeURIComponent(u.pathname.split("/documents")[1] || "");
  const r = (status, cuerpo) => ({ ok: status < 300, status, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });
  if (u.host === "api.emailjs.com") { fetch.correos.push(JSON.parse(op.body)); return r(200, {}); }
  if (u.host === "oauth2.googleapis.com") return r(200, { access_token: "token-de-prueba", expires_in: 3600 });
  if (u.host === "identitytoolkit.googleapis.com") { const t = JSON.parse(op.body).idToken; return t === "google-valido" ? r(200, { users: [{ localId: "g-uid-1" }] }) : r(400, {}); }
  if (ruta === ":runQuery") {
    const q = JSON.parse(op.body).structuredQuery, col = q.from[0].collectionId, ff = q.where.fieldFilter, v = N0.dec(ff.value);
    return r(200, Object.keys(docs).filter((k) => k.startsWith(col + "/") && leerRuta(docs[k], ff.field.fieldPath) === v)
      .map((k) => ({ document: { name: "x/" + k, fields: N0.enc(docs[k]).mapValue.fields } })));
  }
  const clave = ruta.slice(1);
  if (!op.method || op.method === "GET") return docs[clave] ? r(200, { fields: N0.enc(docs[clave]).mapValue.fields }) : r(404, {});
  if (op.method === "PATCH") {
    const nuevo = campos(JSON.parse(op.body).fields);
    if (u.searchParams.get("currentDocument.exists") === "false") { if (docs[clave]) return r(409, {}); docs[clave] = nuevo; return r(200, {}); }
    const mascara = u.searchParams.getAll("updateMask.fieldPaths");
    if (!mascara.length) docs[clave] = nuevo;
    else { docs[clave] = docs[clave] || {}; mascara.forEach((m) => ponerRuta(docs[clave], m, leerRuta(nuevo, m))); }
    return r(200, {});
  }
  return r(400, {});
};
fetch.correos = [];

// ---------- Datos de partida ----------
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.LLAVE_ADMIN_PUBLICA = publicKey.export({ type: "spki", format: "der" }).toString("base64");
process.env.RECUPERAR_SECRETO = "secreto-de-prueba";
Object.assign(process.env, { EMAILJS_PRIVATE: "x", EMAILJS_SERVICE: "x", EMAILJS_TEMPLATE: "x", EMAILJS_PUBLIC: "x", SITIO_URL: "https://credibarriochile.netlify.app" });
const antigua = (clave) => { const sal = "s1"; return { sal, huella: crypto.createHash("sha256").update(sal + ":" + clave).digest("hex") }; };
docs["negocios/1111111"] = { id: "1111111", nombre: "Almacén Uno", estado: "activo", clave: N0.nuevaClave("ClaveNegocio1"), dueno: { rut: "11.111.111-1", correo: "uno@ejemplo.cl" },
  cuentasEquipo: [{ id: "TR000001", estado: "activa", clave: N0.nuevaClave("ClaveCajero1") }] };
docs["negocios/2222222"] = { id: "2222222", nombre: "Almacén Dos (mismo dueño)", estado: "activo", clave: docs["negocios/1111111"].clave, dueno: { rut: "11.111.111-1" } };
docs["negocios/3333333"] = { id: "3333333", nombre: "Otro negocio", estado: "activo", clave: antigua("ClaveOtro123"), dueno: { rut: "22.222.222-2" } };
docs["clientes/C100001"] = { id: "C100001", nombre: "Ana", apellido: "Rojas", correo: "ana@ejemplo.cl", negocios: ["1111111"], cuenta: { clave: antigua("ClaveAna123") } };
docs["negocios/1111111"].dueno.google = { uid: "g-uid-1" };
docs["equipo/M1"] = { nombre: "Asistente", correo: "asistente@credibarrio.cl", activo: true, permisos: { clientes: true, negocios: false }, clave: N0.nuevaClave("ClaveEquipo1") };

const F = require("../sitio-web/netlify/functions/recuperar.js");
let ip = 0;
const llamar = async (cuerpo, origen) => {
  const r = await F.handler({ httpMethod: "POST", headers: { origin: origen || "https://credibarriochile.netlify.app", "x-nf-client-connection-ip": "10.0.0." + (++ip % 250) }, body: JSON.stringify(cuerpo) });
  return { estado: r.statusCode, j: r.body ? JSON.parse(r.body) : null };
};
let ok = 0, mal = 0;
function revisar(nombre, cond, detalle) { if (cond) { ok++; console.log("  ✓ " + nombre); } else { mal++; console.log("  ✗ " + nombre + (detalle ? "\n      " + JSON.stringify(detalle) : "")); } }

(async () => {
  console.log("\n1. Crear códigos solo con autorización");
  let r = await llamar({ accion: "crear", tipo: "cliente", id: "C100001" });
  revisar("sin autorización se rechaza", r.estado === 403, r);
  r = await llamar({ accion: "crear", tipo: "cliente", id: "C100001", autoriza: { negocioId: "1111111", clave: "mala" } });
  revisar("con la clave equivocada del negocio se rechaza", r.estado === 403, r);
  r = await llamar({ accion: "crear", tipo: "cliente", id: "C100001", autoriza: { negocioId: "3333333", clave: "ClaveOtro123" } });
  revisar("un negocio no puede pedir código para un cliente de otro negocio", r.estado === 403, r);
  r = await llamar({ accion: "crear", tipo: "negocio", id: "3333333", autoriza: { negocioId: "1111111", clave: "ClaveNegocio1" } });
  revisar("un negocio no puede pedir código para otro negocio", r.estado === 403, r);
  const porNegocio = await llamar({ accion: "crear", tipo: "cliente", id: "C100001", autoriza: { negocioId: "1111111", clave: "ClaveNegocio1" } });
  revisar("el negocio genera el código de su cliente", porNegocio.estado === 200 && /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(porNegocio.j.codigo), porNegocio);
  r = await llamar({ accion: "crear", tipo: "cliente", id: "C100001", autoriza: { negocioId: "1111111", trabajadorId: "TR000001", clave: "ClaveCajero1" } });
  revisar("su trabajador también (con su propia clave)", r.estado === 200, r);
  r = await llamar({ accion: "crear", tipo: "negocio", id: "3333333", autoriza: { correo: "asistente@credibarrio.cl", clave: "ClaveEquipo1" } });
  revisar("Soporte sin permiso sobre negocios se rechaza", r.estado === 403, r);
  r = await llamar({ accion: "crear", tipo: "cliente", id: "C100001", autoriza: { correo: "asistente@credibarrio.cl", clave: "ClaveEquipo1" } });
  revisar("Soporte con permiso sobre clientes genera el código", r.estado === 200, r);
  const ts = Date.now(), firma = crypto.sign("sha256", Buffer.from(["crear", "negocio", "3333333", ts].join("|")), privateKey).toString("base64");
  r = await llamar({ accion: "crear", tipo: "negocio", id: "1111111", autoriza: { firma, ts } });
  revisar("una firma del administrador para otra cuenta no sirve", r.estado === 403, r);
  const porAdmin = await llamar({ accion: "crear", tipo: "negocio", id: "3333333", autoriza: { firma, ts } });
  revisar("el administrador firma y genera el código", porAdmin.estado === 200, porAdmin);

  console.log("\n2. Lo que queda en la nube");
  const recs = Object.keys(docs).filter((k) => k.startsWith("recuperaciones/"));
  const idCod = N0.huellaCodigo(porNegocio.j.codigo);
  revisar("se guarda la huella HMAC, no el código", recs.indexOf("recuperaciones/" + idCod) >= 0 && !recs.some((k) => k.indexOf(porNegocio.j.codigo.replace("-", "")) >= 0));
  const sinSecreto = crypto.createHash("sha256").update("credibarrio-recuperar:" + porNegocio.j.codigo.replace("-", "")).digest("hex");
  revisar("la huella antigua (sin secreto) ya no encuentra el código", !docs["recuperaciones/" + sinSecreto]);

  console.log("\n3. Verificar y restablecer");
  r = await llamar({ accion: "verificar", codigo: "ZZZZ-ZZZZ" });
  revisar("un código inventado no sirve", r.estado === 404, r);
  r = await llamar({ accion: "verificar", codigo: porNegocio.j.codigo.toLowerCase() });
  revisar("el código real se verifica (sin importar mayúsculas)", r.estado === 200 && r.j.cuentaId === "C100001" && r.j.nombre === "Ana Rojas", r);
  r = await llamar({ accion: "restablecer", codigo: porNegocio.j.codigo, clave: "corta" });
  revisar("una clave que no es de 7 números se rechaza", r.estado === 400, r);
  r = await llamar({ accion: "restablecer", codigo: porNegocio.j.codigo, clave: "1444827" });
  revisar("una clave con 3 números iguales seguidos (444) se rechaza", r.estado === 400, r);
  r = await llamar({ accion: "restablecer", codigo: porNegocio.j.codigo, clave: "9573459" });
  revisar("una clave con 3 números en escalera (345) se rechaza", r.estado === 400, r);
  r = await llamar({ accion: "restablecer", codigo: porNegocio.j.codigo, clave: "4827153" });
  revisar("la clave del cliente se cambia", r.estado === 200 && N0.claveCorrecta("4827153", docs["clientes/C100001"].cuenta.clave), r);
  revisar("…guardada con PBKDF2", docs["clientes/C100001"].cuenta.clave.alg === "pbkdf2");
  revisar("…sin tocar el resto de la cuenta", docs["clientes/C100001"].correo === "ana@ejemplo.cl" && docs["clientes/C100001"].nombre === "Ana");
  r = await llamar({ accion: "restablecer", codigo: porNegocio.j.codigo, clave: "5938264" });
  revisar("el código sirve una sola vez", r.estado === 410, r);
  r = await llamar({ accion: "restablecer", codigo: porAdmin.j.codigo, clave: "6049375" });
  revisar("la clave de un negocio con huella antigua se cambia", r.estado === 200 && N0.claveCorrecta("6049375", docs["negocios/3333333"].clave), r);
  const venc = await llamar({ accion: "crear", tipo: "negocio", id: "1111111", autoriza: { firma: crypto.sign("sha256", Buffer.from(["crear", "negocio", "1111111", ts].join("|")), privateKey).toString("base64"), ts } });
  r = await llamar({ accion: "restablecer", codigo: venc.j.codigo, clave: "7150486" });
  revisar("al restablecer un negocio cambian todos los negocios del mismo dueño", r.estado === 200 && N0.claveCorrecta("7150486", docs["negocios/1111111"].clave) && N0.claveCorrecta("7150486", docs["negocios/2222222"].clave), r);
  revisar("…y no los de otro dueño", N0.claveCorrecta("6049375", docs["negocios/3333333"].clave));
  docs["recuperaciones/" + N0.huellaCodigo("ABCD2345")] = { tipo: "cliente", cuentaId: "C100001", via: "codigo", creadaEn: new Date().toISOString(), expira: new Date(Date.now() - 1000).toISOString(), usada: false };
  r = await llamar({ accion: "verificar", codigo: "ABCD-2345" });
  revisar("un código vencido no sirve", r.estado === 410, r);

  console.log("\n4. Correo, orígenes y límites");
  r = await llamar({ accion: "enviar", tipo: "cliente", id: "C100001" });
  revisar("el código por correo llega solo al correo registrado y no vuelve al navegador", r.estado === 200 && fetch.correos.length === 1 && fetch.correos[0].template_params.to_email === "ana@ejemplo.cl" && !r.j.codigo, r);
  r = await llamar({ accion: "enviar", tipo: "cliente", id: "C999999" });
  revisar("una cuenta que no existe responde igual (no revela qué IDs existen)", r.estado === 200 && r.j.destino === "", r);
  r = await llamar({ accion: "verificar", codigo: "ABCD-2345" }, "https://sitio-malo.com");
  revisar("otro sitio no puede llamar a la función", r.estado === 403, r);
  const fijo = (cuerpo) => F.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": "9.9.9.9" }, body: JSON.stringify(cuerpo) });
  let ultimo;
  for (let i = 0; i < 21; i++) ultimo = await fijo({ accion: "verificar", codigo: "QQQQ-QQQ" + (i % 9 + 1) });
  revisar("probar códigos al azar se frena a los 20 intentos por dispositivo", ultimo.statusCode === 429, ultimo.body);

  console.log("\n5. Credencial de ingreso (sesion.js)");
  const S = require("../sitio-web/netlify/functions/sesion.js");
  const ses = async (cuerpo) => { const x = await S.handler({ httpMethod: "POST", headers: { origin: "https://credibarriochile.netlify.app", "x-nf-client-connection-ip": "10.1.0." + (++ip % 250) }, body: JSON.stringify(cuerpo) }); return { estado: x.statusCode, j: JSON.parse(x.body) }; };
  const leerToken = (tk) => { const [c, p, f] = tk.split("."); return { ok: crypto.verify("sha256", Buffer.from(c + "." + p), cuentaPrueba.publicKey, Buffer.from(f, "base64url")), p: JSON.parse(Buffer.from(p, "base64url").toString()) }; };
  r = await ses({ tipo: "negocio", id: "1111111", clave: "mala" });
  revisar("clave equivocada: sin credencial", r.estado === 403 && !r.j.token, r);
  r = await ses({ tipo: "negocio", id: "1111111", clave: "7150486" });
  let t = r.j.token && leerToken(r.j.token);
  revisar("el dueño recibe una credencial firmada por la cuenta de servicio", r.estado === 200 && t.ok && t.p.iss === "prueba@credibarrio.iam.gserviceaccount.com", r);
  revisar("…con su negocio y todos los de su RUT", !!t && t.p.claims.negocio === "1111111" && t.p.claims.rol === "dueno" && t.p.claims.negocios.indexOf("2222222") >= 0 && t.p.claims.negocios.indexOf("3333333") < 0, t && t.p);
  r = await ses({ tipo: "trabajador", negocioId: "1111111", id: "TR000001", clave: "ClaveCajero1" });
  t = r.j.token && leerToken(r.j.token);
  revisar("el trabajador recibe rol «trabajador» en su negocio", r.estado === 200 && t.p.claims.rol === "trabajador" && t.p.claims.negocio === "1111111", r);
  r = await ses({ tipo: "cliente", id: "C100001", clave: "4827153" });
  t = r.j.token && leerToken(r.j.token);
  revisar("el cliente recibe su credencial", r.estado === 200 && t.p.claims.cliente === "C100001" && !t.p.claims.negocio, r);
  r = await ses({ tipo: "google", rol: "negocio", idToken: "google-valido" });
  t = r.j.token && leerToken(r.j.token);
  revisar("Google vinculado entra como el dueño", r.estado === 200 && t.p.claims.negocio === "1111111", r);
  r = await ses({ tipo: "google", rol: "negocio", idToken: "inventado" });
  revisar("un token de Google falso se rechaza", r.estado === 403, r);
  const ts2 = Date.now();
  r = await ses({ tipo: "admin", firma: crypto.sign("sha256", Buffer.from(["sesion", "admin", ts2].join("|")), privateKey).toString("base64"), ts: ts2 });
  revisar("el administrador entra con su firma", r.estado === 200 && leerToken(r.j.token).p.claims.admin === true, r);
  r = await ses({ tipo: "admin", firma: crypto.sign("sha256", Buffer.from(["crear", "negocio", "3333333", ts2].join("|")), privateKey).toString("base64"), ts: ts2 });
  revisar("una firma hecha para otra cosa no sirve para entrar como administrador", r.estado === 403, r);
  r = await ses({ tipo: "equipo", correo: "asistente@credibarrio.cl", clave: "ClaveEquipo1" });
  t = r.j.token && leerToken(r.j.token);
  revisar("el miembro de Soporte recibe sus permisos", r.estado === 200 && t.p.claims.equipo === "M1" && t.p.claims.pc === true && t.p.claims.pn === false, r);

  console.log("\n" + (mal ? "✗ " + mal + " fallas, " : "✓ ") + ok + " comprobaciones correctas.");
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
