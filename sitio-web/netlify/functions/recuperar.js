// ===== Función de Netlify: recuperación de clave, completa en el servidor =====
// (30-nov-2026, auditoría casos 1 y 7) Antes el navegador creaba, verificaba y canjeaba los códigos escribiendo en la
// colección «recuperaciones»: cualquiera podía fabricar un código para cualquier cuenta y cambiarle la clave. Ahora:
//   GET                                       → { ok, correo, servicio } (qué está activo en el servidor)
//   POST { accion: "enviar", tipo, id }       → código al correo registrado en la cuenta (nunca vuelve al navegador)
//   POST { accion: "crear", tipo, id, autoriza } → código para entregar a mano. Solo con una autorización válida:
//        { negocioId, clave [, trabajadorId] }  el negocio (o su trabajador) para un cliente registrado en él
//        { correo, clave }                      un miembro del equipo de Soporte con permiso sobre ese tipo de cuenta
//        { firma, ts }                          el administrador del sitio (firma con la llave de base-de-datos.html)
//   POST { accion: "verificar", codigo }      → { tipo, cuentaId, nombre, expira }
//   POST { accion: "restablecer", codigo, clave } → guarda la clave nueva (PBKDF2) y deja el código usado
// En Firestore se guarda solo la huella del código (HMAC con secreto del servidor, ver netlify/nube-servidor.js).
//
// Variables de entorno (Netlify → Site configuration → Environment variables):
//   FIREBASE_SERVICE_ACCOUNT  JSON de la cuenta de servicio (permite cerrar «recuperaciones» al navegador)
//   FIREBASE_PROJECT_ID       credibarrio                     FIREBASE_API_KEY   la apiKey pública de js/db.js
//   EMAILJS_SERVICE, EMAILJS_TEMPLATE, EMAILJS_PUBLIC, EMAILJS_PRIVATE   datos de EmailJS (la privada es secreta)
//   SITIO_URL                 dirección pública del sitio, sin barra al final (ej. https://credibarriochile.netlify.app)
//   RECUPERAR_SECRETO         (opcional) secreto para la huella de los códigos; si falta, se deriva de la cuenta de servicio
const crypto = require("crypto");
const N = require("../nube-servidor.js");

const ALFA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const MIN_CORREO = 15;       // código enviado al correo
const MIN_MANO = 24 * 60;    // código entregado por el negocio o Soporte
const MAX_ENVIOS = 3;        // por cuenta cada 15 minutos
const MAX_IP = 10;           // envíos por dispositivo (IP) cada 15 minutos
const MAX_INTENTOS_IP = 20;  // códigos probados por dispositivo cada 15 minutos (frena adivinar códigos)

// Llave pública del administrador del sitio (la privada está cifrada en base-de-datos.html con su clave)
const LLAVE_ADMIN = N.env("LLAVE_ADMIN_PUBLICA") || "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuNIBXmzT0fltiNVsiY4C+U4mOXOAnKyECiksAURzwwKjoNpfklqbzczZKHbCPrmZjvbdblYphIeNth2FTdDT2vB6PTUD/Mnt0LRo4mn2jmWRtjRlrebpwVI2eRkn7QZhwlqs10ROG1lHbfGL9esJWscMzP6QlnvQx24b6QPy2tdX3oyO6s0PXxbWLB1tVuBC7n/0XQzGHG1n1sWkZ0Du+ENycc5T0ujgjBJMHFZIiT8LrsGUct7UbzqwyRbIqG+siYNf7dEiL6cYDctfuvrCnC/yuqezm1bp9byPPcc+yNbZPOozKcKCC4mnQ+PwY73aW6NZRXoJeM0ws9tWn0I13wIDAQAB";

const correoActivo = () => !!(N.env("EMAILJS_PRIVATE") && N.env("EMAILJS_SERVICE") && N.env("EMAILJS_TEMPLATE") && N.env("EMAILJS_PUBLIC"));
const ID_OK = { negocio: /^RNEG\d{6}$/, cliente: /^C\d{6}$/ };
class Falla extends Error { constructor(estado, texto) { super(texto); this.estado = estado; } }

