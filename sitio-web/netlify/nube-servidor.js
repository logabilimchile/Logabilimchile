// ===== Acceso a la nube desde las funciones de Netlify (lo usan recuperar.js y bienvenida.js) =====
// (30-nov-2026, auditoría casos 1, 4 y 7) Va fuera de netlify/functions para que Netlify no lo publique como función.
//
// Con la variable de entorno FIREBASE_SERVICE_ACCOUNT (el JSON de una cuenta de servicio de Firebase, tal cual o en
// base64) las funciones entran a Firestore con permiso de servidor: pueden leer y escribir colecciones cerradas al
// navegador (recuperaciones, correos). Sin ella, usan la apiKey pública como antes, y entonces las reglas de esas
// colecciones tienen que seguir abiertas.
// Cómo crearla: Firebase › Configuración del proyecto › Cuentas de servicio › «Generar nueva clave privada».
const crypto = require("crypto");

const env = (k, d) => process.env[k] || d || "";
const PROYECTO = () => env("FIREBASE_PROJECT_ID", "credibarrio");
const BASE = () => "https://firestore.googleapis.com/v1/projects/" + PROYECTO() + "/databases/(default)/documents";

let cuenta = undefined, token = null;
function cuentaServicio() {
  if (cuenta !== undefined) return cuenta;
  const crudo = env("FIREBASE_SERVICE_ACCOUNT").trim();
  try { cuenta = crudo ? JSON.parse(crudo.startsWith("{") ? crudo : Buffer.from(crudo, "base64").toString("utf8")) : null; }
  catch (e) { console.error("FIREBASE_SERVICE_ACCOUNT no es un JSON válido."); cuenta = null; }
  return cuenta;
}
const conServicio = () => !!cuentaServicio();

// Permiso de servidor: un JWT firmado con la llave de la cuenta de servicio se cambia por un token de Google (1 hora)
async function tokenServicio() {
  const sa = cuentaServicio();
  if (!sa) return null;
  if (token && token.vence > Date.now() + 60000) return token.valor;
  const ahora = Math.floor(Date.now() / 1000);
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const cuerpo = b64u({ alg: "RS256", typ: "JWT" }) + "." + b64u({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600 });
  const firma = crypto.createSign("RSA-SHA256").update(cuerpo).sign(sa.private_key, "base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + cuerpo + "." + firma });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error("No se pudo entrar a la nube con la cuenta de servicio.");
  token = { valor: j.access_token, vence: Date.now() + (j.expires_in || 3600) * 1000 };
  return token.valor;
}
// fetch a Firestore: con permiso de servidor si existe; si no, con la apiKey pública
async function nube(ruta, opciones) {
  const t = await tokenServicio();
  const o = Object.assign({}, opciones || {}), h = Object.assign({}, o.headers || {});
  let url = BASE() + ruta;
  if (t) h.Authorization = "Bearer " + t;
  else url += (url.indexOf("?") >= 0 ? "&" : "?") + "key=" + encodeURIComponent(env("FIREBASE_API_KEY"));
  o.headers = h;
  return fetch(url, o);
}

// Valores con tipo de Firestore ↔ valores normales
function dec(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("mapValue" in v) { const o = {}; const f = v.mapValue.fields || {}; for (const k in f) o[k] = dec(f[k]); return o; }
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  return null;
}
function enc(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
  if (typeof v === "object") { const fields = {}; for (const k in v) if (v[k] !== undefined) fields[k] = enc(v[k]); return { mapValue: { fields } }; }
  return { stringValue: String(v) };
}
async function leerDoc(col, id) {
  const r = await nube("/" + col + "/" + encodeURIComponent(id));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("No se pudo leer la base de datos (" + r.status + ").");
  const d = await r.json();
  return dec({ mapValue: { fields: d.fields || {} } });
}
// Escribe solo los campos indicados (rutas con punto, ej. "cuenta.clave"); «crear» exige que el documento no exista
async function escribirCampos(col, id, campos, crear) {
  const fields = {}, mascara = [];
  for (const ruta in campos) {
    mascara.push("updateMask.fieldPaths=" + ruta.split(".").map(encodeURIComponent).join("."));
    const partes = ruta.split("."); let f = fields;
    partes.forEach((p, i) => { if (i === partes.length - 1) f[p] = enc(campos[ruta]); else { f[p] = f[p] || { mapValue: { fields: {} } }; f = f[p].mapValue.fields; } });
  }
  const q = (crear ? ["currentDocument.exists=false"] : mascara).join("&");
  const r = await nube("/" + col + "/" + encodeURIComponent(id) + (q ? "?" + q : ""), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields }) });
  if (crear && (r.status === 409 || r.status === 400)) return false;
  if (!r.ok) throw new Error("No se pudo guardar en la base de datos (" + r.status + ").");
  return true;
}
async function consultar(col, campo, valor, limite) {
  const r = await nube(":runQuery", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: campo }, op: "EQUAL", value: enc(valor) } }, limit: limite || 50 } }) });
  if (!r.ok) return [];
  const l = await r.json();
  return l.filter((x) => x.document).map((x) => Object.assign({ _id: x.document.name.split("/").pop() }, dec({ mapValue: { fields: x.document.fields } })));
}

