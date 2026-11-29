# Rediseño profesional de la app CREDIBARRIO · 29 de noviembre de 2026

**Alcance:** la app (perfil de negocio y de cliente) en computador, tablet y teléfono, más las ventanas emergentes.
**Fuera del alcance:** la portada (página de inicio): no se tocó, como pediste. Las propuestas para la portada están al final y esperan tu autorización.

---

## 1. Diagnóstico: el «antes»

| Pantalla | Imagen |
|---|---|
| Computador · Resumen | ![](antes/pc-resumen.jpg) |
| Computador · Clientes | ![](antes/pc-clientes.jpg) |
| Teléfono · Resumen | ![](antes/tel-resumen.jpg) |
| Teléfono · Menú | ![](antes/tel-menu.jpg) |
| Teléfono · Clientes | ![](antes/tel-clientes.jpg) |

Lo que hacía ver la app «de practicante» (no son detalles de 1 px; son decisiones de estructura):

1. **El fondo competía con el contenido.** Brillos violeta y celeste detrás de todo: el ojo no sabe dónde mirar. Las apps de tus referencias usan un fondo plano y gris muy claro; el orden lo dan las tarjetas blancas.
2. **Todo flotaba.** Menú flotante, encabezado flotante, tarjetas con sombra: tres capas «volando» a la vez. En el software profesional (Flipex, AlignUI, Untitled UI) el menú y la barra superior están **anclados** al borde, y solo flota lo que es temporal (menús desplegables, ventanas).
3. **Cajas dentro de cajas.** El Resumen era una caja blanca con cajas grises adentro, y cada una con su propio borde. Se veía recargado.
4. **En el teléfono, una banda azul grande arriba y una «hoja» con curva.** Es el patrón típico de plantilla. Las apps modernas de tus imágenes (HopOn, Glo, factura) tienen el encabezado del mismo color del fondo, con iconos en círculos neutros.
5. **La tarjeta «Vendido hoy» era un degradado con puntitos y cuadros de vidrio adentro.** Tres efectos en una sola pieza.
6. **Las tablas en el teléfono** se volvían una lista larguísima de «etiqueta: valor» con una fila por dato (un cliente ocupaba toda la pantalla).
7. **Tipografía:** Montserrat es ancha y de estilo «agencia»; en tablas y cifras se nota. Las referencias usan letras de interfaz (Inter, SF) con números de ancho fijo.

---

## 2. Propuestas (lo que se decidió aplicar)

