// ===== Pantalla de inicio: azul a pantalla completa con el logo =====
// (12-nov-2026) Reemplaza a la bienvenida animada de 5 s (saludo + avión de papel). Es la misma imagen que muestra el
// teléfono al tocar el ícono de la app instalada (fondo azul #111184 con el logo), pero ocupando toda la pantalla:
// así la pantalla del sistema y esta se ven como una sola, y luego aparece la página o el perfil, según el caso.
// Dura 7 segundos y se muestra una vez por visita (pestaña).
(function () {
  var b = document.getElementById("bienvenida");
  if (!b) return;
  var clave = "credi_bienvenida_" + (b.getAttribute("data-lugar") || "sitio"), vista = false;
  try { vista = sessionStorage.getItem(clave) === "1"; } catch (e) {}
  if (vista) { b.remove(); return; }
  try { sessionStorage.setItem(clave, "1"); } catch (e) {}

  // (14-nov-2026) El logo ya no es una imagen fija: se dibuja en vector y cobra vida. Es un ojo (párpados arriba y abajo,
  // anillo al centro): se traza, la pupila mira a los lados, parpadea y queda «respirando» con ondas de luz. Debajo
  // aparecen las letras de la marca y el lema, y abajo una barra muestra cuánto falta. Tocar en cualquier parte entra
  // de inmediato. Con «reducir movimiento» activado en el teléfono, se ve quieto.
  var sub = b.getAttribute("data-sub") || "";
  var letras = "CREDIBARRIO".split("").map(function (l, i) { return '<span style="--i:' + i + '">' + l + '</span>'; }).join("");
  // (14-nov-2026, 3.ª versión, «de cine») Un vórtice de luz con partículas gira y colapsa en un destello; del destello
  // nace el logo, que es un ojo real: el anillo blanco es el blanco del ojo y en su centro hay un iris con fibras,
  // anillo oscuro en el borde, pupila con borde suave y reflejos de luz. Los paréntesis son los párpados: se deslizan
  // sobre el ojo (el de arriba hace casi todo el movimiento, como en un ojo de verdad). El ojo despierta lento, la pupila
  // se contrae con la luz, mira con pequeños saltos y parpadea. La «cámara» se acerca de a poco con un enfoque que se aclara.
  // Solo se animan posición, escala y transparencia, para que se vea fluido también en teléfonos sencillos.
  var fibras = "", colores = ["#7DD3FC", "#38BDF8", "#1E40AF", "#22D3EE", "#93C5FD", "#0B1B4D"];
  for (var k = 0; k < 110; k++) {
    var ang = (k / 110) * Math.PI * 2 + Math.sin(k * 7.3) * 0.05, r1 = 21 + (k * 13 % 7), r2 = 50 + (k * 5 % 8);
    fibras += '<line x1="' + (256 + Math.cos(ang) * r1).toFixed(1) + '" y1="' + (256 + Math.sin(ang) * r1).toFixed(1) + '" x2="' + (256 + Math.cos(ang) * r2).toFixed(1) + '" y2="' + (256 + Math.sin(ang) * r2).toFixed(1) +
      '" stroke="' + colores[k % colores.length] + '" stroke-opacity="' + (0.25 + (k * 37 % 50) / 100).toFixed(2) + '" stroke-width="' + (0.8 + (k % 3) * 0.6).toFixed(1) + '"/>';
  }
  var particulas = "";
  for (var pi = 0; pi < 16; pi++) particulas += '<i class="bv-part" style="--a:' + (pi * 22.5) + 'deg;--r:' + (120 + (pi * 37 % 90)) + 'px;--t:' + (0.05 * (pi % 5)).toFixed(2) + 's"></i>';
  b.innerHTML = '<div class="bv-fondo-anim" aria-hidden="true"><i></i><i></i><i></i></div>' +
    '<div class="bv-centro"><div class="bv-logo-caja"><div class="bv-camara">' +
      '<span class="bv-vortice" aria-hidden="true"></span><span class="bv-vortice bv-v2" aria-hidden="true"></span><span class="bv-particulas" aria-hidden="true">' + particulas + '</span>' +
      '<span class="bv-destello" aria-hidden="true"></span><span class="bv-halo" aria-hidden="true"></span>' +
      '<svg class="bv-logo" viewBox="0 0 512 512" aria-hidden="true"><defs>' +
        '<radialGradient id="bv-g-iris" cx="256" cy="256" r="58" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#06102E"/><stop offset=".3" stop-color="#0E2A6B"/><stop offset=".48" stop-color="#1D4ED8"/><stop offset=".72" stop-color="#38BDF8"/><stop offset=".9" stop-color="#1E3A8A"/><stop offset="1" stop-color="#070D2E"/></radialGradient>' +
        '<radialGradient id="bv-g-pupila" cx="256" cy="256" r="20" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000"/><stop offset=".78" stop-color="#01020A"/><stop offset="1" stop-color="#0A1640" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="bv-g-piel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D9E1FF"/></linearGradient>' +
        '<radialGradient id="bv-g-blanco" cx="256" cy="232" r="110" gradientUnits="userSpaceOnUse"><stop offset=".55" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9D4F5"/></radialGradient>' +
        '<clipPath id="bv-c-apertura"><rect class="bv-ap" x="110" y="140" width="292" height="232"/></clipPath>' +
        '<clipPath id="bv-c-hueco"><circle cx="256" cy="256" r="54"/></clipPath></defs>' +
      '<g class="bv-globo" clip-path="url(#bv-c-apertura)">' +
        '<circle class="bv-anillo" cx="256" cy="256" r="80"/>' +
        '<g clip-path="url(#bv-c-hueco)"><g class="bv-mirada"><circle cx="256" cy="256" r="60" fill="url(#bv-g-iris)"/><g class="bv-fibras">' + fibras + '</g>' +
          '<circle cx="256" cy="256" r="25" fill="none" stroke="#BAE6FD" stroke-opacity=".18" stroke-width="2" stroke-dasharray="3 4"/>' +
          '<circle class="bv-pupila" cx="256" cy="256" r="20" fill="url(#bv-g-pupila)"/></g>' +
          '<circle cx="256" cy="256" r="54" fill="none" stroke="#040824" stroke-opacity=".75" stroke-width="7"/>' +
          '<ellipse cx="240" cy="238" rx="9" ry="6" fill="#FFFFFF" fill-opacity=".92" transform="rotate(-25 240 238)"/><circle cx="271" cy="272" r="3" fill="#FFFFFF" fill-opacity=".55"/></g>' +
        '<path class="bv-sombra" d="M150 176 Q256 116 362 176" fill="none" stroke="#050A30" stroke-opacity=".28" stroke-width="30"/>' +
      '</g>' +
      '<path class="bv-arco bv-a1" d="M150 154 Q256 92 362 154"/><path class="bv-arco bv-a2" d="M150 358 Q256 420 362 358"/></svg></div></div>' +
      '<p class="bv-marca" aria-hidden="true">' + letras + '</p>' + (sub ? '<p class="bv-sub">' + sub + '</p>' : '') + '</div>';
  // (15-nov-2026) Sin barra de tiempo ni «Toca para entrar»: la entrada es corta y pasa sola, como en las apps de banco.
  document.documentElement.classList.add("con-bienvenida");
  // La barra del teléfono también queda azul mientras dura
  var meta = document.querySelector('meta[name="theme-color"]'), colorAntes = meta ? meta.getAttribute("content") : null;
  if (meta) meta.setAttribute("content", "#111184");

  var inicio = Date.now(), cerrada = false, DURA = 1800;
  function cerrar() {
    if (cerrada) return; cerrada = true;
    var falta = Math.max(0, DURA - (Date.now() - inicio));
    setTimeout(function () {
      b.classList.add("bv-fuera");
      document.documentElement.classList.remove("con-bienvenida");
      // Si el sitio ya eligió otro color para la barra (modo oscuro), se respeta; si no, vuelve el de antes
      // (14-nov-2026) Dentro del perfil en el teléfono la franja del reloj se queda azul: no se devuelve al color claro
      if (meta && meta.getAttribute("content") === "#111184" && colorAntes &&
          !(document.body.classList.contains("ver-perfil") && window.innerWidth <= 1099)) meta.setAttribute("content", colorAntes);
      setTimeout(function () { b.remove(); }, 380);
    }, falta);
  }
  // (15-nov-2026) La entrada azul dura 1,8 segundos: lo justo para ver el logo y pasar
  var reloj = setTimeout(cerrar, DURA);
  // (14-nov-2026) Un toque en cualquier parte entra de inmediato (no hay que esperar los 7 segundos)
  b.addEventListener("click", function () { clearTimeout(reloj); DURA = 0; cerrar(); });
})();

