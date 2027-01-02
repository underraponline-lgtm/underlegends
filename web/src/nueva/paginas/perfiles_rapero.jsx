// El perfil de un rapero (`#/r/<clave>`), con el dibujo de la página nueva. Los datos son los de hoy: su fila de la tabla,
// `/api/perfiles` (`usePerfiles()`), `datosV10()` y `eloDe()` de perfil_datos.js, lo que cada uno puso en su perfil
// (`usePerfilExtra()`), su fondo, su Pase, su nivel, su rol y su crew. Sin dato no hay pieza.
//
// ⚠️ No importa `perfil.jsx` ni `perfil_v10.jsx`: al importarse inyectan el CSS de hoy, que usa clases `pf-…` y chocaría
// con el de esta página. Lo que no exportan y hacía falta está copiado aquí, anotado con «(de perfil.jsx)».
// ⚠️ Las clases son las de la maqueta con `pf-` delante (`zhe` → `pf-zhe`); un id de la maqueta es una clase (`#zli` → `pf-zli`).
// (Momentos, Retar, reportar, felicitar y comentar ya están.)
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { quieto } from '../../anima.js';
import { usarCss } from '../../css.js';
import Sube from './sube.jsx';
import css from './perfiles.css?inline';
import { Bandera, Boton, Cara, Escudo, Foto, Hoja, Vacio, escena } from '../piezas.jsx';
import { hora, limpio, num, siglaDe, utc } from '../../liga.js';
import { diaCorto } from './eventos_util.jsx';
import { accion, enlace, https, nombrePais, usePerfiles } from '../../piezas.jsx';
import { datosV10, eloDe, pu, sinB } from '../../perfil_datos.js';
import { usePerfilExtra } from '../../perfil_extra.js';
import { escenaCel, fondoEn, fondoPropio, posDe, useFondos } from '../../fondos.js';
import { svDicho, useElegidos } from '../../elegidos.js';
import { pasePost, refrescarPases, usePaseDe, usePases } from '../../pase.js';
import { useNiveles } from '../../racha.js';
import { textoRol, useRoles } from '../../roles.js';
import { accionCrew, crewDe, errorCrew, useCrews } from '../../crews.js';
import { RED_NOMBRE, RED_SVG } from '../../redes_ico.jsx';
import { vigilar } from '../../ancha.js';
import { Arte, emblemasDe } from '../../emblemas.jsx';
import { bajarGlobal, globalListo } from '../../global_datos.js';
import { CaraN, Copa, CopasDefs, NOMBRE, ORDEN, Tj, cl, coma, corto, delCierre, fechaL, grande, nomEvento, plural, rangoDe, tuSu, useCabe } from './perfiles_util.jsx';
import { EscudoCrew } from './comunidad_util.jsx';
import { horasReto } from './comunidad_rival.jsx';
import { ERR_LIBRE, libreAccion, useLibres } from '../../libres.js';
import Abajo, { Lleva, useLleva } from './perfiles_abajo.jsx';
import Momentos from './perfiles_momentos.jsx';
import { VentanaReporte } from '../reportar.jsx';
import { VentanaEmblemas } from '../ventanas_cuenta.jsx';
import { AltoFijo, Medida } from '../alto.jsx';
import { Ventana } from '../ventana.jsx';
import { PorPartes } from '../partes.jsx';
import Poco, { Silueta, partes, unaNoche } from './perfiles_poco.jsx';
import { TiraEvento } from '../proximo.jsx';

const Vitrina = lazy(() => import('./perfiles_vitrina.jsx')), Editar = lazy(() => import('./perfiles_editar.jsx'));
const NUM = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const abiertas = (n) => ['Ninguna abierta', 'Una abierta', 'Dos abiertas', 'Tres abiertas', 'Las cuatro abiertas'][n] || n + ' abiertas';
/** La que sigue y qué le falta, con los números de `comun/requisitos.py` (`req` de /api/perfiles). '' si no se sabe o si ya están todas */
function loQueSigue(cs, req, cc) {
  if (!cs.includes('temporada')) return 'La de Temporada sale con el nivel 1 del Pase.';
  for (const c of ['competitivo', 'pais']) {
    const r = !cs.includes(c) && req && req[c], x = r && r.find((y) => (Number(y[0]) || 0) < (Number(y[1]) || 0));
    if (!x) continue;
    const n = x[1] - (Number(x[0]) || 0), q = (NUM[n] || n) + ' ', s = n === 1 ? '' : 's';
    if (c === 'competitivo') return 'La Competitiva se abre con ' + q + 'evento' + s + ' más.';
    if (/BANDERA/.test(x[2])) return 'La de País se abre cuando tenga país.';
    return 'La de País se abre con ' + q + 'cruce' + s + ' más contra gente de ' + (/INTERNACIONAL/.test(x[2]) ? 'otros países' : nombrePais(cc)) + '.';
  }
  return '';
}
// las banderas de fondo que la maqueta trae dibujadas (R2, `web/bx-<cc>.webp`); las demás, la bandera de siempre
const BX = ['ar', 'cl', 'co', 'cr', 'mx', 'pa', 'uy', 've'];
const urlDe = (fondoCss) => { const m = /url\("?([^")]+)"?\)/.exec(String(fondoCss || '')); return m ? m[1] : ''; };
const abreviar = (n) => (n >= 10000 ? (Math.floor(n / 100) / 10).toLocaleString('es', { maximumFractionDigits: 1 }) + ' mil' : num(n));
const wrDe = (f) => { const v = parseFloat(String((f && f.wr) || '').replace(',', '.')); return isNaN(v) ? 0 : v; };
const scDe = (liga, f) => (rangoDe(liga, f) ? Number(f.sc) || 0 : 0);

