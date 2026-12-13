// 🧪 EL JURADO DEL GRABADOR (jurado.js, 13/12/2026), sin red y sin Discord.
//
//     node jurado_prueba.js                     # las de mentira + las grabaciones de jurado_grabadas.json
//     JURADO_SET=<archivo.json> node jurado_prueba.js   # además, otro set con la misma forma (el de 6 eventos)
//
// Con batallas de mentira:
//   · una persona cuenta UNA vez por racimo; los que compiten no cuentan; lo de después del último verso tampoco
//   · 'pre' con los lados callados o el beat parado; 'anula' si vuelve el rap (una réplica); 'fin' callados 30 s, o
//     rapea alguien de otra batalla; sin reacciones no se manda nada; cada batalla una sola vez
//   · el cuerpo del POST es el del contrato, y `t_fin` es la hora del último verso
//   · `JuradoVivo`: un Worker que falla o no existe no tira nada para afuera, y lo que falla se reintenta en orden
// Con las grabaciones de verdad (`habla` de ULAYA, ids cambiados por números de mentira): se reproducen segundo a segundo
// como si fuera en vivo —la llave muestra cada batalla cuando se sabe quién la pelea y la marca 20 s después de que
// termina— y se imprime, por batalla, cuándo saldría 'pre' y 'fin', a quién elige y si acierta contra el ganador real.
// Falla si un 'fin' sale a mitad de batalla.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as J from './jurado.js';

let mal = 0;
const ok = (cond, que) => { console.log((cond ? '  ✅ ' : '  ❌ ') + que); if (!cond) mal++; };
const AQUI = path.dirname(fileURLToPath(import.meta.url));

console.log('⚖️ el Jurado del grabador\n');

// ── de mentira: ana (id 1001) contra bea (id 1002); host 2001, eva 2002 y fede 2003 del público ──
const ID = { ana: '100000000000001001', bea: '100000000000001002', host: '100000000000002001', eva: '100000000000002002',
  fede: '100000000000002003', otro: '100000000000003001' };
const ms = (tr) => tr.map(([a, z]) => [a * 1000, z * 1000]);
// turnos de 30 s: ana 0-30, bea 32-62, ana 64-94, bea 96-126 (cada uno con respiros cortos adentro)
const rap = (a, z) => { const out = []; for (let t = a; t < z; t += 3) out.push([t, Math.min(z, t + 2.8)]); return out; };
const base = () => new Map([
  [ID.ana, ms([...rap(0, 30), ...rap(64, 94)])],
  [ID.bea, ms([...rap(32, 62), ...rap(96, 126)])],
  // el host dice «uff» tres veces seguidas en el turno de ana (una persona), eva y fede a la vez en el turno de bea (dos)
  [ID.host, ms([[10, 10.5], [11, 11.4], [12, 12.3], [70, 70.5], [140, 150]])],
  [ID.eva, ms([[45, 46], [110, 110.6]])],
  [ID.fede, ms([[45.5, 46.5], [111, 111.5], [127.2, 128]])],
]);
const LADOS = [[ID.ana], [ID.bea]];
{
  const o = J.opinar(LADOS, base(), 0, 126000);
  ok(o && o.turnos.join() === '2,2', `cuatro turnos, dos por lado: ${o && o.turnos}`);
  // ana: host en 10-12 (1) + host en 70 (1) = 2 · bea: eva+fede en 45 (2) + eva+fede en 110 (2) = 4
  ok(o && o.por.join() === '2,4', `el host tres veces seguidas es UNA persona, eva y fede juntos son dos: ${o && o.por}`);
  ok(o && o.elige === 1 && Math.abs(o.conf - 4 / 6) < 0.01, `elige a bea con conf ${o && o.conf} (4 de 6)`);
  ok(o && o.R === 125.8, `el último verso termina a los 125,8 s: ${o && o.R}`);
  // fede a los 127,2 (después del verso + 0,5) no cuenta; el host largo de 140 tampoco (no es ráfaga y es después)
  const h2 = base();
  h2.set(ID.eva, ms([[45, 46], [110, 110.6], [126.2, 126.4]]));
  ok(J.opinar(LADOS, h2, 0, 126000).por.join() === '2,4', 'lo de después del último verso no cuenta (no «oye» el veredicto)');
  // el rival que dice «uff» en el turno de ana no cuenta (compite)
  const h3 = base();
  h3.get(ID.bea).push(...ms([[15, 15.5]]));
  h3.get(ID.bea).sort((x, y) => x[0] - y[0]);
  ok(J.opinar(LADOS, h3, 0, 126000).por.join() === '2,4', 'el rival que reacciona en el turno del otro no cuenta');
  ok(J.opinar(LADOS, h3, 0, 126000, { rival: true }).por[0] === 3, '…salvo con `rival` (para medirlo): ahí suma uno');
  // pegado al borde del turno (el host da la entrada) no es reacción
  const h4 = base();
  h4.set(ID.eva, ms([[45, 46], [110, 110.6], [64.5, 65]]));
  ok(J.opinar(LADOS, h4, 0, 126000).por[0] === 2, `a menos de ${J.BORDE_S} s del borde de un turno no cuenta`);
  ok(J.opinar([[ID.ana], [ID.otro]], base(), 0, 126000) === null, 'un lado sin ni un turno: no hay opinión');
}

