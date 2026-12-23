// 🎤 La prueba de las salas de cypher (bot/salas.js, 14/12/2026): el turno en el apodo («🎤 1 · Valen», sólo a quien le cambia
// y de vuelta al suyo al salir), el panel fijo (dentro de los topes de Discord, sin que suene nadie, publicado una vez), lo que
// puede el líder y lo que no, la votación por mayoría (sale y no puede volver por un rato) y que el permiso se saque solo.
// Con una base de verdad (node:sqlite) y un Discord de mentira.
import * as SA from './salas.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const [A, B, C, D] = ['700000000000000001', '700000000000000002', '700000000000000003', '700000000000000004'];
const CANAL = '710000000000000001';

// ── lo puro ───────────────────────────────────────────────────────────────────────────────────────────────────────
ok(SA.reordenar([], [{ q: B, t: 2 }, { q: A, t: 1 }]).join() === [A, B].join(), 'el orden es el de llegada: el primero es el líder');
ok(SA.reordenar([A, B, C], [{ q: A, t: 1 }, { q: C, t: 3 }, { q: D, t: 9 }]).join() === [A, C, D].join(), 'si alguien se va, los de atrás suben; el nuevo, al final');
ok(SA.APODO(1, 'Valen') === '🎤 1 · Valen' && [...SA.APODO(12, 'x'.repeat(60))].length <= 32, 'el apodo «🎤 1 · Valen», nunca más de 32');
ok(SA.sinTurno('🎤 3 · Dash') === 'Dash' && SA.sinTurno('🎤3 · Dash') === 'Dash' && SA.sinTurno('Dash') === 'Dash', 'el apodo sin el turno');
ok(SA.limpio('【🎧】cypher intermedio') === 'Cypher intermedio', 'el nombre del canal sin la decoración');
const deLados = (m) => { const r = V.medir(m, { filasAdentro: true }); return r.problemas.join(', '); };
const SALAS4 = [['【🔥】boombap 24/7', 'boombap'], ['【🎙️】doble tempo 24/7', 'tempo'], ['【🎧】drill 24/7', 'drill'], ['【🌱】mix 24/7', 'mix'], ['【🎤】cypher', 'cypher'], ['【🎤】cypher #2', 'cypher'], ['【🐉】cypher central', 'cypher'], ['【🎤】otra', 'mix']];
for (const [n, k] of SALAS4) {
  const p = SA.panelMsg({ nombre: n, limite: 6 }), t = JSON.stringify(p);
  ok(!deLados(p) && SA.estiloDe(n)[1] === k && t.includes('/p_sala_' + k + '-') && ['mez', 'sal', 'ayu', 'lim', 'vot'].every((a) => t.includes('"cyp:' + a + '"'))
    && JSON.stringify(p.allowed_mentions) === '{"parse":[]}' && /"value":"6"[^}]*}?,"default":true/.test(t) && t.match(/"default":true/g).length === 1,
  'el panel de «' + SA.limpio(n) + '»: su portada, las cinco funciones, el límite puesto y nadie suena', deLados(p) || t);
}
ok(new Set(SA.ESTILOS.map((e) => e[2])).size === 6 && new Set(Object.values(SA.SALAS)).size === 4 && SA.SALA === SA.SALAS.boombap, 'cuatro salas 24/7, las libres y la central, seis colores');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
  const o = { sql, env: { DISCORD_TOKEN: 'x' } };
  const pedidos = [];
  globalThis.fetch = async (u, op = {}) => {
    const ruta = String(u).replace('https://discord.com/api/v10', '');
    pedidos.push([(op.method || 'GET'), ruta, op.body ? JSON.parse(op.body) : null]);
    if (ruta.includes('/members/') && (op.method || 'GET') === 'GET') return new Response(JSON.stringify({ roles: [] }));
    return new Response(JSON.stringify({ id: '720000000000000001' }));
  };
  const apodosDe = () => Object.fromEntries(pedidos.filter((p) => p[0] === 'PATCH' && p[1].includes('/members/') && p[2] && 'nick' in p[2])
    .map((p) => [p[1].split('/').pop(), p[2].nick]));
  SA.PRENDIDO.si = false;
  ok((await SA.ciclo(o, { c: CANAL, gente: [] })).apagado === true, 'con el interruptor apagado no toca nada');
  SA.PRENDIDO.si = true;
  const T = Date.UTC(2026, 11, 20, 2);
  const gente = [{ q: A, n: 'Uno', k: '', t: 1 }, { q: B, n: 'Dos', k: 'Doscito', t: 2 }, { q: C, n: 'Tres', k: '🎤 7 · Trecito', t: 3 }, { q: D, n: 'Cuatro', t: 4 }];
  const r = await SA.ciclo(o, { c: CANAL, n: 'cypher general', gente }, T);
  let ap = apodosDe();
  ok(r.ok && ap[A] === '🎤 1 · Uno' && ap[B] === '🎤 2 · Doscito' && ap[C] === '🎤 3 · Trecito' && ap[D] === '🎤 4 · Cuatro',
    'al entrar: cada uno con su número en el apodo (sobre su apodo de siempre)', JSON.stringify(ap));
  ok(pedidos.filter((p) => p[0] === 'POST' && p[1] === '/channels/' + CANAL + '/messages').length === 1, 'el panel se publica una vez');
  pedidos.length = 0;
  await SA.ciclo(o, { c: CANAL, n: 'cypher general', gente }, T + 1000);
  ok(pedidos.length === 0, 'si nada cambió, no se toca nada (ni apodos ni panel)', JSON.stringify(pedidos.map((p) => p.slice(0, 2))));
  pedidos.length = 0;
  const rp = await SA.ciclo(o, { c: CANAL, n: '【🎧】drill 24/7', gente: [], panel: true }, T + 1500);
  ok(rp.panel === 200 && pedidos.length === 1 && pedidos[0][0] === 'PATCH' && pedidos[0][1].includes('/channels/' + CANAL + '/messages/') && JSON.stringify(pedidos[0][2]).includes('p_sala_drill'),
    'poner al día el panel: edita el que hay y no le toca el turno a nadie', JSON.stringify(pedidos.map((p) => p.slice(0, 2))));
  pedidos.length = 0;
  await SA.ciclo(o, { c: CANAL, n: 'cypher general', gente: gente.filter((g) => g.q !== B) }, T + 2000);
  ap = apodosDe();
  ok(ap[B] === 'Doscito' && ap[C] === '🎤 2 · Trecito' && ap[D] === '🎤 3 · Cuatro' && !(A in ap),
    'se va el 2: recupera su apodo, los de atrás suben y al 1 no se lo toca', JSON.stringify(ap));
  ok(!pedidos.some((p) => p[0] !== 'PATCH' || !p[1].includes('/members/')), 'el panel no se edita con las entradas y salidas');
  await SA.ciclo(o, { c: CANAL, n: 'cypher general', gente }, T + 3000);   // vuelve el 2: al final
  ok((await SA.accion(o, { accion: 'mez', canal: CANAL, quien: B }, T)).texto.includes('líder'), 'mezclar es del líder: otro no puede');
  ok((await SA.accion(o, { accion: 'lim', canal: CANAL, quien: C, valor: '6' }, T)).texto.includes('líder'), 'el límite lo elige el líder');
  pedidos.length = 0;
  ok((await SA.accion(o, { accion: 'lim', canal: CANAL, quien: A, valor: '6' }, T)).texto.includes('6')
    && pedidos.some((p) => p[0] === 'PATCH' && p[1] === '/channels/' + CANAL && p[2].user_limit === 6), 'el líder pone el límite y el canal cambia');
  pedidos.length = 0;
  ok((await SA.accion(o, { accion: 'sal', canal: CANAL, quien: A }, T)).texto.includes('🎤 4') && apodosDe()[A] === '🎤 4 · Uno',
    '«Saltar mi turno»: pasa al final y su apodo lo dice', JSON.stringify(apodosDe()));
  ok((await SA.accion(o, { accion: 'sal', canal: CANAL, quien: '799999999999999999' }, T)).texto.includes('Entra al canal'), 'quien no está en la sala no toca nada');
  // la votación: 4 en la sala, para sacar a D hacen falta 3 (la mayoría de los otros 3, y al menos 3)
  ok((await SA.accion(o, { accion: 'vot', canal: CANAL, quien: A, valor: D }, T)).texto.includes('1 de 3'), 'un voto: 1 de 3');
  ok((await SA.accion(o, { accion: 'vot', canal: CANAL, quien: A, valor: D }, T)).texto.includes('1 de 3'), 'votar dos veces no suma');
  ok((await SA.accion(o, { accion: 'vot', canal: CANAL, quien: D, valor: D }, T)).texto.includes('ti'), 'nadie se vota a sí mismo');
  await SA.accion(o, { accion: 'vot', canal: CANAL, quien: B, valor: D }, T);
  pedidos.length = 0;
  const fin = await SA.accion(o, { accion: 'vot', canal: CANAL, quien: C, valor: D }, T);
  ok(fin.texto.includes('sale') && pedidos.some((p) => p[0] === 'PATCH' && p[1].endsWith('/members/' + D) && p[2].channel_id === null)
    && pedidos.some((p) => p[0] === 'PUT' && p[1] === '/channels/' + CANAL + '/permissions/' + D), 'con la mayoría: lo desconecta y no puede volver a la sala');
  pedidos.length = 0;
  ok((await SA.vuelta(o, T + 5 * 60000)) === 0 && (await SA.vuelta(o, T + (SA.BAN_MIN + 1) * 60000)) === 1
    && pedidos.some((p) => p[0] === 'DELETE' && p[1] === '/channels/' + CANAL + '/permissions/' + D), 'a los ' + SA.BAN_MIN + ' minutos vuelve a poder entrar (y no antes)');
  ok((await SA.accion(o, { accion: 'ayu', canal: CANAL, quien: B }, T)).texto.includes('staff'), '«Pedir ayuda» avisa al staff');

  // ── ⬇️ el panel baja solo (22/12/2026): sólo cuando ENTRA alguien, está tapado y ya tiene un rato
  const snow = (t, n = 0) => String((BigInt(t - 1420070400000) << 22n) + BigInt(n));
  const C2 = '710000000000000002', min = 60000;
  let debajo = 0, publica = true, k = 0, reloj = T;
  globalThis.fetch = async (u, op = {}) => {
    const ruta = String(u).replace('https://discord.com/api/v10', ''), met = op.method || 'GET';
    pedidos.push([met, ruta, op.body ? JSON.parse(op.body) : null]);
    if (met === 'GET' && ruta.includes('/messages?after=')) return new Response(JSON.stringify(Array.from({ length: Math.min(debajo, SA.TAPADO) }, (_, i) => ({ id: String(i) }))));
    if (met === 'POST') return publica ? new Response(JSON.stringify({ id: snow(reloj, ++k) })) : new Response('{}', { status: 500 });
    return new Response(met === 'DELETE' ? null : '{}', { status: met === 'DELETE' ? 204 : 200 });
  };
  const deSala = () => pedidos.filter((p) => p[1].startsWith('/channels/' + C2)).map((p) => p[0]).join();
  const pasa = async (g, t) => { reloj = t; pedidos.length = 0; return SA.ciclo(o, { c: C2, n: 'boombap 24/7', gente: g }, t); };
  const [gA, gB, gC, gD] = [A, B, C, D].map((q, i) => ({ q, n: 'M' + i, k: '', t: i + 1 }));
  const msgDe = () => db.prepare('SELECT msg FROM sala WHERE canal = ?').get(C2).msg;
  ok(SA.horaDe(snow(T)) === T && SA.horaDe('') === 0, 'la hora de un mensaje sale de su ID');
  await pasa([gA], T);
  const primero = msgDe();
  debajo = 9;
  ok(!(await pasa([gA, gB], T + 5 * min)).bajo && deSala() === '', 'panel de hace 5 minutos: ni se mira, aunque esté tapado', deSala());
  ok(!(await pasa([gA], T + 30 * min)).bajo && deSala() === '', 'cuando alguien SALE no se mira', deSala());
  debajo = SA.TAPADO - 1;
  ok(!(await pasa([gA, gB], T + 31 * min)).bajo && deSala() === 'GET' && msgDe() === primero, 'entra alguien y casi no hay nada debajo: una lectura y queda donde está', deSala());
  debajo = SA.TAPADO; publica = false;
  ok(!(await pasa([gA, gB, gC], T + 32 * min)).bajo && deSala() === 'GET,POST' && msgDe() === primero, 'si Discord no deja publicar, no se borra el que estaba', deSala());
  publica = true;
  const b = await pasa([gA, gB, gC, gD], T + 33 * min);
  const post = pedidos.find((p) => p[0] === 'POST');
  ok(b.bajo && deSala() === 'GET,POST,DELETE' && pedidos.some((p) => p[0] === 'DELETE' && p[1].endsWith('/' + primero)) && msgDe() !== primero,
    'tapado y entra alguien: uno nuevo al final y afuera el viejo', deSala());
  ok(post && (post[2].flags & (1 << 12)) && (post[2].flags & (1 << 15)) && JSON.stringify(post[2].allowed_mentions) === '{"parse":[]}' && JSON.stringify(post[2]).includes('cyp:mez'),
    'y sale sin aviso ni menciones, con sus botones', post && post[2].flags);
  // un botón que tarda no devuelve el panel viejo: la sala se leyó antes de que bajara y se guarda después
  const segundo = msgDe();
  await pasa([gA, gB, gC], T + 60 * min);
  const antesFetch = globalThis.fetch;
  let suelta; const espera = new Promise((x) => { suelta = x; });
  globalThis.fetch = async (u, op = {}) => { if (String(u).includes('/members/') && op.method === 'PATCH') await espera; return antesFetch(u, op); };
  const lento = SA.accion(o, { accion: 'sal', canal: C2, quien: A }, T + 61 * min);
  globalThis.fetch = antesFetch; reloj = T + 61 * min;
  ok(await SA.bajar(o, { canal: C2, nombre: 'boombap 24/7', orden: [A, B, C], nombres: {}, limite: 0 }, T + 61 * min), 'baja mientras un botón está a medias');
  const tercero = msgDe();
  suelta(); await lento;
  ok(tercero !== segundo && msgDe() === tercero, 'el botón que terminó después no devolvió el panel viejo', msgDe());
}

