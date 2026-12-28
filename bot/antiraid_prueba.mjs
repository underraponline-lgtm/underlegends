// 🛡️ LAS PRUEBAS DEL ANTI-RAID (18/10/2026). Primero lo puro de `bot/antiraid.js`; después la vuelta de cada minuto
// sobre el objeto de verdad (SQLite de Node, Discord falso) con lo que pasó en DDF el 17/10: una cuenta común con el
// rol «BOT» que expulsa a 49 en cinco minutos.
//
//     node bot/antiraid_prueba.mjs
import * as AR from './antiraid.js';
// 🧱 el panel va en V2 desde el 20/11/2026: el texto que se ve, las piezas de un tipo y los topes (bot/vista.js)
import { textoV2 as TX, piezas as PZ, medir as MEDIR } from './vista.js';

let fallas = 0;
const ok = (c, que, extra) => {
  if (c) console.log('  ✅ ' + que);
  else { fallas++; console.log('  ❌ ' + que + (extra ? '\n     ' + String(extra).slice(0, 400) : '')); }
};
const T = Date.parse('2026-10-17T22:49:00-04:00');
const sf = (t) => AR.snowflakeDe(t);

// ── lo puro ──────────────────────────────────────────────────────────────────────────────────────────────────────────
ok(AR.instante(sf(T)) === T, 'un snowflake vuelve al mismo instante');
ok(AR.oleada([[T - 3 * 60e3, 500], [T, 505]], T) === null && AR.oleada([[T - 3 * 60e3, 500], [T, 512]], T).entraron === 12,
  'oleada: 5 de más no es nada, 12 en tres minutos sí (el piso es 10)');
ok(AR.oleada([[T - 3 * 60e3, 2000], [T, 2030]], T) === null && !!AR.oleada([[T - 3 * 60e3, 2000], [T, 2040]], T),
  'oleada: en un servidor grande el umbral es el 2 % (40 de 2.000)');
ok(AR.oleada([[T, 500]], T) === null && AR.oleada([[T - 30e3, 400], [T, 500]], T) === null,
  'oleada: sin una muestra de hace 2 a 4 minutos no se compara');

const PELIG = new Set(['77']);
const U = { 9: { bot: false, username: 'jockiemusic.helper', global_name: 'Jockie Music (Helper)' }, 8: { bot: false, username: 'dominick' },
  5: { bot: true, username: 'mee6' } };
const dar = (id, quien, a, rol) => ({ id: sf(id), user_id: quien, target_id: a, action_type: 25,
  changes: [{ key: '$add', new_value: [{ id: rol, name: rol === '77' ? 'BOT' : 'Fan' }] }] });
ok(AR.riesgos([dar(T, '8', '9', '77')], U, PELIG, '1').map((r) => r.tipo + r.objetivo).join() === 'rol9',
  'un rol con permisos de expulsar a una cuenta que NO es un bot: aviso (lo de DDF)');
ok(AR.riesgos([dar(T, '8', '5', '77'), dar(T, '8', '9', '12')], U, PELIG, '1').length === 0,
  'el mismo rol a un bot de verdad, o un rol sin peligro a una persona: nada');
const echa = (n, quien, cada = 6e3, tipo = 20) => Array.from({ length: n }, (_, k) => ({ id: sf(T + k * cada), user_id: quien,
  target_id: String(100 + k), action_type: tipo }));
ok(AR.riesgos(echa(5, '9'), U, PELIG, '1').map((r) => r.tipo + r.n).join() === 'masivo5', 'cinco expulsiones en medio minuto: en masa');
ok(AR.riesgos(echa(5, '9', 60e3), U, PELIG, '1').length === 0, 'cinco en cinco minutos: no (la ventana es de 3)');
ok(AR.riesgos(echa(5, '1'), U, PELIG, '1').length === 0, 'lo que hace el propio bot no cuenta');
{
  // 🔓 28/12/2026: Drako vuelve a contar como cualquiera, desde el corte. Lo de antes, cuando se lo ignoraba, no se castiga
  const D = '1462602972197556237', H = AR.IGNORADO_HASTA[D];
  const de = (t0) => AR.riesgos(Array.from({ length: 5 }, (_, k) => ({ id: sf(t0 + k * 6e3), user_id: D, target_id: String(100 + k), action_type: 20 })), U, PELIG, '1');
  ok(!AR.IGNORAR.has(D) && de(H).map((r) => r.tipo + r.n).join() === 'masivo5', 'Lil Drako cuenta como cualquiera desde el 28/12');
  ok(de(H - 60e3).length === 0, 'y lo que hizo antes, mientras se lo ignoraba, no');
}
ok(AR.riesgos(echa(3, '8', 10e3, 12), U, PELIG, '1').map((r) => r.tipo).join() === 'borra', 'tres canales borrados seguidos: aviso');
ok(AR.riesgos([{ id: sf(T), user_id: '8', action_type: 21, options: { members_removed: '40' } }], U, PELIG, '1')
  .map((r) => r.tipo + r.n).join() === 'masivo40', 'una purga de 40: en masa, en una sola entrada');
const perm = (antes, despues, rol = '200') => ({ id: sf(T), user_id: '8', target_id: rol, action_type: 31,
  changes: [{ key: 'permissions', old_value: String(antes), new_value: String(despues) }] });
ok(AR.riesgos([perm(1024, 1024 | 8, '300')], U, PELIG, '1').map((r) => r.tipo + r.rol).join() === 'permiso300'
  && AR.riesgos([perm(8, 8 | 1024)], U, PELIG, '1').length === 0 && AR.riesgos([perm(0, 2048)], U, PELIG, '1').length === 0,
'un rol que GANA Administrador: aviso; uno que ya lo tenía, o que gana algo inocente: nada');
ok(AR.riesgos([{ id: sf(T), user_id: '8', target_id: '5', action_type: 28 }], U, PELIG, '1').map((r) => r.tipo).join() === 'bot',
  'se agregó un bot: aviso (informativo)');

const av = AR.aviso('300', { tipo: 'rol', quien: '8', objetivo: '9', rol: 'BOT' }, U);
const ids = av.components[0].components.map((b) => b.custom_id);
ok(ids.join() === 'ar:x:roles:300:9:8.9,ar:x:cerrar:300::8.9,ar:x:ok:300::8.9' && /no es un bot/.test(av.embeds[0].description)
  && /Jockie Music \(Helper\)/.test(av.embeds[0].description) && av.allowed_mentions.parse.length === 0,
'el aviso nombra a los dos, no menciona a nadie, y trae «sacarle los roles», «cerrar» y «ya lo vimos»');
ok(ids.every((x) => x.length <= 100), 'los custom_id entran en los 100 caracteres de Discord');
const largo = AR.aviso('300000000000000001', { tipo: 'rol', quien: '800000000000000008', objetivo: '900000000000000009', rol: 'X' }, U);
ok(largo.components[0].components.every((b) => b.custom_id.length <= 100), 'también con IDs de 18 cifras y los dos nombrados al final');

// ── la pasada de bugs del 19/10/2026: lo puro ──
const avF = AR.aviso('300', { tipo: 'masivo', quien: '8', n: 7 }, { 8: { username: 'x_y', global_name: '**ADMIN** [Soporte](https://mal.example)' } });
ok(!/\*\*ADMIN\*\*/.test(avF.embeds[0].description) && avF.embeds[0].description.includes('\\[Soporte\\](')
  && avF.embeds[0].description.includes('@x\\_y'), 'un nombre con formato no se dibuja en negrita ni como link', avF.embeds[0].description);
const crea = { id: sf(T), user_id: '8', target_id: '400', action_type: 30,
  changes: [{ key: 'name', new_value: 'Ayudante' }, { key: 'permissions', new_value: '8' }] };
const rs5 = AR.riesgos([crea, dar(T + 1000, '8', '9', '400')], U, PELIG, '1');
ok(rs5.map((r) => r.tipo).sort().join() === 'permiso,rol' && rs5.find((r) => r.tipo === 'permiso').nuevo
  && /creó el rol/.test(AR.aviso('300', rs5.find((r) => r.tipo === 'permiso'), U).embeds[0].description),
'un rol CREADO con Administrador avisa, y dárselo enseguida a una cuenta que no es un bot también', rs5.map((r) => r.tipo).join());
ok(AR.accionAuto({ tipo: 'masivo', quien: '5', n: 9 }, U) === null && AR.accionAuto({ tipo: 'masivo', quien: '9', n: 9 }, U).uid === '9'
  && AR.accionAuto({ tipo: 'rol', quien: '8', objetivo: '9' }, U).de === '8' && AR.accionAuto({ tipo: 'rol', quien: '8', objetivo: '9', viejo: true }, U) === null,
'AUTOMÁTICO no le saca los roles a un bot que expulsa (otro anti-raid), no actúa sobre lo viejo, y el rol recuerda quién lo dio');
ok(!/actúa AUTOMÁTICO/.test(AR.aviso('300', { tipo: 'masivo', quien: '5', n: 9 }, U, true).embeds[0].footer.text)
  && /actúa AUTOMÁTICO/.test(AR.aviso('300', { tipo: 'masivo', quien: '9', n: 9 }, U, true).embeds[0].footer.text),
'el pie del aviso dice la verdad: «actúa AUTOMÁTICO» sólo cuando va a actuar');

// ── la pasada del 29/11/2026: webhooks, canales y aislamientos en masa, el raid de Discord y el rol de un bot nuevo ──
const tipoN = (rs) => rs.map((r) => r.tipo + (r.n || '')).sort().join();
ok(tipoN(AR.riesgos(echa(3, '9', 10e3, 50), U, PELIG, '1')) === 'webhooks3' && AR.riesgos(echa(2, '9', 10e3, 50), U, PELIG, '1').length === 0,
  'tres webhooks creados seguidos: aviso; dos, no (un bot de música o de anuncios crea uno o dos)');
ok(tipoN(AR.riesgos(echa(5, '9', 10e3, 10), U, PELIG, '1')) === 'crea5' && AR.riesgos(echa(4, '9', 10e3, 10), U, PELIG, '1').length === 0,
  'cinco canales creados seguidos: aviso (el «nuke» que llena el servidor de canales); cuatro, no');
const aisla = (n, quien) => echa(n, quien, 6e3, 24).map((e) => ({ ...e, changes: [{ key: 'communication_disabled_until', new_value: '2026-10-18T03:00:00Z' }] }));
const apodo = echa(6, '9', 6e3, 24).map((e) => ({ ...e, changes: [{ key: 'nick', new_value: 'x' }] }));
ok(tipoN(AR.riesgos(aisla(5, '9'), U, PELIG, '1')) === 'aisla5' && AR.riesgos(apodo, U, PELIG, '1').length === 0
  && tipoN(AR.riesgos(echa(5, '9', 6e3, 24).map((e) => ({ ...e, to: 1 })), U, PELIG, '1')) === 'aisla5',
'cinco aislamientos seguidos: aviso; seis cambios de apodo, no; y los aislamientos guardados entre vueltas (`to`) cuentan');
// el rol «manejado» de un bot agregado: va adentro del aviso del bot, no como «creó un rol peligroso»
const rolBot = (quien, t = T) => ({ id: sf(t), user_id: quien, target_id: '450', action_type: 30, changes: [{ key: 'permissions', new_value: '8' }] });
const alta = { id: sf(T + 2000), user_id: '8', target_id: '5', action_type: 28 };
const rb = AR.riesgos([rolBot('8'), alta], U, PELIG, '1');
const rb2 = AR.riesgos([alta, rolBot('5', T + 2500)], U, PELIG, '1');
const rb3 = AR.riesgos([rolBot('8', T - 5 * 60e3), alta], U, PELIG, '1');
ok(rb.length === 1 && rb[0].tipo === 'bot' && rb[0].peligroso && rb2.length === 1 && rb2[0].peligroso
  && tipoN(rb3) === 'bot,permiso' && !rb3.find((r) => r.tipo === 'bot').peligroso,
'agregar un bot con Administrador: UN aviso, el del bot «con permisos peligrosos» (lo cree quien lo agregó o el bot); un rol de hace 5 minutos no se junta', JSON.stringify([rb, rb3]));
ok(/permisos peligrosos/.test(AR.aviso('300', rb[0], U).embeds[0].title) && AR.accionAuto(rb[0], U) === null,
  'el aviso del bot lo dice en el título, y AUTOMÁTICO no le saca los roles a quien lo agregó');
const avH = AR.aviso('300', { tipo: 'webhooks', quien: '9', n: 4 }, U);
ok(avH.components[0].components.map((b) => b.custom_id.split(':')[2]).join() === 'hooks,roles,cerrar,ok'
  && avH.components[0].components.every((b) => b.custom_id.length <= 100) && /@everyone/.test(avH.embeds[0].description),
'el aviso de webhooks trae «Borrar sus webhooks», «Sacarle los roles», «Cerrar» y «Ya lo vimos»');
const avR = AR.aviso('300', { tipo: 'raid', dm: false, rol: 'raid@1' }, U);
const avD = AR.aviso('300', { tipo: 'raid', dm: true, rol: 'dm@1' }, U);
ok(/detectó un raid/.test(avR.embeds[0].title) && /mensaje directo/.test(avD.embeds[0].title)
  && avR.components[0].components.map((b) => b.custom_id.split(':')[2]).join() === 'cerrar,ok'
  && AR.accionAuto({ tipo: 'raid' }).que === 'cerrar' && AR.claveAviso({ tipo: 'raid', rol: 'raid@1' }) !== AR.claveAviso({ tipo: 'raid', rol: 'raid@2' }),
'el raid que detecta Discord: su aviso con «Cerrar», AUTOMÁTICO cierra, y cada detección es un aviso distinto');
ok(['crea', 'webhooks', 'aisla'].every((t) => AR.accionAuto({ tipo: t, quien: '9', n: 9 }, U).uid === '9' && AR.accionAuto({ tipo: t, quien: '5', n: 9 }, U) === null),
  'con canales, webhooks o aislamientos en masa AUTOMÁTICO le saca los roles a quien lo hace, salvo que sea un bot');

// ── 🧨 el anti-nuke del 29/11/2026: la ventana de 10 minutos y lo nuevo que se vigila ──
ok(tipoN(AR.riesgos(echa(4, '9', 150e3, 12), U, PELIG, '1')) === 'borra4' && AR.riesgos(echa(3, '9', 240e3, 12), U, PELIG, '1').length === 0
  && AR.riesgos(echa(2, '9', 5e3, 12), U, PELIG, '1').length === 0,
'despacito no se escapa: 4 canales borrados en 8 minutos avisan; 3 en 8 minutos o 2 seguidos (un accidente), no');
ok(tipoN(AR.riesgos(echa(8, '9', 70e3, 22), U, PELIG, '1')) === 'masivo8' && AR.riesgos(echa(7, '9', 80e3, 22), U, PELIG, '1').length === 0,
  '8 baneos en 10 minutos avisan aunque nunca haya 5 en 3; 7, no');
ok(AR.riesgos(echa(5, '9', 10e3, 30), U, PELIG, '1').length === 0, '🎨 cinco roles creados sin permisos (rediseñar el servidor): nada');
{
  const conPerm = echa(5, '9', 10e3, 30).map((e) => ({ ...e, changes: [{ key: 'permissions', new_value: String(1n << 28n) }] }));
  ok(AR.riesgos(conPerm, U, PELIG, '1').some((r) => r.tipo === 'creaRol' && r.n === 5), 'cinco roles creados con un permiso grave (gestionar roles): aviso');
  const soloHooks = echa(5, '9', 10e3, 30).map((e) => ({ ...e, changes: [{ key: 'permissions', new_value: String(1n << 29n) }] }));
  ok(!AR.riesgos(soloHooks, U, PELIG, '1').some((r) => r.tipo === 'creaRol'), 'con sólo webhooks no es grave: nada');
  ok(AR.IGNORAR.size === 0, '🔓 nadie queda ignorado en todos los servidores');
}
const saca = (k, rol = '77', a = '9') => ({ id: sf(T + k * 30e3), user_id: a, target_id: String(700 + k), action_type: 25,
  changes: [{ key: '$remove', new_value: [{ id: rol, name: 'Mod' }] }] });
ok(tipoN(AR.riesgos([saca(0), saca(1), saca(2)], U, PELIG, '1')) === 'quita3'
  && AR.riesgos([saca(0, '12'), saca(1, '12'), saca(2, '12')], U, PELIG, '1').length === 0,
'sacarle el rol de staff a tres personas: aviso (desarmar al staff); sacar un rol sin peligro, no');
ok(tipoN(AR.riesgos(echa(5, '9', 20e3, 62), U, PELIG, '1')) === 'emojis5', 'cinco emojis borrados: aviso');
const sb = AR.riesgos([{ id: sf(T), user_id: '9', target_id: '5', action_type: 20 }], U, PELIG, '1');
ok(sb.length === 1 && sb[0].tipo === 'sacaBot' && sb[0].objetivo === '5', 'sacar un bot: aviso (lo primero que hace un atacante)');
const gu = (changes) => ({ id: sf(T), user_id: '9', target_id: '300', action_type: 1, changes });
ok(tipoN(AR.riesgos([gu([{ key: 'vanity_url_code', old_value: 'ddf', new_value: 'otra' }])], U, PELIG, '1')) === 'vanity'
  && tipoN(AR.riesgos([gu([{ key: 'verification_level', old_value: 3, new_value: 0 }, { key: 'mfa_level', old_value: 1, new_value: 0 }])], U, PELIG, '1')) === 'baja'
  && AR.riesgos([gu([{ key: 'verification_level', old_value: 1, new_value: 4 }])], U, PELIG, '1').length === 0
  && tipoN(AR.riesgos([gu([{ key: 'name', old_value: 'DDF', new_value: 'HACKED' }])], U, PELIG, '1')) === 'nombre',
'el servidor: la URL cambiada, la seguridad bajada (subirla, no), y el nombre');
const ow = (allow, quien = '9', paraQuien = '300') => ({ id: sf(T), user_id: quien, target_id: '444', action_type: 14, options: { id: paraQuien, type: '0' },
  changes: [{ key: 'allow', old_value: '0', new_value: String(allow) }] });
ok(tipoN(AR.riesgos([ow(1 << 17)], U, PELIG, '1', AR.VENTANA_MS, '300')) === 'permisoCanal'
  && AR.riesgos([ow(1024)], U, PELIG, '1', AR.VENTANA_MS, '300').length === 0
  && AR.riesgos([ow(1 << 17, '9', '77')], U, PELIG, '1', AR.VENTANA_MS, '300').length === 0,
'un canal donde @everyone puede mencionar a todos: aviso; ver el canal, o el permiso a otro rol, no');
ok(AR.NUKE.includes('borra') && !AR.NUKE.includes('nombre') && !AR.NUKE.includes('emojis') && !AR.NUKE.includes('bot') && !AR.NUKE.includes('rol'),
  'el anti-nuke castiga lo destructivo; el nombre, los emojis, un bot agregado o un rol dado sólo avisan');
ok(AR.deConfianza(['u9', 'r77'], '9') && AR.deConfianza(['r77'], '8', ['12', '77']) && !AR.deConfianza(['r77'], '8', ['12']) && !AR.deConfianza([], '9'),
  'la lista de confianza: por persona o por rol');
