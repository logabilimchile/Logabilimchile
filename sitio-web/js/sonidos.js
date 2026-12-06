// ===== Sonidos propios de Logabilim =====
// Se generan en el momento con Web Audio (no hay archivos de audio):
//  · aviso()      → firma sonora de las notificaciones: dos gotas de "vidrio" que suben y un destello final.
//  · gota()       → mensajes del chat normal de soporte: dos gotas cortas (tipo mensajería).
//  · emergencia() → chat de emergencia: sirena corta de dos barridos con un pitido de cierre.
// El navegador solo deja sonar después de que la persona toca la página una vez; desde ahí funciona solo.
// Se puede silenciar: CREDI_SONIDO.activar(false) (queda guardado en este navegador).
(function () {
  var CLAVE = "credi_sonido";
  var ctx = null, ultimo = { aviso: 0, gota: 0, emergencia: 0 };

  function activo() { try { return localStorage.getItem(CLAVE) !== "off"; } catch (e) { return true; } }
  function activar(si) { try { localStorage.setItem(CLAVE, si ? "on" : "off"); } catch (e) {} }

  // (01-dic-2026, punto 6) VOLUMEN GENERAL (Configuración › Notificaciones): todos los sonidos salen por un mismo control
  // de volumen, de 0 a 100 (credi_volumen). Con 0 o con el sonido desactivado no suena nada.
  var maestroNodo = null;
  function volumen() { var v = 80; try { var g = localStorage.getItem("credi_volumen"); if (g !== null && g !== "") v = Number(g); } catch (e) {} return Math.max(0, Math.min(100, isNaN(v) ? 80 : v)); }
  function maestro(c) {
    if (!maestroNodo || maestroNodo.context !== c) { maestroNodo = c.createGain(); maestroNodo.connect(c.destination); }
    maestroNodo.gain.value = volumen() / 80;   // 80 = el volumen de siempre
    return maestroNodo;
  }
  function contexto() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  // El primer toque o tecla habilita el audio
  function desbloquear() { contexto(); document.removeEventListener("pointerdown", desbloquear); document.removeEventListener("keydown", desbloquear); }
  document.addEventListener("pointerdown", desbloquear);
  document.addEventListener("keydown", desbloquear);

  // Nota de "vidrio": síntesis FM con razón inarmónica (3,5) para un timbre propio
  function gota(c, salida, t, frec, dur, vol) {
    var car = c.createOscillator(), mod = c.createOscillator(), modVol = c.createGain(), env = c.createGain();
    car.type = "sine"; mod.type = "sine";
    car.frequency.setValueAtTime(frec * 0.94, t);
    car.frequency.exponentialRampToValueAtTime(frec, t + 0.04);   // pequeño deslizamiento hacia arriba
    mod.frequency.setValueAtTime(frec * 3.5, t);
    modVol.gain.setValueAtTime(frec * 1.6, t);
    modVol.gain.exponentialRampToValueAtTime(1, t + dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mod.connect(modVol); modVol.connect(car.frequency);
    car.connect(env); env.connect(salida);
    car.start(t); mod.start(t); car.stop(t + dur + 0.02); mod.stop(t + dur + 0.02);
  }

  function aviso() {
    if (!activo() || Date.now() - ultimo.aviso < 1200) return;
    var c = contexto();
    if (!c || c.state !== "running") return;
    ultimo.aviso = Date.now();
    var t = c.currentTime + 0.02, sal = c.createGain(), eco = c.createDelay(), ecoVol = c.createGain();
    sal.gain.value = 0.55;
    eco.delayTime.value = 0.11; ecoVol.gain.value = 0.22;   // eco breve que da "espacio"
    sal.connect(maestro(c)); sal.connect(eco); eco.connect(ecoVol); ecoVol.connect(maestro(c));
    gota(c, sal, t, 784, 0.22, 0.32);          // sol
    gota(c, sal, t + 0.09, 1175, 0.26, 0.30);  // re (quinta arriba)
    // destello: nota aguda con trémolo rápido
    var o = c.createOscillator(), env = c.createGain(), lfo = c.createOscillator(), lfoVol = c.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(2637, t + 0.2);
    lfo.frequency.value = 28; lfoVol.gain.value = 0.05;
    env.gain.setValueAtTime(0.0001, t + 0.2);
    env.gain.exponentialRampToValueAtTime(0.09, t + 0.215);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    lfo.connect(lfoVol); lfoVol.connect(env.gain);
    o.connect(env); env.connect(sal);
    o.start(t + 0.2); lfo.start(t + 0.2); o.stop(t + 0.58); lfo.stop(t + 0.58);
  }

  // Chat normal: "gota" corta y redonda (sube y cae como una burbuja), distinta del aviso y de la sirena
  function gota_() {
    if (!activo() || Date.now() - ultimo.gota < 700) return;
    var c = contexto();
    if (!c || c.state !== "running") return;
    ultimo.gota = Date.now();
    var t = c.currentTime + 0.02;
    [[0, 520, 1180, 0.28], [0.13, 760, 1480, 0.16]].forEach(function (g) {
      var o = c.createOscillator(), env = c.createGain(), ini = t + g[0];
      o.type = "sine";
      o.frequency.setValueAtTime(g[1], ini);
      o.frequency.exponentialRampToValueAtTime(g[2], ini + 0.05);         // la gota "sube"
      o.frequency.exponentialRampToValueAtTime(g[2] * 0.7, ini + 0.14);   // y se apaga cayendo
      env.gain.setValueAtTime(0.0001, ini);
      env.gain.exponentialRampToValueAtTime(g[3], ini + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, ini + 0.16);
      o.connect(env); env.connect(maestro(c));
      o.start(ini); o.stop(ini + 0.18);
    });
  }

  function emergencia() {
    if (!activo() || Date.now() - ultimo.emergencia < 2500) return;
    var c = contexto();
    if (!c || c.state !== "running") return;
    ultimo.emergencia = Date.now();
    var t = c.currentTime + 0.02, fin = t + 1.5;
    var filtro = c.createBiquadFilter(), env = c.createGain();
    filtro.type = "lowpass"; filtro.frequency.value = 2600; filtro.Q.value = 3;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.16, t + 0.05);
    env.gain.setValueAtTime(0.16, fin - 0.12);
    env.gain.exponentialRampToValueAtTime(0.0001, fin);
    filtro.connect(env); env.connect(maestro(c));
    // Dos osciladores levemente desafinados: sirena "ancha"
    [0, 7].forEach(function (desaf) {
      var o = c.createOscillator();
      o.type = "sawtooth";
      o.detune.value = desaf;
      o.frequency.setValueAtTime(620, t);
      for (var i = 0; i < 2; i++) {                       // dos barridos sube-baja
        o.frequency.exponentialRampToValueAtTime(1320, t + 0.32 + i * 0.6);
        o.frequency.exponentialRampToValueAtTime(620, t + 0.6 + i * 0.6);
      }
      o.connect(filtro); o.start(t); o.stop(fin);
    });
    // Pitido de cierre
    var b = c.createOscillator(), bv = c.createGain();
    b.type = "square"; b.frequency.value = 1760;
    bv.gain.setValueAtTime(0.0001, fin);
    bv.gain.exponentialRampToValueAtTime(0.07, fin + 0.01);
    bv.gain.exponentialRampToValueAtTime(0.0001, fin + 0.16);
    b.connect(bv); bv.connect(maestro(c)); b.start(fin); b.stop(fin + 0.18);
  }

  // Icono de altavoz: normal si el sonido está activado, tachado si está silenciado
  function icono(si) {
    return '<svg class="ico-altavoz" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 9h4l5-4v14l-5-4H4z"/>' +
      (si ? '<path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M3 3l18 18"/>') + '</svg>';
  }

  // Sonido de caja registradora («cha-ching»): golpe metálico del cajón, monedas y la campanita
  ultimo.caja = 0;
  function caja() {
    if (!activo() || Date.now() - ultimo.caja < 900) return;
    var c = contexto();
    if (!c || c.state !== "running") return;
    ultimo.caja = Date.now();
    var t = c.currentTime + 0.02, salida = c.createGain();
    salida.gain.value = 0.55; salida.connect(maestro(c));
    // 1) Golpe corto del cajón (ruido filtrado)
    var largo = Math.floor(c.sampleRate * 0.09), buf = c.createBuffer(1, largo, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 3);
    var ruido = c.createBufferSource(), filtro = c.createBiquadFilter(), gr = c.createGain();
    ruido.buffer = buf; filtro.type = "bandpass"; filtro.frequency.value = 1800; filtro.Q.value = 0.8; gr.gain.value = 0.5;
    ruido.connect(filtro); filtro.connect(gr); gr.connect(salida); ruido.start(t);
    // 2) Monedas: tintineos agudos y rápidos
    [0.05, 0.09, 0.12, 0.16].forEach(function (dt, k) {
      var o = c.createOscillator(), g = c.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(3200 + k * 420, t + dt);
      g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(0.12, t + dt + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.09);
      o.connect(g); g.connect(salida); o.start(t + dt); o.stop(t + dt + 0.1);
    });
    // 3) Campanita «ching» (dos parciales con decaimiento largo)
    [[2093, 0.32], [4186, 0.12], [6280, 0.05]].forEach(function (p) {
      var o = c.createOscillator(), g = c.createGain(), t0 = t + 0.2;
      o.type = "sine"; o.frequency.setValueAtTime(p[0], t0);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(p[1], t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
      o.connect(g); g.connect(salida); o.start(t0); o.stop(t0 + 1.15);
    });
  }
  // Tonos elegidos en Configuración › Mi cuenta › Notificaciones (guardados en este navegador):
  // «credi_tono_alertas» para los avisos y «credi_tono_mensajes» para el chat. Valores: vidrio, gota, caja, silencio.
  var TONOS = { vidrio: aviso, gota: gota_, caja: caja, emergencia: emergencia, silencio: function () {} };
  function tonoDe(clave, base) { var v = ""; try { v = localStorage.getItem(clave) || ""; } catch (e) {} return TONOS[v] || base; }
  // (06-dic-2026, pedido del dueño) Predeterminado de notificaciones y de emergencia: gota
  function avisoElegido() { return tonoDe("credi_tono_alertas", gota_)(); }
  function mensajeElegido() { return tonoDe("credi_tono_mensajes", gota_)(); }
  // (01-dic-2026, punto 6) Un tono para cada tipo: alertas de Soporte, compras con retiro y venta generada
  function soporteElegido() { return tonoDe("credi_tono_soporte", gota_)(); }
  function pedidoElegido() { return tonoDe("credi_tono_pedidos", aviso)(); }
  function ventaElegida() { return tonoDe("credi_tono_venta", caja)(); }
  // Probar un tono desde la configuración (suena aunque se haya tocado otro hace poco)
  function probar(nombre) { ultimo = { aviso: 0, gota: 0, emergencia: 0, caja: 0 }; (TONOS[nombre] || aviso)(); }
  window.CREDI_SONIDO = { aviso: avisoElegido, gota: mensajeElegido, emergencia: emergencia, caja: caja, activo: activo, activar: activar, icono: icono,
    soporte: soporteElegido, pedido: pedidoElegido, venta: ventaElegida, volumen: volumen,
    probar: probar, TONOS: ["vidrio", "gota", "caja", "emergencia", "silencio"] };
})();
