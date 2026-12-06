# Análisis general de Logabilim · 5-dic-2026

Alcance: portada y app web (`sitio-web/`), nube (`firestore.rules`, Firebase), funciones de Netlify, service worker, cabeceras, app Android (`android-app/`) y herramientas de prueba (`pruebas/`).

## 1. Resumen

- **El producto avanza bien:** PWA instalable, funciona sin señal, pruebas del núcleo que pasan (37/37 y 39/39), y muchos problemas ya corregidos en noviembre y diciembre.
- **Tres riesgos serios:**
  1. **Privacidad y acceso a la nube.** Las reglas de Firestore dejan leer y crear negocios y clientes a cualquiera que tenga la configuración pública. Es el punto más grave.
  2. **Peso de la carga.** El perfil depende de un archivo de 2,1 MB (591 KB comprimido) más una base de 3,4 MB. En el teléfono el perfil tarda 7–8 s en aparecer.
  3. **Sin proceso de construcción ni de publicación.** No hay minificación, CI ni build de versión firmada. La APK que se usa es de depuración (`assembleDebug`).
- **Fluidez en uso:** las mediciones propias del 5-dic muestran mejoras grandes (lecturas de 145 ms a 0 ms; avisos de 3,4 s a 0,7 s), pero esos cambios aún no están publicados.

## 2. Qué se midió y cómo

| Qué | Cómo | Resultado |
|---|---|---|
| Sitio publicado | Navegador integrado, `credibarriochile.netlify.app`, pantalla de 415×682 con caché del service worker | DOMContentLoaded 1,45 s · load 1,6 s · 33 peticiones (12 hojas de estilo, 17 scripts) |
| Tamaños | Lectura de archivos y gzip local | Ver sección 4 |
| Pruebas | `node pruebas/nucleo.prueba.js`, `recuperar.prueba.js` | 37/37 y 39/39 correctas |
| Pruebas de reglas | `node pruebas/reglas.prueba.js` | No corre: falta la dependencia `@firebase/rules-unit-testing` |
| Accesibilidad y SEO | Búsqueda de patrones en HTML, CSS y JS | Ver sección 4 |

**Límites:** no se ejecutó Lighthouse ni una medición en red móvil lenta (3G/4G con CPU limitada). La medición del perfil en teléfono (7–8 s) viene de las notas del 5-dic, no de esta sesión. No se probó la nube con lecturas reales: el análisis de reglas se hizo leyendo el archivo.

## 3. Fluidez: cómo está hoy

| Momento | Estado real | Referencia |
|---|---|---|
| Abrir la portada (con caché) | 1,6 s hasta load | Google recomienda LCP ≤ 2,5 s |
| Abrir el perfil en teléfono | 7–8 s (medido el 5-dic) | Debería verse en menos de 2,5 s |
| Responder a un toque en uso | Lectura de la base 145 ms (antes), 0 ms (después, sin publicar) | INP ≤ 200 ms |
| Aviso de la nube | 3,4 s trabado (antes), 0,7 s (después, sin publicar) | Debería ser < 200 ms |
| Guardados en ráfaga | Pérdida corregida en la nube simulada (47/47); falta probar la nube real | Ningún dato se debe perder |
| Sin señal | La app abre la última versión completa guardada | Buena práctica PWA |

**Conclusión:** la fluidez en uso mejoró mucho, pero el arranque sigue lento porque se descarga todo el negocio y todos sus clientes antes de mostrar el perfil.

## 4. Cuadro comparativo: real vs. estándar

Referencias usadas: Core Web Vitals (Google), WCAG 2.2 nivel AA, OWASP Top 10 y ASVS, CSP nivel 3, Mozilla Observatory (HSTS), Google Search Essentials, requisitos de Google Play y Ley 19.628 / Ley 21.719 de Chile (la segunda entra en plena vigencia en diciembre de 2026; conviene confirmarlo con un abogado).

