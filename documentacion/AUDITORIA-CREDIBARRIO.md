# Auditoría de CREDIBARRIO: hallazgos, decisiones y plan de integración

- **Fecha:** 20 de noviembre de 2026
- **Versión revisada:** commit `9f91f37` (rama `master`)
- **Alcance:** sitio web y app (`sitio-web/js/perfil.js`, `sitio-web/js/db.js` y archivos vecinos). Quedan fuera Netlify, la configuración de la base de datos y Google.
- **Estado:** auditoría respondida por el dueño del proyecto e **implementada en el sitio el 20 de noviembre de 2026** (las 8 etapas). Ver la sección 5. Falta probarla con la base de datos real en la nube y hacer el commit.
- **Informe interactivo:** https://claude.ai/artifact/Sy2MZguzPfaWZPi27E5fuX

En cada punto, "Tu opinión" recoge lo que escribiste en el informe. Solo se corrigió la ortografía; el sentido es el mismo. "Solución acordada" es la regla final que se va a construir: une la propuesta con tu opinión y con los principios de abajo.

---

## 1. Principios que rigen todos los cambios

Salen de tus respuestas y de cómo funciona un negocio real. Si una solución choca con alguno de ellos, gana el principio.

1. **Lo que ocurrió sigue habiendo ocurrido.** Una venta, un abono o una firma no se borra nunca. Para corregir algo se registra un movimiento nuevo **en el día en que se corrige** (anulación, devolución, ajuste). El movimiento original queda en su fecha, marcado y enlazado con su corrección. Así no cambian los informes de días o meses que ya se cerraron. Es la misma lógica del Libro diario: no se borra un asiento, se reversa con otro.
2. **Todo está unido.** Cada acción mueve todo lo que depende de ella: stock, deuda, cuotas, cupo, puntos, caja, avisos, autorizaciones, informes y Libro diario. Si se anula o se modifica algo, también se corrige todo lo que esa acción había generado.
3. **Las dos partes se enteran.** Todo movimiento que toca la cuenta de un cliente le llega como aviso, y todo lo que hace el cliente le llega al negocio. Cada aviso lleva al lugar exacto donde está el movimiento.
4. **Se sabe quién hizo qué.** Cada acción guarda la persona, la fecha y la hora. Si el que actúa es un trabajador, queda su nombre; si no hay trabajador ni cajero asignado, queda el administrador.
5. **Cada persona es dueña de sus datos.** Un cliente existe una sola vez, identificado por su RUT. Solo él cambia su nombre, correo y teléfono, y todos sus negocios ven los mismos datos. Los datos personales nunca se muestran a quien no le corresponde.
6. **Fiado es fiado.** Con contrato (Crédito F) o sin contrato (Fiado Lite), es una deuda que se paga, y las reglas que protegen al cliente y a su familia se aplican igual a los dos.
7. **Las reglas son las mismas para todos.** Los plazos, los límites y las condiciones no cambian según quién haga la acción ni por dónde la haga (caja, tienda online, Registrar ventas). Si el negocio quiere una excepción (vender sin stock, sobrecupo en la agenda, precio distinto en la tienda), la activa él a propósito y el sistema avisa antes de aplicarla.
8. **El sitio es uno solo.** La app instalable muestra siempre la misma versión publicada, con o sin internet. Nunca mezcla partes de versiones distintas.

### Marco legal a considerar (Chile)

- **Datos personales:** Ley 19.628 y la Ley 21.719, que la reemplaza al entrar en vigencia. Se guardan solo los datos necesarios, el titular puede verlos y corregirlos, y se pueden conservar los que exige una obligación legal, como el respaldo de una deuda o de una venta.
- **Consumidor:** Ley 19.496. Exige información clara del precio, de las condiciones de las promociones y cupones, y de los derechos del cliente en las compras a distancia (pedidos para retiro).
- **Registro contable:** Código de Comercio, artículos 25 a 28 (ya citados en el Libro diario del sitio). Los registros se llevan en orden cronológico y no se alteran.

Estas reglas se usan como guía de diseño. Antes de publicar textos legales nuevos (bases de cupones, avisos de privacidad, documentos públicos), conviene que los revise un abogado o un contador.

---

## 2. Resumen de decisiones

| Decisión | Puntos |
|---|---|
| De acuerdo con la propuesta | 1, 2, 3, 4, 5 (con una precisión), 6, 10, 19 |
| Con cambios | 7, 8, 9, 11 a 18, 20 a 48 |
| No aplicar | Ninguno |

---

## 3. Los 48 puntos

### Ronda 1: caja, autorizaciones, anulaciones y permisos

#### 1. La compra fiada hecha en caja no aparece en Autorizaciones · Grave
- **Problema:** la firma de una compra fiada (en caja o desde el teléfono del cliente) solo se ve en Documentos y en el historial; Autorizaciones muestra solo aumentos de cupo. (`perfil.js:10364`, `perfil.js:9397-9405`, `perfil.js:12586`, `db.js:4282`)
- **Propuesta:** un bloque "Compras fiadas firmadas" en Autorizaciones del negocio y del cliente, y un aviso de tipo "firma" que lleve ahí.
- **Tu opinión:** de acuerdo.
- **Solución acordada:** Autorizaciones reúne todo lo firmado y lo que falta por firmar, para ambas partes: aumentos de cupo y compras fiadas, por firmar y firmadas, cada una con su folio (CF-…). Al cobrar con fiado, el cliente recibe un aviso que lleva a esa compra en Autorizaciones.

