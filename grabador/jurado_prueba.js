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
// 🧠 Que aprenda sola (13/12/2026): las `senales` de cada envío (completas y coherentes con la cuenta de hoy), los pesos de
// mentira (el modelo elige como se espera, y con pesos rotos opina la fórmula), `/avisos/jurado-pesos` al arrancar y cada
// hora sin tirar nada para afuera, y que SIN pesos los 130 envíos de las 28 batallas grabadas den EXACTAMENTE lo de antes
// (jurado_formula_esperado.json, sacado con el código viejo).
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
  // 🔁 réplica TARDÍA: 'fin' a los ~171 s, y los dos vuelven a rapear (200–230 y 232–262): 'replica', una sola vez
  const h = base();
  h.get(ID.ana).push(...ms(rap(200, 230)));
  h.get(ID.bea).push(...ms(rap(232, 262)));
  const { out, s } = correr(h, 330, llaves());
  const tipos = out.map(([, c]) => c.tipo).join(' ');
  ok(tipos === 'pre fin replica', `réplica después del 'fin': pre → fin → replica (${tipos})`);
  const r = out[out.length - 1][1];
  ok(r.llave === '1590000000000000001' && JSON.stringify(r.lados) === JSON.stringify(LADOS) && !s.ultima, 'la réplica lleva la batalla y no se repite');
  // y si sólo vuelve uno, o pasan más de REPLICA_S, no
  const h2 = base();
  h2.get(ID.ana).push(...ms(rap(200, 230)));
  ok(correr(h2, 330, llaves()).out.map(([, c]) => c.tipo).join(' ') === 'pre fin', 'sólo un lado rapea otra vez: no es réplica');
  const h3 = base();
  h3.get(ID.ana).push(...ms(rap(171 + J.REPLICA_S + 10, 171 + J.REPLICA_S + 40)));
  h3.get(ID.bea).push(...ms(rap(171 + J.REPLICA_S + 42, 171 + J.REPLICA_S + 72)));
  ok(correr(h3, 171 + J.REPLICA_S + 120, llaves()).out.map(([, c]) => c.tipo).join(' ') === 'pre fin', `pasados ${J.REPLICA_S} s ya no es réplica`);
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

