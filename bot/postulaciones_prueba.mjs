// 💼 La prueba de las postulaciones al staff (bot/postulaciones.js, 29/11/2026): el panel, el formulario y las fichas dentro
// de los topes de Discord; quién puede decidir; y el camino entero con un Discord de mentira y una base de verdad
// (node:sqlite): postularse a DRA y a todos, una abierta por puesto, aceptar y rechazar en cada servidor, el aviso a su
// campana, elegir dónde toma el rol (en DRA, el rol lo da el bot) y «olvidarme».
import * as P from './postulaciones.js';
import * as V from './vista.js';
import * as BV from './buzon_vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 600) : '')); }
};
const entra = (m) => { const r = V.medir(m); return r.problemas.length ? r.problemas.join(', ') : ''; };
const todos = (m) => { const out = []; const ir = (c) => { if (!c) return; out.push(c); (c.components || []).forEach(ir); if (c.accessory) ir(c.accessory); if (c.component) ir(c.component); }; (m.components || []).forEach(ir); return out; };
const textos = (m) => todos(m).filter((c) => c.type === 10).map((c) => c.content).join('\n');
const QUIEN = '600000000000000301', OTRO = '600000000000000302', STAFF = '600000000000000303';
const G2 = '900000000000000002', G3 = '900000000000000003';

// ── 🖼️ el panel y los efímeros
const pn = P.panelMsg();
ok(!V.medir(pn, { filasAdentro: true }).problemas.length && (pn.flags & V.V2) && !(pn.flags & V.EFIMERO), 'el panel: V2, público y dentro de los topes', entra(pn));
ok(todos(pn).filter((c) => String(c.custom_id).startsWith('pos:p:')).map((c) => c.custom_id.slice(6)).join() === 'org,jur,host,dj,web',
  'cada puesto con su botón: Organizador, Jurado, Host, DJ y Staff de la página');
ok(todos(pn).some((c) => c.custom_id === 'pos:como') && todos(pn).some((c) => c.custom_id === 'pos:ben') && todos(pn).filter((c) => c.type === 12).length === 3,
  '«¿Cómo funciona?», «Beneficios», la portada, el título y una sola cola');
ok(textos(pn).includes('todos los servidores que buscan staff') && !/—/.test(textos(pn)), 'el texto dice lo de «a todos» y sin rayas largas');
for (const [que, m] of [['cómo', P.comoMsg(6)], ['beneficios', P.beneficiosMsg()]]) ok(!entra(m) && (m.flags & V.EFIMERO), que + ': efímero y dentro de los topes', entra(m));
ok(textos(P.comoMsg(6)).includes('<#' + P.CANAL_VERIFICAR + '>') && textos(P.panelMsg()).includes('<#' + P.CANAL_TICKETS + '>') && textos(P.comoMsg(6)).includes('6 servidores más') && textos(P.beneficiosMsg()).includes('promocionar la página') && textos(P.beneficiosMsg()).includes('Pase Premium'),
  'cuántos servidores más, y el Staff de la página con más: el Pase Premium y sus tareas');
ok(Object.values(P.PUESTOS).every((p) => /^\d{17,20}$/.test(p.rol)), 'los cinco puestos tienen su rol en DRA (Staff Web, desde el 29/11)');

// ── 📝 el formulario
for (const k of Object.keys(P.PUESTOS)) {
  const m = P.modalMsg(k, 6).data;
  const cs = m.components;
  ok(cs.length === 5 && m.title.length <= 45 && cs.every((c) => c.label.length <= 45 && (c.component.placeholder || '').length <= 100)
    && m.custom_id === 'pos:m:' + k, 'el formulario de ' + P.PUESTOS[k].n + ': 5 preguntas dentro de los topes de Discord');
}
const md = P.modalMsg('dj', 6).data;
const dest = md.components[4].component;
ok(dest.type === 3 && dest.options.map((o) => o.value).join() === 'dra,todos' && dest.options[1].label === 'A DRA y a 6 servidores más' && dest.options[1].default,
  'al final: «Sólo a DRA» o «A DRA y a 6 servidores más» (elegido si hay a dónde)');
