// 🃏 La prueba de la tarjeta de crew: lo puro (bot/crew_carta.js) siempre, y el camino entero —borrador, revisión, aprobar,
// bajar de tier— sobre el objeto de verdad cuando hay `node:sqlite`. node bot/crew_carta_prueba.mjs
import * as C from './crew_carta.js';
import * as CW from './crews.js';
import { readFileSync } from 'node:fs';
import { anchoDe, pctPara } from '../web/src/ancho_letra.js';
import { aLaForma, alBorde, deLista } from '../web/src/forma.js';

let mal = 0, bien = 0;
const ok = (c, t) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t); } };
const copia = (x) => JSON.parse(JSON.stringify(x));
const TODO = { t: 6, u: 99 };

// ── las plantillas y el azar: lo que se ofrece tiene que valer ──
const plan = Object.keys(C.PLANTILLAS), pal = Object.keys(C.PALETAS);
ok(plan.every((p) => pal.every((q) => { const c = C.desdePlantilla(p, q); c.frase = 'Rimas que pesan'; return C.cartaValida(c).carta && !C.cerradas(c, { t: 0, u: 0 }).length; })),
  'cada plantilla con cada paleta vale, y no trae nada cerrado para una crew en Bronce');
ok(plan.every((p) => C.abierto('silueta', C.PLANTILLAS[p].silueta, { t: 0, u: 0 })), 'ni una silueta cerrada');
let s = 7; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
let azarMal = 0;
for (let i = 0; i < 500; i++) { const m = { t: i % 7, u: i % 14 }; const c = C.alAzar(m, azar); if (!C.cartaValida(c).carta || C.cerradas(c, m).length) azarMal += 1; }
ok(!azarMal, 'quinientas al azar: todas valen y ninguna usa algo que la crew no abrió (' + azarMal + ' mal)');

// ── la validación ──
const base = C.desdePlantilla('clasica', 'liga');
const cambia = (f) => { const c = copia(base); f(c); return C.cartaValida(c); };
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b), vale = (c) => !!c && !!C.cartaValida(c).carta;
ok(igual(C.cartaValida(Object.assign(copia(base), { malo: '<script>', quien: 1 })).carta, C.cartaValida(base).carta) && igual(C.cartaValida(copia(C.cartaValida(base).carta)).carta, C.cartaValida(base).carta), 'lo que venga de más se pierde, y limpiar dos veces da lo mismo');
ok(cambia((c) => { c.silueta = 'constructor'; }).error && cambia((c) => { c.efecto = '__proto__'; }).error && cambia((c) => { c.a = 'red'; }).error === 'color' && cambia((c) => { c.molde = 'toString'; }).error && cambia((c) => { delete c.molde; }).error
  && C.cartaValida(null).error && C.cartaValida([]).error && cambia((c) => { c.fuerza = 9; }).error && cambia((c) => { c.escena = 'https://x.com/a.png'; }).error && cambia((c) => { c.velo = 0; }).error, 'lo que no está en el catálogo no pasa');
ok(cambia((c) => { c.texto = '202024'; }).error === 'no_se_lee' && cambia((c) => { c.fondo = 'partido'; c.b = 'f6f6f6'; }).error === 'no_se_lee' && cambia((c) => { c.fondo = 'liso'; c.b = 'f6f6f6'; }).carta,
  'la letra se lee en los dos fondos, si se ven los dos');
ok(C.fraseCarta('Entra a discord.gg/abc') === null && C.fraseCarta('mira algo.com ya') === null && C.fraseCarta('hola @everyone') === null && C.fraseCarta('x'.repeat(61)) === null
  && C.fraseCarta('  Del barrio   pa’l mundo ') === 'Del barrio pa’l mundo' && C.fraseCarta('') === '', 'la frase, sin links ni menciones');

// ── 🧱 la plantilla manda (27/12/2026): se guarda qué se eligió, nunca dónde va ──
{ const m = cambia((c) => { c.piezas.logo = { x: 9, y: 9, t: 'x', lado: 'der' }; c.piezas.ovr.t = 'x'; delete c.piezas.foto; c.suyas = { cuales: ['mw'], forma: 'doble' }; });
  ok(m.carta && igual(m.carta, C.cartaValida(base).carta), 'mandar posiciones, tamaños o cifras a mano no cambia nada: salen de la plantilla'); }
ok(cambia((c) => { c.turnos = [['ovr', 'ovr'], c.turnos[1]]; }).cual === 'turnos' && cambia((c) => { c.turnos = [['ovr', 'foto'], c.turnos[1]]; }).cual === 'turnos' && cambia((c) => { c.turnos = []; }).cual === 'turnos'
  && cambia((c) => { c.filas = [0, 0]; }).cual === 'filas' && cambia((c) => { c.filas = [0]; }).cual === 'filas' && cambia((c) => { c.vueltas = [2]; }).cual === 'vueltas' && cambia((c) => { c.vueltas = 'si'; }).cual === 'vueltas'
  && cambia((c) => { c.huecos = ['gente', 'rol']; }).cual === 'huecos' && cambia((c) => { c.huecos = ['sigla', 'sigla']; }).cual === 'huecos' && cambia((c) => { c.huecos = ['logo', '']; }).cual === 'huecos' && cambia((c) => { c.huecos = ['constructor', '']; }).cual === 'huecos', 'un cambio que la plantilla no trae no pasa');
