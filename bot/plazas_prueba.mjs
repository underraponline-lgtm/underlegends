// 🗺️ La prueba de «Plazas cerca de ti» del lado del Worker (bot/plazas.js, 04/12/2026), sin Cloudflare y sin red:
//   1. lo puro: la distancia, dónde estás (`geoDe`: el cuadro de 0,1°, el botón, la capital del país), el próximo lunes
//   2. el recorte POR DISTANCIA (05/12/2026): sin Premium, abiertas las de menos de 150 km y, si no llegan a 3, las 3 más
//      cercanas; las demás como pin tapado SIN nombre, cuenta ni fechas (nada de lo tapado viaja en la respuesta); con
//      Premium, todo
//   3. el objeto: «¿es Premium?» con la regla de los eventos grabados (pase_premium con su vencimiento, el dueño)
//   4. la ruta del Worker (KV, la sesión, el objeto que no contesta, la ubicación) y el proxy de la página (sin sesión, por
//      el borde y por cuadro; con sesión, su cookie y nunca guardado; la ubicación redondeada antes de salir)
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
ok(Math.abs(PZ.km(-33.45, -70.67, -33.05, -71.62) - 100) < 10, 'Santiago–Valparaíso, unos 100 km', PZ.km(-33.45, -70.67, -33.05, -71.62));
ok(PZ.hoyET(Date.UTC(2026, 11, 5, 3, 0)) === '2026-12-04', 'el día es el de hora del este (las 10 PM del 4 siguen siendo el 4)');
ok(JSON.stringify(PZ.geoDe('-33.44,-70.66,gps', 'cl')) === '{"lat":-33.4,"lng":-70.7,"origen":"gps"}'
  && PZ.geoDe('-33.44,-70.66,ip', '').origen === 'ip', 'la ubicación, redondeada a 0,1°, con de dónde salió', JSON.stringify(PZ.geoDe('-33.44,-70.66,gps', 'cl')));
ok(JSON.stringify(PZ.geoDe('', 'PE')) === '{"lat":-12,"lng":-77,"origen":"pais"}' && PZ.geoDe('basura', 'xx') === null
  && PZ.geoDe('99,10,ip', '') === null, 'sin ubicación, la capital del país; sin país (o con una ubicación imposible), nada');
ok(PZ.proximoDia('lunes', '2026-12-04') === '2026-12-07' && PZ.proximoDia('viernes', '2026-12-04') === '2026-12-04'
  && PZ.proximoDia('sábado', '2026-12-04') === '2026-12-05' && PZ.proximoDia('feriado', '2026-12-04') === '',
  'el próximo lunes de una plaza fija (hoy cuenta)');

// ── 2. el recorte ────────────────────────────────────────────────────────────────────────────────────────────────────
const pl = (ig, cc, ciudad, lat, lng, extra) => Object.assign({ ig, nombre: 'Plaza ' + ig, cc, ciudad, tipo: 'plaza', seguidores: 10,
  ultimo: '2026-12-01', lat, lng }, extra || {});
const D = {
  v: 1, t: '2026-12-04T12:00:00Z',
  plazas: [pl('c1', 'cl', 'Santiago', -33.449, -70.669), pl('c2', 'cl', 'Valparaíso', -33.047, -71.612),
    pl('c3', 'cl', 'Chillán', -36.607, -72.103, { fija: { dia: 'lunes', hora: '17:30', lugar: 'la Plaza' } }),
    pl('c4', 'cl', 'Concepción', -36.827, -73.05), pl('a1', 'ar', 'Mendoza', -32.889, -68.845), pl('p1', 'pe', 'Lima', -12.046, -77.043)],
  eventos: [{ ig: 'c1', fecha: '2026-12-20', hora: '', lugar: '', link: 'https://www.instagram.com/p/1/' },
    { ig: 'c2', fecha: '2026-12-01', hora: '', lugar: '', link: 'https://www.instagram.com/p/2/' },
    { ig: 'c4', fecha: '2026-12-06', hora: '', lugar: '', link: 'https://www.instagram.com/p/4/' },
    { ig: 'p1', fecha: '2026-12-05', hora: '', lugar: '', link: 'https://www.instagram.com/p/7/' }],
};
const STGO = PZ.geoDe('-33.4,-70.7,ip', 'cl');
const R = PZ.recortar(D, false, AHORA, STGO);
ok(R.plazas.map((p) => p.ig).join(',') === 'c1,c2,a1', 'desde Santiago: las dos de menos de 150 km y, para llegar a 3, Mendoza (otro país)',
  R.plazas.map((p) => p.ig + ':' + p.km).join(','));
