// 🗺️ La prueba de «Plazas cerca de ti» del lado del Worker (bot/plazas.js, 04/12/2026), sin Cloudflare y sin red:
//   1. lo puro: la distancia, dónde estás (`geoDe`: el cuadro de 0,1°, el botón, la capital del país), el próximo lunes
//   2. lo que ve cada uno: TODO, para todos (05/12/2026), de la más cerca a la más lejos con su distancia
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
ok(JSON.stringify(PZ.geoDe('-33.44871,-70.66931,gps', 'cl')) === '{"lat":-33.45,"lng":-70.67,"origen":"gps"}'
  && JSON.stringify(PZ.geoDe('-33.44,-70.66,ip', '')) === '{"lat":-33.4,"lng":-70.7,"origen":"ip"}',
  'la exacta (el botón) a 0,01° y la de la conexión a 0,1°, con de dónde salió (06/12/2026)', JSON.stringify(PZ.geoDe('-33.44871,-70.66931,gps', 'cl')));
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
// 👀 desde el 05/12 a las 8:30 PM, todo a la vista para todos (Dlx): nada tapado, con o sin Premium
const R = PZ.recortar(D, false, AHORA, STGO);
ok(R.plazas.map((p) => p.ig).join(',') === 'c1,c2,a1,c3,c4,p1' && R.bloqueadas.length === 0,
  'sin Premium: las 6, de la más cerca a la más lejos, y ninguna tapada', R.plazas.map((p) => p.ig + ':' + p.km).join(','));
ok(R.plazas.every((p) => typeof p.km === 'number') && R.plazas[0].km < 10 && R.radio === 150 && R.geo.origen === 'ip',
  'cada plaza dice a cuántos km está, y la respuesta trae el radio y de dónde salió la ubicación');
ok(R.cupo.cl.join('/') === '2/4' && R.cupo.ar.join('/') === '0/1' && R.cupo.pe.join('/') === '0/1', 'por país: a 150 km de ti, de total', JSON.stringify(R.cupo));
ok(R.eventos.map((e) => e.ig + e.fecha).join(',') === 'c12026-12-20,c42026-12-06,p12026-12-05', 'los eventos: todos, de hoy en adelante', JSON.stringify(R.eventos));
ok(JSON.stringify(PZ.recortar(D, true, AHORA, STGO).plazas) === JSON.stringify(R.plazas), 'el Premium no cambia qué se ve');
const RPRO = PZ.recortar(Object.assign({}, D, { pros: [pl('fms', 'cl', 'Santiago', -33.45, -70.67, { tipo: 'pro', seguidores: 9e5 })],
  eventos_pro: [{ ig: 'fms', fecha: '2026-12-19', hora: '', lugar: '', link: '' }, { ig: 'fms', fecha: '2026-11-01', hora: '', lugar: '', link: '' }] }), false, AHORA, STGO);
ok(RPRO.pros.length === 1 && RPRO.pros[0].km < 10 && RPRO.eventos_pro.length === 1 && !RPRO.plazas.some((p) => p.ig === 'fms'),
  'lo pro viaja aparte, con su distancia y sus fechas de hoy en adelante, y nunca entre las plazas');
const DA = Object.assign({}, D, { archivo: { c1: [{ f: '2026-11-30', q: 'campeon', gan: { n: 'Ana', ig: 'ana.mc' } }, { f: '2026-11-20', q: 'fecha' }] },
  del_mes: [{ ig: 'c1', fechas: 3, posts: 6, campeones: 1 }] });
const RA = PZ.recortar(DA, false, AHORA, STGO), RAP = PZ.recortar(DA, true, AHORA, STGO);
ok(RA.archivo.c1.length === 1 && RA.archivo_n.c1 === 2 && RAP.archivo.c1.length === 2 && RA.del_mes[0].ig === 'c1',
  'el archivo: la última para todos, entero con el Pase (y cuántas hay); las plazas del mes para todos');
const RL = PZ.recortar(D, false, AHORA, PZ.geoDe('', 'pe'));
ok(RL.plazas[0].ig === 'p1' && RL.geo.origen === 'pais', 'sin ubicación pero con país (Perú): desde Lima');
const RN = PZ.recortar(D, false, AHORA, null);
ok(RN.plazas.length === 6 && RN.plazas.every((p) => p.km === undefined), 'sin saber nada: todas, sin distancias');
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