ok(P.modalMsg('dj', 0).data.components[4].component.options[0].default, 'sin servidores abiertos, «Sólo a DRA» de entrada');
ok(md.components[3].label === P.PUESTOS.dj.q[0] && !JSON.stringify(md).toLowerCase().includes('edad'), 'la pregunta propia del puesto (DJ: qué beats), y nada de la edad');
const envio = (vals, destino = 'todos') => ({ data: { components: Object.entries(vals).map(([k, v]) => ({ type: 18, component: { type: 4, custom_id: k, value: v } }))
  .concat([{ type: 18, component: { type: 3, custom_id: 'destino', values: [destino] } }]) } });
const VALS = { exp: 'DJ en TFC desde 2022 y en plazas', disp: 'Tardes y noches, GMT-3', porq: 'Quiero que la Liga suene bien', extra: 'Boom bap y trap, desde OBS' };
const f1 = P.deModal(P.leerModal(envio(VALS)));
ok(f1.ok && f1.destino === 'todos' && f1.r.extra === VALS.extra, 'se lee el formulario (texto y menú)');
ok(!P.deModal(P.leerModal(envio(Object.assign({}, VALS, { porq: ' ' }), 'dra'))).ok && P.deModal({ destino: 'raro' }).destino === 'dra', 'sin una respuesta no va; un destino raro es «sólo DRA»');

// ── 🗂️ la ficha
const PO = { id: 7, quien: QUIEN, puesto: 'jur', r: Object.assign({}, VALS, { exp: '<@123456789012345678> @everyone **mucho**' }), nombre: 'Nube', aka: 'Nube', pais: 'México',
  foto: 'https://cdn.discordapp.com/avatars/' + QUIEN + '/a.png', destino: 'todos', n: 4 };
let fm = P.fichaMsg(PO);
ok(!entra(fm) && JSON.stringify(fm.allowed_mentions) === '{"parse":[]}'
  && todos(fm).filter((c) => c.type === 2).map((c) => c.custom_id).join() === 'pos:a:7,pos:i:7,pos:r:7,pos:v:7,pos:n:7',
'la ficha pendiente: «Aceptar» · «Entrevista» · «Rechazar», y «Ver a la persona» · «Nota», sin sonar a nadie', entra(fm));
ok(todos(P.fichaMsg(PO, { estado: 'e', por: STAFF })).filter((c) => c.type === 2).map((c) => c.custom_id).join() === 'pos:a:7,pos:r:7,pos:v:7,pos:n:7'
  && textos(P.fichaMsg(PO, { estado: 'e', por: STAFF })).includes('En entrevista'), 'en entrevista: «Aceptar» o «Rechazar» (la decisión final), y lo de siempre');
ok(textos(fm).includes('Postulación · Jurado') && textos(fm).includes('¿Qué miras al votar?') && textos(fm).includes('a 4 servidores')
  && !textos(fm).includes('@everyone') && !textos(fm).includes('<@123456789012345678>') && todos(fm).some((c) => c.type === 11),
'lo suyo: el puesto, sus respuestas sin menciones ni @everyone, a cuántos fue y su foto');
fm = P.fichaMsg(PO, { estado: 'a', por: STAFF });
ok(todos(fm).filter((c) => c.type === 2).map((c) => c.custom_id).join() === 'pos:v:7,pos:n:7' && textos(fm).includes('Aceptada') && textos(fm).includes('<@' + STAFF + '>'),
  'aceptada: ya no se decide (sólo «Ver a la persona» y «Nota») y quién la aceptó');
ok(!textos(P.fichaMsg(PO, { estado: 'r', por: STAFF, razon: 'le faltó experiencia', notas: [{ txt: 'nota secreta' }] })).includes('le faltó')
  && !textos(P.fichaMsg(PO, { estado: 'r', notas: [{ txt: 'nota secreta' }] })).includes('nota secreta'),
'🔒 ni la razón del rechazo ni las notas van en la ficha (en otros servidores está en un canal público)');
const pm = P.personaMsg({ p: Object.assign({}, PO, { t: Date.UTC(2026, 10, 29), ev: 12, rg: 'B', clave: 'nube' }),
  e: { estado: 'e', por: STAFF, notas: [{ por: STAFF, t: Date.UTC(2026, 10, 29), txt: 'Buena entrevista' }] },
  otras: [{ id: 3, puesto: 'dj', t: Date.UTC(2026, 9, 1), estados: ['r'] }] }, { joined_at: '2026-01-01T00:00:00Z' });