#### 2. Dos cajas a la vez pueden borrarse ventas y stock · Grave
- **Problema:** inventario, ventas sin cliente y movimientos se guardan como la lista completa que tiene cada equipo; el último en guardar borra lo del otro. (`db.js:1617`, `db.js:1627`, `db.js:3187`)
- **Propuesta:** al guardar, leer lo actual y aplicar solo el cambio.
- **Tu opinión:** de acuerdo.
- **Solución acordada:** cada operación aplica solo su cambio sobre el dato vigente (agregar una venta, restar unidades, agregar un abono), nunca reemplaza la lista completa.

#### 3. Folios repetidos entre equipos · Grave
- **Problema:** dos cajas abiertas pueden crear la misma V-, P- o D-. (`perfil.js:929-937`, `perfil.js:2524`, `perfil.js:2535`)
- **Propuesta:** folio con el número de puesto o reservado en la base al cobrar.
- **Tu opinión:** de acuerdo.
- **Solución acordada:** el folio se reserva en la base de datos en el momento de cobrar, para que sea único y correlativo en todo el negocio.

#### 4. Anular una venta no devuelve el canje de puntos ni reabre el pedido · Grave
- **Problema:** al anular, el canje sigue "usado", el pedido sigue "retirado" y la reserva sigue "atendida". (`perfil.js:2652-2706`, `db.js:2038`)
- **Propuesta:** devolver el canje, pasar el pedido a "cancelado: venta anulada" y volver la reserva a "confirmada".
- **Tu opinión:** de acuerdo.
- **Solución acordada:** como la propuesta, más los principios 1 y 2: la anulación deshace todo lo que la venta había generado, y cada cambio le llega como aviso a la parte que corresponde.

#### 5. Los permisos del trabajador se aplican por sección, no por acción · Grave
- **Problema:** basta un permiso cualquiera de la sección para hacer todo en ella. (`perfil.js:17633`, `perfil.js:17645`)
- **Propuesta:** cada botón revisa su propio permiso.
- **Tu opinión:** de acuerdo. "El administrador o encargado de venta abre caja y cierra cajas."
- **Solución acordada:** cada acción revisa su permiso. Abrir y cerrar caja queda reservado al administrador y al perfil "Encargado de ventas" (el actual Supervisor); el perfil Cajero vende y cobra, pero no abre ni cierra caja.

#### 6. Un trabajador con perfil Cajero no puede imprimir la boleta · Grave
- **Problema:** el botón "Imprimir boleta" se bloquea como si fuera una descarga. (`perfil.js:17669`)
- **Propuesta:** la boleta de la venta recién cobrada queda siempre libre.
- **Tu opinión:** de acuerdo.
- **Solución acordada:** como la propuesta.

#### 7. Autorizaciones dice "no tienes pendientes" mientras el menú marca pendientes · Medio
- **Problema:** el contador del menú y el texto de la sección cuentan cosas distintas. (`perfil.js:10381`, `perfil.js:10400`)
- **Propuesta:** el mismo conteo en ambos, desglosado.
- **Tu opinión:** "Lo importante es que todo esté unido y que si se modifica algo, lo modificado también se actualice en el tema relacionado."
- **Solución acordada:** contador, texto y lista salen de una sola función, y se recalculan al instante cuando se firma, se anula o se rechaza algo, en las dos cuentas.

#### 8. El fiado del mes se infla en pagos mixtos · Medio
- **Problema:** el gráfico mensual suma el total de la venta y cuenta la tarjeta de crédito como fiado. (`perfil.js:2037`)
- **Propuesta:** sumar solo la parte fiada; la tarjeta va aparte.
- **Tu opinión:** "Lo importante es que sea relacional y que al modificar algo se restablezcan los datos de ser necesario."
- **Solución acordada:** las cifras de fiado se calculan desde los movimientos reales (la parte fiada de cada venta, menos anulaciones y devoluciones), de modo que cualquier corrección se refleja sola en gráficos e informes.

#### 9. La vista del dueño no se actualiza con todo lo que hacen otros equipos · Medio
- **Problema:** el refresco en vivo solo mira clientes e inventario. (`perfil.js:1320-1326`)
- **Propuesta:** sumar ventas de mostrador, turnos, cupones, anulaciones, reservas y pedidos.
- **Tu opinión:** "El dueño debe informarse sobre lo que sucede en su sitio."
- **Solución acordada:** todo cambio del negocio hecho desde cualquier equipo refresca la vista del dueño, y las acciones importantes de los trabajadores (anulaciones, devoluciones, ajustes de stock, cierres de caja) le llegan como aviso.

#### 10. Devolución descontada de la deuda: el excedente desaparece · Medio
- **Problema:** si la devolución supera la deuda, el resto se pierde, aunque el aviso diga el monto completo. (`perfil.js:2533-2541`)
- **Propuesta:** preguntar cómo devolver el resto y avisar los montos reales.
- **Tu opinión:** de acuerdo.
- **Solución acordada:** como la propuesta, coherente con el punto 16.

#### 11. Quién hizo cada acción queda mal anotado · Medio
- **Problema:** la bitácora anota siempre al administrador; las devoluciones, al cajero del turno. (`perfil.js:5449`, `perfil.js:2524`)
- **Propuesta:** una sola función "quién soy".
- **Tu opinión:** "Si no hay cajero asignado, las modificaciones quedan registradas a nombre del administrador."
- **Solución acordada:** una sola función para todo: el trabajador conectado; si no hay, el cajero asignado al puesto o turno; si no hay, el administrador.

