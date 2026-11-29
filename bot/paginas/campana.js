/* ════════════════════════════════════════════════════════════════════
   LA CAMPANA — los avisos de eventos, del lado de la página.

   La vista `#/avisos` y el botón de Inicio. Lo que pasa acá es pedir el
   permiso, anotar este dispositivo en el Worker y dejar elegir de qué
   servidores avisar. Lo que manda las notificaciones es el vigía de
   `bot/avisos.js`, que revisa los canales de eventos cada minuto.

   🔴 UN ARCHIVO APARTE DE `app.js`, Y NO POR PROLIJIDAD. Esto usa
   `async/await` y APIs que un navegador viejo no tiene; si fallara adentro
   de `app.js` se llevaría puesto el ranking entero. Acá, si algo no
   anda, lo único que se apaga es la campana.

   ⚠️ EL PERMISO SE PIDE CON UN CLIC, NUNCA SOLO. Un navegador que ve un
   pedido de notificaciones al cargar la página lo castiga —Chrome lo
   silencia para siempre— y con razón: nadie sabe todavía qué le van a
   mandar. Acá primero se explica y después se pregunta.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  var SOPORTA = 'serviceWorker' in navigator && 'PushManager' in window &&
    'Notification' in window;
  // ⚠️ EN iPHONE LOS AVISOS SOLO ANDAN CON LA PÁGINA INSTALADA: Safari
  // expone PushManager únicamente dentro de la app de pantalla de inicio.
  // Sin esta rama, un iPhone vería «tu navegador no puede» — cierto, pero
  // sin decir que hay una salida.
  var IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var INSTALADA = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    navigator.standalone === true;

  var REG = null;    // el service worker
  var SUB = null;    // la suscripción de ESTE dispositivo
  var EST = null;    // /api/avisos/estado
  var SVS = leer('campana:svs', []);   // [] = todos los servidores
  var MSG = '';
  // 🔑 `#/avisos/FFA,SR` O `#/avisos/todos`: EL LINK DE `/notify`. Dlx,
  // 25/09/2026: «que te dé la opción para activar las notificaciones desde
  // Discord… y seleccionar los servidores o para todos». Se elige en Discord
  // y acá se activa con un toque; si este dispositivo ya estaba activado, la
  // elección REEMPLAZA a la de antes, porque es exactamente lo que se eligió.
  // `null` = no vino del link; `[]` = todos.
  var PEDIDO = pedidoDelLink();
  function pedidoDelLink() {
    var m = /^#\/avisos\/([A-Za-z0-9,]+)$/.exec(window.rutaLG ? '#/' + window.rutaLG().split('?')[0] : location.hash || '');
    if (!m) return null;
    return m[1].toLowerCase() === 'todos' ? [] : m[1].toUpperCase().split(',').filter(Boolean);
  }
  function nombreSv(sv) {
    var s = servidores().filter(function (x) { return x.sv === sv; })[0];
    return s ? s.n : sv;
  }
  // ⚠️ SÓLO SERVIDORES QUE EL VIGÍA ESCUCHA. `null` si todavía no se sabe
  // cuáles son (el estado no llegó) o si del link no queda ninguno.
  function pedidoValido() {
    if (!PEDIDO) return null;
    var ok = servidores().map(function (s) { return s.sv; });
    if (!ok.length) return null;
    if (!PEDIDO.length) return [];
    var v = PEDIDO.filter(function (sv) { return ok.indexOf(sv) >= 0; });
    return !v.length ? null : v.length >= ok.length ? [] : v;
  }
  function textoPedido(v) {
    return !v.length ? 'todos los servidores' : v.map(nombreSv).join(', ');
  }
  // ⚠️ «Pruebas» se conserva: y «todos» con pruebas va como la lista entera
  // (ver `elegir()`), porque la lista vacía no trae las pruebas.
  function conPrueba(v) {
    if (SVS.indexOf(PRUEBA) < 0) return v;
    return (v.length ? v : servidores().map(function (s) { return s.sv; })).concat([PRUEBA]);
  }
  function aplicarPedido() {
    var v = pedidoValido();
    if (!v || !SUB) return;
    PEDIDO = null;
    // ⚠️ SE APLICA UNA VEZ: con el `#/avisos/FFA` en la dirección, recargar o
    // volver atrás lo reenviaba y pisaba lo que la persona cambió después
    try { history.replaceState(null, '', window.urlLG ? window.urlLG('avisos') : '#/avisos'); } catch (e) { /* igual */ }
    SVS = conPrueba(v);
    guardar('campana:svs', SVS);
    MSG = 'Guardando…';
    pinta();
    alta(true).then(function () { MSG = '✅ Listo: te llegan los avisos de ' + textoPedido(v) + '.'; pinta(); })
      .catch(function (e) { MSG = '⚠️ No pude guardar: ' + textoError(e); pinta(); });
  }
  function leer(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; }
    catch (e) { return def; }
  }
  function guardar(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* modo privado */ }
  }

  function bytes(b64) {
    var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function igual(a, b) {
    if (!a || !b || a.byteLength !== b.byteLength) return false;
    var x = new Uint8Array(a), y = new Uint8Array(b);
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }

  function hace(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    var s = Math.round((Date.now() - t) / 1000);
    if (s < 90) return 'hace ' + Math.max(s, 1) + ' s';
    var m = Math.round(s / 60);
    if (m < 60) return 'hace ' + m + ' min';
    var h = Math.round(m / 60);
    return h < 24 ? 'hace ' + h + ' h' : 'hace ' + Math.round(h / 24) + ' días';
  }

  async function pedir(ruta, cuerpo) {
    var r = await fetch('/api/avisos/' + ruta, cuerpo ? {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(cuerpo),
    } : { headers: { accept: 'application/json' } });
    var d = {};
    try { d = await r.json(); } catch (e) { d = {}; }
    if (!r.ok) {
      var err = new Error(d.error || ('el servidor contestó ' + r.status));
      err.estado = r.status;
      throw err;
    }
    return d;
  }

  // 🌐 LOS ERRORES, EN ESPAÑOL (18/11/2026): se mostraba el `err.message` del navegador tal cual, y sin red se leía
  // «⚠️ Failed to fetch» (o «No pude guardar: Failed to fetch») sin ninguna pista. Pasan igual los que ya vienen en
  // español: los de `pedir()` (traen `estado`) y los de acá (`propio`, ver `errorPropio()`)
  function errorPropio(t) { var e = new Error(t); e.propio = true; return e; }
  function textoError(err) {
    var m = String((err && err.message) || '');
    if (err && (err.estado || err.propio)) return m || 'no se pudo';
    if (/Failed to fetch|NetworkError|Load failed|network connection/i.test(m)) return 'no hay conexión, prueba de nuevo.';
    return 'no se pudo, prueba de nuevo.';
  }

  async function clave() { return (await pedir('clave')).clave; }

  // ── anotarse ────────────────────────────────────────────────────────
  async function alta(conServidores, anterior) {
    var cuerpo = { sub: SUB.toJSON() };
    // 🔑 `anterior`: la suscripción de antes, para que el objeto conserve la fila
    // —sus servidores y de quién es— en vez de crear una nueva sin vínculo
    if (anterior) cuerpo.anterior = anterior;
    // ⚠️ SIN `svs`, EL WORKER CONSERVA LOS QUE YA TENIA. La re-alta diaria
    // no los manda: si este navegador perdió su localStorage, mandar `[]`
    // borraría lo que la persona eligió.
    if (conServidores) cuerpo.svs = SVS;
    // ⏱️ LA RESPUESTA SÓLO SE APLICA SI NADIE ELIGIÓ OTRA COSA MIENTRAS VIAJABA (18/11/2026): traía la lista vieja, la
    // ponía encima del toque recién hecho y el alta de ese toque salía con la vieja («✅ Guardado.» y el cambio perdido).
    // Alcanza con la referencia: `elegir()`, `aplicarPedido()` y `activar()` siempre ponen un arreglo nuevo
    var enviado = SVS;
    var d = await pedir('alta', cuerpo);
    if (Array.isArray(d.svs) && SVS === enviado) { SVS = d.svs; guardar('campana:svs', SVS); }
    guardar('campana:alta', Date.now());
  }

  async function activar() {
    MSG = 'Pidiendo permiso…'; pinta();
    var p = await Notification.requestPermission();
    if (p !== 'granted') { MSG = ''; pinta(); return; }
    MSG = 'Anotando este dispositivo…'; pinta();
    var k = await clave();
    REG = REG || await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    // 🧭 SI EL NAVEGADOR NO DEJA ANOTARSE, SE DICE QUÉ HACER (18/11/2026): Brave trae apagada de fábrica la mensajería
    // push de Google y `subscribe()` rechaza con «Registration failed - push service error», que se mostraba tal cual,
    // en inglés y sin salida. El original queda en la consola
    try {
      SUB = await REG.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(k) });
    } catch (e) {
      try { console.warn('[campana]', e); } catch (e2) { /* sin consola */ }
      throw errorPropio('Este navegador no dejó anotar el dispositivo. En Brave: Configuración → Privacidad y seguridad → ' +
        'activa «Usar los servicios de Google para la mensajería push» y recarga; si no, prueba con Chrome, Edge o Firefox.');
    }
    // quien llega desde `/notify` se anota a lo que eligió en Discord
    var v = pedidoValido();
    if (v) {
      SVS = conPrueba(v); guardar('campana:svs', SVS); PEDIDO = null;
      // ⚠️ Y SE APLICA UNA VEZ, COMO EN `aplicarPedido()` (18/11/2026): este camino dejaba `avisos/FFA` en la dirección,
      // y recargar o volver atrás lo reenviaba y pisaba lo elegido después. Sólo si sigue ahí: durante el permiso la
      // persona pudo irse a otra página
      var r = window.rutaLG ? window.rutaLG() : (location.hash || '').replace(/^#\/?/, '');
      if (/^avisos\//.test(String(r || ''))) {
        try { history.replaceState(history.state, '', window.urlLG ? window.urlLG('avisos') : '#/avisos'); } catch (e) { /* igual */ }
      }
    }
    await alta(true);
    MSG = '';
    // 🔗 con tu cuenta adentro, el dispositivo recién anotado ya es tuyo: sin esto la campanita pedía «Vincular Discord»
    // a quien había entrado con Discord (24/11/2026, ver `vincularSola()`)
    await vincularSola();
    await probar(true);
    // 🐉 la prueba que llegó es lo que el objeto pide para el Tesoro: recién ahora se puede pedir
    await premioApp(true);
  }

  // 🔑 EL SERVICE WORKER AVISA CUANDO UN PUSH LLEGA (ver sw.js). Con eso
  // la prueba puede decir DÓNDE se cortó, que era la pregunta de Dlx con
  // Opera GX: en su Samsung llegó y en la compu no, y desde la página
  // «no llegó al navegador» y «llegó y Windows la tapó» se veían igual.
  var LLEGO = [0];
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (e) {
      // ⚠️ SÓLO LA DE PRUEBA: el service worker avisa también los de eventos
      // y los personales, y cualquiera de ésos decía «Llegó» sin que ésta llegara
      if (e.data && e.data.avisos === 'llego' && e.data.tipo === 'prueba') LLEGO[0] = Date.now();
    });
  }
  function esperarLlegada(desde, ms) {
    return new Promise(function (listo) {
      var t0 = Date.now();
      (function mirar() {
        if (LLEGO[0] >= desde) return listo(true);
        if (Date.now() - t0 > ms) return listo(false);
        setTimeout(mirar, 250);
      })();
    });
  }

  async function probar(recien) {
    MSG = 'Mandando uno de prueba…'; pinta();
    var desde = Date.now();
    try {
      var d = await pedir('probar', { endpoint: SUB.endpoint });
      if (!d.ok) {
        MSG = '⚠️ El servicio de avisos contestó ' + d.estado + '. Prueba desactivar y activar de nuevo.';
        pinta();
        return;
      }
      MSG = recien ? 'Te mandé uno de prueba. Esperando que llegue…' : 'Enviado. Esperando que llegue…';
      pinta();
      var llego = await esperarLlegada(desde, 20000);
      // ⚠️ DOS FALLOS DISTINTOS, DOS CONSEJOS DISTINTOS. Si llegó al
      // navegador y no se vio, lo tapa el sistema; si no llegó, el
      // servicio de push de ese navegador no entrega, y ahí no hay
      // ajuste que lo arregle desde acá.
      MSG = llego
        ? '✅ Llegó a este dispositivo. Si no viste la notificación, la está tapando el ' +
          'sistema: en Windows, Configuración → Sistema → Notificaciones → activa tu ' +
          'navegador y apaga «No molestar».'
        : '⚠️ Tu navegador aceptó la suscripción pero el aviso no le llegó. Pasa con ' +
          'algunos navegadores de compu (Opera GX, por ejemplo): en esta compu prueba con ' +
          'Chrome, Edge o Firefox. En el teléfono, Chrome anda.';
    } catch (e) {
      MSG = e.estado === 429 ? 'Espera unos segundos entre pruebas.' : '⚠️ ' + textoError(e);
    }
    pinta();
  }

  // la ✕ del botón del Inicio: no se muestra más en este navegador
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#ctaCerrar')) return;
    guardar('campana:cerrada', 1);
    var c = $('#campanaCta');
    if (c) c.hidden = true;
  });

  async function desactivar() {
    MSG = 'Desactivando…'; pinta();
    var ep = SUB && SUB.endpoint;
    try { if (SUB) await SUB.unsubscribe(); } catch (e) { /* ya no estaba */ }
    SUB = null;
    if (ep) { try { await pedir('baja', { endpoint: ep }); } catch (e) { /* se cae sola */ } }
    guardar('campana:yo', null);
    // 🔕 y la marca de «activada» (18/11/2026): sólo la ponía `pinta()` y nada la bajaba, así que después de Desactivar
    // la lista del perfil completo y los primeros pasos seguían dándola por prendida
    guardar('campana:activada', 0);
    MSG = 'Listo: este dispositivo ya no recibe avisos.';
    pinta();
  }

  // 🔑 VINCULAR: se entra con Discord (sin pedir nada nuevo: `prompt=none`)
  // y a la vuelta `vincularAvisos()` de app.js anota el dispositivo.
  // 🔑 Y SI YA ENTRASTE CON DISCORD, CON TU SESIÓN, SIN IR A DISCORD (12/11/2026, Dlx: «arriba salía mi cuenta de
  // Discord… pero en la campanita me pedía vincular mi cuenta cuando ya estaba vinculada»). Lo vinculado se guardaba
  // sólo en este navegador (`campana:yo`) y únicamente a la vuelta de Discord: quien entró con su cuenta y activó la
  // campana por otro camino quedaba «sin vincular». La sesión (`lg_ses`) ya dice quién eres: el Worker la acepta
  // igual que el permiso de Discord (`quienPide()`)
  // (`token`: el permiso recién traído de Discord, para cuando la sesión todavía no está o venció; ver `vincularSola()`)
  async function vincularConSesion(token) {
    if (!SUB || !window.DC || !window.DC.id) return false;
    try {
      var cuerpo = { endpoint: SUB.endpoint };
      if (token) cuerpo.token = token;
      var r = await fetch('/api/avisos/vincular', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
      if (!r.ok) return false;
      guardar('campana:yo', { id: window.DC.id, n: window.DC.rapero || window.DC.n || '' });
      return true;
    } catch (e) { return false; }
  }
  // 🔗 SE VINCULA SOLA CADA VEZ QUE PUEDE (24/11/2026, Dlx: «en mi celular me aparece todo que estoy vinculado en
  // Discord, pero en una parte me aparece vincular con Discord… asegúrate que si uno vincula con Discord, que no le pida
  // vincularse de nuevo»). Sólo lo intentaba `arrancar()`, una vez por carga: quien entraba con Discord con la campana
  // ya activa, o la activaba después de entrar, seguía viendo «Vincular Discord» en la campanita hasta recargar (y si en
  // esa carga la sesión no contestaba, hasta la siguiente). Ahora también al volver de Discord (con el permiso que trajo,
  // que no depende de la sesión: `cuenta.js`), al activar y al volver a la pestaña. Y cuenta como vinculado sólo si es
  // TU cuenta: con otra persona entrada en este dispositivo, se vincula a la de ahora.
  // ⚠️ Nunca a quien tocó «Desvincular» (`{ no: 1 }`, lo eligió) y nunca manda a Discord: eso es sólo del botón
  var VINC_INTENTO = 0;
  function faltaVincular() {
    var yo = leer('campana:yo', null);
    if (yo && yo.no) return false;
    if (!SUB || !window.DC || !window.DC.id) return false;
    return !(yo && yo.id && String(yo.id) === String(window.DC.id));
  }
  var VINC_VA = null;
  async function vincularSola(token) {
    // uno a la vez: al volver de Discord llegan dos seguidos (el de `quienSoy()` y el del permiso)
    if (VINC_VA) { try { await VINC_VA; } catch (e) { /* igual */ } }
    if (!faltaVincular()) return false;
    // sin permiso nuevo, una vez por minuto como mucho: volver a la pestaña no puede ser un pedido cada vez
    if (!token && Date.now() - VINC_INTENTO < 60000) return false;
    VINC_INTENTO = Date.now();
    VINC_VA = vincularConSesion(token);
    var ok = false;
    try { ok = await VINC_VA; } finally { VINC_VA = null; }
    if (ok) { pinta(); premioApp(true); }
    return ok;
  }
  // 🐉 EL TESORO DEL DRAGÓN POR LA APP Y LA CAMPANA (Dlx, 20/11/2026: «ganarán algo grande, un cofre legendario», y a
  // las opciones, «Tesoro del Dragón por las dos»): uno por cuenta, cuando este dispositivo tiene LAS DOS, la página
  // instalada y la campana prendida y vinculada a tu cuenta. Lo comprueba el objeto (`appTesoro()` en bot/avisos.js);
  // que está instalada sólo lo puede decir la página: abierta como app (`display-mode`) o instalada desde este navegador
  // (`appinstalled`: en Chrome, la app y el navegador comparten este almacenamiento y esta campana)
  window.addEventListener('appinstalled', function () { guardar('campana:instalo', Date.now()); premioApp(true); });
  function comoInstalada() {
    if (INSTALADA) return 'app';
    return leer('campana:instalo', 0) ? 'instalo' : '';
  }
  var TESORO_INTENTO = 0;
  var TESORO_VA = null;
  async function premioApp(ahora) {
    var como = comoInstalada();
    if (!como || !SUB || !window.DC || !window.DC.id) return false;
    var hecho = leer('campana:tesoro', null);
    if (hecho && String(hecho) === String(window.DC.id)) return false;
    // sin algo nuevo (activar, vincular, instalar), una vez cada 10 minutos como mucho: volver a la pestaña no es un pedido
    if (TESORO_VA || (!ahora && Date.now() - TESORO_INTENTO < 10 * 60000)) return false;
    // y a quien le falta verificarse, cada 6 horas: eso no cambia de un minuto al otro, y al objeto le cuesta una lectura
    if (!ahora && Date.now() - Number(leer('campana:tesoro-espera', 0)) < 6 * 3600000) return false;
    TESORO_INTENTO = Date.now();
    TESORO_VA = (async function () {
      var r = await fetch('/api/avisos/app-tesoro', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: SUB.endpoint, como: como }) });
      var d = {};
      try { d = await r.json(); } catch (e) { d = {}; }
      if (d.error === 'verificate') guardar('campana:tesoro-espera', Date.now());
      if (!r.ok || !d.ok) return false;
      guardar('campana:tesoro', String(window.DC.id));
      if (d.dio) {
        MSG = '🐉 ¡Ganaste un Tesoro del Dragón por tener la app y la campana! Ábrelo en tus Dragón Drops, en la Tienda.';
        pinta();
        try { window.dispatchEvent(new Event('lg:tesoro-app')); } catch (e) { /* navegador viejo */ }
      }
      return true;
    })();
    try { return await TESORO_VA; } catch (e) { return false; } finally { TESORO_VA = null; }
  }

  async function vincular() {
    if (await vincularConSesion()) { window.dispatchEvent(new Event('lg:vinculado')); return; }
    if (typeof window.urlLogin !== 'function') throw errorPropio('recarga la página');
    location.href = window.urlLogin('v');
  }
  async function desvincular() {
    if (SUB) await pedir('desvincular', { endpoint: SUB.endpoint });
    // 🔓 LA BAJA SE RECUERDA (18/11/2026): con `null`, la próxima carga veía `campana:yo` vacío y la sesión abierta, y
    // `arrancar()` lo volvía a vincular solo. `{ no: 1 }` no tiene `id` (la página muestra «Vincular»); lo pisan volver
    // a vincular, Desactivar y Salir (cuenta.js), y ahí el vínculo solo vuelve a valer
    guardar('campana:yo', { no: 1 });
    MSG = 'Listo: este dispositivo ya no recibe tus avisos personales.';
    pinta();
  }
  window.addEventListener('lg:vinculado', function () {
    MSG = '✅ Listo: te llegan tus avisos (rango, tarjetas, cuando te toca pelear, cuando te felicitan y cuando alguien te sigue) y los de la gente que sigues en este dispositivo.';
    pinta();
  });
  window.addEventListener('lg:vinculado-no', function () {
    MSG = '⚠️ No pude vincularlo. Activa los avisos en este dispositivo y prueba de nuevo.';
    pinta();
  });

  // 🧪 «Pruebas»: le llega a quien lo elige cuando Dlx escribe «probando»
  // en un canal de eventos (ver `prueba()` en bot/avisos.js).
  var PRUEBA = 'ZZZ';

  var tElegir = null;
  function elegir(sv) {
    var prueba = SVS.indexOf(PRUEBA) >= 0;
    var reales = SVS.filter(function (x) { return x !== PRUEBA; });
    var todos = servidores().map(function (s) { return s.sv; });
    // 🧪 «TODOS» CON PRUEBAS LLEGA COMO LA LISTA ENTERA (18/11/2026), y la página nueva apaga uno con «todos» prendido
    // eligiendo los demás, contando con que los SUMA: acá cada uno ya estaba, así que lo sacaba y quedaba prendido justo
    // el que se quiso apagar. La lista entera se toma por «todos» antes de alternar, como la lee `estado()`
    if (todos.length && reales.length >= todos.length) reales = [];
    if (sv === PRUEBA) prueba = !prueba;
    else if (sv === '') reales = [];
    else if (reales.indexOf(sv) >= 0) reales = reales.filter(function (x) { return x !== sv; });
    else reales = reales.concat([sv]);
    // elegir todos uno por uno es lo mismo que «todos»
    if (reales.length >= todos.length) reales = [];
    // ⚠️ «TODOS» ES LA LISTA VACÍA, Y LA VACÍA NO TRAE LAS PRUEBAS (el filtro
    // de `lote()` en avisos.js): con «Pruebas» elegido, la lista va entera.
    SVS = prueba ? (reales.length ? reales : todos).concat([PRUEBA]) : reales;
    guardar('campana:svs', SVS);
    pinta();
    clearTimeout(tElegir);
    tElegir = setTimeout(function () {
      alta(true).then(function () { MSG = '✅ Guardado.'; pinta(); })
        .catch(function (e) { MSG = '⚠️ No pude guardar: ' + textoError(e); pinta(); });
    }, 500);
  }

  function servidores() {
    var vistos = {}, out = [];
    ((EST && EST.vigia && EST.vigia.canales) || []).forEach(function (c) {
      if (!vistos[c.sv]) { vistos[c.sv] = 1; out.push({ sv: c.sv, n: c.svn || c.sv }); }
    });
    return out;
  }

  // ── dibujar ─────────────────────────────────────────────────────────
  function pinta() {
    // la página nueva (Eventos del remake) dibuja su propia campana: cada cambio se le avisa, aunque la vista vieja
    // no esté (ver `window.Campana`, abajo)
    try { window.dispatchEvent(new Event('lg:campana')); } catch (e) { /* navegador viejo */ }
    var caja = $('#campana');
    var cta = $('#campanaCta');
    // ⚠️ `Notification` NO EXISTE en Safari de iPhone fuera de la pantalla
    // de inicio: nombrarlo a secas es un ReferenceError que apaga todo esto.
    var negado = typeof Notification !== 'undefined' && Notification.permission === 'denied';
    // 🔴 SE VA PARA QUIEN YA ACTIVÓ, Y SE PUEDE CERRAR. Dlx, 25/09/2026:
    // «si un usuario hizo todo el sistema para que le avise, que esto
    // desaparezca de su inicio». En iPhone la app de la pantalla de inicio
    // y Safari no comparten nada: en Safari la suscripción no se ve y el
    // botón volvía. Se recuerda que se activó, y la ✕ lo cierra.
    if (SUB) guardar('campana:activada', 1);
    if (cta) cta.hidden = !!SUB || !!leer('campana:activada', 0) ||
      !!leer('campana:cerrada', 0) || !(SOPORTA || IOS) || negado;
    if (!caja) return;
    var h = '';
    if (!SOPORTA && IOS && !INSTALADA) {
      h = '<p class="cp-tx">En iPhone y iPad los avisos llegan con la Liga en la pantalla de inicio:</p>' +
        '<ol class="cp-pasos"><li>Toca <b>Compartir</b> (el cuadrado con la flecha).</li>' +
        '<li>Elige <b>Agregar a inicio</b>.</li>' +
        '<li>Abre la Liga <b>desde ese ícono</b> y vuelve a esta pantalla.</li></ol>';
    } else if (!SOPORTA) {
      h = '<p class="cp-tx">Este navegador no puede recibir avisos. En Android andan Chrome, ' +
        'Firefox, Edge y Samsung Internet; en la compu, cualquiera de esos.</p>';
    } else if (negado) {
      h = '<p class="cp-tx">Las notificaciones de esta página están <b>bloqueadas</b>. Para ' +
        'activarlas: toca el candado al lado de la dirección → <b>Notificaciones</b> → ' +
        '<b>Permitir</b>, y recarga.</p>';
    } else if (!SUB) {
      h = (pedidoValido() ? '<p class="cp-ok">Vas a activar los avisos de <b>' +
        esc(textoPedido(pedidoValido())) + '</b>, como elegiste en Discord.</p>' : '') +
        '<p class="cp-tx">Un aviso por evento, cuando el servidor lo anuncia. Nada más: ' +
        'ni resultados, ni publicidad, ni nada que no sea un evento por empezar.</p>' +
        '<button class="cp-btn" data-cp="activar"><i aria-hidden="true">&#128276;</i>' +
        '<span>Activar avisos</span></button>';
    } else {
      var svs = servidores();
      var reales = SVS.filter(function (x) { return x !== PRUEBA; });
      var todosOn = !reales.length || reales.length >= svs.length;
      h = '<p class="cp-ok">✅ Este dispositivo recibe los avisos.</p>';
      if (svs.length > 1) {
        h += '<p class="cp-tx">¿De qué servidores?</p><div class="chips cp-chips">' +
          '<button class="chip' + (todosOn ? ' on' : '') + '" data-sv="">Todos</button>' +
          svs.map(function (s) {
            return '<button class="chip' + (!todosOn && reales.indexOf(s.sv) >= 0 ? ' on' : '') +
              '" data-sv="' + esc(s.sv) + '" title="' + esc(s.n) + '">' + esc(s.sv) + '</button>';
          }).join('') +
          '<button class="chip' + (SVS.indexOf(PRUEBA) >= 0 ? ' on' : '') + '" data-sv="' +
          PRUEBA + '" title="Te llega cuando el admin escribe «probando» en un canal de ' +
          'eventos: sirve para probar el sistema entero">🧪 Pruebas</button></div>';
      }
      h += '<div class="cp-acc"><button class="bajar" data-cp="probar"><i aria-hidden="true">' +
        '&#9654;</i><span>Mandar una de prueba</span></button>' +
        '<button class="bajar cp-no" data-cp="desactivar"><span>Desactivar</span></button></div>';
      // 🔑 LOS AVISOS DE CADA UNO (Dlx, 25/09/2026: «todas»): subiste de
      // rango, desbloqueaste una tarjeta. Sólo si este dispositivo se
      // vinculó entrando con Discord; el ID lo pone Discord, no la página.
      var yo = leer('campana:yo', null);
      // ⭐ y desde el 28/09/2026, lo de la gente que seguís (ver `seguidos()`)
      // 🎤 y desde el 01/10/2026, cuando te toca pelear en una llave en vivo (ver `turnos()` en bot/avisos.js)
      h += '<div class="cp-yo"><p class="cp-tx"><b>&#128100; Avisos míos</b>: cuando te toca pelear en una ' +
        'llave en vivo, cuando subes de rango o desbloqueas una tarjeta, y cuando alguien que sigues gana o sube.</p>' + (yo && yo.id
        ? '<p class="cp-ok">✅ Vinculado con tu Discord' + (yo.n ? ' (' + esc(yo.n) + ')' : '') +
          '.</p><button class="bajar cp-no" data-cp="desvincular"><span>Desvincular</span></button>'
        : '<button class="bajar" data-cp="vincular"><i aria-hidden="true">&#128279;</i>' +
          '<span>Vincular con mi Discord</span></button>') + '</div>';
    }
    h += '<p class="cp-msg" role="status">' + esc(MSG) + '</p>';
    caja.innerHTML = h;
    pintaVigia();
  }

  function pintaVigia() {
    var sec = $('#secVigia'), caja = $('#vigia');
    if (!sec || !caja) return;
    var v = EST && EST.vigia;
    // sin dato no hay pieza
    if (!v || !v.t || !(v.canales || []).length) { sec.hidden = true; return; }
    sec.hidden = false;
    // ⚠️ UNA FILA POR SERVIDOR, NO POR CANAL. La búsqueda por nombre
    // encontró 14 canales —DRA sola tiene nueve— y catorce filas de
    // nombres con adornos (`〢🔥〉eventos-hoy`) no se leen: lo que la
    // persona quiere saber es de qué servidores le va a llegar.
    var por = {}, orden = [];
    v.canales.forEach(function (c) {
      if (!por[c.sv]) { por[c.sv] = []; orden.push(c.sv); }
      // sólo letras «de verdad» y dígitos: afuera `〢` (es un NÚMERO chino,
      // \p{Nl}) y los superíndices de `competenciasᵀᴵᴱᴿ¹`, que son \p{Lm}
      var limpio = String(c.nombre || '')
        .replace(/[^\p{Lu}\p{Ll}\p{Lt}\p{Lo}\p{Nd}\- ]+/gu, '').trim();
      if (limpio && por[c.sv].indexOf(limpio) < 0) por[c.sv].push(limpio);
    });
    var h = '<p class="cp-tx">Cada minuto se revisan los canales de eventos de estos ' +
      'servidores. Lo que se anuncia ahí, sale.</p><div class="vg-lista">' +
      orden.map(function (sv) {
        return '<div class="vg-canal"><b>' + esc(sv) + '</b><span>' +
          esc(por[sv].join(' · ')) + '</span></div>';
      }).join('') + '</div>';
    var bien = EST.ok;
    h += '<p class="nota">' + (bien ? '● ' : '⚠️ ') + 'última revisión ' + esc(hace(v.t)) +
      (EST.suscripciones ? ' · ' + EST.suscripciones + ' dispositivo' +
        (EST.suscripciones === 1 ? '' : 's') + ' con la campana' : '') + '</p>';
    if (EST.ultimo && EST.ultimo.titulo) {
      h += '<p class="nota">último aviso: ' + esc(EST.ultimo.titulo) + ' (' + esc(EST.ultimo.sv) +
        ') ' + esc(hace(EST.ultimo.t)) + '</p>';
    }
    caja.innerHTML = h;
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-cp],[data-sv]');
    if (!b || !$('#campana') || !$('#campana').contains(b)) return;
    if (b.hasAttribute('data-sv')) { elegir(b.getAttribute('data-sv')); return; }
    var que = b.getAttribute('data-cp');
    var f = que === 'activar' ? activar : que === 'probar' ? function () { return probar(false); }
      : que === 'vincular' ? vincular : que === 'desvincular' ? desvincular : desactivar;
    b.disabled = true;
    Promise.resolve(f()).catch(function (err) {
      MSG = '⚠️ ' + (err && err.message ? err.message : 'no se pudo');
      pinta();
    });
  });

  // 🔴 «ÚLTIMA VEZ HACE 54 MIN» CON EL VIGÍA ANDANDO (Dlx, 13/10/2026: «asegurate de que esto funcione»). El estado se
  // pedía UNA vez, al abrir: con la pestaña abierta un rato —en el celular quedan abiertas horas— la hora del vigía se
  // quedaba quieta y el «hace» crecía, así que la página decía que el vigía se había caído cuando corría cada minuto.
  // Ahora se vuelve a pedir cada minuto mientras la página está a la vista, y en cuanto se vuelve a ella. El borde lo
  // guarda 30 s (`_worker.js`), así que mucha gente mirando sigue siendo pocos pedidos al Worker
  // ⚡ Y SÓLO EN EVENTOS (10/11/2026): es la única página que muestra «última vez hace…», los servidores de la campana y
  // la pausa. El resto (el Inicio, que mira si está en pausa) se queda con el de al abrir. Antes se pedía cada minuto en
  // TODAS las páginas: con una pestaña sola en su ciudad de Cloudflare, el borde (30 s) nunca le servía la copia
  var ESTADO_CADA = 60 * 1000, estadoT = null;
  function enEventos() {
    var r = window.rutaLG ? window.rutaLG() : (location.hash || '').replace(/^#\/?/, '');
    r = String(r || '').split('?')[0].split('/')[0];
    return r === 'eventos' || r === 'avisos';
  }
  function refrescarEstado() {
    if (estadoT) return;
    var ult = Date.now();
    async function una() {
      if (document.hidden || !enEventos() || Date.now() - ult < 20000) return;
      ult = Date.now();
      try { EST = await pedir('estado'); pinta(); } catch (e) { /* se queda el de antes */ }
    }
    estadoT = setInterval(una, ESTADO_CADA);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) una(); });
    // y al llegar a Eventos desde otra página, el de ahora (el del arranque puede ser de hace horas)
    window.addEventListener('lg:ruta', function () { una(); });
  }

  // ── arrancar ────────────────────────────────────────────────────────
  async function arrancar() {
    if (SOPORTA) {
      try {
        REG = await navigator.serviceWorker.register('/sw.js');
        SUB = await REG.pushManager.getSubscription();
      } catch (e) { REG = null; SUB = null; }
    }
    pinta();
    try { EST = await pedir('estado'); } catch (e) { EST = null; }
    pinta();
    refrescarEstado();
    if (!SUB) return;
    aplicarPedido();
    // 🔑 con la campana activa y tu cuenta adentro, se vincula sola (una vez: después queda en `campana:yo`; tras
    // «Desvincular» queda `{ no: 1 }` y no se vuelve a vincular sola, ver `desvincular()`)
    // (y también al entrar, al activar y al volver a la pestaña: ver `vincularSola()`)
    await vincularSola();
    premioApp();
    try {
      // 🔴 SI LA CLAVE DEL WORKER CAMBIO, LA SUSCRIPCION VIEJA NO SIRVE: se
      // rehace sola acá, sin preguntar de nuevo —el permiso ya está—. Es
      // lo que hace sobrevivir una rotación de la clave VAPID para todo el
      // que vuelva a entrar. Ver `bot/avisos_claves.py`.
      var k = await clave();
      if (SUB.options && SUB.options.applicationServerKey &&
          !igual(SUB.options.applicationServerKey, bytes(k).buffer)) {
        var viejo = SUB.endpoint;
        await SUB.unsubscribe();
        SUB = await REG.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(k) });
        await alta(false, viejo);
      } else if (Date.now() - leer('campana:alta', 0) > 24 * 3600 * 1000) {
        // ⚠️ UNA VEZ POR DIA SE VUELVE A ANOTAR: si el Worker la había
        // borrado —el servicio dijo 410—, así vuelve sin que nadie toque
        // nada, y le trae de vuelta los servidores que había elegido.
        await alta(false);
      }
      pinta();
    } catch (e) { /* la campana sigue como estaba */ }
  }

  // el link de `/notify` con la página ya abierta
  var alLink = function () {
    PEDIDO = pedidoDelLink();
    if (PEDIDO) { if (SUB) aplicarPedido(); else pinta(); }
  };
  // `lg:dir`: uno por cambio de dirección (el script del principio de index.html); sin él, el hash como antes
  if (window.rutaLG) window.addEventListener('lg:dir', alLink);
  else window.addEventListener('hashchange', alLink);

  // 🔑 LA CAMPANA PARA LA PÁGINA NUEVA (Eventos del remake, 02/10/2026): el estado y las acciones, sin el HTML. La
  // página nueva vive en un shadow root —`$()` no la ve— y dibuja la suya con esto; se entera de cada cambio por
  // `lg:campana` (lo emite `pinta()`). Lo de arriba sigue dibujando la vista vieja igual: es el respaldo.
  // ⚠️ Lo que la página nueva elige o activa pasa por ACÁ, por las mismas funciones: un solo lugar que anota el
  // dispositivo en el Worker
  function correr(f) {
    return Promise.resolve().then(f).catch(function (err) {
      // en español, ver `textoError()` (18/11/2026)
      MSG = '⚠️ ' + textoError(err);
      pinta();
    });
  }
  window.Campana = {
    estado: function () {
      var negado = typeof Notification !== 'undefined' && Notification.permission === 'denied';
      var svs = servidores();
      var reales = SVS.filter(function (x) { return x !== PRUEBA; });
      var v = SUB ? null : pedidoValido();
      return {
        soporta: SOPORTA, ios: IOS, instalada: INSTALADA, negado: negado, activa: !!SUB,
        svs: svs, todos: !reales.length || reales.length >= svs.length, elegidos: reales,
        prueba: SVS.indexOf(PRUEBA) >= 0, pruebaSv: PRUEBA,
        pedido: v ? textoPedido(v) : '', yo: leer('campana:yo', null), msg: MSG,
        vigia: EST && EST.vigia && EST.vigia.t ? { t: EST.vigia.t, ok: !!EST.ok, dispositivos: EST.suscripciones || 0 } : null,
        ultimo: EST && EST.ultimo && EST.ultimo.titulo ? { titulo: EST.ultimo.titulo, sv: EST.ultimo.sv, t: EST.ultimo.t } : null,
        // 🔔 en pausa desde el Dashboard de Dlx (04/10/2026)
        pausada: !!(EST && EST.pausada),
        // 🐉 si esta cuenta ya cobró el Tesoro de la app y la campana (ver `premioApp()`)
        tesoro: !!(window.DC && window.DC.id && String(leer('campana:tesoro', '')) === String(window.DC.id)),
      };
    },
    activar: function () { return correr(activar); },
    probar: function () { return correr(function () { return probar(false); }); },
    desactivar: function () { return correr(desactivar); },
    vincular: function () { return correr(vincular); },
    desvincular: function () { return correr(desvincular); },
    // 🔗 la llama `cuenta.js` al volver de Discord, con el permiso; callada: si no sale, queda el botón de siempre
    vincularSola: function (token) { return vincularSola(token).catch(function () { return false; }); },
    elegir: function (sv) { elegir(sv); },
  };
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) vincularSola().catch(function () { /* queda el botón */ });
    if (!document.hidden) premioApp();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();
})();
