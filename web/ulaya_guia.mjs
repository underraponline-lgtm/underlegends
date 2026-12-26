// 📚 LA GUÍA, DEL LADO DEL WORKER (22/12/2026). La IA de ULAYA (bot/ulaya_ia.js) contesta sólo con trozos de la Guía, y los
// trozos los elige el Worker: si los mandara la página, cualquiera le escribiría lo que quiere que «diga la Guía».
//
// 🔑 NO ES UNA COPIA A MANO: esto arma `bot/ulaya_guia.js` de los mismos archivos que dibujan la Guía, el tutorial, las
// respuestas del bot, los comandos y la política de privacidad. CI corre `--auto`: si alguien cambia un texto allá y no
// rehace esto, se pone rojo.
//
//     node web/ulaya_guia.mjs            lo rehace
//     node web/ulaya_guia.mjs --auto     sólo mira si está al día (CI)
// Necesita `npm ci` en web/ (usa el esbuild de vite)
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const SALE = join(RAIZ, 'bot', 'ulaya_guia.js');
const { buildSync } = createRequire(join(AQUI, 'package.json'))('esbuild');

const r = buildSync({
  stdin: { contents: `export { MW_TIENDA, PALABRAS, PREGUNTAS, SEMANA } from './src/guia.jsx'; export { CAPITULOS } from './src/capitulos.js';
    export { limpio, plano } from './src/ulaya_temas.js'; export { PREMIUM_LISTA, SIN_PRECIO } from './src/premium_como.js'; export * as RQ from './src/requisitos.js';
    export { RESPUESTAS } from '../bot/recibidor.js'; export { ACCIONES, respuesta } from '../bot/faq_dc.js'; export { default as PL } from './src/plantilla_llave.json';`, resolveDir: AQUI },
  bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', loader: { '.css': 'text', '.woff2': 'empty' }, logLevel: 'error',
});
const tmp = join(tmpdir(), 'ulaya_guia_' + process.pid + '.cjs');
writeFileSync(tmp, r.outputFiles[0].text);
let M;
try { M = (await import(pathToFileURL(tmp).href)).default; } finally { rmSync(tmp, { force: true }); }

const L = [];
const LARGO = 700;        // un trozo no pasa de esto: lo largo se parte por frases, así entran los que hacen falta
// ⛔ de esto ULAYA no habla: no entra ni como contexto
const FUERA = /\bmenor(es)?\b|\bedad\b|\baños\b/i;
const sumar = (t, x, x2) => {
  const limpio = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  // las respuestas del bot prometen avisarle al equipo, y ULAYA no le avisa a nadie
  const a = limpio(x).replace(/\s*Ya le avisamos al equipo[^.]*\./g, '');
  if (!a || FUERA.test(t + ' ' + a)) return;
  const partes = [];
  let p = '';
  for (const f of a.replace(/([.!?:;])\s+(?=[\p{Lu}¿¡«])/gu, '$1\n').split('\n')) {
    if (p && (p + ' ' + f).length > LARGO) { partes.push(p); p = f; } else p = p ? p + ' ' + f : f;
  }
  partes.concat(p).forEach((y) => L.push(x2 ? { t: limpio(t), x: y, x2: limpio(x2) } : { t: limpio(t), x: y }));
};

for (const [t, x] of M.PALABRAS) sumar(t, x);
for (const [t, x, x2] of M.SEMANA) sumar(t, x, x2);
for (const [t, x] of M.MW_TIENDA) sumar(t, x.replace('{MW}', ''));
for (const [t, x] of M.PREGUNTAS) sumar(t, M.plano(x));
for (const c of M.CAPITULOS) { sumar(c.t, c.linea); for (const p of c.pasos) sumar(c.t + ': ' + p.h, p.p); }
const DE_BOT = { inscribirse: 'Cómo inscribirse a un evento', cuando: 'Cuándo hay eventos', primer_evento: 'Evento de Nuevos: el primer evento', verificarse: 'Verificarse', tarjeta: 'Pedir la tarjeta', como_funciona: 'Qué es la Liga Global',
  practicar: 'Practicar y encontrar rival', problema: 'Problemas para entrar o hablar en la llamada', cyphers: 'Los cyphers', ligas: 'Las ligas de los servidores y el ascenso', staff: 'Postularse al staff (DJ, jurado, host)', check: 'El check que ULAYA pone en una inscripción' };
