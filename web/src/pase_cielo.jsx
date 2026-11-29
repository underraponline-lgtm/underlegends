// ☁️ EL CIELO DEL PASE (29/11/2026). Dlx, 20/11/2026: una zona después del nivel 50 que se llama CIELO, y «un drop por
// nivel y un cofre cada 10». La XP sigue contando pasado el último nivel: cada `cielo[0]` XP (1.000, lo mismo que los
// últimos niveles) es un nivel más —51, 52…— con su Dragón Drop, y cada diez también un cofre (el Flight case). Las
// reglas y los números viven en bot/pase.py (`CIELO_*`); la cuenta y el cobro, en el objeto (`paseCieloEstado()` y
// `paseCieloCobrar()` de bot/avisos.js). Acá sólo se muestra y se pide cobrar: cada nivel paga una vez, lo decide el
// servidor con el origen del drop como llave.
//
// Va pegado debajo de la pista, en la escena: quien no llegó al 50 ve qué le espera (con candado); quien llegó, su nivel
// del CIELO, lo que le falta para el próximo y los diez de su tramo con «Cobrar». Igual con y sin Premium: la fila
// premium es de cómo te ves y los drops no lo son.
import { useEffect, useState } from 'react';
import { num } from './liga.js';
import { pasePost, pedirPase } from './pase.js';
import { abrirOrigen, pedirDrops } from './drops.jsx';
import { Objeto } from './pase_objetos.jsx';

const ERRORES = { no_miembro: 'El CIELO es de los miembros de DRA, como el Pase.', nivel: 'Todavía no llegas a ese nivel del CIELO.',
  sin_cielo: 'El CIELO todavía no está abierto.' };

/** ☁️ El CIELO dibujado en un nivel de prueba (la página Mods): `n` niveles del CIELO, sin nada cobrado. Pura */
export function cieloDePrueba(cfg, n) {
  const c = cfg && cfg.cielo;
  if (!c) return null;
  const k = Math.max(0, Math.min(c[3], n));
  return { n: k, lleva: Math.round(c[0] / 2), de: c[0], cada: c[1], cofre: c[2], nombre: cfg.cielo_cofre || 'Flight case', max: c[3],
    desde: cfg.niveles || 50, cobrados: [], pendientes: k };
}

/** «Cobraste 3 Dragón Drops y un Flight case.» */
function cobrado(d, nombre) {
  const xs = [];
  if (d.drops) xs.push(d.drops === 1 ? 'un Dragón Drop' : num(d.drops) + ' Dragón Drops');
  if (d.cofres) xs.push(d.cofres === 1 ? 'un ' + nombre : num(d.cofres) + ' cofres ' + nombre);
  return xs.length ? 'Cobraste ' + xs.join(' y ') + '.' : 'Eso ya estaba cobrado.';
}

/** Una casilla del CIELO: su número de la pista, lo que da y su estado (cobrado, para cobrar, el que sigue o lejos) */
function Casilla({ j, desde, cada, nombre, est, frac, ocup, prueba, onCobrar }) {
  const cofre = cada > 0 && j % cada === 0;
  return (
    <li className={'pcl-c ' + est + (cofre ? ' cofre' : '')}>
      <span className="pcl-n">{desde + j}</span>
      <span className="pcl-o"><Objeto tipo="drop" t={cofre ? 34 : 40} an={est === 'listo'} gris={est === 'lejos'} />
        {cofre ? <Objeto tipo="caja" t={34} an={est === 'listo'} gris={est === 'lejos'} /> : null}</span>
      <small>{cofre ? 'Drop + ' + nombre : 'Dragón Drop'}</small>
      {est === 'cob' ? <em className="pcl-st ok">✓ COBRADO</em> : null}
      {est === 'listo' ? <button type="button" className="pcl-cobrar" disabled={ocup || prueba} onClick={() => onCobrar(j)}
        aria-label={'Cobrar el nivel ' + (desde + j)}>Cobrar</button> : null}
      {est === 'sgt' ? <span className="pcl-bar" role="img" aria-label={'Vas en el ' + Math.round(100 * frac) + ' %'}><u style={{ width: Math.round(100 * frac) + '%' }} /></span> : null}
    </li>
  );
}