// ── ⏰ la cuenta atrás de DRA (bot/cuenta_atras.js) ─────────────────────────────────────────────────────────────────
const CA = await import('./cuenta_atras.js');
const fs = await import('node:fs');
const dia = 86400000, hora = 3600000;
ok(CA.nombreCuenta(CA.FIN - 17.4 * dia) === '〢⏰〉dias restantes 17' && CA.nombreCuenta(CA.FIN - 1.2 * dia) === '〢⏰〉dias restantes 1',
  'la cuenta atrás: días mientras falte más de uno');
ok(CA.nombreCuenta(CA.FIN - 5.5 * hora) === '〢⏰〉horas restantes 5' && CA.nombreCuenta(CA.FIN - 23 * 60000) === '〢⏰〉minutos restantes 25'
  && CA.nombreCuenta(CA.FIN - 1000) === '〢⏰〉minutos restantes 5' && CA.nombreCuenta(CA.FIN + 1) === '〢⏰〉temporada terminada',
  'después horas, la última hora de a 5 minutos, y al final «temporada terminada»');
const fin = /FECHAS = \{'t1': \('[0-9-]+', '([0-9-]+)'\)\}/.exec(fs.readFileSync(new URL('../comun/temporada.py', import.meta.url), 'utf8'));
ok(fin && new Date(CA.FIN - 5 * hora - 1).toISOString().slice(0, 10) === fin[1], 'el fin es el de comun/temporada.py (la medianoche ET de ese día)', fin && fin[1]);
let mins = new Set();
for (let t = CA.FIN - hora + 60000; t < CA.FIN; t += 60000) mins.add(CA.nombreCuenta(t));
ok(mins.size <= 12, 'la última hora cambia como mucho cada 5 minutos (Discord deja 2 cada 10)', mins.size);

console.log(fallas ? `\n  🔴 salas: ${fallas} mal, ${bien} bien\n` : `\n  ✅ salas: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
