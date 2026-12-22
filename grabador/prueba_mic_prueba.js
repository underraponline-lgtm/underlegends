// 🎙️ EL SELF-CHECK DE «PRUEBA TU MIC» (prueba_mic.js), sin red, sin discord.js y con un reloj de mentira:
//     node grabador/prueba_mic_prueba.js
// Un Discord simulado (canal, gente, mensajes) y una cabina simulada (lo que tarda y cómo sale cada turno).
import fs from 'node:fs';
import * as P from './prueba_mic.js';

let bien = 0, mal = 0;
const ok = (c, que) => { if (c) bien++; else { mal++; console.log('🔴', que); } };
const igual = (a, b, que) => ok(JSON.stringify(a) === JSON.stringify(b), `${que}: ${JSON.stringify(a)} en vez de ${JSON.stringify(b)}`);
const G = '841017460341604382', M = 60000, S = 1000;
const hora = (hhmm, dia = 22) => Date.parse(`2026-12-${dia}T${hhmm}:00-05:00`);
const A8 = hora('20:00');

// ── el reloj ──
class Reloj {
  constructor(t) { this.t = t; this.cola = []; this.n = 0; }
  ahora = () => this.t;
  esperar = (ms) => new Promise((r) => this.cola.push({ t: this.t + ms, n: this.n++, r }));
  async aire() { for (let i = 0; i < 40; i++) await null; await new Promise((r) => setImmediate(r)); }
  async hasta(fin) {
    await this.aire();
    for (;;) {
      const x = this.cola.filter((c) => c.t <= fin).sort((a, b) => a.t - b.t || a.n - b.n)[0];
      if (!x) break;
      this.cola.splice(this.cola.indexOf(x), 1);
      this.t = Math.max(this.t, x.t);
      x.r();
      await this.aire();
    }
    this.t = fin;
    await this.aire();
  }
}

