# Auditoría de diseño · CREDIBARRIO

**Fecha:** 30-11-2026 · **Versión revisada:** v106 (commit 6effa26)
**Alcance:** interfaz (portada y app), CSS (14 hojas), JavaScript de pantallas, backend (Firestore, funciones de Netlify, cabeceras) y rendimiento.
**Cómo se revisó:** mediciones automáticas sobre el código y revisión en el navegador (modo local sin nube, cuenta de prueba RNEG900001 creada solo en el navegador de pruebas) en computador, teléfono (375 px) y modo noche.

---

## Resumen

| Área | Nota | Lo más importante |
|---|---|---|
| Backend / seguridad | **Crítico** | Las reglas de Firestore dejan leer y escribir todo a cualquiera |
| Arquitectura CSS | **Alta deuda** | 3.494 `!important` y 2.101 trucos `:not(#_)` en una sola hoja |
| Rendimiento | **Alto** | ~3,9 MB sin comprimir al abrir la portada; `perfil.js` pesa 2 MB |
| Sistema de diseño | **Medio** | 450 colores, 148 tamaños de letra, 268 sombras distintas |
| Interfaz visible | **Bueno** | Limpia y coherente; ajustes puntuales de tamaño de letra, contraste nocturno y navegación |
| Accesibilidad | **Medio** | Textos de 10–11 px, 27 botones de menos de 32 px, modo noche con poco contraste |

Lo que ya está bien: portada potente y con identidad propia, tarjetas y separaciones parejas, sin desplazamiento horizontal en teléfono, `focus-visible` y `prefers-reduced-motion` presentes en casi todas las hojas, todos los botones tienen nombre accesible, sin emojis.

---

## 1. Backend (lo más urgente)

### 1.1 Reglas de Firestore abiertas — CRÍTICO
`firestore.rules` permite `allow read, write` en las 16 colecciones **sin ninguna condición**. Cualquier persona que copie la configuración pública de Firebase (está en el código del sitio) puede:
- leer todos los negocios, clientes, ventas, chats y las huellas de las claves;
- leer `recuperaciones` (códigos de recuperación de clave);
- modificar o borrar datos de cualquier negocio.

La protección con clave propia (SHA-256 con sal) solo vive en el navegador; la nube no la conoce.

**Qué hacer:** pasar a Firebase Auth (anónimo o personalizado con token emitido por una función de Netlify después de validar la clave) y escribir reglas por dueño: `allow read, write: if request.auth.token.negocio == resource.data.negocioId`. Como mínimo inmediato: cerrar `recuperaciones` y `verificaciones` a lectura pública (solo las funciones de Netlify, con credencial de servicio, deberían leerlas).

### 1.2 Funciones de Netlify
- `tipo-cambio.js` responde con `Access-Control-Allow-Origin: *` y envía usuario y clave del Banco Central en la URL (queda en registros de servidores intermedios). Restringir el origen a `credibarriochile.netlify.app` y, si la API lo permite, mandar las credenciales por cabecera o POST.
- `recuperar.js` y `bienvenida.js` no limitan el origen de la llamada; conviene comprobar la cabecera `Origin` y responder 403 a otros sitios.

### 1.3 Cabeceras (`_headers`)
- `Cache-Control: no-cache` se aplica a **todo** (`/*`), incluidas imágenes, CSS y JS. Cada visita revalida 3,9 MB. Usar `max-age=31536000, immutable` en `css/`, `js/` e `img/` con la versión en el nombre o en `?v=` (ya existe `VERSION` en sw.js), y dejar `no-cache` solo para `index.html` y `sw.js`.
- La política de seguridad (CSP) está en modo `Report-Only`: no protege. Activarla cuando se verifique que no rompe nada.

---

## 2. Arquitectura CSS

### 2.1 Capas que se pisan unas a otras
Se cargan 12 hojas en `index.html` y cada una corrige a la anterior. La última, `15-renovacion.css`, tiene **5.478 líneas (590 KB)**, 142 secciones, **3.494 `!important`**, **2.101 trucos `:not(#_)`** para subir la especificidad y 1.126 reglas que empiezan con `html body`.

| Hoja | `!important` |
|---|---|
| 15-renovacion.css | 3.494 |
| 13-v4.css | 295 |
| 14-responsive.css | 274 |
| 12-esencia.css | 163 |
| 09-diseno.css | 53 |

