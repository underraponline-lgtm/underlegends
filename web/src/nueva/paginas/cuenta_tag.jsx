// 🏷️ EL TAG PROPIO: tu nombre dibujado, para el cartel de tu liga, el versus y las historias. Nunca va en las tarjetas.
//
// Todo sale de `/api/tag-propio` (con tu sesión; ver `tagPropio()` en cuenta_util.jsx):
//   GET  → { ok, on, premium, precio, gratis, aka, mio, guardados, pedido }
//   POST → { accion: 'pedir' + texto + precio (el que viste; si cambió contesta `error: 'precio'` con el nuevo: se
//           muestra y se confirma otra vez, nunca se reintenta solo) | 'elegir' + id, n, color | 'color' + id, color | 'poner' + id | 'quitar' }
// y el muro de los de todos, de `/api/tag-propio/todos` (una vez, sin sesión).
//
// ⚠️ APAGADO (`on: 0`) NO SE DIBUJA: sólo un aviso corto con la vuelta a lo tuyo. Un pedido que falla (un 502, sin red)
// no es «apagado»: se deja lo que había y se ofrece probar de nuevo.
// ⚠️ El dibujo es tinta blanca con transparencia: se usa de máscara y se pinta con el color (`.ct-ti`).
// ⚠️ Son de 1 a 8 opciones, no siempre cuatro. Al elegir una las otras se borran: se avisa antes de confirmar.
// ⚠️ La página es la de la maqueta (cuenta_tag_maq.css). El muro, el cartel, el versus y la historia son EJEMPLOS y lo dicen;
// en cuanto tienes opciones o tag, el de ejemplo pasa a ser el tuyo. «¿Ya tienes uno?» no va: subir uno propio no existe.
import { useEffect, useState } from 'react';
import { Cara, Hoja, Vacio, escena } from '../piezas.jsx';
import { usarCss } from '../../css.js';
import maq from './cuenta_tag_maq.css?inline';
import css from './cuenta_tag.css?inline';
import { num } from '../../liga.js';
import { tagPropio, useTagPropio } from './cuenta_util.jsx';
import { abrirPremium } from '../premium.jsx';

const COLORES = [['Blanco', '#ffffff'], ['Negro', '#0b0b0c'], ['Rosa', '#e41373'], ['Verde', '#29b298'], ['Amarillo', '#ffd84d'], ['Dorado', 'oro']];
const ORO = 'linear-gradient(160deg,#fff6be,#ffd84d 35%,#cd8c14 60%,#ffe278 78%,#b0700a)';
const fondo = (c) => (c === 'oro' ? ORO : c || '#ffffff');
// los 24 estilos, con el nombre de quien le tocó el ejemplo
const ESTILOS = [['konan', 'Konan', 'Gótica'], ['recortes', 'Panchok', 'Recortes'], ['bloody', 'Bloody', 'Metal'], ['pixel', 'yinn', '8 bits'], ['gocho', 'Gocho', 'Burbuja'], ['neon', 'Oasis', 'Neón'],
  ['valen', 'Valen', 'Marcador'], ['oeste', 'Zignos', 'Oeste'], ['axinu', 'Axinu', 'Brocha'], ['equipo', 'Over', 'Equipo'], ['number', 'Number', 'Cuchillo'], ['falla', 'Agus', 'Falla'],
  ['walker', 'Walker', 'Floreado'], ['rayo', 'Bau', 'Rayo'], ['sosa', 'Sosa', 'Afiche'], ['japon', 'Abyssus', 'Japonés'], ['ariaxer', 'Ariaxer', 'Tribal'], ['terror', 'LitKunai', 'Terror'],
  ['makmah', 'Makmah', 'Caricatura'], ['esquina', 'Vize', 'Calle'], ['carlosmo', 'Carlosmo', 'Cursiva'], ['cinta', 'Liberia', 'Cinta'], ['mco', 'MCO', 'Aerosol'], ['bloque', 'Fin', 'Bloque']];
