// 🗺️ «PLAZAS CERCA DE TI» (Dlx, 04/12/2026: «agreguemos esta página a la website»). Las plazas y los eventos presenciales
// de freestyle de cada país, sobre un mapa (web/src/plazas.jsx, detrás de `?prev=plazas`).
//
// De dónde sale: el motor (repo privado, `plazas_ig.py --publicar`) junta lo comprobado en Instagram y lo leído de los
// afiches, y lo deja en KV (`plazas:web`): `{v, t, plazas: [{ig, nombre, cc, ciudad, tipo, seguidores, ultimo, lat, lng,
// fija?}], eventos: [{ig, fecha, hora, lugar, link}]}`. Sólo plazas ACTIVAS (publicaron en los últimos 120 días).
//
// 👀 TODO A LA VISTA PARA TODOS (Dlx, 05/12/2026, 8:30 PM: «tienes razón acerca de lo de premium, que debería ser visible
// para todos, pero necesitamos que el Pase Premium dé cosas aquí»). Ya no hay plazas tapadas: cada uno ve todas, con a
// cuántos km de él está cada una, y la página abre en lo que tiene a menos de `RADIO_KM`. Lo del Premium en Plazas va
// aparte (no esconde datos). Duró unas horas: el 05/12 hubo un «abiertas a 150 km, el resto tapado» y antes un «5 de
// 20 que rota por semana».
// DÓNDE ESTÁS: lo manda el proxy de la página (`x-lg-geo: lat,lng,origen`), redondeado a 0,1° (~11 km): la ciudad
// aproximada que Cloudflare saca de la conexión (`ip`), o la del botón «Usar mi ubicación» (`gps`). No se guarda en ningún
// lado. Sin ubicación, la capital de tu país (`x-lg-pais`); y sin país, las plazas sin distancia.
// ⚠️ EL RECORTE ES ACÁ Y NUNCA EN EL NAVEGADOR: si la página recibiera todo y escondiera, cualquiera las vería en la
// respuesta. Quién es Premium lo dice el objeto con `premiumObjeto()` de bot/grabados.js (el rol pago, el regalado, la
// prueba de 14 días y el dueño): la misma regla que los eventos grabados, no otra.
//
// ⚡ Barato (10 ms de CPU por pedido): una lectura de KV con caché del borde, el JSON parseado se guarda un minuto en la
// instancia, y el recorte es una distancia por plaza (unas cien). Sin sesión, el proxy de la página lo guarda en el borde
// por cuadro de 0,1° (`/api/plazas` en bot/paginas/_worker.js); con sesión, nunca (cada uno ve otra cosa).
import { premiumObjeto } from './grabados.js';

export const CLAVE_KV = 'plazas:web';
export const RADIO_KM = 150;
export const MIN_ABIERTAS = 3;
const MEMO_MS = 60000;

