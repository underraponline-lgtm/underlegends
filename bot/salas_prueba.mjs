// 🎤 La prueba de las salas de cypher (bot/salas.js, 14/12/2026): el orden de llegada y el turno, el panel (dentro de los
// topes de Discord, sin que suene nadie), lo que puede el líder y lo que no, la votación por mayoría (sale y no puede volver
// por un rato) y que el permiso se saque solo. Con una base de verdad (node:sqlite) y un Discord de mentira.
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

// ── el orden ──────────────────────────────────────────────────────────────────────────────────────────────────────
let r = SA.reordenar([], 0, [{ q: B, t: 2 }, { q: A, t: 1 }]);
ok(r.orden.join() === [A, B].join() && r.turno === 0, 'el orden es el de llegada: el primero es el líder');
r = SA.reordenar([A, B, C], 1, [{ q: A, t: 1 }, { q: C, t: 3 }, { q: D, t: 9 }]);
ok(r.orden.join() === [A, C, D].join() && r.orden[r.turno] === C, 'si se va al que le tocaba, le toca al que seguía; el nuevo, al final', JSON.stringify(r));
ok(SA.limpio('【🎧】cypher intermedio') === 'cypher intermedio', 'el nombre del canal sin la decoración');
const vacio = SA.panelMsg({ nombre: 'cypher general', orden: [], nombres: {} });
ok(!entra(vacio) && V.textoV2(vacio).includes('Nadie en la sala'), 'la sala vacía: lo dice, sin botones');
const lleno = SA.panelMsg({ nombre: '【🎙️】cypher general', orden: [A, B, C], nombres: { [A]: 'Uno', [B]: 'Dos', [C]: 'Tres' }, turno: 1, limite: 6 });
ok(!entra(lleno) && V.textoV2(lleno).includes('Le toca a **Dos**') && JSON.stringify(lleno).includes('cyp:vot')
  && JSON.stringify(lleno.allowed_mentions) === '{"parse":[]}', 'el panel: a quién le toca, el líder, los botones y nadie suena', entra(lleno));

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
    if (ruta.startsWith('/guilds/') && ruta.includes('/members/') && (op.method || 'GET') === 'GET') return new Response(JSON.stringify({ roles: [] }));
    return new Response(JSON.stringify({ id: '720000000000000001' }));
  };
  ok((await SA.ciclo(o, { c: CANAL, gente: [] })).apagado === true, 'apagado: no publica nada hasta el OK');
  SA.PRENDIDO.si = true;
  const T = Date.UTC(2026, 11, 20, 2);
  const gente = [{ q: A, n: 'Uno', t: 1 }, { q: B, n: 'Dos', t: 2 }, { q: C, n: 'Tres', t: 3 }, { q: D, n: 'Cuatro', t: 4 }];
  r = await SA.ciclo(o, { c: CANAL, n: 'cypher general', gente }, T);
  ok(r.ok && r.gente === 4 && pedidos.some((p) => p[0] === 'POST' && p[1] === '/channels/' + CANAL + '/messages'), 'llega gente: el panel se publica en el chat del canal de voz');
  pedidos.length = 0;
  await SA.ciclo(o, { c: CANAL, n: 'cypher general', gente }, T + 1000);
  ok(pedidos.length === 1 && pedidos[0][0] === 'PATCH', 'el siguiente cambio EDITA el panel (no publica otro)');
  ok((await SA.accion(o, { accion: 'mez', canal: CANAL, quien: B }, T)).texto.includes('líder'), 'mezclar es del líder: otro no puede');
  ok((await SA.accion(o, { accion: 'sig', canal: CANAL, quien: A }, T)).texto.includes('Dos'), '«Siguiente» del líder: le toca a Dos');
  ok((await SA.accion(o, { accion: 'lim', canal: CANAL, quien: C, valor: '6' }, T)).texto.includes('líder'), 'el límite lo elige el líder');
  pedidos.length = 0;
  ok((await SA.accion(o, { accion: 'lim', canal: CANAL, quien: A, valor: '6' }, T)).texto.includes('6')
    && pedidos.some((p) => p[0] === 'PATCH' && p[1] === '/channels/' + CANAL && p[2].user_limit === 6), 'el líder pone el límite y el canal cambia');
  ok((await SA.accion(o, { accion: 'sig', canal: CANAL, quien: '799999999999999999' }, T)).texto.includes('Entra al canal'), 'quien no está en la sala no toca nada');
  // la votación: 4 en la sala, para sacar a D hacen falta 3 (la mayoría de los otros 3, y al menos 3)
  ok((await SA.accion(o, { accion: 'vot', canal: CANAL, quien: A, valor: D }, T)).texto.includes('1 de 3'), 'un voto: 1 de 3');
  ok((await SA.accion(o, { accion: 'vot', canal: CANAL, quien: A, valor: D }, T)).texto.includes('1 de 3'), 'votar dos veces no suma');
  ok((await SA.accion(o, { accion: 'vot', canal: CANAL, quien: D, valor: D }, T)).texto.includes('ti'), 'nadie se vota a sí mismo');
  await SA.accion(o, { accion: 'vot', canal: CANAL, quien: B, valor: D }, T);
  pedidos.length = 0;
  const fin = await SA.accion(o, { accion: 'vot', canal: CANAL, quien: C, valor: D }, T);
  ok(fin.texto.includes('sale') && pedidos.some((p) => p[0] === 'PATCH' && p[1].endsWith('/members/' + D) && p[2].channel_id === null)
    && pedidos.some((p) => p[0] === 'PUT' && p[1] === '/channels/' + CANAL + '/permissions/' + D), 'con la mayoría: lo desconecta y no puede volver a la sala', JSON.stringify(pedidos.map((p) => p.slice(0, 2))));
  pedidos.length = 0;
  ok((await SA.vuelta(o, T + 5 * 60000)) === 0 && (await SA.vuelta(o, T + (SA.BAN_MIN + 1) * 60000)) === 1
    && pedidos.some((p) => p[0] === 'DELETE' && p[1] === '/channels/' + CANAL + '/permissions/' + D), 'a los ' + SA.BAN_MIN + ' minutos vuelve a poder entrar (y no antes)');
  ok((await SA.accion(o, { accion: 'ayu', canal: CANAL, quien: B }, T)).texto.includes('staff'), '«Pedir ayuda» avisa al staff');
}

console.log(fallas ? `\n  🔴 salas: ${fallas} mal, ${bien} bien\n` : `\n  ✅ salas: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