const hecho = AR.conHecho(AR.aviso('300', { tipo: 'borra', quien: '9', n: 4 }, U), { ok: true, linea: 'BANEADO', botones: [{ type: 2, style: 2, label: 'Desbanear', custom_id: 'ar:x:desbanear:300:9' }] });
ok(/BANEADO/.test(hecho.embeds[0].description) && hecho.components[0].components[0].label === 'Desbanear'
  && !hecho.components[0].components.some((b) => /^ar:x:roles:/.test(b.custom_id)),
'el aviso con lo que hizo el anti-nuke: la línea, «Desbanear» primero y sin «Sacarle los roles»');
ok(AR.aviso('300', { tipo: 'borra', quien: '9', n: 4 }, U, false, { copia: true }).components[0].components.some((b) => /^ar:x:restaurar:/.test(b.custom_id))
  && !AR.aviso('300', { tipo: 'borra', quien: '9', n: 4 }, U).components[0].components.some((b) => /^ar:x:restaurar:/.test(b.custom_id))
  && AR.aviso('300', { tipo: 'crea', quien: '9', n: 6 }, U).components[0].components[0].custom_id.startsWith('ar:x:limpiaC:300:9'),
'con copia, los borrados traen «Restaurar lo borrado»; los creados, «Borrar los canales que creó»');
const cp = AR.copiaDe('300', [{ id: '1', name: 'general', type: 0, parent_id: '2', position: 1, permission_overwrites: [{ id: '50', type: 0, allow: '0', deny: '1024' }, { id: '9', type: 1, allow: '1024', deny: '0' }] },
  { id: '2', name: 'Charla', type: 4, position: 0 }, { id: '3', name: 'hilo', type: 11 }],
[{ id: '300', name: '@everyone', permissions: '0' }, { id: '50', name: 'Mods', permissions: '8', position: 3 }, { id: '51', name: 'MEE6', managed: true }]);
const fl = AR.faltantes(cp, [], [{ id: '300' }]);
ok(cp.canales.length === 2 && cp.roles.map((x) => x.id).join() === '50' && fl.canales[0].type === 4 && fl.roles.length === 1,
  'la copia guarda canales y roles (no los hilos, ni @everyone, ni el rol de un bot); al restaurar, las categorías primero');
const cc = AR.cuerpoCanal(cp.canales.find((x) => x.id === '1'), { 2: '902', 50: '950' }, ['300'], '300');
ok(cc.parent_id === '902' && cc.permission_overwrites.length === 1 && cc.permission_overwrites[0].id === '950',
  'un canal restaurado va a su categoría nueva, con los permisos del rol nuevo (sin los de una persona)', JSON.stringify(cc));
const pn2 = AR.panel2('DDF', { canal: '555', staff: true, castigo: 'banear', confianza: ['u123456', 'r654321'] }, '8', null, { t: T, canales: 40, roles: 12 });
const sel = PZ(pn2, 3)[0], men = PZ(pn2, 7)[0];
ok(MEDIR(pn2).problemas.length === 0 && /Banearlo/.test(TX(pn2)) && sel.options.find((x) => x.default).value === 'banear'
  && men.default_values.map((x) => x.type + x.id).join() === 'user123456,role654321' && PZ(pn2, 2).some((b) => b.custom_id === 'ar:restaurar')
  && /<@&654321>/.test(TX(pn2)) && /nunca toca al \*\*dueño\*\*/i.test(TX(pn2)),
'la página 2: el castigo elegido, la lista de confianza marcada, «Restaurar» con copia, y dentro de los topes de Discord', JSON.stringify(MEDIR(pn2)));
ok(PZ(AR.panel('DDF', { canal: '555' }, '8'), 2).some((b) => b.custom_id === 'ar:pag2'), 'la página 1 lleva a la 2');

// ── 🎯 los avisos de FFA del 28/11: un rol con webhooks solos no es «puede expulsar, banear o administrar» ──
const rq = AR.riesgos([dar(T, '8', '9', '77')], U, PELIG, '1', AR.VENTANA_MS, '', { 77: String(2 | 4 | (1 << 29)) });
ok(rq[0].que.join() === 'expulsar,banear,gestionar webhooks' && /puede \*\*expulsar, banear y gestionar webhooks\*\*/.test(AR.aviso('300', rq[0], U).embeds[0].description),
  'el aviso de rol dice los permisos que el rol tiene de verdad');
ok(AR.nombresPermisos(String(1n << 29n)).join() === 'gestionar webhooks' && (AR.GRAVES & (1n << 29n)) === 0n && (AR.GRAVES & 4n) === 4n,
  'gestionar webhooks solo no es grave (no deja expulsar, banear ni administrar); banear, sí');
ok(AR.riesgos([perm(0, 1 << 29, '200')], U, PELIG, '1', AR.VENTANA_MS, '300').length === 0
  && tipoN(AR.riesgos([perm(0, 1 << 29, '300')], U, PELIG, '1', AR.VENTANA_MS, '300')) === 'permiso',
'un rol común que gana webhooks: nada; @everyone que gana webhooks: aviso');

