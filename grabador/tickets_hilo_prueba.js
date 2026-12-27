// La prueba de grabador/tickets_hilo.js: sólo los hilos de tickets de DRA, junta lo seguido y no le pasa lo de un bot
import { TicketsHilo, GUILD, CANAL } from './tickets_hilo.js';
let mal = 0, bien = 0;
const ok = (c, t, x) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t, x === undefined ? '' : x); } };
const van = [];
const t = new TicketsHilo({ vigia: 'https://w', clave: 'c', junta: 30, pedir: async (u, o) => { van.push([u, o.headers['x-lg-ciclo'], JSON.parse(o.body)]); return { ok: true }; } });
const m = (content, o = {}) => ({ guildId: GUILD, content, author: { id: '1', bot: false }, channel: { id: '9', parentId: CANAL }, ...o });
t.recibir(m('hola')); t.recibir(m('no me sale mi tarjeta'));
t.recibir(m('x', { channel: { id: '9', parentId: '5' } })); t.recibir(m('x', { guildId: '5' })); t.recibir(m('x', { author: { id: '2', bot: true } })); t.recibir(m('')); t.recibir(null);
await new Promise((r) => setTimeout(r, 120));
ok(van.length === 1 && van[0][0] === 'https://w/tickets' && van[0][1] === 'c' && van[0][2].accion === 'mensaje' && van[0][2].texto === 'hola. no me sale mi tarjeta' && van[0][2].hilo === '9', 'junta lo seguido y sólo lo de un ticket', JSON.stringify(van));
console.log(mal ? `  🔴 tickets en el hilo: ${mal} mal` : `  ✅ tickets en el hilo: ${bien} bien`);
process.exit(mal ? 1 : 0);
