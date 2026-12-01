// ===== Función de Netlify: correo de bienvenida al registrarse =====
// La llama el sitio con { tipo: "negocio" | "cliente" | "cliente-negocio", id, negocioId }.
// Lee la cuenta en Firestore y envía SOLO al correo registrado en ella (nunca a una dirección que llegue del navegador).
// Cada bienvenida se envía una sola vez (queda marcada en la colección «correos») y solo para registros recientes.
//
// Variables de entorno (Netlify → Site configuration → Environment variables), además de las de recuperar.js:
//   EMAILJS_TEMPLATE_BIENVENIDA   el Template ID de la plantilla de bienvenida (plantillas-correo/bienvenida.html)
const { paramsBienvenida } = require("../../js/correo-bienvenida.js");

const env = (k, d) => process.env[k] || d || "";
const BASE = () => "https://firestore.googleapis.com/v1/projects/" + env("FIREBASE_PROJECT_ID", "credibarrio") + "/databases/(default)/documents";
const KEY = () => "key=" + encodeURIComponent(env("FIREBASE_API_KEY"));
const activo = () => !!(env("EMAILJS_PRIVATE") && env("EMAILJS_SERVICE") && env("EMAILJS_TEMPLATE_BIENVENIDA") && env("EMAILJS_PUBLIC"));
const HORAS = 24;   // solo registros de las últimas 24 horas

// (30-nov-2026, auditoría caso 14) Solo responde a llamadas desde el sitio oficial, la app instalada (Capacitor sirve
// el sitio en https://localhost) y las pruebas locales. Una llamada sin «Origin» (misma página) se acepta.
const ORIGENES = /^https:\/\/((deploy-preview-\d+--)?credibarriochile\.netlify\.app|localhost)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const origenPermitido = (event) => { const h = event.headers || {}, o = String(h.origin || h.Origin || ""); return !o || ORIGENES.test(o); };

function respuesta(statusCode, cuerpo) {
  return { statusCode, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify(cuerpo) };
}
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
// Marca «enviado» de forma atómica: si ya existía, Firestore responde 409 y no se vuelve a enviar
async function marcarEnvio(docId, datos) {
  const fields = {};
  for (const k in datos) fields[k] = { stringValue: String(datos[k]) };
  const r = await fetch(BASE() + "/correos/" + encodeURIComponent(docId) + "?currentDocument.exists=false&" + KEY(), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields }) });
  if (r.status === 409 || r.status === 400) return false;
  if (!r.ok) throw new Error("No se pudo registrar el envío (" + r.status + ").");
  return true;
}
const reciente = (iso) => !!iso && Date.now() - new Date(iso).getTime() < HORAS * 3600000;

exports.handler = async (event) => {
  if (!origenPermitido(event)) return respuesta(403, { error: "Origen no permitido." });
  if (event.httpMethod === "GET") return respuesta(200, { ok: true, correo: activo() });
  if (event.httpMethod !== "POST") return respuesta(405, { error: "Método no permitido." });
  let p;
  try { p = JSON.parse(event.body || "{}"); } catch (e) { return respuesta(400, { error: "Solicitud inválida." }); }
  const tipo = ["negocio", "cliente", "cliente-negocio"].includes(p.tipo) ? p.tipo : "";
  const id = String(p.id || "").toUpperCase(), negocioId = String(p.negocioId || "").toUpperCase();
  if (!tipo || !(tipo === "negocio" ? /^RNEG\d{6}$/ : /^C\d{6}$/).test(id) || (tipo === "cliente-negocio" && !/^RNEG\d{6}$/.test(negocioId))) return respuesta(400, { error: "Solicitud inválida." });
  if (!activo()) return respuesta(503, { error: "El correo de bienvenida aún no está activado en el servidor." });
  try {
    let d;
    if (tipo === "negocio") {
      const n = await leerDoc("negocios", id);
      if (!n || !n.dueno) return respuesta(404, { error: "No encontramos esa cuenta." });
      if (!reciente(n.creadoEn)) return respuesta(409, { error: "La cuenta no es nueva." });
      d = { tipo, id, nombre: n.dueno.nombre, correo: n.dueno.correo, creadoEn: n.creadoEn };
    } else {
      const c = await leerDoc("clientes", id);
      if (!c) return respuesta(404, { error: "No encontramos esa cuenta." });
      if (tipo === "cliente") {
        if (!c.cuenta || !reciente(c.cuenta.activadaEn)) return respuesta(409, { error: "La cuenta no es nueva." });
        const nid = (c.negocios || [])[0], n = nid ? await leerDoc("negocios", nid) : null;
        d = { tipo, id, nombre: (c.nombre + " " + (c.apellido || "")).trim(), correo: c.correo, creadoEn: c.cuenta.activadaEn, negocio: n ? n.nombre : "" };
      } else {
        const f = (c.fichas || {})[negocioId], n = await leerDoc("negocios", negocioId);
        if (!f || !n || !reciente(f.creadoEn)) return respuesta(409, { error: "El registro no es nuevo." });
        d = { tipo, id, nombre: (c.nombre + " " + (c.apellido || "")).trim(), correo: c.correo, creadoEn: f.creadoEn, negocio: n.nombre, negocioId, cupo: f.monto, sinContrato: !!f.sinContrato };
      }
    }
    if (!/@/.test(String(d.correo || ""))) return respuesta(400, { error: "La cuenta no tiene un correo registrado." });
    const clave = "bienvenida-" + tipo + "-" + id + (negocioId ? "-" + negocioId : "");
    if (!(await marcarEnvio(clave, { tipo, cuentaId: id, negocioId, enviadoEn: new Date().toISOString() }))) return respuesta(200, { ok: true, yaEnviado: true });
    const r = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service_id: env("EMAILJS_SERVICE"), template_id: env("EMAILJS_TEMPLATE_BIENVENIDA"), user_id: env("EMAILJS_PUBLIC"), accessToken: env("EMAILJS_PRIVATE"),
        template_params: paramsBienvenida(d, env("SITIO_URL")) })
    });
    if (!r.ok) { console.error("Correo:", await r.text()); return respuesta(502, { error: "El servicio de correo no aceptó el envío." }); }
    return respuesta(200, { ok: true });
  } catch (e) {
    console.error(e);
    return respuesta(502, { error: e.message || "No se pudo enviar el correo." });
  }
};
