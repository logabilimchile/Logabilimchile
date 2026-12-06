// ===== Función de Netlify: credencial de Firebase Auth para cada ingreso =====
// (30-nov-2026, auditoría caso 2) El servidor comprueba la clave (o Google, o la firma del administrador) y entrega un
// token personalizado. El navegador entra con él a Firebase Auth y desde entonces las reglas de Firestore saben qué
// cuenta escribe: solo esa cuenta puede cambiar su clave, los datos de su dueño, sus trabajadores o su correo.
//   GET                                                     → { ok, servicio } (si la cuenta de servicio está configurada)
//   POST { tipo: "negocio", id, clave }                     → dueño del negocio (y de sus otros negocios)
//   POST { tipo: "trabajador", negocioId, id, clave }       → trabajador de un negocio
//   POST { tipo: "cliente", id, clave }                     → cliente con cuenta
//   POST { tipo: "google", rol: "negocio"|"cliente", idToken } → la cuenta vinculada a ese Google
//   POST { tipo: "admin", firma, ts }                       → administrador del sitio (firma de base-de-datos.html)
//   POST { tipo: "equipo", correo, clave }                  → miembro del equipo de Soporte
// Respuesta: { token } para firebase.auth().signInWithCustomToken(token).
// Necesita FIREBASE_SERVICE_ACCOUNT (ver netlify/nube-servidor.js); sin ella responde 503 y el sitio sigue como antes.
const crypto = require("crypto");
const N = require("../nube-servidor.js");

const MAX_IP = 30, MINUTOS = 15;   // ingresos por dispositivo cada 15 minutos
const limpiarRut = (r) => String(r || "").toUpperCase().replace(/[^0-9K]/g, "");
class Falla extends Error { constructor(estado, texto) { super(texto); this.estado = estado; } }
const MAL = () => new Falla(403, "Los datos de ingreso no coinciden.");

async function negociosDelDueno(n) {
  const rut = (n.dueno || {}).rut, ids = [n.id];
  if (rut) (await N.consultar("negocios", "dueno.rut", rut, 20)).forEach((x) => { if (x.estado !== "eliminado" && ids.indexOf(x._id) < 0) ids.push(x._id); });
  return ids.slice(0, 20);
}
async function credencialDueno(n) {
  return { uid: "dueno-" + (limpiarRut((n.dueno || {}).rut) || n.id), claims: { negocio: n.id, negocios: await negociosDelDueno(n), rol: "dueno" } };
}
// uid de Google verificado con su token (lo emite Firebase Auth en el navegador al elegir la cuenta)
async function uidGoogle(idToken) {
  const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(N.env("FIREBASE_API_KEY")), {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: String(idToken || "") }) });
  const j = await r.json().catch(() => ({}));
  const u = j.users && j.users[0];
  if (!r.ok || !u || !u.localId) throw new Falla(403, "No se pudo confirmar tu cuenta de Google.");
  return u.localId;
}

async function credencial(p) {
  const id = String(p.id || "").toUpperCase();
  switch (p.tipo) {
    case "negocio": {
      if (!/^[1-9]\d{6}$/.test(id)) throw MAL();   // ID del negocio: 7 números (04-dic-2026)
      const n = await N.leerDoc("negocios", id);
      if (!n || !n.clave || n.estado === "eliminado" || !N.claveCorrecta(p.clave, n.clave)) throw MAL();
      n.id = id;
      return credencialDueno(n);
    }
    case "trabajador": {
      const nid = String(p.negocioId || "").toUpperCase();
      if (!/^[1-9]\d{6}$/.test(nid)) throw MAL();
      const n = await N.leerDoc("negocios", nid), t = n && (n.cuentasEquipo || []).filter((y) => y.id === id)[0];
      if (!t || !t.clave || t.estado === "suspendida" || !N.claveCorrecta(p.clave, t.clave)) throw MAL();
      return { uid: "tr-" + id, claims: { negocio: nid, rol: "trabajador", trabajador: id } };
    }
    case "cliente": {
      if (!/^[1-9]\d{6}$/.test(id)) throw MAL();   // ID del cliente: 7 números (06-dic-2026)
      const c = await N.leerDoc("clientes", id);
      if (!c || !c.cuenta || !c.cuenta.clave || c.cuenta.estado === "eliminada" || !N.claveCorrecta(p.clave, c.cuenta.clave)) throw MAL();
      return { uid: "cli-" + id, claims: { cliente: id } };
    }
    case "google": {
      const uid = await uidGoogle(p.idToken);
      if (p.rol === "cliente") {
        const c = (await N.consultar("clientes", "cuenta.google.uid", uid, 5)).filter((x) => x.cuenta && x.cuenta.estado !== "eliminada")[0];
        if (!c) throw new Falla(404, "Tu cuenta de Google no está vinculada a un cliente.");
        return { uid: "cli-" + c._id, claims: { cliente: c._id } };
      }
      const n = (await N.consultar("negocios", "dueno.google.uid", uid, 20)).filter((x) => x.estado !== "eliminado")[0];
      if (!n) throw new Falla(404, "Tu cuenta de Google no está vinculada a un negocio.");
      n.id = n._id;
      return credencialDueno(n);
    }
    case "admin":
      if (!N.firmaAdminValida(["sesion", "admin", Number(p.ts) || 0], p.firma)) throw MAL();
      return { uid: "admin", claims: { admin: true } };
    case "equipo": {
      const m = (await N.consultar("equipo", "correo", String(p.correo || "").trim().toLowerCase(), 2))[0];
      if (!m || !m.clave || m.activo === false || !N.claveCorrecta(p.clave, m.clave)) throw MAL();
      const pr = m.permisos || {};
      // pn / pc / pb: permiso sobre negocios, clientes y para borrar (los lee firestore.rules)
      return { uid: "eq-" + m._id, claims: { equipo: m._id, pn: !!pr.negocios, pc: !!pr.clientes, pb: !!pr.borrar } };
    }
  }
  throw new Falla(400, "Solicitud inválida.");
}

exports.handler = async (event) => {
  if (!N.origenPermitido(event)) return N.respuesta(403, { error: "Origen no permitido." }, event);
  if (event.httpMethod === "OPTIONS") return N.respuesta(204, null, event);
  if (event.httpMethod === "GET") return N.respuesta(200, { ok: true, servicio: N.conServicio() }, event);
  if (event.httpMethod !== "POST") return N.respuesta(405, { error: "Método no permitido." }, event);
  if (!N.conServicio()) return N.respuesta(503, { error: "La credencial de ingreso aún no está activada en el servidor.", servicio: false }, event);
  let p;
  try { p = JSON.parse(event.body || "{}"); } catch (e) { return N.respuesta(400, { error: "Solicitud inválida." }, event); }
  try {
    if (!(await N.dentroDelLimite(event, "SES", MAX_IP, MINUTOS))) return N.respuesta(429, { error: "Hiciste muchos intentos seguidos. Espera 15 minutos." }, event);
    const c = await credencial(p);
    return N.respuesta(200, { ok: true, token: N.tokenPersonalizado(c.uid, c.claims), claims: c.claims }, event);
  } catch (e) {
    if (e instanceof Falla) return N.respuesta(e.estado, { error: e.message }, event);
    console.error(e);
    return N.respuesta(502, { error: "No se pudo confirmar el ingreso. Inténtalo de nuevo." }, event);
  }
};
