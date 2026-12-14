// 🎯 La prueba de la dinámica del día (bot/dinamicas.js, 28/11/2026): la rotación de las siete, el azar repetible por día,
// cómo se cuentan los 🔥 (los propios y los de bots no, una rima por persona, «jaja» no participa), los mensajes dentro
// de los topes de Discord con la mención AFUERA de la caja, y la vuelta entera con un Discord de mentira: apagada no hace
// nada; antes de la apertura de DRA (21/12) no abre; a las 12 PM ET publica la de hoy SIN HILO (desde el 14/12 las rimas van
// en el chat del canal); al otro día a las 11 AM ET cuenta los mensajes del canal, da el Dragón Drop una vez; y a las 12 PM
// abre la siguiente.
import * as DIN from './dinamicas.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 600) : '')); }
};
const texto = (m) => V.textoV2(m);
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
// sábado 28/11/2026, 12:30 PM ET (17:30 UTC)
const SAB = Date.UTC(2026, 10, 28, 17, 30);
const H = 3600000;

// ── la rotación ──────────────────────────────────────────────────────────────────────────────────────────────────
ok(DIN.DIAS.map((d) => d.k).join() === 'doble,pluma,rima,completa,tema,punch,contesta', 'las siete, de domingo a sábado (la rotación de Dlx)');
ok(DIN.enET(SAB).dia === '2026-11-28' && DIN.enET(SAB).hora === 12 && DIN.enET(SAB).semana === 6, 'la hora y el día, en hora del este');
ok(DIN.deHoy(SAB).k === 'contesta' && DIN.deHoy(SAB + 2 * 24 * H).k === 'pluma', 'sábado Contéstale, lunes Pluma y Versos');
ok(DIN.deHoy(SAB).consigna === DIN.deHoy(SAB + 3 * H).consigna, 'el mismo día, la misma consigna');
const lun = DIN.deHoy(SAB + 2 * 24 * H);
const pal = lun.consigna.split('**').filter((x, i) => i % 2);
ok(pal.length === 4 && new Set(pal).size === 4, 'Pluma y Versos: cuatro palabras distintas', lun.consigna);
const semanas = new Set(Array.from({ length: 5 }, (_, i) => DIN.deHoy(SAB + 2 * 24 * H + i * 7 * 24 * H).consigna));
ok(semanas.size >= 4, 'y cambian de una semana a otra', [...semanas].join(' | '));

// ── contar ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const A = '400000000000000001', B = '400000000000000002', C = '400000000000000003', BOT = '400000000000000009';
const ms = [  // como los da Discord: el más nuevo primero
  { id: '900000000000000006', author: { id: C }, content: 'jaja', reactions: [{ emoji: { name: '🔥' }, count: 9 }] },
  { id: '900000000000000005', author: { id: A }, content: 'otra rima mía que suma menos fuego', reactions: [{ emoji: { name: '🔥' }, count: 1 }] },
  { id: '900000000000000004', author: { id: BOT, bot: true }, content: 'un mensaje del bot bastante largo', reactions: [] },
  { id: '900000000000000003', author: { id: B }, content: 'mi barra con las cuatro palabras', reactions: [{ emoji: { name: '🔥' }, count: 3 }] },
  { id: '900000000000000002', author: { id: A }, content: 'la rima de A, la primera de todas', reactions: [{ emoji: { name: '🔥' }, count: 4 }] },
];
let p = DIN.contar(ms);
ok(p.length === 2 && p[0].autor === A && p[0].n === 4 && p[1].autor === B, 'una rima por persona (la de más 🔥), sin bots ni «jaja»', JSON.stringify(p));
p = DIN.contar(ms, { '900000000000000002': [A, B], '900000000000000003': [A, C, B] });
ok(p[0].autor === B && p[0].n === 2 && p[1].autor === A && p[1].n === 1, 'los 🔥 propios no cuentan', JSON.stringify(p));
p = DIN.contar([{ id: '900000000000000012', author: { id: B }, content: 'empate pero llegó después', reactions: [{ emoji: { name: '🔥' }, count: 2 }] },
  { id: '900000000000000011', author: { id: A }, content: 'empate y llegó primero', reactions: [{ emoji: { name: '🔥' }, count: 2 }] }]);
ok(p[0].autor === A, 'empate: gana la que llegó primero');

// ── los mensajes ────────────────────────────────────────────────────────────────────────────────────────────────────
const IMG = { FRANJAS: { 'din-contesta': 'https://x.r2.dev/din.png', avisos: 'https://x.r2.dev/a.png' } };
let m = DIN.dinamicaMsg(DIN.deHoy(SAB), '500000000000000001', DIN.cierreDe(SAB), IMG);
ok(!entra(m) && texto(m).includes('Contéstale') && texto(m).includes('🔥') && V.piezas(m, 12)[0].items[0].media.url === 'https://x.r2.dev/din.png',
  'la de hoy: su franja, la consigna y cómo se gana, dentro de los topes', entra(m));
