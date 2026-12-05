// 🗺️ La prueba de «Plazas cerca de ti» del lado del Worker (bot/plazas.js, 04/12/2026), sin Cloudflare y sin red:
//   1. lo puro: el cupo (round(n/4) entre 3 y 8), la semana ISO en hora del este, el próximo lunes de una plaza fija
//   2. el recorte: sin Premium, por país las de evento más próximo y después las que tocan esta semana; las demás como pin
//      apagado SIN nombre, cuenta ni fechas (nada de lo bloqueado viaja en la respuesta); con Premium, todo
//   3. el objeto: «¿es Premium?» con la regla de los eventos grabados (pase_premium con su vencimiento, el dueño)
//   4. la ruta del Worker (KV, la sesión, el objeto que no contesta) y el proxy de la página (sin sesión, por el borde;
//      con sesión, su cookie y nunca guardado)
//
//     node bot/plazas_prueba.mjs
import * as PZ from './plazas.js';

let fallas = 0, bien = 0;
const ok = (c, t, extra) => {
  if (c) bien += 1;
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + extra : '')); }
};
// viernes 4/12/2026, 2 PM ET
const AHORA = Date.UTC(2026, 11, 4, 19, 0);

// ── 1. lo puro ───────────────────────────────────────────────────────────────────────────────────────────────────────
ok([0, 1, 2, 3, 4, 5, 10, 13, 20, 30, 34, 60].map(PZ.cupo).join(',') === '0,1,2,3,3,3,3,3,5,8,8,8',
  'el cupo: con 3 o menos, todas; round(n/4) entre 3 y 8 (con 20, 5)', [0, 1, 2, 3, 4, 5, 10, 13, 20, 30, 34, 60].map(PZ.cupo).join(','));
ok(PZ.hoyET(Date.UTC(2026, 11, 5, 3, 0)) === '2026-12-04', 'el día es el de hora del este (las 10 PM del 4 siguen siendo el 4)');
ok(PZ.semanaISO('2026-12-04') === '2026-W49' && PZ.semanaISO('2027-01-01') === '2026-W53' && PZ.semanaISO('2026-12-28') === '2026-W53'
  && PZ.semanaISO('2027-01-04') === '2027-W01', 'la semana ISO, también en el cambio de año', [PZ.semanaISO('2027-01-01'), PZ.semanaISO('2027-01-04')]);
ok(PZ.proximoDia('lunes', '2026-12-04') === '2026-12-07' && PZ.proximoDia('viernes', '2026-12-04') === '2026-12-04'
  && PZ.proximoDia('sábado', '2026-12-04') === '2026-12-05' && PZ.proximoDia('feriado', '2026-12-04') === '',
  'el próximo lunes de una plaza fija (hoy cuenta)');

// ── 2. el recorte ────────────────────────────────────────────────────────────────────────────────────────────────────
const pl = (ig, cc, ciudad, seg, extra) => Object.assign({ ig, nombre: 'Plaza ' + ig, cc, ciudad, tipo: 'plaza', seguidores: seg,
  ultimo: '2026-12-01', lat: 1, lng: 2 }, extra || {});