#### 12. Aviso de compra con Fiado Lite sin el cupo disponible · Medio
- **Problema:** con Fiado Lite el aviso no dice cómo queda la cuenta. (`perfil.js:953`)
- **Propuesta:** incluir la deuda total y, si tiene cupo, el disponible.
- **Tu opinión:** "Sea como sea, el cliente debe estar informado sobre los movimientos de su cuenta."
- **Solución acordada:** todo movimiento en la cuenta del cliente (compra, abono, anulación, devolución, cambio de cupo) le llega como aviso, con el monto, la deuda total y, si tiene cupo, el disponible.

#### 13. Avisos que llevan al lugar equivocado · Menor
- **Problema:** varios avisos llevan a una sección donde no está lo que anuncian. (`perfil.js:1248-1258`)
- **Propuesta:** corregir cada destino.
- **Tu opinión:** "Lo importante es que exista trazabilidad, coherencia y unión en el sitio."
- **Solución acordada:** cada aviso guarda el tipo y el folio de lo que anuncia y lleva directo a ese registro (no solo a la sección). Se revisan todos los tipos de aviso de los dos roles.

#### 14. La descripción de Autorizaciones no coincide entre roles · Menor
- **Problema:** el texto del menú es distinto para cliente y negocio. (`perfil.js:60`, `perfil.js:94`)
- **Propuesta:** un mismo texto.
- **Tu opinión:** "Debe existir relación en todo el sitio; haz lo que creas necesario."
- **Solución acordada:** las secciones que comparten cliente y negocio usan los mismos nombres, descripciones y estados, desde una sola tabla de textos.

#### 15. Menú contraído: reglas repartidas en cuatro hojas de estilo · Menor
- **Problema:** los estilos del menú están repartidos en cuatro archivos con más de 1.300 `!important`. (`css/09`, `12`, `14`, `15`)
- **Propuesta:** juntar las reglas del menú en un archivo y rediseñar el modo contraído.
- **Tu opinión:** "Lo importante es que se visualice y que no se pierdan procesos o funciones."
- **Solución acordada:** las reglas del menú pasan a un solo lugar. El modo contraído conserva todas las secciones y contadores (ícono, número de pendientes y nombre al pasar el mouse) y se ve con los mismos colores y formas del sitio.

#### 16. El saldo a favor al anular solo se muestra en texto · Menor
- **Problema:** el saldo a favor no se guarda. (`perfil.js:2611-2616`)
- **Propuesta:** guardarlo y ofrecerlo en la caja.
- **Tu opinión:** "Si el cliente pagó y se anula una compra, lo lógico es devolver lo pagado; pero si no hubo pagos efectivos, no debería devolverse nada."
- **Solución acordada:** al anular se devuelve solo lo que el cliente efectivamente pagó (en dinero o con abonos que superan su deuda restante). Si no pagó nada, no hay devolución: solo se cancela la deuda de esa compra. Lo que corresponde devolver se entrega en el momento o queda como saldo a favor guardado, visible para el cliente y usable en la caja.

### Ronda 2: cuentas, cupos, Fiado Lite, pedidos y acuerdos

#### 17. Un cliente puede borrar su cuenta debiendo · Grave
- **Problema:** el cliente puede eliminar su cuenta con deuda, y a los 15 días se borran también sus fichas en los negocios. (`db.js:1044-1050`, `db.js:1166-1171`)
- **Propuesta:** no permitir eliminar con deuda y conservar las fichas.
- **Tu opinión:** "Si el cliente conserva deudas o pendientes, primero debe saldarlas para eliminar la cuenta. Eliminar no puede afectar la información del negocio: se pueden eliminar sus datos personales, pero los registros de ventas y compras deben conservarse. Lo que es un hecho debe seguir siendo un hecho."
- **Solución acordada:** no se puede eliminar la cuenta con deuda, compras por firmar, pedidos abiertos o acuerdos vigentes; el sitio dice qué falta saldar. Al eliminarla sin pendientes, se borran el acceso y los datos de contacto. Las compras, abonos y firmas quedan en los registros del negocio con lo mínimo que exige el respaldo (ID, nombre y RUT), como lo permite la ley de datos cuando hay una obligación legal.

#### 18. El cupo que se gana pagando al día se borra al aprobar un aumento · Grave
- **Problema:** al aprobar un aumento, el cupo se recalcula sin las subidas ganadas. (`db.js:2116`, `db.js:3831`)
- **Propuesta:** guardar las subidas aparte y sumar siempre las tres partes.
- **Tu opinión:** "Nada debe alterarse; si el cliente aumentó su cupo, debe ser concordante con las demás reglas."
- **Solución acordada:** cupo = base del contrato + aumentos firmados + subidas ganadas, siempre por debajo del cupo máximo de las Condiciones del negocio. Cada cambio queda en el historial de cupo con su origen, y todas las pantallas muestran el mismo número.

#### 19. Fiado Lite se salta las reglas de la familia y el bloqueo de cliente inactivo · Grave
- **Problema:** esas reglas se revisan solo con Crédito F, y en Registrar ventas nunca. (`perfil.js:9352-9362`, `perfil.js:6490-6502`)
- **Propuesta:** revisarlas en todo fiado y en todas las entradas.
- **Tu opinión:** de acuerdo.
- **Solución acordada:** como la propuesta (principios 6 y 7).