// ── 3b. el aviso al toque (05/12/2026), con el objeto de verdad ─────────────────────────────────────────────────────────
{
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  if (!DatabaseSync) console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el aviso al toque no se prueba');
  else {
    const Av = await import('./avisos.js');
    const db = new DatabaseSync(':memory:');
    const sql = { exec(q, ...ps) {
      const t = String(q).trim();
      if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [], rowsWritten: 0 }; }
      const st = db.prepare(t);
      if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    } };
    const relojR = Date.now;
    Date.now = () => AHORA;
    const o = new Av.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; } }, blockConcurrencyWhile: async (f) => f() }, { KV: { get: async () => null } });
    await new Promise((r) => setTimeout(r, 5));
    o.paseDatos = () => ({ cfg: { temp: 'T1' } });
    o.pasePremium = (q) => (q === YO ? [AHORA - 1000, null] : null);
    const av = async (d) => (await o.fetch(new Request('https://avisos/plazas-aviso', { method: 'POST', body: JSON.stringify(d) }))).json();
    let r = await av({ quien: OTRO, accion: 'si', lat: -33.44, lng: -70.66 });
    ok(r.error === 'premium' && r.on === false, 'sin el Pase no se prende', JSON.stringify(r));
    r = await av({ quien: YO, accion: 'si', lat: -33.44871, lng: -70.66931 });
    ok(r.ok && r.on && r.premium, 'con el Pase se prende', JSON.stringify(r));
    const fila = sql.exec('SELECT lat, lng FROM plaza_aviso WHERE quien = ?', YO).toArray()[0];
    ok(fila && fila.lat === -33.4 && fila.lng === -70.7, 'y se guarda el punto redondeado a 0,1° (nunca el exacto)', JSON.stringify(fila));
    const nuevas = async (eventos) => (await o.fetch(new Request('https://avisos/plazas-nuevas', { method: 'POST', body: JSON.stringify({ eventos }) }))).json();
    const E1 = { ig: 'c1', nombre: 'Plaza c1', fecha: '2026-12-12', hora: '18:00', ciudad: 'Santiago', cc: 'cl', lat: -33.449, lng: -70.669 };
    const E2 = { ig: 'c2', nombre: 'Plaza c2', fecha: '2026-12-13', hora: '', ciudad: 'Valparaíso', cc: 'cl', lat: -33.047, lng: -71.612 };
    const LEJ = { ig: 'p1', nombre: 'Plaza p1', fecha: '2026-12-12', hora: '', ciudad: 'Lima', cc: 'pe', lat: -12.046, lng: -77.043 };
    const VIEJA = Object.assign({}, E1, { fecha: '2026-12-01' });
    r = await nuevas([E1, E2, LEJ, VIEJA]);
    const band = sql.exec("SELECT clave, titulo, cuerpo FROM bandeja WHERE quien = ? ORDER BY clave", YO).toArray();
    const cola = sql.exec("SELECT titulo FROM org_cola WHERE quien = ?", YO).toArray();
    ok(r.ok && r.personas === 1 && band.length === 2 && band[0].clave === 'plz:c1:2026-12-12' && /sáb 12 dic · 18:00 · Santiago · a \d+ km/.test(band[0].cuerpo),
      'las dos cercanas van a su bandeja (la de Lima y la que ya pasó, no)', JSON.stringify(band));
    ok(cola.length === 1 && cola[0].titulo === '📍 2 fechas nuevas cerca de ti', 'y UN push por persona', JSON.stringify(cola));
    r = await nuevas([E1, E2]);
    ok(r.personas === 0 && sql.exec('SELECT COUNT(*) AS n FROM org_cola WHERE quien = ?', YO).toArray()[0].n === 1,
      'la misma fecha otra vez no vuelve a avisar', JSON.stringify(r));
    // 📮 los envíos de la página (06/12/2026)
    const en = async (d) => (await o.fetch(new Request('https://avisos/plazas-enviar', { method: 'POST', body: JSON.stringify(d) }))).json();
    r = await en({ quien: OTRO, tipo: 'plaza', ig: 'https://www.instagram.com/Plaza.Nueva/', cc: 'cl', ciudad: 'Talca', que: 'plaza' });
    ok(r.ok && r.id, 'se puede mandar una plaza que falta (el link de Instagram vale)', JSON.stringify(r));
    ok((await en({ quien: OTRO, tipo: 'plaza', ig: 'plaza.nueva', cc: 'cl', ciudad: 'Talca', que: 'plaza' })).ya, 'la misma otra vez no se duplica');
    ok((await en({ quien: OTRO, tipo: 'plaza', ig: 'x', cc: 'br', ciudad: 'Rio' })).error === 'pais' && (await en({ quien: OTRO, tipo: 'fecha', ig: 'c1', link: 'hola' })).error === 'link',
      'un país que no es de la Liga o un link que no es de un post, no');
    r = await en({ quien: OTRO, tipo: 'fecha', ig: '@c1', link: 'https://www.instagram.com/p/DgjGn7INHbd/?igsh=1' });
    ok(r.ok, 'y la fecha de una plaza, con el link del post', JSON.stringify(r));
    for (let i = 0; i < 4; i += 1) await en({ quien: OTRO, tipo: 'plaza', ig: 'otra' + i, cc: 'ar', ciudad: 'Rosario' });
    ok((await en({ quien: OTRO, tipo: 'plaza', ig: 'otra9', cc: 'ar', ciudad: 'Rosario' })).error === 'tope', 'más de 5 por día, no');
    const pend = (await (await o.fetch(new Request('https://avisos/plazas-envios', { method: 'POST', body: '{}' }))).json()).envios;
    ok(pend.length === 5 && pend[0].ig === 'plaza.nueva' && pend[1].datos.post === 'DgjGn7INHbd' && !JSON.stringify(pend).includes(OTRO),
      'el motor ve los pendientes, sin quién los mandó', JSON.stringify(pend.slice(0, 2)));
    await o.fetch(new Request('https://avisos/plazas-envios-hecho', { method: 'POST', body: JSON.stringify({ hechos: [{ id: pend[0].id, estado: 'ok' },
      { id: pend[1].id, estado: 'no', motivo: 'El post no trae una fecha que viene.' }] }) }));
    const mis = (await (await o.fetch(new Request('https://avisos/plazas-mis-envios', { method: 'POST', body: JSON.stringify({ quien: OTRO }) }))).json()).envios;
    const camp = sql.exec("SELECT titulo, cuerpo FROM bandeja WHERE quien = ? AND clave LIKE 'plzenv:%' ORDER BY clave", OTRO).toArray();
    ok(mis.find((x) => x.id === pend[0].id).estado === 'ok' && mis.find((x) => x.id === pend[1].id).motivo.startsWith('El post') && camp.length === 2
      && camp[0].titulo === '📍 @plaza.nueva ya está en Plazas', 'a quien la mandó le llega cómo terminó, en su lista y en su campana', JSON.stringify(camp));
    // 🔴 12/12/2026 (Lil Drako: «sale que ya está en plazas, pero veo y no están»): lo que el motor viejo rechazó con «Ya está
    // en Plazas.» (estaba en su lista, no en el mapa) vuelve a la fila UNA vez; otro «no» cualquiera, no
    await o.fetch(new Request('https://avisos/plazas-envios-hecho', { method: 'POST', body: JSON.stringify({ hechos: [
      { id: pend[2].id, estado: 'no', motivo: PZ.MOTIVO_YA_VIEJO }, { id: pend[3].id, estado: 'no', motivo: 'No publicó nada en los últimos 4 meses.' }] }) }));
    const pend2 = (await (await o.fetch(new Request('https://avisos/plazas-envios', { method: 'POST', body: '{}' }))).json()).envios;
    ok(pend2.some((x) => x.id === pend[2].id) && !pend2.some((x) => x.id === pend[3].id) && !pend2.some((x) => x.id === pend[0].id),
      'lo rechazado con «Ya está en Plazas.» vuelve a revisarse; lo demás que ya terminó, no', JSON.stringify(pend2.map((x) => x.id)));
    await o.fetch(new Request('https://avisos/plazas-envios-hecho', { method: 'POST', body: JSON.stringify({ hechos: [
      { id: pend[2].id, estado: 'ok', motivo: 'Ya estaba en el mapa.' }] }) }));
    const pend3 = (await (await o.fetch(new Request('https://avisos/plazas-envios', { method: 'POST', body: '{}' }))).json()).envios;
    const c3 = sql.exec('SELECT titulo, cuerpo FROM bandeja WHERE quien = ? AND clave = ?', OTRO, 'plzenv:' + pend[2].id).toArray()[0];
    ok(!pend3.some((x) => x.id === pend[2].id) && c3 && /ya está en Plazas$/.test(c3.titulo) && c3.cuerpo === 'Ya estaba en el mapa. Toca para verla.',
      'y si ya salía en el mapa, «Entró» con «Ya estaba en el mapa.» (y no se reabre de nuevo)', JSON.stringify(c3));
    // 🙋 «Voy»
    const vy = async (d) => (await o.fetch(new Request('https://avisos/plazas-voy', { method: 'POST', body: JSON.stringify(d) }))).json();
    const ID = 'c42030-12-06';
    ok((await vy({ quien: YO, id: ID, si: true })).n === 1 && (await vy({ quien: YO, id: ID, si: true })).n === 1 && (await vy({ quien: OTRO, id: ID, si: true })).n === 2,
      '«Voy» cuenta a cada quien una vez');
    ok((await vy({ quien: YO, id: 'c42020-01-01', si: true })).error === 'paso' && (await vy({ quien: YO, id: "x' OR 1", si: true })).error && (await vy({ quien: '', id: ID, si: true })).error,
      'ni una fecha pasada, ni una clave rara, ni sin cuenta');
    const todos = await vy({}), mio = (await (await o.fetch(new Request('https://avisos/plazas-premium', { method: 'POST', body: JSON.stringify({ quien: YO }) }))).json()).voy;
    ok(todos.n[ID] === 2 && !todos.mios.length && mio.mios.join() === ID && !JSON.stringify([todos, mio]).includes(OTRO), 'se dice cuántos, nunca quiénes; y a cada uno, las suyas', JSON.stringify([todos, mio]));
    ok((await vy({ quien: YO, id: ID, si: false })).n === 1, 'y se puede dejar de ir');
    await o.olvidar({ quien: OTRO });
    ok(PZ.TABLAS_QUIEN.every((t) => sql.exec('SELECT COUNT(*) AS n FROM ' + t + ' WHERE quien = ?', OTRO).toArray()[0].n === 0), '«olvidarme» borra el punto, lo que mandó y a dónde iba');
    r = await av({ quien: YO, accion: 'no' });
    ok(r.ok && !r.on && sql.exec('SELECT COUNT(*) AS n FROM plaza_aviso').toArray()[0].n === 0, 'al apagarlo se borra el punto');
    Date.now = relojR;
  }
}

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
ok(r.status === 200 && !j.premium && j.cuenta === false && alObjeto === 1 && !j.voy && /public/.test(r.headers.get('cache-control'))
  && j.plazas[0].ig === 'c1' && j.plazas[0].km < 10,
  'sin sesión: todo, ordenado desde su zona (lo dice el proxy), con una sola pregunta al objeto (cuántos van) y con caché pública', r.headers.get('cache-control'));
