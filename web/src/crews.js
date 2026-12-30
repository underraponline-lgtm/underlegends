// 👥 LAS CREWS QUE ARMA LA GENTE, EN LA PÁGINA (Dlx, 19/10/2026; las reglas viven en bot/crews.js). Dos cosas en vivo:
// todas las crews (`/api/avisos/crews`, pública, sin ningún Discord ID) y la tuya (`/api/avisos/crew-mia`, con tu
// cuenta: tu rol, tus invitaciones, lo que espera tu respuesta). Se piden una vez y se recuerdan mientras la página está
// abierta; después de cada acción, de nuevo. El payload (`liga.d.crews`) sigue trayendo los PUNTOS: esto trae la GENTE.
import { esperaTrasFallo } from './espera.js';
import { useEffect, useState } from 'react';
// 🔢 `num()` para los Puntos de Tienda del error (18/11/2026): `toLocaleString('es')` no agrupa los de 4 cifras, y decía
// «cuesta 2500» al lado del botón «Fundar · 2.500». liga.js no importa este archivo: no se forma un ciclo
import { num } from './liga.js';
import { alCambiar } from './al_dia.js';
import { comparten, svsDe } from './parati.js';

const W = typeof window !== 'undefined' ? window : {};

export const ROL_NOMBRE = { lider: 'Líder', colider: 'Colíder', veterano: 'Veterano', miembro: 'Miembro' };
export const ENTRADA_NOMBRE = { abierta: 'Abierta: entra quien quiera', pedido: 'Con pedido: el Líder o un Colíder acepta',
  invitacion: 'Sólo por invitación' };

const E = { todas: null, tTodas: 0, todasNo: '', mia: null, miaNo: '', miaFallo: '', pidiendo: false, otraVez: false,
  pidiendoMia: false, oyentes: new Set() };
const avisar = () => E.oyentes.forEach((f) => f());

// 🕐 la lista se vuelve a pedir si tiene más de un minuto (13/11/2026, Dlx: «Oasis creó una crew pero no se actualizó en
// vivo, yinn no lo ve»): antes se pedía UNA vez por carga de la página, y quien la tenía abierta no veía las nuevas nunca.
// Es pública: la guarda 20 s el navegador (`max-age=20`) y 30 s el borde (`ttl` de bot/paginas/_worker.js, desde el
// 18/11/2026; antes el borde no la guardaba y cada pedido despertaba al objeto): volver a pedirla no le cuesta al objeto
const VIEJA_MS = 60 * 1000;
const espera = esperaTrasFallo();

export function pedirCrews(forzar = false) {
  // 🔁 LO FORZADO NO SE PIERDE (18/11/2026): con un pedido en curso, el de después de una acción se salteaba. Queda
  // anotado y sale cuando el otro vuelve
  if (E.pidiendo) { if (forzar) E.otraVez = true; return; }
  if (!forzar && ((E.todas && Date.now() - E.tTodas < VIEJA_MS) || !espera.puede())) return;
  E.pidiendo = true;
  const otra = () => { if (E.otraVez) { E.otraVez = false; pedirCrews(true); } };
  // 🧊 y lo forzado saltea la caché del navegador (18/11/2026): con `max-age=20`, el pedido de después de cada acción lo
  // contestaba la copia de hasta 20 s antes —el representante recién marcado volvía desmarcado, y el siguiente clic lo
  // borraba—. `reload` va a la red
  // 🧊 y también la del borde (18/11/2026): desde que el borde la guarda 30 s, lo forzado podía volver con su copia —el
  // proxy la borra después de cada acción de crew, pero un pedido que salió antes de la acción la vuelve a dejar vieja
  // al llegar—. `?r=` es «lo de ahora» para `delBorde()`: no lee su copia y la reemplaza. ⚠️ El navegador guarda esta
  // respuesta con el `?r=`, no en la dirección sin él: una recarga de la página dentro de los 20 s de la copia de antes
  // puede ver esa
  fetch('/api/avisos/crews' + (forzar ? '?r=' + Date.now() : ''), { cache: forzar ? 'reload' : 'default' }).then((r) => r.json()).then((j) => {
    E.pidiendo = false;
    // 🗑️ y queda en `window.CREWS_VIVAS` para `liga.crewDe()` (13/11/2026): ver el porqué allá
    if (j && Array.isArray(j.crews)) { espera.bien(); E.todas = j; E.tTodas = Date.now(); E.todasNo = ''; W.CREWS_VIVAS = j; avisar(); }
    // ⚠️ y si falla, se dice (18/11/2026): `todasNo`, para que «Cargando…» no espere para siempre
    else { espera.mal(); E.todasNo = (j && j.error) || 'red'; avisar(); }
    otra();
  }).catch(() => { espera.mal(); E.pidiendo = false; E.todasNo = 'red'; avisar(); otra(); });
}

