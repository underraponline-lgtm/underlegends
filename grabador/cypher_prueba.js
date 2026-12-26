// 🎤 EL SELF-CHECK DE ULAYA EN EL CYPHER (cypher.js), sin red, sin discord.js y con un reloj de mentira:
//     node grabador/cypher_prueba.js
// Con ffmpeg y los beats de la página en el disco, además hace uno de verdad y mira que la vuelta no se corte.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as C from './cypher.js';

let bien = 0, mal = 0;
const ok = (c, que) => { if (c) bien++; else { mal++; console.log('🔴', que); } };
const igual = (a, b, que) => ok(JSON.stringify(a) === JSON.stringify(b), `${que}: ${JSON.stringify(a)} en vez de ${JSON.stringify(b)}`);
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const YO = '111111111111111111', DLX = '739338101603696681', OTRO = '222222222222222222', ROL = '333333333333333333';
const MUSICO = '411916947773587456';
const S = 1000, M = 60000;

class Reloj {
  constructor() { this.t = 1e12; this.cola = []; this.n = 0; }
  ahora = () => this.t;
  esperar = (ms) => new Promise((r) => this.cola.push({ t: this.t + ms, n: this.n++, r }));
  async aire() { for (let i = 0; i < 40; i++) await null; await new Promise((r) => setImmediate(r)); }
  /** Pasa `ms`, con la vuelta de cada 5 s de `c`. */
  async pasa(ms, c) {
    await this.aire();
    const fin = this.t + ms;
    while (this.t < fin) {
      const paso = Math.min(fin, this.t + 5 * S);
      for (;;) {
        const x = this.cola.filter((q) => q.t <= paso).sort((a, b) => a.t - b.t || a.n - b.n)[0];
        if (!x) break;
        this.cola.splice(this.cola.indexOf(x), 1);
        this.t = Math.max(this.t, x.t);
        x.r();
        await this.aire();
      }
      this.t = paso;
      if (c) await c.vuelta();
      await this.aire();
    }
  }
}

const BEATS = ['a', 'b', 'c'].map((x) => ({ archivo: x + '.m4a', titulo: 'Beat ' + x, beatmaker: 'BM ' + x, fuente: 'https://youtu.be/' + x, ini: 1, fin: 31 }));
const PRENDIDO = { prendida: true, manda: [DLX], tope_h: 3, vacia_min: 5, minutos_por_beat: 3 };

/** Un DRA simulado con la sala del cypher y ULAYA con el interruptor `json`. */
async function mundo({ json = PRENDIDO, gente = [OTRO], permiso = true } = {}) {
  const rel = new Reloj();
  const w = { rel, json, gente: new Set(gente), ocupado: false, log: [], sala: [], abiertos: 0, cabinas: [], frases: [], falla: false, roto: false, red: true, sonaron: [] };
  const guild = { id: C.DRA, members: { me: { voice: { channelId: null } } }, channels: { cache: new Map() }, roles: { botRoleFor: () => ({ id: ROL }) } };
  w.guild = guild;
  const canal = { id: C.CENTRAL, guild, permissionsFor: () => ({ has: () => permiso }),
    get members() { return new Map([...w.gente].map((id) => [id, { id, user: { bot: id === MUSICO } }]).concat(guild.members.me.voice.channelId === C.CENTRAL ? [[YO, { id: YO, user: { bot: true } }]] : [])); },
    send: async (c) => { const m = { ...c, ediciones: 0, edit: async (x) => { Object.assign(m, x); m.ediciones++; } }; w.sala.push(m); return m; } };
  guild.channels.cache.set(C.CENTRAL, canal);
  w.c = new C.CypherUlaya({ client: { user: { id: YO } }, ocupado: () => w.ocupado, anotar: (...x) => w.log.push(x.join(' ')), ahora: rel.ahora, esperar: rel.esperar,
    beats: BEATS, azar: () => 0.3, fetch: async () => { if (!w.red) throw new Error('sin red'); return { ok: true, json: async () => w.json }; },
    sonido: async (b) => { if (w.roto) throw new Error('404'); w.abiertos++; return { corriente: b, fin: () => { w.abiertos--; } }; },
    cabina: (c, alCaerse) => {
      const cab = { fuera: false, alCaerse, entrar: async () => { await rel.esperar(S); if (w.falla || cab.fuera) throw new Error('no'); guild.members.me.voice.channelId = c.id; },
        frase: async (k) => { w.frases.push(k); return false; },
        sonar: async (b, empezo) => { if (cab.fuera) return; w.sonaron.push(b.archivo); empezo(); await Promise.race([rel.esperar(3 * M), new Promise((r) => { cab.corta = r; })]); },
        salir: () => { cab.fuera = true; guild.members.me.voice.channelId = null; cab.corta?.(); } };
      w.cabinas.push(cab);
      return cab;
    } });
  await w.c.vuelta();
  w.dice = async (texto, quien = DLX, g = guild) => {
    const m = { content: texto, guild: g, author: { id: quien, bot: false }, reply: async (x) => { m.dijo = x.content; m.menciona = x.allowedMentions; }, react: async (e) => { m.dijo = e; } };
    const p = w.c.recibir(m);
    await rel.pasa(2 * S);
    await p;
    return m.dijo ?? null;
  };
  w.adentro = () => w.cabinas.some((x) => !x.fuera);
  return w;
}
const E = `<@${YO}> entra`, F = `<@${YO}> sal`;

