// 📱 LO VISTO O HECHO EN LA PÁGINA, EN TODOS TUS DISPOSITIVOS (23/11/2026). Dlx: «asegúrate que las cosas que se hagan en un
// dispositivo con tu cuenta se sincronicen perfectamente con otras, porque hice la encuesta semanal en mi PC pero en mi
// celular me pide hacerla, y entre otras cosas que puedas ver así».
//
// Los votos y los aplausos ya los guardaba el servidor: ahora vienen con `pedirSigo()` (social.js, `usarMios()`). Esto es lo
// otro, lo que sólo sabía el navegador: el tutorial y la bienvenida (que en un celular nuevo volvían a salir, con notas en
// cada página por 21 días), el «¡Subiste!» del Pase, lo nuevo del Inventario y de Publicaciones, las fiestas de la racha,
// los invitados ya vistos, el aviso de la página cerrado y, en el Dashboard de Dlx, los «Ya lo vi» y lo pospuesto.
//
// CÓMO: `pedirSigo()` trae lo guardado de tu cuenta (`mios.ui`, una fila por cuenta: `uiGuardar()` de bot/avisos.js) y avisa
// `lg:ui-cuenta`. Acá se junta con lo de este navegador marca por marca —ninguna regla «des-ve» nada: lo visto en cualquier
// dispositivo queda visto—, se escribe en el navegador, se avisa `lg:ui` (cada pieza vuelve a leer) y, si cambió algo, se
// sube. Después, lo que cambie se sube al minuto o al dejar la pestaña. Nada se sube antes de haber leído lo de la cuenta:
// si no, un celular recién estrenado pisaría lo de la PC.
//
// ⚠️ LA LISTA DE CLAVES ESTÁ DOS VECES: acá (`REGLAS`) y en `UI_CLAVES` de bot/avisos.js, que rechaza las que no conoce.
// Una clave nueva va en las dos.

const W = typeof window !== 'undefined' ? window : {};
const js = (s) => { try { return JSON.parse(s); } catch (e) { return undefined; } };
const num = (s) => Number(s) || 0;
const esObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