await PZ.ruta(conGeo(), envDe(true), ses(''));
ok(alObjeto === 1, 'y la siguiente visita sin sesión no le vuelve a preguntar');
r = await PZ.ruta(conGeo(), envDe(true), ses(YO));
j = await r.json();
ok(j.premium && j.plazas.length === 6 && alObjeto === 2 && /no-store/.test(r.headers.get('cache-control')),
  'con sesión y Premium: todo, y nunca guardado');
r = await PZ.ruta(conGeo(), envDe(true, true), ses(YO));
j = await r.json();
ok(!j.premium && j.plazas.length === 6, 'si el objeto no contesta, no es Premium (y ve lo mismo que todos)');
ok(lecturas === 1, 'KV se lee una vez y el resto sale de lo guardado en la instancia', lecturas);
r = await PZ.ruta(new Request('https://w/plazas', { method: 'POST' }), envDe(true), ses(''));
ok(r.status === 405, 'sólo GET');
{
  const va = (cuerpo, q) => PZ.ruta(new Request('https://w/plazas/voy', { method: 'POST', body: JSON.stringify(cuerpo) }), envDe(true), ses(q));
  const antes = alObjeto;
  ok((await va({ id: 'c42026-12-06', si: true }, '')).status === 401 && (await va({ id: 'c42026-12-07', si: true }, YO)).status === 404
    && (await va({ id: 'inventada2027-01-01', si: true }, YO)).status === 404 && alObjeto === antes, '«Voy»: con sesión y sólo a una fecha anunciada');
  ok((await va({ id: 'c42026-12-06', si: true }, YO)).status === 200 && (await va({ id: 'c32026-12-07', si: true }, YO)).status === 200
    && (await va({ id: 'inventada2027-01-01', si: false }, YO)).status === 200 && alObjeto === antes + 3, 'vale una anunciada, el próximo lunes de una fija, y dejar de ir siempre');
}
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
  ok(fue && fue.h['x-lg-geo'] === '-33.45,-70.67,gps', 'la ubicación del botón sale a 0,01° (~1 km), nunca más fina', JSON.stringify(fue && fue.h));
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
