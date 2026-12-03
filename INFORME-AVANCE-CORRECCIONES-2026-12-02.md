# Informe de avance: correcciones y mejoras (47 puntos)

**Fecha:** 2 de diciembre de 2026
**Documento de origen:** `correcciones_y_mejoras.md`
**Estado general:** 44 de 47 puntos hechos, más los pedidos en mayúsculas (colores de interfaz, menú invertido y Caja maximizada). Quedan 3 puntos pendientes.

---

> ## ⚑ DÓNDE QUEDAMOS
>
> **Punto 8 (huella al ingresar y cierre al salir) quedó hecho** el 2-dic-2026 (ver «Cuenta y acceso»).
>
> **Puntos 10 y 17 (mapa con OpenStreetMap) quedaron hechos** el 2-dic-2026 (ver «Configuración»).
>
> **Siguiente:** elegir entre los pendientes de la sección 3 (ingreso con Google, suscripción o idioma).

---

## 1. Lo que no está publicado

- (2-dic-2026) Se publicó en local la **v113** de `sw.js` con la versión guardada **v63** (azul #1866E2, logo Logabilim y pantalla inicial «Versión 1.1»). Falta subirla a Netlify.
- (2-dic-2026, noche) Se publicó en local la **v114** de `sw.js` con la versión guardada **v64**: punto 8 (huella al ingresar y cierre al salir) y puntos 10 y 17 (mapa con OpenStreetMap). La APK nueva está en `android-app/CREDIBARRIO.apk` (o `versiones/v64/app`). Falta subir `sitio-web` a Netlify.
- **Nada de este trabajo tiene commit todavía** desde `e612d11`.
- El cambio del **bloque 60** de `sitio-web/css/15-renovacion.css` (contraste de los cuadros «Pronto» de la portada) es de otra sesión. **Sigue sin commit** y quedó fuera de todos los commits de este trabajo.

## 2. Commits de este trabajo

| Commit | Contenido |
|---|---|
| `e5519b8` | Etapa 1: Libro diario, entregas, devoluciones con fiado |
| `c698859` | Etapa 2a: cuenta, perfil, teclado y refresco |
| `a51e0fb` | Etapa 2b (parte 1): fiado en vivo, pedidos, clientes, Libro diario y vista previa |
| `f36c9e4` | Etapa 2b (parte 2): Configuración, sesiones, horarios y Caja maximizada |
| `da06d97` | Punto 27: la foto solo se cambia con «Editar perfil» |
| `5d899ad` | Etapa 3: colores de interfaz y menú invertido |
| `e612d11` | Punto 6: sonidos y volumen en Configuración |

## 3. Pendientes (necesitan decisión del dueño)

| Orden | Punto | Qué falta | Qué hay que decidir |
|---|---|---|---|
| 3 | 7 · Ingreso con Google | Revisar el registro y el ingreso con Google. | Revisar juntos la consola de Firebase y la huella SHA-1 de la APK. |
| 4 | 13 · Suscripción | Pausar (7 días solo de lectura y después bloqueo) y cancelar, con renovación mensual el mismo día. | No hay pasarela de pago. Se puede hacer la lógica de fechas ahora; el cobro real necesita un proveedor (Flow, Mercado Pago o Webpay). |
| 5 | 4 · Idioma | El selector de idioma existe en Personalización, pero no traduce nada. | Alcance. Propuesta: español e inglés solo en menús y Configuración. |
| 6 | Modo noche | Con el filtro de inversión, el azul de marca sale apagado (verde azulado). | Arreglarlo de verdad exige una paleta oscura propia, lo que cambia la regla actual («modo noche = réplica por inversión»). |

### Otros pendientes menores

- La prueba `pruebas/nube-simultanea.prueba.js` falla a veces (más o menos 1 de cada 5) en el tramo de pedidos. **Ya fallaba así antes de estos cambios:** es un problema de tiempos de la nube simulada, no de la app.

## 4. Hechos

### Inventario y Libro diario

| Punto | Estado |
|---|---|
| 1 | Hecho. Corregir un error de digitación del stock ahora deja su asiento en el Libro diario, contra la cuenta del registro que corrige (stock inicial → Capital). También corrige los ajustes que ya estaban guardados. |
| 2 | Hecho. El Libro diario se edita solo como administrador o con el nuevo permiso de trabajador «Editar el Libro diario». Los asientos manuales se editan con constancia de quién y cuándo; los automáticos se corrigen con un asiento de reverso. |
| 3 | Hecho. La ficha del producto muestra su ubicación y dónde, cuándo y quién lo registró. |

### Diseño e interfaz

| Punto | Estado |
|---|---|
| Colores | Hecho. Azul, rosado, amarillo, verde y morado en Personalización. Todo el azul escrito a mano (521 lugares) pasó a la variable de marca; con azul se ve igual que antes. |
| Menú invertido | Hecho. Los títulos de grupo y «Cuenta de negocio» quedaban a la izquierda; ahora van a la derecha. |
| 4 | Parcial: los colores están hechos; el idioma queda pendiente (ver tabla). |
| 5 | Revisado. Las notificaciones en modo básico y completo funcionan igual en web y móvil. |
| 6 | Hecho. Sonidos activables, volumen general y un tono para soporte, notificaciones, compras con retiro y venta generada. |

### Cuenta y acceso

| Punto | Estado |
|---|---|
| 7 | **Pendiente** (ver tabla). |
| 8 | Hecho (2-dic-2026). La sesión se cierra al salir del navegador o de la app. En el sitio web, al ingresar, se puede marcar «Mantener la sesión abierta en este dispositivo» (sigue la regla de 3 días); en la app esa casilla no aparece. En la app, junto a «Ingresar» aparece un botón de huella si la última cuenta que entró en ese teléfono tiene la huella activada allí; la firma se comprueba con la llave pública guardada en la cuenta (firmas alteradas se rechazan). Al segundo ingreso con clave en la app se ofrece una vez activar la huella (lleva a Configuración › Seguridad). Sirve para negocio, trabajador y cliente. **Ojo:** cuando se active la protección de cuentas (servidor), el ingreso con huella también tendrá que pedir su credencial al servidor; hoy entra igual que el ingreso con clave cuando el servidor no responde. |
| 9 | Hecho. La huella no se puede registrar dos veces en el mismo dispositivo. |

### Configuración

| Punto | Estado |
|---|---|
| 10 | Hecho (2-dic-2026). En Configuración › «Horarios y mapa» (y en Mi negocio) hay un mapa de OpenStreetMap con la dirección del local. Si la calle no aparece, el marcador queda en la comuna; el negocio toca el mapa o arrastra el marcador al punto exacto y lo guarda. Ya no se pide el enlace de Google Maps. |
| 11 | Hecho. Hojas propias «Mis datos personales» (ver y descargar en JSON, Ley 19.628 y Ley 21.719) y «Desactivar o eliminar». |
| 12 | Ideas entregadas: horario de silencio, respaldo del negocio, impresora y boleta, tamaño de letra, formato de fecha, plantillas de permisos, cierre automático de caja, historial de cambios, PIN al volver a la app y contacto de emergencia. |
| 13 | **Pendiente** (suscripción). |
| 14 | Hecho. Sesiones de todos los dispositivos (5 a la vista, hoja con todas y descarga); se puede cerrar la de otro dispositivo. Se quitó el «Cerrar sesión» repetido. |
| 15 | Hecho. La X de Configuración quedó centrada (una regla general la corría 6 px). |
| 16 | Hecho. Selector común «Estás configurando» en Mi negocio, Horarios y mapa, y Cuentas. |
| 17 | Hecho. Entretiempos en los horarios (también en retiros y agenda), sin «Mi horario» en la presentación y, desde el 2-dic-2026, la ficha del negocio que ve el cliente muestra el mapa, la dirección y la referencia, con «Cómo llegar» en OpenStreetMap. Los demás enlaces de Google Maps (mapa de la red, tienda, retiros y reservas a domicilio) también abren OpenStreetMap. |
| 18 | Hecho. Hasta 3 cambios de datos por mes. |
| 19 | Hecho. Botón Configuración bajo el contenedor del negocio, con el mismo diseño. |
| 20 y 33 | Hecho. Solo se refresca con la hoja en su tope, y Configuración vuelve a abrirse en la misma sección. |
| 21 y 22 | Hecho. Panel derecho sin pestañas y con el contenido desde arriba; preguntas de la IA en una sola fila horizontal. |
| 23 | Hecho. En teléfono y tablet el teclado aparece solo al tocar el campo. |
| 24 | Hecho. Buscador de Productos dentro del listado, al centro. |
| 35 | Hecho. El teclado numérico del PC funciona aunque «Bloq Num» esté apagado. |

### Clientes, reputación y perfil

| Punto | Estado |
|---|---|
| 25 | Hecho. Los clientes nuevos también se avisan en Clientes. |
| 26 | Ya se cumplía. El negocio ve el C to C de sus clientes; el C to R solo si el cliente lo comparte. |
| 27 | Hecho. La foto solo se cambia o quita con «Editar perfil». |
| 28 | Hecho. El nombre y los datos legales solo los corrige Soporte. |
| 29 | Hecho. Vista previa flotante con zoom antes de toda descarga. |
| 30 | Hecho. Se quitó el botón «Código de recuperación» del negocio. |
| 31 | Hecho. La invitación a la huella lleva a Configuración › Seguridad. |
| 32 | Hecho. Apodos únicos; el negocio tiene su @apodo fijo. |
| 34 | Hecho. Saludo y fecha en el inicio del cliente. |

### Caja y ventas

| Punto | Estado |
|---|---|
| Caja maximizada | Hecho. Del cupón a «Cobrar» queda abajo, alineado con el teclado. |
| 36 | Hecho. El fiado ofrecido cambia el medio de pago; autorizar desde el teléfono genera la venta sola; quitar la oferta retira «Continuar con la firma»; período de cuotas en Caja y en el teléfono. |
| 37 | Hecho. El cliente ve en vivo con qué medio y cuánto paga. |
| 38 | Hecho. Los clientes solo ven sus documentos; descargan solo deuda, reputación y datos personales. |
| 39 | Hecho. La devolución queda con su comentario en la compra del cliente. |

### Pedidos y retiro

| Punto | Estado |
|---|---|
| 40 | Hecho. Producto no disponible con reemplazo que el cliente acepta o quita; chat cerrado desde «Listo para retirar»; groserías tapadas con negro. |
| 41 | Hecho. Los pedidos se siguen en «Mis pedidos», con una línea bajo el encabezado de la Tienda. |
| 42 | Hecho. QR sin la lupa encima; se amplía al tocarlo. |
| 43 | Hecho. La autorización de fiado del retiro se firma dentro del pedido. |
| 44 | Hecho. El pedido se une al QR que muestra la Caja. |
| 45 | Hecho. Una entrega ya no genera varias ventas. La causa: al refrescar se perdía el pedido y se cobraba como venta suelta. |
| 46 | Hecho. Las ventas de entregas se marcan en el historial, con filtro propio y aviso de duplicados. |
| 47 | Hecho. El fiado nunca devuelve dinero: solo descuenta deuda o deja saldo a favor. |
