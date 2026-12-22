// 🔔 La prueba del panel de avisos de DRA (bot/pings.js, 15/12/2026): el panel entra en Discord y no suena nadie, el menú
// pone y saca sólo los roles de la lista, y «Listo» saca el temporal.
import * as PG from './pings.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 400) : '')); }
};
const p = PG.panelMsg();
const r = V.medir(p, { filasAdentro: true });
ok(!r.problemas.length && JSON.stringify(p.allowed_mentions) === '{"parse":[]}' && JSON.stringify(p).includes('pg:sel') && JSON.stringify(p).includes('pg:ok'),
  'el panel: entra en Discord, nadie suena, con el menú y «Listo»', r.problemas.join(', '));
const [A, B, C] = PG.PINGS.map((x) => x.id);
const c = PG.cambios([A, B, '999'], [B, C]);
ok(c.poner.join() === C && c.sacar.join() === A, 'el menú deja justo lo marcado: pone lo nuevo, saca lo desmarcado, y un rol ajeno no se toca', JSON.stringify(c));
ok(PG.cambios([A], ['999']).sacar.join() === A && !PG.cambios([A], ['999']).poner.length, 'un valor que no es de la lista no se pone');
ok(PG.misTxt([A]).includes('Anuncios') && PG.misTxt([]).includes('ningún'), 'lo que tiene cada uno, en palabras');
const pedidos = [];
globalThis.fetch = async (u, op = {}) => { pedidos.push([op.method, String(u).split('/').slice(-3).join('/')]); return new Response(null, { status: 204 }); };
const yo = { guild_id: PG.GUILD, member: { user: { id: '700000000000000001' }, roles: [A, PG.ROL_ELEGIR] }, data: { values: [B] } };
const t1 = await PG.accion({ DISCORD_TOKEN: 'x' }, yo, 'sel');
ok(pedidos.some((x) => x[0] === 'PUT' && x[1].endsWith(B)) && pedidos.some((x) => x[0] === 'DELETE' && x[1].endsWith(A)) && /Guardado/.test(t1),
  'marcar en el menú: pone y saca con la API', JSON.stringify(pedidos));
pedidos.length = 0;
const t2 = await PG.accion({ DISCORD_TOKEN: 'x' }, yo, 'ok');
ok(pedidos.length === 1 && pedidos[0][0] === 'DELETE' && pedidos[0][1].endsWith(PG.ROL_ELEGIR) && /Listo/.test(t2), '«Listo» saca sólo el rol temporal');
ok((await PG.accion({ DISCORD_TOKEN: 'x' }, Object.assign({}, yo, { guild_id: '1' }), 'sel')).includes('DRA'), 'fuera de DRA no hace nada');
const [H, M] = PG.GENERO.map((g) => g.id);
pedidos.length = 0;
const g1 = await PG.accion({ DISCORD_TOKEN: 'x' }, { guild_id: PG.GUILD, member: { user: { id: '700000000000000001' }, roles: [] }, data: { values: [M] } }, 'genero');
ok(/Mujer/.test(g1) && pedidos.length === 1 && pedidos[0][0] === 'PUT', 'hombre o mujer: quien no tiene ninguno lo elige');
pedidos.length = 0;
const g2 = await PG.accion({ DISCORD_TOKEN: 'x' }, { guild_id: PG.GUILD, member: { user: { id: '700000000000000001' }, roles: [M] }, data: { values: [H] } }, 'genero');
ok(/una sola vez/.test(g2) && pedidos.length === 0, 'y quien ya tiene uno no lo puede cambiar');
const [F1, F2] = PG.PERFIL.map((p) => p.id);
pedidos.length = 0;
await PG.accion({ DISCORD_TOKEN: 'x' }, { guild_id: PG.GUILD, member: { user: { id: '700000000000000001' }, roles: [F1, A] }, data: { values: [F2] } }, 'perfil');
ok(pedidos.some((x) => x[0] === 'PUT' && x[1].endsWith(F2)) && pedidos.some((x) => x[0] === 'DELETE' && x[1].endsWith(F1)) && !pedidos.some((x) => x[1].endsWith(A)),
  'el perfil se marca y se cambia, sin tocar los avisos', JSON.stringify(pedidos));
console.log(fallas ? `\n  🔴 avisos: ${fallas} mal, ${bien} bien\n` : `\n  ✅ avisos: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
