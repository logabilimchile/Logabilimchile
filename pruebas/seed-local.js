// Solo para el servidor de pruebas sin nube (localhost:5512). Se inyecta en index.html y base-de-datos.html.
// Crea la cuenta de negocio de prueba en el navegador que abre la página; si ya existe, no hace nada.
(function () {
  var RUT = "15.834.297-9", CLAVE = "48267", CORREO = "pruebasendesarrollo1@gmail.com";
  function crear(intentos) {
    if (!window.CREDI_DB || !CREDI_DB.registrarNegocio) {
      if (intentos > 100) return;
      return setTimeout(function () { crear(intentos + 1); }, 200);
    }
    CREDI_DB.nuevoIdNegocio().then(function (id) {
      return CREDI_DB.registrarNegocio({ id: String(id), rut: RUT, nombre: "Cuenta de Prueba", correo: CORREO, telefono: "+56 9 1234 5678", clave: CLAVE });
    }).then(function () { console.log("[seed-local] Cuenta de prueba creada"); },
            function (e) { console.log("[seed-local] " + (e && e.message)); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { crear(0); });
  else crear(0);
})();