// { temp, n }: la temporada más nueva y, en la misma, el nivel más alto
function masAlto(a, b) {
  const A = js(a), B = js(b);
  if (!esObj(A)) return b;
  if (!esObj(B)) return a;
  const c = String(A.temp || '').localeCompare(String(B.temp || ''), 'es', { numeric: true });
  if (c) return c > 0 ? a : b;
  return (Number(A.n) || 0) >= (Number(B.n) || 0) ? a : b;
}
// una lista de cosas vistas: las dos juntas, con tope (lo de este navegador primero)
const unionLista = (tope) => (a, b) => {
  const A = js(a), B = js(b);
  if (!Array.isArray(A)) return b;
  if (!Array.isArray(B)) return a;
  return JSON.stringify([...new Set(A.concat(B))].slice(0, tope));
};
// 👁️ una lista EN ORDEN DE CUÁNDO (lo más nuevo al final, como `lg:reels-vistos`): las dos juntas, sin repetir, con lo de este
// navegador como lo más reciente, y el tope cortando lo más viejo
const unionReciente = (tope) => (a, b) => {
  const A = js(a), B = js(b);
  if (!Array.isArray(A)) return b;
  if (!Array.isArray(B)) return a;
  const vistos = new Set();
  const out = [];
  for (const x of B.concat(A).reverse()) if (!vistos.has(x)) { vistos.add(x); out.push(x); }
  return JSON.stringify(out.reverse().slice(-tope));
};
// {clave: algo}: las dos juntas; si las dos la tienen, la de este navegador
function unionObj(a, b) {
  const A = js(a), B = js(b);
  if (!esObj(A)) return b;
  if (!esObj(B)) return a;
  return JSON.stringify(Object.assign({}, B, A));
}
// 🧭 el tutorial (`lg:tuto`, primera.js): lo más avanzado de cada cosa y la primera visita más vieja. `nuevo` es «nunca vino»:
// si en algún dispositivo ya no lo era, no lo es. `c` (lo que cuenta el Dashboard, una vez por navegador) y `pista` (la
// decide el servidor) quedan como están en cada navegador
function unirTuto(a, b) {
  const A = js(a), B = js(b);
  if (!esObj(A)) return b;
  if (!esObj(B)) return a;
  const o = Object.assign({}, B, A);
  for (const k of new Set(Object.keys(A).concat(Object.keys(B)))) {
    if (k === 't' || k === 'nuevo' || k === 'c' || k === 'pista') continue;
    const va = A[k], vb = B[k];
    if (Array.isArray(va) && Array.isArray(vb)) o[k] = [...new Set(va.concat(vb))];
    else if (esObj(va) && esObj(vb)) o[k] = Object.assign({}, vb, va);
    else if (!va && vb) o[k] = vb;
    else if (k === 'tour' && (va === 'fin' || vb === 'fin')) o[k] = 'fin';
  }
  const ts = [A.t, B.t].filter((t) => Number(t) > 0);
  if (ts.length) o.t = Math.min(...ts);
  if ('nuevo' in B) o.nuevo = !!(A.nuevo && B.nuevo);
  o.c = A.c || {};
  if ('pista' in A) o.pista = A.pista; else delete o.pista;
  return JSON.stringify(o);
}
// 📅 lo de hoy (`{dia, …}`): el día más nuevo; si es el mismo, lo de los dos (`{dia, k: [lo visto]}`, `{dia, que, cerrada}`)
function deHoy(a, b) {
  const A = js(a), B = js(b);
  if (!esObj(A)) return b;
  if (!esObj(B)) return a;
  if (A.dia !== B.dia) return String(A.dia || '') > String(B.dia || '') ? a : b;
  const o = Object.assign({}, B, A);
  if (Array.isArray(A.k) && Array.isArray(B.k)) o.k = [...new Set(A.k.concat(B.k))].slice(0, 200);
  if (A.cerrada || B.cerrada) o.cerrada = 1;
  return JSON.stringify(o);
}
// 🆕 la versión que ya viste: la más nueva. «999.99» es la de quien entró por `/en` (no se le cuenta nada): no sale de ese navegador
const sinFin = (s) => (/^"?999/.test(String(s)) ? '' : s);
function versionNueva(a, b) {
  if (!sinFin(a)) return b;
  if (!sinFin(b)) return a;
  return String(js(a) || '').localeCompare(String(js(b) || ''), 'es', { numeric: true }) >= 0 ? a : b;
}
// el aviso de la página que cerraste («texto|hasta»): el de fecha más nueva
const hastaDe = (s) => Date.parse(String(s || '').split('|').pop()) || 0;

// ⚠️ la misma lista que `UI_CLAVES` de bot/avisos.js. El orden es el de prioridad si no entra todo en `UI_MAX`
export const REGLAS = {
  'lg:tuto': unirTuto,
  'lg:pase-visto': masAlto,
  'lg:barra-pase': masAlto,
  'lg:pub-visto': (a, b) => String(Math.max(num(a), num(b))),
  'lg:ref_visto': (a, b) => String(Math.max(num(a), num(b))),
  'lg:racha-fest': unionObj,
  'lg:aviso-cerrado': (a, b) => (hastaDe(a) >= hastaDe(b) ? a : b),
  'lg:inv-visto': unionLista(1500),
  'lg:db-pospuesto': unionObj,
  // 🎬 los «tu batalla ya tiene video» que ya te mostramos (web/src/tu_video.jsx, 25/11/2026): no te salen en otro dispositivo
  'lg:tuvideo-visto': unionReciente(300),
  // 🪟 LAS VENTANAS Y AVISOS DE LA PÁGINA NUEVA QUE YA CERRASTE (31/12/2026, Dlx: «si le di X a un pop up, que ese mismo no
  // aparezca cuando abra sesión en el mismo dispositivo o en otro»): lo que te pasó, la del día, lo cerrado para siempre
  // (`cerrada()` de nueva/una_dia.js), la última hora, la versión contada, el aviso de prueba y las guías leídas
  'lg:paso-visto': unionReciente(60),
  'lg:lobby-sola': deHoy,
  'lg:cerradas': unionObj,
  'lg:lobby-uh': deHoy,
  'lg:cambios': versionNueva,
  'lg:prueba-no': (a) => a,
  'lg:guia-vistas': unionLista(200),
  'lg:db-chats': unionReciente(300),
  // 🎬 los reels y videos vistos (25/11/2026, Dlx: «lo visto, que no me aparezca», y a «¿que siga a tu cuenta?»: «Sí,
  // hazlo»). La última: si no entra todo en `UI_MAX`, es la primera que se recorta (ver `RECORTABLE`)
  'lg:reels-vistos': unionReciente(1500),
  'lg:db-logs': unionLista(400),
};
// 🎛️ LO QUE ELIGES (31/12/2026, Dlx: «que los botones cumplan su función y que guarden esas funciones: si guardo el idioma en inglés
// y cierro la aplicación, que lo deje en inglés»): el idioma, los ajustes, el tema, el sonido, lo guardado. Acá «lo visto en
// cualquiera queda visto» no sirve: prender y apagar valen lo mismo. Gana EL ÚLTIMO CAMBIO, y para saber cuál fue cada navegador
// se acuerda de lo que había la última vez que se puso de acuerdo con la cuenta (`BASE`, clave por clave): lo que cambió acá
// desde entonces sube; lo que cambió en otro dispositivo baja. La primera vez, lo que este navegador ya tenía elegido se queda.
//   'v'  un valor  ·  'o'  un objeto, ajuste por ajuste  ·  'l'  una lista (lo que sumaste y lo que sacaste)
export const ELIGE = {
  'lg:lang': 'v', 'lg:ajustes': 'o', 'lg:ajx': 'o', 'lg:ulaya': 'v', 'lg:letra': 'v', 'lg:subtitulos': 'v', 'lg:oir': 'o',
  'lg:rul-son': 'v', 'lg:drops-sonido': 'v', 'ra:vista': 'v', 'lg:ev-ver': 'v', 'ul:copa': 'v', 'lg:tienda-meta': 'v',
  'lg:prob-cerro': 'v', 'lg:prob-chica': 'v', 'lg:camino-v': 'v', 'lg:plaza-vista': 'v', 'lg:sorteo-visto': 'v', 'lg:reels-menos': 'l', 'lg:reels-guardados': 'l', 'lg:reels-fuego': 'l',
};
// lo que es de este aparato y no tuyo: con qué internet está y a qué volumen suena
const DE_AQUI = { 'lg:ajx': ['datos', 'solos', 'lado', 'vol'], 'lg:oir': ['vol'] };
const BASE = 'lg:ui-base';
const LISTA_MAX = 300;
const leeBase = () => { try { const x = js(localStorage.getItem(BASE)); return esObj(x) ? x : {}; } catch (e) { return {}; } };
const nada = (x) => x === undefined || x === null || x === '';

/** Un valor: `[lo que queda acá, lo que va a la cuenta]`. `b`: `[lo de acá, lo de la cuenta]` de la última vez */
function uno(a, c, b) {
  const A = nada(a) ? '' : a, C = nada(c) ? '' : c;
  // la cuenta no dice nada (nunca lo tuvo, o lo pisó una página vieja que no conoce esta clave): queda y sube lo de acá.
  // Lo que se quitó viaja como `''`, que no es lo mismo
  if (c === undefined) return [A, A];
  if (!b) return A ? [A, C] : [C, C];
  if (A !== (b[0] || '')) return [A, A];
  return C !== (b[1] || '') ? [C, C] : [A, C];
}
function unaLista(a, c, b) {
  const L = (x) => { const y = js(x); return Array.isArray(y) ? y : []; };
  if (c === undefined) b = null;
  const A = L(a), C = L(c), B = b ? L(b[0]) : [], hay = new Set(C);
  const fuera = new Set(b ? B.filter((x) => !A.includes(x)) : []);
  const out = C.filter((x) => !fuera.has(x)).concat(A.filter((x) => !hay.has(x) && (!b || !B.includes(x)))).slice(-LISTA_MAX);
  const v = out.length ? JSON.stringify(out) : '';
  return [v, v];
}
function unObjeto(k, a, c, b) {
  const O = (x) => { const y = js(x); return esObj(y) ? y : {}; };
  if (c === undefined) b = null;
  const A = O(a), C = O(c), B0 = O(b && b[0]), B1 = O(b && b[1]), aqui = {}, alla = {}, fijas = DE_AQUI[k] || [];
  const t = (x) => (x === undefined ? '' : JSON.stringify(x));
  for (const s of new Set(Object.keys(A).concat(Object.keys(C), Object.keys(B0), Object.keys(B1)))) {
    if (fijas.includes(s)) { if (s in A) aqui[s] = A[s]; continue; }
    // la primera vez, el ajuste que la cuenta no tiene sube; después, que falte es que se quitó en otro dispositivo
    const [x, y] = uno(t(A[s]), s in C ? t(C[s]) : b ? '' : undefined, b ? [t(B0[s]), t(B1[s])] : null);
    if (x) aqui[s] = js(x);
    if (y) alla[s] = js(y);
  }
  const f = (o) => (Object.keys(o).length ? JSON.stringify(o) : '');
  return [f(aqui), f(alla)];
}
/** Lo que elegiste: `{aqui, sube, base}`. `''` es «lo quitó», y también viaja: si no, lo apagado volvería a prenderse */
export function elegir(local, cuenta, base) {
  const aqui = {}, sube = {}, nueva = {};
  for (const k of Object.keys(ELIGE)) {
    const a = local[k], c = cuenta && typeof cuenta[k] === 'string' ? cuenta[k] : undefined, b = Array.isArray(base[k]) ? base[k] : null;
    if (nada(a) && c === undefined && !b) continue;
    const [x, y] = ELIGE[k] === 'o' ? unObjeto(k, a, c, b) : ELIGE[k] === 'l' ? unaLista(a, c, b) : uno(a, c, b);
    aqui[k] = x;
    if (y || c !== undefined || b) sube[k] = y;
    nueva[k] = [x, y];
  }
  return { aqui, sube, base: nueva };
}
const UI_MAX = 15500;
// 🎬 las listas que, para entrar, suben sólo lo más nuevo (están en orden: lo más nuevo al final). Los vistos de Reels pueden
// ser 1500 en el navegador (~21 mil letras) y no entrarían nunca enteros: suben los últimos que entren, hasta este tope
const RECORTABLE = { 'lg:reels-vistos': 400 };

/** Lo de este navegador y lo de la cuenta, juntos: `{clave: texto}` (el texto tal cual va en localStorage) */
export function juntar(local, cuenta) {
  const out = {};
  for (const k of Object.keys(REGLAS)) {
    const a = local[k], b = cuenta && typeof cuenta[k] === 'string' ? cuenta[k] : null;
    if (a == null && b == null) continue;
    out[k] = a == null ? b : b == null ? a : REGLAS[k](a, b);
  }
  return out;
}

function leerLocal() {
  const out = {};
  for (const k of Object.keys(REGLAS).concat(Object.keys(ELIGE))) {
    try { const v = localStorage.getItem(k); if (v != null && !(k === 'lg:cambios' && !sinFin(v))) out[k] = v; } catch (e) { /* sin almacenamiento */ }
  }
  return out;
}
// lo que se sube: primero lo que elegiste (es poco), después el orden de `REGLAS`, mientras entre
function paraSubir(ui) {
  const out = {};
  let largo = 2;
  for (const k of Object.keys(ELIGE).concat(Object.keys(REGLAS))) {
    if (ui[k] == null) continue;
    let v = ui[k];
    const tam = (x) => JSON.stringify(k).length + JSON.stringify(x).length + 2;
    if (RECORTABLE[k]) {
      const xs = js(v);
      if (Array.isArray(xs)) {
        let ys = xs.slice(-RECORTABLE[k]);
        while (ys.length && largo + tam(JSON.stringify(ys)) > UI_MAX) ys = ys.slice(Math.ceil(ys.length / 4));
        if (!ys.length) continue;
        v = JSON.stringify(ys);
      }
    }
    const n = tam(v);
    if (largo + n > UI_MAX) continue;
    out[k] = v;
    largo += n;
  }
  return out;
}

let leido = false;
let subido = '';
let CUENTA = {};   // lo último que se sabe que tiene la cuenta
const guardaBase = (b) => { try { localStorage.setItem(BASE, JSON.stringify(b)); } catch (e) { /* la próxima vez se compara igual */ } };
// quien mira la página como otra persona (Modo Mod) no cambia lo suyo
const deVerdad = () => { try { return String((js(localStorage.getItem('lg:dc')) || {}).id || '') === String((W.DC || {}).id || ''); } catch (e) { return false; } };
function subir(keepalive) {
  if (!leido || !W.DC || !deVerdad()) return;
  const local = leerLocal(), E = elegir(local, CUENTA, leeBase());
  const ui = paraSubir(Object.assign({}, local, Object.fromEntries(Object.keys(ELIGE).map((k) => [k, E.sube[k]]))));
  const firma = JSON.stringify(ui);
  if (firma === subido || firma === '{}') return;
  subido = firma;
  try {
    fetch('/api/avisos/ui', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ui }), keepalive: !!keepalive })
      .then((r) => { if (!r.ok) { subido = ''; return; } CUENTA = Object.assign({}, CUENTA, ui); guardaBase(E.base); })
      .catch(() => { subido = ''; });
  } catch (e) { subido = ''; }
}
/** Elegiste algo: se sube enseguida */
export const elegi = () => { try { W.dispatchEvent(new Event('lg:elegi')); } catch (e) { /* al minuto */ } };
/** ¿Ya se sabe qué cerraste y qué elegiste en tus otros dispositivos? Sin cuenta, sí. Lo miran las ventanas que saltan solas */
export const cuentaLeida = () => leido || !W.DC;