alCambiar(['crews', 'ajustes'], () => { if (E.todas) pedirCrews(true); });

/** Lo que falta para tener la lista de crews: una promesa (que también se cumple si falla), o `null` si ya está */
export function faltanCrews() {
  if (E.todas) return null;
  return new Promise((ok) => {
    const f = () => { if (E.todas || E.todasNo) { E.oyentes.delete(f); ok(); } };
    E.oyentes.add(f);
    pedirCrews();
    if (!E.pidiendo) f();
    if (E.oyentes.has(f) && !E.pidiendo) { E.oyentes.delete(f); ok(); }
  });
}

export function pedirMia(forzar = false) {
  if (!W.conCuenta || !W.DC || ((E.mia && !forzar) || E.pidiendoMia)) return;
  E.pidiendoMia = true;
  W.conCuenta('/api/avisos/crew-mia', {}).then((j) => {
    E.pidiendoMia = false;
    if (j && j.ok) { E.mia = j; E.miaNo = ''; E.miaFallo = ''; avisar(); }
    // 🔑 LA SESIÓN VENCIDA (Oasis, 13/11/2026: «no se puede crear crews»): el navegador recuerda quién eres (`lg:dc`)
    // pero la cookie ya no vale, y el Worker contesta 401. Sin esto `mia` se quedaba en null: «Fundar una» no abría
    // nada y Mi crew decía «Mirando tu crew…» para siempre. Se anota para pedir entrar de nuevo.
    else if (j && j.status === 401) { E.miaNo = j.error || 'sin_sesion'; E.miaFallo = ''; avisar(); }
    // ⚠️ LOS DEMÁS FALLOS (18/11/2026): un 429, un 500, Discord ocupado (503) o sin red dejaban todo en null sin avisar,
    // y Mi crew se quedaba en «Mirando tu crew…». Van aparte, en `miaFallo`: `miaNo` es «entra de nuevo con Discord»
    // y un fallo pasajero no es una sesión vencida. Con `pedirMia(true)` se reintenta
    else { E.miaFallo = (j && j.error) || 'red'; avisar(); }
  }).catch(() => { E.pidiendoMia = false; E.miaFallo = 'red'; avisar(); });
}

/** Todas las crews y la tuya, y que la pantalla se entere cuando cambian. `que`: 'todo'; 'todas', sólo la lista pública
 *  (el ranking: para ordenar crews no hace falta preguntarle a Discord quién eres); 'nada', escuchar sin pedir. */
