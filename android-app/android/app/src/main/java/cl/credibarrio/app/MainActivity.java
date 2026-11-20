package cl.credibarrio.app;

import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Dentro de la app (WebView) los enlaces de descarga y la impresión del navegador no hacen nada:
 * el WebView no sabe guardar un archivo ni abrir el diálogo de impresión. Aquí se le enseña.
 * El sitio llama a window.CrediDescargas.guardar(...) y .imprimir(...) cuando existen
 * (ver js/perfil.js, «Descargas e impresión dentro de la app»); en el navegador sigue todo igual.
 */
public class MainActivity extends BridgeActivity {

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    try {
      getBridge().getWebView().addJavascriptInterface(new PuenteArchivos(), "CrediDescargas");
    } catch (Exception e) {
      // Si el puente no se puede instalar, la app sigue funcionando: solo no descarga ni imprime.
    }
  }

  public class PuenteArchivos {

    /** Guarda el archivo en la carpeta Descargas del teléfono. Devuelve "" si salió bien. */
    @JavascriptInterface
    public String guardar(String nombre, String base64, String mime) {
      try {
        final byte[] datos = Base64.decode(base64, Base64.DEFAULT);
        final String limpio = (nombre == null || nombre.trim().isEmpty() ? "credibarrio" : nombre.trim())
          .replaceAll("[\\\\/:*?\"<>|]", "-");
        final String tipo = (mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
        String donde;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          ContentValues v = new ContentValues();
          v.put(MediaStore.Downloads.DISPLAY_NAME, limpio);
          v.put(MediaStore.Downloads.MIME_TYPE, tipo);
          v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
          v.put(MediaStore.Downloads.IS_PENDING, 1);
          Uri destino = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
          if (destino == null) return "No se pudo crear el archivo en Descargas.";
          OutputStream s = getContentResolver().openOutputStream(destino);
          if (s == null) return "No se pudo escribir el archivo en Descargas.";
          s.write(datos);
          s.close();
          v.clear();
          v.put(MediaStore.Downloads.IS_PENDING, 0);
          getContentResolver().update(destino, v, null, null);
          donde = "Descargas";
        } else {
          File carpeta = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
          if (carpeta == null) return "El teléfono no tiene dónde guardar el archivo.";
          if (!carpeta.exists() && !carpeta.mkdirs()) return "No se pudo crear la carpeta de descargas.";
          File f = new File(carpeta, limpio);
          FileOutputStream s = new FileOutputStream(f);
          s.write(datos);
          s.close();
          donde = f.getParent();
        }

        final String aviso = "✓ " + limpio + " guardado en " + donde;
        runOnUiThread(new Runnable() {
          public void run() { Toast.makeText(MainActivity.this, aviso, Toast.LENGTH_LONG).show(); }
        });
        return "";
      } catch (Exception e) {
        return e.getMessage() == null ? "No se pudo guardar el archivo." : e.getMessage();
      }
    }

    /** Abre el diálogo de impresión del teléfono con el HTML que le pasa el sitio. */
    @JavascriptInterface
    public String imprimir(final String html, final String titulo) {
      try {
        runOnUiThread(new Runnable() {
          public void run() {
            final WebView w = new WebView(MainActivity.this);
            w.setWebViewClient(new WebViewClient() {
              @Override
              public void onPageFinished(WebView vista, String url) {
                String nombre = (titulo == null || titulo.trim().isEmpty() ? "CREDIBARRIO" : titulo.trim());
                PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                if (pm == null) return;
                PrintDocumentAdapter ad = vista.createPrintDocumentAdapter(nombre);
                pm.print(nombre, ad, new PrintAttributes.Builder().build());
              }
            });
            w.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
          }
        });
        return "";
      } catch (Exception e) {
        return e.getMessage() == null ? "No se pudo imprimir." : e.getMessage();
      }
    }
  }
}