// lo de la cuenta llegó (`usarMios()` de social.js): se junta, se escribe, se avisa y se sube si hace falta
function llego(e) {
  const cuenta = (e && e.detail) || {};
  const local = leerLocal();
  const junto = juntar(local, cuenta);
  let cambio = false;
  for (const k of Object.keys(junto)) {
    if (junto[k] !== local[k]) {
      try { localStorage.setItem(k, junto[k]); cambio = true; } catch (er) { /* sin almacenamiento */ }
    }
  }
  const E = elegir(local, cuenta, leeBase()), otras = [];
  for (const k of Object.keys(E.aqui)) {
    if (E.aqui[k] === (local[k] || '')) continue;
    try { if (E.aqui[k]) localStorage.setItem(k, E.aqui[k]); else localStorage.removeItem(k); otras.push(k); } catch (er) { /* sin almacenamiento */ }
  }
  // lo que ya está en la cuenta no se vuelve a subir. Y lo que ésta no trae todavía se compara igual la próxima vez
  CUENTA = cuenta;
  if (Object.keys(E.sube).every((k) => E.sube[k] === (cuenta[k] || ''))) guardaBase(E.base);
  subido = JSON.stringify(paraSubir(cuenta || {}));
  leido = true;
  if (otras.includes('lg:ajustes')) {
    // `W.AJ` es de cuenta.js y lo leen por referencia: se le cambia lo de adentro
    const aj = js(E.aqui['lg:ajustes'] || '{}') || {};
    if (esObj(W.AJ)) { Object.keys(W.AJ).forEach((k) => { delete W.AJ[k]; }); Object.assign(W.AJ, aj); }
    try { if (W.aplicarCalma) W.aplicarCalma(); if (W.repintarHoras) W.repintarHoras(); } catch (er) { /* al recargar */ }
    try { W.dispatchEvent(new Event('lg:ajustes')); } catch (er) { /* navegador viejo */ }
  }
  if (cambio || otras.length) { try { W.dispatchEvent(new CustomEvent('lg:ui', { detail: otras })); } catch (er) { /* navegador viejo */ } }
  subir(false);
}