/** Un DRA simulado. `guion[id]`: cómo salen sus turnos, en orden. */
function mundo({ t, ev = [], anuncios = [], cancelados = [], estados = [], prendida = true, cede = true, mensajes = new Map(), nMsg = { n: 0 }, tope = 0 }) {
  const rel = new Reloj(t);
  const w = { rel, datos: { ev, anuncios, cancelados, estados }, log: [], turnos: [], cabinas: [], guion: {}, grabando: false, mensajes, prendida, fallaEntrar: 0,
    maxAdentro: 0, borrados: 0, frases: [], sacados: [] };
  const voz = new Map();                 // id -> estado
  const guild = { id: G, name: 'DRA', members: { me: {} }, channels: { cache: new Map() } };
  const canal = { id: '1', type: 2, name: '【🎙️】𝐏𝐑𝐔𝐄𝐁𝐀 𝐓𝐔 𝐌𝐈𝐂', guild, permissionsFor: () => ({ has: () => true }),
    get members() { return new Map([...voz].filter(([, v]) => v.channelId === '1').map(([id, v]) => [id, { id, user: { bot: false },
      voice: { ...v, disconnect: async () => { if (w.noSaca) throw new Error('Missing Permissions'); w.sacados.push([id, rel.t]); w.sale(id); } } }])
      .concat(w.cabinas.some((c) => !c.fuera && c.adentro) ? [['yo', { id: 'yo', user: { bot: true }, voice: {} }]] : [])); },
    messages: { fetch: async () => new Map([...mensajes].reverse()) },
    send: async (c) => {
      const id = String(++nMsg.n);
      const m = { id, content: c.content || '', embeds: c.embeds || [], author: { id: 'yo' }, menciona: c.allowedMentions,
        edit: async (x) => { if (!mensajes.has(id)) throw Object.assign(new Error('no está'), { code: 10008 }); Object.assign(m, x); return m; },
        delete: async () => { mensajes.delete(id); w.borrados++; } };
      mensajes.set(id, m);
      w.enviados = (w.enviados || 0) + 1;
      return m;
    } };
  canal.userLimit = tope;
  // 🔒 el candado: arranca cerrado, como lo crea herramientas/prueba_mic_canal.py
  w.cerrado = true; w.candados = []; w.estados = [];
  canal.permissionOverwrites = { cache: new Map([[G, { deny: { has: (k) => k === 'Connect' && w.cerrado } }]]),
    edit: async (id, v) => { if (w.fallaCandado) throw new Error('Missing Permissions'); w.cerrado = !v.Connect; w.candados.push([rel.t, v.Connect ? 'abre' : 'cierra', id, Object.keys(v).length]); } };
  guild.channels.cache.set('0', { id: '0', type: 2, name: '〘⚡〙arena epica', guild });
  guild.channels.cache.set('1', canal);
  const client = { user: { id: 'yo' }, guilds: { cache: new Map([[G, guild]]) }, on() {},
    rest: { put: async (ruta, o) => { w.estados.push([ruta, o.body.status]); } } };
  const cabina = (c, alCaerse) => {
    const cab = { fuera: false, alCaerse, desde: rel.t,
      entrar: async () => { await rel.esperar(1 * S); if (w.fallaEntrar > 0) { w.fallaEntrar--; throw new Error('no entré'); } if (cab.fuera) throw new Error('salió'); cab.adentro = true; },
      frase: async (k) => { w.frases.push(k); return false; },
      salir: () => { if (!cab.fuera) { cab.fuera = true; cab.hasta = rel.t; } },
      probar: async (id, { sigue, sinVozS, alMedir }) => {
        const y = { id, t: rel.t, r: null };
        w.turnos.push(y);
        const g = (w.guion[id] || []).shift() || 'bien', colado = g === 'colado', r = colado ? 'bien' : g;
        if (r === 'revienta') throw new Error('ffmpeg');
        const dura = r === 'silencio' ? 20 + sinVozS : 50;
        for (let i = 0; i < dura; i++) { await rel.esperar(1 * S); if (cab.fuera || !sigue()) { y.r = 'sefue'; y.fin = rel.t; return { r: 'sefue' }; } }
        const beat = { titulo: 'Beat', beatmaker: 'Alguien' };
        await alMedir(r, { r, beat, colado });
        y.r = r; y.fin = rel.t;
        return { r, beat, colado, medida: { db: -20, perdida: 0 } };
      } };
    w.cabinas.push(cab);
    return cab;
  };
  w.p = new P.PruebaTuMic({ client, cabina, datos: () => w.datos, ocupado: () => w.grabando, anotar: (...x) => w.log.push(x.join(' ')),
    ahora: rel.ahora, esperar: rel.esperar,
    fetch: async () => { if (w.sinRed) throw new Error('sin red'); return { ok: true, json: async () => ({ prendida: w.prendida, servidores: { [G]: 'DRA' }, cede_al_organizador: cede }) }; } });
  const est = (id, v) => ({ id, guild, member: { user: { bot: false } }, channelId: null, ...v });
  w.pone = (id, v) => {
    const antes = est(id, voz.get(id)), nuevo = { ...(voz.get(id) || {}), ...v };
    voz.set(id, nuevo);
    w.p.cambio(antes, est(id, nuevo));
  };
  w.entra = (id, v = {}) => w.pone(id, { channelId: '1', selfMute: false, ...v });
  w.sale = (id) => w.pone(id, { channelId: null });
  w.a = async (fin) => { while (rel.t < fin) { await w.p.vuelta(); w.maxAdentro = Math.max(w.maxAdentro, w.cabinas.filter((c) => !c.fuera).length); await rel.hasta(Math.min(fin, rel.t + 5 * S)); } await w.p.vuelta(); await rel.aire(); };
  w.adentro = () => w.cabinas.some((c) => !c.fuera);
  w.panel = () => [...mensajes.values()].filter((m) => m.embeds.length);
  w.texto = () => (w.panel()[0] ? w.panel()[0].embeds[0].description : '');
  w.sueltos = () => [...mensajes.values()].filter((m) => !m.embeds.length).map((m) => m.content);
  w.voz = voz;
  return w;
}
const anuncio = (id, ini, n = 'La Prueba') => ({ id, sv: 'DRA', n, ini });
const fila = (ini) => [G, ini, '900000000000000001'];

