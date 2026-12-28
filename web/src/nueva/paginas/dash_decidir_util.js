// ✅ DECISIONES Y REPORTES, LO QUE NO SE DIBUJA (28/12/2026): cada cosa que espera respuesta (`itemsBandeja()`, la misma lista del
// Dashboard de antes) convertida en lo que pide la tarjeta del artifact: título, pregunta, prueba y respuestas.
// ⚠️ Aquí no se inventa nada: si un dato no viene del servidor, la pieza no sale.
import { BANDERA_RE, QUE_ES, CAUSAS, VIEJO_D, diasDe, efectoDe, enHoras, etiquetaRep, linea1, ordenOps, svDeSec, varian, QUE_REP, PED_TIPO, sinMarcas } from '../../dashboard.jsx';
import { limpio, siglaDe } from '../../liga.js';
import { lineaFreno } from '../../dash_frenado.jsx';

export const TP = { quien: '¿Quién ganó?', persona: 'Nombres', reporte: 'Reportes', evento: 'Eventos', imagen: 'Imágenes', video: 'Videos', pedido: 'Pedidos', freno: 'Se frenaron', grab: 'Sin grabar', lote: 'Todas juntas' };
export const ORDEN = Object.keys(TP);
/** Los enlaces de la dirección de antes (`#/dashboard/pendientes/<sub>`) y los nombres de cada grupo */
export const SUB = { quien: 'quien', persona: 'persona', nombres: 'persona', eventos: 'evento', evento: 'evento', llaves: 'reporte', reportes: 'reporte', imagenes: 'imagen', videos: 'video', pedidos: 'pedido', frenados: 'freno', singrabar: 'grab', hecho: 'hecho', contestadas: 'hecho', viejos: 'viejo', mias: 'mio' };

const TZ = 'America/New_York', DIA = 864e5;
const F = (o) => new Intl.DateTimeFormat('es', Object.assign({ timeZone: TZ }, o));
const fDia = F({ day: 'numeric', month: 'long' }), fHora = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const iso = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(t));
const dias = (t) => Math.round((Date.parse(iso(Date.now())) - Date.parse(iso(t))) / DIA);
/** «Hoy, 1:50 PM», «Ayer, 9:02 PM», «El 12 de octubre»: siempre en hora del este */
export const cuando = (t) => { const x = Number(t) || Date.parse(t); if (!x) return ''; const n = dias(x); return n === 0 ? 'Hoy, ' + fHora.format(x) : n === 1 ? 'Ayer, ' + fHora.format(x) : 'El ' + fDia.format(x); };
export const elDia = (s) => (/^\d{4}-\d\d-\d\d/.test(String(s || '')) ? new Intl.DateTimeFormat('es', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(String(s).slice(0, 10) + 'T12:00:00Z')) : String(s || ''));
const deSec = (sec) => { const n = diasDe(sec); return n === null ? '' : n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : 'El ' + new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(new Date(Date.now() - n * DIA)); };

/** Un texto del bot, sin el dibujito del principio */
export const sinIc = (s) => String(s || '').replace(/^\s*(?:(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f)+\s*)+/u, '').trim();
const may = (s) => { const x = String(s || ''); return x.charAt(0).toUpperCase() + x.slice(1); };
const punto = (s) => (/[.!?:»]$/.test(s) ? s : s + '.');

// de dónde sale cada pista, por el dibujito con que la manda el ciclo
const FUENTE = { '👤': 'Quién lo mandó', '🕒': 'Cuándo', '📝': 'La inscripción', '🔗': 'Un nombre parecido', '⚔': 'La batalla', '🎙': 'La llamada', '🏷': 'El nombre', '💡': 'Por qué lo sugiere', '🧠': 'Lo que cree la IA', '📜': 'La temporada', '🔎': 'Lo que vigila ULAYA', '🪪': 'Su cuenta', '⚠': 'Ojo', '🏆': 'El podio', '📣': 'El anuncio', '🔬': 'La prueba', '🌎': 'El país', '🎂': 'Su cuenta' };
const RE_URL = /https?:\/\/\S+/;
/** Una línea de pistas → `{ de, t, url, si }`. `si`: es la razón de lo sugerido, así que está a favor de eso */
export function pista(l) {
  const s = Array.isArray(l) ? l[0] + ' ' + l[1] : String(l || ''), ic = Object.keys(FUENTE).find((k) => s.trim().startsWith(k));
  const url = (s.match(RE_URL) || [])[0] || '', t = sinIc(s.replace(url, '')).replace(/[:\s]+$/, '');
  if (!t && !url) return null;
  return { de: FUENTE[ic] || 'Lo que se sabe', t: t ? may(t) : 'Ábrelo para verlo', url: /^https:/.test(url) ? url.replace(/[).,]+$/, '') : '', si: ic === '💡' };
}
export const pistas = (s) => String(s || '').split('\n').map((x) => x.trim()).filter((x) => x && x !== '—').map(pista).filter(Boolean);