| # | Área | Real (medido o leído) | Estándar | Brecha | Solución propuesta | Prioridad |
|---|---|---|---|---|---|---|
| 1 | **Nube · acceso a datos** | `firestore.rules` líneas 34 y 46: `allow read, create: if true` en negocios y clientes. La «FASE 2» (leer solo lo propio) está pendiente | OWASP A01 (control de acceso); minimización de datos (Ley 19.628 / 21.719) | **Crítica.** Cualquiera con la configuración pública puede leer la lista de negocios y clientes | Cerrar lectura de negocios y clientes a su dueño, sus trabajadores y Soporte; rehacer el ingreso y el registro para que usen la credencial firmada (`netlify/functions/sesion.js`). Primer paso: pasar `allow read` a condiciones reales en las colecciones con datos personales | **Ahora** |
| 2 | Nube · pruebas de reglas | `pruebas/reglas.prueba.js` no arranca (dependencia faltante) | Reglas probadas automáticamente antes de publicar | Las reglas más importantes no tienen prueba que corra | Instalar `@firebase/rules-unit-testing` con el emulador de Firestore y agregarla a `package.json` | **Ahora** |
| 3 | Cabeceras · CSP | `_headers`: `script-src` incluye `'unsafe-inline'` | CSP sin `unsafe-inline` (usar hashes o nonces) | La CSP pierde gran parte de su protección contra XSS | Mover los scripts inline de `index.html` y `base-de-datos.html` a archivos `.js` y quitar `'unsafe-inline'` | Pronto |
| 4 | Cabeceras · HSTS | No hay `Strict-Transport-Security` en `_headers` | HSTS con `max-age` de al menos un año (Mozilla Observatory) | Falta de forzado de HTTPS en visitas repetidas | Agregar `Strict-Transport-Security: max-age=31536000; includeSubDomains` | **Ahora** (es una línea) |
| 5 | XSS en el perfil | 212 usos de `innerHTML` en `perfil.js`; `esc()` aparece 1.720 veces | Escapado por defecto o sanitizador (DOMPurify) | Riesgo moderado: cualquier interpolación sin `esc()` es una falla | Revisar los 212 puntos con una lista y crear un helper único de plantillas | Pronto |
| 6 | **Peso JS** | `perfil.js` 2.138.947 B (591 KB gzip); `db.js` 514 KB (136 KB gzip) | Paquete inicial de unos 170–200 KB comprimidos (referencia habitual de presupuesto de rendimiento) | Tres veces por encima | Dividir `perfil.js` por pantalla (carga diferida), minificar con un build (esbuild) y generar mapas de código aparte | Pronto |
| 7 | **Carga de datos** | Se descarga la base entera (3,4 MB) antes de mostrar el perfil; 7–8 s en teléfono | LCP ≤ 2,5 s; mostrar lo local y actualizar después | Brecha de más de 4 s | Mostrar la copia local al instante y descargar solo el negocio o cliente que entra (ya planeado en `URGENTE 1.1.md`, puntos 2 y 3) | **Ahora** (ya en curso) |
| 8 | **Peso CSS** | 12 hojas en la portada: 1,16 MB sin comprimir. `15-renovacion.css`: 633 KB, 5.895 líneas y 3.614 `!important` | Hojas pequeñas, sin sobreescrituras, cobertura de uso | Deuda de mantenimiento alta y cascada difícil de depurar | Unir hojas en un build; eliminar `!important` subiendo la especificidad; medir reglas sin uso con la pestaña Cobertura de Chrome y borrarlas | Después |
| 9 | Imágenes | `fondo-estrellas.webp` 378 KB; `rostro-halftone.webp` 130 KB | Fondos de menos de 100 KB; formatos responsivos (varios tamaños) | Sobrepeso de unos 300 KB en la primera carga | Regenerar en dos tamaños y cargar el adecuado según la pantalla | Pronto |
| 10 | Peticiones | 33 peticiones en la portada (17 scripts, 12 hojas) | Menos de unas 25 peticiones en la carga inicial | Exceso de peticiones en red móvil | Consolidar en el build; precargar solo lo crítico | Después |
| 11 | Caché | `Cache-Control: no-cache` en todo; revalidación en cada visita sin service worker | Archivos con nombre por hash y `max-age` de un año (`immutable`) | Cada visita sin SW vuelve a pedir todo | Con el build, nombres con hash y caché larga; mantener el service worker para la versión completa | Después |
| 12 | Respuesta en uso (INP) | Medido 5-dic: lectura 145 → 0 ms; aviso 3,4 s → 0,7 s; latido 1,8 s → 0,3 s (sin publicar) | INP ≤ 200 ms | Cumple en lo medido, pero el aviso todavía traba 0,7 s | Publicar v128 y medir con CPU 4 veces más lenta en la herramienta de rendimiento de Chrome | **Ahora** |
| 13 | Guardado sin pérdida | Ráfagas perdían datos; corregido en la nube simulada (47/47); falta la nube real | Escritura confirmada, sin pérdida (ISO/IEC 25010, fiabilidad) | Prueba simulada, no real | Ejecutar la prueba con la nube real (localhost:5510) sin borrar la cuenta demo y publicar | **Ahora** |
| 14 | Pruebas automáticas | Tres suites en Node; `nube-simultanea` falla 1 de cada 5 veces en pedidos; `sitio.prueba.js` solo se corre a mano en la consola | Suite automática en cada cambio (integración continua) | Sin red de seguridad automática | Crear `package.json` con scripts `npm test` y un flujo de GitHub Actions; estabilizar la prueba de pedidos | Pronto |
| 15 | Monitoreo de errores | Solo `console.warn` y `console.error` (13 en `db.js`, 6 en `perfil.js`) | Registro de errores en producción y métricas reales de usuarios (web-vitals) | Los fallos de clientes reales no se ven | Agregar `web-vitals` y un registro de errores simple (Firebase Crashlytics o endpoint propio en Netlify) | Pronto |
| 16 | **Accesibilidad · foco** | 29 declaraciones `outline: none` o `outline: 0` | WCAG 2.4.7 (foco visible) | Usuarios de teclado no ven dónde están | Reemplazar por un anillo de foco visible (`:focus-visible`) | Pronto |
| 17 | Accesibilidad · texto | 25 tamaños de letra menores de 12 px | WCAG 1.4.4 (zoom) y legibilidad; lectura cómoda desde 14 px | Texto chico en algunas pantallas | Mínimo de 12 px solo para etiquetas y 14 px para texto corrido | Pronto |
| 18 | Accesibilidad · movimiento | 43 reglas `prefers-reduced-motion` | WCAG 2.3.3 | Cumple | Mantener | — |
| 19 | Accesibilidad · idioma y zoom | `lang="es"` y viewport sin bloqueo de zoom; `100dvh` en 44 reglas | WCAG 1.3.1 y 1.4.4 | Cumple | Mantener | — |
| 20 | Accesibilidad · contraste y tamaño táctil | Sin medición automática (la portada usa fondos azules y texto claro) | WCAG 1.4.3 (4,5:1) y 2.5.8 (24×24 px) | No verificado | Pasar un revisor de contraste (axe o Lighthouse) a las 5 pantallas principales | Pronto |
| 21 | SEO · título | `<title>Logabilim</title>` | Título descriptivo y único (Google Search Essentials) | Solo la marca, sin palabras clave | `Logabilim · Caja, fiado e inventario para negocios de barrio` | Después |
| 22 | SEO · datos estructurados | Sin JSON-LD; sitemap con una sola URL | Datos estructurados `SoftwareApplication` | Menos rico en buscadores | Agregar JSON-LD en `index.html` | Después |
| 23 | PWA · instalación | Manifest con íconos de 192, 512 y maskable; `display: standalone`; atajos; service worker con versión completa | Criterios de instalación de Chrome | Cumple | Mantener | — |
| 24 | **APK Android** | `Logabilim.apk` de 9,9 MB, compilado con `assembleDebug`; dos APK con nombres distintos (`CREDIBARRIO.apk` y `Logabilim.apk`) | APK o AAB de *release*, firmado con clave propia, con R8 (reducción de código) y versión por código (`versionCode`) | No sirve para Google Play; la firma de depuración no es de producción | Crear build *release* firmado; guardar el almacén de claves fuera de OneDrive y con respaldo; un solo nombre de APK por versión | **Ahora** antes de publicar en la tienda |
| 25 | Proyecto en OneDrive | `compilar-apk.bat` copia el proyecto a `C:\Android` porque OneDrive rompe Gradle | Compilar en una carpeta local sin sincronización | Pasos manuales frágiles | Mover el proyecto de compilación a una carpeta local y dejar OneDrive solo para respaldo | Después |
| 26 | Repositorio | `git ls-files`: 104 archivos. El APK no está versionado (correcto por `.gitignore`) | Commits pequeños y frecuentes; artefactos fuera del repo | Cambios grandes entre commits | Hacer commit de cada publicación (el paso ya está en el recordatorio de `URGENTE 1.1.md`) | Pronto |
| 27 | Mantenibilidad del JS | Un solo archivo de 2,1 MB (`perfil.js`) | Módulos de menos de unas 500 líneas, cargados por pantalla | Difícil de revisar y de probar | Dividir por pantalla (caja, fiado, inventario, configuración) | Después |
| 28 | Funciones de Netlify | Notas del 5-dic: errores 500/503 y archivos que tardan de 3 a 18 s en pedidos | p95 < 1 s para funciones de sesión (referencia de API) | Lento y poco estable | Revisar la región de las funciones, el arranque en frío (cold start) y guardar en caché el tipo de cambio | Pronto |
| 29 | Documentación | Cinco informes `INFORME-*.md` en la raíz, con partes repetidas | Un solo documento vivo por tema | Información dispersa | Consolidar en un índice y dejar los demás como histórico | Después |

