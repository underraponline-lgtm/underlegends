// El perfil de quien compitió UNA sola noche (o ninguna): la versión corta de la maqueta (`#zpo`, «los perfiles casi
// vacíos»). La portada, «¿Cómo va?» y los números son los de siempre (perfiles_rapero.jsx, con `poco`); aquí va lo de
// abajo: su única noche, lo que sigue, sus videos y sus insignias. Medido el 28/12/2026: 563 de los perfiles tienen un
// solo evento, así que es el perfil que más se abre de alguien nuevo.
import { useState } from 'react';
import { Escudo, Hoja } from '../piezas.jsx';
import { escenaCel } from '../../fondos.js';
import { limpio, num } from '../../liga.js';
import { sinB } from '../../perfil_datos.js';
import { Notas, useNotas } from './perfiles_coment.jsx';
import { CaraN, Tj, aTarjeta, cl, fechaL, nomEvento, plural, tuSu } from './perfiles_util.jsx';

/** Todavía sin foto (de la maqueta) */
export const Silueta = () => <svg className="pf-zft0 pf-zsil" viewBox="0 0 100 100" role="img" aria-label="Todavía sin foto"><path fill="#4a4a55" d="M0 0h100v100H0z" /><path fill="#0a0a0d" d="M50 17c12 0 20 9 20 21 0 10-4 18-10 22v6c13 3 27 9 31 34H9c4-25 18-31 31-34v-6c-6-4-10-12-10-22 0-12 8-21 20-21z" /></svg>;
const NUM = ['', 'el único', 'los dos', 'los tres', 'los cuatro', 'los cinco', 'los seis'];
const DIM = [['Eficiencia', 'Sacarle mucho a cada evento'], ['Constancia', 'Llegar lejos casi siempre'], ['Dominio', 'Ganar los uno contra uno'],
  ['Racha', 'Eventos seguidos en semis o más'], ['Diversidad', 'Competir en muchos lugares']];
const LLEGO = { Subcampeón: 'a la final', Tercero: 'a semifinales', Cuarto: 'a semifinales', Semifinal: 'a semifinales', Cuartos: 'a cuartos', Octavos: 'a octavos' };
/** La línea debajo del nombre */
export const unaNoche = (D, esYo) => {
  const e = D.evs[0];
  if (!e) return '';
  if (e.pu === 'Campeón') return tuSu(esYo, 'Una sola noche en los eventos de esta temporada, y la ganaste.', 'Una sola noche en los eventos de esta temporada, y la ganó.');
  return LLEGO[e.pu] ? tuSu(esYo, 'Llegaste ', 'Llegó ') + LLEGO[e.pu] + tuSu(esYo, ' en tu primera noche.', ' en su primera noche.') : tuSu(esYo, 'Llevas una noche en esta temporada.', 'Lleva una noche en esta temporada.');
};
/** Un nombre largo, en renglones parejos (de la maqueta: `partes()`) */
export const partes = (n) => {
  const L = Array.from(String(n || ''));
  if (L.length < 14) return [n];
  if (/\s/.test(n)) { // con espacios se corta en las palabras
    const o = [''];
    n.split(/\s+/).forEach((w) => { const i = o.length - 1; if (o[i] && (o[i] + ' ' + w).length > 12) o.push(w); else o[i] = (o[i] + ' ' + w).trim(); });
    return o;
  }
  const c = Math.ceil(L.length / Math.ceil(L.length / 11)), o = [];
  for (let i = 0; i < L.length; i += c) o.push(L.slice(i, i + c).join(''));
  return o;
};

function Sigue({ f, p, esYo }) {
  const q = (p && p.req) || {}, F = [];
  const uno = (x) => (Array.isArray(x) && x[1] ? x : null);
  const tiene = (c) => (f.c || []).includes(c);
  if (f.nv) F.push(['Tarjeta de Temporada', 0, 1, tuSu(esYo, 'Verificarte', 'Entrar y verificarse')]);
  const co = !tiene('competitivo') && uno((q.competitivo || [])[0]);
  if (co) F.push(['Tarjeta Competitiva', Math.min(co[0], co[1]), co[1], 'eventos']);
  const pa = !tiene('pais') && Array.isArray(q.pais) ? [1, 2].map((i) => [uno(q.pais[i]), i]).find((x) => x[0] && x[0][0] < x[0][1]) : null;
  if (pa) F.push(['Tarjeta de País', pa[0][0], pa[0][1], pa[1] === 1 ? 'duelos contra gente de ' + tuSu(esYo, 'tu país', 'su país') : 'duelos contra gente de otros países']);
  if (!F.length) return null;
  return (
    <>
      <h3>Lo que sigue</h3>
      <ul className="pf-zfa0">{F.map(([t, a, b, x]) => <li key={t}><b>{t}</b><i className="pf-zba0" style={{ '--v': (100 * a) / b + '%' }} />{a} de {b}{b > 1 ? ' ' : '. '}{x}</li>)}</ul>
    </>
  );
}