// ---------- Claves (misma regla que js/db.js) ----------
// Guardada: { sal, huella, alg: "pbkdf2", it } (PBKDF2-SHA256) o la antigua { sal, huella } (SHA-256 de «sal:clave»)
const PBKDF2_VUELTAS = 150000;
function huellaDe(clave, k) {
  if (!k || !k.sal) return "";
  return k.alg === "pbkdf2" ? crypto.pbkdf2Sync(String(clave), String(k.sal), k.it || PBKDF2_VUELTAS, 32, "sha256").toString("hex")
    : crypto.createHash("sha256").update(k.sal + ":" + clave).digest("hex");
}
function claveCorrecta(clave, k) {
  const h = huellaDe(clave, k);
  return !!h && h.length === String(k.huella || "").length && crypto.timingSafeEqual(Buffer.from(h), Buffer.from(String(k.huella)));
}
function nuevaClave(clave) {
  const sal = crypto.randomBytes(16).toString("hex");
  return { sal, huella: crypto.pbkdf2Sync(String(clave), sal, PBKDF2_VUELTAS, 32, "sha256").toString("hex"), alg: "pbkdf2", it: PBKDF2_VUELTAS };
}

// ---------- Huella de los códigos de recuperación (caso 7) ----------
// HMAC con un secreto del servidor: sin él, conocer la huella no sirve para deducir el código. El secreto es
// RECUPERAR_SECRETO o, si no existe, uno derivado de la llave de la cuenta de servicio (no hay que configurar nada más).
function secretoCodigos() {
  if (env("RECUPERAR_SECRETO")) return env("RECUPERAR_SECRETO");
  const sa = cuentaServicio();
  return sa ? crypto.createHash("sha256").update("credibarrio-recuperar:" + sa.private_key).digest("hex") : "";
}
const normCodigo = (c) => String(c || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
function huellaCodigo(c) {
  const s = secretoCodigos(), n = normCodigo(c);
  return s ? crypto.createHmac("sha256", s).update(n).digest("hex") : crypto.createHash("sha256").update("credibarrio-recuperar:" + n).digest("hex");
}

// ---------- Orígenes permitidos y respuestas (casos 13 y 14) ----------
// Sitio oficial, la app instalada (Capacitor sirve el sitio en https://localhost) y pruebas locales. Sin «Origin»
// (llamada desde la misma página) se acepta.
const ORIGENES = /^https:\/\/((deploy-preview-\d+--)?credibarriochile\.netlify\.app|localhost)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const origenDe = (event) => { const h = (event && event.headers) || {}; return String(h.origin || h.Origin || ""); };
const origenPermitido = (event) => { const o = origenDe(event); return !o || ORIGENES.test(o); };
function respuesta(statusCode, cuerpo, event) {
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Vary": "Origin" };
  const o = origenDe(event);
  if (o && ORIGENES.test(o)) { headers["Access-Control-Allow-Origin"] = o; headers["Access-Control-Allow-Headers"] = "Content-Type"; headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"; }
  return { statusCode, headers, body: cuerpo === null ? "" : JSON.stringify(cuerpo) };
}

// ---------- Credencial de Firebase Auth para el navegador (auditoría caso 2) ----------
// Token personalizado firmado con la cuenta de servicio: el navegador entra con signInWithCustomToken y, desde entonces,
// las reglas de Firestore saben qué cuenta es (request.auth.token.negocio, .cliente, .admin, .equipo…).
function tokenPersonalizado(uid, claims) {
  const sa = cuentaServicio();
  if (!sa) throw new Error("Falta la cuenta de servicio en el servidor.");
  const ahora = Math.floor(Date.now() / 1000);
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const cuerpo = b64u({ alg: "RS256", typ: "JWT" }) + "." + b64u({ iss: sa.client_email, sub: sa.client_email,
    aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit", iat: ahora, exp: ahora + 3600,
    uid: String(uid).slice(0, 128), claims: claims || {} });
  return cuerpo + "." + crypto.createSign("RSA-SHA256").update(cuerpo).sign(sa.private_key, "base64url");
}

// ---------- Firma del administrador del sitio ----------
// La llave privada está cifrada en base-de-datos.html con la clave de administrador; el panel firma cada pedido con ella
// (RSASSA-PKCS1-v1_5 + SHA-256) y aquí se comprueba con la llave pública. LLAVE_ADMIN_PUBLICA solo se usa en las pruebas.
const LLAVE_ADMIN = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuNIBXmzT0fltiNVsiY4C+U4mOXOAnKyECiksAURzwwKjoNpfklqbzczZKHbCPrmZjvbdblYphIeNth2FTdDT2vB6PTUD/Mnt0LRo4mn2jmWRtjRlrebpwVI2eRkn7QZhwlqs10ROG1lHbfGL9esJWscMzP6QlnvQx24b6QPy2tdX3oyO6s0PXxbWLB1tVuBC7n/0XQzGHG1n1sWkZ0Du+ENycc5T0ujgjBJMHFZIiT8LrsGUct7UbzqwyRbIqG+siYNf7dEiL6cYDctfuvrCnC/yuqezm1bp9byPPcc+yNbZPOozKcKCC4mnQ+PwY73aW6NZRXoJeM0ws9tWn0I13wIDAQAB";
// partes: lo firmado, unido con «|» (el último elemento es la hora, en milisegundos, y vale 5 minutos)
function firmaAdminValida(partes, firma) {
  const ts = Number(partes[partes.length - 1]) || 0;
  if (!firma || Math.abs(Date.now() - ts) > 5 * 60000) return false;
  const b64 = env("LLAVE_ADMIN_PUBLICA") || LLAVE_ADMIN;
  const pem = "-----BEGIN PUBLIC KEY-----\n" + b64.match(/.{1,64}/g).join("\n") + "\n-----END PUBLIC KEY-----\n";
  try { return crypto.verify("sha256", Buffer.from(partes.join("|")), { key: pem, padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(String(firma), "base64")); }
  catch (e) { return false; }
}

// ---------- Límite de solicitudes por dispositivo (IP) ----------
// Se anota en «recuperaciones» (colección solo del servidor) con tipo «limite».
const ipDe = (event) => { const h = (event && event.headers) || {}; return String(h["x-nf-client-connection-ip"] || h["client-ip"] || "desconocida"); };
async function vecesRecientes(cuentaId, minutos, via) {
  const limite = Date.now() - minutos * 60000;
  return (await consultar("recuperaciones", "cuentaId", cuentaId, 60)).filter((x) => (!via || x.via === via) && new Date(x.creadaEn).getTime() > limite).length;
}
async function anotarVez(cuentaId, minutos, via, texto) {
  const ahora = Date.now();
  await escribirCampos("recuperaciones", crypto.randomBytes(16).toString("hex"), { tipo: "limite", cuentaId, via, creadoPor: texto,
    creadaEn: new Date(ahora).toISOString(), expira: new Date(ahora + minutos * 60000).toISOString(), usada: false }, true);
}
// Devuelve false si el dispositivo ya pasó el máximo en los últimos «minutos»; si no, anota esta vez
async function dentroDelLimite(event, tipo, maximo, minutos) {
  const marca = tipo + ":" + crypto.createHash("sha256").update("credibarrio-ip:" + ipDe(event)).digest("hex");
  if (await vecesRecientes(marca, minutos) >= maximo) return false;
  await anotarVez(marca, minutos, "dispositivo", "Límite por dispositivo");
  return true;
}

module.exports = { env, conServicio, nube, tokenPersonalizado, firmaAdminValida, vecesRecientes, anotarVez, dentroDelLimite, dec, enc, leerDoc, escribirCampos, consultar, huellaDe, claveCorrecta, nuevaClave,
  huellaCodigo, normCodigo, secretoCodigos, origenPermitido, respuesta, PBKDF2_VUELTAS };