### A. Claridad y color
- **A1 · Fondo plano gris niebla** (#F4F5F8) en toda la app. Cero degradados y brillos.
- **A2 · Tarjetas blancas con línea fina** y sombra casi imperceptible. La sombra fuerte se reserva para lo que flota (menús, ventanas).
- **A3 · Tres colores con función:** azul de la marca = acciones (botones, sección activa, escanear) · tinta oscura = datos destacados (tarjeta «Vendido hoy») · gris = todo lo secundario.

### B. Navegación en computador
- **B1 · Menú lateral anclado** al borde, blanco, de alto completo y con una línea divisoria (como Flipex / AlignUI).
- **B2 · Barra superior anclada**, plana, con línea inferior; el buscador queda como campo gris.
- **B3 · Sección activa** con fondo gris azulado y una barra de la marca a la izquierda (AlignUI), en vez de la píldora con sombra.

### C. Teléfono y tablet (modo app)
- **C1 · Encabezado claro**, del mismo color que el fondo, con iconos en círculos blancos (HopOn, Glo). Se acaba la banda azul y la curva.
- **C2 · Barra inferior sólida** con línea fina; botón central de escanear en azul plano, sin degradado.
- **C3 · Tarjeta «Vendido hoy» en tinta oscura sólida**, número grande y datos secundarios planos (inspirada en el saldo de Glo).
- **C4 · Tablas como fichas compactas** de dos columnas en el teléfono: la mitad de alto.
- **C5 · Ventanas como hoja inferior** con agarradera (factura #INV0046).

### D. Tipografía
- **D1 · Inter en la app** (textos y cifras, números de ancho fijo). Montserrat sigue en la portada y las páginas públicas.
- **D2 · Escala fija:** etiquetas 12 px gris, valores 15–28 px, títulos 17–20 px. Sin mayúsculas en etiquetas.

### E. Componentes
- **E1 · Botones en píldora:** principal azul; secundario gris relleno sin borde (el «Set» de HopOn).
- **E2 · Tablas** con encabezado gris claro, filas de 52 px y realce al pasar el mouse (AlignUI / Untitled UI).
- **E3 · Cupones como ticket** con muescas laterales y línea punteada (Mis cupones / boleto).
- **E4 · Chips de estado** con punto de color y fondo suave, iguales en toda la app.

---

### F. Gestos táctiles (pedido a mitad del proceso)
- **F1 · Deslizar desde el borde izquierdo → volver.** Una flecha sigue al dedo y se pone azul cuando ya basta. En el Resumen (primera pantalla) abre el menú.
- **F2 · Tirar hacia abajo estando arriba → refrescar.** Una rueda baja con el dedo y gira; trae lo último de la nube. Si hay una venta en curso en la caja, no recarga la página: solo vuelve a dibujar la sección.
- **F3 · Con el menú abierto, deslizarlo hacia su borde → se cierra** (acompaña al dedo).
- **F4 · Bajar una ventana-hoja → se cierra** (igual que Escape).
- Vibración leve al pasar el punto de activación. No actúan sobre campos, firmas, mapas ni gráficos. El navegador ya no agrega su propio «tirar para refrescar» encima.

---

## 3. Fase 1 · mitad del proceso (publicada como v37 · app instalable v86)

Menú y barra superior anclados, fondo plano, encabezado claro en el teléfono, tarjeta «Vendido hoy» en tinta, Resumen sin cajas anidadas, Inter, botones en píldora, tablas nuevas, fichas compactas en el teléfono y barra del sistema de la APK en gris con iconos oscuros.

| Pantalla | Antes | Fase 1 |
|---|---|---|
| Computador · Resumen | ![](antes/pc-resumen.jpg) | ![](fase1/pc-resumen.jpg) |
| Computador · Clientes | ![](antes/pc-clientes.jpg) | ![](fase1/pc-clientes.jpg) |
| Teléfono · Resumen | ![](antes/tel-resumen.jpg) | ![](fase1/tel-resumen.jpg) |
| Teléfono · Clientes | ![](antes/tel-clientes.jpg) | ![](fase1/tel-clientes.jpg) |

## 4. Fase 2 · final (publicada como v38 · app instalable v87)

Gestos táctiles (F1–F4), ventanas con velo limpio y hoja blanca con una sola agarradera dentro de la hoja, hoja «Más funciones» ordenada (grupos en minúsculas, iconos con línea fina), cupones como ticket con muescas y línea punteada, chips de estado iguales en toda la app, menús desplegables del encabezado como tarjeta blanca, y modo noche coherente (la tarjeta «Vendido hoy» ahora se invierte como el resto).

| Pantalla | Final |
|---|---|
| Teléfono · Resumen | ![](final/tel-resumen.jpg) |
| Teléfono · Más funciones (hoja) | ![](final/tel-mas-funciones.jpg) |
| Tablet · Clientes | ![](final/tablet-clientes.jpg) |
| Computador · modo noche | ![](final/pc-modo-noche.jpg) |

## 5. Dónde quedó cada cambio (sin archivos nuevos de código)

- `sitio-web/css/15-renovacion.css`: ediciones en su lugar (fondo del perfil, menú y encabezado anclados, encabezado del teléfono, tarjeta «Vendido hoy», modo noche) y el bloque final **«REDISEÑO PROFESIONAL DE LA APP»** (variables `--rp-*`, secciones 1 a 16). Para volver atrás un detalle, se cambia ahí.
- `sitio-web/js/responsive.js`: módulo **«Gestos táctiles»** al final; y la franja del reloj en gris niebla (#F4F5F8).
- `sitio-web/js/perfil.js`: el mismo color de la franja del reloj al cambiar de tema.
- `android-app/.../res/values/styles.xml`: barra de estado #F4F5F8 con iconos oscuros.
- `sitio-web/sw.js`: versión v87.

## 6. Qué no se probó y queda pendiente

- **En un teléfono real:** los gestos se probaron con toques simulados en el navegador de pruebas (volver, abrir y cerrar el menú, refrescar y cerrar la hoja funcionaron). Falta sentirlos en tu teléfono con la APK nueva. En Android, el gesto de «volver» del propio sistema sigue funcionando igual.
- **Tablas en tablet:** siguen con desplazamiento lateral cuando no caben (como antes).
- **Palabras largas en «Más funciones»** (por ejemplo «Devoluciones»): en pantallas de 375 px todavía se cortan en dos líneas.
- **Netlify:** subir la carpeta `sitio-web` como siempre.

## 7. Portada (autorizada por el dueño · publicada como v39 · app instalable v88)

1. **Textos chicos en Inter** (saludo, bajada, virtudes, cuadros del ecosistema, formulario y pie). El titular «Fiado ordenado, barrio fuerte.» y el título del formulario siguen en Montserrat.
2. **Botones «Ingresar» y «Google» en píldora**, igual que el selector Negocio / Cliente, como en la app.
3. **Franja del reloj en el azul de la portada** (#1B1CA8) mientras se ve la portada en el teléfono y la tablet (navegador y app instalada desde el sitio). Antes quedaba gris sobre el panel azul. En la APK de Android la franja es fija (gris niebla, definida en styles.xml): para que cambie de color según la pantalla habría que agregarle el complemento de barra de estado de Capacitor. En la app sigue gris niebla y en las páginas, el color de su fondo.

| Pantalla | Antes | Después |
|---|---|---|
| Teléfono · arriba | ![](portada/antes-tel-arriba.jpg) | ![](portada/despues-tel-arriba.jpg) |
| Teléfono · formulario | ![](portada/antes-tel-formulario.jpg) | ![](portada/despues-tel-formulario.jpg) |
| Computador | — | ![](portada/despues-pc.jpg) |

Archivos: bloque PORTADA y sección 17 de `css/15-renovacion.css`, y el color de la franja en `js/responsive.js` y `js/perfil.js`. No se tocó `index.html`.

## 8. Correcciones y documentos (publicado como v40 · app instalable v89)

**Menús que quedaban detrás de las ventanas.** «Descargar ▾» (y cualquier menú flotante) salía en la capa 9000 y las ventanas están en la 9500: se veía borroso, detrás, y no se podía tocar. Ahora, mientras hay una ventana abierta, todo menú flotante sube a la capa 9700 (regla única, sección 18). Aplica a todos los menús que usan ese mecanismo (Descargar, agregar al tablero, opciones).

**Barra superior hasta el borde.** En computador quedaba un margen de 14 px a la derecha (y a la izquierda con el menú a la derecha), heredado del diseño flotante. Ahora toca ambos bordes (sección 19).

**Ficha de producto.** Foto grande (4:3) arriba del código de barra; al tocarla se abre a pantalla completa (se cierra tocando, con Escape o con ×). Sin foto, el recuadro ofrece «Agregar una», que abre la edición del producto.

**Documentos.**
- *Boleta en pantalla* (caja de autoservicio y teléfono del cliente): ticket moderno con borde inferior dentado, letra Inter, líneas punteadas suaves y TOTAL en tinta con esquinas redondas. El ticket impreso de 80 mm no cambia.
- *Ventanas de detalle* (ficha, indicadores, ventas): cifras en una franja gris con divisiones y etiquetas en minúscula (antes MAYÚSCULAS separadas).
- *PDF descargables*: paleta de la app (tinta #0E1033, azul de la marca, grises), en vez del azul petróleo y celeste. Cada tipo de informe conserva su color de acento.
- *Documentos impresos* (contratos, etiquetas, comprobantes): letra Inter.

**Arreglo de paso.** Una regla antigua ocultaba todo lo que se agrega directo a la página dentro de la app; ocultaba el visor de fotos y también la flecha y la rueda de los gestos (los gestos funcionaban, pero sin verse). Corregido en `css/02-registro.css`.

| Ficha de producto | Menú Descargar | Visor de foto | Boleta |
|---|---|---|---|
| ![](documentos/ficha-producto.jpg) | ![](documentos/menu-descargar.jpg) | ![](documentos/visor-foto.jpg) | ![](documentos/boleta.png) |

No probado en vivo: la boleta se revisó con una boleta de muestra armada con las mismas clases (aparece solo al cobrar), y el visor con una foto de prueba (los productos de prueba no tienen foto). Los PDF no se descargaron para revisarlos.