// las respuestas, dichas corto. Lo que hace cada una por entero sale en la evidencia (`haceQue()`)
const ETQ = [[/^No se jugó$/, 'No se disputó'], [/^La completo en Discord$/, 'La completo yo'], [/^Nadie siguió/, 'Nadie siguió'], [/^Es un troll/, 'Es un troll'], [/^Vale la de #veredictos$/, 'Vale la de los jueces'],
  [/^Es la misma persona: juntar las dos filas$/, 'Es la misma: juntarlas'], [/^Es la misma persona: cambió de cuenta$/, 'Es la misma: cambió de cuenta'], [/^Quedó a medias: no la ganó nadie$/, 'No la ganó nadie'], [/^Es otra persona con el mismo nombre$/, 'Es otra persona']];
export const dice = (op) => { const e = ETQ.find(([re]) => re.test(op)); return e ? e[1] : sinMarcas(limpio(op) || op); };
const CORTO = [[/^No cuenta$/, 'No suma para nadie'], [/^Sí cuenta$/, 'Suma como cualquier evento'], [/^La completo en Discord$/, 'La editas donde se publicó'], [/^Ganó /, 'Los demás quedan igual'], [/^Pasó /, 'Los demás quedan afuera'],
  [/^Nadie siguió/, 'Todos cobran esa ronda'], [/^No se jugó$/, 'Se borra esa batalla'], [/^Dejar para después$/, 'No cambia nada'], [/^Está bien así$/, 'Queda como la leyó el bot'], [/^Hay que revisarlo$/, 'Queda marcada'],
  [/^Es la misma persona: juntar las dos filas$/, 'Sus puntos se suman'], [/^Es la misma persona: juntar, y que quede la cuenta de /, 'La Lista queda con esa cuenta'], [/^Es la misma persona: cambió de cuenta$/, 'Pasa a la cuenta nueva'], [/^Es la misma persona$/, 'Suma todo junto'],
  [/^Es otra persona con el mismo nombre$/, 'La Lista no cambia'], [/^Es otra persona$/, 'No se vuelve a preguntar'], [/^Es alguien nuevo$/, 'Entra como persona nueva'], [/^Es un troll/, 'Ese nombre no suma'], [/^Es la cuenta /, 'Suma a su persona'],
  [/^Terminó: la ganó /, 'Entra al Salón'], [/^Todavía no terminó$/, 'Se pregunta si vuelve a parar'], [/^Quedó a medias/, 'Se cierra sin campeón'], [/\((en este evento|en sus \d+ eventos)\)$/, 'No lo recuerda para otros'], [/^Es /, 'Ese nombre es suyo'],
  [/^(Ya está resuelto|Ya lo revisé)$/, 'Sólo cierra la pregunta'], [/^Sí, es el mismo/, 'Se saca el repetido'], [/^No, son eventos distintos$/, 'Quedan los dos'], [/^Vale la del organizador$/, 'Cobran los que están en ella'], [/^Vale la de #veredictos$/, 'Se carga la de los jueces'],
  [/^(Sí, la leyó bien|No, la leyó mal|Sólo en parte)$/, 'No cambia ningún punto']];
const region = (() => { try { return new Intl.DisplayNames(['es'], { type: 'region' }); } catch (e) { return null; } })();
/** La bandera separa a dos que se llaman igual: en la respuesta va escrita */
export const paisDe = (s) => { const m = String(s || '').match(BANDERA_RE); if (!m || !region) return ''; try { return region.of([...m[0]].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1f1e6 + 65)).join('')); } catch (e) { return ''; } };
export function cortoDe(p, op, vs) {
  const ef = efectoDe(p, op, vs || varian(p)), p1 = /^Es (?!alguien|otra|un troll|la )/.test(op) ? paisDe(op) : '';
  if (ef && ef.length <= 46) return may(ef);
  return p1 ? 'De ' + p1 : (CORTO.find(([re]) => re.test(op)) || [0, ''])[1];
}