// ---------- Límites por cuenta y por dispositivo ----------
async function recientes(cuentaId, via) {
  const limite = Date.now() - MIN_CORREO * 60000;
  return (await N.consultar("recuperaciones", "cuentaId", cuentaId, 60)).filter((x) => (!via || x.via === via) && new Date(x.creadaEn).getTime() > limite).length;
}
async function anotar(cuentaId, via, texto) {
  const ahora = Date.now();
  await N.escribirCampos("recuperaciones", crypto.randomBytes(16).toString("hex"), { tipo: "limite", cuentaId, via, creadoPor: texto,
    creadaEn: new Date(ahora).toISOString(), expira: new Date(ahora + MIN_CORREO * 60000).toISOString(), usada: false }, true);
}
const ipDe = (event) => { const h = event.headers || {}; return String(h["x-nf-client-connection-ip"] || h["client-ip"] || "desconocida"); };
const marcaIp = (event, tipo) => tipo + ":" + crypto.createHash("sha256").update("credibarrio-ip:" + ipDe(event)).digest("hex");
async function frenarIp(event, tipo, maximo) {
  const marca = marcaIp(event, tipo);
  if (await recientes(marca) >= maximo) throw new Falla(429, "Hiciste muchas solicitudes seguidas. Espera 15 minutos e inténtalo de nuevo.");
  await anotar(marca, "dispositivo", "Límite por dispositivo");
}

// ---------- Cuentas ----------
async function cuentaDe(tipo, id) {
  const doc = await N.leerDoc(tipo === "negocio" ? "negocios" : "clientes", id);
  if (!doc) return null;
  const k = tipo === "negocio" ? doc.clave : doc.cuenta && doc.cuenta.clave;
  if (!k || (tipo === "negocio" ? doc.estado === "eliminado" : doc.cuenta.estado === "eliminada")) return null;
  const nombre = tipo === "negocio" ? doc.nombre : (doc.nombre + " " + (doc.apellido || "")).trim();
  const correo = String(tipo === "negocio" ? ((doc.dueno || {}).correo || doc.correo || "") : (doc.correo || "")).trim();
  return { doc, nombre, correo };
}
function nuevoCodigo() { let s = ""; for (let i = 0; i < 8; i++) s += ALFA[crypto.randomInt(ALFA.length)]; return s; }
async function guardarCodigo(tipo, cuentaId, via, creadoPor, minutos) {
  const codigo = nuevoCodigo(), ahora = Date.now(), expira = new Date(ahora + minutos * 60000).toISOString();
  await N.escribirCampos("recuperaciones", N.huellaCodigo(codigo), { tipo, cuentaId, via, creadoPor: String(creadoPor || "").slice(0, 80),
    creadaEn: new Date(ahora).toISOString(), expira, usada: false }, true);
  return { codigo: codigo.slice(0, 4) + "-" + codigo.slice(4), expira };
}
async function leerCodigo(codigo) {
  if (N.normCodigo(codigo).length !== 8) throw new Falla(400, "El código no es válido.");
  const docId = N.huellaCodigo(codigo), x = await N.leerDoc("recuperaciones", docId);
  if (!x || x.tipo === "limite" || !ID_OK[x.tipo]) throw new Falla(404, "El código o enlace no es válido. Revisa que esté bien escrito.");
  if (x.usada) throw new Falla(410, "Este código o enlace ya se usó. Pide uno nuevo.");
  if (new Date(x.expira) < new Date()) throw new Falla(410, "Este código o enlace venció. Pide uno nuevo.");
  const c = await cuentaDe(x.tipo, x.cuentaId);
  if (!c) throw new Falla(404, "La cuenta ya no existe.");
  return { docId, x, c };
}

