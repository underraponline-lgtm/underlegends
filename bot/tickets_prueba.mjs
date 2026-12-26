// 🎫 La prueba de los tickets de soporte (bot/tickets.js, 29/11/2026): el panel y los formularios dentro de los topes de
// Discord, y el camino entero con un Discord de mentira y una base de verdad (node:sqlite): abrir (hilo privado, la persona
// adentro, la bienvenida con la mención afuera, el registro del staff), uno por tipo y dos en total, atender, cerrar (la
// transcripción al canal, archivado y bloqueado), calificar, reabrir, la transcripción a quien la pide (nunca por DM) y
// eliminar (con confirmación, sólo el staff).
import * as T from './tickets.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 600) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const todos = (m) => { const out = []; const ir = (c) => { if (!c) return; out.push(c); (c.components || []).forEach(ir); if (c.accessory) ir(c.accessory); if (c.component) ir(c.component); }; (m.components || []).forEach(ir); return out; };
const textos = (m) => todos(m).filter((c) => c.type === 10).map((c) => c.content).join('\n');
const QUIEN = '600000000000000401', STAFF = '600000000000000402', OTRO = '600000000000000403', MALO = '600000000000000404';

// ── el panel y los formularios
const pn = T.panelMsg();
ok(!entra(pn) && (pn.flags & V.V2) && T.FILAS.map((f) => f[0]).sort().join() === Object.keys(T.TIPOS).sort().join()
  && todos(pn).filter((c) => c.type === 2 && c.custom_id).map((c) => c.custom_id).join() === 'tk:p:rep,tk:p:duda,tk:p:web,tk:p:col,tk:p:ape'
  && todos(pn).some((c) => c.type === 2 && String(c.url).endsWith('/' + T.CANAL_QUEJAS)), 'el panel: los seis tipos, cada uno con su botón (las quejas de eventos, a su canal)', entra(pn));
ok(todos(pn).filter((c) => c.type === 12).length === 3 && T.FILAS.every((f) => f[1].length <= 18), 'la portada, el título y una sola cola; y los títulos entran en el celular');
ok(!/—/.test(textos(pn)) && textos(pn).includes('hilo privado'), 'el texto: un hilo privado, sin rayas largas');
ok(textos(pn).includes('<#' + T.CANAL_QUEJAS + '>') && textos(pn).includes('<#' + T.CANAL_DUDAS + '>') && textos(pn).includes('<#' + T.CANAL_GUIA + '>'),
  'el panel nombra los canales: quejas (Salón), dudas y la guía');
for (const k of Object.keys(T.TIPOS)) {
  const m = T.modalMsg(k).data;
  ok(m.components.length <= 5 && m.title.length <= 45 && m.components.every((c) => c.label.length <= 45 && (c.component.placeholder || '').length <= 100
    && (c.description || '').length <= 100), 'el formulario de «' + T.TIPOS[k].n + '» entra en Discord');
}
const rep = T.modalMsg('rep').data.components[0].component;
ok(rep.type === 5 && rep.required, 'reportar: a quién se elige del servidor (un menú de personas), no se escribe');
const envio = (tipo, vals) => ({ type: 5, guild_id: T.GUILD_DRA, application_id: 'app', token: 'tok', member: { user: { id: QUIEN, username: 'nube' }, nick: 'Nube', roles: [], permissions: '0' },
  data: { custom_id: 'tk:m:' + tipo, components: Object.entries(vals).map(([k, v]) => ({ type: 18, component: Array.isArray(v) ? { type: 5, custom_id: k, values: v } : { type: 4, custom_id: k, value: v } })) } });
