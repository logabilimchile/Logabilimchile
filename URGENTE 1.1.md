# URGENTE 1.1 · Arreglos pendientes de Logabilim

Anotado el 5-dic-2026, de madrugada, para continuar al día siguiente.

## Qué subir (actualizado 5-dic, noche)

- **Página:** subir a Netlify la carpeta **`sitio-web`** (o `versiones\v75\pagina`, que es la misma). Es la **v129** (`sw.js`), guardada como **v75**:
  - Menú lateral: se quitó el bloque de tipo de cuenta, negocio y Configuración de arriba; Configuración queda al final del menú en web, app, móvil y tablet.
  - Encabezado: botón «Cambiar de cuenta» a la derecha de la foto de la cuenta, solo cuando hay más de dos negocios.
  - Incluye también lo de la v128 (perfil más rápido y arreglo de la pérdida de datos, probado con la nube real; guardada antes como v74).
- **App:** `android-app\Logabilim.apk` (igual a `versiones\v75\app\Logabilim.apk`), v129.
- **Cuentas demo** (ya están en la nube, funcionan con cualquier versión):
  - Negocio Minimarket Lola: RUT 8.274.916-0, clave 8274916.
  - Clienta Alicy: RUT 9.150.384-0, clave 9150384.
  - Detalle en `privado\cuentas-demo-minimarket-lola.txt`.

## 1. Pérdida de datos con muchos guardados seguidos (db.js) · PRIMERO

**Qué pasa.** Al crear la cuenta demo, varios guardados hechos muy seguidos se perdieron mientras subía el historial grande:

- arqueos de caja,
- gastos,
- meta de ventas,
- compras y abonos de clientes,
- cuenta y foto de la clienta.

La pantalla decía que todo estaba guardado (0 pendientes, sin error). En el uso normal (una venta, un abono) no se ha visto, pero un negocio que trabaje rápido en dos cajas podría perder datos sin aviso.

**Pistas.**

- En la nube real, una transacción falló con «failed-precondition» al guardar los avisos del negocio en partes. Ese error no se reintenta y se guarda por otro camino que puede pisar lo anterior.
- Hipótesis:
  - Un aviso viejo de la nube pisa en la memoria un cambio que todavía va en camino.
  - Una transacción lee la nube antes de que llegue un guardado anterior, y entonces da por «borrado» lo que aún no sube.

**Ya hecho.**

- Escenario 8 «Ráfaga de guardados» en `pruebas\nube-simultanea.prueba.js`.
- La nube simulada ahora envía las escrituras en fila y con demora según el tamaño.
- Se pasó a su propia sesión: «Pérdida de datos en ráfagas de guardados (db.js)». Su avance va abajo, en «Estado de la sesión de db.js».

**Falta.**

1. Reproducir la pérdida en la prueba.
2. Corregir db.js: una fila de envíos por documento y no aceptar avisos viejos mientras hay un envío propio en curso.
3. Correr todas las pruebas.
4. Probar con la nube real (localhost:5510) sin borrar la cuenta demo.
5. Publicar v128.

## 2. Lag al iniciar: carga gradual con esqueleto gris · DESPUÉS DEL 1

**Medición (5-dic).** El perfil aparece a los **7–8 segundos**.

- 2,5–5 s se van en descargar los programas del sitio (Firebase, letras, perfil.js de 2 MB).
- Unos 3 s más se van en esperar **toda la base de datos** de la nube (3,4 MB con todos los negocios y clientes).
- El navegador casi no se traba: el tiempo es de espera.
- En el teléfono ya se ve el esqueleto gris. En el computador no se ve nada mientras tanto.

**Plan, en orden:**

