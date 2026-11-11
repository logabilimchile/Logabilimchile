# CREDIBARRIO

Sitio web de CREDIBARRIO, organizado a partir de `credibarrio_7.html` (un solo archivo de ~410 KB).
El contenido es exactamente el mismo: solo se separó en archivos para que sea más fácil de mantener.

## Carpeta oficial y publicación (desde el 7 de noviembre de 2026)

```
CREDIBARRIO\
  sitio-web\   ← EL SITIO OFICIAL. Aquí se trabaja y ESTA carpeta se arrastra a Netlify (Deploys → arrastrar la carpeta)
  privado\     ← respaldo de la base de datos, credenciales de prueba y documentos personales. NUNCA se sube.
  .claude\     ← configuración del servidor de prueba (localhost:5510 sirve sitio-web)
```

Ya no hay copias ni ZIP: lo que está en `sitio-web` es exactamente lo que se publica.

## Cómo abrirlo

Abre `index.html` con doble clic en el navegador. No necesita instalar nada.

## Estructura

```
CREDIBARRIO/
├── index.html                  Estructura de la página (HTML)
├── base-de-datos.html          Página interna (no enlazada): listados de negocios y clientes
├── css/                        Estilos, en el mismo orden en que se cargan
│   ├── 01-base.css             Paletas de color, tipografía, encabezado, logo, botones, formularios
│   ├── 02-registro.css         Registro de usuarios (negocio / cliente)
│   ├── 03-asistente.css        Botón flotante y ventana de la IA, atención humano/IA
│   ├── 04-perfil.css           Perfil, registro de clientes, ficha del cliente, y los dos logos
│   │                           (incrustados en base64 para que se vean al abrir con doble clic)
│   ├── 05-perfil-tablero.css   Mejoras v3 del perfil, gráficos, ventanas, ajustes, menú lateral
│   └── 06-ventas-inventario.css Ventas por SKU, resumen/tablero, historial, inventario
└── js/                         Scripts, en el orden en que aparecen en la página
    ├── tema-inicial.js         (en <head>) aplica modo claro/oscuro y color antes de pintar
    ├── db.js                   (en <head>) base de datos: registro e inicio de sesión de negocios
    ├── indicadores.js          Cinta de indicadores (UF, UTM, dólar, euro, peso argentino)
    ├── tema.js                 Cambio automático claro/oscuro según la hora
    ├── saludo.js               Saludo según la hora en el inicio
    ├── registro.js             Formulario de registro de usuarios
    ├── perfil.js               Perfil completo: menú, clientes, ventas, inventario, resumen
    ├── navegacion.js           Navegación entre vistas (inicio, registrar, perfil, etc.)
    ├── asistente.js            Asistente IA / atención al cliente
    └── colores.js              Selector de paleta de color (Ajustes)
```

## Notas para seguir trabajando

- **El orden de los `<link>` y `<script>` en `index.html` importa.** Los CSS se pisan entre sí en
  cascada y los scripts dependen de que el HTML anterior ya exista. Si agregas un archivo nuevo,
  ponlo donde corresponda en ese orden.
- Los scripts no usan `defer` a propósito: se ejecutan en el mismo punto donde estaban en el original.
- `js/perfil.js` es el archivo más grande (~200 KB). Está en un solo bloque porque todas sus
  funciones comparten variables internas; dividirlo más requiere refactorizar con cuidado.
- `indicadores.js` consulta `mindicador.cl` y `open.er-api.com`, así que necesita internet para
  mostrar los valores.

## Base de datos

**En la nube (Firebase Firestore, proyecto `credibarrio`).** `js/db.js` carga las colecciones
`negocios` y `clientes` al abrir la página, las mantiene al día en tiempo real y sube cada cambio.
Todos los que abren el sitio comparten los mismos datos. Si Firebase no carga (sin internet) se usa
la copia guardada en el navegador. La primera vez que un navegador abre esta versión, las cuentas que
tenía guardadas localmente y que no están en la nube se suben solas.
Firestore está en **modo de prueba** (30 días): antes de que venza hay que definir reglas de seguridad.

### Negocios (listo)

`js/db.js` guarda los negocios registrados. El resto del sitio solo usa `window.CREDI_DB`:

| Función | Qué hace |
|---------|----------|
| `nuevoIdNegocio()` | Genera un ID único `RNEG` + 6 números que no existe en la base |
| `registrarNegocio(datos)` | Valida RUTs, rechaza un RUT de negocio repetido y guarda el negocio |
| `iniciarSesion(id, clave)` | Ingresa con el ID del negocio + la clave del dueño |
| `sesionActual()` / `cerrarSesion()` | Negocio con la sesión abierta / cerrar la sesión |

Flujo: **Registrar → Negocio** muestra el ID ya asignado antes del nombre. Al terminar se
muestra el ID en pantalla, se abre la sesión y el perfil (menú lateral, Resumen) muestra los datos
de ese negocio. Después se puede ingresar desde **Acceso para negocios** con ese ID.

El perfil está protegido (`js/navegacion.js`): sin sesión, cualquier dirección `#perfil…` lleva
al formulario de acceso (de negocio o de cliente, según corresponda) con un aviso.

### Clientes (listo)

Secuencia:
1. El **negocio** (con sesión) usa **Registrar cliente**. El cliente queda guardado con un ID único
   `C` + 6 números. Si ese RUT ya era cliente de otro negocio, se usa **el mismo ID** y solo se
   agrega el vínculo con el nuevo negocio (con su propio cupo).
2. El **cliente** va a **Registrar → Cliente**. Primero escribe **un solo** ID de negocio (siempre a
   mano, por seguridad) y se muestra el nombre de ese negocio. Luego escribe su RUT, que toma
   formato `12.345.678-9` solo. Si ese RUT es cliente de ESE negocio, el nombre, el correo y el
   teléfono se completan solos (y quedan bloqueados) con lo que registró el negocio; sin el ID
   correcto no se revela ningún dato. Si los escribe a mano, deben coincidir con los del negocio.
3. Si coinciden, se activa su cuenta y se le muestra su ID de cliente.

**Notificaciones del negocio** (`negocio.avisos`). Se crea un aviso cada vez que:
- el negocio registra un cliente ("Registraste a Pedro Muñoz (C123456) como cliente, con un cupo de…"), y
- ese cliente crea su cuenta con el ID del negocio ("Pedro Muñoz (C123456) creó su cuenta…").

Mientras haya avisos sin leer, la campana de **Notificaciones** en el header muestra un punto rojo
(con un vaivén breve) y el contador. Al entrar a Notificaciones la alerta se borra; los avisos
siguen en la lista, con enlace a la ficha del cliente.
4. Después ingresa en **Acceso para clientes** con su ID de cliente, RUT o correo, y su clave.

| Función | Qué hace |
|---------|----------|
| `guardarClienteDeNegocio(negocioId, datos)` | El negocio registra (o vincula) un cliente |
| `actualizarClienteDeNegocio(...)` / `quitarClienteDeNegocio(...)` | Editar, eliminar o restaurar desde el perfil del negocio |
| `clientesDeNegocio(negocioId)` | Lista de clientes de un negocio (la usa la sección Clientes) |
| `registrarCliente(datos)` | Activa la cuenta del cliente si sus datos coinciden |
| `iniciarSesionCliente(usuario, clave)` | Ingreso con ID de cliente, RUT o correo |
| `sesionCliente()` / `cerrarSesionCliente()` | Cliente con la sesión abierta (con sus negocios) / cerrar |

Cada cliente se guarda así:

```
C123456: {
  id, nombre, apellido, rut, nacimiento, correo, telefono, creadoEn,
  negocios: [RNEG…],
  fichas: { RNEG…: { monto, credito, fecha, creadoEn, actualizadoEn, eliminadoEn } },
  cuenta: null | { clave: { sal, huella }, activadaEn }
}
```

La página interna `base-de-datos.html` muestra ambos listados.

Cada negocio se guarda así (la clave nunca se guarda tal cual, solo su huella SHA-256 con sal):

```
RNEG123456: {
  id, nombre, rutNegocio, rubro, direccion, comuna, telefono, creadoEn,
  dueno: { nombre, rut, correo, telefono },
  clave: { sal, huella }
}
```

**Por ahora los datos se guardan en el navegador (localStorage)**, para que la página funcione con
doble clic y sin servidor. Eso significa que cada navegador y cada computador tiene su propia
base: un negocio registrado en Comet no existe en Edge ni en otro equipo. Para compartir los
datos entre equipos hay que mover la base a un servidor; basta con reescribir `js/db.js`
manteniendo las mismas funciones.

### Inventario, ventas y deuda (listo)

- **Inventario:** `negocio.inventario` (+ `negocio.skuSeq`). Se guarda al crear, modificar o eliminar
  un producto, con su historial de cambios.
- **Ventas:** cada venta queda en la ficha del cliente en ese negocio:
  `fichas[RNEG…].movs = { compras, pagos, bitacora, deuda }`. Al registrar una venta baja el stock
  (no deja vender más de lo que hay) y queda anotado en el historial del producto. Modificar o
  eliminar una venta también se guarda. La numeración `V-10001…` sigue desde la última venta.
- **Resumen del negocio:** se calcula con esas ventas (cupo usado, vendido del mes, medios de pago…).
- **Crédito F (fiado):** sube la deuda del cliente y baja su cupo disponible. Las cuotas vencen una por
  periodo desde la compra (semanal 7 días, quincenal 15, mensual 1 mes) — `vencimientos(venta)`.

### Portal del cliente (listo)

Resumen (deuda total, próximo vencimiento, cupo disponible), Mis negocios / Mi cupo (cupo, deuda y
disponible por negocio), Mi estado de deuda (próxima cuota y fecha), Historial de compras y Mi cuenta.

**Notificaciones del cliente** (`cliente.avisos`, con campana y contador como el negocio):
compra registrada (con cuotas y fecha de la primera), compra modificada o eliminada, y cupo
actualizado. Arriba de la lista se muestra siempre el recordatorio de la próxima cuota.

### Conexión del cliente

Con el perfil abierto, el cliente marca `vistoEn` cada 30 s. En la lista de clientes del negocio,
la luz verde indica "Conectado ahora" (aviso hace menos de 75 s) y la gris "Desconectado · última
vez…". Al cerrar sesión o la pestaña se apaga al instante. Como la base vive en el navegador, solo
funciona si negocio y cliente usan el mismo navegador; con un servidor funcionará entre equipos.

### Abonos y pagos (listo)

En **Abonos y pagos** el negocio registra lo que paga un cliente (monto, medio y fecha; atajos para
"próxima cuota", "todo lo atrasado" o "deuda completa"). El abono se guarda en `movs.pagos`.
- **Deuda** = lo fiado con Crédito F − lo abonado. El cupo disponible se libera en la misma medida.
- **Cuotas** (`estadoCuotas`): los abonos pagan primero la cuota más antigua. Cada cuota queda
  *Pagada*, *Abonada* (parcial), *Pendiente* o *Atrasada* (venció sin pagarse completa).
- Si hay cuotas atrasadas el cliente pasa a "Pago vencido" (o "Moroso" con más de 30 días), y
  "Pagos a tiempo" de la ficha cuenta las cuotas pagadas antes de su vencimiento.
- El cliente recibe un aviso con lo pagado, las cuotas que quedaron pagadas, su deuda, su cupo y
  su próxima cuota. En su portal ve las cuotas con su estado (Mi estado de deuda) y sus abonos (Mis
  pagos), y un recordatorio si una cuota está atrasada.

### Página de base de datos

`base-de-datos.html` pide la clave de administrador antes de mostrar nada. Muestra las claves de
acceso de negocios y clientes. Cómo funciona:
- Al registrarse, además de la huella se guarda una **copia cifrada** de la clave con una llave
  pública (RSA-OAEP, en `js/db.js`). La llave privada está en `base-de-datos.html` cifrada con la
  clave de administrador (PBKDF2 + AES-GCM); la clave de administrador **no** está escrita en ningún
  archivo. Sin ella no se puede leer ninguna clave.
- Las cuentas creadas antes de este cambio solo tenían la huella: la copia cifrada se agrega sola
  la próxima vez que esa persona inicia sesión con su clave correcta (`completarCifrada`). Hasta
  entonces la página muestra "Pendiente: aparece al volver a ingresar".
- Para cambiar la clave de administrador hay que volver a cifrar la llave privada con la nueva clave.
- Advertencia: guardar claves recuperables es útil para esta etapa, pero en producción lo correcto
  es no poder verlas y ofrecer "¿Olvidaste tu clave?" para restablecerlas.

### Pendiente

- `CUENTA` (datos de transferencia) y `ASISTENTES` (vendedores) siguen vacíos en `js/perfil.js`.

**Importante:** `CLAVE_ADMIN` (en `js/perfil.js`) es una clave fija escrita en el código.
Al conectar la base de datos, la clave debe validarse en el servidor y no en el navegador.

## Reglas de clientes (actualizado)

- **Actividad** en la lista de clientes y en la ficha: *Recién agregado* y *Actualizado* duran
  5 minutos; después pasan a *Activo* o a *Inactivo*. *Eliminado* se ve hasta 3 días y luego se
  borra del negocio (el cliente sigue existiendo si tiene cuenta o está en otros negocios).
- **Inactivar / Reactivar** (opciones ⚙ del cliente): un cliente inactivo **no puede comprar con
  Crédito F (fiado)**, pero sí con otros medios. Todo cambio pasa primero por *Actualizado*.
  El cliente recibe un aviso.
- **Eliminar** pide la **clave del dueño del negocio** (la de ingreso), ya no una clave fija.
- **Luz de conexión**: verde = conectado, roja = se desconectó hace menos de 5 minutos,
  gris = más de 5 minutos o sin cuenta. Al pasar el cursor o tocarla se ve "Desconectado hace…".
- **Listas**: lo más nuevo primero (clientes, productos, ventas, abonos, avisos, historial de productos).
- **Registro de cliente**: solo puede registrarse quien ya fue agregado como cliente por un negocio;
  si no, se muestra "Usted no es cliente de ningún negocio…". No se repite el RUT de un negocio ni el
  de un cliente; un mismo cliente sí puede estar en varios negocios.

## Sincronización entre equipos

`guardarBD` sube **solo los campos que cambió cada operación** (y en `fichas`, negocio por negocio),
aplicados sobre la versión más reciente. Así el aviso de "conectado" del cliente (cada 20–30 s) no pisa
las ventas o el cupo que registra el negocio al mismo tiempo. Los cambios que llegan de otro equipo
redibujan la sección una sola vez, sin animación y sin mover el scroll.
## Sesión y navegación

- **Ingreso:** solo ID (o RUT/correo para clientes) y clave. Los términos y condiciones se aceptan al
  registrarse (y en el contrato del cliente).
- **La sesión queda abierta** en ese navegador (`localStorage["credi_sesion_activa"]`), aunque se cierre
  la pestaña o el navegador. Se cierra solo con **Cerrar sesión** o tras **3 días sin entrar** al sitio
  (cada visita renueva el plazo). Una sesión por navegador: ingresar con otra cuenta reemplaza la anterior.
- **Con la sesión iniciada, el perfil es la página principal:** "Volver" desde Cursos, Ayuda, etc.,
  ir al inicio o el botón Atrás llevan a la última sección del perfil. Al inicio solo se vuelve al
  cerrar sesión.
## Página de base de datos (administración)

`base-de-datos.html` (clave de administrador) tiene tres pestañas:
- **Negocios**: listado, **+ Agregar negocio** (mismos datos que el registro; el ID RNEG se asigna solo)
  y **Eliminar** (borra el negocio, su inventario y avisos, y lo desvincula de sus clientes; los clientes
  sin otros negocios y sin cuenta también se borran).
- **Clientes**: listado, **+ Agregar cliente** (se registra en el negocio elegido; si se escribe una
  clave, su cuenta queda activa para ingresar) y **Eliminar** (borra al cliente de todos sus negocios).
- **Chat de atención**: el asistente escribe su nombre y deja mensajes o comentarios, en "General" o
  en la conversación de un negocio o cliente. Cada mensaje es un documento en la colección `chats`
  de Firestore (`{ cuenta, autor, texto, fecha }`), así varios asistentes pueden escribir a la vez.
  Se actualiza en tiempo real. Enter envía; Shift+Enter hace un salto de línea.
## Cuentas de dueño, Mi cuenta y Mi negocio

- **Ingreso del negocio:** ID del negocio, RUT (del dueño o del negocio) o correo, más la clave.
- **Un dueño, varios negocios:** la cuenta del dueño es su RUT. Los demás negocios se agregan desde
  *Mi negocio → + Agregar negocio* y comparten datos y clave (en cada negocio: `dueno` y `clave`). El
  registro público rechaza un RUT de dueño que ya existe. **Selector:** tocar el nombre en el menú
  lateral cambia de negocio; cada negocio tiene sus propios clientes, productos y ventas.
- **Mi cuenta** (dueño y cliente): foto, nombre, @apodo, correo, teléfono y clave. RUT, correo, teléfono
  y clave se muestran solo con sus últimos 4 caracteres. Cambios **una vez cada 7 días**, se aplican en
  todo el sistema (también el ingreso). El ID no cambia (para el dueño, el ID de su primer negocio).
- **Desactivar** (con clave): la cuenta queda en solo lectura (aviso y acciones bloqueadas) hasta
  "Activar cuenta". **Eliminar** (con clave): no puede volver a ingresar y a los 15 días se borra todo
  (`purgarEliminados`, al abrir cualquier página). Queda una "baja" (colección `bajas`, solo huellas
  SHA-256 de ID/RUT/correo y la fecha) para mostrar "Esta cuenta fue eliminada el día…". Un dueño solo
  puede eliminarse si sus negocios no tienen clientes.
- **Mi negocio:** lista de negocios; cada uno edita foto/logo, nombre, rubro, horario, dirección,
  comuna, teléfono y correo (cada 7 días; RUT e ID fijos). Desactivar o eliminar un negocio requiere que
  no tenga clientes.

## Soporte (header del perfil, `js/soporte.js`)

