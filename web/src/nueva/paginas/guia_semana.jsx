// «Lo que cambia cada semana», dibujado: cada cosa con lo que está pasando esta semana de verdad (`liga.d.mult`, `mis`,
// `rivales`). ⚠️ El dibujo que no tiene con qué no sale; el texto queda siempre. El texto largo, el del buscador, es SEMANA.
import { useMemo, useState } from 'react';
import { num, siglaDe } from '../../liga.js';
import { Cara } from '../piezas.jsx';
import { SEMANA } from './guia_textos.jsx';
import { quienCon } from './guia_util.jsx';

const xs = (m) => '×' + String(m).replace('.', ',');
const LETRAS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'];
const Puntitos = ({ n, m }) => <ol className="gd-pp" aria-hidden="true">{Array.from({ length: m }, (_, i) => <li key={i} className={i < n ? 'si' : undefined} />)}</ol>;

/** `{lun: [[dibujo, texto], …], …}` con lo de esta semana */
function dibujos(liga) {
  const d = liga.d, M = d.mult || {}, mm = M.sv || {}, r2 = d.r2 ? d.r2 + '/web/' : '';
  const L = (sv) => <img src={liga.logo(sv)} alt="" loading="lazy" />;
  const K = (x) => <img src={r2 + 'k-' + x + '.webp'} alt="" loading="lazy" />;
  const sg = (sv) => siglaDe(sv);
  const mio = (liga.yo && liga.yo.sv) || '';
  const pts = (sv) => (liga.svs[sv] || {}).pts || 0;

  // el sorteo: uno por cada número que salió, del más alto al más bajo
  const val = Array.from(new Set(Object.values(mm))).sort((a, b) => b - a);
  const cinco = (val.length > 5 ? val.slice(0, 4).concat(val[val.length - 1]) : val).map((v) => [Object.keys(mm).filter((s) => mm[s] === v && liga.logo(s)).sort((a, b) => pts(b) - pts(a))[0], v]).filter((x) => x[0]);
  const mult = cinco.length > 2 ? <ul className="gd gd-mu">{cinco.map(([s, v]) => <li key={s}>{L(s)}<b className="gr" style={{ '--h': v / cinco[0][1] }}>{xs(v)}</b><span>{sg(s)}</span></li>)}</ul> : null;

  const mis = (((d.mis || {}).lista) || []).slice(0, 5);
  const nMis = (it) => {
    const n = it.m || 1, c = (LETRAS[n] || n) + ' ';
    if (it.id === 'multi' && val.length) return [<b className="gr" key="b">{xs(val[0])}</b>, 'En el más alto'];
    if (it.q === 'caza') return [<Cara key="c" n={it.x} t={0} />, 'Gánale a ' + it.x];
    if (it.q === 'dorado') return [L(it.sv), 'Evento dorado'];
    if (it.q === 'eventos') return [<b className="gr" key="b">{n}</b>, c + (n === 1 ? 'evento' : 'eventos')];
    if (it.q === 'podios') return [<b className="gr" key="b">{n}</b>, c + (n === 1 ? 'podio' : 'podios')];
    if (it.q === 'duelos') return [<b className="gr" key="b">{n}</b>, c + (n === 1 ? 'duelo' : 'duelos')];
    return [<b className="gr" key="b">{n}</b>, String(it.t || '').split(' ').slice(0, 3).join(' ')];
  };
  const misD = mis.length === 5 ? <ul className="gd gd-mi">{mis.map((it) => { const [a, t] = nMis(it); return <li key={it.id} className={it.q === 'dorado' ? 'or' : undefined}><i>{a}</i><b className="gr">{num(it.p || 0)}</b><span>{t}</span></li>; })}</ul> : null;
  const suma = mis.reduce((a, it) => a + (it.p || 0), 0) + ((d.mis || {}).bono || 0);

  const va = M.meta_va || {}, me = M.metas || {};
  const mt = (mio && me[mio] && va[mio] ? mio : '') || Object.keys(me).filter((s) => me[s] && me[s] < 60 && va[s] && va[s] <= me[s] && liga.logo(s)).sort((a, b) => va[b] / me[b] - va[a] / me[a])[0];
  const meta = mt ? <div className="gd gd-me">{L(mt)}<p className="gr"><b>{va[mt]}</b> de {me[mt]}</p><Puntitos n={Math.min(va[mt], me[mt])} m={Math.min(me[mt], 80)} /></div> : null;

  const D = M.dorado, ini = M.ini ? new Date(M.ini) : null;
  const dias = D && ini ? Array.from({ length: 7 }, (_, i) => new Date(ini.getTime() + i * 864e5)) : [];
  // `ini` es el lunes a las 11 AM; el dorado empieza a medianoche de su día
  const iD = D && ini ? Math.floor((Date.parse(D.desde) + 11 * 36e5 - ini.getTime()) / 864e5) : -1;
  const dorado = iD >= 0 && iD < 7 && liga.logo(D.sv) ? <ol className="gd gd-do">{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => <li key={i} className={i === iD ? 'or' : undefined}><b>{x}</b>{i === iD ? <>{L(D.sv)}<em className="gr">×3</em></> : <span>{dias[i].getUTCDate()}</span>}</li>)}</ol> : null;

  const pares = ((M.guerra || {}).pares || []).filter((p) => liga.logo(p[0]) && liga.logo(p[1]));
  const g = pares.find((p) => p.includes(mio)) || pares[0];
  const guerra = g ? <div className="gd gd-gu"><figure>{L(g[0])}<figcaption>{sg(g[0])}</figcaption></figure><b className="gr">contra</b><figure>{L(g[1])}<figcaption>{sg(g[1])}</figcaption></figure></div> : null;
  const copa = M.copa && M.copa.org ? <div className="gd gd-co"><img src={r2 + 'po-org.webp'} alt="" loading="lazy" /><b className="gr">×2</b><span>Esta semana la organiza <strong>{M.copa.org}</strong></span></div> : null;
  const sm = M.semillero || {}, ns = sm.nuevos || {}, gs = sm.gente || {}, gn = sm.gana && ns[sm.gana] ? sm.gana : '';
  const semi = gn && gs[gn] ? <div className="gd gd-me">{L(gn)}<p className="gr"><b>{ns[gn]}</b> {ns[gn] === 1 ? 'nuevo' : 'nuevos'} de {gs[gn]}</p><Puntitos n={ns[gn]} m={Math.min(gs[gn], 80)} /></div> : null;

  const tres = Object.values(liga.svs).filter((s) => s.tier === 1 && liga.logo(s.sv)).sort((a, b) => (b.pts || 0) - (a.pts || 0)).slice(0, 3);
  const bonos = tres.length === 3 ? <ul className="gd gd-bo"><li><i className="ds"><b>1.º</b><b>2.º</b></i><b className="gr">×1,5</b><span>2.º evento en 7 días</span></li><li><i>{tres.map((s) => <img key={s.sv} src={liga.logo(s.sv)} alt="" loading="lazy" />)}</i><b className="gr">+1.500</b><span>En 3 servidores</span></li><li><i className="ds"><b>L</b><b>J</b><b>S</b></i><b className="gr">+1.000</b><span>En 3 días</span></li></ul> : null;
  const yo = liga.yo && liga.yo.k;
  const riv = Object.values(d.rivales || {}).map((o) => Object.entries(o || {})).filter((o) => o.length === 2 && o.every(([k]) => liga.T[k]));
  const peso = (o) => (o.some(([k]) => k === yo) ? 100 : 0) + Math.min(o[0][1], o[1][1]) * 3 + o[0][1] + o[1][1];
  const cl = riv.sort((a, b) => peso(b) - peso(a))[0];
  const clasico = cl ? <div className="gd gd-gu gd-cl"><figure><Cara k={cl[0][0]} t={0} /><figcaption>{liga.nombreDe(cl[0][0], '')}</figcaption></figure><b className="gr">{cl[0][1]} a {cl[1][1]}</b><figure><Cara k={cl[1][0]} t={0} /><figcaption>{liga.nombreDe(cl[1][0], '')}</figcaption></figure></div> : null;
  const prem = r2 ? <ul className="gd gd-pr"><li>{K('insignia-oro')}<span>La figura</span></li><li>{K('insignia-premium')}<span>La revelación</span></li><li><i className="mira" /><span>El cazador</span></li><li><i className="gd-gn"><Puntitos n={4} m={4} /></i><span>El servidor</span></li></ul> : null;
  const kT = quienCon(liga, 'temporada');
  const pase = r2 && kT ? <ol className="gd gd-ps">{[['1', <img className="tj" key="t" src={liga.cartaUrl(kT, 'temporada', true)} alt="" loading="lazy" />, 'Tarjeta'], ['5', K('insignia-oro'), 'Insignia'], ['10', <em key="e">De la casa</em>, 'Título'], ['35', K('drop'), 'Drop'], ['50', K('caja'), 'Caja']].map((x) => <li key={x[0]}><i>{x[1]}</i><b className="gr">{x[0]}</b><span>{x[2]}</span></li>)}</ol> : null;
  const ins = r2 ? <ul className="gd gd-pr gd-in">{['Debut', 'Podio', 'Campeón', 'Racha'].map((x, i) => <li key={x} className={i > 1 ? 'no' : undefined}>{K(i % 2 ? 'insignia-premium' : 'insignia-oro')}<span>{x}</span></li>)}</ul> : null;
  const elo = <ol className="gd gd-el">{[['Hierro', '#7c818b'], ['Jade', '#1f9a68'], ['Zafiro', '#2f62d8'], ['Rubí', '#d3223c'], ['Diamante', '#1590bd'], ['Mítico', '#7b3fd1']].map((x, i) => <li key={x[0]} style={{ '--c': x[1], '--n': i }}><i /><span>{x[0]}</span></li>)}</ol>;
  return {
    lun: [[mult, 'Cada lunes se sortea un número por servidor. Esa semana multiplica los puntos de Temporada de sus eventos, hasta ×5.' + (mult ? ' Así salieron esta vez.' : '')],
      [misD, 'Cinco por semana para tu Temporada. ' + (misD ? 'Si las cumples todas son ' + num(suma) + '. ' : '') + 'Aparte te toca una presa, un rapero sólo para ti: 600 más. Están en el Pase Rapero.'],
      [elo, 'Tu piedra sale de tu ELO: a quién le ganas y con quién pierdes uno contra uno. Cada una tiene I, II y III. La primera vez que llegas a una cobras Puntos de Tienda.'],
      [meta, 'Cada servidor recibe una meta de gente distinta en sus eventos: un 10 % más que su promedio. Si la junta, todos los que compitieron ahí suman +10 %.']],
    sem: [[dorado, 'Desde un día sorteado, el primer evento de un servidor vale ×3 encima de su multiplicador. Se sabe desde el lunes.'],
      [guerra, 'Los servidores se enfrentan de a dos. Gana el que más puntos hace por persona en sus eventos, y la semana siguiente lleva ×1,5.'],
      [copa, 'Para quien organiza. Cada evento de 8 o más le suma la gente que juntó. El primero de la semana organiza la Copa de la siguiente, y su próximo evento vale ×2. No es la Copa de 32.'],
      [semi, 'Gana el servidor que más gente nueva trae en proporción a su gente, con 3 como mínimo. Lleva ×1,5 la semana siguiente.']],
    com: [[bonos, 'Tu segundo evento de la temporada vale ×1,5 si lo haces dentro de los 7 días del primero. Los otros dos se pueden ganar cada semana. El Competitivo no cambia.'],
      [clasico, 'Dos que se cruzan en un duelo en su tercer evento o más son un Clásico: el que gana suma +10 % en ese evento. Las rivalidades no se borran con la temporada.'],
      [prem, 'Al cerrar la semana: quien más puntos hizo, el mejor de los que debutaron, quien más cazó en Se busca y el servidor que más gente movió. Las dos primeras dan insignia.']],
    tem: [[pase, '50 niveles por temporada, para los miembros de DRA. Las Tareas dan XP, la XP te sube, y cada nivel paga Puntos de Tienda. El primero da tu tarjeta de Temporada.'],
      [ins, 'Lo que te ganaste, para siempre: debut, podio, campeón, racha, duelos y Se busca. Están en tu perfil, junto con las que te faltan.'],
      [<div className="gd gd-ti" key="ti"><p><b>📣</b><span>Se anuncia</span></p><i><b className="gr">12 h</b></i><p><b className="gr">+10 %</b><span>El evento</span></p></div>, 'Los eventos que se anuncian con 12 horas o más llevan 📣 en «Lo que viene» y en el calendario. Competir en uno te da +10 % de puntos.']],
  };
}

