// 🤖 La prueba de ULAYA en los tickets (bot/tickets_ulaya.js, 27/12/2026): qué dice según el caso de cada persona, y el camino
// entero con un Discord y una IA de mentira: contesta, no sabe y llama al equipo, el botón, y se calla cuando hay alguien.
import * as T from './tickets.js';
import * as TU from './tickets_ulaya.js';
import * as VD from './verificar_dc.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => { if (c) bien += 1; else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 700) : '')); } };
const AR = VD.PAISES.find((p) => p[0] === 'ar'), CL = VD.PAISES.find((p) => p[0] === 'cl');
const DIA_ = Date.UTC(2026, 11, 27, 20, 0), NOCHE = Date.UTC(2026, 11, 27, 9, 0);
const m = (...roles) => ({ roles, pending: false });
const listo = TU.casoDe(m(VD.ROL_MIEMBRO, AR[3]), 'leitan', DIA_);

// ── el caso de cada uno, sin IA
const LEITAN = 'tengo bug el verificate';
ok(TU.directa(LEITAN, listo).texto.includes('Ya estás verificado') && TU.directa(LEITAN, listo).texto.includes('Argentina') && TU.directa(LEITAN, listo).texto.includes('/card'), 'el ticket de Leitan: ya está verificado');
const cargando = TU.casoDe(m(VD.ROL_MIEMBRO, AR[3]), null, DIA_);
ok(TU.directa('no me sale ninguna tarjeta', cargando).texto.includes('te está cargando') && TU.directa('no me sale ninguna tarjeta', cargando).texto.includes('una hora'), 'verificado y sin cargar: que espere');
ok(TU.directa('no me sale ninguna tarjeta', TU.casoDe(m(VD.ROL_MIEMBRO, AR[3]), null, NOCHE)).texto.includes('11 AM'), 'y de madrugada no promete una hora');
ok(TU.directa('No puedo verificarme', TU.casoDe(m(), null, DIA_)).texto.includes('no estás verificado'), 'sin el Miembro: los pasos');
ok(TU.directa('¿Cómo me verifico?', TU.casoDe(m(VD.ROL_MIEMBRO), null, DIA_)).texto.includes('te falta tu **país**'), 'Miembro sin país');
ok(TU.directa('no me deja verificarme', TU.casoDe(m(VD.ROL_MIEMBRO, AR[3], CL[3]), null, DIA_)).texto.includes('2 países'), 'dos países');
ok(TU.directa('no me deja verificarme', TU.casoDe({ roles: [], pending: true }, null, DIA_)).texto.includes('reglas'), 'las reglas sin aceptar');
ok(!TU.directa('Como se usan los voice channels de rap', listo) && !TU.directa('¿Para qué sirve estar verificado?', listo) && !TU.directa(LEITAN, TU.casoDe(null, null, DIA_)), 'lo demás no lo contesta el caso');
ok(TU.frecuente('Cuando hacen eventos o batallas, siempre las graban y se suben?').texto.includes('no todos se suben') && TU.frecuente('como hago para que no publiquen mis batallas').texto.startsWith('Enciende'), 'lo que ya preguntaron');
ok(!TU.frecuente('no aparece mi grabacion del evento') && !TU.frecuente('me pusieron que perdi una batalla que gane') && !TU.frecuente('como subo de rango'), 'un reclamo no se contesta con lo fijo');
ok(TU.casoTxt(listo).x.includes('Ya está verificada') && TU.casoTxt(TU.casoDe(m(), null, DIA_)).x.includes('Todavía no está verificada'), 'el caso, para la IA');
ok(TU.SISTEMA.includes('abrió un ticket') && !TU.SISTEMA.includes('en el chat') && TU.SISTEMA.includes('lo ve una persona') && TU.SISTEMA.includes('BOTONES'), 'el sistema del chat, dicho para un ticket', TU.SISTEMA.slice(0, 300));
ok(TU.esCortesia('Gracias!') && TU.esCortesia('ok dale') && !TU.esCortesia('no me deja') && !TU.esCortesia('ya lo hice y sigue igual que antes'), '«gracias» no se contesta');
for (const x of [TU.respuestaMsg('870000000000000001', TU.directa(LEITAN, listo)), TU.noSeMsg(), TU.llamadoMsg(), TU.avisoStaffMsg({ quien: '6', hilo: '8' }, T.ROL_STAFF, T.GUILD_DRA)]) {
  ok(!V.medir(x).problemas.length && !/—/.test(V.textoV2(x)), 'entra en Discord y sin rayas largas', V.medir(x).problemas.join());
}

