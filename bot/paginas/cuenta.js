/* ═════════════════════════════════════════════════════════════════════
   LA CUENTA: entrar con Discord (`urlLogin`, `volverDeDiscord`, la sesión
   de `conCuenta`), verificarte, tu foto, tus redes, «tu servidor», salir y
   olvidar todo. Salió de app.js el 13/10/2026 (la tanda 2 de sacarlo),
   cortado tal cual. ⚠️ Llama a `pintaPopCuenta`, `pintaCuenta`,
   `pintaEncuestas`…: desde la tanda 4 (27/10/2026, app.js se fue) son
   funciones vacías de nucleo.js que React envuelve para enterarse de cada
   cambio (`envolver()` de App.jsx). No se borran: sin ellas, la página
   queda sorda sin fallar.
   ═════════════════════════════════════════════════════════════════════ */
'use strict';

var RED_NOMBRE = { instagram: 'Instagram', youtube: 'YouTube', x: 'X', tiktok: 'TikTok',
  twitch: 'Twitch', kick: 'Kick', spotify: 'Spotify', reddit: 'Reddit', bluesky: 'Bluesky' };

/* 🔑 LO QUE PIDE SABER QUIÉN SOS —votar, poner un precio, la billetera—: con
   la SESIÓN (la cookie que deja entrar con Discord, 30 días) o con el permiso
   recién traído, y a Discord UNA sola vez.
   🔴 Dlx, 28/09/2026: «cada vez que presiono para votar me redirige a DISCORD
   para autorizar mi cuenta… lo hice miles de veces». Un 401 borraba el
   permiso y volvía a votar, que volvía a mandar a Discord: si Discord no
   contestaba bien, era un ciclo. Ahora: si recién se volvió de Discord y el
   servidor sigue sin saber quién sos, se dice y no se manda a ningún lado; y
   si Discord no contesta (503), también. */
var DC_VUELTA = false;
// 🚪 POR QUÉ NO ENTRASTE (18/11/2026): si al volver de Discord `/api/cuenta` falla (503 de Discord ocupado, 401 o sin red),
// la página quedaba en «Entrar con Discord» sin decir nada. Lo lee Mi cuenta; se avisa con `pintaPopCuenta()`
var ENTRAR_ERR = '';
function pedirConCuenta(ruta, cuerpo, conPermiso) {
  var b = Object.assign({}, cuerpo);
  if (conPermiso && DC_TOKEN) b.token = DC_TOKEN;
  return fetch(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })
    .then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { j.status = r.status; return j; });
    });
}
/* `modo`, `clave` y `pendiente`: a qué entrar y qué hacer a la vuelta. Sin
   `modo`, no se va a ningún lado (lo que se pide solo, como la billetera al
   abrir la Tienda). Devuelve la respuesta, o `null` si se fue a Discord. */
function conCuenta(ruta, cuerpo, modo, clave, pendiente) {
  var irse = function (j) {
    if (!modo || DC_VUELTA) return j;
    // 🧾 LO PENDIENTE VA ATADO A SU VIAJE (18/11/2026): con el `state` que se lleva a Discord (`lg:estado`, que escribe
    // `urlLogin()`). Sin eso, un precio o un aplauso cuyo viaje se canceló (o con «Atrás») quedaba en la pestaña y salía
    // solo en la próxima entrada del mismo modo —el «Entrar» de la Tienda gastaba Puntos que nadie confirmó—
    var u = urlLogin(modo);
    try {
      if (clave) sessionStorage.setItem(clave, JSON.stringify(Object.assign({}, pendiente, { st: sessionStorage.getItem('lg:estado') || '' })));
    } catch (e) { /* igual */ }
    location.href = u;
    return null;
  };
  return pedirConCuenta(ruta, cuerpo, false).then(function (j) {
    if (j.status !== 401) return j;
    if (!DC_TOKEN) return irse(j);
    return pedirConCuenta(ruta, cuerpo, true).then(function (k) {
      if (k.status !== 401) return k;
      DC_TOKEN = null;
      return irse(k);
    });
  });
}
/* lo que se le dice a quien no pudo entrar */
function errorCuenta(e) {
  return e === 'discord_ocupado' ? 'Discord no contesta ahora: prueba de nuevo en un minuto.'
    : e === 'discord' || e === 'sin_sesion' ? 'Discord no confirmó tu cuenta. Prueba entrar de nuevo desde Mi cuenta.'
    : e === 'foto_mods' ? 'Tu foto la quitó el equipo de la Liga: escríbenos por Reportar un problema.'
    : '';
}

/* 🚪 POR QUÉ NO ENTRASTE, SIEMPRE (02/01/2027, Dlx: «algunas me comentaron que hay problemas para iniciar sesión»). Cancelar en la
   pantalla de Discord no decía nada: volvías al mismo botón como si no lo hubieras tocado. Y desde que la página es para
   verificados, la puerta no mostraba ni los avisos que sí había. Lo leen la puerta, «Tu cuenta» y el menú (`ENTRAR_ERR`).
   `mal_…` lo cuenta para Dashboard → Números: cuál fue, nunca de quién, y de todos (`pasoEntrar()` mira sólo a quien nunca entró) */
var NO_ENTRE = {
  cancelado: 'No terminaste de aceptar, así que no entraste. Toca otra vez cuando quieras.',
  otro: 'Volviste en otro navegador. Toca otra vez desde aquí y no cambies hasta terminar.',
  discord_ocupado: 'La entrada no responde ahora mismo. Prueba otra vez en un minuto.',
  sesion_ocupada: 'Se trabó algo de nuestro lado, no del tuyo. Prueba otra vez en un minuto.',
  discord: 'No pudimos confirmar tu cuenta. Toca otra vez.',
  red: 'Se cortó tu internet a mitad de camino. Revisa tu señal y toca otra vez.',
  rechazo: 'No se confirmó tu permiso. Toca otra vez y, si se repite, escríbenos por Soporte.'
};
function falloEntrar(por) {
  try {
    if (navigator.webdriver === true && !window.__medirPrueba) return;
    fetch('/api/avisos/tutorial', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ev: 'mal_' + (NO_ENTRE[por] ? por : 'sesion_ocupada') }), keepalive: true })
      .catch(function () { /* no se cuenta */ });
  } catch (e) { /* no se cuenta */ }
}
function noEntre(por) {
  ENTRAR_ERR = NO_ENTRE[por] || NO_ENTRE.sesion_ocupada;
  falloEntrar(por);
  pintaPopCuenta();
}

/* ── mi cuenta ────────────────────────────────────────────────────────
   🔑 Dlx, 25/09/2026: «arriba en la esquina derecha superior mi cuenta (mi
   perfil y cosas más)». No hay login: quien mira elige quién es y este
   dispositivo lo recuerda. No sale de acá. */
var YO = leerLS('lg:yo', '');
function yo() { return YO ? porK(YO) : null; }