Consecuencia: cada cambio nuevo obliga a ganar una «guerra de especificidad», por eso cada ajuste suma más `!important`. En total el navegador procesa **6.057 reglas CSS**.

**Qué hacer (por etapas, sin cambiar el aspecto):**
1. Usar `@layer` para ordenar las capas (`@layer base, componentes, pantallas, ajustes;`). Dentro de capas ordenadas el `!important` y `:not(#_)` dejan de ser necesarios.
2. Fusionar cada sección de `15-renovacion.css` con la hoja dueña de esa pantalla (registro → 02, perfil → 04/05, ventas → 06) y borrar la regla vieja que pisaba. Comprobar con `pruebas/huella-visual.js` que no cambia nada.
3. Eliminar 12-esencia, 13-v4 y 14-responsive cuando queden vacías.

### 2.2 Cortes de pantalla
La regla es 600 / 840, pero hay **30 cortes distintos**: 640 (55 usos), 760 (36), 560 (16), 420, 720, 620, 1180, 1250, 1199… Solo 839/840 respetan la regla. Reemplazar los cortes estructurales por 600/840 y dejar los demás solo si son ajustes finos de contenido (idealmente con `@container`).

### 2.3 Capas (z-index)
41 valores distintos, de 1 a **2.147.483.000**. Definir una escala única con variables: `--z-menu: 100; --z-hoja: 200; --z-ventana: 300; --z-aviso: 400; --z-maximo: 500`.

### 2.4 Fuente Inter cargada con `@import`
Inter se pide con `@import` en la línea 2 de `15-renovacion.css`: el navegador no la descubre hasta descargar 590 KB de CSS, y bloquea el pintado. Moverla a un `<link rel="preconnect">` + `<link rel="stylesheet">` en `index.html` junto a Montserrat (una sola petición con ambas familias).

### 2.5 Otros
- `@keyframes parpadeo` está definido dos veces (gana el último).
- 33 `outline: none` / `outline: 0`: revisar que cada uno tenga su `:focus-visible` de reemplazo.
- 77 `backdrop-filter` (vidrio): es costoso en teléfonos de gama baja, sobre todo en elementos fijos que se desplazan. Limitarlo a hojas y velos, no a tarjetas.
- Modo noche por `filter: invert(1) hue-rotate(180deg)` sobre todo el `html`: es práctico (réplica exacta del día), pero cada desplazamiento recalcula el filtro de toda la página y altera colores con significado (ver 4.3).

---

## 3. Sistema de diseño (tokens)

Las variables `--ds-*` y `--rp-*` existen, pero el código usa valores escritos a mano:

| Propiedad | Valores distintos | Ideal |
|---|---|---|
| Colores hexadecimales | 450 | ~25 |
| Tamaños de letra | 148 | 8–10 |
| Radios de borde | 86 | 4–5 |
| Sombras | 268 | 3–4 |

