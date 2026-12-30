// El mapa de Plazas: los países dibujados en un lienzo y, encima, un punto por ciudad (de lejos, uno por país; los que
// se pisan se juntan). Se mueve con el dedo o el mouse, se acerca con los botones, con dos dedos o con Ctrl y la rueda.
//
// ⚠️ Las formas son las de hoy (`web/src/plazas_mapa.json`, ya proyectadas; el detalle de provincias y lagos se baja
// aparte al acercarse). España va en un recuadro sobre el Atlántico. Cada punto se proyecta con la misma cuenta.
// ⚠️ El lienzo y los puntos los maneja un motor fuera de React (se redibujan en cada cuadro al arrastrar); React sólo
// le pasa qué hay que mostrar. En el celular el mapa deja pasar el dedo que baja la página hasta que lo tocas.
import { useEffect, useRef } from 'react';
import MAPA from '../../plazas_mapa.json';
import { W, iniciales, nomPais, plural, quieto, tintaDe } from './plazas_util.jsx';
import { trasLetras } from '../medida.js';

const AM = MAPA.cuadros.am, ES = MAPA.cuadros.es;
const EX = 712, EY = 16, ES1 = 0.9, ANCHO = 1000, ALTO = 1302;
/** lat y lng, al punto del cuadro de América (España, a su recuadro) */
export function xy(lat, lng) {
  const e = lng > -20, P = (e ? ES : AM).proy;
  const x = ((lng - P.lng0) * Math.PI) / 180 * P.k, y = (P.ytop - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) * P.k;
  return e ? [EX + x * ES1, EY + y * ES1] : [x, y];
}