/* ── «tu servidor» ─────────────────────────────────────────────────────
   🔑 Dlx, 28/09/2026: «La idea es q la gente decida por su cuenta», y
   «1. A 2. A 3. B y C»: se elige en Mi cuenta (con Discord), uno por
   temporada como la foto —libre hasta el fin de `FOTO_LIBRE`, en
   comun/temporada.py—, y no frena ningún
   voto. Se ve en tu perfil, en lugar del servidor donde más jugaste.
   ⚠️ LA TARJETA DE SERVIDOR NO CAMBIA: mide los datos del servidor donde
   jugaste, y uno elegido donde no jugaste la dejaría en cero. */
var MISV = null, MISV_EST = {}, MISV_PIDE = false;
/* lo tuyo: cuál elegiste y si todavía se puede cambiar */
function pedirMiServidor() {
  if (!DC || MISV || MISV_PIDE) return;
  MISV_PIDE = true;
  pedirConCuenta('/api/avisos/mi-servidor', {}, false).then(function (j) {
    MISV_PIDE = false;
    MISV = j && j.status === 200 ? j : { error: (j && j.error) || 'red' };
    repintarMiServidor();
  }).catch(function () { MISV_PIDE = false; MISV = { error: 'red' }; repintarMiServidor(); });
}
function repintarMiServidor() {
  // ⚠️ SIEMPRE, aunque la ventana esté cerrada: Mi cuenta nueva se entera de cada cambio por `pintaPopCuenta()`
  // (ver `nuevaCuenta()`), y con la ventana cerrada no se enteraba
  pintaPopCuenta();
}
function elegirMiServidor(sv) {
  MISV_EST = { va: sv };
  repintarMiServidor();
  conCuenta('/api/avisos/mi-servidor', { sv: sv }, 's').then(function (j) {
    if (!j) return;
    if (j.status === 200) {
      MISV = j;
      MISV_EST = { ok: true, sv: sv };
    } else if (j.status === 409) {
      MISV = Object.assign({}, MISV || {}, { sv: j.sv, fijo: true, puede: false, libre: false });
      MISV_EST = { error: 'Ya lo elegiste esta temporada: se vuelve a abrir en la que viene.' };
    } else {
      MISV_EST = { error: errorCuenta(j.error) || 'No pude guardarlo. Prueba de nuevo en un rato.' };
    }
    repintarMiServidor();
  }).catch(function () { MISV_EST = { error: 'Sin conexión: prueba de nuevo.' }; repintarMiServidor(); });
}
/* 🙈 «OCULTAR MI FOTO» (Dlx, 29/09/2026: «con ocultar mi foto en ajustes»; el 02/10: «1. A»). Como «tu servidor»:
   lo guarda el vigía con tu Discord (`miFoto()` en bot/avisos.js) y el ciclo lo aplica en su próxima vuelta: la página
   y tus tarjetas van con tu inicial. Lo dibuja Mi cuenta → Privacidad (web/src/cuenta.jsx) */
var MIFOTO = null, MIFOTO_EST = {}, MIFOTO_PIDE = false;
function pedirMiFoto() {
  // 🔁 lo guardado como error se vuelve a pedir (18/11/2026): un primer pedido fallido dejaba «Ocultar mi foto» deshabilitado
  // con «Prueba en un rato» hasta recargar. Lo llaman sólo las cajas al montarse: no hay bucle
  if (!DC || (MIFOTO && !MIFOTO.error) || MIFOTO_PIDE) return;
  MIFOTO_PIDE = true;
  pedirConCuenta('/api/avisos/mi-foto', {}, false).then(function (j) {
    MIFOTO_PIDE = false;
    MIFOTO = j && j.status === 200 ? j : { error: (j && j.error) || 'red' };
    pintaPopCuenta();
  }).catch(function () { MIFOTO_PIDE = false; MIFOTO = { error: 'red' }; pintaPopCuenta(); });
}
function cuentaMiFoto(ocultar, video) {
  // 📸 `video` (19/12/2026): la foto que la Liga le puso para los videos, quitarla (false) o volver a permitirla (true)
  MIFOTO_EST = { va: true };
  pintaPopCuenta();
  conCuenta('/api/avisos/mi-foto', video === undefined ? { ocultar: !!ocultar } : { video: !!video }, 's').then(function (j) {
    if (!j) { MIFOTO_EST = {}; pintaPopCuenta(); return; }
    if (j.status === 200) { MIFOTO = j; MIFOTO_EST = { ok: true }; }
    else MIFOTO_EST = { error: errorCuenta(j.error) || 'No pude guardarlo. Prueba de nuevo en un rato.' };
    pintaPopCuenta();
  }).catch(function () { MIFOTO_EST = { error: 'Sin conexión: prueba de nuevo.' }; pintaPopCuenta(); });
}

/* 🙈 «NO PUBLICAR MIS BATALLAS» (Dlx, 26/12/2026): igual que la foto. Lo guarda el objeto (`misBatallas()` en
   bot/grabados.js) y lo leen el motor de videos y las grabaciones de la página. Se dibuja en Mi cuenta → Privacidad */
var MIBATS = null, MIBATS_EST = {}, MIBATS_PIDE = false;
function pedirMisBatallas() {
  if (!DC || (MIBATS && !MIBATS.error) || MIBATS_PIDE) return;
  MIBATS_PIDE = true;
  pedirConCuenta('/api/avisos/mis-batallas', {}, false).then(function (j) {
    MIBATS_PIDE = false;
    MIBATS = j && j.status === 200 ? j : { error: (j && j.error) || 'red' };
    pintaPopCuenta();
  }).catch(function () { MIBATS_PIDE = false; MIBATS = { error: 'red' }; pintaPopCuenta(); });
}
function cuentaMisBatallas(no) {
  MIBATS_EST = { va: true };
  pintaPopCuenta();
  conCuenta('/api/avisos/mis-batallas', { no: !!no }, 's').then(function (j) {
    if (!j) { MIBATS_EST = {}; pintaPopCuenta(); return; }
    if (j.status === 200) { MIBATS = j; MIBATS_EST = { ok: true }; }
    else MIBATS_EST = { error: errorCuenta(j.error) || 'No pude guardarlo. Prueba de nuevo en un rato.' };
    pintaPopCuenta();
  }).catch(function () { MIBATS_EST = { error: 'Sin conexión: prueba de nuevo.' }; pintaPopCuenta(); });
}

/* 🔑 ENTRAR CON DISCORD. Dlx, 25/09/2026: «creo que sería mejor meter el
   login de Discord». Discord devuelve a la página con un permiso que sólo
   lee la identidad; el Worker le pregunta a Discord de quién es
   (`/api/cuenta`) y el permiso se tira. `DC_APP` es el ID público de la app
   (va en cualquier link de OAuth); no es un secreto.

   ⚠️ LA DIRECCIÓN DE VUELTA TIENE QUE ESTAR REGISTRADA en el portal de
   Discord (OAuth2 → Redirects): `https://underlegends.pages.dev/`. Sin eso,
   Discord contesta «invalid redirect_uri» y no pasa nada más. */
var DC_APP = '1550026808404217926';
var DC = leerLS('lg:dc', null);
/* 🔑 «MIS REDES» PIDE OTRO PERMISO: `connections`, sólo cuando la persona lo
   toca. Entrar sigue pidiendo sólo `identify`. El permiso de redes queda en
   memoria mientras la página está abierta —para poder guardar— y nunca en
   el dispositivo. */
