// TEMPORAL de taller: BORRAR. Calcula en el navegador qué !important se quitan (no se publica)
(function(){ var module={exports:null};
// Parser mínimo de CSS: devuelve bloques de primer nivel { tipo: "regla"|"at", sel, cuerpo, ini, fin, hijos }
var fs=null;
function bloques(s, base) {
  const out = []; let i = 0;
  while (i < s.length) {
    // saltar espacios y comentarios
    const m = /^(\s+|\/\*[\s\S]*?\*\/)/.exec(s.slice(i)); if (m) { i += m[0].length; continue; }
    const llave = s.indexOf("{", i), pc = s.indexOf(";", i);
    if (llave < 0) break;
    if (pc >= 0 && pc < llave) { out.push({ tipo: "stmt", texto: s.slice(i, pc + 1), ini: base + i, fin: base + pc + 1 }); i = pc + 1; continue; }
    let d = 0, k = llave, enCom = false, enStr = null;
    for (; k < s.length; k++) {
      const c = s[k];
      if (enCom) { if (c === "*" && s[k + 1] === "/") { enCom = false; k++; } continue; }
      if (enStr) { if (c === "\\") { k++; continue; } if (c === enStr) enStr = null; continue; }
      if (c === "/" && s[k + 1] === "*") { enCom = true; k++; continue; }
      if (c === '"' || c === "'") { enStr = c; continue; }
      if (c === "{") d++; else if (c === "}") { d--; if (!d) break; }
    }
    const sel = s.slice(i, llave).trim(), cuerpo = s.slice(llave + 1, k);
    const b = { tipo: sel.startsWith("@") ? "at" : "regla", sel, cuerpo, ini: base + i, fin: base + k + 1 };
    if (b.tipo === "at" && /^@(media|supports)/.test(sel)) b.hijos = bloques(cuerpo, base + llave + 1);
    out.push(b); i = k + 1;
  }
  return out;
}
module.exports = bloques;
if (false) {
  for (const f of process.argv.slice(2)) {
    const s = fs.readFileSync(f, "utf8"), bl = bloques(s, 0); let n = 0, nm = 0;
    bl.forEach(b => { if (b.tipo === "regla" && /contraido/.test(b.sel)) n++; if (b.hijos) b.hijos.forEach(h => { if (h.tipo === "regla" && /contraido/.test(h.sel)) nm++; }); });
    console.log(f, "reglas:", n, "en @media:", nm, "total bloques:", bl.length);
  }
}
var bloques = module.exports;
var norm = function (s) { return String(s).replace(/\/\*[\s\S]*?\*\//g, "").replace(/["'\s]/g, "").toLowerCase().replace(/\*(?=[:.\[#])/g, "").replace(/\(even\)/g, "(2n)").replace(/\(odd\)/g, "(2n+1)"); };
function decls(cuerpo) { var out = [], d = 0, ini = 0, str = null; for (var i = 0; i <= cuerpo.length; i++) { var c = cuerpo[i];
  if (str) { if (c === str && cuerpo[i - 1] !== "\\") str = null; continue; } if (c === '"' || c === "'") { str = c; continue; }
  if (c === "(") d++; else if (c === ")") d--; if ((c === ";" && d === 0) || i === cuerpo.length) { out.push({ ini: ini, fin: i, texto: cuerpo.slice(ini, i) }); ini = i + 1; } } return out; }
window.QUITAR_IMP = async function (reglas, resultado, longhands) {
  var cortes = {}, resumen = {};
  for (var hoja in reglas) {
    var s = await (await fetch("/" + hoja + "?" + Date.now())).text(), bl = bloques(s, 0), lista = [];
    (function aplanar(bs) { bs.forEach(function (b) { if (b.tipo === "regla") lista.push(b); else if (b.hijos) aplanar(b.hijos); }); })(bl);
    var dom = reglas[hoja];
    if (lista.length !== dom.length) { resumen[hoja] = "NO SE TOCA: " + lista.length + " vs " + dom.length + " reglas"; continue; }
    var malas = []; lista.forEach(function (b, i) { if (norm(b.sel) !== norm(dom[i])) malas.push(i); });
    if (malas.length) { resumen[hoja] = "NO SE TOCA: " + malas.length + " selectores distintos (ej. «" + lista[malas[0]].sel.slice(0, 50) + "» / «" + dom[malas[0]].slice(0, 50) + "»)"; continue; }
    var res = resultado[hoja] || {}, c = [];
    lista.forEach(function (b, i) { var r = res[i]; if (!r) return; var so = new Set(r.sobran), ne = new Set(r.necesarias), ab = s.indexOf("{", b.ini);
      decls(s.slice(ab + 1, b.fin - 1)).forEach(function (dc) {
        var limpio = dc.texto.replace(/\/\*[\s\S]*?\*\//g, ""), p = limpio.indexOf(":");
        if (p < 0 || !/!\s*important\s*$/i.test(limpio.trim()) || /\/\*/.test(dc.texto)) return;
        var prop = limpio.slice(0, p).trim().toLowerCase(), lh = longhands[prop] && longhands[prop].length ? longhands[prop] : [prop];
        if (lh.every(function (x) { return so.has(x) && !ne.has(x); })) { var m = /\s*!\s*important(\s*)$/i.exec(dc.texto), a = ab + 1 + dc.ini + m.index; c.push([a, a + m[0].length - m[1].length]); }
      }); });
    cortes[hoja] = c; resumen[hoja] = c.length;
  }
  return { cortes: cortes, resumen: resumen };
};
})();
