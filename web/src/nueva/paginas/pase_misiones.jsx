// LAS MISIONES DE LA SEMANA, COMO EN LA MAQUETA (`#/pase/misiones`): las tres con su barra y su bono, el reto de todos, tu
// presa, quién te caza, los buscados, los que más suman en la temporada y en qué se diferencian de las Tareas.
//
// Los datos son los de hoy: `mis`, `mw` y `mult` del lobby (los cuenta el ciclo: bot/misiones.py). Copiado en chico de
// web/src/misiones.jsx, que dibuja con el CSS de hoy.
import { useEffect, useState } from 'react';
import { DIAS, limpio, num, utc } from '../../liga.js';
import { Boton, Cara, Tarjeta, Vacio } from '../piezas.jsx';
import { entrar } from './tienda_util.jsx';
import { cuenta, img } from './pase_util.jsx';

const mil = (n) => num(Math.round(Number(n) || 0));
const NIVEL = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
const TRES = ['facil', 'media', 'dificil'];
const yJunto = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs[0] || '');
const VECES = { 2: 'el doble', 3: 'el triple', 4: 'cuatro veces más', 5: 'cinco veces más' };

/** «6 d 11 h», «4 h 20 min» hasta el lunes */
function useFalta(fin) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) setAhora(Date.now()); }, 30000); return () => clearInterval(t); }, []);
  const m = Math.floor((utc(fin) - ahora) / 60000);
  if (!(m > 0)) return '';
  const d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24;
  return d ? d + ' d ' + h + ' h' : h + ' h ' + (m % 60) + ' min';
}

/** El título y la explicación de una misión, en palabras de la página nueva */
function dice(liga, x) {
  const nom = (sv) => (liga.svs && liga.svs[sv] && liga.svs[sv].nombre) || sv || '';
  const t = String(x.t || '').replace(/^Haz podio/, 'Llega al podio').replace(/^Juega/, 'Compite en')
    // el título va enorme: esta frase daba siete renglones en una laptop
    .replace(/servidor donde todavía no compet\S+.*$/, 'servidor nuevo para ti');
  if (x.q === 'multi') {
    const sv = (liga.d.mult && liga.d.mult.sv) || {}, m = Math.max(0, ...Object.values(sv).map(Number)), q = Object.keys(sv).filter((k) => Number(sv[k]) === m);
    if (q.length && m > 1) return ['Compite en un evento de ' + yJunto(q.slice(0, 3)).replace(/ y ([^ ]+)$/, ' o $1'), (q.length === 1 ? q[0] + ' es ' + nom(q[0]) + '. Esta semana es el servidor donde más valen los puntos: ' : 'Esta semana son los servidores donde más valen los puntos: ') + (VECES[m] || 'por ' + String(m).replace('.', ',')) + '.', 'Ver sus eventos'];
  }
  const P = { eventos: 'En cualquier servidor. Cuentan todos los de la semana.', podios: 'Podio es terminar entre los tres primeros.', duelos: 'Un duelo es uno contra uno, en cualquier evento.',
    paises: 'El país de cada uno es el de su perfil: un rival sin país no cuenta.', cuartos: 'Llegar más lejos también cuenta.', arriba1: 'Vale el rango que cada uno tenía el lunes. Sin letra, cuentas como E.',
    arriba2: 'Vale el rango que cada uno tenía el lunes. Sin letra, cuentas como E.', formato: 'Pandillas, dos contra dos o cualquier otra forma de competir.', nuevo: 'Uno en el que todavía no hayas competido.',
    chico: 'Uno de los servidores con menos eventos: cualquiera suyo de esta semana.', llego: 'En cualquier evento de la semana.' };
  return [t, P[x.q] || 'Cuentan los eventos de esta semana.', x.q === 'podios' || x.q === 'llego' || x.q === 'cuartos' ? 'Elegir un evento' : 'Ver qué hay hoy'];
}