/* 🚪 CUÁNTOS SE QUEDAN EN LA PUERTA (30/12/2026, Dlx: «traquear también las personas que están interesadas, pero cuando leyeron
   Discord, ya no»). Sólo de un navegador que nunca entró, cada paso una vez y sin decir quién: vio la Entrada, tocó «Entrar»,
   entró, dijo que no, o falló. Los nombres, en `TUTO_EV` de bot/avisos.js; se ve en Dashboard → Números → La página. */
function pasoEntrar(ev) {
  try {
    if (navigator.webdriver === true && !window.__medirPrueba) return;
    var m = leerLS('lg:ent', null) || {};
    if (DC || leerLS('lg:dc', null) || m[ev] || m.ent_si) return;
    m[ev] = 1;
    guardarLS('lg:ent', m);
    fetch('/api/avisos/tutorial', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ev: ev }), keepalive: true })
      .catch(function () { /* no se cuenta */ });
  } catch (e) { /* no se cuenta */ }
}
//: el navegador de adentro de otra app: ahí Discord muchas veces vuelve en otro lado
var EN_OTRA_APP = /Instagram|FBAN|FBAV|musical_ly|Bytedance|TikTok|Twitter|Snapchat|Line\//i;
var DC_TOKEN = null, REDES_MIAS = null;
function urlLogin(modo) {
  // 'r' las redes (pide `connections`), 'v' vincular los avisos, 'f' la
  // foto, 'e' votar en una encuesta, 't' la tienda (poner un precio o ver la
  // billetera), 'd' verificarse (pide `guilds.join`: el bot te mete en DRA),
  // 'p' felicitar en Publicaciones, o entrar
  var conRedes = modo === true || modo === 'r';
  pasoEntrar('ent_toca');
  if (EN_OTRA_APP.test(navigator.userAgent || '')) pasoEntrar('ent_app');
  // 'o' el Dashboard del dueño (04/10/2026): vuelve a /dashboard; 'a' el panel de tu servidor: vuelve a #/socio
  // 'u' unirte a los servidores Tier 1 que elegiste (13/11/2026): pide `guilds.join` y SIEMPRE con la pantalla de Discord
  // 's' entrar con sesión desde donde estás (seguir, tu servidor, tu foto, las crews…): vuelve ahí, a la ruta que se
  // guarda acá (`lg:vuelta-s`). 🔴 Hasta el 18/11/2026 la 's' volvía SIEMPRE al panel del socio (4.24 se la dio a él):
  // con la sesión de 30 días vencida, «Seguir» o «Entrar con Discord» en Crews terminaban en «Este panel es para los
  // dueños…». El panel tiene ahora su letra, la 'a'
  var st = (conRedes ? 'r' : modo === 'v' || modo === 'f' || modo === 'e' || modo === 't' || modo === 'd' ||
    modo === 'p' || modo === 'o' || modo === 's' || modo === 'a' || modo === 'u' || modo === 'n' ? modo : 'i') +
    Math.random().toString(36).slice(2) + Date.now().toString(36);
  try { sessionStorage.setItem('lg:estado', st); } catch (e) { /* sin sesión: igual anda */ }
  // 🪟 y en el navegador, por si Discord vuelve en OTRA pestaña (26/12/2026, un ticket de DRA: «ya le di 1000 veces»): ver `selloDelViaje()`
  // (abajo se le suma a dónde ibas: en otra pestaña no está `sessionStorage`, y entrabas pero en otro lado, 02/01/2027)
  var viaje = { st: st, t: Date.now() };
  // 'n' anotarte a un evento (27/12/2026, ver `anotarmeA()`): pide entrar a servidores y vuelve a donde estabas
  // 'e' votar y 'p' felicitar también vuelven ahí (31/12/2026): el voto de los MES AWARDS terminaba en el Lobby, con las
  // otras categorías sin votar
  if (modo === 's' || modo === 'n' || modo === 'e' || modo === 'p') {
    viaje.v = window.rutaLG ? window.rutaLG() : '';
    try { sessionStorage.setItem('lg:vuelta-s', viaje.v); } catch (e) { /* vuelve a Mi cuenta */ }
  }
  try { if (sessionStorage.getItem('lg:puerta-a')) viaje.p = sessionStorage.getItem('lg:puerta-a'); } catch (e) { /* sin destino */ }
  guardarLS('lg:estado-v', viaje);
  return 'https://discord.com/oauth2/authorize?client_id=' + DC_APP + '&response_type=token' +
    '&redirect_uri=' + encodeURIComponent(location.origin + '/') +
    // 🫂 `guilds` (21/11/2026, Dlx: «que ese permiso esté en el Discord… cuando uno entre vincule su cuenta… y nada más»):
    // la lista de tus servidores, para «gente de la Liga en tus mismos servidores». Lo pregunta Discord en su pantalla, una
    // vez; el Worker la guarda hasheada y sin nombres (`guardarServidores()` de bot/avisos.js)
    '&scope=' + encodeURIComponent(conRedes ? 'identify connections' : modo === 'd' || modo === 'u' || modo === 'n' ? 'identify guilds.join' : 'identify guilds') +
    '&prompt=' + (conRedes || modo === 'u' || modo === 'n' ? 'consent' : 'none') + '&state=' + encodeURIComponent(st);
}

/* 🤝 UNIRTE A LOS SERVIDORES TIER 1 QUE ELEGISTE (Dlx, 13/11/2026: «Yes, the safe way»). La página nueva elige cuáles
   (`web/src/unirse.jsx`), esto los guarda y va a Discord a pedir el permiso de «unirse a servidores por ti», APARTE y con
   su pantalla (`prompt=consent`); a la vuelta el Worker te suma a esos y nada más (`cuentaUnirse()` en bot/worker.js) y el
   permiso se tira. Lo que contesta queda en `UNIRSE` y la página se entera por `lg:unirse`. */
var UNIRSE = null;
function avisarUnirse() {
  try { window.dispatchEvent(new Event('lg:unirse')); } catch (e) { /* navegador viejo */ }
}
function unirmeTier1(svs, vuelta) {
  var xs = (svs || []).map(function (x) { return String(x); }).filter(Boolean);
  if (!xs.length) return;
  try { sessionStorage.setItem('lg:unirse-svs', JSON.stringify(xs)); } catch (e) { /* sin sesión: no se puede recordar cuáles */ }
  // de Postulaciones se vuelve a Postulaciones, no a Servidores
  try { sessionStorage.setItem('lg:unirse-ruta', String(vuelta || '')); } catch (e) { /* vuelve a Servidores */ }
  location.href = urlLogin('u');
}
function unirseConPermiso(token) {
  var xs = [];
  try { xs = JSON.parse(sessionStorage.getItem('lg:unirse-svs') || '[]') || []; sessionStorage.removeItem('lg:unirse-svs'); } catch (e) { xs = []; }
  if (!xs.length) { UNIRSE = { error: 'nada' }; avisarUnirse(); return; }
  UNIRSE = { cargando: true, svs: xs };
  avisarUnirse();
  fetch('/api/cuenta/unirse', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: token, svs: xs }) })
    .then(function (r) {
      return r.json().catch(function () { return { error: 'red' }; })
        .then(function (j) { j = j || {}; j.estadoHttp = r.status; return j; });
    })
    .then(function (j) { UNIRSE = Object.assign({ svs: xs }, j); avisarUnirse(); })
    .catch(function () { UNIRSE = { error: 'red', svs: xs }; avisarUnirse(); });
}
/* 🙋 ENTRAR Y QUEDAR ANOTADO, EN UN TOQUE (27/12/2026, bot/anotarse.js). `anotarmeA(ev, {aka, cc})` guarda a cuál y va a Discord
   a pedir el permiso de entrar a ese servidor; a la vuelta entra tu cuenta, el Worker te suma y te anota, y el permiso se
   tira. Lo que contesta queda en `ANOTAR` (`{ev, cargando}` y después `{ev, ok…}` o `{ev, error}`) y se avisa con `lg:anotar`. */