// ── 1 · lo puro ──
{
  const aj = P.ajustes({ prendida: true, servidores: { [G]: 'DRA', x: 'NO' }, antes_min: 500 });
  ok(aj.prendida && aj.antes === 30 * M && aj.margen === 5 * M && aj.cede && aj.servidores.size === 1, 'ajustes por defecto');
  for (const v of ['true', 1, undefined, null]) ok(!P.ajustes({ prendida: v }).prendida, `sólo true prende (${v})`);
  ok(!P.ajustes(null).prendida, 'sin archivo, apagada');
  const real = P.ajustes(JSON.parse(fs.readFileSync(new URL('../datos/prueba_mic.json', import.meta.url), 'utf8')));
  igual([[...real.servidores], real.antes / M, real.margen / M, real.cede], [[[G, 'DRA']], 30, 5, false], 'datos/prueba_mic.json: sólo DRA, 30 y 5');
  ok(P.esCanalPrueba({ name: '╏🎙️╏Prueba-tu-mic' }) && P.esCanalPrueba({ name: 'PRUEBA TU MICRO' }) && !P.esCanalPrueba({ name: 'arena epica' }) && !P.esCanalPrueba(null), 'el canal, por su nombre');

  const E = (o) => P.eventosDe({ gid: G, sv: 'DRA', ...o }).map((e) => [e.k, e.ini, e.n]);
  igual(E({ ev: [fila(A8), ['1', A8, '2'], fila(A8)] }), [[A8, A8, '']], 'sólo los de su servidor, sin repetir');
  igual(E({ ev: [fila(A8)], anuncios: [anuncio('a', A8)] }), [[A8, A8, 'La Prueba']], 'las dos fuentes, un evento');
  igual(E({ ev: [fila(A8)], anuncios: [anuncio('a', A8)], cancelados: [{ id: 'a', sv: 'DRA', ini: A8 }] }), [], 'cancelado (borrado), aunque siga en anunciados-ciclo');
  igual(E({ ev: [fila(A8)], cancelados: [{ id: 'a', sv: 'DRA', ini: A8 }] }), [], 'cancelado y sin su anuncio');
  igual(E({ ev: [fila(A8)], anuncios: [anuncio('a', A8)], estados: [{ sv: 'DRA', evento: 'a', tipo: 'cancelado', pub: 1 }] }), [], 'cancelado por un mensaje aparte');
  igual(E({ ev: [fila(A8)], anuncios: [anuncio('a', A8)], estados: [{ sv: 'DRA', evento: 'a', tipo: 'atrasado', mas: 20 * M, pub: 2 }, { sv: 'DRA', evento: 'a', tipo: 'atrasado', nueva: 1, pub: 1 }] }), [[A8, A8 + 20 * M, 'La Prueba']], 'atrasado 20 min: manda el último aviso');
  igual(E({ anuncios: [anuncio('a', A8)], estados: [{ sv: 'DRA', evento: 'a', tipo: 'atrasado', nueva: A8 + 45 * M, mas: 5, pub: 2 }] }), [[A8, A8 + 45 * M, 'La Prueba']], 'atrasado con hora nueva');
  igual(E({ anuncios: [anuncio('a', A8)], estados: [{ sv: 'DRA', evento: 'a', tipo: 'pausado', nueva: 0, pub: 2 }] }), [], 'pausado sin hora no abre');
  igual(E({ anuncios: [{ id: 'a', sv: 'DRA', n: 'x', ini: null }, { ...anuncio('b', A8), sv: 'FFA' }] }), [], 'sin hora clara, o de otro servidor, no cuenta');
  igual(E({ anuncios: [anuncio('a', A8, '**Copa** <@123> @everyone\n`x`')] })[0][2], 'Copa everyone x', 'el nombre del evento, sin menciones ni formato');

  const V = (evs, t) => { const v = P.ventana(evs.map((ini) => ({ k: ini, ini })), t, { antes: 30 * M, margen: 5 * M }); return v && [(v.ini - A8) / M, (v.abre - A8) / M, (v.cierra - A8) / M, v.abierta]; };
  igual(V([A8], A8 - 31 * M), [0, -30, -5, false], 'todavía no');
  igual(V([A8], A8 - 30 * M), [0, -30, -5, true], 'abre 30 antes');
  igual(V([A8], A8 - 5 * M), null, 'cierra 5 antes');
  igual(V([A8, A8 + 60 * M], A8 - 4 * M), [60, 30, 55, false], 'la del segundo');
  igual(V([A8, A8 + 40 * M], A8 - 4 * M), [40, 20, 35, false], 'pegados a 40 min: la segunda espera a que el primero arranque');
  igual(V([A8, A8 + 20 * M], A8 - 4 * M), null, 'pegados a 20 min: la segunda no cabe');
  igual(V([A8, A8 + 20 * M], A8 - 10 * M), [0, -30, -5, true], 'y la primera sigue igual');

  igual(P.cuandoET(A8, hora('09:00')), 'hoy a las 8:00 PM ET', 'hoy');
  igual(P.cuandoET(hora('20:30', 24), hora('23:59')), 'el jueves 24 a las 8:30 PM ET', 'otro día');
}

