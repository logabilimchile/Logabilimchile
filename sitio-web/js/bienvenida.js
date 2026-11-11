// ===== Pantalla de bienvenida (5 s), minimalista =====
// Saludo y logo al centro; el logo se pliega como origami en un avión de papel azul que despega,
// mientras el fondo se vuelve transparente y deja ver el sitio al que se entra.
// Se muestra una vez por visita (pestaña): al recargar no se repite. Mientras dura, la página no se desplaza.
(function () {
  var b = document.getElementById("bienvenida");
  if (!b) return;
  var clave = "credi_bienvenida_" + (b.getAttribute("data-lugar") || "sitio"), vista = false;
  try { vista = sessionStorage.getItem(clave) === "1"; } catch (e) {}
  if (vista) { b.remove(); return; }
  try { sessionStorage.setItem(clave, "1"); } catch (e) {}

  var h = new Date().getHours(), saludo = h >= 5 && h < 12 ? "Buenos días" : (h >= 12 && h < 20 ? "Buenas tardes" : "Buenas noches");
  var sub = (b.getAttribute("data-sub") || "").replace(/[<>&]/g, "");

  b.innerHTML =
    '<div class="bv-fondo"></div>' +
    '<div class="bv-centro">' +
      '<p class="bv-saludo">' + saludo + '</p>' +
      '<div class="bv-pliegue"><div class="bv-logo"></div></div>' +
      (sub ? '<p class="bv-sub">' + sub + '</p>' : '') +
    '</div>' +
    // Estela del vuelo (línea punteada que se dibuja detrás del avión)
    '<svg class="bv-estela" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 50 C 58 60, 70 52, 80 34 S 98 4, 112 -8"/></svg>' +
    // Avión de papel: cada cara se «pliega» por separado
    '<div class="bv-vuelo"><svg class="bv-avion" viewBox="0 0 120 72" aria-hidden="true">' +
      '<path class="ala-1" d="M2 34 L118 4 L44 44 Z"/>' +
      '<path class="ala-2" d="M2 34 L44 44 L34 54 Z"/>' +
      '<path class="quilla" d="M44 44 L118 4 L58 68 Z"/>' +
      '<path class="pliegue" d="M44 44 L118 4"/>' +
    '</svg></div>';

  document.documentElement.classList.add("con-bienvenida");
  // Desde que el avión despega ya se puede usar la página que queda detrás
  setTimeout(function () { b.classList.add("bv-libre"); document.documentElement.classList.remove("con-bienvenida"); }, 3300);
  setTimeout(function () { b.remove(); document.documentElement.classList.remove("con-bienvenida"); }, 5000);
})();