function Noche({ liga, k, D, esYo, ir }) {
  const e = D.evs[0];
  const x = D.porEv[e.n] || { gano: [], cayo: '' };
  const w = [...x.gano, ...(x.cayo ? [x.cayo] : [])].slice(0, 5);
  const es = escenaCel(e.sv);
  return (
    <div className="pf-zno2">
      {es ? <img className="pf-zn1" alt="" src={es} loading="lazy" /> : null}
      <div className="pf-zn2">{liga.cartaUrl(k, 'temporada') ? <Tj liga={liga} k={k} carta="temporada" /> : <Escudo sv={e.sv} t={140} grande className="pf-znl9" />}</div>
      <div className="pf-zn3">
        <h3>{e.pu === 'Campeón' ? tuSu(esYo, 'Una noche, y la ganaste', 'Una noche, y la ganó') : tuSu(esYo, 'Tu primera noche', 'Su primera noche')}</h3>
        <p>{e.pu} en {nomEvento(liga, e)}{e.gente ? ', entre ' + e.gente + ' raperos' : ''}.</p>
        {w.length ? <ul>{w.map((n, i) => <li key={i}><CaraN liga={liga} n={n} /><b>{sinB(n)}</b></li>)}</ul> : null}
        <p className="pf-zn4"><b className="pf-gr">+{num(e.pts)}</b><span>{fechaL(e.t)}<br />{limpio((liga.svs[e.sv] || {}).nombre || '')}</span></p>
        <button type="button" className="pf-lk" onClick={() => ir('llave/' + e.n)}>Ver el camino</button>
      </div>
    </div>
  );
}