// ── 2 · lo que se escribe ──
{
  const w = { k: A8, ini: A8, n: 'La Copa', abre: A8 - 30 * M, cierra: A8 - 5 * M };
  const t = [P.textoFuera('1', w, A8 - 90 * M), P.textoFuera('1', null, A8), P.textoFuera('1', w, A8 - 90 * M, { grabando: true }),
    ...['bien', 'bajo', 'satura', 'corta', 'telefono', 'silencio', 'mudo'].flatMap((r) => [1, 2, 3].map((v) => P.textoResultado('1', r, v, { titulo: 'a', beatmaker: 'b' }))),
    ...['abierta', 'cerrada', 'cede', 'grabando', 'apagada'].map((estado) => { const e = P.panel({ estado, w, k: A8, ahora: A8 - 90 * M, turno: '9', fila: ['1'], extra: ['2'], sinTurno: ['4'], hechos: new Map([['3', 'bajo']]) }); return e.title + e.description + e.footer.text; })];
  for (const x of t) ok(!/—|–|\bjug|\bjueg|undefined|null|NaN|\b(?:vos|tenés|podés|querés|entrá|salí|probá|activá)\b/i.test(x), 'el texto: ' + x);
  ok(t[0].includes('hoy a las 7:30 PM ET') && t[0].includes('«La Copa»'), 'fuera de hora dice cuándo abre');
  const col = P.textoResultado('1', 'bien', 1, null, true);
  ok(/suenas bien/.test(P.textoResultado('1', 'bien', 1)) && !/audífonos/.test(P.textoResultado('1', 'bien', 1)), 'suenas bien');
  ok(/suenas bien.*\n.*agarrando el beat\. Ponte audífonos o baja el volumen\. Lo digo porque/.test(col), 'beat colado: sigue sonando bien, con el detalle y su porqué');
  ok(!/agarrando/.test(P.textoResultado('1', 'satura', 1, null, true)), 'con otro problema, un solo arreglo');
}

// ── 3 · un evento normal, tres en fila ──
{
  const w = mundo({ t: A8 - 40 * M, ev: [fila(A8)], anuncios: [anuncio('a', A8)] });
  await w.a(A8 - 39 * M);
  ok(!w.adentro() && w.panel().length === 1 && w.texto().includes('Abre **hoy a las 7:30 PM ET**'), 'antes de hora: panel y no entra');
  w.entra('11'); w.sale('11'); w.entra('11');
  await w.a(A8 - 38 * M);
  igual(w.sueltos().length, 1, 'fuera de hora se le escribe una sola vez, aunque entre y salga');
  w.guion = { 11: ['bajo', 'satura', 'colado'], 12: ['bien'], 13: ['corta', 'bien'] };
  await w.a(A8 - 30 * M);
  ok(w.adentro() && w.texto().includes('Abierta'), 'a las 7:30 está adentro');
  ok(!w.sueltos().some((x) => x.includes('abre **')), 'el aviso de fuera de hora ya se borró');
  await w.a(A8 - 29.9 * M);
  w.entra('12'); await w.rel.hasta(w.rel.t + 1000); w.entra('13');
  await w.a(w.rel.t + 10 * S);
  igual(w.turnos.map((x) => x.id), ['11'], 'de a uno');
  ok(/🎤 <@11>[\s\S]*1\. <@12>\n2\. <@13>/.test(w.texto()), 'la fila se ve, en orden');
  await w.a(A8 - 28.9 * M);
  w.sale('11'); w.entra('11');            // quiere otro intento: al final de la fila
  await w.a(A8 - 24 * M);
  igual(w.turnos.map((x) => x.id), ['11', '12', '13', '11'], 'el segundo intento va después de los que esperaban');
  w.sale('13'); w.entra('13'); w.sale('12'); w.sale('11'); w.entra('11'); w.entra('12'); w.guion[12] = ['bien'];
  await w.a(A8 - 20 * M);
  igual(w.turnos.map((x) => x.id), ['11', '12', '13', '11', '13', '12', '11'], 'el tercero, sólo cuando no espera nadie');
  w.sale('11'); w.entra('11');
  await w.a(A8 - 18 * M);
  igual(w.turnos.length, 7, 'y no hay cuarto');
  ok(w.sueltos()[0].includes('suenas bien') && w.sueltos()[0].includes('agarrando el beat'), 'el beat colado llega con el «suenas bien»');
  ok(w.turnos.every((x, i) => !i || x.t >= w.turnos[i - 1].fin), 'nunca dos turnos a la vez');
  igual(w.panel().length, 1, 'un solo panel');
  ok(w.sueltos().length <= 1, 'y como mucho un mensaje suelto');
  ok(w.texto().includes('✅ <@11> suena bien · intento 3') && w.texto().includes('✅ <@12> suena bien · intento 2'), 'cómo salió cada uno');
  await w.a(A8 - 7 * M + 5 * S);
  ok(w.sueltos().some((x) => x.includes('Cierro en 2 minutos')) && w.frases.includes('cierro') && w.texto().includes('Cierro en 2 minutos'), 'avisa dos minutos antes');
  w.entra('14'); await w.a(A8 - 6.1 * M);
  igual(w.turnos.length, 8, 'a 7 min todavía entra uno');
  w.entra('15'); await w.a(A8 - 5 * M);
  ok(!w.adentro(), 'a las 7:55 ya no está');
  igual(w.turnos.length, 8, 'y no empezó un turno que no cabía');
  ok(w.texto().includes('Se quedaron sin turno: <@15>') && !w.sueltos().length, 'dice quién quedó sin turno y no deja mensajes');
  igual(w.maxAdentro, 1, 'una sola llamada');
  ok(!w.log.some((x) => /<@|\b1[1-5]\b(?! *(?:min|dB|:))/.test(x)), 'el log no dice de quién: ' + w.log.join(' | '));
}