// Chile: 6 plazas (ven 3) · Perú: 2 (ven las 2)
const D = {
  v: 1, t: '2026-12-04T12:00:00Z',
  plazas: [pl('c1', 'cl', 'Chillán', 100), pl('c2', 'cl', 'Chillán', 900), pl('c3', 'cl', 'Santiago', 50),
    pl('c4', 'cl', 'Santiago', 5000), pl('c5', 'cl', 'Temuco', 10, { fija: { dia: 'lunes', hora: '17:30', lugar: 'la Plaza' } }),
    pl('c6', 'cl', 'Valdivia', 70), pl('p1', 'pe', 'Lima', 1), pl('p2', 'pe', 'Lima', 2)],
  eventos: [{ ig: 'c1', fecha: '2026-12-20', hora: '', lugar: '', link: 'https://www.instagram.com/p/1/' },
    { ig: 'c2', fecha: '2026-12-20', hora: '18:00', lugar: '', link: 'https://www.instagram.com/p/2/' },
    { ig: 'c3', fecha: '2026-12-01', hora: '', lugar: '', link: 'https://www.instagram.com/p/3/' },
    { ig: 'c6', fecha: '2027-01-10', hora: '', lugar: '', link: 'https://www.instagram.com/p/6/' },
    { ig: 'p1', fecha: '2026-12-05', hora: '', lugar: '', link: 'https://www.instagram.com/p/7/' }],
};
const R = PZ.recortar(D, false, AHORA);
const vis = R.plazas.map((p) => p.ig);
ok(R.cupo.cl.join('/') === '3/6' && R.cupo.pe.join('/') === '2/2', 'sin Premium: 3 de 6 en Chile y las 2 de Perú', JSON.stringify(R.cupo));
ok(vis.join(',') === 'c1,c2,c5,p1,p2',
  'Chile: el lunes de la fija (7/12) y las dos del 20/12 (desempate por seguidores: c2 antes que c1); c4, con 5.000, sin fecha, no', vis.join(','));
ok(R.bloqueadas.length === 3 && R.bloqueadas.every((b) => b.bloqueada && b.cc === 'cl' && Object.keys(b).sort().join(',') === 'bloqueada,cc,ciudad,lat,lng'),
  'lo bloqueado viaja como pin apagado: país, ciudad y el punto, nada más', JSON.stringify(R.bloqueadas));
const txt = JSON.stringify(R);
ok(!/"c3"|"c4"|"c6"|Plaza c3|Plaza c4|Plaza c6|instagram\.com\/p\/[36]\//.test(txt),
  'ni el nombre, ni la cuenta, ni el link de una plaza bloqueada aparecen en la respuesta');
ok(R.eventos.map((e) => e.ig + e.fecha).join(',') === 'c12026-12-20,c22026-12-20,p12026-12-05',
  'los eventos: sólo de las plazas que ves y de hoy en adelante', JSON.stringify(R.eventos));
ok(!R.eventos.some((e) => e.fecha < '2026-12-04'), 'lo que ya pasó no sale');
// la rotación: sin fechas, las que se ven cambian con la semana y son las mismas toda la semana
const S = { plazas: Array.from({ length: 20 }, (_, i) => pl('x' + i, 'ar', 'Rosario', i)), eventos: [] };
const sem = (t) => PZ.recortar(S, false, t).plazas.map((p) => p.ig).join(',');
const lun = Date.UTC(2026, 11, 7, 17), mie = Date.UTC(2026, 11, 9, 17), lun2 = Date.UTC(2026, 11, 14, 17);
ok(PZ.recortar(S, false, lun).cupo.ar.join('/') === '5/20', 'con 20 plazas, 5');
ok(sem(lun) === sem(mie), 'la misma semana, las mismas 5', sem(lun) + ' | ' + sem(mie));
ok(sem(lun) !== sem(lun2), 'la semana que viene, otras', sem(lun) + ' | ' + sem(lun2));
// con Premium, todo
const RP = PZ.recortar(D, true, AHORA);
ok(RP.premium && RP.plazas.length === 8 && RP.bloqueadas.length === 0 && RP.cupo.cl.join('/') === '6/6' && RP.eventos.length === 4,
  'con Premium: las 8, ninguna bloqueada y los 4 eventos que vienen', JSON.stringify(RP.cupo));
ok(PZ.recortar(null, false, AHORA).plazas.length === 0 && PZ.recortar({ plazas: 'x' }, true, AHORA).eventos.length === 0,
  'sin payload (todavía no se publicó) no se rompe: listas vacías');

// ── 3. el objeto ─────────────────────────────────────────────────────────────────────────────────────────────────────
const YO = '100000000000000001', OTRO = '100000000000000002', VENCIDO = '100000000000000003';
const O = {
  paseDatos: () => ({ cfg: { temp: 'T1' } }),
  pasePremium: (q, temp) => (temp !== 'T1' ? null : q === YO ? [AHORA - 1000, null] : q === VENCIDO ? [AHORA - 9e9, AHORA - 1000] : null),
};
const pide = async (quien) => (await (await PZ.rutaObjeto(O, new Request('https://avisos/plazas-premium',
  { method: 'POST', body: JSON.stringify({ quien }) }), AHORA)).json()).premium;
