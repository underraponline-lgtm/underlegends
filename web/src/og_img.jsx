// 🖼️ LAS IMÁGENES DE `/perfil` Y `/vitrina` (la tanda 2 de los comandos del bot, 20/11/2026), CON EL ESTILO DEL DRAGÓN desde el
// 27/12/2026: Dlx aprobó los dibujos («Sí, me gustan») y, para la vitrina, «Afiches y dragón». Las dos miden 1200 × 960; la
// vitrina de quien tiene un trofeo o ninguno es más baja.
//   · `/perfil`: el nombre de lado a lado, SU TARJETA DE TEMPORADA grande y sin nada encima (la regla de Dlx: donde se muestra una
//     tarjeta, lo más grande posible), el dragón que asoma por atrás de ella, sus cuatro números y su mejor noche. Quien no
//     tiene la tarjeta lleva en su lugar un afiche con su foto —nunca más grande de lo que es— o su silueta.
//   · `/vitrina`: el afiche de su mejor trofeo y seis más, el estante con las cuentas y sus insignias.
// ⚠️ SE MIRAN EN UN CELULAR, a unos 380 px: ninguna letra por debajo de 26 px, salvo el pie.
//
// La dibuja la página (`#/og/perfil-img/<clave>` y `#/og/vitrina-img/<clave>`) y le saca la foto bot/og_links.py, como el
// cartel del link de cada perfil: los números salen de LAS MISMAS CUENTAS que el perfil de la página (perfil_datos.js,
// fondos.js, liga.js…), así la imagen y la página no pueden decir dos cosas distintas.
//
// 🔏 EL SELLO (`data-sello`): una huella de TODO lo que la imagen muestra. Lo calcula también `#/og/img-sellos/<t>` para todos
// de una vez —una sola carga de página— y el ciclo redibuja a quien le cambió. ⚠️ La tarjeta va con su versión (`?v=…`): si se
// redibuja la tarjeta, se redibuja la imagen que la lleva.
//
// ⚠️ SÓLO PARA EL FOTÓGRAFO: la monta `OgLink` (og_link.jsx) detrás de `paraLaFoto()`; quien entra a la página no la ve.
// ⚠️ Las clases van con `oi-` (css/og_img.css): las de la maqueta —`.cara`, `.tag`, `.panel`— ya existen en el shadow root.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { limpio, num, siglaDe } from './liga.js';
import { escenaDe, fondoEn } from './fondos.js';
import { datosV10, eloDe, fecha, nomEv, pu, sinB } from './perfil_datos.js';
import CSS_PAGINA from './css/og_img.css?inline';
import { usarCss } from './css.js';
import { siluetaDe } from './sin_foto.js';
import { CopaD, Dragon, Trama, colorCartel } from './dragon_img.jsx';

usarCss('og_img', CSS_PAGINA);

//: el diseño de estas dos imágenes: entra en el sello, así cambiarlo las redibuja a todas (de a `MAX_IMG` por corrida).
//: ⚠️ el mismo `DISENO_IMG` de bot/og_links.py: si la página publicada dice otro, el ciclo no saca la foto
export const DISENO_IMG = 'img-2';
const ALTO_PERFIL = 960;