const PARES = [['konan', 'bloody'], ['gocho', 'sosa'], ['valen', 'number'], ['ariaxer', 'walker'], ['mco', 'axinu'], ['makmah', 'carlosmo']];
const NOMBRES = Object.fromEntries(ESTILOS.map(([k, n]) => [k, n]));
const DE_MCO = [['mco-comic', 'mco-wild', 'mco-letra', 'mco-filo'], ['mco-recortes', 'mco-oeste', 'mco-cinta', 'mco-equipo']];
const ERROR = {
  entrar: 'Entra con tu cuenta para seguir.',
  apagado: 'Esta parte todavía no está abierta.',
  perfil: 'Primero necesitas estar verificado.',
  premium: 'El tag propio es de Premium.',
  ya: 'Ya tienes un pedido en camino.',
  texto: 'Cuéntanos un poco más: entre 3 y 240 letras.',
  todavia: 'Todavía no puedes pedir otro. Sale uno nuevo cada mes.',
  no_esta: 'Ese ya no está. Recarga y mira de nuevo.',
  color: 'Ese color no sirve. Elige otro.',
  red: 'No pude conectarme. Revisa tu internet y prueba de nuevo.',
};
const textoError = (j) => (j && j.error === 'saldo'
  ? 'No te alcanzan los Puntos de Tienda' + (j.precio ? ': cuesta ' + num(j.precio) + (j.saldo != null ? ' y tienes ' + num(j.saldo) : '') : '') + '.'
  : (j && ERROR[j.error]) || 'No se pudo. Prueba de nuevo en un rato.');

const url = (u) => "url('" + String(u || '').replace(/['\\\n]/g, '') + "')";
/** La tinta de un tag, pintada con `color` */
const Tinta = ({ u, color, alt }) => (u ? <i className="ct-ti" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} style={{ '--u': url(u), '--k': fondo(color) }} /> : null);
const Colores = ({ v, alCambiar, sinOro }) => (
  <div className="pt" role="group" aria-label="Color">
    {COLORES.filter(([, c]) => !sinOro || c !== 'oro').map(([n, c]) => <button type="button" key={c} aria-label={n} aria-pressed={v === c} style={{ '--k': fondo(c) }} onClick={() => alCambiar(c)} />)}
  </div>
);
const Bt = ({ va, k, children, ...r }) => <button type="button" className={'bt' + (k ? ' k' : '') + (va ? ' nv-carga' : '')} disabled={va} style={k ? { '--x': 1 } : undefined} {...r}>{children}</button>;

/** El tag pintado, como imagen para bajar: sin fondo, o parado en una historia. `null` si el navegador no deja leerlo */
function pintar(u, color, historia) {
  return new Promise((ok) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onerror = () => ok(null);
    im.onload = () => {
      try {
        const w = im.naturalWidth * 2, h = im.naturalHeight * 2;
        let c = document.createElement('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(im, 0, 0, w, h);
        x.globalCompositeOperation = 'source-in';
        if (color === 'oro') {
          const g = x.createLinearGradient(0, 0, 0, h);
          [[0, '#fff6be'], [0.35, '#ffd84d'], [0.6, '#cd8c14'], [0.78, '#ffe278'], [1, '#b0700a']].forEach((s) => g.addColorStop(...s));
          x.fillStyle = g;
        } else x.fillStyle = color;
        x.fillRect(0, 0, w, h);
        if (historia) {
          const o = document.createElement('canvas');
          o.width = 1080; o.height = 1920;
          const y = o.getContext('2d');
          y.fillStyle = color === '#e41373' ? '#0b0b0c' : '#d6106a';
          y.fillRect(0, 0, 1080, 1920);
          const s = Math.min(940 / w, 1100 / h);
          y.drawImage(c, 540 - (w * s) / 2, 930 - (h * s) / 2, w * s, h * s);
          c = o;
        }
        c.toBlob((b) => ok(b ? URL.createObjectURL(b) : null), 'image/png');
      } catch (e) { ok(null); }
    };
    im.src = u;
  });
}

