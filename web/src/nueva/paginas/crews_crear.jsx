// FUNDAR UNA CREW: el nombre, la sigla, el lema, el escudo armado pieza por pieza y cómo se entra.
// El catálogo del escudo y su código son los de hoy (`web/src/escudo.jsx`); fundar es la acción `crear` de
// `web/src/crews.js`, con las mismas reglas del servidor (verificado, el precio que diga el servidor, 7 días entre crews).
// La portada es una de seis escenas nuestras (`portada`, 28/12/2026) y la imagen de escudo pasa por el filtro del servidor.
import { useState } from 'react';
import { num } from '../../liga.js';
import { accionCrew, crewsAbiertas, errorCrew } from '../../crews.js';
import { COLORES, Escudo, NOMBRE_BORDE, NOMBRE_DIVISION, NOMBRE_FORMA, NOMBRE_SIMBOLO, codigoEscudo, piezasHoy, sugerirSigla } from '../../escudo.jsx';
import { Boton, useLiga } from '../piezas.jsx';
import { ENTRADA } from './crews_lista.jsx';
import { aBase64 } from '../../imagen.js';
import { EligePortada, ImagenEscudo, cls, entrar, nombreCrew, portadaCrew } from './comunidad_util.jsx';

// las piezas nuevas del escudo se abren con la tarjeta de crew (`tj`, 4 de enero): hasta entonces el servidor no las guarda, así que no se
// ofrecen. La lista llega después de dibujar: por eso es función
const piezas = () => {
  const h = piezasHoy(crewsAbiertas());
  return { forma: ['Forma', h.forma, NOMBRE_FORMA], simb: ['Dibujo', h.simb, NOMBRE_SIMBOLO], div: ['División', h.div, NOMBRE_DIVISION],
    a: ['Color de fondo', COLORES], b: ['Color del dibujo', COLORES], c: ['Tercer color', COLORES], borde: ['Borde', h.borde, NOMBRE_BORDE] };
};
// el escudo con el que arranca el editor (el de la maqueta): la corona blanca sobre magenta
const DE_ENTRADA = { forma: 'escudo', simb: 'corona', div: 'liso', a: 'e41373', b: 'f6f6f6', c: 'f2b705', borde: 'fino', sigla: '' };
const azar = (xs) => xs[Math.floor(Math.random() * xs.length)];
export const textoCrew = (e) => String(e || '').replace(/Discord Rap Español/g, 'DRA').replace(/\blinks\b/g, 'enlaces').replace(/\blink\b/g, 'enlace').replace(/con Discord/g, 'con tu cuenta').replace(/por Discord/g, 'por mensaje');

/** Armar un escudo: se elige la parte y, debajo, sus opciones dibujadas sobre el escudo de ahora */
export function ArmaEscudo({ e, setE, sigla, port, setPort, extra }) {
  const liga = useLiga();
  const [parte, setParte] = useState('simb');
  const color = parte === 'a' || parte === 'b' || parte === 'c';
  const PIEZAS = piezas();
  const P = PIEZAS[parte];
  return (
    <>
      <div className="cm-ch" role="group" aria-label="Qué parte del escudo">
        {Object.keys(PIEZAS).map((k) => <button key={k} type="button" aria-pressed={k === parte} onClick={() => setParte(k)}>{PIEZAS[k][0]}</button>)}
        {setPort ? <button type="button" aria-pressed={parte === 'pt'} onClick={() => setParte('pt')}>Portada</button> : null}
      </div>
      {parte === 'pt' ? <EligePortada liga={liga} v={port} pon={setPort} /> : <div className={cls('cm-fo2', color && 'co')} role="group" aria-label="Opciones">
        {P[1].map((o) => (
          <button key={o} type="button" aria-pressed={e[parte] === o} aria-label={color ? 'Color ' + (COLORES.indexOf(o) + 1) : (P[2] && P[2][o]) || o}
            style={color ? { background: '#' + o } : undefined} onClick={() => setE(Object.assign({}, e, { [parte]: o }))}>
            {color ? null : <span className="cm-e cm-ed0"><Escudo e={Object.assign({}, e, { [parte]: o })} sigla={sigla} /></span>}
          </button>
        ))}
      </div>}
      <div className="cm-fa">
        <button type="button" className="lk" onClick={() => setE({ forma: azar(PIEZAS.forma[1]), simb: azar(PIEZAS.simb[1]), div: azar(PIEZAS.div[1]),
          a: azar(COLORES), b: azar(COLORES), c: azar(COLORES), borde: azar(PIEZAS.borde[1]), sigla: '' })}>Otro al azar</button>{extra}
      </div>
    </>
  );
}

