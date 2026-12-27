// 🎁 La prueba de las crews, tandas 2 y 3 (bot/crews.js): el cofre, el dúo, empujar y el respeto 👊. Lo puro siempre, y
// sobre el objeto de verdad —SQLite de Node— cuando hay `node:sqlite` (Node 22.5+). node bot/crews_semana_prueba.mjs
import { readFileSync } from 'node:fs';
import * as CW from './crews.js';

let mal = 0, bien = 0;
const ok = (c, t) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t); } };

// ── lo puro ──
// la semana arranca el lunes a las 11 AM ET (en noviembre, 16:00 UTC), como las divisiones y los tiers
ok(CW.semCrew(Date.parse('2026-11-30T15:59:00Z')) === '2026-11-23' && CW.semCrew(Date.parse('2026-11-30T16:00:00Z')) === '2026-11-30'
  && CW.semCrew(Date.parse('2026-12-06T23:00:00Z')) === '2026-11-30' && CW.semCrew(Date.parse('2026-12-02T05:00:00Z')) === '2026-11-30',
'la semana de las crews: de lunes 11 AM a lunes 11 AM, hora del este');
ok(CW.montoPremio('cofre', true) === CW.COFRE_TOP_PDT && CW.montoPremio('cofre', 'true') === CW.COFRE_PDT
  && CW.montoPremio('duo', true) === CW.DUO_PDT && CW.montoPremio('otro', true) === 0,
'lo que vale cada premio lo pone el objeto: el «más sumó» tiene que ser true de verdad');
ok(CW.validarCrew({ accion: 'empujar', a: 'bea' }).a === 'bea' && CW.validarCrew({ accion: 'respeto', a: 'bea b' }).error === 'a'
  && CW.validarCrew({ accion: 'cobrar' }).accion === 'cobrar' && !CW.MOD_ACCIONES.includes('empujar') && !CW.MOD_ACCIONES.includes('cobrar'),
'la forma: empujar, respeto y cobrar existen, y ninguna es de los mods');
// 🔗 los montos que muestra la página salen de bot/crews_tiers.py (`PAGA`): tienen que ser los que paga el objeto
const PY = readFileSync(new URL('./crews_tiers.py', import.meta.url), 'utf8');
const m = PY.match(/^PAGA = \{'pdt': (\d+), 'top': (\d+), 'duo': (\d+)\}/m);
ok(m && Number(m[1]) === CW.COFRE_PDT && Number(m[2]) === CW.COFRE_TOP_PDT && Number(m[3]) === CW.DUO_PDT,
  'lo que la página dice que paga el cofre y el dúo (crews_tiers.py) es lo que paga el objeto (crews.js)');