// ── 🧠 las señales de una batalla de mentira ──
const CLAVES = ['reac', 'reac_host', 'reac_rival', 'reac_fieles', 'reac_neutros', 'rap_s', 'turnos', 'sobre_beat', 'energia', 'quienes'];
{
  const o = J.opinar(LADOS, base(), 0, 126000, { host: new Set([ID.host]) });
  const S = o.senales;
  ok(S && S.v === 1 && S.lados.length === 2 && S.lados.every((l) => CLAVES.every((k) => k in l)), 'senales v1, con las diez claves del contrato por lado');
  ok(S.lados.map((l) => l.reac).join() === o.por.join() && S.lados.map((l) => l.turnos).join() === '2,2', `reac es la cuenta de hoy: ${S.lados.map((l) => l.reac)}`);
  ok(S.lados.map((l) => l.reac_host).join() === '2,0', `las del host van aparte: ${S.lados.map((l) => l.reac_host)}`);
  ok(JSON.stringify(S.lados[0].quienes) === JSON.stringify({ [ID.host]: 2 }) && S.lados[1].quienes[ID.eva] === 2 && S.lados[1].quienes[ID.fede] === 2,
    'quienes: quién reaccionó a quién, y cuántas veces');
  ok(S.lados.map((l) => `${l.reac_fieles}+${l.reac_neutros}`).join() === '2+0,4+0', 'cada uno reaccionó a un solo lado: todos fieles');
  ok(S.lados.every((l) => l.sobre_beat === null && l.energia === null && l.reac_rival === 0), 'sin beat ni ventanas medidas: sobre_beat y energia en null');
  ok(S.oyentes === 3 && S.dur_s === 125.8, `oyentes = los que se oyeron sin competir (${S.oyentes}), dur_s = ${S.dur_s}`);
  ok(J.opinar(LADOS, base(), 0, 126000).senales.lados.every((l) => l.reac_host === null), 'sin saber quién es el host: reac_host en null');
  ok(J.opinar(LADOS, base(), 0, 126000, { oyentes: [ID.host, ID.eva, ID.fede, ID.ana, ID.otro, 'bot'] }).senales.oyentes === 4,
    'con la llamada: los que están y no compiten (4)');
  // el host reacciona también a bea: pasa a neutro en los dos lados
  const h = base();
  h.set(ID.host, ms([[10, 10.5], [11, 11.4], [12, 12.3], [70, 70.5], [100, 100.4]]));
  const Sn = J.opinar(LADOS, h, 0, 126000).senales;
  ok(Sn.lados.map((l) => `${l.reac_fieles}+${l.reac_neutros}`).join() === '0+2,4+1', `el que reacciona a los dos es neutro: ${Sn.lados.map((l) => `${l.reac_fieles}+${l.reac_neutros}`)}`);
  // el rival dice «uff» en el turno de ana: no cuenta en reac, sí en reac_rival
  const h3 = base();
  h3.get(ID.bea).push(...ms([[15, 15.5]]));
  h3.get(ID.bea).sort((x, y) => x[0] - y[0]);
  const Sr = J.opinar(LADOS, h3, 0, 126000).senales;
  ok(Sr.lados.map((l) => l.reac).join() === '2,4' && Sr.lados.map((l) => l.reac_rival).join() === '1,0', `el rival va aparte (reac_rival ${Sr.lados.map((l) => l.reac_rival)})`);
  // con beat: lo rapeado encima del beat
  const Sb = J.opinar(LADOS, base(), 0, 126000, { beat: [[0, 126000]] }).senales;
  ok(Sb.lados.every((l) => l.sobre_beat === 1), 'beat en toda la batalla: sobre_beat 1');
  // el beat se para justo en el primer turno de bea (rapea a capela) y vuelve: la mitad de lo suyo fue sin beat
  const Sb2 = J.opinar(LADOS, base(), 0, 126000, { beat: [[0, 31000], [63000, 126000]] }).senales;
  ok(Sb2.lados[0].sobre_beat === 1 && Sb2.lados[1].sobre_beat > 0.4 && Sb2.lados[1].sobre_beat < 0.6,
    `bea rapeó un turno sin beat: sobre_beat ${Sb2.lados.map((l) => l.sobre_beat)}`);
  // la energía: las ventanas de calidad.js que caen en sus turnos, pesadas por lo que pisan
  const vent = new Map([[ID.ana, [{ desde: 0, hasta: 10000, db: -20 }, { desde: 64000, hasta: 74000, db: -10 }]],
    [ID.bea, [{ desde: 32000, hasta: 42000, db: -30 }, { desde: 200000, hasta: 210000, db: 0 }, { desde: 96000, hasta: 106000, db: null }]]]);
  const Se = J.opinar(LADOS, base(), 0, 126000, { ventanas: vent }).senales;
  ok(Se.lados.map((l) => l.energia).join() === '-15,-30', `energía media de su voz en sus turnos: ${Se.lados.map((l) => l.energia)}`);
  // el seguidor junta las ventanas mientras pasa (calidad.js guarda sólo 5 min) y las manda en el cuerpo
  const s = new J.Seguidor('100000000000000777');
  const bs = J.batallasDe([{ id: '1', hosts: [ID.host], rondas: [{ r: 'C', b: [{ gano: '', lados: [[{ id: ID.ana }], [{ id: ID.bea }]] }] }] }]);
  ok(bs[0].host && bs[0].host.has(ID.host) && J.batallasDe(llaves().llaves)[0].host === null, 'el host sale de la llave si el Worker lo dice; si no, null');
  const verH = recorte(base());
  let cs = [];
  for (let t = 1; t <= 200; t++) {
    const voz = new Map([[ID.ana, vent.get(ID.ana).filter((w) => w.hasta <= t * 1000)], [ID.bea, vent.get(ID.bea).filter((w) => w.hasta <= t * 1000).slice(-1)]]);
    cs = cs.concat(s.paso({ ms: t * 1000, reloj: 1.8e12 + t * 1000, habla: verH(t * 1000), musica: new Map(), bs, voz: () => voz, oyentes: () => [ID.host, ID.eva] }));
  }
  const f = cs.find((c) => c.tipo === 'fin');
  ok(f && f.modelo === 'formula' && f.senales.lados.map((l) => l.energia).join() === '-15,-30' && f.senales.lados[0].reac_host === 2 && f.senales.oyentes === 2,
    `en vivo: el cuerpo lleva senales (energía ${f && f.senales.lados.map((l) => l.energia)}, host, oyentes) y modelo 'formula'`);
  // un cuerpo que no entraría en el Worker (8.000): se achica `quienes`, lo demás queda
  const big = { v: 1, dur_s: 1, oyentes: 1, lados: [0, 1].map(() => ({ reac: 30, quienes: Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['1000000000000000' + String(i).padStart(2, '0'), 1])) })) };
  const chico = J.achicar(big, { relleno: 'x'.repeat(5500) });
  ok(JSON.stringify({ relleno: 'x'.repeat(5500), senales: chico, modelo: 'v000000' }).length <= J.CUERPO_MAX && Object.keys(chico.lados[0].quienes).length < 30
    && Object.keys(big.lados[0].quienes).length === 30 && chico.lados[0].reac === 30, `muy grande: quienes baja a ${Object.keys(chico.lados[0].quienes).length} y el resto queda`);
}

