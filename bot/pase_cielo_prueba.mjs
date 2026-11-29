// ☁️ La prueba del CIELO del Pase (29/11/2026; Dlx, 20/11: «un drop por nivel y un cofre cada 10»), sobre el objeto de
// verdad (SQLite de Node): la cuenta (`paseCielo()`), lo que da cada nivel (`cieloPremios()`), lo que manda el ciclo
// (`paseCiclo()` valida `cielo`), lo que ve la página (`paseDe()`) y cobrar (`paseCieloCobrar()`): una vez por nivel,
// aunque se toque dos veces. Y que la cuenta sea la misma que la de bot/pase.py. node bot/pase_cielo_prueba.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as A from './avisos.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};

// ── las cuentas puras ──
const U = Array.from({ length: 50 }, (_, i) => 1000 * (i + 1));
const C = { temp: 't1', niveles: 50, umbrales: U, cielo: [1000, 10, 1, 200] };
ok(A.paseCielo(C, 49999).n === 0 && A.paseCielo(C, 50000).n === 0 && A.paseCielo(C, 50999).lleva === 999
  && A.paseCielo(C, 53250).n === 3 && A.paseCielo(C, 53250).lleva === 250 && A.paseCielo(C, 53250).de === 1000,
'el CIELO arranca al completar el 50: cada 1.000 XP, un nivel', JSON.stringify(A.paseCielo(C, 53250)));
ok(A.paseCielo(C, 1e9).n === 200 && A.paseCielo(C, 1e9).lleva === 0 && A.paseCielo({ umbrales: U }, 60000).n === 0,
  'con tope de 200, y sin CIELO configurado no hay');
ok(JSON.stringify(A.cieloPremios(C, 1)) === '[["pase:t1:cielo1",0]]'
  && JSON.stringify(A.cieloPremios(C, 10)) === '[["pase:t1:cielo10",0],["cofre5:1:pase:t1:cielo10",0]]'
  && A.cieloPremios(C, 0).length === 0 && A.cieloPremios(C, 201).length === 0 && A.cieloPremios(C, 1.5).length === 0,
'un drop por nivel y, cada diez, el cofre (el Flight case): cada uno con su llave');
ok(A.tipoDrop('cofre5:1:pase:t1:cielo10') === 'cofre' && A.cofreDe('cofre5:1:pase:t1:cielo10') === 1 && A.tipoDrop('pase:t1:cielo3') === 'drop',
  'la ventana de los drops lee el del CIELO como drop y el de cada diez como cofre');

