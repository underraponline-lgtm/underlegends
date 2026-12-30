// 👥 QUIÉN ES QUIÉN, CON LO QUE LA PÁGINA YA TIENE (29/12/2026): para contestar «¿es la misma persona?» sin abrir seis pestañas. Sale de la
// tabla y de las llaves públicas que el Dashboard ya bajó: no pide nada nuevo ni guarda nada.
// ⚠️ Son hechos, no una respuesta: la identidad la decide una persona (CLAUDE.md, «la identidad no se interpreta»).
import { BANDERA_RE, planoB, sinMarcas } from '../../dashboard.jsx';
import { limpio, siglaDe } from '../../liga.js';

const region = (() => { try { return new Intl.DisplayNames(['es'], { type: 'region' }); } catch (e) { return null; } })();
export const nombrePais = (cc) => { try { return (cc && region.of(String(cc).toUpperCase())) || ''; } catch (e) { return ''; } };
/** `ar` de «Ana 🇦🇷» */
export const ccDe = (s) => { const m = String(s || '').match(BANDERA_RE); return m ? [...m[0]].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1f1e6 + 97)).join('') : ''; };
const llano = (s) => planoB(limpio(String(s || '').replace(/\s*\((en este evento|en sus \d+ eventos)\)$/, '')));

// 👥 TODA la gente de la Liga: la tabla trae 200 filas y con perfil hay más de mil (29/12/2026: a «Force», con perfil y un evento, la
// evidencia le ponía «Sin dato»). Los demás salen de /api/perfiles; quien llama usa `usePerfiles()` y se vuelve a dibujar cuando llegan
const PORN = new WeakMap(), TODA = new WeakMap(), perfs = () => (typeof window !== 'undefined' && window.PERF && window.PERF.p) || null;
export function todaLaGente(liga) {
  const T = liga && liga.T, P = perfs();
  if (!T) return [];
  const m = TODA.get(P || T);
  if (m && m.T === T) return m.L;
  const L = Object.values(T).filter((f) => f && f.n);
  if (P) for (const [k, x] of Object.entries(P)) if (x && x.f && x.f.n && !T[k]) L.push(Object.assign({ k }, x.f));
  TODA.set(P || T, { T, L });
  return L;
}
/** La persona de la Liga que se llama así. Si hay dos, la de la misma bandera; si no se puede separar, nadie */
export function personaDe(liga, nombre) {
  const L = todaLaGente(liga), k = llano(nombre);
  if (!L.length || !k) return null;
  if (!PORN.has(L)) { const m = {}; for (const f of L) (m[llano(f.n)] = m[llano(f.n)] || []).push(f); PORN.set(L, m); }
  const xs = PORN.get(L)[k] || [], cc = ccDe(nombre), mias = cc ? xs.filter((f) => f.cc === cc) : xs;
  return xs.length === 1 ? xs[0] : mias.length === 1 ? mias[0] : null;
}

const IDX = new WeakMap();
/** Cada nombre de las llaves → los eventos donde está, lo último primero */
export function indice(t) {
  if (!t) return null;
  if (!IDX.has(t)) {
    const m = new Map();
    for (const L of Object.values(t)) {
      const vistos = {};
      for (const r of L.rondas || []) for (const b of r.b || []) for (const x of b[0] || []) {
        const k = llano(x);
        if (!k) continue;
        const y = vistos[k] = vistos[k] || { n: L.n, nombre: sinMarcas(limpio(L.nombre)).replace(/^\(sin t[ií]tulo\).*$/i, '') || 'Llave sin título', sv: L.sv, dia: L.dia || '', bats: [] };
        y.bats.push({ r: r.r, contra: (b[0] || []).filter((z) => z !== x).map((z) => sinMarcas(limpio(z)) || z), gano: b[1] ? llano(b[1]) === k : null });
      }
      for (const [k, y] of Object.entries(vistos)) { if (!m.has(k)) m.set(k, []); m.get(k).push(y); }
    }
    for (const xs of m.values()) xs.sort((a, b) => String(b.dia).localeCompare(String(a.dia)));
    IDX.set(t, m);
  }
  return IDX.get(t);
}
export const eventosDe = (ix, nombre) => (ix && ix.get(llano(nombre))) || [];
/** Los eventos donde están los dos nombres, y si fueron rivales */
export function juntos(ix, a, b) {
  const B = new Map(eventosDe(ix, b).map((x) => [x.n, x])), kb = llano(b);
  return eventosDe(ix, a).filter((x) => B.has(x.n)).map((x) => Object.assign({}, x, { rival: x.bats.some((y) => y.contra.some((z) => llano(z) === kb)) }));
}