export function Semana({ liga, pide }) {
  const D = useMemo(() => dibujos(liga), [liga]);
  const [sel, setSel] = useState({});
  // lo que pidió el buscador manda hasta que se toca otra cosa
  const de = (k) => (sel[k] != null && (!pide || pide.v[0] !== k || sel.t === pide.t) ? sel[k] : pide && pide.v[0] === k ? pide.v[1] : 0);
  return (
    <>
      <div className="gu-t"><h2 className="gr">Lo que cambia cada semana</h2><p>La semana arranca el lunes a las 11 AM, hora del este. Toca algo para ver cómo funciona.</p></div>
      <div className="gu-ca" id="guca">{Object.keys(SEMANA).map((k) => (
        <section key={k} className={'gu-cr1 c-' + k}><h3 className="gr">{SEMANA[k][0]}</h3><small>{SEMANA[k][1]}</small>
          <div className="gu-ct" role="group" aria-label={SEMANA[k][0]}>{SEMANA[k][2].map((x, i) => <button key={x[0]} type="button" aria-pressed={i === de(k)} onClick={() => setSel((s) => Object.assign({}, s, { [k]: i, t: pide ? pide.t : 0 }))}><b className={'gr' + (x[1].length > 4 ? ' la' : '')}>{x[1]}</b><span>{x[0]}</span></button>)}</div>
          <div className="gu-cd" aria-live="polite">{SEMANA[k][2].map((x, i) => <div key={x[0]} className={i === de(k) ? 'on' : undefined}>{D[k][i][0]}<p><strong>{x[0]}.</strong> {D[k][i][1]}</p></div>)}</div>
        </section>
      ))}</div>
    </>
  );
}