// TODAS: cada orden, cada vuelta, en cada forma, y lo que cabe en cada hueco
{ const perm = (xs) => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => perm(xs.filter((_, j) => j !== i)).map((r) => [x, ...r]))), prod = (xss) => xss.reduce((a, xs) => a.flatMap((x) => xs.map((y) => [...x, y])), [[]]);
  let n = 0; const malas = [], lentas = [];
  for (const p of plan) {
    const c = C.desdePlantilla(p, 'liga'), H = C.huecosDe(c);
    for (const turnos of prod(c.turnos.map(perm))) for (const filas of perm(c.filas)) for (const vueltas of prod(c.vueltas.map(() => [0, 1]))) {
      for (const silueta of Object.keys(C.SILUETAS)) { n += 1; const x = C.armar({ ...c, turnos, filas, vueltas, silueta }); if (C.problemas(x).length || C.OBLIGATORIAS.some((q) => !x.piezas[q])) malas.push(p + '>' + silueta); }
      const x = C.armar({ ...c, turnos, filas, vueltas });
      for (const h of H) for (const q of h.puede) { const y = C.llenar(q === 'frase' ? { ...x, frase: 'Rimas que pesan' } : x, h.i, q); if (!vale(y)) lentas.push(p + ':h' + h.i + ':' + q); }
    }
  }
  ok(!malas.length, 'cada orden posible de cada plantilla, en cada forma: nada encimado, cortado ni tapando la cara (' + n + ', mal ' + malas.slice(0, 4) + ')');
  ok(!lentas.length, 'y con cualquier pieza en cada lugar libre (' + lentas.slice(0, 4) + ')'); }
{ let pares = 0, rotas = 0, idas = 0;
  for (const p of plan) { const c = C.desdePlantilla(p, 'liga'), antes = JSON.stringify(c), qs = Object.keys(c.piezas);
    for (const a of qs) for (const b of C.cambiaCon(c, a)) { pares += 1; const x = C.intercambiar(c, a, b); if (!vale(x) || igual(x.piezas, c.piezas) || Object.keys(x.piezas).sort().join() !== qs.slice().sort().join()) rotas += 1; if (!C.cambiaCon(c, b).includes(a) || !igual(C.intercambiar(x, a, b).piezas, c.piezas)) idas += 1; }
    if (JSON.stringify(c) !== antes) rotas += 1; if (qs.filter((q) => C.cambiaCon(c, q).length).length < 3) rotas += 1; }
  ok(pares > 100 && !rotas && !idas, 'cambiar dos de lugar no pierde ninguna, no toca la de antes y hacerlo otra vez vuelve atrás (' + pares + ' pares, ' + rotas + ' rotas, ' + idas + ' sin vuelta)'); }
{ const x = C.intercambiar(base, 'ovr', 'logo');
  ok(x.piezas.logo.y < x.piezas.ovr.y && base.piezas.ovr.y < base.piezas.logo.y && C.intercambiar(base, 'logo', 'logo') === null && C.intercambiar(base, 'logo', 'nombre') === null && C.intercambiar(base, 'logo', 'frase') === null, 'las del mismo turno se cambian; las otras, no');
  const v = C.darVuelta(base, 'foto'); ok(v.piezas.foto.x === 0 && v.piezas.ovr.x === 9 && igual(C.darVuelta(v, 'ovr').piezas, base.piezas) && C.darVuelta(base, 'suyas') === null, 'dar vuelta una parte, y de vuelta a como estaba');
  const po = C.desdePlantilla('portada', 'liga'), y = C.intercambiar(po, 'ovr', 'logo'); ok(y.piezas.logo.piel === 'bloque' && y.piezas.ovr.piel !== 'redondo' && y.piezas.logo.x === 0, 'el lugar guarda su placa: el que entra se viste como el que salió'); }
{ const c = C.desdePlantilla('equipo', 'liga'); ok(C.llenar(c, 0, '') === null && C.llenar(c, 0, 'frase') === null && vale(C.llenar({ ...c, frase: 'Rimas que pesan' }, 0, 'frase')) && C.llenar(c, 0, 'cifras').cifras.cuales.join() === 'puntos,gente'
    && cambia((d) => { Object.assign(d, copia(C.llenar(c, 0, 'cifras'))); d.cifras.cuales = ['puntos', 'gente', 'dias', 'letra', 'eventos']; }).cual === 'cifras' && !C.llenar(C.llenar(c, 0, 'cifras'), 0, 'gente').cifras.cuales.length, 'el lugar de los compañeros no queda vacío, y las cifras de la crew entran las que caben');
  ok(!C.llenar(base, 0, '').piezas.pais && C.llenar(base, 0, 'rol') === null && C.llenar(base, 0, 'sigla').piezas.sigla && C.huecosDe(base)[0].puede.join() === 'rango,pais,sigla,puesto', 'un lugar libre se vacía o se llena con lo que entra ahí, sin repetir');
  const f = C.cartaValida({ ...C.llenar({ ...c, frase: 'Rimas' }, 0, 'frase'), frase: '' }); ok(f.error || !f.carta.piezas.frase, 'sin frase no hay lugar para la frase'); }
