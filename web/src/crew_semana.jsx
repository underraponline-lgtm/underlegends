// 🎁 LAS CREWS, TANDAS 2 Y 3 (29/10/2026, Dlx a la maqueta v2 LAZACr5kf2zzAHotip4h6x: «Me gusta todo», «Dale con todo»; el
// 10/11, «All of them»): el cofre de la semana, la misión de dúo, el tren de la crew, empujar y el respeto 👊. Lo que la
// maqueta dibujaba en la «casa de la crew», encajado en la página de hoy (crew2.jsx, el remake del 16/11) sin sacar nada.
// ⚠️ Ningún número se inventa: quién jugó, los dúos, el tren y la semana pasada salen de bot/crews_tiers.py (payload,
// `crews_tiers`); los respetos y los premios, del objeto (bot/crews.js: `semana` de cada crew y `semana`/`premios` de
// lo tuyo). Los montos los pone el objeto; acá sólo se muestran (`T.cofre`).
// Las clases van con `kc-` (buscado en estilo.css, vivo.css y css/: libre el 29/11/2026)
import { useState } from 'react';
import { limpio, num } from './liga.js';
import { Cara } from './piezas.jsx';
import { accionCrew, errorCrew } from './crews.js';

const nombreDe = (liga, k) => liga.nombreDe(k);
const verificados = (viva) => (viva.gente || []).filter((g) => !g[3]).map((g) => g[0]);
const linkEv = (e) => (/^\d+$/.test(String(e)) ? '#/llave/' + e : null);

/** 🎁 ¿Cuántos tienen que jugar para abrir el cofre? La mitad de los verificados, y nunca menos de `min`. */
export function paraAbrir(C, n) {
  return Math.max(C.min || 2, Math.ceil(n / 2));
}

/**
 * 🎁 EL COFRE DE LA SEMANA, adentro de «Esta semana»: lo que falta para abrirlo y cómo le fue la semana pasada. Se abre el
 * lunes, al cerrar la semana: «con la mitad de la crew jugando, paga a todos los que jugaron».
 */
export function CofreSemana({ T, viva, jug }) {
  const C = T && T.cofre;
  if (!C || !viva) return null;
  const n = verificados(viva).length;
  const meta = paraAbrir(C, n);
  const falta = Math.max(0, meta - jug);
  const ult = (T.cofre_ult || {})[viva.id];
  const paga = num(C.pdt) + ' Puntos de Tienda a cada uno que compitió y ' + num(C.top) + ' al que más sumó';
  const chica = n < (C.min || 2);
  return (
    <div className={'kc-cofre' + (!chica && !falta ? ' on' : '')}>
      <span className="kc-cofre-ico" aria-hidden="true">🎁</span>
      <span className="kc-cofre-t">
        <b>El cofre de la semana</b>
        <span>{chica ? 'Se abre con al menos ' + (C.min || 2) + ' de la crew compitiendo: invita a tu gente.'
          : !falta ? <>¡Ya se abre! El lunes paga {paga}.</>
            : <>{falta === 1 ? 'Falta 1 que compita' : 'Faltan ' + falta + ' que compitan'} para abrirlo. Con {meta} de {n}, paga {paga}.</>}</span>
        {ult ? <small>La semana pasada {ult[2] ? 'se abrió' : 'no se abrió'}: {ult[1] === 1 ? 'compitió 1' : 'compitieron ' + ult[1]} de {ult[0]}.</small> : null}
      </span>
    </div>
  );
}

/** El botón de una acción de la crew, con su mensaje. */
function useHacer() {
  const [va, setVa] = useState('');
  const [msg, setMsg] = useState('');
  const hacer = (id, cuerpo, ok) => {
    if (va) return;
    setVa(id);
    setMsg('');
    accionCrew(cuerpo).then((j) => {
      setVa('');
      setMsg(j && j.ok ? (typeof ok === 'function' ? ok(j) : ok) : errorCrew(j));
    }).catch(() => { setVa(''); setMsg('No pude. Prueba de nuevo en un rato.'); });
  };
  return { va, msg, hacer };
}

/**
 * 🎁 LO QUE GANASTE CON TU CREW: los premios del cofre y del dúo que esperan, con un botón para reclamarlos. Es la
 * «revelación del lunes» de la maqueta, en chico: aparece el lunes, cuando cierra la semana, y se va al reclamarlos.
 */