// ── el camino entero
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (DatabaseSync) {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
  const o = { sql, leer: () => null, guardar: () => {} };
  T.tablas(sql); T.tablas(sql);
  const QUIEN = '600000000000000401', STAFF = '600000000000000402';
  const dc = []; let nId = 0, ia = 0, dice = '', roles = [VD.ROL_MIEMBRO, AR[3]];
  const env = { DISCORD_TOKEN: 'tk', KV: { get: async () => 'nube' }, AI: { run: async () => { ia += 1; return { response: dice }; } },
    AVISOS: { idFromName: () => 'liga', get: () => ({ fetch: async (url, op) => {
      const ruta = '/' + String(url).split('https://avisos/')[1], d = JSON.parse(op.body || '{}');
      if (ruta === '/recibidor-ctx') return new Response(JSON.stringify({ C: [{ t: 'Los cyphers', x: 'En DRA hay cyphers de voz con beats las 24 horas. Entra cuando quieras y súmate a quien esté.' }] }));
      return new Response(JSON.stringify(T.rutaObjeto(o, ruta, d) || { error: 'ruta' }));
    } }) } };
  globalThis.fetch = async (url, op = {}) => {
    const u = String(url).replace('https://discord.com/api/v10', ''), metodo = op.method || 'GET';
    if (/\/members\//.test(u) && metodo === 'GET') return new Response(JSON.stringify({ roles }));
    dc.push({ u, metodo, cuerpo: typeof op.body === 'string' ? JSON.parse(op.body) : null });
    if (metodo === 'POST' && /\/(threads|messages)$/.test(u)) return new Response(JSON.stringify({ id: '87000000000000' + String(++nId).padStart(4, '0') }));
    return metodo === 'PUT' ? new Response(null, { status: 204 }) : new Response('{}');
  };
  const esperas = [], ctx = { waitUntil: (p) => esperas.push(p) };
  const quieto = async () => { while (esperas.length) await Promise.all(esperas.splice(0)); };
  const envio = (quien, tipo, que) => ({ guild_id: T.GUILD_DRA, application_id: 'app', token: 'tok', member: { user: { id: quien, username: 'nube' }, roles: [], permissions: '0' },
    data: { custom_id: 'tk:m:' + tipo, components: [{ type: 18, component: { type: 4, custom_id: 'que', value: que } }] } });
  const boton = (quien, cid) => ({ guild_id: T.GUILD_DRA, application_id: 'app', token: 'tok2', member: { user: { id: quien }, roles: quien === STAFF ? [T.ROL_STAFF] : [], permissions: '0' }, data: { custom_id: cid } });
  const abrir = async (quien, tipo, que) => { const n = dc.length; T.enviarModal(envio(quien, tipo, que), env, ctx); await quieto(); const h = sql.exec('SELECT hilo FROM tickets WHERE quien = ? AND tipo = ?', quien, tipo).toArray()[0].hilo; return { h, xs: dc.slice(n) }; };
  const enHilo = (xs, h) => xs.filter((x) => x.metodo === 'POST' && x.u === '/channels/' + h + '/messages').map((x) => JSON.stringify(x.cuerpo));
  const suena = (xs) => xs.filter((x) => x.u === '/channels/' + T.LOG + '/messages' && JSON.stringify(x.cuerpo).includes('<@&' + T.ROL_STAFF + '>') && x.cuerpo.allowed_mentions.roles.join() === T.ROL_STAFF).length;

  const a = await abrir(QUIEN, 'duda', LEITAN);
  ok(enHilo(a.xs, a.h).length === 2 && enHilo(a.xs, a.h)[1].includes('Ya estás verificado') && enHilo(a.xs, a.h)[1].includes('tk:eq:' + a.h) && !ia && !suena(a.xs), 'su caso: contesta sin gastar IA y sin sonarle a nadie', enHilo(a.xs, a.h).join('\n'));
  ok(enHilo(a.xs, a.h)[0].includes('ULAYA') && a.xs.some((x) => x.metodo === 'PATCH' && JSON.stringify(x.cuerpo).includes('Le contestó ULAYA')), 'la bienvenida lo dice y el registro también');
  let n = dc.length;
  dice = JSON.stringify({ cita: 'Entra cuando quieras y súmate a quien esté', respuesta: 'Los cyphers tienen beats las 24 horas. Entra cuando quieras y súmate a quien esté.', liga: true, sabe: true });
  ok((await T.mirarUlaya(env, a.h, QUIEN, 'y cómo se usan las salas de rap')).de === 'ia' && ia === 1 && enHilo(dc.slice(n), a.h).join().includes('24 horas'), 'sigue preguntando: la IA, comprobada');
  const dos = await TU.contestar(env, 'cómo tengo mi tarjeta y cómo va esto de los eventos', listo, async () => ({ C: [{ t: 'Los cyphers', x: 'Entra cuando quieras y súmate a quien esté, con beats las 24 horas.' }] }));
  ok(dos.texto.includes('Ya estás verificado') && dos.texto.includes('súmate') && ia === 2, 'dos temas en un ticket: su caso y además la IA', dos.texto);
  ia = 1;
  ok((await T.mirarUlaya(env, a.h, STAFF, 'hola')).no === 'no es' && ia === 1, 'a otro no le contesta');
  n = dc.length;
  const r1 = JSON.parse(await (await T.componente(boton(QUIEN, 'tk:eq:' + a.h), env, ctx)).text()); await quieto();
  ok(r1.type === 4 && !(r1.data.flags & V.EFIMERO) && suena(dc.slice(n)) === 1, '«Llamar al equipo»: le suena al Staff una vez');
  n = dc.length;
  const r2 = JSON.parse(await (await T.componente(boton(QUIEN, 'tk:eq:' + a.h), env, ctx)).text()); await quieto();
  ok((r2.data.flags & V.EFIMERO) && !suena(dc.slice(n)) && (await T.mirarUlaya(env, a.h, QUIEN, 'cómo se usan las salas')).no === 'hay alguien', 'otra vez: no suena, y ULAYA se calla');
  const r3 = JSON.parse(await (await T.componente(boton(STAFF, 'tk:av:' + a.h), env, ctx)).text()); await quieto();
  ok(r3.type === 7 && JSON.stringify(r3).includes('atiende a') && dc.some((x) => x.metodo === 'PUT' && x.u === '/channels/' + a.h + '/thread-members/' + STAFF), '«Atender» desde el aviso');
  ok(JSON.parse(await (await T.componente(boton('600000000000000499', 'tk:eq:' + a.h), env, ctx)).text()).data.flags & V.EFIMERO, 'un extraño no llama a nadie');

  dice = JSON.stringify({ cita: '', respuesta: '', liga: true, sabe: false });
  const b = await abrir('600000000000000501', 'web', 'Me desaparecieron unos puntos de la tienda');
  ok(suena(b.xs) === 1 && enHilo(b.xs, b.h)[1].includes('ya llamé al equipo'), 'no sabe: llama ella al equipo');
  const g = ia, c = await abrir('600000000000000502', 'col', 'Quiero sumar mi servidor');
  ok(ia === g && enHilo(c.xs, c.h).length === 1 && enHilo(c.xs, c.h)[0].includes('Alguien del staff'), 'una propuesta no pasa por ULAYA');
  // el tope por ticket
  dice = JSON.stringify({ cita: 'Entra cuando quieras y súmate a quien esté', respuesta: 'Entra cuando quieras y súmate a quien esté.', liga: true, sabe: true });
  const e = await abrir('600000000000000503', 'duda', 'cómo se usan las salas de rap');
  for (let k = 0; k < TU.MAX_IA - 1; k++) await T.mirarUlaya(env, e.h, '600000000000000503', 'y las salas de rap');
  n = dc.length;
  ok((await T.mirarUlaya(env, e.h, '600000000000000503', 'y las salas de rap')).no === 'tope' && suena(dc.slice(n)) === 1, 'después de ' + TU.MAX_IA + ' respuestas: el equipo');
}
console.log(fallas ? `\n  🔴 tickets de ULAYA: ${fallas} mal, ${bien} bien\n` : `\n  ✅ tickets de ULAYA: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