// ── 4 · atrasado, cancelado, dos pegados ──
{
  const w = mundo({ t: A8 - 31 * M, ev: [fila(A8)], anuncios: [anuncio('a', A8)] });
  w.guion = { 11: ['bajo', 'bien'] };
  w.entra('11'); await w.a(A8 - 20 * M);
  w.datos.estados = [{ sv: 'DRA', evento: 'a', tipo: 'atrasado', mas: 20 * M, pub: 1 }];
  await w.a(A8 - 4 * M);
  ok(w.adentro() && w.cabinas.length === 1 && w.texto().includes('8:15 PM ET'), 'atrasado 20 min con la prueba abierta: sigue, sin salir y volver');
  w.sale('11'); w.entra('11'); await w.a(A8);
  ok(w.texto().includes('<@11> suena bien · intento 2'), 'los intentos son los del mismo evento');
  await w.a(A8 + 15 * M);
  ok(!w.adentro(), 'y cierra 5 min antes de la hora nueva');

  const x = mundo({ t: A8 - 31 * M, ev: [fila(A8)], anuncios: [anuncio('a', A8)] });
  await x.a(A8 - 20 * M);
  x.datos.estados = [{ sv: 'DRA', evento: 'a', tipo: 'atrasado', nueva: A8 + 120 * M, pub: 1 }];
  await x.a(A8 - 19 * M);
  ok(!x.adentro() && x.texto().includes('hoy a las 9:30 PM ET'), 'atrasado dos horas: sale y dice cuándo abre');
  await x.a(A8 + 91 * M);
  ok(x.adentro(), 'y vuelve media hora antes de la hora nueva');

  const c = mundo({ t: A8 - 31 * M, ev: [fila(A8)], anuncios: [anuncio('a', A8)] });
  c.entra('11'); await c.a(A8 - 29.7 * M);
  ok(c.turnos.length === 1, 'había un turno en curso');
  c.datos.cancelados = [{ id: 'a', sv: 'DRA', ini: A8 }]; c.datos.anuncios = [];
  await c.a(A8 - 29 * M);
  ok(!c.adentro() && c.texto().includes('antes de cada evento con hora anunciada'), 'cancelado: sale');
  await c.a(A8);
  igual(c.cabinas.length, 1, 'y no vuelve a entrar');

  const d = mundo({ t: A8 - 31 * M, ev: [fila(A8), fila(A8 + 40 * M)] });
  d.guion = { 11: ['bajo', 'bajo', 'bajo'] };
  d.entra('11'); await d.a(A8 - 6 * M);
  ok(d.adentro(), 'el primero de los pegados');
  await d.a(A8 + 19 * M);
  igual(d.cabinas.filter((k) => !k.fuera).length, 0, 'mientras arranca el primero, afuera');
  await d.a(A8 + 21 * M);
  ok(d.adentro(), 'y a los 20 min, si no grababa, la del segundo');
  await d.a(A8 + 23 * M);
  ok(d.turnos.length === 2 && d.texto().includes('intento 1'), 'con los intentos de nuevo en cero');
  await d.a(A8 + 35 * M);
  ok(!d.adentro(), 'y cierra a su hora');

  const g = mundo({ t: A8 - 31 * M, ev: [fila(A8), fila(A8 + 60 * M)] });
  await g.a(A8 - 1 * M); g.grabando = true;
  await g.a(A8 + 45 * M);
  igual(g.cabinas.length, 1, 'grabando el primero, la del segundo no abre');
  g.entra('12'); await g.a(A8 + 46 * M);
  ok(g.sueltos().some((s) => s.includes('estoy grabando')) && g.texto().includes('Estoy grabando'), 'y lo dice');
}