1. **Esqueleto gris también en el computador.** Menú lateral y tarjetas del resumen en gris con brillo, desde el primer instante. Archivos: `index.html` `#arranque-esq` y `css/02-registro.css`.
2. **Mostrar el perfil al tiro con la copia guardada en el equipo** y actualizarlo cuando llegue la nube, como las apps de bancos y tiendas. Toca `db.js` (`listo`).
3. **Descargar solo los datos del negocio o cliente que entra**, no la base entera. Es lo que más acelera y además es más seguro. Toca `db.js`.
4. **Ojo:** la copia local de la base ya pesa 3,4 MB y el navegador permite unos 5 MB. Con el punto 3 se resuelve. Si no, la copia se dejaría de guardar sin aviso cuando crezca.

## 3. Rendimiento: lag del perfil en uso (5-dic, tarde) · HECHO, SIN PUBLICAR

**Causa medida.** Cada lectura de la base copiaba la base entera dos veces (~300 ms con 3,4 MB). El perfil hacía decenas por cada aviso de la nube y cada pocos segundos sin uso. El latido de cada cliente (cada 30 s) llegaba a todos los equipos y los hacía recalcular.

**Hecho** (en `db.js` y `perfil.js`, sin commit, mezclado con el arreglo del punto 1):

- Lectura perezosa en `leerBD`: cada documento se copia solo si se usa. `guardarBD` salta lo no tocado.
- Lecturas frecuentes directas de la memoria: conexión, avisos, pedidos, `miCuenta`, `sesionActual` y `negociosDeSesion` (estos dos copian cada campo al usarlo).
- Avisos a la pantalla juntos cada 80 ms. Copia en el equipo cada 2 s con nube (al tiro al ocultar o cerrar).
- Latido cada 2 min solo con la pestaña a la vista. «Conectado» dura 2,5 min.
- Relojes del perfil detenidos con la pestaña oculta. Pedidos cada 10 s de respaldo (antes 4 s).

**Medición** con la misma base de 2,7 MB (antes → después): una lectura 145 ms → 0 ms; un aviso de la nube 3,4 s → 0,7 s trabado; un latido 1,8 s → 0,3 s; 30 s en reposo 3,8 s → 0,6 s trabado.
Pruebas: nube simulada 46/1 (la misma falla del punto 1), núcleo 37/37, recuperar 39/39, sitio en el navegador 75/75.

**Falta:** el punto 2.3 (descargar solo lo propio), que es lo que permite crecer a miles de usuarios. También revisar Netlify, que dio errores 500/503 y archivos de 3 a 18 s en los pedidos que no tenía guardados en su servidor cercano. Y unir las 12 hojas de estilo.

## Al publicar (recordatorio)

1. Subir `VERSION` en `sitio-web\sw.js`.
2. Compilar la APK: `android-app\compilar-apk.bat nopause`, desde la raíz.
3. Guardar la versión: `versiones\guardar-version.bat 75 "título"` (la última guardada es la v75).
4. Agregar la línea del LEEME.
5. Hacer commit.
6. Netlify lo sube el dueño a mano.

## Estado de la sesión de db.js

**5-dic, tarde: punto 1 CORREGIDO en la prueba** (falta probar con la nube real y publicar).

- **Causa encontrada** (registrando cada escritura en la nube simulada): la meta 120.000 salió por la fila normal de Firebase, atrás del historial grande. La meta 125.000 salió como transacción y esperaba a esa escritura anterior, pero la espera tenía un tope de 20 s (`ESPERA_MAX`). El tope se cumplió, la transacción se adelantó y la escritura vieja llegó después y la pisó.
- **Arreglo** (`enFila` y `clavesFusion` en `db.js`): si se cumple el tope, ese guardado ya no va como transacción. Va como guardado normal (`c.sinFusion`), entra a la fila de Firebase detrás del anterior y el orden se respeta.
- **Pruebas:** nube simulada 47/47 en 4 corridas seguidas (antes 46/1), núcleo 37/37, recuperar 39/39.
- **Falta:** probar con la nube real (localhost:5510) sin borrar la cuenta demo, y publicar v128.