const SIGLAS = /^en ((?:[A-Z][\w-]*)(?:(?:, | y )[A-Z][\w-]*)*)$/;
/** «en DRA y FFA · en Discord: «x», «y» · Miembro de DRA · en la Lista como Ana · 5 eventos en la T1» → sus partes */
export function hechosDe(texto) {
  const o = { sv: [], apodos: [], extra: [] };
  for (const raw of String(texto || '').split(' · ')) {
    const s = raw.trim(); let m;
    if (!s) continue;
    if ((m = s.match(SIGLAS))) o.sv = m[1].split(/, | y /); else if (/^no está en ningún servidor/.test(s)) o.nada = true;
    else if (/^en Discord:/.test(s)) o.apodos = [...s.matchAll(/«([^»]+)»/g)].map((z) => z[1].trim()); else if (/^Miembro de DRA$/.test(s)) o.dra = true;
    else if ((m = s.match(/^en la Lista como (.+)$/))) o.lista = m[1]; else if ((m = s.match(/^(\d+) eventos? en la T1$/))) o.ev = Number(m[1]); else o.extra.push(s);
  }
  return o;
}

/** El segundo nombre de una pregunta de dos: «¿«A» es otra cuenta de B?», «¿«A» es B?» o «¿«A» y B son la misma persona…?» */
export const elOtro = (L1) => (String(L1).match(/» (?:es (?:otra cuenta de )?|y )([^?]{1,60}?)(?: son la misma persona[^?]*)?\?/) || [])[1] || '';
/** Lo que hay de cada lado de una pregunta de personas: `{ cols: [{ tit, nombre, f, h, url }], usadas }`. `usadas`: las pistas que ya van aquí */
export function ladosDePersona(p, liga) {
  const que = String(p.que || ''), L1 = que.split('\n')[0], comi = [...L1.matchAll(/«([^»]+)»/g)].map((m) => m[1]), lin = (que + '\n' + String(p.pistas || '')).split('\n').map((s) => s.trim());
  const usadas = new Set(), url = (re) => { const l = lin.find((s) => re.test(s) && /https?:/.test(s)); return l ? (l.match(/https:\/\/discord\.com\/users\/\d+/) || [''])[0] : ''; };
  const hechos = (re) => { const l = String(p.pistas || '').split('\n').find((s) => re.test(s.trim())); if (!l) return null; usadas.add(l.trim()); return hechosDe(l.trim().replace(re, '').replace(/https?:\/\/\S+/, '').replace(/^[\s·:]+/, '')); };
  // 🗓️ con qué nombre se anota esa cuenta, y 👥 si las dos se anotaron la misma noche (`sheet/decidir_pruebas.py`)
  const anota = (re) => { const l = String(p.pistas || '').split('\n').find((s) => { const t = s.replace(/^🗓️ ?/u, ''); return t !== s && re.test(t.replace(/ (se anota: |nunca se anotó en un evento)/, ': $1')); }); if (!l) return ''; usadas.add(l.trim()); return /nunca se anotó/.test(l) ? 'Nunca' : l.split(' se anota: ')[1] || ''; };
  const dos = String(p.pistas || '').split('\n').find((s) => /^👥 Las dos cuentas/u.test(s)) || '';
  if (dos) usadas.add(dos.trim());
  const col = (tit, nombre, h, u) => ({ tit, nombre: sinMarcas(limpio(nombre)) || nombre, raw: nombre, f: personaDe(liga, (h && h.lista) || nombre), h, url: u || '' });
  const cand = () => (p.opciones || []).filter((o) => /^Es (?!alguien|la misma|otra|un troll|la cuenta)/.test(o)).slice(0, 3).map((o) => col('Puede ser', o.slice(3).replace(/\s*\((en este evento|en sus \d+ eventos)\)$/, ''), null, ''));
  if (p.tipo === 'Alias posible') {
    const b = elOtro(L1);
    if (!comi[0] || !b) return null;
    const A = col('Este nombre', comi[0], hechos(/^La de «[^»]+»:/), url(/^La de «/)), B = col('¿Es éste?', b, hechos(/^(?:La de (?!«)[^:]+|Esa cuenta):/), url(/^(?:La de (?!«)|La cuenta:)/));
    A.an = anota(/^La de «[^»]+»:/); B.an = anota(/^(?:La de (?!«)[^:]+|Esa cuenta):/);
    return { una: /se anotó como/.test(L1), dos, cols: [A, B], usadas };
  }
  if (p.tipo === 'conflicto') {
    const A = col('Usó /card', comi[0] || '', hechos(/^La que usó \/card:/), url(/^La que usó \/card:/)), B = col('En la Lista', comi[1] || comi[0] || '', hechos(/^La de la Lista:/), url(/^La de la Lista:/));
    A.an = anota(/^La que usó \/card:/); B.an = anota(/^La de la Lista:/);
    return { cols: [A, B], dos, usadas, mismo: true };
  }
  if (p.tipo === 'alta') { const c = cand(), A = col('Usó /card', comi[0] || '', hechos(/^Su cuenta: (?!https)/) || hechos(/^Su cuenta:/), url(/^Su cuenta:/)); A.an = anota(/^Su cuenta:/); return { cols: [A, ...c], usadas }; }
  if (p.tipo === 'Nombre desconocido') { const c = cand(); return c.length ? { cols: [col('En la llave', comi[0] || '', null, ''), ...c], usadas } : null; }
  return null;
}
/** 👤 Las personas de un caso, para abrir su perfil y su cuenta de Discord: `[{ k, n, id, h, an }]`. Lo que no se reconoce va igual, con
 *  `k` vacía: la ventana dice que ese nombre no está en la página y lo busca en el Discord del evento */