ok(vale(C.vestir(base, 'rapero', { piel: 'cinta' })) && C.vestir(base, 'rapero', { piel: 'redondo' }) === null && C.vestir(base, 'rapero', { piel: 'pleno' }) === null && C.vestir(base, 'nombre', { piel: 'papel' }) === null && C.vestir(base, 'suyas', { piel: 'papel' }) === null
  && C.vestir(base, 'logo', { tinta: 'texto' }) === null && cambia((c) => { c.ropa = { logo: { piel: 'constructor' } }; }).error && cambia((c) => { c.ropa = { suyas: { piel: 'pleno' } }; }).error, 'cómo va puesta cada pieza: sólo lo que esa plantilla lleva');
{ const una = C.vestir(base, 'ovr', { piel: 'papel' }), dos = C.vestir(una, 'rapero', { piel: 'cinta' }); ok(vale(dos) && C.vestir(dos, 'rol', { piel: 'bloque' }) === null && C.vestir(dos, 'rapero', { piel: 'suelta' }) && cambia((c) => { c.ropa = { ovr: { piel: 'papel' }, rapero: { piel: 'cinta' }, rol: { piel: 'bloque' } }; }).error === 'placas', 'hasta dos placas sumadas, en la página y en el servidor'); }
{ const a = C.caja(base, 'logo'), fon = C.desdePlantilla('mural', 'liga'), n = C.caja(fon, 'nombre'); ok(C.queHay(base, a.x + 1, a.y + 1) === 'logo' && C.queHay(base, 0.5, 13.5) === '' && C.queHay(fon, 0.5, 8.5) === 'logo' && C.queHay(fon, 1, n.y + 0.5) === 'nombre' && C.enCuadros(150, 219).join() === '6,8', 'qué pieza se está tocando'); }
ok(plan.every((p) => C.vaCon(p, 'marco', C.PLANTILLAS[p].marco || 'fino')) && !C.vaCon('portada', 'marco', 'talon') && cambia((c) => { c.marco = 'talon'; }).cual === 'marco', 'la línea de corte es sólo de la Entrada');
// 🏷️ el TAG va en todas: el Líder elige el lugar y la forma (27/12/2026)
{ const { tag, ...sin } = copia(base), FT = Object.keys(C.FORMAS_TAG), LT = Object.keys(C.LUGARES_TAG);
  ok(tag && igual(C.cartaValida(sin).carta.tag, tag) && cambia((c) => { c.tag = { lugar: 'foto', forma: 'constructor' }; }).cual === 'tag' && cambia((c) => { c.tag = { lugar: 'toString', forma: 'cinta' }; }).cual === 'tag'
    && cambia((c) => { c.tag = null; }).cual === 'tag', 'el TAG no se puede sacar, y sin decir nada va donde lo pone la plantilla');
  const pocos = [], chicos = [], malos = [], vuelta = []; let n = 0;
  for (const p of plan) for (const silueta of Object.keys(C.SILUETAS)) for (const estilos of ['izq', 'der']) {
    const c0 = C.desdePlantilla(p, 'liga'), c = C.armar({ ...c0, silueta }), y = C.con1(c, 'estilos', estilos) || c, abre = LT.filter((l) => !C.tagCerrado(y, l)), q = p + '>' + silueta;
    if (!abre.length) pocos.push(q);
    for (const lugar of abre) { n += 1; const x = C.ponerTag(y, { lugar, forma: FT[n % FT.length] }), r = C.cajaTag(x, C.aireDe(x)), f = C.filaPuntos(x), a = C.aireDe(x);
      if (!vale(x) || !igual(C.cartaValida(x).carta.tag, x.tag)) malos.push(q + ':' + lugar);
      if (!r || r.w < C.TAG_MIN - 1 || r.y < 0 || r.y + r.h > C.ALTO) chicos.push(q + ':' + lugar);
      if (!(f[2] > 60 && f[0] >= 0 && f[0] + f[2] <= C.ANCHO && f[1] > 40 && f[1] < C.ALTO) || (r.y < f[1] + 5 && r.y + r.h > f[1] - 5 && r.x < f[0] + f[2] && r.x + r.w > f[0])) malos.push(q + ':' + lugar + ' puntos');
      const e = C.caja(x, 'ovr'), z = C.enPixeles(e, a), m = C.enCuadros(z.x + 1, z.y + 1, a); if (Math.abs(m[0] - e.x) > 0.6 || Math.abs(m[1] - e.y) > 0.6) vuelta.push(q + ':' + lugar); }
  }
  ok(!pocos.length, 'en cada plantilla y cada forma hay por lo menos un lugar para el TAG (' + pocos.slice(0, 4) + ')');
  ok(n > 300 && !malos.length && !chicos.length, 'en cada lugar abierto se guarda, entra entero y los puntos de un efecto no lo pisan (' + n + ', mal ' + malos.concat(chicos).slice(0, 4) + ')');
  ok(!vuelta.length, 'y el dedo sigue tocando la pieza que se ve, con el TAG de por medio (' + vuelta.slice(0, 4) + ')');
  // los colores los pone el nivel, y son los de la Temporada: si allá cambian, acá se nota
  const css = readFileSync(new URL('../01_Temporada/normal_v3.css', import.meta.url), 'utf8'), jsx = readFileSync(new URL('../web/src/crewcarta.jsx', import.meta.url), 'utf8');
  const tono = jsx.split('const TAG_COL = {')[1].split('\n')[0], falta = ['t1', 't2', 't3'].filter((k) => { const xs = tono.split(k + ': [')[1].split(']')[0].match(/#[0-9A-F]{6}/gi), de = css.split('.c-band.' + k + '{')[1].split('}')[0].toUpperCase(); return xs.length !== 5 || !xs.slice(0, 4).every((h) => de.includes(h.toUpperCase())); });
  // 📏 el ancho de un nombre es el de sus letras (medido en Chromium con la misma fuente), no un promedio: «VANDU» se salía
  const mide = [['MAKMAH', 62, 0.583], ['SNOW', 62, 0.568], ['MAKMAH', 125, 1.043], ['OKAM', 100, 0.853], ['ROMEO', 78, 0.67]].filter(([n, p, w]) => Math.abs(anchoDe(n, p) / n.length - w) > 0.012);
  ok(!mide.length && anchoDe('É', 62) === anchoDe('E', 62) && anchoDe('ж', 62) >= anchoDe('W', 62) && [40, 90, 160, 400].every((w) => { const p = pctPara('VANDU', w, 40); return p >= 62 && p <= 125 && (p === 62 || anchoDe('VANDU', p) * 40 <= w + 0.5); }),
    'un nombre se mide letra por letra', JSON.stringify(mide));
  // el gris (t4) no: allá es una placa translúcida y acá es sólida, porque abajo puede haber cualquier fondo
  ok(!falta.length, 'los colores del TAG son los de la Temporada (' + falta + ')'); }
// 🐉 el dragón de Under Legends va en todas y no se puede sacar (30/12/2026)
{ const perm = (xs) => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => perm(xs.filter((_, j) => j !== i)).map((r) => [x, ...r]))), prod = (xss) => xss.reduce((a, xs) => a.flatMap((x) => xs.map((y) => [...x, y])), [[]]);
  const pisa = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01, sin = [], mal = []; let n = 0;
  const mira = (x, q) => { n += 1; const u = C.cajaUL(x), M = C.aireDe(x); if (!u) { sin.push(q); return; }
    if (u.w !== C.UL_ANCHO || u.h !== C.UL_ALTO || u.x < 10 || u.y < 10 || u.x + u.w > C.ANCHO - 10 || u.y + u.h > C.ALTO - 10) mal.push(q + ' afuera');
    for (const k of Object.keys(x.piezas)) { if (k === 'foto' || x.piezas[k].t === 'fondo') continue; if (pisa(u, C.enPixeles(C.caja(x, k), M))) mal.push(q + ' tapa ' + k); }
    if (x.piezas.foto.t === 'fondo' && pisa(u, C.enPixeles(C.CARA, M))) mal.push(q + ' tapa la cara');
    if (pisa(u, C.cajaTag(x, M))) mal.push(q + ' tapa el TAG'); if (pisa(u, { x: x.estilos === 'izq' ? 0 : C.ANCHO - 23, y: C.ESTILOS_ZONA[0], w: 23, h: C.ESTILOS_ZONA[1] - C.ESTILOS_ZONA[0] })) mal.push(q + ' tapa los estilos'); };
  for (const p of plan) { const c = C.desdePlantilla(p, 'liga');
    // con los lugares libres llenos es donde menos queda
    let lleno = c; for (const h of C.huecosDe(c)) for (const k of h.puede) { const y = C.llenar(lleno, h.i, k); if (y && y.huecos[h.i]) { lleno = y; break; } }
    for (const silueta of Object.keys(C.SILUETAS)) {
      for (const turnos of prod(c.turnos.map(perm))) for (const filas of perm(c.filas)) for (const vueltas of prod(c.vueltas.map(() => [0, 1]))) mira(C.armar({ ...lleno, turnos, filas, vueltas, silueta }), p + '>' + silueta);
      for (const e of ['izq', 'der']) { const x = C.armar({ ...lleno, silueta }), y = C.con1(x, 'estilos', e) || x; for (const lugar of Object.keys(C.LUGARES_TAG)) if (!C.tagCerrado(y, lugar)) mira(C.ponerTag(y, { lugar }), p + '>' + silueta + ':' + lugar); }
    } }
  ok(n > 5000 && !sin.length, 'el dragón tiene lugar en cada orden, cada forma y cada TAG (' + n + ', sin lugar ' + sin.slice(0, 4) + ')');
  ok(!mal.length, 'y no tapa ni una pieza, ni la cara, ni el TAG, ni los estilos, ni se corta (' + mal.length + ': ' + mal.slice(0, 4) + ')');
  // 🎯 derechos: el dragón debajo del logo va en su mismo centro, y el logo centrado debajo del OVR también, tenga o no estilos
  const eje = [], est = []; let pares = 0;
  for (const p of plan) { const c = C.desdePlantilla(p, 'liga'); for (const silueta of Object.keys(C.SILUETAS)) for (const turnos of prod(c.turnos.map(perm))) for (const estilos of ['izq', 'der']) {
    const x = C.armar({ ...c, turnos, silueta, estilos }), M = C.aireDe(x), q = p + '>' + silueta + ':' + estilos; if (x.piezas.logo.t === 'fondo') continue;
    const o = C.enPixeles(C.caja(x, 'ovr'), M), b = C.enPixeles(C.caja(x, 'logo'), M), centro = (r) => r.x + r.w / 2, u = C.cajaUL(x), l0 = C.cajaLogo(x, M);
    if (u.en === 'logo') { pares += 1; const de = [l0.x + l0.lado / 2, centro(o)].map((v) => Math.abs(u.x + u.w / 2 - v)); if (Math.min(...de) > 0.01) eje.push(q + ' dragón'); }
    for (const hasta of [195, 244, 293]) { const l = C.cajaLogo(x, M, hasta), z = { x: x.estilos === 'izq' ? 0 : C.ANCHO - 23, y: C.ESTILOS_ZONA[0], w: 23, h: hasta - C.ESTILOS_ZONA[0] };
      if (l.lado < 36 || pisa({ x: l.x, y: l.y, w: l.lado, h: l.lado }, z)) est.push(q + ' ' + Math.round(l.lado));
      if (x.piezas.ovr.lado === 'centro' && x.piezas.logo.lado === 'centro' && Math.min(b.y + b.h, o.y + o.h) <= Math.max(b.y, o.y) + 1 && Math.abs(centro(o) - centro(b)) < 20) { pares += 1; if (Math.abs(l.x + l.lado / 2 - centro(o) - C.correOVR(x, M, hasta)) > 0.01 || Math.abs(C.correOVR(x, M, hasta)) > 12) eje.push(q + ' logo'); } } } }
  ok(pares > 300 && !eje.length, 'el OVR, el logo y el dragón que van uno debajo del otro comparten el centro (' + pares + ', corridos ' + eje.length + ': ' + eje.slice(0, 4) + ')');
  ok(['bajo', 'sobre', 'abajo'].every((lugar) => { const x = C.ponerTag(C.desdePlantilla('entrada', 'liga'), { lugar }); return Math.abs(C.lineaCorte(x) - 298) < 2; }) && Object.keys(C.SILUETAS).every((silueta) => { const x = C.armar({ ...C.desdePlantilla('entrada', 'liga'), silueta }), l = C.lineaCorte(x), M = C.aireDe(x);
    return Object.keys(x.piezas).filter((k) => k !== 'foto').every((k) => { const b = C.enPixeles(C.caja(x, k), M); return b.y > l - 1 || b.y + b.h < l + 1; }); }), 'la línea de corte de la Entrada pasa por sus mordiscos y no tacha ninguna pieza');
  ok(!est.length, 'y el logo no queda debajo de los estilos ni demasiado chico (' + est.length + ': ' + est.slice(0, 4) + ')');
  const r = C.cartaValida({ ...copia(base), ul: false, dragon: null }); ok(r.carta && igual(r.carta, C.cartaValida(base).carta), 'mandar «sin dragón» no hace nada: no se guarda, así que no se puede sacar');
  const jsx = readFileSync(new URL('../web/src/crewcarta.jsx', import.meta.url), 'utf8'); ok(/\{piezas\}\{tag\}\{dragon\}/.test(jsx) && jsx.includes('href="/ul-blanco.png"'), 'y la página lo dibuja siempre, en blanco'); }
// ✂️ los efectos de la Tienda siguen la forma de la tarjeta (web/src/forma.js)
{ const recta = [[0, 0], [300, 0], [300, 438], [0, 438]], malas = [];
  ok(igual(alBorde(recta, 0, 70), [0, 70]) && igual(alBorde(recta, 50, 0), [50, 0]) && igual(alBorde(recta, 50, 70), [50, 70]) && deLista(null) === null && deLista([1, 2]) === null && igual(deLista([0, 0, 9, 0, 9, 9]), [[0, 0], [9, 0], [9, 9]]), 'en la rectangular no se mueve nada');
  const M = '<svg viewBox="-10 -10 120 166"><rect class="ta-corriente" x="0" rx="5"/><g transform="translate(0,140)"/></svg>';
  ok(aLaForma(M, null) === M && aLaForma('<i/>', recta) === '<i/>' && Object.values(C.SILUETAS).every((s) => { const x = aLaForma(M, s); return x.includes('<path class="ta-corriente" d="M') && !/NaN|undefined/.test(x); }), 'la corriente recorre el contorno de cada forma');
  for (const [k, s] of Object.entries(C.SILUETAS)) for (const [x, y] of [[0, 5], [0, 73], [0, 140], [100, 5], [100, 73], [100, 140], [30, 0], [50, 0], [70, 0], [30, 146], [50, 146], [70, 146]]) {
    const [a, b] = alBorde(s, x, y).map((v) => v * 3), d = Math.min(...s.map((p, i) => { const q = s[(i + 1) % s.length], vx = q[0] - p[0], vy = q[1] - p[1], u = Math.max(0, Math.min(1, ((a - p[0]) * vx + (b - p[1]) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(a - p[0] - vx * u, b - p[1] - vy * u); }));
    if (!(d < 6)) malas.push(k + ' ' + x + ',' + y + ' a ' + Math.round(d)); }
  ok(!malas.length, 'y lo que nace en un borde queda sobre el borde de esa forma (' + malas.slice(0, 5) + ')'); }
// 🎭 los estilos de juego, de un lado o del otro
{ const g = (p, f) => { const x = C.desdePlantilla(p, 'liga'); return f ? C.darVuelta(x, f) : x; }, i = C.con1(base, 'estilos', 'izq');
  ok(base.estilos === 'der' && i.estilos === 'izq' && C.cartaValida(i).carta.estilos === 'izq' && cambia((c) => { c.estilos = 'medio'; }).cual === 'estilos', 'los estilos van a la derecha o a la izquierda, y nada más');
  ok(C.ladoCerrado(g('persiana'), 'izq') === 'suyas' && !C.ladoCerrado(g('persiana'), 'der') && g('persiana', 'suyas').estilos === 'izq' && C.con1(g('persiana', 'suyas'), 'estilos', 'der').estilos === 'izq' && g('lateral', 'suyas').estilos === 'izq' && g('tribuna', 'nombre').estilos === 'izq',
    'la columna de un lado cierra ese lado: al darla vuelta, los estilos se pasan solos');
  ok(plan.every((p) => { const x = C.desdePlantilla(p, 'liga'); return !C.ladoCerrado(x, x.estilos) && [0, 1].every((v) => { const y = C.armar({ ...x, vueltas: x.vueltas.map(() => v) }); return !C.ladoCerrado(y, y.estilos); }); }), 'y nunca quedan los dos cerrados'); }
// 💡 las sugerencias
{ const malas = []; let hay = 0; for (const p of plan) for (const m of [{ t: 0, u: 0 }, { t: 6, u: 14 }]) for (const tanda of [0, 1, 2]) { const c = C.desdePlantilla(p, 'mar'), xs = C.sugerencias(c, m, tanda); hay = Math.max(hay, xs.length);
    if (xs.length < 6 || new Set(xs.map((x) => x.nombre)).size < 6 || xs.some((x) => !vale(x.carta) || C.cerradas(x.carta, m).length || x.carta.molde !== p || x.carta.a !== c.a || igual(x.carta, c))) malas.push(p + ':' + m.u + ':' + tanda + ':' + xs.length); }
  ok(hay === 6 && !malas.length, 'seis maneras distintas de armarla, con su plantilla, sus colores y sólo lo que la crew abrió (' + malas.slice(0, 5) + ')');
  const c = C.desdePlantilla('portada', 'mar'); ok(igual(C.sugerencias(c, TODO), C.sugerencias(c, TODO)) && !igual(C.sugerencias(c, TODO), C.sugerencias(c, TODO, 1)), 'las mismas para la misma tarjeta, y otras si se piden'); }
ok(C.con1(C.desdePlantilla('portada', 'liga'), 'fondo', 'aspa').escena === 'ninguna' && C.avisoDe(C.desdePlantilla('portada', 'liga'), 'fondo') && !C.avisoDe(base, 'fondo'), 'elegir un fondo quita la escena, y se avisa antes');
// una sola cosa fuerte detrás, y colores que se leen
ok(cambia((c) => { c.escena = 'plaza'; c.velo = 3; c.fuerza = 3; }).carta.fuerza === 1, 'con una escena, la textura va suave');
{ const malos = ['e41373', '000000', 'ffffff', '808080', 'ffff00', '0000ff', '00ff00', 'ff0000', '7a7a00', '123456', 'c0ffee', '6b4423'].flatMap((h) => Object.entries(C.deUnColor(h)).flatMap(([k, p]) => plan.filter((m) => C.noSeLee(C.desdePlantilla(m, p)).length || !vale(C.desdePlantilla(m, p))).map((m) => h + ' ' + k + ' ' + m)));
  ok(!malos.length, 'de cualquier color salen cuatro juegos que se leen en todas las plantillas (' + malos.length + ': ' + malos.slice(0, 5) + ')'); }
ok(pal.every((q) => Object.keys(C.ESCENAS).every((e) => !C.noSeLee(C.con1(C.desdePlantilla('portada', q), 'escena', e)).length)), 'con cualquier escena y cualquier paleta la letra se lee');

// ── es de cada rapero (27/12/2026) ──
ok(plan.every((p) => ['m', 'a', 'l', 'g', 'q', 'x', 'fondo'].includes(C.PLANTILLAS[p].piezas.foto.t) && C.desdePlantilla(p, 'liga').suyas.cuales.join() === C.SEIS.join()), 'en todas las plantillas están su foto y las seis de la Temporada');
const dosB = C.llenar(C.desdePlantilla('equipo', 'liga'), 0, 'cifras');
ok(C.rotulo(dosB, 'cifras', 'puntos') === 'Puntos crew' && C.rotulo(dosB, 'cifras', 'gente') === 'Gente' && C.rotulo(dosB, 'suyas', 'puntos') === 'PTS', 'los puntos de la crew y los suyos no se confunden');
ok(JSON.stringify(C.ROL_CARTA) === JSON.stringify(CW.ROL_NOMBRE) && C.DEL_RAPERO.every((q) => q in C.PIEZAS) && Object.keys(C.PIEZAS).every((q) => C.NOMBRE_PIEZA[q] && (C.PIEZAS[q] || C.BLOQUES[q])), 'los roles son los de la crew, y cada pieza tiene nombre y tamaño');
ok(pal.every((q) => plan.every((p) => !C.noSeLee(C.desdePlantilla(p, q)).length)), 'también sobre una foto cualquiera la letra se lee');

// ── las seis y los estilos, contra la Temporada de verdad (27/12/2026) ──
{ const fs = await import('node:fs'), lee = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  const st = lee('../01_Temporada/normal_v3.py').match(/st\s*=\s*\[\(pts[\s\S]*?'MW'\)/)[0];
  ok([...st.matchAll(/'([A-Z]+)'\)/g)].map((m) => m[1]).join() === C.SEIS.map((k) => C.SUYAS[k][0]).join(), 'las mismas seis siglas que la Temporada, en su orden');
  const py = lee('../comun/estilos_juego.py'), jsx = lee('../web/src/crewcarta.jsx'), n = (re, t) => (t.match(re) || [])[1];
  const [a, z] = n(/^BANDA = \((.*?)\)/m, py).split(',').map(Number), alto = (z - a - 6) / 3, y = [0, 1, 2].map((i) => Math.round((a + alto / 2 + i * (alto + 3)) * 10) / 10);
  ok(n(/EST_X = ([\d.]+)/, jsx) === n(/'temporada':\s*\{'borde': 5, 'x': ([\d.]+)/, py) && n(/EST_Y = \[(.*?)\]/, jsx) === y.join(', ') && Number(n(/EST_LADO = (\d+)/, jsx)) === Number(n(/^LADO = ([\d.]+)/m, py)), 'los estilos de juego van en el mismo lugar que en la Temporada');
  ok(Math.round(y[0] - 23) === C.ESTILOS_ZONA[0] && Math.abs(y[2] + 23 - C.ESTILOS_ZONA[1]) < 2, 'y su alto es el que cierra un lado'); }

// ── lo que se gana ──
const listas = { silueta: C.SILUETAS, fondo: C.FONDOS, escena: C.ESCENAS, textura: C.TEXTURAS_CARTA, marco: C.MARCOS, letra: C.LETRAS, efecto: C.EFECTOS };
ok(Object.entries(C.ABRE).every(([l, g]) => Object.entries(g).every(([k, p]) => listas[l][k] && (p.t || p.u) && !(p.t < 4))) && C.QUE_LISTAS.every((l) => C.opciones(l, TODO).every((x) => x.abierta && x.nombre)),
  'todo lo que se gana existe, tiene nombre y se puede abrir');
ok(C.leFalta('efecto', 'llamas', { t: 4, u: 11 }) === '1 semana unida más' && C.leFalta('marco', 'fuego', { t: 4, u: 0 }) === 'llegar a Leyenda' && C.leFalta('efecto', 'brillo', { t: 4, u: 2 }) === '', 'lo que falta, en palabras');
ok(C.proximo({ t: 4, u: 0 }).faltan === 2 && C.proximo({ t: 6, u: 50 }) === null, 'lo próximo que se abre');
const deMaestro = Object.assign(copia(base), { efecto: 'aura', marco: 'metal' });
ok(C.comoSeVe(deMaestro, { t: 4, u: 0 }).efecto === 'ninguno' && C.comoSeVe(deMaestro, { t: 4 }).marco === 'metal' && C.comoSeVe(deMaestro, { t: 3 }).marco === 'fino' && C.comoSeVe(deMaestro, { t: 5 }).efecto === 'aura' && deMaestro.efecto === 'aura',
  'al bajar de Maestro se apaga lo de Maestro, y al volver vuelve');
ok(C.abreTier(4).join() === 'Marco: Metal' && [5, 6].every((x) => C.abreTier(x).length) && [0, 1, 2, 3].every((x) => !C.abreTier(x).length), 'cada tier de Diamante para arriba abre algo, y se dice qué');

// ── la Temporada, en edición crew: su medida, el OVR y los cinco (27/12/2026) ──
ok(C.ANCHO === 300 && C.ALTO === 438 && Object.values(C.SILUETAS).every((ps) => Math.abs(Math.max(...ps.map((p) => p[1])) - 438) < 4), 'mide lo mismo que la Temporada, y cada forma llega hasta abajo');
ok(plan.every((p) => ['m', 'g', 'x'].includes(C.PLANTILLAS[p].piezas.ovr.t)), 'el OVR está en todas las plantillas, nunca más chico que en la Temporada');
{ const D = 86400000, g = (n, falta, ahora) => C.porGente(n, falta, ahora);
  ok(g(5, 0, 9 * D).prendida && g(5, 1, 99 * D).prendida && g(4, 0, 9 * D).prendida && g(4, D, 7 * D).prendida && !g(4, D, 8 * D).prendida && g(3, D, 2 * D).faltan === 2 && g(3, D, 2 * D).hasta === 8 * D, 'con cinco se ve; con menos, una semana, y se apaga'); }
{ const py = (await import('node:fs')).readFileSync(new URL('./crews_tiers.py', import.meta.url), 'utf8'); ok(Number((py.match(/^GENTE_TARJETA = (\d+)/m) || [])[1]) === C.MIN_GENTE, 'los cinco son los mismos en bot/crews_tiers.py'); }

// ── sobre el objeto ──
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el camino entero no se prueba');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...ps) { const st = db.prepare(String(q).trim()); if (/^\s*(SELECT|WITH)/i.test(q)) { const r = st.all(...ps); return { toArray: () => r }; } st.run(...ps); return { toArray: () => [] }; } };
  const campana = [], estado = {};
  const o = { sql, state: { storage: { transactionSync: (f) => f() } }, ajustes: () => ({}), leer: (k) => estado[k] || null, guardar: (k, v) => { estado[k] = v; }, cuentaCambio: () => true, saldo: () => 9000,
    aBandeja: (quien, clave, tipo, titulo, cuerpo, url) => campana.push({ quien, titulo, cuerpo, url }) };
  db.exec('CREATE TABLE tienda (id TEXT PRIMARY KEY, ref INTEGER, quien TEXT, monto INTEGER, t INTEGER)');
  db.exec('CREATE TABLE servidor (quien TEXT, temporada TEXT, sv TEXT, de TEXT, t INTEGER, fijo INTEGER)');
  db.exec('CREATE TABLE sigue (quien TEXT, a TEXT, t INTEGER, de TEXT)');
  db.exec('CREATE TABLE persona (k TEXT PRIMARY KEY, v TEXT NOT NULL, t INTEGER NOT NULL)');
  CW.crewTablas(sql); CW.crewTablas(sql);
  const llave = (accion) => CW.crewCartaCiclo(o, { accion });
  ok(llave('estado').on === false && llave('x').error && llave('prender').on === true, 'nace apagada, y se prende con la clave del ciclo');
  const id = (n) => String(7000000000 + n);
  const yo = (n, k, x) => CW.crewAccion(o, Object.assign({ quien: id(n), de: k, inicial: 9000, desde: 0 }, x.carta ? CW.validarCrew(x) : x));
  const pub = () => CW.crewsPublico(o).crews.find((c) => c.id === 'Los del Barrio');
  const tiers = (m, extra) => CW.crewTiersAvisar(o, Object.assign({ sem: '2026-12-21', nombres: [], cambios: [], meritos: m }, extra));
  const nueva = { accion: 'crear', nombre: 'Los del Barrio', sigla: 'LDB', desc: 'La crew de la prueba', entrada: 'abierta' };
  llave('apagar');
  ok(['esc:placa.micro.0e0e10.f2b705', 'esc:escudo.micro.123456.f6f6f6', 'esc:escudo.micro.e41373.f6f6f6.liso.punteado.0e0e10', 'esc:escudo.micro.e41373.f6f6f6~t-puntos']
    .every((escudo) => yo(1, 'ana', Object.assign({ escudo }, nueva)).error === 'escudo_pronto'), 'con la tarjeta apagada, el escudo sólo lleva las piezas de siempre');
  llave('prender');
  ok(yo(1, 'ana', Object.assign({ escudo: 'esc:escudo.micro.e41373.f6f6f6~o-corona' }, nueva)).error === 'adorno', 'una crew nueva no nace con adornos ganados');
  ok(yo(1, 'ana', Object.assign({ escudo: 'esc:placa.micro.0e0e10.f2b705~t-puntos,o-cinta' }, nueva)).ok && pub().logo === 'esc:placa.micro.0e0e10.f2b705.LDB~t-puntos,o-cinta', 'nace con textura y su sigla en la cinta');
  ok(yo(1, 'ana', { accion: 'nombre', nombre: 'Los del Barrio', sigla: 'DLB' }).ok && pub().logo.includes('.DLB~'), 'si cambia la sigla, cambia la de la cinta');
  db.prepare("INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES ('bea', 'Los del Barrio', 'colider', ?, 1)").run(id(2));
  ok(yo(2, 'bea', { accion: 'carta_guardar', carta: base }).error === 'rol', 'sólo el Líder la diseña');
  const lujo = Object.assign(copia(base), { efecto: 'brillo' });
  const g = yo(1, 'ana', { accion: 'carta_guardar', carta: lujo });
  ok(g.ok && g.cerradas.length === 1 && CW.crewMia(o, { quien: id(1), de: 'ana' }).carta.borrador.efecto === 'brillo' && !pub().carta, 'el borrador se guarda desde Bronce, con cosas cerradas, y no lo ve nadie más');
  ok(CW.crewMia(o, { quien: id(2), de: 'bea' }).carta === undefined, 'ni el Colíder ve el borrador');
  const falta5 = yo(1, 'ana', { accion: 'carta_enviar' });
  ok(falta5.error === 'carta_gente' && falta5.faltan === 3, 'con menos de cinco no se manda, y dice cuántos faltan');
  const entra = (k, n, pend = 0) => db.prepare("INSERT INTO crew_miembros (k, crew, rol, quien, desde, pend) VALUES (?, 'Los del Barrio', 'miembro', ?, 2, ?)").run(k, id(n), pend);
  entra('caro', 3); entra('dani', 4); entra('eli', 5, Date.now() + 5 * 86400000);
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).faltan === 1, 'quien no se verificó todavía no cuenta');
  db.exec("UPDATE crew_miembros SET pend = 0 WHERE k = 'eli'");
  ok(tiers({ 'Los del Barrio': [0, 0, 1], 'No Existe': [6, 6, 9], X: ['6', 1, 1] }).meritos === 1 && pub().mer.join() === '0,1', 'los méritos los manda el ciclo, sólo de crews que existen');
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).error === 'carta_cerrada', 'con algo cerrado no se manda');
  tiers({ 'Los del Barrio': [0, 0, 2] });
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).espera && !pub().carta, 'con dos semanas unidas, sí, aunque esté en Bronce: queda esperando y todavía no se ve');
  const enviada = CW.crewCartasDueno(o)[0];
  ok(enviada && enviada.carta.efecto === 'brillo' && !JSON.stringify(enviada).includes('70000000'), 'llega al Dashboard, sin ningún Discord ID');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: enviada.v - 1, si: true }).error === 'cambio', 'no se aprueba una que nadie vio');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: enviada.v }).error === 'motivo', 'para pedir un arreglo hay que decir cuál');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: enviada.v, motivo: 'Cambia la frase' }).ok && CW.crewMia(o, { quien: id(1), de: 'ana' }).carta.motivo === 'Cambia la frase'
    && CW.crewMia(o, { quien: id(1), de: 'ana' }).carta.borrador, 'el arreglo pedido le llega al Líder, con su borrador intacto');
  ok(yo(1, 'ana', { accion: 'carta_enviar' }).ok && yo(1, 'ana', { accion: 'carta_retirar' }).ok && !CW.crewCartasDueno(o).length && yo(1, 'ana', { accion: 'carta_enviar' }).ok, 'se puede retirar y volver a mandar: un arreglo no gasta el cambio');
  campana.length = 0;
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: CW.crewCartasDueno(o)[0].v, si: true }).ok && pub().carta.efecto === 'brillo' && campana.length === 5, 'aprobada: se ve, y se entera toda la crew');
  ok(campana.every((x) => x.url === '#/inventario' && x.cuerpo.includes('«De mi crew»')), 'y el aviso lleva al Inventario, que es donde cada quien la elige');
  ok(yo(1, 'ana', { accion: 'carta_enviar', carta: base }).error === 'carta_espera', 'cambiarla, una vez cada 30 días');
  // cuál muestra cada uno en el lugar de su Temporada
  const usa = (n, k, si) => yo(n, k, CW.validarCrew({ accion: 'carta_usar', si }));
  ok(pub().ed === undefined && usa(3, 'caro', true).usa === true && pub().ed.join() === 'caro', 'nadie la lleva hasta que la elige, y cada quien elige la suya');
  ok(usa(3, 'caro', false).usa === false && pub().ed === undefined && usa(9, 'zoe', true).error === 'sin_crew', 'se puede volver a la normal, y sin crew no hay cuál elegir');
  ok(CW.crewAccion(o, { accion: 'carta_usar', si: true, quien: id(9), de: 'zoe', mod_ok: 'Los del Barrio' }).error === 'accion' && !CW.MOD_ACCIONES.includes('carta_usar'), 'la moderación no elige por nadie');
  usa(3, 'caro', true); usa(5, 'eli', true);
  // 🖼️ la imagen para /card (`crew_img`): vale mientras la elija, siga en esa crew y la crew la tenga a la vista
  const S1 = '0123456789', B1 = 'Los del Barrio';
  ok(CW.crewImagenDe(o, 'caro') === '' && CW.crewImagenes(o, { caro: { crew: B1, sello: S1 + 'im' }, eli: { crew: 'Otra', sello: S1 }, dani: { crew: B1, sello: S1 },
    malo: { crew: B1, sello: '../x' }, feo: null }) === 3 && CW.crewImagenes(o, null) === 0 && CW.crewImagenes(o, []) === 0, 'se anotan las imágenes que llegan, y nada con un sello raro');
  ok(CW.crewImagenDe(o, 'caro') === S1 + 'im' && CW.crewImagenDe(o, 'eli') === '' && CW.crewImagenDe(o, 'dani') === '', '/card la usa: no la de otra crew ni la de quien no la eligió');
  ok(JSON.stringify(pub().im) === JSON.stringify({ caro: S1 + 'im' }) && pub().imt.caro > 0, 'y las listas de la página, las mismas');
  usa(3, 'caro', false);
  ok(CW.crewImagenDe(o, 'caro') === '' && pub().im === undefined, 'al volver a la normal deja de usarse al instante');
  usa(3, 'caro', true);
  ok(CW.crewImagenDe(o, 'caro') === S1 + 'im', 'y al elegirla otra vez, la imagen ya está');
  db.exec('UPDATE crews SET carta_t = carta_t - ' + (C.CAMBIO_MS + 1));
  ok(yo(1, 'ana', { accion: 'carta_enviar', carta: lujo }).error === 'carta_igual' && yo(1, 'ana', { accion: 'carta_enviar', carta: base }).ok && pub().carta.efecto === 'brillo', 'pasados los 30, sí; mientras se revisa se sigue viendo la de antes');
  const vigia = () => { campana.length = 0; CW.crewLimpiar(o); return campana; };
  // leer las crews también corre la pasada: se cuenta lo que avisó esa lectura
  const mira = () => { campana.length = 0; return pub(); };
  ok(!vigia().length && pub().carta, 'con cinco, el vigía no toca nada');
  db.exec("DELETE FROM crew_miembros WHERE k = 'eli'");
  ok(mira().carta && campana.length === 2 && campana[0].titulo.startsWith('⏳') && campana[0].cuerpo.includes('Falta 1 miembro') && pub().carta && !vigia().length, 'si bajan a cuatro se sigue viendo, y se le avisa una vez al Líder y al Colíder');
  const mia = CW.crewMia(o, { quien: id(1), de: 'ana' }).carta;
  ok(mia.faltan === 1 && mia.prendida && Math.abs(mia.hasta - Date.now() - C.PLAZO_MS) < 5000, 'el Líder ve cuántos faltan y hasta cuándo');
  ok(pub().ed.join() === 'caro', 'quien sale de la crew deja de mostrarla');
  db.exec('UPDATE crews SET carta_falta_t = carta_falta_t - ' + (C.PLAZO_MS + 1));
  ok(!mira().carta && campana.length === 2 && campana[0].titulo.includes('se apagó') && !vigia().length && db.prepare('SELECT carta FROM crews').get().carta, 'pasada la semana se apaga, avisa una vez y el diseño queda guardado');
  ok(CW.crewImagenDe(o, 'caro') === '' && pub().im === undefined, 'apagada, /card vuelve a la Temporada');
  ok(pub().ed.join() === 'caro' && usa(4, 'dani', true).error === 'carta_apagada' && usa(4, 'dani', false).ok, 'apagada no se puede elegir, y a quien la llevaba se le guarda');
  entra('eli', 5);
  ok(mira().carta.efecto === 'brillo' && campana.length === 2 && campana[0].titulo.includes('volvió') && !vigia().length && db.prepare('SELECT carta_falta_t AS f, carta_apagada AS a FROM crews').get().f === 0, 'al volver a ser cinco se prende la misma');
  ok(CW.crewImagenDe(o, 'caro') === S1 + 'im', 'y al prenderse sola, su imagen también vuelve');
  ok(pub().ed.join() === 'caro', 'quien la llevaba la vuelve a mostrar sola, y quien se fue y volvió empieza con la normal');
  // 🔌 apagarla no toca nada de lo guardado, y al prenderla vuelve igual
  const guardado = () => JSON.stringify([db.prepare('SELECT carta, carta_borr, carta_pend, carta_t FROM crews').all(), db.prepare('SELECT k, ed FROM crew_miembros ORDER BY k').all()]);
  ok(yo(1, 'ana', { accion: 'carta_guardar', carta: base }).ok && pub().carta && pub().im, 'antes de apagarla, se ve');
  const antes = guardado(), publica = JSON.stringify(pub().carta);
  db.exec("DELETE FROM crew_miembros WHERE k = 'eli'"); campana.length = 0;
  ok(llave('apagar').on === false && llave('estado').aprobadas === 1 && !pub().carta && pub().im === undefined && CW.crewsPublico(o).tj === undefined
    && CW.crewImagenDe(o, 'caro') === '' && CW.crewMia(o, { quien: id(1), de: 'ana' }).carta === undefined, 'apagada no se ve en la página, ni en /card, ni la encuentra su Líder');
  ok(['carta_guardar', 'carta_enviar', 'carta_retirar'].every((a) => yo(1, 'ana', { accion: a, ...(a === 'carta_retirar' ? {} : { carta: base }) }).error === 'carta_pronto')
    && usa(4, 'dani', true).error === 'carta_apagada', 'ni se diseña ni se elige');
  const pendT = db.prepare("SELECT carta_pend_t AS v FROM crews WHERE carta_pend != ''").get().v;
  ok(llave('estado').esperan === 1 && !CW.crewCartasDueno(o).length && CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', v: pendT, si: true }).error === 'carta_pronto', 'ni espera en el Dashboard');
  ok(!vigia().length && !db.prepare('SELECT carta_falta_t AS f FROM crews').get().f, 'y a quien le falta gente no le corre el plazo ni le llega un aviso');
  tiers({ 'Los del Barrio': [4, 4, 2] }, { nombres: ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante'], cambios: [['Los del Barrio', 3, 4]] });
  ok(campana.length === 4 && !campana[0].cuerpo.includes('tarjeta'), 'subir de tier se avisa sin hablar de la tarjeta');
  tiers({ 'Los del Barrio': [3, 4, 2] });
  entra('eli', 5);
  ok(llave('prender').on && guardado() === antes && JSON.stringify(pub().carta) === publica && CW.crewsPublico(o).tj === 1 && CW.crewImagenDe(o, 'caro') === S1 + 'im' && CW.crewCartasDueno(o).length === 1, 'al prenderla vuelve todo igual');
  campana.length = 0;
  tiers({ 'Los del Barrio': [4, 4, 2] }, { nombres: ['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante'], cambios: [['Los del Barrio', 3, 4]] });
  ok(campana.length === 5 && campana[0].cuerpo.startsWith('Abrieron para su tarjeta: marco metal.'), 'al subir a Diamante se dice qué se abrió');
  ok(yo(1, 'ana', { accion: 'logo', escudo: 'esc:escudo.micro.e41373.f6f6f6~o-corona' }).ok && yo(1, 'ana', { accion: 'logo', escudo: 'esc:escudo.micro.e41373.f6f6f6~o-llamas' }).error === 'adorno', 'la corona se gana en Diamante; las llamas, con cuatro semanas unidas');
  tiers({ 'Los del Barrio': [1, 4, 2] });
  ok(yo(1, 'ana', { accion: 'logo', escudo: 'esc:rombo.micro.e41373.f6f6f6~o-corona' }).ok, 'y la corona no se pierde al bajar');
  ok(CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', quitar: true, motivo: 'x' }).ok && !db.prepare('SELECT carta FROM crews').get().carta && CW.crewDueno(o, { que: 'carta', crew: 'Los del Barrio', quitar: true }).error === 'cambio', 'la moderación la puede quitar');
  ok(yo(1, 'ana', { accion: 'borrar' }).ok && db.prepare('SELECT COUNT(*) AS n FROM crew_meritos').get().n === 0, 'al cerrar la crew se van sus méritos');
}
console.log(mal ? '  🔴 tarjeta de crew: ' + mal + ' mal, ' + bien + ' bien' : '  ✅ tarjeta de crew: ' + bien + ' bien');
process.exit(mal ? 1 : 0);
