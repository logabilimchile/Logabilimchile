// ===== Función de Netlify: envía el código de recuperación de clave al correo de la cuenta =====
// La llama la página «¿Olvidaste tu clave?» con { accion: "enviar", tipo: "negocio"|"cliente", id }.
// El código se genera AQUÍ (en el servidor) y se envía al correo REGISTRADO en esa cuenta: nunca vuelve al navegador.
// En Firestore se guarda solo su huella SHA-256 (igual que el resto del sitio), vence en 15 minutos y sirve una sola vez.
//
// Variables de entorno (Netlify → Site configuration → Environment variables):
//   FIREBASE_PROJECT_ID   credibarrio                     FIREBASE_API_KEY   la apiKey pública de js/db.js
//   EMAILJS_SERVICE, EMAILJS_TEMPLATE, EMAILJS_PUBLIC, EMAILJS_PRIVATE   datos de EmailJS (la privada es secreta)
//   SITIO_URL             dirección pública del sitio, sin barra al final (ej. https://credibarriochile.netlify.app)
const crypto = require("crypto");

const ALFA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const MINUTOS = 15;
const MAX_ENVIOS = 3;        // por cuenta cada 15 minutos
const MAX_IP = 10;           // solicitudes por dispositivo (IP) cada 15 minutos

const env = (k, d) => process.env[k] || d || "";
const PROYECTO = () => env("FIREBASE_PROJECT_ID", "credibarrio");
const BASE = () => "https://firestore.googleapis.com/v1/projects/" + PROYECTO() + "/databases/(default)/documents";
const KEY = () => "key=" + encodeURIComponent(env("FIREBASE_API_KEY"));
const correoActivo = () => !!(env("EMAILJS_PRIVATE") && env("EMAILJS_SERVICE") && env("EMAILJS_TEMPLATE") && env("EMAILJS_PUBLIC"));

// (30-nov-2026, auditoría caso 14) Solo responde a llamadas desde el sitio oficial, la app instalada (Capacitor sirve
// el sitio en https://localhost) y las pruebas locales. Una llamada sin «Origin» (misma página) se acepta.
const ORIGENES = /^https:\/\/((deploy-preview-\d+--)?credibarriochile\.netlify\.app|localhost)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const origenPermitido = (event) => { const h = event.headers || {}, o = String(h.origin || h.Origin || ""); return !o || ORIGENES.test(o); };

function respuesta(statusCode, cuerpo) {
  return { statusCode, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify(cuerpo) };
}
// Valores con tipo de Firestore → valores normales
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
async function leerDoc(col, id) {
  const r = await fetch(BASE() + "/" + col + "/" + encodeURIComponent(id) + "?" + KEY());
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("No se pudo leer la cuenta (" + r.status + ").");
  const d = await r.json();
  return dec({ mapValue: { fields: d.fields || {} } });
}
async function recientes(cuentaId) {
  const r = await fetch(BASE() + ":runQuery?" + KEY(), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "recuperaciones" }], where: { fieldFilter: { field: { fieldPath: "cuentaId" }, op: "EQUAL", value: { stringValue: cuentaId } } }, limit: 50 } })
  });
  if (!r.ok) return 0;
  const l = await r.json(), limite = Date.now() - MINUTOS * 60000;
  return l.filter(x => x.document).map(x => dec({ mapValue: { fields: x.document.fields } }))
    .filter(x => x.via !== "codigo" && new Date(x.creadaEn).getTime() > limite).length;
}
async function guardarRecuperacion(docId, datos) {
  const fields = {};
  for (const k in datos) fields[k] = typeof datos[k] === "boolean" ? { booleanValue: datos[k] } : { stringValue: String(datos[k]) };
  const r = await fetch(BASE() + "/recuperaciones/" + docId + "?" + KEY(), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error("No se pudo registrar la solicitud (" + r.status + ").");
}
function nuevoCodigo() { let s = ""; for (let i = 0; i < 8; i++) s += ALFA[crypto.randomInt(ALFA.length)]; return s; }
// Misma huella que usa la página (js/db.js → idRecuperacion)
function huellaCodigo(c) { return crypto.createHash("sha256").update("credibarrio-recuperar:" + c.toUpperCase().replace(/[^0-9A-Z]/g, "")).digest("hex"); }
async function enviarCorreo(correo, nombre, codigo) {
  const enlace = env("SITIO_URL").replace(/\/$/, "") + "/?recuperar=" + codigo + "#olvido-clave";
  const r = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ service_id: env("EMAILJS_SERVICE"), template_id: env("EMAILJS_TEMPLATE"), user_id: env("EMAILJS_PUBLIC"), accessToken: env("EMAILJS_PRIVATE"),
      template_params: { to_email: correo, to_name: nombre, codigo: codigo.slice(0, 4) + "-" + codigo.slice(4), enlace, minutos: MINUTOS, sitio: "CREDIBARRIO",
        logo_url: env("SITIO_URL").replace(/\/$/, "") + "/img/logo-correo.png", anio: String(new Date().getFullYear()) } })
  });
  if (!r.ok) { const e = await r.text(); console.error("Correo:", e); throw new Error("El servicio de correo no aceptó el envío."); }
}
function ocultarCorreo(c) { const m = /^([^@]+)@(.+)$/.exec(c || ""); if (!m) return ""; const d = m[2].split("."); return m[1].slice(0, 2) + "•••@" + d[0].slice(0, 2) + "•••." + d.slice(1).join("."); }