const json = (x, st = 200, cache = 'no-store') => new Response(JSON.stringify(x), { status: st, headers: {
  'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

/** La capital de cada país de la Liga: dónde estás si no se sabe más que el país. */
export const CAPITAL = { ar: [-34.6, -58.4], bo: [-16.5, -68.1], cl: [-33.4, -70.7], co: [4.7, -74.1], cr: [9.9, -84.1],
  cu: [23.1, -82.4], do: [18.5, -69.9], ec: [-0.2, -78.5], es: [40.4, -3.7], gt: [14.6, -90.5], hn: [14.1, -87.2],
  mx: [19.4, -99.1], ni: [12.1, -86.3], pa: [9.0, -79.5], pe: [-12.0, -77.0], pr: [18.5, -66.1], py: [-25.3, -57.6],
  sv: [13.7, -89.2], us: [38.9, -77.0], uy: [-34.9, -56.2], ve: [10.5, -66.9] };

/** La distancia entre dos puntos, en km (redonda: es para mostrar y para el radio). */
export function km(la1, lo1, la2, lo2) {
  const r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

/** `x-lg-geo` + `x-lg-pais` → `{lat, lng, origen}` (redondeado a 0,1°), o `null`. */
export function geoDe(cab, pais) {
  const [la, lo, org] = String(cab || '').split(',');
  const lat = Number(la), lng = Number(lo);
  const r1 = (x) => Math.round(x * 10) / 10;
  if (la && lo && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    // 🎯 la exacta (el botón) llega a 0,01° y se queda así (~1 km); la de la conexión, a 0,1°
    const r2 = (x) => Math.round(x * 100) / 100;
    return org === 'gps' ? { lat: r2(lat), lng: r2(lng), origen: 'gps' } : { lat: r1(lat), lng: r1(lng), origen: 'ip' };
  }
  const c = CAPITAL[String(pais || '').toLowerCase()];
  return c ? { lat: c[0], lng: c[1], origen: 'pais' } : null;
}

/** El día de hoy en hora del este, `YYYY-MM-DD`. */
export function hoyET(ahora = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(ahora));
}

/** La semana ISO de un día `YYYY-MM-DD`: `2026-W49`. */
export function semanaISO(dia) {
  const [a, m, d] = String(dia).split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d));
  const ds = (t.getUTCDay() + 6) % 7;                     // lunes = 0
  t.setUTCDate(t.getUTCDate() - ds + 3);                  // el jueves de esa semana decide el año
  const a1 = t.getUTCFullYear();
  const j1 = new Date(Date.UTC(a1, 0, 4));
  const s = 1 + Math.round(((t - j1) / 864e5 - 3 + ((j1.getUTCDay() + 6) % 7)) / 7);
  return a1 + '-W' + String(s).padStart(2, '0');
}

const DIAS = { domingo: 0, lunes: 1, martes: 2, 'miércoles': 3, miercoles: 3, jueves: 4, viernes: 5, 'sábado': 6, sabado: 6 };
/** El próximo día `dia` (de la semana) desde `hoy`, inclusive: `YYYY-MM-DD`, o `''`. */
export function proximoDia(dia, hoy) {
  const w = DIAS[String(dia || '').toLowerCase()];
  if (w === undefined) return '';
  const [a, m, d] = hoy.split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d));
  t.setUTCDate(t.getUTCDate() + ((w - t.getUTCDay() + 7) % 7));
  return t.toISOString().slice(0, 10);
}

