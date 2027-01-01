/* 🎬 LA PANTALLA DE CARGA DE LA PÁGINA NUEVA, la de la maqueta (`final_27/index.html`): el título es la barra, ocho fondos con
   nuestra gente, un consejo y su sonido. Las cuatro entradas y las cinco salidas son las de siempre.

   ⚠️ No pasa por vite: la copia `web/montar.py` a `bot/paginas/nueva/carga.js`, y la página la pide sólo cuando esta visita abre
   la nueva y la página no es «quieta» (`quietas` de `rutas.json`: en ésas no hay carga). Corre sola, antes que la app.
   ⚠️ El fondo lo eligió el primer script de la página (`__lgCg`), para que la foto se empiece a bajar cuanto antes.
   ⚠️ La barra va por lo que llegó de verdad: el código, los datos y las fotos de la primera pantalla. */
(function () {
  var W = window, h = document.documentElement, el = document.getElementById('lg-carga');
  var entro = function () { if (W.__lgEntro) return; W.__lgEntro = true; if (W.__lgApp) W.__lgApp(); };
  if (!el) { entro(); return; }
  try {
    var lee = function (k, v) { try { return localStorage.getItem(k) || v; } catch (e) { return v; } };
    var guarda = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin guardar */ } };
    var obj = function (k) { try { return JSON.parse(lee(k, 'null')) || {}; } catch (e) { return {}; } };
    // de quién es cada fondo: la línea de encima del título
    var QUIEN = { afiches: 'La gente de la Liga', competitivo: 'El primero del Competitivo', pared: 'Los que más compiten', batalla: 'Lo mejor del Competitivo y del ELO',
      llave: 'Un rapero por servidor', disco: 'El número uno de la temporada', crews: 'Los mejores de la temporada', calle: '21 países, un rapero de cada uno' };
    // 🇬🇧 en inglés (30/12/2026): lo que dice la carga no pasa por el traductor de la página, que todavía no llegó
    var EN = h.classList.contains('lg-en');
    var CONSEJOS = EN ? ['Turn on the bell and get notified within a minute', 'Tap a name to see their profile', 'Compare two cards, number by number', 'One rank across all your cards',
      'Tap a bracket and go round by round', 'Congratulate a win: they get notified', 'A crew adds up what everyone scores', 'Every event shows in your time', 'Try on everything in the Store for free',
      'Verify yourself and get your first card', 'You have 24 hours to undo a purchase', 'You start with 5,000 Store Points'] : ['Prende la campana: te avisa al minuto', 'Toca un nombre y mira su perfil', 'Compara dos tarjetas, número a número', 'Un solo rango en todas tus tarjetas',
      'Toca una llave y mírala por rondas', 'Felicita un logro: le llega el aviso', 'Una crew suma lo de toda su gente', 'Cada evento sale en tu hora', /Android/.test(navigator.userAgent) ? 'Instálala como app: el sonido entra solo' : 'Instala la página como app',
      'Pruébate todo gratis en la Tienda', 'Verifícate y sale tu primera tarjeta', 'Tienes 24 horas para deshacer', 'Empiezas con 5.000 Puntos de Tienda'];
    if (EN) QUIEN = { afiches: 'The people of the League', competitivo: 'Number one in Competitive', pared: 'The ones who compete the most', batalla: 'The best of Competitive and ELO',
      llave: 'One rapper per server', disco: 'Number one of the season', crews: 'The best of the season', calle: '21 countries, one rapper from each' };
    h.classList.add('lg-carga-js');
    el.innerHTML = '<i class="lg-capa v"></i><i class="lg-capa m"></i><i class="lg-capa n"><b class="lg-foto"><b class="lg-img"></b><b class="lg-velo"></b><svg class="lg-grano"><filter id="lg-gr"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#lg-gr)"/></svg></b></i><i class="lg-flash"></i><div class="lg-c t-corta"><span class="lg-marca"><img src="/ul-blanco.png" alt="" width="160" height="130"><b class="lg-liga">Liga Global<br>de freestyle</b></span><div class="lg-pie"><div class="lg-fila"><span class="lg-sello">Temporada 2 en febrero</span></div><div class="lg-tt"><span class="lg-t"><span class="lg-t1">Pretemporada</span> <span class="lg-t2"><b>2</b></span></span><div class="lg-mv am" data-m=".035"><div class="lg-qu" data-m=".035"><span class="lg-t"><span class="lg-t1">Pretemporada</span> <span class="lg-t2"><b>2</b></span></span></div></div><div class="lg-mv"><div class="lg-qu"><span class="lg-t"><span class="lg-t1">Pretemporada</span> <span class="lg-t2"><b>2</b></span></span></div></div></div><div class="lg-ult"><span class="lg-papel lg-con"></span><b class="lg-pct"><span class="lg-cifras">0%</span></b></div></div></div>';
    var Q = function (s) { return el.querySelector(s); }, QQ = function (s) { return [].slice.call(el.querySelectorAll(s)); };
    var az = function (L) { return L[Math.floor(Math.random() * L.length)]; };
    // ⏳ hasta que cierra la Temporada 1 el cartel es el de ella; desde ese minuto, «Pretemporada 2» (30/12/2026: la página se abrió antes)
    if (Date.now() < +'1799038800000') {
      QQ('.lg-t1').forEach(function (e) { e.textContent = EN ? 'Season' : 'Temporada'; });
      QQ('.lg-t2 b').forEach(function (e) { e.textContent = '1'; });
      Q('.lg-sello').textContent = EN ? 'Ends Sunday, January 3' : 'Termina el domingo 3 de enero';
    } else if (EN) {
      QQ('.lg-t1').forEach(function (e) { e.textContent = 'Preseason'; });
      Q('.lg-sello').textContent = 'Season 2 in February';
    }
    var t0 = Date.now(), quieto = false, primera = true;
    try { quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* no se sabe */ }
    if (obj('lg:ajustes').calma) { quieto = true; h.classList.add('calma'); }
    // ⏳ la primera vez, 4 segundos; si volvió en la última media hora, lo que tarde
    primera = t0 - (+lee('lg:carga', 0) || 0) > 18e5;
    guarda('lg:carga', String(t0));
    if (W.__lgEstreno) primera = true;
    var MIN = primera && !W.__lgPuerta ? 4000 : 0;

    var tr = W.__lgTrForzar || az(['corte', 'barrido', 'caida', 'telon', 'flash']), en = W.__lgEnForzar || az(['acerca', 'paneo', 'sube', 'golpe']);
    el.classList.add('tr-' + tr, 'en-' + en);
    if (tr !== 'corte') el.classList.add('tr-plano');
    if (quieto) el.classList.add('quieto');
    var dice = function (t) { QQ('.lg-con').forEach(function (e) { e.textContent = t; }); };
    dice(W.__lgMazo ? W.__lgMazo('lg:mazo-c', CONSEJOS) : az(CONSEJOS));
    if (tr === 'telon') { var a0 = Q('.lg-capa.n'), b0 = a0.cloneNode(true); a0.classList.add('i'); b0.classList.add('d'); a0.after(b0); }
    var G = W.__lgCg || { n: 'afiches', r2: '' };
    el.setAttribute('data-f', G.n);
    Q('.lg-pie').setAttribute('data-q', QUIEN[G.n] || '');

    // ── el sonido: la firma de ese fondo y la de salir, en TODAS las cargas (Dlx, 28/12/2026: «este sonido siempre habrá»). Se baja
    // desde el principio. Si el navegador no deja sonar sin un toque (el iPhone, nunca), se pregunta «¿Estás listo?»: el «Sí»
    // vale mientras carga, y si ya cargó, espera. Quien apagó los sonidos en Ajustes o ahorra datos entra sin pregunta.
    // ⚠️ LA PREGUNTA SALE UNA SOLA VEZ, LA PRIMERÍSIMA (Dlx, 29/12/2026: «a partir de la segunda vez no aparece más y el sonido
    // entra solo»): `lg:listo`. Desde ahí suena sola donde el navegador deja (la computadora; Android con la página instalada
    // como app) y, donde no, con el primer toque: mientras carga o en los 6 segundos de después. El iPhone pide un toque en cada
    // carga, también instalada: eso lo decide Apple y no hay forma de saltarlo
    // 🚪 Y SÓLO EN LA PORTADA (Dlx, 01/01/2027: «es simplemente la primera persona que entra en la portada»): `__lgPuerta`, de
    // web/montar.py. A quien le pasaron un perfil, una llave o una crew no se le pregunta nada: ve directo lo que vino a ver, y son
    // 74 de cada 100 que llegan sin cuenta. En la portada no hay 4 segundos de espera: lo que se espera es el toque
    var ax = null, bf = {}, ya = !!obj('lg:ajx').callado || !!(navigator.connection && navigator.connection.saveData), sono = false, listo = lee('lg:listo', '') === '1', suelto_ = null;
    var baja = function (k) {
      if (!bf[k]) bf[k] = fetch(G.r2 + '/web/carga-' + k + '.mp3').then(function (r) { return r.ok ? r.arrayBuffer() : Promise.reject(); }).then(function (b) { return ax.decodeAudioData(b); }).catch(function () { return null; });
      return bf[k];
    };
    var toca = function (k, v) {
      if (suelto_) { suelto_(k, v); return; }
      if (document.hidden || !ax || ax.state !== 'running') return;
      baja(k).then(function (b) {
        if (!b || (h.classList.contains('lg-fuera') && k !== 'sale')) return;
        var s = ax.createBufferSource(), g = ax.createGain();
        s.buffer = b; g.gain.value = v; s.connect(g); g.connect(ax.destination); s.start();
      });
    };
    // la pregunta, y lo que espera a que contesten
    var son = null, alSi = null;
    var si = function (ms) { if (son) { son.remove(); son = null; el.setAttribute('aria-hidden', 'true'); } if (alSi) { var f = alSi; alSi = null; setTimeout(f, ms); } };
    var una = function () { if (ya || h.classList.contains('lg-sale') || !ax || ax.state !== 'running') return; ya = true; sono = true; guarda('lg:listo', '1'); toca(G.n, 0.8); baja('sale'); si(900); };
    // de la segunda vez en adelante: hay navegadores que dejan sonar un archivo y no el sintetizador
    var probo = false, solo = function () {
      if (probo || document.hidden) return;
      probo = true;
      var suena = function (k, v) { try { var a = new Audio(G.r2 + '/web/carga-' + k + '.mp3'); a.volume = v; return a.play(); } catch (e) { return Promise.reject(e); } };
      suena(G.n, 0.8).then(function () { if (ya) return; ya = true; sono = true; suelto_ = function (k, v) { suena(k, v).catch(function () { /* no deja */ }); }; }, function () { /* no deja: con el primer toque */ });
    };
    var pide = function () {
      if (ya || !ax) return false;
      if (ax.state === 'running') { una(); return false; }
      if (listo || !W.__lgPuerta) { solo(); return false; }
      if (!son) {
        son = document.createElement('div'); son.className = 'lg-lis';
        son.innerHTML = EN ? '<b>Are you ready?</b><button type="button">Yes</button>' : '<b>¿Estás listo?</b><button type="button">Sí</button>';
        el.appendChild(son);
        // la carga no se lee en voz alta; la pregunta sí
        el.removeAttribute('aria-hidden'); Q('.lg-c').setAttribute('aria-hidden', 'true');
        try { son.lastChild.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
      }
      return true;
    };
    // 🍏 lo mismo que los beats de las historias (`beats.js`, tanda 4): el modo silencio calla este audio y no el de la radio, así
    // que se pide «reproducción» mientras carga; y en el teléfono cuenta SOLTAR el dedo, no apoyarlo. Quien apagó la radio
    // no lo pide: ahí manda su interruptor
    var mudoH = null, ses = function (t) { try { navigator.audioSession.type = t; } catch (e) { /* sin la API */ } };
    var fuerte = function () {
      try { if (sessionStorage.getItem('ra:on') === '0' || (JSON.parse(localStorage.getItem('lg:ajx') || 'null') || {}).pausa) return; } catch (e) { /* sin guardar */ }
      if (navigator.audioSession) { ses('playback'); return; }
      if (mudoH || !/iP(hone|ad|od)/.test(navigator.userAgent)) return;
      try { mudoH = new Audio('/beats/silencio.wav'); mudoH.loop = true; mudoH.play().catch(function () { /* no deja */ }); } catch (e) { /* sin audio */ }
    };
    var suelta = function () { ses('auto'); if (mudoH) mudoH.pause(); };
    var dedo = function (e) {
      if (!ax || ya || (e && e.type === 'pointerdown' && e.pointerType !== 'mouse')) return;
      fuerte();
      // ya entró: el primer toque trae la firma de la salida
      if (h.classList.contains('lg-sale')) { ax.resume().then(function () { if (!ya) { ya = true; sono = true; toca('sale', 0.5); } }, function () { /* no deja */ }); return; }
      if (ax.state === 'running') { una(); return; }
      ax.resume().then(una, function () { /* no deja */ });
      // tocó y el teléfono no lo deja sonar: entra igual
      if (son && (!e || e.type !== 'pointerdown')) setTimeout(function () { if (!ya) { ya = true; guarda('lg:listo', '1'); si(0); } }, 1200);
    };
    var OIDOS = ['pointerdown', 'keydown', 'touchend', 'pointerup', 'click'];
    if (!ya) {
      try { ax = new (W.AudioContext || W.webkitAudioContext)(); baja(G.n); } catch (e) { ax = null; ya = true; if (W.__lgPuerta) guarda('lg:listo', '1'); }
      OIDOS.forEach(function (e) { addEventListener(e, dedo, { passive: true, capture: true }); });
      if (ax) { ax.onstatechange = una; setTimeout(pide, 500); }
    }

    // ── entra: la letra lista, y la foto decodificada antes de mostrarla ──
    var vaYa = false, letra = false;
    var va = function () { if (vaYa) return; vaYa = true; el.classList.add('va'); una(); setTimeout(entro, 250); };
    try { document.fonts.load('900 1em Archivo').then(function () { letra = true; va(); }, va); } catch (e) { va(); }
    setTimeout(va, 700);
    if (G.src) {
      var im = new Image();
      var mostrar = function () { QQ('.lg-img').forEach(function (x) { x.style.backgroundImage = 'url("' + G.src + '")'; }); requestAnimationFrame(function () { el.classList.add('con-foto'); }); };
      im.src = G.src;
      if (im.decode) im.decode().then(mostrar, function () { /* sin foto: el título y la barra */ }); else im.onload = mostrar;
    }

    // ── la barra: el título que se va prendiendo, y el número. Los mueve el compositor, así no se traban con la app armándose ──
    var cifras = Q('.lg-cifras'), tira = [];
    for (var q0 = 0; q0 <= 100; q0++) tira.push(q0 + '%');
    cifras.innerHTML = tira.join('<br>');
    var fila = function (n) { return { transform: 'translateY(-' + (n * 1.15).toFixed(2) + 'em)', easing: 'steps(1,end)' }; };
    var hasta = function (e, v) { return Math.min(1, v * (1 + (+e.getAttribute('data-m') || 0))); };
    var BA = QQ('.lg-mv').map(function (e) { return [e, function (v) { return 'translateX(' + ((hasta(e, v) - 1) * 100).toFixed(2) + '%)'; }]; })
      .concat(QQ('.lg-qu').map(function (e) { return [e, function (v) { return 'translateX(' + ((1 - hasta(e, v)) * 100).toFixed(2) + '%)'; }]; }));
    var K2 = 2.5, E2 = 1 - Math.exp(-K2), LARGO = 14000, an = [], fin = false;
    var S = { t: performance.now(), a: 0, b: 0, c: 0, d: 1 };
    var curva = function (s, m) { return m < s.d ? s.a + (s.b - s.a) * (1 - Math.pow(1 - m / s.d, 3)) : s.b + (s.c - s.b) * (1 - Math.exp(-K2 * Math.min(m - s.d, LARGO) / LARGO)) / E2; };
    var donde = function () { return curva(S, performance.now() - S.t); };
    // hasta `b` ya; y de ahí, cada vez más despacio, se acerca a `c` mientras espera lo que sigue
    var pon = function (b, c) {
      var a = donde(), i, m, u = -1, n, P = [], q = [];
      b = Math.max(a, b);
      S = { t: performance.now(), a: a, b: b, c: Math.max(b, c), d: Math.max(260, 900 * (b - a) + 260) };
      var N = S.d + LARGO;
      for (i = 0; i <= 14; i++) P.push(S.d * i / 14);
      for (i = 1; i <= 16; i++) P.push(S.d + LARGO * i / 16);
      for (i = 0; i <= 400; i++) {
        m = i < 120 ? S.d * i / 120 : S.d + LARGO * (i - 120) / 280;
        n = Math.min(99, Math.floor(curva(S, m) * 100));
        if (n !== u) { q.push(Object.assign(fila(n), { offset: Math.min(1, m / N) })); u = n; }
      }
      q[0].offset = 0; q.push(Object.assign(fila(u), { offset: 1 }));
      an.forEach(function (x) { x.cancel(); });
      an = BA.map(function (x) { return x[0].animate(P.map(function (k) { return { offset: Math.min(1, k / N), transform: x[1](curva(S, k)) }; }), { duration: N, fill: 'forwards' }); });
      an.push(cifras.animate(q, { duration: N, fill: 'forwards' }));
    };
    // cuánto va: [ya, hasta dónde puede acercarse, qué falta, ¿está la primera pantalla?]
    var datosDe = 0;
    var mide = function () {
      var l = letra ? 0.06 : 0, r = document.getElementById('inicio-nuevo'), x = r && r.shadowRoot;
      if (!x) return [0.03 + l, 0.13, 'Falta que llegue la página'];
      if (!h.classList.contains('lg-listo')) return [0.16 + l, 0.36, 'Faltan los datos'];
      if (!datosDe) datosDe = Date.now();
      var p = x.querySelector('main') || x, alto = innerHeight, ancho = innerWidth;
      if ((p.textContent || '').length < 120 && Date.now() - datosDe < 9000) return [0.3 + l, 0.5, 'Falta que llegue la página'];
      // ⚠️ también de costado: los círculos de historias que siguen a la derecha no bajan hasta que alguien desliza. Contándolos,
      // esto esperaba SIEMPRE los 5 segundos del tope: medido el 30/12/2026, 11,5 s en un celular normal con los datos a los 3
      var L = [].filter.call(x.querySelectorAll('img'), function (i) { if (!i.getAttribute('src')) return false; var c = i.getBoundingClientRect(); return c.width > 0 && c.top < alto && c.bottom > 0 && c.left < ancho && c.right > 0; });
      var n = L.filter(function (i) { return i.complete; }).length, k = L.length - n;
      return [0.38 + l + 0.52 * (L.length ? n / L.length : 1), k ? 0.4 + l + 0.52 * Math.min(1, (n + 2) / L.length) : 0.97,
        k ? (k === 1 ? 'Falta 1 foto' : 'Faltan ' + k + ' fotos') : 'Falta muy poco', !k || Date.now() - datosDe > 3500];
    };
    function precargar() { if (W.__lgPrecargar) W.__lgPrecargar(); }
    // un momento sin trabas (cuatro cuadros seguidos), como mucho 0,45 s: si el corte arranca con la app armándose, sale a saltos
    function suelto(f) {
      var hecho = false, prev = 0, van = 0, ir = function () { if (!hecho) { hecho = true; f(); } };
      setTimeout(ir, 450);
      requestAnimationFrame(function paso(ts) { if (hecho) return; van = prev && ts - prev < 50 ? van + 1 : 0; prev = ts; if (van >= 4) ir(); else requestAnimationFrame(paso); });
    }
    function acaba() {
      if (fin) return;
      fin = true;
      el.onclick = null; el.classList.remove('lg-toca');
      var du = Math.max(quieto ? 150 : 280, MIN - (Date.now() - t0)), y = donde(), d0 = Math.min(99, Math.floor(y * 100)), k = [], lleno = false;
      an.forEach(function (x) { x.cancel(); });
      for (var q = d0; q <= 100; q++) k.push(Object.assign(fila(q), { offset: (q - d0) / (100 - d0) }));
      BA.forEach(function (x) { x[0].animate([{ transform: x[1](y) }, { transform: x[1](1) }], { duration: du, fill: 'forwards' }); });
      var alFin = function () {
        if (lleno) return;
        lleno = true;
        el.classList.add('lleno'); dice((EN ? 'Ready' : 'Listo'));
        var sale = function () {
          h.classList.add('lg-sale');
          if (sono) toca('sale', 0.7);
          setTimeout(function () {
            h.classList.add('lg-fuera');
            el.innerHTML = '';
            setTimeout(function () {
              OIDOS.forEach(function (e) { removeEventListener(e, dedo, { capture: true }); });
              if (ax) setTimeout(function () { ax.close(); suelta(); }, 4000);
            }, ya ? 0 : 6000);
            precargar();
          }, quieto ? 300 : 1700);
        };
        if (pide()) alSi = sale; else setTimeout(sale, quieto ? 60 : 120);
      };
      cifras.animate(k, { duration: du, fill: 'forwards' }).finished.then(alFin, alFin);
      setTimeout(alFin, du + 900);
    }
    var ult = -1;
    (function mira() {
      if (fin || h.classList.contains('sin-pagina')) return;
      var x = mide(), m = Date.now() - t0;
      if (x[0] > ult + 0.004) { ult = x[0]; pon(x[0], x[1]); }
      if (x[3] && m > MIN - 400) { suelto(acaba); return; }
      // con la página lista y fotos en camino se puede entrar; si ni llegó, se prueba otra vez
      var puede = m > 15000 && x[0] >= 0.38, no = m > 30000 && x[0] < 0.38;
      if (m > 8000) dice(no ? 'No cargó. Toca para probar otra vez' : puede ? x[2] + '. Toca para entrar ya' : 'Tu internet va lento. ' + x[2]);
      el.classList.toggle('lg-toca', puede || no);
      el.onclick = no ? function () { location.reload(); } : puede ? acaba : null;
      // se mira justo después de un cuadro ya pintado: preguntar en el medio obligaba a acomodar la página otra vez
      setTimeout(function () { var y = false, z = function () { if (!y) { y = true; setTimeout(mira, 0); } }; requestAnimationFrame(z); setTimeout(z, 400); }, 120);
    })();
  } catch (e) { h.classList.add('lg-fuera'); entro(); }
})();