export function useCrews(que = 'todo') {
  const [, setN] = useState(0);
  useEffect(() => {
    if (que !== 'nada') pedirCrews();
    if (que === 'todo') pedirMia();
  }, [que]);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    E.oyentes.add(f);
    // al entrar con Discord (o salir), lo tuyo cambia: `lg:cuenta` (bot/paginas/cuenta.js), como en App.jsx
    const dc = () => { E.mia = null; E.miaNo = ''; E.miaFallo = ''; pedirMia(true); };
    W.addEventListener('lg:cuenta', dc);
    return () => { E.oyentes.delete(f); W.removeEventListener('lg:cuenta', dc); };
  }, []);
  // `todasNo` y `miaFallo` (18/11/2026): el pedido de la lista o el de lo tuyo falló por algo que no es tu sesión
  return { todas: E.todas, todasNo: E.todasNo, mia: E.mia, miaNo: E.miaNo, miaFallo: E.miaFallo, miaMod: E.miaMod, miaModNo: E.miaModNo };
}

/**
 * 🆕 LAS FILAS DEL RANKING DE CREWS, AL DÍA (13/11/2026). Las arma el ciclo (`_crews()` de bot/subir_web.py) cada media
 * hora, y de madrugada no corre: una crew recién fundada no aparecía hasta la corrida siguiente —la de Oasis, fundada a
 * la 1:38 AM, cinco minutos después de una—. Con la lista en vivo (`/api/avisos/crews`) se suman las que el ciclo todavía
 * no trae, sin puntos ni puesto (los puntos los cuenta el ciclo), y se sacan las que ya no existen.
 */
export function conCrewsVivas(filas) {
  const vivas = E.todas && E.todas.crews;
  if (!vivas || !vivas.length) return filas;
  const n = (x) => String(x || '').toLowerCase();
  const existen = new Set(vivas.flatMap((c) => [n(c.id), n(c.nombre)]));
  const ya = new Set(filas.flatMap((f) => [n(f.clave), n(f.crew)]));
  // ✏️ y con el nombre y el logo de ahora (13/11/2026): renombrar la crew se ve al instante, no con el ciclo
  const vivaDe = (f) => vivas.find((c) => n(c.id) === n(f.clave) || n(c.nombre) === n(f.crew) || n(c.id) === n(f.crew));
  const quedan = filas.filter((f) => existen.has(n(f.clave)) || existen.has(n(f.crew)))
    .map((f) => { const v = vivaDe(f); return v ? Object.assign({}, f, { crew: v.nombre, logo: v.logo || f.logo }) : f; });
  const nuevas = vivas.filter((c) => !ya.has(n(c.id)) && !ya.has(n(c.nombre))).map((c) => ({
    crew: c.nombre, clave: c.id, n: (c.gente || []).length, pts: 0, mejor: '', gente: [], rk: 0, tier: 0, logo: c.logo || '',
  }));
  return quedan.concat(nuevas);
}

/** La crew en vivo de una clave de crew (o de su nombre). */
export function crewViva(id) {
  const cs = (E.todas && E.todas.crews) || [];
  return cs.find((c) => c.id === id) || cs.find((c) => String(c.nombre).toLowerCase() === String(id).toLowerCase()) || null;
}

/** 🔌 ¿Ya salió lo nuevo de crews? El mismo interruptor de la tarjeta (`tj`, bot/estreno.py): mientras está apagada, la página de siempre no muestra
 *  «Crews para ti», «Ligas para ti» ni las piezas nuevas del escudo (Dlx, 27/12/2026: «Todo junto el 4»). */
export const crewsAbiertas = () => !!(E.todas && E.todas.tj);
/** Lo que se dice de la tarjeta de crew al lado de los tiers: la pide la gente, no el tier. `''` mientras está apagada (`tj`). */
export const notaTarjeta = () => (crewsAbiertas() ? 'Con 5 miembros verificados, la crew tiene su tarjeta y la diseña su Líder.' : '');

/** La crew y el rol de un perfil, o `null`. */
export function crewDe(k) {
  for (const c of (E.todas && E.todas.crews) || []) {
    const g = (c.gente || []).find((x) => x[0] === k);
    if (g) return { c, rol: g[1] };
  }
  return null;
}

/**
 * 🃏 QUÉ TEMPORADA MUESTRA ALGUIEN: `null` si no está en una crew con tarjeta; si no, `{c, usa, prendida}`. `prendida`: la crew
 * la tiene a la vista hoy; `usa`: esa persona la eligió (`carta_usar`). Se ve la de la crew sólo con las dos.
 */
