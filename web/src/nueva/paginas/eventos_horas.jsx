// 🕒 LA LÍNEA DE HORAS del calendario (Dlx, 31/12/2026: Catarsis quiere de vuelta «como una línea de tiempo, de horas en los eventos… en
// este día, a esta hora había un evento, luego en tal hora había otro», «que se quede lo de los días»). La de antes (`Guia` de
// web/src/eventos.jsx) enseñaba un día con una fila por servidor; aquí es la semana, con una fila por día.
// En el celular no cabe a lo ancho: ahí la lista del día es la línea (`.ln`, en eventos.jsx).
// Mide lo mismo que el mes y la semana (`--alt`): cambiar de vista no mueve la página.
import { useMemo } from 'react';
import { DIAS, hora, minutosDelDia, siglaDe } from '../../liga.js';
import { Escudo } from '../piezas.jsx';
import { colorSv, conPuesto, diaMas, dowDe, fd, gano, horaDeMin, llaveDe, mayus, nombreSv, suele, tintaSobre, tituloDe } from './eventos_util.jsx';

//: lo de antes de las 5 AM va en su columna: es la noche del día anterior, y estirar la línea por un evento achicaría a los demás
const MADRUGADA = 300, TARDE = 1440;
/** Cuánto dura un evento, en minutos: por las rondas de su llave; sin llave, hora y media */
const dura = (ll) => (ll && ll.rondas && ll.rondas.length ? Math.min(180, Math.max(60, 30 + 24 * ll.rondas.length)) : 90);