// ── 🔎 LA AUDITORÍA DEL 29/11/2026: lo puro. Cada prueba es un hallazgo confirmado, con el caso que lo rompía ──
{
  const viejaId = (dias) => AR.snowflakeDe(T - dias * 86400e3);
  ok(AR.riesgos(echa(5, '9', 135e3, 22).reverse(), U, PELIG, '1').length === 0,
    '🔎 5 baneos en 9 minutos, en cualquier orden, no son «en masa» (se indexaba la lista sin ordenar)');
  const sacaA = (k, a = '700') => ({ id: sf(T + k * 30e3), user_id: '9', target_id: a, action_type: 25, changes: [{ key: '$remove', new_value: [{ id: '77', name: 'Mod' }] }] });
  ok(AR.riesgos([sacaA(0), sacaA(1), sacaA(2)], U, PELIG, '1').length === 0 && tipoN(AR.riesgos([sacaA(0, '701'), sacaA(1, '702'), sacaA(2, '703')], U, PELIG, '1')) === 'quita3',
    '🔎 sacarle tres roles a UNA persona no es «a 3 personas»: se cuentan personas, no entradas');
  ok(AR.riesgos(aisla(5, '9').map((e) => ({ ...e, target_id: '555' })), U, PELIG, '1').length === 0,
    '🔎 cinco cambios del aislamiento de la misma persona no son «aislamientos en masa»');
  const banNuevas = echa(5, '9', 6e3, 22).map((e, k) => ({ ...e, target_id: AR.snowflakeDe(T - 86400e3 + k) }));
  ok(AR.riesgos(banNuevas, U, PELIG, '1', AR.VENTANA_MS, '', {}, { ahora: T }).length === 0
    && tipoN(AR.riesgos(echa(5, '9', 6e3, 22).map((e, k) => ({ ...e, target_id: viejaId(40 + k) })), U, PELIG, '1', AR.VENTANA_MS, '', {}, { ahora: T })) === 'masivo5',
  '🔎 banear cinco cuentas de un día es limpiar un raid; cinco de hace un mes, sí es en masa');
  const crea3 = [0, 1, 2].map((k) => ({ id: sf(T + k * 1000), user_id: '9', target_id: String(8800 + k), action_type: 10 }));
  const borra3 = [0, 1, 2].map((k) => ({ id: sf(T + 20e3 + k * 1000), user_id: '8', target_id: String(8800 + k), action_type: 12 }));
  ok(!AR.riesgos([...crea3, ...borra3], U, PELIG, '1').some((r) => r.tipo === 'borra'),
    '🔎 borrar los canales que creó OTRO (la basura del atacante) no es un nuke');
  ok(!AR.riesgos([perm(0, 16)], U, PELIG, '1', AR.VENTANA_MS, '300')[0].grave && AR.riesgos([perm(0, 8)], U, PELIG, '1', AR.VENTANA_MS, '300')[0].grave
    && AR.riesgos([perm(0, 1 << 29, '300')], U, PELIG, '1', AR.VENTANA_MS, '300')[0].grave,
  '🔎 darle Gestionar canales a un rol no se castiga al instante (avisa); Administrador o algo para @everyone, sí');
  const nace = { id: sf(T), user_id: '8', target_id: '401', action_type: 30, changes: [{ key: 'permissions', new_value: String(8) }] };
  const pierde = { id: sf(T + 500), user_id: '8', target_id: '77', action_type: 31, changes: [{ key: 'permissions', old_value: '6', new_value: '0' }] };
  const rN = AR.riesgos([nace, dar(T + 1000, '8', '9', '401')], U, PELIG, '1').find((r) => r.tipo === 'rol');
  ok(rN && rN.que.join() === 'administrar' && !AR.riesgos([pierde, dar(T + 1000, '8', '9', '77')], U, PELIG, '1').some((r) => r.tipo === 'rol')
    && /\*\*moderar\*\* \(no pude leer/.test(AR.aviso('300', { tipo: 'rol', quien: '8', objetivo: '9', rol: 'X', que: [] }, U).embeds[0].description),
  '🔎 el aviso de rol dice los permisos de AHORA: el recién creado con Administrador lo dice, uno que los perdió no avisa, y sin datos no inventa');
  // los bots: cada rol con su alta, y el rol que no se confirma como del bot va como sospecha
  const alta2 = (t, q, b) => ({ id: sf(t), user_id: q, target_id: b, action_type: 28 });
  const rolDe = (t, q, id, bits) => ({ id: sf(t), user_id: q, target_id: id, action_type: 30, changes: [{ key: 'permissions', new_value: String(bits) }] });
  const dosBots = AR.riesgos([alta2(T, '8', '51'), rolDe(T + 500, '8', '451', 0), alta2(T + 20e3, '8', '52'), rolDe(T + 20.5e3, '8', '452', 8)],
    { ...U, 51: { bot: true }, 52: { bot: true } }, PELIG, '1');
  ok(!dosBots.find((r) => r.objetivo === '51').peligroso && dosBots.find((r) => r.objetivo === '52').peligroso && dosBots.length === 2,
    '🔎 dos bots seguidos: cada rol se junta con su alta más cercana (el de Administrador marcaba al bot anterior)');
  const cinco = [];
  for (let k = 0; k < 5; k++) cinco.push(alta2(T + k * 20e3, '8', '6' + k), rolDe(T + k * 20e3 + 300, '8', '46' + k, 0));
  ok(!AR.riesgos(cinco, U, PELIG, '1').some((r) => r.tipo === 'creaRol'), '🔎 agregar cinco bots no es «roles creados en masa»');
  const sosp = AR.riesgos([alta2(T, '8', '53'), rolDe(T + 9e3, '8', '453', 8)], { ...U, 53: { bot: true } }, PELIG, '1');
  ok(sosp.length === 1 && sosp[0].sospecha && sosp[0].sospecha.rol === '453' && sosp[0].sospecha.grave,
    '🔎 el rol al lado de un bot va como sospecha (el objeto confirma que sea el del bot; si no, avisa el «permiso»)');
  ok(AR.riesgos([{ id: sf(T), user_id: '8', target_id: '999', action_type: 31, changes: [{ key: 'permissions', old_value: '0', new_value: '8' }] }],
    U, PELIG, '1', AR.VENTANA_MS, '300', {}, { mios: ['999'] }).length === 0, '🔎 que le den permisos al rol de este bot (reautorizarlo) no es un ataque');
  ok(AR.riesgos(echa(5, '9'), U, PELIG, '1', AR.VENTANA_MS, '', {}, { desde: { 9: T + 60e3 } }).length === 0
    && tipoN(AR.riesgos(echa(5, '9'), U, PELIG, '1', AR.VENTANA_MS, '', {}, { desde: { 9: T - 1 } })) === 'masivo5',
  '🔎 lo de alguien de antes de su corte (ya se lo frenó por eso) no se vuelve a contar');
  const e142 = { id: sf(T), user_id: '9', target_id: '7777', action_type: 142 };
  const e141 = (k, v) => ({ id: sf(T + 1), user_id: '9', target_id: '7777', action_type: 141, changes: [{ key: k, old_value: true, new_value: v }] });
  ok(tipoN(AR.riesgos([e142], U, PELIG, '1', AR.VENTANA_MS, '', {}, { escudo: ['7777'] })) === 'escudo1'
    && tipoN(AR.riesgos([e141('enabled', false)], U, PELIG, '1', AR.VENTANA_MS, '', {}, { escudo: ['7777'] })) === 'escudo1'
    && AR.riesgos([e141('name', 'x')], U, PELIG, '1', AR.VENTANA_MS, '', {}, { escudo: ['7777'] }).length === 0
    && AR.riesgos([e142], U, PELIG, '1').length === 0,
  '🔎 borrar o apagar una regla del escudo avisa (renombrarla, o una regla ajena, no)');
  ok(AR.riesgos([gu([{ key: 'verification_level', old_value: 4, new_value: 1 }])], U, PELIG, '1')[0].vl === 1
    && AR.riesgos([gu([{ key: 'verification_level', old_value: 4, new_value: 1 }, { key: 'mfa_level', old_value: 1, new_value: 0 }])], U, PELIG, '1')[0].vl === undefined,
  '🔎 bajar sólo la verificación dice a cuánto (para no avisar cuando se deshace el cierre de pánico)');
  // AUTOMÁTICO
  ok(['confianza', 'esDueno', 'yaCastigado', 'limpieza'].every((k) => AR.accionAuto({ tipo: 'borra', quien: '9', n: 4, [k]: true }, U) === null)
    && AR.accionAuto({ tipo: 'sacaBot', quien: '9', objetivo: '5' }, U) === null && AR.accionAuto({ tipo: 'sacaBot', quien: '9', objetivo: '5', deConfianza: true }, U).uid === '9'
    && AR.accionAuto({ tipo: 'emojis', quien: '9', n: 6 }, U) === null && AR.accionAuto({ tipo: 'rol', quien: '8', objetivo: '9' }, U).sj.join() === '8,9'
    && AR.accionAuto({ tipo: 'permiso', quien: '9', rol: '300', gano: '8', grave: true }, U).rev.gano === '8',
  '🔎 AUTOMÁTICO no actúa sobre la lista de confianza, el dueño, lo ya castigado, la limpieza de un raid, sacar un bot cualquiera ni emojis; y deshace lo de @everyone');
  ok(!/actúa AUTOMÁTICO/.test(AR.aviso('300', { tipo: 'borra', quien: '9', n: 4, confianza: true }, U, true).embeds[0].footer.text),
    '🔎 con alguien de la lista de confianza el pie no promete que AUTOMÁTICO va a actuar');
  // los avisos y sus botones, con IDs de 19 cifras
  const L = '3000000000000000071', A = '9100000000000000021', B = '9100000000000000051';
  const avBot = AR.aviso(L, { tipo: 'bot', quien: A, objetivo: B, peligroso: true, que: ['gestionar canales'] }, U, false, { castigo: true });
  const bsBot = avBot.components[0].components.map((b) => b.custom_id.split(':')[2]);
  ok(bsBot.join() === 'echar,confia,cerrar,ok' && /gestionar canales/.test(avBot.embeds[0].description) && !/vaciar/.test(avBot.embeds[0].description)
    && /7 días el anti-nuke/.test(avBot.embeds[0].description),
  '🔎 el aviso de un bot: «Sacar el bot» (sacarle los roles no lo desarma), «Es de confianza», sus permisos de verdad y los 7 días del anti-nuke', bsBot.join());
  const avPerm = AR.aviso(L, { tipo: 'permiso', quien: A, rol: '7000000000000000001', gano: String(8n | (1n << 40n)), que: ['administrar'], grave: true }, U);
  const todos = [avBot, avPerm, AR.aviso(L, { tipo: 'permisoCanal', quien: A, canal: '7000000000000000002', gano: '131072' }, U),
    AR.aviso(L, { tipo: 'escudo', quien: A, n: 2, reglas: ['1', '2'] }, U), AR.aviso(L, { tipo: 'copia', canales: 4, roles: 1, rol: 'copia@1' }, U)];
  ok(avPerm.components[0].components[0].custom_id.startsWith('ar:x:revertir:' + L + ':7000000000000000001~')
    && todos.every((x) => x.components[0].components.every((b) => b.custom_id.length <= 100) && x.components[0].components.length <= 5),
  '🔎 los avisos nuevos («Quitarle el permiso», el escudo, la copia) entran en los 100 caracteres y los 5 botones', todos.map((x) => x.components[0].components.map((b) => b.custom_id.length).join('/')).join(' '));
  ok(/\*\*1\*\* persona en/.test(AR.aviso('300', { tipo: 'quita', quien: '9', n: 1 }, U).embeds[0].description), '🔎 «a 1 persona», no «a 1 personas»');
  const hecho2 = AR.conHecho(AR.aviso('300', { tipo: 'borra', quien: '9', n: 4 }, U, true), { ok: true, linea: 'x', botones: [] });
  ok(/ya actuó el anti-nuke/.test(hecho2.embeds[0].footer.text), '🔎 con el castigo hecho, el pie ya no dice «actúa AUTOMÁTICO»');
  // la copia y la restauración
  const copiaR = { roles: [{ id: 'r1', position: 5 }, { id: 'r2', position: 4 }, { id: 'r3', position: 2 }], canales: [] };
  ok(AR.faltantes(copiaR, [], []).roles.map((x) => x.id).join() === 'r1,r2,r3', '🔎 los roles se restauran de arriba a abajo');
  const vivos = [{ id: 'g', position: 0 }, { id: 'bot', position: 6 }, { id: 'r2', position: 4 }, { id: 'n1', position: 1 }, { id: 'n3', position: 1 }];
  const ord = AR.ordenRoles(vivos, ['r1', 'r2', 'r3'], { r1: 'n1', r3: 'n3' }, 6);
  const posDe = Object.fromEntries(ord.map((c) => [c.id, c.position]));
  const P7 = (id) => posDe[id] ?? vivos.find((v) => v.id === id).position;
  ok(P7('n1') > P7('r2') && P7('r2') > P7('n3') && !ord.some((c) => c.id === 'bot'),
    '🔎 cada rol restaurado vuelve debajo del que tenía arriba en la copia (el Admin ya no queda abajo de todo), sin tocar lo de arriba del bot', JSON.stringify(ord));
  const rem = AR.remapear({ roles: [{ id: 'r1' }], canales: [{ id: 'c1', parent_id: 'k1', permission_overwrites: [{ id: 'r1', type: 0 }, { id: '555', type: 1 }] }] }, { r1: 'n1', c1: 'm1', k1: 'q1' });
  ok(rem.roles[0].id === 'n1' && rem.canales[0].id === 'm1' && rem.canales[0].parent_id === 'q1' && rem.canales[0].permission_overwrites.map((w) => w.id).join() === 'n1,555',
    '🔎 la copia aprende los IDs nuevos (si no, «Restaurar» otra vez duplicaba todo)');
  const cpA = { roles: [{ id: 'r9', position: 1 }], canales: [{ id: 'c1', parent_id: 'k1', permission_overwrites: [{ id: 'r9', type: 0, allow: '1024', deny: '0' }] },
    { id: 'k1', type: 4, permission_overwrites: [] }] };
  const arr = AR.arreglosDe(cpA, [{ id: 'c1' }], AR.faltantes(cpA, [{ id: 'c1' }], []));
  ok(arr.padres.map((x) => x.id + x.padre).join() === 'c1k1' && arr.permisos.map((x) => x.canal + x.rol).join() === 'c1r9',
    '🔎 lo que sobrevivió: el canal vuelve a su categoría restaurada y el rol restaurado a su permiso en ese canal');
  const ccP = AR.cuerpoCanal({ name: 'x', type: 0, permission_overwrites: [{ id: '555', type: 1, allow: '1024', deny: '0' }, { id: '556', type: 1, allow: '0', deny: '2048' }] }, {}, [], '300');
  ok(ccP.permission_overwrites.length === 1 && ccP.permission_overwrites[0].id === '556' && ccP.permission_overwrites[0].allow === '0',
    '🔎 de una persona vuelve sólo lo que le niega (quien estaba bloqueado no recupera el acceso)');
  const v10 = { canales: Array.from({ length: 10 }, (_, k) => ({ id: 'c' + k })), roles: [{ id: 'r1' }] };
  ok(AR.perdidaCopia(v10, { canales: v10.canales.slice(3), roles: v10.roles }).mucho && !AR.perdidaCopia(v10, { canales: v10.canales.slice(2), roles: v10.roles }).mucho,
    '🔎 una copia que perdió 3 de 10 canales no pisa a la buena; 2 de 10, sí (es una limpieza)');
  // el panel
  const pnV = AR.panel('DDF', { canal: '555', cerrado: { hasta: new Date(Date.now() - 60e3).toISOString(), nivel: 1 }, canalMal: { t: Date.now() } }, '8');
  ok(PZ(pnV, 2).some((b) => b.custom_id === 'ar:abrir') && /no lo pude abrir/.test(TX(pnV)) && /No puedo escribir ahí/.test(TX(pnV)) && MEDIR(pnV, { filasAdentro: true }).problemas.length === 0,
    '🔎 el panel: un cierre vencido que no se pudo abrir sigue «cerrado» con su botón, y un canal de avisos roto se dice');
  const pnC = AR.panel2('DDF', { canal: '555', staff: false, castigo: 'banear', antibot: true }, '8', null,
    { t: T, canales: 4, roles: 2, restaurando: true, faltan: 3, sospecha: { t: T, canales: 4, roles: 1 } });
  ok(/no actúa/.test(TX(pnC)) && /vigilancia del staff/.test(TX(pnC)) && PZ(pnC, 2).some((b) => b.custom_id === 'ar:copiaok')
    && PZ(pnC, 2).find((b) => b.custom_id === 'ar:restaurar').disabled && MEDIR(pnC).problemas.length === 0,
  '🔎 la página 2: el castigo y el anti-bot «no actúan» sin la vigilancia, la copia sospechosa con «Está bien así» y «Restaurando…»', JSON.stringify(MEDIR(pnC)));
  ok(/la verificación no la toqué/.test(AR.textoAbierto({ ok: true }, null)) && /como estaban/.test(AR.textoAbierto({ ok: true }, 1))
    && /no la pude bajar/.test(AR.textoAbierto({ ok: false, invitaciones: true }, 1)),
  '🔎 «abrí» dice lo que hizo: sin el nivel de antes no toca la verificación, y si quedó a medias lo dice');
  ok(AR.pasajero(429) && AR.pasajero(503) && AR.pasajero(599) && !AR.pasajero(403) && !AR.pasajero(404), '🔎 lo pasajero: 429, 5xx y la red');
}

const rg = AR.reglas('555', ['discord.gg/abc'], false);
ok(rg.length === 4 && rg.map((r) => r.trigger_type).join() === '5,3,4,1'
  && rg.every((r) => r.actions.some((a) => a.type === 2 && a.metadata.channel_id === '555'))
  && rg.every((r) => !r.actions.some((a) => a.type === 3)),
'el escudo: cuatro reglas que avisan en el canal, y sin «aislar» si el bot no tiene ese permiso');
ok(AR.reglas('', [], true)[0].actions.some((a) => a.type === 3) && AR.reglas('', [], true)[2].actions.every((a) => a.type !== 3)
  && JSON.stringify(AR.reglas('', [], true)[2].trigger_metadata) === '{"presets":[3]}',
'con el permiso aísla a quien menciona en masa; la de odio sólo bloquea, y NO filtra groserías (es una liga de batallas)');
const inv = new RegExp(AR.reglas('', [])[3].trigger_metadata.regex_patterns[0].replace('(?i)', ''), 'i');
ok(inv.test('entren a discord.gg/xyz') && inv.test('https://discord.com/invite/AbC-1') && !inv.test('underlegends.pages.dev'),
  'la regla de invitaciones agarra discord.gg y discord.com/invite');

const pn = AR.panel('DDF', { canal: '', oleada: false }, '0');
const botonesPn = PZ(pn, [2, 8]);
ok(/\*\*el dueño del servidor y Dlx\*\*/.test(TX(pn)) && botonesPn.find((b) => b.custom_id === 'ar:oleada').disabled
  && /Gestionar servidor/.test(TX(pn)), 'el panel: sin canal no se prende la alarma, y dice qué permiso le falta al bot');
// 🔴 (22/11/2026, la revisión de comandos) sin «Gestionar servidor» el escudo y el pánico no se ofrecen, lo que falta va
// arriba, y con el link sale «Darle los permisos»
const pnS = AR.panel('DDF', { canal: '1' }, '0', null, AR.linkPermisos('1550026808404217926', '123456789012345678'));
const bS = PZ(pnS, 2);
ok(bS.find((b) => b.custom_id === 'ar:escudo').disabled && bS.find((b) => b.custom_id === 'ar:cerrar').disabled
  && bS.find((b) => b.custom_id === 'ar:escudo').style !== 1 && bS.some((b) => b.style === 5 && /guild_id=123456789012345678/.test(b.url))
  && /Al bot le falta/.test(TX(pnS).split('**1 ·')[0]) && MEDIR(pnS, { filasAdentro: true }).problemas.length === 0
  && !PZ(AR.panel('DDF', { canal: '1' }, '8', null, 'https://x'), 2).some((b) => b.disabled && b.custom_id === 'ar:escudo'),
  'sin permisos: el escudo y «Cerrar» apagados (y no azules), lo que falta arriba con «Darle los permisos»; con Administrador, todo prendible',
  JSON.stringify(bS.map((b) => [b.custom_id || b.label, b.style, !!b.disabled])));
// 🧱 en V2 (20/11/2026): la franja del anti-raid, entra en los topes, el canal en una fila afuera y un solo azul
ok((pn.flags & 32768) && (pn.flags & 64) && PZ(pn, 12).some((g) => /p_antiraid-/.test(g.items[0].media.url))
  && MEDIR(pn, { filasAdentro: true }).problemas.length === 0 && PZ(pn, 8).some((c) => c.custom_id === 'ar:canal'),
  'el panel en V2: con su franja, dentro de los topes, el menú del canal y ningún azul de más', JSON.stringify(MEDIR(pn)));
// 🤝 AUTOMÁTICO prendido por Dlx (20/10/2026): el panel lo dice, y lo que hace lleva la nota (sólo al actuar)
ok(/lo prendió \*\*Dlx\*\*/.test(TX(AR.panel('DDF', { canal: '1', oleada: true, auto: true, por: 'dlx' }, '8')))
  && !/lo prendió/.test(TX(AR.panel('DDF', { canal: '1', oleada: true, auto: true }, '8')))
  && /Sólo el propietario del servidor o Dlx/.test(AR.NOTA_DLX) && AR.DLX === '739338101603696681',
  'AUTOMÁTICO prendido por Dlx: el panel lo dice y la nota de cuando actúa nombra al propietario y a Dlx');
const pnA = AR.panel('DDF', { canal: '555', staff: true, auto: true }, '8');
ok(botonesPn.find((b) => b.custom_id === 'ar:auto').disabled && /AUTOMÁTICO/.test(TX(pnA)) && /Nunca expulsa ni banea/.test(TX(pnA)) && TX(pnA).length < 2400
  && PZ(pnA, 2).find((b) => b.custom_id === 'ar:auto').label === 'Apagar' && MEDIR(pnA, { filasAdentro: true }).problemas.length === 0,
'AUTOMÁTICO en el panel: sin canal ni avisos prendidos no se prende, y dice que nunca expulsa ni banea');
ok(AR.faltan('8').length === 0 && AR.faltan(String((1n << 28n) | 128n | 32n)).length === 0, 'con Administrador o los tres permisos, no falta nada');
ok(AR.puedeResponder({ member: { permissions: '8' } }) && !AR.puedeResponder({ member: { permissions: String(1n << 28n) } }),
  'los botones de un aviso: sólo un admin (o el dueño, que tiene todo)');

// ── la vuelta de cada minuto, sobre el objeto ────────────────────────────────────────────────────────────────────────
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): la vuelta no se prueba sobre el objeto');
} else {
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
      st.run(...ps);
      return { toArray: () => [] };
    },
  };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const G = '300000000000000001', CANAL = '555000000000000001';
  let miembros = 600;
  let registro = [];
  const pedidos = [];
  const antesF = globalThis.fetch;
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    pedidos.push({ u: url, m: op.method || 'GET', b: op.body ? JSON.parse(op.body) : null });
    if (url.includes('with_counts')) return new Response(JSON.stringify({ approximate_member_count: miembros }));
    if (url.endsWith('/roles')) return new Response(JSON.stringify([{ id: '77', permissions: '6' }, { id: '12', permissions: '1024' }]));
    if (url.includes('/audit-logs')) {
      const desde = BigInt(new URL(url).searchParams.get('after') || '0');
      const nuevas = registro.filter((e) => BigInt(e.id) > desde);
      return new Response(JSON.stringify({ audit_log_entries: nuevas, users: Object.entries(U).map(([id, x]) => ({ id, ...x })) }));
    }
    return new Response(JSON.stringify({ id: 'm' + pedidos.length }));
  };
  // nadie lo prendió: la vuelta no le pide nada a Discord
  await o.antiraidVuelta(T);
  ok(pedidos.length === 0, 'sin ningún servidor con el anti-raid, la vuelta no hace ni un pedido');
  ok(o.antiraidGuardar({ gid: G, cfg: { canal: CANAL, oleada: true, staff: true, escudo: ['x', '123456'], raro: 1 } }).cfg.escudo.join() === '123456'
    && !('raro' in o.antiraidCfg(G)) && o.antiraidGuardar({ gid: 'abc', cfg: {} }).error === 'datos',
  'lo elegido se guarda validado: IDs de verdad y ningún campo de más');
  await o.antiraidVuelta(T);                           // primera vuelta: marca desde dónde leer
  ok(!pedidos.some((p) => p.u.includes('/audit-logs')), 'la primera vuelta no lee el registro: lo de antes de prenderlo no se avisa');
  // 22:50: le dan el rol BOT a la cuenta falsa; 22:51 a 22:53, expulsa
  registro = [dar(T + 60e3, '8', '9', '77'), ...echa(12, '9', 10e3).map((e, k) => ({ ...e, id: sf(T + 70e3 + k * 10e3) }))];
  const n0 = pedidos.length;
  await o.antiraidVuelta(T + 3 * 60e3);
  const mand = pedidos.slice(n0).filter((p) => p.m === 'POST' && p.u.endsWith('/channels/' + CANAL + '/messages'));
  const titulos = mand.map((p) => p.b.embeds[0].title);
  ok(titulos.length === 2 && titulos.some((x) => /rol peligroso/.test(x)) && titulos.some((x) => /en masa/.test(x)),
    'la vuelta avisa las dos cosas de DDF: el rol a una cuenta que no es un bot y las expulsiones en masa', titulos.join(' | '));
  const medAr = o.medidasVer().antiraid || {};
  ok(medAr.rol === 1 && medAr.masivo === 1, 'y queda medido en el estado del objeto (antes `medir` no tenía dónde guardarlo)', JSON.stringify(medAr));
  const n1 = pedidos.length;
  registro.push(...echa(3, '9', 5e3).map((e, k) => ({ ...e, id: sf(T + 4 * 60e3 + k * 5e3) })));
  await o.antiraidVuelta(T + 5 * 60e3);
  ok(!pedidos.slice(n1).some((p) => p.m === 'POST' && p.u.includes('/channels/')), 'lo mismo no se vuelve a avisar en la vuelta siguiente');
  // una oleada: 600 → 640 en tres minutos
  miembros = 640;
  const n2 = pedidos.length;
  await o.antiraidVuelta(T + 6 * 60e3);
  ok(pedidos.slice(n2).some((p) => p.m === 'POST' && p.b && p.b.embeds && /muchas cuentas/.test(p.b.embeds[0].title)),
    'entran 40 en tres minutos: avisa la oleada');
  // el pánico vence solo y vuelve la verificación
  o.antiraidGuardar({ gid: G, cfg: { canal: CANAL, cerrado: { hasta: new Date(T + 7 * 60e3).toISOString(), nivel: 1 } } });
  const n3 = pedidos.length;
  await o.antiraidVuelta(T + 8 * 60e3);
  const despues = pedidos.slice(n3);
  ok(despues.some((p) => p.m === 'PATCH' && p.b && p.b.verification_level === 1) && !o.antiraidCfg(G).cerrado
    && despues.some((p) => p.m === 'PUT' && p.u.endsWith('/incident-actions')),
  'el cierre vencido se abre solo: la verificación vuelve a como estaba');
  // la vuelta corre también de madrugada (el vigía dormido), y en su propio pedido
  o.antiraidGuardar({ gid: G, cfg: { canal: CANAL, oleada: true } });
  const n4 = pedidos.length;
  const rutas = [];
  const envO = { AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: (u, op) => { rutas.push(new URL(u).pathname); return o.fetch(new Request(u, op)); } }) } };
  await A.vigilar(envO, [], '', true);
  ok(pedidos.slice(n4).some((p) => p.u.includes('with_counts')), 'de madrugada el vigía duerme, pero el anti-raid mira igual');
  // (lo que el cron pide cada 5 minutos —«/nuevos-recordar» en el minuto 3, «/salas-vuelta» en el 4…— no es de esta prueba:
  // con eso adentro, el resultado dependía del minuto en que se corría)
  ok(rutas.filter((r) => !['/nuevos-recordar', '/salas-vuelta'].includes(r)).sort().join() === '/antiraid-vuelta,/vigilar' && (o.medidasVer().antiraid || {}).vueltas >= 1,
    'el cron llama al vigía y al anti-raid por separado (cada uno con su presupuesto y su candado), y las vueltas se cuentan', rutas.join());

  // ── 🤖 AUTOMÁTICO (Dlx, 18/10/2026: «el bot toma decisiones si nadie está») ──
  const msgs = {};
  let nM = 0;
  const p2 = [];
  const miembroRoles = { 9: ['77', '55'] };
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    const m = op.method || 'GET';
    const b = op.body ? JSON.parse(op.body) : null;
    p2.push({ u: url, m, b });
    if (url.endsWith('/roles')) return new Response(JSON.stringify([{ id: '77', permissions: '6' }]));
    if (url.includes('/audit-logs')) {
      const desde = BigInt(new URL(url).searchParams.get('after') || '0');
      return new Response(JSON.stringify({ audit_log_entries: registro.filter((e) => BigInt(e.id) > desde),
        users: Object.entries(U).map(([id, x]) => ({ id, ...x })) }));
    }
    if (url.endsWith('/channels/' + CANAL + '/messages') && m === 'POST') { const id = String(700 + (++nM)); msgs[id] = b; return new Response(JSON.stringify({ id })); }
    const mm = /\/channels\/\d+\/messages\/(\d+)$/.exec(url);
    if (mm) {
      if (m === 'PATCH') msgs[mm[1]] = { ...msgs[mm[1]], ...b };
      return msgs[mm[1]] ? new Response(JSON.stringify(msgs[mm[1]])) : new Response('{}', { status: 404 });
    }
    if (/\/guilds\/\d+$/.test(url)) return new Response(JSON.stringify({ owner_id: '1', verification_level: 1 }));
    const mb = /\/members\/(\d+)$/.exec(url);
    if (mb && m === 'GET') return new Response(JSON.stringify({ roles: miembroRoles[mb[1]] || [] }));
    return new Response('{}');
  };
  o.antiraidGuardar({ gid: G, cfg: { canal: CANAL, staff: true, auto: true } });
  ok(o.antiraidCfg(G).auto === true, 'AUTOMÁTICO se guarda');
  const T2 = T + 40 * 60e3;
  registro = [dar(T2 - 90e3, '8', '9', '77')];
  await o.antiraidVuelta(T2 - 60e3);
  ok(!Object.values(msgs).some((x) => x.embeds), 'al volver a prender la vigilancia arranca de cero: lo de mientras estaba apagada no se avisa');
  registro = [dar(T2 - 30e3, '8', '9', '77')];
  await o.antiraidVuelta(T2);
  const avAuto = Object.entries(msgs).find(([, x]) => x.embeds && /rol peligroso/.test(x.embeds[0].title));
  ok(!!avAuto && /actúa AUTOMÁTICO/.test(avAuto[1].embeds[0].footer.text), 'con AUTOMÁTICO el aviso lo dice al pie');
  const q0 = p2.length;
  await o.antiraidVuelta(T2 + 60e3);
  ok(!p2.slice(q0).some((p) => p.m === 'PATCH' && p.u.includes('/members/')), 'al minuto todavía espera al staff');
  await o.antiraidVuelta(T2 + 2 * 60e3);
  const sacada = p2.slice(q0).find((p) => p.m === 'PATCH' && p.u.endsWith('/members/9'));
  const avDespues = msgs[avAuto[0]];
  const bsDespues = avDespues.components[0].components.map((b) => b.custom_id);
  ok(!!sacada && sacada.b.roles.length === 0 && /AUTOMÁTICO/.test(avDespues.embeds[0].description)
    && bsDespues[0] === 'ar:x:devolver:' + G + ':9:8.9' && !bsDespues.some((x) => x.startsWith('ar:x:roles:')),
  'a los dos minutos sin respuesta le saca los roles a la cuenta falsa, lo dice en el aviso y deja «Devolver los roles»', bsDespues.join());
  // (el ID de prueba es corto: `antiraidDevolver()` sólo acepta IDs de verdad, así que se mira lo guardado)
  // 🔎 (auditoría del 29/11/2026) en su propia tabla, y el botón lleva de quién habla el aviso (esa persona no lo toca)
  ok((sql.exec('SELECT roles FROM antiraid_dev WHERE gid = ? AND uid = ?', G, '9').toArray()[0] || {}).roles === '["77","55"]'
    && o.antiraidDevolver({ gid: G, uid: '9' }).error === 'datos', 'y guarda los roles que tenía (y no se los da a un ID que no es de Discord)');
  // si alguien respondió (el aviso ya no tiene todos sus botones), no hace nada
  registro.push(dar(T2 + 3 * 60e3, '8', '9', '77'), { ...dar(T2 + 3 * 60e3 + 1, '8', '6', '77'), id: sf(T2 + 3 * 60e3 + 500) });
  U[6] = { bot: false, username: 'otro' };
  await o.antiraidVuelta(T2 + 4 * 60e3);
  const av2 = Object.entries(msgs).filter(([, x]) => x.embeds && /rol peligroso/.test(x.embeds[0].title) && /otro/.test(x.embeds[0].description));
  ok(av2.length === 1, 'otro aviso, por otra cuenta', Object.keys(msgs).join());
  msgs[av2[0][0]].components = [{ type: 1, components: [msgs[av2[0][0]].components[0].components[1]] }];
  const q1 = p2.length;
  await o.antiraidVuelta(T2 + 7 * 60e3);
  ok(!p2.slice(q1).some((p) => p.m === 'PATCH' && p.u.endsWith('/members/6')), 'si alguien tocó un botón, AUTOMÁTICO no hace nada');
  // sin AUTOMÁTICO, nunca
  o.antiraidGuardar({ gid: G, cfg: { canal: CANAL, staff: true } });
  registro.push({ ...dar(T2 + 8 * 60e3, '8', '7', '77'), id: sf(T2 + 8 * 60e3) });
  U[7] = { bot: false, username: 'tercero' };
  const q2 = p2.length;
  await o.antiraidVuelta(T2 + 9 * 60e3);
  await o.antiraidVuelta(T2 + 12 * 60e3);
  ok(!p2.slice(q2).some((p) => p.m === 'PATCH' && p.u.includes('/members/')), 'apagado, avisa y espera al staff para siempre');
  ok(AR.accionAuto({ tipo: 'bot', quien: '8', objetivo: '5' }) === null && AR.accionAuto({ tipo: 'oleada' }).que === 'cerrar',
    'un bot agregado no lo toca; una oleada, cierra');

  // ── el comando y los botones, de punta a punta ──
  const DUENO_G = '800000000000000001', OTRO = '800000000000000002';
  const env = { DISCORD_TOKEN: 'x', AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: (u, op) => o.fetch(new Request(u, op)) }) } };
  const promesas = [];
  const h = { luego: (ctx, p) => promesas.push(p), idDe: (i) => i.member.user.id, aviso: (t) => ({ aviso: t }), nombre: 'DDF',
    pasan: ['discord.gg/liga'] };
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    if (url.startsWith('https://avisos/')) return antesF(u, op);
    pedidos.push({ u: url, m: op.method || 'GET', b: op.body ? JSON.parse(op.body) : null });
    if (/\/guilds\/\d+$/.test(url) && (op.method || 'GET') === 'GET') return new Response(JSON.stringify({ owner_id: DUENO_G, verification_level: 1 }));
    if (url.endsWith('/auto-moderation/rules')) return new Response(JSON.stringify({ id: String(900000000 + pedidos.length) }));
    if (url.endsWith('/invites')) return new Response(JSON.stringify([{ code: 'propia' }]));
    return new Response(JSON.stringify({ id: 'm' }));
  };
  const inter = (uid, extra = {}) => ({ guild_id: G, application_id: 'app', token: 'tok', app_permissions: '8',
    member: { user: { id: uid }, permissions: '8' }, ...extra });
  const editados = () => pedidos.filter((p) => p.u.includes('/messages/@original')).map((p) => p.b);
  let r = AR.comando(inter(OTRO), env, {}, h);
  await Promise.all(promesas.splice(0));
  // 🧱 el primer mensaje ya en V2 (tipo 4, con la franja) y la edición sólo reemplaza piezas (la regla del /setup)
  ok((await r.json()).type === 4 && /sólo el dueño/.test(TX(editados().pop())), '`/antiraid` de un admin que no es el dueño: no le abre el panel');
  r = AR.comando(inter(DUENO_G), env, {}, h);
  await Promise.all(promesas.splice(0));
  const ed = editados().pop();
  ok(/Anti-raid de DDF/.test(TX(ed)) && (ed.flags & 32768) && !(ed.flags & 64), 'el dueño abre su panel (la edición va en V2 y sin el bit de efímero, que no cambia)');
  const n5 = pedidos.length;
  r = AR.componente(inter(DUENO_G, { data: { custom_id: 'ar:escudo' } }), env, {}, h);
  await Promise.all(promesas.splice(0));
  const reglasPuestas = pedidos.slice(n5).filter((p) => p.m === 'POST' && p.u.endsWith('/auto-moderation/rules'));
  ok((await r.json()).type === 6 && reglasPuestas.length === 4 && o.antiraidCfg(G).escudo.length === 4
    && reglasPuestas[3].b.trigger_metadata.allow_list.join() === 'discord.gg/liga,discord.com/invite/liga,discord.gg/propia,discord.com/invite/propia',
  'prender el escudo crea las cuatro reglas, deja pasar las invitaciones de la Liga y las del servidor, y lo guarda');
  r = AR.componente(inter(OTRO, { data: { custom_id: 'ar:escudo' } }), env, {}, h);
  await Promise.all(promesas.splice(0));
  ok(o.antiraidCfg(G).escudo.length === 4, 'un admin que no es el dueño no lo puede apagar');
  const noAdmin = inter(OTRO, { data: { custom_id: 'ar:x:cerrar:' + G }, member: { user: { id: OTRO }, permissions: '0' } });
  ok(/dueño o un admin/.test(AR.componente(noAdmin, env, {}, h).aviso), 'el botón «cerrar» de un aviso no lo usa cualquiera');
  ok(/otro servidor/.test(AR.componente(inter(DUENO_G, { data: { custom_id: 'ar:x:cerrar:999999999' } }), env, {}, h).aviso),
    'ni desde otro servidor');

  // ── la pasada de bugs del 19/10/2026: los botones ──
  const aparteDe = () => pedidos.filter((p) => p.m === 'POST' && /\/webhooks\/app\/tok$/.test(p.u)).map((p) => TX(p.b));
  const ROL_ALTO = '600000000000000001';
  AR.componente(inter(OTRO, { data: { custom_id: 'ar:x:ok:' + G + '::' + OTRO },
    message: { embeds: [{ description: 'x' }], components: [{ type: 1, components: [{ custom_id: 'ar:x:ok:' + G + '::' + OTRO }] }] } }), env, {}, h);
  await Promise.all(promesas.splice(0));
  ok(/habla de ti/.test(aparteDe().pop() || ''), 'la cuenta de la que habla el aviso no lo puede contestar (si no, apagaba AUTOMÁTICO)');
  const msgOk = { embeds: [{ description: 'aviso' }], components: [{ type: 1, components: [
    { custom_id: 'ar:x:devolver:' + G + ':900000000000000009' }, { custom_id: 'ar:x:ok:' + G }] }] };
  AR.componente(inter(DUENO_G, { data: { custom_id: 'ar:x:ok:' + G }, message: msgOk }), env, {}, h);
  await Promise.all(promesas.splice(0));
  ok(editados().pop().components[0].components.map((b) => b.custom_id).join() === 'ar:x:devolver:' + G + ':900000000000000009',
    '«Ya lo vimos» saca los botones del aviso pero deja «Devolver los roles»');
  const VICT = '900000000000000007';
  AR.componente(inter(OTRO, { data: { custom_id: 'ar:x:roles:' + G + ':' + VICT }, message: msgOk }), env, {}, h);
  await Promise.all(promesas.splice(0));
  ok(!pedidos.some((p) => p.m === 'PATCH' && p.u.endsWith('/members/' + VICT)) && /rol más alto/.test(aparteDe().pop() || ''),
    'un admin sin un rol más alto no usa al bot para sacarle los roles a otro');
  const conRoles = inter(OTRO, { data: { custom_id: 'ar:x:roles:' + G + ':' + VICT }, message: msgOk,
    member: { user: { id: OTRO }, permissions: '8', roles: [ROL_ALTO] } });
  const fAntes = globalThis.fetch;
  globalThis.fetch = async (u, op = {}) => {
    if (/\/guilds\/\d+$/.test(String(u)) && (op.method || 'GET') === 'GET') {
      pedidos.push({ u: String(u), m: 'GET', b: null });
      return new Response(JSON.stringify({ owner_id: DUENO_G, roles: [{ id: ROL_ALTO, position: 5 }] }));
    }
    return fAntes(u, op);
  };
  AR.componente(conRoles, env, {}, h);
  await Promise.all(promesas.splice(0));
  globalThis.fetch = fAntes;
  ok(pedidos.some((p) => p.m === 'PATCH' && p.u.endsWith('/members/' + VICT)), 'con un rol más alto, sí');

  // ── la pasada de bugs del 19/10/2026: la vuelta ──
  o.antiraidGuardar({ gid: G, cfg: { canal: CANAL } });   // el de arriba, apagado: que no se mezcle
  const G2 = '300000000000000002', C2 = '555000000000000002';
  const m3 = {};
  let nM3 = 0;
  const p3 = [];
  const audit3 = { status: 200, entradas: [] };
  const miembro3 = { status: 200, roles: ['77'] };
  let abrirOk = true;
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    const m = op.method || 'GET';
    const b = op.body ? JSON.parse(op.body) : null;
    p3.push({ u: url, m, b });
    if (url.endsWith('/roles')) return new Response(JSON.stringify([{ id: '77', permissions: '6' }]));
    if (url.includes('/audit-logs')) {
      if (audit3.status !== 200) return new Response('{}', { status: audit3.status });
      const desde = BigInt(new URL(url).searchParams.get('after') || '0');
      return new Response(JSON.stringify({ audit_log_entries: audit3.entradas.filter((e) => BigInt(e.id) > desde),
        users: Object.entries(U).map(([id, x]) => ({ id, ...x })) }));
    }
    if (url.endsWith('/incident-actions') || (/\/guilds\/\d+$/.test(url) && m === 'PATCH')) return new Response('{}', { status: abrirOk ? 200 : 403 });
    if (url.endsWith('/channels/' + C2 + '/messages') && m === 'POST') { const id = String(900 + (++nM3)); m3[id] = b; return new Response(JSON.stringify({ id })); }
    const mm = /\/channels\/\d+\/messages\/(\d+)$/.exec(url);
    if (mm) {
      if (m === 'PATCH') m3[mm[1]] = { ...m3[mm[1]], ...b };
      return m3[mm[1]] ? new Response(JSON.stringify(m3[mm[1]])) : new Response('{}', { status: 404 });
    }
    if (/\/guilds\/\d+$/.test(url)) return new Response(JSON.stringify({ owner_id: '1', verification_level: 1 }));
    const mb = /\/members\/(\d+)$/.exec(url);
    if (mb && m === 'GET') return new Response(JSON.stringify({ roles: miembro3.roles }), { status: miembro3.status });
    return new Response('{}');
  };
  const est2 = () => JSON.parse(sql.exec('SELECT est FROM antiraid WHERE gid = ?', G2).toArray()[0].est);
  const nuevos = (k) => Object.entries(m3).slice(k).map(([, x]) => x);
  const patchMiembro = (uid, desde) => p3.slice(desde).some((p) => p.m === 'PATCH' && p.u.endsWith('/members/' + uid));
  o.antiraidGuardar({ gid: G2, cfg: { canal: C2, staff: true, auto: true } });
  o.antiraidGuardar({ gid: G2, cfg: { cerrado: { hasta: new Date(Date.now() + 3600e3).toISOString(), nivel: 2 } }, solo: ['cerrado'] });
  ok(o.antiraidCfg(G2).staff === true && o.antiraidCfg(G2).auto === true && o.antiraidCfg(G2).canal === C2 && o.antiraidCfg(G2).cerrado.nivel === 2,
    'guardar un campo no pisa los demás (el panel ya no deshace lo que hizo AUTOMÁTICO mientras tanto)');
  o.antiraidGuardar({ gid: G2, cfg: { cerrado: null }, solo: ['cerrado'] });
  const T3 = T + 120 * 60e3;
  await o.antiraidVuelta(T3);
  // sin permiso para el registro: avisa una vez que está ciega, y no vuelve a preguntar por 10 minutos
  audit3.status = 403;
  let k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 60e3);
  const qAud = p3.length;
  await o.antiraidVuelta(T3 + 2 * 60e3);
  ok(nuevos(k).filter((x) => /ciega/.test(x.content || '')).length === 1 && !p3.slice(qAud).some((p) => p.u.includes('/audit-logs')),
    'sin permiso para el registro avisa UNA vez que la vigilancia está ciega, y espera 10 minutos para volver a probar');
  // vuelve el permiso: lo de hace 10 minutos se avisa, pero sin AUTOMÁTICO
  audit3.status = 200;
  audit3.entradas = [dar(T3 + 2 * 60e3, '8', '9', '77')];
  k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 12 * 60e3);
  const viejo = nuevos(k).find((x) => x.embeds && /rol peligroso/.test(x.embeds[0].title));
  ok(!!viejo && /no lo vio a tiempo/.test(viejo.embeds[0].description) && !/actúa AUTOMÁTICO/.test(viejo.embeds[0].footer.text)
    && !Object.keys(est2().pend || {}).length, 'lo que llegó tarde se avisa igual, pero AUTOMÁTICO no actúa sobre eso');
  // un aviso BORRADO no es un aviso respondido
  audit3.entradas.push(dar(T3 + 13 * 60e3, '8', '41', '77'));
  k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 14 * 60e3);
  const idBorrado = Object.keys(m3).slice(k).find((id) => m3[id].embeds && /41/.test(m3[id].embeds[0].description));
  delete m3[idBorrado];
  let q = p3.length;
  k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 16.5 * 60e3);
  ok(!!idBorrado && patchMiembro('41', q) && nuevos(k).some((x) => /AUTOMÁTICO/.test(x.content || '') && /no estaba/.test(x.content || '')
    && x.components[0].components[0].custom_id.startsWith('ar:x:devolver:')),
  'borrar el aviso no apaga AUTOMÁTICO: actúa y lo dice en un mensaje nuevo, con «Devolver los roles»');
  // sin poder leer sus roles, no se los saca
  audit3.entradas.push(dar(T3 + 17 * 60e3, '8', '42', '77'));
  k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 18 * 60e3);
  const id42 = Object.keys(m3).slice(k).find((id) => m3[id].embeds && /42/.test(m3[id].embeds[0].description));
  miembro3.status = 500;
  q = p3.length;
  await o.antiraidVuelta(T3 + 20.5 * 60e3);
  const sigue42 = Object.values(est2().pend || {}).some((p) => p.a && p.a.uid === '42');
  miembro3.status = 403;
  await o.antiraidVuelta(T3 + 21.5 * 60e3);
  miembro3.status = 200;
  ok(!patchMiembro('42', q) && sigue42 && /no pudo leer los roles/.test(m3[id42].embeds[0].description)
    && !sql.exec('SELECT roles FROM antiraid_dev WHERE gid = ? AND uid = ?', G2, '42').toArray().length,
  'si no puede leer los roles de alguien, no se los saca (no habría qué devolver): con un 500 lo vuelve a probar, con un 403 lo dice');
  // el rol que dio el dueño no se deshace
  audit3.entradas.push(dar(T3 + 21 * 60e3, '1', '44', '77'));
  k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 22 * 60e3);
  const id44 = Object.keys(m3).slice(k).find((id) => m3[id].embeds && /44/.test(m3[id].embeds[0].description));
  q = p3.length;
  await o.antiraidVuelta(T3 + 24.5 * 60e3);
  ok(!patchMiembro('44', q) && /lo dio el dueño/.test(m3[id44].embeds[0].description), 'un rol que dio el dueño, AUTOMÁTICO no lo deshace');
  // dos avisos de la misma persona: una sola acción esperando
  const t25 = T3 + 25 * 60e3;
  audit3.entradas.push(...Array.from({ length: 5 }, (_, j) => ({ id: sf(t25 + j * 5e3), user_id: '43', target_id: String(500 + j), action_type: 20 })),
    ...Array.from({ length: 3 }, (_, j) => ({ id: sf(t25 + 30e3 + j * 5e3), user_id: '43', target_id: String(600 + j), action_type: 12 })));
  k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 26 * 60e3);
  const titulos43 = nuevos(k).filter((x) => x.embeds).map((x) => x.embeds[0].title);
  const pend43 = Object.values(est2().pend || {}).filter((p) => p.a && p.a.uid === '43');
  ok(titulos43.length === 2 && pend43.length === 1, 'expulsa y borra en masa: dos avisos, pero una sola acción esperando', titulos43.join(' | '));
  // los roles guardados se suman: una segunda acción (ya sin roles) no pisa los que tenía
  sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est2(), dev: { 43: { roles: ['77', '88'], t: T3 } } }), G2);
  miembro3.roles = [];
  await o.antiraidVuelta(T3 + 28.5 * 60e3);
  miembro3.roles = ['77'];
  ok(JSON.stringify(((est2().dev || {})['43'] || {}).roles) === '["77","88"]', 'una segunda acción sobre la misma persona no borra los roles guardados',
    JSON.stringify(est2().dev));
  // el cierre vencido que no se pudo abrir sigue cerrado, avisa una vez y reintenta a los 10 minutos
  o.antiraidGuardar({ gid: G2, cfg: { cerrado: { hasta: new Date(T3 + 29 * 60e3).toISOString(), nivel: 1 } }, solo: ['cerrado'] });
  abrirOk = false;
  k = Object.keys(m3).length;
  await o.antiraidVuelta(T3 + 30 * 60e3);
  q = p3.length;
  await o.antiraidVuelta(T3 + 31 * 60e3);
  const reintento = p3.slice(q).some((p) => p.u.endsWith('/incident-actions'));
  ok(!!o.antiraidCfg(G2).cerrado && nuevos(k).filter((x) => /no pude abrir/.test(x.content || '')).length === 1 && !reintento,
    'si no pudo abrir, sigue cerrado (no se olvida del nivel de antes), avisa una vez y no insiste cada minuto');
  abrirOk = true;
  await o.antiraidVuelta(T3 + 41 * 60e3);
  ok(!o.antiraidCfg(G2).cerrado, 'a los 10 minutos vuelve a probar, y abre');
  // el bot ya no está en el servidor: una hora sin preguntar
  audit3.status = 404;
  await o.antiraidVuelta(T3 + 42 * 60e3);
  q = p3.length;
  await o.antiraidVuelta(T3 + 43 * 60e3);
  ok(!p3.slice(q).length, 'si Discord dice que el servidor no existe (sacaron al bot), deja de preguntar una hora');

  // ── 29/11/2026: el raid que detecta Discord, los webhooks en masa y «Borrar sus webhooks», sobre el objeto ──
  const G4 = '300000000000000004', CANAL4 = '555000000000000004';
  // los botones piden IDs de Discord de verdad (5 a 25 cifras): la cuenta que crea webhooks y la otra
  const RAID9 = '900000000000000009', OTRA8 = '900000000000000008';
  U[RAID9] = { bot: false, username: 'raider', global_name: 'Raider' };
  U[OTRA8] = { bot: false, username: 'otra' };
  let inc4 = {};
  let reg4 = [];
  const T4h = Date.parse('2026-11-29T21:03:00-05:00');
  const H61 = AR.snowflakeDe(T4h), H62 = AR.snowflakeDe(T4h + 5e3), H63 = AR.snowflakeDe(T4h + 9e3), H60 = AR.snowflakeDe(T4h - 40 * 86400e3);
  // (el 60 es de hace 40 días, de una integración: «Borrar sus webhooks» no lo toca)
  let hooks4 = [{ id: H61, user: { id: RAID9 } }, { id: H62, user: { id: RAID9 } }, { id: H63, user: { id: OTRA8 } }, { id: H60, user: { id: RAID9 } }];
  const p4 = [];
  const m4 = {};
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    if (url.startsWith('https://avisos/')) return antesF(u, op);
    const b = op.body ? JSON.parse(op.body) : null;
    p4.push({ u: url, m: op.method || 'GET', b });
    if (url.includes('with_counts')) return new Response(JSON.stringify({ approximate_member_count: 900, incidents_data: inc4 }));
    if (url.endsWith('/roles')) return new Response(JSON.stringify([]));
    if (url.includes('/audit-logs')) {
      const desde = BigInt(new URL(url).searchParams.get('after') || '0');
      return new Response(JSON.stringify({ audit_log_entries: reg4.filter((e) => BigInt(e.id) > desde), users: Object.entries(U).map(([id, x]) => ({ id, ...x })) }));
    }
    if (url.endsWith('/webhooks') && (op.method || 'GET') === 'GET') return new Response(JSON.stringify(hooks4));
    if (/\/webhooks\/\d+$/.test(url) && op.method === 'DELETE') { hooks4 = hooks4.filter((w) => !url.endsWith('/' + w.id)); return new Response(null, { status: 204 }); }
    if ((op.method || 'GET') === 'POST' && url.endsWith('/channels/' + CANAL4 + '/messages')) {
      const id = 'a' + p4.length;
      m4[id] = b;
      return new Response(JSON.stringify({ id }));
    }
    return new Response(JSON.stringify({ id: 'm' }));
  };
  const T4 = Date.parse('2026-11-29T21:00:00-05:00');
  o.antiraidGuardar({ gid: G4, cfg: { canal: CANAL4, oleada: true, staff: true } });
  // una detección vieja (de ayer): no se avisa, pero queda anotada
  inc4 = { raid_detected_at: new Date(T4 - 26 * 3600e3).toISOString() };
  await o.antiraidVuelta(T4);
  const tit4 = () => Object.values(m4).map((x) => (x && x.embeds && x.embeds[0] && x.embeds[0].title) || '');
  ok(!tit4().some((x) => /detectó/.test(x)), 'una detección de Discord de ayer no se avisa');
  inc4 = { ...inc4, raid_detected_at: new Date(T4 + 30e3).toISOString() };
  await o.antiraidVuelta(T4 + 60e3);
  await o.antiraidVuelta(T4 + 2 * 60e3);
  ok(tit4().filter((x) => /detectó un raid/.test(x)).length === 1, 'Discord detecta un raid: aviso, una sola vez aunque siga marcado', tit4().join(' | '));
  inc4 = { ...inc4, dm_spam_detected_at: new Date(T4 + 2.5 * 60e3).toISOString() };
  await o.antiraidVuelta(T4 + 3 * 60e3);
  ok(tit4().filter((x) => /mensaje directo/.test(x)).length === 1, 'y el spam por mensaje directo, aparte');
  // webhooks en masa por una cuenta que no es un bot
  reg4 = echa(3, RAID9, 10e3, 50).map((e, k) => ({ ...e, id: sf(T4 + 3.2 * 60e3 + k * 10e3) }));
  await o.antiraidVuelta(T4 + 4 * 60e3);
  const avW = Object.entries(m4).find(([, x]) => x && x.embeds && /Webhooks creados/.test(x.embeds[0].title));
  ok(!!avW, 'tres webhooks en medio minuto: aviso', tit4().join(' | '));
  // entre vueltas también: dos en una y uno en la siguiente
  reg4 = [...reg4, ...echa(2, OTRA8, 10e3, 50).map((e, k) => ({ ...e, id: sf(T4 + 4.2 * 60e3 + k * 10e3) }))];
  await o.antiraidVuelta(T4 + 5 * 60e3);
  reg4 = [...reg4, ...echa(1, OTRA8, 10e3, 50).map((e) => ({ ...e, id: sf(T4 + 5.3 * 60e3) }))];
  await o.antiraidVuelta(T4 + 6 * 60e3);
  ok(Object.values(m4).filter((x) => x && x.embeds && /Webhooks creados/.test(x.embeds[0].title)).length === 2,
    'los webhooks se cuentan entre vueltas (dos en una, uno en la siguiente)');
  // «Borrar sus webhooks»: sólo los de esa persona
  const bH = avW[1].components[0].components.find((x) => /^ar:x:hooks:/.test(x.custom_id));
  const i4 = { guild_id: G4, application_id: 'app', token: 'tok', app_permissions: '8', member: { user: { id: DUENO_G }, permissions: '8' },
    data: { custom_id: bH.custom_id }, message: { ...avW[1], id: AR.snowflakeDe(T4 + 4 * 60e3) } };
  AR.componente(i4, env, {}, h);
  await Promise.all(promesas.splice(0));
  const edH = p4.filter((p) => p.u.includes('/messages/@original')).pop();
  ok(hooks4.map((w) => w.id).join() === H63 + ',' + H60 && edH && /borró 2 webhooks/.test(edH.b.embeds[0].description)
    && !edH.b.components[0].components.some((x) => /^ar:x:hooks:/.test(x.custom_id)),
  '«Borrar sus webhooks» borra los dos nuevos de esa cuenta (no el de otro ni uno viejo de una integración), lo dice en el aviso y el botón se va', JSON.stringify([hooks4, edH && edH.b.embeds[0].description]));

  // ── 🧨 el anti-nuke, el anti-bot, la copia y la restauración, sobre el objeto (29/11/2026) ──
  const G5 = '300000000000000005', CANAL5 = '555000000000000005', DUENO5 = '900000000000000001';
  const MOD5 = '900000000000000002', AMIGO5 = '900000000000000003', BOTNUEVO = '900000000000000004', BOTVIEJO = '900000000000000006';
  U[MOD5] = { bot: false, username: 'mod' };
  U[AMIGO5] = { bot: false, username: 'amigo' };
  U[BOTNUEVO] = { bot: true, username: 'nuker' };
  U[BOTVIEJO] = { bot: true, username: 'wick' };
  U[DUENO5] = { bot: false, username: 'dueno' };
  let reg5 = [];
  const p5 = [];
  const m5 = {};
  let canales5 = [{ id: '1001', name: 'general', type: 0, parent_id: '1002', position: 1, permission_overwrites: [{ id: '1050', type: 0, allow: '0', deny: '1024' }] },
    { id: '1002', name: 'Charla', type: 4, position: 0, permission_overwrites: [] }, { id: '1003', name: 'reglas', type: 0, position: 2, permission_overwrites: [] }];
  let roles5 = [{ id: G5, name: '@everyone', permissions: '0' }, { id: '1050', name: 'Mods', permissions: '6', position: 2 }];
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    if (url.startsWith('https://avisos/')) return antesF(u, op);
    const metodo = op.method || 'GET';
    const b = op.body ? JSON.parse(op.body) : null;
    p5.push({ u: url, m: metodo, b });
    if (url.includes('with_counts') || (new RegExp('/guilds/' + G5 + '$').test(url) && metodo === 'GET')) return new Response(JSON.stringify({ owner_id: DUENO5, approximate_member_count: 50 }));
    if (url.endsWith('/guilds/' + G5 + '/roles') && metodo === 'GET') return new Response(JSON.stringify(roles5));
    if (url.endsWith('/guilds/' + G5 + '/channels') && metodo === 'GET') return new Response(JSON.stringify(canales5));
    if (url.includes('/audit-logs')) {
      const desde = BigInt(new URL(url).searchParams.get('after') || '0');
      return new Response(JSON.stringify({ audit_log_entries: reg5.filter((e) => BigInt(e.id) > desde), users: Object.entries(U).map(([id, x]) => ({ id, ...x })) }));
    }
    if (/\/members\/\d+$/.test(url) && metodo === 'GET') return new Response(JSON.stringify({ roles: url.endsWith(AMIGO5) ? ['10777'] : ['1050'] }));
    if (url.endsWith('/guilds/' + G5 + '/roles') && metodo === 'POST') return new Response(JSON.stringify({ id: '2' + (1000 + p5.length) }));
    if (url.endsWith('/guilds/' + G5 + '/channels') && metodo === 'POST') return new Response(JSON.stringify({ id: '3' + (1000 + p5.length) }));
    if (metodo === 'POST' && url.endsWith('/channels/' + CANAL5 + '/messages')) { const id = 'n' + p5.length; m5[id] = b; return new Response(JSON.stringify({ id })); }
    if (metodo === 'DELETE' || metodo === 'PUT' || metodo === 'PATCH') return new Response(null, { status: 204 });
    return new Response(JSON.stringify({ id: 'm' }));
  };
  const T5 = Date.parse('2026-11-29T22:00:00-05:00');
  // ⏳ LA PRUEBA SE VENCÍA SOLA (20/12/2026): sus fechas son del 29/11 y lo que guarda el objeto (desde cuándo se castiga, hasta
  // cuándo se devuelven los roles) lo fecha el reloj de verdad. De acá en adelante el reloj arranca el día de la prueba
  const reloj = Date.now, corrido = reloj() - (T5 - 3600e3);
  Date.now = () => reloj() - corrido;
  o.antiraidGuardar({ gid: G5, cfg: { canal: CANAL5, staff: true, castigo: 'banear', antibot: true, copia: true, confianza: ['u' + AMIGO5, 'r10777', 'x1'] } });
  ok(o.antiraidCfg(G5).castigo === 'banear' && o.antiraidCfg(G5).confianza.join() === 'u' + AMIGO5 + ',r10777'
    && o.antiraidGuardar({ gid: G5, cfg: { castigo: 'matar' }, solo: ['castigo'] }).cfg.castigo === '',
  'se guarda el castigo (uno de la lista) y la lista de confianza (sólo IDs de verdad)');
  o.antiraidGuardar({ gid: G5, cfg: { castigo: 'banear' }, solo: ['castigo'] });
  await o.antiraidVuelta(T5);
  ok(o.antiraidCopiaVer({ gid: G5 }).canales === 3 && o.antiraidCopiaVer({ gid: G5 }).roles === 1, 'la primera vuelta hace la copia: 3 canales y 1 rol');
  const tit5 = () => Object.values(m5).map((x) => (x && x.embeds && x.embeds[0] && x.embeds[0].title) || x.content || '');
  // un mod (que no está en la lista) borra tres canales seguidos: lo banea al instante
  reg5 = echa(3, MOD5, 8e3, 12).map((e, k) => ({ ...e, id: sf(T5 + 20e3 + k * 8e3) }));
  await o.antiraidVuelta(T5 + 60e3);
  const ban = p5.find((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + MOD5));
  const avB = Object.values(m5).find((x) => x && x.embeds && /Borrados en masa/.test(x.embeds[0].title));
  ok(!!ban && avB && /baneé/.test(avB.embeds[0].description) && avB.components[0].components[0].label === 'Desbanear'
    && avB.components[0].components.some((x) => /^ar:x:restaurar:/.test(x.custom_id)),
  'un mod borra tres canales: el anti-nuke lo banea al instante, lo dice y deja «Desbanear» y «Restaurar lo borrado»', tit5().join(' | '));
  // el mismo hace más: no lo banea dos veces
  const nBans = () => p5.filter((x) => x.m === 'PUT' && x.u.includes('/bans/')).length;
  reg5 = [...reg5, ...echa(2, MOD5, 8e3, 12).map((e, k) => ({ ...e, id: sf(T5 + 70e3 + k * 8e3) }))];
  await o.antiraidVuelta(T5 + 2 * 60e3);
  ok(nBans() === 1, 'una persona se castiga una vez (no lo banea en cada vuelta)');
  // alguien de la lista de confianza (por persona) y el dueño: sólo aviso
  reg5 = [...reg5, ...echa(3, AMIGO5, 8e3, 32).map((e, k) => ({ ...e, id: sf(T5 + 130e3 + k * 8e3) })),
    ...echa(3, DUENO5, 8e3, 12).map((e, k) => ({ ...e, id: sf(T5 + 140e3 + k * 8e3) }))];
  await o.antiraidVuelta(T5 + 3 * 60e3);
  const avConf = Object.values(m5).filter((x) => x && x.embeds && /lista de confianza/.test(x.embeds[0].description));
  ok(nBans() === 1 && avConf.length === 1, 'la lista de confianza y el dueño no se castigan; el de la lista recibe el aviso que lo dice');
  // el anti-bot: un bot que agrega el mod (afuera de la lista) sale; uno que agrega el dueño, no
  const nSaca = (id) => p5.filter((x) => x.m === 'DELETE' && x.u.endsWith('/members/' + id)).length;
  reg5 = [...reg5, { id: sf(T5 + 200e3), user_id: MOD5, target_id: BOTNUEVO, action_type: 28 }, { id: sf(T5 + 205e3), user_id: DUENO5, target_id: '900000000000000007', action_type: 28 }];
  await o.antiraidVuelta(T5 + 4 * 60e3);
  ok(nSaca(BOTNUEVO) === 1 && nSaca('900000000000000007') === 0 && tit5().some((x) => /Saqué un bot/.test(x)) && !Object.values(m5).some((x) => x && x.embeds && /^🤖 Se agregó un bot/.test(x.embeds[0].title) && x.embeds[0].description.includes(BOTNUEVO))
    && Object.values(m5).some((x) => x && x.embeds && /^🤖 Se agregó un bot/.test(x.embeds[0].title) && x.embeds[0].description.includes('900000000000000007')),
    'el anti-bot saca al bot que agregó alguien de afuera de la lista (y no el que agregó el dueño), y del que sacó no repite «se agregó un bot» (del que agregó el dueño, sí)', tit5().join(' | '));
  // un bot que ya estaba (otro anti-raid) banea en masa: sólo aviso; uno agregado mientras se vigila: afuera
  reg5 = [...reg5, ...echa(5, BOTVIEJO, 5e3, 22).map((e, k) => ({ ...e, id: sf(T5 + 250e3 + k * 5e3) })),
    ...echa(5, '900000000000000007', 5e3, 22).map((e, k) => ({ ...e, id: sf(T5 + 260e3 + k * 5e3 + 1) }))];
  U['900000000000000007'] = { bot: true, username: 'otro' };
  await o.antiraidVuelta(T5 + 5 * 60e3);
  ok(nSaca(BOTVIEJO) === 0 && nSaca('900000000000000007') === 1 && nBans() === 1,
    'un bot que ya estaba y banea en masa (puede ser otro anti-raid) sólo avisa; uno agregado mientras se vigila sale', p5.filter((x) => x.m === 'DELETE').map((x) => x.u.split('/').pop()).join());
  // la copia no se pisa después de un ataque
  canales5 = canales5.filter((c) => c.id === '1003');
  roles5 = roles5.filter((r) => r.id === G5);
  const tCopia = o.antiraidCopiaVer({ gid: G5 }).t;
  await o.antiraidVuelta(T5 + 6 * 3600e3 + 60e3);
  ok(o.antiraidCopiaVer({ gid: G5 }).t === tCopia, 'después de un ataque la copia no se pisa (se queda la del servidor sano)');
  // restaurar: faltan la categoría, el canal y el rol de Mods
  const rs = await o.antiraidRestaurar({ gid: G5, quien: DUENO5 });
  ok(rs.roles === 1 && rs.canales === 2 && o.antiraidCopiaVer({ gid: G5 }).restaurando, 'restaurar: faltan 1 rol y 2 canales, y quedan en cola');
  const q5 = p5.length;
  await o.antiraidVuelta(T5 + 6 * 3600e3 + 2 * 60e3);
  const creados = p5.slice(q5).filter((x) => x.m === 'POST' && /\/guilds\/\d+\/(roles|channels)$/.test(x.u));
  const general = creados.find((x) => x.b && x.b.name === 'general');
  const categ = creados.find((x) => x.b && x.b.name === 'Charla');
  ok(creados.length === 3 && /roles$/.test(creados[0].u) && categ && general && creados.indexOf(categ) < creados.indexOf(general)
    && general.b.permission_overwrites.length === 1 && general.b.permission_overwrites[0].id !== '1050' && general.b.parent_id && general.b.parent_id !== '1002'
    && !o.antiraidCopiaVer({ gid: G5 }).restaurando && tit5().some((x) => /Restauración lista/.test(x)),
  'la restauración crea el rol, después la categoría y el canal adentro con el permiso del rol nuevo, y avisa al terminar', JSON.stringify(creados.map((x) => x.b && x.b.name)));
  // el panel: la página 2 y elegir el castigo
  const i5 = (custom_id, extra = {}) => ({ guild_id: G5, application_id: 'app', token: 'tok', app_permissions: '8',
    member: { user: { id: DUENO5 }, permissions: '8' }, data: { custom_id, ...extra }, type: 3, message: { flags: 32768 } });
  const envG5 = env;
  AR.componente(i5('ar:castigo', { values: ['aislar'] }), envG5, {}, h);
  await Promise.all(promesas.splice(0));
  AR.componente(i5('ar:confianza', { values: ['900000000000000009', '10777'], resolved: { roles: { 10777: {} } } }), envG5, {}, h);
  await Promise.all(promesas.splice(0));
  const ed5 = p5.filter((x) => x.u.includes('/messages/@original')).pop();
  ok(o.antiraidCfg(G5).castigo === 'aislar' && o.antiraidCfg(G5).confianza.join() === 'u900000000000000009,r10777' && ed5 && /Lista de confianza/.test(TX(ed5.b)),
    'el panel: el castigo se elige con el menú y la lista de confianza con el de personas y roles (y se queda en la página 2)');
  // desbanear desde el aviso
  AR.componente({ guild_id: G5, application_id: 'app', token: 'tok', member: { user: { id: DUENO5 }, permissions: '8' },
    data: { custom_id: 'ar:x:desbanear:' + G5 + ':' + MOD5 }, message: avB }, envG5, {}, h);
  await Promise.all(promesas.splice(0));
  ok(p5.some((x) => x.m === 'DELETE' && x.u.endsWith('/bans/' + MOD5)), '«Desbanear» desbanea');

  // ── 🎯 lo de FFA sobre el objeto: «⚙️ ⬌ STAFF» (webhooks) no avisa; uno con expulsar sí, y «Ya lo vimos» acepta ──
  const G6 = '300000000000000006', CANAL6 = '555000000000000006', STAFF6 = '900000000000000021', NUEVO6 = '900000000000000022';
  U[STAFF6] = { bot: false, username: 'xubaru' };
  U[NUEVO6] = { bot: false, username: 'quasimoto' };
  let reg6 = [];
  const p6 = [];
  const m6 = {};
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    const metodo = op.method || 'GET';
    const b = op.body ? JSON.parse(op.body) : null;
    p6.push({ u: url, m: metodo, b });
    if (new RegExp('/guilds/' + G6 + '$').test(url)) return new Response(JSON.stringify({ owner_id: '900000000000000020' }));
    if (url.endsWith('/guilds/' + G6 + '/roles')) {
      return new Response(JSON.stringify([{ id: '60001', name: '⚙️ ⬌ STAFF', permissions: String((1 << 29) | (1 << 13)) },
        { id: '60002', name: 'Mods', permissions: String(2 | (1 << 13)) }]));
    }
    if (url.includes('/audit-logs')) {
      const desde = BigInt(new URL(url).searchParams.get('after') || '0');
      return new Response(JSON.stringify({ audit_log_entries: reg6.filter((e) => BigInt(e.id) > desde), users: Object.entries(U).map(([id, x]) => ({ id, ...x })) }));
    }
    if (metodo === 'POST' && url.endsWith('/channels/' + CANAL6 + '/messages')) { const id = 'f' + p6.length; m6[id] = b; return new Response(JSON.stringify({ id })); }
    return new Response(JSON.stringify({ id: 'm' }));
  };
  const T6 = Date.parse('2026-11-28T23:30:00-05:00');
  o.antiraidGuardar({ gid: G6, cfg: { canal: CANAL6, staff: true, auto: true } });
  await o.antiraidVuelta(T6);
  const darRol = (t, rol, nombre) => ({ id: sf(t), user_id: STAFF6, target_id: NUEVO6, action_type: 25, changes: [{ key: '$add', new_value: [{ id: rol, name: nombre }] }] });
  reg6 = [darRol(T6 + 30e3, '60001', '⚙️ ⬌ STAFF')];
  await o.antiraidVuelta(T6 + 60e3);
  const avs6 = () => Object.values(m6).filter((x) => x && x.embeds && /rol peligroso/.test(x.embeds[0].title));
  ok(avs6().length === 0, 'el rol de staff de FFA (webhooks y mensajes, sin expulsar ni banear) dado a una persona: no avisa');
  reg6 = [...reg6, darRol(T6 + 90e3, '60002', 'Mods')];
  await o.antiraidVuelta(T6 + 2 * 60e3);
  ok(avs6().length === 1 && /puede \*\*expulsar\*\*/.test(avs6()[0].embeds[0].description), 'un rol que deja expulsar: avisa y dice «expulsar»', avs6().map((x) => x.embeds[0].description).join(' | '));
  // «Ya lo vimos»: esa persona queda aceptada; otro rol grave para ella más tarde no avisa ni la toca AUTOMÁTICO
  const ok6 = avs6()[0].components[0].components.find((x) => /^ar:x:ok:/.test(x.custom_id));
  const promesas6 = [];
  const h6 = { ...h, luego: (ctx, pr) => promesas6.push(pr) };
  AR.componente({ guild_id: G6, application_id: 'app', token: 'tok', member: { user: { id: '900000000000000020' }, permissions: '8' },
    data: { custom_id: ok6.custom_id }, message: avs6()[0] }, env, {}, h6);
  await Promise.all(promesas6.splice(0));
  reg6 = [...reg6, darRol(T6 + 25 * 60e3, '60002', 'Mods')];
  await o.antiraidVuelta(T6 + 26 * 60e3);
  await o.antiraidVuelta(T6 + 29 * 60e3);
  ok(avs6().length === 1 && !p6.some((x) => x.m === 'PATCH' && x.u.endsWith('/members/' + NUEVO6)),
    '«Ya lo vimos» acepta a esa persona: no se vuelve a avisar por ella ni AUTOMÁTICO le saca los roles');
  {
  // ── 🔎 LA AUDITORÍA DEL 29/11/2026, sobre el objeto: cada hallazgo arreglado, con el caso que lo rompía ──
  sql.exec('DELETE FROM antiraid');   // de acá en adelante, un servidor solo (los de arriba ya se probaron)
  sql.exec('DELETE FROM antiraid_copia');
  o.yo = '919999999999999999';
  const G7 = '300000000000000007', C7 = '555000000000000007', C7b = '555000000000000077';
  const id7 = (k) => '91000000000000' + String(1000 + k);
  const DUE7 = id7(1), ATK7 = id7(2), MOD7 = id7(3), CONF7 = id7(4), BOT7 = id7(5), BOTX = id7(6), ADM7 = id7(7);
  Object.assign(U, { [DUE7]: { bot: false, username: 'dueno7' }, [ATK7]: { bot: false, username: 'atacante' }, [MOD7]: { bot: false, username: 'mod7' },
    [CONF7]: { bot: false, username: 'confiable' }, [BOT7]: { bot: true, username: 'tickets' }, [BOTX]: { bot: true, username: 'nuker' }, [ADM7]: { bot: false, username: 'admin7' } });
  const T7 = Date.parse('2026-11-30T20:00:00-05:00');
  const en = (min) => T7 + min * 60e3;
  let k7 = 0;
  const ent = (min, quien, tipo, extra = {}) => ({ id: AR.snowflakeDe(en(min) + (k7++ % 997)), user_id: quien, action_type: tipo, ...extra });
  const viejaCuenta = (k) => AR.snowflakeDe(T7 - (40 + k) * 86400e3);
  const J = (x, st = 200) => new Response(JSON.stringify(x), { status: st });
  const s7 = { reg: [], p: [], msgs: {}, falla: [], owner: DUE7, vl: 1, n: 100, inc: {}, hooks: [],
    miembro: { [o.yo]: ['71000000000007102'], [ATK7]: ['71000000000007101'], [MOD7]: ['71000000000007101'], [CONF7]: ['71000000000007101'], [ADM7]: ['71000000000007101'] },
    roles: [{ id: G7, name: '@everyone', permissions: '0', position: 0 }, { id: '71000000000007101', name: 'Mods', permissions: '6', position: 3 },
      { id: '71000000000007102', name: 'Liga', permissions: '8', position: 5, managed: true, tags: { bot_id: o.yo } }, { id: '71000000000007105', name: 'VIP', permissions: '0', position: 9 }],
    canales: [{ id: '7201', name: 'general', type: 0, parent_id: '7202', position: 1, permission_overwrites: [{ id: '71000000000007101', type: 0, allow: '1024', deny: '0' }] },
      { id: '7202', name: 'Charla', type: 4, position: 0, permission_overwrites: [] },
      { id: '7203', name: 'reglas', type: 0, parent_id: '7202', position: 2, permission_overwrites: [{ id: '71000000000007101', type: 0, allow: '2048', deny: '0' }] },
      { id: '7204', name: 'anuncios', type: 0, position: 3, permission_overwrites: [] }, { id: '7205', name: 'memes', type: 0, position: 4, permission_overwrites: [] }] };
  const posR = (id) => ((s7.roles.find((r) => r.id === String(id)) || {}).position || 0);
  globalThis.fetch = async (u, op = {}) => {
    const url = String(u);
    if (url.startsWith('https://avisos/')) return antesF(u, op);
    const m = op.method || 'GET';
    const b = op.body ? JSON.parse(op.body) : null;
    s7.p.push({ u: url, m, b });
    // un fallo programado: [patrón, estado, veces] (-1 = siempre)
    for (const f of s7.falla) if (f[2] !== 0 && new RegExp(f[0]).test(m + ' ' + url)) { if (f[2] > 0) f[2]--; return J({}, f[1]); }
    if (new RegExp('/guilds/' + G7 + '(\\?with_counts=true)?$').test(url) && m === 'GET') {
      return J({ owner_id: s7.owner, approximate_member_count: s7.n, verification_level: s7.vl, incidents_data: s7.inc, roles: s7.roles });
    }
    if (url.endsWith('/guilds/' + G7 + '/roles') && m === 'GET') return J(s7.roles);
    if (url.endsWith('/guilds/' + G7 + '/channels') && m === 'GET') return J(s7.canales);
    if (url.includes('/guilds/' + G7 + '/audit-logs')) {
      const desde = BigInt(new URL(url).searchParams.get('after') || '0');
      return J({ audit_log_entries: s7.reg.filter((e) => BigInt(e.id) > desde).slice(0, 100), users: Object.entries(U).map(([id, x]) => ({ id, ...x })) });
    }
    if (url.includes('/audit-logs')) return J({ audit_log_entries: [], users: [] });
    const mb = new RegExp('/guilds/' + G7 + '/members/(\\d+)$').exec(url);
    if (mb && m === 'GET') return s7.miembro[mb[1]] === 404 ? J({}, 404) : J({ roles: s7.miembro[mb[1]] || [], user: { id: mb[1], bot: !!(U[mb[1]] || {}).bot } });
    if (mb && m === 'PATCH' && b && b.roles) {
      const altos = (s7.miembro[mb[1]] || []).filter((r) => posR(r) >= 5 || (s7.roles.find((x) => x.id === r) || {}).managed);
      if (altos.some((r) => !b.roles.includes(r))) return J({ code: 50013 }, 403);
      s7.miembro[mb[1]] = b.roles;
      return new Response(null, { status: 204 });
    }
    if (m === 'POST' && /\/channels\/555\d+\/messages$/.test(url)) { const id = AR.snowflakeDe(T7 + s7.p.length); s7.msgs[id] = { ...b, canal: url.split('/')[5] }; return J({ id }); }
    const mm = /\/channels\/\d+\/messages\/(\d+)$/.exec(url);
    if (mm) { if (m === 'PATCH') s7.msgs[mm[1]] = { ...s7.msgs[mm[1]], ...b }; return s7.msgs[mm[1]] ? J(s7.msgs[mm[1]]) : J({}, 404); }
    if (url.endsWith('/guilds/' + G7 + '/roles') && m === 'POST') { const id = String(7400 + s7.p.length); s7.roles.push({ id, name: b.name, position: 1, permissions: b.permissions }); return J({ id }); }
    if (url.endsWith('/guilds/' + G7 + '/channels') && m === 'POST') { const id = String(7500 + s7.p.length); s7.canales.push({ id, ...b }); return J({ id }); }
    if (url.endsWith('/guilds/' + G7 + '/webhooks')) return J(s7.hooks);
    if (url.endsWith('/guilds/' + G7 + '/invites')) return J([{ code: 'nueva7', created_at: new Date(T7).toISOString() }]);
    if (/\/auto-moderation\/rules$/.test(url) && m === 'GET') return J([{ id: '7601', trigger_type: 1, name: 'Liga Global · invitaciones ajenas', trigger_metadata: { allow_list: ['discord.gg/liga'] } }]);
    if (m === 'DELETE' || m === 'PUT' || m === 'PATCH') return new Response(null, { status: 204 });
    return J({ id: 'x' });
  };
  const est7 = () => JSON.parse((sql.exec('SELECT est FROM antiraid WHERE gid = ?', G7).toArray()[0] || {}).est || '{}');
  const pend7 = (uid) => Object.values(est7().pend || {}).filter((p) => p.a && p.a.uid === uid);
  const avisos7 = (re) => Object.entries(s7.msgs).filter(([, x]) => x && x.embeds && re.test(x.embeds[0].title));
  const hizo = (m, re, desde = 0) => s7.p.slice(desde).some((x) => x.m === m && re.test(x.u));
  const V7 = (min) => o.antiraidVuelta(en(min));
  const cfg7 = (c) => o.antiraidGuardar({ gid: G7, cfg: { canal: C7, staff: true, ...c } });
  const borra = (min, quien, n = 3, ids = []) => Array.from({ length: n }, (_, k) => ent(min + k * 0.1, quien, 12, { target_id: ids[k] || String(7800 + k7) }));
  const pr7 = [];
  const h7 = { ...h, luego: (ctx, pr) => pr7.push(pr), nombre: 'DDF', pasan: ['discord.gg/liga'] };
  const tocar = async (quien, custom_id, message, extra = {}) => {
    AR.componente({ guild_id: G7, application_id: o.yo, token: 'tok7', app_permissions: '8', member: { user: { id: quien }, permissions: '8', roles: extra.roles || [] },
      data: { custom_id, ...(extra.data || {}) }, message, type: 3 }, env, {}, h7);
    await Promise.all(pr7.splice(0));
  };
  const editado = () => (s7.p.filter((x) => x.u.includes('/webhooks/' + o.yo + '/tok7/messages/@original')).pop() || {}).b;
  const aparte7 = () => (s7.p.filter((x) => x.m === 'POST' && x.u.endsWith('/webhooks/' + o.yo + '/tok7')).pop() || {}).b;

  // 1 · la lista de confianza: AUTOMÁTICO tampoco la toca (decía «sólo avisa» y a los dos minutos le sacaba los roles)
  cfg7({ auto: true, confianza: ['u' + CONF7] });
  await V7(0);
  s7.reg.push(...borra(0.2, CONF7));
  await V7(1);
  const avConf7 = avisos7(/Borrados en masa/).pop();
  ok(avConf7 && /lista de confianza/.test(avConf7[1].embeds[0].description) && /decide el staff$/.test(avConf7[1].embeds[0].footer.text) && !pend7(CONF7).length,
    '🔎 alguien de la lista de confianza borra en masa: el aviso lo dice, el pie no promete AUTOMÁTICO y no queda nada esperando');
  await V7(3.5);
  ok(!hizo('PATCH', new RegExp('/members/' + CONF7 + '$')), '🔎 y a los dos minutos AUTOMÁTICO no le saca los roles');

  // 2 · sacar un bot cualquiera es rutina: AUTOMÁTICO no actúa; los emojis tampoco
  s7.reg.push(ent(4, MOD7, 20, { target_id: BOT7 }), ...Array.from({ length: 5 }, (_, k) => ent(4.1 + k * 0.05, MOD7, 62, { target_id: String(7900 + k) })));
  await V7(5);
  ok(avisos7(/Sacaron un bot/).length === 1 && avisos7(/Emojis/).length === 1 && !pend7(MOD7).length,
    '🔎 sacar un bot que no era de confianza y borrar cinco emojis avisan, pero AUTOMÁTICO no espera para sacarle los roles a nadie');

  // 3 · cerrar desde un aviso deja «Abrir el servidor» ahí mismo, y bajar a mano lo que subió el pánico no avisa
  await tocar(MOD7, 'ar:x:cerrar:' + G7, { embeds: [{ title: 'x', description: 'aviso' }], components: [{ type: 1, components: [{ custom_id: 'ar:x:cerrar:' + G7 }, { custom_id: 'ar:x:ok:' + G7 }] }] });
  const trasCerrar = editado();
  ok(trasCerrar && trasCerrar.components[0].components[0].custom_id === 'ar:x:abrir:' + G7 && o.antiraidCfg(G7).cerrado && o.antiraidCfg(G7).cerrado.nivel === 1
    && /se abre con el botón/.test(trasCerrar.embeds[0].description),
  '🔎 «Cerrar el servidor» desde un aviso deja «Abrir el servidor» al lado (antes mandaba a /antiraid, que es sólo del dueño)');
  // (el cierre vence con la hora de verdad; la prueba corre «en el futuro»: se lo pone en la suya)
  o.antiraidGuardar({ gid: G7, cfg: { cerrado: { hasta: new Date(en(60)).toISOString(), nivel: 1 } }, solo: ['cerrado'] });
  s7.reg.push(ent(6, MOD7, 1, { target_id: G7, changes: [{ key: 'verification_level', old_value: 4, new_value: 1 }] }));
  await V7(7);
  ok(!avisos7(/Bajaron la seguridad/).length, '🔎 bajar a mano la verificación que subió el pánico no es «bajar la seguridad»');
  o.antiraidGuardar({ gid: G7, cfg: { cerrado: null }, solo: ['cerrado'] });
  // 18 · sin poder leer el servidor no se sube la verificación (y al abrir no se baja a 1)
  s7.falla.push(['^GET .*/guilds/' + G7 + '$', 503, 1]);
  await tocar(MOD7, 'ar:x:cerrar:' + G7, { embeds: [{ title: 'x', description: 'aviso' }], components: [{ type: 1, components: [{ custom_id: 'ar:x:cerrar:' + G7 }] }] });
  const c18 = o.antiraidCfg(G7).cerrado;
  const n18 = s7.p.length;
  await tocar(MOD7, 'ar:x:abrir:' + G7, { embeds: [{ title: 'x', description: 'aviso' }], components: [{ type: 1, components: [{ custom_id: 'ar:x:abrir:' + G7 }] }] });
  ok(c18 && c18.nivel === null && !s7.p.slice(n18).some((x) => x.m === 'PATCH' && new RegExp('/guilds/' + G7 + '$').test(x.u)) && !o.antiraidCfg(G7).cerrado
    && /no la toqué/.test(editado().embeds[0].description),
  '🔎 sin leer cómo estaba la verificación no se sube, y al abrir no se toca (antes quedaba en «baja» diciendo «como estaba»)');

  // 4 · el staff que limpia un raid: banear cuentas nuevas y borrar los canales del atacante no se castiga
  cfg7({ auto: false, castigo: 'banear', oleada: true, confianza: [] });
  s7.inc = { raid_detected_at: new Date(en(8)).toISOString() };
  const creados = [0, 1, 2, 3, 4].map((k) => String(7700 + k));
  s7.reg.push(...creados.map((id, k) => ent(8 + k * 0.05, ATK7, 10, { target_id: id })));
  await V7(9);
  const banATK = hizo('PUT', new RegExp('/bans/' + ATK7 + '$'));
  s7.reg.push(...borra(9.1, MOD7, 5, creados), ...Array.from({ length: 5 }, (_, k) => ent(9.3 + k * 0.05, MOD7, 22, { target_id: AR.snowflakeDe(T7 - 86400e3 + k) })),
    ...Array.from({ length: 5 }, (_, k) => ent(9.6 + k * 0.05, ADM7, 22, { target_id: viejaCuenta(k) })));
  await V7(10);
  const limp = avisos7(/Expulsiones o baneos en masa/).find(([, x]) => x.embeds[0].description.includes(ADM7));
  ok(banATK && !hizo('PUT', new RegExp('/bans/' + MOD7 + '$')) && !avisos7(/Borrados en masa/).some(([, x]) => x.embeds[0].description.includes(MOD7))
    && limp && /el staff limpiando/.test(limp[1].embeds[0].description) && !hizo('PUT', new RegExp('/bans/' + ADM7 + '$')),
  '🔎 durante un raid: el atacante que llena el servidor de canales sale baneado, y el staff que borra esa basura, banea cuentas nuevas o banea en masa no');

  // 5 · el castigo no va para atrás, y uno sobre algo ya avisado sale en un aviso nuevo (antes baneaba sin decir nada)
  cfg7({ castigo: '', oleada: false });
  s7.inc = {};
  sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est7(), raidT: 0 }), G7);
  s7.reg.push(...borra(30, MOD7));
  await V7(31);
  cfg7({ castigo: 'banear' });
  const c5 = o.antiraidCfg(G7);
  sql.exec('UPDATE antiraid SET cfg = ? WHERE gid = ?', JSON.stringify({ ...c5, castigoT: en(31) }), G7);
  await V7(32);
  const sinBan = !hizo('PUT', new RegExp('/bans/' + MOD7 + '$'));
  s7.reg.push(...borra(32.2, MOD7));
  await V7(33);
  const avsMod = avisos7(/Borrados en masa/).filter(([, x]) => x.embeds[0].description.includes(MOD7));
  ok(sinBan && hizo('PUT', new RegExp('/bans/' + MOD7 + '$')) && avsMod.length === 2 && /baneé/.test(avsMod[1][1].embeds[0].description),
    '🔎 elegir «Banearlo» después de un aviso no castiga lo de antes; lo que hace después sí, y sale en un aviso nuevo con «Desbanear»', avsMod.length);

  // 23 · un castigo que falla por un error pasajero se reintenta; 24 · banear a quien ya se fue
  s7.miembro[ATK7] = 404;
  s7.falla.push(['^PUT .*/bans/' + ATK7 + '$', 503, 1]);
  const nB = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ATK7)).length;
  s7.reg.push(...borra(40, ATK7));
  await V7(41);
  await V7(42);
  const bansATK = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ATK7)).length - nB;
  const avATK = avisos7(/Borrados en masa/).filter(([, x]) => x.embeds[0].description.includes(ATK7)).pop();
  ok(bansATK === 2 && avATK && /ya se había ido del servidor/.test(avATK[1].embeds[0].description),
    '🔎 el baneo que Discord no contestó se reintenta en la vuelta siguiente, y a quien ya se fue se lo banea igual (para que no vuelva)', bansATK);
  s7.miembro[ATK7] = ['71000000000007101'];

  // 30 · sacar los roles de a los que alcanza; 12 · si le devuelven los roles y sigue, se lo frena otra vez; 13 · «Devolver» lleva de quién habla
  cfg7({ castigo: 'roles' });
  s7.miembro[ATK7] = ['71000000000007101', '71000000000007105'];
  s7.reg.push(...borra(50, ATK7));
  await V7(51);
  const avR1 = avisos7(/Borrados en masa/).filter(([, x]) => x.embeds[0].description.includes(ATK7)).pop();
  const devB1 = avR1 && avR1[1].components[0].components.find((x) => /^ar:x:devolver:/.test(x.custom_id));
  ok(JSON.stringify(s7.miembro[ATK7]) === '["71000000000007105"]' && /1 quedó/.test(avR1[1].embeds[0].description) && devB1 && devB1.custom_id === 'ar:x:devolver:' + G7 + ':' + ATK7 + ':' + ATK7,
    '🔎 un rol más alto que el del bot ya no salva a los demás: le saca los que alcanza, dice cuál quedó, y «Devolver» sabe de quién habla el aviso', JSON.stringify([s7.miembro[ATK7], devB1 && devB1.custom_id]));
  await tocar(ATK7, devB1.custom_id, avR1[1]);
  ok(/habla de ti/.test(JSON.stringify(aparte7() || {})), '🔎 la persona castigada no se toca a sí misma «Devolver los roles» (y no se acepta 90 días)');
  s7.miembro[ATK7] = ['71000000000007101'];
  s7.reg.push(...borra(52, ATK7));
  await V7(53);
  const avR2 = avisos7(/Borrados en masa/).filter(([, x]) => x.embeds[0].description.includes(ATK7));
  ok(avR2.length >= 2 && JSON.stringify(s7.miembro[ATK7]) === '[]' && /le saqué los roles/.test(avR2.pop()[1].embeds[0].description),
    '🔎 le devolvieron los roles y siguió borrando: otro aviso y otro castigo (la marca de «ya avisado» lo tapaba 20 minutos)');
  // 21 · «Devolver los roles» suma a los que tiene ahora y vale una vez
  s7.miembro[ATK7] = ['71000000000007106'];
  await tocar(DUE7, 'ar:x:devolver:' + G7 + ':' + ATK7 + ':' + ATK7, avR1[1]);
  const dev1 = JSON.stringify(s7.miembro[ATK7]);
  await tocar(DUE7, 'ar:x:devolver:' + G7 + ':' + ATK7 + ':' + ATK7, avR1[1]);
  ok(dev1 === '["71000000000007106","71000000000007101"]' && /ya le devolvieron/.test(editado().embeds[0].description),
    '🔎 «Devolver los roles» no borra lo que le dieron después, y un segundo toque no vuelve a dar lo que el staff le sacó', dev1);

  // 34 · @everyone con Administrador: el castigo también le saca el permiso
  cfg7({ castigo: 'banear' });
  s7.roles[0].permissions = '8';
  s7.reg.push(ent(60, ADM7, 31, { target_id: G7, changes: [{ key: 'permissions', old_value: '0', new_value: '8' }] }));
  await V7(61);
  const revert = s7.p.find((x) => x.m === 'PATCH' && x.u.endsWith('/guilds/' + G7 + '/roles/' + G7));
  const avEv = avisos7(/ganó permisos peligrosos/).pop();
  ok(revert && revert.b.permissions === '0' && avEv && /@everyone/.test(avEv[1].embeds[0].description) && /Le saqué a \*\*@everyone\*\*/.test(avEv[1].embeds[0].description),
    '🔎 a quien le da Administrador a @everyone se lo castiga y @everyone pierde el permiso (antes cualquiera que entrara era administrador)');
  s7.roles[0].permissions = '0';

  // 17 · un rol creado A MANO con Administrador al lado de un bot no pasa por el del bot
  cfg7({ castigo: '' });
  s7.roles.push({ id: '71000000000007110', name: 'Manual', permissions: '8', position: 2 });
  s7.reg.push(ent(70, MOD7, 28, { target_id: BOTX }), ent(70.1, MOD7, 30, { target_id: '71000000000007110', changes: [{ key: 'permissions', new_value: '8' }] }));
  await V7(71);
  ok(avisos7(/Un rol ganó permisos/).some(([, x]) => x.embeds[0].description.includes('71000000000007110')) && avisos7(/Se agregó un bot/).some(([, x]) => x.embeds[0].description.includes(BOTX)),
    '🔎 un bot y un rol con Administrador creado a mano al lado: avisan los dos (antes el rol se escondía en el aviso del bot)');
  s7.roles.push({ id: '71000000000007111', name: 'tickets', permissions: '16', position: 2, managed: true, tags: { bot_id: BOT7 } });
  const nBot = avisos7(/Un rol ganó permisos/).length;
  s7.reg.push(ent(72, DUE7, 28, { target_id: BOT7 }), ent(72.05, DUE7, 30, { target_id: '71000000000007111', changes: [{ key: 'permissions', new_value: '16' }] }));
  await V7(73);
  const avBot7 = avisos7(/Se agregó un bot/).find(([, x]) => x.embeds[0].description.includes(BOT7));
  ok(avisos7(/Un rol ganó permisos/).length === nBot && avBot7 && /gestionar canales/.test(avBot7[1].embeds[0].description),
    '🔎 el rol que de verdad es del bot va adentro de su aviso, con sus permisos de verdad');
  // 8 · «Es de confianza» desde el aviso del bot (sólo el dueño); F2 · un bot de confianza que vuelve a entrar no se saca
  const bConf = avBot7[1].components[0].components.find((x) => /^ar:x:confia:/.test(x.custom_id));
  await tocar(ADM7, bConf.custom_id, avBot7[1]);
  const sinPermiso = !o.antiraidCfg(G7).confianza.includes('u' + BOT7);
  await tocar(DUE7, bConf.custom_id, avBot7[1]);
  ok(sinPermiso && o.antiraidCfg(G7).confianza.includes('u' + BOT7), '🔎 «Es de confianza» pone al bot en la lista (un admin que no es el dueño, no)');
  cfg7({ antibot: true, confianza: ['u' + BOT7] });
  s7.reg.push(ent(74, MOD7, 28, { target_id: BOT7 }));
  await V7(75);
  ok(!hizo('DELETE', new RegExp('/members/' + BOT7 + '$')), '🔎 el anti-bot no saca a un bot de la lista de confianza aunque lo vuelva a agregar otro');
  // 26 · «Sacar el bot» saca a un bot, y nunca a una persona
  const bEchar = avBot7[1].components[0].components.find((x) => /^ar:x:echar:/.test(x.custom_id));
  await tocar(DUE7, bEchar.custom_id.replace(BOT7 + ':', ADM7 + ':'), avBot7[1]);
  const noPersona = !hizo('DELETE', new RegExp('/members/' + ADM7 + '$')) && /no es un bot/.test(editado().embeds[0].description);
  await tocar(DUE7, bEchar.custom_id, avBot7[1]);
  ok(noPersona && hizo('DELETE', new RegExp('/members/' + BOT7 + '$')), '🔎 «Sacar el bot» lo saca (sacarle los roles no lo desarmaba) y nunca saca a una persona');

  // 10 · sin poder leer los roles de alguien, no es «sin roles»: con la lista por rol, no se lo castiga
  cfg7({ antibot: false, castigo: 'banear', confianza: ['r71000000000007101'] });
  s7.falla.push(['^GET .*/members/' + MOD7 + '$', 500, -1]);
  const nBM = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + MOD7)).length;
  s7.reg.push(...borra(80, MOD7));
  await V7(81);
  ok(s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + MOD7)).length === nBM, '🔎 si Discord no contesta los roles de alguien de confianza por rol, no se lo banea');
  s7.falla = s7.falla.filter((x) => !x[0].includes('/members/' + MOD7));

  // 11 · apagar la vigilancia apaga el castigo y el anti-bot (y lo dice)
  cfg7({ castigo: 'banear', antibot: true, confianza: [] });
  await tocar(DUE7, 'ar:staff', { flags: 32768 });
  ok(!o.antiraidCfg(G7).staff && !o.antiraidCfg(G7).castigo && !o.antiraidCfg(G7).antibot && /También apagué el castigo/.test(TX(editado())),
    '🔎 apagar la vigilancia apaga el castigo y el anti-bot, que leen el mismo registro (antes seguían «prendidos» sin hacer nada)');

  // 15 · el canal de los avisos borrado: se anota, el panel lo dice y un error pasajero se reintenta
  cfg7({ castigo: '' });
  await V7(90);
  s7.falla.push(['^POST .*/channels/' + C7 + '/messages$', 404, 1]);
  s7.reg.push(...borra(90.2, CONF7));
  await V7(91);
  const mal = o.antiraidLeer({ gid: G7 }).canalMal;
  await tocar(DUE7, 'ar:pag1', { flags: 32768 });
  ok(mal && mal.estado === 404 && /No puedo escribir ahí/.test(TX(editado())), '🔎 un canal de avisos borrado se anota y el panel lo dice (antes el anti-raid quedaba ciego en silencio)');
  s7.falla.push(['^POST .*/channels/' + C7 + '/messages$', 429, 1]);
  s7.reg.push(...borra(92, ADM7));
  await V7(93);
  const enCola = (est7().cola || []).some((a) => a.quien === ADM7);
  await V7(94);
  ok(enCola && avisos7(/Borrados en masa/).some(([, x]) => x.embeds[0].description.includes(ADM7)) && !o.antiraidLeer({ gid: G7 }).canalMal,
    '🔎 un aviso que Discord no aceptó por un 429 se manda en la vuelta siguiente (antes se daba por mandado)');

  // F1 · contestar el SEGUNDO aviso de alguien también frena a AUTOMÁTICO; 31 · el pendiente sabe en qué canal está su aviso
  cfg7({ auto: true });
  s7.miembro[ATK7] = ['71000000000007101'];
  s7.reg.push(...Array.from({ length: 5 }, (_, k) => ent(100 + k * 0.05, ATK7, 22, { target_id: viejaCuenta(10 + k) })), ...borra(100.4, ATK7));
  await V7(101);
  const p31 = pend7(ATK7);
  const avs2 = [...avisos7(/Expulsiones o baneos en masa/), ...avisos7(/Borrados en masa/)].filter(([, x]) => x.embeds[0].description.includes(ATK7));
  const segundo = avs2.find(([id]) => !Object.keys(est7().pend || {}).includes(id));
  ok(p31.length === 1 && p31[0].c === C7 && !!segundo, '🔎 dos avisos de la misma persona: un solo pendiente, que guarda en qué canal está su aviso');
  await tocar(DUE7, 'ar:x:ok:' + G7 + '::' + ATK7, segundo[1]);
  // (la marca la pone el Worker con la hora de verdad y la prueba corre en noviembre de 2026 «del futuro»: se la pone en la suya)
  sql.exec('UPDATE antiraid_ok SET t = ? WHERE gid = ? AND uid = ?', en(102), G7, 'v' + ATK7);
  const nF1 = s7.p.length;
  await V7(103.5);
  ok(!hizo('PATCH', new RegExp('/members/' + ATK7 + '$'), nF1) && !pend7(ATK7).length,
    '🔎 «Ya lo vimos» en el segundo aviso frena lo que AUTOMÁTICO esperaba del primero');

  // F0 · apagar la vigilancia tira la cola: lo guardado no se manda días después
  sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est7(), cola: [{ tipo: 'borra', quien: MOD7, n: 9, t: en(104) }] }), G7);
  cfg7({ staff: false, auto: true, oleada: true });
  const nF0 = Object.keys(s7.msgs).length;
  await V7(110);
  ok(Object.keys(s7.msgs).length === nF0 && !(est7().cola || []).length, '🔎 con la vigilancia apagada, los avisos que esperaban en la cola se tiran (y AUTOMÁTICO no actúa sobre ellos)');

  // 9 · la copia que perdió mucho no pisa a la buena; «Está bien así» la acepta
  cfg7({ copia: true, auto: false, oleada: false });
  sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est7(), copiaT: 0, nukeT: 0 }), G7);
  await V7(120);
  const copia0 = o.antiraidCopiaVer({ gid: G7 });
  const canalesSanos = s7.canales.slice();
  s7.canales = s7.canales.filter((c) => c.id === '7201' || c.id === '7202');
  sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est7(), copiaT: 1, nukeT: 0 }), G7);
  await V7(121);
  const copia1 = o.antiraidCopiaVer({ gid: G7 });
  ok(copia0.canales === 5 && copia1.canales === 5 && copia1.sospecha && avisos7(/La copia nueva perdió/).length === 1,
    '🔎 la copia que perdió 3 de 5 canales no se guarda encima de la buena, y se avisa una vez', JSON.stringify([copia0, copia1]));

  // 7 · 16 · 32 · 44 · restaurar: una a la vez, lo pasajero se reintenta, los roles en su lugar y lo que sobrevivió arreglado
  s7.roles = s7.roles.filter((r) => r.id !== '71000000000007101');
  s7.canales = s7.canales.filter((c) => c.id !== '7202').map((c) => (c.parent_id === '7202' ? { ...c, parent_id: null } : c))
    .map((c) => ({ ...c, permission_overwrites: (c.permission_overwrites || []).filter((w) => w.id !== '71000000000007101') }));
  const rs1 = await o.antiraidRestaurar({ gid: G7, quien: DUE7 });
  const rs2 = await o.antiraidRestaurar({ gid: G7, quien: DUE7 });
  ok(rs1.roles === 1 && rs1.canales === 4 && rs2.ya && rs2.faltan === 7, '🔎 «Restaurar» dos veces no encola todo dos veces: el segundo toque dice que ya está restaurando', JSON.stringify([rs1, rs2]));
  s7.falla.push(['^POST .*/guilds/' + G7 + '/roles$', 503, 1]);
  const nR = s7.p.length;
  for (let v = 0; v < 4; v++) await V7(130 + v);
  const creadosR = s7.p.slice(nR).filter((x) => x.m === 'POST' && new RegExp('/guilds/' + G7 + '/roles$').test(x.u));
  const orden = s7.p.slice(nR).find((x) => x.m === 'PATCH' && new RegExp('/guilds/' + G7 + '/roles$').test(x.u));
  const padre = s7.p.slice(nR).find((x) => x.m === 'PATCH' && x.u.endsWith('/channels/7201'));
  const permisoV = s7.p.slice(nR).find((x) => x.m === 'PUT' && /\/channels\/7201\/permissions\/\d+$/.test(x.u));
  const rs3 = await o.antiraidRestaurar({ gid: G7, quien: DUE7 });
  ok(creadosR.length === 2 && orden && Array.isArray(orden.b) && padre && padre.b.parent_id && permisoV && permisoV.b.allow === '1024'
    && !rs3.ya && !rs3.roles && !rs3.canales && Object.values(s7.msgs).some((x) => /Restauración lista/.test(x.content || '')),
  '🔎 restaurar: el rol que dio 503 se reintenta, los roles vuelven a su lugar, «general» (que sobrevivió) vuelve a su categoría y a su permiso de Mods, y después «no falta nada»',
  JSON.stringify([creadosR.length, !!orden, padre && padre.b, permisoV && permisoV.b, rs3]));
  s7.canales = canalesSanos;

  // 1 · una excepción a mitad de la vuelta no pierde lo hecho: el castigo no se repite y su aviso sale en la vuelta siguiente
  cfg7({ castigo: 'banear', copia: false });
  const medir0 = o.medir;
  o.medir = function (a, b, c) { if (b === 'castigo') throw new Error('se cayó a mitad de camino'); return medir0.call(this, a, b, c); };
  const nE = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ADM7)).length;
  s7.reg.push(...borra(140, ADM7));
  await V7(141);
  o.medir = medir0;
  await V7(142);
  const bansE = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ADM7)).length - nE;
  ok(bansE === 1 && avisos7(/Borrados en masa/).some(([, x]) => x.embeds[0].description.includes(ADM7) && /baneé/.test(x.embeds[0].description)),
    '🔎 una excepción después de banear no pierde lo hecho: no lo banea otra vez y el aviso con «Desbanear» sale igual', bansE);

  // 39 · sacar un aislamiento pide un rol más alto; 40 · en un mensaje sin embed la línea va en el texto
  await tocar(ADM7, 'ar:x:desaislar:' + G7 + ':' + MOD7, { content: 'x', components: [] });
  const noAl = /rol más alto/.test(JSON.stringify(aparte7() || {}));
  await tocar(DUE7, 'ar:x:desaislar:' + G7 + ':' + MOD7, { content: '🤖 AUTOMÁTICO hizo algo', components: [{ type: 1, components: [{ custom_id: 'ar:x:desaislar:' + G7 + ':' + MOD7 }] }] });
  ok(noAl && /le sacó el aislamiento/.test(editado().content || ''), '🔎 sacar un aislamiento pide un rol más alto, y en un mensaje sin embed queda quién lo hizo');

  // 0 · la rotación entre servidores sobrevive a que el objeto se duerma: con muchos servidores, todos se miran
  const extra = Array.from({ length: 20 }, (_, k) => '3000000000000099' + String(10 + k));
  for (const g of extra) o.antiraidGuardar({ gid: g, cfg: { canal: C7b, oleada: true, staff: true } });
  await V7(150);
  const sigue = o.leer('ar_sigue');
  const o2 = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (fn) => fn() },
    { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const nRot = s7.p.length;
  await o2.antiraidVuelta(en(151));
  const primero = (s7.p.slice(nRot).find((x) => /\/guilds\/\d+/.test(x.u)) || {}).u || '';
  ok(sigue && primero.includes('/guilds/' + sigue), '🔎 la vuelta que corta sigue, en el objeto recién despierto, por el servidor donde cortó (antes volvía siempre al primero)', sigue + ' ' + primero);
  for (const g of extra) sql.exec('DELETE FROM antiraid WHERE gid = ?', g);

  // ── 🔎 LA SEGUNDA REVISIÓN DEL 29/11/2026: lo que los arreglos de arriba rompieron o dejaron a medias ──
  {
    // lo puro
    const owC = (canal) => ({ id: AR.snowflakeDe(en(160) + (k7++ % 997)), user_id: ATK7, target_id: canal, action_type: 14, options: { id: G7, type: '0' },
      changes: [{ key: 'allow', old_value: '0', new_value: String(1 << 17) }] });
    const dosC = AR.riesgos([owC('7201'), owC('7203')], U, new Set(), o.yo, AR.VENTANA_MS, G7);
    ok(dosC.length === 2 && AR.claveAviso(dosC[0]) !== AR.claveAviso(dosC[1]), '🔎² dos canales abiertos a @everyone son dos avisos (la clave no tenía el canal)');
    const apaga = { id: AR.snowflakeDe(en(160)), user_id: ATK7, target_id: '7601', action_type: 141, changes: [{ key: 'enabled', old_value: true, new_value: false }] };
    const borra7601 = { id: AR.snowflakeDe(en(160) + 5), user_id: ATK7, target_id: '7601', action_type: 142 };
    const esc = AR.riesgos([apaga], U, new Set(), o.yo, AR.VENTANA_MS, G7, {}, { escudo: ['7601'] })[0];
    const esc2 = AR.riesgos([apaga, borra7601], U, new Set(), o.yo, AR.VENTANA_MS, G7, {}, { escudo: ['7601'] })[0];
    ok(esc.n === 1 && !esc.borradas.length && esc2.n === 1 && esc2.borradas.join() === '7601',
      '🔎² una regla del escudo apagada no se olvida (sólo la borrada), y apagar y borrar la misma es UNA regla');
    const delBot1 = [0, 1, 2].map((k) => ({ id: AR.snowflakeDe(en(160) + k * 1000), user_id: o.yo, target_id: String(8900 + k), action_type: 10 }));
    const borraBot = [0, 1, 2].map((k) => ({ id: AR.snowflakeDe(en(160) + 20e3 + k * 1000), user_id: ATK7, target_id: String(8900 + k), action_type: 12 }));
    ok(AR.riesgos([...delBot1, ...borraBot], U, new Set(), o.yo, AR.VENTANA_MS, G7).some((r) => r.tipo === 'borra'),
      '🔎² borrar lo que el bot restauró sí es borrar el servidor (no es «la basura de otro»)');
    ok(AR.listaPasan(['discord.gg/dra'], ['discord.gg/x']).join() === 'discord.gg/dra,discord.com/invite/dra,discord.gg/x',
      '🔎² las invitaciones de la Liga pasan también como discord.com/invite');
    const avEv = AR.aviso(G7, { tipo: 'permiso', quien: ATK7, rol: G7, gano: '8', grave: true, que: ['administrar'] }, U);
    ok(avEv.components[0].components[0].custom_id === `ar:x:revertir:${G7}:${G7}~8:${ATK7}`, '🔎² «Quitarle el permiso» de @everyone lleva lo que ganó (si no, sacaba lo que ya tenía)');
    ok(/no había un cierre/.test(AR.textoAbierto({ ok: true }, null, true)) && AR.faltanRest({ roles: [1], canales: [], arreglos: { padres: [1, 2], permisos: [3] } }) === 4,
      '🔎² abrir sin un cierre guardado no dice «no pude leer la verificación»; y lo que falta restaurar cuenta lo que sobrevivió roto');

    // el objeto
    s7.falla = [];
    s7.canales = canalesSanos;
    // V0 · el candado por servidor frena de verdad
    o.arGid = { [G7]: Date.now() };
    const nC = s7.p.length;
    await V7(160);
    ok(!s7.p.slice(nC).some((x) => x.u.includes('/guilds/' + G7)), '🔎² con otra vuelta todavía sobre el servidor, ésta no lo toca (el candado vencía al mismo tiempo que dejaba pasar)');
    o.arGid = {};
    // V1 · los roles de bots agregados no vuelven a contar como «roles creados» en la vuelta siguiente
    cfg7({ castigo: 'banear', auto: false, confianza: [] });
    await V7(161);
    const bots5 = Array.from({ length: 5 }, (_, k) => '92000000000000' + String(1000 + k));
    for (const b of bots5) U[b] = { bot: true, username: 'b' + b.slice(-2) };
    s7.reg.push(...bots5.flatMap((b, k) => [ent(162 + k * 0.3, MOD7, 28, { target_id: b }),
      ent(162 + k * 0.3 + 0.002, MOD7, 30, { target_id: String(7300 + k), changes: [{ key: 'permissions', new_value: '0' }] })]));
    await V7(164);
    await V7(165);
    ok(!avisos7(/Roles creados en masa/).length && !hizo('PUT', new RegExp('/bans/' + MOD7 + '$'), nC),
      '🔎² agregar cinco bots no castiga a quien los agrega ni en esta vuelta ni en la siguiente (antes la ventana los volvía a contar)');
    // V13 · el rol con Administrador hecho a mano al lado de un bot también se castiga al instante
    s7.roles.push({ id: '71000000000007120', name: 'Mano', permissions: '8', position: 2 });
    U['920000000000002001'] = { bot: true, username: 'otro2' };
    s7.reg.push(ent(170, ADM7, 28, { target_id: '920000000000002001' }), ent(170.05, ADM7, 30, { target_id: '71000000000007120', changes: [{ key: 'permissions', new_value: '8' }] }));
    const nB13 = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ADM7)).length;
    await V7(171);
    ok(s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ADM7)).length === nB13 + 1,
      '🔎² un rol con Administrador hecho a mano al lado de un bot se castiga igual que sin el bot (agregar un bot no esquiva el anti-nuke)');
    // V3 · un castigo por un 'permiso' que falló por un 503 se reintenta, aunque el aviso no vuelva a salir del registro
    s7.roles[0].permissions = '0';
    s7.falla.push(['^PUT .*/bans/' + ATK7 + '$', 503, 1]);
    const nB3 = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ATK7)).length;
    s7.reg.push(ent(180, ATK7, 31, { target_id: '71000000000007105', changes: [{ key: 'permissions', old_value: '0', new_value: '8' }] }));
    await V7(181);
    await V7(182);
    ok(s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ATK7)).length === nB3 + 2
      && avisos7(/ganó permisos peligrosos/).some(([, x]) => x.embeds[0].description.includes('71000000000007105') && /baneé/.test(x.embeds[0].description)),
    '🔎² el castigo por darle Administrador a un rol, si Discord no contestó, se reintenta en la vuelta siguiente y sale su aviso');
    // P2 · AUTOMÁTICO le saca a @everyone el Administrador aunque quien se lo dio ya se haya ido
    cfg7({ castigo: '', auto: true });
    s7.roles[0].permissions = String(8 | (1 << 17));
    s7.miembro[ATK7] = 404;
    s7.reg.push(ent(190, ATK7, 31, { target_id: G7, changes: [{ key: 'permissions', old_value: String(1 << 17), new_value: String(8 | (1 << 17)) }] }));
    await V7(191);
    await V7(193.5);
    const rev = s7.p.filter((x) => x.m === 'PATCH' && x.u.endsWith('/guilds/' + G7 + '/roles/' + G7)).pop();
    ok(rev && rev.b.permissions === String(1 << 17), '🔎² AUTOMÁTICO le saca a @everyone sólo el Administrador que ganó (no la mención que ya tenía), aunque quien lo dio ya no esté',
      JSON.stringify(rev && rev.b));
    s7.miembro[ATK7] = ['71000000000007101'];
    s7.roles[0].permissions = '0';
    // V2 · si al avisar no se pudo saber si es de confianza, AUTOMÁTICO lo vuelve a mirar antes de actuar
    cfg7({ auto: true, confianza: ['r71000000000007101'] });
    await V7(200);
    s7.miembro[MOD7] = ['71000000000007101'];
    s7.falla.push(['^GET .*/members/' + MOD7 + '$', 500, 1]);
    s7.reg.push(...borra(200.2, MOD7));
    await V7(201);
    const p2v = pend7(MOD7).length;
    const nV2 = s7.p.length;
    await V7(203.5);
    ok(p2v === 1 && !hizo('PATCH', new RegExp('/members/' + MOD7 + '$'), nV2) && !pend7(MOD7).length,
      '🔎² sin poder leer sus roles al avisar, AUTOMÁTICO vuelve a mirar la lista de confianza antes de actuar (y alguien de confianza por su rol no pierde los roles)');
    // V12 · apagar la vigilancia frena lo que AUTOMÁTICO esperaba
    cfg7({ auto: true, confianza: [] });
    s7.reg.push(...borra(204, ADM7));
    await V7(205);
    const esperaba = pend7(ADM7).length;
    cfg7({ staff: false, auto: true, oleada: true });
    const nV12 = s7.p.length;
    await V7(207.5);
    ok(esperaba === 1 && !hizo('PATCH', new RegExp('/members/' + ADM7 + '$'), nV12), '🔎² apagar la vigilancia que dio el aviso frena a AUTOMÁTICO');
    // V11 · un castigo hecho que esperaba en la cola se manda aunque la vigilancia esté apagada
    sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est7(), cola: [{ tipo: 'borra', quien: MOD7, n: 3, t: en(208),
      hecho: { ok: true, linea: '🛡️ **Anti-nuke**: baneé a alguien.', botones: [{ type: 2, style: 2, label: 'Desbanear', custom_id: 'ar:x:desbanear:' + G7 + ':' + MOD7 }] } }] }), G7);
    const nV11 = Object.keys(s7.msgs).length;
    await V7(209);
    ok(Object.values(s7.msgs).slice(nV11).some((x) => x.embeds && x.embeds[0].description.includes('baneé a alguien')),
      '🔎² un castigo ya hecho que esperaba en la cola sale igual con la vigilancia apagada (es lo que el bot hizo, con su «Desbanear»)');
    // V9 · el «no pude abrir» es de ese cierre
    sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est7(), reab: en(100) }), G7);
    await V7(210);
    ok(!est7().reab, '🔎² sin cierre, la marca de «ya avisé que no pude abrir» se borra (si no, el próximo cierre trabado no avisaba)');
    // W3 · V10 · el canal roto es de un canal
    sql.exec('UPDATE antiraid SET est = ? WHERE gid = ?', JSON.stringify({ ...est7(), canalMal: { t: en(210), estado: 404, c: C7b } }), G7);
    ok(!o.antiraidLeer({ gid: G7 }).canalMal, '🔎² «No puedo escribir ahí» de un canal de antes no se muestra sobre el canal de ahora');
    // W1 · un segundo cierre conserva el nivel de antes del primero
    o.antiraidGuardar({ gid: G7, cfg: { cerrado: { hasta: new Date(en(300)).toISOString(), nivel: 1 } }, solo: ['cerrado'] });
    o.antiraidGuardar({ gid: G7, cfg: { cerrado: { hasta: new Date(en(310)).toISOString(), nivel: 4 } }, solo: ['cerrado'] });
    ok(o.antiraidCfg(G7).cerrado.nivel === 1, '🔎² cerrar otra vez lo ya cerrado no guarda el 4 como «la verificación de antes»');
    o.antiraidGuardar({ gid: G7, cfg: { cerrado: null }, solo: ['cerrado'] });
    // W6 · abrir sin cierre guardado
    await tocar(DUE7, 'ar:x:abrir:' + G7, { embeds: [{ title: 'x', description: 'aviso' }], components: [{ type: 1, components: [{ custom_id: 'ar:x:abrir:' + G7 }] }] });
    ok(/no había un cierre/.test(editado().embeds[0].description), '🔎² «Abrir» de un aviso viejo, ya abierto, no dice que no pudo leer la verificación');
    // W11 · sacarle el aislamiento a alguien que se fue no se da por hecho
    s7.falla.push(['^PATCH .*/members/' + MOD7 + '$', 404, 1]);
    await tocar(DUE7, 'ar:x:desaislar:' + G7 + ':' + MOD7, { embeds: [{ title: 'x', description: 'aviso' }], components: [{ type: 1, components: [{ custom_id: 'ar:x:desaislar:' + G7 + ':' + MOD7 }] }] });
    const edW11 = editado();
    ok(/no está en el servidor/.test(edW11.embeds[0].description) && edW11.components[0].components.some((b) => /^ar:x:desaislar:/.test(b.custom_id)),
      '🔎² «Sacarle el aislamiento» a alguien que se fue no dice que lo hizo, y el botón se queda para cuando vuelva');
    // W2 · «Devolver» del dueño sin poder leer los roles de ahora no pisa nada
    o.antiraidDevGuardar(G7, MOD7, ['71000000000007101'], Date.now());
    s7.miembro[MOD7] = ['71000000000007199'];
    s7.falla.push(['^GET .*/members/' + MOD7 + '$', 503, 1]);
    const nW2 = s7.p.length;
    await tocar(DUE7, 'ar:x:devolver:' + G7 + ':' + MOD7 + ':' + MOD7, { embeds: [{ title: 'x', description: 'aviso' }], components: [] });
    ok(!s7.p.slice(nW2).some((x) => x.m === 'PATCH' && x.u.endsWith('/members/' + MOD7)) && /No pude leer los roles/.test(JSON.stringify(aparte7() || {})),
      '🔎² «Devolver los roles» sin poder leer los de ahora no los reemplaza (borraba los que le dieron después)');
    // P4 · W5 · «Quitarle el permiso» de @everyone saca sólo lo que ganó, y lo dice
    s7.roles[0].permissions = String(8 | (1 << 17));
    await tocar(DUE7, `ar:x:revertir:${G7}:${G7}~8:${ATK7}`, { embeds: [{ title: 'x', description: 'aviso' }], components: [] });
    const rvW5 = s7.p.filter((x) => x.m === 'PATCH' && x.u.endsWith('/guilds/' + G7 + '/roles/' + G7)).pop();
    ok(rvW5 && rvW5.b.permissions === String(1 << 17) && /\(administrar\)/.test(editado().embeds[0].description),
      '🔎² «Quitarle el permiso» le saca a @everyone sólo el Administrador que ganó y dice eso (no los ocho permisos)');
    s7.roles[0].permissions = '0';
  }

  // ── 🔎 LA TERCERA REVISIÓN DEL 29/11/2026 ──
  {
    // un rol hecho a mano junto a un alta ya guardada (cuyo aviso salió) avisa como «permiso»
    const altaG = { id: AR.snowflakeDe(en(220)), user_id: MOD7, target_id: '920000000000003001', action_type: 28, g: 1 };
    const rolMano = { id: AR.snowflakeDe(en(220) + 15e3), user_id: MOD7, target_id: '71000000000007130', action_type: 30, changes: [{ key: 'permissions', new_value: '8' }] };
    const r3 = AR.riesgos([altaG, rolMano], U, new Set(), o.yo, AR.VENTANA_MS, G7);
    ok(r3.length === 1 && r3[0].tipo === 'permiso' && r3[0].grave, '🔎³ un rol con Administrador hecho a mano junto a un bot de la vuelta anterior avisa (se escondía como sospecha de un aviso que ya había salido)', JSON.stringify(r3));
    // AUTOMÁTICO: si sacarle el permiso a @everyone falló por un 429, lo vuelve a probar
    s7.falla = [['^GET .*/guilds/' + G7 + '/roles$', 429, 1], ['^GET .*/members/' + ATK7 + '$', 429, 1]];
    const xa = await AR.actuar({ DISCORD_TOKEN: 'x' }, G7, { que: 'roles', uid: ATK7, rev: { tipo: 'permiso', rol: G7, gano: '8' } }, { yo: o.yo });
    ok(xa.reintentar === true, '🔎³ AUTOMÁTICO con dos 429 (el permiso de @everyone y los roles) lo vuelve a probar al minuto (antes lo dejaba)', JSON.stringify(xa));
    s7.falla = [];
    // un clic rechazado («no llegas») no apaga a AUTOMÁTICO
    sql.exec('DELETE FROM antiraid_ok WHERE gid = ? AND uid = ?', G7, 'v' + MOD7);
    await tocar(ADM7, 'ar:x:roles:' + G7 + ':' + MOD7 + ':' + MOD7, { embeds: [{ title: 'x', description: 'aviso' }], components: [] });
    ok(/rol más alto/.test(JSON.stringify(aparte7() || {})) && !sql.exec('SELECT t FROM antiraid_ok WHERE gid = ? AND uid = ?', G7, 'v' + MOD7).toArray().length,
      '🔎³ un admin que no llega toca «Sacarle los roles»: no pasa nada, y AUTOMÁTICO sigue esperando (antes la marca de «lo vieron» lo apagaba)');
    // un castigo que falló y se guardó no se repite si la persona ya se castigó por otro aviso; lo de @everyone se le saca igual
    cfg7({ castigo: 'banear', auto: false, oleada: false, confianza: [] });
    await V7(230);
    s7.roles[0].permissions = '8';
    s7.miembro[ATK7] = ['71000000000007101'];
    s7.falla = [['^PUT .*/bans/' + ATK7 + '$', 429, 1]];
    const nb0 = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ATK7)).length;
    const nr0 = s7.p.filter((x) => x.m === 'PATCH' && x.u.endsWith('/roles/' + G7)).length;
    s7.reg.push(ent(230.2, ATK7, 31, { target_id: G7, changes: [{ key: 'permissions', old_value: '0', new_value: '8' }] }));
    await V7(231);
    s7.roles[0].permissions = '8';   // (Discord lo dejaría como está si el PATCH no se hizo; acá se pone a mano)
    s7.reg.push(...borra(231.2, ATK7));
    await V7(232);
    await V7(233);
    const bans3 = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + ATK7)).length - nb0;
    const revs3 = s7.p.filter((x) => x.m === 'PATCH' && x.u.endsWith('/roles/' + G7)).length - nr0;
    ok(bans3 === 2 && revs3 >= 1 && !Object.keys(est7().castRe || {}).length,
      '🔎³ el baneo que dio 429 y la persona sigue: la castiga el aviso nuevo, el guardado no la banea otra vez, y a @everyone se le saca el permiso', JSON.stringify({ bans3, revs3, re: est7().castRe }));
    s7.roles[0].permissions = '0';
    // sin poder leer los roles, el rol de un bot nuevo no se castiga al instante (puede ser el suyo de verdad)
    s7.falla = [['^GET .*/guilds/' + G7 + '/roles$', 503, 3]];
    U['920000000000003002'] = { bot: true, username: 'legit' };
    const nbM = s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + MOD7)).length;
    s7.reg.push(ent(240, MOD7, 28, { target_id: '920000000000003002' }), ent(240.05, MOD7, 30, { target_id: '71000000000007131', changes: [{ key: 'permissions', new_value: '8' }] }));
    await V7(241);
    s7.falla = [];
    ok(s7.p.filter((x) => x.m === 'PUT' && x.u.endsWith('/bans/' + MOD7)).length === nbM && avisos7(/Un rol ganó permisos/).some(([, x]) => x.embeds[0].description.includes('71000000000007131')),
      '🔎³ si no pude leer los roles para confirmar que es el del bot, se avisa el rol pero no se castiga a quien agregó el bot');
  }
  }
  globalThis.fetch = antesF;
}

if (fallas) {
  console.log(`\n❌ ${fallas} prueba(s) del anti-raid fallaron`);
  process.exit(1);
}
console.log('\n✅ el anti-raid avisa lo de DDF, una vez, y sólo actúa solo con AUTOMÁTICO');