// ── 📦 lo de todos, una vez: los mismos pedidos de la página (fondos.js, pase.js, elegidos.js y /api/perfiles). Cada uno dice
// si llegó: con uno caído la imagen NO sale (sería otra imagen con el mismo sello)
const json = (u) => fetch(u, { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
let todo = null;
function pedirTodo() {
  if (todo) return todo;
  todo = Promise.all([
    typeof window.perfiles === 'function' ? Promise.resolve(window.perfiles()).catch(() => null) : json('/api/perfiles'),
    json('/api/avisos/fondos'), json('/api/avisos/pases'), json('/api/avisos/servidores'),
  ]).then(([P, fo, pa, se]) => {
    const B = { P, fondos: fo && fo.f, pases: pa && pa.n ? pa : null, eleg: se && se.n && typeof se.n === 'object' ? se.n : null };
    B.ok = !!(P && P.p && B.fondos && B.pases && B.eleg);
    if (!B.ok) todo = null;                     // la próxima vez se vuelve a pedir
    return B;
  });
  return todo;
}
function useTodo() {
  const [B, setB] = useState(null);
  useEffect(() => { let vivo = true; pedirTodo().then((x) => { if (vivo) setB(x); }); return () => { vivo = false; }; }, []);
  return B;
}

/** 🔏 Una huella corta y estable de un texto (cyrb53, 10 caracteres hex) */
export function huellaImg(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  const t = String(s);
  for (let i = 0; i < t.length; i++) {
    const ch = t.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0').slice(-10);
}

// la rareza por el % de la gente que la tiene: la misma regla que la Colección (coleccion.jsx `RAREZA`)
const RAREZA = (p) => (p == null ? '' : p >= 20 ? 'Común' : p >= 5 ? 'Rara' : p >= 1 ? 'Épica' : 'Legendaria');
const COL_RAR = { Común: '#C9CDD4', Rara: '#4FA3FF', Épica: '#B46CFF', Legendaria: '#FFD84D' };
const primeraUrl = (bg) => { const m = /url\("([^"]+)"\)/.exec(bg || ''); return m ? m[1] : ''; };

/** La fila de alguien: la de la tabla o la de su perfil (quien no entra en las 200 la trae en /api/perfiles) */
const filaDe = (liga, P, k) => liga.T[k] || (P && P.p && P.p[k] && P.p[k].f ? Object.assign({ k }, P.p[k].f) : null);

/** 🧩 LO QUE MUESTRAN LAS DOS IMÁGENES, como datos sueltos (textos, números y direcciones): el dibujo sale sólo de acá, y el
 *  sello es la huella de esto */
export function modelos(liga, B, k) {
  const f = filaDe(liga, B.P, k);
  if (!f) return null;
  const p = (B.P.p && B.P.p[k]) || null;
  const E = B.P.e || {};
  const D = datosV10(liga, k, f, p, E);
  const n = limpio(f.n || k);
  const cara = liga.avUrl(k, 512) || (liga.avNombre ? liga.avNombre(f.n, 512) : '') || '';
  const sil = cara ? '' : siluetaDe(n);
  // 🏠 el servidor que eligió (el de su perfil); si no eligió, donde compite
  const svE = B.eleg[k] && liga.svs[B.eleg[k]] ? B.eleg[k] : '';
  const sv = svE || f.sv || '';
  const svc = (liga.svs[sv] || {}).color || '';
  // la escena de ese servidor, en puntos sobre el color de su rango. Si eligió un fondo para su perfil —su imagen, su bandera—,
  // ése y tal cual: es suyo
  const suyo = primeraUrl(fondoEn(B.fondos[k], 'perfil', { cc: f.cc, sv }));
  const esc = escenaDe(sv);
  const rgc = f.rg ? liga.colorRg(f.rg) : '';
  const e = eloDe(liga, k);
  const pa = (B.pases.n || {})[k];
  const tot = D.g + D.perd;
  const rk = (p && p.rk) || {};
  // 🃏 su tarjeta de Temporada, con su versión y sin la marca de un redibujo a pedido (que sólo sabe quien lo pidió)
  const ci0 = (liga.d.cartas || []).indexOf('temporada');
  const ver = typeof f.cv === 'string' && ci0 >= 0 ? f.cv.split('.')[ci0] || '' : '';
  const carta = (f.c || []).includes('temporada') ? liga.d.r2 + '/' + k + '/temporada.webp' + (ver ? '?v=' + ver : '') : '';
  let noche = null;
  if (D.mejor) {
    const x = D.porEv[D.mejor.n] || { gano: [] };
    noche = { res: pu(D.mejor.pu)[0], sv: siglaDe(D.mejor.sv), nom: limpio(nomEv(D.mejor)), pts: D.mejor.pts, gente: D.mejor.gente,
      vs: x.gano.slice(-3).map((r) => { const q = liga.quien(r); return q ? liga.avUrl(q.k, 128) || '' : ''; }).filter(Boolean) };
  }
  const perfil = {
    k, n, color: pa && pa[2] ? pa[2] : '', fondo: suyo && suyo !== esc ? suyo : '', esc, cartel: colorCartel(rgc || svc),
    tag: f.solo ? 'En la Liga' : f.pos ? 'N.º ' + f.pos : 'Fuera de concurso', rg: f.rg || '', rgc, sv: siglaDe(sv), svc,
    // los de la tabla, que son los de la tarjeta que va al lado: contados del perfil, en 20 de 200 daban uno más o uno menos
    oro: f.oro || 0, pod: f.pod || (f.oro || 0) + (f.seg || 0) + (f.ter || 0), ev: f.ev || 0, pts: num(f.pts || 0), du: tot ? [D.g, tot] : null, elo: e ? { v: num(e.elo), piedra: e.piedra + ' ' + e.sub } : null,
    noche, carta,
    // sin la tarjeta, lo que ella diría: su cara, sus puntos y sus eventos
    sin: carta ? null : { cara, sil, cc: f.cc || '' },
  };

  // 🏆 LA VITRINA: los títulos y las finales por IMPORTANCIA (cuánta gente compitió), los títulos primero
  const placa = (x, plata) => {
    const y = E[x[0]] || E[String(x[0])] || [];
    const s = y[1] || '';
    const t = y[2] ? Date.parse(y[2]) : 0;
    const nom = limpio(nomEv({ nom: limpio(y[0] || 'Evento ' + x[0]), sv: siglaDe(s), t }));
    return { nom, sv: siglaDe(s), fecha: t ? fecha(t) : '', gente: Number(y[3]) || 0, t, plata, esc: escenaDe(s), col: (liga.svs[s] || {}).color || '#2a1050' };
  };
  const ev = (p && p.ev) || [];
  const imp = (a, b) => b.gente - a.gente || b.t - a.t;
  const tit = ev.filter((x) => x[1] === 'Campeón').map((x) => placa(x, false)).sort(imp);
  const fin = ev.filter((x) => x[1] === 'Subcampeón').map((x) => placa(x, true)).sort(imp);
  const todas = tit.concat(fin);
  // la letra y el puesto del Competitivo: el `#` de su vitrina (`rk.co` de /api/perfiles, `_perfiles()` de bot/subir_web.py:
  // sin los de fuera de concurso y con el desempate del Score sin redondear). Mientras el payload no lo traiga, el de la
  // tabla del lobby por Score (lo que muestra el Ranking Competitivo de la página); fuera de concurso, sin número («—»)
  const comp = Object.values(liga.T || {}).filter((x) => x && x.rg && !x.fc).sort((a, b) => (Number(b.sc) || 0) - (Number(a.sc) || 0));
  const ci = f.fc ? -1 : rk.co ? Number(rk.co[0]) - 1 : comp.findIndex((x) => x.k === k);
  // 🏅 la colección, por rareza sobre el catálogo (como la Colección del Inventario): cuánta gente la tiene, de los perfiles
  const cat = (liga.d && liga.d.insignias) || [];
  const todos = Object.values(B.P.p || {});
  const de = {};
  for (const x of todos) for (const i of x.ins || []) de[i[0]] = (de[i[0]] || 0) + 1;
  const pct = (id) => (todos.length ? (100 * (de[id] || 0)) / todos.length : null);
  const mias = new Set(((p && p.ins) || []).map((x) => x[0]));
  const suyas = cat.filter((x) => mias.has(x[0])).sort((a, b) => pct(a[0]) - pct(b[0]));
  const una = (x, prox) => [x[1], x[2], RAREZA(pct(x[0])), prox ? 1 : 0];
  // con pocas, lo próximo: las que tiene más gente y todavía le faltan (las más fáciles), apagadas
  const prox = cat.filter((x) => !mias.has(x[0])).sort((a, b) => pct(b[0]) - pct(a[0]));
  const caben = todas.length > 1 ? 4 : 6;
  const ins = suyas.slice(0, caben).map((x) => una(x, false)).concat(prox.slice(0, Math.max(0, caben - suyas.length)).map((x) => una(x, true)));
  const vitrina = {
    k, n, cara, sil, esc: esc || (todas[0] || {}).esc || '', rg: f.rg || '', rgc, pc: ci >= 0 ? ci + 1 : 0,
    // las cuentas del estante: las del medallero, como en la página
    oro: D.oro, seg: D.seg, ter: D.ter, placas: todas.slice(0, 7), resto: Math.max(0, todas.length - 7),
    // la colección, contada sobre el catálogo (17 de 77): no se mueve con lo que hacen los demás
    ins, nIns: mias.size, nCat: cat.length,
  };
  return { perfil, vitrina };
}

/** 🔏 Los dos sellos de alguien: la huella de lo que muestra cada imagen.
 *  ⚠️ EL SELLO LLEVA SÓLO LO QUE LA IMAGEN MUESTRA, Y COMO LO MUESTRA (revisión del 20/11/2026): por eso la imagen no
 *  muestra cifras que se mueven solas para todos —el «de 199» de Duelos, el «0,30 %» de cada insignia—: con ellas el sello
 *  de casi todos cambiaba después de cada noche (228 de 297 con la noche del 19/11) y el ciclo redibujaba a gente que no
 *  compitió. El puesto de la Temporada sí va: es lo que cada uno quiere ver al día */
export function sellosDe(liga, B, k) {
  const m = modelos(liga, B, k);
  if (!m) return null;
  return [huellaImg(JSON.stringify([DISENO_IMG, 'p', m.perfil])), huellaImg(JSON.stringify([DISENO_IMG, 'v', m.vitrina]))];
}

// ── 🖼️ esperar a que esté todo: las imágenes bajadas, la trama dibujada y las letras puestas ──
/** Baja una imagen y dice cuánto mide de ancho (0 si no pudo) */
function cargar(u) {
  return new Promise((ok) => {
    if (!u) { ok(0); return; }
    const im = new Image();
    const t = setTimeout(() => ok(0), 15000);
    im.onload = () => { clearTimeout(t); ok(im.naturalWidth || 0); };
    im.onerror = () => { clearTimeout(t); ok(0); };
    im.src = u;
  });
}
const LETRAS = ['900 40px Archivo', '800 26px Archivo'];
/** `null` mientras baja; después, el ancho de cada imagen */
function useListo(urls, clave) {
  const [listo, setListo] = useState({});
  useEffect(() => {
    let vivo = true;
    const fuentes = document.fonts && document.fonts.load ? Promise.all(LETRAS.map((x) => document.fonts.load(x).catch(() => null))) : Promise.resolve();
    Promise.all([fuentes, Promise.all(urls.map(cargar))])
      .then(([, a]) => { if (vivo) setListo({ clave, w: Object.fromEntries(urls.map((u, i) => [u, a[i]])) }); });
    return () => { vivo = false; };
  }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  return listo.clave === clave ? listo.w : null;
}
/** 🔠 Lo que tiene `data-max`, del tamaño que entre en su caja: achica de a 2 px hasta `data-piso`; de ahí estrecha la letra
 *  —Archivo va de ancha (125 %) a angosta (62 %)—, para que un nombre largo quede alto y no chiquito; y si ni así, sigue
 *  achicando hasta `data-min`. `data-alto`: además tiene que entrar en esa altura (los nombres de varios renglones) */
function encajar(raiz) {
  if (!raiz) return;
  raiz.querySelectorAll('[data-max]').forEach((el) => {
    const d = el.dataset, max = Number(d.max), min = Number(d.min || 26), piso = Number(d.piso || max), alto = Number(d.alto || 0), a0 = Number(d.ancha || 125);
    const cabe = () => el.scrollWidth <= el.clientWidth + 1 && (!alto || el.scrollHeight <= alto + 1);
    let px = max, a = a0;
    // (angosta, sin apretar las letras: con el ajuste de la ancha, «DESGRACIAS EN TOKYO» se leía de corrido)
    const pon = () => { el.style.fontSize = px + 'px'; el.style.fontStretch = a + '%'; el.style.letterSpacing = a < 90 ? '0' : ''; };
    el.style.overflowWrap = 'normal';
    pon();
    while (!cabe() && px > piso) { px -= 2; pon(); }
    while (!cabe() && a > 62) { a = Math.max(62, a - 3); pon(); }
    while (!cabe() && px > min) { px -= 2; pon(); }
    if (!cabe()) el.style.overflowWrap = 'anywhere';      // una palabra más larga que la caja: recién ahí se parte
  });
}
/** ¿tinta o blanco encima de este color? */
const sobre = (hex) => {
  const n = parseInt(String(hex || '').replace('#', ''), 16) || 0;
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140 ? '#0B0A0D' : '#fff';
};

/** 🏷️ El papelito: un rótulo con contorno y sombra, apenas torcido */
const Papel = ({ children, bg = '#ffffff', tx, g = 0, className = '', ...x }) => (
  <span className={'oi-papel ' + className} style={{ background: bg, color: tx || sobre(bg), rotate: g + 'deg' }}><span {...x}>{children}</span></span>
);
const Pie = ({ temp }) => (
  <div className="oi-pie"><img src="/ul-blanco.png" alt="Under Legends" /><span>Liga Global · {temp} · <b>underlegends.pages.dev</b></span></div>
);

// ════════ /perfil ════════
/** Quien no tiene su tarjeta de Temporada: un afiche con su foto, del tamaño que la foto da, o su silueta */
function AfichePersona({ m, w }) {
  const s = m.sin;
  const px = s.cara ? Math.min(414, w || 414) : 0;
  return (
    <div className="oi-afiche">
      <div className="oi-af-foto" style={{ background: m.cartel }}>
        {s.cara ? <img src={s.cara} alt="" style={{ width: px, height: px }} /> : <img className="sil" src={s.sil} alt="" />}
        {s.cc ? <img className="oi-bandera" src={'/banderas/g/' + s.cc + '.webp'} alt="" /> : null}
      </div>
      <div className="oi-af-num">
        {m.ev ? <><b data-max="76" data-min="40" data-piso="60">{m.pts}</b><span>PUNTOS</span></>
          : <><b data-max="64" data-min="40" data-piso="50">SU DEBUT</b><span>ESTÁ POR VENIR</span></>}
      </div>
    </div>
  );
}
function DibujoPerfil({ m, temp, med, trama }) {
  // los cuatro números: lo que todavía no tiene no va en cero, deja el lugar a lo siguiente
  const nums = [m.oro ? [m.oro, m.oro === 1 ? 'TÍTULO' : 'TÍTULOS'] : null, m.pod ? [m.pod, m.pod === 1 ? 'PODIO' : 'PODIOS'] : null, m.du ? [m.du[0] + '/' + m.du[1], 'DUELOS'] : null,
    m.elo ? [m.elo.v, 'ELO ' + m.elo.piedra] : null, m.ev ? [m.ev, m.ev === 1 ? 'EVENTO' : 'EVENTOS'] : null, m.ev && m.carta ? [m.pts, 'PUNTOS'] : null].filter(Boolean).slice(0, 4);
  // sin una mejor noche que contar, el dragón ocupa ese lugar
  const cuerpo = m.noche ? [[1330, 700, 46], [1262, 520, 52], [1130, 380, 56], [960, 330, 58], [790, 322, 58], [650, 344, 58]]
    : [[1330, 760, 60], [1262, 600, 70], [1130, 500, 76], [960, 470, 80], [800, 470, 82], [636, 496, 82]];
  return (
    <>
      {m.fondo ? <><div className="oi-capa oi-suyo" style={{ backgroundImage: 'url("' + m.fondo + '")' }} /><div className="oi-capa oi-puntos" /></>
        : <Trama src={m.esc} alto={ALTO_PERFIL} foco={0.4} alTerminar={trama} />}
      <div className="oi-capa oi-baja" />
      <Dragon puntos={cuerpo} alto={ALTO_PERFIL} />
      <div className="oi-gigante" data-max="196" data-min="70" data-piso="150" style={{ color: m.color || undefined }}>{m.n}</div>
      <div className="oi-tarjeta">
        {m.carta ? <img src={m.carta} alt="" /> : <AfichePersona m={m} w={med[(m.sin || {}).cara]} />}
      </div>
      <div className="oi-etiq">
        <Papel g={-1.5} className="gr" data-max="52" data-min="26" data-piso="40">{m.tag}</Papel>
        <div>
          {m.rg ? <Papel g={2} bg={m.rgc}>{m.rg}</Papel> : null}
          {m.sv ? <Papel g={-1} bg={m.svc || '#29B298'}>{m.sv}</Papel> : null}
        </div>
      </div>
      <div className={'oi-nums' + (m.noche ? '' : ' abajo') + (nums.length < 3 ? ' una' : '')}>
        {nums.map(([v, t]) => <div key={t}><b data-max="92" data-min="44" data-piso="72">{v}</b><span>{t}</span></div>)}
      </div>
      {m.noche ? (
        <div className="oi-boleto">
          <div className="oi-talon"><b data-max="44" data-min="24" data-ancha="112">{m.noche.res}</b>{m.noche.gente ? <span>{m.noche.gente} RAPEROS</span> : null}<span>+{num(m.noche.pts)} PTS</span></div>
          <div className={'oi-bol' + (m.noche.vs.length ? '' : ' solo')}>
            <span>SU MEJOR NOCHE{m.noche.sv ? ' · ' + m.noche.sv : ''}</span>
            <b data-max="50" data-min="26" data-ancha="112" data-piso="40" data-alto="62">{m.noche.nom}</b>
            {m.noche.vs.length ? <div className="oi-vs">VENCIÓ A{m.noche.vs.map((u, i) => <img key={i} src={u} alt="" />)}</div> : null}
          </div>
        </div>
      ) : null}
      <Pie temp={temp} />
    </>
  );
}

// ════════ /vitrina ════════
// cada afiche corre la escena de su servidor: cinco eventos del mismo servidor no son cinco fotos iguales
const CORRE = [50, 12, 88, 35, 70, 0, 100];
function Afiche({ x, i, grande, falta }) {
  if (!x) return <div className="oi-pl hueco"><CopaD sola className="oi-copa" />{falta ? <b>{falta}</b> : null}</div>;
  return (
    <div className={'oi-pl' + (x.plata ? ' plata' : '') + (grande ? ' grande' : '')} style={{ backgroundColor: x.col, rotate: [-0.8, 0.7, -0.5, 0.9, -0.7, 0.6, -0.9][i % 7] + 'deg' }}>
      <div className="oi-pl-foto" style={x.esc ? { backgroundImage: 'url("' + x.esc + '")', backgroundPosition: CORRE[i % 7] + '% 40%' } : undefined} />
      <span className="oi-pl-top">{x.plata ? 'FINAL' : 'CAMPEÓN'}{x.sv ? <i>{x.sv}</i> : null}</span>
      <CopaD plata={x.plata} className="oi-copa" />
      <b data-max={grande ? 58 : 38} data-min="26" data-piso={grande ? 46 : 32} data-ancha="100" data-alto={grande ? 176 : 80}>{x.nom}</b>
      <span className="oi-pl-pie">{x.gente && !grande ? x.gente + ' raperos' : [x.fecha, x.gente ? x.gente + ' raperos' : ''].filter(Boolean).join(' · ')}</span>
    </div>
  );
}
const altoVitrina = (m) => (m.placas.length > 1 ? 960 : m.placas.length ? 816 : 744);
const Insignia = ([ic, nm, r, prox], i) => (
  <div key={i} className={'oi-ins' + (prox ? ' oi-prox' : '')} style={{ '--rc': COL_RAR[r] || COL_RAR['Común'] }}>
    <i>{ic}</i><b data-max="28" data-min="26" data-ancha="88" data-alto="58">{nm}</b>
  </div>
);
function DibujoVitrina({ m, temp, trama }) {
  const alto = altoVitrina(m), resto = m.placas.slice(1), n = resto.length;
  // 1 a 3 más: de cuerpo entero, a la par. 4 a 6: dos pisos. Lo que falta para llenar la fila, el lugar del próximo
  const cols = n > 4 ? 3 : n === 4 ? 2 : 3, lugares = n > 3 ? (n === 4 ? 4 : 6) : 3;
  const huecos = n ? Math.max(0, lugares - n) : 0;
  const cuentas = [[m.oro, m.oro === 1 ? 'TÍTULO' : 'TÍTULOS', '#FFD84D'], [m.seg, m.seg === 1 ? 'SEGUNDO' : 'SEGUNDOS', '#D9DCE2'], [m.ter, m.ter === 1 ? 'TERCERO' : 'TERCEROS', '#E2A469'],
    [m.resto ? '+' + m.resto : 0, 'MÁS', '#ffffff']].filter((x) => x[0]);
  // con lugar (ningún trofeo, o uno), las insignias van al costado del afiche, con las que le siguen
  const insg = <div className="oi-insg"><h5>{m.nIns ? m.nIns + ' DE ' + m.nCat + ' INSIGNIAS' : 'SUS PRIMERAS INSIGNIAS'}</h5>{m.ins.map(Insignia)}{m.ins.some((x) => x[3]) ? <h6>LAS GRISES SON LAS PRÓXIMAS</h6> : null}</div>;
  const colec = <div className="oi-colec"><b>{m.nIns}</b><span>DE {m.nCat} INSIGNIAS</span></div>;
  return (
    <>
      <Trama src={m.esc} alto={alto} foco={0.3} gama={0.28} alTerminar={trama} />
      <div className="oi-capa oi-baja" />
      <Dragon puntos={[[-90, 330, 38], [-34, 226, 46], [50, 146, 52], [164, 118, 54], [262, 136, 54]]} mira={1} e={0.72} alto={alto} />
      <div className="oi-vt">
        <div className="oi-vtit">LA VITRINA</div>
        <div className="oi-vde">
          {m.cara ? <img src={m.cara} alt="" /> : <img className="sil" src={m.sil} alt="" />}
          <Papel g={-1} data-max="50" data-min="28" data-piso="42" className="nom">DE {m.n}</Papel>
          {m.rg ? <Papel g={2} bg={m.rgc}>{m.rg}</Papel> : null}
        </div>
      </div>
      {m.placas.length ? (
        <>
          <div className="oi-muro">
            <Afiche x={m.placas[0]} i={0} grande />
            {n ? (
              <div className={'oi-resto' + (n > 3 ? ' dos' : '')} style={{ gridTemplateColumns: 'repeat(' + cols + ',minmax(0,1fr))' }}>
                {resto.map((x, i) => <Afiche key={i} x={x} i={i + 1} />)}
                {Array.from({ length: huecos }, (_, i) => <Afiche key={'h' + i} falta={i ? '' : 'EL PRÓXIMO VA AQUÍ'} />)}
              </div>
            ) : insg}
          </div>
          <div className="oi-tabla" />
          <div className="oi-cuentas">{cuentas.map(([v, t, c], i) => <Papel key={t} bg={c} g={[-1, 0.8, -0.6, 1][i]}><b>{v}</b>{t}</Papel>)}</div>
          {n ? <div className="oi-insf">{colec}{m.ins.map(Insignia)}</div> : null}
        </>
      ) : (
        <>
          <div className="oi-muro cero"><Afiche falta="SU PRIMER TÍTULO VA AQUÍ" />{insg}</div>
          <div className="oi-tabla" />
        </>
      )}
      <Pie temp={temp} />
    </>
  );
}

/** 🖼️ `#/og/perfil-img/<clave>` y `#/og/vitrina-img/<clave>`: la imagen, con `data-listo` cuando están las imágenes y las
 *  letras, `data-sello` (lo que el ciclo compara) y `data-alto` (cuánto se fotografía) */
export function OgImagen({ liga, tipo, k }) {
  const B = useTodo();
  const raiz = useRef(null);
  const vit = tipo === 'vitrina-img';
  const m = useMemo(() => (B && B.ok ? modelos(liga, B, k) : null), [B, k, liga]);
  const sellos = useMemo(() => (B && B.ok ? sellosDe(liga, B, k) : null), [B, k, liga]);
  const v = m ? (vit ? m.vitrina : m.perfil) : null;
  const urls = !v ? [] : ['/ul-blanco.png'].concat(vit
    ? [v.cara, v.sil, ...v.placas.map((x) => x.esc)]
    : [v.carta, v.fondo, ...(v.noche ? v.noche.vs : []), ...(v.sin ? [v.sin.cara, v.sin.sil, v.sin.cc ? '/banderas/g/' + v.sin.cc + '.webp' : ''] : [])]).filter(Boolean);
  const clave = v ? tipo + '|' + k + '|' + JSON.stringify(v) : '';
  const med = useListo(urls, clave);
  const [conTrama, setTrama] = useState('');
  const [medido, setMedido] = useState('');
  const trama = !!v && (conTrama === clave || (!vit && !!v.fondo));
  useLayoutEffect(() => {
    if (!med || !trama) return undefined;
    encajar(raiz.current);
    const t = setTimeout(() => setMedido(clave), 150);
    return () => clearTimeout(t);
  }, [med, trama, clave]);
  const temp = String(liga.temp || 'T1').toUpperCase();
  // (`data-k` y `data-t` en todas: el fotógrafo cambia de persona sin recargar y espera la de ESTA clave, no la anterior)
  if (B && !B.ok) return <div className="og oi" data-listo="1" data-falta="1" data-incompleto="1" data-d={DISENO_IMG} data-k={k} data-t={tipo} />;
  if (B && B.ok && !filaDe(liga, B.P, k)) return <div className="og oi" data-listo="1" data-falta="1" data-d={DISENO_IMG} data-k={k} data-t={tipo} />;
  // su tarjeta no bajó: esta vuelta no hay foto (saldría sin ella, con el sello de la que sí la lleva)
  if (v && med && v.carta && !med[v.carta]) return <div className="og oi" data-listo="1" data-falta="1" data-incompleto="1" data-d={DISENO_IMG} data-k={k} data-t={tipo} />;
  if (!v || !med) return <div className="og oi" data-d={DISENO_IMG} data-k={k} data-t={tipo} />;
  const alto = vit ? altoVitrina(v) : ALTO_PERFIL;
  const sello = sellos ? sellos[vit ? 1 : 0] : '';
  return (
    <div ref={raiz} key={clave} className={'og oi ' + (vit ? 'oi-vit' : 'oi-perfil')} style={{ height: alto, backgroundColor: vit ? undefined : v.cartel }} data-d={DISENO_IMG} data-k={k}
      data-t={tipo} data-sello={sello} data-alto={alto} data-listo={medido === clave ? '1' : ''}>
      {vit ? <DibujoVitrina m={v} temp={temp} trama={() => setTrama(clave)} /> : <DibujoPerfil m={v} temp={temp} med={med} trama={() => setTrama(clave)} />}
    </div>
  );
}

/** 🔏 `#/og/img-sellos/<t>`: los dos sellos de cada uno con carta, en `data-sellos` (`{clave: [perfil, vitrina]}`), para que el
 *  ciclo sepa a quién redibujar sin sacarle la foto a nadie. Con un pedido caído, `data-falta`: mejor ningún sello que uno
 *  calculado sin un dato */
export function OgSellos({ liga }) {
  const B = useTodo();
  const sellos = useMemo(() => {
    if (!B || !B.ok) return null;
    const out = {};
    const ks = new Set(Object.keys(liga.T || {}).concat(Object.keys(B.P.p || {})));
    for (const k of ks) {
      const f = filaDe(liga, B.P, k);
      if (!f || !(f.c || []).length) continue;
      try { const s = sellosDe(liga, B, k); if (s) out[k] = s; } catch (e) { /* esa persona no: las demás sí */ }
    }
    return out;
  }, [B, liga]);
  if (B && !B.ok) return <div className="og oi" data-listo="1" data-falta="1" data-d={DISENO_IMG} />;
  if (!sellos) return <div className="og oi" data-d={DISENO_IMG} />;
  return <div className="og oi" data-listo="1" data-d={DISENO_IMG} data-n={Object.keys(sellos).length} data-sellos={JSON.stringify(sellos)} />;
}