export function edicionDe(k) {
  const m = k ? crewDe(k) : null;
  if (!m) return null;
  const usa = (m.c.ed || []).includes(k), prendida = !!m.c.carta;
  return usa || prendida ? { c: m.c, usa, prendida } : null;
}

/**
 * 👥 Una acción (`accion` y lo suyo). Devuelve la respuesta, o `null` si se fue a Discord a entrar. Después, todo de
 * nuevo: lo tuyo y la lista.
 */
/** 🔗 El código del link de invitación de la dirección (`?u=…`), o `''`. Viene en la dirección de verdad
 *  (`/freestyle-rap/crew/X?u=…`) o en un `#/crew/X?u=…` de antes. */
export function codigoLink() {
  try {
    const q = (W.location.search || '') || ('?' + ((W.location.hash || '').split('?')[1] || ''));
    const c = new URLSearchParams(q).get('u') || '';
    return /^[a-hjkmnp-z2-9]{10}$/.test(c) ? c : '';
  } catch (e) { return ''; }
}

/** 🔗 El link para compartir: la página de la crew con el código. */
// 🔗 CORTO DESDE EL 17/11/2026 (Dlx: «que el link de invitación de la crew sea más corto para no asustar»): `/c/<código>`.
// `bot/paginas/_worker.js` lo lleva a `/freestyle-rap/crew/<id>?u=<código>` y a los bots les da la miniatura de la crew.
// `id` queda en la firma: los links viejos (largos) siguen andando, y quien llama no cambia
export function linkCrew(id, cod) {
  return 'https://underlegends.pages.dev/c/' + cod;
}

/** `callado`: el borrador de la tarjeta, que se guarda solo mientras se diseña: no vuelve a pedir todo, sólo lo anota en lo tuyo. */
export function accionCrew(cuerpo, callado = false) {
  if (!W.conCuenta) return Promise.resolve({ error: 'red' });
  // 🛠️ como mod (mods.js), cada acción lleva la crew: el Worker mira si quien pide es Owner o Admin
  const mod = E.modCrew, m = mod ? E.miaMod : E.mia;
  if (callado && m && m.carta && cuerpo.carta) m.carta.borrador = cuerpo.carta;
  return W.conCuenta('/api/avisos/crew', mod ? Object.assign({}, cuerpo, { mod }) : cuerpo, 's').then((j) => {
    if (j && j.ok && !callado) { pedirCrews(true); if (mod) pedirMiaMod(mod); else pedirMia(true); }
    return j;
  });
}

/**
 * 🛠️ MODS (16/11/2026): los Ajustes de una crew ajena, como su Líder. `ponerModCrew(id)` la marca mientras están abiertos
 * (y `''` al irse: si no, la próxima acción de TU crew saldría como mod); `pedirMiaMod(id)` trae lo que ve su Líder.
 */
export function ponerModCrew(id) {
  if (E.modCrew === (id || '')) return;
  E.modCrew = id || '';
  E.miaMod = null; E.miaModNo = '';
  if (id) pedirMiaMod(id);
  avisar();
}

export function pedirMiaMod(id) {
  if (!W.conCuenta || !id) return;
  W.conCuenta('/api/avisos/crew-mia', { mod: id }).then((j) => {
    if (E.modCrew !== id) return;
    if (j && j.ok && j.mod) { E.miaMod = j; E.miaModNo = ''; } else E.miaModNo = (j && j.error) || 'red';
    avisar();
  }).catch(() => { E.miaModNo = 'red'; avisar(); });
}

const dias = (ms) => Math.max(1, Math.ceil((Number(ms) || 0) / 86400000));

