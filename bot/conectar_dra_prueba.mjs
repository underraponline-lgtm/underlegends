// 📬✅ La prueba del paso 9 del plan del sábado (28/11/2026): conectar la página y DRA. Sin Discord, sin Cloudflare y sin
// red, sobre el objeto de verdad (SQLite de Node):
//   · el buzón en hilos privados (bot/buzon.js): lee la MISMA bandeja que la campana, junta todo en un hilo, uno por
//     persona cada 24 h, se borra a las 48 h, «No me avises más» (en el hilo y en la página), «Ya lo vi» marca visto
//     también en la página, lo visto en la página no sale, lo que salió no vuelve, sólo Miembros, el tope por ronda, el
//     horario, los drops sin abrir una vez por semana, «olvidarme» y mudar la cuenta; y el mensaje entra en Discord;
//   · los botones del hilo por el Worker (`botonWorker()`), con un Discord de mentira: nunca abre un DM;
//   · verificarse en la página: el portón de KV con los roles de bot/verificar_dc.js encima (bot/verificar_web.js).
//
//     node bot/conectar_dra_prueba.mjs
import * as BZ from './buzon.js';
import * as BV from './buzon_vista.js';
import * as PRG from './premium_regalos.js';
import * as VW from './verificar_web.js';
import * as VD from './verificar_dc.js';
import * as V from './vista.js';
V.MARCA.si = false;   // 👣 las direcciones, sin su `?de=dc-…`: la marca la mira pasos_prueba.mjs

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};
const H = 3600000, DIA = 24 * H;

// 🐉 el apodo de quien se verifica sin elegir AKA (27/12/2026)
ok(VD.apodoDragon('👤 | Leitan') === '🐉 | Leitan', 'el apodo de Koya pasa a verificado', VD.apodoDragon('👤 | Leitan'));
ok(!VD.apodoDragon('#46 | Agustín') && !VD.apodoDragon('Nyl') && !VD.apodoDragon(null) && !VD.apodoDragon('👤 | '), 'un apodo elegido no se toca');
// ── 1. verificarse en la página: una sola tabla de roles ────────────────────────────────────────────────────────────
const portonKV = { guild: VD.GUILD_DRA, rol: VD.ROL_MIEMBRO, invitado: VD.ROL_INVITADO, revisa: ['123456789012345678'],
  paises: Object.fromEntries(VD.PAISES.map((p) => [p[3], p[0]]).concat([[VD.ROL_BRASIL, 'br']])) };
