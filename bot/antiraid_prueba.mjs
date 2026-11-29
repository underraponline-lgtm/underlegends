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
ok(tipoN(AR.riesgos(echa(5, '9', 10e3, 30), U, PELIG, '1')) === 'creaRol5', 'cinco roles creados seguidos: aviso');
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
  && /Al bot le falta/.test(TX(pnS).split('**1 ·')[0]) && MEDIR(pnS).problemas.length === 0
  && !PZ(AR.panel('DDF', { canal: '1' }, '8', null, 'https://x'), 2).some((b) => b.disabled && b.custom_id === 'ar:escudo'),
  'sin permisos: el escudo y «Cerrar» apagados (y no azules), lo que falta arriba con «Darle los permisos»; con Administrador, todo prendible',
  JSON.stringify(bS.map((b) => [b.custom_id || b.label, b.style, !!b.disabled])));
// 🧱 en V2 (20/11/2026): la franja del anti-raid, entra en los topes, el canal en una fila afuera y un solo azul
ok((pn.flags & 32768) && (pn.flags & 64) && PZ(pn, 12).some((g) => /portada-antiraid/.test(g.items[0].media.url))
  && MEDIR(pn).problemas.length === 0 && pn.components.some((c) => c.type === 1 && c.components[0].custom_id === 'ar:canal'),
  'el panel en V2: con su franja, dentro de los topes, el canal afuera y un solo azul', JSON.stringify(MEDIR(pn)));
// 🤝 AUTOMÁTICO prendido por Dlx (20/10/2026): el panel lo dice, y lo que hace lleva la nota (sólo al actuar)
ok(/lo prendió \*\*Dlx\*\*/.test(TX(AR.panel('DDF', { canal: '1', oleada: true, auto: true, por: 'dlx' }, '8')))
  && !/lo prendió/.test(TX(AR.panel('DDF', { canal: '1', oleada: true, auto: true }, '8')))
  && /Sólo el propietario del servidor o Dlx/.test(AR.NOTA_DLX) && AR.DLX === '739338101603696681',
  'AUTOMÁTICO prendido por Dlx: el panel lo dice y la nota de cuando actúa nombra al propietario y a Dlx');
const pnA = AR.panel('DDF', { canal: '555', staff: true, auto: true }, '8');
ok(botonesPn.find((b) => b.custom_id === 'ar:auto').disabled && /AUTOMÁTICO/.test(TX(pnA)) && /Nunca expulsa ni banea/.test(TX(pnA)) && TX(pnA).length < 2400
  && PZ(pnA, 2).find((b) => b.custom_id === 'ar:auto').label === 'Apagar AUTOMÁTICO' && MEDIR(pnA).problemas.length === 0,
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
  ok(rutas.sort().join() === '/antiraid-vuelta,/vigilar' && (o.medidasVer().antiraid || {}).vueltas >= 1,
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
    && bsDespues[0] === 'ar:x:devolver:' + G + ':9' && !bsDespues.some((x) => x.startsWith('ar:x:roles:')),
  'a los dos minutos sin respuesta le saca los roles a la cuenta falsa, lo dice en el aviso y deja «Devolver los roles»', bsDespues.join());
  // (el ID de prueba es corto: `antiraidDevolver()` sólo acepta IDs de verdad, así que se mira lo guardado)
  ok(JSON.stringify(JSON.parse(sql.exec('SELECT est FROM antiraid WHERE gid = ?', G).toArray()[0].est).dev['9'].roles) === '["77","55"]'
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
    && reglasPuestas[3].b.trigger_metadata.allow_list.join() === 'discord.gg/liga,discord.gg/propia',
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
  miembro3.status = 200;
  ok(!patchMiembro('42', q) && /no pudo leer los roles/.test(m3[id42].embeds[0].description) && !(est2().dev || {})['42'],
    'si no puede leer los roles de alguien, no se los saca (no habría qué devolver)');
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
  let hooks4 = [{ id: '61', user: { id: RAID9 } }, { id: '62', user: { id: RAID9 } }, { id: '63', user: { id: OTRA8 } }];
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
    data: { custom_id: bH.custom_id }, message: { id: avW[0], ...avW[1] } };
  AR.componente(i4, env, {}, h);
  await Promise.all(promesas.splice(0));
  const edH = p4.filter((p) => p.u.includes('/messages/@original')).pop();
  ok(hooks4.map((w) => w.id).join() === '63' && edH && /borró 2 webhooks/.test(edH.b.embeds[0].description)
    && !edH.b.components[0].components.some((x) => /^ar:x:hooks:/.test(x.custom_id)),
  '«Borrar sus webhooks» borra los dos de esa cuenta y no el de otro, lo dice en el aviso y el botón se va', JSON.stringify([hooks4, edH && edH.b.embeds[0].description]));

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
    ...echa(5, '900000000000000007', 5e3, 22).map((e, k) => ({ ...e, id: sf(T5 + 260e3 + k * 5e3) }))];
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
  globalThis.fetch = antesF;
}

if (fallas) {
  console.log(`\n❌ ${fallas} prueba(s) del anti-raid fallaron`);
  process.exit(1);
}
console.log('\n✅ el anti-raid avisa lo de DDF, una vez, y sólo actúa solo con AUTOMÁTICO');
