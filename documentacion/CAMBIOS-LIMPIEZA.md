# Cambios de limpieza · 11 de noviembre de 2026

Esta copia de trabajo ordena el proyecto. No borra ningún archivo y no cambia el funcionamiento del sitio.

## Qué se movió (no se borró)

| Antes | Ahora | Motivo |
|---|---|---|
| sitio-web/README.md | documentacion/README-historial.md | Historial de cambios; no debe publicarse |
| sitio-web/CONFIGURAR-CORREO-BIENVENIDA.md | documentacion/ | Instrucciones internas |
| sitio-web/CONFIGURAR-RECUPERACION.md | documentacion/ | Instrucciones internas |
| sitio-web/plantillas-correo/ | documentacion/plantillas-correo/ | Plantillas de EmailJS. La página de copiado dejó de estar en el sitio público |

Las rutas dentro de `plantillas-correo/` siguen funcionando porque la carpeta se movió completa.

## Qué no se tocó

- **Base de datos y cuentas de Firebase:** no se modificaron ni eliminaron. Todo sigue igual.
- **Carpeta `privado/`:** no está en esta copia. Sigue en tu copia original.
- **Código del sitio** (`index.html`, `base-de-datos.html`, `js/`, `css/`, `sw.js`, `netlify/`): intacto.
- **Imágenes** (`img/`): intactas. Los logos de correo se quedan en el sitio porque las plantillas los cargan desde ahí.
- **Propuestas** en la página de equipo: se conservan, como acordamos.

## Verificaciones hechas

- Todos los archivos JavaScript tienen sintaxis válida.
- `index.html` y `base-de-datos.html` no tienen enlaces rotos.
- Todos los archivos que usa el service worker existen.

## Archivos sin referencia detectada (decisión pendiente)

- `_headers` y `netlify.toml`: configuración de Netlify. Se quedan mientras el sitio esté en Netlify.
- `img/app/favicon-32.png`: ningún archivo lo llama. Se puede quitar cuando lo confirmes.
- `img/logo-correo-negro.png`: lo usan las plantillas de correo.

## Pendientes para la siguiente etapa

- Actualizar los comentarios y mensajes que mencionan las rutas antiguas (`correo-bienvenida.js`, `config-correo.js`, `netlify/functions/bienvenida.js`). No afectan el funcionamiento.
- Dividir `perfil.js` y consolidar los CSS, con pruebas en un entorno de pruebas.
- Proteger la página de equipo con inicio de sesión.
- Quitar la copia cifrada de las claves.
- Eliminar cuentas y datos de prueba de Firebase y de la base del administrador, solo cuando lo decidas.