// ── 5 · la grabación manda ──
{
  // empieza antes de su hora: el grabador ve la llamada, avisa cada 20 s y graba a los 60 s
  const w = mundo({ t: A8 - 31 * M, ev: [fila(A8)], anuncios: [anuncio('a', A8)] });
  w.entra('11'); w.entra('12');
  await w.a(A8 - 29.8 * M);
  ok(w.turnos.length === 1 && !w.turnos[0].r, 'hay alguien a la mitad');
  const t0 = w.rel.t;
  w.p.ceder(G); await w.a(t0 + 20 * S);
  w.p.ceder(G); await w.a(t0 + 35 * S);
  ok(!w.adentro() && w.cabinas[0].hasta - t0 <= 35 * S, 'suelta la llamada antes de los 60 s, también a mitad de un turno');
  w.p.ceder(G); await w.a(t0 + 60 * S);
  igual(w.turnos.length, 1, 'y no empieza otro');
  w.p.soltar(G); w.grabando = true;
  await w.a(A8 + 60 * M);
  igual(w.cabinas.length, 1, 'mientras graba no entra');

  // la llamada se vació antes de los 60 s y no se grabó: la prueba sigue, y ese intento no se le contó
  const x = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  x.entra('11'); await x.a(A8 - 29.8 * M);
  x.p.ceder(G); await x.a(A8 - 27 * M);
  ok(x.cabinas.length === 2 && x.adentro(), 'si al final no se grabó, vuelve');
  ok(x.texto().includes('<@11> suena bien · intento 1'), 'y el turno cortado no contó');

  // sin nadie probando, cede en el acto
  const y = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  await y.a(A8 - 25 * M); y.p.ceder(G);
  ok(!y.adentro(), 'sin turno en curso, suelta en el acto');
  // la grabación entra de golpe, con alguien probando
  const z = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  z.entra('11'); await z.a(A8 - 29.8 * M); z.p.soltar(G);
  ok(!z.adentro(), 'soltar es inmediato');
  // ya estaba grabando al llegar la hora
  const q = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  q.grabando = true; q.entra('11'); await q.a(A8);
  igual([q.cabinas.length, q.turnos.length], [0, 0], 'ULAYA ya grabando: no entra');
  // el organizador: por defecto no aguanta; con el ajuste, sólo mientras está abierta
  ok(!y.p.aguanta(G), 'por defecto la grabación no espera nunca');
  const o = mundo({ t: A8 - 31 * M, ev: [fila(A8)], cede: false });
  await o.a(A8 - 30.5 * M); ok(!o.p.aguanta(G), 'con el ajuste: antes de abrir, no');
  await o.a(A8 - 20 * M); ok(o.p.aguanta(G), 'abierta, sí');
  await o.a(A8 - 4.9 * M); ok(!o.p.aguanta(G), 'cerrada, no');
}