// ── sobre el objeto ──
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): las acciones no se prueban sobre el objeto');
} else {
  const db = new DatabaseSync(':memory:');
  const sql = {
    exec(q, ...ps) {
      const st = db.prepare(String(q).trim());
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(q)) { const rows = st.all(...ps); return { toArray: () => rows }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: r.changes };
    },
  };
  const bandeja = [];
  const o = {
    sql,
    state: { storage: { transactionSync: (f) => f() } },
    ajustes: () => ({}),
    leer: () => null,
    cuentaCambio: () => true,
    aBandeja: (quien, clave, tipo, titulo, cuerpo) => bandeja.push({ quien, clave, titulo, cuerpo }),
    saldo(quien, desde, inicial) {
      return inicial + db.prepare('SELECT COALESCE(SUM(monto), 0) AS n FROM tienda WHERE quien = ?').get(quien).n;
    },
  };
  db.exec('CREATE TABLE tienda (id TEXT PRIMARY KEY, ref INTEGER NOT NULL, quien TEXT NOT NULL, monto INTEGER NOT NULL, t INTEGER NOT NULL)');
  db.exec('CREATE TABLE servidor (quien TEXT, temporada TEXT, sv TEXT, de TEXT, t INTEGER, fijo INTEGER)');
  db.exec('CREATE TABLE sigue (quien TEXT, a TEXT, t INTEGER, de TEXT)');
  db.exec('CREATE TABLE persona (k TEXT PRIMARY KEY, v TEXT NOT NULL, t INTEGER NOT NULL)');
  CW.crewTablas(sql);
  const gente = ['ana', 'bea', 'cid', 'dan', 'eva', 'fer', 'gil', 'hal'];
  for (const k of [...gente, 'zig', 'nue']) {
    db.prepare('INSERT INTO persona (k, v, t) VALUES (?, ?, 0)').run('p:' + k, JSON.stringify({ n: k[0].toUpperCase() + k.slice(1) }));
  }
  const id = (k) => String(7000000000 + (k.charCodeAt(0) * 100 + k.charCodeAt(1)));
  CW.sembrar(o, { crews: [{ id: 'Follombia', gente }, { id: 'KS', nombre: 'KS', gente: ['zig'] }] });
  const yo = (k, x) => CW.crewAccion(o, Object.assign({ quien: id(k), de: k, inicial: 0, desde: 0 }, x));
  const cuenta = (k) => CW.crewMia(o, { quien: id(k), de: k });
  const FO = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Follombia');
  // ana (la Líder) y bea entran a la página: se sabe su cuenta
  cuenta('ana'); cuenta('bea');

  // 👊 la bienvenida del Líder: quien entra recibe un respeto, y al Líder no le gasta el suyo
  ok(yo('ana', { accion: 'invitar', a: 'nue' }).ok && yo('nue', { accion: 'responder', crew: 'Follombia', si: true }).ok
    && FO().semana.resp.nue === 1 && FO().semana.ult.some((x) => x[0] === 'ana' && x[1] === 'nue' && x[3] === 1),
  'quien entra a la crew recibe la bienvenida del Líder 👊');

  // 👊 el respeto: uno por semana de cada uno, a alguien de su crew
  ok(yo('ana', { accion: 'respeto', a: 'bea' }).ok && FO().semana.resp.bea === 1 && cuenta('ana').semana.resp === 'bea',
    'respeto: el Líder da el suyo aunque ya dio la bienvenida, y queda en la página de la crew');
  ok(bandeja.some((b) => b.quien === id('bea') && b.titulo === '👊 Ana te dio respeto'), 'respeto: le llega a su campana, con el nombre');
  ok(yo('ana', { accion: 'respeto', a: 'cid' }).error === 'respeto_ya' && yo('ana', { accion: 'respeto', a: 'ana' }).error === 'a_ti'
    && yo('bea', { accion: 'respeto', a: 'zig' }).error === 'no_es_tu_crew' && yo('zig', { accion: 'respeto', a: 'bea' }).error === 'no_es_tu_crew',
  'respeto: uno por semana, ni a ti ni a alguien de otra crew');
  ok(yo('bea', { accion: 'respeto', a: 'ana' }).ok && FO().semana.resp.ana === 1 && !JSON.stringify(FO().semana).match(/7000\d{6}/),
    'respeto: cada uno tiene el suyo, y lo público no lleva ningún Discord ID');

  // 👉 empujar
  const antes = bandeja.length;
  ok(yo('ana', { accion: 'empujar', a: 'cid' }).error === 'sin_cuenta' && bandeja.length === antes
    && !db.prepare("SELECT COUNT(*) AS n FROM crew_empuje WHERE a = 'cid'").get().n,
  'empujar a quien nunca entró a la página: no tiene campana, y no se gasta');
  for (const k of ['cid', 'dan', 'eva', 'fer']) cuenta(k);
  ok(yo('ana', { accion: 'empujar', a: 'cid' }).ok && bandeja.some((b) => b.quien === id('cid') && b.titulo === '👉 Ana te empujó'
    && /cofre/.test(b.cuerpo)), 'empujar: le llega a su campana (nunca un DM)');
  ok(yo('ana', { accion: 'empujar', a: 'cid' }).error === 'ya_empujado' && yo('bea', { accion: 'empujar', a: 'cid' }).error === 'empujado_hoy',
    'empujar: a la misma persona una vez por semana, y un empujón por día a cada uno');
  ok(yo('ana', { accion: 'empujar', a: 'dan' }).ok && yo('ana', { accion: 'empujar', a: 'eva' }).ok
    && yo('ana', { accion: 'empujar', a: 'fer' }).error === 'espera_dia' && cuenta('ana').semana.emp.length === CW.EMPUJAR_DIA,
  'empujar: ' + CW.EMPUJAR_DIA + ' por día de cada uno');
  ok(CW.crewAccion(o, { quien: id('ana'), de: 'mod', mod_ok: 'Follombia', accion: 'empujar', a: 'fer' }).error === 'accion',
    'como mod no se empuja ni se da respeto: son de la gente de la crew');

  // 🎁 los premios de la semana, del ciclo: una vez, sólo a quien sigue en la crew y verificado, con el monto del objeto
  db.prepare("UPDATE crew_miembros SET pend = ? WHERE k = 'dan'").run(Date.now() + 86400000);
  const P = [['Follombia', 'bea', 'cofre', true], ['Follombia', 'cid', 'cofre', false], ['Follombia', 'zig', 'cofre', false],
    ['Follombia', 'dan', 'cofre', false], ['Follombia', 'bea', 'duo', 'cid'], ['Follombia', 'cid', 'duo', 'bea'],
    ['Follombia', 'bea', 'raro', true], ['Follombia', 'bea', 'cofre', false], ['Nadie', 'ana', 'cofre', true]];
  const r1 = CW.crewTiersAvisar(o, { sem: '2026-11-23', cambios: [], premios: P });
  ok(r1.ok && r1.premios === 4, 'premios: el de otra crew, el sin verificar, un tipo raro y el repetido no entran');
  ok(CW.crewTiersAvisar(o, { sem: '2026-11-23', cambios: [], premios: P }).premios === 0
    && bandeja.filter((b) => b.quien === id('bea') && b.titulo === '🎁 Se abrió el cofre de Follombia').length === 1
    && bandeja.some((b) => b.quien === id('cid') && b.titulo === '🤝 Misión de dúo cumplida' && /Bea/.test(b.cuerpo)),
  'premios: el mismo cierre dos veces no paga dos veces, y el aviso suena una vez');
  const mb = cuenta('bea');
  ok(mb.premios.length === 2 && mb.premios.reduce((a, p) => a + p.monto, 0) === CW.COFRE_TOP_PDT + CW.DUO_PDT
    && mb.premios.find((p) => p.tipo === 'duo').con === 'cid', 'lo tuyo: el cofre (el doble, por ser quien más sumó) y el dúo, para reclamar');
  const c1 = yo('bea', { accion: 'cobrar' });
  ok(c1.ok && c1.cobrado === CW.COFRE_TOP_PDT + CW.DUO_PDT && o.saldo(id('bea'), 0, 0) === c1.cobrado && !cuenta('bea').premios.length,
    'reclamar: pasa a la billetera de quien lo pide');
  ok(yo('bea', { accion: 'cobrar' }).error === 'sin_premio' && o.saldo(id('bea'), 0, 0) === c1.cobrado,
    'reclamar dos veces no paga dos veces');
  // lo que venció ya no se reclama
  db.prepare("UPDATE crew_premios SET t = ? WHERE k = 'cid' AND tipo = 'duo'").run(Date.now() - CW.PREMIO_MS - 1000);
  ok(cuenta('cid').premios.length === 1 && yo('cid', { accion: 'cobrar' }).cobrado === CW.COFRE_PDT,
    'un premio de hace más de 4 semanas ya no se reclama');
  // y quien se va de la crew conserva lo que ganó
  CW.crewTiersAvisar(o, { sem: '2026-11-30', cambios: [], premios: [['Follombia', 'eva', 'cofre', false]] });
  yo('eva', { accion: 'salir' });
  ok(cuenta('eva').premios.length === 1 && yo('eva', { accion: 'cobrar' }).cobrado === CW.COFRE_PDT,
    'quien sale de la crew igual reclama lo que ganó jugando');

  // 🧹 olvidar a alguien lo saca de todo esto
  CW.crewOlvidar(o, 'bea');
  ok(!db.prepare("SELECT COUNT(*) AS n FROM crew_respeto WHERE de = 'bea' OR a = 'bea'").get().n
    && !db.prepare("SELECT COUNT(*) AS n FROM crew_premios WHERE k = 'bea'").get().n, 'olvidar: sin respetos ni premios de esa persona');
  // los números del Dashboard cuentan lo nuevo
  const nu = CW.crewNumeros(o);
  ok(nu.semana.respeto >= 2 && nu.semana.empujo === 3 && nu.semana.cofre >= 3 && nu.semana.duo === 2,
    'los números de las crews cuentan respetos, empujones, cofres y dúos');
}

console.log(mal ? `\n  🔴 ${mal} mal, ${bien} bien` : `  ✅ crews, tandas 2 y 3: ${bien} bien`);
if (mal) process.exit(1);