#### 20. Eliminar un cliente borra sus ventas de los informes pasados · Grave
- **Problema:** a los 3 días se borran sus compras de historial, reportes, cierres y Libro diario. (`perfil.js:2068-2074`)
- **Propuesta:** archivar en vez de borrar.
- **Tu opinión:** "Si un cliente generó una venta efectiva, eliminar su cuenta no puede afectar la información contable o financiera del negocio. Los hechos seguirán siendo hechos."
- **Solución acordada:** "eliminar cliente" en el negocio pasa a ser "archivar": desaparece de las listas activas y no puede comprar, pero sus ventas, abonos y firmas siguen en todos los informes. Mientras tenga deuda no se puede archivar.

#### 21. "Fiado Lite no usa cupo", pero sí lo descuenta · Medio
- **Problema:** el texto de la caja dice una cosa y el cálculo hace otra. (`perfil.js:9353`, `perfil.js:2009-2012`)
- **Propuesta:** separar la deuda de Fiado Lite del cupo.
- **Tu opinión:** "La diferencia es que una persona se suscribe a un acuerdo y otra no, pero ambas son fiado. Fiado Lite existe para quien no quiere firmar un contrato por privacidad o miedo; igual se debe pagar. No deja de ser fiado."
- **Solución acordada:** las dos deudas son fiado y se suman en la deuda total del cliente. Fiado Lite no necesita contrato ni cupo pactado, pero si el cliente tiene cupo, su deuda de Fiado Lite también lo ocupa, porque es la misma persona debiendo al mismo negocio. Se corrige el texto de la caja: "Fiado Lite no requiere contrato. Es una deuda igual que el fiado con acuerdo".

#### 22. Los pedidos para retiro no apartan stock · Medio
- **Problema:** el stock no se descuenta hasta cobrar. (`db.js:3063-3066`)
- **Propuesta:** apartar stock al pedir.
- **Tu opinión:** "Si alguien hace una compra con retiro de X productos, eso debe verse reflejado en el stock, el inventario y las ventas. Todo tiene que tener un hilo conductor."
- **Solución acordada:** al confirmar el pedido, sus productos quedan **apartados** (salen del stock disponible para la tienda y la caja). Al retirarse y cobrarse pasan a venta. Si se cancela o vence, vuelven al stock. Inventario, tienda y caja muestran el disponible y lo apartado.

#### 23. No se pueden pedir fracciones de productos por peso · Medio
- **Problema:** la cantidad se redondea a kilos enteros. (`db.js:3064`, `db.js:3150`)
- **Propuesta:** permitir decimales.
- **Tu opinión:** "A veces un producto se vende por kilo pero el cliente lleva 300 g."
- **Solución acordada:** los productos por peso o volumen se piden en gramos o mililitros (por ejemplo 300 g = 0,3 kg), con el mismo cálculo de precio que la caja.

#### 24. Al editar un pedido, lo agregado no lleva el precio de oferta · Medio
- **Problema:** al editar se usa el precio normal. (`db.js:3157`)
- **Propuesta:** la misma función de precio al crear y editar.
- **Tu opinión:** "Los precios y promociones deberían ser iguales en el local y en el retiro, a menos que el negocio decida otra cosa al ofrecer su catálogo."
- **Solución acordada:** una sola lista de precios y promociones para el local, la caja y la tienda. Si el negocio quiere un precio o promoción solo para la tienda, lo define en el catálogo, y el cliente lo ve indicado.

#### 25. El acuerdo de pago no se ajusta al anular o devolver compras · Medio
- **Problema:** el plan conserva la deuda vieja y genera atrasos falsos. (`db.js:1815-1830`)
- **Propuesta:** recalcular el plan y avisar.
- **Tu opinión:** "Todo debe tener lógica: si alguien compra algo y se cancela, el stock debería reponerse."
- **Solución acordada:** una anulación o devolución corrige todo lo enlazado: repone stock, baja la deuda, recalcula las cuotas o el plan del acuerdo vigente y avisa al cliente las fechas y montos nuevos.

#### 26. Una devolución cuenta como pago puntual · Medio
- **Problema:** puntos, racha y cupo que se gana cuentan las devoluciones como pagos. (`perfil.js:2537`, `db.js:1888`)
- **Propuesta:** las devoluciones bajan la deuda pero no dan beneficios.
- **Tu opinión:** "Si alguien acumuló puntos por una compra o un pago y eso se cancela, anula o modifica, deberían quitarse los puntos. Si algo se modifica, también debe influir en lo que se relaciona con ello."
- **Solución acordada:** los puntos, la racha y el cupo que se gana se calculan solo con pagos reales vigentes. Si un pago o compra se anula, se devuelve o se modifica, se recalcula lo que generó y el cliente ve el ajuste en su historial de puntos.

#### 27. Un pedido listo se anula solo, sin preguntar al negocio · Medio
- **Problema:** a las 2 horas se cancela aunque esté listo; se puede elegir retiro justo a la hora de cierre. (`db.js:2888-2905`)
- **Propuesta:** no anular solos los pedidos listos y no ofrecer horas pegadas al cierre.
- **Tu opinión:** "Si el cliente decide anular algo tiene todo el derecho (derecho a retracto), pero ambas partes deben ser informadas. Y si el negocio cierra a cierta hora, no se puede pedir para la hora del cierre."
- **Solución acordada:** el cliente puede cancelar su pedido antes de retirarlo, y el negocio recibe el aviso. Un pedido "Listo" que no se retira a tiempo no se anula solo: ambas partes reciben aviso y el negocio decide si esperar o cancelar. Las horas de retiro terminan antes del cierre, con el tiempo de preparación que define el negocio.

