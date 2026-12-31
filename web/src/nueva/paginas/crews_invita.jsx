// 🔗 INVITAR A UNA CREW Y ENTRAR CON UN ENLACE (31/12/2026). Al pasar a la página nueva se perdió: quien abría el enlace de una crew veía «Pedir entrar» o «sólo se entra si te
// invitan», y quien lidera no podía invitar a nadie por su nombre. Dlx, 19/10/2026: «links de invitación… con ese link entrás sí o sí». Las reglas son las de
// siempre (bot/crews.js): `link_unirse`, `invitar` y `desinvitar`.
import { useState } from 'react';
import { limpio, norm } from '../../liga.js';
import { accionCrew, codigoLink, crewDe, errorCrew, quedan } from '../../crews.js';
import { sugeridosCrew } from '../../crew_consejos.js';
import { Boton, Cara } from '../piezas.jsx';
import { copiar, entrar, nombreCrew } from './comunidad_util.jsx';
import { textoCrew } from './crews_crear.jsx';

const DIA = 86400000, GUARDA = 'lg:crew-enlace';
/** El enlace con el que llegó, guardado los 7 días que dura: quien se tiene que verificar sale de la página y vuelve sin el `?u=` */
export function enlaceGuardado() {
  try { const e = JSON.parse(localStorage.getItem(GUARDA) || 'null'); return e && e.id && e.cod && Date.now() - e.t < 7 * DIA ? e : null; } catch (e) { return null; }
}
function olvidar(id) {
  try { localStorage.removeItem(GUARDA); if (codigoLink()) history.replaceState(history.state, '', window.urlLG('#/crew/' + encodeURIComponent(id))); } catch (e) { /* queda en la dirección */ }
}
/** El código para entrar a ESTA crew: el de la dirección o el guardado */
export function codigoPara(id) {
  const cod = codigoLink(), g = enlaceGuardado();
  if (cod && !(g && g.cod === cod)) { try { localStorage.setItem(GUARDA, JSON.stringify({ id, cod, t: Date.now() })); } catch (e) { /* sigue en la dirección */ } }
  return cod || (g && g.id === id ? g.cod : '');
}

/** Pasar un enlace: el menú del teléfono (WhatsApp y lo que tenga) o, en la computadora, copiado. Devuelve qué decir */
export async function pasarEnlace(c, url) {
  const n = nombreCrew(c);
  if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Únete a ' + n, text: 'Entra a ' + n + ', mi crew en la Liga Global de Freestyle:', url }); return ''; } catch (e) { if (e && e.name === 'AbortError') return ''; }
  }
  return (await copiar(url)) ? 'Copiado: el enlace para invitar.' : 'Copia este enlace: ' + url.replace(/^https:\/\//, '');
}

/** Lo que ve quien abrió el enlace de una crew, en el lugar de «Pedir entrar». `alCaer`: el enlace ya no sirve y vuelve lo de siempre */
export function ConEnlace({ x, mia, dc, ir, cod, alEntrar, alCaer }) {
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const c = x.c, n = nombreCrew(c), te = 'Te invitaron a ' + n + '.';
  if (dc && !mia) return <p className="q ll">{te}</p>;
  if (!dc) return <><p className="q ll"><b>{te}</b> Una crew es un equipo de raperos: es gratis y se rapea por voz, desde cualquier país.</p><Boton onClick={() => entrar('s')}>Unirme</Boton></>;
  if (!mia.de) return <><p className="q ll"><b>{te}</b> Sólo falta verificarte. Tu invitación queda guardada.</p><Boton onClick={() => ir('cuenta/verificar')}>Verificarme para entrar</Boton></>;
  if (x.llena) return <p className="q ll">{'Te invitaron a ' + n + ', pero está llena: son ' + x.max + ' como máximo.'}</p>;
  if (mia.crew && mia.rol === 'lider') return <p className="q ll"><b>{te}</b> {'Lideras ' + nombreCrew(mia.crew) + ': primero pásale el mando a alguien.'}</p>;
  const unirme = () => {
    if (va) return;
    setVa(true); setMsg('');
    accionCrew({ accion: 'link_unirse', cod }).then((j) => {
      setVa(false);
      if (j && j.ok) { olvidar(c.id); alEntrar('Ya eres de ' + n + '.'); return; }
      if (!j) return;
      const t = textoCrew(errorCrew(j));
      if (['link_vencido', 'link_usado', 'cod', 'no_existe'].includes(j.error)) { olvidar(c.id); alCaer(t); } else setMsg(t);
    }).catch(() => { setVa(false); setMsg('No pude. Prueba de nuevo en un rato.'); });
  };
  return (
    <>
      <p className="q ll">{msg ? <b role="status">{msg}</b> : mia.crew ? <><b>{te}</b> {'Estás en ' + nombreCrew(mia.crew) + ': si entras, la dejas y por 7 días no te puedes cambiar otra vez.'}</> : <><b>{te}</b> Entras al momento, sin pedir permiso.</>}</p>
      <Boton cargando={va} onClick={unirme}>{mia.crew ? 'Cambiarme' : 'Unirme'}</Boton>
    </>
  );
}

