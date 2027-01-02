// 🐉 ABRIR UN PREMIO EN LA PÁGINA NUEVA (30/12/2026). Dlx: «agrega en aleatorio esos estilos de Drops que creamos en 3D, 2D, etc., y que
// reemplacen al actual… si son más de 10 Drops, tengamos la opción de abrir todos».
//
//   mostrarDrops(host, cola, { abrir, varios, alCerrar, cofres, todos, elegido, sin3D })   ← el mismo contrato que `drops_show.js` (la de la página de hoy)
//
// Doce historias (`escenas.js`): tres para el Drop, tres para el Star Dragon, tres para el Nido y tres para los cofres. Sale una al azar y
// nunca la misma dos veces seguidas. Lo que salió lo decide el servidor (`abrir(id)`), y la historia termina en eso.
// ⚠️ Un cofre trae drops cerrados: se abren acá mismo, así la historia muestra lo que ganaste y no otra cosa cerrada.
// ⚠️ Sin 3D en el aparato, o si no baja, se usa la de siempre: nadie se queda sin abrir lo suyo.
import css from './escenas.css?inline';
import cssMas from './mas.css?inline';
import { usarCss } from '../../css.js';
import { quieto } from '../../anima.js';
import { mudo } from '../../sonidos.js';
import { num } from '../../liga.js';
import { tres } from '../tres.js';
import { fotoPuntos, fotoTitulo } from './fichas.js';

const W = window;
const SONIDO = 'lg:drops-sonido';                    // la misma llave que la de hoy: '0' = apagado acá
//: desde cuántos se ofrece abrirlos todos (más de diez)
const MUCHOS = 10;
const JUNTOS = 20;                                  // los que acepta el servidor en un pedido (`DROPS_JUNTOS` de bot/avisos.js)
const COFRES = ['Cajón de discos', 'Flight case', 'Baúl de los objetos', 'Funda del Campeón', 'Tesoro del Dragón'];
const es = (s) => String(s == null ? '' : s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' }[c]));
const pts = (v) => Math.max(0, Math.round(Number(v) || 0));
const rz = (v) => Math.max(0, Math.min(5, Math.round(Number(v) || 0)));
const tipoDe = (x) => (['cofre', 'nido', 'star'].includes(x && x.tipo) ? x.tipo : 'drop');
const unos = (n, uno, varios) => (n === 1 ? '1 ' + uno : num(n) + ' ' + varios);

//: `lg:guion-pru` elige la historia para probarla (como `lg:tema-pru`); sin él, al azar
const prueba = () => { try { return sessionStorage.getItem('lg:guion-pru') || ''; } catch (e) { return ''; } };

let puede = null;
/** Si este aparato dibuja en 3D (se prueba una vez) */
export function hay3D() {
  if (puede == null) {
    try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); puede = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) { puede = false; }
  }
  return puede;
}

//: «Venían en el Flight case», «Subió a la Funda del Campeón»
const deCofre = (n, sube) => { const la = /^(Caja|Funda)/.test(n); return (sube ? 'Subió a' + (la ? ' la ' : 'l ') : 'Venían en ' + (la ? 'la ' : 'el ')) + n; };