#### 28. Los cupones sin límite por cliente · Menor
- **Problema:** un mismo cliente puede usar un cupón muchas veces. (`perfil.js` validarCupon)
- **Propuesta:** "usos por cliente", con 1 por defecto.
- **Tu opinión:** "Cada cupón debería ser único y de un solo uso, a menos que el negocio fije otras bases. Eso debe definirse al crear el cupón, con bases y condiciones, para evitar conflictos."
- **Solución acordada:** al crear un cupón se definen sus bases: vigencia, usos totales, usos por cliente (1 por defecto) y condiciones. El cliente ve esas bases junto al cupón, y la caja las aplica.

#### 29. La canasta fija no revisa stock · Menor
- **Problema:** se anota aunque no haya stock. (`perfil.js:13090-13110`)
- **Propuesta:** revisar stock y avisar lo que faltó.
- **Tu opinión:** "Si hay cierta cantidad de un producto, no se puede vender más, a menos que el negocio decida vender sin stock."
- **Solución acordada:** la canasta respeta la misma regla de stock que la caja: sin stock no se anota, salvo que el negocio tenga activo "vender sin stock". Lo que no se pudo anotar se avisa al cliente.

#### 30. Plazos de borrado distintos · Menor
- **Problema:** 3 días para clientes eliminados, 15 para cuentas. (`perfil.js:2064`, `db.js:671`)
- **Propuesta:** un solo plazo.
- **Tu opinión:** "Las reglas deben ser claras, proporcionales y lógicas para todos, sin exclusiones."
- **Solución acordada:** un solo plazo de 15 días para restaurar cualquier cuenta o ficha archivada, dicho igual en todos los avisos. Después del plazo se borran solo los datos de acceso y contacto, nunca los registros (puntos 17 y 20).

#### 31. El pago del familiar se compara con una deuda guardada · Menor
- **Problema:** se valida contra una deuda que puede estar desactualizada. (`db.js:2187`)
- **Propuesta:** calcular la deuda en el momento.
- **Tu opinión:** "Debe existir coherencia en todo."
- **Solución acordada:** toda pantalla y validación usa la deuda calculada en el momento con la misma función.

### Ronda 3: cuentas colectivas, red de negocios, agenda y cierre de caja

#### 32. Las cuentas colectivas funcionan aparte del resto del negocio · Grave
- **Problema:** sus compras no tocan stock, ventas ni Libro diario, y sus pagos no entran a la caja. (`db.js:2372-2392`)
- **Propuesta:** comprar con "Cuenta colectiva" como medio de pago en la caja.
- **Tu opinión:** "Lo que sea razonable."
- **Solución acordada:** las compras de una cuenta colectiva se cobran en la caja con el medio de pago "Cuenta colectiva": descuentan stock, son ventas normales y quedan firmadas por el integrante que compra. Sus pagos entran a la caja del turno como abonos.

#### 33. El dinero devuelto al anular una venta de otro día descuadra la caja · Grave
- **Problema:** el cierre no descuenta el dinero devuelto por anulaciones. (`perfil.js:8318-8320`)
- **Propuesta:** registrarlo como salida de caja del turno en que se entrega.
- **Tu opinión:** "Si una venta del pasado se anula hoy, eso ya quedó registrado; lo lógico es que se gestione en el presente. En la caja todo debe ser claro."
- **Solución acordada:** la venta original queda en su día, marcada "anulada el …". La anulación se registra hoy, como movimiento propio: salida de caja del turno actual por lo que se devuelve, asiento de reverso en el Libro diario con fecha de hoy y línea propia en el cierre ("Devoluciones por anulación"). Los cierres e informes pasados no cambian.

#### 34. El negocio puede agendar dos horas al mismo tiempo · Medio
- **Problema:** la capacidad solo se revisa cuando reserva el cliente. (`db.js:2977-2978`)
- **Propuesta:** revisar también al agendar el negocio.
- **Tu opinión:** "Si el negocio permite sobrecupo es válido, pero todo debe ser transparente e informado, quizás con alertas o advertencias."
- **Solución acordada:** al agendar, el negocio ve si la hora ya está ocupada. Puede agendar igual (sobrecupo), pero el sitio le advierte primero y la reserva queda marcada como "sobrecupo".

#### 35. Los préstamos entre almacenes no mueven stock · Medio
- **Problema:** aceptar un préstamo no cambia ningún inventario. (`db.js:2698-2705`)
- **Propuesta:** mover stock y agregar "devuelto".
- **Tu opinión:** "Si un negocio pide un préstamo, los datos deben cambiar en ambos lados. Debe haber coherencia, sin errores ni inconsistencias."
- **Solución acordada:** el préstamo se hace eligiendo un producto del inventario. Al entregarlo, sale del stock del que presta y entra al del que pide, con una línea en la bitácora de ambos. Al devolverlo, el movimiento se invierte. Los dos negocios ven el estado del préstamo.

#### 36. Las entregas del fondo solidario no descuentan inventario · Medio
- **Problema:** la entrega solo resta un monto. (`db.js:2776-2784`)
- **Propuesta:** elegir productos del inventario.
- **Tu opinión:** "Usa la lógica."
- **Solución acordada:** la entrega se registra con los productos que salen del inventario; su valor se descuenta del fondo y queda como salida "Donación" en inventario y en el Libro diario.