Botón junto a Ajustes con el teléfono **+56989898989**, *Hablar con soporte*, *Chats*,
*Notificaciones* y *Emergencias*. Usa la misma conversación de la cuenta que el equipo ve en
base-de-datos.html: lo que escribe el equipo llega como aviso (contador) y en el chat en línea; una
emergencia pinta el chat de rojo y muestra una alerta roja en la base de datos hasta "Marcar atendida".

## IA propia (`js/ia.js`, Creddy)

Sin servicios externos: conocimiento del sitio, impuestos y finanzas de Chile, respuestas con los datos
de la cuenta ("¿cuánto me deben?", "¿cuánto debo?"), rechazo de temas ajenos y aprendizaje: lo que no
sabe se guarda (colección `ia`) y el equipo le enseña en base-de-datos.html → *Enseñar a la IA*.
Más adelante se puede conectar a una IA real (Claude) con una función de servidor.

## Base de datos (admin)

Buscador global (negocios y clientes), ficha de cada cuenta con su registro de atención (mismo hilo del
chat), eliminar con **clave de administrador**, alerta de emergencias y pestaña *Enseñar a la IA*.
## Soporte por conversaciones

- **Hablar con soporte** abre un chat nuevo: al enviar el primer mensaje se crea la conversación y aparece en la página de base de datos como nueva (marcada como pendiente), vinculada a la cuenta.
- **Chats** abre la última conversación: si está activa se puede seguir escribiendo; si está cerrada se muestra cerrada y se ofrece iniciar una nueva.
- **Notificaciones** lista las conversaciones con mensajes nuevos del equipo; al tocar una se abre.
- **Emergencias** abre un chat nuevo con interfaz roja, que en la base de datos aparece primero y con alerta roja.
- Perfil y base de datos conversan en tiempo real (colecciones `conversaciones` y `chats` de Firestore).
- En la base de datos, la pestaña **Chat de atención** tiene filtros (Activas, Emergencias, Cerradas, Todas), botón **Ver ficha** y **Cerrar conversación**. Al tocar una cuenta en las tablas se abre su ficha completa con sus conversaciones y el botón **💬 Iniciar chat de soporte**.

## Datos que no se pueden modificar

En Mi cuenta (ID, RUT, fecha de creación) y Mi negocio (ID, RUT y nombre del negocio) estos datos se muestran con 🔒, visibles pero bloqueados, también dentro del formulario de modificación.

## Secciones de crédito (versión inicial)

- **Deudas y cobros**: totales por cobrar y atrasados, filtros (con atraso, morosos +30 días, vencen en 7 días, al día), botón **Recordar** (envía un aviso al cliente) y **Abonar** (abre Abonos y pagos con el cliente elegido), descarga CSV.
- **Cupos de crédito**: cupo otorgado, usado y disponible; cambio de cupo por cliente (no menor a su deuda ni mayor al cupo máximo); el cliente recibe un aviso.
- **Condiciones del crédito**: montos de cupo predeterminados y sugerido, cupo máximo, cuotas y periodos permitidos y por defecto, días de gracia, recargo por atraso (informativo) y nota para el contrato. Se aplican al registrar clientes, al vender con Crédito F y en el contrato. Se guardan en `negocios.<id>.condiciones`.
- **Reportes**: por periodo (este mes, mes anterior, 30 días, año, todo): ventas, ticket, fiado, abonos, % cobrado, morosidad, ventas por medio de pago, mejores clientes y productos, y descargas CSV.

## Creddy: cierre por inactividad

Si el usuario no responde durante 1 minuto, el chat con la IA se cierra, la conversación se borra y se muestra el botón para iniciar una nueva.
### Soporte: conexión con un ejecutivo

- **Hablar con soporte** abre el chat al instante (si ya hay uno activo, abre ese). El usuario ve «Conectando con soporte…» (punto ámbar) hasta que alguien del equipo lo toma.
- En la base de datos, el ejecutivo escribe su nombre en «Asistente» y presiona **Tomar conversación** (o simplemente responde). El usuario ve «Francisco tomó tu conversación» y «Francisco · conectado» (punto verde).
- **Chats** muestra el historial de conversaciones (activas y cerradas) y permite abrir cualquiera.
- **Notificaciones** muestra avisos: chat activo, chat recibido, conversación tomada, mensajes nuevos y chat cerrado.
- **Emergencias** abre un menú de motivos (suplantación de identidad, cuenta hackeada, no puedo ingresar, borré información por error, movimientos que no reconozco, cobro incorrecto, otra). En la base de datos aparece primero, en rojo, con el motivo y el botón **Tomar emergencia**.
## Novedades (octubre 2026)

- **Menú lateral:** foto o logo del negocio junto a su nombre (la elegida en Mi negocio). Con el menú contraído, la sección actual se marca con su icono dentro de un cuadrado redondeado semitransparente.
- **Sonidos** (`js/sonidos.js`, generados con Web Audio): aviso propio para la campana de notificaciones, **gota** para el chat normal de soporte y **sirena** para el chat de emergencia. Interruptor con icono de altavoz (tachado = silenciado) en el menú Soporte y en la base de datos.
- **Notificaciones** que se marcan como leídas una a una (campana del perfil y Soporte); el contador baja hasta cero.
- **Tablero:** en «Personalizar tablero» se mantiene presionada una casilla y se mueve a cualquier lugar (mouse o dedo). Nuevos indicadores en «Otros indicadores»: Recomendaciones de Creddy, cuotas que vencen en 7 días, cobro esperado del mes, clientes cerca de su límite, clientes sin comprar en 30 días, crecimiento vs. mes anterior, contado vs. fiado, stock bajo y valor del inventario.
- **Cupos y Autorizaciones:** el cupo ya no se edita libremente. La base es la firmada en el contrato (`fichas.<RNEG>.montoContrato`) y se suman aumentos (+$20.000, +$50.000, +$100.000, +$200.000, +$500.000 máx. u otra cantidad en miles). Cada aumento queda en `fichas.<RNEG>.aumentos` y se aplica solo cuando lo firman el cliente (en su perfil) y el negocio (RUT del negocio o firma en pantalla), en la nueva sección **Autorizaciones** de ambos perfiles.
- **Reportes:** botón «Descargar reporte» (ventas, abonos, resumen por cliente o deudas) en CSV o PDF, filtrando por periodo, rango de fechas y cliente.
- **Filtros ocultos:** todas las listas tienen un botón «Filtro» que abre el panel (buscar, columna y orden). En el teléfono las tablas se muestran como tarjetas hacia abajo, sin deslizar a los lados (`css/07-ajustes-visuales.css`).
- **Páginas** (`js/paginas.js`, `css/08-paginas.css`): Ayuda (buscador y temas por negocio/cliente), Instructivo, Cursos y financiamiento estatal (módulos de cursos y programas de Sercotec, Corfo, FOSIS, SENCE, BancoEstado, INDAP, etc.), Términos y condiciones y Políticas de privacidad desplegables según la ley chilena. Las mismas desde el header y el pie.
- Se reinició la regla de 7 días en todas las cuentas.
## Novedades (2.ª entrega, octubre 2026)

- **Foto de perfil y de negocio:** se toca la imagen y aparece «Cambiar foto» / «Eliminar foto» (sin la regla de 7 días). `CREDI_DB.cambiarFoto`.
- **Tablero:** con mouse se aprieta y arrastra al tiro; en pantalla táctil se mantiene presionado. «Agregar indicador» es un desplegable de botones pequeños.
- **Porcentajes reales** de cupo (ej.: 99,8% disponible), nunca 100% si ya se usó algo.
- **Menú lateral:** botones más bajos y con más separación.
- **Clientes:** registrar, filtro y clientes por página en una barra; el menú ⚙ se abre como ventana flotante junto al botón.
- **Ventas:** desglose en grilla; botones «Registrar venta nueva» y «Registrar venta antigua» (fecha pasada, marca «Venta antigua», opción de descontar o no el inventario).
- **Descargas:** todos los botones «Descargar ▾» traen sus formatos adentro (CSV, PDF, PNG) y abren una ventana para filtrar (periodo o de fecha a fecha, cliente, medio, estado…).
- **Filtros:** Inventario (categoría, más/menos vendidos, stock) con el buscador al centro; Abonos y pagos (periodo, rango de fechas, cliente, medio); Reportes con «De una fecha a otra».
- **Header de páginas** (Ayuda, Cursos, Términos, Privacidad, Instructivo, Nosotros, Blog): cerrar sesión, modos y soporte a la izquierda, **buscador global** al centro (páginas, preguntas, políticas, cursos, fondos, blog y secciones del perfil, con acceso directo a la parte exacta) y el logo a la derecha.
- **Nosotros** (historia, misión, visión, valores, compromisos, sostenibilidad, objetivos, metas, equipo) y **Blog** (gestión en `base-de-datos.html` → pestaña Blog; colección `blog`). Enlaces nuevos en todos los pies de página.
- **Registro:** título más chico a la izquierda, opciones a la derecha e ilustración de fondo (mago con la llave en la cerradura). **Inicio:** ilustración de fondo (niño y su gato subiendo los peldaños de un gráfico). `css/09-diseno.css`.
- **Títulos** más proporcionales fuera de la página principal.
- **Sesión entre pestañas:** cerrar sesión en una pestaña la cierra en todas; con sesión, «Volver» y el inicio llevan al Resumen.
## Base de datos: nuevo acceso y cuentas de administración

- **Pantalla de acceso** de `base-de-datos.html`: fondo con el color del sitio, saludo que se escribe solo («Buenas tardes · Base de datos…») sobre el logo a la izquierda, inicio de sesión a la derecha y dibujo de fondo (un pequeño mago sobre una pila de bases de datos con una lupa).
- **Encabezado del panel:** logo del sitio, selector Día / Noche / Auto y Ajustes con los colores del sitio (`css/10-bd.css`, `js/tema.js`, `js/colores.js`).
- **Cuentas de demostración para los administradores** (marcadas con `demo: true`, datos ficticios):
  - Administrador 1 → negocio `RNEG100000` y cliente `C100000`.
  - Administrador 2 → negocio `RNEG200000` y cliente `C200000`.
  - Cada negocio tiene inventario, dos clientes extra, ventas y abonos de prueba. Las claves se entregaron aparte al equipo (no se publican aquí).
  - **1 de noviembre de 2026:** la base de datos se vació por completo para empezar con información real (negocios, clientes, chats, conversaciones, IA, blog y códigos de recuperación, incluidas estas cuentas demo). Hay un respaldo local en `respaldo-bd-2026-11-01/` (no se publica).
- **Pies de página** de extremo a extremo; los enlaces que no caben bajan a la línea siguiente.
## Novedades (3.ª entrega)

- **Soporte:** la sirena suena solo al abrir una emergencia y cuando un ejecutivo la toma; los mensajes siguientes suenan como un chat normal. Un usuario puede tener **un solo chat abierto** a la vez (normal o de emergencia). Al cerrarse el chat, el usuario lo **valora** (1 a 5 estrellas y comentario).
- **Filtros:** un solo botón «Filtro» por lista, con todas las condiciones juntas (búsqueda, orden y los filtros propios de cada sección).
- **Menús desplegables** (Descargar, Agregar indicador, foto) flotan sobre la pantalla y no quedan escondidos.
- **Tablero:** barra de «Personalizar tablero» más baja.
- **Crédito F:** se puede vender desde 1 cuota, y es la opción predeterminada.
- **Mi negocio → Agregar negocio:** muestra el ID único antes de crearlo.
- **Aumentos de cupo sobre el máximo** ($500.000): se permiten pidiendo antes la clave del administrador del negocio. «Dueño» pasa a llamarse **administrador de negocio** (distinto de los administradores del sitio).
- **Turno:** nueva sección del menú para asignar el cajero de turno; mientras el turno esté abierto, las ventas y los abonos quedan a su nombre (no hay que elegir el asistente).
- **Páginas informativas:** header con [volver][logo] · buscador · [Ajustes (con los modos)][Soporte][Cerrar sesión]; título y descripción dentro de un cuadro con «Volver» arriba; botón «volver arriba» sobre cada pie de página (`js/arriba.js`).
- **Base de datos:** fecha y hora actuales; pestaña **Equipo y permisos** (usuarios con rol y permisos que ingresan con correo y clave; colección `equipo`); pestaña **Asistentes de turno** (turnos, solicitudes de chat que el jefe asigna a un asistente de turno, detalle de sesiones con tiempo de respuesta y duración, y perfil de cada asistente con sus valoraciones).
## Pantalla de bienvenida

Al entrar al sitio (y a `base-de-datos.html`) aparece durante 5 segundos una pantalla azul con el saludo según la hora («Buenas tardes · Bienvenido a»), el logo al centro con un brillo y anillos de luz, y una salida tipo intro de película: el logo toma impulso y se lanza hacia la pantalla mientras se desvanece y aparece la página. Se muestra una vez por visita (al recargar no se repite) y respeta la opción de «reducir movimiento» del dispositivo. Archivos: `css/11-bienvenida.css` y `js/bienvenida.js`.
## Libro diario y modos en Ajustes

- **Modos (Día / Noche / Auto):** en todo el sitio y en la base de datos van dentro del botón **Ajustes**, primero los modos y después los colores.
- **Libro diario** (nuevo en el menú del negocio, junto a Registrar ventas, que se mantiene igual):
  - Se abre con un cajero (el cajero de turno); sin cajero no se puede vender.
  - Venta rápida: número de venta automático, productos y cantidades desde el inventario, cliente opcional con buscador (nombre, ID o RUT) y medio de pago (efectivo, débito, tarjeta de crédito, transferencia o Crédito F). Con **Crédito F el cliente es obligatorio** y se revisa su cupo.
  - Muestra las ventas del día con totales por medio de pago; el submenú **Historial de ventas** lista los días anteriores con su detalle.
  - **Descargar ▾** en CSV (Excel) o PDF, filtrando por periodo (hoy por defecto, u otro rango), cliente y medio de pago.
  - Cada venta también queda en Registrar ventas, en los reportes y en el Resumen. Las ventas sin cliente se guardan como «Cliente de mostrador» (`negocios.<id>.mostrador`).

## Documentos de descarga (formato tipo factura)

- Todas las descargas (PDF y Excel .xlsx real con ExcelJS; si no carga, CSV) llevan el **logo del local arriba a la izquierda** y el **de CREDIBARRIO arriba a la derecha**, el título en una franja de color, un **recuadro de datos** y la tabla en celdas con borde, con totales al final.
- El recuadro se adapta al tipo de documento: folio, negocio, RUT, fecha de emisión y teléfono, más los filtros elegidos y un resumen propio (ventas: total, contado, Crédito F, ticket promedio, cajero de turno y cajeros del documento; abonos: total abonado y medio más usado; deudas: deuda total, atrasado y morosos; inventario: unidades, sin stock, stock bajo y valor del stock). Si se filtra por un cliente se agregan su RUT, teléfono, deuda y cupo.
- **Pie de página sin cuadros**: N.º de documento (folio), área, responsable (cajero de turno o administrador), fecha y un **código de barras Code 39** con el número del documento. Las imágenes PNG de los indicadores también llevan los logos y el pie.
- **Inventario:** nuevo botón Descargar ▾ con el listado de productos enfocado en el stock (SKU, código de barra, producto, categoría, stock, estado, unidades vendidas, costo, valor y valor del stock), filtrable por categoría, nivel de stock y orden.

## Cajeros (submenú de Turno)

- En el menú, **Cajeros** aparece como submenú bajo Turno. Lista a todos los cajeros, también los **históricos** que solo aparecen en ventas o turnos pasados.
- Cada cajero tiene una **ficha**: datos personales (RUT, teléfono, correo, dirección, cargo, fecha de ingreso, notas) y **turnos asignados** con periodo (desde/hasta), días y horario de entrada y salida. Se guarda en `negocios.<id>.fichasCajeros` (lista); las ventas se enlazan por el nombre (`venta.asistente`), por eso el nombre no se edita.
- Indicadores: vendido hoy, este mes (con variación), mes anterior, total histórico, ticket promedio, ventas en Crédito F, turnos realizados, gráfico de los últimos 14 días y tabla mensual.
- Historial de ventas del cajero filtrable por periodo (hoy, 7 días, mes, mes anterior, año o entre fechas) y descargable en PDF/Excel; además, la lista de sus turnos.
- En Turno, los cajeros guardados se muestran como chips minimalistas con una pequeña × a la derecha para quitarlos.

## Firma en dos pasos (RUT + firma digital)

- Ya no se elige entre RUT o firma: el contrato de registro y las autorizaciones de aumento de cupo piden **siempre ambas**, con el mismo diseño de pestañas: **1 · RUT** y **2 · Firma digital**. Al digitar el RUT correcto se pasa solo al paso 2; cada paso completado muestra ✓ y volver al paso 1 no borra el dibujo.
- La firma del contrato se guarda en `clientes.<id>.fichas.<RNEG>.firmaContrato = { modo: "rut+firma", rut, imagen (PNG), fecha, dispositivo }`; las de aumentos en `aumentos[].firmaCliente / firmaNegocio` con el mismo formato. `db.js` rechaza la firma si el RUT no coincide o falta la imagen.
- La imagen se guarda liviana (máx. 520 px de ancho) y en tinta azul oscura, legible aunque se firme en modo noche.
- **Ficha del cliente** (perfil del negocio) y **ficha en la base de datos**: nueva sección «Contrato y firmas» con fecha, modo de firma, RUT verificado e imagen de cada firma. Los clientes registrados antes de este cambio aparecen como «Sin firma registrada».
- **Pestaña «Firmas» en `base-de-datos.html`**: registro de todas las firmas de clientes (contratos de registro y aumentos de cupo) con fecha, cliente, RUT, negocio, documento, cupo, modo de firma, miniatura de la firma y origen. Usa el buscador general.
- **Firmas de clientes antiguos**: el botón «Registrar firmas de clientes antiguos» (visible solo si hay pendientes) deja constancia en cada ficha antigua con `firmaContrato = { modo: "anterior", rut, fecha del registro, imagen: null, nota }`. No se inventa una imagen: en esa época la firma no se guardaba. Ya se ejecutó una vez (9 contratos registrados).

