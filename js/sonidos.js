// ═══════════════════════════════════════════════════════════════
//  js/sonidos.js  –  Motor de audio del juego
//
//  USA LA WEB AUDIO API PARA GENERAR SONIDOS PROCEDURALMENTE.
//  No necesitas descargar archivos .mp3 — los sonidos se sintetizan
//  en tiempo real en el navegador.
//
//  Si en el futuro quieres REEMPLAZAR un sonido por un archivo real,
//  descomenta la sección "SONIDOS DESDE ARCHIVO" de cada función y
//  coloca el archivo en:  assets/sonidos/<nombre>.mp3
//
//  SONIDOS DISPONIBLES:
//    SFX.salto()        – al saltar la camioneta
//    SFX.choque()       – al chocar con obstáculo o fundir el motor
//    SFX.agua()         – al recoger un bidón 💧
//    SFX.ruedaClick()   – al tocar una rueda (nivel 2, fase 1)
//    SFX.rampaOk()      – al colocar una rampa correctamente
//    SFX.victoria()     – jingle de victoria
//    SFX.derrota()      – jingle de derrota
//    SFX.bgStart()      – música de fondo (loop ambiental del desierto)
//    SFX.bgStop()       – detiene la música de fondo
// ═══════════════════════════════════════════════════════════════

const SFX = (() => {
  let ctx = null;
  let bgNode = null;
  let bgGain = null;
  let muted = false;

  // Inicializa el AudioContext la primera vez (requiere gesto del usuario)
  function getCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // ── utilidades ───────────────────────────────────────────────

  // Crea un oscilador simple que suena y desaparece
  function beep({ freq = 440, type = 'square', vol = 0.3, dur = 0.12, attack = 0.005, decay = 0.1 } = {}) {
    if (muted) return;
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain); gain.connect(c.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.linearRampToValueAtTime(vol, c.currentTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + dur + 0.02);
  }

  // Barrido de frecuencia (sweep)
  function sweep({ startF, endF, type = 'sawtooth', vol = 0.25, dur = 0.18 } = {}) {
    if (muted) return;
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain); gain.connect(c.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(startF, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(endF, c.currentTime + dur);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + dur + 0.02);
  }

  // Ruido blanco (explosión/choque)
  function noise({ vol = 0.4, dur = 0.22 } = {}) {
    if (muted) return;
    const c = getCtx();
    const bufLen = c.sampleRate * dur;
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const gain = c.createGain();
    src.connect(gain); gain.connect(c.destination);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.start(); src.stop(c.currentTime + dur + 0.02);
  }

  // ── SONIDOS DEL JUEGO ────────────────────────────────────────

  function salto() {
    // "boing" ascendente
    sweep({ startF: 180, endF: 520, type: 'triangle', vol: 0.28, dur: 0.14 });
  }

  function choque() {
    // golpe grave + ruido
    noise({ vol: 0.5, dur: 0.25 });
    beep({ freq: 90, type: 'sawtooth', vol: 0.35, dur: 0.3 });
  }

  function agua() {
    // burbujas: tres tonos ascendentes rápidos
    const c = getCtx();
    [0, 0.07, 0.13].forEach((t, i) => {
      setTimeout(() => {
        if (muted) return;
        beep({ freq: 520 + i * 180, type: 'sine', vol: 0.22, dur: 0.09, decay: 0.06 });
      }, t * 1000);
    });
  }

  function ruedaClick() {
    // clic metálico corto
    beep({ freq: 380, type: 'square', vol: 0.18, dur: 0.06 });
  }

  function rampaOk() {
    // "ding" positivo
    beep({ freq: 660, type: 'sine', vol: 0.3, dur: 0.18 });
    setTimeout(() => beep({ freq: 880, type: 'sine', vol: 0.25, dur: 0.14 }), 80);
  }

  function victoria() {
    // jingle ascendente de 4 notas
    const notas = [523, 659, 784, 1047]; // C5 E5 G5 C6
    notas.forEach((f, i) => {
      setTimeout(() => beep({ freq: f, type: 'sine', vol: 0.35, dur: 0.22 }), i * 120);
    });
  }

  function derrota() {
    // jingle descendente triste
    const notas = [392, 330, 262]; // G4 E4 C4
    notas.forEach((f, i) => {
      setTimeout(() => beep({ freq: f, type: 'triangle', vol: 0.3, dur: 0.3 }), i * 180);
    });
  }

  // ── MÚSICA DE FONDO — AMBIENTAL DEL DESIERTO ────────────────
  // Genera un drone suave que evoca el viento caliente de los
  // Médanos de Sechura: dos osciladores de baja frecuencia
  // modulados sutilmente + un toque de ruido filtrado.
  //
  // Si prefieres usar un archivo de audio real (recomendado para
  // ambientación piurana con marinera o música del desierto),
  // coloca el archivo en:  assets/sonidos/fondo.mp3
  // y descomenta el bloque "DESDE ARCHIVO" más abajo.

  function bgStart() {
    if (muted) return;
    bgStop(); // detener anterior si existe
    const c = getCtx();

    // --- DESDE ARCHIVO (descomenta si tienes fondo.mp3) --------
    // const audio = new Audio('assets/sonidos/fondo.mp3');
    // audio.loop = true;
    // audio.volume = 0.35;
    // audio.play().catch(()=>{});
    // bgNode = audio;  // guarda referencia para poder detener
    // return;
    // -----------------------------------------------------------

    bgGain = c.createGain();
    bgGain.gain.setValueAtTime(0, c.currentTime);
    bgGain.gain.linearRampToValueAtTime(0.08, c.currentTime + 2);
    bgGain.connect(c.destination);

    // drone grave del desierto
    const osc1 = c.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(55, c.currentTime);
    osc1.connect(bgGain);
    osc1.start();

    // segundo oscilador ligeramente desafinado → batido lento
    const osc2 = c.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(57.5, c.currentTime);
    osc2.connect(bgGain);
    osc2.start();

    // ruido de viento filtrado
    const bufLen = c.sampleRate * 2;
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const wind = c.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    const bpf = c.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(400, c.currentTime);
    bpf.Q.setValueAtTime(0.5, c.currentTime);
    wind.connect(bpf); bpf.connect(bgGain);
    wind.start();

    bgNode = { osc1, osc2, wind };
  }

  function bgStop() {
    if (!bgNode) return;
    try {
      // si es un <Audio> (modo archivo)
      if (bgNode instanceof Audio) { bgNode.pause(); bgNode = null; return; }
      // si es el modo síntesis
      const c = getCtx();
      if (bgGain) {
        bgGain.gain.setValueAtTime(bgGain.gain.value, c.currentTime);
        bgGain.gain.linearRampToValueAtTime(0, c.currentTime + 0.8);
      }
      setTimeout(() => {
        try { bgNode.osc1.stop(); } catch(e) {}
        try { bgNode.osc2.stop(); } catch(e) {}
        try { bgNode.wind.stop(); } catch(e) {}
        bgNode = null;
      }, 900);
    } catch(e) { bgNode = null; }
  }

  function toggleMute() {
    muted = !muted;
    if (muted) bgStop();
    else bgStart();
    return muted;
  }

  // ── API pública ──────────────────────────────────────────────
  return { salto, choque, agua, ruedaClick, rampaOk, victoria, derrota, bgStart, bgStop, toggleMute, isMuted: () => muted };
})();