// ── 🧠 los pesos: el modelo elige como se espera, y sin pesos (o rotos) la fórmula ──
{
  const P = (features, pesos, b = 0, normal) => J.leerPesos({ version: 'v7', features, pesos, b, normal });
  const M1 = P(['reac'], [-2]);   // al revés: gana el de MENOS reacciones
  const o1 = J.opinar(LADOS, base(), 0, 126000, { modelo: M1 });
  ok(o1.elige === 0 && o1.conf === 0.982 && o1.modelo === 'v7' && o1.formula.elige === 1 && o1.por.join() === '2,4',
    `un peso negativo en reac: elige ana con conf ${o1.conf} = σ(4) (la fórmula habría dicho bea); por queda ${o1.por}`);
  const M2 = P(['reac', 'rap_s'], [1, 0], 0, { media: [1, 0], desv: [3, 1] });
  const o2 = J.opinar(LADOS, base(), 0, 126000, { modelo: M2 });
  ok(o2.elige === 1 && o2.conf === Math.round((1 - 1 / (1 + Math.exp(1))) * 1000) / 1000, `normalizado ((−2 − 1) / 3 = −1): elige bea con ${o2.conf}`);
  const M3 = P(['falta_energia'], [3], -3);
  const o3 = J.opinar(LADOS, base(), 0, 126000, { modelo: M3 });
  ok(o3.elige === 1 && o3.conf === 0.5 && o3.modelo === 'v7', 'falta_energia vale 1 sin ventanas; empate exacto (0,5): queda el de la fórmula');
  const M4 = P(['energia'], [0.5]);
  const vent = new Map([[ID.ana, [{ desde: 0, hasta: 10000, db: -10 }]], [ID.bea, [{ desde: 32000, hasta: 42000, db: -20 }]]]);
  const o4 = J.opinar(LADOS, base(), 0, 126000, { modelo: M4, ventanas: vent });
  ok(o4.elige === 0 && o4.conf === 0.993, `energía: ana grita 10 dB más → σ(5) = ${o4.conf}`);
  ok(J.opinar(LADOS, base(), 0, 126000, { modelo: M4 }).conf === 0.5, 'sin energía medida (null) la diferencia vale 0');
  // tres lados: cada uno contra el mejor de los otros
  const ls = [{ reac: 5 }, { reac: 3 }, { reac: 9 }];
  const e3 = J.elegirConModelo(ls, P(['reac'], [1]));
  ok(e3.elige === 2 && e3.conf === 0.982, `tres lados: el de 9 contra el de 5 (σ(4) = ${e3.conf})`);
  ok(J.elegirConModelo(ls, P(['reac'], [-1])).elige === 1, 'con el peso al revés, el de 3');
  // pesos que no sirven: la fórmula
  const malos = [{}, null, { version: 'formula', features: ['reac'], pesos: [1] }, { version: 'v1', features: ['letra'], pesos: [1] },
    { version: 'v1', features: ['reac', 'turnos'], pesos: [1] }, { version: 'v1', features: ['reac'], pesos: [NaN] },
    { version: 'v1', features: ['reac'], pesos: [1], normal: { media: [0, 0], desv: [1] } }];
  ok(malos.every((d) => J.leerPesos(d) === null), `${malos.length} pesos inválidos (vacío, 'formula', una señal que no existe, largos distintos, NaN): null`);
  ok(J.leerPesos({ version: 'v2', features: ['reac'], pesos: [1], normal: { media: [0], desv: [0] } }).desv[0] === 1, 'una desviación 0 no divide por cero');
  const o5 = J.opinar(LADOS, base(), 0, 126000, { modelo: { version: 'v9' } });
  ok(o5.elige === 1 && o5.modelo === 'formula', 'un modelo roto que se cuela: opina la fórmula');
  // el seguidor con pesos: lo manda con su versión
  const { out } = correr(base(), 200, llaves(), new Map(), 1, { modelo: M1 });
  ok(out.length === 2 && out.every(([, c]) => c.elige === 0 && c.modelo === 'v7' && c.conf === 0.982 && c.por.join() === '2,4'),
    `en vivo con pesos: ${out.map(([, c]) => `${c.tipo} elige ${c.elige} (${c.modelo})`).join(', ')}`);
}