// ── el seguidor: la batalla se termina, vuelve una réplica, se confirma ──
const llaves = (extra = []) => ({ llaves: [{ id: '1590000000000000001', rondas: [{ r: 'Cuartos', b: [
  { gano: '', lados: [[{ n: 'Ana', id: ID.ana }], [{ n: 'Bea', id: ID.bea }]] },
  ...extra,
] }] }] });
/** Reproduce `habla` (hasta `fin` s) de a `paso` s, con la llave de `ll`. Devuelve [[s, cuerpo]]. */
function correr(habla, fin, ll, musica = new Map(), paso = 1, op = {}) {
  const s = new J.Seguidor('100000000000000777', op);
  const bs = J.batallasDe(ll.llaves);
  const ver = recorte(habla), verM = recorte(musica);
  const out = [];
  for (let t = paso; t <= fin; t += paso) {
    for (const c of s.paso({ ms: t * 1000, reloj: 1.8e12 + t * 1000, habla: ver(t * 1000), musica: verM(t * 1000), bs })) out.push([t, c]);
  }
  return { out, s };
}
/** Lo que se ve de `todo` (Map id → tramos ms) a los `ms`: como `Habla` en vivo, que crece. */
function recorte(todo) {
  const ps = new Map(), vis = new Map();
  for (const id of todo.keys()) { ps.set(id, 0); vis.set(id, []); }
  return (t) => {
    for (const [id, tr] of todo) {
      const v = vis.get(id);
      let p = ps.get(id);
      if (v.length) v[v.length - 1][1] = Math.min(tr[p - 1][1], t);
      while (p < tr.length && tr[p][0] < t) { v.push([tr[p][0], Math.min(tr[p][1], t)]); p++; }
      ps.set(id, p);
    }
    return vis;
  };
}
{
  const { out, s } = correr(base(), 200, llaves());
  const tipos = out.map(([t, c]) => `${c.tipo}@${t}`);
  ok(out.length === 2 && out[0][1].tipo === 'pre' && out[1][1].tipo === 'fin', `una 'pre' y un 'fin': ${tipos.join(' ')}`);
  ok(out[0][0] >= 126 + J.PRE_CALLADOS_S && out[0][0] <= 126 + J.PRE_CALLADOS_S + 2, `'pre' a los ${J.PRE_CALLADOS_S} s callados: ${out[0][0]} s`);
  ok(out[1][0] >= 126 + J.FIN_CALLADOS_S && out[1][0] <= 126 + J.FIN_CALLADOS_S + 2, `'fin' a los ${J.FIN_CALLADOS_S} s callados (el host hablando no frena): ${out[1][0]} s`);
  const c = out[1][1];
  ok(c.g === '100000000000000777' && c.llave === '1590000000000000001' && c.ronda === 'Cuartos' && !('i' in c)
    && JSON.stringify(c.lados) === JSON.stringify(LADOS) && c.elige === 1 && c.por.join() === '2,4' && c.turnos.join() === '2,2',
  'el cuerpo del contrato: g, llave, ronda, lados, elige, conf, por, turnos (sin `i`: no se sabe el lugar)');
  ok(c.t_fin === 1.8e12 + 125800, `t_fin es la hora del último verso: ${c.t_fin - 1.8e12} ms`);
  ok(s.hechas.size === 1 && !s.actual, 'la batalla queda hecha: no se vuelve a elegir');
}
{
  // 🔁 réplica: después de 15 s de silencio (ya salió la 'pre'), bea vuelve a rapear de 141 a 171
  const h = base();
  h.get(ID.bea).push(...ms(rap(141, 171)));
  h.set(ID.host, ms([[10, 10.5], [11, 11.4], [12, 12.3], [70, 70.5]]));
  h.get(ID.eva).push(...ms([[150, 150.8]]));
  const { out } = correr(h, 260, llaves());
  const tipos = out.map(([, c]) => c.tipo).join(' ');
  ok(tipos === 'pre anula pre fin', `réplica: pre → anula → pre → fin (${tipos})`);
  const fin = out[out.length - 1][1];
  ok(fin.por.join() === '2,5' && fin.t_fin === 1.8e12 + 170800, `la opinión se rehace con la réplica: ${fin.por} hasta los ${(fin.t_fin - 1.8e12) / 1000} s`);
  ok(out[1][0] < 171, `'anula' apenas vuelve el rap (${out[1][0]} s), no al final`);
}
{
  // 🎵 con beat: se corta a los 126; la 'pre' sale a los 5 s y no a los 10
  const mus = new Map([['bot', ms([[0, 126]])]]);
  const { out } = correr(base(), 200, llaves(), mus);
  ok(out[0][1].tipo === 'pre' && out[0][0] <= 126 + J.PRE_BEAT_S + 1, `beat parado ${J.PRE_BEAT_S} s → 'pre' a los ${out[0][0]} s`);
  // un beat que sigue sonando sin rap no confirma (puede ser el hueco entre rondas): 'fin' recién cuando se para
  const mus2 = new Map([['bot', ms([[0, 400]])]]);
  const r2 = correr(base(), 460, llaves(), mus2);
  const tipos2 = r2.out.map(([t, c]) => `${c.tipo}@${t}`).join(' ');
  const f2 = r2.out.find(([, c]) => c.tipo === 'fin');
  ok(r2.out[0][1].tipo === 'pre' && f2 && f2[0] >= 400 + J.FIN_CALLADOS_S && f2[0] <= 400 + J.FIN_CALLADOS_S + 2,
    `con beat de fondo sin rap, la 'pre' queda y el 'fin' espera a que el beat se pare: ${tipos2}`);
  // 🔁 entre rondas el beat se para 39 s y vuelve con el rap: 'pre', 'anula' y ningún 'fin' a mitad
  const h3 = base();
  h3.get(ID.ana).push(...ms(rap(167, 200)));
  h3.get(ID.eva).push(...ms([[190, 190.5]]));
  const mus3 = new Map([['bot', ms([[0, 126], [165, 201]])]]);
  const r3 = correr(h3, 300, llaves(), mus3);
  const t3 = r3.out.map(([, c]) => c.tipo).join(' ');
  ok(t3 === 'pre anula pre fin' && r3.out[3][1].t_fin === 1.8e12 + 199800, `una pausa larga entre rondas no confirma: ${t3}`);
}
{
  // ⚔️ la batalla siguiente arranca enseguida: carla (de otra batalla) rapea a los 140 → 'fin' sin esperar los 30 s
  const carla = '100000000000001003', dani = '100000000000001004';
  const h = base();
  h.set(carla, ms(rap(140, 170)));
  h.set(dani, ms(rap(172, 200)));
  h.get(ID.eva).push(...ms([[180, 180.5]]));
  const ll = llaves([{ gano: '', lados: [[{ n: 'Carla', id: carla }], [{ n: 'Dani', id: dani }]] }]);
  const { out } = correr(h, 260, ll);
  const fin = out.find(([, c]) => c.tipo === 'fin');
  ok(fin && fin[0] < 126 + J.FIN_CALLADOS_S && fin[1].lados[0][0] === ID.ana, `rapea alguien de otra batalla → 'fin' a los ${fin && fin[0]} s`);
  const segunda = out.filter(([, c]) => c.lados[0][0] === carla).map(([, c]) => c.tipo).join(' ');
  ok(segunda === 'pre fin' || segunda === 'pre', `y la siguiente se sigue sola: ${segunda || '(nada)'}`);
}
{
  // 🤐 nadie reacciona: no se manda nada (sin dato no hay pieza), pero la batalla se cierra igual
  const h = base();
  for (const k of ['host', 'eva', 'fede']) h.delete(ID[k]);
  const { out, s } = correr(h, 200, llaves());
  ok(out.length === 0 && s.hechas.size === 1, 'sin ninguna reacción: ni pre ni fin, y la batalla se cierra igual');
  // y una batalla ya marcada en la llave no se elige
  const ll = llaves();
  ll.llaves[0].rondas[0].b[0].gano = 'Bea';
  ok(correr(base(), 200, ll).out.length === 0, 'una batalla con ganador en la llave no se elige');
  // un lado sin cuenta conocida: no se sigue (no se puede contar su rap)
  const ll2 = llaves();
  ll2.llaves[0].rondas[0].b[0].lados[1] = [{ n: 'Bea', id: '' }];
  ok(J.batallasDe(ll2.llaves).length === 0, 'un lado sin cuenta: la batalla no entra');
}