#### 37. Cuentas colectivas: integrantes eliminados siguen comprando · Medio
- **Problema:** no se revisa si el integrante sigue activo. (`db.js:2357`, `db.js:2376-2380`)
- **Propuesta:** revisar en cada compra, quitar a los eliminados y respetar el cupo máximo.
- **Tu opinión:** "Si un cliente que era parte de una cuenta colectiva se elimina, ya no debería aparecer en esa cuenta."
- **Solución acordada:** un cliente archivado sale de la lista de integrantes y no puede comprar ni pagar en la cuenta; sus movimientos anteriores quedan en el historial con su nombre. El cupo de la cuenta respeta el máximo de las Condiciones, y se avisa a todos los integrantes.

#### 38. Las compras en conjunto no respetan su fecha de cierre · Medio
- **Problema:** se puede sumar después de la fecha. (`db.js:2725-2733`)
- **Propuesta:** bloquear tras la fecha y revisar que el negocio siga en la red.
- **Tu opinión:** "Usa la lógica."
- **Solución acordada:** como la propuesta. Al llegar la fecha la compra queda cerrada para sumarse y el organizador recibe el aviso para confirmarla con el proveedor.

#### 39. La garantía de la red no cubre el respaldo completo · Menor
- **Problema:** el respaldo se divide por todos los almacenes, pero pagan todos menos uno. (`db.js:2541-2543`)
- **Propuesta:** dividir entre los demás almacenes.
- **Tu opinión:** "Aún no entiendo la lógica de las garantías; haz lo que creas lógico."
- **Explicación de la garantía:** cuando un cliente con muy buena reputación en la red llega a un almacén nuevo, ese almacén puede darle un primer cupo con "garantía de la red". Si ese cliente cae en un atraso largo, los demás almacenes de la red cubren entre todos una parte de esa deuda (el respaldo), como un seguro mutuo de barrio.
- **Solución acordada:** el respaldo se divide entre los almacenes que pagan (todos menos el que activa la garantía), para cubrir el monto prometido. En la sección de la red se agrega una explicación simple y un ejemplo con números antes de unirse.

#### 40. Una reserva cancelada puede quedar como atendida · Menor
- **Problema:** se permite pasar de "cancelada" a "atendida". (`db.js:3003`)
- **Propuesta:** "atendida" solo desde reservada o confirmada.
- **Tu opinión:** "Si algo se anula, es una anulación: no se puede registrar una venta como compra, ni un pago en efectivo como débito."
- **Solución acordada:** los estados finales (cancelada, no asistió, atendida, anulada) no se transforman en otros. Si se necesita atender una reserva cancelada, se crea una reserva o venta nueva, y la cancelada queda como estaba. La misma regla vale para ventas, pedidos y abonos.

#### 41. Una promesa de pago se da por cumplida con devoluciones · Menor
- **Problema:** cuenta devoluciones como pagos. (`db.js:3019-3022`)
- **Propuesta:** solo abonos reales y deuda calculada.
- **Tu opinión:** "Usa la lógica."
- **Solución acordada:** como la propuesta (igual que el punto 26).

### Ronda 4: registro, documentos, soporte y app instalable

#### 42. Registrar a un cliente que ya existe reemplaza sus datos en todas partes · Grave
- **Problema:** un segundo negocio puede cambiar nombre, correo y teléfono del cliente para todos. (`db.js:1287-1292`)
- **Propuesta:** conservar los datos del cliente; los cambios llegan como solicitud.
- **Tu opinión:** "Un cliente ya registrado debería aparecer en cualquier registro con su información. Cada usuario es dueño de sus datos y solo él puede modificarlos. Su nombre será su nombre en cualquier negocio; una persona tiene un RUT y, si da otro, ya no es la misma persona."
- **Solución acordada:** al registrar un RUT que ya existe, el formulario muestra los datos del cliente sin poder editarlos y el negocio solo completa su ficha (cupo, contrato, día de pago). Solo el cliente cambia sus datos personales desde su cuenta, y todos sus negocios ven el cambio. Si el negocio detecta un error, envía una solicitud de corrección al cliente.

#### 43. Con señal débil, la app puede abrir mezclando versiones · Medio
- **Problema:** la app decide archivo por archivo entre internet y la copia guardada. (`sw.js:63-80`)
- **Propuesta:** cambiar de versión de una sola vez.
- **Tu opinión:** "La página subida es esa; no por no tener internet tendrá un sitio distinto. Si descargas la foto de una manzana, no aparecerá una piña porque haya mala señal."
- **Solución acordada:** la app abre siempre una versión completa, la última que tiene entera. La versión nueva se descarga completa en segundo plano y solo se usa cuando están todos sus archivos; entonces el sitio avisa "Hay una versión nueva" y se actualiza de una vez.

#### 44. El nombre del cajero queda visible en la verificación pública · Medio
- **Problema:** la copia pública oculta datos, pero no el título. (`perfil.js:7600`, `verificar.js:14-25`)
- **Propuesta:** ocultar también los nombres del título.
- **Tu opinión:** "Los documentos que genera un negocio deberían ser privados. Un puntaje de cliente que se quiere presentar a otro negocio puede verificarse públicamente; las ventas del día no le incumben a otro negocio. La verificación podría decir que el documento es oficial pero privado, y solo los públicos mostrar contenido. Aun así, los documentos deben ocultar la información que la ley protege. Hay que anticiparse a problemas legales."
- **Solución acordada:** cada documento tiene un tipo de verificación:
  - **Privado** (por defecto: ventas, cierres, inventario, deudas, clientes): la verificación pública solo confirma "Documento auténtico, emitido por [negocio] el [fecha], folio [N]. Su contenido es privado". No se guarda ni se muestra contenido.
  - **Público** (por ejemplo la reputación de pago que el cliente decide compartir, o informes que el negocio publica a propósito): se muestra el contenido, siempre sin nombres, RUT, teléfonos, correos ni direcciones, también en el título.
  - El cliente autoriza cada documento suyo que se vuelva público.