// ── las piezas ──
{
  igual([E, `<@!${YO}> Entra al cypher!`, `<@&${ROL}> éntra`, `ven <@${YO}>`, F, `<@${YO}> sal del cypher`, 'entra', `<@${YO}>`, `<@${YO}> entra a competir conmigo`, `<@${YO}> card`, `<@${OTRO}> entra`]
    .map((t) => C.orden(t, YO, ROL)), ['entra', 'entra', 'entra', 'entra', 'sal', 'sal', null, null, null, null, null], 'la orden, sola y con la mención');
  for (const j of [null, {}, { prendida: 'true' }, { prendida: 1 }, 'x']) ok(C.ajustes(j).prendida === false, 'sólo true prende: ' + JSON.stringify(j));
  igual([C.ajustes({ tope_h: 99 }).tope, C.ajustes({ vacia_min: -1 }).vacia, C.ajustes({ volumen_db: 12 }).volumen, C.ajustes({}).manda.size], [3 * 60 * M, 5 * M, -8, 0], 'los números fuera de lugar no pasan');
  const v = C.barajar(BEATS, BEATS[0], () => 0.99);
  ok(v[0] !== BEATS[0] && v.length === 3 && BEATS[0].archivo === 'a.m4a', 'la baraja nueva no repite el último y no toca la lista');
  const a = C.argsDe('x', { ini: 1, fin: 31 }, { minutos: 3, volumen: -8 });
  ok(a.s === 181 && a.args.join(' ').includes('atrim=end_sample=1488000,aloop=loop=5:size=1440000:start=48000,volume=-8dB'), 'tres minutos en vueltas enteras: ' + a.s);
  const largo = C.mensaje({ fin: 'tope', sonaron: Array.from({ length: 90 }, () => BEATS[0]) });
  ok(largo.length <= 2000, 'el crédito de muchos beats cabe en un mensaje: ' + largo.length);
  for (const t of [C.mensaje({ beat: BEATS[0] }), largo]) ok(!/—|\bjug|\bvos\b|\btenés\b/i.test(t), 'el texto: tú, competir y sin rayas largas');
}
// ── el interruptor y la lista del repo ──
{
  const f = path.join(AQUI, '..', 'datos', 'cypher_ulaya.json');
  if (fs.existsSync(f)) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8')), a = C.ajustes(j);
    ok(typeof j.prendida === 'boolean' && a.guild === C.DRA && a.canal === C.CENTRAL, 'datos/cypher_ulaya.json: DRA y su cypher central');
    igual([...a.manda], [DLX], 'sólo Dlx la llama');
  }
  const lista = C.beatsDe(fs.readFileSync(path.join(AQUI, 'voz', 'beats', 'cypher.json'), 'utf8'));
  ok(lista.length >= 20 && lista.length === JSON.parse(fs.readFileSync(path.join(AQUI, 'voz', 'beats', 'cypher.json'), 'utf8')).length, 'la lista de beats se lee entera: ' + lista.length);
  ok(!lista.some((b) => /lethal/i.test(b.beatmaker)), 'ninguno de quien pidió salir');
  igual([C.beatsDe('roto'), C.beatsDe('[{"archivo":"../x.m4a","titulo":"t","beatmaker":"b","fuente":"f","ini":0,"fin":9}]')], [[], []], 'una lista rota o un nombre raro no entra');
}
// ── quién y cuándo ──
{
  const w = await mundo({ json: { ...PRENDIDO, prendida: false } });
  igual(await w.dice(E), 'Todavía estoy apagada para el cypher.', 'apagada, se lo dice a Dlx');
  ok(!w.cabinas.length && !w.sala.length, 'apagada no entra ni escribe en la sala');
  w.json = PRENDIDO;
  await w.rel.pasa(40 * S, w.c);
  ok(!w.cabinas.length, 'prendida, no entra sola');
  igual(await w.dice(E), '✅', 'recién prendida, la orden la relee');
}
{
  const w = await mundo();
  igual([await w.dice(E, OTRO), await w.dice('hola ' + E), await w.dice(E, DLX, { id: '9' })], [null, null, null], 'otra persona, una charla u otro servidor: nada');
  ok(!w.cabinas.length, 'y no entró');
  igual(await w.dice(F), 'No estoy en el cypher.', 'salir sin estar');
}
{
  const w = await mundo({ json: null });
  w.red = false;
  await w.rel.pasa(10 * M, w.c);
  igual(await w.dice(E), null, 'sin haber leído nunca el interruptor, nada');
}
// ── una vuelta entera ──
{
  const w = await mundo();
  igual(await w.dice(E), '✅', 'Dlx la llama y entra');
  ok(w.adentro() && w.sala.length === 1 && w.frases[0] === 'cypher', 'está adentro y saludó');
  ok(w.sala[0].content.includes('Entra, espera tu turno y rapea') && w.sala[0].content.includes('Suena **Beat'), 'el saludo y el beat con su crédito, en el mismo mensaje');
  igual(w.sala[0].allowedMentions, { parse: [] }, 'no menciona a nadie');
  igual(await w.dice(E), 'Ya estoy en el cypher.', 'llamarla dos veces no la duplica');
  await w.rel.pasa(20 * M, w.c);
  ok(w.sonaron.length >= 6 && w.sala.length === 1, 'sigue la ronda, y siempre el mismo mensaje');
  igual([new Set(w.sonaron.slice(0, 3)).size, new Set(w.sonaron.slice(3, 6)).size], [3, 3], 'no repite hasta que pasaron todos');
  ok(w.sonaron.every((x, i) => x !== w.sonaron[i - 1]), 'ni uno pegado a sí mismo');
  igual(await w.dice(F), '✅', 'Dlx la saca');
  await w.rel.pasa(10 * M, w.c);
  ok(!w.adentro() && w.abiertos === 0 && w.cabinas.length === 1, 'afuera, sin nada sonando ni abierto, y no vuelve sola');
  ok(w.sala.length === 1 && w.sala[0].content.includes('Sonaron:') && !w.sala[0].content.includes('Suena **'), 'queda el crédito de lo que sonó');
}
// ── lo que va primero ──
{
  const w = await mundo();
  w.ocupado = true;
  igual(await w.dice(E), 'Ahora no puedo: estoy con un evento. Cuando termine, llámame de nuevo.', 'grabando no entra');
  w.ocupado = false;
  await w.dice(E);
  w.c.ceder('otro');
  ok(w.adentro(), 'un evento de otro servidor no la saca');
  w.c.ceder(C.DRA);
  ok(!w.adentro() && !w.c.activa(C.DRA), 'por una grabación suelta la llamada en el momento, sin esperar nada');
  await w.rel.pasa(10 * M, w.c);
  ok(w.cabinas.length === 1 && w.sala[0].content.includes('Me voy: hay un evento.') && w.abiertos === 0, 'lo dice y no vuelve sola');
  igual(await w.dice(E), '✅', 'y se la puede llamar de nuevo');
  w.ocupado = true;
  await w.rel.pasa(5 * S, w.c);
  ok(!w.adentro(), 'si la grabación aparece sin avisar, la vuelta la saca igual');
}
{
  const w = await mundo();
  const p = w.c.entrar(w.guild);
  await w.rel.aire();
  w.c.ceder(C.DRA);
  await w.rel.pasa(3 * S);
  igual(await p, 'ocupada', 'si el evento llega mientras entra, no es una falla');
  ok(!w.adentro() && !w.sala.length, 'y no quedó adentro ni saludó');
}
{
  const w = await mundo({ gente: [OTRO, MUSICO] });
  ok((await w.dice(E)).startsWith('Ya hay un bot de música'), 'con otro bot de música no entra');
  w.gente.delete(MUSICO);
  await w.dice(E);
  w.gente.add(MUSICO);
  await w.rel.pasa(5 * S, w.c);
  ok(!w.adentro(), 'y si llega uno, ella se va');
}
// ── se va sola ──
{
  const w = await mundo();
  await w.dice(E);
  w.gente.clear();
  await w.rel.pasa(4 * M, w.c);
  ok(w.adentro(), 'vacía hace 4 min: espera');
  w.gente.add(OTRO);
  await w.rel.pasa(1 * M, w.c);
  w.gente.clear();
  await w.rel.pasa(4 * M, w.c);
  ok(w.adentro(), 'si alguien vuelve, la cuenta empieza de nuevo');
  await w.rel.pasa(2 * M, w.c);
  ok(!w.adentro(), 'vacía 5 min: se va');
}
{
  const w = await mundo();
  await w.dice(E);
  await w.rel.pasa(179 * M, w.c);
  ok(w.adentro(), 'a las 2 h 59 sigue');
  await w.rel.pasa(2 * M, w.c);
  ok(!w.adentro(), 'a las 3 h se va, aunque haya gente');
}
for (const [que, hace] of [['la mueven', (w) => { w.guild.members.me.voice.channelId = '5'; }], ['la sacan', (w) => { w.cabinas[0].fuera = true; w.cabinas[0].alCaerse(); }],
  ['se apaga el interruptor', (w) => { w.json = { ...PRENDIDO, prendida: false }; }]]) {
  const w = await mundo();
  await w.dice(E);
  hace(w);
  await w.rel.pasa(6 * M, w.c);
  ok(!w.adentro() && !w.c.activa(C.DRA) && w.cabinas.length === 1, `si ${que}, se va y no pelea por volver`);
}
// ── cuando algo falla ──
{
  const w = await mundo({ permiso: false });
  ok((await w.dice(E)).startsWith('Me falta permiso'), 'sin permiso lo dice');
  const x = await mundo();
  x.falla = true;
  ok((await x.dice(E)).startsWith('No pude entrar') && !x.c.activa(C.DRA), 'si no puede entrar lo dice y queda libre');
  const y = await mundo();
  y.roto = true;
  await y.dice(E);
  await y.rel.pasa(1 * M, y.c);
  ok(!y.adentro() && y.sala[0].content.includes('no pude cargar los beats') && y.log.filter((l) => l.includes('404')).length === C.FALLAS_MAX, 'si los beats no cargan, se va y no se queda muda');
}
// ── un beat de verdad ──
const BPAG = path.join(AQUI, '..', 'bot', 'paginas', 'beats');
if (spawnSync('ffmpeg', ['-version']).status === 0 && fs.existsSync(BPAG)) {
  const lista = C.beatsDe(fs.readFileSync(path.join(AQUI, 'voz', 'beats', 'cypher.json'), 'utf8'));
  ok(lista.every((b) => fs.existsSync(path.join(BPAG, b.archivo))), 'cada beat de la lista está en la página');
  const b = lista.find((x) => x.archivo === '7mobeats-antano.m4a') || lista[0], aj = { minutos: 1.5, volumen: -8 };
  const x = await C.sonidoDe(b, aj, async (u) => { const d = fs.readFileSync(path.join(BPAG, u.split('/').pop())); return { ok: true, arrayBuffer: async () => d }; });
  const ps = [];
  for await (const p of x.corriente) ps.push(p);
  x.fin();
  const ogg = Buffer.concat(ps);
  ok(ogg.subarray(0, 4).toString() === 'OggS' && ogg.includes('OpusHead'), 'sale en Ogg Opus, lo que Discord quiere');
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { input: ogg, maxBuffer: 1 << 28 });
  const f = new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length));
  ok(Math.abs(f.length / 8000 - C.argsDe('x', b, aj).s) < 0.1, 'dura lo que dice: ' + (f.length / 8000).toFixed(1) + ' s');
  // la vuelta: el volumen de cada 50 ms alrededor de `fin`, contra el del mismo lugar de la primera pasada
  const e = (s) => { let t = 0; const i = Math.round(s * 8000); for (let k = i; k < i + 400; k++) t += f[k] ** 2; return Math.sqrt(t / 400); };
  let peor = 0;
  for (let d = 0; d < 2; d += 0.05) peor = Math.max(peor, Math.abs(e(b.fin + d) - e(b.ini + d)));
  ok(peor < 0.02, 'la vuelta suena igual que la primera vez: ' + peor.toFixed(4));
  ok(e(b.fin - 0.05) > 0.003 && e(b.fin) > 0.003, 'sin silencio en la costura');
} else console.log('⏭️ sin ffmpeg o sin los beats: no se hizo uno de verdad');

console.log(`${mal ? '🔴' : '✅'} cypher: ${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
