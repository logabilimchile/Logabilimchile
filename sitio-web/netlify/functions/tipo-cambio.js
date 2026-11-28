// ===== Función de Netlify: valor del día de las monedas, según el Banco Central de Chile =====
// La llama js/perfil.js (/.netlify/functions/tipo-cambio) para mostrar los montos —que se guardan siempre en pesos
// chilenos— en la moneda elegida por el negocio. Devuelve cuántos pesos chilenos vale 1 unidad de cada moneda:
//   { fecha: "2026-11-27", fuente: "...", valores: { USD: 950.12, EUR: 1010.4, UF: 39500.1, ARS: ..., PEN: ..., COP: ..., MXN: ... } }
//
// Fuente oficial: la API de la Base de Datos Estadísticos del Banco Central (si3.bcentral.cl). Pide usuario y clave
// gratuitos (se crean en https://si3.bcentral.cl/Siete/es/Siete/API). Variables de entorno en Netlify:
//   BCCH_USER   el correo con que se registró la cuenta de la API
//   BCCH_PASS   su clave (secreta)
// Sin esas variables, el dólar, el euro y la UF se toman de mindicador.cl, que publica las mismas cifras del Banco
// Central; las demás monedas, de una fuente pública de tipos de cambio (se indica en «fuente»).

const SERIES = {
  USD: "F073.TCO.PRE.Z.D",     // dólar observado
  EUR: "F072.CLP.EUR.N.O.D",   // euro
  UF: "F073.UFF.PRE.Z.D",      // unidad de fomento
  ARS: "F072.CLP.ARS.N.O.D",
  PEN: "F072.CLP.PEN.N.O.D",
  COP: "F072.CLP.COP.N.O.D",
  MXN: "F072.CLP.MXN.N.O.D"
};

function respuesta(statusCode, cuerpo) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify(cuerpo)
  };
}
function dia(d) { return d.toISOString().slice(0, 10); }

// Último valor publicado de una serie del Banco Central (busca en los últimos 15 días por fines de semana y feriados)
async function serieBCCh(serie, user, pass) {
  const hasta = new Date(), desde = new Date(Date.now() - 15 * 86400000);
  const url = "https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?user=" + encodeURIComponent(user) + "&pass=" + encodeURIComponent(pass) +
    "&firstdate=" + dia(desde) + "&lastdate=" + dia(hasta) + "&timeseries=" + encodeURIComponent(serie) + "&function=GetSeries";
  const r = await fetch(url);
  const j = await r.json();
  const obs = ((j && j.Series && j.Series.Obs) || []).filter((o) => o.statusCode === "OK" && isFinite(Number(o.value)) && Number(o.value) > 0);
  if (!obs.length) return null;
  const u = obs[obs.length - 1];
  const f = String(u.indexDateString || "").split("-");   // dd-mm-aaaa
  return { valor: Number(u.value), fecha: f.length === 3 ? f[2] + "-" + f[1] + "-" + f[0] : "" };
}

exports.handler = async function () {
  const valores = {};
  let fecha = "", fuentes = [];
  const user = process.env.BCCH_USER, pass = process.env.BCCH_PASS;

  if (user && pass) {
    await Promise.all(Object.keys(SERIES).map(async (cod) => {
      try { const v = await serieBCCh(SERIES[cod], user, pass); if (v) { valores[cod] = v.valor; if (cod === "USD") fecha = v.fecha; } } catch (e) {}
    }));
    if (Object.keys(valores).length) fuentes.push("Banco Central de Chile");
  }
  if (!valores.USD || !valores.EUR || !valores.UF) {
    try {
      const j = await (await fetch("https://mindicador.cl/api")).json();
      if (!valores.USD && j.dolar) { valores.USD = j.dolar.valor; fecha = String(j.dolar.fecha || "").slice(0, 10); }
      if (!valores.EUR && j.euro) valores.EUR = j.euro.valor;
      if (!valores.UF && j.uf) valores.UF = j.uf.valor;
      fuentes.push("Banco Central de Chile (vía mindicador.cl)");
    } catch (e) {}
  }
  const faltan = ["ARS", "PEN", "COP", "MXN"].filter((c) => !valores[c]);
  if (faltan.length) {
    try {
      const j = await (await fetch("https://open.er-api.com/v6/latest/CLP")).json();
      faltan.forEach((c) => { const x = j && j.rates && Number(j.rates[c]); if (x > 0) valores[c] = 1 / x; });
      fuentes.push("open.er-api.com (" + faltan.join(", ") + ")");
    } catch (e) {}
  }
  if (!valores.USD) return respuesta(502, { error: "No se pudo obtener el valor del día." });
  return respuesta(200, { fecha: fecha || dia(new Date()), fuente: fuentes.join(" · "), valores });
};