// ---------- Quién autoriza un código entregado a mano ----------
async function autorizacion(tipo, id, a) {
  a = a || {};
  if (a.firma) {   // administrador del sitio
    const ts = Number(a.ts) || 0;
    if (Math.abs(Date.now() - ts) > 5 * 60000) throw new Falla(403, "La autorización venció. Vuelve a intentarlo.");
    const pem = "-----BEGIN PUBLIC KEY-----\n" + LLAVE_ADMIN.match(/.{1,64}/g).join("\n") + "\n-----END PUBLIC KEY-----\n";
    const ok = crypto.verify("sha256", Buffer.from(["crear", tipo, id, ts].join("|")), { key: pem, padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(String(a.firma), "base64"));
    if (!ok) throw new Falla(403, "La autorización del administrador no es válida.");
    return "Soporte CREDIBARRIO (administrador)";
  }
  if (a.correo) {   // miembro del equipo de Soporte
    const m = (await N.consultar("equipo", "correo", String(a.correo).trim().toLowerCase(), 2))[0];
    if (!m || !m.clave || m.activo === false || !N.claveCorrecta(a.clave, m.clave)) throw new Falla(403, "El correo o la clave del equipo no son correctos.");
    if (!(m.permisos || {})[tipo === "negocio" ? "negocios" : "clientes"]) throw new Falla(403, "Tu usuario no tiene permiso sobre esa cuenta.");
    return "Soporte CREDIBARRIO (" + String(m.nombre || "").slice(0, 40) + ")";
  }
  if (a.negocioId) {   // el negocio (o su trabajador) para un cliente registrado en él
    if (tipo !== "cliente") throw new Falla(403, "Un negocio solo puede generar códigos para sus clientes.");
    const n = await N.leerDoc("negocios", String(a.negocioId).toUpperCase());
    if (!n) throw new Falla(403, "El negocio no existe.");
    let ok = false;
    if (a.trabajadorId) { const t = (n.cuentasEquipo || []).filter((y) => y.id === a.trabajadorId)[0]; ok = !!t && t.estado !== "suspendida" && !!t.clave && N.claveCorrecta(a.clave, t.clave); }
    else ok = !!n.clave && N.claveCorrecta(a.clave, n.clave);
    if (!ok) throw new Falla(403, "La clave no es correcta.");
    const c = await N.leerDoc("clientes", id);
    if (!c || (c.negocios || []).indexOf(n.id || String(a.negocioId).toUpperCase()) < 0) throw new Falla(403, "Ese cliente no está registrado en tu negocio.");
    return String(n.nombre || "Negocio").slice(0, 80);
  }
  throw new Falla(403, "Falta la autorización.");
}

// ---------- Correo ----------
async function enviarCorreo(correo, nombre, codigo) {
  const sitio = N.env("SITIO_URL").replace(/\/$/, "");
  const r = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ service_id: N.env("EMAILJS_SERVICE"), template_id: N.env("EMAILJS_TEMPLATE"), user_id: N.env("EMAILJS_PUBLIC"), accessToken: N.env("EMAILJS_PRIVATE"),
      template_params: { to_email: correo, to_name: nombre, codigo, enlace: sitio + "/?recuperar=" + codigo.replace(/-/g, "") + "#olvido-clave", minutos: MIN_CORREO, sitio: "CREDIBARRIO",
        logo_url: sitio + "/img/logo-correo.png", anio: String(new Date().getFullYear()) } })
  });
  if (!r.ok) { console.error("Correo:", await r.text()); throw new Error("El servicio de correo no aceptó el envío."); }
}
function ocultarCorreo(c) { const m = /^([^@]+)@(.+)$/.exec(c || ""); if (!m) return ""; const d = m[2].split("."); return m[1].slice(0, 2) + "•••@" + d[0].slice(0, 2) + "•••." + d.slice(1).join("."); }