ok(R.plazas.every((p) => typeof p.km === 'number') && R.plazas[0].km < 10 && R.radio === 150 && R.geo.origen === 'ip',
  'cada plaza dice a cuántos km está, y la respuesta trae el radio y de dónde salió la ubicación');
ok(R.cupo.cl.join('/') === '2/4' && R.cupo.ar.join('/') === '1/1' && R.cupo.pe.join('/') === '0/1', 'por país: abiertas de total', JSON.stringify(R.cupo));
ok(R.bloqueadas.length === 3 && R.bloqueadas.every((b) => b.bloqueada && Object.keys(b).sort().join(',') === 'bloqueada,cc,ciudad,km,lat,lng')
  && R.bloqueadas[0].km <= R.bloqueadas[2].km, 'lo tapado viaja como pin: país, ciudad, el punto y la distancia, de la más cerca a la más lejos', JSON.stringify(R.bloqueadas));
const txt = JSON.stringify(R);
ok(!/"c3"|"c4"|"p1"|Plaza c3|Plaza c4|Plaza p1|instagram\.com\/p\/[47]\//.test(txt),
  'ni el nombre, ni la cuenta, ni el link de una plaza tapada aparecen en la respuesta');
ok(R.eventos.map((e) => e.ig + e.fecha).join(',') === 'c12026-12-20', 'los eventos: sólo de las abiertas y de hoy en adelante', JSON.stringify(R.eventos));
const RL = PZ.recortar(D, false, AHORA, PZ.geoDe('', 'pe'));
ok(RL.plazas[0].ig === 'p1' && RL.plazas.length === 3 && RL.geo.origen === 'pais', 'sin ubicación pero con país (Perú): desde Lima, y nunca menos de 3');
const RN = PZ.recortar(D, false, AHORA, null);
ok(RN.plazas.map((p) => p.ig).sort().join(',') === 'c3,c4,p1' && RN.plazas.every((p) => p.km === undefined),
  'sin saber nada: las 3 con la fecha más próxima (la fija cuenta su lunes) y sin distancias', RN.plazas.map((p) => p.ig).join(','));
const RP = PZ.recortar(D, true, AHORA, STGO);
ok(RP.premium && RP.plazas.length === 6 && RP.bloqueadas.length === 0 && RP.cupo.cl.join('/') === '4/4' && RP.eventos.length === 3
  && RP.plazas[RP.plazas.length - 1].ig === 'p1', 'con Premium: las 6, de la más cerca a la más lejos, y los 3 eventos que vienen', JSON.stringify(RP.cupo));
ok(PZ.recortar(null, false, AHORA, STGO).plazas.length === 0 && PZ.recortar({ plazas: 'x' }, true, AHORA).eventos.length === 0,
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
const conGeo = (h) => new Request('https://w/plazas', { headers: Object.assign({ 'x-lg-geo': '-33.4,-70.7,ip', 'x-lg-pais': 'cl' }, h || {}) });
let r = await PZ.ruta(conGeo(), envDe(true), ses(''));
let j = await r.json();
ok(r.status === 200 && !j.premium && j.cuenta === false && alObjeto === 0 && /public/.test(r.headers.get('cache-control'))
  && j.plazas.map((p) => p.ig).join(',') === 'c1,c2,a1',
  'sin sesión: lo de su zona (lo dice el proxy), sin preguntarle al objeto y con caché pública', r.headers.get('cache-control'));
r = await PZ.ruta(conGeo(), envDe(true), ses(YO));
j = await r.json();
ok(j.premium && j.plazas.length === 6 && alObjeto === 1 && /no-store/.test(r.headers.get('cache-control')),
  'con sesión y Premium: todo, y nunca guardado');
r = await PZ.ruta(conGeo(), envDe(true, true), ses(YO));
j = await r.json();
ok(!j.premium && j.plazas.length === 3, 'si el objeto no contesta, se ve lo de todos (nunca de más)');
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
  rp = await proxy.fetch(new Request('https://underlegends.pages.dev/api/plazas?lat=-33.44871&lng=-70.66931'), envP, { waitUntil: () => {} });
  ok(fue && fue.h['x-lg-geo'] === '-33.4,-70.7,gps', 'la ubicación del botón sale redondeada a 0,1° (nunca la exacta)', JSON.stringify(fue && fue.h));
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