// ── la misma cuenta que bot/pase.py ──
try {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const py = execFileSync(process.platform === 'win32' ? 'python' : 'python3', ['-c',
    'import json, sys; sys.path.insert(0, "' + aqui.replace(/\\/g, '/') + '"); import pase as P; c = P.config("t1"); '
    + 'u = c["umbrales"]; print(json.dumps({"c": c, "z": [list(P.cielo(u[-1] + k)) for k in (0, 999, 1000, 23456, 10 ** 9)], '
    + '"p": [P.premios_cielo(j) for j in range(0, 32)]}))'], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
  const R = JSON.parse(py);
  const cp = R.c, u = cp.umbrales;
  const js = [0, 999, 1000, 23456, 1e9].map((k) => { const z = A.paseCielo(cp, u[u.length - 1] + k); return [z.n, z.lleva, z.de]; });
  ok(JSON.stringify(js) === JSON.stringify(R.z), 'paseCielo() cuenta igual que cielo() de bot/pase.py', JSON.stringify([js, R.z]));
  const pj = Array.from({ length: 32 }, (_, j) => A.cieloPremios(cp, j).map(([o]) => (o.startsWith('cofre5:') ? ['cofre', +o.split(':')[1]] : ['drop'])));
  ok(JSON.stringify(pj) === JSON.stringify(R.p), 'cieloPremios() da lo mismo que premios_cielo() de bot/pase.py');
  ok(cp.drop_cola === 0, 'el drop cada 3.000 XP queda en 0: el CIELO lo reemplaza');
} catch (e) {
  console.log('  ⓘ sin Python a mano: la cuenta contra bot/pase.py no se prueba (' + String(e.message || e).split('\n')[0] + ')');
}

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el CIELO no se prueba sobre el objeto');
} else {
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
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() },
    blockConcurrencyWhile: async (f) => f() }, { DISCORD_TOKEN: 'x', KV: { get: async () => null } });
  await new Promise((r) => setTimeout(r, 5));
  const ANA = '500000000000000001', BEA = '500000000000000002', NADIE = '500000000000000003';
  const premios = Array.from({ length: 50 }, (_, i) => [i + 1, 150, '', '']);
  const H = 3600000, i1 = Date.UTC(2026, 10, 23, 16, 0);
  const CFG = { temp: 't1', niveles: 50, umbrales: U, cola: [1000, 300], drop_cola: 0, cielo: [1000, 10, 1, 200],
    diarias: [['entrar', 'Entra hoy', '', 'activo', 1, 150]], por_dia: 1, semanales: [], temporada: [], premios, publicar: [10, 30, 50] };

  // ── lo que manda el ciclo: el CIELO entra validado, y lo raro se tira ──
  const r = o.paseCiclo({ v: 'c1', cfg: CFG, sem: [['2026-11-23', i1, i1 + 7 * 24 * H]], miembros: [ANA, BEA], hechas: {} });
  ok(r.ok && JSON.stringify(o.paseDatos().cfg.cielo) === '[1000,10,1,200]', 'el CIELO del ciclo entra al objeto', JSON.stringify(r));
  o.paseCiclo({ v: 'c2', cfg: Object.assign({}, CFG, { cielo: [5, 10, 9, 99999] }), sem: [], miembros: [ANA, BEA], hechas: {} });
  ok(o.paseDatos().cfg.cielo === null, 'un CIELO con un paso absurdo no se toma (sin CIELO, nada que cobrar)');
  o.paseCiclo({ v: 'c3', cfg: Object.assign({}, CFG, { cielo: [1000, 10, 9, 99999] }), sem: [], miembros: [ANA, BEA], hechas: {} });
  ok(JSON.stringify(o.paseDatos().cfg.cielo) === '[1000,10,0,200]', 'un cofre que no existe vuelve al primero, y el tope al de siempre');
  o.paseCiclo({ v: 'c4', cfg: CFG, sem: [['2026-11-23', i1, i1 + 7 * 24 * H]], miembros: [ANA, BEA], hechas: {} });
  ok(A.Avisos.prototype.pases.call(o).cfg.cielo.join() === '1000,10,1,200' && A.Avisos.prototype.pases.call(o).cfg.cielo_cofre === 'Flight case',
    'lo público del Pase lleva el CIELO y el nombre del cofre, para quien no entró');

  const xp = { [ANA]: 50000 + 12 * 1000 + 400, [BEA]: 30000 };
  o.paseXP = (q) => xp[q] || 0;
  o.paseRevisar = () => 0;
  const drops = (q) => sql.exec("SELECT origen, min FROM drops WHERE quien = ? AND origen LIKE '%cielo%' ORDER BY origen", q).toArray();

  // ── lo que ve la página ──
  let p = o.paseDe(ANA);
  ok(p.cielo && p.cielo.n === 12 && p.cielo.lleva === 400 && p.cielo.de === 1000 && p.cielo.cobrados.length === 0 && p.cielo.pendientes === 12
    && p.cielo.nombre === 'Flight case' && p.cielo.desde === 50 && p.cielo.cada === 10,
  'Ana va en el 62: doce niveles del CIELO, ninguno cobrado, 400 de 1.000 para el 63', JSON.stringify(p.cielo));
  ok(o.paseDe(BEA).cielo.n === 0 && o.paseDe(BEA).cielo.pendientes === 0, 'Bea va en el 30: el CIELO está, sin nada para cobrar');
  ok(drops(ANA).length === 0, 'mirar el Pase no cobra el CIELO: se cobra con un toque');

  // ── cobrar ──
  ok(o.paseCieloCobrar({ quien: NADIE }).error === 'no_miembro' && o.paseCieloCobrar({ quien: 'x' }).error === 'faltan datos',
    'quien no es de DRA no cobra');
  ok(o.paseCieloCobrar({ quien: BEA }).error === 'nivel', 'sin niveles del CIELO, no hay qué cobrar');
  ok(o.paseCieloCobrar({ quien: ANA, n: 13 }).error === 'nivel' && o.paseCieloCobrar({ quien: ANA, n: 'x' }).error === 'nivel'
    && drops(ANA).length === 0, 'un nivel que no alcanzó (o que no es un número) no paga nada');
  let c = o.paseCieloCobrar({ quien: ANA, n: 3 });
  ok(c.ok && c.drops === 1 && c.cofres === 0 && drops(ANA).map((x) => x.origen).join() === 'pase:t1:cielo3' && c.cielo.cobrados.join() === '3'
    && c.cielo.pendientes === 11, 'cobrar el 53: su Dragón Drop', JSON.stringify(c));
  c = o.paseCieloCobrar({ quien: ANA, n: 3 });
  ok(c.ok && c.drops === 0 && c.cofres === 0 && drops(ANA).length === 1, 'tocar el 53 otra vez no da otro');
  c = o.paseCieloCobrar({ quien: ANA });
  const d1 = drops(ANA);
  ok(c.ok && c.drops === 11 && c.cofres === 1 && d1.length === 13 && d1.some((x) => x.origen === 'cofre5:1:pase:t1:cielo10')
    && !d1.some((x) => x.origen === 'cofre5:1:pase:t1:cielo3') && c.cielo.pendientes === 0 && c.cielo.cobrados.length === 12,
  '«Cobrar todo»: los otros once drops y el Flight case del 60', JSON.stringify(d1.map((x) => x.origen)));
  c = o.paseCieloCobrar({ quien: ANA });
  ok(c.ok && c.drops === 0 && c.cofres === 0 && drops(ANA).length === 13, 'y otra vez no da nada más');
  ok(o.paseDe(ANA).cielo.pendientes === 0 && o.paseDe(ANA).cielo.cobrados.length === 12, 'la página lo ve todo cobrado');

  // ── sube ocho niveles más: el 70 trae su cofre, y lo de antes no se repite ──
  xp[ANA] = 50000 + 20 * 1000;
  p = o.paseDe(ANA);
  ok(p.cielo.n === 20 && p.cielo.pendientes === 8 && p.cielo.lleva === 0, 'en el 70: ocho niveles nuevos para cobrar', JSON.stringify(p.cielo));
  c = o.paseCieloCobrar({ quien: ANA });
  ok(c.drops === 8 && c.cofres === 1 && drops(ANA).filter((x) => x.origen.startsWith('cofre5:')).length === 2,
    'cobra los ocho y el Flight case del 70', JSON.stringify(c));
  // un cobro a medias (el drop sí, el cofre no) se completa en el próximo toque y no da el drop dos veces
  sql.exec("DELETE FROM drops WHERE quien = ? AND origen = 'cofre5:1:pase:t1:cielo20'", ANA);
  ok(o.paseDe(ANA).cielo.pendientes === 1, 'un nivel con el cofre sin dar figura para cobrar');
  c = o.paseCieloCobrar({ quien: ANA, n: 20 });
  ok(c.drops === 0 && c.cofres === 1 && c.cielo.pendientes === 0, 'y el toque da sólo el cofre que faltaba');

  // ── el pedido de la página llega al objeto por su ruta ──
  const res = await o.fetch(new Request('https://avisos/pase-cielo', { method: 'POST', body: JSON.stringify({ quien: BEA }),
    headers: { 'content-type': 'application/json' } }));
  ok(res.status === 400 && (await res.json()).error === 'nivel', '/pase-cielo responde por el objeto (400 sin niveles para cobrar)');
  ok(A.Avisos.prototype.paseCieloEstado.call(o, ANA, Object.assign({}, CFG, { cielo: null }), 70000) === null,
    'sin CIELO configurado, la página no lo dibuja');
}

if (fallas) {
  console.log(`\n❌ ${fallas} prueba(s) del CIELO fallaron (${bien} bien)`);
  process.exit(1);
}
console.log(`✅ el CIELO del Pase: ${bien} pruebas`);