var ANOTAR = null;
function avisarAnotar(x) {
  ANOTAR = x;
  window.ANOTAR = x;
  try { window.dispatchEvent(new Event('lg:anotar')); } catch (e) { /* navegador viejo */ }
}
function anotarmeA(ev, mas) {
  var u = urlLogin('n');
  // con el sello de ESTE viaje, como un precio o un voto: uno que se canceló no se anota en el siguiente
  try {
    sessionStorage.setItem('lg:anotar', JSON.stringify({ st: sessionStorage.getItem('lg:estado'), ev: String(ev || ''),
      aka: String((mas && mas.aka) || ''), cc: String((mas && mas.cc) || '') }));
  } catch (e) { /* sin sesión: vuelve y lo toca otra vez */ }
  location.href = u;
}
function anotarConPermiso(x, token) {
  avisarAnotar({ ev: x.ev, cargando: true });
  return fetch('/api/anotarse/anotar', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ev: x.ev, aka: x.aka || undefined, cc: x.cc || undefined, token: token }) })
    .then(function (r) { return r.json().catch(function () { return { error: 'red' }; }); })
    .then(function (j) { avisarAnotar(Object.assign({}, j, { ev: x.ev })); })
    .catch(function () { avisarAnotar({ ev: x.ev, error: 'red' }); });
}
/* 🔑 «SALIR» CIERRA LA SESIÓN: el Worker la borra y le saca la cookie al
   navegador. Y lo que se sabía de la billetera se olvida acá. */
/* 🔑 VERIFICARSE DESDE LA PÁGINA. Dlx, 01/10/2026: «haz que la gente se
   verifique por la página web… y que te entres a DRA automáticamente». Con
   el permiso de «unirse a servidores» el Worker te mete en DRA y, si elegís
   tu país, te pone ese rol allá (`cuentaVerificar()` en bot/worker.js). Lo
   que contesta queda en `VERIF` y la página nueva se entera por `lg:verif`.
   ⚠️ Un error NO manda solo a Discord: se muestra con su botón. Un permiso
   que vuelve mal y reenvía solo es un bucle (pasó con los votos, 28/09). */
var VERIF = null;
function avisarVerif() {
  try { window.dispatchEvent(new Event('lg:verif')); } catch (e) { /* navegador viejo */ }
}
/* ¿Esta cuenta ya se verificó acá y sólo falta que el ciclo la cargue? `{id, t}`, o null. Vale un día: si para
   entonces no se cargó, algo pasó y conviene volver a mirar */
function anotarVerif() {
  if (DC && VERIF && VERIF.completo && (VERIF.rol || VERIF.dimos)) guardarLS('lg:verif-ok', { id: DC.id, t: Date.now() });
}
function verifHecha() {
  var x = DC && !DC.clave && !DC.rapero ? leerLS('lg:verif-ok', null) : null;
  return x && x.id === DC.id && Date.now() - Number(x.t) < 86400000 ? x : null;
}
function irPorPermiso(pais) {
  // a Discord por el permiso de sumarte a DRA: con el permiso ya dado vuelve de rebote, y el país elegido espera acá
  try {
    if (pais) sessionStorage.setItem('lg:verif-pais', String(pais));
    else sessionStorage.removeItem('lg:verif-pais');
  } catch (e) { /* sin sesión: se elige de nuevo al volver */ }
  location.href = urlLogin('d');
}
/* 🔑 SIN OTRO VIAJE SI YA ENTRASTE (02/01/2027). El permiso de Discord hace falta sólo para SUMARTE a DRA; para elegir el país o
   recibir el Miembro alcanza con tu sesión (`cuentaVerificar()` del Worker). Hasta hoy cada paso mandaba otra vez a Discord a
   quien ya había entrado. `callado` (al abrir la pantalla): sólo mira cómo estás. No te lleva a ningún lado ni te da nada: el Miembro
   de DRA, con su bienvenida a la vista de todos, es de quien toca. */