## Contratos en PDF y menú «Documentos»

- `js/contrato.js` (compartido por `index.html` y `base-de-datos.html`) genera el contrato en PDF con **diseño de contrato moderno y minimalista**: una sola tipografía (Helvetica, la del encabezado), todo el texto en negro (también las negritas) y el azul de las facturas (`--marca`) solo en la franja superior, el acento bajo el título, los marcadores de cada cláusula y las líneas; logos del local y de CREDIBARRIO, título, comparecencia, cláusulas justificadas, bloque de **firmas** al final (cliente: firma dibujada + «Paso 1 · RUT digitado (verificado)» y «Paso 2 · Firma digital»; negocio: nombre, RUT y administrador) y el **pie** con N.º de documento, área, responsable, fecha y código de barras en cada página. También genera las autorizaciones de aumento de cupo.
- Al registrar un cliente se guarda una copia del texto exacto que firmó en `clientes.<id>.fichas.<RNEG>.contrato`. Los contratos antiguos se reconstruyen con el modelo vigente y lo indican en el PDF.
- **Perfil del cliente → Documentos**: lista del más nuevo al más antiguo con su firma, modo de firma y botón «PDF». La ficha del cliente en el perfil del negocio también muestra sus documentos (la sección «Contrato y firmas» y los documentos van al final de la ficha).
- **Base de datos**: la pestaña Firmas muestra la firma dibujada (se amplía al tocarla) y un botón «PDF» por contrato; la ficha del cliente lista sus documentos firmados con descarga.

## Bienvenida animada

- Se reemplazó la transición por un corto dibujado de 5 s (mismo estilo de línea de las ilustraciones): el mago del registro viaja en una nube con el niño y el gato hacia una ciudad iluminada tipo Atlántida, de noche, con estrellas moderadas, luna, agua con reflejo y luces que se encienden; al final la cámara se acerca. En teléfono se encuadra la escena completa.
- **El cielo sigue la hora real**: de **día** (6:00–13:59) cielo celeste, sol con rayos que giran, nubes y pájaros, y el dibujo en tonos azules claros; de **tarde** (14:00–19:59) atardecer anaranjado con el sol grande bajando al horizonte y la ciudad en tonos ciruela con luces cálidas; de **noche** (20:00–5:59) cielo oscuro, luna y estrellas. El saludo y el logo cambian de color para leerse bien. Para revisarlo se puede abrir `index.html?cielo=dia` (o `tarde` / `noche`). Se dibuja desde `js/bienvenida.js` (las dos páginas solo tienen el contenedor `#bienvenida` con `data-sub`) y respeta «reducir movimiento».
## Fiado = compras con pago diferido (no crédito)

- Por la ley chilena solo bancos y entidades autorizadas otorgan créditos de dinero. Por eso todo el sitio habla ahora de **compras con pago diferido** (fiado): el negocio vende productos y el cliente paga después.
- Cambios de texto: «Cupos de crédito» → **Cupos de compra**; «Condiciones del crédito» → **Condiciones de pago diferido**; «crédito inicial» → **cupo inicial**; «compras/ventas a crédito» → **con pago diferido**; contrato → **Contrato de registro de cliente y compras con pago diferido** (la cláusula segunda aclara que no es un préstamo de dinero ni una operación de crédito). También Términos, Privacidad, ayuda e IA.
- Se mantienen: **Crédito F** como medio de pago interno, «Crédito A / tarjeta de crédito» (tarjetas bancarias), «crédito fiscal» (IVA) y los créditos bancarios o estatales de Financiamiento. El código interno (campos credito, creditoDe) no cambia, así que los datos guardados siguen sirviendo.
## Acuerdo de compras con pago diferido (fiado)

- El contrato pasó a ser un **acuerdo privado entre negocio y cliente** («Acuerdo de compras con pago diferido (fiado)»), con 14 cláusulas: naturaleza (compraventa con pago diferido, Código Civil arts. 1793 y ss.; no es préstamo, crédito ni servicio financiero; el negocio no es banco ni casa comercial), cupo de compras, **uso exclusivo en el negocio** (personal, intransferible, nunca canjeable por dinero), **precio sin intereses ni recargos**, registro y objeción de compras (30 días), plazos y pagos, atraso (solo suspensión del cupo y cobranza respetuosa según Ley 19.496 y 19.628), cambios del cupo, **respeto y convivencia** (término inmediato ante amenazas o intimidación, con denuncia a Carabineros/PDI/Fiscalía), datos personales, **firma electrónica simple (Ley 19.799) sin notario**, duración y término, derechos del consumidor y solución de diferencias (conversación directa, SERNAC o Juzgado de Policía Local).
- El texto vive en un solo lugar (js/contrato.js, función 	exto) y lo usan el registro, el PDF y las copias de contratos antiguos. Incluye los datos del negocio (nombre, RUT, domicilio, administrador) y sus condiciones (cuotas, periodos, días de gracia, nota).
- Se quitó el **recargo por atraso** de Condiciones de pago diferido (queda siempre en 0) y de los avisos.
## Caja, cupones, ranking, documentos del local y herramientas

- **Registro de ventas**: el cliente se busca escribiendo su **ID o RUT** (ya no hay lista desplegable) y aparece su nombre; también se puede elegir **«Venta sin cliente»** (queda como cliente de mostrador y no puede usar Crédito F). Se puede **pagar con dos medios** (ej. efectivo + tarjeta, o débito + Crédito F hasta el cupo disponible). Las **cuotas solo existen en Crédito F**. La venta guarda pagos: [{ medio, monto }] y esto.
- **Caja** (menú lateral): punto de venta. Se escanea o digita el producto (código de barra, SKU o nombre); un teclado numérico fija la cantidad o el monto con que paga; billetes rápidos; detalle con cantidad, precio unitario y total; cliente opcional por ID/RUT; cupón; uno o dos medios de pago; **vuelto** al instante. Descuenta stock y queda en el historial (enta.caja, enta.descuento).
- **Cupones y promociones**: cupones **generales**, **por producto** o **de cumpleaños**, con % o monto fijo, vigencia y usos máximos; para **todos** o **clientes elegidos** (botón para sumar a quienes están de cumpleaños este mes). Se **envían** como aviso a la cuenta del cliente (CREDI_DB.enviarCupon). Se usan en la Caja. Datos en 
egocios.<id>.cupones.
- **Ranking de clientes** (submenú de Clientes): del 1 hacia abajo por **más compras** (o mayor monto), con periodo, podio y descarga PDF/Excel.
- **Inventario**: al **tocar un producto** se abre su **ficha** (precios, stock, ventas, código de barra) con **Imprimir etiqueta**, Modificar e Historial. **Alerta de stock mínimo** configurable por negocio (
egocios.<id>.stockMinimo, por defecto 5).
- **Herramientas**: calculadora (con IVA), **etiquetas con código de barra** (nombre, categoría, precio, cantidad opcional; varias copias por producto; 3 tamaños), **stickers para stands** (oferta, precio anterior tachado, colores y tamaños), precio y margen, arqueo de caja y precio por kilo.
- **Documentos del local**: subir fotos o PDF (facturas de proveedores, notas de crédito, boletas, cuentas de luz, agua, gas, internet, arriendo, permisos…), con tipo, fecha, monto y nota; filtros por tipo y visor. Los archivos van en la colección **rchivos** de Firestore (un documento por archivo, máx. ~500 KB; las fotos se comprimen) y la lista en 
egocios.<id>.documentos.
- **Horario de atención y ubicación** (Mi negocio): horario por día y enlace de mapa; el cliente lo ve en **Mis negocios** con «Abierto ahora / Cerrado ahora» y «Cómo llegar».
- **Informe de deuda en PDF**: el negocio lo descarga desde la ficha de cada cliente y el cliente desde «Mi estado de deuda» (uno por negocio), con cuotas, abonos y pendiente.
## Versión 2.0

- **Etiquetas para muchos productos**: buscador, filtro por categoría, «solo marcados», «stock bajo» y «agregados esta semana»; **Marcar los visibles** marca todo lo filtrado de una vez; copias en bloque (misma cantidad para todos, una por cada unidad en stock, o por producto); contador de etiquetas y vista previa plegable.
- **Caja 2.0**: el **teclado del computador** escribe en la calculadora (números, ⌫, Esc, Enter; * cantidad, + paga con, **F9 cobrar**). Con el cursor en el campo de código, el teclado numérico lateral sigue yendo a la calculadora; un código largo escrito en la calculadora se reconoce como producto. Botones de **productos más vendidos**, barra con negocio, cajero y reloj, y **pantalla completa** para dejarla abierta todo el turno.
- **Menú lateral agrupado** por áreas: Ventas, Clientes, Cobranza, Productos, Equipo, Gestión y Cuenta.
- **Búsqueda rápida (Ctrl + K)**: secciones, clientes (nombre, ID o RUT), productos y acciones (nueva venta, imprimir etiquetas, crear cupón, registrar cliente).
- **Resumen «Hoy»**: vendido, efectivo, fiado y abonos del día, stock bajo y cumpleaños del mes, con accesos a Caja y a la búsqueda.
- **Libro diario**: el cliente se busca por ID o RUT (sin lista desplegable).
- Corrección general: todo lo marcado como oculto (hidden) se oculta siempre; antes algunos campos, como las cuotas, se veían aunque no correspondían.
## Bienvenida minimalista (avión de papel)

- Reemplaza la escena animada anterior. Dura 5 s en el inicio y en la base de datos: el saludo según la hora y el logo en azul al centro; el logo se **pliega como origami** y se transforma en un **avión de papel azul** que despega con una estela punteada, mientras el fondo se vuelve **transparente** y deja ver el sitio. Desde los 3,3 s ya se puede usar la página de atrás.
- Usa los colores del sitio (fondo claro de día, oscuro de noche con un azul más claro). Respeta «reducir movimiento». Archivos: js/bienvenida.js y css/11-bienvenida.css.
## Caja a pantalla completa en dos mitades

- La Caja ya no tiene título ni descripción: arriba solo va una barra con el negocio, el cajero, los atajos, el reloj y **Pantalla completa**.
- Se divide en **dos mitades iguales** que se ajustan al alto de la ventana (sin desplazarse): a la izquierda código, más vendidos, visor, teclado grande y billetes; a la derecha cliente, detalle (con su propio desplazamiento si hay muchos productos), cupón y medio de pago, totales y **Cobrar**. En pantallas angostas o muy bajas se apila.
- Corregido: en pantalla completa el botón del negocio del encabezado quedaba encima. Ahora la caja se mueve al nivel principal de la página mientras está maximizada (excepción agregada en css/02-registro.css) y vuelve a su lugar al salir.
## Versión 3.0

**Caja**
- **Comprobante de venta** imprimible (ticket de 80 mm con negocio, productos, total, IVA incluido, medios de pago, vuelto y código de barras) al cobrar y desde el desglose de cualquier venta («🖨 Comprobante»). Aclara que no reemplaza la boleta electrónica del SII.
- **Ventas en espera**: «Poner en espera» aparta la compra (productos, cliente y cupón) y «En espera» permite retomarla (hasta 10, guardadas en el equipo).
- **Cierre de caja**: resumen del turno o del día por medio de pago, descuentos, fondo inicial, abonos en efectivo y efectivo esperado; con el efectivo contado calcula si sobra o falta. Se imprime y se **guarda la cuadratura**.
- **Cierres de caja** (submenú de Caja): historial de cuadraturas con cuántas cuadraron, sobrantes y faltantes, detalle y **informe de cuadratura de caja** en PDF/Excel (
egocios.<id>.cierres).

**Productos con trazabilidad**
- **Proveedores**: ficha con datos, contacto (llamar, correo, WhatsApp), productos que entrega, recepciones, total comprado y por pagar (
egocios.<id>.proveedores).
- **Recepción de productos**: proveedor, factura/guía/boleta y número, fecha, pago (pagada o por pagar con vencimiento), adjunto de Documentos del local, productos por código con cantidad y costo. Al registrar: **sube el stock**, actualiza el costo (opcional) y deja la entrada en el **historial de cada producto** (stock antes → después). Historial con detalle, «Marcar pagada» e informe PDF/Excel (
egocios.<id>.recepciones).
- La **ficha del producto** muestra sus últimas recepciones y el proveedor habitual; el resumen «Hoy» muestra lo **por pagar a proveedores**.
- **Vender sin stock** es opcional (interruptor en Inventario; por defecto no se permite) y cada producto se puede **desactivar/activar** desde su ficha (no se vende, conserva su historial). Aplica en Caja, Registrar ventas y Libro diario.

**Clientes y cobranza**
- **Recordatorio por WhatsApp** con el mensaje ya escrito en Deudas y cobros y en la ficha del cliente.
- **Mis cupones** (perfil del cliente): los cupones recibidos con su código para copiar. En «Mis negocios», botones para **llamar** o escribir por **WhatsApp** al negocio.

**Base de datos**: indicadores generales (negocios, clientes, vínculos, cupos, deuda por cobrar, firmas y chats) y descarga de **negocios y clientes en Excel (CSV)**.

**Diseño**: encabezados de sección compactos (título y descripción en una franja delgada), gráfico de ventas de los últimos 7 días en «Hoy», aviso de **stock bajo** junto a Inventario en el menú y **submenús que se contraen** (Caja, Clientes, Turno; se recuerda en el equipo).
- **Menú lateral**: el nombre del negocio ahora va en una tarjeta compacta (letra más chica, máximo dos líneas, foto y estado más pequeños); el nombre completo aparece al pasar el mouse.
- **Resumen**: la ficha del negocio va al principio y se **contrae o despliega** (contraída por defecto; se recuerda en el equipo). Contraída muestra logo, nombre, RUT, ID, horario de hoy y si está abierto ahora; desplegada agrega rubro, administrador, teléfono, dirección, correo, horario de toda la semana y un acceso a Mi negocio.
- **Páginas de información** (Ayuda, Cursos, Nosotros, Blog, Términos, Privacidad…): el título ya no va en un cuadro grande; título y descripción quedan en una franja delgada con una línea fina debajo, y el margen superior es menor (el contenido empieza ~60 px más arriba).
- Ajuste de títulos: sin línea divisoria; más aire bajo el encabezado (~30 px) y la descripción debajo del título en tono suave, tanto en las páginas de información como en las secciones del perfil.
- **Botón «← Volver a …»**: al entrar a una sección desde otra (tarjetas de «Hoy», indicadores, enlaces, «Abonar», un cliente de la lista o la búsqueda Ctrl+K) aparece arriba un botón para volver a donde estabas (por ejemplo «Volver a Resumen»), sin pasar por el menú. Si entras desde el menú no aparece.
- **Herramientas rediseñada en dos paneles**: a la izquierda la lista de herramientas (tarjetas con ícono de color, nombre y descripción; la activa destacada) y a la derecha la herramienta elegida con su encabezado. Calculadora con teclas grandes y redondeadas, botones con el color de cada herramienta y Stickers con la vista previa arriba. En tablet y teléfono la lista pasa a una fila deslizable.

## Recuperación de clave («¿Olvidaste tu clave?»)

Todo el proceso ocurre en la página **¿Olvidaste tu clave?** en tres pasos: **1. Tu cuenta** (ID, RUT o correo; si hay varias, se elige), **2. Verificación** y **3. Clave nueva** (con medidor de seguridad y confirmación). Al terminar, «Ingresar ahora» lleva al ingreso con el ID ya escrito.

Dos formas de obtener el código:
- **📧 Código por correo (automático y gratis)**: lo genera el servidor (función de Netlify netlify/functions/recuperar.js) y llega al correo registrado en la cuenta, con el código y un enlace directo. Vence en 15 minutos, sirve una vez y hay un máximo de 3 envíos cada 15 minutos por cuenta. Usa **EmailJS** (plan gratis: 200 correos al mes). Si el sitio no tiene servidor (publicado arrastrando la carpeta), se usa como respaldo el envío desde el navegador con js/config-correo.js.
- **🔑 Ya tengo un código de recuperación** (vence en 24 horas y sirve una vez):
  - **Clientes**: lo genera el **negocio donde está registrado**, desde la ficha del cliente («🔑 Código de recuperación»), y se lo envía por WhatsApp con el mensaje ya escrito (enlace wa.me, sin costo) o lo copia.
  - **Negocios**: lo genera el equipo de **Soporte** desde la ficha de la cuenta en la base de datos («🔑 Generar código de recuperación de clave»), después de verificar la identidad.

Para activar el envío automático por correo, sigue **CONFIGURAR-RECUPERACION.md** (EmailJS, GitHub y Netlify).

Seguridad: el código se crea en el servidor y nunca vuelve al navegador; en la colección **recuperaciones** de Firestore se guarda solo su **huella SHA-256**, con vencimiento y marca de «usada». Las claves secretas (EmailJS privada, token de Meta) viven solo en las variables de entorno de Netlify, nunca en los archivos del sitio. La clave nueva se guarda igual que siempre (huella con sal + copia cifrada) y la cuenta recibe un aviso de seguridad. En negocios, la clave nueva se aplica a todos los negocios del mismo administrador.
## Actualización del 3 de noviembre de 2026

**Registro e ingreso**
- Registro: el título «Regístrate para acceder» va sobre las dos opciones, centradas. Cada opción es su propia pestaña (`#registrar-negocio`, `#registrar-cliente`): «Volver» (o el botón atrás del navegador) regresa a elegir; ya no existe «Cambiar opción». Con una opción elegida, la mitad derecha es solo del formulario y el pie de página queda en la mitad izquierda.
- Región y Ciudad/comuna en ambos formularios: listas enlazadas con las 346 comunas de Chile (`js/comunas.js`); al elegir la región se cargan sus comunas (ej. Valparaíso → Viña del Mar).
- Al registrarse se inicia sesión automáticamente y el perfil muestra una bienvenida con el ID de acceso («este es tu ID de acceso: cada vez que ingreses necesitarás este ID (o tu RUT) más tu clave»).
- Ingreso solo con **ID o RUT** más la clave (ya no con correo), para negocios y clientes.

