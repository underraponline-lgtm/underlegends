/* ════════════════════════════════════════════════════════════════════
   EL SERVICE WORKER DEL HUB. Existe para UNA cosa: los avisos de eventos.

   Es lo que recibe la notificación cuando la página está cerrada. La manda
   el vigía del Worker (`bot/avisos.js`) en cuanto un servidor anuncia un
   evento, cifrada para este dispositivo; el navegador la descifra y la
   entrega acá.

   ⚠️ NO INTERCEPTA NADA DE LA PAGINA. No hay `fetch` handler a propósito:
   con uno, cada visita al hub pasaría por acá, y un service worker con un
   bug puede dejar una página «cargando» para siempre en un teléfono ajeno.
   Sin él, el hub se comporta igual que antes de que existiera.

   ⚠️ LA HORA SE ESCRIBE ACA, AL MOSTRAR, y no en el Worker. El aviso trae
   el instante del evento; «empieza en 12 min» y «21:30» se arman con el
   reloj y el huso de este dispositivo — Dlx en hora del este, el resto de
   la Liga en la suya. Es la misma regla que la cuenta atrás del hub.
   ════════════════════════════════════════════════════════════════════ */
'use strict';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function hora(ms) {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// 📅 el día, para la hora nueva de una pausa (18/11/2026): siempre cae otro día —el objeto la pone sólo si es más de
// 18 h después del mensaje— y el aviso decía «sigue 9:30 p. m.», que se lee como hoy. Se calcula al recibirlo, como
// cuando(); con 'es' fijo, o un teléfono en inglés diría «Thursday»
function dia(ms) {
  var a = new Date(); a.setHours(0, 0, 0, 0);
  var b = new Date(ms); b.setHours(0, 0, 0, 0);
  var n = Math.round((b - a) / 86400000);
  return n === 0 ? 'hoy' : n === 1 ? 'mañana' : 'el ' + new Date(ms).toLocaleDateString('es', { weekday: 'long', day: 'numeric' });
}

function cuando(ms) {
  var m = Math.round((ms - Date.now()) / 60000);
  if (m > 1) {
    var h = Math.floor(m / 60), r = m % 60;
    var falta = h ? h + ' h' + (r ? ' ' + r + ' min' : '') : m + ' min';
    return 'empieza en ' + falta + ' (' + hora(ms) + ')';
  }
  if (m >= -5) return '¡empieza ahora!';
  return 'empezó a las ' + hora(ms);
}

function armar(d) {
  if (d.tipo === 'prueba') {
    return {
      titulo: '🔔 Avisos activados',
      cuerpo: 'Así te va a llegar cada evento de la Liga. Toca para abrir el hub.',
      url: '/freestyle-rap/avisos', tag: 'prueba',
    };
  }
  if (d.tipo === 'evento' || d.tipo === 'antes') {
    var linea = [d.svn || d.sv];
    if (d.ini) linea.push(cuando(d.ini));
    var extra = [d.mod, d.cup ? 'cupos: ' + d.cup : '', d.pre ? 'premio: ' + d.pre : '']
      .filter(Boolean).join(' · ');
    return {
      titulo: (d.tipo === 'antes' ? '⏰ ' : '🏆 ') + (d.t || 'Nuevo evento'),
      // ⏰ `mio` (22/12/2026, bot/anotado.js): a quien se anotó a ese evento, 15 minutos antes
      cuerpo: linea.filter(Boolean).join(' · ') + (d.mio ? '\nEstás en la lista' + (extra ? ' · ' + extra : '') : extra ? '\n' + extra : ''),
      url: d.url || '/', tag: 'ev' + (d.id || ''),
    };
  }
  // 🔴 EL EVENTO SE CANCELÓ (01/10/2026, Dlx: «B»). Con el mismo `tag` que su aviso: si todavía está en el
  // teléfono, lo reemplaza, y con `renotify` vuelve a sonar
  if (d.tipo === 'cancelado') {
    return {
      titulo: '❌ Cancelado: ' + (d.t || 'el evento'),
      cuerpo: [d.svn || d.sv, d.ini ? 'era a las ' + hora(d.ini) : ''].filter(Boolean).join(' · ') +
        (d.por === 'editado' ? '\nEl servidor lo marcó como cancelado.'
          : d.por === 'mensaje' ? '\nEl organizador avisó que se cancela.' : '\nEl servidor borró el anuncio.'),
      url: d.url || '/', tag: 'ev' + (d.id || ''),
    };
  }
  // ⏸ EN PAUSA / ⏰ SE ATRASÓ (07/10/2026): el organizador lo avisó después del anuncio. Con el mismo `tag` que su
  // aviso, como el cancelado: lo reemplaza en el teléfono
  if (d.tipo === 'estado') {
    const pausa = d.est === 'pausado';
    return {
      titulo: (pausa ? '⏸ En pausa: ' : d.mio ? '⏰ Cambió la hora: ' : '⏰ Se atrasó: ') + (d.t || 'el evento'),
      cuerpo: [d.svn || d.sv, d.nueva ? (pausa ? 'sigue ' + dia(d.nueva) + ' a las ' : 'ahora a las ') + hora(d.nueva) : ''].filter(Boolean).join(' · ') +
        (pausa ? '\nEl organizador avisó que sigue otro día.' : d.nueva ? '' : d.mio ? '\nTodavía sin hora nueva: mira el anuncio.' : '\nEl organizador avisó que empieza más tarde.'),
      url: d.url || '/', tag: 'ev' + (d.id || ''),
    };
  }
  // 🎤 TE TOCA (01/10/2026): «Sos el próximo» y después «¡Te toca!», con el mismo `tag` —el segundo reemplaza al
  // primero y vuelve a sonar— y la llave en Discord, que es donde está la llamada
  if (d.tipo === 'turno') {
    return { titulo: d.t || '🎤 ¡Te toca!', cuerpo: d.b || '', url: d.url || '/', tag: 'turno' + (d.id || '') };
  }
  // 🔑 LOS AVISOS DE CADA UNO: subiste de rango, desbloqueaste una tarjeta
  if (d.tipo === 'personal') {
    return { titulo: d.t || 'Liga Global', cuerpo: d.b || '', url: d.url || '/', tag: 'yo' + (d.id || '') };
  }
  return { titulo: 'Liga Global', cuerpo: d.t || 'Hay novedades en la Liga.', url: '/', tag: 'liga' };
}

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { t: e.data ? e.data.text() : '' }; }
  var n = armar(d);
  // 🔑 Y SE LE CUENTA A LA PAGINA, SI ESTA ABIERTA. Dlx, 25/09/2026: en su
  // Samsung llegó, en Opera GX de la compu no. Desde afuera «no llegó al
  // navegador» y «llegó y Windows la tapó» se ven igual; con este aviso
  // la página sabe cuál de las dos fue. Ver `probar()` en campana.js.
  var contar = self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(function (vs) {
      vs.forEach(function (v) { v.postMessage({ avisos: 'llego', tipo: d.tipo || '' }); });
    }).catch(function () {});
  // ⚠️ SIEMPRE SE MUESTRA ALGO. Los navegadores exigen una notificación
  // por cada push (`userVisibleOnly`); el que recibe y no muestra, a la
  // larga pierde el permiso.
  e.waitUntil(contar.then(function () { return self.registration.showNotification(n.titulo, {
    body: n.cuerpo,
    // 🐉 EL DRAGÓN DE UL, el logo que Dlx pidió para los avisos (25/09/2026):
    // blanco sobre un círculo oscuro, porque un logo blanco solo desaparece
    // en las notificaciones de fondo claro
    icon: '/aviso.png',
    // la insignia es la silueta blanca del mismo dragón: Android la pinta en
    // la barra de estado y sólo mira el alfa. ⚠️ Otro nombre que la de antes
    // (sólo «UL»): el navegador guarda estos íconos y no los vuelve a pedir
    badge: '/insignia-ul.png',
    // el mismo evento reemplaza su aviso en vez de apilar dos
    tag: n.tag,
    renotify: true,
    timestamp: d.ini || Date.now(),
    lang: 'es',
    data: { url: n.url },
  }); }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || '/';
  // 📊 cuántas notificaciones se tocan (13/12/2026, Dlx: «que cualquier cosa de la Liga sea trackeable»): a la tabla de
  // los toques, por adónde llevan (`push:eventos`, `push:discord`), nunca quién. Si falla, el clic abre igual
  try {
    var dest = url.indexOf('discord.com') >= 0 ? 'discord'
      : (String(url).replace(/^https?:\/\/[^/]+/, '').replace(/^\/(freestyle-rap\/)?#?\/?/, '').split(/[/?#]/)[0] || 'inicio');
    dest = dest.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'inicio';
    var c = {}; c['push:' + dest] = 1;
    fetch('/api/avisos/clics', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ c: c }), keepalive: true }).catch(function () {});
  } catch (x) { /* nada */ }
  // 👣 y la página sabe que vino de una notificación (25/12/2026): `?de=push-eventos`, como los botones del bot (`dc-…`).
  // Sin parámetro si ya trae uno; un `#/…` de los de antes queda igual, adentro del `#` no se lee
  try {
    var pg = new URL(url, self.location.origin);
    if (pg.origin === self.location.origin && !pg.searchParams.has('de') && !pg.hash) {
      pg.searchParams.set('de', 'push-' + (dest || 'inicio').slice(0, 24));
      url = pg.pathname + pg.search;
    }
  } catch (x) { /* la dirección de antes */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(function (ventanas) {
      // lo del hub se abre en la pestaña del hub, si hay una. ⚠️ Con red
      // de seguridad: `navigate()` falla en una pestaña que este service
      // worker no controla, y un clic que no abre nada es peor que una
      // pestaña de más.
      var abrir = function () { return self.clients.openWindow(url); };
      if (url.charAt(0) === '/' && ventanas.length && 'focus' in ventanas[0]) {
        var v = ventanas[0];
        return v.focus().then(function (w) {
          var x = w || v;
          return x.navigate ? x.navigate(url).catch(abrir) : abrir();
        }).catch(abrir);
      }
      // el anuncio, en Discord: en el teléfono abre la app si está
      return self.clients.openWindow(url);
    }));
});

function bytes(b64) {
  var s = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  var bin = atob(s), out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// 🔑 EL NAVEGADOR PUEDE CAMBIAR LA SUSCRIPCION POR SU CUENTA. Si nadie la
// vuelve a anotar, el Worker sigue mandando a la vieja y la persona deja
// de recibir sin haber tocado nada. `anterior` le dice al Worker cuál
// reemplazar, así se conservan los servidores que había elegido.
self.addEventListener('pushsubscriptionchange', function (e) {
  e.waitUntil((async function () {
    var vieja = e.oldSubscription;
    var nueva = e.newSubscription;
    if (!nueva) {
      var r = await fetch('/api/avisos/clave');
      var clave = (await r.json()).clave;
      nueva = await self.registration.pushManager.subscribe(
        { userVisibleOnly: true, applicationServerKey: bytes(clave) });
    }
    await fetch('/api/avisos/alta', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sub: nueva.toJSON(), anterior: vieja ? vieja.endpoint : '' }),
    });
  })());
});
