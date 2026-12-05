package cl.credibarrio.app;

import android.content.ContentValues;
import android.graphics.Color;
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

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;

/**
 * Dentro de la app (WebView) los enlaces de descarga y la impresión del navegador no hacen nada:
 * el WebView no sabe guardar un archivo ni abrir el diálogo de impresión. Aquí se le enseña.
 * El sitio llama a window.CrediDescargas.guardar(...) y .imprimir(...) cuando existen
 * (ver js/perfil.js, «Descargas e impresión dentro de la app»); en el navegador sigue todo igual.
 *
 * (29-nov-2026) Además:
 *  - window.CrediApp.barra(color, clara): el sitio pinta la franja del reloj/batería del mismo color que su
 *    encabezado (ver js/responsive.js, «Franja del reloj»).
 *  - Botón o gesto «atrás» del teléfono: primero se le pregunta al sitio (window.CREDI_ATRAS), que cierra la
 *    ventana o el menú abierto, o vuelve a la pantalla anterior. Solo cuando ya no hay adónde volver pide
 *    tocar atrás otra vez para salir (antes sacaba de la app al primer toque).
 *  - (04-dic-2026) window.CrediApp.bajoBarras(arriba, abajo): la página se dibuja también detrás de la franja del reloj
 *    y/o de la barra de gestos (la pantalla inicial azul y el cielo estrellado del registro), en vez de un color parejo.
 *    La ventana va siempre de borde a borde y aquí se le dan al WebView los márgenes de las barras que no lleva debajo
 *    (y el del teclado cuando está abierto). La altura de las barras le llega a la página en --app-arriba y --app-abajo.
 *  - window.CrediHuella: la huella dentro de la app. El WebView no trae el lector de huella para páginas (la API
 *    WebAuthn del navegador), así que aquí se usa el lector del teléfono (BiometricPrompt) con una llave guardada en el
 *    almacén seguro de Android que solo firma después de poner el dedo. La respuesta tiene el mismo formato que la del
 *    navegador (datos del autenticador, datos del cliente y firma ES256), así js/perfil.js la verifica igual.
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
    try {
      getBridge().getWebView().addJavascriptInterface(new PuenteApp(), "CrediApp");
    } catch (Exception e) {
      // Sin este puente la franja del reloj queda con el color del tema
    }
    try {
      getBridge().getWebView().addJavascriptInterface(new PuenteHuella(), "CrediHuella");
    } catch (Exception e) {
      // Sin este puente la huella no se ofrece dentro de la app (la clave sigue funcionando)
    }
    prepararBordeABorde();
    getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
      @Override
      public void handleOnBackPressed() { atras(); }
    });
  }

  // (03-dic-2026) Avisa al sitio cuando la app pasa a segundo plano y cuando vuelve: si la sesión quedó abierta y pasó un
  // rato, el sitio pide la huella para volver a ver el perfil (js/saludo.js, «Al volver a la app»).
  private void avisarSitio(String evento) {
    try { getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('" + evento + "'))", null); } catch (Exception e) {}
  }

  @Override
  public void onPause() {
    super.onPause();
    avisarSitio("credi-app-pausa");
  }

  @Override
  public void onResume() {
    super.onResume();
    avisarSitio("credi-app-vuelve");
  }

  // ---- Página detrás de las barras del teléfono (04-dic-2026) ----
  // Al abrir la app se ve la pantalla inicial azul, que va de borde a borde: por eso empieza en true.
  private boolean bajoArriba = true, bajoAbajo = true;
  private WindowInsetsCompat ultimosInsets;

  private void prepararBordeABorde() {
    try {
      WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
      getWindow().setStatusBarColor(Color.TRANSPARENT);
      getWindow().setNavigationBarColor(Color.TRANSPARENT);
      if (Build.VERSION.SDK_INT >= 29) { getWindow().setStatusBarContrastEnforced(false); getWindow().setNavigationBarContrastEnforced(false); }
      aplicarColores(colorArriba, colorAbajo);
      final WebView w = getBridge().getWebView();
      ViewCompat.setOnApplyWindowInsetsListener(w, (v, insets) -> {
        ultimosInsets = insets;
        ajustarMargenes();
        return WindowInsetsCompat.CONSUMED;
      });
      ViewCompat.requestApplyInsets(w);
    } catch (Exception e) {
      // Si algo falla, la ventana queda como antes (las barras con su color)
      try { WindowCompat.setDecorFitsSystemWindows(getWindow(), true); } catch (Exception ignorada) {}
    }
  }

  /** Márgenes del WebView: el de cada barra que la página no lleva debajo; con el teclado abierto, abajo el del teclado. */
  private void ajustarMargenes() {
    if (ultimosInsets == null) return;
    WebView w;
    try { w = getBridge().getWebView(); } catch (Exception e) { return; }
    Insets barras = ultimosInsets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
    int teclado = ultimosInsets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
    int arriba = bajoArriba ? 0 : barras.top;
    int abajo = teclado > 0 ? teclado : (bajoAbajo ? 0 : barras.bottom);
    android.view.ViewGroup.MarginLayoutParams mlp = (android.view.ViewGroup.MarginLayoutParams) w.getLayoutParams();
    if (mlp.topMargin != arriba || mlp.bottomMargin != abajo || mlp.leftMargin != barras.left || mlp.rightMargin != barras.right) {
      mlp.topMargin = arriba; mlp.bottomMargin = abajo; mlp.leftMargin = barras.left; mlp.rightMargin = barras.right;
      w.setLayoutParams(mlp);
    }
    float d = getResources().getDisplayMetrics().density;
    int cssArriba = bajoArriba ? Math.round(barras.top / d) : 0;
    int cssAbajo = bajoAbajo && teclado == 0 ? Math.round(barras.bottom / d) : 0;
    w.evaluateJavascript("(function(s){s.setProperty('--app-arriba','" + cssArriba + "px');s.setProperty('--app-abajo','" + cssAbajo + "px');})(document.documentElement.style)", null);
  }

  private long ultimoAtras = 0;

  private void atras() {
    WebView w = null;
    try { w = getBridge().getWebView(); } catch (Exception e) {}
    if (w == null) { salir(); return; }
    w.evaluateJavascript("(function(){try{return !!(window.CREDI_ATRAS&&window.CREDI_ATRAS());}catch(e){return false;}})()", resultado -> {
      if ("true".equals(resultado)) return;   // el sitio ya volvió atrás o cerró algo
      salir();
    });
  }

  /** En la primera pantalla: un toque avisa, el segundo (antes de 2 segundos) sale. */
  private void salir() {
    long ahora = System.currentTimeMillis();
    if (ahora - ultimoAtras < 2000) { ultimoAtras = 0; moveTaskToBack(true); return; }
    ultimoAtras = ahora;
    Toast.makeText(this, "Toca atrás otra vez para salir", Toast.LENGTH_SHORT).show();
  }

  // ===================== Huella dentro de la app =====================
  // El sitio llama a CrediHuella.crear(pedido, nombre) o .firmar(pedido, idsJson, rpId, origen, desafio) y recibe la
  // respuesta en window.__crediHuella(pedido, datosJson, error). La llave privada nunca sale del teléfono.
  private static final String ALMACEN = "AndroidKeyStore";

  private static String b64u(byte[] b) { return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP); }

  private void responderHuella(final String pedido, final String datos, final String error) {
    runOnUiThread(new Runnable() {
      public void run() {
        try {
          String js = "window.__crediHuella&&window.__crediHuella(" + JSONObject.quote(pedido) + "," + (datos == null ? "null" : JSONObject.quote(datos)) + "," + (error == null ? "null" : JSONObject.quote(error)) + ")";
          getBridge().getWebView().evaluateJavascript(js, null);
        } catch (Exception e) {
          // la página se cerró mientras se pedía la huella
        }
      }
    });
  }

  /** Muestra el lector de huella y, si el dedo coincide, firma «datos» con la llave «alias». */
  private void pedirDedo(final String titulo, final String subtitulo, final String alias, final byte[] datos, final Firmado alTerminar) {
    runOnUiThread(new Runnable() {
      public void run() {
        try {
          KeyStore ks = KeyStore.getInstance(ALMACEN); ks.load(null);
          PrivateKey llave = (PrivateKey) ks.getKey(alias, null);
          if (llave == null) { alTerminar.listo(null, "NotAllowedError"); return; }
          Signature firma = Signature.getInstance("SHA256withECDSA");
          firma.initSign(llave);
          BiometricPrompt bp = new BiometricPrompt(MainActivity.this, ContextCompat.getMainExecutor(MainActivity.this), new BiometricPrompt.AuthenticationCallback() {
            @Override public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult r) {
              try {
                Signature s = r.getCryptoObject().getSignature();
                s.update(datos);
                alTerminar.listo(s.sign(), null);
              } catch (Exception e) { alTerminar.listo(null, "UnknownError"); }
            }
            @Override public void onAuthenticationError(int codigo, @NonNull CharSequence texto) { alTerminar.listo(null, "NotAllowedError"); }
          });
          BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
            .setTitle(titulo).setSubtitle(subtitulo).setNegativeButtonText("Cancelar")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG).build();
          bp.authenticate(info, new BiometricPrompt.CryptoObject(firma));
        } catch (android.security.keystore.KeyPermanentlyInvalidatedException e) {
          alTerminar.listo(null, "InvalidStateError");   // se cambiaron las huellas del teléfono: hay que activarla de nuevo
        } catch (Exception e) {
          alTerminar.listo(null, "UnknownError");
        }
      }
    });
  }

  private interface Firmado { void listo(byte[] firma, String error); }

  public class PuenteHuella {
    /** ¿El teléfono tiene lector de huella con al menos una huella registrada? */
    @JavascriptInterface
    public boolean disponible() {
      try { return BiometricManager.from(MainActivity.this).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS; }
      catch (Exception e) { return false; }
    }

    /** Crea la llave de este teléfono y pide el dedo una vez para confirmar. Devuelve { id, clave } (llave pública SPKI). */
    @JavascriptInterface
    public void crear(final String pedido, final String nombre) {
      try {
        byte[] r = new byte[16]; new SecureRandom().nextBytes(r);
        final String alias = "credi-" + b64u(r);
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
          .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
          .setDigests(KeyProperties.DIGEST_SHA256)
          .setUserAuthenticationRequired(true);
        if (Build.VERSION.SDK_INT >= 30) b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        if (Build.VERSION.SDK_INT >= 24) b.setInvalidatedByBiometricEnrollment(true);
        KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, ALMACEN);
        g.initialize(b.build());
        final PublicKey pub = g.generateKeyPair().getPublic();
        byte[] prueba = new byte[32]; new SecureRandom().nextBytes(prueba);
        pedirDedo("Activar la huella", nombre == null || nombre.isEmpty() ? "Logabilim" : nombre, alias, prueba, new Firmado() {
          public void listo(byte[] firma, String error) {
            if (error != null) { borrar(alias); responderHuella(pedido, null, error); return; }
            try {
              JSONObject o = new JSONObject();
              o.put("id", b64u(alias.getBytes(StandardCharsets.UTF_8)));
              o.put("clave", b64u(pub.getEncoded()));
              o.put("alg", -7);
              responderHuella(pedido, o.toString(), null);
            } catch (Exception e) { responderHuella(pedido, null, "UnknownError"); }
          }
        });
      } catch (Exception e) {
        responderHuella(pedido, null, "NotSupportedError");
      }
    }

    /** Firma el desafío de una compra o acción con la huella, en el formato de WebAuthn. */
    @JavascriptInterface
    public void firmar(final String pedido, final String idsJson, final String rpId, final String origen, final String desafio) {
      try {
        KeyStore ks = KeyStore.getInstance(ALMACEN); ks.load(null);
        JSONArray ids = new JSONArray(idsJson == null ? "[]" : idsJson);
        String credId = null, alias = null;
        for (int i = 0; i < ids.length() && alias == null; i++) {
          String id = ids.optString(i, "");
          String a;
          try { a = new String(Base64.decode(id, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP), StandardCharsets.UTF_8); } catch (Exception e) { continue; }
          if (a.startsWith("credi-") && ks.containsAlias(a)) { alias = a; credId = id; }
        }
        if (alias == null) { responderHuella(pedido, null, "NotAllowedError"); return; }
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        byte[] rp = sha.digest(rpId.getBytes(StandardCharsets.UTF_8));
        ByteArrayOutputStream ad = new ByteArrayOutputStream();
        ad.write(rp); ad.write(0x05); ad.write(new byte[] { 0, 0, 0, 0 });   // presencia + huella verificada, contador 0
        final byte[] datosAut = ad.toByteArray();
        JSONObject cd = new JSONObject();
        cd.put("type", "webauthn.get"); cd.put("challenge", desafio); cd.put("origin", origen);
        final byte[] datosCli = cd.toString().getBytes(StandardCharsets.UTF_8);
        byte[] hashCli = MessageDigest.getInstance("SHA-256").digest(datosCli);
        ByteArrayOutputStream firmar = new ByteArrayOutputStream();
        firmar.write(datosAut); firmar.write(hashCli);
        final String cred = credId;
        pedirDedo("Confirmar con tu huella", "Logabilim", alias, firmar.toByteArray(), new Firmado() {
          public void listo(byte[] firma, String error) {
            if (error != null) { responderHuella(pedido, null, error); return; }
            try {
              JSONObject o = new JSONObject();
              o.put("credencial", cred);
              o.put("datosAutenticador", b64u(datosAut));
              o.put("datosCliente", b64u(datosCli));
              o.put("firma", b64u(firma));
              o.put("desafio", desafio);
              responderHuella(pedido, o.toString(), null);
            } catch (Exception e) { responderHuella(pedido, null, "UnknownError"); }
          }
        });
      } catch (Exception e) {
        responderHuella(pedido, null, "UnknownError");
      }
    }

    /** Borra la llave de este teléfono (al quitar la huella de la cuenta). */
    @JavascriptInterface
    public void quitar(String id) {
      try { borrar(new String(Base64.decode(id, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP), StandardCharsets.UTF_8)); } catch (Exception e) {}
    }
  }

  private void borrar(String alias) {
    try { if (alias != null && alias.startsWith("credi-")) { KeyStore ks = KeyStore.getInstance(ALMACEN); ks.load(null); ks.deleteEntry(alias); } } catch (Exception e) {}
  }

  public class PuenteApp {
    /** (04-dic-2026) Si la página se dibuja detrás de la franja del reloj (arriba) y de la barra de gestos (abajo). */
    @JavascriptInterface
    public void bajoBarras(final boolean arriba, final boolean abajo) {
      runOnUiThread(new Runnable() {
        public void run() {
          if (bajoArriba == arriba && bajoAbajo == abajo) return;
          bajoArriba = arriba; bajoAbajo = abajo;
          ajustarMargenes();
        }
      });
    }

    /** Color de la franja de arriba (#RRGGBB) y si sus iconos van oscuros (fondo claro). */
    @JavascriptInterface
    public void barra(final String color, final boolean clara) {
      runOnUiThread(new Runnable() {
        public void run() {
          try {
            int c = Color.parseColor(color);
            // (29-nov-2026) En Android 15+ la franja puede quedar transparente y mostrar lo que hay detrás (antes el
            // fondo azul de la ventana): se pinta también el fondo de la ventana con el mismo color.
            getWindow().getDecorView().setBackgroundColor(c);
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(clara);
          } catch (Exception e) {
            // color no válido: queda como estaba
          }
        }
      });
    }

    /** (30-nov-2026) Franja del reloj (arriba) y barra de gestos (abajo), cada una con el color de lo que se ve pegado
     *  a ese borde de la pantalla. En Android 15+ las dos barras son transparentes y muestran el fondo de la ventana,
     *  así que ese fondo se pinta en dos mitades: la de arriba con un color y la de abajo con el otro. */
    @JavascriptInterface
    public void barras(final String arriba, final boolean claraArriba, final String abajo, final boolean claraAbajo) {
      barrasSuave(arriba, claraArriba, abajo, claraAbajo, 0);
    }

    /** (30-nov-2026) Igual que barras(), pero el cambio de color dura «ms» milisegundos: así las barras del teléfono
     *  se oscurecen y aclaran al mismo ritmo que el velo de la página (la hoja de Escanear), en vez de saltar de golpe
     *  y quedar desfasadas. Con ms = 0 el cambio es inmediato. */
    @JavascriptInterface
    public void barrasSuave(final String arriba, final boolean claraArriba, final String abajo, final boolean claraAbajo, final int ms) {
      runOnUiThread(new Runnable() {
        public void run() {
          try { pintarBarras(Color.parseColor(arriba), claraArriba, Color.parseColor(abajo), claraAbajo, ms); }
          catch (Exception e) { /* color no válido: queda como estaba */ }
        }
      });
    }
  }

  // ---- Barras del teléfono (franja del reloj y barra de gestos) ----
  private int colorArriba = 0xFFF4F5F8, colorAbajo = 0xFFFFFFFF;
  private android.animation.ValueAnimator animBarras;
  /** Fondo de la ventana en dos mitades (Android 15+ muestra ese fondo detrás de las barras transparentes). */
  private final android.graphics.drawable.Drawable fondoBarras = new android.graphics.drawable.Drawable() {
    private final android.graphics.Paint p = new android.graphics.Paint();
    @Override public void draw(@NonNull android.graphics.Canvas canvas) {
      android.graphics.Rect r = getBounds();
      int medio = r.top + r.height() / 2;
      p.setColor(colorArriba); canvas.drawRect(r.left, r.top, r.right, medio, p);
      p.setColor(colorAbajo); canvas.drawRect(r.left, medio, r.right, r.bottom, p);
    }
    @Override public void setAlpha(int alpha) {}
    @Override public void setColorFilter(android.graphics.ColorFilter cf) {}
    @Override public int getOpacity() { return android.graphics.PixelFormat.OPAQUE; }
  };

  private void aplicarColores(int a, int b) {
    // (04-dic-2026) Las barras van transparentes: su color es el fondo de la ventana (o la página, si va debajo)
    colorArriba = a; colorAbajo = b;
    // (04-dic-2026) La librería del splash, al quitar la pantalla azul, vuelve a poner los colores del tema en las barras:
    // se dejan transparentes cada vez, para que siempre se vea este fondo (o la página que va debajo).
    if (getWindow().getStatusBarColor() != Color.TRANSPARENT) getWindow().setStatusBarColor(Color.TRANSPARENT);
    if (getWindow().getNavigationBarColor() != Color.TRANSPARENT) getWindow().setNavigationBarColor(Color.TRANSPARENT);
    android.view.View d = getWindow().getDecorView();
    if (d.getBackground() != fondoBarras) d.setBackground(fondoBarras); else fondoBarras.invalidateSelf();
  }

  private void pintarBarras(final int a, final boolean claraA, final int b, final boolean claraB, int ms) {
    if (animBarras != null) animBarras.cancel();
    final androidx.core.view.WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
    if (ms <= 0) {
      aplicarColores(a, b);
      ic.setAppearanceLightStatusBars(claraA);
      ic.setAppearanceLightNavigationBars(claraB);
      return;
    }
    final int a0 = colorArriba, b0 = colorAbajo;
    final android.animation.ArgbEvaluator mezcla = new android.animation.ArgbEvaluator();
    animBarras = android.animation.ValueAnimator.ofFloat(0f, 1f);
    animBarras.setDuration(Math.min(ms, 600));
    animBarras.setInterpolator(new android.view.animation.LinearInterpolator());
    animBarras.addUpdateListener(new android.animation.ValueAnimator.AnimatorUpdateListener() {
      boolean iconos = false;
      @Override public void onAnimationUpdate(@NonNull android.animation.ValueAnimator va) {
        float f = (float) va.getAnimatedValue();
        aplicarColores((int) mezcla.evaluate(f, a0, a), (int) mezcla.evaluate(f, b0, b));
        // Los iconos (hora, batería) cambian de claro a oscuro a mitad de camino, cuando el fondo ya cambió
        if (!iconos && f >= .5f) { iconos = true; ic.setAppearanceLightStatusBars(claraA); ic.setAppearanceLightNavigationBars(claraB); }
      }
    });
    animBarras.start();
  }

  public class PuenteArchivos {

    /** Guarda el archivo en la carpeta Descargas del teléfono. Devuelve "" si salió bien. */
    @JavascriptInterface
    public String guardar(String nombre, String base64, String mime) {
      try {
        final byte[] datos = Base64.decode(base64, Base64.DEFAULT);
        final String limpio = (nombre == null || nombre.trim().isEmpty() ? "logabilim" : nombre.trim())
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
                String nombre = (titulo == null || titulo.trim().isEmpty() ? "Logabilim" : titulo.trim());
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