**Sitio y perfil**
- Se quitó el selector de colores en todo el sitio (y en la base de datos): Ajustes solo tiene Día / Noche / Auto.
- Perfil: menú **Mi cuenta** con Ajustes, Soporte, Ayuda y, al final, Cerrar sesión.

**Inventario**
- Barra de herramientas en dos bloques (acciones | ajustes del stock); «Alerta de stock mínimo» con − / + y «Vender sin stock» como interruptor.
- Foto del producto (botón 📷 dentro del recuadro de la imagen; se guarda reducida), escáner de código de barra con la cámara (BarcodeDetector o ZXing) y unidad de medida (unidad, kg, g, L).
- Modificar, activar/desactivar, eliminar y cambiar los ajustes del inventario piden la clave del administrador.
- Recepción de productos: campos de cantidad y costo con el estilo del sitio.
- Etiquetas: junto a Imprimir, «Descargar ▾» en PDF (etiquetas listas para imprimir, con código de barra) o Excel.

**Herramientas**
- Stickers: tipo Precio / Oferta (muestra el % de descuento) / Promoción (2 × 1, 3 × 2…), «válido hasta», colores sugeridos y selector libre de color principal y de fondo.
- Arqueo de caja con la tabla de monedas y billetes del sitio.

**Cajeros, turnos y caja**
- Ficha del cajero: contrato en PDF o foto (se sube, se ve y se descarga desde la ficha; también queda en Documentos del local).
- Turno asignado: «Días fijos» (días de la semana + horario, con vigencia opcional) o «Periodo definido» (días elegidos en un calendario, con el mismo horario o uno por día).
- Iniciar o pasar turno: RUT primero (el nombre se completa solo), **apertura de caja** contando monedas ($10, $50, $100, $500) y billetes ($1.000 a $20.000) o escribiendo el monto, y **clave del administrador**.
- La Caja exige un turno abierto (si no lo hay, pide cajero y apertura). Se corrigió que el teclado del computador escribiera cada número dos veces, el botón «Aplicar» que se montaba sobre los números y, sin pantalla completa, las dos mitades crecen hasta mostrar todo.
- **Cierre de caja**: 1) clave del administrador, 2) cajero, 3) conteo de monedas y billetes (de menor a mayor: valor, cantidad, total), total en caja, saldo inicial (automático, de la apertura del turno), ventas en efectivo y saldo faltante/sobrante; a la derecha, el total vendido por cada medio de pago. Debe cuadrar en $0; si no, se exige un comentario. Al cerrar se guarda en «Cierres de caja», termina el turno, queda en el registro de turnos del cajero y se puede descargar (PDF/Excel) o imprimir el informe.

**Ventas**
- Libro diario: «Nueva venta» en pantalla completa; opción de un segundo medio de pago (se digita lo que paga con el primero y se muestra el faltante a pagar con el otro). Abrir el libro usa el mismo inicio de turno con apertura y clave; cerrarlo es el cierre de caja.
- El medio «Crédito A» ahora se llama simplemente **Crédito**.
- Registrar ventas: la cantidad se digita (ya no es una lista).

- Registro con una opción elegida: el título y la opción quedan centrados en la mitad izquierda (horizontal y verticalmente).

## Buscador del perfil (4 de noviembre de 2026)
- En el header del perfil hay un **buscador tipo Google**: mientras escribes muestra resultados agrupados (Acciones, Secciones, Clientes, Productos, Cajeros, Proveedores, Herramientas, Ayuda y páginas), cada uno con su ruta (ej. «Mi perfil › Ventas › Caja»), título y subtítulo, con la palabra resaltada. Al elegir uno te lleva ahí: un cliente abre su ficha, un producto abre Inventario filtrado, un cajero abre su ficha.
- Sin texto muestra búsquedas recientes y sugerencias. Se navega con ↑ ↓ y Enter; «/» o Ctrl+K enfocan el buscador.
- **Búsqueda por voz** 🎤 (Chrome, Edge y Safari): dictas y se busca solo.
- El botón «Mi cuenta» del header ahora se llama **«Opciones»** (Ajustes, Soporte, Ayuda y Cerrar sesión), para no repetir «Mi cuenta» del menú lateral.
- Se eliminó la carpeta de respaldo `respaldo-bd-2026-11-03`.

## Diseño único y sin IA (5 de noviembre de 2026)
- Se quitaron del sitio y de la base de datos los modos **Día / Noche / Auto** (y el botón Ajustes): el sitio tiene un solo aspecto claro. Se eliminaron `js/tema.js` y `js/colores.js`; `js/tema-inicial.js` fija el aspecto.
- Se quitó la **inteligencia artificial** (Creddy): el botón flotante, su chat, `js/ia.js`, `js/asistente.js`, `css/03-asistente.css`, la pestaña «Enseñar a la IA» de la base de datos y las menciones en Ayuda y Políticas. «Atención al cliente» del inicio lleva a la página de Ayuda; con sesión, Soporte sigue igual. La cinta de indicadores pasó a `css/01-base.css`.
- Inicio: el texto de bienvenida y el logo quedan centrados.
- Nuevo color de marca **#0096C7** (botones y elementos principales), con una paleta coherente: tinta azul petróleo #0B2A3C, acento #0077A3 para textos y enlaces, fondos suaves #F1F8FB y paneles oscuros #063A52 (formulario de registro). Se aplicó también a documentos PDF/Excel, contratos, stickers y bienvenida.

## Tipografía y menú del inicio (5 de noviembre de 2026)
- Nueva tipografía **Inter** (Google Fonts) en todo el sitio y la base de datos. Es la alternativa libre más parecida a la letra de fintual.cl («Fintual Sans», que es propia de Fintual y no se puede usar).
- Inicio: se quitó «Atención al cliente». Arriba a la derecha quedan **Ayuda · Blog · Registrar** (Registrar como botón con el color de marca).
- Pie de página del inicio: sin Ayuda, Blog ni Cursos y financiamiento (solo en el inicio; en las demás páginas y en el perfil siguen igual).

## Nueva esencia visual (5 de noviembre de 2026) — `css/12-esencia.css`
Inspirada en diseños tipo «Mindly» y «.eva»: claro, sereno y con aire.
- **Inicio**: logo a la izquierda, menú en píldora de vidrio al centro (Ayuda · Blog · Cómo funciona · Nosotros) e «Ingresar» / «Registrar ↗» a la derecha. Gran título en serif con palabra en cursiva («Fiado ordenado, *barrio fuerte.*»), subtítulo y dos botones (Crear cuenta gratis · Ver cómo funciona), sello giratorio, cielo suave celeste-lila-durazno con nubes difusas.
- Al centro, un panel de vidrio con un ejemplo de «Hoy en tu negocio» (ventas, barras, fiado, clientes al día) y **tarjetas flotantes** (Caja, Inventario, Cupo disponible, Ventas y fiado en orden). El ingreso es una tarjeta de vidrio a la derecha (en celular, primero).
- **Tipografías**: Inter para el texto e **Instrument Serif** para los títulos (Google Fonts).
- **Coherencia en todo el sitio**: botones tipo píldora #0096C7, tarjetas y ventanas muy redondeadas con sombra suave, campos blancos, fondo cálido #F6F7F5 con el mismo cielo en páginas, registro (panel de formulario claro de vidrio), perfil (menú lateral claro, sección actual en píldora celeste, header translúcido) y base de datos (ingreso con degradado de cielo, pestañas en píldora).

## Ajustes de la portada y tipografía única (5 de noviembre de 2026)
- **Tipografía única: Roboto Condensed** en todo el sitio y la base de datos (texto y títulos; se quitaron Inter e Instrument Serif).
- **Inicio en una sola pantalla, sin desplazamiento** (en computador): a la izquierda el saludo, el título «Fiado ordenado, *barrio fuerte.*», el texto, la tarjeta «Ventas y fiado en orden», el panel «Hoy en tu negocio» y las tarjetas flotantes; a la derecha, solo el formulario de ingreso, centrado. En pantallas bajas se compacta (y oculta detalles secundarios) para seguir sin desplazamiento. En celular se apila y se puede desplazar.
- Se quitaron los botones «Crear cuenta gratis» y «Ver cómo funciona» (Registrar y Cómo funciona siguen en el menú superior).

## Letra del logo en todo el sitio (5 de noviembre de 2026)
- Tipografía única **Montserrat** (Google Fonts), la familia geométrica y ancha más parecida a la letra del logo, en todo el texto del sitio y de la base de datos. Sin palabras en cursiva.
- Menú superior del inicio (Ayuda · Blog · Cómo funciona · Nosotros) solo como texto, sin fondo de botón; al pasar el cursor se subraya.
- Pie de página con letras más grandes (0,85 rem) y más contraste.
- Header del inicio: se quitó «Ingresar» (el formulario de ingreso ya está a la vista); el menú Ayuda · Blog · Cómo funciona · Nosotros quedó a la derecha, junto a «Registrar».
- Header y pie de página sin subrayado al pasar el cursor (solo cambia el color).
- Base de datos: en el ingreso, el saludo, el logo y el lema quedan centrados en la mitad izquierda.
- Caja: teclado más chico (solo escribe la cantidad) y **«Paga con»** en la mitad derecha, junto al medio de pago: se digita el monto que entrega el cliente (o se usan los billetes rápidos +$1.000… / Exacto / ✕) y se calcula el vuelto. Aparece cuando hay una parte en efectivo; la tecla «+» lleva a ese campo y Enter cobra.
- Caja: se quitó «Poner en espera» y «En espera». La mitad izquierda ahora tiene arriba una **ficha del producto** buscado o agregado (foto o ícono, nombre, categoría, código, precio y stock; se actualiza mientras se escribe) y los **accesos rápidos** en mosaico (los más vendidos, o los últimos agregados si aún no hay ventas); abajo quedan la cantidad y el teclado. En pantalla completa todo cabe en el alto.
- Caja: el teclado ocupa toda la parte inferior de la mitad izquierda (todo el ancho y hasta abajo), en vista normal y en pantalla completa.