// ── JuradoVivo: el Worker falla o no existe, y nada se escapa ──
{
  const h = base();
  const verH = recorte(h);
  let t = 0;
  const pedidos = [];
  let falla = 2;
  const jv = new J.JuradoVivo({
    grabaciones: () => [{ g: '100000000000000777', habla: verH(t * 1000), musica: new Map(), ms: t * 1000, voces: new Map(), inicio: 1 }],
    pedir: async (ruta, cuerpo) => {
      if (ruta.startsWith('/avisos/batallas')) return llaves();
      if (falla-- > 0) throw new Error('/avisos/jurado 503');
      pedidos.push(cuerpo);
      return { ok: true };
    },
    anotar: () => {},
  });
  let reventó = false;
  for (t = 1; t <= 200; t++) {
    try { await jv.vuelta(1.8e12 + t * 1000); } catch (e) { reventó = true; }
  }
  await new Promise((r) => setTimeout(r, 20));
  await jv.vaciar('100000000000000777');
  ok(!reventó, 'la vuelta nunca tira un error para afuera');
  ok(pedidos.map((c) => c.tipo).join(' ') === 'pre fin' && jv.envios.fallas === 2, `dos fallas, se reintenta y sale en orden: ${pedidos.map((c) => c.tipo)}`);
  ok(pedidos.every((c) => c.t > 0 && c.t_fin > 0), 'cada envío lleva su `t`');
  const jv2 = new J.JuradoVivo({ grabaciones: () => { throw new Error('x'); }, pedir: async () => { throw new Error('y'); }, anotar: () => {} });
  let ok2 = true;
  try { await jv2.vuelta(); } catch (e) { ok2 = false; }
  ok(ok2, 'si leer la grabación revienta, tampoco sale nada para afuera');
  // la ruta todavía no existe (404): se descarta lo encolado y no se insiste
  const jv3 = new J.JuradoVivo({ grabaciones: () => [], pedir: async () => { throw new Error('/avisos/jurado 404'); }, anotar: () => {} });
  jv3.encolar('g', { tipo: 'pre' });
  jv3.encolar('g', { tipo: 'fin' });
  await jv3.vaciar('g');
  ok(jv3.cola.get('g').length === 0 && jv3.calladoHasta > Date.now(), 'sin la ruta (404): se descarta y se espera un minuto');
}

