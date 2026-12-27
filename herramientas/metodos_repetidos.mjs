// 👯 EL MISMO NOMBRE DOS VECES EN UNA CLASE O EN UN OBJETO (27/12/2026).
//
//     node herramientas/metodos_repetidos.mjs      rojo si alguno se repite, con el archivo y el renglón
//
// En JavaScript el segundo tapa al primero y nadie avisa: ni Node, ni `node --check`, ni las pruebas que reemplazan el método por uno
// de mentira. `cuentaDe()` estuvo así seis semanas en bot/avisos.js: los avisos buscaban a la persona con la función equivocada.
// Lo mira esbuild, que ya viene con la página (web/node_modules).
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = new URL('../', import.meta.url);
const { transform } = createRequire(new URL('web/package.json', RAIZ))('esbuild');
const IDS = new Set(['duplicate-class-member', 'duplicate-object-key']);
async function repetidos(txt, nombre, loader = 'js') {
  const r = await transform(txt, { loader, sourcefile: nombre, logLevel: 'silent', logLimit: 0, jsx: 'automatic' });
  return r.warnings.filter((w) => IDS.has(w.id)).map((w) => nombre + ':' + ((w.location || {}).line || '?') + '  ' + w.text);
}
const prueba = await repetidos('class A { x() {} y() {} x() {} }\nconst o = { a: 1, a: 2 };', 'x.js');
if (prueba.length !== 2) { console.error('🔴 el chequeo no ve ni los repetidos de mentira: ' + prueba.join(' · ')); process.exit(1); }
const van = ['bot', 'grabador', 'web/src'].flatMap((d) => readdirSync(new URL(d + '/', RAIZ)).filter((f) => /\.(m?js|jsx)$/.test(f)).map((f) => d + '/' + f));
const mal = (await Promise.all(van.map(async (f) => repetidos(readFileSync(fileURLToPath(new URL(f, RAIZ)), 'utf8'), f, f.endsWith('x') ? 'jsx' : 'js')))).flat();
if (mal.length) { console.error('🔴 se repite un nombre, y el segundo tapa al primero:\n   ' + mal.join('\n   ')); process.exit(1); }
console.log('✅ ' + van.length + ' archivos: ningún método ni clave escrito dos veces');