ok(VW.diferencias(portonKV).length === 0, 'el portón de KV de hoy y la tabla del panel dicen lo mismo', VW.diferencias(portonKV).join(' · '));
const viejo = Object.assign({}, portonKV, { rol: '1', invitado: '2', paises: { [VD.PAISES[0][3]]: VD.PAISES[0][0] } });
const P = VW.porton(viejo);
ok(P.rol === VD.ROL_MIEMBRO && P.invitado === VD.ROL_INVITADO, 'si el portón de KV se queda viejo, el Miembro y el Invitado son los de verificar_dc.js');
ok(Object.keys(P.paises).length === 1 && P.revisa[0] === '123456789012345678', 'los países y a quién revisa un admin quedan del portón');
ok(Object.keys(VW.porton({ guild: VD.GUILD_DRA }).paises).length === VD.PAISES.length, 'un portón sin países usa los 21 del menú');
ok(VW.porton(null) === null && VW.porton({ guild: '1', rol: '9' }).rol === '9', 'sin portón no se inventa uno; otro servidor, no se toca');
ok(viejo.rol === '1', 'y no cambia el objeto de KV que le pasaron');
// 🔗 y el portón que arma el ciclo (`bot/subir_datos.py`: verificados.py, servidores.json y pais_por_rol.py) dice lo mismo
// que la tabla del panel: si alguno de los dos se mueve solo, rojo
try {
  const { execFileSync } = await import('node:child_process');
  const py = process.platform === 'win32' ? 'python' : 'python3';
  const cod = 'import sys,json,os;sys.path[:0]=["bot","sheet"];import verificados as V,pais_por_rol as PR;' +
    's=json.load(open(os.path.join("datos","servidores.json"),encoding="utf-8"));' +
    'print(json.dumps({"guild":V.GUILD_DRA,"rol":V.ROL_MIEMBRO,"paises":PR.ROLES,' +
    '"invitado":((s.get("canales") or {}).get("DRA") or {}).get("rol_invitado","")}))';
  const real = JSON.parse(execFileSync(py, ['-c', cod], { encoding: 'utf-8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) }));
  ok(VW.diferencias(real).length === 0, 'el portón del ciclo (verificados.py, servidores.json, pais_por_rol.py) = la tabla del panel',
    VW.diferencias(real).join(' · '));
} catch (e) {
  ok(false, 'no pude leer el portón del ciclo con Python', String(e).slice(0, 200));
}

// ── 2. el mensaje del hilo ──────────────────────────────────────────────────────────────────────────────────────────
const Q = '111111111111111111';
const muchos = Array.from({ length: 9 }, (_, i) => ({ clave: 'k' + i, tipo: i % 2 ? 'personal' : 'drops', titulo: '🃏 Aviso ' + i,
  cuerpo: 'x'.repeat(240), url: i % 2 ? '/freestyle-rap/tarjetas' : '', t: i }));
const m = BZ.mensajeHilo(Q, muchos);
// (el botón de cada aviso va debajo de ESE aviso, adentro del recuadro: Dlx, 28/11/2026. Ver bot/buzon_vista.js)
const md = V.medir(m, { filasAdentro: true });
ok(!md.problemas.length, 'el mensaje entra en Discord (V2, botones, letras)', md.problemas.join(' · '));
ok(JSON.stringify(m.allowed_mentions) === JSON.stringify({ users: [Q] }), 'sólo le suena a esa persona');
ok(V.textoV2(m).includes('<@' + Q + '>') && V.textoV2(m).includes((muchos.length - BZ.ITEMS_MAX) + ' avisos más'), 'la menciona, y lo que no entra queda «en la campana»');
const links = V.piezas(m, 2).filter((b) => b.style === 5);
ok(links.every((b) => /^https:\/\//.test(b.url)) && V.piezas(m.components.find((c) => c.type === 17), [2, 3]).length === 3 && new Set(V.piezas(m, 2).map((b) => b.custom_id).filter(Boolean)).size === V.piezas(m, 2).filter((b) => b.custom_id).length,
  'cada aviso con su botón (debajo, o al costado si no tiene imagen), el repetido una sola vez; los links, absolutos');
ok(V.piezas(m, 2).some((b) => b.custom_id === 'bzn:visto') && V.piezas(m, 2).some((b) => b.custom_id === 'bzn:no'), '«Ya lo vi» y «No me avises más»');
ok(!/[0-9]{15}/.test(BZ.nombreHilo()), 'el nombre del hilo no lleva ningún ID');

// ── 3. el objeto de verdad ──────────────────────────────────────────────────────────────────────────────────────────
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
} else {
  const relojReal = Date.now;
  let AHORA = Date.UTC(2026, 10, 28, 18, 0);    // 1 PM ET
  Date.now = () => AHORA;
  const A = await import('./avisos.js');
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    },
  };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() },
    { KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const al = async (ruta, d) => (await o.fetch(new Request('https://avisos/' + ruta, { method: 'POST', body: JSON.stringify(d) }))).json();
  const ID = (x) => '22222222222222222' + x;
  const NO_MIEMBRO = '333333333333333333';
  o.guardar('pase_v', 'p1');
  o.guardar('pase', { miembros: [ID(1), ID(2), ID(3), ID(4), ID(5)] });
  o._pase = null;
  // encendido sólo en la prueba: `ronda()` toma `encendido` por parámetro; por la ruta, con la constante (apagada)
  const R = (op = {}) => BZ.ronda(o, AHORA, Object.assign({ encendido: true, solo: [], prueba: false }, op));
  // a la próxima 1 PM del este (las rondas abren de 12 a 22 ET)
  const aLaTarde = () => { AHORA += H; while (BZ.horaET(AHORA) !== 13) AHORA += H; };
  const marcar = (r) => BZ.hecho(o, { abiertos: r.abrir.map((x, i) => ({ rid: x.rid, hilo: '70000000000000000' + i + String(AHORA).slice(-3) })) }, AHORA);

  ok(BZ.ENCENDIDO === true, 'para todos, el buzón PRENDIDO (Dlx, 28/11: «publica los hilos para todos»)');
  ok(BZ.estado(BZ.PRUEBA.hasta + 1000).encendido && !BZ.estado(BZ.PRUEBA.hasta + 1000).solo.length && !BZ.estado(BZ.PRUEBA.hasta + 1000).prueba,
    'prendido: para todos, sin la lista de la prueba, también después de las 11:59 PM del 28/11');
  // 🧪 lo de abajo repasa cómo anda APAGADO (la prueba de Dlx del 28/11), que es lo que vuelve si alguna vez se apaga
  BZ._prender(false);
  {
    // 🙋 «Pedir ayuda»: el aviso a chat-staff suena SÓLO el rol Organizador; «Lo atiendo yo» es sólo del staff
    const env = { DISCORD_TOKEN: 'x' };
    const vistos = [];
    await BZ.avisarAyuda(env, '123456789012', '765432109876', async (u, op) => { vistos.push([u, JSON.parse(op.body)]); return { ok: true }; });
    const am = vistos[0] && vistos[0][1].allowed_mentions;
    ok(vistos.length === 1 && vistos[0][0].endsWith('/channels/' + BZ.CANAL_AYUDA + '/messages') && am.roles.join() === BZ.ROL_ORGANIZADOR
      && !am.users.length && JSON.stringify(vistos[0][1]).includes('bzn:atiendo:765432109876:123456789012'),
    '🙋 pedir ayuda: el aviso va a chat-staff, suena sólo el rol Organizador y trae «Lo atiendo yo» con el hilo');
    const no = await BZ.atiendo({ data: { custom_id: 'bzn:atiendo:765432109876:123456789012' }, member: { roles: ['1'] } }, env, null, '9').json();
    ok(no.type === 4 && no.data.flags === 64 && no.data.content === BZ.TXT.atiendo_no, '«Lo atiendo yo» de alguien que no es del staff: no entra al hilo');
    const pasos = [];
    let espera = null;
    const si = await BZ.atiendo({ application_id: 'a', token: 't', data: { custom_id: 'bzn:atiendo:765432109876:123456789012' },
      member: { roles: [BZ.ROL_ORGANIZADOR], user: { username: 'org' } }, message: { id: '5', channel_id: BZ.CANAL_AYUDA,
        components: [{ type: 1, components: [{ type: 2, custom_id: 'bzn:atiendo:765432109876:123456789012', label: 'Lo atiendo yo' }] }] } },
    env, { waitUntil: (p) => { espera = p; } }, '999999999999', async (u, op) => { pasos.push([u, op && op.method, op && op.body]); return { ok: true }; }).json();
    await espera;
    const urls = pasos.map((x) => x[1] + ' ' + x[0]);
    ok(si.type === 5 && urls[0] === 'PUT https://discord.com/api/v10/channels/765432109876/thread-members/999999999999'
      && urls.some((u) => u.startsWith('PATCH ') && u.endsWith('/messages/5')) && pasos.some((x) => Array.isArray(x) && String(x[2]).includes('Lo atiende org')),
    '«Lo atiendo yo» de un organizador: entra al hilo, le avisa a la persona y el botón queda gastado con su nombre');
  }
  ok(BZ.DLX === A.DUENO && BZ.PRUEBA.solo.join() === A.DUENO, 'la prueba de hoy es sólo con Dlx (el mismo `DUENO` de avisos.js)');
  const fin = BZ.PRUEBA.hasta;
  ok(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(fin))
    === '11/28/26, 11:59:59 PM', 'y termina sola a las 11:59 PM ET del 28/11');
  ok(BZ.estado(fin - 1000).encendido && BZ.estado(fin - 1000).prueba && !BZ.estado(fin + 1000).encendido && !BZ.estado(fin + 1000).solo.length,
    'antes, prendido sólo para Dlx; un segundo después, apagado sin desplegar nada');
  let r = BZ.ronda(o, fin + 1000);
  ok(r.encendido === false && !r.abrir.length, 'terminada la prueba, la ronda no hace nada');

  // avisos de la campana: dos para ID1 (van juntos), uno de un tipo que no va, uno de un no Miembro, uno ya visto
  o.aBandeja(ID(1), 'yo:1', 'personal', '🃏 Desbloqueaste tu tarjeta Servidor', 'Pídela con /card.', '/freestyle-rap/tarjetas', '', AHORA - H);
  o.aBandeja(ID(1), 'libre:9', 'libre', '⚔️ Te retaron a una batalla libre', '', '/freestyle-rap/', '', AHORA - 2 * H);
  o.aBandeja(ID(1), 'ap:3', 'aplauso', '👏 3 te felicitaron', '', '/freestyle-rap/publicaciones', '', AHORA - H);
  o.aBandeja(NO_MIEMBRO, 'yo:2', 'personal', '🃏 Desbloqueaste tu tarjeta', '', '', '', AHORA - H);
  o.aBandeja(ID(2), 'yo:3', 'personal', '📈 Subiste a rango A', '', '', '', AHORA - H);
  sql.exec('UPDATE bandeja SET visto = 1 WHERE quien = ?', ID(2));
  o.aBandeja(ID(3), 'yo:viejo', 'personal', '📈 Viejo', '', '', '', AHORA - 3 * DIA);

  r = R({ simular: true });
  ok(r.abrir.length === 1 && r.abrir[0].quien === ID(1), 'simular: sólo ID1 (el otro no es Miembro, el de ID2 ya lo vio en la página, el de ID3 tiene más de 48 h)',
    JSON.stringify(r.abrir.map((x) => x.quien)));
  ok(!sql.exec('SELECT 1 FROM buzon_hilo').toArray().length, 'y simular no anota nada');
  r = R();
  ok(r.abrir.length === 1 && r.abrir[0].n === 2, 'los dos avisos de ID1 van JUNTOS en un hilo (el aplauso no va)', JSON.stringify(r.abrir));
  ok(V.textoV2(r.abrir[0].msg).includes('Te retaron') && V.textoV2(r.abrir[0].msg).includes('Desbloqueaste'), 'el mensaje los trae a los dos');
  ok(R().espera === true, 'otra ronda en la misma hora: espera');
  marcar(r);
  const hilo1 = sql.exec('SELECT hilo FROM buzon_hilo WHERE quien = ?', ID(1)).toArray()[0].hilo;
  ok(/^\d{15,}$/.test(hilo1), 'el ciclo confirma el hilo');

  // un aviso nuevo para ID1 dentro de las 24 h: espera; a las 24 h, otro hilo SÓLO con lo nuevo
  AHORA += 2 * H;
  o.aBandeja(ID(1), 'yo:4', 'personal', '📈 Subiste a rango B', '', '', '', AHORA);
  // la campana vuelve a marcar como NUEVO un aviso que ya salió (la misma clave, un paso nuevo): sale otra vez
  o.aBandeja(ID(1), 'libre:9', 'libre', '⚔️ Falta que digas quién ganó', '', '/freestyle-rap/', '', AHORA);
  const sinCambio = sql.exec("SELECT t FROM bandeja WHERE quien = ? AND clave = 'yo:1'", ID(1)).toArray()[0].t;
  r = R();
  ok(!r.abrir.length, 'dentro de las 24 h, no se abre otro hilo para la misma persona');
  AHORA += 22 * H + 60000;
  r = R();
  const t2 = r.abrir[0] && V.textoV2(r.abrir[0].msg);
  ok(r.abrir.length === 1 && r.abrir[0].n === 2 && t2.includes('rango B') && t2.includes('Falta que digas') && !t2.includes('Desbloqueaste'),
    'a las 24 h, un hilo nuevo con lo que esperaba (lo nuevo y lo que la campana volvió a marcar nuevo), sin repetir lo que no cambió',
    JSON.stringify(r.abrir.map((x) => x.n)) + ' ' + sinCambio);
  marcar(r);

  // «Ya lo vi» en el hilo: visto también en la página
  r = await al('buzon', { fase: 'boton', accion: 'visto', quien: ID(1), hilo: hilo1 });
  const vistas = sql.exec("SELECT clave, visto FROM bandeja WHERE quien = ? AND clave IN ('yo:1','libre:9')", ID(1)).toArray();
  ok(r.ok && r.n === 2 && vistas.every((x) => x.visto === 1), '«Ya lo vi» en el hilo los marca vistos en la campana de la página');
  ok((await al('buzon', { fase: 'boton', accion: 'visto', quien: ID(2), hilo: hilo1 })).error === 'ajeno', 'el hilo de otro: no');
  ok((await al('buzon', { fase: 'boton', accion: 'visto', quien: ID(1), hilo: '999999999999999999' })).error === 'vencido', 'un hilo que no está: vencido');

  // a las 48 h, se borra
  AHORA += 25 * H;
  r = R();
  ok(r.borrar.length === 1 && r.borrar[0].hilo === hilo1, 'a las 48 h, el primer hilo va para borrar (el segundo todavía no)');
  BZ.hecho(o, { borrados: r.borrar.map((x) => x.rid) }, AHORA);
  ok(!R({ forzar: true }).borrar.length, 'y una vez borrado no se pide otra vez');

  // «No me avises más»: en el hilo y desde la página
  o.aBandeja(ID(4), 'yo:5', 'personal', '🏅 Ya tienes rango: C', '', '', '', AHORA);
  r = await al('buzon', { fase: 'boton', accion: 'no', quien: ID(1), hilo: hilo1 });
  ok(r.ok && r.buzon.si === false, '«No me avises más» en el hilo: apagado');
  o.aBandeja(ID(1), 'yo:6', 'personal', '📉 Ahora eres rango C', '', '', '', AHORA);
  AHORA += H;
  r = R();
  ok(!r.abrir.some((x) => x.quien === ID(1)) && r.abrir.some((x) => x.quien === ID(4)), 'quien lo apagó no recibe hilos; los demás sí');
  marcar(r);
  let p = await al('bandeja', { quien: ID(1), buzon: true });
  ok(p.ok && p.buzon.si === true && p.buzon.encendido === false, 'desde la página se vuelve a prender (y la página sabe que para él todavía no arrancó)');
  ok(BZ.pagina(o, A.DUENO, null, BZ.PRUEBA.hasta - 1000).buzon.encendido === true, 'durante la prueba, para Dlx la página dice que ya anda');
  p = await al('bandeja', { quien: ID(5), buzon: false });
  ok(p.buzon.si === false && (await al('bandeja', { quien: ID(5), buzon: null })).buzon.si === false, 'y se apaga desde la página');
  const band = await al('bandeja', { quien: ID(1) });
  ok(band.ok && Array.isArray(band.items) && !('buzon' in band), 'la bandeja de siempre no cambia');

  // el fallido se suelta y vuelve
  AHORA += DIA + H;
  o.aBandeja(ID(3), 'yo:7', 'personal', '🃏 Desbloqueaste tu tarjeta Temporada', '', '', '', AHORA);
  r = R();
  const de3 = r.abrir.find((x) => x.quien === ID(3));
  ok(de3, 'ID3 tiene un aviso: va');
  BZ.hecho(o, { fallidos: [de3.rid] }, AHORA);
  AHORA += H;
  r = R();
  ok(r.abrir.some((x) => x.quien === ID(3)), 'si Discord no lo dejó salir, vuelve en la ronda siguiente (no cuenta como su hilo del día)');
  marcar(r);

  // el tope por ronda y el horario
  const muchosIds = Array.from({ length: BZ.TOPE_SV + 5 }, (_, i) => '4444444444444' + String(10000 + i));
  o.guardar('pase', { miembros: muchosIds });
  o.guardar('pase_v', 'p2');
  o._pase = null;
  aLaTarde();
  for (const q of muchosIds) o.aBandeja(q, 'yo:x', 'personal', '🃏 Tarjeta', '', '', '', AHORA - H);
  r = R();
  ok(r.abrir.length === BZ.TOPE_SV, 'a lo sumo ' + BZ.TOPE_SV + ' hilos nuevos por ronda en un servidor (sólo DRA: sin la lista del ciclo)');
  marcar(r);
  AHORA += H;
  ok(R().abrir.length === 5, 'y los demás, en la ronda siguiente');
  let noche = AHORA + 2 * H;
  while (BZ.horaET(noche) !== 1) noche += H;   // 1 AM ET
  ok(BZ.ronda(o, noche, { encendido: true, solo: [] }).fuera_de_hora === true, 'de noche no se abren hilos');

  // 🌎 en el servidor más activo de cada uno (Dlx, 07/12/2026), y la prueba del Premium en el hilo
  {
    const A = '5555555555555550001', B = '5555555555555550002', C = '5555555555555550003';
    o.guardar('pase', { miembros: muchosIds.concat([B]) });
    o.guardar('pase_v', 'p3');
    o._pase = null;
    aLaTarde();
    for (const q of [A, B, C]) o.aBandeja(q, 'yo:sv', 'personal', '🃏 Tarjeta', '', '', '', AHORA - H);
    const casa = { [A]: ['FFA', 'DRA'], [B]: ['TWR'], [C]: ['FFA'] };
    const svs = ['DRA', 'FFA'];
    ok(BZ.lugares(o, A, svs, o.paseDatos().miembros, AHORA, casa).join() === 'FFA,DRA' && BZ.lugares(o, B, svs, o.paseDatos().miembros, AHORA, casa).join() === 'DRA',
      '🌎 su servidor más activo, sólo entre los que se puede; después DRA. B tiene TWR, que no está: DRA por ser miembro');
    const sinLista = R({ simular: true });
    ok(!sinLista.abrir.some((x) => x.quien === A || x.quien === C) && sinLista.abrir.some((x) => x.quien === B),
      '🌎 sin la lista del ciclo, como antes: sólo DRA y sus miembros');
    r = R({ svs, casa });
    const de = (q) => r.abrir.find((x) => x.quien === q);
    ok(de(A) && de(A).sv === 'FFA' && de(B) && de(B).sv === 'DRA' && de(C) && de(C).sv === 'FFA',
      '🌎 cada uno en su servidor: A y C en FFA (no son de DRA), B en DRA (TWR no está en la lista)', JSON.stringify(r.abrir.map((x) => [x.quien, x.sv])));
    ok(!V.piezas(de(A).msg, 2).some((b) => b.custom_id === 'bzn:ayuda') && V.piezas(de(B).msg, 2).some((b) => b.custom_id === 'bzn:ayuda'),
      '🌎 «Pedir ayuda» sólo en DRA (el staff que atiende es el de DRA)');
    ok(sql.exec('SELECT sv FROM buzon_hilo WHERE rid = ?', de(A).rid).toArray()[0].sv === 'FFA', '🌎 la reserva guarda en qué servidor va');
    // C no está en FFA (Discord: 10007): se anota, y la próxima no se prueba ahí; sin otro lugar, espera
    BZ.hecho(o, { abiertos: [{ rid: de(A).rid, hilo: '990000000000000001' }, { rid: de(B).rid, hilo: '990000000000000002' }],
      fallidos: [de(C).rid], lejos: [{ rid: de(C).rid }] }, AHORA);
    ok(sql.exec('SELECT sv FROM buzon_lejos WHERE quien = ?', C).toArray().map((x) => x.sv).join() === 'FFA',
      '🌎 «no está en ese servidor» queda anotado');
    AHORA += H;
    ok(!R({ svs, casa }).abrir.some((x) => x.quien === C), '🌎 y no vuelve a ocupar un lugar en la cola cada hora');
    ok(BZ.lugares(o, C, svs, o.paseDatos().miembros, AHORA + BZ.LEJOS_MS + 1000, casa).join() === 'FFA', '🌎 a los 14 días se vuelve a probar');
    // el tope de cada servidor no frena a los demás
    const muchos2 = Array.from({ length: BZ.TOPE_SV + 3 }, (_, i) => '6666666666666' + String(10000 + i));
    aLaTarde();
    const casa2 = {};
    for (const q of muchos2) { o.aBandeja(q, 'yo:x2', 'personal', '🃏 Tarjeta', '', '', '', AHORA - H); casa2[q] = ['FFA']; }
    o.aBandeja(B, 'yo:b2', 'personal', '🃏 Otra', '', '', '', AHORA - H);
    AHORA += 25 * H;
    while (BZ.horaET(AHORA) !== 13) AHORA += H;
    for (const q of muchos2) o.aBandeja(q, 'yo:x3', 'personal', '🃏 Tarjeta', '', '', '', AHORA - H);
    o.aBandeja(B, 'yo:b3', 'personal', '🃏 Otra', '', '', '', AHORA - H);
    const r2 = R({ svs, casa: Object.assign({}, casa, casa2), simular: true });
    ok(r2.abrir.filter((x) => x.sv === 'FFA').length === BZ.TOPE_SV && r2.abrir.some((x) => x.quien === B && x.sv === 'DRA'),
      '🌎 ' + BZ.TOPE_SV + ' por servidor y por ronda: FFA lleno no frena a DRA', JSON.stringify(r2.abrir.map((x) => x.sv)));
  }
  {
    // 👀 el hilo de cada organizador para «¿Lo leí bien?» (bot/lo_lei_bien.py, 07/12/2026)
    const Z = '5555555555555550009';
    ok(BZ.suHilo(o, { quien: Z }, AHORA).hilo === '', '👀 sin hilo abierto: ninguno');
    ok(BZ.registrar(o, { quien: Z, hilo: '990000000000000077', sv: 'FFA' }, AHORA).ok
      && BZ.suHilo(o, { quien: Z }, AHORA + H).hilo === '990000000000000077', '👀 el que abrió «¿Lo leí bien?» queda como su hilo del buzón');
    ok(BZ.suHilo(o, { quien: Z }, AHORA + BZ.VIDA_MS - BZ.SU_HILO_MIN_MS + 1000).hilo === '', '👀 con menos de 6 h de vida, no se usa');
    o.aBandeja(Z, 'yo:z', 'personal', '🃏 Tarjeta', '', '', '', AHORA);
    ok(!BZ.ronda(o, AHORA + 2 * H, { encendido: true, solo: [], forzar: true, simular: true, svs: ['DRA', 'FFA'], casa: { [Z]: ['FFA'] } })
      .abrir.some((x) => x.quien === Z), '👀 y cuenta como su hilo del día: el buzón no le abre otro dentro de las 24 h');
    ok(BZ.objeto(o, { fase: 'de', quien: Z }, AHORA + H).hilo === '990000000000000077' && BZ.objeto(o, { fase: 'registrar', quien: 'x' }).error,
      '👀 por la ruta del ciclo, y con datos que no son IDs, nada');
  }
  {
    // 🎁 la prueba del Premium en el hilo: el botón para quien puede, el camino para quien no está verificado
    const items = [{ clave: 'k', tipo: 'personal', titulo: '🃏 Aviso', cuerpo: '', url: '', t: 1 }];
    const si = BZ.mensajeHilo(Q, items, { premium: 'reclamar' }), ve = BZ.mensajeHilo(Q, items, { premium: 'verificar', sv: 'FFA' });
    ok(V.piezas(si, 2).some((b) => b.custom_id === 'bzn:prem') && V.textoV2(si).includes('14 días de Pase Premium'),
      '🎁 quien puede reclamarla: «Reclamar 14 días» en el hilo');
    ok(V.piezas(ve, 2).some((b) => b.style === 5 && b.url === BV.URL_VERIFICAR) && /DRA/.test(V.textoV2(ve)) && !V.piezas(ve, 2).some((b) => b.custom_id === 'bzn:prem'),
      '🎁 quien no está verificado: «Verificarme» y que entre a DRA');
    ok(!V.piezas(BZ.mensajeHilo(Q, items, {}), 2).some((b) => b.custom_id === 'bzn:prem'), '🎁 y nada a quien ya la usó o tiene el Premium');
    ok(!V.medir(si, { filasAdentro: true }).problemas.length && !V.medir(ve, { filasAdentro: true }).problemas.length, '🎁 y los dos entran en Discord');
    ok(BV.PRUEBA_DIAS === PRG.PRUEBA_DIAS, '🎁 los días del hilo son los de la prueba (bot/premium_regalos.js)');
    ok(BZ.premiumDe(o, '999999999999999999', AHORA) === '', '🎁 sin temporada del Pase, no se ofrece nada');
    ok(BZ.boton(o, { quien: '999999999999999999', hilo: '990000000000000009', accion: 'prem' }).error === 'vencido',
      '🎁 el botón sólo vale en tu hilo');
  }

  // sólo las cuentas de prueba
  AHORA += DIA - 3 * H;
  aLaTarde();
  for (const q of muchosIds) o.aBandeja(q, 'yo:y', 'personal', '🃏 Otra', '', '', '', AHORA - H);
  r = R({ solo: [muchosIds[0]] });
  ok(r.abrir.length === 1 && r.abrir[0].quien === muchosIds[0], 'con `SOLO`, sólo esas cuentas (la prueba antes de abrirlo)');

  // sin la lista de miembros, nadie
  o.guardar('pase', { miembros: [] });
  o.guardar('pase_v', 'p3');
  o._pase = null;
  AHORA += 2 * H;
  ok(R().sin_miembros === true, 'sin la lista de miembros del Pase, no se le escribe a nadie');

  // 🐉 los drops sin abrir: una vez por semana, a la bandeja (y de ahí a los dos lados)
  o.guardar('pase', { miembros: [ID(6)] });
  o.guardar('pase_v', 'p4');
  o._pase = null;
  const ID6 = ID(6);
  sql.exec('INSERT INTO drops (quien, origen, t) VALUES (?, ?, ?)', ID6, 'ev:1', AHORA - 2 * DIA);
  sql.exec('INSERT INTO drops (quien, origen, t) VALUES (?, ?, ?)', ID6, 'ev:2', AHORA - 2 * DIA);
  aLaTarde();
  r = R();
  const dr = sql.exec("SELECT titulo, tipo FROM bandeja WHERE quien = ? AND clave LIKE 'bz-drops:%'", ID6).toArray();
  ok(dr.length === 1 && dr[0].titulo.includes('2 Dragón Drops') && dr[0].tipo === 'drops', 'los drops sin abrir entran a la campana (una vez)');
  ok(r.abrir.length === 1 && V.piezas(r.abrir[0].msg, 2).some((b) => b.custom_id === 'dd:mis'), 'y salen en el hilo con «Abrir mis drops» (el de /drops, ahí mismo)');
  marcar(r);
  AHORA += 2 * H;
  BZ.recordarDrops(o, AHORA, new Set([ID6]), []);
  ok(sql.exec("SELECT COUNT(*) AS n FROM bandeja WHERE quien = ? AND clave LIKE 'bz-drops:%'", ID6).toArray()[0].n === 1, 'en la misma semana, no se repite');

  // «olvidarme» y mudar la cuenta
  const N1 = '555555555555555551', N2 = '555555555555555552';
  BZ.pagina(o, ID(4), false, AHORA);
  BZ.mudar(o, ID(4), N1);
  ok(sql.exec('SELECT COUNT(*) AS n FROM buzon_no WHERE quien = ?', N1).toArray()[0].n === 1 &&
     sql.exec('SELECT COUNT(*) AS n FROM buzon_hilo WHERE quien = ?', ID(4)).toArray()[0].n === 0 &&
     sql.exec('SELECT COUNT(*) AS n FROM buzon_enviado WHERE quien = ?', ID(4)).toArray()[0].n === 0, 'mudar la cuenta: lo de la vieja pasa a la nueva');
  await al('mudar-cuenta', { viejo: N1, nuevo: N2 });
  ok(sql.exec('SELECT COUNT(*) AS n FROM buzon_no WHERE quien = ?', N2).toArray()[0].n === 1, 'y por `mudarCuenta()` del objeto, también');
  const vivosAntes = sql.exec("SELECT COUNT(*) AS n FROM buzon_hilo WHERE quien = ? AND borrado = 0 AND hilo != ''", N2).toArray()[0].n;
  BZ.olvidar(o, N2);
  ok(['buzon_no', 'buzon_enviado'].every((t) => !sql.exec(`SELECT 1 FROM ${t} WHERE quien = ?`, N2).toArray().length) &&
     !sql.exec('SELECT 1 FROM buzon_hilo WHERE quien = ?', N2).toArray().length, '«olvidarme»: no queda nada con su ID');
  ok(vivosAntes === 0 || R({ forzar: true }).borrar.length >= vivosAntes, 'y sus hilos vivos se borran de Discord en la ronda siguiente');
  // 🧪 la simulación de hoy: un aviso de cada clase, sólo a Dlx, y que se pueda limpiar
  const D = A.DUENO;
  const tPrueba = BZ.PRUEBA.hasta - 5 * H;   // 6:59 PM ET del 28/11
  AHORA = tPrueba;                           // el reloj del objeto, en la tarde de la prueba
  o.guardar('pase', { miembros: [D] });
  o.guardar('pase_v', 'p5');
  o._pase = null;
  ok(BZ.simular(o, { quien: ID(1) }, tPrueba).error === 'solo_prueba', 'simular a otra cuenta que no es la de la prueba: no');
  ok(BZ.simular(o, {}, BZ.PRUEBA.hasta + 1000).error === 'apagado', 'terminada la prueba, simular no deja avisos sueltos en la campana');
  const sim = await al('buzon', { fase: 'simular' });
  ok(sim.ok && sim.n === BZ.SIMULACION.length && sim.quien === D, 'por la ruta: los ' + BZ.SIMULACION.length + ' avisos simulados, en la campana de Dlx');
  const clases = new Set(BZ.SIMULACION.map((x) => x[1]));
  ok(Object.keys(BZ.TIPOS).every((t) => clases.has(t)), 'hay uno de CADA clase que el buzón lleva a Discord', Object.keys(BZ.TIPOS).filter((t) => !clases.has(t)).join());
  const campana = await al('bandeja', { quien: D });
  ok(campana.items.filter((x) => x.clave.startsWith('sim:')).length === BZ.SIMULACION.length && campana.nuevas >= BZ.SIMULACION.length,
    'y se ven en la campana de la página como nuevos, igual que los de verdad');
  const rs = BZ.ronda(o, tPrueba, { forzar: true });
  ok(rs.prueba && rs.abrir.length === 1 && rs.abrir[0].quien === D && rs.abrir[0].rid.startsWith('sim:'),
    'la ronda de la prueba (sin horario): UN hilo para Dlx, marcado como simulado');
  ok(rs.abrir[0].n === BZ.SIMULACION.length && V.textoV2(rs.abrir[0].msg).includes((BZ.SIMULACION.length - BZ.ITEMS_MAX) + ' avisos más'),
    'todos juntos: el hilo muestra ' + BZ.ITEMS_MAX + ' y el resto queda en la campana (la regla de juntar)');
  for (const m2 of [rs.abrir[0].msg]) ok(!V.medir(m2, { filasAdentro: true }).problemas.length, 'y el mensaje entra en Discord', V.medir(m2, { filasAdentro: true }).problemas.join());
  BZ.hecho(o, { abiertos: [{ rid: rs.abrir[0].rid, hilo: '880000000000000001' }] }, tPrueba);
  // otra tanda antes de las 24 h: espera, y lo dice
  BZ.simular(o, { tanda: 2 }, tPrueba + H);
  const r24 = BZ.ronda(o, tPrueba + H, { forzar: true });
  ok(!r24.abrir.length && r24.en24.length === 1 && r24.en24[0].libre === tPrueba + BZ.PERSONA_MS, 'una tanda más en menos de 24 h: espera, y dice desde cuándo');
  ok((await al('buzon', { fase: 'boton', accion: 'visto', quien: D, hilo: '880000000000000001' })).n === BZ.SIMULACION.length,
    '«Ya lo vi» en el hilo simulado: los marca vistos en la página');
  ok((await al('buzon', { fase: 'boton', accion: 'no', quien: D, hilo: '880000000000000001' })).buzon.si === false, '«No me avises más» también se prueba');
  const li = await al('buzon', { fase: 'limpiar' });
  ok(li.ok && li.borrar.length === 1 && li.borrar[0].hilo === '880000000000000001', '--limpiar-simulacion: devuelve el hilo para borrarlo de Discord');
  ok(!sql.exec("SELECT 1 FROM bandeja WHERE clave LIKE 'sim:%'").toArray().length &&
     !sql.exec("SELECT 1 FROM buzon_hilo WHERE rid LIKE 'sim:%'").toArray().length &&
     !sql.exec('SELECT 1 FROM buzon_no WHERE quien = ?', D).toArray().length, 'y no queda nada simulado (ni el «No me avises más» de la prueba)');
  const rt = BZ.simular(o, { tanda: 2 }, tPrueba + 2 * H);
  const r3 = BZ.ronda(o, tPrueba + 2 * H, { forzar: true });
  ok(rt.n === BZ.SIM_TANDA && r3.abrir.length === 1 && r3.abrir[0].n === BZ.SIM_TANDA && !V.textoV2(r3.abrir[0].msg).includes('avisos más'),
    'limpio, otra tanda de ' + BZ.SIM_TANDA + ' sale ya, entera en el hilo');
  BZ.limpiarSimulacion(o, {}, tPrueba + 2 * H);
  Date.now = relojReal;

  // ── 4. los botones por el Worker, con un Discord de mentira ────────────────────────────────────────────────────────
  const pedidos = [];
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (u, op) => { pedidos.push([String(u), op && op.method]); return new Response('{}', { status: 200 }); };
  const env = { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: (u, op) => o.fetch(new Request(u, op)) }) } };
  const espera = [];
  const ctx = { waitUntil: (p) => espera.push(p) };
  const i = { application_id: 'app', token: 'tok', channel_id: hilo1, member: { user: { id: ID(1) } }, data: { custom_id: 'bzn:si' } };
  const resp = BZ.botonWorker(i, env, ctx);
  await Promise.all(espera);
  ok((await resp.json()).type === 6, 'el botón contesta «ya va» enseguida (Discord corta a los 3 s)');
  ok(pedidos.length === 1 && pedidos[0][0].endsWith('/webhooks/app/tok') && pedidos[0][1] === 'POST', 'y la respuesta sale aparte, sólo para quien tocó');
  ok(!pedidos.some(([u]) => u.includes('users/@me')), 'nunca abre un DM');
  globalThis.fetch = fetchReal;
}

// ── 5. el buzón rehecho (28/11/2026): la franja, la imagen de cada aviso y los botones que dan algo (bot/buzon_prueba.mjs)
await (await import('./buzon_prueba.mjs')).probar(ok);

console.log(`\n  conectar_dra_prueba: ${bien} bien${fallas ? `, 🔴 ${fallas} mal` : ''}\n`);
process.exit(fallas ? 1 : 0);