function verificarme(pais, callado) {
  if (callado) {
    if (!DC) return Promise.resolve(null);
    VERIF = { cargando: true, mira: true };
    avisarVerif();
    return preguntarQuien().then(function (c) {
      if (VERIF && VERIF.mira) { VERIF = null; avisarVerif(); }   // no se supo: la pantalla ofrece seguir
      return c;
    });
  }
  if (!DC_TOKEN && (!DC || (VERIF && VERIF.enDra === false))) {
    irPorPermiso(pais);
    return Promise.resolve(null);
  }
  var con = DC_TOKEN, cuerpo = {};
  if (con) cuerpo.token = con;
  if (pais) cuerpo.pais = String(pais);
  VERIF = Object.assign({}, VERIF && !VERIF.error ? VERIF : {}, { cargando: true });
  avisarVerif();
  return fetch('/api/cuenta/verificar', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo) })
    .then(function (r) {
      return r.json().catch(function () { return { error: 'red' }; })
        .then(function (j) { j = j || {}; j.estadoHttp = r.status; return j; });
    })
    .then(function (j) {
      // sin sesión, o sin estar en DRA: ahí sí hace falta el permiso
      if (!con && (j.error === 'sesion' || j.error === 'token' || (!j.error && j.enDra === false))) {
        VERIF = j.error ? null : j;
        avisarVerif();
        irPorPermiso(pais);
        return j;
      }
      // un permiso vencido se olvida: el botón de reintentar va a buscar otro
      if (j.error === 'discord' || j.error === 'token' || j.error === 'permiso') DC_TOKEN = null;
      VERIF = j;
      // ✅ y queda anotado en este navegador: hasta que el ciclo te carga (de unos minutos a una hora), al recargar la página
      // volvía a decir «Verificarme» a quien ya lo había hecho (el ticket del 26/12/2026). Ver `verifHecha()`
      anotarVerif();
      avisarVerif();
      // 🔁 VERIFICADO, LA PÁGINA SE ENTERA (17/11/2026, simulando a alguien nuevo): «lo de la cuenta» (`lg:dc`) sólo se
      // escribía al volver de Discord, así que después de verificarse Mi cuenta seguía con «Verificarme · Todavía sin
      // tarjeta» —y Crews ya ofrecía fundar— hasta salir y volver a entrar. Con el permiso que acaba de usar, se pide de nuevo
      if (j.listo && DC && !DC.clave) preguntarQuien();
      return j;
    })
    .catch(function () { VERIF = { error: 'red' }; avisarVerif(); return VERIF; });
}
/** Lo que el Worker dijo de la cuenta (`/api/cuenta`), guardado y pintado: al volver de Discord y al verificarse. */
function quienSoy(c) {
  DC = { id: c.id, n: c.n || '', av: c.av || '', rapero: c.rapero || '',
    clave: c.clave || '', cs: c.cs || [], bl: c.bl || [], ev: c.ev || 0,
    sv: c.sv || '', cc: c.cc || '', svs: c.svs || [] };
  guardarLS('lg:dc', DC);
  anotarVerif();  // el «ya te verificaste» puede haber llegado antes que la cuenta
  // 👀 quien no está verificado: a quién mira como propio, aparte y sólo para el Ranking (13/11/2026, `cuentaMira()`
  // del Worker). NUNCA en `lg:yo`: eso abriría lo de la cuenta, que es de los verificados
  guardarLS('lg:mira', c.mira ? { id: c.id, k: c.mira } : null);
  // 🔑 la clave verificada manda (18/11/2026): la da el Worker. Exigir que estuviera en la tabla (`porK`) dejaba `lg:yo`
  // vacío a quien está fuera de las 200 filas, porque al volver de Discord /api/perfiles casi nunca se bajó
  YO = c.clave || (c.rapero ? kDe(c.rapero) : '');
  guardarLS('lg:yo', YO || null);
  // ★ a quién seguís, del servidor (y lo de este dispositivo sube)
  try { pedirSigo(); } catch (e) { console.error('[pedirSigo]', e); }
  // 🔗 y la campana, si ya estaba activa en este dispositivo, pasa a ser tuya (con la sesión; ver `vincularSola()`)
  try { if (window.Campana && window.Campana.vincularSola) window.Campana.vincularSola(); } catch (e) { /* queda el botón */ }
  pintaCuenta();
  pintaPaneles();
  pintaPopCuenta();
}
/* 🔁 TE VERIFICASTE Y VOLVISTE OTRO DÍA (17/11/2026, la simulación de alguien que vuelve): `lg:dc` se pone al día al volver
   de Discord y al verificarse desde la página, pero quien se verificó, cerró y volvió después de que el ciclo lo cargó
   seguía con «Con Discord · Todavía sin tarjeta · Verificarme» en Mi cuenta mientras la pista decía «Verifícate en DRA ·
   Hecho». Lo llama la pista de nuevos (web/src/nuevos.jsx) cuando el objeto dice que estás verificado (`pista.v`) y este
   navegador no lo sabe. UNA VEZ POR CARGA, y nunca manda a Discord:
   Desde el 02/01/2027 lo contesta `/api/cuenta` con la sesión (`cuentaSesion()` del Worker): la cuenta entera, con tus tarjetas, y
   también si ya eres Miembro de DRA aunque el ciclo todavía no te haya cargado. */
var DC_REFRESCO = false;
function refrescarVerificado() {
  if (DC_REFRESCO || !DC || DC.clave || DC.rapero) return;
  DC_REFRESCO = true;
  preguntarQuien();
}
/** Le pregunta al servidor quién eres, con la sesión. Nunca manda a Discord; sin sesión, no cambia nada */
var QUIEN_VA = null;
function preguntarQuien() {
  if (QUIEN_VA) return QUIEN_VA;
  var id = DC ? DC.id : '';
  QUIEN_VA = fetch('/api/cuenta', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    .then(function (r) { return r.json(); })
    .then(function (c) {
      if (!c || !c.id || (id && c.id !== id) || (DC && DC.id !== c.id)) return null;
      if (DC) { c.n = c.n || DC.n; c.av = c.av || DC.av; }
      if (c.verif && !(VERIF && VERIF.cargando && !VERIF.mira)) VERIF = c.verif;
      quienSoy(c);
      if (c.verif) avisarVerif();
      return c;
    })
    .catch(function () { return null; })
    .then(function (c) { QUIEN_VA = null; return c; });
  return QUIEN_VA;
}
/* 🔁 EL IPHONE OLVIDA, TU SESIÓN NO (02/01/2027). Lo que la página sabe de ti está en el navegador, y el iPhone lo borra si pasas
   una semana sin venir; la sesión (una cookie del servidor) sigue viva 400 días. Con la puerta puesta, esa persona leía
   «Verifícate y entra» como si fuera nueva. Una vez por pestaña, y sólo si este navegador no sabe quién eres. */
function recordarQuien() {
  if (DC || DC_VUELTA || window.__lgEntrando) return;
  try {
    if (sessionStorage.getItem('lg:quien')) return;
    sessionStorage.setItem('lg:quien', '1');
    // vino al Lobby y el navegador en blanco lo mandó a la portada de los nuevos: al saberse quién es, sigue al Lobby (entrada.jsx)
    if (window.__lgDeInicio) sessionStorage.setItem('lg:en-vuelta', '1');
  } catch (e) { return; }
  preguntarQuien().then(function (c) {
    if (!c) try { sessionStorage.removeItem('lg:en-vuelta'); } catch (e) { /* no estaba */ }
  });
}
function cerrarSesion() {
  // 💾 la copia del Dashboard de este aparato se va con la sesión (web/src/nueva/paginas/dash_nucleo.jsx)
  try { if (window.caches) caches.delete('lg-dash').catch(function () {}); } catch (e) { /* no había */ }
  DC_TOKEN = null;
  BILL = null;
  VERIF = null;
  // 🚪 la marca de la página nueva es de esa cuenta (web/montar.py)
  try { localStorage.removeItem('lg:nueva'); } catch (e) { /* sin almacenamiento */ }
  fetch('/api/cuenta/salir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    .catch(function () { /* queda sin usar y se borra sola (ver `SESION_DIAS`) */ });
}
/* ⚠️ «SALIR» SUELTA TAMBIÉN LOS AVISOS DE ESTE DISPOSITIVO. En uno compartido,
   el que entraba después seguía recibiendo los avisos del anterior (revisión
   del 25/09/2026). */
function desvincularAvisos() {
  if (!leerLS('campana:yo', null)) return;
  guardarLS('campana:yo', null);
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready
    .then(function (reg) { return reg.pushManager.getSubscription(); })
    .then(function (sub) {
      if (sub) {
        fetch('/api/avisos/desvincular', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }) });
      }
    })
    .catch(function () { /* se suelta la próxima vez */ });
}
/* 🔑 LOS AVISOS DE CADA UNO: con el permiso recién traído de Discord, este
   dispositivo queda anotado como de esta persona. El ID lo pone Discord, no
   la página: ver `rutaAvisos()` en bot/avisos.js. La campana se entera por
   un evento y se repinta. */