function crear(el, avisar) {
  const { mp: MP, cv: CV, pi: PI, mas, men, sue, pis } = el;
  const cx = CV.getContext('2d');
  const FO = AM.paises.map((p) => ({ cc: p.cc, d: new Path2D(p.d), l: p.l, b: p.b })), FE = ES.paises.map((p) => ({ cc: p.cc, d: new Path2D(p.d), l: p.l, b: p.b }));
  let DV = null, pidioDV = false, tex = null;
  let S = { CL: [], PA: {}, ZC: null, YO: null, ZPA: '', FIL: 0, M: null, r2: '', err: false };
  let V = { s: 1, x: 0, y: 0 }, MW = 0, MH = 0, qan = 0, qdib = 0, modoV = 'yo', act = false, vivo = true, LYO = 1;
  const ancho = () => W.innerWidth || 1200;
  // ⚠️ de 1520 px para arriba la página va ampliada (`zoom`), y `getBoundingClientRect()` contesta ya ampliado: los puntos se ponen en
  // medidas de adentro, así que todo lo que se mide se divide. Sin esto salían corridos un 12 % respecto al mapa (30/12/2026)
  const zu = () => MP.currentCSSZoom || 1;
  const hueco = () => {
    if (ancho() < 900) return { l: 26, r: 70, t: 66, b: 44 };
    const g = MP.parentElement, p = g && g.querySelector('.pl-pa'), i = g && g.querySelector('.pl-iz'), m = MP.getBoundingClientRect();
    if (!p || !i) return { l: 40, r: 40, t: 64, b: 170 };
    return { l: (i.getBoundingClientRect().right - m.left) / zu() + 44, r: (m.right - p.getBoundingClientRect().left) / zu() + 64, t: 64, b: 170 };
  };
  const sMin = () => { const h = hueco(); return Math.max(0.05, Math.min((MW - h.l - h.r) / ANCHO, (MH - h.t - h.b) / ALTO) * 0.98); };
  const acota = (v) => {
    v.s = Math.max(sMin(), Math.min(40, v.s));
    const h = hueco(), cxm = h.l + (MW - h.l - h.r) / 2, cym = h.t + (MH - h.t - h.b) / 2;
    v.x = Math.min(cxm, Math.max(cxm - ANCHO * v.s, v.x)); v.y = Math.min(cym, Math.max(cym - ALTO * v.s, v.y));
    return v;
  };
  const vista = (b, sx) => {
    const h = hueco(), w = MW - h.l - h.r, al = MH - h.t - h.b, s = Math.min(sx || 6, w / Math.max(4, b[2] - b[0]), al / Math.max(4, b[3] - b[1]));
    return acota({ s, x: h.l + w / 2 - ((b[0] + b[2]) / 2) * s, y: h.t + al / 2 - ((b[1] + b[3]) / 2) * s });
  };
  const vaA = (v, ya) => {
    cancelAnimationFrame(qan);
    if (ya || quieto()) { V = v; dib(1); return; }
    const a = Object.assign({}, V), t0 = performance.now(), D = 460, h = hueco(), px = h.l + (MW - h.l - h.r) / 2, py = h.t + (MH - h.t - h.b) / 2;
    const A = [(px - a.x) / a.s, (py - a.y) / a.s], B = [(px - v.x) / v.s, (py - v.y) / v.s], igual = Math.abs(v.s / a.s - 1) < 0.02;
    const f = (t) => {
      if (!vivo) return;
      const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 3, s = a.s * (v.s / a.s) ** e, q = igual ? e : (1 / a.s - 1 / s) / (1 / a.s - 1 / v.s) || 0;
      V = { s, x: px - (A[0] + (B[0] - A[0]) * q) * s, y: py - (A[1] + (B[1] - A[1]) * q) * s };
      if (k < 1) { dib(); qan = requestAnimationFrame(f); } else { V = v; dib(1); }
    };
    qan = requestAnimationFrame(f);
  };
  const kmEntre = (a, b) => { const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  // tu zona: donde estás y las tres ciudades más cerca
  const zona = (q) => {
    const [x, y] = xy(q.lat, q.lng), L = S.CL.map((c) => ({ c, k: kmEntre(q, c) })).sort((a, b) => a.k - b.k).slice(0, 4).filter((o) => o.k < 700).map((o) => o.c);
    let r = 8;
    L.forEach((c) => { r = Math.max(r, Math.abs(c.x - x), Math.abs(c.y - y)); });
    return [x - r, y - r, x + r, y + r];
  };
  const cajaP = (cc) => {
    const L = S.CL.filter((c) => c.cc === cc);
    if (!L.length) { const p = FO.concat(FE).find((q) => q.cc === cc); return (p && p.b) || [0, 0, ANCHO, ALTO]; }
    const X = L.map((c) => c.x), Y = L.map((c) => c.y);
    return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  };
  const pinta = () => {
    const d = Math.min(2, W.devicePixelRatio || 1);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, CV.width, CV.height);
    const T = (k, ox, oy) => cx.setTransform(d * V.s * k, 0, 0, d * V.s * k, d * (V.x + ox * V.s), d * (V.y + oy * V.s));
    const pais = (L, k, ox, oy) => {
      T(k, ox, oy);
      L.forEach((p) => { cx.fillStyle = !S.PA[p.cc] ? '#17302b' : !S.ZPA || p.cc === S.ZPA ? '#29b298' : '#1c7565'; cx.fill(p.d); cx.strokeStyle = '#030304'; cx.lineWidth = 2 / (V.s * k); cx.stroke(p.d); });
    };
    pais(FO, 1, 0, 0);
    const cerca = V.s > 1.15;
    if (cerca && !pidioDV) {
      pidioDV = true;
      import('../../plazas_mapa_detalle.json').then((m) => {
        const c = (m.default || m).cuadros || {};
        if (!vivo || !c.am) return;
        DV = { a: new Path2D(c.am.div || ''), l: new Path2D(c.am.lagos || ''), e: new Path2D((c.es && c.es.div) || '') };
        dib();
      }).catch(() => { /* sin el detalle, el mapa sigue con los países */ });
    }
    if (cerca && DV) { T(1, 0, 0); cx.fillStyle = '#0b1f1b'; cx.fill(DV.l); cx.strokeStyle = 'rgba(3,3,4,.42)'; cx.lineWidth = 1.1 / V.s; cx.stroke(DV.a); }
    cx.setTransform(d, 0, 0, d, 0, 0);
    const ew = ES.proy.w * ES1 * V.s, eh = ES.proy.h * ES1 * V.s, ex = V.x + EX * V.s, ey = V.y + EY * V.s;
    if (ex < MW && ey < MH && ex + ew > 0 && ey + eh > 0) {
      cx.save(); cx.beginPath(); cx.rect(ex, ey, ew, eh); cx.clip(); cx.fillStyle = '#050d10'; cx.fillRect(ex, ey, ew, eh);
      pais(FE, ES1, EX, EY);
      if (cerca && DV) { T(ES1, EX, EY); cx.strokeStyle = 'rgba(3,3,4,.42)'; cx.lineWidth = 1.1 / V.s; cx.stroke(DV.e); }
      cx.restore(); cx.setTransform(d, 0, 0, d, 0, 0); cx.strokeStyle = '#ffd84d'; cx.lineWidth = 3; cx.strokeRect(ex, ey, ew, eh);
    }
    if (tex) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'source-atop'; cx.globalAlpha = 0.16; cx.fillStyle = tex; cx.fillRect(0, 0, CV.width, CV.height); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; }
    if (S.YO) {
      // el círculo de lo que te queda cerca
      cx.setTransform(d, 0, 0, d, 0, 0);
      const [x, y] = xy(S.YO.lat, S.YO.lng), [x2] = xy(S.YO.lat, S.YO.lng + S.radio / (111.32 * Math.cos((S.YO.lat * Math.PI) / 180)));
      cx.beginPath(); cx.arc(V.x + x * V.s, V.y + y * V.s, Math.max(2, (x2 - x) * V.s), 0, 7); cx.strokeStyle = '#ffd84d'; cx.lineWidth = 3; cx.setLineDash([12, 9]); cx.stroke(); cx.setLineDash([]);
    }
  };
  const anch = (t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.font = '800 16px Archivo'; return cx.measureText(t).width; };
  // la fecha que cuenta en el mapa, según el filtro
  const fch = (c) => (S.FIL === 2 ? c.ps.map((p) => (S.M.prox(p) || {}).f).filter((f) => f && S.M.F.finde(f)).sort()[0] || '' : c.f);
  const logoEl = (p) => {
    const mono = () => { const i = document.createElement('i'); i.className = 'pl-lo pl-mo'; i.setAttribute('aria-hidden', 'true'); i.style.cssText = 'width:40px;height:40px;font-size:20px;background-color:' + p.col + ';color:' + tintaDe(p.col); i.textContent = iniciales(p.n); return i; };
    if (!p.lo || !S.r2) return mono();
    const m = new Image(); m.className = 'pl-lo'; m.alt = ''; m.width = 40; m.height = 40; m.style.cssText = 'width:40px;height:40px'; m.decoding = 'async';
    m.onerror = () => { if (m.parentNode) m.replaceWith(mono()); };
    m.src = S.r2 + '/' + p.lo;
    return m;
  };
  const puntos = () => {
    if (S.err || !S.M) { PI.replaceChildren(); return; }
    const F = S.M.F, s = V.s, L = S.CL.filter((c) => !S.FIL || (S.FIL === 2 ? fch(c) : c.f && F.dif(c.f) <= 14)), O = [];
    if (s < 1.05) {
      const G = {};
      L.forEach((c) => { (G[c.cc] = G[c.cc] || []).push(c); });
      Object.keys(G).sort((a, b) => S.PA[b] - S.PA[a]).forEach((cc) => {
        const g = G[cc], es = cc === 'es', q = (es ? FE : FO).find((p) => p.cc === cc && p.l);
        const x = q ? (es ? EX + q.l[0] * ES1 : q.l[0]) : g[0].x, y = q ? (es ? EY + q.l[1] * ES1 : q.l[1]) : g[0].y;
        const o = { x, y, cs: g, cc, n: g.reduce((a, c) => a + c.n, 0) }, m = O.find((z) => Math.hypot(z.x - x, z.y - y) * s < 46);
        if (m) { m.cs = m.cs.concat(g); m.n += o.n; m.cc = ''; } else O.push(o);
      });
    } else {
      const R = (c) => (c === S.ZC ? 1e4 : 0) + (c.f ? 500 - Math.min(400, F.dif(c.f)) : 0) + c.n;
      L.slice().sort((a, b) => R(b) - R(a)).forEach((c) => {
        const m = s < 39 ? O.find((z) => Math.hypot(z.x - c.x, z.y - c.y) * s < 46) : null;
        if (m) { m.cs.push(c); m.n += c.n; } else O.push({ x: c.x, y: c.y, cs: [c], n: c.n });
      });
    }
    O.forEach((o) => { o.f = o.cs.reduce((a, c) => { const f = fch(c); return f && (!a || f < a) ? f : a; }, ''); o.px = V.x + o.x * s; o.py = V.y + o.y * s; });
    const pc = ancho() >= 900, hu = hueco(), XI = pc ? hu.l - 24 : 4, XD = pc ? MW - hu.r + 46 : MW - 4;
    const Mv = O.filter((o) => o.px > (pc ? hu.l - 10 : 12) && o.py > 12 && o.px < (pc ? MW - hu.r + 40 : MW - 12) && o.py < MH - 12);
    // rótulos sin encimarse: derecha, izquierda, abajo, arriba
    const B = Mv.map((o) => [o.px - 25, o.py - 25, o.px + 25, o.py + 25]);
    // en la computadora, los botones del zoom y la columna de círculos (van pegados al panel blanco)
    if (pc) {
      const m = MP.getBoundingClientRect(), q = MP.querySelector('.pl-ctl'), c = q && q.getBoundingClientRect(), bl = MW - hu.r + 64;
      if (c && c.width) B.push([(c.left - m.left) / zu() - 4, (c.top - m.top) / zu() - 4, (c.right - m.left) / zu() + 4, (c.bottom - m.top) / zu() + 4]);
      B.push([bl - 92, MH - 360, bl, MH]);
    }
    if (!pc) B.push([MW - 70, 0, MW, 190], [0, MH - 52, 190, MH], [0, 0, W.innerWidth < 360 ? 268 : 330, 52]);
    const yoSuelto = S.YO && !S.YO.enCiudad;
    if (yoSuelto) {
      const [x, y] = xy(S.YO.lat, S.YO.lng), a = V.x + x * s, b = V.y + y * s, cer = Mv.slice().sort((p, q) => Math.hypot(p.px - a, p.py - b) - Math.hypot(q.px - a, q.py - b))[0];
      LYO = cer && cer.px > a ? -1 : 1;
      B.push(LYO > 0 ? [a - 9, b - 14, a + 48, b + 14] : [a - 48, b - 14, a + 9, b + 14]);
    }
    Mv.forEach((o, i) => {
      const mio = o.cs.includes(S.ZC), t = o.cs.length === 1 ? o.cs[0].ci : mio ? S.ZC.ci + ' y más' : o.cc ? nomPais(o.cc) : (s < 1.05 ? nomPais(o.cs.map((c) => c.cc).sort((a, b) => S.PA[b] - S.PA[a])[0]) : o.cs[0].ci) + ' y más';
      const d0 = o.f && F.dif(o.f) <= 14 ? F.corta(o.f).replace(/^./, (c) => c.toUpperCase()) : '';
      const ops = mio ? [[t, d0], [t, ''], [S.ZC.ci, d0], [S.ZC.ci, '', 1]] : d0 ? [[t, d0], ['', d0]] : [[t, '']];
      for (const [q, dd, fz] of ops) {
        const w = (q ? anch(q) + 14 : 0) + (dd ? anch(dd) + 16 : 0);
        const lados = [[27, -14], [-27 - w, -14], [-w / 2, 27]].concat(mio ? [[XI - o.px, 27]] : [], [[-w / 2, -55]]);
        for (const [l0, ly] of lados) {
          const lx = mio && l0 === -w / 2 ? Math.max(XI - o.px, Math.min(XD - w - o.px, l0)) : l0, b = [o.px + lx, o.py + ly, o.px + lx + w, o.py + ly + 28];
          if (b[0] < XI || b[2] > XD || b[1] < 2 || b[3] > MH - 2) continue;
          if (!B.some((z, j) => j !== i && b[0] < z[2] && b[2] > z[0] && b[1] < z[3] && b[3] > z[1]) || (fz && ly === 27)) { B.push(b); o.r = { t: q, dd, lx, ly }; break; }
        }
        if (o.r) break;
      }
    });
    PI.style.transform = '';
    const fr = document.createDocumentFragment(), raiz = MP.getRootNode(), fa = raiz.activeElement && raiz.activeElement.dataset ? raiz.activeElement.dataset.pk : '';
    Mv.forEach((o) => {
      const b = document.createElement('button'), c = o.cs[0], uno = o.cs.length === 1, p = c.ps[0];
      b.type = 'button'; b.className = 'pl-pi' + (o.cs.includes(S.ZC) && (uno || !o.cc) ? ' sel' : '') + (o.f && F.dif(o.f) <= 14 ? ' fe' : '') + (uno ? '' : ' mu');
      b.dataset.pk = uno ? c.k : o.cc || 'g' + c.k; b.style.left = o.px + 'px'; b.style.top = o.py + 'px'; b._o = o;
      b.setAttribute('aria-label', (uno ? c.ci + ', ' + nomPais(c.cc) : o.cc ? nomPais(o.cc) : 'Varias ciudades juntas') + ': ' + plural(o.n, 'plaza', 'plazas') + (o.f ? ', próxima fecha ' + F.larga(o.f) : '') + (uno ? '' : '. Acercar'));
      const cuenta = (g, n) => { const x = document.createElement(g); x.textContent = n; return x; };
      if (uno && p) { b.append(logoEl(p)); if (o.n > 1) b.append(cuenta('b', o.n)); } else b.append(cuenta('em', o.n));
      if (o.r) {
        const sp = document.createElement('span'); sp.style.left = 'calc(50% + ' + o.r.lx + 'px)'; sp.style.top = 'calc(50% + ' + o.r.ly + 'px)';
        if (o.r.dd) { const u = document.createElement('u'); if (!o.r.t) u.className = 'sola'; u.textContent = o.r.dd; sp.append(u); }
        sp.append(o.r.t); b.append(sp);
      }
      fr.append(b);
    });
    if (yoSuelto) {
      const [x, y] = xy(S.YO.lat, S.YO.lng), t = document.createElement('i'), tb = document.createElement('b');
      t.className = 'pl-yo' + (LYO < 0 ? ' iz' : ''); tb.textContent = 'Tú'; t.append(tb); t.style.left = V.x + x * s + 'px'; t.style.top = V.y + y * s + 'px'; fr.append(t);
    }
    PI.replaceChildren(fr);
    if (fa) { const q = Array.from(PI.children).find((b) => b.dataset.pk === fa); if (q) q.focus({ preventScroll: true }); }
    PI._v = Object.assign({}, V);
  };
  function dib(fin) {
    if (!MW || !vivo) return;
    cancelAnimationFrame(qdib);
    const f = () => {
      if (!vivo) return;
      pinta();
      const v = PI._v;
      if (fin || !v || Math.abs(v.s / V.s - 1) > 0.0005) puntos(); else PI.style.transform = 'translate(' + (V.x - v.x) + 'px,' + (V.y - v.y) + 'px)';
      mas.disabled = V.s >= 39.9; men.disabled = V.s <= sMin() * 1.01;
    };
    if (fin) f(); else qdib = requestAnimationFrame(f);
  }
  const encuadra = (ya) => {
    if (!MW) return;
    const b = modoV === 'yo' && (S.YO || S.ZC) ? zona(S.YO || S.ZC) : modoV === 'pais' && S.ZPA ? cajaP(S.ZPA) : modoV === 'ciu' && S.ZC ? zona(S.ZC) : [0, 0, ANCHO, ALTO];
    vaA(vista(b), ya);
  };
  const mide = () => {
    const r = MP.getBoundingClientRect(), w = Math.round(r.width / zu()), h = Math.round(r.height / zu());
    if (!w || (w === MW && h === MH)) return;
    const pr = !MW; MW = w; MH = h;
    const d = Math.min(2, W.devicePixelRatio || 1); CV.width = w * d; CV.height = h * d;
    if (pr) V = acota({ s: 1, x: 0, y: 0 });
    encuadra(1);
  };
  const zoom = (k, px, py, an) => {
    const h = hueco();
    if (px == null) { px = h.l + (MW - h.l - h.r) / 2; py = h.t + (MH - h.t - h.b) / 2; }
    const s = Math.max(sMin(), Math.min(40, V.s * k)), f = s / V.s, v = acota({ s, x: px - (px - V.x) * f, y: py - (py - V.y) * f });
    modoV = '';
    if (an) vaA(v); else { V = v; dib(); }
  };
  const suelta = (v) => { act = v; MP.classList.toggle('act', v); sue.setAttribute('aria-pressed', String(v)); sue.textContent = v ? 'Soltar el mapa' : 'Toca para mover'; };
  let tpi = 0;
  const dice = (t) => { pis.textContent = t; pis.hidden = false; clearTimeout(tpi); tpi = setTimeout(() => { pis.hidden = true; }, 1700); };
  // dedo y mouse
  const D = new Map();
  let mov = false, ult = 0, vel = [0, 0], pd = 0, tw = 0;
  const pos = (e) => { const r = MP.getBoundingClientRect(); return [(e.clientX - r.left) / zu(), (e.clientY - r.top) / zu()]; };
  const baja = (e) => {
    if (e.target.closest('.pl-ctl,.pl-sue') || e.button > 0) return;
    cancelAnimationFrame(qan); D.set(e.pointerId, pos(e)); mov = false; vel = [0, 0]; ult = performance.now();
    if (D.size === 2) { const [a, b] = Array.from(D.values()); pd = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  };
  const mueve = (e) => {
    const a = D.get(e.pointerId);
    if (!a) return;
    const p = pos(e);
    if (D.size === 1) {
      const x = p[0] - a[0], y = p[1] - a[1];
      if (!mov && Math.hypot(x, y) < 9) return;
      if (!mov) { mov = true; MP.classList.add('mue'); try { MP.setPointerCapture(e.pointerId); } catch (q) { /* sin captura */ } }
      const t = performance.now(), dt = Math.max(8, t - ult); vel = [x / dt, y / dt]; ult = t; modoV = '';
      V = acota({ s: V.s, x: V.x + x, y: V.y + y }); dib();
    } else {
      mov = true; D.set(e.pointerId, p);
      const [q, b] = Array.from(D.values()), n = Math.hypot(q[0] - b[0], q[1] - b[1]);
      if (pd) zoom(n / pd, (q[0] + b[0]) / 2, (q[1] + b[1]) / 2);
      pd = n; return;
    }
    D.set(e.pointerId, p);
  };
  const fin = (e) => {
    if (!D.delete(e.pointerId)) return;
    MP.classList.remove('mue');
    if (D.size) return;
    if (mov) {
      if (!quieto() && performance.now() - ult < 60 && Math.hypot(vel[0], vel[1]) > 0.25) {
        let t0 = performance.now();
        const f = (t) => {
          if (!vivo) return;
          const dt = Math.min(40, t - t0); t0 = t;
          const k = Math.exp(-dt / 140); vel = [vel[0] * k, vel[1] * k]; V = acota({ s: V.s, x: V.x + vel[0] * dt, y: V.y + vel[1] * dt });
          if (Math.hypot(vel[0], vel[1]) > 0.02) { dib(); qan = requestAnimationFrame(f); } else dib(1);
        };
        qan = requestAnimationFrame(f);
      } else dib(1);
    } else if (e.type === 'pointerup' && e.pointerType !== 'mouse') suelta(true);
  };
  const clic = (e) => { if (mov) { e.stopPropagation(); e.preventDefault(); mov = false; } };
  const rueda = (e) => {
    if (!e.ctrlKey && !e.metaKey) { dice('Ctrl y la rueda para acercar. Arrastra para mover.'); return; }
    e.preventDefault(); const p = pos(e); cancelAnimationFrame(qan); zoom(Math.exp(-e.deltaY * 0.0022), p[0], p[1]);
    clearTimeout(tw); tw = setTimeout(() => dib(1), 160);
  };
  const doble = (e) => { if (e.target.closest('button')) return; const p = pos(e); zoom(1.9, p[0], p[1], 1); };
  const afuera = (e) => { if (act && !(e.composedPath ? e.composedPath() : []).includes(MP)) suelta(false); };
  const pin = (e) => {
    const b = e.target.closest('.pl-pi');
    if (!b || !b._o) return;
    const o = b._o;
    if (o.cs.length === 1) { avisar.ciudad(o.cs[0]); return; }
    const X = o.cs.map((c) => c.x), Y = o.cs.map((c) => c.y), bx = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], v = vista(bx, 40);
    if (v.s < V.s * 1.7) { const h = hueco(), s = Math.min(40, V.s * 2.2); v.s = s; v.x = h.l + (MW - h.l - h.r) / 2 - ((bx[0] + bx[2]) / 2) * s; v.y = h.t + (MH - h.t - h.b) / 2 - ((bx[1] + bx[3]) / 2) * s; acota(v); }
    modoV = '';
    if (o.cc) avisar.pais(o.cc);
    vaA(v);
  };
  MP.addEventListener('pointerdown', baja); MP.addEventListener('pointermove', mueve); MP.addEventListener('click', clic, true);
  MP.addEventListener('wheel', rueda, { passive: false }); MP.addEventListener('dblclick', doble); PI.addEventListener('click', pin);
  W.addEventListener('pointerup', fin); W.addEventListener('pointercancel', fin); document.addEventListener('pointerdown', afuera);
  sue.addEventListener('click', () => suelta(!act));
  mas.addEventListener('click', () => zoom(1.8, null, null, 1)); men.addEventListener('click', () => zoom(1 / 1.8, null, null, 1));
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => mide()) : null;
  if (ro) ro.observe(MP);
  mide();
  trasLetras(() => dib(1));
  return {
    /** lo que hay que mostrar ahora */
    pon(n) {
      const ciudades = n.CL !== S.CL;
      S = n;
      if (ciudades) S.CL.forEach((c) => { const p = xy(c.lat, c.lng); c.x = p[0]; c.y = p[1]; });
      dib(1);
    },
    /** el papel que da textura a los países */
    papel(url) {
      if (!url || tex) return;
      const m = new Image();
      m.onload = () => { if (!vivo) return; try { tex = cx.createPattern(m, 'repeat'); dib(); } catch (e) { tex = null; } };
      m.src = url;
    },
    ve(modo, ya) { modoV = modo; encuadra(ya); },
    remide() { MW = 0; mide(); },
    fin() {
      vivo = false; cancelAnimationFrame(qan); cancelAnimationFrame(qdib); clearTimeout(tpi); clearTimeout(tw);
      if (ro) ro.disconnect();
      W.removeEventListener('pointerup', fin); W.removeEventListener('pointercancel', fin); document.removeEventListener('pointerdown', afuera);
    },
  };
}

