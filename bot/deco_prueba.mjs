// 🎀 La prueba de la decoración de DRA (bot/deco.js, 28/11/2026), sin red ni Discord:
//
//     node bot/deco_prueba.mjs
//
// · los emojis de DRA SÓLO en DRA; en cualquier otro servidor (o sin saber), el unicode; los de la aplicación, en todos;
// · el título: en cuadraditos si sus fichas están subidas (y nunca más de FICHAS_MAX por renglón), si no `## <emoji> __X__`;
// · el punto, la línea, el énfasis de la bienvenida de DRA;
// · los topes: `cabe()` saca los emojis propios antes de cortar, y nunca deja un `<:…` a medias;
// · grabador/deco.js es IGUAL a bot/deco.js (el grabador se despliega sin bot/), y bot/deco.py lee el mismo catálogo.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as D from './deco.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
let bien = 0, mal = 0;
const ok = (c, que, det) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + que + (det !== undefined ? '\n     ' + det : '')); } };
const C = D.CATALOGO;
const OTRO = '1468472442925092958';   // FFA: un servidor socio donde el bot no tiene por qué ver los emojis de DRA

// ── los emojis y el servidor ────────────────────────────────────────────────────────────────────────────────────────
ok(D.e('punto', D.DRA) === C.dra.punto && /^<:D_PuntoBlanco_UL:\d+>$/.test(D.e('punto', D.DRA)), 'en DRA: el punto blanco de DRA');
ok(D.e('punto', OTRO) === C.uni.punto && D.e('punto') === C.uni.punto && D.e('punto', '') === C.uni.punto,
  'en otro servidor, o sin saber cuál: el unicode (un emoji de DRA no se ve afuera sin «Usar emojis externos»)');
ok(Object.keys(C.dra).every((k) => C.uni[k] !== undefined), 'cada emoji de DRA tiene su unicode');
ok(Object.values(C.dra).every((v) => /^<a?:[A-Za-z0-9_]{2,32}:\d{17,20}>$/.test(v)), 'los de DRA, bien formados');
ok(D.e('no-existe', D.DRA) === '', 'uno que no está: nada (nunca un `:nombre:` suelto)');
const conApp = Object.assign({}, C, { app: { punto: '<:d_punto:123456789012345678>' } });
ok(D.e('punto', OTRO, conApp) === '<:d_punto:123456789012345678>' && D.e('punto', D.DRA, conApp) === '<:d_punto:123456789012345678>',
  'el de la aplicación gana en todos lados (lo sube herramientas/emojis_deco.py --aplicar --dra)');
const t = D.punto('hola', { g: D.DRA }) + ' ' + D.linea(D.DRA);
ok(D.paraServidor(t, OTRO) === D.punto('hola', { g: OTRO }) + ' ▬▬▬▬▬▬ 🐉 ▬▬▬▬▬▬','paraServidor(): un texto armado para DRA, pasado a otro servidor');
ok(D.paraServidor(t, D.DRA) === t, 'y en DRA queda igual');

// ── el título ───────────────────────────────────────────────────────────────────────────────────────────────────────
const sin = Object.assign({}, C, { fichas: {} });
ok(D.titulo('Tu buzón', { g: D.DRA, emoji: '📬', cat: sin }) === '## 📬 __Tu buzón__', 'sin fichas: `## <emoji> __Texto__`');
ok(D.titulo('Tu buzón', { g: OTRO, cat: sin }) === '## 🐉 __Tu buzón__' && D.titulo('x', { g: D.DRA, cat: sin, nivel: 3 }).startsWith('### '),
  'el emoji por defecto (el dragón de UL, en unicode afuera de DRA) y el nivel');
const F = ['<:t_tubuzon_00_a:111111111111111111>', '<:t_tubuzon_01_b:111111111111111112>'];
const con = Object.assign({}, C, { fichas: { 'TU BUZÓN': [F] } });
ok(D.titulo('tu   buzón', { g: OTRO, cat: con }) === F.join(''), 'con fichas: la frase en cuadraditos, en cualquier servidor (son de la aplicación)');
ok(D.titulo('Tu buzón', { cat: con, alt: true, emoji: '📬' }) === F.join('') + '\n-# 📬 Tu buzón', 'con `alt`: el texto chiquito debajo (para buscar y leer)');
const larga = Object.assign({}, C, { fichas: { 'TU BUZÓN': [Array(D.FICHAS_MAX + 1).fill(F[0])] } });
ok(D.titulo('Tu buzón', { cat: larga, emoji: '📬' }).startsWith('## '), 'un renglón de más de ' + D.FICHAS_MAX + ' cuadraditos no se usa (se parte en el teléfono)');
ok(D.tieneFichas('TU BUZÓN', con) && !D.tieneFichas('TU BUZÓN', sin), 'tieneFichas()');
ok(Object.values(C.titulos).every((rs) => rs.every((r) => r.map((s) => s[0]).join('').length <= 14)), 'cada renglón de `titulos` entra en un teléfono');