/** «lun 26/10», en la zona de quien mira: para el plazo de quien está sin verificarse. */
export function diaCrew(ms) {
  const d = new Date(ms);
  return W.fmtFecha ? W.fmtFecha(d.toISOString(), { weekday: 'short', day: 'numeric', month: 'numeric' })
    : d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'numeric' });
}

/** «Quedan 5 días», «Queda 1 día y 20 horas», «Quedan 20 minutos»: para abajo, que una fecha límite nunca diga MÁS
 *  tiempo del que hay (con 5 días y 1 hora, «6 días» hace creer que sobra). */
export function quedan(ms) {
  const H = 3600000, D = 24 * H;
  const pl = (n, u) => n + ' ' + (n === 1 ? u[0] : u[1]);
  const dias = Math.floor(ms / D), horas = Math.floor((ms % D) / H);
  const t = dias >= 2 ? pl(dias, ['día', 'días']) : dias === 1 ? pl(1, ['día', 'días']) + (horas ? ' y ' + pl(horas, ['hora', 'horas']) : '')
    : ms >= H ? pl(Math.floor(ms / H), ['hora', 'horas']) : pl(Math.max(1, Math.floor(ms / 60000)), ['minuto', 'minutos']);
  return (/^1 /.test(t) && !/ y /.test(t) ? 'Queda ' : 'Quedan ') + t;
}