// FNV-1a: el orden de la semana, igual en todas las instancias
function h32(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Lo que ve quien mira. `d`: el payload de KV; `premium`: si tiene el Pase Premium (no cambia QUÉ se ve, ver arriba);
 * `geo`: dónde está (`geoDe()`), o `null`. Devuelve `{v, t, premium, radio, geo, cupo: {cc: [cerca, total]}, plazas,
 * bloqueadas: [], eventos}`, las plazas de la más cerca a la más lejos con su `km` si se sabe dónde estás. `bloqueadas`
 * queda vacío (la página vieja lo lee). Los eventos son los de hoy en adelante.
 */
export function recortar(d, premium, ahora = Date.now(), geo = null) {
  const P = Array.isArray(d && d.plazas) ? d.plazas.filter((p) => p && p.ig && p.cc) : [];
  const hoy = hoyET(ahora);
  const E = (Array.isArray(d && d.eventos) ? d.eventos : []).filter((e) => e && e.ig && String(e.fecha || '') >= hoy);
  const out = { v: 3, t: (d && d.t) || '', premium: !!premium, radio: RADIO_KM, geo: geo || null, cupo: {}, plazas: [],
    bloqueadas: [], eventos: E };
  out.plazas = P.map((p) => (geo && Number.isFinite(Number(p.lat)) ? Object.assign({}, p, { km: km(geo.lat, geo.lng, Number(p.lat), Number(p.lng)) }) : p));
  if (geo) out.plazas.sort((a, b) => a.km - b.km || (a.ig < b.ig ? -1 : 1));
  // 🏆 lo pro (FMS, BDM Gold, DEM: Dlx, 05/12/2026, «no son plazas»): aparte, con sus fechas, para la página «Eventos pro»
  const conKm = (p) => (geo && Number.isFinite(Number(p.lat)) ? Object.assign({}, p, { km: km(geo.lat, geo.lng, Number(p.lat), Number(p.lng)) }) : p);
  out.pros = (Array.isArray(d && d.pros) ? d.pros.filter((p) => p && p.ig && p.cc) : []).map(conKm)
    .sort((a, b) => (Number(b.seguidores) || 0) - (Number(a.seguidores) || 0));
  out.eventos_pro = (Array.isArray(d && d.eventos_pro) ? d.eventos_pro : []).filter((e) => e && e.ig && String(e.fecha || '') >= hoy);
  // 🗂️ el archivo de cada plaza (06/12/2026, Dlx: «El archivo de cada plaza»): la última entrada para todos y el archivo
  // entero con el Pase (`archivo_n` dice cuántas hay); y las plazas del mes, para todos
  const A = d && d.archivo && typeof d.archivo === 'object' ? d.archivo : {};
  out.archivo = {};
  out.archivo_n = {};
  for (const ig of Object.keys(A)) {
    const L = Array.isArray(A[ig]) ? A[ig] : [];
    if (!L.length) continue;
    out.archivo_n[ig] = L.length;
    out.archivo[ig] = premium ? L : L.slice(0, 1);
  }
  out.del_mes = (Array.isArray(d && d.del_mes) ? d.del_mes : []).filter((x) => x && x.ig).slice(0, 5);
  for (const p of out.plazas) {
    const c = out.cupo[p.cc] || (out.cupo[p.cc] = [0, 0]);
    c[1] += 1;
    if (p.km !== undefined && p.km <= RADIO_KM) c[0] += 1;
  }
  return out;
}

// ── el objeto: ¿es Premium?, y el AVISO AL TOQUE ────────────────────────────────────────────────────────────────────────
// 🔔 Dlx, 05/12/2026, a qué da el Pase Premium en Plazas: «Aviso al toque», «Descuento en plazas socias», «Sellos de plaza»
// (y «otros más»). Esto es el primero: con el Pase, cuando una plaza a menos de `RADIO_KM` de ti anuncia una fecha, te
// llega a la campana (la bandeja de la página) y, si tienes los avisos prendidos en un aparato, al aparato. Sin el Pase
// las fechas se ven igual en la página: lo que da el Pase es enterarse sin entrar.
// DÓNDE ESTÁS, PARA AVISARTE: lo único que se guarda es el punto que tú mandas al prenderlo, redondeado a 0,1° (~11 km),
// en la tabla `plaza_aviso` del objeto. Al apagarlo se borra. Si el Pase vence, la fila queda pero no se avisa nada.
// Las fechas nuevas las manda el motor al publicar (`plazas_ig.py --publicar`, con la clave del ciclo): sólo las que no
// estaban en lo publicado antes. Un push POR PERSONA por tanda (si son tres, «3 fechas nuevas cerca de ti»), y en la
// bandeja una por fecha. Sale por la cola de los organizadores (`org_cola`), que el vigía manda cada minuto.
const HUB_PLAZAS = 'https://underlegends.pages.dev/freestyle-rap/plazas';
export const AVISO_MAX = 5000;
const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** «sáb 13 dic» de un `YYYY-MM-DD` */
export function fechaCorta(s) {
  const [a, m, d] = String(s).split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d));
  return DIAS_C[t.getUTCDay()] + ' ' + d + ' ' + MESES_C[m - 1];
}
function tablaAviso(o) {
  o.sql.exec('CREATE TABLE IF NOT EXISTS plaza_aviso (quien TEXT PRIMARY KEY, lat REAL NOT NULL, lng REAL NOT NULL, t INTEGER NOT NULL)');
}
const claveAviso = (e) => 'plz:' + String(e.ig).slice(0, 40) + ':' + e.fecha;

/** `/plazas-aviso` del objeto: ver si lo tienes (`ver`), prenderlo con tu punto (`si`, sólo con el Pase) o apagarlo (`no`). */
export function avisoPlazas(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || '');
  if (!/^[0-9]{5,25}$/.test(quien)) return { error: 'faltan datos' };
  tablaAviso(o);
  const premium = premiumObjeto(o, quien, ahora);
  const hay = () => o.sql.exec('SELECT 1 AS x FROM plaza_aviso WHERE quien = ?', quien).toArray().length > 0;
  if (d.accion === 'no') {
    o.sql.exec('DELETE FROM plaza_aviso WHERE quien = ?', quien);
    return { ok: true, premium, on: false };
  }
  if (d.accion !== 'si') return { ok: true, premium, on: hay() };
  if (!premium) return { error: 'premium', premium: false, on: false };
  // ⚠️ LO QUE SE GUARDA, a 0,1° (~11 km) aunque venga la exacta: el aviso mira 150 km a la redonda y el punto queda en el
  // objeto mientras esté prendido. La exacta (0,01°) sólo sirve para medir y no se guarda en ningún lado
  const g0 = geoDe(String(d.lat) + ',' + String(d.lng) + ',gps', '');
  const g = g0 ? Object.assign({}, g0, { lat: Math.round(g0.lat * 10) / 10, lng: Math.round(g0.lng * 10) / 10 }) : null;
  if (!g) return { error: 'ubicacion', premium, on: hay() };
  o.sql.exec('INSERT OR REPLACE INTO plaza_aviso (quien, lat, lng, t) VALUES (?, ?, ?, ?)', quien, g.lat, g.lng, ahora);
  return { ok: true, premium, on: true };
}