// ── las grabaciones de verdad ──
/** Reproduce un evento grabado como si fuera en vivo. Devuelve una fila por batalla. */
function reproducir(e, op = {}) {
  const habla = new Map(Object.entries(e.habla));
  const musica = new Map(Object.entries(e.musica || {}));
  const verH = recorte(habla), verM = recorte(musica);
  const bs = e.batallas;
  // la llave muestra una batalla cuando ya terminaron las de antes de su gente, y la marca 20 s después de su final
  const visible = bs.map((b, k) => {
    const gente = new Set(b.lados.flat());
    const antes = bs.filter((x, j) => j !== k && x.desde < b.desde && x.lados.flat().some((id) => gente.has(id)));
    return antes.length ? Math.max(...antes.map((x) => x.hasta)) + 20 : 0;
  });
  const s = new J.Seguidor('100000000000000777', op);
  const filas = bs.map(() => ({ eventos: [] }));
  const beatS = J.beatEn(musica, 0, e.seg * 1000).map(([a, z]) => [a / 1000, z / 1000]);
  const beatTot = beatS.length;
  const cubreBeat = (i, z) => beatS.reduce((acc, [a, w]) => acc + Math.max(0, Math.min(w, z) - Math.max(a, i)), 0);
  const clave = new Map();
  for (let t = 2; t <= e.seg; t += J.TICK_S) {
    const rondas = [{ r: 'R', b: bs.map((b, k) => ({ gano: t >= b.hasta + 20 ? 'x' : '', lados: b.lados.map((l) => l.map((id) => ({ n: '', id }))), k }))
      .filter((x, k) => t >= visible[k]) }];
    const lista = J.batallasDe([{ id: '1590000000000000001', rondas }]);
    for (const x of lista) if (!clave.has(x.clave)) clave.set(x.clave, bs.findIndex((b) => b.lados.map((l) => [...l].sort().join('+')).join(' vs ') === x.clave.split('|')[2]));
    const n0 = s.log.length;
    s.paso({ ms: t * 1000, reloj: t * 1000, habla: verH(t * 1000), musica: verM(t * 1000), bs: lista });
    for (const l of s.log.slice(n0)) {
      const k = s.actual ? clave.get(s.actual.b.clave) : filas.findIndex((f) => f.abierta);
      const kk = l.que === 'elige' ? clave.get(s.actual.b.clave) : k;
      if (kk == null || kk < 0) continue;
      if (l.que === 'elige') { filas.forEach((f) => { f.abierta = false; }); filas[kk].abierta = true; }
      if (l.que === 'fin' || l.que === 'suelta') filas[kk].abierta = false;
      filas[kk].eventos.push(Object.assign({ t }, l));
    }
  }
  return filas.map((f, k) => {
    const b = bs[k];
    const pre = f.eventos.filter((x) => x.que === 'pre');
    const fin = f.eventos.find((x) => x.que === 'fin');
    const ult = pre[pre.length - 1];
    // el último verso de verdad: el medido con la letra si está; si no, el último turno del guion ENCIMA DEL BEAT (lo que
    // se habla después del veredicto no es rap); sin beat, el último turno
    const rapB = b.turnos.filter(([, i, z]) => !beatTot || cubreBeat(i, z) >= 0.5 * (z - i));
    const verso = b.ultimo_verso ?? (rapB.length ? Math.max(...rapB.map((x) => x[2])) : null);
    // ¿siguió la batalla después del 'fin'? Un turno de rap de sus lados (6 s o más, encima del beat si hubo) que arranca
    // después del 'fin' y antes de que se diga quién pasa (o del final del clip)
    const corte = b.pasa ?? b.hasta - 10;
    // (o el 'fin' salió antes del último verso: un turno que ya venía de antes y siguió)
    const siguio = !!fin && fin.por_que !== 'marcada'
      && (rapB.some(([, i, z]) => i > fin.t && i < corte && z - i >= 6) || (verso != null && fin.t < verso - 5));
    return { b, k, pre, fin, ult, verso, siguio, anulas: f.eventos.filter((x) => x.que === 'anula').length,
      elegida: f.eventos.some((x) => x.que === 'elige'), suelta: f.eventos.find((x) => x.que === 'suelta') };
  });
}

