// ===== Función de Netlify: correo de bienvenida al registrarse =====
// La llama el sitio con { tipo: "negocio" | "cliente" | "cliente-negocio", id, negocioId }.
// Lee la cuenta en Firestore y envía SOLO al correo registrado en ella (nunca a una dirección que llegue del navegador).
// Cada bienvenida se envía una sola vez (queda marcada en la colección «correos») y solo para registros recientes.
//
// Variables de entorno (Netlify → Site configuration → Environment variables), además de las de recuperar.js:
//   EMAILJS_TEMPLATE_BIENVENIDA   el Template ID de la plantilla de bienvenida (plantillas-correo/bienvenida.html)
const { paramsBienvenida } = require("../../js/correo-bienvenida.js");

// (30-nov-2026, auditoría) Acceso a la nube, orígenes y respuestas compartidos con recuperar.js: con la cuenta de servicio
// (FIREBASE_SERVICE_ACCOUNT) escribe en «correos» aunque esa colección esté cerrada al navegador.
const N = require("../nube-servidor.js");
const env = N.env, leerDoc = N.leerDoc;
const activo = () => !!(env("EMAILJS_PRIVATE") && env("EMAILJS_SERVICE") && env("EMAILJS_TEMPLATE_BIENVENIDA") && env("EMAILJS_PUBLIC"));
const HORAS = 24;   // solo registros de las últimas 24 horas
let eventoActual = null;
const respuesta = (statusCode, cuerpo) => N.respuesta(statusCode, cuerpo, eventoActual);
// Marca «enviado» de forma atómica: si ya existía, no se vuelve a enviar
const marcarEnvio = (docId, datos) => N.escribirCampos("correos", docId, datos, true);
const reciente = (iso) => !!iso && Date.now() - new Date(iso).getTime() < HORAS * 3600000;

exports.handler = async (event) => {
  eventoActual = event;
  if (!N.origenPermitido(event)) return respuesta(403, { error: "Origen no permitido." });
  if (event.httpMethod === "OPTIONS") return respuesta(204, null);
  if (event.httpMethod === "GET") return respuesta(200, { ok: true, correo: activo() });
  if (event.httpMethod !== "POST") return respuesta(405, { error: "Método no permitido." });
  let p;
  try { p = JSON.parse(event.body || "{}"); } catch (e) { return respuesta(400, { error: "Solicitud inválida." }); }
  const tipo = ["negocio", "cliente", "cliente-negocio"].includes(p.tipo) ? p.tipo : "";
  const id = String(p.id || "").toUpperCase(), negocioId = String(p.negocioId || "").toUpperCase();
  if (!tipo || !(tipo === "negocio" ? /^[1-9]\d{6}$/ : /^C\d{6}$/).test(id) || (tipo === "cliente-negocio" && !/^[1-9]\d{6}$/.test(negocioId))) return respuesta(400, { error: "Solicitud inválida." });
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
