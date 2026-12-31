// 👆 QUÉ SE USA Y QUÉ NO (31/12/2026, Dlx: «traquear cada acción… así sabemos qué opciones son usadas, qué opciones no»): botón por botón en cada
// parte de la página, lo que nadie toca, y cuánto se escuchan la radio y las batallas grabadas. Lo contesta bot/que_se_usa.js: sólo cantidades.
import { useEffect, useState } from 'react';
import { NOMBRE_SECC_C, nombreSecc } from '../../dashboard.jsx';
import { Barras, Bt, Cargando, Sel, Tab, mil, pide, pl, porque } from './dash_nucleo.jsx';
import { Vista, usePasos } from './dash_numeros_gente.jsx';
import { BarrasD, Grandes, Haz, Mas, Mayu, Nada, Tabla, corto, elDia, limpiaT, suma } from './dash_numeros_piezas.jsx';

const ZONA = { radio: 'La radio', grabaciones: 'Las batallas grabadas', ulaya: 'ULAYA', historias: 'Las historias', discord: 'El bot en Discord', push: 'Las notificaciones', inicio: 'Lobby', bienvenida: 'La Entrada', reels: 'Videos', buzon: 'El buzón' };
const zona = (k) => ZONA[k] || Mayu(limpiaT(NOMBRE_SECC_C[k] || nombreSecc(k)));
const dice = (e) => { const t = limpiaT(e.replace(/^→ /, 'ir a ')); return Mayu(t.startsWith('.') ? 'un botón sin nombre (' + t.slice(1) + ')' : t) || e; };
//: con menos navegadores que esto, no se puede decir que nadie la usa: casi nadie la vio
const VISTA = 5, POR = 20;
//: …ni antes de una semana entera de tenerla adelante: recién puesta, nadie tuvo tiempo de tocarla (y sus toques de antes se guardaban con otro nombre)
const SEMANA = 7 * 864e5, masSemana = (d) => !!d && Date.now() - Date.parse(d + 'T12:00:00Z') >= SEMANA;
const sola = (x) => !x.n && x.v >= VISTA && masSemana(x.d);