function informe(set, nombre, op = {}) {
  let n = 0, conOp = 0, conGana = 0, acierta = 0, mitad = 0, mandadas = 0, anulas = 0, aTiempo = 0, antesPasaPre = 0, conPasa = 0;
  const demora = [], antesPasa = [];
  console.log(`\n📼 ${nombre}${op.rival ? ' (con el rival)' : ''}`);
  for (const e of set.eventos) {
    console.log(`  ${e.ev}`);
    for (const x of reproducir(e, op)) {
      n++;
      const { b, pre, fin, ult, verso } = x;
      const etiqueta = `${b.r.slice(0, 5).padEnd(5)} ${b.lados.map((l) => l.length).join('v')}`;
      if (!x.elegida) { console.log(`    ${etiqueta}  no se la siguió (sus lados no rapearon a la vez desde la anterior)`); continue; }
      if (!ult) { console.log(`    ${etiqueta}  se la siguió y no llegó a 'pre'${x.suelta ? ' (' + x.suelta.por + ')' : ''}`); continue; }
      conOp++;
      anulas += x.anulas;
      const mand = fin ? fin.mandada : ult.mandada;
      if (mand) mandadas++;
      // sale antes del «✅ pasa»: la 'pre' que quedó llegó antes de que la llave lo marcara (acá, 20 s después del clip)
      if (mand && ult.t <= b.hasta + 20) aTiempo++;
      if (b.pasa != null) { conPasa++; if (ult.t < b.pasa) antesPasaPre++; }
      const tFin = fin ? fin.t : null;
      const siguio = x.siguio;
      if (siguio) mitad++;
      if (verso != null && tFin != null) demora.push(tFin - verso);
      if (b.pasa != null && tFin != null) antesPasa.push(tFin - b.pasa);
      const gana = b.gana;
      const dice = gana == null ? 'sin ganador conocido' : ult.elige === gana ? '✔ acierta' : '✘ no acierta';
      if (gana != null && mand) { conGana++; if (ult.elige === gana) acierta++; }
      console.log(`    ${etiqueta}  pre +${verso != null ? Math.round(ult.t - verso) : '?'} s del último verso${x.anulas ? ` (${x.anulas} anulada${x.anulas > 1 ? 's' : ''})` : ''}`
        + ` · fin ${tFin != null ? '+' + Math.round(tFin - (verso ?? tFin)) + ' s (' + fin.por_que + ')' : 'no salió'}`
        + `${b.pasa != null && tFin != null ? ` · «pasa» dicho a +${Math.round(b.pasa - verso)} s` : ''}`
        + ` · ${ult.por.join('–')} → lado ${ult.elige}${mand ? '' : ' (no se manda: 0 reacciones)'} · ${dice}${siguio ? ' · ⚠️ SIGUIÓ DESPUÉS DEL FIN' : ''}`);
    }
  }
  const med = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)] : null);
  console.log(`  → ${n} batallas · ${conOp} con opinión (${mandadas} con reacciones, se mandan; ${aTiempo} antes de la marca simulada)`
    + ` · 'pre' antes del «pasa» dicho en ${antesPasaPre} de ${conPasa} · acierta ${acierta} de ${conGana} con ganador`
    + ` (${conGana ? Math.round((100 * acierta) / conGana) : 0} %) · ${anulas} 'pre' anuladas · 'fin' a mitad de batalla: ${mitad}`
    + ` · 'fin' a +${Math.round(med(demora))} s del último verso (mediana)${antesPasa.length ? ` · ${antesPasa.filter((d) => d > 0).length} de ${antesPasa.length} después del «pasa» dicho` : ''}`);
  return { n, conOp, conGana, acierta, mitad, anulas, aTiempo };
}