/* ------------------------------------------------------------------ lo que ganaste, en fichas */
const fTitulo = (r, t) => ({ id: 'T', r, n: es(t), k: 'Título para tu tarjeta', kc: 'Título', h: 0.77, img: fotoTitulo(r, t), tit: t });
const fPuntos = (r, n, k, m) => ({ id: 'P', r, n: n ? '+' + num(n) + ' Puntos' : 'Sólo de prueba', k: k || (n ? 'Para la Tienda' : 'No suma nada'), h: 0.77, img: fotoPuntos(r), pts: n, ...m });
const fGuardados = (n, img, k) => ({ id: 'G', r: 0, n: unos(n, 'Drop', 'Drops'), k: k || 'Siguen guardados: ábrelos después', et: 'Guardado', h: 0.77, img });
//: 🎁 cómo se dibuja una pieza de la Tienda, puesta en lo tuyo: `() => Promise<{ de(id), mide(li) } | null>` (piezas.js, por puente.jsx)
let arteDe = null, arte = null, arteP = null;
export const ponerArte = (f) => { arteDe = f; };
function traeArte() {
  if (!arteP && arteDe) arteP = Promise.resolve().then(arteDe).catch(() => null).then((a) => { arte = a; if (!a) arteP = null; return a; });
  return arteP || Promise.resolve(null);
}
function fPieza(r, p) {
  const a = arte && arte.de(p.id), z = p.r == null ? r : rz(p.r);
  return { id: 'Z', r: z, n: es(p.n), k: es((a && a.donde) || 'De la Tienda'), h: 0.77, img: fotoTitulo(z, p.n), html: a ? a.html : '', tit: p.n, pz: p.id, kc: a ? es(a.corto) : '' };
}
/** Un premio suelto: su pieza de la Tienda, su título, sus Puntos o lo que venga junto */
function deUno(r, p) {
  const L = [], n = pts(p.puntos), rep = typeof p.repe === 'string' && p.repe;
  if (p.pieza) L.push(fPieza(r, p.pieza));
  if (p.titulo) L.push(fTitulo(r, p.titulo));
  if (n || !L.length) L.push(fPuntos(r, n, p.titulo ? '' : p.llena ? 'Ya tienes todas las de este color' : rep ? 'El título «' + es(rep) + '» ya era tuyo' : p.repe ? 'Ese título ya era tuyo' : ''));
  return L;
}
/** Con muchas fichas, los Puntos de la misma rareza se suman; y si todavía sobran, todos juntos. Las piezas y los títulos van primero */
function junta(L, max) {
  if (L.length <= max) return L.sort((a, b) => b.r - a.r);
  const T = L.filter((p) => p.tit).sort((a, b) => b.r - a.r), G = L.filter((p) => p.id === 'G'), P = L.filter((p) => p.id === 'P' && p.pts);
  const suma = (X, k) => fPuntos(Math.max(...X.map((p) => p.r)), X.reduce((s, p) => s + p.pts, 0), k || (X.length > 1 ? 'De ' + X.length + ' premios' : ''));
  const R = [5, 4, 3, 2, 1, 0].map((r) => P.filter((p) => p.r === r)).filter((X) => X.length).map((X) => suma(X));
  if (T.length + G.length + R.length <= max) return [...T, ...R, ...G].sort((a, b) => b.r - a.r);
  const U = P.length ? [suma(P)] : [], q = max - U.length - G.length;
  const M = T.length > q ? [...T.slice(0, q - 1), { ...T[q - 1], n: 'Y ' + (T.length - q + 1) + ' más', k: 'En tu Inventario', kc: '', html: '', pz: '', img: fotoTitulo(T[q - 1].r, 'Y ' + (T.length - q + 1) + ' más') }] : T;
  return [...M, ...U, ...G];
}