/** «Funda la tuya». `mia`: lo tuyo (`/api/avisos/crew-mia`) o `null`; `precio`: el de la lista pública */
export function Fundar({ mia, dc, precio, ir, abierto, setAbierto }) {
  const [nombre, setNombre] = useState('');
  const [sigla, setSigla] = useState('');
  const [lema, setLema] = useState('');
  const [esc, setEsc] = useState(null);
  const [entrada, setEntrada] = useState('abierta');
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const [nacio, setNacio] = useState('');
  const [port, setPort] = useState('');
  const [img, setImg] = useState(null);          // la imagen propia: [blob, url]
  const liga = useLiga();
  const enCrew = !!(mia && mia.crew);
  const e = esc || DE_ENTRADA;
  const sg = sigla || sugerirSigla(nombre);
  const cuesta = (mia && mia.precio != null ? mia.precio : precio);
  const saldo = mia && typeof mia.saldo === 'number' ? mia.saldo : null;
  const espera = mia && mia.espera_ms > 0 ? Math.max(1, Math.ceil(mia.espera_ms / 86400000)) : 0;
  const listo = nombre.trim().length > 2 && sg.length >= 2 && lema.trim().length >= 10;
  const fundar = async () => {
    if (va || !listo) return;
    setVa(true); setMsg('');
    let j = null;
    try { j = await accionCrew({ accion: 'crear', nombre: nombre.trim(), sigla: sg.trim(), desc: lema.trim(), entrada, ...(img ? { img: await aBase64(img[0]) } : { escudo: codigoEscudo(e) }) }); if (j && j.ok && port) await accionCrew({ accion: 'portada', pt: port }); } catch (x) { j = { error: 'red' }; }
    setVa(false);
    if (j && j.ok) setNacio(nombre.trim());
    else if (j) setMsg(textoCrew(errorCrew(j)));
  };
  return (
    <section className={cls('cm-m', enCrew && 'chi')} id="cmfu" aria-labelledby="cmc4">
      {enCrew ? (
        <div className="an cm-f0">
          <div><h2 className="gr" id="cmc4">Funda la tuya</h2><p>Para fundar otra, primero sales de la tuya y esperas 7 días. El escudo lo puedes ir armando.</p></div>
          <Boton tono="n" chico aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>{abierto ? 'Cerrar' : 'Armar un escudo'}</Boton>
        </div>
      ) : null}
      <div className="an cm-fu" hidden={enCrew && !abierto}>
        <div className="cm-fv" style={portadaCrew(liga, null, { pt: port }) || undefined}>
          <div><span className="cm-e cm-ed0">{img ? <img src={img[1]} alt="" /> : <Escudo e={e} sigla={sg} />}</span></div>
          <b className="gr">{nombre.trim() || 'El nombre de tu crew'}</b>
          <span>{sg || 'TÚ'}</span>
        </div>
        <div className="cm-fd">
          {enCrew ? null : <h2 className="gr" id="cmc4">Funda la tuya</h2>}
          <div className="cm-fi2">
            <label>Nombre<input className="cm-in1" value={nombre} maxLength={24} placeholder="De 3 a 24 letras" onChange={(ev) => setNombre(ev.target.value)} /></label>
            <label>Sigla<input className="cm-in1" value={sigla} maxLength={4} placeholder={sugerirSigla(nombre) || 'Sale sola'} onChange={(ev) => setSigla(ev.target.value.toUpperCase().replace(/[^A-ZÑ0-9]/g, ''))} /></label>
            <label className="w">Lema<input className="cm-in1" value={lema} maxLength={160} placeholder="Lo que los representa, de 10 a 160 letras" onChange={(ev) => setLema(ev.target.value)} /></label>
          </div>
          <ArmaEscudo e={e} setE={setEsc} sigla={sg} port={port} setPort={setPort} extra={<ImagenEscudo hay={!!img} pon={setImg} mal={setMsg} />} />
          <div className="cm-ch" role="group" aria-label="Cómo se entra">
            {Object.keys(ENTRADA).map((k) => <button key={k} type="button" aria-pressed={k === entrada} onClick={() => setEntrada(k)}>{ENTRADA[k][0]}</button>)}
          </div>
          <div className="cm-fb2">
            {nacio ? (
              <><p role="status"><b>Nació {nacio}.</b> Ahora invita a tu gente: con dos que compitan ya hay cofre.</p><Boton tono="v" chico onClick={() => ir('crews/manejar')}>Invitar a mi gente</Boton></>
            ) : enCrew ? <p>Ya estás en {nombreCrew(mia.crew)}. Arma el escudo que quieras, pero para fundar primero sales y esperas 7 días.</p>
              : !dc ? <><p>Arma el tuyo ahora. Para fundarla entras con tu cuenta{cuesta ? ' y cuesta ' + num(cuesta) + ' Puntos de Tienda' : ''}.</p><Boton onClick={() => entrar()}>Entrar</Boton></>
                : !mia ? <p className="cm-mu" role="status">Mirando tu cuenta</p>
                  : !mia.de ? <><p>Las crews son de quienes ya se verificaron en DRA.</p><Boton onClick={() => ir('cuenta')}>Verificarme</Boton></>
                    : espera ? <p>Saliste de una crew hace poco: puedes fundar la tuya en {espera} {espera === 1 ? 'día' : 'días'}.</p>
                      : (
                        <>
                          <p role="status">{msg || (cuesta ? 'Cuesta ' + num(cuesta) + ' Puntos de Tienda, una sola vez.' + (saldo !== null ? ' Tienes ' + num(saldo) + '.' : '') : 'Tú eres quien lidera.') + ' El nombre lo cambias cada 30 días.'}</p>
                          <Boton cargando={va} disabled={!listo || (saldo !== null && cuesta > saldo)} onClick={fundar}>{!listo ? (nombre.trim().length > 2 ? 'Escribe su lema' : 'Ponle nombre') : cuesta ? 'Fundar por ' + num(cuesta) : 'Fundar'}</Boton>
                        </>
                      )}
          </div>
        </div>
      </div>
    </section>
  );
}