// (de perfil.jsx) quien no está en la tabla ni en los perfiles, si es tu propia cuenta
function filaDeCuenta(dc, k) {
  if (!dc || dc.clave !== k) return null;
  return { k, n: dc.rapero || dc.n, cc: dc.cc, sv: dc.sv, pos: null, ovr: null, pts: 0, ev: dc.ev || 0, wr: '', c: dc.cs || [], fuera: true };
}
// (de perfil.jsx) cuántos lo siguen y a cuántos sigue: `pedirSeguidores()` y `siguiendoDe()` de la cañería
function useSeguidores(k) {
  const [n, setN] = useState(null);
  useEffect(() => {
    let vivo = true;
    setN(null);
    if (typeof window.pedirSeguidores === 'function') {
      Promise.resolve(window.pedirSeguidores()).then((s) => { if (vivo) setN((s || {})[k] || 0); }).catch(() => {});
    }
    return () => { vivo = false; };
  }, [k]);
  return n;
}
/** Su puesto en el Ranking global (`/global.json`, el mismo pedido del Ranking): `[puesto, cuántos]` o null */
function useGlobalPos(liga, k) {
  const [D, setD] = useState(globalListo);
  useEffect(() => {
    if (D) return undefined;
    let vivo = true;
    bajarGlobal().then((d) => { if (vivo) setD(d); }, () => {});
    return () => { vivo = false; };
  }, [D]);
  return useMemo(() => {
    const G = (D && D.g) || [];
    const i = G.findIndex((g) => { if (!g || !(g.p > 0) || !(g.lg || g.esc === 'liga')) return false; const q = liga.quien(g.n, g.lg); return !!q && q.k === k; });
    return i < 0 ? null : [i + 1, G.filter((g) => g && g.p > 0).length];
  }, [D, liga, k]);
}
/** Su puesto por ELO entre todos los de la tabla de divisiones, o 0 */
function puestoElo(liga, e) {
  const V = liga.d && liga.d.div;
  if (!e || !V || !Array.isArray(V.d)) return 0;
  let n = 1;
  V.d.forEach((d) => (d || []).forEach((g) => (g || []).forEach((r) => { if (r && r[1] > e.elo) n += 1; })));
  return n;
}
const ORD = ['', 'primero', 'segundo', 'tercero'];
/** La clave de la dirección, como la de la tabla: mayúsculas de un link viejo y el nombre de antes de quien lo cambió */
function claveDe(liga, k0, P) {
  let k = k0 || '';
  if (liga.T[k] || (P && P.p && P.p[k])) return k;
  const kk = Object.keys(liga.T).find((x) => x.toLowerCase() === String(k).toLowerCase());
  if (kk) return kk;
  const a = (liga.d.alias || {})[String(k).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')];
  return a && (liga.T[a] || liga.X[a]) ? a : k;
}

/** Los textos de un botón que cambia, uno encima del otro: guarda el ancho del más largo (en la maqueta, `dos()`) */
const Dos = ({ xs, i }) => <span className="pf-dos">{xs.map((x, j) => <i key={x} aria-hidden={j !== i || undefined}>{x}</i>)}</span>;

/* ───────── compartir ───────── */
function Compartir({ ruta, texto, llano, boton }) {
  const [dijo, setDijo] = useState('');
  const dar = async () => {
    const url = enlace('#/' + ruta);
    const tactil = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (navigator.share && tactil) {
      try { await navigator.share({ title: 'Under Legends', text: texto, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); setDijo('Enlace copiado'); } catch (e) { setDijo(url); }
    setTimeout(() => setDijo(''), 2600);
  };
  if (boton) return <Boton chico className="pf-bt pf-n" hecho={!!dijo} onClick={dar}>{dijo || 'Pasarle su página'}</Boton>;
  if (llano) return <button type="button" className="pf-lk" onClick={dar}><span role="status">{dijo || 'Compartir'}</span></button>;
  return (
    <button type="button" className="pf-lk pf-zcop" onClick={dar}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8" /></svg>
      <span role="status">{dijo || 'Compartir'}</span>
    </button>
  );
}

/* ───────── reportar el perfil ───────── */
function Reportar({ k, nombre }) {
  const [abre, setAbre] = useState(false);
  return (
    <>
      <button type="button" className="pf-lk" onClick={() => setAbre(true)}>Reportar</button>
      <VentanaReporte tipo="perfil" abierta={abre} alCerrar={() => setAbre(false)} de={{ k, nombre, cara: <Cara k={k} n={nombre} t={64} /> }} />
    </>
  );
}

/* ───────── invitar a mi crew (de crewpanel.jsx, `InvitarACrew`): sólo si mandas en una y él no está en ella ───────── */
function InvitarCrew({ k }) {
  const { mia } = useCrews();
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const suya = crewDe(k);
  if (!mia || !mia.crew || !['lider', 'colider', 'veterano'].includes(mia.rol) || k === mia.de || (suya && suya.c.id === mia.crew.id)) return null;
  const ya = (mia.invitados || []).some((x) => x.k === k);
  const invitar = () => {
    setVa(true);
    accionCrew({ accion: 'invitar', a: k }).then((j) => {
      setVa(false);
      setMsg(j && j.ok ? 'Invitación enviada.' : j ? String(errorCrew(j) || 'No se pudo.').replace(/ (con|de) Discord/g, '') : '');
    }).catch(() => { setVa(false); setMsg('Sin conexión: prueba de nuevo.'); });
  };
  return <button type="button" className="pf-lk" disabled={va || ya} onClick={invitar}><span role="status">{msg || (ya ? 'Invitado a ' + limpio(mia.crew.nombre) : 'Invitar a mi crew')}</span></button>;
}

/* ───────── el abanico de tarjetas ───────── */
function Abanico({ liga, k, f, p, cs: cs0, ex, esYo, mio, ir }) {
  const [i, setI] = useState(0);
  const [verla, setVerla] = useState('');
  const [msg, setMsg] = useState('');
  // 🏁 las que ganó en el cierre van adelante, salvo que haya elegido que salga primero una de las de siempre
  const CI = delCierre(liga, ex), ci = Object.keys(CI), normal = !!ex && !!ex.ci && ex.ci.p === 'normal', cs = !ci.length ? cs0 : normal ? [...cs0, ...ci] : [...ci, ...cs0];
  const nom = (x) => (CI[x] ? CI[x].n : NOMBRE[x] || '');
  useEffect(() => { setI(0); }, [k, ci[0], normal]);
  const rg = rangoDe(liga, f);
  const rk = (p && p.rk) || {};
  if (!cs.length) {
    return (
      <div className="pf-zca">
        <div className="pf-zva"><span>{tuSu(esYo, 'Tu tarjeta', 'Su tarjeta')}</span><b className="pf-gr">?</b>
          <span>{f.nv ? tuSu(esYo, 'Sale cuando te verifiques', f.nv === 'id' ? 'Sale cuando entre y se verifique' : 'Sale cuando se verifique') : tuSu(esYo, 'Todavía no tienes ninguna', 'Todavía no tiene ninguna')}</span></div>
      </div>
    );
  }
  const n = cs.length;
  const j = Math.min(i, n - 1);
  const c = cs[j];
  const primera = async () => {
    setMsg('Un momento…');
    const a = CI[c] ? { _ok: true } : await pasePost('carta-principal', { carta: c }), b = a && a._ok ? await pasePost('cierre-elige', { carta: CI[c] ? c.slice(3) : 'normal' }) : a;
    setMsg(b && b._ok ? 'Listo: ahora sale primera.' : 'No se pudo. Prueba de nuevo.');
    if (b && b._ok) { refrescarPases(); window.dispatchEvent(new CustomEvent('lg:perfil-extra', { detail: k })); }
  };
  const dice = CI[c] ? CI[c].t : c === 'temporada' ? (!esYo && f.pos ? 'Puesto ' + f.pos + (f.ovr ? ', con ' + f.ovr + ' de tarjeta' : '') : f.oro || f.pod ? plural(Number(f.oro) || 0, 'título', 'títulos') + ' y ' + plural(Number(f.pod) || 0, 'podio', 'podios') : f.pos ? 'Puesto ' + f.pos + (f.ovr ? ', con ' + f.ovr + ' de tarjeta' : '') : '')
    : c === 'competitivo' ? (rg && rk.co && rk.co[0] ? rk.co[0] + '.º de ' + rk.co[1] + ', rango ' + rg : rg ? 'Rango ' + rg + (f.sc ? ', con ' + coma(f.sc) : '') : '')
      : c === 'servidor' ? limpio((liga.svs[f.sv] || {}).nombre || siglaDe(f.sv) || '')
        : (f.cc ? (rk.pa ? (rk.pa[0] === 1 ? 'Número uno de ' : rk.pa[0] + '.º de ') + nombrePais(f.cc) + (f.on ? ', con ' + f.on : '') : nombrePais(f.cc)) : '');
  return (
    <div className="pf-zca">
      <div className={cl('pf-zfa', 'pf-q' + n, 'pf-fij')}>
        {cs.map((x, q) => {
          // adelante, la que sigue a la derecha, la anterior a la izquierda y el resto atrás
          let pos = (q - j + n) % n;
          pos = pos === n - 1 && n > 2 ? 3 : pos > 2 ? 2 : pos;
          return (
            <button key={x} type="button" className={'pf-p' + pos} aria-label={CI[x] ? CI[x].t : 'Tarjeta de ' + NOMBRE[x]} aria-current={q === j ? 'true' : undefined}
              onClick={() => (q === j ? setVerla(x) : setI(q))}><Tj liga={liga} k={k} carta={x} ci={CI[x]} chica={false} lazy={false} /></button>
          );
        })}
      </div>
      {n > 1 ? (
        <div className={cl('pf-zse', ci.length && 'pf-mu')} role="group" aria-label="Elige una tarjeta">
          {cs.map((x, q) => <button key={x} type="button" aria-pressed={q === j} onClick={() => { setI(q); setMsg(''); }}>{nom(x)}</button>)}
        </div>
      ) : null}
      <p className="pf-zde" aria-live="polite">{msg || dice}</p>
      {esYo && ci.length && j > 0 ? <button type="button" className="pf-lk pf-zir" onClick={primera}>Que salga primera</button> : null}
      {mio ? <button type="button" className="pf-lk pf-zir" onClick={() => ir('cuenta/tuyo')}>Cambiar mi tarjeta</button> : null}
      <Hoja lado="abajo" abierta={!!verla} alCerrar={() => setVerla('')} etiqueta={CI[verla] ? CI[verla].t : 'Tarjeta de ' + (NOMBRE[verla] || '')}>
        {verla ? <div className="pf-zvt"><div className="pf-ztj"><figure><Tj liga={liga} k={k} carta={verla} ci={CI[verla]} chica={false} lazy={false} /><figcaption>{CI[verla] ? CI[verla].t : NOMBRE[verla]}</figcaption></figure></div></div> : null}
      </Hoja>
    </div>
  );
}

/* ───────── tú y él: sólo cuando mira otra persona ───────── */
function TuYEl({ liga, k, f, D, dc }) {
  const n = limpio(f.n);
  // sin verificar: no le llegaría el aviso de un reto
  if (f.nv) {
    return dc ? (
      <div className="pf-ztu">
        <h2>Todavía no se puede retar</h2>
        <p className="pf-zt5">{f.nv === 'id' ? 'Compitió, pero no tiene cuenta y no le llegaría el aviso.' : 'Todavía no está verificado y no le llegaría el aviso.'} Hay gente esperando rival ahora mismo.</p>
        <p className="pf-zt5"><b>¿Lo conoces?</b> Pásale su página: cuando entre pasa a ser suya, con su foto, su país y su tarjeta.</p>
        <Compartir boton ruta={'r/' + encodeURIComponent(k)} texto={n + ' en Under Legends'} />
      </div>
    ) : (
      <div className="pf-ztu">
        <h2>¿Eres tú?</h2>
        <p className="pf-zt5">Entra y esta página pasa a ser tuya, con tu foto, tu país y tu tarjeta. Lo que ya hiciste se queda.</p>
        <Boton chico className="pf-bt pf-n" onClick={accion.entrar}>Entrar</Boton>
        <p className="pf-zt5 pf-zt6"><b>Under Legends</b> es donde se rapea improvisando contra gente de {Object.keys(liga.svs || {}).length} servidores.</p>
      </div>
    );
  }
  if (!dc) {
    return (
      <div className="pf-ztu">
        <h2>¿Te animas contra {n}?</h2>
        <p className="pf-zt5"><b>Under Legends</b> es donde se rapea improvisando, uno contra uno o en equipo. Cada noche suma.</p>
        <h3>Con tu cuenta, aquí sale</h3>
        <ul className="pf-zt7"><li>Cómo van tú y {n}, número por número</li><li>Tu tarjeta y tu puesto, desde tu primer evento</li></ul>
        <Boton chico className="pf-bt pf-n" onClick={accion.entrar}>Entrar</Boton>
      </div>
    );
  }
  const yo = (dc.clave && liga.persona(dc.clave)) || liga.yo;
  if (!yo || yo.k === k) return null;
  // lo que se cruzaron: de SUS duelos, los que fueron contra ti
  let el = 0, tu = 0, uno = null;
  (D.du || []).forEach(([ll, r, w]) => { const q = liga.quien(r); if (q && q.k === yo.k) { if (w) el += 1; else tu += 1; uno = [ll, w]; } });
  const eU = uno && D.evs.find((e) => e.n === uno[0]);
  const eY = eloDe(liga, yo.k), eE = eloDe(liga, k);
  const F = [['Temporada', yo.pos, f.pos, '#', 1], ['Tarjeta', yo.ovr, f.ovr], ['Competitivo', scDe(liga, yo), scDe(liga, f)],
    ['ELO', eY && eY.elo, eE && eE.elo], ['Duelos que gana', wrDe(yo), wrDe(f) || (D.g + D.perd ? (100 * D.g) / (D.g + D.perd) : 0), ' %'], ['Títulos', yo.oro, f.oro]];
  const ver = (v, s) => (!v ? <span role="img" aria-label="Todavía no">—</span> : s === '#' ? num(v) + '.º' : coma(v) + (s || ''));
  return (
    <div className="pf-ztu">
      <h2>Tú {/^h?[ií](?![aeou])/i.test(n) ? 'e' : 'y'} {n}</h2>
      <div className="pf-zt3">
        <CaraN liga={liga} k={yo.k} n={yo.n} />
        <p className="pf-zms">{el + tu ? <><b className={tu > el ? 'pf-gg' : undefined}>{tu}</b><span>a</span><b className={el > tu ? 'pf-gg' : undefined}>{el}</b></> : <b>vs</b>}</p>
        <CaraN liga={liga} k={k} n={f.n} />
      </div>
      <p className="pf-zt4">{el + tu === 1 && eU ? (uno[1] ? 'Te ganó en ' : 'Le ganaste en ') + nomEvento(liga, eU) + (eU.t ? ', el ' + fechaL(eU.t) : '') + '.' : el + tu ? 'Se cruzaron ' + plural(el + tu, 'vez', 'veces') + ' en uno contra uno.' : 'Todavía no se cruzan. Puede ser la primera.'}</p>
      <div className="pf-zda">
        <dl>
          <div className="pf-hd"><dd>Tú</dd><dt /><dd>{n}</dd></div>
          {F.map(([t, a, b, s, m]) => {
            const x = Number(a) || 0, y = Number(b) || 0;
            return (
              <div key={t}><dd className={x && y && (m ? x < y : x > y) ? 'pf-g' : undefined}>{ver(x, s)}</dd><dt>{t}</dt>
                <dd className={x && y && (m ? y < x : y > x) ? 'pf-g' : undefined}>{ver(y, s)}</dd></div>
            );
          })}
        </dl>
      </div>
    </div>
  );
}

/* ───────── quién es ───────── */
function Cabeza({ liga, k, f, p, E, D, ex, dc, esYo, mio, poco, ir, alSobre }) {
  const si = liga.sigo(k);
  const [sigo, setSigo] = useState(si);
  const [aviso, setAviso] = useState('');
  useEffect(() => { setSigo(liga.sigo(k)); setAviso(''); }, [k, si]); // eslint-disable-line react-hooks/exhaustive-deps
  const pub = usePases();
  const pa = usePaseDe(k);
  const nvs = useNiveles();
  const nv = nvs && nvs[k];
  const [nivel, setNivel] = useState(false), [edi, setEdi] = useState(''); // `edi`: «Editar perfil», y en qué parte abre
  const [frT, setFrT] = useState(null), [poT, setPoT] = useState(null); // lo que escribes y mueves ahí, para verlo arriba antes de guardarlo
  const rls = (useRoles() || {})[k] || [];
  useCrews();
  const cv = crewDe(k);
  const crew = liga.crewDe(f);
  const eleg = useElegidos();
  const fo = (useFondos() || {})[k];
  const fondo = urlDe(fondoEn(fo, 'perfil', { cc: f.cc, sv: f.sv })) || (poco && (f.nv ? escena(liga, 'ia-callejon') : escenaCel(f.sv))) || escena(liga, 'escena');
  const cp0 = (pub && pub.cp && pub.cp[k]) || '';
  const cs = ORDEN.filter((c) => (f.c || []).includes(c) && liga.cartaUrl(k, c)).sort((a, b) => (b === cp0) - (a === cp0));
  const rg = rangoDe(liga, f);
  const cn = cv ? cv.c.nombre : crew ? crew.crew : f.crew || '';
  const cid = cv ? cv.c.id : crew ? crew.clave || crew.crew : '';
  const rol = rls.length ? textoRol(rls[0]) : '';
  const dra = (ex && ex.dra) || '';
  const frG = (ex && ex.fr) || (p && p.fr) || '', fr = frT == null ? frG : frT, donde = poT ? poT[0] + '% ' + poT[1] + '%' : posDe(fo);
  const redes = ((p && p.redes) || []).filter((r) => r && https(r[1]));
  // (de perfil.jsx) para seguir hay que estar verificado, y para que te sigan también. Dejar de seguir se puede siempre
  const seguir = () => {
    if (!sigo) {
      if (!dc) { setAviso('Para seguir a alguien entra con tu cuenta.'); return; }
      if (!dc.rapero) { setAviso('Para seguir a alguien tienes que estar verificado.'); return; }
      if (f.nv) { setAviso(limpio(f.n) + ' todavía no está verificado: no se puede seguir.'); return; }
    }
    setAviso('');
    setSigo(!sigo);
    window.alternarSigo(k);
  };
  // su próximo evento (de perfil_v10.jsx, `Proximo`): uno de las próximas 36 horas al que está anotado
  const prox = useMemo(() => {
    const ahora = Date.now();
    return ((liga.d && liga.d.proximos) || []).find((x) => {
      const t = Date.parse(x.cuando);
      if (!t || t < ahora - 3600e3 || t > ahora + 36 * 3600e3) return false;
      try { return liga.anotados(x).some((a) => a.f && a.f.k === k); } catch (err) { return false; }
    }) || null;
  }, [liga, k]);
  const ce = D.cercano && D.cercano.arriba ? D.cercano.f : null;
  const pos = Number(f.pos) || 0;
  // sus emblemas, de lo que la página ya tiene (emblemas.jsx, como en el perfil de hoy)
  const seg = useSeguidores(k);
  const [verEm, setVerEm] = useState(false);
  // ⚔️ retarlo: la misma batalla libre de «Buscar rival» (`libre-crear`), con su hora y su aviso
  const [ret, setRet] = useState(false), [msgR, setMsgR] = useState('');
  const LBd = useLibres(esYo ? null : dc);
  const pend = esYo ? null : ((LBd && LBd.libres) || []).find((b) => b.estado === 'pend' && [b.a, b.b].includes(k));
  const retar = async (t) => { setMsgR(''); const j = await libreAccion('libre-crear', { rival: k, t }); if (!(j && j.ok)) setMsgR((j && ERR_LIBRE[j.error]) || 'No se pudo guardar: prueba de nuevo.'); };
  const ems = (() => {
    const ts = ((p && p.ev) || []).map(([n]) => Date.parse(((E || {})[n] || (E || {})[String(n)] || [])[2] || '')).filter((x) => !isNaN(x));
    const propio = String(f.sv || '').toLowerCase();
    return emblemasDe({
      dias: ts.length ? Math.max(0, Math.floor((Date.now() - Math.min(...ts)) / 864e5)) : null, vd: p && p.vd, pase: pa ? pa.nivel : null,
      racha: nv ? nv[1] : null, seg, crewRol: cv && cv.rol, cartas: ORDEN.filter((c) => (f.c || []).includes(c)).length + ((p && p.svc) || []).filter((x) => x !== propio).length,
      promos: ((p && p.mu) || []).filter((it) => it.tipo === 'promo').length, roles: rls.map((x) => x[0]),
      aplausos: ex ? ex.apl : null, voz: ex ? ex.voz : null, ref: ex ? ex.ref : null, elegidos: (ex && ex.em) || [],
    });
  })();
  const emVer = ems.some((x) => x.ele) ? ems.filter((x) => x.ele) : ems.slice(0, 5);
  const N2 = partes(limpio(f.n));
  const cabe = useCabe(f.n);
  const logo = (cv && cv.c && cv.c.logo) || (crew && crew.logo) || '';
  // la escalera hacia arriba: de su puesto al que cierra el grupo de 16 (si le queda cerca), o los cinco de adelante
  const hasta = pos > 16 && pos <= 24 ? 16 : Math.max(1, pos - 5);
  const esc = pos > 1 ? Array.from({ length: pos - hasta + 1 }, (_, i) => pos - i) : [];
  const f16 = hasta === 16 ? Object.values(liga.T || {}).find((x) => x && Number(x.pos) === 16) : null;
  const d16 = f16 ? (Number(f16.ovr) || 0) - (Number(f.ovr) || 0) : 0;
  const evp = prox;
  // en pantallas angostas la columna «Sobre ti» queda en una pestaña: su rango y su tarjeta de País suben aquí, resumidos
  const RG = liga.d.rangos || [];
  const ri = RG.findIndex((x) => x.r === rg);
  const sig = ri > 0 ? RG[ri - 1] : null;
  const act = ri >= 0 ? RG[ri] : null;
  const sc = Number(f.sc) || 0;
  const rp = !(f.c || []).includes('pais') && p && p.req && Array.isArray(p.req.pais) && p.req.pais.length === 3 ? p.req.pais : null;
  const rpf = rp ? [1, 2].map((i) => [Math.min(Number(rp[i][0]) || 0, Number(rp[i][1]) || 0), Number(rp[i][1]) || 1]) : null;
  const rpq = rpf ? (rpf[0][0] < rpf[0][1] ? 0 : rpf[1][0] < rpf[1][1] ? 1 : -1) : -1;
  // su crew, sus emblemas, su rol y sus redes; y lo que se puede hacer. En «Tu perfil» van debajo de la tarjeta: primero ella
  const masDe = (
    <>
          {cn || (emVer.length && !poco) ? (
            <div className="pf-zem">
              {!cn ? null : cid ? (
                <button type="button" className="pf-zcw" onClick={() => ir('crew/' + encodeURIComponent(cid))}>
                  {logo ? <EscudoCrew logo={logo} nombre={cn} sigla={(cv && cv.c && cv.c.sigla) || (crew && crew.sigla) || ''} className="pf-zcwi" /> : null}<b>{limpio(cn)}</b></button>
              ) : <span className="pf-zcw"><b>{limpio(cn)}</b></span>}
              {emVer.length && !poco ? (
                <button type="button" className="pf-zeb" aria-label={'Emblemas: ' + ems.map((x) => x.n).join(', ')} onClick={() => setVerEm(true)}>
                  {emVer.map((x) => <Arte key={x.id} g={x.g} t={x.t} px={40} unico={x.unico} rol={x.rol} />)}
                </button>
              ) : null}
            </div>
          ) : null}
          {rol || dra || redes.length || mio ? (
            <div className="pf-zt9">
              {rol || dra ? <p className="pf-zti">{[rol.replace(' · ', ', '), dra ? dra + ' en DRA' : ''].filter(Boolean).join(', ')}</p> : null}
              {!redes.length && mio ? <span className="pf-zrs9"><button type="button" className="pf-lk" onClick={() => setEdi('re')}>Suma tus redes</button></span> : null}
              {redes.length ? (
                <span className="pf-zrs9">
                  {redes.map((r) => (
                    <a key={r[1]} href={https(r[1])} target="_blank" rel="noopener noreferrer" aria-label={RED_NOMBRE[r[0]] || r[0]} title={RED_NOMBRE[r[0]] || r[0]}>
                      {RED_SVG[r[0]] ? <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">{RED_SVG[r[0]]}</svg> : <b>{RED_NOMBRE[r[0]] || r[0]}</b>}
                    </a>
                  ))}
                </span>
              ) : null}
            </div>
          ) : null}
    </>
  );
  const hace = mio ? (
            <div className="pf-zac">
              <Compartir llano ruta={'r/' + encodeURIComponent(k)} texto={limpio(f.n) + ' en Under Legends'} />
              <button type="button" className="pf-lk" onClick={() => setEdi('fo')}>Editar perfil</button>
            </div>
          ) : (
          <div className="pf-zac">
            <div className="pf-zbo">
              {esYo ? <Boton chico tono="n" className="pf-bt pf-n pf-k" onClick={() => ir('cuenta')}>Editar mi perfil</Boton>
                : f.nv ? <Boton chico className="pf-bt" onClick={() => ir('comunidad/rival')}>Buscar rival</Boton>
                : f.solo || f.fuera ? null : <Boton chico className={cl('pf-bt', 'pf-zrt')} hecho={!!pend} aria-expanded={ret} onClick={() => { if (!dc) accion.entrar(); else { setMsgR(!liga.yo ? ERR_LIBRE.sin_perfil : ''); setRet(!ret); } }}><Dos xs={['Retar', 'Cerrar', 'Retado']} i={pend ? 2 : ret ? 1 : 0} /></Boton>}
              {!esYo && typeof window.alternarSigo === 'function' ? (
                  <Boton chico tono="n" hecho={sigo} className="pf-bt pf-n pf-k pf-zsg" aria-pressed={sigo} onClick={seguir}><Dos xs={['Seguir', 'Lo sigues']} i={sigo ? 1 : 0} /></Boton>
                ) : null}
            </div>
            <div className="pf-zre2">{ret && !pend ? <div>
              <p id="pf-zrq"><b>¿Cuándo?</b> Es amistosa: no quita puntos.</p>
              <div className="pf-zho3" role="group" aria-labelledby="pf-zrq">{horasReto().map((h) => <button key={h} type="button" onClick={() => retar(h)}><small>{diaCorto(liga.diaClave(h), liga.diaClave(liga.ahora))}</small><b>{hora(utc(h))}</b></button>)}</div>
              {msgR ? <p role="status">{msgR}</p> : null}</div> : <div>
              {pend && ret ? <p><b className="pf-zok">Retado para {diaCorto(liga.diaClave(pend.t), liga.diaClave(liga.ahora)).toLowerCase()}, {hora(utc(pend.t))}.</b> Te avisamos cuando conteste. <button type="button" className="pf-lk" onClick={() => { libreAccion('libre-cancelar', { id: pend.id }); setRet(false); }}>Cancelar</button></p> : null}
              {aviso ? <p role="status"><b>{aviso}</b>{!dc ? <> <button type="button" className="pf-lk" onClick={accion.entrar}>Entrar</button></> : null}</p> : null}
              <p className="pf-zln"><Compartir ruta={'r/' + encodeURIComponent(k)} texto={limpio(f.n) + ' en Under Legends'} />
                {esYo ? null : <><InvitarCrew k={k} /><Reportar k={k} nombre={f.n} /></>}</p>
            </div>}</div>
          </div>
          );
  return (
    <section className="pf-zhe" aria-label={'Quién es ' + limpio(f.n)}>
      <Foto className="pf-zfd pf-zcla" src={fondo} lazy={false} style={donde ? { objectPosition: donde } : undefined} />
      <div className="pf-an pf-zhg">
        <div className="pf-zqu">
          <div className="pf-zid">
            {poco && !liga.avUrl(k, 256) ? <Silueta /> : <CaraN liga={liga} k={k} n={f.n} className="pf-zft0" />}
            <div>
              <p className="pf-ztg">{f.solo ? 'En la Liga' : pos ? pos + ' de la Temporada' : f.fc && !poco ? 'Fuera de concurso' : 'Recién empieza'}</p>
              <p className="pf-zpa">
                {f.cc ? <button type="button" className="pf-ft-pa" onClick={() => ir('pais/' + f.cc)}><Bandera cc={f.cc} />{nombrePais(f.cc)}</button> : poco ? 'Sin país todavía' : null}
                {rg ? <i style={{ background: liga.colorRg(rg) }}>Rango {rg}</i> : null}
              </p>
              {poco ? <p className="pf-zni0">{limpio((liga.svs[svDicho(eleg, k, f.sv)] || {}).nombre || '')}</p> : nv || pa ? (
                <p className="pf-zni0">
                  {nv ? <button type="button" className="pf-zn6" onClick={() => setNivel(true)}>Nivel {nv[0]}</button> : null}{' '}
                  {pa && pa.nivel ? <b>Pase {pa.nivel}</b> : null}{' '}
                  {pa && pa.premium ? <b className="pf-pre">Premium</b> : null}
                </p>
              ) : null}
            </div>
          </div>
          {N2.length > 1 ? (
            <h1 ref={cabe} className="pf-gr pf-zno pf-lar" style={{ '--l': Math.max(...N2.map((x) => x.length)), ...(pa && pa.color ? { color: pa.color } : null) }} aria-label={limpio(f.n)}>{N2.map((x, i) => <span key={i} aria-hidden="true">{x}</span>)}</h1>
          ) : <h1 ref={cabe} className="pf-gr pf-zno" style={pa && pa.color ? { color: pa.color } : undefined}>{limpio(f.n)}</h1>}
          {poco ? <p className="pf-zti">{unaNoche(D, esYo)}</p> : null}
          {fr ? <p className="pf-zfr"><q>{fr}</q></p>
            : mio ? <p className="pf-zfr"><button type="button" onClick={() => setEdi('fr')}><q>Aquí va tu frase</q></button></p> : null}
          {mio ? <TiraEvento liga={liga} k={k} ir={ir} /> : null}
          {mio ? null : <>{masDe}{hace}</>}
        </div>
        <Abanico liga={liga} k={k} f={f} p={p} cs={cs} ex={ex} esYo={esYo} mio={mio} ir={ir} />
        {mio ? hace : null}
        {mio ? (f.solo ? null : <ComoVa dentro liga={liga} k={k} f={f} p={p} esYo={esYo} ir={ir} />) : esYo ? null : <TuYEl liga={liga} k={k} f={f} D={D} dc={dc} />}
        {mio ? <div className="pf-z2">{masDe}</div> : null}
      </div>
      {ems.length ? <VentanaEmblemas abierta={verEm} alCerrar={() => setVerEm(false)} xs={ems} nombre={f.n} mio={esYo} ir={ir} /> : null}
      {!poco && (ce || (mio ? (act && sig && sig.min > sc) || rpq >= 0 : evp || !f.solo)) ? (
        <div className="pf-an"><div className="pf-zmt2">
          {ce ? (
            <div className="pf-zm1">
              <h2>{tuSu(esYo, 'Tu próxima meta', 'Su próxima meta')}</h2>
              <button type="button" onClick={() => ir('ranking/temporada')}>
                <CaraN liga={liga} k={ce.k} n={ce.n} />
                <span><b>Pasar a {limpio(ce.n)}, el {ce.pos}</b>{ce.ovr && ce.ovr === f.ovr ? 'Iguales en tarjeta. ' : ''}{tuSu(esYo, 'Te', 'Le')} saca {num(Math.abs((Number(ce.pts) || 0) - (Number(f.pts) || 0)))} puntos.</span>
              </button>
              {esc.length > 1 ? (
                <ol aria-label={'Del puesto ' + pos + ' al ' + hasta}>
                  {esc.map((n) => <li key={n} className={n === pos ? 'pf-yo2' : n === 16 && hasta === 16 ? 'pf-fi2' : undefined}>{n}</li>)}
                </ol>
              ) : null}
              {f16 && d16 > 0 ? <p className="pf-zm3">A {d16} de tarjeta de los 16 de la Clausura</p> : null}
            </div>
          ) : null}
          {evp && !mio ? (
            <div className="pf-zm2">
              <h2>{tuSu(esYo, 'Tu próximo evento', 'Su próximo evento')}</h2>
              <div className="pf-zm4">
                <Escudo sv={evp.sv} t={56} />
                <p><b>{limpio(evp.nombre)}</b>{liga.cuando(evp.cuando)}{evp.modalidad ? ', ' + evp.modalidad : ''}</p>
                <Boton chico className="pf-bt pf-n" onClick={() => ir('eventos')}>Verlo</Boton>
              </div>
            </div>
          ) : !mio && !f.solo ? (
            <div className="pf-zm2">
              <h2>{tuSu(esYo, 'Tu próximo evento', 'Su próximo evento')}</h2>
              <div className="pf-zm4">
                <p><b>{esYo ? 'Todavía no te anotaste a ninguno' : 'Hoy no está anotado a ninguno'}</b>{esYo ? 'Mira los que hay.' : 'Puedes retarlo, o mirar los que hay.'}</p>
                <Boton chico className="pf-bt pf-n" onClick={() => ir('eventos')}>Los de hoy</Boton>
              </div>
            </div>
          ) : null}
          {mio && ((act && sig && sig.min > sc) || rpq >= 0) ? (
            <div className="pf-zm5">
              {act && sig && sig.min > sc ? (
                <button type="button" onClick={() => alSobre('rg')}>
                  <strong>Tu rango</strong>
                  <span className="pf-zm6"><b className="pf-gr" style={{ background: act.color }}>{act.r}</b>
                    <i className="pf-zba0" style={{ '--v': Math.max(0, Math.min(100, (100 * (sc - act.min)) / Math.max(1, sig.min - act.min))).toFixed(0) + '%' }} /><b className="pf-gr">{sig.r}</b></span>
                  <span>Te faltan {coma(sig.min - sc)} para la {sig.r}</span>
                </button>
              ) : null}
              {rpq >= 0 ? (
                <button type="button" onClick={() => alSobre('pa')}>
                  <strong>Tu tarjeta de País</strong>
                  <span className="pf-zm6"><Bandera cc={f.cc} />
                    <i className="pf-zba0" style={{ '--v': (100 * rpf[rpq][0]) / rpf[rpq][1] + '%', '--v0': 'var(--m)' }} /><b className="pf-gr">{rpf[rpq][1]}</b></span>
                  <span>Te faltan {plural(rpf[rpq][1] - rpf[rpq][0], 'cruce', 'cruces')} contra {rpq ? 'gente de otros países' : 'gente de ' + nombrePais(f.cc)}</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div></div>
      ) : null}
      {mio ? (
        <Hoja lado="abajo" className="pf-ed9" abierta={!!edi} alCerrar={() => setEdi('')} etiqueta="Editar tu perfil">
          {edi ? <Suspense fallback={<div className="pf-ed0" />}><Editar liga={liga} k={k} f={f} fo={fo} frase={frG} redes={redes} svg={RED_SVG} foco={edi} alEscribir={setFrT} alMover={setPoT} /></Suspense> : null}
        </Hoja>
      ) : null}
      {nv ? (
        <Ventana abierta={nivel} alCerrar={() => setNivel(false)} titulo="Hace cuánto está aquí" className="pf-vn"
          v={<div className="pf-vn6"><b className="gr">{nv[0]}</b><p>El nivel de {limpio(f.n)}</p></div>} p={<Boton onClick={() => setNivel(false)}>Listo</Boton>}>
          <p>El nivel dice qué tan antigua es una cuenta. Sube solo con todo lo que haces y nunca baja.</p>
          <ul className="fd-ok"><li>No vuelve a cero cuando empieza otra temporada.</li><li>No da premios ni ventaja. Para eso está el Pase.</li></ul>
        </Ventana>
      ) : null}
    </section>
  );
}

/* ───────── ¿cómo va? ───────── */
function ComoVa({ liga, k, f, p, esYo, poco, ir, dentro }) {
  const rk = (p && p.rk) || {};
  const e = eloDe(liga, k);
  const rg = rangoDe(liga, f);
  const gl = useGlobalPos(liga, k);
  const pe = puestoElo(liga, e);
  const mv = Number(f.mv) || 0;
  const A = [];
  if (f.pos) A.push([f.pos, 'Temporada', mv > 0 ? tuSu(esYo, 'Subiste ', 'Subió ') + mv + ' esta semana' : num(f.pts) + ' puntos', 'ranking/temporada', '', mv > 0]);
  if (rg && rk.co && rk.co[0]) A.push([rk.co[0], 'Competitivo', 'De ' + num(rk.co[1]) + ', con rango ' + rg, 'ranking/competitivo']);
  else if (rg) A.push([rg, 'Competitivo', 'Con ' + coma(f.sc), 'ranking/competitivo', liga.colorRg(rg)]);
  if (e) A.push([pe || num(e.elo), 'ELO', (pe ? num(e.elo) + ', ' : '') + (ORD[e.pos] || e.pos + '.º') + ' en ' + e.piedra + ' ' + e.sub + (e.prov ? ', provisional' : ''), 'ranking/divisiones']);
  if (gl) A.push([gl[0], 'Global', 'De ' + num(gl[1]) + ' en español', 'ranking/global']);
  const B = [];
  if (rk.du) B.push([rk.du[0], 'Duelos', 'de ' + rk.du[1], 'ranking/duelos']);
  if (rk.pod) B.push([rk.pod[0], 'Podios', 'de ' + rk.pod[1], 'ranking/podios']);
  if (rk.pa && f.cc) B.push([rk.pa[0], nombrePais(f.cc), 'de ' + rk.pa[1], 'pais/' + f.cc]);
  if (rk.cr && rk.cr[1] > 0) B.push([rk.cr[1], tuSu(esYo, 'Tu crew', 'Su crew'), 'de ' + rk.cr[2], 'ranking/crews']);
  // quien lleva una sola noche: los cuatro primeros, en grande y en este orden (como en la maqueta)
  if (poco) { const [du, pod, pais] = [B.find((x) => x[1] === 'Duelos'), B.find((x) => x[1] === 'Podios'), B.find((x) => /^pais/.test(x[3]))]; const t = A.find((x) => x[1] === 'Temporada'); A.length = 0; B.length = 0; A.push(...[t, pais, pod, du].filter(Boolean)); }
  if (!A.length && !B.length) return null;
  const caja = (
    <div className="pf-znu">
      <h2>{tuSu(esYo, '¿Cómo vas?', '¿Cómo va?')}</h2>
      {A.map(([n, t, d, r, c, su]) => (
        <button key={t} type="button" onClick={() => ir(r)}><b style={c ? { color: c } : undefined}>{n}</b><span><strong>{t}</strong><small className={su ? 'pf-su' : undefined}>{d}</small></span></button>
      ))}
      {B.length ? (
        <div className="pf-zta" role="group" aria-label="También">
          {B.map(([n, t, d, r]) => <button key={t} type="button" onClick={() => ir(r)}><b>{n}</b><span><strong>{t}</strong>{d}</span></button>)}
        </div>
      ) : null}
    </div>
  );
  return dentro ? caja : <section className="pf-zcu0" aria-label="Cómo va"><div className="pf-an">{caja}</div></section>;
}

/* ───────── en números, y las puertas ───────── */
function Numeros({ liga, k, f, p, D, cs, esYo, poco, ir }) {
  const n0 = useSeguidores(k);
  const sigue = n0 == null || typeof window.siguiendoDe !== 'function' ? null : window.siguiendoDe(k);
  const [hoja, setHoja] = useState(''), lleva = useLleva(liga, k, f);
  useEffect(() => { setHoja(''); }, [k]);
  const tot = D.g + D.perd;
  const N = [];
  if (f.pts) N.push([num(f.pts), 'puntos']);
  if (f.ev) N.push([f.ev, f.ev === 1 ? 'evento' : 'eventos']);
  if (poco && f.oro) N.push([f.oro, f.oro === 1 ? 'título' : 'títulos']);
  if (tot) N.push([Math.round((100 * D.g) / tot) + ' %', 'duelos ganados']);
  if (f.caz || f.czd) N.push([(f.caz || 0) + ' a ' + (f.czd || 0), tuSu(esYo, 'cazaste, te cazaron', 'cazó, lo cazaron')]);
  const T = D.evs.filter((x) => x.pu === 'Campeón' && !x.no).sort((a, b) => b.gente - a.gente);
  const S = D.evs.filter((x) => x.pu === 'Subcampeón' && !x.no).sort((a, b) => b.gente - a.gente);
  if (!N.length && n0 == null && !cs.length && !T.length && !S.length) return null;
  return (
    <section className={cl('pf-zst', poco && 'pf-zs1')} aria-label="En números"><div className="pf-an">
      <dl className="pf-zsn">
        {N.map(([a, b]) => <div key={b}><dd>{a}</dd><dt>{b}</dt></div>)}
        {n0 != null ? <div className="pf-zsi2"><dd>{abreviar(n0)}</dd><dt>{tuSu(esYo, 'te siguen', 'lo siguen')}</dt></div> : null}
        {sigue != null && !poco ? <div><dd>{abreviar(sigue)}</dd><dt>{tuSu(esYo, 'sigues', 'sigue')}</dt></div> : null}
      </dl>
      {poco && !cs.length && !T.length && !S.length ? null : <div className="pf-zpu">
        {cs.length ? (
          <button type="button" onClick={() => setHoja('t')}>
            <span className="pf-zp3">{(poco ? cs.slice().reverse() : cs).slice(0, 3).map((c) => <img key={c} alt="" src={liga.cartaUrl(k, c, true)} loading="lazy" />)}</span>
            <b>Tarjetas</b><small>{abiertas(cs.length)}</small>
          </button>
        ) : null}
        {!poco && (esYo || lleva.length) ? (
          <button type="button" onClick={() => (esYo ? ir('inventario') : setHoja('i'))}>
            <span className="pf-zp1"><Tj liga={liga} k={k} carta={cs[0] || 'temporada'} /></span><b>Inventario</b><small>{tuSu(esYo, 'Lo que llevas', 'Lo que lleva')}</small>
          </button>
        ) : null}
        {T.length || S.length ? (
          <button type="button" onClick={() => setHoja('v')}>
            <span className="pf-zp3 pf-zpv0">{S.length ? <i><Copa m="p" t={1} /></i> : null}{Number(f.ter) ? <i><Copa m="b" t={1} /></i> : null}{T.length ? <i><Copa m="o" t={2} /></i> : null}</span>
            <b>Vitrina</b><small>{T.length ? plural(T.length, 'copa', 'copas') : plural(S.length, 'final', 'finales')}</small>
          </button>
        ) : null}
      </div>}
      <Hoja lado="abajo" abierta={hoja === 't'} alCerrar={() => setHoja('')} etiqueta="Tarjetas">
        {hoja === 't' ? (
          <div className="pf-zvt"><h3 className="pf-gr">{tuSu(esYo, 'Tus tarjetas', 'Sus tarjetas')}</h3>
            <p>{abiertas(cs.length)}. {loQueSigue(cs, p && p.req, f.cc)}</p>
            <div className="pf-ztj">{cs.map((c) => <figure key={c}><Tj liga={liga} k={k} carta={c} chica={false} /><figcaption>{NOMBRE[c]}</figcaption></figure>)}</div></div>
        ) : null}
      </Hoja>
      <Hoja lado="abajo" abierta={hoja === 'i'} alCerrar={() => setHoja('')} etiqueta="Lo que lleva puesto">
        {hoja === 'i' ? <div className="pf-zvt pf-zvi"><h3 className="pf-gr">Lo que lleva puesto</h3><div className="pf-zpt0"><Lleva liga={liga} k={k} filas={lleva} /></div></div> : null}
      </Hoja>
      <Hoja lado="abajo" abierta={hoja === 'v'} alCerrar={() => setHoja('')} etiqueta="Vitrina">
        {hoja === 'v' ? <Suspense fallback={<div className="pf-vt0" />}><Vitrina liga={liga} D={D} nombre={f.n} esYo={esYo} ir={ir} /></Suspense> : null}
      </Hoja>
    </div></section>
  );
}

/* ───────── récord, mejores noches y su fuerte ───────── */
// en «Tu perfil» van con su palabra (como en la maqueta de la cuenta)
const FORMA_MIO = { Campeón: ['1.º', 'pf-zfo1'], Subcampeón: ['2.º', 'pf-zfo2'], Tercero: ['3.º', 'pf-zfo3'], Semifinal: ['Semis', 'pf-fol'], Cuartos: ['Cuartos', 'pf-fol'], Cuarto: ['4.º', ''], Octavos: ['Octavos', 'pf-fol'] };
// en el perfil de los demás la columna es más angosta: «Cuartos» no entraba en su casilla
const FORMA_CORTA = { Cuartos: '4tos', Octavos: '8vos' };
const DIM = { Eficiencia: ['Eficiencia', 'Sacarle mucho a cada evento'], Consistencia: ['Constancia', 'Llegar lejos casi siempre'],
  Dominancia: ['Dominio', 'Ganar el evento entero'], Racha: ['Racha', 'Eventos seguidos en semis o más'], Diversidad: ['Diversidad', 'Competir en muchos lugares'] };
const DIMS = ['Eficiencia', 'Consistencia', 'Dominancia', 'Racha', 'Diversidad'];

function Record({ liga, k, f, p, P, D, esYo, mio, ir }) {
  const [noc, setNoc] = useState(0), [sube, setSube] = useState(false);
  useEffect(() => { setNoc(0); }, [k]);
  const tot = D.g + D.perd;
  const rd = (p && p.rd) || null;
  const rk = (p && p.rk) || {};
  const ult = D.enT.slice(-5).reverse();
  const noches = useMemo(() => D.enT.slice().sort((a, b) => a.no - b.no || pu(b.pu)[2] - pu(a.pu)[2] || b.pts - a.pts || b.gente - a.gente).slice(0, 3), [D]);
  const dm = (f.c || []).includes('competitivo') && p && Array.isArray(p.dm) && p.dm.some((x) => x) ? p.dm : null;
  const pr = (P && P.dmp) || [];
  if (!D.evs.length && !tot) return null;
  const mn = noches[Math.min(noc, noches.length - 1)];
  const duelos = (e) => (e && D.porEv[e.n]) || { gano: [], cayo: '' };
  const x = duelos(mn);
  // la segunda tarjeta de la noche: la del último al que le ganó (la final), si tiene
  const otro = mn ? x.gano.map((n) => liga.quien(n)).filter((q) => q && q.k !== k && liga.cartaUrl(q.k, 'temporada')).pop() : null;
  // lo que dice cada noche. Las que no están elegidas van escondidas, sin fotos, sólo para guardar el alto de la más larga
  const noche = (e, hueco) => { const y = duelos(e); return (
            <div className="pf-zn3">
              <h3>{e.pu}{e.gente ? ' entre ' + e.gente : ''}</h3>
              {e.pu === 'Campeón' && e.gente && !D.evs.some((o) => o !== e && o.pu === 'Campeón' && o.gente > e.gente) ? <p>La llave más grande que {tuSu(esYo, 'has', 'ha')} ganado.</p> : null}
              {y.gano.length ? <ul>{y.gano.slice(0, 5).map((n, i) => <li key={i}>{hueco ? <i /> : <CaraN liga={liga} n={n} />}<b>{sinB(n)}</b></li>)}</ul> : null}
              <p className="pf-zn4">{e.pts ? <b className="pf-gr">+{num(e.pts)}</b> : null}<span>{nomEvento(liga, e)}, {fechaL(e.t)}<br />{e.gente ? e.gente + ' raperos. ' : ''}{y.gano.length ? plural(y.gano.length, 'duelo ganado', 'duelos ganados') : ''}</span></p>
              <button type="button" className="pf-lk" onClick={() => ir('llave/' + e.n)}>Ver el camino</button>
            </div>); };
  return (
    <section className="pf-zrc" aria-label="Récord, mejores noches y fortalezas"><div className="pf-an">
      <div className="pf-zr1">
        <h2>{tuSu(esYo, 'Tu récord', 'Su récord')}</h2>
        {tot ? (
          <>
            <p className={cl('pf-z20', D.g + D.perd > 150 && 'pf-zl9')}><b>{D.g}</b><span>a</span><b>{D.perd}</b></p>
            <p>{Math.round((100 * D.g) / tot)} % de duelos ganados{rk.du ? ', ' + rk.du[0] + '.º de ' + rk.du[1] + ' en Duelos' : ''}.</p>
            <i className="pf-zba0" style={{ '--v': ((100 * D.g) / tot).toFixed(1) + '%' }} />
          </>
        ) : <p>El récord arranca en {tuSu(esYo, 'tu', 'su')} primer uno contra uno.</p>}
        <dl className="pf-z83">
          <div><dd>{D.oro || 0}</dd><dt>{D.oro === 1 ? 'título' : 'títulos'}</dt></div>
          <div><dd>{D.seg}</dd><dt>finales perdidas</dt></div>
          <div><dd>{D.ter}</dd><dt>{D.ter === 1 ? 'tercer lugar' : 'terceros'}</dt></div>
        </dl>
        {tot && rd ? <p className="pf-zrh"><span>Racha de duelos</span><b>{rd[0]} hoy, {rd[1]} {tuSu(esYo, 'tu mejor', 'su mejor')}</b></p> : null}
        {ult.length ? (
          <div className="pf-zfm"><span>{tuSu(esYo, 'Tus últimos', 'Sus últimos')} {['', '', 'dos', 'tres', 'cuatro', 'cinco'][ult.length] || ''}</span><div>
            {ult.map((e) => { const fm = FORMA_MIO[e.pu] || [String(e.pu || '?').charAt(0), '']; return <button key={e.n} type="button" className={cl('pf-gr', fm[1])} aria-label={e.pu + ' en ' + nomEvento(liga, e)} onClick={() => ir('llave/' + e.n)}>{(!mio && FORMA_CORTA[e.pu]) || fm[0]}</button>; })}
          </div></div>
        ) : null}
      </div>
      {mn ? (
        <div className="pf-zr3">
          <AltoFijo justo className="pf-zno2" aria-live="polite" otras={noches.length > 1 ? noches.map((e) => <><div className="pf-zn2" />{noche(e, true)}</>) : []}>
            {escenaCel(mn.sv) ? <img className="pf-zn1" alt="" src={escenaCel(mn.sv)} loading="lazy" /> : null}
            <div className="pf-zn2"><Tj liga={liga} k={k} carta="temporada" />
              {otro ? <img className="pf-zn9" src={liga.cartaUrl(otro.k, 'temporada', true)} alt={'Tarjeta de ' + limpio(otro.n)} loading="lazy" /> : null}</div>
            {noche(mn)}
          </AltoFijo>
          {noches.length > 1 ? (
            <div className="pf-zns" role="group" aria-label="Elige una noche">
              {noches.map((e, i) => (
                <button key={e.n} type="button" aria-pressed={i === noc} onClick={() => setNoc(i)}>
                  <small>{[tuSu(esYo, 'Tu mejor noche', 'Su mejor noche'), 'La segunda', 'La tercera'][i]}</small><b>{nomEvento(liga, e)}</b></button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {dm ? (
        <div className="pf-zr4">
          <h2>{tuSu(esYo, 'Tu fuerte', 'Su fuerte')}</h2>
          <div className="pf-zfb pf-rep">
            {DIMS.map((n, i) => [n, dm[i] || 0, pr[i]]).sort((a, b) => b[1] - a[1]).map(([n, v, l]) => (
              <div key={n}><b>{DIM[n][0]}</b><strong>{v}</strong><i style={{ '--v': v + '%', '--l': (l == null ? 0 : l) + '%' }} /><small>{DIM[n][1]}</small></div>
            ))}
            {pr.length ? <p className="pf-zra">La raya blanca es el promedio de la Liga</p> : null}
          </div>
          {/* cómo se sube cada una (Dlx, 13/11/2026): en el tuyo, con tus números */}
          {esYo ? <p className="pf-zfy">{((liga.d.guia || {}).score || []).some((x) => x[4]) ? <button type="button" className="pf-lk" onClick={() => setSube(true)}>¿Cómo las subo?</button> : null}{mio ? <button type="button" className="pf-lk" onClick={() => ir('eventos')}>Compite en otro servidor</button> : null}</p> : null}
          {sube ? <Sube S={liga.d.guia.score} conf={liga.d.guia.conf} dm={dm} nom={(n) => (DIM[n] || [n])[0]} alCerrar={() => setSube(false)} /> : null}
        </div>
      ) : null}
    </div></section>
  );
}

/* ───────── sus rivales, y el cara a cara ───────── */
function Rivales({ liga, k, f, p, D, esYo, ir }) {
  const fo = (useFondos() || {})[k];
  const [riv, setRiv] = useState(0);
  const [marca, setMarca] = useState(''); // cuál de «los que marcan» tocaste: el mismo rival puede salir en dos
  const fila = useRef(null), caja = useRef(null);
  useEffect(() => { setRiv(0); setMarca(''); }, [k]);
  const E = D.evs.reduce((o, e) => { o[e.n] = e; return o; }, {});
  if (!D.rivs.length) return null;
  const R = D.rivs.slice(0, 24);
  const r = R[Math.min(riv, R.length - 1)];
  const rf = r.k ? liga.persona(r.k) : null;
  const L = (D.du || []).filter(([, n]) => { const q = liga.quien(n); return (q ? q.k : 'n:' + sinB(n).toLowerCase()) === r.id; });
  const elegir = (id) => { const i = R.findIndex((x) => x.id === id); if (i >= 0) setRiv(i); return i >= 0; };
  // los que marcan (de perfil_v10.jsx, `Rivales4`)
  const M = [];
  const cla = D.rivs[0] && D.rivs[0].g + D.rivs[0].p >= 3 ? D.rivs[0] : null;
  const nem = D.rivs.filter((x) => x.p >= 2 && x.p > x.g && x !== cla).sort((a, b) => b.p - a.p || a.g - b.g)[0];
  if (nem) M.push([tuSu(esYo, 'Tu némesis', 'Su némesis'), nem.n, nem.k, tuSu(esYo, 'Te ganó ', 'Le ganó ') + (nem.g ? nem.p + ' de ' + (nem.g + nem.p) : nem.p === 2 ? 'las dos veces' : 'las ' + nem.p + ' veces'), nem.id]);
  const mv = D.mejorVic;
  if (mv) M.push([tuSu(esYo, 'Tu mejor victoria', 'Su mejor victoria'), mv.f.n, mv.f.k, !esYo && liga.yo && liga.yo.k === mv.f.k ? 'Eres tú.' + (mv.ev ? ' Fue en ' + corto(mv.ev) : '') : 'El ' + mv.f.pos + ' de la Temporada' + (mv.ev ? ', en ' + corto(mv.ev) : ''), mv.f.k]);
  const ce = D.cercano;
  if (ce) M.push([ce.arriba ? tuSu(esYo, 'El que tienes adelante', 'El que tiene adelante') : tuSu(esYo, 'El que te persigue', 'El que lo persigue'), ce.f.n, ce.f.k, 'Va ' + ce.f.pos + (D.rivs.some((x) => x.k === ce.f.k) ? '' : '. Todavía no se cruzan'), R.some((x) => x.id === ce.f.k) ? ce.f.k : '', ce.f.k]);
  // el clásico sale al cruzarse tres veces: mientras no haya, con quién va más cerca
  const casi = cla ? [] : D.rivs.filter((x) => x.g + x.p === 2);
  if (casi.length) M.push([tuSu(esYo, 'Tu clásico', 'Su clásico'), '', '', 'Sale al cruzarse tres veces. Con ' + (casi.length > 2 ? sinB(casi[0].n) + ' y otros ' + (casi.length - 1) : casi.map((x) => sinB(x.n)).join(' y ')) + tuSu(esYo, ' vas', casi.length > 1 ? ' van' : ' va') + ' dos', casi[0].id]);
  if (cla) M.push([tuSu(esYo, 'Tu clásico', 'Su clásico'), cla.n, cla.k, cla.g + ' a ' + cla.p + ' en ' + (cla.g + cla.p) + ' cruces', cla.id]);
  const act = M.find((x) => x[1] && x[4] === r.id && x[0] === marca) || M.find((x) => x[1] && x[4] && x[4] === r.id);
  const e1 = eloDe(liga, k), e2 = rf ? eloDe(liga, rf.k) : null;
  const F = [['Temporada', f.pos, rf && rf.pos, '#', 1], ['Tarjeta', f.ovr, rf && rf.ovr], ['Competitivo', scDe(liga, f), scDe(liga, rf)],
    ['ELO', e1 && e1.elo, e2 && e2.elo], ['Duelos que gana', wrDe(f), wrDe(rf), '%']];
  const ver = (v, s) => (!v ? '—' : s === '#' ? v + '.º' : coma(v) + (s ? ' %' : ''));
  const mas = () => { const c = fila.current; if (!c) return; const fin = c.scrollLeft + c.clientWidth >= c.scrollWidth - 4; c.scrollTo({ left: fin ? 0 : c.scrollLeft + c.clientWidth * 0.8, behavior: quieto() ? 'auto' : 'smooth' }); };
  const nr = sinB(r.n);
  // el marcador contra uno. Los más largos van escondidos: cambiar de rival no mueve lo de abajo
  const duelosCon = (q) => (D.du || []).filter(([, n]) => { const z = liga.quien(n); return (z ? z.k : 'n:' + sinB(n).toLowerCase()) === q.id; });
  const marcador = (q, M2) => { const n9 = sinB(q.n); return (<>
            <p className="pf-zms"><b className={q.g > q.p ? 'pf-gg' : undefined}>{q.g}</b><span>a</span><b className={q.p > q.g ? 'pf-gg' : undefined}>{q.p}</b></p>
            <h3>{q.g > q.p ? tuSu(esYo, 'Le ganas a ', 'Le gana a ') + n9 : q.p > q.g ? n9 + tuSu(esYo, ' te gana', ' le gana') : 'Van iguales con ' + n9}</h3>
            <ul>{M2.slice(-6).reverse().map(([n, , w], i) => { const e = E[n]; return <li key={i}><b>{w ? tuSu(esYo, 'Ganaste', 'Ganó') : tuSu(esYo, 'Perdiste', 'Perdió')}</b>{e ? ' en ' + nomEvento(liga, e) + (e.t ? ', ' + fechaL(e.t) : '') : ''}</li>; })}</ul></>); };
  const letras = (q) => duelosCon(q).slice(-6).reduce((t, [n]) => t + 26 + (E[n] ? nomEvento(liga, E[n]).length : 0), 3 * sinB(q.n).length);
  const largos = R.length > 1 ? R.map((q) => [q, letras(q)]).sort((a, b) => b[1] - a[1]).slice(0, 6).map((q) => q[0]) : [];
  // el fondo, partido en dos: su lado (su fondo si eligió uno; si no, su bandera) y el del rival (su bandera, o la escena del último cruce)
  const r2 = (liga.d && liga.d.r2) || '';
  const bx = (cc) => { const c = String(cc || '').toLowerCase(); return !/^[a-z]{2}$/.test(c) ? '' : r2 && BX.indexOf(c) >= 0 ? r2 + '/web/bx-' + c + '.webp' : '/banderas/g/' + c + '.webp'; };
  const ult = L.length ? E[L[L.length - 1][0]] : null;
  const b1 = urlDe(fondoPropio(fo, 'perfil', { cc: f.cc, sv: f.sv })) || bx(f.cc) || escena(liga, 'escena');
  const b2 = bx(rf && rf.cc) || (ult && escenaCel(ult.sv)) || escena(liga, 'escena');
  return (
    <section className="pf-zri" aria-label="Rivales">
      <div className="pf-zrb" aria-hidden="true">{b1 ? <Foto className="pf-zb1" src={b1} /> : null}{b2 ? <Foto className="pf-zb2" src={b2} /> : null}</div>
      <div className="pf-an">
      <div className="pf-zcb"><h2>{tuSu(esYo, 'Tus rivales', 'Sus rivales')}</h2>
        <p>{esYo ? 'Tú' : limpio(f.n)} y los demás: {D.rivs.length} en uno contra uno. Toca uno y míralos.</p></div>
      <div className="pf-zrw">
        {M.length ? (
          <div className="pf-zrv" role="group" aria-label="Los que marcan">
            {M.map(([t, n, kk, d, id, va]) => (
              <button key={t} type="button" aria-pressed={id && n ? !!act && act[0] === t : undefined} onClick={() => { setMarca(t); if (id && elegir(id)) return; if (va || (id && kk)) ir('r/' + encodeURIComponent(va || kk)); }}>
                {n ? <CaraN liga={liga} k={kk} n={n} /> : <i className="pf-gr">2/3</i>}<span><small>{t}</small>{n ? <b>{sinB(n)}</b> : null}{d}</span></button>
            ))}
          </div>
        ) : null}
        <div className="pf-zvs" aria-live="polite" ref={caja}>
          <div className="pf-zy1"><Tj liga={liga} k={k} carta="temporada" /></div>
          <div className="pf-zmk">{marcador(r, L)}
            {largos.length ? <Medida al={(h) => { if (caja.current) caja.current.style.setProperty('--zm', h + 'px'); }} style={{ '--zm': '0px' }} otras={largos.map((q) => <div key={q.id} className="pf-zmk">{marcador(q, duelosCon(q))}</div>)} /> : null}
          </div>
          <div className="pf-zy2">
            {rf && liga.cartaUrl(rf.k, 'temporada') ? <Tj liga={liga} k={rf.k} carta="temporada" />
              : <div className="pf-zsc"><b className="pf-gr">{nr}</b><span>Todavía no tiene tarjeta</span></div>}
          </div>
          <div className="pf-zda">
            <dl>
              <div className="pf-hd"><dd>{esYo ? 'Tú' : limpio(f.n)}</dd><dt /><dd>{nr}</dd></div>
              {F.map(([t, a, b, s, m]) => {
                const x = Number(a) || 0, y = Number(b) || 0;
                return <div key={t}><dd className={x && y && (m ? x < y : x > y) ? 'pf-g' : undefined}>{ver(x, s)}</dd><dt>{t}</dt><dd className={x && y && (m ? y < x : y > x) ? 'pf-g' : undefined}>{ver(y, s)}</dd></div>;
              })}
            </dl>
            <button type="button" className="pf-lk" style={r.k ? undefined : { visibility: 'hidden' }} onClick={() => ir('r/' + encodeURIComponent(r.k))}>Ver su perfil</button>
          </div>
        </div>
      </div>
      <div className="pf-zcs" role="group" aria-label="Elige un rival" ref={fila}>
        {R.map((x, i) => <button key={x.id} type="button" aria-pressed={i === riv} onClick={() => setRiv(i)}><CaraN liga={liga} k={x.k} n={x.n} /><span>{sinB(x.n)}</span></button>)}
      </div>
      {R.length > 6 ? <button type="button" className="pf-zcf" aria-label="Ver más rivales" onClick={mas}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M8 4l8 8-8 8" /></svg></button> : null}
      </div>
    </section>
  );
}

/* ───────── la página ───────── */
export default function PerfilRapero({ liga, k: k0, ruta, ir }) {
  const mio0 = !!(ruta && ruta.mio);
  const [sob, setSob] = useState(null);
  usarCss('n-perfiles', css);
  const P = usePerfiles();
  const dc = (typeof window !== 'undefined' && window.DC) || null;
  const k = claveDe(liga, k0, P);
  const f0 = liga.T[k] || (P && P.p && P.p[k] && P.p[k].f) || filaDeCuenta(dc, k);
  // (de perfil.jsx) en tu perfil y fuera de la tabla, las tarjetas de tu cuenta se suman a las del perfil
  const f = !liga.T[k] && dc && dc.clave === k && Array.isArray(dc.cs) && dc.cs.length && f0
    ? Object.assign({}, f0, { c: [...new Set([...(f0.c || []), ...dc.cs])] }) : f0;
  liga.fuera(f);
  const esYo = !!((dc && dc.clave === k) || (liga.yo && liga.yo.k === k));
  const p = (P && P.p && P.p[k]) || null;
  const E = P && P.e;
  const ex = usePerfilExtra(k);
  const D = useMemo(() => datosV10(liga, k, f || {}, p, E), [liga, k, f, p, E]);
  const raiz = useRef(null);
  useEffect(() => { if (raiz.current) vigilar(raiz.current); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [k]);
  useEffect(() => { if (f) document.title = limpio(f.n) + ' · Under Legends'; }, [f]);
  if (!f) {
    if (P === false) return <div className="pf-cta"><div className="pf-an pf-zna0"><Vacio titulo="No pude cargar este perfil" texto="Revisa tu conexión y prueba de nuevo." boton={{ texto: 'Reintentar', onClick: () => location.reload() }} /></div></div>;
    if (!P) return <div className="pf-cta"><div className="pf-an pf-zna0" role="status">Cargando…</div></div>;
    return <div className="pf-cta"><div className="pf-an pf-zna0"><Vacio titulo="Ese perfil no está en la Liga" texto="Puede que el enlace esté mal escrito, o que todavía no haya competido." boton={{ texto: 'Ir al Ranking', onClick: () => ir('ranking') }} /></div></div>;
  }
  const cs = ORDEN.filter((c) => (f.c || []).includes(c) && liga.cartaUrl(k, c));
  // «Tu perfil», dentro de Tu cuenta: la misma página con la portada de la cuenta (¿Cómo vas? adentro, editar, cambiar tarjeta)
  const mio = mio0 && esYo;
  // una sola noche o ninguna: la versión corta (perfiles_poco.jsx). «Tu perfil» se queda con la de siempre
  const poco = !mio && !f.solo && !!P && D.evs.length <= 1;
  return (
    <div className={cl('pf-cta', mio && 'pf-mio', poco && 'pf-poco')} ref={raiz}>
      <CopasDefs />
      <Cabeza liga={liga} k={k} f={f} p={p} E={E} D={D} ex={ex} dc={dc} esYo={esYo} mio={mio} poco={poco} ir={ir} alSobre={(q) => setSob({ q })} />
      {f.solo ? (
        <section className="pf-zcu0"><div className="pf-an"><p className="pf-zna0">{tuSu(esYo, 'No competiste en eventos esta temporada: estás en la Liga por tu rol.', 'No compitió en eventos esta temporada: está en la Liga por su rol.')}</p></div></section>
      ) : (
        <PorPartes key={k}>
          {mio ? null : <ComoVa liga={liga} k={k} f={f} p={p} esYo={esYo} poco={poco} ir={ir} />}
          <Numeros liga={liga} k={k} f={f} p={p} D={D} cs={cs} esYo={esYo} poco={poco} ir={ir} />
          {P && !poco ? <Momentos liga={liga} k={k} f={f} p={p} D={D} esYo={esYo} ir={ir} /> : null}
          {P === false ? <div className="pf-an pf-zna0"><Vacio titulo="No pude cargar su historial" texto="Lo demás del perfil sale cuando vuelva la conexión." /></div>
            : !P ? <div className="pf-an pf-zna0" role="status">Cargando…</div> : poco ? <Poco key={k} dc={dc} liga={liga} k={k} f={f} p={p} P={P} D={D} esYo={esYo} ir={ir} /> : [
                <Record key="rec" liga={liga} k={k} f={f} p={p} P={P} D={D} esYo={esYo} mio={mio} ir={ir} />,
                <Rivales key="riv" liga={liga} k={k} f={f} p={p} D={D} esYo={esYo} ir={ir} />,
                <Abajo key={'ab-' + k} liga={liga} k={k} f={f} p={p} D={D} dc={dc} esYo={esYo} mio={mio} sob={sob} ir={ir} compartir={<Compartir ruta={'r/' + encodeURIComponent(k)} texto={limpio(f.n) + ' en Under Legends'} />} tab0={(ruta && ruta.partes && ruta.partes[1]) || ''} />,
              ]}
        </PorPartes>
      )}
    </div>
  );
}