## 5. Plan de solución, en orden

**Ahora (esta semana)**

1. Cerrar la lectura pública de negocios y clientes en `firestore.rules` (fila 1). Es lo único que puede exponer datos personales.
2. Agregar HSTS en `sitio-web/_headers` (fila 4).
3. Arreglar la prueba de reglas: instalar `@firebase/rules-unit-testing` (fila 2).
4. Probar el guardado con la nube real y publicar v128 (filas 12 y 13).
5. Terminar la carga por negocio y la copia local (fila 7, puntos 2 y 3 de `URGENTE 1.1.md`).
6. Generar un build *release* firmado de la APK antes de cualquier distribución (fila 24).

**Pronto (2–4 semanas)**

7. Quitar `'unsafe-inline'` de la CSP (fila 3) y revisar los 212 `innerHTML` (fila 5).
8. Build con minificación, nombres con hash y presupuesto de peso (filas 6, 9, 10 y 11).
9. Corregir foco visible, tamaños de letra y contraste (filas 16, 17 y 20).
10. Suite automática con `npm test` y GitHub Actions (fila 14).
11. Monitoreo de errores y `web-vitals` (fila 15).
12. Revisar las funciones de Netlify (fila 28).

**Después**

13. Limpieza de CSS y división de `perfil.js` (filas 8 y 27).
14. SEO: título y datos estructurados (filas 21 y 22).
15. Mover el proyecto de compilación fuera de OneDrive y consolidar la documentación (filas 25 y 29).

## 6. Lo que ya está bien

- Instalación como app y funcionamiento sin señal, con versión completa.
- Escapado de datos en la mayoría de las pantallas (1.720 usos de `esc()`).
- Reducción de movimiento respetada (43 reglas) y `lang="es"`.
- Pruebas del núcleo que pasan (37/37 y 39/39).
- Correcciones documentadas y con fecha, lo que facilita auditar el cambio.

## 7. Qué falta confirmar

- Medir con Lighthouse en móvil con red lenta, en frío y con caché vacía.
- Revisar contraste y foco con axe en cada pantalla.
- Probar las reglas de Firestore en el emulador después de instalar la dependencia (fila 2).
- Confirmar con un abogado las obligaciones de la Ley 21.719 para la base de datos de clientes.