export function Misiones({ liga, dc, M, ir }) {
  const MI = liga.d.mis;
  const re = useFalta(MI && MI.fin);
  if (!MI || !(MI.lista || []).length) return <section className="ps-h ps-mh"><img className="ps-fo" src={img(liga, 'ia-callejon')} alt="" /><div className="an"><h1 className="gr">Misiones</h1><Vacio titulo="Todavía no hay misiones" texto="Cambian cada lunes, son las mismas para todos y se cumplen compitiendo." /></div></section>;
  const yo = liga.yo, con = !!dc;
  const esYo = (raw) => !!yo && liga.esDe(raw, yo.k);
  const prog = MI.prog || {}, mk = Object.keys(prog).find(esYo), mio = (mk && prog[mk]) || [];
  const tres = MI.lista.map((x, i) => [x, i]).filter(([x]) => TRES.includes(x.n));
  const hechas = tres.map(([x, i]) => con && (mio[i] || 0) >= x.m), nh = hechas.filter(Boolean).length;
  const perf = tres.length === 3 ? Object.keys(prog).filter((q) => tres.every(([x, i]) => (prog[q] || [])[i] >= x.m)) : [];
  const quien = (raw) => liga.fila(raw);
  const deK = (raw) => { const f = quien(raw); return f && f.k; };
  const perfil = (raw) => { const k = deK(raw); if (k) ir('r/' + encodeURIComponent(k)); };
  const ext = MI.lista.map((x, i) => [x, i]).filter(([x]) => x.n === 'dorado' || x.n === 'writing');
  const ci = MI.lista.findIndex((x) => x.n === 'caza'), caza = MI.lista[ci], cazo = !!caza && con && (mio[ci] || 0) >= caza.m;
  const pre = MI.pre || {}, pk = Object.keys(pre).find(esYo), presa = pk ? pre[pk] : null;
  const pi = presa ? (MI.pis || {})[presa[0]] || [[], []] : [[], []];
  const dias = (pi[0] || []).map((d) => { const t = DIAS[(d + 1) % 7]; return t + (t.endsWith('s') ? '' : 's'); }), svs = pi[1] || [];
  const mecaza = Object.keys(pre).filter((q) => esYo(pre[q][0]));
  const mw = ((liga.d.mw && liga.d.mw.b) || []).slice().sort((a, b) => (a.e === 'cazado') - (b.e === 'cazado') || b.v - a.v).slice(0, 5);
  const tot = Object.entries(MI.total || {}).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 10), mx = tot.length ? tot[0][1] : 1;
  const fila = yo ? (liga.d.tabla || []).find((f) => f.k === yo.k) : null;
  const pos = fila && fila.pos, enTot = tot.some(([q]) => esYo(q));
  const Q = cuenta(M), n = Q.niv, lleno = Q.con && n >= M.N;
  const paga = MI.pre_p || 600;
  return (
    <>
      <section className="ps-h ps-mh" aria-labelledby="psm1"><img className="ps-fo" src={img(liga, 'ia-callejon')} alt="" /><div className="an ps-mg"><div><h1 className="gr" id="psm1">Misiones</h1><p>Compite, cúmplelas y sube puestos en el Ranking.</p></div>
        {re ? <div className="ps-re"><b className="gr" aria-hidden="true">{re}</b><span>Cambian el lunes a las 11 AM, hora del este</span></div> : null}</div>
      <div className="an ps-bo">
        {tres.map(([x, i], j) => {
          const [t, d, b] = dice(liga, x), h = hechas[j], v = Math.min(mio[i] || 0, x.m);
          return (
            <article key={x.id} className={'ps-b b' + j + (h ? ' he' : '')}><div className="ps-b0"><span>{NIVEL[x.n]}</span>{con ? <span>{v} de {x.m}</span> : null}</div><h2 className="gr">{t}</h2><p>{d}</p>
              <div className="ps-b1">{con ? <span className="ps-hu" aria-hidden="true">{Array.from({ length: Math.min(x.m, 8) }, (_, k) => <i key={k} className={k < v ? 'si' : ''} />)}</span> : null}<b className="gr">+{mil(x.p)}<small>puntos</small></b></div>
              {h ? <p className="ps-bh gr">Cumplida</p> : <Boton tono="n" chico onClick={() => ir('eventos')}>{b}</Boton>}</article>
          );
        })}
        {tres.length === 3 ? (
          <div className="ps-bn"><h3 className="gr">Las tres juntas: semana perfecta</h3><span className="ps-hu" aria-hidden="true">{hechas.map((x, i) => <i key={i} className={x ? 'si' : ''} />)}</span>
            <p>{!con ? 'Si cumples las tres hay un bono.' : nh === 3 ? 'La hiciste. El bono ya se sumó.' : nh ? 'Llevas ' + nh + ' de 3.' : 'Todavía no llevas ninguna.'}{perf.length && nh < 3 ? ' Esta semana ya la ' + (perf.length === 1 ? 'tiene ' : 'tienen ') + (perf.length < 4 ? yJunto(perf.map(limpio)) : perf.length + ' raperos') + '.' : ''}</p>
            {perf.length && deK(perf[0]) ? <Cara k={deK(perf[0])} t={0} /> : <span />}<b className="gr">+{mil(MI.bono)}<small>puntos</small></b></div>
        ) : null}
        {ext.map(([x, i]) => { const h = con && (mio[i] || 0) >= x.m; return (
          <div key={x.id} className="ps-bn"><h3 className="gr">{x.n === 'dorado' ? 'El evento dorado' : 'Writing Challenge'}</h3><span className="ps-hu" aria-hidden="true"><i className={h ? 'si' : ''} /></span>
            <p>{h ? 'Cumplida. ' : ''}{x.t}.</p>{x.sv && liga.logo(x.sv) ? <img src={liga.logo(x.sv)} alt="" width="64" height="64" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span />}<b className="gr">+{mil(x.p)}<small>puntos</small></b></div>); })}
      </div></section>
      <section className="ps-bu" aria-labelledby="psb1"><div className="an ps-bg">
        {caza ? (
          <article className="ps-w1"><div className="ps-wp">{deK(caza.x) ? <Tarjeta k={deK(caza.x)} /> : <Cara n={caza.x} t={0} />}</div><div><p className="ps-wl">Para todos</p><h2 className="gr" id="psb1">{caza.t}</h2><p>Es el reto de la semana, el mismo para toda la Liga. Un duelo es uno contra uno, en cualquier evento.</p>
            <div className="ps-wx"><b className="gr">+{mil(caza.p)}<small>puntos</small></b>{cazo ? <span className="ps-si gr">Cumplida</span> : deK(caza.x) ? <Boton chico onClick={() => perfil(caza.x)}>Ver dónde compite</Boton> : null}</div></div></article>
        ) : null}
        <article className="ps-w2"><div><p className="ps-wl">Sólo para ti</p><h3 className="gr">{presa ? (presa[1] ? 'Ya cazaste a ' : 'Tu presa es ') + limpio(presa[0]) : 'Tu presa'}</h3>
          <p>{!con ? 'Cada lunes te toca alguien a quien ganarle.' : !presa ? 'Te toca una el lunes después de competir en un evento.' : presa[2] === 'r' ? 'Es la revancha: te ganó la última vez.' : 'Está cerca de ti en el Ranking.'}{presa && presa[1] ? ' Sus puntos ya se sumaron.' : ' Queda por encima en un evento o gánale un duelo.'}</p>
          <p className="ps-wm">{presa && !presa[1] && (dias.length || svs.length) ? <><b>La pista:</b> suele competir{dias.length ? ' los ' + yJunto(dias) : ''}{svs.length ? (dias.length ? ', en ' : ' en ') + yJunto(svs) : ''}.</> : null}</p>
          <b className="gr">+{mil(paga)}<small>puntos</small></b>{!con ? <Boton tono="n" chico onClick={entrar}>Entrar</Boton> : presa && !presa[1] && deK(presa[0]) ? <Boton tono="n" chico onClick={() => perfil(presa[0])}>Ver dónde compite</Boton> : null}</div>
          {presa ? <Cara k={deK(presa[0])} n={presa[0]} t={0} grande /> : <svg className="ps-sil" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 14c14 0 23 11 23 26S74 68 60 68 37 55 37 40s9-26 23-26zM10 120c2-28 21-42 50-42s48 14 50 42z" /></svg>}</article>
        {mecaza.length ? (
          <article className="ft-cz"><Cara k={deK(mecaza[0])} n={mecaza[0]} t={0} /><div><h3 className="gr">{mecaza.length === 1 ? limpio(mecaza[0]) + ' te está cazando' : mecaza.length + ' raperos te están cazando'}</h3>
            <p>{mecaza.length === 1 && pre[mecaza[0]][2] === 'r' ? 'La última vez le ganaste tú. ' : mecaza.length > 1 ? yJunto(mecaza.slice(0, 3).map(limpio)) + (mecaza.length > 3 ? ' y más' : '') + '. ' : ''}Si esta semana {mecaza.length === 1 ? 'queda' : 'alguno queda'} por encima de ti, se lleva {mil(paga)} puntos.</p></div>
            {deK(mecaza[0]) ? <Boton tono="n" chico onClick={() => perfil(mecaza[0])}>Ver dónde compite</Boton> : null}</article>
        ) : null}
        {mw.length ? (
          <div className="ps-w3"><div className="ps-wt"><div><h3 className="gr">Se busca</h3><p>Los mismos del Lobby. El primero que le gana a uno en un evento se lleva su recompensa.</p></div><button type="button" className="lk" onClick={() => ir('ranking/mw')}>Ver a todos</button></div>
            <ul>{mw.map((x) => { const c = x.e === 'cazado', por = c && x.c && x.c.por && x.c.por[0]; return <li key={x.n} className={c ? 'cz' : ''}><button type="button" onClick={() => perfil(x.n)}><Cara k={x.k || deK(x.n)} n={x.n} t={0} /><b>{limpio(x.n)}</b><span>{c ? (por ? 'Le ganó ' + limpio(por.n) : 'Ya le ganaron') : 'Nadie le ganó'}</span><span className="gr">{mil(x.v)}<small>{c ? 'ya pagada' : 'puntos'}</small></span></button></li>; })}</ul></div>
        ) : null}
      </div></section>
      {tot.length ? (
        <section className="ps-ca" aria-labelledby="psk1"><div className="an"><div className="ps-st"><h2 className="gr" id="psk1">Los que más suman con Misiones</h2><p>Puntos de toda la temporada.{fila && !enTot && tot.length === 10 ? ' ' + (fila.mis ? 'Tú llevas ' + mil(fila.mis) + '. ' : '') + 'Para entrar en esta lista necesitas más de ' + mil(tot[9][1]) + ' puntos.' : ''}</p></div>
          <ol>{tot.map(([q, v], i) => <li key={q}><button type="button" onClick={() => perfil(q)}><span className="gr">{i + 1}</span><Cara k={deK(q)} n={q} t={0} /><b>{limpio(q)}</b><i style={{ width: (v / mx) * 100 + '%' }} /><span className="gr">{mil(v)}</span></button></li>)}</ol></div></section>
      ) : null}
      <section className="ps-no" aria-labelledby="psn1"><div className="an"><h2 className="gr" id="psn1">Misiones y Tareas no son lo mismo</h2><div className="ps-ng">
        <div className="ps-n1"><p className="gr">Misiones</p><h3>Compites y subes en el Ranking</h3><div className="ps-nr"><b className="gr">{pos ? '#' + pos : '#?'}</b><Cara k={yo && yo.k} n={yo ? yo.n : ''} t={0} /><span><b>{yo ? limpio(yo.n) : 'Tu nombre'}</b>{fila && fila.pts ? mil(fila.pts) + ' puntos' : 'Sin puntos todavía'}</span></div><button type="button" className="lk" onClick={() => ir('ranking')}>Ver el Ranking</button></div>
        <div className="ps-n2"><p className="gr">Tareas</p><h3>Haces cosas en la página y subes tu Pase</h3><div className="ps-nr"><b className="gr">{n}</b><span className="ps-ba"><i style={{ '--x': Q.con ? Math.max(0.03, lleno ? 1 : Q.frac).toFixed(3) : 0 }} /></span><span><b>{lleno ? 'Pase completo' : 'Nivel ' + (n + 1)}</b>{lleno ? 'Los ' + M.N + ' niveles' : Q.con ? 'faltan ' + mil(Q.falta) + ' de XP' : 'es el primero'}</span></div><button type="button" className="lk" onClick={() => ir('pase/tareas')}>Ver mis Tareas</button></div>
      </div></div></section>
    </>
  );
}