/* ------------------------------------------------------------------ el escenario: uno solo, se arma la primera vez */
let dlg = null, M = null, espera = null;
function armarDlg() {
  if (dlg) return dlg;
  const d = document.createElement('dialog');
  d.id = 'ap';
  d.tabIndex = -1;
  d.setAttribute('aria-label', 'Abrir tus premios');
  d.innerHTML = '<canvas class="c-a" aria-hidden="true"></canvas><canvas class="c-f" aria-hidden="true"></canvas><i class="ap-f"></i><b class="ap-n gr" aria-hidden="true"></b><ul class="ap-l" hidden></ul>'
    + '<div class="ap-a"><button type="button" class="ap-s" aria-pressed="true">Con sonido</button><button type="button" class="ap-x">Cerrar</button></div>'
    + '<img class="ap-e" alt=""><div class="ap-q" hidden></div>'
    + '<div class="ap-b"><div class="ap-t" role="status"></div><div class="ap-g"><button type="button" class="bw ir" hidden></button><button type="button" class="bw ap-m" hidden></button><button type="button" class="bw ap-o" hidden></button></div></div>';
  dlg = d;
  return d;
}
/** Baja las escenas y el 3D, y arma el escenario. Una vez para toda la visita */
function cargar() {
  if (M) return Promise.resolve(M);
  if (!espera) {
    espera = Promise.all([import('./escenas.js'), tres()]).then(([m]) => {
      M = m.montar({ dlg: armarDlg(), sonidos: '/ap/' });
      // en el iPhone el sonido arranca al soltar, no al apoyar el dedo
      ['pointerup', 'touchend', 'click'].forEach((k) => dlg.addEventListener(k, () => M.SON.listo(), { passive: true }));
      dlg.querySelector('.ap-s').addEventListener('click', (e) => { try { localStorage.setItem(SONIDO, e.currentTarget.getAttribute('aria-pressed') === 'true' ? '1' : '0'); } catch (x) { /* dura esta vez */ } });
      return M;
    }).catch((e) => { espera = null; throw e; });
  }
  return espera;
}
/** Para tenerlo listo antes del primer toque (la página de los Drops, con alguno por abrir) */
export const calentar = () => {
  traeArte();
  // el escenario se arma cuando la página ya no tiene nada que hacer: así, al tocar, sale enseguida
  if (hay3D()) cargar().then(() => (W.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => { if (!dlg.open) M.Ab.base().catch(() => {}); }, { timeout: 6000 })).catch(() => {});
};

let hoy = () => null;
/** De dónde sale el evento de hoy que se ofrece al final: `() => { logo, nombre, cuando, boton, abre }` o `null` */
export const ponerHoy = (f) => { hoy = f; };