ok(!entra(pm) && (pm.flags & V.EFIMERO) && textos(pm).includes('12 eventos · rango B') && textos(pm).includes('/freestyle-rap/r/nube')
  && textos(pm).includes('Buena entrevista') && textos(pm).includes('DJ') && textos(pm).includes('rechazada') && textos(pm).includes('En este servidor desde')
  && !/edad|g[eé]nero/i.test(textos(pm)), '«Ver a la persona»: su cuenta, sus eventos y rango, su perfil, las postulaciones de antes y las notas; sin edad ni género', entra(pm));
ok(P.rechazoModal(7).components[0].component.required === false && P.rechazoModal(7).custom_id === 'pos:rm:7' && P.notaModal(7).custom_id === 'pos:nm:7'
  && P.rechazoModal(7).title.length <= 45, 'los formularios del staff: la razón es opcional');
const bv = P.bienvenidaMsg(PO);
ok(!entra(bv) && bv.components[0].type === 10 && bv.components[0].content.includes('<@' + QUIEN + '>') && bv.allowed_mentions.users.join() === QUIEN
  && textos(bv).includes('entra como **Jurado**'), 'la bienvenida pública: la mención AFUERA del recuadro, y sólo le suena a él');
ok(textos(P.fichaMsg(PO, { estado: 't' }, true)).includes('Ya tiene su rol de Jurado') && textos(P.fichaMsg(PO, { estado: 't' }, false)).includes('Denle su rol de Jurado'),
  'tomó el rol: en DRA ya lo tiene (lo da el bot); en otro, «denle su rol»');

// ── 🔐 quién decide
ok(P.puedeDecidir({ guild_id: G2, member: { permissions: String(0x10000000), user: { id: OTRO } } }) && P.puedeDecidir({ guild_id: G2, member: { permissions: '8', user: { id: OTRO } } })
  && !P.puedeDecidir({ guild_id: G2, member: { permissions: '0', roles: [P.ROL_STAFF], user: { id: OTRO } } })
  && P.puedeDecidir({ guild_id: P.GUILD_DRA, member: { permissions: '0', roles: [P.ROL_STAFF], user: { id: OTRO } } })
  && !P.puedeDecidir({ guild_id: P.GUILD_DRA, member: { permissions: '1024', roles: [], user: { id: OTRO } } }),
'decide quien maneja roles o administra; en DRA, también el Staff; nadie más');

// ── 🙋 elegir y el aviso
const EV = [{ g: P.GUILD_DRA, n: 'DRA', estado: 'a' }, { g: G2, n: 'FFA', estado: 'p' }, { g: G3, n: 'SNK', estado: 'r' }];
let el = P.eleccionMsg({ id: 7, puesto: 'jur', envios: EV });
ok(!entra(el) && (el.flags & V.EFIMERO) && todos(el).filter((c) => c.type === 2).map((c) => c.custom_id).join() === 'pos:t:7:' + P.GUILD_DRA
  && textos(el).includes('Antes de elegir') && textos(el).includes('falta la respuesta de 1'),
'elegir: un botón por servidor que te aceptó, la advertencia y cuántos faltan', entra(el));
ok(P.avisoDe({ puesto: 'jur', envios: EV }).titulo === '✅ Te aceptaron como Jurado' && P.avisoDe({ puesto: 'jur', envios: [{ estado: 'p' }] }) === null
  && P.avisoDe({ puesto: 'jur', envios: [{ estado: 'r' }, { estado: 'r' }] }).cuerpo.includes('ninguno de los 2'),
'el aviso: «te aceptaron» con dónde; nada mientras todos piensan; «esta vez no» si todos dijeron que no');
const accion = BV.accionDe({ tipo: 'postula', clave: 'pos:7', titulo: '✅ Te aceptaron como Jurado' });
ok(accion && accion.custom_id === 'pos:e:7' && BV.accionDe({ tipo: 'postula', clave: 'pos:7', titulo: '📝 Tu postulación como Jurado' }) === null,
  'en su hilo 📬: «Elegir dónde tomo el rol» sólo si alguien lo aceptó');