let guardo = null;
function useUso() {
  const [r, setR] = useState(guardo && Date.now() - guardo.a < 6e5 ? guardo.r : null);
  useEffect(() => { if (r) return undefined; let v = true; pide('dueno/uso').then((x) => { if (x && x.ok) guardo = { a: Date.now(), r: x }; if (v) setR(x); }); return () => { v = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return r;
}
/** `[{z, e, n, s, v}]`: zona, lo que dice, veces en 30 días, en 7, y cuántos navegadores la tuvieron adelante (o `null`) */
function juntar(r) {
  const m = new Map();
  (r.clics || []).forEach(([k, n, s]) => { const i = k.indexOf(':'), e = k.slice(i + 1); if (!e.startsWith('· ')) m.set(k, { z: k.slice(0, i), e, n, s, v: null, d: '' }); });
  Object.entries(r.opciones || {}).forEach(([k, x]) => { const i = k.indexOf(':'), y = m.get(k); if (y) { y.v = x[0]; y.d = x[2]; } else m.set(k, { z: k.slice(0, i), e: k.slice(i + 1), n: 0, s: 0, v: x[0], d: x[2] || x[1] }); });
  return [...m.values()];
}
const Filas = ({ L, et }) => <Tabla et={et} H={['', 'Esta semana', '30 días', 'La vieron']} L={L.map((x) => [dice(x.e), mil(x.s), mil(x.n), x.v == null ? 'sin dato' : pl(x.v, 'aparato', 'aparatos')])} />;

/** ── Botón por botón ── */
export function Botones({ D }) {
  const r = useUso(), [z, setZ] = useState(''), [ver, setVer] = useState('mas'), [n, setN] = useState(POR);
  if (!r) return <Vista t="Botón por botón"><Cargando /></Vista>;
  if (!r.ok) return <Vista t="Botón por botón"><Nada>{porque(r).replace('guardar', 'leer')}</Nada></Vista>;
  const T = juntar(r), Z = {};
  T.forEach((x) => { const y = Z[x.z] || (Z[x.z] = { n: 0, op: 0, nada: 0 }); y.n += x.n; y.op++; if (sola(x)) y.nada++; });
  const zs = Object.entries(Z).sort((a, b) => b[1].n - a[1].n), nada = T.filter(sola), en = z ? T.filter((x) => x.z === z) : T, dias = Object.values(r.opciones || {}).map((x) => x[2] || x[1]).sort(), pronto = !dias.length ? elDia(new Date(Date.now() + SEMANA).toISOString().slice(0, 10)) : !masSemana(dias[0]) ? elDia(new Date(Date.parse(dias[0] + 'T12:00:00Z') + SEMANA).toISOString().slice(0, 10)) : '';
  const L = ver === 'nada' ? en.filter(sola).sort((a, b) => b.v - a.v) : ver === 'menos' ? en.filter((x) => x.n).sort((a, b) => a.n - b.n || (b.v || 0) - (a.v || 0)) : en.filter((x) => x.n).sort((a, b) => b.n - a.n);
  const pon = (f) => (x) => { f(x); setN(POR); };
  return (
    <Vista t={nada.length ? pl(nada.length, 'opción que nadie tocó', 'opciones que nadie tocó') + ' en 30 días' : 'Todo lo que se toca en la página'}>
      <p>Cada botón, casilla y deslizador, sin contar tu navegador. Un nombre propio sale como «alguien».{pronto ? ' Lo que nadie toca sale desde el ' + pronto + ', con una semana entera contada.' : ''}</p>
      <div className="sf-fo dos"><Sel t="De qué parte" v={z} op={[['', 'Toda la página']].concat(zs.map(([k, x]) => [k, zona(k) + ' (' + mil(x.n) + ')']))} pon={pon(setZ)} /></div>
      <Tab L={[['mas', 'Lo más usado'], ['menos', 'Lo menos usado'], ['nada', 'Nadie lo toca', z ? (Z[z] || {}).nada || 0 : nada.length]]} on={ver} va={pon(setVer)} et="Qué mirar" />
      {L.length ? <><Tabla et="Botón por botón" H={['', z ? 'Esta semana' : 'Dónde', z ? '30 días' : 'Veces en 30 días', 'La vieron']} L={L.slice(0, n).map((x) => [dice(x.e), z ? mil(x.s) : zona(x.z), mil(x.n), x.v == null ? 'sin dato' : pl(x.v, 'aparato', 'aparatos')])} />
        {L.length > n ? <Bt k="f" onClick={() => setN(n + 40)}>Ver más ({mil(L.length - n)})</Bt> : null}</>
        : <Nada>{ver === 'nada' ? 'Nada por ahora. Aquí entra lo que ' + VISTA + ' aparatos o más tuvieron delante una semana entera y no tocó ninguno.' : 'Todavía no se tocó nada aquí.'}</Nada>}
      <h4>Qué partes se tocan más</h4><Barras L={zs.slice(0, 8).map(([k, x]) => [zona(k), x.n])} />
      {zs.length > 8 ? <Mas t="Todas las partes"><Tabla et="Todas las partes" H={['', 'Toques en 30 días', 'Opciones', 'Nadie las toca']} L={zs.map(([k, x]) => [zona(k), mil(x.n), mil(x.op), mil(x.nada)])} /></Mas> : null}
      <Haz b="Ver qué hacen" va={() => D.va('numeros/ac')}>{nada.length ? 'Lo que muchos vieron y nadie tocó, o se explica mejor, o se mueve, o sobra. Empieza por lo que más aparatos vieron.' : 'Mira parte por parte lo menos usado: si casi nadie lo toca y muchos lo ven, o se explica mejor o sobra.'}</Haz></Vista>
  );
}

const horas = (m) => (m >= 60 ? pl(Math.round(m / 60), 'hora', 'horas') : pl(m, 'minuto', 'minutos'));
/** Los minutos de una zona: por día, y qué se oyó */
function Escucha({ dias, t, nada }) {
  const por = {}, tot = suma(dias, ([, m]) => suma(Object.values(m), (x) => x));
  dias.forEach(([, m]) => Object.entries(m).forEach(([k, n]) => { por[k] = (por[k] || 0) + n; }));
  if (!tot) return <><h4>{t}</h4><Nada>{nada}</Nada></>;
  const van = Object.entries(por);
  return <><h4>{t}, 14 días</h4><Grandes L={van.length === 1 ? [[horas(tot), limpiaT(van[0][0])], [horas(Math.round(tot / Math.max(1, dias.filter(([, m]) => Object.keys(m).length).length))), 'por día']] : [[horas(tot), 'en total'], ...van.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => [horas(n), limpiaT(k)])]} />
    <Mas t="Día por día"><BarrasD L={dias.slice().reverse().map(([d, m]) => { const n = suma(Object.values(m), (x) => x); return [corto(d), n, horas(n)]; })} /></Mas></>;
}
const HASTA = [['10', '10 minutos o más'], ['60', 'una hora o más']];
const Gente = ({ o, t }) => (!o ? null : <><h4>{t}, esta semana</h4><Grandes L={[[mil(o.con), 'personas con cuenta'], [mil(o.sin), 'visitas sin cuenta'], ...HASTA.map(([k, x]) => [mil((o.min || {})[k] || 0), x])]} /></>);
const Cuanta = () => { const p = usePasos(''), o = p && p.ok && p.oyen; return p === null ? <Cargando /> : o ? <><Gente o={o.radio} t="Quiénes oyen la radio" /><Gente o={o.grabaciones} t="Quiénes oyen lo grabado" /></> : null; };

/** ── Lo que se escucha ── */
export function Escuchan({ D }) {
  const r = useUso();
  if (!r) return <Vista t="Lo que se escucha"><Cargando /></Vista>;
  if (!r.ok) return <Vista t="Lo que se escucha"><Nada>{porque(r).replace('guardar', 'leer')}</Nada></Vista>;
  const T = juntar(r), de = (z) => T.filter((x) => x.z === z).sort((a, b) => b.n - a.n), ra = de('radio'), gr = de('grabaciones'), min = suma(r.radio || [], ([, m]) => suma(Object.values(m), (x) => x)), n = (e) => (ra.find((x) => x.e === e) || { n: 0 }).n;
  return (
    <Vista t={min ? 'La radio sonó ' + horas(min) + ' en 14 días' : 'La radio se empieza a medir hoy'}><p>El tiempo que suena de verdad, sumando a todos. Se cuenta desde el {elDia('2026-12-31')}.</p>
      <Escucha dias={r.radio || []} t="La radio" nada="Todavía no hay ni un minuto contado." />
      <Escucha dias={r.grabado || []} t="Las batallas grabadas" nada="Todavía no hay ni un minuto contado." />
      {D.owner ? <Cuanta /> : null}
      {ra.length ? <><h4>Qué tocan en la radio</h4><Filas L={ra} et="Qué tocan en la radio" /></> : null}
      {gr.length ? <Mas t="Qué tocan en el reproductor de batallas"><Filas L={gr} et="Qué tocan en el reproductor" /></Mas> : null}
      <Haz b="Ver la radio" va={() => D.va('amano/radio')}>{n('apagarla') > n('encenderla') + n('abrirla') ? 'La apagan más de lo que la buscan. Prueba con otro volumen al empezar, o que arranque callada.' : 'Mira qué canal suma más tiempo y ponle más canciones a ése. El que nadie cambia, o se explica o sobra.'}</Haz></Vista>
  );
}
