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
  try { if (localStorage.getItem("credi_notif_modo") === "basico") document.documentElement.classList.add("notif-basico"); } catch (e) {}
})();