const ARCH = path.join(AQUI, 'jurado_grabadas.json');
if (fs.existsSync(ARCH)) {
  const set = JSON.parse(fs.readFileSync(ARCH, 'utf8'));
  const r = informe(set, 'grabaciones de verdad (jurado_grabadas.json)');
  ok(r.mitad === 0, `ningún 'fin' a mitad de batalla (${r.mitad})`);
  ok(r.conOp >= 10, `opina en al menos 10 batallas (${r.conOp} de ${r.n})`);
  ok(r.conGana >= 3, `al menos 3 con ganador conocido para comparar (${r.conGana})`);
} else {
  ok(false, 'falta jurado_grabadas.json');
}
if (process.env.JURADO_SET) {
  const set = JSON.parse(fs.readFileSync(process.env.JURADO_SET, 'utf8'));
  informe(set, process.env.JURADO_SET);
  if (process.env.JURADO_MAS) {
    informe(set, process.env.JURADO_SET, { rival: true });
    for (const fc of [45, 60]) { console.log(`\n(fin con ${fc} s callados)`); informe(set, process.env.JURADO_SET, { finCallados: fc }); }
  }
}

console.log(mal ? `\n❌ ${mal} fallaron` : '\n✅ todo bien');
process.exit(mal ? 1 : 0);