const junto = (s) => norm(s).replace(/[^\p{L}\p{N}]/gu, '');
/** Invitar por su nombre: a quién conviene, el buscador y las que esperan respuesta. `hacer`: el de `ManejarCrew` */
export function PorNombre({ liga, c, mia, P, va, hacer, llena }) {
  const [q, setQ] = useState('');
  const gente = new Set((c.gente || []).map((g) => g[0])), espera = mia.invitados || [], ya = new Set(espera.map((o) => o.k));
  const nq = norm(q).trim(), nj = junto(q);
  const todos = new Map();
  Object.values(liga.T).forEach((f) => { if (f && f.k) todos.set(f.k, f.n); });
  Object.entries((P && P.p) || {}).forEach(([k, o]) => { if (o && o.f && !todos.has(k)) todos.set(k, o.f.n); });
  const salen = nq.length < 2 ? [] : [...todos].filter(([k, n]) => k !== mia.de && !gente.has(k) && (norm(n).includes(nq) || (nj.length >= 2 && junto(n).includes(nj)))).slice(0, 6);
  const sug = llena || nq.length >= 2 ? [] : sugeridosCrew(liga, c, mia, 4);
  const fila = (k, n, nota) => (
    <div key={k}><Cara className="cm-c" k={k} t={0} /><span><b>{limpio(n)}</b>{nota ? <small>{nota}</small> : null}</span>
      {ya.has(k) ? <em>Invitado</em> : <button type="button" className="iv" disabled={va} onClick={() => hacer({ accion: 'invitar', a: k }, 'Invitación enviada a ' + limpio(n) + ': le llega a su campana.')}>Invitar</button>}</div>
  );
  return (
    <div className="cm-pn">
      {llena ? null : (
        <>
          <label htmlFor="cm-pnq"><b>O invítalo por su nombre</b></label>
          <input id="cm-pnq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca a un rapero" enterKeyHint="search" autoComplete="off" />
          {salen.length ? <div className="l">{salen.map(([k, n]) => { const o = crewDe(k); return fila(k, n, o ? 'En ' + limpio(o.c.nombre) + ': si acepta, se cambia' : ''); })}</div>
            : nq.length >= 2 ? <p className="cm-mu" role="status">{P ? 'Nadie con ese nombre.' : 'Buscando'}</p> : null}
          {sug.length ? <><p className="cm-mu">Te sugerimos a quien no tiene crew:</p><div className="l">{sug.map(({ f, porque }) => fila(f.k, f.n, <>{porque[0]}{porque[1] ? <i>{', ' + porque[1]}</i> : null}</>))}</div></> : null}
        </>
      )}
      {espera.length ? (
        <>
          <p className="cm-mu">{espera.length === 1 ? 'Espera respuesta:' : 'Esperan respuesta:'}</p>
          <div className="l">{espera.map((o) => (
            <div key={o.k}><Cara className="cm-c" k={o.k} t={0} /><span><b>{liga.nombreDe(o.k, '')}</b><small>{quedan(Math.max(0, o.t + 7 * DIA - liga.ahora))}</small></span>
              <button type="button" className="lk" disabled={va} onClick={() => hacer({ accion: 'desinvitar', a: o.k }, 'Invitación cancelada.')}>Cancelar</button></div>
          ))}</div>
        </>
      ) : null}
    </div>
  );
}