export function gentesDe(v, liga, lados, nombres) {
  const x = v.x0, out = [], idDe = (u) => (String(u || '').match(/users\/(\d{15,22})/) || [])[1] || '';
  const mas = (n0, f, id, y) => {
    const n = sinMarcas(limpio(n0)) || String(n0 || '').trim(), k = (f && f.k) || '';
    if (!n && !k) return;
    if (out.some((z) => (id && z.id ? z.id === id : k ? z.k === k && (!id || !z.id) : !z.k && llano(z.n) === llano(n)))) return;
    out.push(Object.assign({ k, n: n || limpio(f.n), raw: n0 || (f && f.n) || '', id: id || '' }, y));
  };
  const porK = (k) => k && liga.quienK(k);
  if (lados) lados.cols.forEach((c) => mas(c.raw, c.f, idDe(c.url), { h: c.h, an: c.an }));
  else if (x.r) { if (x.r.de) mas((porK(x.r.de) || {}).n || x.r.de, porK(x.r.de) || { k: x.r.de }, '', { et: 'Lo reportó' }); }
  else if (x.ped) mas((porK(x.ped.k) || {}).n || x.ped.k || ((x.ped.prueba || {}).nombre) || 'Quien lo pide', porK(x.ped.k), idDe('users/' + (x.ped.quien || '')), { et: 'Lo pide' });
  else if (x.img && x.img.f && x.img.f.k) mas((porK(x.img.f.k) || {}).n || x.img.f.k, porK(x.img.f.k) || { k: x.img.f.k }, '');
  else if (x.v) mas(x.v[1], personaDe(liga, x.v[1]), '');
  if (!lados) for (const n of nombres || []) mas(n, personaDe(liga, n), '');
  return out.slice(0, 8);
}
export { llano, siglaDe };