export function Cielo({ P, cfg, miembro, N, temp, prueba }) {
  const c = cfg && cfg.cielo;
  const [local, setLocal] = useState(null);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState(null);
  const Zp = miembro && P && P.cielo ? P.cielo : null;
  // lo que contestó el cobro manda hasta que llega el Pase nuevo
  useEffect(() => { setLocal(null); }, [Zp]);
  const Z = local || Zp;
  if (!c && !Z) return null;
  const paso = Z ? Z.de : c[0], cada = Z ? Z.cada : c[1], max = Z ? Z.max : c[3];
  const nombre = (Z && Z.nombre) || (cfg && cfg.cielo_cofre) || 'cofre';
  const desde = (Z && Z.desde) || N;
  const llego = !!(Z && miembro && P.nivel >= desde);
  const n = llego ? Z.n : 0;
  const cob = new Set(llego ? Z.cobrados || [] : []);
  const pend = llego ? Math.max(0, Z.pendientes || 0) : 0;
  // los diez del tramo del que sigue (51–60, 61–70…); el último tramo, si ya llegaste al tope
  const foco = Math.min(max, n + 1);
  const ini = Math.floor((foco - 1) / 10) * 10 + 1;
  const js = Array.from({ length: Math.min(10, max - ini + 1) }, (_, i) => ini + i);
  const antes = llego ? Array.from({ length: Math.max(0, Math.min(n, ini - 1)) }, (_, i) => i + 1).filter((j) => !cob.has(j)).length : 0;
  const frac = llego && Z.de ? Math.min(1, Z.lleva / Z.de) : 0;
  const cobrar = async (j) => {
    setOcup(true); setMsg(null);
    const d = await pasePost('pase-cielo', j ? { n: j } : {});
    if (d && d._ok && d.ok) {
      if (d.cielo) setLocal(d.cielo);
      setMsg({ ok: true, t: cobrado(d, nombre), abrir: !!(d.drops || d.cofres) });
      pedirDrops();
      pedirPase();
    } else {
      if (d && d.cielo) setLocal(d.cielo);
      setMsg({ ok: false, t: (d && ERRORES[d.error]) || 'No se pudo cobrar: prueba de nuevo.' });
    }
    setOcup(false);
  };
  const est = (j) => (!llego ? 'lejos' : j <= n ? (cob.has(j) ? 'cob' : 'listo') : j === n + 1 ? 'sgt' : 'lejos');
  return (
    <section className={'pcl' + (llego ? ' llego' : '')} id="ps-cielo" aria-label="El CIELO del Pase">
      <div className="pcl-cab">
        <div className="pcl-tx">
          <span className="pcl-k">Después del nivel {desde}</span>
          <h2>El CIELO{llego ? <span> · nivel {desde + n}</span> : null}</h2>
          <p>{llego
            ? (n >= max ? <>Llegaste al techo del CIELO: los {num(max)} niveles. Lo que sigas sumando cobra Puntos de Tienda.</>
              : <>Te faltan <b>{num(Math.max(0, paso - Z.lleva))} XP</b> para el {desde + n + 1}. Cada {num(paso)} XP es un nivel más.</>)
            : <>La pista no termina en el {desde}: cada {num(paso)} XP de más es un nivel del CIELO.</>}
          {' '}Cada nivel da <b>un Dragón Drop</b>{cada > 0 ? <> y cada {cada}, también un <b>{nombre}</b></> : null}. Igual con o sin Premium.</p>
        </div>
        {llego && pend ? (
          <div className="pcl-acc">
            <button type="button" className="btn verde" disabled={ocup || prueba} onClick={() => cobrar(0)}>
              {ocup ? 'Cobrando…' : pend === 1 ? 'Cobrar 1 nivel' : 'Cobrar ' + num(pend) + ' niveles'}</button>
            {antes ? <small>{antes === 1 ? '1 es de antes del ' : num(antes) + ' son de antes del '}{desde + ini}</small> : null}
          </div>
        ) : llego && n ? <span className="pcl-todo">✓ Todo cobrado</span> : null}
      </div>
      {llego ? (
        <div className="pcl-xp"><span className="pcl-xpb" role="img" aria-label={num(Z.lleva) + ' de ' + num(paso) + ' XP'}>
          <u style={{ width: Math.round(100 * frac) + '%' }} /></span><b>{num(Z.lleva)} / {num(paso)} XP</b></div>
      ) : null}
      <ol className="pcl-l" aria-label={'Niveles ' + (desde + js[0]) + ' a ' + (desde + js[js.length - 1])}>
        {js.map((j) => <Casilla key={j} j={j} desde={desde} cada={cada} nombre={nombre} est={est(j)} frac={frac} ocup={ocup}
          prueba={prueba} onCobrar={cobrar} />)}
      </ol>
      {prueba && llego ? <p className="pcl-msg">Es una vista de Mods: para cobrar, tu nivel de verdad.</p> : null}
      {msg ? (
        <p className={'pcl-msg' + (msg.ok ? ' ok' : ' mal')} role="status">{msg.t}
          {msg.abrir ? <>{' '}<button type="button" className="pa-lnk" onClick={(e) => abrirOrigen(e.currentTarget, 'pase:' + temp + ':cielo')}>Abrir uno ahora</button>
            {' '}<span>Los demás quedan en tus Dragón Drops.</span></> : null}</p>
      ) : null}
    </section>
  );
}