export function PremiosCrew({ mia }) {
  const { va, msg, hacer } = useHacer();
  const ps = (mia && mia.premios) || [];
  if (!ps.length && !msg) return null;
  const total = ps.reduce((a, p) => a + (Number(p.monto) || 0), 0);
  const cofres = [...new Set(ps.filter((p) => p.tipo === 'cofre').map((p) => limpio(p.nombre)))];
  const duo = ps.some((p) => p.tipo === 'duo');
  const de = [cofres.length ? 'el cofre de ' + cofres.join(' y ') : '', duo ? 'la misión de dúo' : ''].filter(Boolean).join(' y ');
  return (
    <div className="kc-premio" role="region" aria-label="Lo que ganaste con tu crew">
      <span className="kc-premio-ico" aria-hidden="true">🎁</span>
      <span className="kc-premio-t">
        <small>LO QUE GANASTE CON TU CREW</small>
        {ps.length ? <><b>{num(total)} Puntos de Tienda</b><span>Por {de}. Tienes 4 semanas para reclamarlos.</span></> : null}
        {msg ? <span role="status" className="kc-msg">{msg}</span> : null}
      </span>
      {ps.length ? (
        <button type="button" className="btn verde" disabled={!!va} onClick={() => hacer('cobrar', { accion: 'cobrar' },
          (j) => 'Listo: sumaste ' + num(j.cobrado) + ' Puntos de Tienda.')}>{va ? 'Reclamando…' : 'Reclamar'}</button>
      ) : null}
    </div>
  );
}

/**
 * 🚂🤝 ESTA SEMANA, JUNTOS: el tren de la crew (varios en el mismo evento) y los dúos de la semana, con la misión de quien
 * mira arriba. Sin tren ni dúos, no sale.
 */