// ── 🗄️ el camino entero
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite: el camino entero no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; }
    if (!p.length && /;\s*\S/.test(q)) { db.exec(q); return { toArray: () => [] }; } st.run(...p); return { toArray: () => [] }; } };
  const est = new Map();
  const bandeja = [];
  const o = { sql, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null), guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))),
    aBandeja: (...a) => bandeja.push(a) };
  P.tablas(sql);
  const AHORA = Date.UTC(2026, 10, 30, 18, 0);
  let reloj = AHORA;
  const env = { DISCORD_TOKEN: 'tk', AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: async (url, op) => {
    const ruta = '/' + String(url).split('https://avisos/')[1];
    return new Response(JSON.stringify(P.rutaObjeto(o, ruta, JSON.parse(op.body || '{}'), reloj) || { error: 'ruta' }));
  } }) }, KV: { get: async (k) => (k === P.KV_SV ? JSON.stringify([{ g: G2, n: 'FFA', canal: '700000000000000002' }, { g: G3, n: 'SNK', canal: '700000000000000003' },
    { g: P.GUILD_DRA, n: 'DRA', canal: '700000000000000009' }]) : null) } };
  const dc = [];
  let nMsg = 0;
  const HILO = '800000000000000005';
  let hilos = [];
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url).replace('https://discord.com/api/v10', ''), metodo = op.method || 'GET';
    dc.push({ u, metodo, cuerpo: op.body ? JSON.parse(op.body) : null });
    if (metodo === 'POST' && /\/channels\/\d+\/messages$/.test(u)) {
      if (u.includes('700000000000000003')) return new Response('{"message":"Missing Access"}', { status: 403 });
      return new Response(JSON.stringify({ id: '95000000000000' + String(++nMsg).padStart(4, '0') }));
    }
    if (metodo === 'PUT') return new Response(null, { status: 204 });
    // 🗂️ el foro de reportes: sin hilo POSTULACIONES al principio (se crea, con la etiqueta «Registro fijo»)
    if (metodo === 'GET' && /\/threads\/(active|archived)/.test(u)) return new Response(JSON.stringify({ threads: hilos }));
    if (metodo === 'GET' && u === '/channels/' + P.FORO_REPORTES) return new Response(JSON.stringify({ available_tags: [{ id: '55', name: 'Registro fijo' }] }));
    if (metodo === 'POST' && u === '/channels/' + P.FORO_REPORTES + '/threads') {
      const t = { id: HILO, name: 'POSTULACIONES', parent_id: P.FORO_REPORTES };
      hilos.push(t);
      return new Response(JSON.stringify(t));
    }
    return new Response('{}');
  };
  const esperas = [];
  const ctx = { waitUntil: (p) => esperas.push(p) };
  const quieto = async () => { while (esperas.length) await Promise.all(esperas.splice(0)); };
  const H = { persona: async () => ({ aka: 'Nube', pais: 'México' }) };
  const miembro = (quien, roles = [P.ROL_MIEMBRO], extra = {}) => Object.assign({ user: { id: quien, username: 'nube', avatar: 'h1' }, roles, permissions: '0' }, extra);
  const json = async (r) => JSON.parse(await r.text());

  // elegir el puesto
  let r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN, []), data: { custom_id: P.MENU, values: ['jur'] } }, env, ctx, H));
  ok(r.type === 4 && JSON.stringify(r).includes('verifícate'), 'sin el rol Miembro: primero verificarse (no el formulario)');
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN), data: { custom_id: P.MENU, values: ['jur'] } }, env, ctx, H));
  ok(r.type === 9 && r.data.custom_id === 'pos:m:jur' && r.data.components[4].component.options[1].label === 'A DRA y a 2 servidores más',
    'verificado: el formulario, con cuántos servidores más (DRA no se cuenta dos veces)', JSON.stringify(r).slice(0, 200));
  r = await json(await P.componente({ guild_id: G2, member: miembro(QUIEN), data: { custom_id: P.MENU, values: ['jur'] } }, env, ctx, H));
  ok(r.type === 4 && JSON.stringify(r).includes('desde DRA'), 'desde otro servidor no se postula');

  // mandarlo a todos
  const mandar = (quien, destino = 'todos', puesto = 'jur') => Object.assign(envio(VALS, destino), { type: 5, application_id: 'app', token: 'tok', guild_id: P.GUILD_DRA,
    member: miembro(quien), data: Object.assign(envio(VALS, destino).data, { custom_id: 'pos:m:' + puesto }) });
  r = await json(P.enviarModal(mandar(QUIEN), env, ctx, H, AHORA));
  await quieto();
  const fichas = dc.filter((x) => x.metodo === 'POST' && /\/channels\/\d+\/messages$/.test(x.u));
  const ed = [...dc].reverse().find((x) => x.metodo === 'PATCH' && x.u.endsWith('/messages/@original'));
  ok(r.type === 4 && (r.data.flags & V.EFIMERO) && fichas.length === 3 && fichas[0].u.includes('/channels/' + HILO + '/') && fichas[1].u.includes('700000000000000002')
    && !fichas.some((x) => x.u.includes(P.CANAL_DRA)) && dc.some((x) => x.metodo === 'POST' && x.u.endsWith('/threads') && x.cuerpo.applied_tags.join() === '55'),
    'mandada: la de DRA al hilo POSTULACIONES de reportes (creado, con su etiqueta; NUNCA al canal público) y una por servidor abierto', fichas.map((x) => x.u).join(' '));
  ok(ed && JSON.stringify(ed.cuerpo).includes('Postulación enviada') && JSON.stringify(ed.cuerpo).includes('**DRA** y **FFA**') && !JSON.stringify(ed.cuerpo).includes('SNK'),
    'y a la persona: a dónde llegó (el que no dejó escribir, no se nombra)', ed && JSON.stringify(ed.cuerpo).slice(0, 300));
  const fila = sql.exec('SELECT * FROM postula').toArray()[0];
  const envs = sql.exec('SELECT g, estado FROM postula_envio ORDER BY g').toArray();
  ok(fila && fila.aka === 'Nube' && fila.pais === 'México' && envs.length === 2, 'en el objeto: su postulación (AKA y país del padrón) y dónde quedó cada ficha');
  r = await json(P.enviarModal(mandar(QUIEN), env, ctx, H, AHORA));
  await quieto();
  ok(dc.filter((x) => x.metodo === 'POST' && /\/messages$/.test(x.u)).length === 3 && JSON.stringify([...dc].reverse().find((x) => x.u.endsWith('@original')).cuerpo).includes('Ya tienes una postulación'),
    'otra vez al mismo puesto, sin respuesta todavía: «ya tienes una», sin otra ficha');

  // decidir
  const id = fila.id;
  r = await json(await P.componente({ guild_id: G2, member: miembro(OTRO, [], { permissions: '0' }), data: { custom_id: 'pos:a:' + id } }, env, ctx, H));
  ok(r.type === 4 && JSON.stringify(r).includes('Sólo quien maneja'), 'en FFA, alguien sin permisos no decide');
  r = await json(await P.componente({ guild_id: G2, member: miembro(OTRO, [], { permissions: String(0x10000000) }), data: { custom_id: 'pos:r:' + id } }, env, ctx, H));
  ok(r.type === 9 && r.data.custom_id === 'pos:rm:' + id, '«Rechazar» abre el formulario de la razón');
  const modalStaff = (g, cid, k, v, perm = String(0x10000000)) => ({ type: 5, guild_id: g, member: miembro(OTRO, [], { permissions: perm }),
    data: { custom_id: cid, components: [{ type: 18, component: { type: 4, custom_id: k, value: v } }] } });
  r = await json(await P.enviarModal(modalStaff(G2, 'pos:nm:' + id, 'nota', 'Le escribí, contesta rápido'), env, ctx, H, AHORA));
  ok(r.type === 4 && JSON.stringify(r).includes('Nota guardada (1)'), 'una nota del staff de FFA: guardada, sólo para ellos');
  r = await json(await P.enviarModal(modalStaff(G2, 'pos:rm:' + id, 'razon', 'Buscamos a alguien con más experiencia', '0'), env, ctx, H, AHORA));
  ok(r.type === 4 && JSON.stringify(r).includes('Sólo quien maneja'), 'el formulario de rechazar, mandado por alguien sin permisos: no');
  r = await json(await P.enviarModal(modalStaff(G2, 'pos:rm:' + id, 'razon', 'Buscamos a alguien con más experiencia'), env, ctx, H, AHORA));
  ok(r.type === 7 && textos(r.data).includes('Rechazada') && !textos(r.data).includes('más experiencia') && !bandeja.length,
    'FFA la rechaza con su razón: la ficha dice «rechazada» (la razón no), y todavía no hay aviso (falta DRA)');
  // 👤 «Ver a la persona» en FFA: la nota de FFA sí; lo de DRA, no
  r = await json(await P.componente({ guild_id: G2, member: miembro(OTRO, [], { permissions: '8' }), data: { custom_id: 'pos:v:' + id } }, env, ctx, H));
  ok(r.type === 4 && textos(r.data).includes('contesta rápido') && textos(r.data).includes('rechazada'), '«Ver a la persona» en FFA: con la nota de FFA');
  r = await json(await P.componente({ guild_id: G2, member: miembro(OTRO, [], { permissions: '8' }), data: { custom_id: 'pos:a:' + id } }, env, ctx, H));
  ok(r.type === 7 && textos(r.data).includes('Rechazada'), 'una ficha ya decidida no cambia');
  // 📅 DRA primero la entrevista: le avisa a la persona
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(STAFF, [P.ROL_STAFF]), data: { custom_id: 'pos:i:' + id } }, env, ctx, H));
  ok(r.type === 7 && textos(r.data).includes('En entrevista') && bandeja.length === 1 && bandeja[0][3] === '📅 Te quieren entrevistar como Jurado' && bandeja[0][4].includes('DRA'),
    '«Entrevista» en DRA: la ficha lo dice y a su campana «te quieren entrevistar»', JSON.stringify(bandeja));
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN), data: { custom_id: 'pos:e:' + id } }, env, ctx, H));
  ok(JSON.stringify(r).includes('Te quieren entrevistar') && JSON.stringify(r).includes('más experiencia'), 'y en su «Elegir»: la entrevista, y la razón de FFA (sólo a él)');
  bandeja.length = 0;
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(STAFF, [P.ROL_STAFF]), data: { custom_id: 'pos:a:' + id } }, env, ctx, H));
  ok(r.type === 7 && textos(r.data).includes('Aceptada') && bandeja.length === 1 && bandeja[0][0] === QUIEN && bandeja[0][1] === 'pos:' + id
    && bandeja[0][2] === 'postula' && bandeja[0][3].includes('Te aceptaron como Jurado') && bandeja[0][4].includes('DRA'),
  'el Staff de DRA la acepta: a su campana (y su hilo 📬) «te aceptaron como Jurado en DRA»', JSON.stringify(bandeja));

  // elegir dónde toma el rol
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(OTRO), data: { custom_id: 'pos:e:' + id } }, env, ctx, H));
  ok(r.type === 4 && JSON.stringify(r).includes('no es tuya'), '«Elegir dónde» de otra persona: no');
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN), data: { custom_id: 'pos:e:' + id } }, env, ctx, H));
  ok(r.type === 4 && todos(r.data).filter((c) => c.type === 2).map((c) => c.custom_id).join() === 'pos:t:' + id + ':' + P.GUILD_DRA, 'la suya: sólo DRA para elegir (FFA dijo que no)');
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN), data: { custom_id: 'pos:t:' + id + ':' + G2 } }, env, ctx, H));
  ok(JSON.stringify(r).includes('todavía no te aceptaron'), 'donde no lo aceptaron, no se toma');
  const antes = dc.length;
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN), data: { custom_id: 'pos:t:' + id + ':' + P.GUILD_DRA } }, env, ctx, H));
  await quieto();
  const nuevos = dc.slice(antes);
  ok(nuevos.some((x) => x.metodo === 'PUT' && x.u === '/guilds/' + P.GUILD_DRA + '/members/' + QUIEN + '/roles/' + P.PUESTOS.jur.rol)
    && nuevos.some((x) => x.metodo === 'PATCH' && x.u.includes('/channels/' + HILO + '/messages/') && JSON.stringify(x.cuerpo).includes('Ya tiene su rol')),
  'toma el rol en DRA: el bot le da Jurado y la ficha del staff lo dice', nuevos.map((x) => x.metodo + ' ' + x.u).join(' '));
  ok(todos(r.data).some((c) => c.type === 2 && c.disabled), 'y en su efímero, DRA queda marcado como tomado');
  ok(nuevos.some((x) => x.metodo === 'POST' && x.u === '/channels/' + P.CANAL_DRA + '/messages' && JSON.stringify(x.cuerpo).includes('Bienvenido al staff')),
    'y sale la bienvenida pública en el canal de postulaciones');
  const nB = dc.filter((x) => x.metodo === 'POST' && x.u === '/channels/' + P.CANAL_DRA + '/messages').length;
  await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN), data: { custom_id: 'pos:t:' + id + ':' + P.GUILD_DRA } }, env, ctx, H));
  await quieto();
  ok(dc.filter((x) => x.metodo === 'POST' && x.u === '/channels/' + P.CANAL_DRA + '/messages').length === nB, 'tocarlo otra vez: ni otra bienvenida ni otro rol');

  // 🛡️ otra postulación enseguida (otro puesto): espera
  r = await json(await P.componente({ guild_id: P.GUILD_DRA, member: miembro(QUIEN), data: { custom_id: P.MENU, values: ['web'] } }, env, ctx, H));
  ok(r.type === 4 && JSON.stringify(r).includes('espera 10 min'), '🛡️ otra postulación enseguida: «espera 10 min» antes del formulario');
  ok(P.topes(o, '600000000000000999', reloj) === null && P.porQueNo({ dia: 3 }).includes('vuelve mañana'), '🛡️ quien no mandó nada: sin topes');
  reloj += 11 * 60 * 1000;
  // sólo a DRA, otro puesto
  const n0 = dc.filter((x) => x.metodo === 'POST' && /\/messages$/.test(x.u)).length;
  await json(P.enviarModal(mandar(QUIEN, 'dra', 'web'), env, ctx, H, AHORA));
  await quieto();
  ok(dc.filter((x) => x.metodo === 'POST' && /\/messages$/.test(x.u)).length === n0 + 1, '«Sólo a DRA» (otro puesto): una ficha, la de DRA');

  // el hilo de reportes
  P.rutaObjeto(o, '/postula-panel', { guardar: { hilo: '800000000000000001' } });
  await json(P.enviarModal(mandar(OTRO, 'dra', 'dj'), env, ctx, H, AHORA));
  await quieto();
  ok([...dc].reverse().find((x) => x.metodo === 'POST' && /\/messages$/.test(x.u)).u.includes('/channels/800000000000000001/'), 'con el hilo POSTULACIONES creado, la de DRA va ahí');

  ok(P.seguro('[discord.com/staff](https://evil.example/login)') === '\\[discord.com/staff\\](evil.example/login)', 'una ficha no lleva enlaces disfrazados', P.seguro('[discord.com/staff](https://evil.example/login)'));
  // 🌐 desde la página
  {
    const WEB = '600000000000000777', antes = globalThis.fetch;
    let miem = { user: { id: WEB, username: 'web', avatar: 'h2' }, roles: [P.ROL_MIEMBRO] };
    globalThis.fetch = async (u, op = {}) => (String(u).endsWith('/members/' + WEB) && (op.method || 'GET') === 'GET'
      ? new Response(JSON.stringify(miem || {}), { status: miem ? 200 : 404 }) : antes(u, op));
    const pide = async (cuerpo, quien = WEB) => { const r1 = await P.rutaWeb(new Request('https://w/postular', cuerpo ? { method: 'POST', body: JSON.stringify(cuerpo) } : {}), env, async () => quien, H);
      return Object.assign({ st: r1.status }, await r1.json()); };
    const R = { exp: 'Dos años en FFA', disp: 'Sábados de 8 a 11 PM ET', porq: 'Quiero que haya más jurados', extra: 'El flow y las respuestas' };
    ok((await pide(null, '')).st === 401 && (await pide(null)).on === false && (await pide({ puesto: 'jur', r: R, sv: [P.GUILD_DRA] })).error === 'apagado', 'la página: sin sesión 401, y apagada de fábrica');
    P.rutaObjeto(o, '/postula-panel', { guardar: { web: true } });
    const g0 = await pide(null);
    ok(g0.on && g0.destinos.map((x) => x.n).join() === 'FFA,SNK' && !JSON.stringify(g0.destinos).includes('canal'), 'la página: a qué servidores se puede, sin sus canales');
    ok((await pide({ puesto: 'jur', r: { exp: 'x' }, sv: [P.GUILD_DRA] })).error === 'faltan' && (await pide({ puesto: 'jur', r: R, sv: ['123456789012345678'] })).error === 'servidores', 'incompleta o a ningún servidor: no');
    miem.roles = [];
    ok((await pide({ puesto: 'jur', r: R, sv: [G2] })).error === 'miembro', 'sin verificar: no');
    miem.roles = [P.ROL_MIEMBRO];
    // con Discord caído no gasta el turno: reintentar anda
    const sano = globalThis.fetch;
    globalThis.fetch = async (u, op = {}) => ((op.method || 'GET') === 'POST' && /\/messages$/.test(String(u)) ? new Response('{}', { status: 500 }) : sano(u, op));
    const cae = await pide({ puesto: 'jur', r: R, sv: [G2] });
    globalThis.fetch = sano;
    ok(cae.st === 502 && !sql.exec('SELECT 1 AS x FROM postula WHERE quien = ?', WEB).toArray().length, 'la página: si no llegó a ninguno no gasta el turno', JSON.stringify(cae));
    const m0 = dc.filter((x) => x.metodo === 'POST' && /\/messages$/.test(x.u)).length;
    const v = await pide({ puesto: 'jur', r: R, sv: [G2] });
    const m1 = dc.filter((x) => x.metodo === 'POST' && /\/messages$/.test(x.u));
    ok(v.ok && v.llego.join() === 'FFA' && m1.length === m0 + 1 && m1[m1.length - 1].u.includes('700000000000000002') && JSON.stringify(m1[m1.length - 1].cuerpo).includes('desde la página'), 'la página: va sólo al servidor que elegiste', JSON.stringify(v));
    ok((await pide({ puesto: 'dj', r: R, sv: [G2] })).error === 'espera', 'otra enseguida: espera');
    const y = await pide(null);
    ok(y.mias.length === 1 && y.mias[0].donde[0].n === 'FFA' && y.mias[0].donde[0].estado === 'p' && !/notas|razon|"por"/.test(JSON.stringify(y.mias)), 'las tuyas: dónde y cómo van, sin las notas del staff');
    globalThis.fetch = antes;
  }

  // el hilo se adopta, no se duplica: con el objeto sin hilo y uno que ya existe en el foro
  o.guardar(P.ESTADO, {});
  const nHilos = hilos.length;
  ok(await P.hiloDRA(env, {}) === HILO && hilos.length === nHilos && o.leer(P.ESTADO).hilo === HILO,
    'sin hilo guardado pero con POSTULACIONES en el foro: lo adopta (no crea otro) y lo guarda');
  // 🚚 mudar al hilo las fichas que quedaron en el canal público
  P.envio(o, { id: 99, g: P.GUILD_DRA, n: 'DRA', canal: P.CANAL_DRA, msg: '950000000000009999' }, AHORA);
  sql.exec("INSERT INTO postula (id, quien, puesto, r, destino, t) VALUES (99, ?, 'web', '{}', 'dra', ?)", OTRO, AHORA);
  P.decidir(o, { id: 99, g: P.GUILD_DRA, estado: 'a', por: STAFF }, AHORA);
  const rq = (cuerpo) => ({ json: async () => cuerpo });
  const mu = await json(await P.ruta(rq({ accion: 'mudar' }), env));
  const fil = sql.exec('SELECT canal, msg, estado FROM postula_envio WHERE id = 99').toArray()[0];
  ok(mu.ok && mu.movidas === 1 && mu.viejas.join() === '950000000000009999' && fil.canal === HILO && fil.msg !== '950000000000009999' && fil.estado === 'a'
    && dc.slice(-3).some((x) => x.metodo === 'POST' && x.u.includes('/channels/' + HILO + '/') && JSON.stringify(x.cuerpo).includes('Aceptada')),
  'mudar: la ficha del canal público se copia al hilo con cómo está (aceptada), su fila apunta ahí y la vieja queda para borrar', JSON.stringify(mu));

  // 🗑️ borrar una postulación de prueba: las filas, y devuelve dónde estaban sus fichas
  const nAntes = sql.exec('SELECT COUNT(*) AS n FROM postula WHERE quien = ?', OTRO).toArray()[0].n;
  const bo = P.borrar(o, { quien: OTRO, puesto: 'dj' });
  ok(bo.ok && bo.borradas === 1 && bo.fichas.length >= 1 && sql.exec('SELECT COUNT(*) AS n FROM postula WHERE quien = ?', OTRO).toArray()[0].n === nAntes - 1,
    'borrar la de prueba (por persona y puesto): sus filas se van y dice dónde estaban sus fichas', JSON.stringify(bo));

  // olvidar y la limpieza
  P.olvidar(o, QUIEN);
  ok(!sql.exec('SELECT 1 FROM postula WHERE quien = ?', QUIEN).toArray().length && !sql.exec('SELECT 1 FROM postula_envio WHERE id = ?', id).toArray().length,
    '«olvidarme»: sus postulaciones y sus fichas se van');
  ok(P.limpiar(o, AHORA + 91 * P.DIA) >= 1 && !sql.exec('SELECT 1 FROM postula').toArray().length, 'a los 90 días se borran solas');
}

console.log(fallas ? `\n  🔴 postulaciones: ${fallas} mal, ${bien} bien\n` : `\n  ✅ postulaciones: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