// ── 6 · quien se va, quien no contesta, lo que falla ──
{
  const w = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  w.guion = { 13: ['silencio'], 15: ['revienta', 'bien'] };
  w.entra('11'); w.entra('12', { selfMute: true }); w.entra('13'); w.entra('14');
  await w.a(A8 - 29.8 * M);
  w.sale('11'); const t = w.rel.t;
  await w.a(t + 5 * S);
  ok(w.turnos[0].r === 'sefue' && w.texto().includes('🎤 <@12>'), 'se va en su turno: enseguida va el siguiente');
  await w.a(t + 20 * S);
  igual(w.turnos.map((x) => x.id), ['11', '13'], 'el silenciado pierde el turno a los 10 s');
  await w.a(t + 50 * S);
  ok(w.turnos[1].r === 'silencio' && w.turnos[1].fin - w.turnos[1].t <= 30 * S && w.turnos[2].id === '14', 'el que no habla, también');
  w.pone('12', { selfMute: false });
  await w.a(t + 120 * S);
  igual(w.turnos.map((x) => x.id), ['11', '13', '14', '12'], 'y el silenciado, si activa el micro, vuelve a la fila');
  w.entra('11'); await w.a(t + 240 * S);
  ok(w.turnos.length === 5 && w.texto().includes('<@11> suena bien · intento 2'), 'el que se fue gastó un intento');
  w.entra('15'); await w.a(t + 6 * M);
  ok(w.turnos.length === 7 && w.texto().includes('<@15> suena bien · intento 1'), 'un turno que falla no se cuenta, y se repite');

  // la sacan del canal: prueba una vez más, y después descansa hasta el próximo evento
  const x = mundo({ t: A8 - 31 * M, ev: [fila(A8), fila(A8 + 90 * M)] });
  await x.a(A8 - 25 * M);
  const caer = () => { const c = x.cabinas.at(-1); c.salir(); c.alCaerse(); };
  caer(); await x.a(A8 - 24.5 * M); igual(x.cabinas.length, 1, 'no pelea por volver');
  await x.a(A8 - 23 * M); ok(x.adentro(), 'vuelve al minuto');
  caer(); await x.a(A8); igual(x.cabinas.length, 2, 'dos veces: no insiste');
  await x.a(A8 + 61 * M); ok(x.adentro(), 'y en el próximo evento, sí');
  // borran el panel
  x.mensajes.delete(x.panel()[0].id); x.entra('11'); await x.a(A8 + 63 * M);
  igual(x.panel().length, 1, 'si borran el panel, lo vuelve a poner');
}

// ── 7 · reinicio a la mitad ──
{
  const w = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  w.guion = { 11: ['bajo'], 12: ['satura'] };
  w.entra('11'); w.entra('12'); w.entra('13'); w.entra('14');
  await w.a(A8 - 28.4 * M);
  w.sale('11'); w.entra('11'); await w.a(A8 - 28 * M);
  ok(/🎤 <@13>[\s\S]*1\. <@14>\n2\. <@11>/.test(w.texto()), 'antes del reinicio: va el 13, después 14 y 11');
  // el proceso muere acá: la memoria se va, los mensajes y la gente quedan
  const y = mundo({ t: w.rel.t + 20 * S, ev: [fila(A8)], mensajes: w.mensajes, nMsg: { n: 100 } });
  for (const id of ['12', '14', '11', '13']) y.voz.set(id, { channelId: '1', selfMute: false });
  await y.a(y.rel.t + 5 * M);
  igual(y.turnos.map((x) => x.id), ['13', '14', '11'], 'después: la misma fila, y el 12 no repite');
  igual(y.panel().length, 1, 'el mismo panel, sin otro');
  ok(y.texto().includes('<@11> suena bien · intento 2') && y.texto().includes('<@12> satura · intento 1'), 'con los intentos de antes');
  ok(y.sueltos().length <= 1, 'y limpia el mensaje del turno que quedó colgado');
  const p = P.leerPanel(y.panel()[0].embeds[0]);
  ok(p.k === A8 && p.hechos.size === 4, 'el panel se puede volver a leer');
}

// ── 8 · el interruptor ──
{
  const w = mundo({ t: A8 - 31 * M, ev: [fila(A8)], prendida: false });
  w.entra('11'); await w.a(A8 - 20 * M);
  igual([w.cabinas.length, w.mensajes.size], [0, 0], 'apagada: ni entra ni escribe');
  w.prendida = true; await w.a(A8 - 14 * M);
  ok(w.adentro() && w.turnos.length >= 1, 'se prende sin reiniciar');
  w.prendida = false; await w.a(A8 - 8 * M);
  ok(!w.adentro() && w.texto().includes('Cerrada por ahora'), 'y se apaga igual');
  const x = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  x.sinRed = true; await x.a(A8 - 25 * M);
  igual(x.cabinas.length, 0, 'sin poder leer el interruptor, apagada');
  x.sinRed = false; await x.a(A8 - 24 * M); ok(x.adentro(), 'y cuando contesta, abre');
  x.sinRed = true; await x.a(A8 - 10 * M); ok(x.adentro(), 'si después no contesta, vale lo último');
}

