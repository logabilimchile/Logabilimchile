(function () {
  // El sitio tiene un solo aspecto base: claro, con el color de marca #0096C7 (no hay paletas)
  document.documentElement.setAttribute("data-credi-tema", "light");
  document.documentElement.setAttribute("data-credi-color", "azul");
  // 11-nov-2026 · Configuración › Mi cuenta › Personalización: modo claro / oscuro / automático y menú a la izquierda
  // o a la derecha. Se aplica antes de dibujar la página para que no parpadee (js/perfil.js lo cambia en vivo).
  var modo = "claro", lado = "izquierda";
  try { modo = localStorage.getItem("credi_modo") || "claro"; lado = localStorage.getItem("credi_menu_lado") || "izquierda"; } catch (e) {}
  var oscuro = modo === "oscuro" || (modo === "auto" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-credi-modo", oscuro ? "oscuro" : "claro");
  document.documentElement.setAttribute("data-menu-lado", lado === "derecha" ? "derecha" : "izquierda");
  // (01-dic-2026) Color de la interfaz elegido en Personalización (azul, rosado, amarillo, verde o morado)
  try { var ac = localStorage.getItem("credi_acento"); if (/^(rosado|amarillo|verde|morado)$/.test(ac || "")) document.documentElement.setAttribute("data-credi-acento", ac); } catch (e) {}
  try { if (localStorage.getItem("credi_notif_modo") === "basico") document.documentElement.classList.add("notif-basico"); } catch (e) {}
  // (02-dic-2026, pedido del dueño) Pantalla inicial azul con el logo y «Versión 1.1» (#arranque-marca en index.html,
  // sección 63 de css/15-renovacion.css). Sale una vez por visita (al abrir la app o el sitio), en todos los modos:
  //   · teléfono, tablet y app (≤839 px): primero solo el isotipo y después el logo completo, 2 s cada uno más 0,8 s de
  //     cambio fluido entre los dos (04-dic-2026). En la app el isotipo es el mismo de la pantalla del sistema Android, así
  //     que se ven como una sola pantalla (antes había una del medio con el isotipo más grande);
  //   · computador (≥840 px): primero el logo y después el logo con «Sistemas Empresariales», 2,5 + 2,5 = 5 segundos.
  try {
    if (document.getElementById && !sessionStorage.getItem("credi_presentacion") && !/[?&]sin-presentacion\b/.test(location.search)) {
      sessionStorage.setItem("credi_presentacion", "1");
      var raiz = document.documentElement;
      var movil = !!window.Capacitor || (window.matchMedia && window.matchMedia("(max-width: 839px)").matches);
      var total = movil ? 4800 : 5000;
      raiz.setAttribute("data-presentacion", movil ? "movil" : "pc");
      if (window.Capacitor) raiz.setAttribute("data-presentacion-app", "");
      var tc = document.querySelector('meta[name="theme-color"]'), tcAntes = tc ? tc.getAttribute("content") : "";
      if (tc) tc.setAttribute("content", "#1866E2");
      setTimeout(function () {
        var capa = document.getElementById("arranque-marca");
        if (capa) capa.classList.add("am-saliendo");
        setTimeout(function () {
          raiz.removeAttribute("data-presentacion"); raiz.removeAttribute("data-presentacion-app");
          // La franja del reloj vuelve al color que tenía (si nadie la cambió mientras tanto)
          if (tc && tc.getAttribute("content") === "#1866E2" && tcAntes) tc.setAttribute("content", tcAntes);
          if (capa && capa.parentNode) capa.parentNode.removeChild(capa);
        }, 380);
      }, total);
    }
  } catch (e) { document.documentElement.removeAttribute("data-presentacion"); }
  // (04-dic-2026) En la app, la pantalla azul del sistema Android sigue puesta hasta que la página ya se dibujó
  // (android-app/capacitor.config.json, launchAutoHide: false): así no se ve un destello gris entre las dos.
  try {
    var splash = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SplashScreen;
    if (splash) {
      var ocultar = function () { try { splash.hide({ fadeOutDuration: 150 }); } catch (e) {} };
      requestAnimationFrame(function () { requestAnimationFrame(ocultar); });
      setTimeout(ocultar, 3000);   // por si la página tarda en dibujarse (sin internet para las letras)
    }
  } catch (e) {}
  // (29-nov-2026) Al refrescar estando en el perfil, la página espera a la nube antes de dibujar el perfil y mientras
  // tanto se veía el inicio. Con la sesión abierta (misma regla de 3 días de js/db.js) se tapa el inicio desde el
  // primer instante; js/navegacion.js quita la marca apenas muestra la vista que corresponde.
  try {
    var s = JSON.parse(localStorage.getItem("credi_sesion_activa") || "null"), h = location.hash;
    // (02-dic-2026, punto 8) Sin «mantener sesión», la sesión solo sigue si esta pestaña o la app no se han cerrado (js/db.js)
    var viva = true; try { viva = s && s.mantener === false ? sessionStorage.getItem("credi_sesion_viva") === "1" : true; } catch (e) {}
    if (s && s.id && viva && Date.now() - (s.ultimo || 0) <= 3 * 86400000 && (h === "" || h === "#" || /^#perfil/.test(h))) {
      document.documentElement.setAttribute("data-arranque", "perfil");
      // (30-nov-2026, auditoría caso 10) Con sesión abierta, el perfil se empieza a descargar desde el primer instante
      var pre = document.createElement("link"); pre.rel = "preload"; pre.as = "script"; pre.href = "js/perfil.js"; document.head.appendChild(pre);
      // (29-nov-2026) La franja del reloj va del gris del esqueleto de carga desde el primer instante (no azul)
      var mt = document.querySelector('meta[name="theme-color"]');
      if (mt && !oscuro) mt.setAttribute("content", "#F4F5F8");
    }
  } catch (e) {}
})();
