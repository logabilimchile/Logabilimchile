// ===== Analizador de !important de CREDIBARRIO (se corre dentro del navegador) =====
// Herramienta de taller: NO se publica (vive fuera de sitio-web).
// Para cada sección del menú, cada elemento y cada propiedad, calcula qué declaración gana hoy (la cascada de CSS) y si una
// declaración con !important seguiría ganando sin él. Rivales que se consideran aunque hoy no se apliquen: las reglas de
// :hover/:focus/:active (el elemento podría estar en ese estado), las de otros anchos de pantalla (@media) y las del modo
// oscuro manual ([data-theme]). Así un !important solo se marca como «sobra» si en ninguna situación hace falta.
// Uso: pega el archivo en la consola y luego:  await IMPORTANTES.analizar()   (acumula en window.IMPORTANTES.datos)
// Resultado: IMPORTANTES.resultado() → { "css/15-renovacion.css": { "<n.º de regla>": { necesarias: [...], vistas: [...] } } }
(function () {
  var ESTADO = /:(hover|focus|focus-visible|focus-within|active|visited|target)\b/g;
  var PSEUDO_EL = /::|:(before|after|first-line|first-letter|placeholder|marker|selection)\b/i;
  function espera(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  // ----- Especificidad [ids, clases, tipos] -----
  function partirComa(s) { var out = [], d = 0, ini = 0; for (var i = 0; i < s.length; i++) { var c = s[i]; if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; else if (c === "," && !d) { out.push(s.slice(ini, i).trim()); ini = i + 1; } } out.push(s.slice(ini).trim()); return out.filter(Boolean); }
  function sumar(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mayor(a, b) { for (var i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i] ? a : b; return a; }
  function espec(sel) {
    var r = [0, 0, 0], i = 0;
    while (i < sel.length) {
      var c = sel[i];
      if (c === "#") { r[0]++; i++; while (i < sel.length && /[\w-]/.test(sel[i])) i++; }
      else if (c === ".") { r[1]++; i++; while (i < sel.length && /[\w-]/.test(sel[i])) i++; }
      else if (c === "[") { r[1]++; var d = 1; i++; while (i < sel.length && d) { if (sel[i] === "[") d++; else if (sel[i] === "]") d--; i++; } }
      else if (c === ":") {
        var el = sel[i + 1] === ":"; i += el ? 2 : 1; var n = ""; while (i < sel.length && /[\w-]/.test(sel[i])) n += sel[i++];
        var arg = null; if (sel[i] === "(") { var d2 = 1, ini = ++i; while (i < sel.length && d2) { if (sel[i] === "(") d2++; else if (sel[i] === ")") d2--; i++; } arg = sel.slice(ini, i - 1); }
        if (el || /^(before|after|first-line|first-letter)$/.test(n)) r[2]++;
        else if (n === "where") {}
        else if (/^(not|is|has|matches)$/.test(n) && arg != null) { var m = [0, 0, 0]; partirComa(arg).forEach(function (a) { m = mayor(m, espec(a)); }); r = sumar(r, m); }
        else r[1]++;
      }
      else if (/[a-zA-Z*]/.test(c)) { var t = ""; while (i < sel.length && /[\w*-]/.test(sel[i])) t += sel[i++]; if (t !== "*") r[2]++; }
      else i++;
    }
    return r;
  }
  function cmpEsp(a, b) { for (var i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }
  // ----- Reglas de las hojas del sitio, en orden de la cascada -----
  function reglas() {
    var out = [];
    [].forEach.call(document.styleSheets, function (sh) {
      var href = sh.href || ""; var m = /\/(css\/[^/?#]+\.css)/.exec(href); if (!m) return;
      var n = 0;
      (function recorrer(lista, activa) {
        [].forEach.call(lista, function (r) {
          if (r.type === 1) {   // regla de estilo
            var props = [];
            for (var k = 0; k < r.style.length; k++) { var p = r.style[k]; props.push({ p: p, imp: r.style.getPropertyPriority(p) === "important" }); }
            out.push({ hoja: m[1], idx: n++, sel: r.selectorText, activa: activa, props: props, partes: partirComa(r.selectorText).map(function (s) { return { s: s, esp: espec(s) }; }) });
          } else if (r.type === 4) recorrer(r.cssRules, activa && matchMedia(r.media.mediaText).matches);   // @media
          else if (r.type === 12) recorrer(r.cssRules, activa && CSS.supports(r.conditionText));          // @supports
        });
      })(sh.cssRules, true);
    });
    out.forEach(function (r, i) { r.orden = i; });
    return out;
  }
  function seguroMatch(el, s) { try { return el.matches(s); } catch (e) { return false; } }
  // Selector «posible»: sin estados (:hover…) ni condiciones de tema, para saber si podría aplicarse en otra situación
  function posible(s) { return s.replace(ESTADO, "").replace(/\[data-theme(=["']?[\w-]+["']?)?\]/g, "").replace(/:(not)\(\s*\)/g, "").trim() || "*"; }
  var datos = { vistas: {}, necesarias: {}, vistasAlgunaVez: {} };
  // Analiza la página tal como está ahora (una sección)
  function analizarAhora(R) {
    var porEl = new Map();
    R.forEach(function (r) {
      r.partes.forEach(function (pt) {
        if (PSEUDO_EL.test(pt.s)) return;   // reglas de ::before/::after: no compiten con el elemento
        var conEstado = ESTADO.test(pt.s); ESTADO.lastIndex = 0;
        var sel = posible(pt.s), els;
        try { els = document.querySelectorAll(sel); } catch (e) { return; }
        var aplicaHoy = r.activa && !conEstado && sel === pt.s;
        [].forEach.call(els, function (el) {
          if (aplicaHoy && !seguroMatch(el, pt.s)) return;
          var m = porEl.get(el); if (!m) porEl.set(el, m = {});
          r.props.forEach(function (pr) { (m[pr.p] = m[pr.p] || []).push({ r: r, esp: pt.esp, imp: pr.imp, hoy: aplicaHoy }); });
        });
      });
    });
    porEl.forEach(function (m, el) {
      Object.keys(m).forEach(function (p) {
        var l = m[p], inline = el.style && el.style.getPropertyValue(p), inlineImp = inline && el.style.getPropertyPriority(p) === "important";
        l.forEach(function (d) {
          if (!d.imp || !d.hoy) return;
          var k = d.r.hoja + "#" + d.r.idx + "#" + p;
          datos.vistasAlgunaVez[k] = 1;
          // Sin su !important, ¿seguiría ganando contra todos los rivales posibles?
          var pierde = !!inline && !inlineImp;   // un estilo en línea normal le ganaría
          l.forEach(function (o) {
            if (o === d || pierde) return;
            if (o.imp) { pierde = true; return; }   // otro !important (de cualquier situación) le ganaría
            var c = cmpEsp(o.esp, d.esp);
            if (c > 0 || (c === 0 && o.r.orden > d.r.orden)) pierde = true;
          });
          if (pierde) datos.necesarias[k] = 1;
        });
      });
    });
  }
  async function analizar() {
    var R = reglas(), ids = [].map.call(document.querySelectorAll("#perfil-menu [data-perfil]"), function (a) { return a.getAttribute("data-perfil"); });
    var vista = (innerWidth < 760 ? "telefono" : "computador") + "-" + (matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro");
    for (var i = 0; i < ids.length; i++) { try { window.CREDI_IR("perfil-" + ids[i]); } catch (e) {} await espera(300); analizarAhora(R); }
    datos.vistas[vista] = ids.length;
    return { vista: vista, secciones: ids.length, reglas: R.length, vistas: Object.keys(datos.vistasAlgunaVez).length, necesarias: Object.keys(datos.necesarias).length };
  }
  // Lo que sobra: !important vistos en uso y que en ninguna situación hicieron falta
  function resultado() {
    var out = {};
    Object.keys(datos.vistasAlgunaVez).forEach(function (k) {
      var p = k.split("#"), h = p[0], idx = p[1], prop = p.slice(2).join("#");
      var o = (out[h] = out[h] || {}), x = (o[idx] = o[idx] || { sobran: [], necesarias: [] });
      (datos.necesarias[k] ? x.necesarias : x.sobran).push(prop);
    });
    return out;
  }
  window.IMPORTANTES = { analizar: analizar, resultado: resultado, datos: datos, espec: espec };
})();