## Documentos con la esencia del sitio (5 de noviembre de 2026)
- **PDF de informes y listados** (ventas, inventario, cierres, deudas, etc.): sin franja de color; rótulo «DOCUMENTO» en celeste, título grande en tinta con barra corta de acento, datos en un bloque claro de esquinas redondeadas, tabla con encabezado celeste claro (#E3F5FB) y texto celeste oscuro, filas con línea fina, totales en un bloque claro y pie con línea suave y acento #0096C7.
- **Excel**: misma paleta (título en tinta con línea celeste, encabezados celeste claro, líneas finas, letra Montserrat).
- **Impresiones** (stickers, etiquetas, comprobante y cierre de caja): letra Montserrat, colores del sitio y esquinas más redondeadas; se espera a que cargue la letra antes de imprimir. Etiquetas con franja superior #0096C7 y categoría en celeste (también en el PDF de etiquetas).
- **Contrato PDF**: sin franja azul superior; rótulo «CONTRATO» en celeste, título en minúsculas, marcadores redondos y líneas suaves (el texto sigue en negro).

## Asistente IA del perfil y Pedidos para retirar (5 de noviembre de 2026)
- **Botón IA** en el encabezado del perfil, al lado de «Opciones»: logo de la «O con paréntesis» con un destello azul. Abre un panel de chat.
  - Es un motor local (no usa un modelo externo ni envía datos fuera): aprende leyendo el propio contenido del sitio (`CREDI_INDICE_SITIO` en `js/paginas.js`: páginas, ayuda, blog, políticas), las secciones del menú y las herramientas.
  - Con sesión de negocio responde con los datos del local: ventas de hoy/ayer/semana/mes/año, quién debe, stock bajo, más vendidos, turno y caja, clientes y productos (por nombre, SKU o código). Cada respuesta trae enlaces para ir a la sección.
- **Pedidos (pickup)**, pago **solo en efectivo al retirar**:
  - Cliente → «Pedir para retirar»: elige el negocio vinculado, arma el carrito con el catálogo (respeta el stock), agrega una nota y envía.
  - Negocio → Ventas › «Pedidos (pickup)»: KPIs, pestañas Activos/Historial, detalle con ID/SKU, producto, cantidad, valor y subtotal, y tiempo transcurrido en cada paso.
  - Estados: **Pedido solicitado → En preparación → Listo para retiro → Retirado** (o Cancelado con motivo; el cliente solo puede cancelar mientras está «solicitado»).
  - Al marcar «Retirado» se registra la venta en efectivo (en las compras del cliente), se descuenta el stock y suena la **caja registradora** (`CREDI_SONIDO.caja()` en `js/sonidos.js`).
  - Se revisa cada 4 s: insignia en el menú, aviso emergente y sonido cuando llega un pedido nuevo (negocio) o cuando está listo (cliente).
  - Datos: arreglo `pedidos` dentro del negocio (últimos 300). Funciones en `js/db.js`: `catalogoNegocio`, `crearPedido`, `cambiarEstadoPedido`, `pedidosDeNegocio`, `pedidosDeCliente`.
- **Cliente de prueba** `C900001` («Cliente Demo»), vinculado a ONIXXOS con cupo de $50.000. Sus datos de acceso están en `CREDENCIALES-CLIENTE-DEMO.txt` (no se publica).
## Pickup: lista de recolección, cambios del cliente y chat (5 de noviembre de 2026)
- **Inventario:** nuevo campo «Ubicación en el local» (ej. «Pasillo 2 · Estante B»), que se guarda en la bitácora del producto.
- **Negocio:** cada pedido muestra una lista de recolección ordenada por ubicación, con casillas «Listo» y una barra de progreso («Recolectados X de Y»). Al marcar el primer producto, el pedido pasa a «En preparación». Si faltan productos, «Listo para retiro» pide confirmación.
- **Cliente:** mientras el pedido está solicitado o en preparación, puede usar «Cambiar o quitar productos»: cambiar la cantidad, reemplazar por otro producto, quitar o agregar. Los productos ya recolectados quedan bloqueados. El negocio recibe un aviso con sonido y una nota en el chat.
- **Chat del pedido** entre cliente y negocio mientras el pedido está abierto. Al cerrarse queda como historial. Los mensajes nuevos suenan y muestran un aviso emergente.
- **Datos:** `items[].recogido/recogidoEn/recogidoPor/ubicacion`, `chat[]` y `editadoEn`. Funciones en `js/db.js`: `recolectarItemPedido`, `editarItemsPedido` y `mensajePedido`.
## Menú lateral en tarjetas (5 de noviembre de 2026)
- El logo, el tipo de cuenta y el selector de negocio van juntos en una tarjeta blanca arriba del menú.
- Cada grupo de accesos (Ventas, Clientes, Cobranza, Productos, Equipo, Gestión, Cuenta) va en su propio contenedor, igual que las tarjetas de indicadores. «Resumen» va en uno propio.
- La sección actual se marca con un botón azul de la marca y texto blanco. Al pasar el cursor, fondo celeste suave.
- **Menú contraído:** el logo cuadrado en su tarjeta y todos los iconos en una sola columna blanca redondeada, con separadores entre grupos. La sección actual se ve en un círculo azul con halo, y los contadores quedan sobre el icono.
- Estructura: `js/perfil.js` (`dibujar`) genera `.menu-bloque` › `p.menu-grupo` + `ul.menu-lista`. Estilos al final de `css/12-esencia.css`.
## Espaciado simétrico y bordes coherentes (5 de noviembre de 2026)
- **Un solo hueco** (`--hueco: 14px`) entre el menú, el encabezado y las tarjetas, en los cuatro lados, como un tablero. El fondo es gris claro, y las tarjetas del menú y el encabezado flotan en blanco. En el escritorio se oculta la barra del menú (sigue desplazándose con la rueda o el gesto). El encabezado se corre lo mismo que la barra del contenido (`--barra`, medido en `js/perfil.js`) para que los bordes derechos coincidan.
- **Un solo radio para botones y campos** (`--radio-control: 10px`) en todo el sitio: botones, pestañas, chips, campos de formulario, buscador, menú y la página de base de datos. Solo siguen redondos los botones de icono (+/−, voz, enviar de la IA) y las etiquetas de estado.
- **Títulos de sección** sin margen inferior extra: 12px hasta el contenido, igual en todas las secciones. Entre bloques, el mismo hueco de 14px.
- El asa para contraer el menú quedó centrada en el hueco, sin tapar el contenido.
## Versión 4.0 (5 de noviembre de 2026) — `css/13-v4.css`
Nuevo formato visual para todo el sitio. Se mantienen toda la información y las funciones.
- **Vidrio esmerilado** sobre un fondo de luz de colores suave (cielo, lila, durazno y rosa). Las tarjetas del contenido son blancas y el encabezado y la ventana de la IA son de vidrio lechoso.
- **Color de acción:** azul vivo `#2F7CF6` (variable `--marca`). Tinta `#1F2633` y textos suaves `#6E7785`.
- **Menú lateral:** un solo panel de vidrio flotante con la cuenta arriba. Cada grupo muestra su título con el número de accesos («Ventas: 6») y sus accesos en una tarjeta blanca. La sección actual va en azul y los contadores en círculos rojos. **Contraído:** riel de vidrio con el logo, los conteos y la sección actual en un cuadrado azul.
- **Títulos** en tipo oración (sin mayúsculas forzadas).
- **Ordenar menú:** el botón «⇅ Ordenar menú», al final del menú del negocio, muestra flechas para subir y bajar cada grupo. «✓ Listo» termina y «Restablecer» vuelve al orden original. «Resumen» siempre queda primero. El orden se guarda en este navegador (`localStorage`, clave `credi_menu_orden`).
- Los colores de marca de `12-esencia.css` ahora son variables (`--marca`, `--marca-oscura`, `--marca-clara`, `--marca-rgb`), así que se cambian en un solo lugar. El botón IA conserva su luz azul.
## Coherencia de diseño 4.0 y nuevo registro (5 de noviembre de 2026)
Revisión completa del sitio: las 25 secciones del negocio, las 11 del cliente, las páginas públicas, el registro y la base de datos. No hubo errores de JavaScript ni desbordes. Se unificó todo con un mismo sistema (al final de `css/13-v4.css`):
- **Tres radios:** tarjeta 20px, barra o aviso 14px, control 10px.
- **Un solo hueco** de 14px entre bloques (12px bajo el título de la sección).
- **Títulos:** un tamaño por nivel (h1 1.2rem, h2 1.05rem, h3 0.92rem), sin mayúsculas forzadas.
- **Dos tipos de tabla** con la misma tipografía: de datos (`rc-tabla`, encabezado gris en mayúsculas pequeñas y texto en tinta) y de «dato: valor» (detalle de venta, ficha del negocio, mi cuenta), con línea entre filas.
- **Barras de herramientas y avisos** en vidrio claro. Campos de 40px con el mismo relleno, incluidos los sueltos (el selector de periodo de «Cierres de caja» no tenía estilo).
- **Indicadores** en una sola fila cuando caben, sin tarjetas huérfanas.
- **Registro rediseñado:**
  - Portada con título, subtítulo y dos tarjetas completas clickeables, con ícono, descripción y «Crear cuenta →».
  - Al elegir: título «Estás registrándote como…», un subtítulo que explica qué viene y el formulario en una tarjeta blanca, con chip de paso y barra de progreso (negocio: 2 pasos).
  - Secciones con etiqueta pequeña, campos cortos de a dos y botones alineados. Pie en una línea.
  - Se quitaron la ilustración que se cruzaba con las tarjetas y el recuadro doble del formulario en el celular.
- La bienvenida con el ID después de registrarse ya seguía este sistema y se mantuvo.
## Indicadores 4.0 y nueva sección «Documentos» (5 de noviembre de 2026)
- **Indicadores:** todas las tarjetas (`.perfil-tarjeta` en cada sección y `.tb-card` del tablero del Resumen) siguen un mismo diseño:
  - Número grande, etiqueta en mayúsculas pequeñas, barra de acento con degradado y un brillo suave del mismo tono.
  - Cinco acentos que se repiten por posición: cian, violeta, rosa, azul y turquesa.
  - Los valores en porcentaje llevan un anillo que lo dibuja.
  - Lo aplica `decorarIndicadores()` en `js/perfil.js`, que vigila el contenido y decora lo nuevo.
- **Gráficos:**
  - Barras de 7 días y de meses con degradado cian → violeta.
  - Columnas y barras horizontales con degradado por serie.
  - Línea con puntos blancos.
  - Torta en forma de anillo con la misma paleta.
- **Errores corregidos:**
  - La torta y la línea del tablero se veían de 20px por la regla general `.perfil svg`.
  - Las barras de meses con valor $0 se veían altas porque heredaban el relleno de la regla `.barra` del registro.
  - El título de «Resumen» era más grande que el de las demás secciones.
- **Documentos** (antes «Documentos del local», id `documentos-local`), con estilo de gestor de archivos:
  - Ruta «Documentos • carpeta» y título con vista **Lista / Cuadrícula** (se recuerda en el navegador), búsqueda en vivo y botón «Subir documento» (ahora en una ventana).
  - **Carpetas** por tipo de documento («Todos» y cada tipo usado), con cantidad de archivos, peso y monto.
  - Lista con casillas, orden por nombre, fecha, tipo, monto o tamaño, ícono PDF/IMG, ver y eliminar.
  - Selección múltiple con «Eliminar» en bloque. La cuadrícula muestra tarjetas de archivo.
## Registro en dos momentos, clientes sin contrato, RUT estricto y recorrido guiado (7 de noviembre de 2026)
- **Registro de negocio en un solo paso:** solo se crea la cuenta del administrador (nombre, RUT, correo, teléfono y clave). Se corrigió el formulario cortado arriba: el centrado vertical ahora es «seguro» y el formulario parte desde arriba cuando no cabe.
- **Primer negocio obligatorio:** al entrar por primera vez se abre una ventana, sin desplazamiento, para registrar el negocio. No se puede cerrar con Escape; la única salida es «Cerrar sesión». Pide:
  - Nombre del negocio, tipo de sociedad (persona natural con giro, EIRL, Ltda., SpA, S.A., etc.) y RUT del negocio.
  - **Giro del SII**: lista de actividades CIIU4.CL comunes del comercio, más «Otra» con su código de 6 dígitos.
  - Dirección, región, comuna y teléfono.
  - Logo (opcional) y representante legal (nombre y RUT, con «soy yo»).
  - `configurarNegocio()` en `js/db.js` lo guarda. Las cuentas antiguas no tienen la marca `configurado: false`, así que no ven la ventana.
- **RUT estricto** (`problemaRut()`), en registros nuevos de administradores, negocios, representantes y clientes:
  - Dígito verificador correcto.
  - Rechaza RUT de relleno o de prueba: dígitos repetidos (11.111.111-1), secuencias (12.345.678-5) y números redondos.
  - Rango según el tipo: persona natural de 1.000.000 a 49.999.999; sociedad desde 50.000.000.
  - Sin acceso a una fuente oficial (SII o Registro Civil) no se puede confirmar a quién pertenece un RUT.
- **Clientes con o sin contrato:**
  - Al registrar un cliente desde el negocio, la casilla «Suscribir contrato» (marcada por defecto) genera el contrato y la firma. Si se desmarca, el cliente queda **sin contrato** (`ficha.sinContrato`).
  - Los clientes sin contrato llevan la etiqueta «Sin contrato» en la lista y en Cupos, y no aparecen con contrato en firmas ni documentos.
  - Su cupo lo asigna el negocio directamente con «Asignar cupo», confirmando con la clave de administrador (`asignarCupoSinContrato()`).
- **Recorrido guiado:**
  - Al crear la cuenta (negocio: después de registrar el primer negocio; cliente: después de la bienvenida) se resalta cada sección del menú con «Paso N de M · Esta es la sección…».
  - Botones «Anterior», «Siguiente» y **«Omitir recorrido»**, además de las teclas ← → y Escape.
  - Se puede repetir desde Opciones → «Ver recorrido guiado».
- **Botón «Opciones» (engranaje):** su menú quedaba detrás de las tarjetas del contenido. Ahora el encabezado va en una capa superior.
## Menú que se ordena arrastrando, nada escondido, IA y portada del registro (7 de noviembre de 2026)
- **Ordenar el menú manteniendo presionado** (como en el tablero), con mouse o con el dedo:
  - Se mantiene presionado un grupo unos 0,35 s; el grupo flota bajo el puntero y un hueco punteado muestra dónde quedará.
  - Al soltar, el orden se guarda.
  - Un toque corto sigue abriendo la sección, y las flechas de «Ordenar menú» siguen disponibles.
- **Información que quedaba escondida:**
  - Las tablas ya no esconden columnas a la derecha: «Opciones» de Clientes, «Valor de venta», «Margen» y «Acciones» de Inventario, «Aumento» de Cupos y los montos de Reportes. Tienen menos relleno lateral, encabezados en dos líneas y los textos se acomodan; montos y códigos siguen en una línea.
  - El brillo de los indicadores ahora se dibuja dentro de la tarjeta, sin `overflow: hidden`, que podía recortar menús y globos que se abren en ella.
  - El menú «Opciones» ya se había corregido.
- **IA:** las sugerencias de preguntas se acomodan en varias líneas con desplazamiento vertical visible. Antes iban en una fila con un desplazamiento horizontal oculto.
- **Registro:** la portada con las dos opciones ya no se desplaza. Título, tarjetas y pie se ajustan al alto de la pantalla; probado a 600 y 768 px de alto.
## Correo de bienvenida y documentos con indicadores y gráficos (7 de noviembre de 2026)
- **Correo de bienvenida** al correo registrado en tres casos: un administrador crea su cuenta de negocio, un cliente activa su cuenta, o un negocio registra a un cliente.
  - **Contenido:** saludo, ID de la cuenta destacado, tipo de cuenta, fecha, un dato propio de cada caso (primer paso, negocio de confianza o cupo), tres próximos pasos, botón y aviso de seguridad.
  - **Diseño:** el logo de CREDIBARRIO arriba (`img/logo-correo.png`, blanco sobre azul marino #111184, recortado a lo ancho).
  - **Plantilla:** `plantillas-correo/bienvenida.html`, para pegar en EmailJS. El sitio solo envía datos, nunca el HTML.
  - **Envío:** `js/correo-bienvenida.js` arma los datos y envía. La función `netlify/functions/bienvenida.js` envía desde el servidor solo al correo guardado, una vez por registro y solo para registros recientes; si el servidor no está activo, se envía desde el navegador.
  - **Activación:** `CONFIGURAR-CORREO-BIENVENIDA.md`. Mientras no se configure, los registros funcionan igual, sin correo.
- **Documentos PDF con indicadores y gráficos:** inventario y stock, historial de ventas, libro, informe de deuda del cliente, deudas, ranking de clientes, abonos y los demás.
  - **Tarjetas de indicadores:** por ejemplo productos, unidades, valor del stock y stock bajo; o total vendido, ventas, ticket promedio y fiado; o cuotas, abonado, pendiente y atrasado.
  - **Gráficos:** barras verticales, barras horizontales y barras de proporción con leyenda y porcentaje.
  - Se calculan con las mismas filas que se descargan.
  - Si no caben junto a la tabla, van en una hoja propia al inicio. Las cifras que ya están en los indicadores no se repiten en el bloque de datos. En hojas horizontales los datos van en tres columnas.
- **Excel:** nueva hoja «Indicadores» con las mismas tarjetas y gráficos (como imagen).
## Documentos emitidos y «Verificar documentos» (7 de noviembre de 2026)
- **Registro automático:** cada PDF o Excel descargado desde el perfil queda registrado con su **N.º de documento**. El formato es `CB-AAAAMMDD-HHMMSS-XXX`: los 3 caracteres al azar evitan que dos negocios repitan un número. Se guardan dos copias:
  - `emitidos/{folio}`: copia completa. Solo la abre el negocio.
  - `verificaciones/{folio}`: copia **sin datos personales**. Nombres, RUT, teléfonos, correos, direcciones, cajeros y responsables se reemplazan **antes de guardarse**, así que el navegador de quien verifica nunca los recibe.
  - Ambas llevan la **huella SHA-256** del documento completo. Funciones en `js/db.js`: `registrarEmitido`, `leerEmitido` y `verificarDocumento`; la limpieza y el dibujo del documento están en `js/verificar.js`.
- **Perfil → Documentos → «Documentos emitidos»:**
  - Pestaña con **clave del administrador**, válida por 15 minutos.
  - Carpetas por categoría: Ventas y caja, Inventario, Cobranza, Clientes, Indicadores y reportes, Proveedores y recepciones.
  - Buscador y lista. Cada documento tiene «Ver» (copia completa) y «Vista pública» (como lo ve quien verifica).
  - Casilla «Verificar» por N.º de documento.
- **Página pública «Verificar documentos»** (`#verificar`, enlace en todos los pies de página):
  - Se escribe el N.º de documento y se muestra el sello «Documento auténtico» (emisor, fecha, formato y huella) junto con el documento: datos, indicadores, gráficos, tabla, totales y pie.
  - Los datos personales aparecen como **franjas difuminadas con los colores del fondo del sitio**.
  - Admite enlace directo: `?folio=CB-…#verificar`.
- El pie de cada PDF ahora dice dónde verificarlo.
## Logo en los correos y plantilla de recuperación (7 de noviembre de 2026)
- **Recuperación de clave** con el mismo diseño de la bienvenida: logo, código grande, botón «Crear mi clave nueva» y aviso de seguridad (`plantillas-correo/recuperacion.html`, para pegar en la plantilla de EmailJS que ya existe). El sitio y la función de Netlify ahora envían `logo_url` y `anio`.
- **Logo:** los correos lo cargan desde la dirección pública del sitio (`img/logo-correo.png`, PNG de 17 KB), porque los programas de correo no muestran imágenes incrustadas. Se puede fijar la dirección en `js/config-correo.js` → `sitioUrl`; si queda vacía, se usa la del sitio publicado. No se usa WebP porque Outlook para Windows y otras aplicaciones de correo no lo muestran.
- **Bienvenida:** el ID también va en el asunto de las tres variantes (negocio, cliente y cliente registrado por el negocio).
## Imágenes en WebP, enlace del encabezado y página «Precios» (7 de noviembre de 2026)
- **WebP automático:** toda imagen que se sube (foto de perfil, foto y logo del negocio, fotos de productos, documentos del local y contratos de cajeros en foto) se convierte a **WebP** en el navegador antes de guardarse (`aWebp` en `js/perfil.js`). Si un navegador antiguo no sabe crear WebP, se guarda en JPEG. Los PDF se guardan tal cual. Las firmas siguen en PNG (necesitan fondo transparente). En los PDF y Excel descargados el logo se convierte solo a JPEG, así que funciona igual.
- **Encabezado de la portada:** «Verificar documentos» se había colado en el menú superior con otro estilo. Ahora el menú es Ayuda · Blog · Cómo funciona · **Precios** · Nosotros, y «Verificar documentos» queda solo en los pies de página.
- **Página «Precios»** (`#precios`, en el encabezado y en los pies de página; `paginaPrecios`/`iniciarPrecios` en `js/paginas.js`):
  - **Plan Barrio — $5.990/mes** y **Plan Barrio Pro — $9.990/mes** (destacado), cada uno con su lista de lo que incluye. Los textos y límites están en `PLANES` (`js/paginas.js`) y se cambian ahí. Por ahora son informativos: la app todavía no limita nada según el plan.
  - **«Suscribirme»** abre una ventana con nombre, correo, teléfono y negocio (se completan solos si hay una sesión de negocio abierta) y la aceptación de los términos. Guarda la solicitud en la colección `suscripciones` con `estado: "pendiente-pago"` (`solicitarSuscripcion` en `js/db.js`) y muestra el N.º de solicitud (`SUS-AAAAMMDD-XXXXX`). **No se cobra ni se pide medio de pago**: eso se conectará más adelante.
  - Preguntas frecuentes al final (cuándo se cobra, cambio de plan, datos).
- `js/config-correo.js`: `sitioUrl` ya apunta a `https://credibarrio.netlify.app` (logo de los correos).
## Correos con diseño nuevo y páginas con el fondo de la portada (7 de noviembre de 2026)
- **Plantillas de correo** (`plantillas-correo/bienvenida.html` y `recuperacion.html`), con el estilo de la referencia: hoja blanca de bordes redondeados sobre fondo gris, logo negro (`img/logo-correo-negro.png`) y botón «Ingresar» con borde, títulos resaltados en verde lima (`#C9F26B`), botones negros, tarjetas blancas con sombra marcada y tarjetas negras.
  - El **ID de registro** y el **código de recuperación** van en el mismo cuadro punteado que muestra el sitio al registrarse.
  - Bienvenida: datos de la cuenta en 4 tarjetas, bloque gris «Ver cómo funciona» y los próximos pasos (`paso1`…`paso3`) en una tarjeta negra de tres columnas.
  - Recuperación: tres consejos de seguridad en una tarjeta negra y un bloque gris «¿Necesitas ayuda?».
  - El logo y los enlaces fijos apuntan a `https://credibarrio.netlify.app`, así el diseño se ve completo incluso en «Test It» de EmailJS. En el celular las columnas se apilan.
- **Páginas de información** (Ayuda, Nosotros, Cursos, Blog, Precios, Términos, Privacidad, Verificar…): usan el **mismo fondo degradado de la portada** (antes tenían un fondo gris propio). El encabezado tiene etiqueta del grupo («Centro de ayuda», «Aprende», «Legal», «Conócenos»…, en `GRUPO_PAGINA` de `js/paginas.js`), título grande con línea azul y la descripción debajo, alineados a la izquierda.
- **Nosotros:** el texto del banner va en una tarjeta clara y ya no queda encima de los árboles.
## Revisión de diseño en celular, tablet, horizontal y TV (7 de noviembre de 2026) — `css/14-responsive.css` y `js/responsive.js`
- **Portada en celular:** ya se puede desplazar (antes quedaba cortada a la altura de la pantalla). Las tarjetas flotantes ya no tapan texto: en celular y tablet se ocultan, y en computador se movió «Inventario» y se quitó «Cupo disponible», que tapaba cifras. Nuevo botón **☰** junto a «Registrar» con Ayuda, Blog, Cómo funciona, Precios, Nosotros y Verificar documentos.
- **Pie de página:** la misma separación del contenido en todas las páginas (32–56 px según la pantalla) y una línea suave arriba.
- **Cabecera del perfil:** todos los botones a la misma altura (40 px) y centrados en la misma línea (el buscador quedaba 4 px más abajo).
- **Celular:** el menú lateral tiene bordes rectos. Los menús de Opciones y «⋯», y los resultados del buscador, se abren a todo el ancho y con fondo sólido (antes «Opciones» se salía por la izquierda y los resultados medían 85 px). Al tocar el buscador, ocupa toda la fila. Nunca quedan dos menús abiertos a la vez.
- **Textos en vertical (letra bajo letra):** se reemplazó `overflow-wrap: anywhere` por `break-word` en todo el sitio. La tabla de monedas y billetes de la apertura de caja vuelve a ser una tabla en celular. Además, la numeración de los pasos del modal de apertura quedó 1 · 2 · 3.
- **Caja:**
  - Botón **Escanear** junto al código: usa la cámara del celular o tablet y agrega el producto. Reutiliza el lector del Inventario (BarcodeDetector o ZXing).
  - El botón de pantalla completa es solo un ícono en celular.
  - En pantalla completa vertical, la hora, «Cierre de caja» y el ícono quedan en una línea, y las dos mitades se apilan sin cortes.
  - Con el teléfono girado, las dos mitades van lado a lado y cada una se desplaza sola. El alto usa exactamente la pantalla (antes tenía un mínimo de 460 px).
  - El pago ya no se sale por la derecha.
- **Recepción:** las pestañas «Nueva recepción» / «Historial» usan el estilo de «Agregar proveedor» (azul) y «Registrar recepción» (blanco con borde).
- **Correos:** `plantillas-correo/index.html` muestra el código de cada plantilla con un botón «Copiar código» y los pasos para EmailJS.
- Revisado automáticamente (desbordes, textos en vertical, superposiciones) en las 25 secciones del perfil y las páginas públicas en 375×812, 768×1024, 812×375 (horizontal), 1024×600, 1366×768 y 1920×1080.
## Correos activados (7 de noviembre de 2026)
- `js/config-correo.js`: `templateBienvenida: "template_g4mja0z"` y `templateId: "template_a36249j"` (recuperación de clave). Desde el sitio publicado, los registros envían el correo de bienvenida y «¿Olvidaste tu clave?» envía el código, directamente con EmailJS desde el navegador.
- **Franja de color bajo el pie (7 nov 2026):** venía de un relleno inferior del `<body>` (12–32 px) de un diseño anterior, que dejaba ver el degradado debajo del pie. Se quitó en `css/14-responsive.css`; ahora el pie llega hasta el borde en celular, tablet y computador.

## Saludo de la portada estable y emergentes coordinados (7 de noviembre de 2026)
- **Saludo animado:** `js/saludo.js` agrega un molde invisible con el texto completo. Así la cápsula tiene desde el inicio su tamaño final y la portada ya no sube y baja mientras se escribe. En pantallas de hasta 480 px la letra es un poco más compacta para que todo quepa en una línea (probado con «Buenas tardes», el saludo más largo).
- **Menú de Soporte** (Opciones → Soporte): en celular se abre a todo el ancho de la cabecera, completo y con fondo sólido, como los demás emergentes. Antes quedaba a la izquierda, fuera de la pantalla. En tablet y computador se corrigió su posición (la cabecera con desenfoque desplazaba el «fixed») y se mantiene dentro de la pantalla (`js/soporte.js`).
- **Un solo emergente a la vez** (`js/responsive.js`): al tocar Opciones, «⋯», IA, el buscador o Soporte, se cierra cualquier otro menú que estuviera abierto.
## Portada en celular y tablet: el panel de ejemplo vuelve a ser decoración (7 de noviembre de 2026)
- El panel «Hoy en tu negocio · $184.500» ocupaba todo el ancho, igual que el formulario de ingreso, y parecía información real. Ahora es más chico: 211 px de ancho en celular (173 px en pantallas de 320 px) y 237 px en tablet, contra 343–480 px del formulario. Va a la izquierda, con las tarjetas «Inventario» y «Caja» y el sello circular «barrio fuerte» a su lado.
- El sello se copia dentro de la ilustración con `js/responsive.js` (`.in-sello-movil`). El original queda junto al título, donde en pantallas angostas tapaba el texto.
- Revisado en 320, 375, 430 y 768 px: ninguna decoración tapa texto ni sale de la pantalla. En computador la portada no cambia.
## Contenido siempre bajo la cámara del teléfono (7 de noviembre de 2026)
- Se quitó `viewport-fit=cover` del `<meta name="viewport">` de `index.html`. Esa opción hacía que el sitio se dibujara también detrás de la cámara (notch o perforación). Sin ella, el propio teléfono deja todo el contenido debajo de la cámara en vertical y al costado en horizontal: cabecera, menús, ventanas emergentes y caja a pantalla completa.
- `<meta name="theme-color">` en `index.html` y `base-de-datos.html`: la barra de estado del teléfono (donde está la cámara) toma el color de fondo del sitio. `js/responsive.js` lo actualiza si el fondo cambia.
- Márgenes de seguridad (`env(safe-area-inset-*)`) para la caja a pantalla completa, el menú lateral y las ventanas emergentes, por si algún navegador igual dibuja bajo la cámara.
## Lector de código de barra y venta por peso (7 de noviembre de 2026)
### Lector de código de barra
- Botón **Escanear** (cámara del celular, tablet o notebook) junto al campo de código en **Registrar ventas** (venta nueva y venta antigua), **Libro diario** y **Recepción de productos**. En la **Caja** y en **Inventario → Agregar producto** ya estaba. Usa `botonEscanear()` en `js/perfil.js`, que reutiliza el lector de `escanearCodigo()` (BarcodeDetector o ZXing).
- Un lector tipo **pistola** (USB o Bluetooth) funciona directo en esos mismos campos, porque escribe el código y presiona Enter.
### Venta por peso (a granel)
- Los productos con unidad **Kilogramo** o **Gramo** se venden por peso: el precio guardado es el de 1 kg (o 1 g). Al vender se abre **«¿Cuánto pesa?»**: se escriben los gramos de la balanza (o se elige 100 g, 250 g, 500 g, 1 kg o 2 kg) y se ve el precio al instante. Ejemplo: 2 tomates que pesan 200 g, a $1.000 el kg, cuestan **$200**.
- Funciona en **Caja**, **Registrar ventas** y **Libro diario**. En la Caja, si antes de escanear se digitan números en el teclado, se toman como los gramos. Para cambiar el peso de una línea se toca «⚖ 200 g». En Registrar ventas los gramos de cada línea se pueden editar.
- La cantidad queda en la unidad del producto (0,2 kg) y el **stock** baja exacto (20 kg → 19,8 kg), redondeado al gramo (`redCant`). Cada línea se redondea al peso: `totalItems` y `subtotalLinea`.
- **Etiquetas de balanza:** se aceptan códigos EAN-13 que empiezan con 2 (2 + código del producto de 6 dígitos + peso en gramos de 5 dígitos + dígito verificador). El producto debe tener como «Código de barra» los 7 primeros dígitos de su etiqueta (ej. `2001234`). Al escanear `2001234003508`, se agregan 350 g del producto sin preguntar.
- **Inventario:** con unidad kg o g, los campos dicen «por kg» y se explica cómo se vende. El stock admite decimales (12,5 kg).
- **Recepción:** las cantidades en kg admiten decimales y el resumen separa unidades y kilos («2 un. · 12,5 kg»).
- Comprobante, desglose y listas de ventas muestran «200 g × $1.000 el kg».
- Los productos por unidad (chocolate, desodorante, lechuga, paquete de arroz) siguen igual: unidad de medida «Unidad».
## Nombre automático al escanear en «Agregar producto» (7 de noviembre de 2026)
- En **Inventario → Agregar producto**, al escanear con la cámara, o al digitar el código y presionar Enter (lector tipo pistola), el sitio busca el código en **Open Food Facts**, una base pública y gratuita de productos de supermercado con unos 7.000 productos de Chile. Si lo encuentra, completa solo el **nombre** (con su contenido, ej. «Coca-Cola 350 ml»), y únicamente si el campo estaba vacío. El resto lo completa el empleado.
- Si no lo encuentra, o no hay internet, avisa «escríbelo tú» y el formulario sigue igual. El Enter del lector ya no guarda el formulario antes de tiempo.
- Las etiquetas internas de balanza (empiezan con 2) no se buscan.
## Marca y contenido neto de los productos (7 de noviembre de 2026)
- **Inventario → Agregar / Modificar producto:** nuevos campos **Marca** y **Contenido neto (peso o volumen)**, ej. «Colun» y «1 L». Son **solo informativos y reglamentarios** (lo que dice el envase): no cambian el precio ni el stock. La venta por peso sigue usando la **unidad de medida** (kg/g) y no se modificó.
- Al escanear un código, se completan **nombre, marca y contenido** desde Open Food Facts, cada uno solo si su campo está vacío. El nombre ya no lleva el contenido pegado, porque tiene su propio campo.
- Se muestran en: la tabla de Inventario (bajo el nombre), la ficha del producto (filas «Marca» y «Contenido neto»), la ficha de la Caja al escanear, el buscador del perfil y el catálogo de pedidos del cliente. Los cambios quedan en el historial del producto (`infoEnvase()` en `js/perfil.js`).
## Revisión visual con datos reales (enfoque celular) y escáner en pantalla completa (7 de noviembre de 2026)
- **Escáner en pantalla completa:** las ventanas se abren dentro del elemento a pantalla completa, porque en el Libro diario quedaban ocultas hasta salir de ella (`abrirModal`). La primera vez que se usa la cámara, si el navegador aún no tiene el permiso, se sale de la pantalla completa del navegador para que aparezca la pregunta «¿Permitir la cámara?». La caja sigue ocupando toda la ventana (`CREDI_SALIDA_POR_CAMARA`).
- **Tablas en celular (modo tarjeta, ≤ 640 px):** la etiqueta va a la izquierda y el dato completo a la derecha, con sus partes apiladas (nombre, ID, teléfono). Antes se apretaban lado a lado y quedaban en columna. Las celdas con botones (Recordar, WhatsApp, Abonar) bajan de línea en vez de salirse de la tarjeta. La celda «Opciones» ya no queda de 24 px, y el indicador de conexión del cliente va junto a su nombre.
- **Tablas de datos entre 641 y 760 px** (ficha del cliente, Mi negocio, Mi cuenta, Resumen): la etiqueta tenía `width: 1%` y al volverse grilla quedaba con el texto en vertical. Ahora tiene ancho automático.
- **Ficha del cliente en celular:** «Recordar por WhatsApp» e «Informe de deuda (PDF)» en dos botones del mismo ancho, con el texto completo.
- **Recepción:** la fila del código, «Escanear» y «+ Producto nuevo» baja de línea en celular. Las casillas con texto largo («Actualizar el costo…») ya no se salen.
- **Documentos:** el buscador y «+ Subir documento» ya no se salen en celulares de 360 px.
- **Menús:** al cambiar de sección se cierran Opciones, «⋯» y Soporte.
- Revisado con un negocio, un cliente y una venta con Crédito F de prueba (ya borrados): 26 secciones del perfil, sus ventanas y las páginas públicas en 360, 375, 430, 600, 720, 768, 812×375 y 1534 px. No quedaron contenidos fuera de su tarjeta, textos en vertical, botones con texto cortado ni elementos encimados.
## Propuestas de desarrollo, privadas en la base de datos (7 de noviembre de 2026)
- El documento con las 30 propuestas (5 etapas, Puntos CrediBarrio en la red y marco legal) queda en **base-de-datos.html → pestaña «🔒 Propuestas»**, visible **solo para el administrador del sitio** (los miembros del equipo no la ven).
- Va **cifrado** en `js/propuesta-cifrada.js`: el HTML se comprime (gzip) y se cifra con AES-256-GCM con una llave al azar; esa llave va sellada con la llave pública RSA-OAEP del sitio (la misma que protege las claves). Solo la llave privada que abre la clave de administrador puede descifrarlo, así que, aunque el archivo esté publicado, sin la clave no se puede leer. Se comprobó que el archivo descifra exactamente igual al original y que no contiene texto legible.
- **«Guardar como PDF»** abre la impresión del documento. Al presionar «Bloquear», el documento se borra de la pantalla.
- El original editable y el PDF están en `CREDIBARRIO\documentos\` (fuera de `sitio-web`, no se publican). Si se modifica la propuesta, hay que volver a cifrarla.

## App instalable (PWA) (7 de noviembre de 2026)
- `manifest.webmanifest`: nombre, colores, íconos (`img/app/`: 192, 512, 512 adaptable y 180 para iPhone) y atajos a Caja, Clientes e Inventario (al mantener presionado el ícono en Android).
- `sw.js` (service worker): hace instalable el sitio y guarda una copia de sus archivos (unos 40) para que la app abra aunque no haya señal. Siempre intenta primero la versión nueva desde internet, así que **cada publicación en Netlify actualiza la app sola**. Nunca guarda datos (Firebase, correos ni funciones de Netlify pasan directo). Si se agrega un archivo nuevo al sitio, conviene sumarlo a `ARCHIVOS` y cambiar `VERSION`.
- **Botón «Instalar app»**: en el menú ☰ de la portada y en Opciones del perfil. Aparece solo cuando el navegador permite instalar (Android, Chrome, Edge) y se oculta si ya está instalada. En **iPhone y iPad** muestra los pasos «Compartir → Agregar a pantalla de inicio».
- `_headers`: tipo correcto para el manifiesto y `sw.js` sin caché. La instalación funciona en el sitio publicado (HTTPS de Netlify).
## Firma del cliente en cada compra fiada (desafío 1 · 7 de noviembre de 2026)
- **Cuándo:** cada venta con **Crédito F** (fiado) a un cliente registrado, **con o sin contrato**, en **Caja**, **Registrar ventas** (nueva y antigua) y **Libro diario**. Si se cancela la firma, la venta **no se registra**. Los pedidos para retirar no la piden porque se pagan en efectivo.
- **Ventana «Consentimiento de la compra»** (`firmarCompraFiada` en `js/perfil.js`): muestra el cliente (con o sin contrato), los productos (incluidos los vendidos por peso), el monto que queda debiendo, las cuotas, la fecha del primer pago y el texto que acepta. El cliente debe:
  1. **Verificación** («captcha de conocimiento»): escribir el monto exacto que queda debiendo, lo que demuestra que leyó la compra.
  2. **RUT:** debe coincidir con su RUT registrado.
  3. **Firma en pantalla** (dedo, lápiz o mouse).
  
  Además debe marcar «Leí y acepto esta compra con pago diferido».
- **Huella digital (SHA-256)** de la compra: cliente, negocio, venta, fecha, RUT, productos, montos, cuotas y texto aceptado. Si alguien cambia después los datos, la huella ya no coincide.
- **Dónde se guarda:**
  - En la venta (`compras[].firma`): RUT, fecha, huella, verificación, con o sin contrato, y la referencia.
  - La **imagen** va aparte, en la colección **`firmas_ventas/{negocioId}_{ventaId}`** (unos 10 KB cada una), para que la ficha del cliente no crezca con cada firma (`guardarFirmaVenta` y `leerFirmaVenta` en `js/db.js`).
- **Dónde se ve:**
  - **Negocio:** etiqueta «✍ Firmada» en el historial de ventas; en el desglose, la fila «Firma del cliente» con **Ver firma** (imagen, texto aceptado, RUT, fecha y hora, verificación y huella).
  - **Cliente:** columna «Tu firma» con **✍ Ver mi firma** en su Historial de compras.
  - **Comprobante impreso:** «Compra con pago diferido firmada por el cliente», con RUT, fecha y huella.
  - **Base de datos → Firmas:** cada compra fiada firmada, con su imagen.
  - Las compras fiadas anteriores dicen «Sin firma (anterior)».
- Probado con un negocio y una clienta sin contrato de prueba (ya borrados, con su firma): validaciones de cada paso, guardado, desglose del negocio, historial del cliente, cancelación sin registrar nada y vista en celular.
### Pendiente de firma (ventas antiguas)
- En **Registrar ventas → Venta antigua** con Crédito F, la ventana de firma muestra **«El cliente no está: dejar pendiente de firma»** (pide confirmación). La venta se registra con `compras[].firmaPendiente = {desde, motivo}` y el cliente recibe un aviso para firmarla en su «Historial de compras». En ventas nuevas (Caja, Registrar venta nueva, Libro diario) la firma sigue siendo obligatoria.
- **Etiqueta «⏳ Por firmar»** en el historial de ventas; en el desglose, «⏳ Pendiente de firma desde…» con el botón **Firmar ahora** (cuando el cliente vuelve al negocio).
- **El cliente** puede firmarla desde su cuenta: columna «Tu firma» → **✍ Firmar ahora** (`firmarCompraPendiente` en `js/db.js`). Al firmar, se borra `firmaPendiente`, la firma queda marcada como **posterior** (el texto dice la fecha original de la compra) y el negocio recibe un aviso.
- Probado de punta a punta (dejar pendiente → firma del cliente en su cuenta → firma del negocio en el desglose) con datos de prueba ya borrados.
## Corrección: error «Nested arrays are not supported» al registrar cliente con contrato (7 de noviembre de 2026)
- Firestore no acepta listas dentro de listas, y las cláusulas del contrato se guardaban como `[[título, texto], …]`. Ahora se guardan como `{titulo, texto}` y `js/contrato.js` lee los dos formatos.
- Protección general en `js/db.js`: `sinListasAnidadas` convierte cualquier lista anidada antes de enviar a Firestore, y `guardarBD` captura los errores de envío para que no bloqueen la pantalla.
## Ventas activas: QR de la caja, compra en vivo y autoservicio (7 de noviembre de 2026)
- **Colección nueva `ventas_activas/{negocioId}_{numero}`** (sincronizada en tiempo real como las demás, `COLECCIONES` en `js/db.js`). Cada una tiene un número `VA-1234`, productos, total, cliente y estado: `cliente` (el cliente agrega productos), `caja` (la maneja el cajero; el cliente solo mira), `cerrada` (cobrada, con `ventaId`) o `cancelada`. Funciones: `nuevaVentaActiva`, `ventaActiva`, `ventasActivasDe`, `ventasActivasDeCliente`, `actualizarVentaActiva`, `vincularVentaActiva`, `borrarVentaActiva`. Las cerradas o anuladas se borran al día siguiente y las abiertas sin movimiento por 12 horas (`purgarEliminados`).
- **Caja:**
  - Cada venta en curso tiene un **QR pequeño** junto al campo del cliente (`CREDIBARRIO:VA:{id}`). Al tocarlo se agranda para que el cliente lo escanee.
  - Lo que registra el cajero se copia en vivo a la venta activa (`syncVA`). Si el cliente escanea el QR, **su ID se completa solo** en la caja y aparece un aviso.
  - Si el cliente **autorizó el fiado desde su cuenta** (y la compra no cambió después), la caja deja listo Crédito F con sus cuotas y **cobra sin pedir otra firma**: la venta guarda esa firma con `desdeCuenta: true`. Si la compra cambió, la firma se pide en la caja como siempre.
  - Botón **🛒 Ventas activas** (junto a Cierre de caja, con contador rojo): lista en vivo las compras que los clientes arman en autoservicio, con su número, cliente, productos y total. **Continuar venta en la caja** la traspasa a la caja (estado `caja`).
  - Si la página se recarga a mitad de una venta, la caja la recupera (productos y cliente).
- **Cliente → menú «Compras»** (nuevo):
  - **Escanear QR de la caja:** la compra queda a su nombre y la ve en vivo mientras el cajero la registra.
  - **Comprar en autoservicio:** lector de código de barra **incrustado y abierto** (`escanerEnLinea`, sin abrir otra ventana). Cada producto escaneado se suma; un producto que se queda frente a la cámara cuenta una sola vez y para sumar otra unidad se vuelve a escanear o se usan los botones −/+. También acepta código escrito y etiquetas de balanza (peso). La venta siempre se paga en la caja con su número `VA-…`.
  - **Autorizar con fiado:** el cliente elige las cuotas y firma el consentimiento (monto, RUT y firma) desde su teléfono. Solo si su cupo alcanza.
  - Lista de **compras abiertas** (primero) y de sus compras recientes.
- **Boleta en pantalla al terminar un autoservicio:** cuando la caja cobra una venta que el cliente armó en autoservicio, en vez del aviso «Venta cobrada» se muestra **«¡Gracias por su compra!»** con la **boleta de CREDIBARRIO dibujada en pantalla** (el mismo comprobante del ticket, `comprobanteHtml`, con estilo de papel `.tk-pantalla`), el vuelto y los botones Imprimir boleta / Nueva venta. La venta activa cerrada guarda una copia (`boleta`: venta + encabezado del negocio), y el **teléfono del cliente** muestra también el agradecimiento y la boleta (se abre sola si estaba mirando Compras), con «Imprimir o guardar».
- **Documentos del cliente en carpetas:** Todos · Contratos · Aumentos de cupo · **Compras fiadas** (cada compra fiada firmada, en la caja o desde la cuenta). Cada una tiene «Ver firma» y **PDF de consentimiento** (`tipo: "fiado"` en `js/contrato.js`, con productos, monto, cuotas, texto aceptado, huella e imagen de la firma). Las mismas carpetas se ven en la ficha del cliente del negocio.
- **Autorizaciones del cliente:** también muestra las **compras fiadas por firmar** (pendientes de firma) con «Firmar ahora», y el contador del menú las suma.
- **Pedidos (pickup):** al preparar un pedido hay un campo para **escanear o escribir el código de barra** (o el botón Escanear con la cámara): el producto queda marcado como recolectado. Avisa si ya estaba recolectado o si no es del pedido. Las casillas siguen funcionando a mano.
- **Menú lateral del cliente** agrupado en contenedores como el del negocio: Compras · Pagos y cupo · Mis negocios · Firmas · Cuenta (`GRUPO_MENU_CLI`).
- **Menú lateral más claro** (negocio y cliente): el panel pasa de gris a casi blanco y las tarjetas de cada grupo quedan blancas con un borde y una sombra suaves (solo en tema claro, `14-responsive.css`).
- Corrección: había dos funciones `haceTiempo` y la segunda pisaba a la primera (la luz de conexión de los clientes mostraba tiempos erróneos). La de los pedidos ahora se llama `haceTiempoDesde`.
- Probado con un negocio y una clienta de prueba (ya borrados) en dos sesiones a la vez: QR → vínculo → compra en vivo → autorización con fiado → cobro sin segunda firma; autoservicio → Ventas activas → continuar en la caja → cobro; carpetas y PDF; recolección por código. En celular, tablet y escritorio.
## Firma con huella para las compras fiadas (8 de noviembre de 2026)
- **Voluntaria.** La activa el cliente desde su cuenta, en su propio teléfono: **Mi cuenta → Ajustes de seguridad → Firma con huella** (casilla de aceptación + huella). No aparece en Autorizaciones. El negocio puede **invitarlo** desde la ficha del cliente («📩 Invitar a activar la huella»): le llega un aviso. El cliente puede **quitarla** cuando quiera.
- **Cómo funciona (WebAuthn / llaves de acceso):** la huella **nunca sale del teléfono ni se guarda en CREDIBARRIO**. El teléfono la compara con la suya y, si coincide, firma con una llave privada que solo existe dentro del teléfono. Se guarda solo la **llave pública**:
  - `clientes/{id}.huellas = [{ id, clave (SPKI), alg, rpId, dispositivo, creadoEn }]` (hasta 3 teléfonos).
  - `negocios/{id}.huellasClientes[clienteId]` (referencia para el negocio). Funciones en `js/db.js`: `huellasDe`, `registrarHuella`, `quitarHuella`, `pedirHuella`.
- **Al registrar una compra fiada** (Caja, Registrar ventas, Libro diario, o «Firmar ahora» de una pendiente), la ventana de consentimiento muestra **«👆 Firmar con la huella de su teléfono»** si el cliente la activó. La solicitud viaja al teléfono del cliente por una venta activa (`solicitudHuella`). Al cliente le aparece la compra (productos, monto, cuotas y texto) donde esté dentro de su cuenta; la autoriza con su huella o la rechaza. La caja **comprueba la firma** con la llave pública antes de registrar la venta. Sigue existiendo la firma en pantalla como alternativa.
- **Desde su propia cuenta** (firmar una compra pendiente o «Autorizar con fiado» en Compras), el cliente ve **«👆 Firmar con mi huella»**: sin escribir el monto ni el RUT ni dibujar la firma. Si autoriza así una compra de la caja, el cajero la cobra sin otra firma (la caja verifica la huella primero).
- **Qué firma el teléfono:** el resumen SHA-256 de esa compra exacta (cliente, negocio, venta, productos, montos, cuotas y texto aceptado). La prueba del teléfono queda en `firmas_ventas/{negocio}_{venta}.webauthn`. En «Ver firma» se vuelve a comprobar con la llave pública; si alguien altera la prueba, sale «No se pudo comprobar».
- **Se muestra en:** desglose de la venta («👆 Firmada con huella»), Ver firma, boleta («autorizada con la huella del cliente»), Documentos del cliente («👆 Firmada con huella») y el PDF de consentimiento (bloque de firma «Firmado con huella dactilar» y cláusula de verificación). En la base de datos, el modo `huella`.
- **Requisitos:** funciona en el sitio publicado (https) en teléfonos con lector de huella o rostro configurado (Android con Chrome, iPhone con Safari 16 o más nuevo). La llave queda ligada al dominio: una huella activada en `credibarrio.netlify.app` sirve solo ahí.
- **Ajustes de seguridad (Mi cuenta, cuenta de cliente y cuenta de negocio):** apartado con **Clave de acceso** (modificar la clave con la actual + la nueva repetida, cuando se necesite, sin la regla de 7 días; muestra la fecha del último cambio; `cambiarMiClave` en `js/db.js`, guarda `claveCambiadaEn`) y la **huella** de la cuenta. La clave ya no está en «Modificar mis datos».
- **Huella del administrador (cuenta de negocio):** se activa igual, en Ajustes de seguridad, y se guarda solo la llave pública en `negocios/{id}.dueno.huellas` (en todos los negocios del mismo dueño; `huellasDueno`, `registrarHuellaDueno`, `quitarHuellaDueno`). Donde se pide la clave del administrador aparece **«👆 Usar mi huella en vez de la clave»**: en todas las ventanas de clave (`pedirClave`: inventario, cupos, documentos emitidos, terminar turno…), en la **apertura de turno** y en el **cierre de caja**. La clave sigue funcionando igual (`verificarAdmin`).
- Probado con un lector de huella simulado (llave ECDSA P-256 real, mismas estructuras que un teléfono): activación e invitación, firma remota desde la caja (solicitud → huella en el teléfono → verificación → venta), autorización propia en autoservicio → cobro sin otra firma, rechazo, re-verificación en «Ver firma», detección de una prueba alterada, documentos y PDF, y quitar la huella. Datos de prueba ya borrados.
## Tarjeta del cliente con QR y código de barra (8 de noviembre de 2026)
- **Para qué:** el cliente la muestra en la caja, se escanea y la venta queda a su nombre al instante, sin dictar el RUT. Pensada para adultos mayores sin smartphone. **Solo identifica**: las compras fiadas se siguen firmando (pantalla o huella), así que una tarjeta perdida no permite comprar a nombre del cliente. No lleva el RUT.
- **Diseño profesional** tamaño tarjeta bancaria (85,6 × 54 mm), en unidades proporcionales (`cqw`) para que se vea igual en pantalla, teléfono e impresión. **Frente:** logo, «Tarjeta cliente», chip, titular (el nombre se achica para caber), ID, **QR** y **código de barra Code 39** con el N.º de tarjeta (`TK` + 8 dígitos; el QR y la barra contienen el mismo número, así sirven la pistola y la cámara). **Reverso:** cómo se usa, qué hacer si se pierde, panel de firma del titular y quién la emitió. Si está bloqueada se ve el sello «BLOQUEADA». En pantalla se gira para ver el reverso.
- **Impresión:** hoja A4 con frente y reverso juntos, línea de corte y línea de doblez («imprime al 100 %, recorta, dobla y plastifica»). Más adelante el mismo diseño sirve para una imprenta (PVC o llavero).
- **Datos** en `clientes/{id}.tarjeta` = `{ numero, estado, emitidaEn, emitidaPor, bloqueadaEn, motivo, anteriores[], solicitudes[] }`. Funciones en `js/db.js`: `tarjetaDe`, `emitirTarjeta`, `bloquearTarjeta`, `reactivarTarjeta`, `solicitarImpresionTarjeta`, `atenderSolicitudTarjeta`, `clientePorTarjeta`. La misma tarjeta sirve en todos los negocios donde el cliente está registrado.
- **Las dos cuentas están conectadas:** cada acción de una parte le llega como aviso a la otra (emitir, bloquear, reactivar, reemplazar, pedir impresión, «lista para retirar», entregada, rechazada, cancelada).
  - **Cliente → menú «Mi tarjeta»** (grupo Compras): emitir, ver frente y reverso, imprimir, bloquear (perdida o robada), reactivar, reemplazar por una nueva, **pedir que un negocio se la imprima** (con nota) y ver o cancelar sus solicitudes, más el historial de tarjetas anteriores.
  - **Negocio → menú «Tarjetas de clientes»** (grupo Clientes): resumen (activas, por imprimir, bloqueadas, sin tarjeta), filtros, buscador, emitir a todos los que no tienen, y el panel del cliente elegido con las mismas acciones; las **solicitudes de impresión** se atienden con «🖨 Imprimir y marcar lista», «Marcar entregada» o «Rechazar».
  - **Ficha del cliente** (negocio): el mismo panel «Tarjeta del cliente».
- **Escanear:** en la **Caja** (botón 🪪 junto al campo del cliente, o el mismo campo/cámara de productos: si se lee una tarjeta, se pone como cliente), en **Registrar ventas** y en **Libro diario** (botón «Tarjeta» junto al campo del cliente). Con un lector tipo pistola basta escanear con el cursor en el campo del cliente (o en el de productos de la Caja). Todo pasa por `buscarClientePorDato`. Una tarjeta bloqueada o reemplazada muestra «⚠ Tarjeta bloqueada: pide otra identificación».
- Probado con negocios y clientes de prueba (ya borrados): emitir desde el negocio y desde la cuenta del cliente, imprimir (hoja revisada), escanear en Caja y Registrar ventas, solicitud de impresión → lista → aviso al cliente, bloqueo por el cliente → aviso al negocio → rechazo al escanear, reemplazo desde la ficha → la anterior queda «reemplazada». En celular y escritorio.
## Funciona sin internet (8 de noviembre de 2026)
- **Qué hace:** con mala señal o sin internet, la **caja, el fiado (con firma en pantalla), los abonos, el inventario y las demás secciones siguen funcionando**. Los cambios se guardan en el equipo y se envían solos a la nube cuando vuelve la conexión, **aunque entremedio se cierre o recargue la página**.
- **Cómo:** en `js/db.js` se activa la copia de la base en el equipo de Firebase (`enablePersistence({ synchronizeTabs: true })`, en IndexedDB) antes de leer. Antes, los cambios sin señal vivían solo en la memoria y se perdían al recargar; además, al abrir se ignoraban los documentos con cambios aún sin subir: ahora en la primera lectura sí se toman. Cada envío lleva la cuenta de lo pendiente (`estadoSync()` y el evento `credi-sync`); al volver la señal se espera a que todo llegue (`waitForPendingWrites`).
- **Aviso en pantalla** (`js/responsive.js`, abajo al centro): «📴 Sin internet · todo sigue funcionando · tus ventas y cambios quedan guardados en este equipo» → «⟳ Sincronizando…» (solo si tarda) → «✓ Todo sincronizado». Se ve también sobre la caja y las ventanas.
- **App (sw.js):** con señal débil ya no se queda esperando: si la red no responde en 3 segundos usa la copia guardada (y la actualiza en segundo plano). Guarda también las librerías del QR y del lector de códigos, y la letra del sitio, para que la caja y las tarjetas funcionen sin internet.
- **Firma de la compra fiada sin señal:** la venta se registra al tiro y la imagen de la firma se sube sola al volver la conexión.
- **Lo que sí necesita internet:** correos (bienvenida, recuperar clave), la búsqueda de productos en Open Food Facts, WhatsApp, y todo lo que es entre dos equipos en vivo (QR de la caja con el teléfono del cliente, autoservicio, firma con huella remota, pedidos). Sin señal, eso se completa al volver la conexión.
- Probado cortando la conexión: venta en efectivo sin señal (stock local 28, nube 30) → **recarga de la página sin señal** → al abrir, la venta y el stock llegaron a la nube; venta fiada firmada sin señal → al volver la señal, la venta y su firma llegaron a la nube y el aviso pasó a «Todo sincronizado». Datos de prueba ya borrados.
## Cobro en el día de pago · acuerdos de pago · semáforo de impago (8 de noviembre de 2026)
### Cobro en el día que el cliente recibe su plata
- **Día de pago** del cliente en cada negocio (`ficha.diaPago`): fin de mes, quincena (15 y fin de mes), pensión (día del mes), un día fijo del mes o un día de la semana. Si cae sábado o domingo se toma el viernes anterior. Se indica al **registrar al cliente** (opcional), en su **ficha** (panel «💸 Cobro») o lo indica **el propio cliente** en «Mi estado de deuda»; la otra parte recibe un aviso.
- **Las compras fiadas nuevas vencen en sus días de pago** (la primera, al menos 3 días después de la compra). Las fechas quedan fijadas en la venta (`venta.vencimientos`) al guardarla (`guardarMovimientos`); la ventana de firma muestra «Primer pago (su día de pago)». Funciones: `fechasCuotas`, `diasDePago`, `textoDiaPago`, `guardarDiaPago`.
- **Recordatorio ese día:** al abrir el negocio, los clientes con cuenta y una cuota que vence hoy reciben un aviso («Hoy es tu día de pago…»), una sola vez (`recordarCobro`). El cliente lo ve también arriba en «Mi estado de deuda».
- **Deudas y cobros → «💰 Hoy reciben su plata»:** a quién cobrarle hoy, con WhatsApp ya escrito («hoy es tu día de pago…») y Abonar.
### Acuerdo de pago con un toque
- El negocio **propone** (ficha › Cobro, o Deudas y cobros) un monto y cada cuánto: cada semana (día), cada quincena, cada mes (día) o en su día de pago; la ventana muestra al instante cuántos pagos son y las fechas. Al cliente le llega a su cuenta: **acepta, propone otro o rechaza**. Si el cliente propone, **el dueño aprueba o rechaza**. El cliente también puede proponer por iniciativa propia.
- **Al aprobarse, la deuda pendiente se reprograma** en los pagos del plan (sin intereses ni recargos): las compras hasta ese día dejan sus cuotas, lo ya abonado se respeta y las compras posteriores siguen con sus fechas (`estadoCuotas(compras, pagos, acuerdo)`). Lo atrasado deja de contar como atrasado mientras se cumpla el plan. El negocio puede anular el acuerdo.
- Datos en `ficha.acuerdos[]` (estados: propuesto, contrapropuesta, activo, rechazado, anulado, reemplazado), con su plan e historial. Funciones: `proponerAcuerdo`, `responderAcuerdo`, `planAcuerdo`, `acuerdoActivo`, `acuerdoAbierto`, `textoAcuerdo`. Cada paso avisa a la otra parte.
### Semáforo predictivo de impago
- Calculado con los movimientos reales (`semaforoPago` en `js/perfil.js`): semanas seguidas pagando menos de lo que fía, el último mes fiando más y abonando menos que el anterior, días entre pagos que se alargan (o sin abonar nunca), uso del cupo ≥ 90 %, días de atraso, cambio de horario de compra y acuerdo de pago incumplido. Resultado 🟢 Paga bien / 🟡 Atención / 🔴 Riesgo de impago con una frase y un consejo, p. ej. «Juan lleva 3 semanas pagando menos de lo que fía: conviene no subirle el cupo y proponerle un acuerdo de pago».
- Se ve en la **ficha** (panel Cobro, con todas las señales) y en **Deudas y cobros → «🚦 Alertas tempranas»** (con «Proponer acuerdo»).
- Probado con un negocio y dos clientes de prueba (ya borrados): venta fiada en la caja a una clienta con día de pago quincena → cuotas el viernes 13 y el lunes 30 de noviembre; historial de 8 semanas → semáforo rojo con sus señales; propuesta del negocio → contrapropuesta del cliente ($4.000 cada viernes) → aprobación → deuda reprogramada (atrasado $0, primer pago el viernes 13) y avisos a ambos; día de pago indicado por el cliente; recordatorio automático y lista «Hoy reciben su plata». En celular y escritorio.
## Puntos CrediBarrio, niveles de vecino y vitrina de canjes (8 de noviembre de 2026)
- **Apartado propio en ambas cuentas** (grupo «Puntos» del menú), con visual tipo banca (tarjeta de saldo, accesos rápidos, estado de cuenta) y la aclaración de que CREDIBARRIO no es un banco y los puntos no son dinero.
  - **Cliente → «Puntos CrediBarrio»:** saldo, nivel de vecino con progreso al siguiente, cifras (ganados, canjeados, racha, cuotas a tiempo), cupones vigentes con QR, «Cómo ganar puntos», movimientos y el reglamento. Para unirse acepta el reglamento publicado (casilla). Submenú **«Vitrina de canjes»** (tipo app de beneficios): productos y descuentos con filtros (Todo, Productos, Descuentos, Me alcanza); al canjear recibe un **cupón CJ-XXXXXX con QR**, válido 15 días; puede cancelarlo y los puntos vuelven.
  - **Negocio → «Puntos CrediBarrio»:** activar o pausar el programa, puntos vigentes, cuántos clientes hay en cada nivel, **el nivel de cada cliente** (con filtros), cupones por usar y el reglamento. Submenú **«Vitrina de canjes»**: publicar productos del inventario o descuentos, con puntos sugeridos (1 punto ≈ $1) y stock opcional; pausar o quitar.
  - **Nivel en la lista de clientes y en la ficha** (fila «Nivel de vecino» con puntos, racha y avance).
- **Reglas** (se calculan con los pagos reales desde que el cliente acepta, `puntosDe` en `js/db.js`): cuota pagada a tiempo = 1 punto por cada $100; pagada al menos un día antes = el doble; cada 4 cuotas seguidas al día = bono de 500; cumpleaños = 300; vecino recomendado que paga bien (2 cuotas a tiempo) = 1.000 para los dos (se indica «¿Quién lo recomendó?» al registrar al cliente); Vecino de oro = puntos dobles.
- **Niveles:** Vecino (inicio) · Vecino de confianza (1.000 puntos ganados, 4 cuotas al día y 75 % de puntualidad) · Vecino de oro (5.000 puntos, 12 cuotas al día y 90 %). Un atraso actual baja el nivel mientras dure. Beneficios: confianza → el almacén puede dar más cupo y más días; oro → puntos dobles, **prioridad en los pedidos para retirar** (salen primero con «🏅 Prioridad») y el cupo más alto.
- **Canje en la caja:** se escanea o se escribe el código del cupón en el campo de productos: el producto entra a $0 o se aplica el descuento, y la venta queda a nombre del cliente. Al cobrar, el cupón queda «usado» (no se puede reutilizar) y la boleta muestra el canje. Funciones: `activarPuntos`, `guardarCatalogoPuntos`, `aceptarPuntos`, `canjearPuntos`, `cancelarCanje`, `canjePorCodigo`, `usarCanje`. Datos: `negocio.puntos`, `ficha.puntos`, `ficha.referidoPor`.
- Probado con un negocio y dos clientes de prueba (ya borrados): historial con cuotas a tiempo y anticipadas → 2.250 puntos (incluye racha, cumpleaños y recomendación) y nivel «Vecino de confianza»; canje de un descuento → cupón con QR → aplicado en la caja → usado; publicación en la vitrina. En celular y escritorio.
## Cupo que se gana, libreta familiar, canasta fija, cuenta colectiva y panel de fidelización (8 de noviembre de 2026)
- **Huella (corrección):** la huella se pide en el mismo toque del botón (en iPhone/Safari, si antes se esperaba otra respuesta, el navegador la bloqueaba). Al firmar un fiado, el resumen de la compra se prepara al abrir la ventana. Si el teléfono no entrega la llave pública con `getPublicKey()`, se lee de la atestación (CBOR → COSE ES256 → SPKI). Los errores desconocidos muestran su nombre técnico para diagnosticarlos.
- **Tarjeta del cliente (corrección):** las esquinas usaban `cqw`, que en la propia tarjeta se medían contra la página: en pantalla quedaban muy redondas. Ahora usan porcentajes con la proporción de una tarjeta real.
- **Cupo que se gana** (Cobranza › Cupos de compra › «Cupo que se gana»): el negocio activa la regla (cuánto sube, cada cuántos pagos a tiempo seguidos y un tope opcional). Al abrir CREDIBARRIO se aplican solas las subidas ganadas y le llega un aviso al cliente. Si está atrasado, el cupo queda congelado; un pago atrasado reinicia la cuenta. Se cuenta desde la última subida (o desde que se activa). El cliente ve en «Mi cupo»: «Te faltan 2 pagos al día para subir a $60.000». Datos: `negocio.cupoGanado`, `ficha.cupoGanado.subidas`.
- **Libreta familiar / pago a distancia** (Cobranza › «Libreta familiar» y ficha del cliente): el cliente (o el negocio) crea un enlace secreto `…/?l=TOKEN#libreta` (página pública `libreta` en `js/paginas.js`). El familiar, sin cuenta, ve lo que se debe (sin RUT ni detalle de compras), los datos de transferencia del negocio y avisa su pago. El negocio confirma la transferencia («✓ Llegó: descontar») y queda como abono. Los datos de transferencia se guardan en `negocio.transferencia` y también llenan la pantalla de transferencia de la Caja. Datos: `ficha.familia`.
- **Reglas de la familia:** quien paga (desde el enlace, o el negocio a su pedido en la ficha) elige qué se puede fiar (categorías: pan, lácteos, remedios, gas…), «nada de alcohol», «nada de cigarros» y un máximo por compra. La Caja solo deja fiar lo permitido y explica cuánto se puede fiar y qué cobrar con otro medio. Se agregaron las categorías «Farmacia y remedios», «Gas y combustible», «Bebidas alcohólicas» y «Cigarros y tabaco».
- **Canasta fija** (Ventas › «Canastas fijas», ficha del cliente y «Mi canasta fija» del cliente): productos y días de la semana. Se anota sola como fiado (precio del día, 1 cuota) el día que corresponde al abrir CREDIBARRIO, descuenta stock y vence en el día de pago del cliente (sin día de pago: fin de mes). Si la arma el negocio, el cliente la acepta (o el negocio marca que la autorizó en el local). Se puede pausar. El negocio marca cada canasta como entregada. Datos: `ficha.canasta`.
- **Cuentas colectivas** (Clientes › «Cuentas colectivas»; el cliente las ve en «Cuentas colectivas»): club, olla común o junta de vecinos con un cupo común; cada integrante puede comprar, pagar o ambas. Se registran compras y pagos, con lo que compró y pagó cada uno, y avisos a los integrantes. Datos: `negocio.colectivas`.
- **Panel de fidelización** (Puntos › «Panel de fidelización»): «Gastaste $X en puntos este mes; tus clientes pagaron a tiempo $Y y tu morosidad bajó del A % al B %», con el retorno por cada $1 en premios y los últimos 6 meses. Morosidad = parte de las cuotas que vencían en el mes que no se pagó a tiempo; se compara con los 3 meses antes de activar Puntos (o con el mes pasado).
- **Diseño:** la Caja se apila en una columna hasta 1100 px de ancho (con el menú lateral, dos columnas quedaban apretadas y el nombre del producto se partía letra por letra). Revisado sin desbordes en celular y tablet en todas las secciones del negocio y del cliente.
## Cuentas de demostración para el equipo administrador (8 de noviembre de 2026)
- **Negocio RNEG000001** («Almacén Demo CrediBarrio») y **cliente C000002** («Cliente Demo»), vinculados. Las claves las tiene el equipo administrador (no se publican aquí).
- Atajo de ingreso: escribir solo el número también funciona (`00001` → RNEG000001 en el ingreso de negocio; `0002` → C000002 en el ingreso de cliente). Aplica a cualquier ID de hasta 6 dígitos.
- Datos de ejemplo: 16 productos, datos de transferencia, 4 clientes (Cliente Demo con contrato firmado, 5 meses de compras pagadas a tiempo y una compra por pagar; Rosa al día; Luis atrasado, con el cupo congelado; Carmen con acuerdo de pago), Puntos CrediBarrio con vitrina y un cupón usado, cupo que se gana (ya subió), día de pago, canasta fija (lunes, miércoles y viernes), enlace de libreta familiar con reglas, tarjeta emitida y la cuenta colectiva «Junta de vecinos Demo».
- Son datos reales de la base: **no borrarlos** en las limpiezas de pruebas (no llevan la marca «(borrar)»).
## Menú lateral contraído como riel de color (9 de noviembre de 2026)
- Al contraer el menú (computador, desde 900 px), queda un riel con fondo transparente: los íconos flotan sobre la página y la sección actual va en un círculo con el azul de la marca que pasa a lila (estilo «dashboard»). Sin títulos de grupo: los grupos se separan con una línea corta. Los submenús se ven al expandir (salvo el que estás usando). Tiene variante para el tema oscuro. El menú expandido no cambia. Estilos al final de `css/14-responsive.css`.
## Renovación visual: blanco, índigo y contenido en columnas (9 de noviembre de 2026) — `css/15-renovacion.css`
- **Colores:** el color principal pasa a índigo (`#4152D9`, oscuro `#2E3BB0`) con acento rosado (`#F0287A`) para contadores y avisos; texto azul marino (`#1E2A4A`). Los azules que estaban escritos a mano en CSS y JS (tarjeta del cliente, Puntos, gráficos, paneles nuevos) se cambiaron al índigo para que todo combine.
- **Contenedores blancos sólidos:** tarjetas, encabezado, ventanas, tablas y menú lateral con fondo blanco, borde fino y sombra suave (sin transparencias ni degradados dentro). Fondo de la página gris lavanda tranquilo.
- **Columnas:** el menú es una columna y el contenido se divide en dos donde corresponde: la ficha del cliente (izquierda: uso del cupo, cuotas, ventas y gráficos; derecha: cobro, beneficios y familia, tarjeta y documentos) y las secciones nuevas (tarjetas acomodadas en dos columnas sin huecos). El Resumen mantiene su tablero de 4 columnas. En celular y tablet todo se apila.
- **Botones nuevos:** píldoras; principal índigo sólido, secundario blanco con borde fino, «Ver detalle» con contorno índigo y filtros como pestañas (el activo en índigo). En celular, esquinas redondeadas para textos de dos líneas.
- **Menú:** expandido con ícono + texto y la sección actual en índigo con una marca a la derecha; contraído transparente con la sección actual en un círculo índigo. 44 px entre el menú y el contenido, con el botón para contraer (círculo) centrado en ese espacio.
- Revisado sin desbordes en celular (375 px) y tablet (768 px) en las 34 secciones del negocio.- **Dos formatos de botón en todo el sitio:** principal (como «Registrar venta» del Libro diario: índigo sólido) y secundario (como «Descargar»: blanco con borde fino). Pestañas y filtros usan el secundario y, activos, el principal; los de peligro (eliminar) usan el formato principal en rojo; sobre tarjetas oscuras, el principal es blanco. Los botones de solo ícono en tablas son círculos de 34 px en una fila (en Inventario cada fila pasó de 173 a 82 px de alto).
- **Títulos de sección** sin fondo, con un borde suave, esquinas redondeadas (18 px) y margen interior (18 × 24 px; 14 × 16 px en celular).
- **Bienvenida** (5 s) de vidrio translúcido: se ve el sitio difuminado detrás.
- **Solo modo claro:** el sitio ya no usa modo oscuro (siempre `data-credi-tema="light"`).- **Orden del menú** (según el día a día del almacén): negocio → Inicio · Ventas (Caja, Cierres, Libro diario, Registrar ventas, Pedidos, Canastas, Cupones) · Cobranza (Deudas y cobros, Abonos y pagos, Cupos, Cupo que se gana, Autorizaciones, Libreta familiar) · Clientes (Clientes, Ranking, Registrar cliente, Tarjetas, Cuentas colectivas) · Productos · Puntos · Equipo · Gestión · Cuenta. Cliente → Inicio · Compras · Pagos y cupo · Puntos · Mis negocios · Firmas · Cuenta. Se define en `ORDEN_ITEMS`, `ORDEN_BASE` y `ORDEN_CLI` (`js/perfil.js`). Si alguien ya ordenó los grupos con «Ordenar menú», en su navegador se mantiene su orden de grupos.- **Páginas extras** (Ayuda, Verificar documentos, Precios, Blog, Nosotros, Términos, Cursos…): el título usa el mismo contenedor que las secciones del menú (borde suave, esquinas redondeadas, marca índigo, título y descripción en una fila) y queda centrado con el contenido (máx. 1120 px). Pie de página más compacto. Sin desplazamiento a 1366 × 768 en Verificar documentos, ¿Olvidaste tu clave?, Instructivo, Blog (encabezado en una fila), Nosotros (franja de árboles más baja) y Precios (preguntas frecuentes como tercera columna). Ayuda, Términos, Privacidad, Cursos y redes sociales siguen con desplazamiento porque su contenido es largo.- **Páginas con formulario en dos mitades** (como Registrar): ¿Olvidaste tu clave?, Verificar documentos y Libreta familiar. En computador (desde 1000 px) la izquierda tiene el encabezado, el título grande, la explicación, una tarjeta de ayuda («Cómo recuperas tu clave», «Qué puedes comprobar», «Pagar a distancia es seguro») y el pie; la derecha, el formulario en un panel blanco de alto completo con su título («Recupera tu acceso», «Verifica un documento», «Libreta del barrio»). Si el contenido crece (resultado de la verificación o la libreta), se desplaza solo el panel. En celular y tablet todo se apila como antes. Lógica en `PAGINAS_DIVIDIDAS` (`js/paginas.js`).- **Registrar sin desplazamiento a la izquierda:** la mitad izquierda (título, explicación y tarjeta) ya no tiene barra de desplazamiento: se centra y sus tamaños se ajustan a la altura de la ventana. Bajo 820 px de alto la tarjeta se compacta, bajo 680 px se oculta su texto y bajo 560 px se oculta la tarjeta. Lo mismo para la tarjeta de ayuda de las páginas en dos mitades. Probado a 834, 700, 600 y 520 px de alto.
## Etapa 4 · La red de barrio (9 de noviembre de 2026)
Nuevo grupo **«Red»** en el menú del negocio y **«Red de barrio»** en el del cliente. Los almacenes se unen aceptando el contrato de adhesión (`negocio.red.adherido`); al unirse se activa Puntos CrediBarrio si no lo estaba. CREDIBARRIO nunca guarda ni mueve dinero.
- **R · Canje en toda la red y cámara de compensación:** cada almacén arma su «catálogo de canje en la red» (producto o descuento, valor en $ = puntos, cupo por semana). El cliente canjea desde «Mapa de la red» con los puntos ganados en otro almacén; queda un cupón `CJ-…` que la Caja del almacén que entrega lee como cualquier cupón (registra venta normal). En «Compensación» se ve, por mes, cuánto te debe o debes a cada almacén (el almacén donde se ganaron los puntos le debe al que entregó); solo se paga la diferencia, descontándola de la próxima compra en conjunto.
- **7 · 20 · Reputación de buen pagador:** el cliente decide compartirla («Mi reputación»). Otro almacén consulta por RUT o ID y ve solo lo positivo (cuotas a tiempo, puntualidad, nivel); nunca deudas ni atrasos (Ley 19.628 / 21.719). Se muestra con al menos 3 cuotas a tiempo, 75 % de puntualidad y sin atraso actual.
- **29 · Garantía de la red:** para clientes «Vecino de oro» (12+ cuotas a tiempo, 90 %+). El almacén nuevo registra la garantía con el primer cupo; la red respalda el 50 % (máx. $30.000). Si el cliente pasa 60 días de atraso, el almacén la activa y el respaldo entra en la compensación del mes, repartido en partes iguales entre todos los almacenes.
- **17 · Pulso de precios:** compara tus precios con el promedio anónimo de tu comuna (o de todos los almacenes de CREDIBARRIO si en la comuna hay pocos), por código de barra o nombre; requiere al menos 2 almacenes más.
- **19 · Predicción de demanda:** venta estimada de los próximos 7 días según tus ventas de 8 semanas, fin de mes y quincena (+25 %) y temporadas (Fiestas Patrias, vuelta a clases, Navidad, calor), con cuánto comprar según tu stock, más lo que está subiendo en la red.
- **18 · Préstamo de stock entre vecinos:** busca un producto en los almacenes de la red con stock (primero tu comuna), pídelo y el otro almacén acepta o no; se coordinan por teléfono.
- **16 · Compras en conjunto:** un almacén abre la compra (producto, unidad, precio objetivo, cierre), los de su comuna reciben aviso y se suman con su cantidad; al cerrar, todos reciben el total.
- **24 · Ofertas relámpago:** publica un producto con precio rebajado o puntos extra por algunas horas; avisa a tus clientes y aparece en el mapa.
- **25 · Campañas del barrio:** Semana del buen pagador (1–7 de marzo, junio, septiembre y diciembre: puntos triples por cuotas a tiempo en los almacenes de la red), Vuelta a clases, Fiestas Patrias y Navidad (puntos solidarios dobles).
- **26 · Puntos solidarios:** el cliente dona puntos al fondo solidario de su almacén (o a una olla común del almacén, un adulto mayor o una familia); el almacén suma aportes y registra entregas en productos.
- **27 · Mapa de la red:** almacenes de la red (primero los de tus comunas y mejor evaluados), dirección con «Cómo llegar», teléfono, ofertas del día y lo que puedes canjear.
- **28 · Estrellas del negocio:** el cliente califica atención, precios y trato en el fiado (1 a 5) donde es cliente; el promedio ordena el mapa y el negocio ve sus opiniones en «Red de barrio».
- Pendiente para una próxima versión: tope mensual de puntos por negocio y vencimiento de puntos a 12 meses (están en la propuesta).

## Páginas extra en dos mitades (11-11-2026)

Desde 1000 px de ancho, todas las páginas extra (Ayuda, Instructivo, Cursos, Términos, Privacidad, Nosotros, Blog, Precios, Verificar documentos, ¿Olvidaste tu clave?, Libreta familiar y redes) usan la misma estructura: encabezado y pie de lado a lado, y al centro dos mitades centradas: a la izquierda la etiqueta, el título grande y la descripción; a la derecha el contenido en su contenedor blanco, que mide lo que ocupa su contenido (si es largo, se desplaza solo él). Las páginas con formulario usan mitades parejas; las de contenido, una derecha más ancha. En tablet y móvil todo se apila como antes. Reglas en `css/15-renovacion.css` (bloque «Páginas con formulario en dos mitades»).

## Sin cinta de indicadores y pie oscuro (11-11-2026)

Se quitó la cinta que pasaba indicadores y avisos (IVA, UF, UTM, dólar, SII, CMF, TGR) sobre el pie, junto con `js/indicadores.js`. El pie de página de todo el sitio usa el azul de «barrio fuerte» (#2E3BB0), siempre sólido (sin la opacidad del 75 % que tenía), con texto claro; al pasar el cursor solo cambia la palabra apuntada.