// ── el punto, la línea y el énfasis ─────────────────────────────────────────────────────────────────────────────────
ok(D.punto('a\nb', { g: D.DRA, emoji: '👑' }) === '> ' + C.dra.punto + ' 👑 a\n> b', 'el punto: una cita, el punto blanco (y un emoji), y las líneas siguientes adentro');
ok(D.puntos(['a', '', null, 'b'], { g: OTRO }) === '> ▫️ a\n> ▫️ b', 'puntos(): sin los vacíos');
ok(D.parrafos('a\n\nb', { g: OTRO }) === '> ▫️ a\n>\n> ▫️ b', 'párrafos: un renglón vacío de cita entre uno y otro');
ok(D.linea(OTRO) === '▬▬▬▬▬▬ ✦ ▬▬▬▬▬▬' && D.linea(D.DRA) === '▬▬▬▬▬▬ ' + C.dra.ul + ' ▬▬▬▬▬▬', 'la línea: ✦ afuera de DRA, el dragón de UL en DRA');
ok(D.fuerte('x') === '**__x__**' && D.suave('x') === '*__x__*' && D.saludo('¡Hola!') === '__***¡Hola!***__' && D.fuerte('') === '', 'el énfasis');
ok(D.conSaludo('¡Hola, bienvenido! 👋 y más') === '__***¡Hola, bienvenido!***__ 👋 y más' && D.conSaludo('Hola') === 'Hola', 'el saludo del principio');
ok(!/[—–]/.test(JSON.stringify(C)) && !/[—–]/.test(D.linea(D.DRA) + D.titulo('x', { cat: sin })), 'ni una raya larga');

// ── los topes ───────────────────────────────────────────────────────────────────────────────────────────────────────
const muchos = (C.dra.punto + ' hola\n').repeat(300);
const c = D.cabe(muchos, 2000);
ok(c.length <= 2000 && !/<a?:[^>]*$/.test(c) && D.cuantos(c) === 0, 'cabe(): lo que se pasa pierde los emojis propios antes que el texto, y nunca queda un `<:` a medias');
ok(D.cabe('corto') === 'corto' && D.cabe('x'.repeat(5000)).length === D.LETRAS_MAX, 'lo corto queda igual; lo larguísimo, cortado en el tope');
ok(D.sinPropios(C.dra.corona + ' x') === '👑 x' && D.sinPropios('<:otro:123456789012345678>') === '', 'sinPropios(): el unicode de cada uno nuestro; uno ajeno, nada');
ok(C.dra.punto.length >= 30, 'cada emoji propio son ~30 letras (por eso cuenta para las 4.000)');

// ── las copias ──────────────────────────────────────────────────────────────────────────────────────────────────────
const norm = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
// ⚠️ grabador/deco.js entra con el grabador, que se sube sólo con ULAYA fuera de llamada: hasta entonces no existe
const COPIA = path.join(AQUI, '..', 'grabador', 'deco.js');
ok(!fs.existsSync(COPIA) || norm(COPIA) === norm(path.join(AQUI, 'deco.js')), 'grabador/deco.js, si está, es la MISMA que bot/deco.js');
try {
  const py = process.platform === 'win32' ? 'python' : 'python3';
  const out = execFileSync(py, [path.join(AQUI, 'deco.py')], { encoding: 'utf-8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) });
  ok(/todo bien/.test(out), 'bot/deco.py lee el mismo catálogo y dice lo mismo', out.slice(-300));
} catch (e) { ok(false, 'bot/deco.py', String(e.stdout || e).slice(-300)); }

console.log(`\n  deco_prueba: ${bien} bien${mal ? `, 🔴 ${mal} mal` : ''}\n`);
process.exit(mal ? 1 : 0);