export function JuntosCaja({ liga, T, viva, yo }) {
  const C = T && T.cofre;
  if (!C || !viva) return null;
  const n = verificados(viva).length;
  const trenes = (T.tren || {})[viva.id] || [];
  const pares = (T.duos || {})[viva.id] || [];
  const evn = (k) => Number((T.ev_n || {})[k]) || 0;
  const u = n >= 3 ? Math.min(C.tren || 5, n) : 0;
  if (!pares.length && !u) return null;
  const mio = yo ? pares.find((p) => p.includes(yo)) : null;
  const otro = mio ? mio.find((k) => k !== yo) : '';
  const meta = C.duo_ev || 2;
  const prog = (k) => Math.min(meta, evn(k)) + '/' + meta;
  return (
    <div className="k2-caja kc-juntos">
      <div className="k2-tit"><h2>Esta semana, juntos</h2><small>el tren y los dúos de la crew</small></div>
      {u ? (
        trenes.length ? (
          <ul className="kc-trenes">{trenes.map(([e, ks]) => (
            <li key={String(e)}>
              <span className="kc-tren-ico" aria-hidden="true">🚂</span>
              <span><b>{ks.length} de la crew en {linkEv(e) ? <a href={linkEv(e)}>el evento #{e}</a> : 'el mismo evento'}</b>
                <span className="k2-caras">{ks.slice(0, 10).map((k) => <a key={k} href={'#/r/' + encodeURIComponent(k)} title={nombreDe(liga, k)}>
                  <Cara liga={liga} k={k} nombre={nombreDe(liga, k)} cls="cara k2-c" lazy /></a>)}</span></span>
            </li>
          ))}</ul>
        ) : <p className="k2-nota">🚂 Con {u} de la crew en el mismo evento se enciende el tren de la crew.</p>
      ) : null}
      {mio ? (
        <div className="kc-mision">
          <span className="k2-caras">{[yo, otro].map((k) => <Cara key={k} liga={liga} k={k} nombre={nombreDe(liga, k)} cls="cara k2-c" lazy />)}</span>
          <span><b>Tu misión de dúo: tú y {nombreDe(liga, otro)}</b>
            <span>{meta} eventos cada uno esta semana · {num(C.duo)} Puntos de Tienda a los dos.</span>
            <small>Tú {prog(yo)} · {nombreDe(liga, otro)} {prog(otro)}</small></span>
        </div>
      ) : null}
      {pares.length > (mio ? 1 : 0) ? (
        <ul className="kc-duos" aria-label="Los dúos de la semana">{pares.filter((p) => p !== mio).slice(0, 10).map(([a, b]) => (
          <li key={a + b} className={evn(a) >= meta && evn(b) >= meta ? 'ok' : ''}>
            <span><b>{nombreDe(liga, a)}</b> y <b>{nombreDe(liga, b)}</b></span><small>{prog(a)} · {prog(b)}</small>
          </li>
        ))}</ul>
      ) : null}
      {pares.length ? <p className="k2-nota">Cada semana, cada uno con alguien de la crew apenas por encima en la temporada.</p> : null}
    </div>
  );
}

/**
 * 👉👊 QUIÉN LLENÓ EL COFRE: cada uno de la crew con si ya sumó esta semana y sus respetos. A quien falta, «Empujar» (le
 * llega a su campana, nunca por DM); a quien se lo ganó, tu respeto de la semana (uno). Los botones, sólo a la gente de la
 * crew con su cuenta.
 */
export function CofreGente({ liga, T, viva, mia, miCrew }) {
  const { va, msg, hacer } = useHacer();
  if (!T || !viva) return null;
  const ks = verificados(viva);
  if (!ks.length) return null;
  const pts = (T.gente || {})[viva.id] || {};
  const S = viva.semana || {};
  const resp = S.resp || {};
  const yo = miCrew && mia ? mia.de : '';
  const mio = (mia && mia.semana) || {};
  const emp = new Set(mio.emp || []);
  const ya = mio.resp || '';
  const orden = ks.slice().sort((a, b) => (pts[b] || 0) - (pts[a] || 0) || (resp[b] || 0) - (resp[a] || 0));
  const ult = (S.ult || []).filter((x) => !x[3]).slice(0, 3);
  return (
    <div className="k2-caja kc-gente">
      <div className="k2-tit"><h2>Quién llenó el cofre</h2>
        <small>{yo ? (ya ? 'tu respeto de la semana ya es de ' + nombreDe(liga, ya) : 'tienes un respeto 👊 para dar esta semana') : 'quién sumó esta semana y sus respetos'}</small></div>
      <ul className="kc-lista">{orden.map((k) => {
        const sumo = (pts[k] || 0) > 0;
        return (
          <li key={k} className={k === yo ? 'yo' : ''}>
            <a href={'#/r/' + encodeURIComponent(k)}><Cara liga={liga} k={k} nombre={nombreDe(liga, k)} cls="cara k2-c" lazy /></a>
            <span className="kc-q"><b>{nombreDe(liga, k)}{k === yo ? ' · tú' : ''}</b>
              <small>{sumo ? num(pts[k]) + ' pts esta semana' : 'todavía no compitió'}{resp[k] ? ' · ' + resp[k] + ' 👊' : ''}</small></span>
            <span className="kc-b">
              {sumo ? <span className="kc-chip ok">✓ sumó</span>
                : yo && k !== yo ? (emp.has(k) ? <span className="kc-chip">empujado</span>
                  : <button type="button" className="btn borde2 chico" disabled={!!va} aria-label={'Empujar a ' + nombreDe(liga, k)}
                    onClick={() => hacer('e' + k, { accion: 'empujar', a: k }, 'Le llegó tu empujón a ' + nombreDe(liga, k) + '.')}>👉 Empujar</button>)
                  : null}
              {yo && k !== yo && !ya ? (
                <button type="button" className="btn borde2 chico" disabled={!!va} aria-label={'Dar respeto a ' + nombreDe(liga, k)}
                  onClick={() => hacer('r' + k, { accion: 'respeto', a: k }, 'Le diste tu respeto de la semana a ' + nombreDe(liga, k) + ' 👊')}>👊</button>
              ) : null}
            </span>
          </li>
        );
      })}</ul>
      {msg ? <p role="status" className="kc-msg">{msg}</p> : null}
      {ult.length ? (
        <ul className="k2-feed">{ult.map(([de, a, t]) => (
          <li key={de + a + t}><i style={{ background: '#F2B705' }} aria-hidden="true" /><span><b>{nombreDe(liga, de)} le dio respeto a {nombreDe(liga, a)}</b>
            <small>esta semana</small></span></li>
        ))}</ul>
      ) : null}
      <p className="k2-nota">El empujón le llega a su campana de la página, nunca por mensaje privado. El respeto es uno por semana.</p>
    </div>
  );
}