// ---------- Acciones ----------
async function enviar(event, tipo, id) {
  if (!correoActivo()) throw new Falla(503, "El envío por correo aún no está activado en este sitio.");
  const generica = { ok: true, destino: "", minutos: MIN_CORREO };   // igual exista o no la cuenta
  await frenarIp(event, "IP", MAX_IP);
  const c = await cuentaDe(tipo, id);
  if (!c || !/@/.test(c.correo)) return generica;
  if (await recientes(id, "correo") >= MAX_ENVIOS) return generica;
  const r = await guardarCodigo(tipo, id, "correo", "Envío automático por correo", MIN_CORREO);
  await enviarCorreo(c.correo, c.nombre, r.codigo);
  return { ok: true, destino: ocultarCorreo(c.correo), minutos: MIN_CORREO };
}
async function crear(tipo, id, autoriza) {
  const quien = await autorizacion(tipo, id, autoriza);
  if (!(await cuentaDe(tipo, id))) throw new Falla(404, tipo === "cliente" ? "Este cliente aún no tiene cuenta en el sitio: no hay clave que recuperar." : "Esa cuenta no tiene clave que recuperar.");
  const r = await guardarCodigo(tipo, id, "codigo", quien, MIN_MANO);
  return { ok: true, codigo: r.codigo, expira: r.expira };
}
async function verificar(event, codigo) {
  await frenarIp(event, "IPV", MAX_INTENTOS_IP);
  const { x, c } = await leerCodigo(codigo);
  return { ok: true, tipo: x.tipo, cuentaId: x.cuentaId, nombre: c.nombre, expira: x.expira };
}
async function restablecer(event, codigo, clave) {
  clave = String(clave || "");
  if (clave.length < 8) throw new Falla(400, "La clave nueva debe tener al menos 8 caracteres.");
  await frenarIp(event, "IPV", MAX_INTENTOS_IP);
  const { docId, x, c } = await leerCodigo(codigo);
  const ahora = new Date().toISOString(), nueva = N.nuevaClave(clave);
  // Se marca usado primero: si dos pestañas usan el mismo código a la vez, solo una alcanza a cambiar la clave
  await N.escribirCampos("recuperaciones", docId, { usada: true, usadaEn: ahora });
  if (x.tipo === "negocio") {
    // Todos los negocios del mismo administrador comparten la clave
    const rut = (c.doc.dueno || {}).rut, ids = new Set([x.cuentaId]);
    if (rut) (await N.consultar("negocios", "dueno.rut", rut, 50)).forEach((n) => { if (n.clave && n.estado !== "eliminado") ids.add(n._id); });
    for (const nid of ids) await N.escribirCampos("negocios", nid, { clave: nueva, "dueno.claveCambiadaEn": ahora });
  } else {
    await N.escribirCampos("clientes", x.cuentaId, { "cuenta.clave": nueva, "cuenta.modificadoEn": ahora });
  }
  // La huella nueva vuelve a quien canjeó el código, para que su equipo pueda ingresar de inmediato
  return { ok: true, tipo: x.tipo, cuentaId: x.cuentaId, nombre: c.nombre, clave: nueva };
}

exports.handler = async (event) => {
  if (!N.origenPermitido(event)) return N.respuesta(403, { error: "Origen no permitido." }, event);
  if (event.httpMethod === "OPTIONS") return N.respuesta(204, null, event);
  if (event.httpMethod === "GET") return N.respuesta(200, { ok: true, correo: correoActivo(), servicio: N.conServicio() }, event);
  if (event.httpMethod !== "POST") return N.respuesta(405, { error: "Método no permitido." }, event);
  let p;
  try { p = JSON.parse(event.body || "{}"); } catch (e) { return N.respuesta(400, { error: "Solicitud inválida." }, event); }
  const tipo = p.tipo === "negocio" || p.tipo === "cliente" ? p.tipo : "", id = String(p.id || "").toUpperCase();
  try {
    let r;
    if (p.accion === "enviar" || p.accion === "crear") {
      if (!tipo || !ID_OK[tipo].test(id)) return N.respuesta(400, { error: "Solicitud inválida." }, event);
      r = p.accion === "enviar" ? await enviar(event, tipo, id) : await crear(tipo, id, p.autoriza);
    } else if (p.accion === "verificar") r = await verificar(event, p.codigo);
    else if (p.accion === "restablecer") r = await restablecer(event, p.codigo, p.clave);
    else return N.respuesta(400, { error: "Solicitud inválida." }, event);
    return N.respuesta(200, r, event);
  } catch (e) {
    if (e instanceof Falla) return N.respuesta(e.estado, { error: e.message }, event);
    console.error(e);
    return N.respuesta(502, { error: "No se pudo completar la solicitud. Inténtalo de nuevo en un momento." }, event);
  }
};
