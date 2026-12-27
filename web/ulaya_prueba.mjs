// 🧪 ULAYA EN LA PÁGINA, MEDIDA (22/12/2026; chequeos.yml). Tres cosas:
//   1. cada tema tiene respuesta: sus textos se traen de la Guía, del tutorial y del bot, y si allá cambia la frase que se
//      buscaba, acá la respuesta queda vacía sin que nada falle
//   2. las preguntas de ulaya_preguntas.json: cuántas contesta bien, en cuántas ofrece la buena entre opciones, en cuántas
//      dice que no sabe y cuántas contesta MAL. 🔴 Mal, ninguna: es peor que «no sé»
//   3. cada ejemplo de un tema llega a su tema (o a una duda que lo ofrece)
// Correr: `node web/ulaya_prueba.mjs` (con `-v`, cada una que no salió bien). Necesita `npm ci` en web/
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const { buildSync } = createRequire(join(AQUI, 'package.json'))('esbuild');
const V = process.argv.includes('-v');

const r = buildSync({
  stdin: { contents: "export * from './src/ulaya_temas.js'; export { preparar, puntuar } from '../bot/ulaya_motor.js';", resolveDir: AQUI },
  bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', loader: { '.css': 'text', '.woff2': 'empty' }, logLevel: 'error',
});
const tmp = join(tmpdir(), 'ulaya_prueba_' + process.pid + '.cjs');
writeFileSync(tmp, r.outputFiles[0].text);
let U;
try { U = (await import(pathToFileURL(tmp).href)).default; } finally { rmSync(tmp, { force: true }); }

let mal = 0;
const falla = (t) => { mal += 1; console.log('🔴 ' + t); };

// una liga de mentira: lo que miran las respuestas y nada más
const ahora = Date.parse('2026-12-22T18:00:00Z');
const liga = {
  ahora, d: {
    mw: 'x', temporada: 'T1', fase: { termina: '2027-01-03' }, guia: { mw: 'diez', puntos: { tablas: { '16+': [['Campeón', 10]], '8-15': [['Campeón', 7]] } } }, div: null, calendario: [],
    requisitos: ['temporada', 'servidor', 'pais'].map((id) => ({ id, pide: ['x'] })), rangos: [{ r: 'S', min: 62, color: '#fff' }],
    svs: [['FFA', 'Freestyle For All'], ['DRA', 'Discord Rap Español'], ['SR', 'Snake Rap'], ['URBF', 'Urban'], ['CH', 'Cypherhood']].map(([sv, nombre]) => ({ sv, nombre, sigla: sv, invita: 'https://discord.gg/x' })),
    tabla: [{ n: 'Fulano Prueba', k: 'fulano prueba', pos: 3, pts: 12500, ev: 14, rg: 'A', oro: 2, cc: 'mx' }, { n: 'Mengano', k: 'mengano', pts: 9 }],
  },
  vivo: () => [], luego: () => [], oficiales: () => [{ pos: 1, n: 'Fulano Prueba', k: 'fulano prueba', pts: 1 }], sigla: (s) => s, dia: () => 'hoy', cuandoDe: () => ahora, canceladoCal: () => false,
};