function vincularAvisos(token) {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready
    .then(function (reg) { return reg.pushManager.getSubscription(); })
    .then(function (sub) {
      if (!sub) throw new Error('sin avisos');
      return fetch('/api/avisos/vincular', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint, token: token }) });
    })
    .then(function (r) {
      if (!r.ok) throw new Error('no');
      guardarLS('campana:yo', { id: DC ? DC.id : '', n: DC ? (DC.rapero || DC.n) : '' });
      window.dispatchEvent(new Event('lg:vinculado'));
    })
    .catch(function () { window.dispatchEvent(new Event('lg:vinculado-no')); });
}
/* 🔑 LA FOTO DESDE LA PÁGINA: lo mismo que `/foto`, con su regla (una por
   temporada; libre antes de que arranque; el pase de DRA la saltea). Primero
   se muestra qué foto quedaría; se guarda recién con «Usar esta foto». */
var FOTO = null;
function pedirFoto(confirmar) {
  return fetch('/api/cuenta/foto', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: DC_TOKEN, confirmar: !!confirmar }) })
    .then(function (r) { return r.json().then(function (j) { j.status = r.status; return j; }); });
}
function pedirRedes(mostrar) {
  var cuerpo = { token: DC_TOKEN };
  if (mostrar) cuerpo.mostrar = mostrar;
  return fetch('/api/cuenta/redes', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo) })
    .then(function (r) { return r.json().then(function (j) { j.status = r.status; return j; }); });
}
// ⚠️ ANTES DEL ENRUTADO: Discord vuelve con el permiso en el `#`, que es
// justo lo que usa el enrutado de la página. Se lee, se limpia y recién
// después se enruta.
/* 🪟 EL SELLO DEL VIAJE (26/12/2026). `state` prueba que el permiso que llega lo pidió ESTE navegador. Se guardaba sólo en la
   pestaña (`sessionStorage`), y en el teléfono el permiso se da en la app de Discord, que vuelve en una pestaña nueva: el
   permiso se tiraba callado y la página volvía a decir «Verificarme», para siempre. Ahora vale también el del navegador,
   una vez y por 15 minutos. Sigue sin aceptarse uno que este navegador no pidió. */