/** `pasa`, `DE`, `est`, `tocar` y `grabN` son los del calendario: los mismos eventos, los mismos filtros y el mismo toque */
export function Horas({ liga, sem, hoyK, J, ser, DE, pasa, est, tocar, grabN, ancha }) {
  const minimo = ancha ? 96 : 160; // lo que necesita un bloque para que se lea su hora
  const S = useMemo(() => {
    const filas = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const k = diaMas(sem, i);
      const xs = DE(k).filter(pasa).map((c) => {
        const t = est.cuando(c), ll = llaveDe(liga, c);
        return { c, ll, m: minutosDelDia(liga.diaClave(t) === k ? t : c.t), d: Math.max(minimo, dura(ll)) };
      }).filter((x) => Number.isFinite(x.m)).sort((a, b) => a.m - b.m);
      const linea = xs.filter((x) => x.m >= MADRUGADA);
      // lo que suele haber: sólo donde todavía puede salir algo, y nunca encima de un evento de verdad
      const ya = k === hoyK ? minutosDelDia(liga.ahora) : k > hoyK ? 0 : TARDE;
      const puede = k >= hoyK ? suele(J(), dowDe(k), 4, ser).map(([h, sv]) => ({ sv, m: h * 60, d: 56, s: 1 }))
        .filter((x) => x.m >= MADRUGADA && x.m > ya && !linea.some((y) => y.m < x.m + x.d && x.m < y.m + y.d)) : [];
      return { k, noche: xs.filter((x) => x.m < MADRUGADA), linea: linea.concat(puede).sort((a, b) => a.m - b.m) };
    });
    const ms = filas.flatMap((f) => f.linea.map((x) => x.m));
    const h0 = Math.min(10, ...ms.map((m) => Math.floor(m / 60))), total = TARDE - h0 * 60;
    // lo que pide un nombre, en minutos: en dos líneas si el día va en un carril, en una si va en varios. Una hora son 73 px en la
    // compu y 41 en la tableta
    const pide = (x, n) => { if (x.s) return 0; const l = tituloDe(liga, x.c, true).length; return Math.min(250, n > 1 ? l * 9 + 18 : Math.ceil(l / 2) * 10 + 30) * (ancha ? 0.82 : 1.46); };
    // los que se pisan van en carriles; uno de última hora se corre para no salirse
    filas.forEach((f) => {
      const fin = [];
      f.linea.forEach((x) => {
        x.x = Math.min(x.m - h0 * 60, total - x.d);
        let k = fin.findIndex((y) => y <= x.x);
        if (k < 0) k = fin.push(0) - 1;
        fin[k] = x.x + x.d + 4;
        x.k = k;
      });
      // el bloque empieza en su hora y se estira para que se lea el nombre, hasta donde empieza el siguiente
      f.linea.forEach((x) => {
        const sig = Math.min(total, ...f.linea.filter((y) => y !== x && y.k === x.k && y.x > x.x).map((y) => y.x));
        x.d = Math.min(sig - x.x, Math.max(x.d, pide(x, fin.length)));
      });
      f.n = Math.max(1, fin.length, f.noche.length);
    });
    return { filas, h0, total, noche: filas.some((f) => f.noche.length), suele: filas.some((f) => f.linea.some((x) => x.s)) };
  }, [liga, sem, hoyK, J, ser, DE, pasa, est, minimo]);
  const nh = S.total / 60, cada = ancha ? 1 : 2, pc = (m) => (m / S.total * 100).toFixed(3) + '%';
  const ahora = minutosDelDia(liga.ahora) - S.h0 * 60, hoy = ahora >= 0 && S.filas.some((f) => f.k === hoyK);
  const bloque = (x, n, estilo) => {
    if (x.s) return <span key={'s' + x.m} className="ev-zb su" style={estilo} title={nombreSv(liga, x.sv)}><time>{horaDeMin(x.m)}</time><b><Escudo sv={x.sv} t={24} />{siglaDe(x.sv)}</b></span>;
    const c = x.c, e = est(c), camp = conPuesto(liga, x.ll, 'Campeón'), h = c.sh && e === 'prox' ? 'Sin hora' : hora(est.cuando(c)), t = tituloDe(liga, c, true);
    const pasa_ = { vivo: 'En vivo', cancelado: 'Cancelado', pausa: 'En pausa' }[e];
    return (
      <button type="button" key={c.link || c.sv + c.t + c.n} className={'ev-zb ' + e + (n > 1 ? ' fin' : '')} style={{ '--k': colorSv(liga, c.sv), '--q': tintaSobre(colorSv(liga, c.sv)), ...estilo }}
        aria-label={[t, nombreSv(liga, c.sv), h, pasa_ || (camp.length ? gano(camp) : '')].filter(Boolean).join(', ')} title={t} onClick={() => tocar(c)}>
        <time><Escudo sv={c.sv} t={24} />{pasa_ || h}{grabN(c) ? <i className="gm" /> : null}</time><b>{t}</b>
      </button>
    );
  };
  return (
    <div className={'ev-z' + (S.noche ? ' no' : '')} style={{ '--nh': nh }} role="group" aria-label="La semana, por hora">
      <div className="ev-zr" aria-hidden="true">
        <span />{S.noche ? <span>Madrugada</span> : null}
        <div>{Array.from({ length: Math.ceil(nh / cada) }, (_, i) => <span key={i} style={{ left: pc(i * cada * 60) }}>{horaDeMin((S.h0 + i * cada) * 60)}</span>)}
          {hoy ? <em style={{ left: pc(ahora) }}>Ahora</em> : null}</div>
      </div>
      <div className="ev-zf" style={{ gridTemplateRows: S.filas.map((f) => 'minmax(' + Math.max(72, f.n * 48 + 3) + 'px,' + f.n + 'fr)').join(' ') }}>
        {S.filas.map((f) => (
          <section key={f.k} className={'ev-zd' + (f.k === hoyK ? ' hoy' : f.k > hoyK ? ' fut' : '')} aria-label={mayus(DIAS[fd(f.k).getUTCDay()]) + ' ' + fd(f.k).getUTCDate()}>
            <h3>{f.k === hoyK ? 'Hoy' : mayus(DIAS[fd(f.k).getUTCDay()].slice(0, 3))}<b>{fd(f.k).getUTCDate()}</b></h3>
            {S.noche ? <div className="ev-zn">{f.noche.map((x) => bloque(x, f.noche.length))}</div> : null}
            <div className="ev-zp">
              {f.linea.length || f.noche.length ? null : <p>{f.k >= hoyK ? 'Todavía no hay nada anunciado' : ser ? 'Sin eventos en ' + siglaDe(ser) : 'Sin eventos'}</p>}
              {f.linea.map((x) => bloque(x, f.n, { left: pc(x.x), width: 'calc(' + pc(x.d) + ' - 4px)', top: 'calc(' + (x.k / f.n * 100).toFixed(2) + '% + 3px)', height: 'calc(' + (100 / f.n).toFixed(2) + '% - 6px)' }))}
              {f.k === hoyK && ahora >= 0 ? <i style={{ left: pc(ahora) }} /> : null}
            </div>
          </section>
        ))}
      </div>
      {S.suele ? <p className="ev-zl"><i />Con borde: a esa hora suele haber, todavía sin anunciar</p> : null}
    </div>
  );
}