Ejemplos: grises de texto parecidos que conviven (#66708C, #5B6480, #4A5573, #6E7785, #8A93AD); rojos de error distintos (#DC2626, #B42318, #D7263D, #B91C1C); verdes (#16A34A, #15803D, #11603A, #1F8A4C).

**Qué hacer:** fijar en el bloque «SISTEMA DE DISEÑO» una escala cerrada y reemplazar por búsqueda:
- Texto: `--ds-tinta` (#11132E), `--ds-texto-2` (#4A5573), `--ds-texto-3` (#66708C).
- Estados: un rojo (#B42318), un verde (#15803D), un ámbar (#B45309).
- Letra: 12 · 13 · 14 · 16 · 18 · 22 · 28 · 40 px.
- Radios: 8 · 12 · 20 · píldora.
- Sombras: `--ds-sombra-1/2/3`.

---

## 4. Interfaz

### 4.1 Letra demasiado chica en el tablero
En el Resumen hay **49 textos de menos de 12 px** (10 y 10,56 px): «Meta del día», «Contra ayer», «promedio $0 al día», los días del gráfico, el giro del negocio. A la distancia de un mostrador y con luz de local son difíciles de leer. Mínimo recomendado: 12 px para etiquetas y 13 px para texto de apoyo.

### 4.2 Botones pequeños
27 botones o enlaces visibles miden menos de 32 px por lado (como «Ver datos», «ver historial →», flechas). En teléfono el mínimo táctil es 44 × 44 px (puede ser área invisible con `::after`).

### 4.3 Modo noche: «Vendido hoy» pierde contraste
Con la inversión, la tarjeta azul se vuelve celeste claro con texto blanco (contraste ≈ 2,5 : 1; se necesita 4,5 : 1). Excluir esa tarjeta del filtro (igual que las imágenes) o darle un azul más profundo solo en ese caso. Revisar también el rojo/verde de «vencido / al día», que con `hue-rotate` cambian de tono.

### 4.4 Barra inferior del teléfono saturada
Tiene 6 destinos (Inicio, Caja, Pedidos, Productos, Informes, Más) más el botón QR central. Material recomienda 3–5. Con 375 px las etiquetas quedan apretadas y «Pedidos»/«Productos» quedan pegadas al botón QR. Sugerencia: Inicio · Caja · [QR] · Productos · Más, y mover Pedidos e Informes a «Lo más usado» dentro de «Más».

### 4.5 Menú lateral del computador sin etiquetas
En computador el menú lateral cerrado muestra 9 íconos sin nombre. Íconos como «reloj», «flecha de vuelta» o «canasto» no se entienden solos. Mostrar el nombre al pasar el mouse (tooltip) o dejar el menú abierto con texto a partir de 1280 px.

### 4.6 Repeticiones en el encabezado
En computador aparecen dos veces las iniciales «AP» (menú lateral y encabezado) y dos veces el logo circular (marca y negocio sin logo propio). Dejar un solo acceso a la cuenta; para el negocio sin logo usar sus iniciales en lugar del logo de CREDIBARRIO, para que no se confunda con la marca.

### 4.7 Estados vacíos
Con cero ventas, el gráfico «Últimos 7 días» muestra una fila de siete «$0» y líneas vacías. Reemplazar por un mensaje corto con una acción («Aún no hay ventas esta semana · Abrir caja»). Igual en «Meta del día —».

### 4.8 Formulario «Registra tu primer negocio»
Los desplegables («Elige…», «Elige la región») muestran el texto en negrita oscura, mientras los campos vacíos muestran el ejemplo en gris claro: parecen ya respondidos. Darles el mismo color de ejemplo hasta que se elija una opción.

### 4.9 Portada
Es lo mejor logrado del sitio. Detalles: los seis cuadros del ecosistema son decorativos pero parecen botones (tienen borde y forma de tarjeta); bajarles el contraste o marcarlos «Pronto». El pie («Ayuda», «Precios»…) queda muy pegado al borde inferior en pantallas de 1366 × 768.

---

## 5. Rendimiento

| Medición (portada, modo local) | Valor |
|---|---|
| Peso descargado sin comprimir | ~3,9 MB |
| `perfil.js` | 2,08 MB (22.643 líneas) |
| `db.js` | 441 KB |
| `15-renovacion.css` | 590 KB |
| Reglas CSS | 6.057 |
| Scripts que bloquean en `<head>` | 4 (Firebase ×3 + db.js) |
| Bloques `innerHTML` en JS | 262 |

**Qué hacer:**
1. Cargar `perfil.js` solo al entrar a la app (no en la portada) y dividirlo por sección (caja, inventario, informes) con `import()` dinámico.
2. Minificar CSS y JS al publicar (Netlify lo puede hacer con un paso de compilación) — reducción esperada de 60–70 %.
3. Agregar `defer` a los scripts de Firebase y `db.js`.
4. Cabeceras de caché largas (ver 1.3).

---

## 6. Orden sugerido

1. **Reglas de Firestore y lectura de `recuperaciones`** (seguridad, antes que cualquier cosa visual).
2. Caché e `@import` de Inter (rápido, sin cambio visual).
3. Letra mínima 12 px y áreas táctiles de 44 px.
4. Contraste del modo noche en «Vendido hoy».
5. Barra inferior de 5 destinos y etiquetas del menú lateral.
6. Escala cerrada de tokens (colores, letra, sombras).
7. Reorganizar el CSS con `@layer` y fusionar `15-renovacion.css` en sus hojas dueñas (largo; por pantalla, comprobando con la huella visual).
8. Dividir `perfil.js`.