const SIG = [[/octavos/i, 'Pasa a cuartos'], [/cuartos/i, 'Pasa a semifinal'], [/semi/i, 'Pasa a la final'], [/diecis/i, 'Pasa a octavos'], [/tercer/i, 'Tercer lugar']];
const PREG = { 'Batalla sin ganador': '¿Quién ganó?', 'Bracket incompleto': '¿Quién la ganó?', 'Nombre desconocido': '¿Quién es este?', 'Alias posible': '¿Es la misma persona?', alta: '¿Es alguien nuevo?', conflicto: '¿Es la misma persona?', ambiguo: '¿Cuál de ellos es?',
  'Evento dudoso': '¿Está bien así?', 'Evento duplicado': '¿Es el mismo evento?', 'Dos llaves': '¿Cuál de las dos vale?', 'Liga terminada': '¿Quién la ganó?', 'Tabla de liga': '¿La leyó bien?', 'Segunda lectura': '¿La leyó bien?', 'Llave sin resolver': '¿Qué hacemos con esta?', 'Vidas cargado': '¿Está bien así?', 'Llave mal leída': '¿Esta llave cuenta?', 'MW pendiente': '¿Está bien así?' };
const ladosRaw = (p) => { const l = String(p.que || '').split('\n').find((x) => x.includes('🆚')); return l ? l.split('🆚').map((x) => sinMarcas(limpio(x)) || x.trim()).filter(Boolean) : []; };
const LIBRE = { t: 'Es otro de la lista', d: 'Lo buscas tú', hoja: 'lista' };