#### 45. El chat de soporte de un trabajador sale a nombre del dueño · Medio
- **Problema:** con cuenta de trabajador el chat usa los datos del administrador. (`db.js:4221-4227`)
- **Propuesta:** usar el nombre del trabajador.
- **Tu opinión:** "Si una persona inicia un chat, debería aparecer a nombre de ese usuario; lo mismo con cajeros, trabajadores, proveedores, etc."
- **Solución acordada:** cada chat queda a nombre de la persona que lo inicia, con su rol y su negocio ("María Soto · Cajera de Almacén X"). El dueño ve los chats de su equipo; el trabajador ve solo los suyos.

#### 46. Borrar un negocio o un cliente deja referencias sueltas · Medio
- **Problema:** préstamos, compras en conjunto, colectivas y garantías siguen apuntando a lo borrado. (`db.js:3977-3989`)
- **Propuesta:** marcar las referencias como "eliminado".
- **Tu opinión:** "El pasado quedó registrado: informes, ventas y anulaciones deben seguir siendo coherentes. Si se elimina un negocio, no debe aparecer como activo, pero podría aparecer como negocio cerrado o fuera del sitio; eso no puede borrar, por ejemplo, el historial de una transferencia de mercadería."
- **Solución acordada:** un negocio eliminado queda como "Negocio cerrado": desaparece de búsquedas, tienda y red, pero su nombre sigue en los historiales de otros (préstamos, compras en conjunto, compensaciones, transferencias). Lo mismo con clientes archivados. Desde la página de la base de datos se cierra o archiva; el borrado total queda solo para datos sin movimientos.

#### 47. Un mensaje de soporte que no se envía se borra igual · Menor
- **Problema:** si falla el envío, el texto se pierde. (`soporte.js:357-358`)
- **Propuesta:** vaciar el cuadro solo si se envió.
- **Tu opinión:** "Usa la lógica."
- **Solución acordada:** como la propuesta.

#### 48. El cliente no se entera cuando un negocio nuevo lo registra · Menor
- **Problema:** solo el negocio recibe el aviso. (`db.js:1328-1334`)
- **Propuesta:** avisar al cliente con su cupo y su contrato.
- **Tu opinión:** "Todo debe ser informado, transparente, coherente, lógico y racional."
- **Solución acordada:** el cliente recibe un aviso con el negocio que lo registró, el cupo, el tipo de fiado (con o sin contrato) y el enlace a su contrato firmado.

---

## 4. Plan de integración

Ordenado para que cada etapa se apoye en la anterior. Cada etapa se prueba en el servidor local (puerto 5512) antes de seguir.

| Etapa | Qué se construye | Puntos |
|---|---|---|
| 1. Bases | Función única "quién hizo qué"; guardado que aplica solo el cambio; folios reservados; deuda y cupo calculados con una sola función; estados finales que no cambian | 2, 3, 11, 18, 31, 40, 41 |
| 2. Hechos que no se borran | Anulación y devolución como movimientos del día con reverso; archivar en vez de borrar clientes y negocios; reglas para eliminar cuentas; plazo único | 16, 17, 20, 30, 33, 46 |
| 3. Fiado, firmas y avisos | Autorizaciones completa; mismas reglas para todo fiado; avisos al cliente en cada movimiento con destino exacto; textos únicos | 1, 7, 10, 12, 13, 14, 19, 21, 48 |
| 4. Todo unido | Anular deshace lo que generó (canjes, pedidos, reservas, puntos, acuerdos); puntos y racha solo con pagos reales; refresco en vivo para el dueño; cifras de fiado | 4, 8, 9, 25, 26 |
| 5. Stock e inventario | Pedidos que apartan stock; ventas por gramos; precios iguales en tienda y local; canasta con stock; préstamos y donaciones que mueven inventario; colectivas por la caja | 22, 23, 24, 27, 29, 32, 35, 36, 37 |
| 6. Permisos, datos y documentos | Permisos por acción; boleta libre; datos del cliente solo editables por él; documentos privados o públicos; chats a nombre de quien los inicia | 5, 6, 42, 44, 45, 47 |
| 7. Red, agenda y cupones | Bases de cupones; sobrecupo con advertencia; cierre de compras en conjunto; garantía corregida y explicada | 28, 34, 38, 39 |
| 8. App y diseño | App que cambia de versión de una sola vez; menú unificado y modo contraído | 15, 43 |

### Cómo se trabaja cada cambio

- Cada cambio va en el archivo que ya maneja esa parte (`perfil.js`, `db.js`, `sw.js`, la hoja CSS del menú). No se crean archivos paralelos.
- Los datos que ya existen se respetan: las ventas anuladas antes de este cambio, los clientes ya eliminados y los cupos actuales se migran a la regla nueva sin perder información.
- Cada etapa termina con una prueba de los flujos que toca (por ejemplo, vender con fiado y verlo en Autorizaciones de las dos cuentas) y con un commit propio.

---

## 5. Estado de la implementación (20 de noviembre de 2026)

Los 48 puntos quedaron construidos en los archivos que ya manejaban cada parte: `js/db.js`, `js/perfil.js`, `js/verificar.js`, `js/soporte.js`, `js/paginas.js`, `js/responsive.js`, `sw.js`, `base-de-datos.html` y las hojas `css/09`, `12`, `13`, `14` y `15`. Cada cambio lleva en el código el comentario `(auditoría, punto N)`.