// ── 9 · el candado ──
{
  const w = mundo({ t: A8 - 40 * M, ev: [fila(A8)] });
  await w.a(A8 - 32 * M);
  ok(w.cerrado && !w.candados.length, 'fuera de hora sigue cerrado, sin tocarlo de más');
  ok(/^🔒 Abre hoy a las/.test(w.estados.at(-1)[1]), 'y debajo del nombre dice cuándo abre');
  await w.a(A8 - 29 * M);
  ok(!w.cerrado && w.estados.at(-1)[1].startsWith('🟢 Abierta hasta las'), 'abre a la media hora');
  w.entra('11'); await w.a(A8 - 3 * M);
  ok(w.cerrado && !w.adentro(), 'y se cierra cuando ULAYA se va');
  igual(w.candados.map((c) => c.slice(1)), [['abre', G, 1], ['cierra', G, 1]], 'un cambio al abrir y uno al cerrar: sólo «entrar», nada más del canal');
  ok(w.candados[0][0] - (A8 - 30 * M) <= 10 * S && w.candados[1][0] - (A8 - 5 * M) <= 10 * S, 'en su minuto');
  const x = mundo({ t: A8 - 20 * M, ev: [fila(A8)] });
  await x.a(A8 - 19 * M); ok(!x.cerrado, 'si se reinicia a la mitad, lo abre');
  x.grabando = true; await x.a(A8 - 18 * M); ok(x.cerrado, 'mientras graba, cerrado');
  x.grabando = false; await x.a(A8 - 17 * M); ok(!x.cerrado, 'y vuelve a abrir');
  x.prendida = false; await x.a(A8 - 10 * M); ok(x.cerrado, 'al apagarla queda cerrado');
  const y = mundo({ t: A8 - 31 * M, ev: [fila(A8)] });
  y.fallaCandado = true; await y.a(A8 - 26 * M);
  ok(y.adentro() && y.log.filter((l) => l.includes('candado')).length === 1, 'sin permiso para el candado la prueba sigue, y lo avisa una vez');
  y.fallaCandado = false; await y.a(A8 - 24 * M); ok(!y.cerrado, 'y cuando puede, abre');
}

// ── 10 · una persona a la vez ──
{
  const w = mundo({ t: A8 - 29 * M, ev: [fila(A8)], tope: 2 });
  await w.a(A8 - 28 * M);
  w.entra('11'); await w.a(A8 - 28 * M + 40 * S);
  ok(!w.sacados.length, 'en su turno no se saca a nadie');
  await w.a(A8 - 26 * M - 20 * S);
  igual(w.sacados.map((x) => x[0]), ['11'], 'con el canal lleno, el que terminó sale solo');
  const f = w.sacados[0][1] - w.turnos[0].fin;
  ok(f >= P.SALIR_S * S && f <= (P.SALIR_S + 12) * S, `a los ${P.SALIR_S} s de su resultado (${f / S})`);
  w.entra('22'); await w.a(A8 - 24 * M - 30 * S);
  igual(w.turnos.map((x) => x.id), ['11', '22'], 'y pasa el siguiente');
  w.entra('11'); await w.a(A8 - 22 * M - 30 * S); w.entra('11'); await w.a(A8 - 20 * M - 30 * S);
  igual(w.turnos.filter((x) => x.id === '11').length, 3, 'puede volver a entrar: hasta 3 veces');
  w.entra('11'); await w.a(A8 - 19 * M);
  ok(w.turnos.filter((x) => x.id === '11').length === 3 && !w.voz.get('11').channelId, 'sin intentos no se queda tapando la entrada');
  w.guion['33'] = ['bien'];
  w.entra('33', { selfMute: true }); await w.a(A8 - 19 * M + 18 * S); w.pone('33', { selfMute: false }); await w.a(A8 - 17 * M - 30 * S);
  ok(w.turnos.some((x) => x.id === '33'), 'al silenciado le da tiempo de activarlo');
  const x = mundo({ t: A8 - 29 * M, ev: [fila(A8)], tope: 15 });
  await x.a(A8 - 28 * M); x.entra('11'); await x.a(A8 - 20 * M);
  ok(!x.sacados.length && x.voz.get('11').channelId === '1', 'con lugar de sobra no se saca a nadie');
  const y = mundo({ t: A8 - 29 * M, ev: [fila(A8)], tope: 2 });
  y.noSaca = true; await y.a(A8 - 28 * M); y.entra('11'); await y.a(A8 - 25 * M);
  ok(y.adentro() && y.log.some((l) => l.includes('no pude hacer lugar')), 'sin permiso para sacarlo lo dice, y la prueba sigue');
}

console.log(mal ? `🔴 prueba tu mic: ${mal} mal, ${bien} bien` : `✅ prueba tu mic: ${bien} comprobaciones`);
process.exit(mal ? 1 : 0);