/** Lo que se le dice a quien no pudo. */
export function errorCrew(j) {
  const e = (j && j.error) || '';
  const c = W.errorCuenta && W.errorCuenta(e);
  if (c) return c;
  return ({
    verificate: 'Primero verifícate: las crews son de los Miembros de Discord Rap Español.',
    link_vencido: 'Ese link ya venció o lo borraron: pídele uno nuevo a la crew.',
    link_usado: 'Ese link ya se usó todas las veces que tenía: pídele uno nuevo a la crew.',
    links_max: 'Ya tienen ' + ((j && j.max) || 5) + ' links abiertos: borra uno para armar otro.',
    cod: 'Ese link está mal copiado: pídelo de nuevo.',
    ya_en_crew: 'Ya está en esa crew.',
    no_recibe: 'Esa persona no recibe invitaciones por ahora.',
    no_verificado: 'Esa persona todavía no es Miembro verificado de DRA: las crews son sólo de verificados.',
    requisitos: 'Esa crew pide ' + ((j && j.falta) || []).join(' y ') + ': todavía no llegas.',
    req: 'Los requisitos no valen: una letra de la Liga y de 0 a 100 eventos.',
    // «en 1 día», no «en 1 días» (18/11/2026): `dias()` da 1 todo el último día de la espera
    espera: 'Saliste de una crew hace poco: puedes entrar a otra en ' + ((n) => n + (n === 1 ? ' día.' : ' días.'))(dias(j && j.faltan_ms)),
    nombre: 'Ese nombre no vale: de 3 a 24 letras o números, sin símbolos.',
    nombre_usado: 'Ya hay una crew con ese nombre.',
    nombre_espera: 'El nombre se cambia una vez cada 30 días.',
    sigla: 'La sigla es obligatoria: de 2 a 4 letras o números.',
    desc: 'La descripción: de 10 a 160 letras, sin links ni menciones.',
    logo: 'Falta el logo de la crew.',
    img: 'No pude leer esa imagen: elígela de nuevo.',
    filtro: 'Ese logo no pasó el filtro automático' + (j && j.texto ? ': parece tener ' + j.texto : '') + '. Elige otro.',
    metadatos: 'La imagen trae datos escondidos (como dónde se sacó): elígela de nuevo desde acá y se limpian solos.',
    'no es una imagen': 'Eso no es una imagen.',
    'demasiado grande': 'La imagen es muy pesada.',
    sin_crew: 'No estás en ninguna crew.',
    // 🃏 la tarjeta de crew y los adornos del escudo (bot/crew_carta.js y bot/escudo_piezas.js)
    adorno: 'Ese adorno todavía no lo ganó la crew.',
    escudo_pronto: 'Esa pieza del escudo todavía no está abierta: elige otra.',
    escudo: 'Ese escudo no vale: que el símbolo se distinga del fondo.',
    carta: 'Esa tarjeta tiene algo que su plantilla no lleva: ármala de nuevo.',
    color: 'Ese color no vale.',
    frase: 'La frase: hasta 60 letras, sin links ni menciones.',
    placas: 'Son demasiadas piezas con placa: deja alguna suelta.',
    mal_puesta: 'Con esa forma no entra todo: elige otra, o cambia qué va en los lugares libres.',
    no_se_lee: 'Ese color no se lee sobre el fondo: elige uno con más contraste.',
    sin_carta: 'Todavía no hay una tarjeta para mandar.',
    carta_gente: 'La tarjeta pide ' + ((j && j.pide) || 5) + ' miembros verificados: ' + (j && j.faltan > 1 ? 'faltan ' + j.faltan : 'falta 1') + '. El borrador queda guardado.',
    carta_cerrada: 'La tarjeta usa algo que la crew todavía no ganó.',
    carta_espera: 'La tarjeta se cambia una vez cada 30 días: falta ' + ((n) => (n === 1 ? '1 día.' : n + ' días.'))(dias(j && j.faltan_ms)),
    carta_pronto: 'Las tarjetas de crew todavía no están abiertas.',
    carta_igual: 'Es la misma tarjeta que ya se ve.',
    carta_apagada: 'La tarjeta de tu crew no está a la vista ahora: mientras tanto se ve tu Temporada normal.',
    saldo: 'No te alcanzan los Puntos de Tienda: cuesta ' + num((j && j.precio) || 2500)
      + (j && typeof j.saldo === 'number' ? ' y tienes ' + num(j.saldo) : '') + '.',
    llena: 'La crew está llena: son ' + ((j && j.max) || 20) + ' como máximo.',
    solo_invitacion: 'A esta crew se entra sólo por invitación.',
    sin_invitacion: 'Esa invitación ya no está.',
    sin_pedido: 'Ese pedido ya no está.',
    rol: 'Tu rango en la crew no te deja hacer eso.',
    lider_pasa_primero: 'Eres el Líder: antes de irte o de cambiarte de crew, pásale el liderazgo a alguien de la tuya.',
    reps: 'Elige hasta ' + ((j && j.max) || 5) + ' representantes de la crew.',
    espera_dia: 'Ya hiciste mucho de esto hoy: prueba mañana.',
    no_existe: 'Esa crew ya no existe.',
    todavia: 'La Tienda todavía no abrió la temporada: prueba en un rato.',
    // 🎁 las tandas 2 y 3 (bot/crews.js `crewSocial()` y `cobrarPremios()`)
    a_ti: 'Eso es para alguien más de tu crew.',
    no_es_tu_crew: 'Esa persona ya no está en tu crew.',
    respeto_ya: 'Ya diste tu respeto de esta semana: el lunes tienes otro.',
    ya_empujado: 'Ya empujaste a esa persona esta semana.',
    empujado_hoy: 'A esa persona ya la empujaron hoy: prueba mañana.',
    sin_cuenta: 'Todavía no entró a la página, así que no tiene campana: avísale por Discord.',
    sin_premio: 'No tienes premios para reclamar.',
  })[e] || 'No pude. Prueba de nuevo en un rato.';
}

const DIA_C = 86400000;
/** El orden de las letras, de la peor a la mejor, del payload (`rangos`): acá no se escribe ninguna. */
const ordenLetras = (liga) => (liga.d.rangos || []).map((r) => r.r).reverse();

/** Todo lo que la página de Crews dice de cada crew, armado una vez (19/10/2026: también lo usan las «Crews que te
 *  aceptan» del perfil y de Mi crew, sin bajarse la página entera). */