| Etapa | Qué quedó hecho |
|---|---|
| 1. Bases | `quienSoy()` única (trabajador → cajero del puesto o turno → administrador). Inventario, ventas de mostrador, movimientos de cada cliente y listas del negocio se guardan aplicando solo el cambio sobre el dato vigente (las cantidades se suman: si dos cajas venden, el stock baja por las dos). Folios V-, P- y D- reservados en la base (`reservarFolio`). Cupo = base + aumentos firmados + subidas ganadas, con historial de cupo. Deuda calculada siempre con la misma función. Estados finales que no cambian. Promesas cumplidas solo con abonos reales. |
| 2. Hechos que no se borran | La venta anulada queda en su día marcada «anulada» y la anulación se registra hoy: línea propia en el cierre de caja («Devoluciones por anulación»), asiento de reverso en el Libro diario y en el Informe de ventas. Los abonos anulados quedan como constancia. Se devuelve solo lo pagado, en el momento o como saldo a favor (usable en la caja como medio de pago). Clientes y negocios se archivan o cierran en vez de borrarse; no se archiva con deuda ni se elimina una cuenta con pendientes. Plazo único de 15 días. |
| 3. Fiado, firmas y avisos | Autorizaciones reúne aumentos de cupo y compras fiadas (por firmar y firmadas, con folio CF-) con un solo conteo para el menú y el texto. Mismas reglas para Crédito F y Fiado Lite en caja, Registrar ventas y canasta (cliente activo, reglas de la familia, el Fiado Lite ocupa el cupo si lo hay). Avisos con deuda total y cupo, y con el folio de lo que anuncian (llevan al registro exacto). El cliente recibe aviso cuando un negocio lo registra. |
| 4. Todo unido | Anular deshace canjes, pedido (cancelado: venta anulada) y reserva (vuelve a confirmada). El acuerdo de pago se ajusta solo. Puntos, racha y cupo ganado cuentan solo pagos reales vigentes. Refresco en vivo del dueño con todo lo del negocio y avisos de lo que hace su equipo. Fiado del mes = parte fiada vigente. |
| 5. Stock e inventario | Pedidos que apartan stock (inventario y caja muestran disponible y apartado). Pedidos por gramos en la tienda. Una sola regla de precio al crear y editar pedidos. Pedido «Listo» vencido no se anula solo; el cliente cancela antes de retirar; horas de retiro antes del cierre. Canasta con stock. Préstamos que mueven stock en los dos negocios (con «Marcar devuelto»). Donaciones del fondo con productos del inventario. Cuentas colectivas cobradas en la caja con el medio «Cuenta colectiva», firmadas por el integrante; integrantes archivados fuera. |
| 6. Permisos, datos y documentos | Cada botón revisa su permiso; abrir y cerrar caja solo administrador y «Encargado de ventas» (antes Supervisor); la boleta recién cobrada siempre se imprime. Los datos personales del cliente solo los cambia él (el negocio envía una solicitud de corrección). Documentos privados por defecto en la verificación pública (solo autenticidad, emisor, fecha y folio); los públicos sin datos personales, también en el título. Chats de soporte a nombre de quien los inicia; el dueño ve los de su equipo. El mensaje de soporte no se borra si falla. |
| 7. Red, agenda y cupones | Cupones con bases (vigencia, usos totales, usos por cliente —1 por defecto—, compra mínima y condiciones) que el cliente ve. Sobrecupo en la agenda con advertencia y marca. Compras en conjunto cerradas al llegar la fecha (el organizador confirma). Garantía dividida entre los almacenes que pagan, con explicación y ejemplo. |
| 8. App y diseño | La app instalable usa siempre una versión completa: la nueva se baja entera y se avisa «Hay una versión nueva». Las 111 reglas del menú contraído están juntas al final de `15-renovacion.css` (los estilos calculados del menú, abierto y contraído, quedaron idénticos). |

### Probado (servidor local, puerto 5512, sin nube)

- Las 51 secciones del negocio y las 20 del cliente abren sin errores.
- Venta en caja → anulación con saldo a favor → stock repuesto, Libro diario con la venta en su día y el reverso, aviso al cliente con enlace a la compra, compra anulada visible (tachada) en el historial del cliente, saldo a favor usado como medio de pago en una venta nueva.
- Pedido para retiro que aparta stock y lo libera al cancelarse; archivar a un cliente con un pedido abierto queda bloqueado.
- La fusión del guardado (dos cajas que cambian lo mismo) se probó aparte con datos de ejemplo.

### Pendiente o con límites

- **Probar con la base real en la nube (Firebase)** antes de publicar, en especial dos cajas abiertas a la vez.
- **Folios:** se reservan en la base y se guardan campo por campo, pero sin una transacción en el servidor; dos cajas sin internet en el mismo momento aún podrían tomar el mismo número. Si pasa, no se pierde ninguna venta: las dos quedan guardadas. La reserva atómica exige cambiar la configuración de Firebase, que quedó fuera del alcance.
- **Documentos públicos:** el sitio ya distingue privado y público, pero todavía no hay una pantalla para que el cliente publique su reputación como documento; hoy todo lo que se descarga es privado.
- **Avisos antiguos:** los avisos creados antes de este cambio no traen el folio, así que siguen llevando a la sección (no al registro exacto).
- Los textos legales nuevos (bases de cupones, avisos de privacidad) conviene que los revise un abogado antes de publicarlos.