var VIAJE_MIN = 15;
function selloDelViaje(state) {
  var st = '', v = leerLS('lg:estado-v', null);
  try { st = sessionStorage.getItem('lg:estado') || ''; sessionStorage.removeItem('lg:estado'); } catch (e) { st = ''; }
  if (v) guardarLS('lg:estado-v', null);
  if (st && st === state) return st;
  return v && v.st && v.st === state && Date.now() - Number(v.t) < VIAJE_MIN * 60000 ? v.st : '';
}
function volverDeDiscord() {
  // 🛡️ el permiso ya no está en la dirección: el script del principio lo saca apenas carga y lo deja acá (04/10/2026)
  var h = window.__vueltaDC || location.hash || '';
  window.__vueltaDC = '';
  if (h.indexOf('access_token=') < 0 && h.indexOf('error=') < 0) return;
  var q = {};
  h.replace(/^#/, '').split('&').forEach(function (x) {
    var i = x.indexOf('=');
    // ⚠️ CON TRY: un `%` suelto en el link tiraba URIError y la página quedaba
    // en blanco (revisión del 25/09/2026)
    try {
      if (i > 0) q[decodeURIComponent(x.slice(0, i))] = decodeURIComponent(x.slice(i + 1));
    } catch (e) { /* ese par no se lee */ }
  });
  // quien vino a vincular sus avisos vuelve a la campana; quien vino a poner
  // un precio, adonde lo tocó (la tienda o un perfil)
  var modo0 = String(q.state || '').charAt(0);
  // 🔗 LOS ROLES VINCULADOS (19/10/2026): Discord vuelve acá —es la dirección registrada— y el trámite sigue en su
  // página, con lo que trajo (el permiso o el error). ⚠️ Con `h`, no con `location.hash` (18/11/2026): el script del
  // principio ya sacó el permiso de la dirección (04/10), así que /vincular/ llegaba sin nada y volvía a mandar a
  // Discord: con el permiso dado, un ciclo / → /vincular/ → Discord que no se cortaba
  if (modo0 === 'l') { location.replace('/vincular/' + h); return; }
  // 🧾 lo pendiente de ESTE viaje (18/11/2026, ver `conCuenta()`): se lee y se borra siempre —también si se canceló—, y
  // sale sólo si lleva el mismo `state` que trajo Discord. Uno de un viaje anterior (o de antes, sin `st`) se descarta
  var pendiente = function (c) {
    var x = null;
    try { x = JSON.parse(sessionStorage.getItem(c) || 'null'); sessionStorage.removeItem(c); } catch (e) { x = null; }
    return x && q.state && x.st === q.state ? x : null;
  };
  var pp = pendiente('lg:precio'), pv = pendiente('lg:voto'), pa = pendiente('lg:aplauso'), pn = pendiente('lg:anotar');
  // ↩️ adónde vuelve la 's' (18/11/2026, ver `urlLogin()`): la ruta desde donde se fue; sin ella (una página de antes), a Mi cuenta
  var vs = null;
  try { vs = sessionStorage.getItem('lg:vuelta-s'); sessionStorage.removeItem('lg:vuelta-s'); } catch (e) { vs = null; }
  // 🪟 y si volvió en otra pestaña, lo que guardó `urlLogin()` en el navegador: a dónde ibas, y qué página cerrada tocaste
  var viaje = leerLS('lg:estado-v', null);
  if (viaje && q.state && viaje.st === q.state) {
    if (vs === null && typeof viaje.v === 'string') vs = viaje.v;
    try { if (viaje.p && !sessionStorage.getItem('lg:puerta-a')) sessionStorage.setItem('lg:puerta-a', String(viaje.p)); } catch (e) { /* sin destino */ }
  }
  // 🔑 Y QUIEN VINO A ENTRAR, A CAMBIAR SU FOTO O A ELEGIR SUS REDES VUELVE A MI CUENTA (02/10/2026), no a una
  // ventana encima del Inicio: ver `nuevaCuenta()`
  var vu = '';
  try { vu = sessionStorage.getItem('lg:unirse-ruta') || ''; sessionStorage.removeItem('lg:unirse-ruta'); } catch (e) { vu = ''; }
  var aCuenta = nuevaCuenta() && (modo0 === 'i' || modo0 === 'f' || modo0 === 'r');
  // 🔒 y quien vino a su Dashboard vuelve al Dashboard, sin la ventana vieja de Mi cuenta encima (revisión del 05/10/2026)
  var destino = '#/' + (aCuenta ? (modo0 === 'i' ? 'cuenta' : 'cuenta/perfil') : modo0 === 'o' ? 'dashboard' : modo0 === 'a' ? 'socio'
    : modo0 === 's' || modo0 === 'n' ? (vs !== null ? vs : 'cuenta') : modo0 === 'e' && vs !== null ? vs : modo0 === 'v' ? 'avisos'
    : modo0 === 'd' ? 'cuenta/verificar' : modo0 === 'u' ? (vu || 'socios') : modo0 === 'p' ? (vs !== null ? vs : 'publicaciones') : modo0 === 't'
    ? String((pp && pp.volver) || 'tienda').replace(/^#?\/?/, '') : '');
  try { history.replaceState(null, '', urlDe(destino)); } catch (e) { location.hash = destino; }
  var st = selloDelViaje(String(q.state || ''));
  if (q.error) pasoEntrar(q.error === 'access_denied' ? 'ent_no' : 'ent_mal');
  else if (!st) pasoEntrar('ent_mal');
  // 🚪 y se dice siempre, también al entrar (ver `NO_ENTRE`). Verificarse, unirse y anotarse tienen su propia pantalla
  if (q.error && !q.access_token) {
    if (modo0 === 'd' || modo0 === 'u' || modo0 === 'n') falloEntrar(q.error === 'access_denied' ? 'cancelado' : 'rechazo');
    else noEntre(q.error === 'access_denied' ? 'cancelado' : 'rechazo');
  }
  // quien canceló el permiso de verificarse vuelve a la página y lo lee ahí
  if (modo0 === 'd' && !q.access_token && q.error) {
    VERIF = { error: q.error === 'access_denied' ? 'cancelado' : 'discord_error' };
    avisarVerif();
  }
  // 🤝 y quien canceló el de unirse a los Tier 1, igual: no se suma a nadie y se dice
  if (modo0 === 'u' && !q.access_token && q.error) {
    try { sessionStorage.removeItem('lg:unirse-svs'); } catch (e) { /* igual */ }
    UNIRSE = { error: q.error === 'access_denied' ? 'cancelado' : 'discord_error' };
    avisarUnirse();
  }
  // 🙋 y quien canceló el de anotarse, igual: no se anota nada y se dice
  if (modo0 === 'n' && !q.access_token && q.error && pn) avisarAnotar({ ev: pn.ev, error: q.error === 'access_denied' ? 'cancelado' : 'discord' });
  // 🪟 volvió en otro navegador (o pasó mucho rato): se dice, en vez de mostrar el botón como si nada
  if (q.access_token && !st) {
    if (modo0 === 'd') { VERIF = { error: 'otra_ventana' }; avisarVerif(); falloEntrar('otro'); }
    else noEntre('otro');
  }
  if (!q.access_token || !st) return;
  var porRedes = st.charAt(0) === 'r';
  var porAvisos = st.charAt(0) === 'v';
  var porFoto = st.charAt(0) === 'f';
  // 🔑 VOTAR: el permiso queda en memoria mientras la página está abierta,
  // para los votos que siguen; nunca en el dispositivo
  var porVoto = st.charAt(0) === 'e';
  // 🔑 LA TIENDA: igual, en memoria (ver `ponerPrecio()` y `pedirBilletera()`)
  var porTienda = st.charAt(0) === 't';
  // 🔑 VERIFICARSE: también en memoria, para «Revisar» y para elegir el país
  var porVerif = st.charAt(0) === 'd';
  // 👏 FELICITAR: igual que votar (ver `felicitar()`)
  var porAplauso = st.charAt(0) === 'p';
  if (porRedes || porFoto || porVoto || porTienda || porVerif || porAplauso) DC_TOKEN = q.access_token;
  // y se mira ya, sin esperar a `/api/cuenta`: el Worker le pregunta a Discord por su cuenta
  // 🤝 unirte a los Tier 1 que elegiste: el permiso se usa ya y no queda en ningún lado
  if (st.charAt(0) === 'u') unirseConPermiso(q.access_token);
  if (porVerif) {
    var vp = '';
    try { vp = sessionStorage.getItem('lg:verif-pais') || ''; sessionStorage.removeItem('lg:verif-pais'); } catch (e) { vp = ''; }
    verificarme(vp || null);
  }
  // recién vuelto de Discord: si igual no se sabe quién sos, no se vuelve a ir
  DC_VUELTA = true;
  // el precio que se tocó antes de entrar sale ya; si no, se muestra la billetera (`pp`, `pv` y `pa`: los de este
  // viaje, ya leídos y borrados arriba)
  if (porTienda) {
    if (pp && pp.cabeza && pp.monto) ponerPrecio(String(pp.cabeza), Number(pp.monto));
    else pedirBilletera(false);
  }
  // el voto que se tocó antes de entrar sale ya, sin esperar a `/api/cuenta`:
  // el Worker le pregunta a Discord por su cuenta (ver `votar()`)
  if (porVoto) {
    if (pv && pv.enc && pv.op) votar(String(pv.enc), String(pv.op));
  }
  // 👏 y la felicitación que se tocó antes de entrar, igual
  if (porAplauso) {
    if (pa && pa.id) felicitar(String(pa.id), pa.e ? String(pa.e) : '');
  }
  // (`entro`: un error de lo que sigue a `quienSoy()` también cae en el `.catch` de abajo, y ahí ya entraste)
  var entro = false;
  // 🚪 con este pedido en curso no se recarga para cambiar de página (web/montar.py): el permiso se gasta una vez
  window.__lgEntrando = true;
  fetch('/api/cuenta', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: q.access_token }) })
    .then(function (r) { return r.json().catch(function () { return {}; }); })
    .then(function (c) {
      window.__lgEntrando = false;
      if (!c || !c.id) {
        pasoEntrar('ent_mal');
        if (pn) avisarAnotar({ ev: pn.ev, error: 'entrar' });
        noEntre(c && c.error === 'sin_sesion' ? 'discord' : String((c && c.error) || ''));
        return;
      }
      entro = true;
      ENTRAR_ERR = '';
      pasoEntrar('ent_si');
      // 🔑 ya eres Miembro de DRA: la puerta se abre sin volver a Discord (`cuentaDe()` del Worker). Antes de `quienSoy()`, que es
      // quien lo anota y avisa. Viniendo a verificarte, lo contesta `verificarme()`, que ya va en camino
      if (c.verif && !porVerif) VERIF = c.verif;
      quienSoy(c);
      if (c.verif && !porVerif) avisarVerif();
      // 🚪 volvió a una página que sólo tiene la otra app (el kit de los socios): recién ahora, con la cuenta ya guardada
      if (st.charAt(0) === 's' && window.__lgToca && window.__lgToca() !== window.__lgCual) { location.reload(); return; }
      // 🙋 recién ahora: anotarse pide la sesión que acaba de abrirse
      if (pn && pn.ev && st.charAt(0) === 'n') anotarConPermiso(pn, q.access_token);
      // con Mi cuenta nueva no hay ventana: ya se volvió a `#/cuenta` (ver `aCuenta`)
      if (porAvisos) {
        vincularAvisos(q.access_token);
      } else if (window.Campana && window.Campana.vincularSola) {
        // 🔗 entraste con Discord por cualquier otra puerta y la campana ya estaba activa: el dispositivo queda tuyo sin
        // pedirte «Vincular Discord» aparte (24/11/2026, ver `vincularSola()` en campana.js). Callado: si no sale, queda
        // el botón de siempre
        window.Campana.vincularSola(q.access_token);
      }
      // quien vino a votar se queda donde votó; ahora se sabe quién es («el tuyo»)
      if (porVoto) {
        if (D) pintaEncuestas();
      }
      // y quien vino a felicitar, en Publicaciones (y ahora se sabe cuáles son suyas)
      if (porAplauso) {
        avisarAplausos();
      }
      // y quien vino a la tienda, también («sos vos» en su propio perfil)
      if (porTienda) {
        if (D) pintaPrecios();
      }
      // y quien vino a verificarse se queda en su página de verificarse
      if (porVerif) {
        avisarVerif();
      }
      if (porFoto) {
        pedirFoto(false).then(function (R) {
          FOTO = R;
          pintaPopCuenta();
        }).catch(function () { FOTO = { error: 'red' }; pintaPopCuenta(); });
      }
      if (porRedes) {
        pedirRedes(null).then(function (R) {
          REDES_MIAS = R;
          pintaPopCuenta();
        }).catch(function () { REDES_MIAS = { error: 'red' }; pintaPopCuenta(); });
      }
    })
    .catch(function () {
      window.__lgEntrando = false;
      if (entro) return;
      noEntre('red');
    });
}