const partir = (t) => {
  const [a, ...z] = limpio(t || 'Batalla').split(/\s*\|\s*|\s+-\s+/);
  return [a.replace(/ vs\.? /i, ' contra '), z.map((x) => x.replace(/#\S+/g, '').trim()).filter(Boolean).join(', ')];
};
const Video = ({ v }) => {
  const [a, b] = partir(v[1]);
  return (
    <a href={'https://www.youtube.com/watch?v=' + encodeURIComponent(v[0])} target="_blank" rel="noopener noreferrer">
      <span><img alt="" src={'https://i.ytimg.com/vi/' + encodeURIComponent(v[0]) + '/mqdefault.jpg'} loading="lazy" /></span><b>{a}</b>{b ? <small>{b}</small> : null}
    </a>
  );
};

export default function Poco({ liga, k, f, p, P, D, esYo, ir, dc }) {
  const N = useNotas(k);
  const [todos, setTodos] = useState(false);
  const e = D.evs[0];
  const t = D.g + D.perd;
  const rd = (p && p.rd) || null;
  const dm = p && Array.isArray(p.dm) && p.dm.some((x) => x) ? p.dm : null;
  const pr = (P && P.dmp) || [];
  const ins = (() => { const m = new Map(((p && p.ins) || []).map((x) => [x[0], x[1]])); return (liga.d.insignias || []).filter((x) => m.has(x[0])).map((x) => [x[0], x[1], x[2], x[3], m.get(x[0])]).sort((a, b) => String(b[4]).localeCompare(String(a[4]))); })();
  const vs = ((p && p.vid) || []).concat((p && p.vp) || []).filter((v) => Array.isArray(v) && /^[\w-]{6,20}$/.test(String(v[0] || '')));
  const sig = Sigue({ f, p, esYo });
  const lugar = limpio((liga.svs[f.sv] || {}).nombre || '');
  return (
    <>
      {e || sig ? (
        <section className={cl('pf-zrc', 'pf-zrk', !t && 'pf-zs9')} aria-label={tuSu(esYo, 'Tu única noche', 'Su única noche')}><div className="pf-an">
          {t ? (
            <div className="pf-zr1">
              <h2>{tuSu(esYo, 'Tu récord', 'Su récord')}</h2>
              <p className="pf-z20"><b>{D.g}</b><span>a</span><b>{D.perd}</b></p>
              <p>{D.perd === 0 ? tuSu(esYo, 'Le ganaste a ', 'Le ganó a ') + (NUM[D.g] || 'los ' + D.g) + ' con ' + (D.g === 1 ? 'el' : 'los') + tuSu(esYo, ' que te cruzaste.', ' que se cruzó.') : Math.round((100 * D.g) / t) + ' % de duelos ganados.'}</p>
              <i className="pf-zba0" style={{ '--v': (100 * D.g) / t + '%' }} />
              {rd ? <p className="pf-zrh"><span>Racha de duelos</span><b>{rd[0]} hoy, {rd[1]} {tuSu(esYo, 'tu mejor', 'su mejor')}</b></p> : null}
            </div>
          ) : null}
          {e ? <div className="pf-zr3"><Noche liga={liga} k={k} D={D} esYo={esYo} ir={ir} /></div> : null}
          {t && dm ? (
            <div className="pf-zr4">
              <h2>{tuSu(esYo, 'Tu fuerte', 'Su fuerte')}</h2>
              <div className="pf-zfb pf-rep">
                {DIM.map(([n, d], i) => <div key={n}><b>{n}</b><strong>{dm[i] || 0}</strong><i style={{ '--v': (dm[i] || 0) + '%', '--l': (pr[i] || 0) + '%' }} /><small>{d}</small></div>)}
                <p className="pf-zra">Es una sola noche: con más se acomoda</p>
              </div>
            </div>
          ) : !t && sig ? <div className="pf-zr4 pf-zas pf-ne">{sig}</div> : null}
        </div></section>
      ) : null}
      <section className="pf-zbl"><div className="pf-an">
        {vs.length ? (
          <>
            <div className="pf-zcb pf-zlh"><h2>{tuSu(esYo, 'Tus videos', 'Sus videos')}</h2>{vs.length > 4 ? <button type="button" className="pf-lk" onClick={() => setTodos(true)}>Ver los {vs.length}</button> : null}</div>
            <div className="pf-zvq9">{vs.slice(0, 4).map((v) => <Video key={v[0]} v={v} />)}</div>
            <Hoja lado="abajo" abierta={todos} alCerrar={() => setTodos(false)} etiqueta="Videos">{todos ? <div className="pf-zvt"><h3 className="pf-gr">{tuSu(esYo, 'Tus videos', 'Sus videos')}</h3><div className="pf-zvq9 pf-zvq8">{vs.map((v) => <Video key={v[0]} v={v} />)}</div></div> : null}</Hoja>
          </>
        ) : null}
        <div className="pf-zas pf-zc9">
          {t && sig ? <section>{sig}</section> : null}
          {ins.length ? (
            <section><h3>{ins.length > 1 ? tuSu(esYo, 'Tus insignias', 'Sus insignias') : tuSu(esYo, 'Tu primera insignia', 'Su primera insignia')}</h3>
              <ul className="pf-zi9">{ins.slice(0, 4).map((x) => <li key={x[0]}><i aria-hidden="true">{x[1]}</i><span><b>{x[2]}{ins.length > 1 && x[4] ? ', ' + fechaL(x[4]).replace(/ de (\p{L}{3})\p{L}*/u, ' $1') : ''}</b>{aTarjeta(x[3]).replace(/([^.!?])$/, '$1.')}</span></li>)}</ul></section>
          ) : null}
          <section><Notas liga={liga} k={k} n={limpio(f.n)} dc={dc} esYo={esYo} N={N} ir={ir} corto /></section>
          {t && sig ? null : <section><h3>Sobre este perfil</h3>
            <dl className="pf-zdl">
              {e ? <div><dt>{tuSu(esYo, 'Debutaste', 'Debutó')}</dt><dd>{fechaL(e.t)}, en {nomEvento(liga, e)}</dd></div> : null}
              {lugar ? <div><dt>{tuSu(esYo, 'Compites en', 'Compite en')}</dt><dd>{lugar}</dd></div> : null}
              {D.perd + D.g > 0 ? <div><dt>Duelos</dt><dd>{plural(D.g, 'ganado', 'ganados')} y {plural(D.perd, 'perdido', 'perdidos')}</dd></div> : null}
            </dl></section>}
        </div>
      </div></section>
    </>
  );
}
