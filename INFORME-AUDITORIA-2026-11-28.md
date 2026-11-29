# Informe de auditoría general · CREDIBARRIO

**Fecha:** 28-11-2026 · **Alcance:** `sitio-web/` completo (HTML, 17 módulos JS, 14 hojas CSS, service worker, funciones de Netlify), reglas de Firestore y las pruebas de `pruebas/`.
**Versión de la app instalable tras la auditoría:** `credibarrio-v85-2026-11-28` (sw.js).

---

## 1. Cómo se auditó

El sitio es una red de nodos: `index.html` carga los módulos en orden, todos hablan con la base de datos solo a través de `window.CREDI_DB` (db.js), el núcleo de cálculos (`CREDI_DB.nucleo`) da las cifras a todas las pantallas, el service worker (sw.js) guarda la versión completa para usarla sin internet y Firestore comparte los datos entre equipos. Se revisó cada **unión entre nodos** con comprobaciones automáticas, no a ojo:

| Unión revisada | Cómo | Resultado |
|---|---|---|
| Sintaxis de los 17 módulos JS, sw.js y 3 funciones de Netlify | `node --check` a cada archivo | Sin errores |
| Pantallas → base de datos | Se cargó el `db.js` real en Node y se compararon las **307 funciones** que expone con todas las llamadas `CREDI_DB.x` / `DB.x` de las pantallas, y las 19 del núcleo con todas las llamadas `nucleo.x` | Todas existen: ninguna llamada huérfana |
| HTML → archivos | Cada `src`/`href` de `index.html` y `base-de-datos.html` contra el disco | Todos existen |
| HTML → service worker | Cada archivo y librería que cargan las páginas contra la lista que guarda sw.js | **4 faltaban** (ver 2.1) |
| JS → elementos de la página | Cada `getElementById("…")` contra los `id` del HTML y de las plantillas JS | **2 referencias muertas** (ver 2.4) |
| Enlaces `data-pagina` → páginas | Contra las páginas de paginas.js / navegacion.js | Todos tienen destino |
| Colecciones de db.js → reglas de Firestore | Las 16 colecciones que usa el sitio contra `firestore.rules` | Coinciden |
| Lógica entre equipos | `node pruebas/nube-simultanea.prueba.js` (3 equipos con nube simulada) | **35/35** (antes se caía, ver 2.2) |
| Núcleo de cálculos | `node pruebas/nucleo.prueba.js` | **37/37** |
| Uso real de punta a punta | `pruebas/simulacion-10-negocios.js` en el navegador, modo local (sin tocar Firebase) | Ver sección 4 |

---

## 2. Fallas encontradas y cómo se corrigieron

### 2.1 La app instalable no guardaba 4 archivos (sin internet fallaban)
- **Qué pasaba:** sw.js guarda la versión completa del sitio, pero su lista no tenía `css/10-bd.css` ni `js/propuesta-cifrada.js` (los usa `base-de-datos.html`), ni `img/app/favicon-32.png`, ni la librería `firebase-auth-compat.js` que carga `index.html`. Sin señal, la base de datos abría **sin estilos** y la consola marcaba error al cargar el inicio de sesión con Google.
- **Corrección:** se agregaron a `ARCHIVOS` y `EXTERNOS` en [sw.js](sitio-web/sw.js) y se subió la versión a **v85** para que las apps instaladas descarguen la versión completa nueva.

### 2.2 La prueba de la nube se caía según la hora del día
- **Qué pasaba:** la prueba pedía el retiro «en 50 minutos». Después de las 22:39 esa hora caía fuera del horario (último retiro 23:29) y la prueba entera se detenía; no se podía comprobar nada de la simultaneidad.
- **Corrección:** de noche pide el retiro para mañana a mediodía ([nube-simultanea.prueba.js](pruebas/nube-simultanea.prueba.js)).

### 2.3 La caja seguía mostrando el QR de una compra que el cliente anuló
- **Qué pasaba:** si el cliente anulaba desde su teléfono la compra que escaneó, la caja (sin sesión de caja compartida) seguía con el QR viejo y los productos que se agregaban ya no llegaban a ninguna compra.
- **Corrección:** al detectar la anulación, la caja se limpia sola, genera **un QR nuevo** para la venta siguiente y avisa al cajero ([perfil.js](sitio-web/js/perfil.js), `revisarVACaja`).

### 2.4 Código que apuntaba a elementos que ya no existen
- `saludo.js` escuchaba un botón `#in-ir-ingreso` que ya no está en la portada; `perfil.js` actualizaba un botón `#ld-full` eliminado. No rompían nada (estaban protegidos), pero eran conexiones muertas: se quitaron.

