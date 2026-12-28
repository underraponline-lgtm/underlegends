// 💬 La prueba de los comentarios en un perfil (28/12/2026): `/comentar` sobre `p:<clave>`, sin Cloudflare y sin red.
//     node bot/perfil_coment_prueba.mjs
import { validarComentario, avisoComentario } from './avisos.js';

let fallas = 0;
const ok = (c, t, x) => { if (!c) { fallas += 1; console.log('  🔴 ' + t, x === undefined ? '' : JSON.stringify(x)); } };
const VIEJO = '100000000000000001', it = [{ id: 'p:ana', tipo: 'perfil', ks: ['ana'], quien: ['ana'] }];
let v = validarComentario(it, { id: 'p:ana', tx: '¡Qué noche!' }, VIEJO, 'beto', Date.now());
ok(v.pub && v.pub.id === 'p:ana' && v.pub.tipo === 'perfil' && v.pub.ks[0] === 'ana' && v.tx === '¡Qué noche!', 'entra con su dueño', v);
ok(validarComentario([], { id: 'p:nadie', tx: 'hola' }, VIEJO, 'beto', Date.now()).error === 'no_existe', 'a un perfil que no existe, no');
ok(validarComentario(it, { id: 'p:ana', tx: 'mira https://x.com' }, VIEJO, 'beto', Date.now()).error === 'link', 'sin enlaces');
ok(validarComentario(it, { id: 'p:ana', tx: 'hola' }, VIEJO, '', Date.now()).error === 'sin_verificar', 'sin verificar no');
ok(/perfil/.test(avisoComentario(1, 'Beto', 'hola', true).titulo) && /publicación/.test(avisoComentario(1, 'Beto', 'hola').titulo), 'el aviso dice dónde');
console.log(fallas ? '🔴 ' + fallas + ' fallas' : '✅ comentarios en el perfil');
process.exit(fallas ? 1 : 0);