export function armarCrews(liga, todas, mia, P) {
  const T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null;
  const pay = new Map((liga.d.crews || []).map((c) => [c.clave || c.crew, c]));
  const yo = liga.yo;
  // ⭐ `sigueTodos` y no `sigue` (18/11/2026): `sigue` viene filtrada por la tabla, así que a quien sigues y está más
  // allá de las 200 no lo contaba «Con gente que sigues» ni «N que sigues», aunque `filas` ya lo encuentra
  const sigo = new Set(liga.sigueTodos || liga.sigue || []);
  const L = ordenLetras(liga);
  const max = (todas && todas.max) || 20;
  const miId = mia && mia.crew ? mia.crew.id : '';
  const invitado = new Set(((mia && mia.inv) || []).map((x) => x.crew));
  // 🧭 todos los servidores donde compites, no sólo el tuyo (Dlx, 22/12/2026): ver parati.js
  const mios = yo ? svsDe(P, yo.k, liga.ahora) : null;
  return ((todas && todas.crews) || []).map((c) => {
    const ks = (c.gente || []).map((g) => g[0]);
    // 🧑 la fila de cada uno aunque esté más allá de los 200 de la tabla (18/11/2026): `persona()` mira también
    // /api/perfiles si ya se bajó, y `P` (lo de `usePerfiles()`, opcional) es para que quien la dibuja se rearme cuando
    // llegan. Con `liga.T` solo, a Follombia le faltaba la bandera de JD, el filtro «De mi país» la dejaba afuera, y una
    // crew de gente de más abajo salía «Dormida»
    const filas = ks.map((k) => liga.persona(k) || (P && P.p && P.p[k] && P.p[k].f ? Object.assign({ k }, P.p[k].f) : null))
      .filter(Boolean);
    const [tier, semPts, jugaron] = (T && T.crews && T.crews[c.id]) || [0, 0, 0];
    const ult = filas.map((f) => (f.ult && f.ult[0]) || '').filter(Boolean).sort().pop() || '';
    const dias = ult ? Math.max(0, Math.floor((liga.ahora - new Date(ult + 'T16:00:00Z')) / DIA_C)) : null;
    const act = jugaron >= 3 ? 3 : (jugaron >= 1 || (dias !== null && dias <= 7)) ? 2 : (dias !== null && dias <= 21) ? 1 : 0;
    // el nivel competitivo: la letra del medio de los que tienen letra (la tiene quien llegó a 10 eventos)
    const idx = filas.map((f) => L.indexOf(f.rg)).filter((i) => i >= 0).sort((a, b) => a - b);
    const letra = idx.length ? L[idx[Math.floor((idx.length - 1) / 2)]] : '';
    const mejor = idx.length ? L[idx[idx.length - 1]] : '';
    const ccs = [...new Set(filas.map((f) => f.cc).filter(Boolean))];
    const conozco = ks.filter((k) => sigo.has(k));
    const deMiSv = yo && yo.sv ? filas.filter((f) => f.sv === yo.sv && f.k !== yo.k).length : 0;
    const deMiPais = yo && yo.cc ? filas.filter((f) => f.cc === yo.cc && f.k !== yo.k).length : 0;
    const { gente: conmigo, donde } = comparten(P, ks, yo && yo.k, mios, liga.ahora);
    const req = c.req || { rg: '', ev: 0 };
    // lo que te falta para lo que pide: con tu fila de la temporada (el objeto lo vuelve a mirar al pedir)
    const falta = [];
    if (req.rg && L.indexOf(yo ? yo.rg : '') < L.indexOf(req.rg)) falta.push('letra ' + req.rg);
    if (req.ev && ((yo && yo.ev) || 0) < req.ev) falta.push(req.ev + ' eventos');
    const llena = ks.length >= max;
    const puede = !llena && (c.entrada !== 'invitacion' || invitado.has(c.id)) && (!falta.length || invitado.has(c.id));
    // 🔢 «Recomendadas»: las que te aceptan, vivas, con gente que conocés; un empujón a las nuevas que buscan gente
    // 🆕 nueva: fundada hace 14 días o menos (hasta el 15/11/2026 era «tiene plazo de primera semana», que ya no existe)
    const nueva = !c.oficial && !!c.creada && liga.ahora - c.creada <= 14 * DIA_C;
    const reco = (puede ? 30 : 0) + act * 10 + Math.min(conozco.length, 3) * 12 + (conmigo ? Math.min(Math.max(deMiSv, conmigo), 4) : Math.min(deMiSv, 3)) * 6 + Math.min(deMiPais, 3) * 4
      + (nueva ? 8 : 0) + Math.min(jugaron, 5) * 2 + tier * 3 + (invitado.has(c.id) ? 100 : 0) - (act === 0 ? 40 : 0) - (llena ? 20 : 0);
    const p = pay.get(c.id) || {};
    // el logo: el que subió el Líder (R2) o, en las de la Liga, el del repo (`logos/crews/`, del payload)
    const logo = c.logo || p.logo || '';
    return { c, logo, ks, filas, tier, semPts, jugaron, dias, act, letra, mejor, ccs, conozco, deMiSv, deMiPais, conmigo, donde, req, falta, llena, puede,
      reco, nueva, mia: c.id === miId, invitado: invitado.has(c.id), pts: p.pts || 0, max };
  });
}