/**
 * El mapa. `M`: lo de `armar()`; `sel`: la ciudad elegida; `yo`: `{lat, lng, enCiudad}` o `null`; `pais`: el país
 * marcado (`''`: todos); `fil`: 0 todas, 1 con fecha, 2 este fin de semana; `vista`: `{modo, n, ya}`, y cada vez que
 * cambia `n` el mapa se encuadra en `modo` (`yo`, `pais`, `ciu` o `todo`).
 */
export function Mapa({ M, r2, papel, sel, yo, pais, fil, vista, error, alCiudad, alPais, alTuZona }) {
  const mp = useRef(null), cv = useRef(null), pi = useRef(null), mas = useRef(null), men = useRef(null), sue = useRef(null), pis = useRef(null);
  const motor = useRef(null);
  const avisos = useRef({});
  avisos.current = { ciudad: alCiudad, pais: alPais };
  useEffect(() => {
    const m = crear({ mp: mp.current, cv: cv.current, pi: pi.current, mas: mas.current, men: men.current, sue: sue.current, pis: pis.current },
      { ciudad: (c) => avisos.current.ciudad(c), pais: (cc) => avisos.current.pais(cc) });
    motor.current = m;
    let ant = W.innerWidth, t = 0;
    const alAncho = () => { if (W.innerWidth === ant) return; ant = W.innerWidth; clearTimeout(t); t = setTimeout(() => m.remide(), 180); };
    W.addEventListener('resize', alAncho);
    return () => { W.removeEventListener('resize', alAncho); clearTimeout(t); m.fin(); motor.current = null; };
  }, []);
  useEffect(() => { if (motor.current) motor.current.papel(papel); }, [papel]);
  useEffect(() => {
    if (motor.current) motor.current.pon({ CL: M ? M.CL : [], PA: M ? M.PA : {}, ZC: sel || null, YO: yo || null, ZPA: pais || '', FIL: fil || 0, M, r2, err: !!error, radio: (M && M.radio) || 150 });
  }, [M, sel, yo, pais, fil, r2, error]);
  useEffect(() => { if (motor.current && vista && M) motor.current.ve(vista.modo, vista.ya); }, [vista && vista.n, !!M]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="pl-map" ref={mp}>
      <canvas ref={cv} aria-hidden="true" /><div className="pl-pins" ref={pi} />
      <div className="pl-ctl" role="group" aria-label="Mover el mapa">
        <button type="button" ref={mas} aria-label="Acercar el mapa">+</button>
        <button type="button" ref={men} aria-label="Alejar el mapa">−</button>
        <button type="button" aria-label="Volver a tu zona" onClick={alTuZona}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 1v6M12 17v6M1 12h6M17 12h6" /></svg>
        </button>
      </div>
      <button type="button" className="pl-sue" ref={sue} aria-pressed="false">Toca para mover</button>
      <p className="pl-pis" ref={pis} role="status" hidden />
    </div>
  );
}