exports.handler = async (event) => {
  if (!origenPermitido(event)) return respuesta(403, { error: "Origen no permitido." });
  if (event.httpMethod === "GET") return respuesta(200, { ok: true, correo: correoActivo() });
  if (event.httpMethod !== "POST") return respuesta(405, { error: "Método no permitido." });
  let p;
  try { p = JSON.parse(event.body || "{}"); } catch (e) { return respuesta(400, { error: "Solicitud inválida." }); }
  const tipo = p.tipo === "negocio" ? "negocio" : p.tipo === "cliente" ? "cliente" : "";
  const id = String(p.id || "").toUpperCase();
  if (p.accion !== "enviar" || !tipo || !(tipo === "negocio" ? /^RNEG\d{6}$/ : /^C\d{6}$/).test(id)) return respuesta(400, { error: "Solicitud inválida." });
  if (!correoActivo()) return respuesta(503, { error: "El envío por correo aún no está activado en este sitio." });
  // Respuesta idéntica exista o no la cuenta (evita que se pueda averiguar qué IDs existen)
  const generica = () => respuesta(200, { ok: true, destino: "", minutos: MINUTOS });
  try {
    // Límite por dispositivo (IP), antes de consultar cuentas: frena el recorrido de IDs y el envío masivo
    const ip = String((event.headers || {})["x-nf-client-connection-ip"] || (event.headers || {})["client-ip"] || "desconocida");
    const ipCuenta = "IP:" + crypto.createHash("sha256").update("credibarrio-ip:" + ip).digest("hex");
    if (await recientes(ipCuenta) >= MAX_IP) return respuesta(429, { error: "Hiciste muchas solicitudes seguidas. Espera 15 minutos e inténtalo de nuevo." });
    const ahoraIp = Date.now();
    await guardarRecuperacion(crypto.randomBytes(16).toString("hex"), { tipo: "ip", cuentaId: ipCuenta, via: "dispositivo", creadoPor: "Límite por dispositivo",
      creadaEn: new Date(ahoraIp).toISOString(), expira: new Date(ahoraIp + MINUTOS * 60000).toISOString(), usada: false });

    const doc = await leerDoc(tipo === "negocio" ? "negocios" : "clientes", id);
    // Solo cuentas con clave (negocios) o con cuenta activa (clientes)
    if (!doc || (tipo === "negocio" ? !doc.clave : !(doc.cuenta && doc.cuenta.clave && doc.cuenta.estado !== "eliminada"))) return generica();
    const nombre = tipo === "negocio" ? doc.nombre : (doc.nombre + " " + (doc.apellido || "")).trim();
    const correo = String(tipo === "negocio" ? ((doc.dueno || {}).correo || doc.correo || "") : (doc.correo || "")).trim();
    if (!/@/.test(correo)) return generica();
    if (await recientes(id) >= MAX_ENVIOS) return generica();

    const codigo = nuevoCodigo(), ahora = Date.now();
    await guardarRecuperacion(huellaCodigo(codigo), { tipo, cuentaId: id, via: "correo", creadoPor: "Envío automático por correo",
      creadaEn: new Date(ahora).toISOString(), expira: new Date(ahora + MINUTOS * 60000).toISOString(), usada: false });
    await enviarCorreo(correo, nombre, codigo);
    return respuesta(200, { ok: true, destino: ocultarCorreo(correo), minutos: MINUTOS });
  } catch (e) {
    console.error(e);
    return respuesta(502, { error: e.message || "No se pudo enviar el código." });
  }
};