### 2.5 «Ventas del turno»: texto pegado, emoji y botones escondidos
- El número de venta y la hora se leían pegados («V-1001616:34 h»), igual que cliente y cajero («contrerasFrancisco Javier»): ahora van en dos líneas.
- El botón de reimprimir usaba un emoji (contra la regla de diseño): ahora es un ícono de línea con su etiqueta accesible.
- Los botones «Devolver o cambiar» y «Anular» quedaban cortados fuera de la vista: ver 3.3.

### 2.6 Historial de ventas: las anuladas se contaban como ventas del día
- El separador «Ventas de hoy» sumaba las anuladas en la cantidad de ventas. Ahora cuenta solo las vigentes y muestra aparte **«N anulaciones hoy ($X)»**, también cuando hoy no hubo ventas (ver 3.5).

### 2.7 Exportación de recepciones en orden antiguo → nuevo
- El informe de recepciones (CSV/PDF) salía en el orden en que se guardaron. Ahora sale con la más reciente primero (ver 3.6).

---

## 3. Mejoras pedidas durante la auditoría

### 3.1 QR de la caja: una sola compra abierta por cliente
- Ya existía: otro cliente no puede escanear una compra que tiene dueño.
- **Nuevo:** mientras el cliente tenga una compra abierta (escaneada en una caja o en autoservicio) **no puede escanear otro QR ni abrir otra compra**; recibe el aviso con el número y el negocio de la compra pendiente. Así su perfil no se llena de compras vacías.
- La compra se puede anular desde la caja (Vaciar), por el cajero, o desde el teléfono del cliente («Anular compra»). Al anularla, la caja pasa sola a un QR nuevo (2.3) y el cliente queda libre para escanear otra.
- La regla vive en **db.js** (`compraAbiertaDe`), así vale igual en la web, la app y cualquier equipo. Volver a escanear su misma compra sí se permite.
- Comprobado con 6 casos nuevos en la prueba de la nube (escanear, bloquear segunda caja, bloquear autoservicio, re-escanear la misma, anular y ver la anulación en la caja, escanear otra después).

### 3.2 Confirmación antes de generar cada venta
- La caja (botón «Cobrar», F9 o Enter) y «Registrar ventas» ahora abren una ventana **«¿Generar la venta?»** con el total, cada medio de pago, el vuelto, el cliente y la cantidad de productos. Solo «Confirmar y generar venta» registra; «Volver», Escape o tocar fuera no hacen nada.
- Un doble toque, F9 o Enter repetido no abre una segunda ventana ni duplica la venta.
- Las ventas fiadas ya tenían su confirmación: la firma del cliente.

### 3.3 Indicador de desplazamiento en tablas con información escondida
- Toda tabla más ancha que su caja (Ventas del turno, historiales, Libro diario, tablas de la base de datos…) muestra en el borde donde hay más contenido un **difuminado con una flecha** que desplaza la tabla al tocarla, y la **barra de desplazamiento queda visible**. Se activa sola donde hace falta, en todo el sitio, y desaparece cuando ya se ve todo ([responsive.js](sitio-web/js/responsive.js) + estilos en [15-renovacion.css](sitio-web/css/15-renovacion.css)).
- En «Ventas del turno» además los botones van en una fila compacta.

### 3.4 Íconos de la cabecera con el mismo tamaño
- Antes: campana y aplicaciones eran íconos sueltos de 20 px sin fondo, la IA un disco oscuro de 30 px con la palabra «IA» (botón de 69 px de ancho) y la cuenta un disco azul de 40 px con anillo blanco: cuatro pesos visuales distintos y separaciones desiguales.
- Ahora los cuatro usan el **mismo módulo**: círculo de 40 px con el mismo fondo suave, íconos de línea de 20 px, el logo de la IA a la misma escala y separación pareja. La palabra «IA» sigue disponible para lectores de pantalla y en el título del botón.
- En teléfono y tablet, sobre el azul, el mismo módulo va en vidrio claro con íconos blancos.

### 3.9 Cabecera móvil de una sola pieza
- En teléfono, tablet y la app, la cabecera azul y el borde redondeado de la hoja clara ahora son **una pieza fija**: al desplazar, el contenido pasa por debajo de la curva y se oculta, como en las apps nativas. Antes la curva era parte del contenido y se iba hacia arriba con él.
- La pieza solo dibuja las **dos esquinas azules**; el centro es transparente (sin franja gris), así el contenido llega hasta la cabecera y se ve pasar por detrás de ella y de sus esquinas.