// ── 🧠 JuradoVivo pide los pesos al arrancar y cada hora, y nada de eso se escapa ──
{
  const verH = recorte(base());
  let t = 0, pesos = 0, resp = () => ({ version: 'v3', features: ['reac'], pesos: [-2], b: 0, normal: { media: [0], desv: [1] } });
  const enviados = [];
  const log = [];
  const jv = new J.JuradoVivo({
    grabaciones: () => [{ g: '100000000000000777', habla: verH(t * 1000), musica: new Map(), ms: t * 1000, voces: new Map(), inicio: 1 }],
    pedir: async (ruta, cuerpo) => {
      if (ruta.startsWith('/avisos/batallas')) return llaves();
      if (ruta === '/avisos/jurado-pesos') { pesos++; return resp(); }
      enviados.push(cuerpo);
      return { ok: true };
    },
    anotar: (...x) => log.push(x.join(' ')),
  });
  const T0 = 1.8e12;
  for (t = 1; t <= 200; t++) { await jv.vuelta(T0 + t * 1000); await new Promise((r) => setImmediate(r)); }
  await jv.vaciar('100000000000000777');
  ok(pesos === 1 && jv.op.modelo && jv.op.modelo.version === 'v3', `al arrancar pide los pesos una vez (${pesos}) y los usa: ${jv.op.modelo && jv.op.modelo.version}`);
  ok(enviados.length === 2 && enviados.every((c) => c.modelo === 'v3' && c.elige === 0 && c.senales && c.senales.v === 1),
    `lo que manda lleva modelo ${enviados.map((c) => c.modelo)} y senales`);
  ok(log.some((l) => /opina con los pesos v3/.test(l)), 'el log dice con qué opina, una vez');
  // una hora después: los vuelve a pedir; un 503 no cambia nada, un 404 vuelve a la fórmula, un vacío también
  resp = () => { throw new Error('/avisos/jurado-pesos 503'); };
  await jv.vuelta(T0 + 200000 + 1000); await new Promise((r) => setImmediate(r));
  ok(pesos === 1, 'antes de la hora no los vuelve a pedir');
  pesos = 0;
  resp = () => { pesos++; throw new Error('/avisos/jurado-pesos 503'); };
  const pedirViejo = jv.pedir;
  jv.pedir = async (ruta, c) => (ruta === '/avisos/jurado-pesos' ? resp() : pedirViejo(ruta, c));
  await jv.vuelta(T0 + 3600e3 + 2000); await new Promise((r) => setImmediate(r));
  ok(pesos === 1 && jv.op.modelo.version === 'v3', 'a la hora los vuelve a pedir; el Worker caído (503) no le saca los pesos');
  resp = () => { throw new Error('/avisos/jurado-pesos 404'); };
  await jv.vuelta(T0 + 2 * 3600e3 + 3000); await new Promise((r) => setImmediate(r));
  ok(jv.op.modelo === null, 'sin pesos en el Worker (404): la fórmula');
  resp = () => ({ version: 'v4', features: ['reac'], pesos: [1] });
  await jv.vuelta(T0 + 3 * 3600e3 + 4000); await new Promise((r) => setImmediate(r));
  const v4 = jv.op.modelo && jv.op.modelo.version;
  resp = () => ({});
  await jv.vuelta(T0 + 4 * 3600e3 + 5000); await new Promise((r) => setImmediate(r));
  ok(v4 === 'v4' && jv.op.modelo === null, 'una versión nueva entra sola a la hora; una respuesta vacía vuelve a la fórmula');
  let reventó = false;
  const jv4 = new J.JuradoVivo({ grabaciones: () => [], pedir: () => { throw new Error('sync'); }, anotar: () => {} });
  try { await jv4.vuelta(); await jv4.pedirPesos(); } catch (e) { reventó = true; }
  ok(!reventó && jv4.op.modelo == null, 'un pedir que revienta de una (sin promesa) tampoco tira nada');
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
      if (ruta === '/avisos/jurado-pesos') throw new Error('/avisos/jurado-pesos 404');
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
function reproducir(e, op = {}, sal = null) {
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
    const cs = s.paso({ ms: t * 1000, reloj: t * 1000, habla: verH(t * 1000), musica: verM(t * 1000), bs: lista });
    if (sal) for (const c of cs) sal.push(c);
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
// 📸 lo que mandaba la fórmula ANTES de que ULAYA aprendiera (13/12/2026): cada cuerpo de las 28 batallas grabadas, sin
// `senales` ni `modelo`. Sin pesos, lo de hoy tiene que dar EXACTAMENTE esto. `JURADO_FOTO=1` lo vuelve a sacar (sólo si
// la fórmula cambia a propósito)
const FOTO = path.join(AQUI, 'jurado_formula_esperado.json');
const VIEJAS = ['tipo', 'g', 'lados', 'elige', 'conf', 'por', 'turnos', 't_fin', 't', 'llave', 'ronda'];
const soloViejo = (c) => Object.fromEntries(VIEJAS.filter((k) => k in c).map((k) => [k, c[k]]));
if (process.env.JURADO_FOTO && fs.existsSync(ARCH)) {
  const set = JSON.parse(fs.readFileSync(ARCH, 'utf8'));
  const foto = set.eventos.map((e) => { const sal = []; reproducir(e, {}, sal); return { ev: e.ev, cuerpos: sal.map(soloViejo) }; });
  fs.writeFileSync(FOTO, JSON.stringify({ v: 1, nota: 'lo que mandaba la fórmula de jurado.js antes de los pesos (13/12/2026)', eventos: foto }) + '\n');
  console.log(`📸 ${FOTO}: ${foto.reduce((s, x) => s + x.cuerpos.length, 0)} cuerpos`);
}
if (fs.existsSync(ARCH)) {
  const set = JSON.parse(fs.readFileSync(ARCH, 'utf8'));
  const r = informe(set, 'grabaciones de verdad (jurado_grabadas.json)');
  // 🧠 sin pesos, EXACTAMENTE lo de antes; y cada envío con sus señales completas y coherentes
  const foto = fs.existsSync(FOTO) ? JSON.parse(fs.readFileSync(FOTO, 'utf8')) : null;
  ok(!!foto, 'está jurado_formula_esperado.json (lo de la fórmula antes de los pesos)');
  let iguales = 0, total = 0, distintos = 0, malas = [], conBeat = 0, bats = new Set(), maxLargo = 0;
  set.eventos.forEach((e, i) => {
    const sal = [];
    reproducir(e, {}, sal);
    const antes = foto ? foto.eventos[i].cuerpos : [];
    total += Math.max(sal.length, antes.length);
    for (let k = 0; k < Math.max(sal.length, antes.length); k++) {
      if (sal[k] && antes[k] && JSON.stringify(soloViejo(sal[k])) === JSON.stringify(antes[k])) iguales++; else distintos++;
    }
    for (const c of sal) {
      const S = c.senales;
      bats.add(e.ev + '|' + JSON.stringify(c.lados));
      maxLargo = Math.max(maxLargo, JSON.stringify(c).length);
      const q = S && S.lados.map((l) => Object.values(l.quienes).reduce((a, b) => a + b, 0));
      const bien = S && S.v === 1 && c.modelo === 'formula' && S.lados.length === c.lados.length && S.dur_s > 0
        && S.lados.every((l, k) => CLAVES.every((x) => x in l) && l.reac === c.por[k] && l.turnos === c.turnos[k]
          && l.reac_fieles + l.reac_neutros === l.reac && (Object.keys(l.quienes).length >= J.QUIENES_MAX || q[k] === l.reac)
          && l.reac_host === null && l.energia === null && l.rap_s > 0 && Number.isInteger(l.reac_rival) && l.reac_rival >= 0
          && (l.sobre_beat === null || (l.sobre_beat >= 0 && l.sobre_beat <= 1)))
        && S.oyentes >= new Set(S.lados.flatMap((l) => Object.keys(l.quienes))).size;
      if (!bien) malas.push(`${e.ev} ${c.tipo}`);
      if (S && S.lados.some((l) => l.sobre_beat !== null)) conBeat++;
    }
  });
  ok(foto && distintos === 0 && iguales === foto.eventos.reduce((s2, x) => s2 + x.cuerpos.length, 0),
    `sin pesos, EXACTAMENTE lo de antes: ${iguales} de ${total} envíos idénticos (tipo, a quién elige, conf, por, turnos, t_fin)`);
  ok(malas.length === 0, `senales completas y coherentes en los ${total} envíos de ${bats.size} batallas (reac = la cuenta de hoy, fieles + neutros = reac, quienes suma reac)${malas.length ? ': mal en ' + malas.slice(0, 5).join(', ') : ''}`);
  ok(maxLargo <= 8000, `el cuerpo más grande: ${maxLargo} caracteres (el Worker acepta 8.000); ${conBeat} envíos con beat (sobre_beat)`);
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
