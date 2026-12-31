// LOS DROPS, COMO EN LA MAQUETA (`#/pase/drops`): los que te esperan, cómo ganas uno hoy (el del día y los tres por
// moverte), qué trae cada uno con sus porcentajes, los más raros y lo último que abriste.
//
// ⚠️ SE ABREN CON LAS APERTURAS NUEVAS (`../aperturas/`, por `abrirConEscenario()` de web/src/drops.jsx): una historia al azar cada vez.
// Con más de diez se pueden abrir todos de una (Dlx, 30/12/2026); sin 3D en el aparato, eso lo hace `VariosDrops`.
// ⚠️ LOS PORCENTAJES SALEN DEL SERVIDOR (`rarezas` y `rarezas_nido` de `/api/avisos/drops`); sin cuenta no llegan, y se
// muestran los que hoy usa (`BASE`, copia de DROP_RAREZAS y NIDO_RAREZAS de bot/avisos.js).
// ⚠️ El drop del día se abre en el acto (`/api/avisos/pase-dia`): no queda guardado para después.
import { useEffect, useRef, useState } from 'react';
import { COFRES, abrirConEscenario, abrirReal, abrirVarios, calentarApertura, pedirDrops, useDrops } from '../../drops.jsx';
import { num } from '../../liga.js';
import { pedirPase } from '../../pase.js';
import { Boton } from '../piezas.jsx';
import { AltoFijo } from '../alto.jsx';
import VariosDrops, { DE_A } from './pase_drops_varios.jsx';
import { W, img } from './pase_util.jsx';
import { RAREZAS, entrar } from './tienda_util.jsx';

const mil = (n) => num(Math.round(Number(n) || 0));
const COL = ['#c3cad6', '#29B298', '#A976FF', '#FF5C9C', '#F5C542', '#BFF4FF'];
const REP = [375, 1000, 2500, 6250, 15000, 25000];
const BASE = { drop: [5300, 2900, 1420, 300, 80, 0], nido: [0, 5000, 3000, 1300, 400, 300] };
const PASOS = { jugo: 'Compite en un evento', cm: 'Comenta una publicación', fel: 'Felicita a alguien', voto: 'Vota o apuesta', tarea: 'Haz una Tarea del Pase', promo: 'Mira una promo o sigue a alguien' };
const DS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const Ve = ({ liga, k }) => <img className="ps-ve" src={img(liga, 'dr-' + k)} alt="" width="300" height="300" loading="lazy" />;

/** Qué es cada cerrado: su tipo o, si no viene, lo que dice su origen */
function queEs(x) {
  const o = String(x.origen || '');
  let tipo = x.tipo, t = x.cofre;
  const m = /^cofre5:(\d+):/.exec(o);
  if (!tipo) tipo = /^star:/.test(o) ? 'star' : /^nido:/.test(o) ? 'nido' : m ? 'cofre' : 'drop';
  if (tipo === 'cofre' && (t == null || t === '')) t = m ? Number(m[1]) : 0;
  return Object.assign({}, x, { tipo, cofre: t });
}
const dib = (x) => (x.tipo === 'cofre' ? 'c' + Math.max(0, Math.min(4, Number(x.cofre) || 0)) : x.tipo);
const llama = (x) => (x.tipo === 'star' ? 'Star Dragon' : x.tipo === 'nido' ? 'Nido' : x.tipo === 'cofre' ? COFRES[x.cofre] || 'Cofre' : 'Dragón Drop');
const deDonde = (x) => { const o = String(x.origen || ''); return /star:pdia/.test(o) ? 'El del domingo' : /^pdia/.test(o) ? 'El del día' : /merito/.test(o) ? 'Por ganar' : /examen/.test(o) ? 'Por el examen' : /redes/.test(o) ? 'Por seguir las redes' : /pase|pniv/.test(o) ? 'Del Pase' : /^treg|^tdia/.test(o) ? 'De la Tienda' : /dia/.test(o) ? 'Por moverte' : x.tipo === 'drop' ? 'Para abrir' : llama(x); };
/** Los porcentajes de cada clase, por rareza. El Star Dragon sale de Épico para arriba: lo de abajo se junta ahí */
function porc(L, desde = 0) {
  const t = L.reduce((a, x) => a + x, 0) || 1, P = [0, 1, 2, 3, 4, 5].map((i) => (100 * (L[i] || 0)) / t);
  if (desde) { for (let i = 0; i < desde; i += 1) { P[desde] += P[i]; P[i] = 0; } }
  return P.map((x) => Math.round(x * 10) / 10);
}