/** 🗓️ Los puntos de ESTA semana de cada uno, `Map(clave → puntos)`: de las divisiones del payload (`liga.d.div`), la
 *  misma fuente que usa bot/crews_tiers.py para la semana de cada crew. Con el modo ELO de las divisiones el número de
 *  cada fila es el ELO y no los puntos: ahí salen de los tiers (`crews_tiers.gente`, los puntos de Temporada de la
 *  semana de cada uno, 17/11/2026), que sólo traen a quien está en una crew y sumó. */
const SEM = new WeakMap();
export function ptsSemana(liga) {
  const D = liga.d.div;
  const T = liga.d.crews_tiers;
  if (D && D.m === 'elo') {
    if (!T || !T.gente) return new Map();
    if (SEM.has(T)) return SEM.get(T);
    const m = new Map();
    for (const xs of Object.values(T.gente)) for (const [k, p] of Object.entries(xs || {})) m.set(k, Number(p) || 0);
    SEM.set(T, m);
    return m;
  }
  if (!D) return new Map();
  if (SEM.has(D)) return SEM.get(D);
  const m = new Map();
  for (const gs of D.d || []) for (const g of gs || []) for (const f of g || []) {
    if (!f || f.length < 2) continue;
    const k = (liga.fila(f[0]) || {}).k;
    if (k) m.set(k, (m.get(k) || 0) + (Number(f[1]) || 0));
  }
  SEM.set(D, m);
  return m;
}

// ⏳ EL CIERRE DE LA SEMANA DE LAS CREWS (el remake del 16/11/2026): el lunes a las 11 AM (hora del este). Sale de las
// divisiones (`div.fin`, el mismo instante que usa el tier) o, sin eso, del lunes que arrancó la semana + 7 días
export function cierreCrews(liga) {
  const D = liga.d.div;
  if (D && D.fin) return new Date(D.fin).getTime();
  const T = liga.d.crews_tiers;
  if (T && T.sem) return new Date(T.sem + 'T16:00:00Z').getTime() + 7 * DIA_C;
  return 0;
}
/** «6 d 12 h», «5 h 20 min», «40 min»: lo que falta para el cierre */
export function faltaCierre(ms, ahora = Date.now()) {
  const x = ms - ahora;
  if (!(x > 0)) return 'cerrando';
  const d = Math.floor(x / DIA_C), h = Math.floor((x % DIA_C) / 3600000), m = Math.floor((x % 3600000) / 60000);
  return d ? d + ' d ' + h + ' h' : h ? h + ' h ' + m + ' min' : Math.max(1, m) + ' min';
}