### 3.10 Barra inferior pegada a los bordes y sin azul abajo
- La barra de abajo conserva sus funciones y su vidrio translúcido, pero ahora **toca los bordes laterales e inferior** (esquinas redondeadas solo arriba) y cubre la zona de gestos del teléfono: ya no queda como isla.
- **Por qué se veía azul abajo:** (a) el fondo de la pantalla era azul y se asomaba alrededor de la barra flotante y bajo contenido corto; (b) en la app Android, la barra de navegación del sistema estaba configurada en azul (`navigationBarColor`).
- **Corrección:** el área que se desplaza es clara (#F3F5FC) y el azul queda solo en la cabecera; en la app Android la barra del sistema pasa a **blanca con íconos oscuros** (`styles.xml`, también la variante v35). La barra de arriba sigue azul.
- **Ojo:** el cambio de Android se ve al **compilar e instalar la APK nueva** (`android-app\compilar-apk.bat`); en el navegador y la app web basta con publicar.

### 3.5 Anulaciones visibles en el historial
- Las ventas anuladas **no se borran**: siguen en el Historial de ventas en su fecha original, tachadas y con el sello «Anulada» (quién, cuándo y por qué en el detalle), y se pueden filtrar con «Anuladas».
- **Nuevo:** el encabezado «Ventas de hoy» dice cuántas anulaciones se hicieron hoy y por cuánto. «Ventas del turno» ya indicaba «· N anuladas» y el cierre de caja «Anulaciones: …» con lo devuelto en efectivo.

### 3.6 Lo más reciente primero, por defecto
- Se agregó un detector que recorre todas las secciones y avisa de cada tabla o lista con fechas ordenada de antigua a nueva (resultado en la sección 4). Las listas de **vencimientos futuros** (cuotas por cobrar, próximos retiros) se dejan de la más próxima a la más lejana, porque ahí lo urgente es lo primero.

### 3.7 Cuotas del fiado sincronizadas en vivo entre caja y cliente
- Antes la caja enviaba sus cuotas al teléfono, pero el formulario del cliente no se refrescaba mientras estaba abierto, y lo que elegía el cliente no volvía a la caja hasta que firmaba.
- **Ahora, en las dos direcciones:** si el cliente elige 3 cuotas en su teléfono, el selector de cuotas de la caja cambia solo a 3 (con aviso al cajero); si el cajero cambia las cuotas, el formulario abierto en el teléfono se actualiza y le avisa al cliente.

### 3.8 Retiro de pedidos con QR, cobrado en la caja
Flujo profesional, con **una sola puerta de cobro: la caja**.

1. **Recolección.** En *Pedidos*, cada producto se marca al juntarlo. El botón «Listo para retiro» queda deshabilitado y dice «Faltan N por recolectar» hasta que esté todo. Antes se podía marcar listo «de todas formas».
2. **El cliente llega con su QR.** El cajero lo lee en el campo de código de la caja. Se abre la ficha del pedido:
   - si está *Listo* y todo recolectado → **«Continuar en caja»**;
   - si no → «Todavía no se puede entregar: faltan N por recolectar» y el botón «Ir a Pedidos a recolectar». No hay atajo.
3. **En la caja** se cargan los productos del pedido y el cliente; el cajero **elige el medio de pago real** (efectivo, débito, transferencia, fiado, dos medios…), cobra y confirma (3.2, la confirmación muestra «Entrega: pedido PK-… · queda retirado»).
4. **Al confirmar** se vuelve a mirar el pedido en la base (otro equipo pudo entregarlo, o pudo vencer el plazo) y se exige que la venta incluya todo lo pedido (se pueden sumar productos extra). Recién entonces el pedido queda *Retirado*, unido a su venta, en el arqueo del cajero y con aviso al cliente.
- En *Pedidos*, el antiguo botón «Entregado y cobrado (en efectivo)» —que registraba siempre efectivo, fuera de la caja— pasa a **«Entregar en caja»** y lleva al mismo paso 3. Se eliminó la función que cobraba suelto.
- **La regla está también en db.js**: ningún equipo puede dejar *Listo* un pedido sin recolectar, ni *Retirado* uno que no esté listo o sin su venta de caja. Comprobado con 4 casos en la prueba de la nube.

### 3.11 Resumen más compacto
- La tarjeta «Vendido hoy» y el gráfico «Últimos 7 días» bajaron de **310 px a 204 px (−34 %)** en computador: barras más bajas y recuadros internos más compactos. En teléfono se apilan sin desbordes.

### 3.12 Saludo a la persona, no al negocio
- El saludo del Resumen ahora nombra a quien inició sesión: «Buenas noches, Elena». Si entra un trabajador con su cuenta, lo saluda a él; si no, al dueño. Se usa solo el primer nombre, con mayúscula inicial.

---

## 4. Verificación

| Prueba | Resultado |
|---|---|
| `node pruebas/nube-simultanea.prueba.js` (3 equipos, nube simulada) | **39/39** correctas (29 anteriores + 6 del QR + 4 del retiro). En un intento, «los avisos del negocio coinciden» falló por tiempo y no se repitió en las corridas siguientes. |
| `node pruebas/nucleo.prueba.js` | **37/37** |
| `pruebas/simulacion-10-negocios.js` en el navegador (modo local, sin Firebase) | **773 comprobaciones correctas, 0 errores de JavaScript, 1 observación**: a las 23:19 el aviso «Queda 41 minutos para cerrar» del local apareció encima del comprobante y la prueba leyó ese título; la venta sí se cobró. Es un efecto de la hora de la prueba, no una falla. |
| Retiro de pedidos (dentro de la simulación) | Los 10 negocios: `solicitado → preparación → listo → retirado`, todo recolectado, cobrado en la caja con confirmación y unido a su venta. Sin recolectar, la base rechazó dejarlo listo. |
| Cierre de caja con doble clic | Un solo arqueo por negocio. |
| Anulación real en el navegador | La venta queda en el historial marcada «Anulada»; el separador muestra «3 ventas · $18.670 · 1 anulación hoy ($1.500)»; pidió la clave del administrador. |
| Indicador de desplazamiento | Historial de ventas a 768 px: tabla de 860 px en una caja de 697 px → aparece la flecha a la derecha. |
| Cabecera | Escritorio: los 4 accesos de 40×40 px, circulares, mismo fondo; avatar a 32 px. Tablet/teléfono: cabecera de borde a borde con la curva fija; barra inferior a 0 px de los bordes. |
| Orden «lo más reciente primero» | Detector por todas las secciones: **53 del negocio y 20 del cliente**, ninguna lista con fechas de antigua a nueva (con los datos de la simulación). |

**Qué no se pudo verificar aquí:**
- La sincronización de cuotas entre dos equipos (3.7) se probó solo en el código (sintaxis y lógica); hace falta probarla con la caja en un equipo y el teléfono del cliente en otro.
- El color blanco de la barra del sistema en Android (3.10) se ve al compilar e instalar la APK nueva.
- Todo se probó en modo local; en la nube real conviene una prueba corta después de publicar.

---

## 5. Riesgos que quedan (no se cambiaron en esta pasada)

1. **Seguridad de la nube (importante).** Las reglas de Firestore permiten leer y escribir sus 16 colecciones a cualquiera que tenga la clave pública del proyecto (que está en `db.js`, como en todo sitio con Firebase). Las cuentas se protegen con la clave propia del sitio, pero los datos (y las huellas de las claves) se pueden descargar. Cerrarlo de verdad requiere Firebase Authentication (o funciones de servidor) y reglas por dueño de cada documento: es un cambio grande que conviene planificar aparte.
2. **perfil.js tiene 21.465 líneas** en un solo archivo: funciona, pero cada cambio es más lento de revisar. Separarlo por secciones sería una mejora de mantenimiento, no urgente.
3. Las fechas de anulación y de las compras abiertas dependen del reloj de cada equipo.

## 6. Archivos modificados

| Archivo | Cambio |
|---|---|
| `sitio-web/js/db.js` | Una compra abierta por cliente (`compraAbiertaDe`, `avisoCompraAbierta`); reglas de retiro en `cambiarEstadoPedido` |
| `sitio-web/js/perfil.js` | QR nuevo al anular, confirmación de cobro (`confirmarCobro`), cuotas en vivo, retiro por la caja, Ventas del turno, separador de anulaciones, orden de recepciones, código muerto |
| `sitio-web/js/responsive.js` | Indicador de desplazamiento |
| `sitio-web/js/saludo.js` | Código muerto |
| `sitio-web/css/15-renovacion.css` | Indicador de desplazamiento, confirmación, Ventas del turno, cabecera (escritorio y móvil) y barra inferior |
| `sitio-web/sw.js` | 4 archivos que faltaban + versión v85 |
| `pruebas/nube-simultanea.prueba.js` | Prueba independiente de la hora + 6 casos del QR + 4 del retiro |
| `pruebas/simulacion-10-negocios.js` | Confirma el cobro y entrega el pedido por la caja, como lo haría el cajero |
| `android-app/.../res/values/styles.xml` y `values-v35/styles.xml` | Barra de navegación del sistema blanca con íconos oscuros |
