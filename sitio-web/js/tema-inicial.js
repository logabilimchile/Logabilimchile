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
  // (29-nov-2026) Al refrescar estando en el perfil, la página espera a la nube antes de dibujar el perfil y mientras
  // tanto se veía el inicio. Con la sesión abierta (misma regla de 3 días de js/db.js) se tapa el inicio desde el
  // primer instante; js/navegacion.js quita la marca apenas muestra la vista que corresponde.
  try {
    var s = JSON.parse(localStorage.getItem("credi_sesion_activa") || "null"), h = location.hash;
    if (s && s.id && Date.now() - (s.ultimo || 0) <= 3 * 86400000 && (h === "" || h === "#" || /^#perfil/.test(h))) {
      document.documentElement.setAttribute("data-arranque", "perfil");
      // (30-nov-2026, auditoría caso 10) Con sesión abierta, el perfil se empieza a descargar desde el primer instante
      var pre = document.createElement("link"); pre.rel = "preload"; pre.as = "script"; pre.href = "js/perfil.js"; document.head.appendChild(pre);
      // (29-nov-2026) La franja del reloj va del gris del esqueleto de carga desde el primer instante (no azul)
      var mt = document.querySelector('meta[name="theme-color"]');
      if (mt && !oscuro) mt.setAttribute("content", "#F4F5F8");
    }
  } catch (e) {}
})();