/* 🔑 MI CUENTA, EN SU PÁGINA (Dlx, 02/10/2026: «ajustes y cuenta separados, y me gusta cómo lo propusiste»).
   La ventana de arriba a la derecha pasa a ser una página, como los ajustes de Discord: la dibuja el Inicio nuevo
   (`web/src/cuenta.jsx`). Lo que hace cada cosa por dentro sigue acá —la foto, las redes, «tu servidor», salir— y
   la página nueva llama a estas funciones; se entera de cada cambio porque envuelve `pintaPopCuenta()`, que corre
   después de cada uno. ⚠️ LA VENTANA QUEDA DE RESPALDO: se abre sólo si la página nueva no se monta. */
function nuevaCuenta() { return mandaLoNuevo(); }
function cuentaFotoNo() { FOTO = null; pintaPopCuenta(); }
function cuentaFotoSi() {
  return pedirFoto(true).then(function (R) {
    FOTO = R && R.ok ? { hecho: true, temporada: R.temporada, libre: R.libre, libre_hasta: R.libre_hasta }
      : { error: (R && (R.paso || R.error)) || 'red', temporada: R && R.temporada };
    pintaPopCuenta();
  }).catch(function () { FOTO = { error: 'red' }; pintaPopCuenta(); });
}
/* guarda las redes elegidas (`[]` las quita todas) y dice cómo salió */
function cuentaRedes(elegidas) {
  return pedirRedes(elegidas).then(function (R) {
    if (R && R.guardadas) REDES_MIAS = R;
    pintaPopCuenta();
    if (R && R.error === 'tope') return 'Ya cambiaste tus redes muchas veces hoy: prueba mañana.';
    if (R && R.error === 'espera') return 'Espera un minuto y prueba de nuevo.';
    if (!R || !R.guardadas) return 'No pude guardar. Prueba de nuevo.';
    return '✓ Guardado. ' + (R.guardadas.length ? 'Tu perfil va a mostrar ' + R.guardadas.length +
      (R.guardadas.length === 1 ? ' red' : ' redes') : 'Tu perfil no muestra ninguna') +
      ' desde la próxima actualización (cada media hora).';
  }).catch(function () { return 'No pude guardar. Prueba de nuevo.'; });
}
/* «tu servidor»: durante la ventana libre se elige al toque; después, como es para toda la temporada, se confirma */
function cuentaServidor(sv) {
  // `''` es «ninguno» (07/10/2026): ya elegido sólo si contestó (`elegido`), y no se confirma porque no fija la temporada
  if (MISV && MISV.sv === sv && (sv || MISV.elegido)) return;
  if (sv && MISV && !MISV.libre) { MISV_EST = { pide: sv }; repintarMiServidor(); } else elegirMiServidor(sv);
}
function cuentaSalir() {
  desvincularAvisos();
  cerrarSesion();
  // ★ a quién seguías queda en el servidor, con tu cuenta: no en este dispositivo
  if (DC) { guardarSigo([]); marcarSigoSrv(false); ME_SIGUEN = null; }
  MISV = null;
  MISV_EST = {};
  MIFOTO = null;
  MIFOTO_EST = {};
  MIBATS = null;
  MIBATS_EST = {};
  olvidarVotos();
  // 🚪 (18/11/2026) y el «No pude entrar» de una vuelta anterior: con `lg:dc` guardado no se ve, pero al salir quedaba
  // a la vista encima de «Entrar con Discord», viejo y como si fuera de recién
  ENTRAR_ERR = '';
  YO = '';
  DC = null;
  guardarLS('lg:yo', null);
  guardarLS('lg:mira', null);
  guardarLS('lg:dc', null);
  // 🏛️ y si eras dueño de un socio (18/11/2026): panelsocio.js ya lo ata al id de la cuenta, pero no hace falta que la
  // pestaña lo siga diciendo de una cuenta que salió
  try { sessionStorage.removeItem('lg:socio'); } catch (e) { /* igual */ }
  pintaCuenta();
  pintaPopCuenta();
  pintaPaneles();
  pintaEncuestas();
  avisarAplausos();
}
/* 🗳️ LO QUE VOTASTE Y FELICITASTE ES DE TU CUENTA, NO DE ESTE DISPOSITIVO (18/11/2026). Sólo lo recuerda el navegador
   (`lg:votos`, `lg:aplausos`, `lg:aplausos-e`, `lg:ligavotos`), y «Salir» no lo borraba: en uno compartido el que
   entraba después leía «Votaste por <lo del anterior>», no podía votar el ×2 ni El Elegido esa semana y veía
   «Felicitaste» en lo que el otro aplaudió. En el ×2 y El Elegido, quien vuelve a entrar recupera su voto al tocar: el
   objeto contesta `ya_votaste` con él (ver `votar()` en social.js) */
function olvidarVotos() {
  ENC_MIO = {};
  ENC_EST = {};
  guardarLS('lg:votos', null);
  APLAUSOS.mios = {};
  APLAUSOS.miE = {};
  APLAUSOS.err = {};
  guardarLS('lg:aplausos', null);
  guardarLS('lg:aplausos-e', null);
  guardarLS('lg:ligavotos', null);
  guardarLS('lg:qg', null);
  window.UI_CUENTA = null;
}
/* olvidar todo lo de este dispositivo: quién sos y los ajustes */
function cuentaOlvidarTodo() {
  desvincularAvisos();
  cerrarSesion();
  guardarSigo([]);
  marcarSigoSrv(false);
  ME_SIGUEN = null;
  MISV = null;
  MISV_EST = {};
  MIFOTO = null;
  MIFOTO_EST = {};
  MIBATS = null;
  MIBATS_EST = {};
  olvidarVotos();
  ENTRAR_ERR = '';  // (18/11/2026, ver `cuentaSalir()`)
  AJ = {};
  YO = '';
  DC = null;
  guardarLS('lg:ajustes', null);
  guardarLS('lg:yo', null);
  guardarLS('lg:mira', null);
  guardarLS('lg:dc', null);
  // 🏛️ lo del panel del socio, también (18/11/2026, ver `cuentaSalir()`)
  try { sessionStorage.removeItem('lg:socio'); } catch (e) { /* igual */ }
  aplicarCalma();
  pintaCuenta();
  pintaPopCuenta();
  pintaPopAjustes();
  repintarHoras();
  pintaEncuestas();
  avisarAplausos();
  try { window.dispatchEvent(new Event('lg:ajustes')); } catch (e) { /* navegador viejo */ }
}