/** `/plazas-nuevas` del objeto (el motor, con la clave): las fechas nuevas, a la bandeja y a la cola de quien las tiene cerca. */
export function plazasNuevas(o, d, ahora = Date.now()) {
  tablaAviso(o);
  const hoy = hoyET(ahora);
  const evs = (Array.isArray(d && d.eventos) ? d.eventos : []).filter((e) => e && e.ig && /^\d{4}-\d{2}-\d{2}$/.test(String(e.fecha || ''))
    && String(e.fecha) >= hoy && Number.isFinite(Number(e.lat)) && Number.isFinite(Number(e.lng))).slice(0, 200);
  if (!evs.length) return { ok: true, eventos: 0, personas: 0 };
  const subs = o.sql.exec('SELECT quien, lat, lng FROM plaza_aviso LIMIT ?', AVISO_MAX).toArray();
  let personas = 0, avisos = 0;
  for (const s of subs) {
    if (!premiumObjeto(o, s.quien, ahora)) continue;
    const cerca = evs.map((e) => ({ e, k: km(s.lat, s.lng, Number(e.lat), Number(e.lng)) })).filter((x) => x.k <= RADIO_KM)
      .sort((a, b) => (a.e.fecha < b.e.fecha ? -1 : a.e.fecha > b.e.fecha ? 1 : a.k - b.k));
    const nuevos = cerca.filter((x) => !o.sql.exec('SELECT 1 AS x FROM bandeja WHERE quien = ? AND clave = ? LIMIT 1', s.quien, claveAviso(x.e)).toArray().length);
    if (!nuevos.length) continue;
    for (const { e, k } of nuevos) {
      const nombre = String(e.nombre || '@' + e.ig).slice(0, 60);
      const cuerpo = [fechaCorta(e.fecha) + (e.hora ? ' · ' + String(e.hora).slice(0, 5) : ''), String(e.ciudad || '').slice(0, 40), 'a ' + k + ' km'].filter(Boolean).join(' · ');
      o.aBandeja(s.quien, claveAviso(e), 'plaza', '📍 ' + nombre + ' anunció fecha', cuerpo, HUB_PLAZAS, '', ahora);
      avisos += 1;
    }
    const x0 = nuevos[0];
    const titulo = nuevos.length === 1 ? '📍 ' + String(x0.e.nombre || '@' + x0.e.ig).slice(0, 60) + ' anunció fecha' : '📍 ' + nuevos.length + ' fechas nuevas cerca de ti';
    const cuerpo = nuevos.length === 1 ? fechaCorta(x0.e.fecha) + ' · a ' + x0.k + ' km de ti · toca para verla'
      : nuevos.slice(0, 3).map((x) => String(x.e.nombre || x.e.ig).slice(0, 30)).join(', ') + ' · toca para verlas';
    o.sql.exec('INSERT INTO org_cola (quien, clave, titulo, cuerpo, url, t) VALUES (?, ?, ?, ?, ?, ?)', s.quien,
      'plz' + hoy + ':' + nuevos.length, titulo, cuerpo, HUB_PLAZAS, ahora);
    personas += 1;
  }
  return { ok: true, eventos: evs.length, personas, avisos };
}

// ── 📮 AGREGA TU PLAZA Y SUBE TU FECHA, DESDE LA PÁGINA (Dlx, 06/12/2026: «me gusta agrega tu plaza, pero tiene que ser
// enviada desde la página web»; y «Sube tu fecha»). Cualquiera que entró con Discord manda una cuenta de Instagram que
// falta (con su país, su ciudad y qué es) o el link del post de una fecha de una plaza que ya está. Quedan en la tabla
// `plaza_envio` del objeto y las revisa el motor (`plazas_ig.py --envios`, en la corrida de cada madrugada): si la cuenta
// se puede leer, publicó en 4 meses y parece de freestyle, entra; la fecha, si el post es de esa plaza y trae una fecha que
// viene. A quien la mandó le llega a la campana si entró o por qué no. Tope: `ENVIOS_DIA` por persona por día.
export const ENVIOS_DIA = 5;
const IG_RE = /^[A-Za-z0-9._]{1,30}$/;
const TIPOS_PLAZA = ['plaza', 'liga', 'colectivo', 'torneo', 'productora'];
function tablaEnvio(o) {
  o.sql.exec('CREATE TABLE IF NOT EXISTS plaza_envio (id INTEGER PRIMARY KEY AUTOINCREMENT, quien TEXT NOT NULL, tipo TEXT NOT NULL, ' +
    'ig TEXT NOT NULL, datos TEXT NOT NULL, t INTEGER NOT NULL, estado TEXT NOT NULL DEFAULT \'pendiente\', motivo TEXT NOT NULL DEFAULT \'\', ' +
    'hecho_t INTEGER NOT NULL DEFAULT 0)');
}
/** «@cuenta», «instagram.com/cuenta/» o «cuenta» → «cuenta» (o `''`) */
export function igDe(x) {
  const s = String(x || '').trim().replace(/^@/, '');
  const m = /instagram\.com\/([A-Za-z0-9._]{1,30})\/?/i.exec(s);
  const h = (m ? m[1] : s).toLowerCase();
  return IG_RE.test(h) && !['p', 'reel', 'reels', 'stories', 'explore'].includes(h) ? h : '';
}
/** el código de un post («instagram.com/p/ABC123/» o «/reel/ABC123») → «ABC123» (o `''`) */
export function postDe(x) {
  const m = /instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|reels)\/([A-Za-z0-9_-]{5,40})/i.exec(String(x || ''));
  return m ? m[1] : '';
}