ok(await pide(YO) === true && await pide(OTRO) === false && await pide(VENCIDO) === false && await pide('nadie') === false,
  'el objeto: Premium con su rango vigente; sin él, vencido o sin cuenta, no');

// ── 4. la ruta del Worker ────────────────────────────────────────────────────────────────────────────────────────────
const relojReal = Date.now;
Date.now = () => AHORA;
let lecturas = 0, alObjeto = 0;
const envDe = (premium, roto) => ({
  KV: { get: async (k, o) => { lecturas += 1; return k === PZ.CLAVE_KV && o && o.type === 'json' ? JSON.parse(JSON.stringify(D)) : null; } },
  AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, init) => {
    alObjeto += 1;
    if (roto) throw new Error('dormido');
    return new Response(JSON.stringify({ premium: premium && JSON.parse(init.body).quien === YO }));
  } }) },
});
const ses = (q) => async () => q;
PZ.olvidarMemo();
let r = await PZ.ruta(new Request('https://w/plazas'), envDe(true), ses(''));
let j = await r.json();
ok(r.status === 200 && !j.premium && j.cuenta === false && alObjeto === 0 && /public/.test(r.headers.get('cache-control')),
  'sin sesión: lo de todos, sin preguntarle al objeto y con caché pública', r.headers.get('cache-control'));
r = await PZ.ruta(new Request('https://w/plazas'), envDe(true), ses(YO));
j = await r.json();
ok(j.premium && j.plazas.length === 8 && alObjeto === 1 && /no-store/.test(r.headers.get('cache-control')),
  'con sesión y Premium: todo, y nunca guardado');
r = await PZ.ruta(new Request('https://w/plazas'), envDe(true, true), ses(YO));
j = await r.json();
ok(!j.premium && j.plazas.length === 5, 'si el objeto no contesta, se ve lo de todos (nunca de más)');
ok(lecturas === 1, 'KV se lee una vez y el resto sale de lo guardado en la instancia', lecturas);
r = await PZ.ruta(new Request('https://w/plazas', { method: 'POST' }), envDe(true), ses(''));
ok(r.status === 405, 'sólo GET');
Date.now = relojReal;

// el proxy de la página
{
  const { default: proxy } = await import('./paginas/_worker.js');
  const antes = globalThis.fetch;
  let fue = null;
  globalThis.fetch = async (u, init) => { fue = { u: String(u), h: (init && init.headers) || {} }; return new Response('{"plazas":[]}', { status: 200 }); };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  let rp = await proxy.fetch(new Request('https://underlegends.pages.dev/api/plazas'), envP, { waitUntil: () => {} });
  ok(fue && fue.u.endsWith('.workers.dev/plazas') && !fue.h['x-lg-ses'] && rp.status === 200,
    'el proxy: sin sesión va al Worker sin cookie', JSON.stringify(fue));
  fue = null;
  rp = await proxy.fetch(new Request('https://underlegends.pages.dev/api/plazas',
    { headers: { cookie: 'lg_ses=' + 'a'.repeat(40) } }), envP, { waitUntil: () => {} });
  ok(fue && fue.h['x-lg-ses'] === 'a'.repeat(40) && rp.headers.get('cache-control') === 'no-store',
    'con sesión: su cookie viaja y la respuesta no se guarda', JSON.stringify(fue));
  rp = await proxy.fetch(new Request('https://underlegends.pages.dev/api/plazas', { method: 'POST', body: '{}' }), envP, { waitUntil: () => {} });
  ok(rp.status === 405 || rp.status === 403, 'un POST no pasa', rp.status);
  globalThis.fetch = antes;
}

console.log(fallas ? '\n🔴 ' + fallas + ' fallas (' + bien + ' bien)' : '  ✅ plazas: todo bien (' + bien + ' bien)');
if (fallas) process.exit(1);
