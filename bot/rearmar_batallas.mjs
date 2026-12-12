// 🔁 SEPARAR LAS BATALLAS DESPUÉS (25/11/2026, Dlx: «haz todas»). Si ULAYA no pudo separar las batallas en el momento —la
// llave no estaba tocada todavía, o no las ubicó (DESGRACIAS EN TOKYO VOL 35, 24/11)—, deja `habla.json` (quién habló
// cuándo, sin audio). Con eso y la llave de AHORA esto hace lo mismo que `entregarBatallas()` de index.js, pero sin estar
// grabando.
//
// 🧰 (12/12/2026) Y AHORA ES LITERALMENTE LO MISMO: los dos pasan por `armarBatallas()` y `filaBatalla()` de batallas.js.
// Antes esto armaba su propia fila y perdía la música (`guion.musica` salía vacía aunque habla.json la trae desde el
// 01/12), `personas`, `nota`, `anclada` y los nombres de la llamada (`completarIds(…, new Map())`: el lado sin cuenta no se
// buscaba nunca). Lo único que no puede hacer es el audio de cada batalla: las pistas por persona sólo existen en ULAYA, así
// que no trae `pistas`, `niveles` ni `voz_e` (el motor corta de la grabación entera, como siempre).
//
// Uso: LG_CICLO=<clave del ciclo> node bot/rearmar_batallas.mjs <habla.json> > batallas.json
//      node bot/rearmar_batallas.mjs <habla.json> --llaves <llaves.json>   (las llaves de un archivo, sin el Worker: pruebas)
// Escribe por la salida el mismo JSON que ULAYA adjunta como batallas.json; los cortes del audio los hace quien lo llama.
// (vive en bot/ y no en grabador/ a propósito: un push a grabador/ reinicia ULAYA en Railway y corta la grabación)
import fs from 'node:fs';
import { armarBatallas, filaBatalla, relojDe, MIN_CLIP_S } from '../grabador/batallas.js';
// batallas.js no importa nada de afuera: esto corre en un runner sin `npm install`. La clave del ciclo la pasa quien llama
// (LG_CICLO, de bot/clave_ciclo.py): vivo.js la sabe armar pero importa discord.js

const VIGIA = 'https://liga-global-bot.liga-global-ul.workers.dev';

const h = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const inicio = new Date(h.inicio).getTime();
const seg = Number(h.seg) || 0;
const habla = new Map(Object.entries(h.habla || {}));
const musica = new Map(Object.entries(h.musica || {}));
// 📛 los nombres en la llamada (habla.json los trae desde el 12/12/2026; antes, ninguno)
const voces = new Map(Object.entries(h.nombres || {}).map(([id, ns]) => [id, Array.isArray(ns) ? ns : [ns]]));
// 🕰️ las pausas: [ms de la grabación donde se cortó, ms afuera]
const cortes = Array.isArray(h.cortes) ? h.cortes : [];
const afuera = cortes.reduce((s, [, x]) => s + (Number(x) || 0), 0);

const iL = process.argv.indexOf('--llaves');
let d = {};
if (iL > 0) d = JSON.parse(fs.readFileSync(process.argv[iL + 1], 'utf8'));
else {
  const q = new URLSearchParams({ g: h.servidor, desde: String(inicio), hasta: String(inicio + seg * 1000 + afuera + 3600000) });
  const r = await fetch(VIGIA + '/avisos/batallas?' + q, { headers: { 'x-lg-ciclo': process.env.LG_CICLO || '' },
    signal: AbortSignal.timeout(30000) });
  d = r.ok ? await r.json() : {};
}
// ⚓ IGUAL QUE ULAYA (26/11/2026): con las anclas y los nombres completados. Sin ellas esto separaba distinto que la
// entrega —en WOF del 25/11 rearmó «semifinales-mats-vs-tmax-turbo-pn» de la PRIMERA grabación, cuando esa semifinal se
// jugó en la segunda—. Las anclas son ms de reloj y el segundo de la grabación es la resta, sin lo que estuvo afuera
// antes de ese instante (desde el 12/12 habla.json trae las pausas; antes el ancla caía hasta esos minutos más tarde)
const aSeg = (ts) => {
  let fuera = 0;
  for (const [en, x] of cortes) if (inicio + Number(en) + fuera < ts) fuera += Number(x) || 0;
  return (ts - inicio - fuera) / 1000;
};
const { bs, faltan, completos } = armarBatallas({ llaves: d.llaves, habla, musica, seg, aSeg, voces,
  reloj: (s) => relojDe(s, inicio, cortes) });
process.stdout.write(JSON.stringify({
  v: 1, servidor: h.servidor, inicio: h.inicio, rearmado: true, ...(cortes.length ? { cortes } : {}),
  batallas: bs.map(filaBatalla), sin_ubicar: faltan, de_la_llamada: completos.length,
}));
process.stderr.write(`⚔️ ${bs.length} batallas ubicadas (${bs.filter((b) => !b.corta).length} de ${MIN_CLIP_S} s o más)\n`);