/** `/plazas-enviar` del objeto: una plaza que falta (`tipo: 'plaza'`) o la fecha de una que está (`tipo: 'fecha'`). */
export function enviar(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || '');
  if (!/^[0-9]{5,25}$/.test(quien)) return { error: 'faltan datos' };
  tablaEnvio(o);
  const hoy = o.sql.exec('SELECT COUNT(*) AS n FROM plaza_envio WHERE quien = ? AND t > ?', quien, ahora - 864e5).toArray()[0].n;
  if (hoy >= ENVIOS_DIA) return { error: 'tope', tope: ENVIOS_DIA };
  let ig = '', datos = {};
  if (d.tipo === 'plaza') {
    ig = igDe(d.ig);
    const cc = String(d.cc || '').toLowerCase();
    const ciudad = String(d.ciudad || '').replace(/[<>{}]/g, '').trim().slice(0, 60);
    if (!ig) return { error: 'cuenta' };
    if (!CAPITAL[cc]) return { error: 'pais' };
    if (ciudad.length < 2) return { error: 'ciudad' };
    datos = { cc, ciudad, tipo: TIPOS_PLAZA.includes(d.que) ? d.que : 'plaza', nombre: String(d.nombre || '').replace(/[<>{}]/g, '').trim().slice(0, 60) };
  } else if (d.tipo === 'fecha') {
    ig = igDe(d.ig);
    const post = postDe(d.link);
    if (!ig) return { error: 'cuenta' };
    if (!post) return { error: 'link' };
    datos = { post };
  } else return { error: 'tipo' };
  const ya = o.sql.exec("SELECT id FROM plaza_envio WHERE tipo = ? AND ig = ? AND datos = ? AND estado = 'pendiente' LIMIT 1", d.tipo, ig, JSON.stringify(datos)).toArray()[0];
  if (ya) return { ok: true, id: ya.id, ya: true };
  o.sql.exec('INSERT INTO plaza_envio (quien, tipo, ig, datos, t) VALUES (?, ?, ?, ?, ?)', quien, d.tipo, ig, JSON.stringify(datos), ahora);
  return { ok: true, id: o.sql.exec('SELECT last_insert_rowid() AS id').toArray()[0].id };
}
/** `/plazas-mis-envios`: los últimos de quien pide, con cómo terminaron */
export function misEnvios(o, d) {
  const quien = String((d && d.quien) || '');
  if (!/^[0-9]{5,25}$/.test(quien)) return { error: 'faltan datos' };
  tablaEnvio(o);
  return { ok: true, envios: o.sql.exec('SELECT id, tipo, ig, datos, t, estado, motivo FROM plaza_envio WHERE quien = ? ORDER BY id DESC LIMIT 10', quien)
    .toArray().map((r) => ({ id: r.id, tipo: r.tipo, ig: r.ig, datos: JSON.parse(r.datos || '{}'), t: r.t, estado: r.estado, motivo: r.motivo })) };
}
// 🔴 «YA ESTÁ EN PLAZAS» SIN ESTAR (Lil Drako, 12/12/2026: «puse dos plazas y sale que ya está en plazas, pero veo y no
// están»). Hasta el 12/12 el motor contestaba eso a toda cuenta que estuviera en SU LISTA, y la lista son ~990 cuentas: unas
// 450 salen en el mapa y el resto no (personales que no se pueden leer, dormidas, pro, de un país fuera del mapa). Quien
// mandaba una de esas leía «No entró: Ya está en Plazas.» y no la encontraba. El motor ya no lo dice así (sólo si de verdad
// sale en el mapa, y entonces cuenta como «Entró»); lo que se contestó con ese motivo vuelve a la fila para revisarse con la
// regla nueva. El motivo es el texto exacto del motor viejo: el nuevo no lo produce, así que esto no reabre nada dos veces.
export const MOTIVO_YA_VIEJO = 'Ya está en Plazas.';
/** `/plazas-envios` (el motor): los pendientes, SIN quién los mandó */
export function enviosPendientes(o) {
  tablaEnvio(o);
  o.sql.exec("UPDATE plaza_envio SET estado = 'pendiente', motivo = '', hecho_t = 0 WHERE tipo = 'plaza' AND estado = 'no' AND motivo = ?", MOTIVO_YA_VIEJO);
  return { ok: true, envios: o.sql.exec("SELECT id, tipo, ig, datos FROM plaza_envio WHERE estado = 'pendiente' ORDER BY id LIMIT 60").toArray()
    .map((r) => ({ id: r.id, tipo: r.tipo, ig: r.ig, datos: JSON.parse(r.datos || '{}') })) };
}
/** `/plazas-envios-hecho` (el motor): cómo terminó cada uno; a quien lo mandó, a su campana */
export function enviosHecho(o, d, ahora = Date.now()) {
  tablaEnvio(o);
  let n = 0;
  for (const x of (Array.isArray(d && d.hechos) ? d.hechos : []).slice(0, 60)) {
    const f = o.sql.exec("SELECT id, quien, tipo, ig FROM plaza_envio WHERE id = ? AND estado = 'pendiente'", Number(x.id)).toArray()[0];
    if (!f) continue;
    const ok = x.estado === 'ok';
    const motivo = String(x.motivo || '').slice(0, 160);
    o.sql.exec('UPDATE plaza_envio SET estado = ?, motivo = ?, hecho_t = ? WHERE id = ?', ok ? 'ok' : 'no', motivo, ahora, f.id);
    const titulo = f.tipo === 'plaza' ? (ok ? '📍 @' + f.ig + ' ya está en Plazas' : '📍 @' + f.ig + ' no entró a Plazas')
      : (ok ? '📍 Tu fecha de @' + f.ig + ' ya está en Plazas' : '📍 Tu fecha de @' + f.ig + ' no entró');
    // con «ok», el motivo dice si ya estaba en el mapa («Ya estaba en el mapa.»): entró, pero no la sumó esta persona
    o.aBandeja(f.quien, 'plzenv:' + f.id, 'plaza', titulo, ok ? (motivo ? motivo + ' Toca para verla.' : 'Gracias por sumarla. Toca para verla.')
      : motivo || 'Toca para ver por qué.', HUB_PLAZAS, '', ahora);
    n += 1;
  }
  return { ok: true, n };
}