for (const k of Object.keys(DE_BOT)) sumar(DE_BOT[k], M.limpio((M.RESPUESTAS[k] || {}).texto));
for (const a of M.ACCIONES) { const x = String(M.respuesta(a).texto); sumar(x.split('\n')[0].replace(/^#+\s*[^\p{L}¿]*/u, ''), M.limpio(x)); }
sumar('El Pase Premium: precio y cómo se consigue', M.SIN_PRECIO + ' Hoy se consigue así: ' + M.PREMIUM_LISTA.join(' '));
sumar('Escribir la llave de un evento (organizadores)', M.limpio(M.PL.intro) + ' ' + M.PL.reglas.map(M.limpio).join(' '));
sumar('Verificado y el nivel 1 del Pase, para las tarjetas', M.RQ.verificadoGuia + ' ' + M.RQ.paseGuia);

// los comandos: nombre y descripción de la lista que se registra en Discord. Los de `default_member_permissions` son de admins
const reg = readFileSync(join(RAIZ, 'bot', 'registrar.mjs'), 'utf8').replace(/\r/g, '');
const cuerpo = /\nconst COMANDOS = \[\n([\s\S]*?)\n\];/.exec(reg)[1];
const cmds = [];
for (const b of cuerpo.split(/\n(?= {2}\{)/)) {
  const n = /name: '([a-z-]+)'/.exec(b), d = /description: '([^']+)'/.exec(b);
  if (n && d && !/default_member_permissions/.test(b) && !['ping', 'owner'].includes(n[1])) cmds.push('/' + n[1] + ': ' + d[1] + '.');
}
if (cmds.length < 12) throw new Error('no encuentro los comandos en bot/registrar.mjs');
for (let i = 0; i < cmds.length; i += 7) sumar('Comandos del bot en Discord', cmds.slice(i, i + 7).join(' '));

// la política de privacidad en español, renglón por renglón
const priv = readFileSync(join(RAIZ, 'bot', 'paginas', 'privacidad.html'), 'utf8');
for (const s of priv.match(/<section class="sec" id="es-[\s\S]*?<\/section>/g) || []) {
  if (/id="es-menores"/.test(s)) continue;
  const llano = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const t = llano((/<h2>([\s\S]*?)<\/h2>/.exec(s) || ['', ''])[1].replace(/<span class="n">.*?<\/span>/, ''));
  for (const m of s.match(/<(li|p)>[\s\S]*?<\/\1>/g) || []) sumar('Privacidad: ' + t, llano(m));
}

const texto = '// GENERADO por `node web/ulaya_guia.mjs`: no se edita a mano. De dónde sale cada trozo, en ese archivo.\n'
  + 'export const GUIA = [\n' + L.map((x) => '  ' + JSON.stringify(x) + ',').join('\n') + '\n];\n';
if (process.argv.includes('--auto')) {
  let hay = '';
  try { hay = readFileSync(SALE, 'utf8').replace(/\r/g, ''); } catch (e) { hay = ''; }
  if (hay !== texto) { console.log('🔴 bot/ulaya_guia.js no dice lo mismo que la Guía: corre `node web/ulaya_guia.mjs` y commitéalo'); process.exit(1); }
  console.log('✅ ulaya_guia: ' + L.length + ' trozos, iguales a la Guía');
} else {
  writeFileSync(SALE, texto);
  console.log('escrito: ' + L.length + ' trozos, ' + texto.length + ' letras');
}