const f1 = T.deModal('rep', T.leerModal(envio('rep', { contra: [MALO], que: 'Me insultó en el chat general', pruebas: '' })));
ok(f1.ok && f1.contra === MALO && f1.r.que.startsWith('Me insultó'), 'se lee el formulario, con a quién reporta');
ok(!T.deModal('rep', { que: 'algo pasó' }).ok && !T.deModal('duda', { que: ' ' }).ok, 'sin lo obligatorio no se abre');
ok(T.nombreHilo('rep', 'Nube 🐉 <@1>').startsWith('🎫・rep · Nube') && !T.nombreHilo('rep', 'x<@1>').includes('<'), 'el nombre del hilo, limpio');
ok(/^\d{2}\/\d{2} \d{1,2}:\d{2} (AM|PM)$/.test(T.horaET(Date.UTC(2026, 10, 29, 19, 50))) && T.horaET(Date.UTC(2026, 10, 29, 19, 50)).includes('2:50 PM'),
  'las horas de la transcripción, en hora del este', T.horaET(Date.UTC(2026, 10, 29, 19, 50)));

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite: el camino entero no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
  const est = new Map();
  const o = { sql, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null), guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))) };
  T.tablas(sql);
  const AHORA = Date.UTC(2026, 10, 30, 18, 0);
  let reloj = AHORA;
  const env = { DISCORD_TOKEN: 'tk', AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: async (url, op) => {
    const ruta = '/' + String(url).split('https://avisos/')[1];
    return new Response(JSON.stringify(T.rutaObjeto(o, ruta, JSON.parse(op.body || '{}'), reloj) || { error: 'ruta' }));
  } }) } };
  const dc = [];
  let nId = 0;
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url).replace('https://discord.com/api/v10', ''), metodo = op.method || 'GET';
    let cuerpo = null;
    if (op.body instanceof FormData) cuerpo = { form: JSON.parse(op.body.get('payload_json')), archivo: await op.body.get('files[0]').text() };
    else if (op.body) cuerpo = JSON.parse(op.body);
    if (u === 'https://cdn.x/c.png') return new Response('BYTES');
    dc.push({ u, metodo, cuerpo, h: op.headers || {} });
    if (metodo === 'POST' && u === '/channels/' + T.CANAL + '/threads') return new Response(JSON.stringify({ id: '87000000000000' + String(++nId).padStart(4, '0') }));
    if (metodo === 'POST' && /\/messages$/.test(u)) return new Response(JSON.stringify({ id: '96000000000000' + String(++nId).padStart(4, '0') }));
    if (metodo === 'GET' && /\/messages\?limit=100/.test(u)) {
      return new Response(JSON.stringify([{ id: '2', timestamp: '2026-11-30T18:05:00Z', author: { username: 'staff' }, content: 'Lo vemos', attachments: [] },
        { id: '1', timestamp: '2026-11-30T18:01:00Z', author: { username: 'nube' }, content: 'Hola, adjunto captura', attachments: [{ url: 'https://cdn.x/c.png', filename: 'c.png', size: 5, content_type: 'image/png' }] }]));
    }
    if (metodo === 'PUT' || metodo === 'DELETE') return new Response(null, { status: 204 });
    return new Response('{}');
  };
  const esperas = [];
  const ctx = { waitUntil: (p) => esperas.push(p) };
  const quieto = async () => { while (esperas.length) await Promise.all(esperas.splice(0)); };
  const json = async (r) => JSON.parse(await (await r).text());
  const boton = (quien, cid, extra = {}) => Object.assign({ guild_id: T.GUILD_DRA, application_id: 'app', token: 'tok2',
    member: { user: { id: quien }, roles: quien === STAFF ? [T.ROL_STAFF] : [], permissions: '0' }, data: { custom_id: cid } }, extra);

  // abrir
  let r = await json(T.componente(Object.assign(boton(QUIEN, T.MENU), { data: { custom_id: T.MENU, values: ['rep'] } }), env, ctx));
  ok(r.type === 9 && r.data.custom_id === 'tk:m:rep', 'elegir «Reportar»: el formulario');
  r = await json(T.enviarModal(envio('rep', { contra: [MALO], que: 'Me insultó en el chat general', pruebas: 'https://x/captura' }), env, ctx, AHORA));
  await quieto();
  const hilo = dc.find((x) => x.u === '/channels/' + T.CANAL + '/threads');
  const H = '870000000000000001';
  ok(r.type === 4 && hilo && hilo.cuerpo.type === 12 && hilo.cuerpo.invitable === false && dc.some((x) => x.metodo === 'PUT' && x.u === '/channels/' + H + '/thread-members/' + QUIEN),
    'abre un hilo PRIVADO (sin invitar) y mete a la persona', JSON.stringify(hilo && hilo.cuerpo));
  const bien_ = dc.find((x) => x.metodo === 'POST' && x.u === '/channels/' + H + '/messages');
  ok(bien_ && bien_.cuerpo.components[0].type === 10 && bien_.cuerpo.components[0].content === '<@' + QUIEN + '>' && bien_.cuerpo.allowed_mentions.users.join() === QUIEN
    && JSON.stringify(bien_.cuerpo).includes('<@' + MALO + '>') && JSON.stringify(bien_.cuerpo).includes('tk:c:' + H) && !entra(bien_.cuerpo),
  'la bienvenida: la mención AFUERA (le suena a él), lo que contó (a quién reporta, sin que le suene) y «Cerrar»');
  const lg = dc.find((x) => x.metodo === 'POST' && x.u === '/channels/' + T.LOG + '/messages');
  ok(lg && JSON.stringify(lg.cuerpo).includes('Sin atender') && JSON.stringify(lg.cuerpo).includes('tk:at:' + H) && JSON.stringify(lg.cuerpo.allowed_mentions) === '{"parse":[]}',
    'el registro del staff (TICKETS): sin atender, con «Atender», sin sonarle a nadie');
  const ed = [...dc].reverse().find((x) => x.u.endsWith('/messages/@original'));
  ok(ed && JSON.stringify(ed.cuerpo).includes('<#' + H + '>'), 'y a la persona: el link a su ticket');

  // 📢 quejas de eventos: a su canal, sin formulario ni ticket
  r = await json(T.componente(Object.assign(boton(QUIEN, T.MENU), { data: { custom_id: T.MENU, values: ['ev'] } }), env, ctx));
  ok(r.type === 4 && (r.data.flags & V.EFIMERO) && JSON.stringify(r).includes('<#' + T.CANAL_QUEJAS + '>') && JSON.stringify(r).includes('/' + T.CANAL_QUEJAS),
    '«Quejas de eventos»: un efímero que manda a 〘🚨〙quejas (mencionado y con botón), sin ticket');

  // 🛡️ 10 minutos entre uno y otro
  r = await json(T.componente(Object.assign(boton(QUIEN, T.MENU), { data: { custom_id: T.MENU, values: ['duda'] } }), env, ctx));
  ok(r.type === 4 && JSON.stringify(r).includes('espera 10 min'), '🛡️ otro ticket enseguida: «espera 10 min»', JSON.stringify(r).slice(0, 200));
  reloj += 11 * 60 * 1000;

  // uno por tipo, dos en total
  r = await json(T.componente(Object.assign(boton(QUIEN, T.MENU), { data: { custom_id: T.MENU, values: ['rep'] } }), env, ctx));
  ok(r.type === 4 && JSON.stringify(r).includes('Ya tienes un ticket abierto de eso'), 'otro del mismo tipo: lo lleva al que ya está');
  await json(T.enviarModal(envio('duda', { que: '¿Cómo subo de rango?' }), env, ctx, AHORA));
  await quieto();
  reloj += 11 * 60 * 1000;
  r = await json(T.componente(Object.assign(boton(QUIEN, T.MENU), { data: { custom_id: T.MENU, values: ['web'] } }), env, ctx));
  ok(JSON.stringify(r).includes('2 tickets abiertos'), 'con dos abiertos, un tercero no');
  // 🛡️ los topes, en el objeto
  ok(T.puede(o, { quien: OTRO, tipo: 'duda' }, reloj).ok, 'alguien sin tickets: puede');
  for (let k = 0; k < T.DIA_MAX; k++) T.nuevo(o, { hilo: '88000000000000' + String(k).padStart(4, '0'), quien: OTRO, tipo: 'col', r: {} }, reloj - (k + 1) * 3 * 3600 * 1000);
  sql.exec("UPDATE tickets SET estado = 'c' WHERE quien = ?", OTRO);
  ok(T.puede(o, { quien: OTRO, tipo: 'duda' }, reloj).dia === T.DIA_MAX && T.porQueNo({ dia: 4 }).includes('vuelve mañana'), '🛡️ ' + T.DIA_MAX + ' en el día: hasta mañana');
  for (let k = 0; k < T.HORA_MAX_TODOS; k++) T.nuevo(o, { hilo: '89000000000000' + String(k).padStart(4, '0'), quien: '7000000000000000' + String(k).padStart(2, '0'), tipo: 'duda', r: {} }, reloj - 60000);
  ok(T.puede(o, { quien: MALO, tipo: 'duda' }, reloj).lleno && T.porQueNo({ lleno: true }).includes('<#' + T.CANAL_DUDAS + '>'),
    '🛡️ ' + T.HORA_MAX_TODOS + ' en la hora entre todos (un raid): nadie más, y se manda a dudas');
  ok(T.puede(o, { quien: QUIEN, tipo: '-', reabrir: true }, reloj).muchos === 2, 'reabrir uno suyo no cuenta como abrir otro (sólo el tope de abiertos)');

  // atender
  r = await json(T.componente(boton(OTRO, 'tk:at:' + H), env, ctx));
  ok(JSON.stringify(r).includes('Sólo el staff'), 'atender: sólo el staff');
  r = await json(T.componente(boton(STAFF, 'tk:at:' + H), env, ctx));
  await quieto();
  ok(r.type === 7 && textos(r.data).includes('lo atiende <@' + STAFF + '>') && dc.some((x) => x.metodo === 'PUT' && x.u === '/channels/' + H + '/thread-members/' + STAFF),
    'el staff lo atiende: entra al hilo y el registro dice quién');

  // cerrar
  r = await json(T.componente(boton(OTRO, 'tk:c:' + H), env, ctx));
  ok(JSON.stringify(r).includes('Sólo quien lo abrió'), 'cerrar: no cualquiera');
  const n0 = dc.length;
  r = await json(T.componente(boton(QUIEN, 'tk:c:' + H), env, ctx));
  await quieto();
  const alCerrar = dc.slice(n0).filter((x) => x.u === '/channels/' + T.TRANSCRIPCIONES + '/messages');
  const tr = alCerrar.find((x) => x.cuerpo.form.attachments[0].filename.endsWith('.txt'));
  const im = alCerrar.find((x) => x.cuerpo.form.attachments[0].filename === '01-c.png');
  ok(im && im.cuerpo.archivo === 'BYTES' && alCerrar.indexOf(im) < alCerrar.indexOf(tr), '🖼️ la imagen que mandaron se sube al lado de la transcripción', JSON.stringify(alCerrar));
  ok(tr && tr.cuerpo.archivo.includes('Hola, adjunto captura') && tr.cuerpo.archivo.includes('[adjunto] 01-c.png (guardado con esta transcripción)') && !tr.cuerpo.archivo.includes('cdn.x') && tr.cuerpo.archivo.indexOf('Hola') < tr.cuerpo.archivo.indexOf('Lo vemos')
    && tr.cuerpo.archivo.includes('1:01 PM') && tr.h.Authorization === 'Bot tk', 'al cerrar: la transcripción a TRANSCRIPCIONES (.txt, en orden, con adjuntos y hora del este)', tr && tr.cuerpo.archivo);
  ok(dc.slice(n0).some((x) => x.metodo === 'PATCH' && x.u === '/channels/' + H && x.cuerpo.archived && x.cuerpo.locked)
    && dc.slice(n0).some((x) => x.metodo === 'POST' && x.u === '/channels/' + H + '/messages' && JSON.stringify(x.cuerpo).includes('tk:n:' + H + ':5')),
  'y el hilo: «¿cómo te atendimos?» (⭐ 1 a 5), archivado y bloqueado');

  const ce = dc.slice(n0).find((x) => x.metodo === 'POST' && x.u === '/channels/' + H + '/messages').cuerpo;
  ok(ce.components[0].type === 10 && ce.components[0].content.includes('<@' + QUIEN + '>') && !JSON.stringify(ce.allowed_mentions).includes(QUIEN), '⭐ la mención va afuera de la caja, y a quien lo cerró él mismo no le suena');
  ok(T.cerradoMsg({ hilo: H, quien: QUIEN }, STAFF).allowed_mentions.users[0] === QUIEN && !entra(T.cerradoMsg({ hilo: H, quien: QUIEN }, STAFF)), '⭐ si lo cierra el staff, le suena a quien lo abrió');
  const mm = Array.from({ length: 20 }, (_, k) => ({ author: {}, attachments: [{ url: 'https://a/' + k, filename: 'mi foto ñ.png', size: k === 3 ? T.ADJ_PESO + 1 : 10 }] })).concat({ author: { bot: true }, attachments: [{ url: 'https://a/bot' }] });
  const ad = T.adjuntosDe(mm);
  ok(ad.length === 20 && ad.filter((a) => a.va).length === 17 && ad[0].nombre === '01-mi_foto_.png', '🛡️ con topes: ' + T.ADJ_MAX + ' archivos, sin los muy pesados ni los del bot', JSON.stringify(ad.slice(0, 2)));
  ok(T.enTandas(Array.from({ length: 18 }, () => ({ datos: { byteLength: 3 * 1024 * 1024 } }))).every((x) => x.length === 3), '🛡️ repartidos en mensajes de hasta 9 MB');
  ok(T.transcripcion({ hilo: H, quien: QUIEN, tipo: 'duda' }, [{ timestamp: 0, attachments: [{ url: 'https://a/9', filename: 'x.mp4' }] }], 0, new Map([['https://a/9', '']])).includes('x.mp4 (no se pudo guardar)'), 'lo que no se pudo guardar, lo dice');

  // calificar
  r = await json(T.componente(boton(STAFF, 'tk:n:' + H + ':5'), env, ctx));
  ok(JSON.stringify(r).includes('Sólo quien abrió'), 'calificar: sólo quien lo abrió');
  r = await json(T.componente(boton(QUIEN, 'tk:n:' + H + ':4'), env, ctx));
  await quieto();
  ok(JSON.stringify(r).includes('⭐⭐⭐⭐') && JSON.stringify([...dc].reverse().find((x) => x.metodo === 'PATCH' && x.u.startsWith('/channels/' + T.LOG + '/messages/')).cuerpo).includes('⭐⭐⭐⭐'),
    'la calificación queda en el registro del staff');

  // reabrir
  r = await json(T.componente(boton(QUIEN, 'tk:o:' + H), env, ctx));
  await quieto();
  ok(JSON.stringify(r).includes('Reabierto') && dc.some((x) => x.metodo === 'PATCH' && x.u === '/channels/' + H && x.cuerpo.archived === false), 'reabrir: el hilo vuelve a abrirse');

  // la transcripción a quien la pide: un archivo efímero, nunca por DM
  const n1 = dc.length;
  r = await json(T.componente(boton(QUIEN, 'tk:tr:' + H), env, ctx));
  await quieto();
  const resp = dc.slice(n1).find((x) => x.u.startsWith('https://discord.com/api/v10/webhooks/app/tok2/messages/@original') || x.u.includes('/webhooks/app/tok2/messages/@original'));
  ok(r.type === 5 && (r.data.flags & V.EFIMERO) && resp && resp.metodo === 'PATCH' && resp.cuerpo.archivo.includes('Lo vemos')
    && !dc.slice(n1).some((x) => /\/users\/@me\/channels/.test(x.u)), 'la transcripción a quien la pide: un archivo, sólo para él (nunca por DM)');
  r = await json(T.componente(boton(QUIEN, 'tk:tr:' + H), env, ctx));
  ok(r.type === 4 && JSON.stringify(r).includes('se pidió hace poco'), '🛡️ otra transcripción enseguida: espera');

  // eliminar
  r = await json(T.componente(boton(QUIEN, 'tk:d:' + H), env, ctx));
  ok(JSON.stringify(r).includes('Sólo el staff'), 'eliminar: sólo el staff');
  r = await json(T.componente(boton(STAFF, 'tk:d:' + H), env, ctx));
  ok(JSON.stringify(r).includes('tk:dx:' + H) && JSON.stringify(r).includes('No se puede deshacer'), 'eliminar pide confirmación');
  const n2 = dc.length;
  r = await json(T.componente(boton(STAFF, 'tk:dx:' + H), env, ctx));
  await quieto();
  const pasos = dc.slice(n2);
  const iTr = pasos.findIndex((x) => x.u === '/channels/' + T.TRANSCRIPCIONES + '/messages'), iDel = pasos.findIndex((x) => x.metodo === 'DELETE' && x.u === '/channels/' + H);
  ok(iTr >= 0 && iDel > iTr && sql.exec('SELECT estado FROM tickets WHERE hilo = ?', H).toArray()[0].estado === 'x',
    'confirmado: primero la transcripción, después se borra el hilo', pasos.map((x) => x.metodo + ' ' + x.u).join(' '));

  // 🔁 la vuelta de cada hora: el de 3 días sin mensajes se cierra solo; los lunes, el resumen
  const H2 = sql.exec("SELECT hilo FROM tickets WHERE quien = ? AND tipo = 'duda'", QUIEN).toArray()[0].hilo;
  sql.exec("UPDATE tickets SET estado = 'a' WHERE hilo = ?", H2);
  o.env = env;
  const viejo = String(((BigInt(reloj - 4 * 24 * 3600 * 1000) - 1420070400000n) << 22n));
  const fetchAntes = globalThis.fetch;
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url).replace('https://discord.com/api/v10', '');
    if ((op.method || 'GET') === 'GET' && u === '/channels/' + H2) { dc.push({ u, metodo: 'GET' }); return new Response(JSON.stringify({ id: H2, last_message_id: viejo })); }
    return fetchAntes(url, op);
  };
  const n3 = dc.length;
  const LUNES = Date.UTC(2026, 10, 30, 18, 0);
  const rv = await T.vuelta(o, LUNES + 5 * 24 * 3600 * 1000 > reloj ? LUNES : reloj);
  const pasos3 = dc.slice(n3);
  ok(rv.cerrados >= 1 && sql.exec('SELECT estado FROM tickets WHERE hilo = ?', H2).toArray()[0].estado === 'c'
    && pasos3.some((x) => x.u === '/channels/' + T.TRANSCRIPCIONES + '/messages') && pasos3.some((x) => x.metodo === 'POST' && x.u === '/channels/' + H2 + '/messages' && JSON.stringify(x.cuerpo).includes('Se cerró solo')),
  '3 días sin mensajes: se cierra solo, con su transcripción y «Reabrir»', JSON.stringify(rv));
  ok(rv.resumen && pasos3.some((x) => x.u === '/channels/' + T.LOG + '/messages' && V.textoV2(x.cuerpo).includes('Los tickets de la semana') && V.textoV2(x.cuerpo).includes('Calificación')),
    'el lunes: el resumen de la semana en el registro del staff, con la calificación');
  const rv2 = await T.vuelta(o, LUNES + 3600000);
  ok(!rv2.resumen, 'una sola vez por lunes');
  globalThis.fetch = fetchAntes;

  T.olvidar(o, QUIEN);
  ok(!sql.exec('SELECT 1 FROM tickets WHERE quien = ?', QUIEN).toArray().length, '«olvidarme» se lleva sus tickets');
}

console.log(fallas ? `\n  🔴 tickets: ${fallas} mal, ${bien} bien\n` : `\n  ✅ tickets: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