export function mostrarDrops(host, cola0, op = {}) {
  const casa = host || document.body, raiz = casa.getRootNode ? casa.getRootNode() : document;
  const viejo = () => (op.todos && op.sin3D ? op.sin3D() : import('../../drops_show.js').then((m) => m.mostrarDrops(host, cola0, op)));
  const lista = (cola0 || []).filter((x) => x && x.id != null);
  if (!hay3D() || !lista.length) { viejo(); return { cerrar() {} }; }
  usarCss('n-aperturas', css + cssMas);
  const D = armarDlg(), q = (s) => D.querySelector(s), R2 = W.D && W.D.r2 ? W.D.r2 + '/web/' : '';
  if (D.open) return { cerrar: () => D.close() };
  const padre = raiz.host ? raiz : document.body;
  padre.appendChild(D);
  //: 🧊 mientras dura, la página de atrás no se pinta ni se anima: en un teléfono lento le quitaba cuadros a la historia, y no se ve.
  //: ⚠️ Vuelve ANTES de cerrar, no después: si sigue escondida, el navegador no puede devolver el foco a donde estaba
  let tapado = null;
  const tapa = () => { if (tapado) return; tapado = [...padre.children].filter((e) => e !== D && e.style && !/^(STYLE|LINK|SCRIPT|TEMPLATE)$/.test(e.tagName)).map((e) => [e, e.style.visibility]); tapado.forEach(([e]) => { e.style.visibility = 'hidden'; }); };
  const destapa = () => { if (!tapado) return; tapado.forEach(([e, v]) => { e.style.visibility = v; }); tapado = null; };
  D.close = (...a) => { destapa(); HTMLDialogElement.prototype.close.apply(D, a); };
  D.addEventListener('cancel', destapa);               // Esc, o «atrás» en Android
  const cola = lista.slice(), abiertos = [];
  traeArte();
  let total = 0, ido = false, mio = 0;
  const { abrir, varios, alCerrar, cofres } = op;
  const nCofre = (t) => (cofres && cofres[t] && cofres[t].n) || COFRES[t] || COFRES[0];
  const huevo = R2 + 'dr-drop.webp';

  const pedir = (id) => { try { return Promise.resolve(typeof abrir === 'function' ? abrir(id, { todo: true }) : null).catch(() => null); } catch (e) { return Promise.resolve(null); } };
  const anota = (j) => { abiertos.push(j); return j; };
  //: si salió una pieza y su dibujo todavía viene, se lo espera un momento; después va con el nombre
  const conArte = (L) => (arte || !L.some((j) => /"pieza":\{/.test(JSON.stringify(j))) ? null : Promise.race([traeArte(), new Promise((r) => setTimeout(r, 1500))]));
  /** Las fichas de una respuesta del servidor. Un cofre abre también lo que trae */
  async function fichas(x, j) {
    const t = tipoDe(x), r = rz(j.rareza);
    if (t !== 'cofre') {
      await conArte([j]);
      const P = t === 'nido' && Array.isArray(j.premios) && j.premios.length ? j.premios : [j], L = P.flatMap((p) => deUno(r, p || {}));
      total += j.puntos != null ? pts(j.puntos) : L.reduce((s, p) => s + (p.pts || 0), 0);
      if (j.sin_tope && pts(j.sin_tope) > pts(j.puntos)) { const c = L.find((p) => p.id === 'P'); if (c) c.nota = 'Van a la mitad: ya pasaste los ' + num((j.semana && j.semana.de) || 10000) + ' de la semana'; }
      return L;
    }
    const c = Math.max(0, Math.min(4, Number(j.cofre) || 0)), nombre = (x.nombre && Number(x.cofre) === c && x.nombre) || nCofre(c), L = [];
    const adentro = (Array.isArray(j.nuevos) ? j.nuevos : []).filter((y) => y && y.id != null);
    const R = Array.isArray(j.dentro) ? j.dentro : await Promise.all(adentro.map((y) => pedir(y.id)));
    let faltan = 0;
    for (let i = 0; i < adentro.length; i += 1) {
      if (R[i] && R[i].ok) { anota(R[i]); const F = await fichas(adentro[i], R[i]); L.push(...F); } else faltan += 1; // eslint-disable-line no-await-in-loop
    }
    if (j.titulo) L.unshift(fTitulo(Math.min(4, c + 1), j.titulo));
    (Array.isArray(j.ya) ? j.ya : []).forEach((s) => L.push({ id: 'G', r: 2, n: es(s), k: 'Ya los abriste', et: 'Incluido', h: 0.77, img: R2 + 'dr-star.webp' }));
    const n = pts(j.puntos);
    if (n || !(L.length || faltan)) { total += n; L.push(fPuntos(L.length ? Math.max(0, Math.min(...L.map((p) => p.r))) : Math.min(4, c), n, es(deCofre(nombre, j.desde != null && c > Number(j.desde))), { et: 'Extra' })); }
    if (faltan) L.push(fGuardados(faltan, huevo));
    return L;
  }
  //: con tres fichas o más, el renglón amarillo va corto
  const corta = (L) => { if (L.length > 2) L.forEach((p) => { if (p.nota) p.nota = 'A la mitad'; if (p.kc) p.k = p.kc; if (L.length > 8 && p.id === 'P' && p.pts) { p.n = '+' + num(p.pts); p.k = 'Puntos'; } }); return L; };
  const mejor = (L) => Math.max(...L.map((p) => p.r));
  const conTitulo = (L) => L.some((p) => p.tit);

  /* los botones del final: el que sigue, todos los que faltan o tu Inventario */
  let pone = null, vaA = '';                           // la pieza que se puede poner desde aquí, y a qué parte del Inventario lleva
  const botones = (L) => {
    const n = cola.length, Z = L.filter((p) => p.pz), a = Z.length === 1 && arte && arte.de(Z[0].pz);
    pone = n < MUCHOS && a ? a.poner : null; vaA = Z.length || !conTitulo(L) ? '#/inventario' : '#/inventario/temporada/coleccion';
    return { t1: n ? 'Abrir otro (' + n + ')' : conTitulo(L) ? 'Ver en mi Inventario' : '', tm: n >= MUCHOS ? 'Abrir los ' + n : pone ? 'Ponérmela' : '', t2: 'Listo' };
  };
  const sigue = () => { if (cola.length) paso(); else { D.close(); location.hash = vaA; } };
  const medio = () => {
    if (!pone) { abreTodos(); return; }
    const b = q('.ap-m'), f = pone;
    pone = null; b.disabled = true; b.textContent = 'Poniéndola';
    const no = () => { b.textContent = 'No se pudo'; };
    f().then((j) => { if (j && j.ok) b.textContent = 'Ya la llevas'; else no(); }, no);
  };
  const mal = (j) => (j && j.error === 'vincula' ? { h: 'Falta verificarte', p: 'Lo ganaste compitiendo: se abre cuando verifiques tu cuenta. Queda guardado.' } : null);
  const abre = (o) => { quitaHoy(); espera1(o.tipo); q('.ap-m').disabled = false; const O = { empieza: () => D.classList.remove('baja'), quieto: quieto(), guion: prueba(), sigue, todos: medio, pinta: (li) => { if (arte) arte.mide(li); }, cerrar: fin, listo: ponHoy, ...o };
    // si la escena no se pudo armar, lo que ganaste se ve igual; y si todavía no se había pedido nada, se cierra
    Promise.resolve(M.Ab.abre(O)).catch((e) => { console.error(e); if (ido) return; D.classList.remove('baja'); if (O.ps) Promise.resolve(M.Ab.E.premio(O.ps)).catch(() => D.close()); else D.close(); });
  };

  function paso() {
    const x = cola.shift();
    abre({ tipo: tipoDe(x), pide: async () => {
      const j = await pedir(x.id);
      if (!j || !j.ok) return mal(j);
      anota(j);
      const L = corta(junta(await fichas(x, j), 8));
      return { r: mejor(L), n: tipoDe(x) === 'nido' ? Math.max(1, Number(j.n) || (j.premios || []).length || 1) : L.length, ps: L, ...botones(L) };
    } });
  }
  /** Todos los que faltan en una sola apertura, de a veinte por pedido (`varios`). La historia es la del mejor */
  function abreTodos() {
    const X = cola.splice(0), n = X.length;
    const yo = mio += 1;
    abre({ tipo: 'drop', pide: async () => {
      const L = []; let hechos = 0;
      const junto = X.filter((x) => typeof varios === 'function' && /^\d+$/.test(String(x.id))), sueltos = X.filter((x) => !junto.includes(x));
      /* eslint-disable no-await-in-loop -- de a uno a propósito: el servidor los decide en orden */
      for (let i = 0; i < junto.length && !ido && yo === mio; i += JUNTOS) {
        const T = junto.slice(i, i + JUNTOS), ids = T.map((x) => Number(x.id));
        M.Ab.E.dice('Abriendo ' + Math.min(n, i + T.length) + ' de ' + n, '');
        const v = (await varios(ids).catch(() => null)) || (await varios(ids).catch(() => null));
        if (!v) break;
        for (let q = 0; q < T.length; q += 1) if (v[q] && v[q].ok) { anota(v[q]); hechos += 1; L.push(...await fichas(T[q], v[q])); }
      }
      for (const x of sueltos) { const j = ido ? null : await pedir(x.id); if (j && j.ok) { anota(j); hechos += 1; L.push(...await fichas(x, j)); } }
      /* eslint-enable no-await-in-loop */
      if (!L.length) return null;
      if (hechos < n) L.push(fGuardados(n - hechos, huevo));
      const F = corta(junta(L, W.innerHeight < 640 ? 9 : 12));   // en una pantalla baja, doce quedan debajo de los botones
      return { r: mejor(F), n: F.length, ps: F, ...botones(F) };
    } });
  }

  /* el evento de hoy, debajo de lo que ganaste, cuando ya no queda nada por abrir */
  const quitaHoy = () => { D.querySelectorAll('.ap-hoy').forEach((x) => x.remove()); D.classList.remove('conhoy'); };
  function ponHoy() {
    // en el celular, con tres fichas o más no queda lugar
    const h = cola.length || (D.clientWidth <= 700 && q('.ap-l').children.length > 2) ? null : hoy();
    if (!h) return;
    const f = document.createElement('div');
    f.className = 'ap-hoy';
    f.innerHTML = '<img src="' + es(h.logo) + '" alt=""><p><b>' + es(h.nombre) + '</b><span>' + es(h.cuando) + '. Compite y abres otro</span></p><button type="button">' + es(h.boton) + '</button>';
    f.lastChild.addEventListener('click', () => { D.close(); h.abre(); });
    D.classList.add('conhoy');
    q('.ap-b').prepend(f);
  }

  function fin() {
    if (ido) return;
    ido = true;
    destapa(); D.removeEventListener('cancel', destapa);
    quitaHoy(); q('.ap-q').hidden = true; D.classList.remove('elige', 'baja'); delete D.dataset.suena;
    D.removeEventListener('close', sinArmar);
    D.remove();
    if (typeof alCerrar === 'function') { try { alCerrar({ abiertos: abiertos.slice(), puntos: total }); } catch (e) { /* sigue */ } }
  }
  //: si se cierra antes de que el escenario esté armado, no hay quien avise
  const sinArmar = () => { document.documentElement.style.overflow = ''; fin(); };

  //: mientras contesta el servidor o se arma la escena, el premio cerrado en el medio
  function espera1(t) { D.classList.add('baja'); q('.ap-e').src = R2 + (t === 'cofre' ? 'dr-c4' : 'dr-' + t) + '.webp'; }

  /* ---- arranca: la pantalla sale al toque, y lo demás llega detrás ---- */
  const calla = mudo();
  let apagado = calla;
  try { apagado = apagado || localStorage.getItem(SONIDO) === '0'; } catch (e) { /* con sonido */ }
  D.dataset.suena = '1';                               // la radio se calla mientras tanto (`mira()` de radio.jsx)
  q('.ap-s').hidden = calla;
  q('.ap-x').onclick = () => D.close();
  D.addEventListener('close', sinArmar);
  espera1(op.todos ? 'drop' : tipoDe(lista[0])); D.classList.toggle('quieta', quieto());
  q('.ap-l').hidden = true;
  q('.ap-t').innerHTML = '';
  D.querySelectorAll('.ap-g button').forEach((b) => { b.hidden = true; });
  D.showModal(); D.focus({ preventScroll: true }); tapa();
  document.documentElement.style.overflow = 'hidden';
  // el 3D se arma ANTES de abrir nada en el servidor: un teléfono sin memoria puede negarlo aunque un rato antes lo diera
  const listo = cargar().then(() => { M.Ab.suena(!apagado); M.SON.listo(); return M.Ab.base(); });
  const cae = () => { if (!ido) { ido = true; D.removeEventListener('close', sinArmar); D.removeEventListener('cancel', destapa); D.close(); document.documentElement.style.overflow = ''; D.classList.remove('baja', 'elige'); delete D.dataset.suena; D.remove(); puede = false; viejo(); } };
  const sale = (que) => { q('.ap-q').hidden = true; D.classList.remove('elige'); q('.ap-t').innerHTML = '<p class="ap-h gr">Ya viene</p>'; listo.then(() => { if (!ido) que(); }, cae); };
  if (op.todos && cola.length > 1) sale(abreTodos);
  else if (lista.length > MUCHOS && !op.elegido) {
    // con más de diez, primero se pregunta: mientras elige, baja el escenario
    const b = q('.ap-q');
    b.innerHTML = '<div class="ap-q3" aria-hidden="true">' + ['dr-r1', 'dr-r3', 'dr-r2'].map((k) => '<img src="' + R2 + k + '.webp" alt="">').join('') + '</div><p class="ap-h gr">Tienes ' + lista.length + ' por abrir</p><div class="ap-g"><button type="button" class="bw">Abrir los ' + lista.length + '</button><button type="button" class="bw ap-uno">Abrir uno</button></div>';
    b.hidden = false; D.classList.add('elige');
    const [t, u] = b.querySelectorAll('button');
    t.onclick = () => sale(abreTodos); u.onclick = () => sale(paso);
    t.focus({ preventScroll: true });
  } else sale(paso);
  return { cerrar: () => D.close() };
}