// ===== Publicidad del propio CREDIBARRIO (14-nov-2026) =====
// Un aviso con aire de tráiler de cine: aparece una sola vez por visita, en la portada si no has iniciado sesión y
// dentro del perfil si ya la iniciaste. Se quita con la ✕ de arriba, con «Ahora no», con Escape o tocando el fondo.
(function () {
  // (15-nov-2026) Se ve una sola vez al día: se guarda el día en que se mostró y no vuelve hasta el día siguiente
  var CLAVE = "credi_publicidad_dia";
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  try { if (localStorage.getItem(CLAVE) === hoy()) return; } catch (e) {}

  function conSesion() { try { return !!(window.CREDI_DB && window.CREDI_DB.haySesion && window.CREDI_DB.haySesion()); } catch (e) { return false; } }
  function enPerfil() { return document.body.classList.contains("ver-perfil"); }
  // Se espera el momento justo: con la entrada azul fuera, sin ventanas abiertas y en el lugar que corresponde
  function momento() {
    if (document.getElementById("bienvenida")) return false;
    if (document.body.classList.contains("ver-registro")) return false;
    if (document.querySelector(".mdl-velo, .cfg-velo, .pn-velo, .cx-envoltura")) return false;
    return conSesion() ? enPerfil() : !enPerfil();
  }
  var intentos = 0, reloj = setInterval(function () {
    if (++intentos > 75) { clearInterval(reloj); return; }
    if (momento()) { clearInterval(reloj); setTimeout(mostrar, 700); }
  }, 400);

  function mostrar() {
    if (document.getElementById("publicidad") || !document.body) return;
    try { localStorage.setItem(CLAVE, hoy()); } catch (e) {}
    var dentro = enPerfil();
    var p = document.createElement("div");
    p.className = "pub"; p.id = "publicidad";
    p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "CREDIBARRIO");
    p.innerHTML =
      '<div class="pub-caja">' +
        '<div class="pub-cine" aria-hidden="true"><span class="pub-orbe o1"></span><span class="pub-orbe o2"></span><span class="pub-haz"></span><span class="pub-grano"></span></div>' +
        '<button type="button" class="pub-x" aria-label="Quitar la publicidad" title="Quitar la publicidad"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<div class="pub-cuerpo">' +
          '<p class="pub-eti">Hecho en Chile, para el barrio</p>' +
          '<div class="pub-logo" role="img" aria-label="CREDIBARRIO"></div>' +
          '<h2 class="pub-tit">Tu negocio, <b>ordenado</b>.</h2>' +
          '<p class="pub-sub">Caja, fiado con firma, inventario, clientes y tienda online en un solo lugar. Claro, simple y pensado para el almacén de la esquina.</p>' +
          '<ul class="pub-chips"><li>Caja y cierres</li><li>Fiado con firma</li><li>Inventario</li><li>Tienda online</li><li>Puntos del barrio</li></ul>' +
          '<div class="pub-acc"><button type="button" class="pub-btn">' + (dentro ? "Ver las novedades" : "Crear mi cuenta") + '</button>' +
            '<button type="button" class="pub-no">Ahora no</button></div>' +
          '<p class="pub-pie">La mejor opción para tu negocio de barrio · <b>innovamos constantemente</b></p>' +
        '</div>' +
      '</div>';
    document.body.appendChild(p);
    requestAnimationFrame(function () { p.classList.add("pub-entra"); });
    function cerrar() {
      document.removeEventListener("keydown", tecla, true);
      p.classList.remove("pub-entra"); p.classList.add("pub-sale");
      setTimeout(function () { p.remove(); }, 420);
    }
    function tecla(e) { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }
    document.addEventListener("keydown", tecla, true);
    p.addEventListener("click", function (e) {
      if (e.target === p || e.target.closest(".pub-x, .pub-no")) { cerrar(); return; }
      if (!e.target.closest(".pub-btn")) return;
      cerrar();
      if (window.CREDI_IR) window.CREDI_IR(dentro ? "blog" : "registrar-negocio");
    });
    setTimeout(function () { var x = p.querySelector(".pub-x"); if (x) x.focus({ preventScroll: true }); }, 500);
  }
})();