/** Una pregunta de ✅ Decidir */
function dePregunta(p, liga) {
  const pers = ['Nombre desconocido', 'Alias posible', 'alta', 'conflicto', 'ambiguo'].includes(p.tipo), bat = p.tipo === 'Batalla sin ganador' || p.tipo === 'Bracket incompleto';
  const L1 = linea1(p.que), lados = ladosRaw(p), ops = ordenOps(p), vs = varian(p), ps = String(p.sec || '').split(' · ');
  const sv = svDeSec(p.sec, liga), n = (String(p.sec || '').match(/#(\d+)/) || [])[1] || '', ds = diasDe(p.sec), pis = pistas(p.pistas);
  const R = ops.map((o) => ({ op: o, t: dice(o), d: cortoDe(p, o, vs), s: !!p.sug && o === p.sug }));
  const gana = R.filter((r) => /^(Ganó|Pasó|Terminó: la ganó) /.test(r.op));
  let main = gana.length > 1 && gana.length <= 3 ? gana : R.filter((r) => !/^Dejar para después$/.test(r.op)).slice(0, 2);
  if (p.libre && main.length < 2) main = main.concat(LIBRE);
  const extras = R.filter((r) => !main.includes(r)).concat(p.libre && !main.includes(LIBRE) ? [LIBRE] : []);
  const comi = [...String(p.que || '').matchAll(/«([^»]+)»/g)].map((m) => limpio(m[1]) || m[1]), sug = /^Es (?!alguien|la misma|otra|un troll)/.test(p.sug || '') ? sinMarcas(limpio(p.sug.slice(3))) : '';
  const y = (p.tipo === 'Alias posible' && (L1.match(/» es ([^?]{1,60})\?/) || [])[1]) || sug, resto = String(p.que || '').split('\n').slice(1).map((x) => x.trim()).filter((x) => x && !x.includes('🆚'));
  const vence = p.vence ? (p.vence <= Date.now() ? 'Ya pasaron las 48 horas: se cierra con «Nadie siguió» en la próxima vuelta.' : 'Se le preguntó al organizador. En ' + enHoras(p.vence) + ' se cierra sola con «Nadie siguió».') : '';
  const pq = vence || (p.igual ? 'Cualquier respuesta paga lo mismo a todos.' : pis.length ? punto(pis[0].t) : '');
  const t = bat ? 'quien' : pers ? 'persona' : 'evento', q = PREG[p.tipo] || '¿Qué hacemos con esto?';
  const final = /\ben (la )?final\?$/i.test(L1), sig = (SIG.find(([re]) => re.test(L1)) || [0, ''])[1];
  return { t, sv, ev: sinMarcas(ps[0]) || 'Sin evento', n, f: [sv ? siglaDe(sv) : '', n ? '#' + n : ''].filter(Boolean).join(' '), d: deSec(p.sec), v: ds !== null && ds >= 1, viejoD: ds === null ? 0 : ds, q,
    nom: t === 'quien' && lados.length ? lados.join(' o ') : t === 'persona' && comi[0] ? (y && y !== comi[0] ? comi[0] + ', ¿es ' + sinMarcas(y) + '?' : comi[0]) : sinMarcas(ps[0]) || L1, sub: t === 'persona' && y ? sinMarcas(ps[0]) : q + ' ' + (t === 'evento' ? '' : sinMarcas(ps[0])),
    lados, final, sig, x: comi[0] || sinMarcas(ps[0]), y: y && y !== comi[0] ? sinMarcas(y) : '', pq, resto, l: [L1].concat(resto, pis.map((x) => x.t)).map(sinIc).filter(Boolean),
    r: main, extras, pis, link: p.link || '', guia: QUE_ES[p.tipo] || '', sug: R.find((r) => r.s) || null, busca: [p.sec, p.que, p.pistas, (p.opciones || []).join(' ')] };
}

/** Un reporte de la gente. `edita`: puede corregir (permiso `reportes`); sin eso, sólo cerrarlo */
export function deReporte(r, liga, edita) {
  const l = String(r.llave), num = /^\d+$/.test(l), lg = l.startsWith('liga:'), per = l.startsWith('perfil:'), e = r.evid || {}, s = e.sugerencia;
  const de = limpio(e.quien) || (r.de && liga.T[r.de] ? limpio(liga.T[r.de].n) : r.de) || 'Alguien', donde = etiquetaRep(r, liga);
  const L = lg ? (((liga.d.ligas || {}).ligas) || []).find((x) => 'liga:' + x.id === l) : null, sv = e.sv || (L && L.sv) || '';
  const sug = s && num && edita ? { t: '«' + limpio(s.nombre) + '» era ' + (s.reporta ? de : limpio(s.es_txt || s.es)), d: 'Lo que encontró el bot', s: true, k: 'sug' } : null;
  const cerrar = { t: 'Cerrarlo', d: 'Dices qué pasó', hoja: 'causas' }, corr = edita && (num || lg) ? { t: sug ? 'Era otra cosa' : 'Corregir', d: lg ? 'Un nombre, una batalla o puntos' : 'Un nombre o un ganador', hoja: 'corregir' } : null;
  const frase = edita && per ? { t: 'Quitar su frase', d: 'Se va de su perfil', k: 'frase', dos: true } : null, bien = { t: 'Estaba bien', d: 'Se cierra sin tocar nada', k: 'causa:no_corresponde' };
  // lo que ya se corrigió por otro lado (Dlx, 28/12/2026: «¿cómo marco que ya está solucionado?»)
  const ya = { t: 'Ya está arreglado', d: 'Se cierra sin cambiar nada', k: 'causa:ya_arreglado' };
  const main = sug ? [sug, corr] : corr ? [corr, ya] : frase ? [frase, ya] : [ya, cerrar];
  const extras = [main.includes(ya) ? null : ya, main.includes(cerrar) ? null : cerrar, bien, edita && num ? { t: 'La llave no cuenta', d: 'Sale del ranking para todos', k: 'nocuenta', dos: true } : null].filter(Boolean);
  const ti = QUE_REP[r.que] || r.que || '';
  return { t: 'reporte', sv, ev: donde, n: num ? l : '', f: may(ti), d: cuando(r.t), v: dias(r.t) >= 1, q: r.que === 'ganador' ? '¿Quién ganó de verdad?' : r.que === 'nombre' ? '¿Está mal ese nombre?' : r.que === 'gente' ? '¿Falta o sobra alguien?' : per ? '¿Qué hacemos con su perfil?' : '¿Tiene razón?',
    de, dek: r.de || '', c: String(r.texto || '').trim() || 'No escribió nada: sólo marcó ' + (ti || 'el error') + '.', bot: [r.batalla ? 'Habla de ' + limpio(r.batalla) + '.' : '', r.estado === 'no_pude' ? 'No se pudo corregir' + (r.resultado ? ': ' + r.resultado : '') + '.' : ''].filter(Boolean).join(' ') || donde + '.',
    nom: de + ': ' + (r.texto || may(ti)), sub: donde, r: main, extras, sug, pis: (e.lineas || []).slice(1).map(pista).filter(Boolean), guia: '', link: '',
    abre: num ? 'llave/' + l : lg ? 'ligas/' + encodeURIComponent(l.slice(5)) : per ? 'r/' + encodeURIComponent(l.slice(7)) : '', busca: [donde, r.texto, r.batalla, de, sv, ti] };
}

const PQ = { cuenta: '¿Es su cuenta?', hackeo: '¿Es su cuenta?', pais: '¿Le cambias el país?', video: '¿Sacamos ese video?', identidad: '¿Quién es de verdad?', colabora: '¿Ya le contestaste?', cancion: '¿Suena en la radio?', premio: '¿Le llegó su premio?', puntos: '¿Están bien sus puntos?', carta: '¿Está bien su tarjeta?', falla: '¿Ya funciona?' };
export const PEDT = (t) => String(PED_TIPO[t] || t).replace(/Mi carta/, 'Mi tarjeta').replace(' de Discord', '');
const si = { cuenta: ['Sí, es su cuenta', 'Su perfil pasa a esa cuenta'], hackeo: ['Sí, es su cuenta', 'Su perfil pasa a esa cuenta'], pais: ['Sí, cambiarlo', 'En la próxima vuelta'], video: ['Sí, sacarlo', 'Se saca solo'], colabora: ['Ya le contesté', 'Se cierra'], cancion: ['Ya suena', 'Se cierra'] };
function dePedido(p, liga) {
  const f = p.k ? liga.T[p.k] : null, de = f ? limpio(f.n) : p.k || 'Alguien', pr = p.prueba || {}, cta = p.tipo === 'cuenta' || p.tipo === 'hackeo';
  const nPais = (cc) => { try { return (cc && region.of(cc.toUpperCase())) || ''; } catch (e) { return ''; } }, pais = p.tipo === 'pais';
  const x = pais ? nPais(f && f.cc) || 'Sin país' : cta ? (pr.vieja && pr.vieja.usuario ? '@' + pr.vieja.usuario : 'Sin cuenta') : '', y = pais ? nPais(p.cc) : cta ? (pr.usuario ? '@' + pr.usuario : 'Sin nombre') : '';
  const [st, sd] = si[p.tipo] || ['Ya lo arreglé', 'Es para cuando está hecho'];
  const ojo = cta && pr.vieja && pr.vieja.en_dra ? 'La cuenta vieja sigue en DRA. Pregúntale por ahí antes de decir que sí.' : cta && !pr.vieja ? 'La cuenta vieja todavía no se revisó.' : '';
  return { t: 'pedido', sv: '', cara: p.k, ev: 'Lo pide ' + de, n: '', f: '', d: cuando(p.t), v: dias(p.t) >= 1, q: PQ[p.tipo] || '¿Ya está resuelto?', x, y, de, ojo, texto: p.texto || '', nom: de + (x && y ? ', de ' + x + ' a ' + y : ': ' + (p.texto || PEDT(p.tipo))), sub: PEDT(p.tipo),
    r: [{ t: st, d: sd, k: 'si', dos: cta || p.tipo === 'video' }, { t: 'No', d: 'Se cierra y se le avisa', k: 'no' }], extras: [], pis: [], guia: '', link: '', abre: p.k ? 'r/' + encodeURIComponent(p.k) : '', busca: [de, p.texto, PEDT(p.tipo), p.cc] };
}

/** Lo que espera respuesta, listo para dibujar. `x` es un renglón de `itemsBandeja()` o un lote `{ lote, ps }` */
export function vista(x, liga, ve) {
  const edita = ve('reportes');
  let v;
  if (x.tipo === 'lote') {
    const sv = '', comunes = x.ps[0].opciones.filter((o) => x.ps.every((p) => p.opciones.includes(o)));
    const cierra = comunes.find((o) => /^Nadie siguió/.test(o)) || comunes.find((o) => /^(Ya está resuelto|Ya lo revisé|Está bien así|No cuenta)$/.test(o)) || comunes[0];
    const r = (o) => ({ op: o, t: dice(o), d: cortoDe(x.ps[0], o), dos: true, k: 'lote' });
    v = { t: 'lote', sv, ev: 'De hace más de ' + VIEJO_D + ' días', n: '', f: '', d: x.ps.length + ' preguntas', v: true, q: '¿Cerramos las ' + x.ps.length + ' juntas?', nom: x.nombre, sub: x.ps.length + ' preguntas de hace más de ' + VIEJO_D + ' días', r: [cierra ? r(cierra) : null, { t: 'Una por una', d: 'Salen sueltas en la lista', k: 'sueltas' }].filter(Boolean),
      extras: comunes.filter((o) => o !== cierra).map(r), pis: [], guia: QUE_ES[x.ps[0].tipo] || '', link: '', busca: x.ps.flatMap((p) => [p.sec, p.que]) };
  } else if (x.mal) {
    v = Object.assign(dePregunta(x.p, liga), { t: 'evento', q: '¿Esta llave cuenta?', sub: '¿Esta llave cuenta?', l: ['El bot leyó ' + x.ps.length + ' batallas en la final: la leyó mal.', 'Si no cuenta, se cierran las ' + x.ps.length + ' preguntas de una.'], guia: 'Es una sola llave mal leída, no ' + x.ps.length + ' preguntas.', sug: null, extras: [],
      r: [edita ? { t: 'No cuenta', d: 'No suma para nadie', k: 'malno', dos: true } : null, { t: 'De a una', d: 'Contestas cada batalla', k: 'malsi' }].filter(Boolean) });
  } else if (x.tipo === 'quien') v = dePregunta(x.p, liga);
  else if (x.tipo === 'llave') v = deReporte(x.r, liga, edita);
  else if (x.tipo === 'pedido') v = dePedido(x.ped, liga);
  else if (x.tipo === 'imagen') {
    const { cual, f, x: c } = x.img, g = f ? liga.T[f.k] : null, de = f ? (g ? limpio(g.n) : f.k || 'Una cuenta') : c.nombre, que = { fondo: 'Fondo de su perfil', foto: 'Foto para su tarjeta', logo: 'Logo de la crew', carta: 'Tarjeta de la crew' }[cual], t = cual === 'carta' ? c.v : (f || c).t;
    v = { t: 'imagen', cual, sv: '', cara: f ? f.k : '', logo: c && (c.logo || c.url), ev: de, n: '', f: que, d: cuando(t), v: !!t && dias(t) >= 1, q: '¿Se puede ver?', de, src: f ? f.pend : c.url || '', nom: de, sub: '¿Se puede ver? ' + que, r: [{ t: 'Aprobar', d: cual === 'carta' ? 'La estrena toda la crew' : 'Sale en la página', k: 'si' }, { t: 'No va', d: 'Se le dice por qué', hoja: 'motivos' }], extras: [], pis: [], guia: '', link: '',
      abre: f ? (f.k ? 'r/' + encodeURIComponent(f.k) : '') : 'crew/' + encodeURIComponent(c.id), busca: [de, que] };
  } else if (x.tipo === 'video') {
    const [, raw, tit, url, motivo, resp] = x.v, de = limpio(raw) || 'Alguien', id = (String(url || '').match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1] || '';
    v = { t: 'video', sv: '', ev: 'Lo reclama ' + de, n: '', f: '', d: 'En la próxima vuelta se aplica', v: false, q: '¿Es suyo?', vi: limpio(tit) || 'Su video', vd: resp && resp.minuto ? 'Dice que sale en el ' + resp.minuto : 'Toca para verlo', mini: id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : '', nom: limpio(tit) || 'Un video', sub: '¿Es suyo? Lo reclama ' + de,
      r: [{ t: 'Es suyo', d: 'Sale en su perfil', k: 'si' }, { t: 'No es suyo', d: 'Se descarta', k: 'no' }], extras: [], pis: [{ de: 'Por qué no entró solo', t: punto(may(String(motivo || 'No se sabe'))), url: '' }].concat(resp ? [{ de: 'Cómo aparece', t: 'Como «' + limpio(resp.nombre) + '», en el ' + resp.minuto, url: '' }, resp.como ? { de: 'Cómo reconocerlo', t: limpio(resp.como), url: '' } : null].filter(Boolean) : []), guia: '', link: url || '', busca: [raw, tit, motivo] };
  } else if (x.tipo === 'freno') {
    const f = x.x, [t, s] = lineaFreno(f), n = f.n ? limpio(f.n) : siglaDe(f.sv);
    v = { t: 'freno', sv: f.sv, ev: f.t === 's' ? siglaDe(f.sv) : n, n: '', f: siglaDe(f.sv), d: f.lleva + ' días en silencio', v: false, q: '¿Le escribes?', l: [t.replace(/^[^,]+, /, 'Lleva ') + '.', punto(may(s.replace(/^\S+ · /, '')))], nom: n, sub: '¿Le escribes? ' + may(t.replace(/^[^,]+, /, '')), r: [{ t: 'Copiar el mensaje', d: 'Lo mandas tú', k: 'copiar' }, { t: 'Ya le escribí', d: 'Sale de la lista', k: 'escribi' }], extras: [], pis: [], guia: '', link: '', busca: [n, f.sv, siglaDe(f.sv), f.u] };
  } else {
    const g = x.x;
    v = { t: 'grab', sv: g.sv, ev: limpio(g.n), n: '', f: siglaDe(g.sv), d: cuando(g.h), v: dias(g.h) >= 1, q: '¿Por qué no se grabó?', l: [punto(may(g.por)), 'Fue ' + cuando(g.h).replace(/^El/, 'el').replace(/^Hoy/, 'hoy').replace(/^Ayer/, 'ayer') + ' ET.'], nom: limpio(g.n), sub: '¿Por qué no se grabó? ' + may(g.por), r: [{ t: 'Listo', d: 'Sale de la lista', k: 'listo' }].concat(g.link ? [{ t: 'Ver el mensaje', d: 'Se abre aparte', k: 'link' }] : []), extras: [], pis: [], guia: 'Si la grabación llega más tarde, sale sola de la lista.', link: g.link || '', busca: [g.n, g.sv, g.por] };
  }
  return Object.assign({ id: x.k, x0: x }, v);
}

/** Las preguntas viejas (más de 14 días) van juntas por tipo; las que Dlx pidió ver sueltas, no */
export function conLotes(xs, sueltos) {
  const g = {}, out = [];
  for (const x of xs) {
    const viejo = x.tipo === 'quien' && !x.mal && diasDe(x.p.sec) > VIEJO_D && !sueltos.has(x.p.tipo) && (x.p.opciones || []).length;
    if (viejo) (g[x.p.tipo] = g[x.p.tipo] || []).push(x); else out.push(x);
  }
  for (const [tipo, l] of Object.entries(g)) {
    if (l.length < 3) out.push(...l);
    else out.push({ k: 'viejo:' + tipo, tipo: 'lote', tp: tipo, t: 0, titulo: tipo, sub: String(l.length), ps: l.map((x) => x.p), nombre: { 'Batalla sin ganador': 'Batallas viejas sin ganador', 'Nombre desconocido': 'Nombres viejos sin dueño', 'Bracket incompleto': 'Llaves viejas sin campeón' }[tipo] || 'Preguntas viejas: ' + tipo.toLowerCase() });
  }
  return out;
}
export const causaT = (k) => (CAUSAS.find((c) => c[0] === k) || [0, k])[1];
const POSP = 'lg:db-pospuesto';
export const leePosp = () => { try { return JSON.parse(localStorage.getItem(POSP) || '{}') || {}; } catch (e) { return {}; } };
export const guardaPosp = (o) => { try { localStorage.setItem(POSP, JSON.stringify(o)); } catch (e) { /* sin guardar */ } };
export { may, punto };