ok(V.piezas(m, 2).some((b) => b.url === 'https://discord.com/channels/' + DIN.GUILD + '/500000000000000001'), '«Escribir mi rima» lleva al hilo');
ok(!/—/.test(texto(m)) && m.allowed_mentions.parse.length === 0, 'sin rayas largas y sin sonarle a nadie');
const c = DIN.cierreDe(SAB);
ok(DIN.enET(c * 1000).dia === '2026-11-29' && DIN.enET(c * 1000).hora === DIN.CIERRA, 'cierra al otro día a las 11 AM ET', new Date(c * 1000).toISOString());
m = DIN.resultadoMsg(DIN.deHoy(SAB), [{ autor: A, n: 4 }, { autor: B, n: 3 }], '500000000000000001');
ok(m.components[0].type === 10 && m.components[0].content.includes('<@' + A + '>') && m.allowed_mentions.users.join() === A && !entra(m),
  'el resultado: la mención del que ganó AFUERA de la caja, y sólo le suena a él');
ok(texto(DIN.resultadoMsg(DIN.deHoy(SAB), [])).includes('nadie mandó'), 'sin rimas: lo dice, sin mencionar a nadie');

// ── la vuelta, con un Discord de mentira ────────────────────────────────────────────────────────────────────────────
{
  const est = new Map();
  const drops = [];
  const o = { env: { DISCORD_TOKEN: 'x' }, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null),
    guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))), dropDar: (q, origen) => { drops.push([q, origen]); return {}; } };
  const pedidos = [];
  const HILO = '700000000000000001', MSG = '600000000000000001';
  globalThis.fetch = async (u, op = {}) => {
    const r = String(u).replace('https://discord.com/api/v10', '');
    pedidos.push((op.method || 'GET') + ' ' + r);
    if (r.endsWith('/threads')) return new Response(JSON.stringify({ id: HILO }));
    if (op.method === 'POST' && r === '/channels/' + DIN.CANAL + '/messages') return new Response(JSON.stringify({ id: MSG }));
    if (r.startsWith('/channels/' + HILO + '/messages?')) return new Response(JSON.stringify(ms));
    // 💬 las rimas en el canal, después del mensaje de la dinámica
    if (r === '/channels/' + DIN.CANAL + '/messages?after=' + MSG + '&limit=100') return new Response(JSON.stringify(ms));
    if (r.includes('/reactions/')) {
      const id = r.split('/messages/')[1].split('/')[0];
      const votos = { '900000000000000002': [{ id: A }, { id: B }, { id: C }], '900000000000000003': [{ id: B }, { id: C }] };
      return new Response(JSON.stringify(votos[id] || []));
    }
    return new Response('{}');
  };
  let r = await DIN.vuelta(o, SAB);
  ok(r.apagada && !pedidos.length, 'apagada: no hace nada');
  r = await DIN.ruta(o, { accion: 'vista' }, SAB, IMG);
  ok(r.ok && r.semana.length === 7 && !pedidos.length && !r.medida.problemas.length, 'vista: la de hoy y la semana, sin publicar');
  est.set(DIN.ESTADO, { on: true, canal: DIN.CANAL });
  r = await DIN.vuelta(o, SAB, IMG);
  ok(!r.abre && !pedidos.length && DIN.ABRIR.desde === '2026-12-21', 'prendida, pero antes de la apertura de DRA (21/12): no abre', JSON.stringify(r));
  DIN.ABRIR.desde = '';
  r = await DIN.vuelta(o, SAB - H, IMG);
  ok(!r.abre && !pedidos.length, 'prendida, antes de las 12 PM ET: espera');
  r = await DIN.vuelta(o, SAB, IMG);
  ok(r.abre && r.abre.ok && pedidos.length === 1 && pedidos[0] === 'POST /channels/' + DIN.CANAL + '/messages',
    'a las 12 PM ET: publica la de hoy y NO abre hilo', pedidos.join(' · '));
  pedidos.length = 0;
  r = await DIN.vuelta(o, SAB + 2 * H, IMG);
  ok(!r.abre && !r.cierre && !pedidos.length, 'la misma tarde: nada más (una por día)');
  r = await DIN.vuelta(o, SAB + 21 * H, IMG); // domingo 9:30 AM ET
  ok(!r.cierre && !pedidos.length, 'al otro día antes de las 11 AM ET: sigue abierta');
  r = await DIN.vuelta(o, SAB + 23 * H, IMG); // domingo 11:30 AM ET
  const st = est.get(DIN.ESTADO);
  ok(r.cierre && r.cierre.ok && drops.length === 1 && drops[0][0] === A && drops[0][1] === 'dinamica:2026-11-28'
    && st.ult.ganador === A && st.ult.fuegos === 2 && !pedidos.some((x) => x.startsWith('PATCH'))
    && pedidos.includes('GET /channels/' + DIN.CANAL + '/messages?after=' + MSG + '&limit=100'),
  'a las 11 AM ET: cuenta las rimas del canal sin los 🔥 propios, gana A y su Dragón Drop (una vez); no hay hilo que cerrar', JSON.stringify(st.ult) + ' ' + pedidos.join(' · '));
  ok(!ms.some((x) => JSON.stringify(st).includes(x.content)), 'el estado guarda ids y números: ni una rima', JSON.stringify(st));
  ok(!r.abre, 'y la de hoy espera a las 12');
  pedidos.length = 0;
  r = await DIN.vuelta(o, SAB + 24 * H, IMG); // domingo 12:30 PM ET
  ok(r.abre && r.abre.ok && est.get(DIN.ESTADO).actual.k === 'doble' && drops.length === 1, 'a las 12 PM ET: la del domingo (Doble sentido), sin volver a pagar');
}

console.log(fallas ? `\n  🔴 dinamicas: ${fallas} mal, ${bien} bien\n` : `\n  ✅ dinamicas: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