export function Drops({ liga, dc, M, ir, bajar }) {
  const D = useDrops(dc);
  const caja = useRef(null), va = useRef(false), hechos = useRef(new Set());
  const [, setN] = useState(0);
  const [ocup, setOcup] = useState('');
  const [msg, setMsg] = useState('');
  const [ult, setUlt] = useState(null);
  const [cl, setCl] = useState('drop');
  const [ra, setRa] = useState(1);
  const { P, miembro } = M;
  const con = !!dc && !!D;
  const cer = con ? (D.cerrados || []).filter((x) => x && !hechos.current.has(x.id)).map(queEs) : [];
  const traba = (x) => con && D.miembro === false && /merito/.test(String((x && x.origen) || ''));
  const c = cer.length, dia = P && P.dia, hoyYa = !!(dia && dia.ya), i0 = dia ? dia.i : -1;
  const pasos = (con && D.dia && D.dia.pasos) || 0, hechosDia = (con && D.dia && D.dia.hechos) || [], marcas = (con && D.dia && D.dia.drops) || [1, 3, 6];
  useEffect(() => { if (c) calentarApertura(); }, [c > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const abre = (cual, item, pide, fin, mas) => {
    if (va.current) return;
    va.current = true; setOcup(cual); setMsg('');
    abrirConEscenario(caja.current, item, pide, (R) => { va.current = false; setOcup(''); setN((n) => n + 1); pedirDrops(); fin && fin(R); }, { cofres: con ? D.cofres : null, ...mas })
      .catch(() => { va.current = false; setOcup(''); setMsg('No se pudo abrir. Prueba otra vez.'); });
  };
  const pideUno = (id, m) => abrirReal(id, m).then((j) => { if (j && j.ok) { hechos.current.add(id); setUlt(j); } return j; });
  const varios = (ids) => abrirVarios(ids).then((v) => { (v || []).forEach((j, i) => { if (j && j.ok) hechos.current.add(ids[i]); }); return v; });
  const abrir = () => {
    const x = cer.filter((y) => !traba(y));
    if (!x.length) { setMsg('Lo ganaste compitiendo: se abre cuando verifiques tu cuenta. Queda guardado.'); return; }
    abre('uno', x, pideUno, null, { elegido: true, varios });
  };
  // con más de diez, también todos de una. `lote`: los mismos, en la ventana de siempre, para el aparato que no dibuja en 3D
  const [lote, setLote] = useState(null);
  const todos = cer.filter((x) => !traba(x));
  const abrirTodos = () => abre('todos', todos, pideUno, (R) => { const n = ((R && R.abiertos) || []).reduce((a, j) => a + [j].concat(j.premios || []).filter((p) => p && (p.pieza || p.titulo)).length, 0); if (R && (n || R.puntos)) setUlt({ puntos: R.puntos, cosas: n }); },
    { todos: true, varios, sin3D: () => { va.current = false; setOcup(''); setLote(todos.filter((x) => x.tipo !== 'cofre')); } });
  const abrirHoy = () => {
    if (!dia || hoyYa) return;
    const o = (dia.star ? 'star:' : '') + 'pdia:' + dia.dia;
    abre('hoy', { id: 'pdia:' + dia.dia, tipo: dia.star ? 'star' : 'drop', min: dia.star ? 2 : 0, origen: o },
      () => (W.conCuenta ? W.conCuenta('/api/avisos/pase-dia', {}).catch(() => null) : Promise.resolve(null)).then((j) => { if (j && j.ok) setUlt(j); return j; }), () => pedirPase());
  };
  // con muchos, uno de cada clase y cuántos hay
  const grupos = (() => {
    if (c < 6) return cer.map((x) => [x, deDonde(x)]);
    const G = {};
    cer.forEach((x) => { const k = dib(x); (G[k] = G[k] || { x, n: 0 }).n += 1; });
    return Object.values(G).slice(0, 4).map(({ x, n }) => [x, n + ' × ' + llama(x)]);
  })();
  const pesos = { drop: con && D.rarezas ? D.rarezas.map((x) => x[1]) : BASE.drop, nido: con && D.rarezas_nido ? D.rarezas_nido.map((x) => x[1]) : BASE.nido };
  // qué trae cada uno: los otros dos van escondidos y sin dibujos, para guardar el alto del más largo
  const DICE = { drop: 'El de todos los días. Como mucho en cinco te sale una pieza o un título.', star: 'Nunca trae menos que un Épico, y siempre una pieza o un título.', nido: 'El 30 % de las veces se parte en dos, cuatro u ocho. Al menos uno trae una pieza o un título.' };
  const tabla = (k, hueco) => { const PR = k === 'star' ? porc(pesos.drop, 2) : porc(pesos[k]); return RAREZAS.map((r, i) => <li key={r} className={PR[i] ? '' : 'no'} style={{ '--r': COL[i] }}><span>{hueco ? null : <Ve liga={liga} k={'r' + i} />}</span><b className="gr">{PR[i] ? String(PR[i]).replace('.', ',') + ' %' : 'No sale'}</b><h3>{r}</h3><p>Repetido: {mil(REP[i])} Puntos</p></li>); };
  const gar = (con && D.garantia) || 120, sin = (con && D.sin) || 0;
  const cf = (i) => { const q = con && (D.cofres || [])[i]; return { n: (q && q.n) || COFRES[i], p: (q && q.puntos) || [0, 1000, 2000, 5000, 10000][i] }; };
  const RAROS = [
    ['Star Dragon', 'El del domingo', 'Si abriste los seis de la semana, el domingo sale este. Empieza en Épico: de ahí para arriba.', 'star'],
    ['Nido', 'El único con premio Dragón', 'Puede partirse en dos, cuatro u ocho, todos iguales.', 'nido'],
    [cf(1).n, 'Un Épico y tres drops más', 'Y ' + mil(cf(1).p) + ' Puntos. Es un premio del Pase.', 'c1'], [cf(2).n, 'Tres Épicos seguros', 'Y ' + mil(cf(2).p) + ' Puntos. Es un premio por ganar.', 'c2'],
    [cf(3).n, 'Un Legendario seguro', 'Y ' + mil(cf(3).p) + ' Puntos. Es un premio por ganar.', 'c3'], [cf(4).n, 'Un Nido y tres Épicos', 'Y ' + mil(cf(4).p) + ' Puntos. Es el más grande que hay, y se gana.', 'c4'],
  ];
  const ab = (con && D.abiertos) || [], sem = con && D.semana, lleva = sem ? Math.min(sem.cobrado, sem.de) : 0, tope = sem ? sem.de : 10000;
  const tit = con && D.titulos ? D.titulos : { 2: ['Lengua de Fuego', 'Garra Dorada'], 3: ['Aliento de Dragón'], 4: ['Corona de Escamas'], 5: ['Dragón de Diamante'] };
  const titL = Object.keys(tit).flatMap((r) => [].concat(tit[r]).map((t) => [t, Number(r)]));
  const CLASES = [['drop', 'Dragón Drop'], ['star', 'Star Dragon'], ['nido', 'Nido']];
  const deMi = (cual) => ( // el de la portada es grande; el de la semana, chico
    !dc ? <Boton tono="n" chico onClick={entrar}>Entrar</Boton> : !miembro ? <Boton tono="n" chico onClick={() => ir('cuenta/verificar')}>Verificarme</Boton>
    : dia ? <Boton tono={cual} chico={cual === 'n'} data-f="hh" hecho={hoyYa} disabled={hoyYa} cargando={ocup === 'hoy'} onClick={abrirHoy}>{hoyYa ? 'El de hoy ya es tuyo' : 'Abrir el de hoy'}</Boton> : null);
  return (
    <>
      <section className="ps-h ps-dh" aria-labelledby="psd1" ref={caja}><img className="ps-fo" src={img(liga, 'ia-dragon-l')} alt="" /><div className="an">
        <h1 className="gr" id="psd1">Drops</h1><p className="ps-dw">Huevos de dragón, gratis. Cada uno trae algo de la Tienda, y nunca se abre dos veces igual.</p>
        <div className="ps-dq"><div className="ps-dt">
          <p className="ps-dn">{!dc ? 'Hay uno nuevo cada día.' : !D ? 'Buscando los tuyos.' : c ? <><b className="gr">{c}</b> <span>{c === 1 ? 'te espera' : 'te esperan'} para abrir</span></> : ab.length ? 'Los abriste todos.' : 'Tu primero está a un paso.'}</p>
          <div className="ps-ac">{!dc ? <Boton onClick={entrar}>Entrar y abrir uno</Boton> : c ? <Boton cargando={ocup === 'uno'} onClick={abrir}>{c === 1 ? 'Abrir mi drop' : c > DE_A ? 'Abrir uno' : 'Abrir mis ' + c}</Boton> : hoyYa ? <Boton tono="v" onClick={() => bajar('psdg')}>{pasos > 5 ? 'Ver cuándo hay más' : 'Ganar otro hoy'}</Boton> : null}
            {todos.length > DE_A ? <Boton tono="b" cargando={ocup === 'todos'} onClick={abrirTodos}>Abrir los {todos.length}</Boton> : null}
            {dc && !hoyYa ? deMi('v') : null}
            <p role="status">{msg ? <b>{msg}</b> : ult ? <><b>Te llevaste {ult.cosas > 1 ? ult.cosas + ' cosas nuevas' : ult.pieza ? '«' + ult.pieza.n + '»' : ult.titulo ? 'el título «' + ult.titulo + '»' : ult.puntos ? mil(ult.puntos) + ' Puntos' : 'un premio'}.</b> {ult.cosas || ult.pieza || ult.titulo || !ult.puntos ? 'Ya está en tu Inventario.' : ''}</> : !dc ? 'Entrar es gratis.' : c ? 'El color del huevo dice qué tan raro es.' : dia && !hoyYa ? 'Entras y es tuyo. Mañana hay otro.' : 'Mañana hay otro del día.'}</p></div>
        </div>
        <div className={'ps-dv dn' + Math.max(1, Math.min(5, grupos.length))} aria-hidden="true">{grupos.length ? grupos.map(([x, t]) => <span key={x.id}><Ve liga={liga} k={dib(x)} /><b>{t}</b></span>) : <span className={con && ab.length ? 'va0' : ''}><Ve liga={liga} k="drop" /><b>&nbsp;</b></span>}</div></div>
      </div></section>
      {lote ? <VariosDrops liga={liga} lote={lote} hecho={(id, j) => { hechos.current.add(id); setUlt(j); }} alCerrar={() => { setLote(null); pedirDrops(); }} /> : null}
      <section className="ps-dg" id="psdg" aria-labelledby="psd2"><div className="an"><h2 className="gr" id="psd2">Cómo ganas uno hoy</h2><div className="ps-dx">
        <div className="ps-d1"><h3 className="gr">Uno por entrar</h3><p>Cada día que entras te llevas un Dragón Drop. Si abres los seis, el domingo sale un Star Dragon seguro.</p>
          <ol>{DS.map((d, i) => { const t = i === i0 ? hoyYa : !!(dia && dia.semana && dia.semana[i]); return <li key={i} className={(t ? 'si' : '') + (i === i0 ? ' hoy' : '') + (i0 >= 0 && i < i0 && !t ? ' no' : '')}><span><Ve liga={liga} k={i === 6 ? 'star' : 'drop'} /></span><b>{i === i0 ? 'Hoy' : d}</b></li>; })}</ol>{deMi('n')}</div>
        <div className="ps-d2"><h3 className="gr">Tres más por moverte</h3><p>Haz cualquiera de estas seis. Ganas un drop con la primera, otro con la tercera y otro con la sexta.</p>
          <ol>{Object.keys(PASOS).map((k) => { const h = hechosDia.indexOf(k) >= 0; return <li key={k} className={h ? 'si' : ''}><b>{PASOS[k]}</b><span>{h ? <><i className="ps-ok" /><span className="ocu">Hecha</span></> : null}</span></li>; })}</ol>
          <div className="ps-dp"><span className="gr">{pasos} de 6</span><span className="ps-dc" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map((n) => <i key={n} className={n <= pasos ? 'si' : ''}>{marcas.includes(n) ? <Ve liga={liga} k="drop" /> : null}</i>)}</span></div></div>
      </div></div></section>
      <section className="ps-dr" aria-labelledby="psd3"><div className="an"><div className="ps-st"><h2 className="gr" id="psd3">Qué trae cada uno</h2><AltoFijo justo como="p" otras={CLASES.map(([k]) => DICE[k])}>{DICE[cl]}</AltoFijo></div>
        <div className="ps-cl gr ps-rt" role="group" aria-label="Qué drop mirar">{CLASES.map(([k, n]) => <button type="button" key={k} aria-pressed={cl === k} onClick={() => setCl(k)}>{n}</button>)}</div>
        <AltoFijo justo como="ol" className="ps-rz" otras={CLASES.map(([k]) => tabla(k, true))}>{tabla(cl)}</AltoFijo>
        <div className="ps-ga"><p><b>Como mucho en {gar} drops te sale el Legendario.</b> Si no te toca antes, el {gar} lo trae seguro.{con ? ' Llevas ' + sin + '.' : ''}</p><span className="ps-qb" aria-hidden="true"><i style={{ width: Math.min(100, (100 * sin) / gar) + '%' }} /></span><span className="gr">{sin} de {gar}</span></div>
      </div></section>
      <section className="ps-co" aria-labelledby="psd4"><div className="an"><div className="ps-st"><h2 className="gr" id="psd4">Los más raros</h2><p>No salen todos los días. Cada uno dice cómo se consigue.</p></div>
        <div className="ps-cl gr" role="group" aria-label="Los más raros">{RAROS.map((x, i) => <button type="button" key={x[3]} aria-pressed={i === ra} onClick={() => setRa(i)}>{x[0]}</button>)}</div>
        <div style={{ display: 'grid' }}>{RAROS.map((x, i) => <div key={x[3]} className="ps-cv" style={{ gridArea: '1/1', visibility: i === ra ? 'visible' : 'hidden' }} aria-hidden={i !== ra}><span className="ps-cd"><Ve liga={liga} k={x[3]} /></span><div><h3 className="gr">{x[0]}</h3><p className="ps-cx">{x[1]}</p><p>{x[2]}</p></div></div>)}</div>
      </div></section>
      <section className="ps-ul" aria-labelledby="psd5"><div className="an">
        <div className="ps-u1"><h2 className="gr" id="psd5">Tus últimos drops</h2>{ab.length ? <ul>{ab.slice(0, 4).map((x) => <li key={x.id} style={{ '--r': COL[x.rareza] }}><span><Ve liga={liga} k={'r' + Math.max(0, Math.min(5, x.rareza))} /></span><b>{RAREZAS[x.rareza] || ''}</b><span className="gr">{[].concat(x.piezas || [], x.titulo || []).join(' y ') || (x.puntos ? '+' + mil(x.puntos) + ' Puntos' : 'Una pieza')}</span></li>)}</ul>
          : <p>{dc ? 'Cuando abras el primero, aquí queda lo que te tocó.' : 'Entra y aquí queda todo lo que te toca.'}</p>}</div>
        <div className="ps-u2"><h3 className="gr">Si ya lo tenías</h3><b className="gr">Te paga</b><span className="ps-qb" aria-hidden="true"><i style={{ width: (100 * lleva) / tope + '%' }} /></span><p>{lleva >= tope ? 'Llegaste a ' + mil(tope) + ' Puntos. Hasta el lunes los drops pagan la mitad.' : 'Hasta ' + mil(tope) + ' Puntos por semana los drops pagan completo. Después, la mitad.' + (con && lleva ? ' Llevas ' + mil(lleva) + '.' : '')}</p></div>
        <div className="ps-u3"><h3 className="gr">Cinco títulos que sólo salen aquí</h3><ul>{titL.map(([t, r]) => <li key={t} style={{ '--r': COL[r] }}><b>«{t}»</b><span>{RAREZAS[r]}</span></li>)}</ul></div>
      </div></section>
    </>
  );
}