if (W.addEventListener) {
  W.addEventListener('lg:ui-cuenta', llego);
  // ya había llegado antes de que esto cargara (`UI_CUENTA` de social.js)
  if (W.UI_CUENTA) llego({ detail: W.UI_CUENTA });
  // al salir de la cuenta, lo que sigue en este navegador ya no es de ella
  W.addEventListener('lg:cuenta', () => { if (!W.DC) { leido = false; subido = ''; CUENTA = {}; try { localStorage.removeItem(BASE); } catch (e) { /* nada */ } } });
  setInterval(() => { if (!document.hidden) subir(false); }, 60000);
  // ⏱️ lo que elegiste o cerraste, a los pocos segundos: quien deja la página abierta en la PC y toma el celular no espera el minuto. Lo
  // que cambia todo el tiempo (los videos y las piezas vistas) sí espera: cada envío es una fila escrita
  const LENTAS = ['lg:reels-vistos', 'lg:inv-visto', 'lg:lobby-uh', 'lg:tuto', 'lg:db-logs'];
  const huella = () => { const x = leerLocal(), t = js(x['lg:tuto']) || {}; LENTAS.forEach((k) => { delete x[k]; }); return JSON.stringify([x, t.tour, t.tres]); };
  let ant = '';
  setInterval(() => {
    if (document.hidden || !leido) return;
    const h = huella();
    if (h !== ant) { if (ant) subir(false); ant = h; }
  }, 4000);
  // lo elegido no espera el minuto: quien cierra la aplicación enseguida no lo pierde
  let pronto = 0;
  W.addEventListener('lg:elegi-ya', () => subir(true));
  W.addEventListener('lg:elegi', () => { clearTimeout(pronto); pronto = setTimeout(() => subir(false), 2500); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) subir(true); });
}