/** Lo del objeto: `/plazas-premium` («¿es Premium?»), `/plazas-aviso`, `/plazas-nuevas` y los envíos. */
// ── 🙋 «VOY» (28/12/2026): decir que vas a una fecha ───────────────────────────────────────────────
// De quién va a cada una sólo sale CUÁNTOS, nunca quiénes: el sitio y la hora de una persona no se publican. `id` es la
// plaza más el día (`<ig><AAAA-MM-DD>`), y el Worker comprobó que esa fecha existe (`fechasDe()`). Al pasar el día, se borra
export const TABLAS_QUIEN = ['plaza_aviso', 'plaza_envio', 'plaza_voy'];
export const VOY_MAX = 40;
const tablaVoy = (o) => o.sql.exec('CREATE TABLE IF NOT EXISTS plaza_voy (quien TEXT NOT NULL, id TEXT NOT NULL, f TEXT NOT NULL, PRIMARY KEY (id, quien)) WITHOUT ROWID');
/** `{n: {<id>: cuántos}, mios: [ids]}`, de hoy en adelante */
export function voyDe(o, quien, ahora = Date.now()) {
  tablaVoy(o);
  const r = { n: {}, mios: [] }, hoy = hoyET(ahora);
  for (const x of o.sql.exec('SELECT id, COUNT(*) AS n, MAX(quien = ?) AS mio FROM plaza_voy WHERE f >= ? GROUP BY id LIMIT 500', String(quien || ''), hoy).toArray()) {
    r.n[x.id] = Number(x.n);
    if (x.mio) r.mios.push(x.id);
  }
  return r;
}
export function voy(o, d, ahora = Date.now()) {
  const quien = String(d.quien || ''), id = String(d.id || ''), f = id.slice(-10), hoy = hoyET(ahora);
  if (!/^[0-9]{5,25}$/.test(quien) || !/^[\w.]{1,40}[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(id) || typeof d.si !== 'boolean') return { error: 'faltan datos' };
  tablaVoy(o);
  if (!d.si) o.sql.exec('DELETE FROM plaza_voy WHERE id = ? AND quien = ?', id, quien);
  else {
    if (f < hoy) return { error: 'paso' };
    o.sql.exec('DELETE FROM plaza_voy WHERE f < ?', hoy);
    if (o.sql.exec('SELECT COUNT(*) AS n FROM plaza_voy WHERE quien = ?', quien).toArray()[0].n >= VOY_MAX) return { error: 'muchas' };
    o.sql.exec('INSERT OR IGNORE INTO plaza_voy (quien, id, f) VALUES (?, ?, ?)', quien, id, f);
  }
  return { ok: true, si: d.si, n: Number(o.sql.exec('SELECT COUNT(*) AS n FROM plaza_voy WHERE id = ?', id).toArray()[0].n) };
}
/** Las fechas a las que se puede ir: las anunciadas, y la próxima de cada plaza con día fijo. Pura */
export function fechasDe(d, ahora = Date.now()) {
  const hoy = hoyET(ahora), S = new Set();
  for (const L of [d && d.eventos, d && d.eventos_pro]) for (const e of Array.isArray(L) ? L : []) if (e && e.ig && String(e.fecha || '') >= hoy) S.add(e.ig + e.fecha);
  for (const L of [d && d.plazas, d && d.pros]) for (const p of Array.isArray(L) ? L : []) {
    const f = p && p.ig && p.fija ? proximoDia(p.fija.dia, hoy) : '';
    if (f) S.add(p.ig + f);
  }
  return S;
}

export async function rutaObjeto(o, req, ruta = '/plazas-premium', ahora = Date.now()) {
  const d = await req.json().catch(() => null);
  if (ruta === '/plazas-aviso') return json(avisoPlazas(o, d || {}, ahora));
  if (ruta === '/plazas-nuevas') return json(plazasNuevas(o, d || {}, ahora));
  if (ruta === '/plazas-enviar') return json(enviar(o, d || {}, ahora));
  if (ruta === '/plazas-mis-envios') return json(misEnvios(o, d || {}));
  if (ruta === '/plazas-envios') return json(enviosPendientes(o));
  if (ruta === '/plazas-envios-hecho') return json(enviosHecho(o, d || {}, ahora));
  if (ruta === '/plazas-voy') return json(d && d.id !== undefined ? voy(o, d, ahora) : voyDe(o, '', ahora));
  let va;
  try { va = voyDe(o, d && d.quien, ahora); } catch (e) { va = undefined; }                       // sin esto se ve el mapa igual
  return json({ premium: premiumObjeto(o, d && d.quien, ahora), voy: va });
}

// ── el Worker ─────────────────────────────────────────────────────────────────────────────────────────────────────────
let MEMO = { t: 0, d: null };
/** El payload de KV, parseado una vez por minuto en cada instancia. `null` si todavía no se publicó. */
async function leer(env, ahora) {
  if (MEMO.d && ahora - MEMO.t < MEMO_MS) return MEMO.d;
  let d = null;
  try { d = await env.KV.get(CLAVE_KV, { type: 'json', cacheTtl: 300 }); } catch (e) { d = null; }
  if (d && typeof d === 'object') MEMO = { t: ahora, d };
  return d && typeof d === 'object' ? d : null;
}
// cuántos van, para quien no entró: el objeto se pregunta una vez cada 5 minutos por instancia, no por visita
const VOY_MS = 5 * 60000;
let MEMO_VOY = { t: 0, d: null };
async function voyDeTodos(env, ahora) {
  if (MEMO_VOY.t && ahora - MEMO_VOY.t < VOY_MS) return MEMO_VOY.d;
  let d = null;
  try {
    const r = await alObjeto(env, '/plazas-voy', {});
    d = r.ok ? await r.json() : null;
  } catch (e) { d = null; }
  MEMO_VOY = { t: ahora, d: d && d.n ? d : null };
  return MEMO_VOY.d;
}
/** Para las pruebas: olvidar lo guardado en la instancia */
export function olvidarMemo() { MEMO = { t: 0, d: null }; MEMO_VOY = { t: 0, d: null }; }

const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos' + ruta,
  { method: 'POST', body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json' } });

/** `GET /plazas`: lo que ve quien mira, con su sesión (si la trae). `POST /plazas/aviso`: el aviso al toque, con la sesión.
 * `POST /plazas/nuevas`: las fechas nuevas, del motor, con la clave del ciclo. */
export async function ruta(req, env, sesionDe, esCiclo = false) {
  const camino = new URL(req.url).pathname;
  const DEL_CICLO = { '/plazas/nuevas': '/plazas-nuevas', '/plazas/envios': '/plazas-envios', '/plazas/envios-hecho': '/plazas-envios-hecho' };
  const CON_SESION = { '/plazas/aviso': '/plazas-aviso', '/plazas/enviar': '/plazas-enviar', '/plazas/mis-envios': '/plazas-mis-envios',
    '/plazas/voy': '/plazas-voy' };
  if (DEL_CICLO[camino] || CON_SESION[camino]) {
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
    const crudo = await req.text();
    if (crudo.length > (DEL_CICLO[camino] ? 200000 : 800)) return json({ error: 'demasiado grande' }, 413);
    let d = null;
    try { d = JSON.parse(crudo || '{}'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return json({ error: 'faltan datos' }, 400);
    if (DEL_CICLO[camino]) {
      if (!esCiclo) return json({ error: 'no existe' }, 404);
      return alObjeto(env, DEL_CICLO[camino], { eventos: Array.isArray(d.eventos) ? d.eventos : [], hechos: Array.isArray(d.hechos) ? d.hechos : [] });
    }
    const quien = sesionDe ? await sesionDe(env, req) : '';
    if (!quien) return json({ error: 'sin_sesion' }, 401);
    if (camino === '/plazas/aviso') return alObjeto(env, '/plazas-aviso', { quien, accion: String(d.accion || '').slice(0, 4), lat: Number(d.lat), lng: Number(d.lng) });
    if (camino === '/plazas/voy') {
      const id = String(d.id || '').slice(0, 60);
      // para dejar de ir no hace falta que la fecha siga anunciada
      if (d.si === true && !fechasDe(await leer(env, Date.now())).has(id)) return json({ error: 'no_existe' }, 404);
      return alObjeto(env, '/plazas-voy', { quien, id, si: d.si === true });
    }
    if (camino === '/plazas/mis-envios') return alObjeto(env, '/plazas-mis-envios', { quien });
    return alObjeto(env, '/plazas-enviar', { quien, tipo: String(d.tipo || '').slice(0, 6), ig: String(d.ig || '').slice(0, 120), cc: String(d.cc || '').slice(0, 2),
      ciudad: String(d.ciudad || '').slice(0, 80), que: String(d.que || '').slice(0, 12), nombre: String(d.nombre || '').slice(0, 80), link: String(d.link || '').slice(0, 200) });
  }
  if (req.method !== 'GET') return json({ error: 'método' }, 405);
  if (!env.KV) return json({ error: 'sin KV' }, 503);
  const ahora = Date.now();
  // 🔴 el mapa sale de KV y es de todos: si el objeto no contesta por la sesión (`SesionCaida`), va igual, como cuando no
  // contesta por el Premium. Con `cuenta` en sí —trajo su sesión— y sin guardarse, para que no quede como «sin cuenta»
  let quien = '', caida = false;
  try { quien = sesionDe ? await sesionDe(env, req) : ''; } catch (e) { caida = true; }
  let premium = false, va = null;
  if (quien && env.AVISOS) {
    try {
      const r = await env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/plazas-premium',
        { method: 'POST', body: JSON.stringify({ quien }), headers: { 'content-type': 'application/json' } });
      const x = r.ok ? await r.json() : {};
      premium = !!x.premium;
      va = x.voy || null;
    } catch (e) { premium = false; }                       // si el objeto no contesta, se ve lo de todos (nunca de más)
  }
  const d = await leer(env, ahora);
  const R = recortar(d || {}, premium, ahora, geoDe(req.headers.get('x-lg-geo'), req.headers.get('x-lg-pais')));
  if (!quien && !caida && env.AVISOS) va = await voyDeTodos(env, ahora);
  if (va) R.voy = va;
  R.cuenta = !!quien || caida;
  return json(R, 200, R.cuenta ? 'private, no-store' : 'public, max-age=300');
}