export default function TagPropio({ liga, dc, ir }) {
  usarCss('n-tag', maq);
  usarCss('n-tag-2', css);
  const [T, repinta, reintentar] = useTagPropio(dc);
  const [abre, setAbre] = useState(false);    // los cuatro de ejemplo, destapados
  const [tanda, setTanda] = useState(0);
  const [ej, setEj] = useState('');           // el de ejemplo que tocaste
  const [modo, setModo] = useState('con');
  // el precio que la persona tiene a la vista: el del servidor, o el nuevo si cambió mientras escribía
  const [precioNuevo, setPrecioNuevo] = useState(null);
  const [texto, setTexto] = useState('');
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const [op, setOp] = useState(null);          // la opción que miras, de las que salieron
  const [seguro, setSeguro] = useState(false); // ya leyó que las otras se borran
  const [color, setColor] = useState('');
  const [baja, setBaja] = useState(null);      // { u, nombre }: la imagen lista para guardar

  const mandar = (cuerpo, bien) => {
    setVa(true); setMsg('');
    return tagPropio(cuerpo).then((j) => {
      setVa(false);
      if (j && j.ok) { setMsg(bien || ''); setOp(null); setSeguro(false); setColor(''); setPrecioNuevo(null); repinta(); return; }
      if (j && j.error === 'precio' && typeof j.precio === 'number') {
        setPrecioNuevo(j.precio);
        setMsg('El precio cambió mientras escribías. Míralo y, si te parece, pídelo de nuevo.');
        return;
      }
      setMsg(textoError(j));
    });
  };

  if (T === undefined) return <div className="ct-an" role="status"><p className="ct-nota">Cargando…</p></div>;
  if (T === null) {
    return <div className="ct-an ct-tp"><Vacio titulo="No pude cargar tu tag" texto="Algo falló de nuestro lado o no hay conexión. No se perdió nada." boton={{ texto: 'Probar de nuevo', onClick: reintentar }} /></div>;
  }
  if (!T.on) {
    return <div className="ct-an ct-tp"><Vacio titulo="Todavía no está abierto" texto="Esta parte de tu cuenta se abre más adelante." boton={{ texto: 'Volver a lo tuyo', onClick: () => ir('cuenta/tuyo') }} /></div>;
  }
  const mio = T.mio || null;
  const P = T.pedido || null;
  const ops = (P && P.estado === 'elige' && Array.isArray(P.ops) ? P.ops : []).filter((o) => o && o.u);
  const guardados = (T.guardados || []).filter((g) => g && g.u && (!mio || g.id !== mio.id));
  const colMio = color || (mio && mio.color) || '#ffffff';
  const colOp = color === 'oro' ? '#ffffff' : color || '#ffffff';
  const largo = texto.trim().length;
  const precio = precioNuevo != null ? precioNuevo : Number(T.precio) || 0;

  const bajar = (historia) => {
    if (!mio) return;
    setVa(true); setMsg('');
    pintar(mio.u, colMio, historia).then((u) => {
      setVa(false);
      if (u) setBaja({ u, nombre: 'tag-' + (historia ? 'historia' : 'sin-fondo') + '.png' });
      else setMsg('No pude preparar la imagen en este navegador.');
    });
  };

  const tg = (k) => liga.d.r2 + '/web/tg-' + k + '.webp';
  // lo que sale en el cartel, el versus y la historia: tu tag si ya lo tienes (o el que miras), si no el de ejemplo
  const opm = ops.find((o) => o.n === op);
  const suyo = opm ? opm.u : mio ? mio.u : '';
  const ejemplo = suyo || tg(ej || 'mco');
  const quien = suyo ? T.aka || liga.nombreDe((dc && dc.clave) || '', '') || 'Tú' : 'MCO';
  const claveEj = suyo ? (dc && dc.clave) || '' : 'mco';
  const Ej = ({ alt }) => (suyo ? <Tinta u={ejemplo} color={opm ? colOp : colMio} alt={alt} /> : <img data-p="" src={ejemplo} alt={alt} />);
  const cambiaEj = () => {
    if (!abre) { setAbre(true); return; }
    setAbre(false);
    setTimeout(() => { setTanda((n) => 1 - n); setEj(''); setAbre(true); }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 900);
  };
  const lado = (k) => (
    <div className="la"><Cara k={k === 'mco' ? claveEj : k} n={k === 'mco' ? quien : NOMBRES[k]} t={72} className="f" /><div className="cj"><b className="L gr">{k === 'mco' ? quien : NOMBRES[k]}</b>{k === 'mco' && suyo ? <span className="T"><Tinta u={ejemplo} color={opm ? colOp : colMio} /></span> : <img className="T" src={k === 'mco' ? ejemplo : tg(k)} alt={'Tag de ' + NOMBRES[k]} loading="lazy" />}</div></div>
  );

  let pie;
  if (ops.length) {
    pie = (
      <div className="ac">
        {op == null ? <p>Toca el que más te guste.</p> : <>
          <Colores v={colOp} alCambiar={setColor} sinOro />
          {seguro ? <><p>{ops.length > 1 ? 'Si te quedas con este, los otros se borran y no vuelven.' : 'Este queda como tu tag.'}</p>
            <div className="bs2"><Bt va={va} onClick={() => mandar({ accion: 'elegir', id: P.id, n: op, color: colOp }, 'Listo: ese es tu tag.')}>Sí, este es el mío</Bt><button type="button" className="lk" onClick={() => setSeguro(false)}>Seguir mirando</button></div></>
            : <div className="bs2"><Bt onClick={() => setSeguro(true)}>Quedarme con este</Bt></div>}</>}
      </div>
    );
  } else {
    pie = <div className="ac"><div className="bs2"><Bt onClick={cambiaEj}>{abre ? 'Ver otros cuatro' : 'Destapar los cuatro'}</Bt><button type="button" className="lk" onClick={() => { setAbre(false); setEj(''); }}>Taparlos</button></div><p role="status">{abre ? (ej ? suyo ? 'Ese es el suyo.' : 'Ese es el suyo. Abajo ya está puesto.' : 'Toca el que más te guste.') : 'Son cuatro y te quedas con uno.'}</p></div>;
  }
  let pido = null;
  if (!ops.length && P) pido = <p className="di">Lo estamos dibujando. Cuando salga, lo eliges aquí mismo.</p>;
  else if (!ops.length && !T.premium) pido = <div className="bs2"><Bt onClick={abrirPremium}>El mío, con Premium</Bt></div>;
  else if (!ops.length) {
    pido = (
      <form onSubmit={(e) => { e.preventDefault(); if (largo >= 3 && !va) mandar({ accion: 'pedir', texto: texto.trim(), precio }, 'Recibido. Lo estamos dibujando.'); }}>
        <label htmlFor="tg-tx">Cómo rapeas y algo tuyo</label>
        <textarea id="tg-tx" maxLength={240} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <p>{precio ? 'Este cuesta ' + num(precio) + ' Puntos de Tienda.' : 'El de este mes no te cuesta Puntos.'}{T.aka ? ' Sale con tu nombre: ' + T.aka + '.' : ''}</p>
        <div className="bs2"><Bt type="submit" va={va} disabled={va || largo < 3}>{precioNuevo != null ? 'Pedirlo a ese precio' : 'Pedir mi tag'}</Bt></div>
      </form>
    );
  }
  const cartas = ops.length ? ops.map((o) => [o.n, null, o.u]) : DE_MCO[tanda].map((k) => [k, tg(k), null]);
  const elegida = ops.length ? op : ej;

  return (
    <div className="tgp">
      <div className="top an"><button type="button" onClick={() => ir('tienda')}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M14 4l-8 8 8 8" /></svg>Volver a la Tienda</button></div>
      <section className="ver"><div className="an"><h1 className="gr">Cada quien con su tag</h1><p className="in">Veinticuatro estilos, y ninguno se parece al de al lado.</p>
        <ul className="mu">{ESTILOS.map(([k, n, s]) => <li key={k}><img src={tg(k)} alt={'Tag de ' + n} loading="lazy" /><span>{s}</span></li>)}</ul></div></section>
      <section className="co"><div className="an"><h2 className="gr">{ops.length ? 'Ya salió. Elige el tuyo' : 'El tuyo no lo ves hasta que sale'}</h2>
        <p className="in">{ops.length ? (ops.length === 1 ? 'Salió uno.' : 'Salieron ' + ops.length + ', cada uno en otro estilo.') + ' Te quedas con uno, y ese ya no le sale a nadie más.' : 'Cuentas cómo rapeas y algo que sea tuyo: una corona, un cuchillo, tu perro. Salen cuatro, cada uno en otro estilo. Aquí pusimos a MCO de ejemplo.'}</p>
        <div className={'cu' + (ops.length || abre ? ' ab' : '') + (cartas.length === 1 ? ' u1' : '')} role="group" aria-label={ops.length ? 'Las opciones que salieron' : 'Los cuatro de ejemplo'}>
          {cartas.map(([id, src, u], i) => (
            <button type="button" key={i} style={{ '--i': i }} aria-pressed={ops.length || abre ? elegida === id : undefined} aria-label={ops.length || abre ? (ops.length ? 'Opción ' : 'MCO, opción ') + (i + 1) : 'Tapado, opción ' + (i + 1)}
              onClick={() => { if (ops.length) { setOp(id); setSeguro(false); } else if (!abre) setAbre(true); else setEj(id); }}>
              <span className="g"><span className="ta gr">?</span><span className="de">{src ? <img src={src} alt="" /> : <Tinta u={u} color={op === id ? colOp : '#ffffff'} />}</span></span></button>
          ))}
        </div>
        {pie}
        {pido}
        <p className="di" role="status">{msg}</p>
        <ul className="rg"><li><b>¿Te cansaste?</b> Con Premium pides otro con tu mismo AKA, uno nuevo cada mes. Los de antes se quedan guardados.</li><li><b>No se repite.</b> El que eliges ya no le sale a nadie más.</li><li><b>No se regala.</b> Lo de Premium es sólo de quien lo tiene.</li><li><b>Un Mod lo revisa</b> letra por letra, antes de que salga.</li></ul>
      </div></section>
      <section className="pu"><div className="an"><h2 className="gr">Dónde sale</h2><p className="in">Donde se ve en grande: el cartel de tu liga, el versus y las historias. En la tarjeta y en las listas sigue tu nombre en letras.</p>
        <div className="pi" role="group" aria-label="Con tag o con letras">{[['con', 'Con tag'], ['sin', 'Con letras']].map(([m, n]) => <button type="button" key={m} aria-pressed={modo === m} onClick={() => setModo(m)}>{n}</button>)}</div>
        <div className={'cl ' + modo}><img className="fo" src={escena(liga, 'escena')} alt="" loading="lazy" /><div className="ti"><b className="gr">Batallas del día</b><span>Cartel de ejemplo</span></div>
          <ol>{PARES.map(([a, b]) => <li key={a}>{lado(a)}{lado(b)}<b className="vs gr">vs</b></li>)}</ol></div>
        <div className="do">
          <div className="es" id="vs"><img className="fo" src="/escenas/dra.webp" alt="" loading="lazy" /><span className="p1"><Ej alt={'Tag de ' + quien} /></span><b className="me gr">contra</b><img className="p2" src={tg('valen')} alt="Tag de Valen" style={{ objectFit: 'contain' }} loading="lazy" /></div>
          <div className="es" id="hi"><div className="ba"><i /></div><div className="hc"><Cara k={claveEj} n={quien} t={42} /><span>{quien}<small>ejemplo</small></span></div><span className="hp"><Ej alt={'Tag de ' + quien} /></span><div className="tx"><b className="gr">{quien} estrena tag</b><p>Nadie más tiene uno así.</p></div></div>
        </div></div></section>
      <section className="ll"><div className="an"><h2 className="gr">El color lo pones tú</h2><p className="in">Es tuyo y te lo llevas sin fondo, para tus portadas, tus videos y tus redes.{mio && !mio.puesto ? ' Ahora no lo llevas puesto.' : ''}</p>
        <div className={'pr' + (colMio === '#0b0b0c' ? ' cl2' : '')}><Tinta u={mio ? mio.u : ejemplo} color={colMio} alt={mio ? 'Tu tag en el color elegido' : 'El tag de ejemplo en el color elegido'} /></div>
        <Colores v={colMio} alCambiar={setColor} />
        {mio ? <div className="bs2">
          {color && color !== mio.color && color !== 'oro' ? <Bt va={va} onClick={() => mandar({ accion: 'color', id: mio.id, color }, 'Guardado: ese es su color.')}>Guardar el color</Bt> : null}
          <Bt va={va} onClick={() => bajar(false)}>Bajar sin fondo</Bt><Bt k va={va} onClick={() => bajar(true)}>Para historia</Bt>
          <button type="button" className="lk" disabled={va} onClick={() => (mio.puesto ? mandar({ accion: 'quitar' }, 'Listo: vuelve tu nombre en letras.') : mandar({ accion: 'poner', id: mio.id }, 'Listo: ya lo llevas puesto.'))}>{mio.puesto ? 'Quitármelo' : 'Ponérmelo'}</button></div> : null}
        {guardados.length ? <div><p><b>Los que tienes guardados</b></p><ul className="gd">{guardados.map((g) => <li key={g.id}><Tinta u={g.u} color={g.color} alt="Un tag guardado" /><button type="button" className="lk" disabled={va} onClick={() => mandar({ accion: 'poner', id: g.id }, 'Listo: ya llevas ese.')}>Ponerme este</button></li>)}</ul></div> : null}
      </div></section>

      <Hoja titulo="Tu tag, listo" abierta={!!baja} alCerrar={() => { if (baja) { try { URL.revokeObjectURL(baja.u); } catch (e) { /* ya suelta */ } } setBaja(null); }} className="ct-dl">
        {baja ? (
          <>
            <img alt="Tu tag" src={baja.u} />
            <p>Si no baja solo, mantén el dedo sobre la imagen.</p>
            <a className="bt" href={baja.u} download={baja.nombre}>Guardar</a>
          </>
        ) : null}
      </Hoja>
    </div>
  );
}