// 1
for (const t of U.TEMAS) {
  const a = U.responder(t.id, liga, '');
  if (!a) falla('el tema «' + t.id + '» se quedó sin respuesta: ¿cambió su frase en la Guía, el tutorial o el bot?');
  else if (/\{|\[object|undefined|NaN|\*\*|`/.test(a.x + (a.y || ''))) falla('el tema «' + t.id + '» trae algo sin armar: ' + a.x);
}
for (const p of U.PAGINAS_SUG) for (const id of U.sugeridas(p)) if (!U.POR_ID[id]) falla('la sugerida «' + id + '» de «' + p + '» no existe');

// 2
const P = JSON.parse(readFileSync(join(AQUI, 'ulaya_preguntas.json'), 'utf8'));
const ix = U.preparar(U.TODOS);
const S = { bien: 0, ofrece: 0, 'no sabe': 0, 'otras opciones': 0, mal: 0 }, F = { 'no sabe': 0, opciones: 0, mal: 0 };
for (const [q, e] of P.sabe) {
  const buenas = e.split('|');
  const x = U.entender(ix, q, liga);
  const k = x.tipo === 'si' ? (buenas.includes(x.ids[0]) ? 'bien' : 'mal') : x.tipo === 'duda' ? (buenas.some((b) => x.ids.includes(b)) ? 'ofrece' : 'otras opciones') : 'no sabe';
  S[k] += 1;
  if (!U.POR_ID[buenas[0]]) falla('«' + q + '» espera el tema «' + e + '», que no existe');
  if (k === 'mal') falla('«' + q + '» es «' + e + '» y contesta «' + x.ids[0] + '»');
  else if (V && k !== 'bien') console.log('   ' + k + ': «' + q + '» (' + e + ') ' + x.ids.join(', '));
}
for (const q of P.no) {
  const x = U.entender(ix, q, liga);
  const k = x.tipo === 'si' ? 'mal' : x.tipo === 'duda' ? 'opciones' : 'no sabe';
  F[k] += 1;
  if (k === 'mal') falla('«' + q + '» no está en la Guía y contesta «' + x.ids[0] + '»');
  else if (V && k !== 'no sabe') console.log('   ' + k + ': «' + q + '» ' + x.ids.join(', '));
}
console.log('la Guía lo dice (' + P.sabe.length + '):', JSON.stringify(S));
console.log('la Guía no lo dice (' + P.no.length + '):', JSON.stringify(F));
if (S.bien / P.sabe.length < 0.75) falla('contesta bien menos de 3 de cada 4');
if ((S.bien + S.ofrece) / P.sabe.length < 0.9) falla('llega a la respuesta buena en menos de 9 de cada 10');

// 3
for (const t of U.TODOS) for (const e of t.ej) {
  const x = U.entender(ix, e, liga);
  if (t.nose ? x.tipo === 'si' : x.tipo === 'si' ? x.ids[0] !== t.id : !x.ids.includes(t.id)) falla('el ejemplo «' + e + '» de «' + t.id + '» da ' + x.tipo + ' ' + x.ids.join(', '));
}
// 🌙 con la temporada cerrada, «¿cuándo termina?» no puede seguir diciendo que cierra
const pre = { ...liga, pre: true };
if (!/cierra el 3 de enero/.test(U.responder('fin_temporada', liga, '').x) || !/cerró el 3 de enero.*vuelve con/.test(U.responder('fin_temporada', pre, '').x))
  falla('«¿cuándo termina la temporada?» no distingue la pretemporada: ' + U.responder('fin_temporada', pre, '').x);
// el próximo evento, con y sin algo anunciado
const con = { ...liga, d: { ...liga.d, calendario: [{ n: 'Copa de Prueba', sv: 'FFA', t: '2026-12-22T22:00:00Z' }, { n: 'Ya pasó', sv: 'FFA', t: '2026-12-22T10:00:00Z' }] } };
const prox = U.responder('cuando', con, '');
if (!prox || prox.filas.length !== 1 || prox.filas[0].n !== 'Copa de Prueba') falla('«¿cuándo es el próximo evento?» no muestra el que viene (y sólo el que viene)');
if (U.responder('cuando', con, 'DRA').filas.length) falla('preguntado por un servidor, muestra eventos de otro');
if (U.responder('cuando', liga, '').filas.length) falla('sin nada anunciado muestra un evento');
// un rapero nombrado: no se sabe, y se ofrece su perfil
const per = U.entender(ix, 'cuántos puntos tiene Fulano Prueba', liga);
if (per.tipo === 'si' || !per.per) falla('con un rapero nombrado no ofrece su perfil');

// y con sus números a la vista: los contesta, y sólo los que se preguntan
const suyo = (t) => { const x = U.entender(ix, t, liga); const r = x.per ? U.dePersona(t, x.per, liga) : null; return r ? r.datos.map((y) => y.join(': ')).join(', ') : ''; };
for (const [t, e] of [['cuántos puntos tiene Fulano Prueba', 'Puntos de Temporada: 12.500'], ['qué rango tiene fulano prueba?', 'Rango: A'], ['cuántos eventos ganó Fulano Prueba', 'Eventos ganados: 2'], ['de qué país es Fulano Prueba', 'País: México'],
  ['Fulano Prueba', 'Puesto en la Temporada: #3, Puntos de Temporada: 12.500, Rango: A, Eventos en la temporada: 14'],
  // esto no es un número escrito: no se contesta con otro
  ['cuántos puntos hizo Fulano Prueba ayer', ''], ['cuántos eventos le faltan a Fulano Prueba', ''], ['quién tiene más puntos, Fulano Prueba o Mengano', ''], ['dónde vive Fulano Prueba', '']]) {
  if (suyo(t) !== e) falla('«' + t + '» contesta «' + suyo(t) + '» y es «' + e + '»');
}

console.log(mal ? '🔴 ' + mal + ' fallas' : '✅ ulaya: ' + U.TEMAS.length + ' temas con respuesta y ninguna pregunta mal contestada');
process.exit(mal ? 1 : 0);
