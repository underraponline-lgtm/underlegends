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
// ⚠️ De la maqueta NO se dibuja: el cartel, el versus y la historia de ejemplo (son datos de ejemplo) ni «¿Ya tienes uno?»
// (subir uno propio no existe). El precio de Premium no se escribe; el de los Puntos lo dice el servidor.
import { useEffect, useState } from 'react';
import { Boton, Hoja, Vacio } from '../piezas.jsx';
import { num } from '../../liga.js';
import { tagPropio, useTagPropio } from './cuenta_util.jsx';

const COLORES = [['Blanco', '#ffffff'], ['Negro', '#0b0b0c'], ['Rosa', '#e41373'], ['Verde', '#29b298'], ['Amarillo', '#ffd84d']];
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
const Tinta = ({ u, color, alt }) => (u ? <i className="ct-ti" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} style={{ '--u': url(u), '--k': color || '#ffffff' }} /> : null);
const Colores = ({ v, alCambiar }) => (
  <div className="ct-ptc" role="group" aria-label="Color">
    {COLORES.map(([n, c]) => <button type="button" key={c} className="ct-b" aria-label={n} aria-pressed={v === c} style={{ '--k': c }} onClick={() => alCambiar(c)} />)}
  </div>
);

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
        x.fillStyle = color;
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

/** El muro: los tags de todos, cada uno con su color y su nombre */
function Muro({ liga }) {
  const [tags, setTags] = useState(null);
  useEffect(() => {
    let vivo = true;
    fetch('/api/tag-propio/todos', { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (vivo && j && j.ok && j.tags) setTags(j.tags); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  const xs = tags ? Object.keys(tags).filter((k) => Array.isArray(tags[k]) && tags[k][0]).slice(0, 24) : [];
  if (!xs.length) return null;
  return (
    <ul className="ct-mu">{xs.map((k) => {
      const n = liga.nombreDe(k, '');
      return <li key={k}><Tinta u={tags[k][0]} color={tags[k][1]} alt={n ? 'Tag de ' + n : 'Un tag'} />{n ? <span>{n}</span> : null}</li>;
    })}</ul>
  );
}

export default function TagPropio({ liga, dc, ir }) {
  const [T, repinta, reintentar] = useTagPropio(dc);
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
  const colOp = color || '#ffffff';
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

  let tuyo;
  if (ops.length) {
    tuyo = (
      <>
        <h2>Ya salió. Elige el tuyo</h2>
        <p className="ct-tin">{ops.length === 1 ? 'Salió uno.' : 'Salieron ' + ops.length + ', cada uno en otro estilo.'} Te quedas con uno, y ese ya no le sale a nadie más.</p>
        <div className="ct-ac">
          {op == null ? <p>Toca el que más te guste.</p> : (
            <>
              <Colores v={colOp} alCambiar={setColor} />
              {seguro
                ? <><p>{ops.length > 1 ? 'Si te quedas con este, los otros se borran y no vuelven.' : 'Este queda como tu tag.'}</p>
                  <div className="ct-bs"><Boton tono="m" chico cargando={va} onClick={() => mandar({ accion: 'elegir', id: P.id, n: op, color: colOp }, 'Listo: ese es tu tag.')}>Sí, este es el mío</Boton>
                    <button type="button" className="ct-lk" onClick={() => setSeguro(false)}>Seguir mirando</button></div></>
                : <Boton tono="m" chico onClick={() => setSeguro(true)}>Quedarme con este</Boton>}
            </>
          )}
        </div>
      </>
    );
  } else if (P) {
    tuyo = <><h2>Lo estamos dibujando</h2><p className="ct-tin">Ya recibimos tu pedido. Cuando salga, lo eliges aquí mismo.</p></>;
  } else if (!T.premium) {
    tuyo = (
      <>
        <h2>El tuyo, con Premium</h2>
        <p className="ct-tin">Cuentas cómo rapeas y algo que sea tuyo, y sale tu nombre dibujado en varios estilos. Es de Premium.</p>
        <div className="ct-ac"><Boton tono="m" chico onClick={() => ir('pase')}>Ver Premium</Boton></div>
      </>
    );
  } else {
    tuyo = (
      <>
        <h2>El tuyo no lo ves hasta que sale</h2>
        <p className="ct-tin">Cuenta cómo rapeas y algo que sea tuyo: una corona, un cuchillo, tu perro.{T.aka ? ' Sale con tu nombre: ' + T.aka + '.' : ''}</p>
        <form onSubmit={(e) => { e.preventDefault(); if (largo >= 3 && !va) mandar({ accion: 'pedir', texto: texto.trim(), precio }, 'Recibido. Lo estamos dibujando.'); }}>
          <label htmlFor="ct-tg-tx">Cómo rapeas y algo tuyo</label>
          <textarea id="ct-tg-tx" maxLength={240} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="ct-ac">
            <p>{precio ? 'Este cuesta ' + num(precio) + ' Puntos de Tienda.' : 'El de este mes no te cuesta Puntos.'}</p>
            <Boton tono="m" chico type="submit" cargando={va} disabled={largo < 3}>{precioNuevo != null ? 'Pedirlo a ese precio' : 'Pedir mi tag'}</Boton>
          </div>
        </form>
      </>
    );
  }

  return (
    <div className="ct-tp">
      <section className="ct-tv"><div className="ct-an">
        <button type="button" className="ct-lk" onClick={() => ir('cuenta/tuyo')}>Volver a lo tuyo</button>
        <h1 className="ct-gr">Cada quien con su tag</h1>
        <p className="ct-tin">Tu nombre dibujado, y ninguno se parece al de al lado. Sale en el cartel de tu liga, en el versus y en las historias. En tu tarjeta y en las listas sigue tu nombre en letras.</p>
        <Muro liga={liga} />
      </div></section>

      <section className="ct-co"><div className={'ct-an' + (ops.length ? ' ct-dos' : '')}>
        {ops.length ? (
          <div className="ct-cu ct-de" role="group" aria-label="Las opciones que salieron">
            {ops.map((o, i) => (
              <button type="button" key={o.n} className="ct-b" aria-pressed={op === o.n} aria-label={'Opción ' + (i + 1)} onClick={() => { setOp(o.n); setSeguro(false); }}>
                <Tinta u={o.u} color={op === o.n ? colOp : '#ffffff'} />
              </button>
            ))}
          </div>
        ) : null}
        {tuyo}
        <p className="ct-fn" role="status">{msg}</p>
        <ul className="ct-rg">
          <li><b>No se repite.</b> El que eliges ya no le sale a nadie más.</li>
          <li><b>Uno nuevo cada mes.</b> Los de antes se quedan guardados.</li>
          <li><b>No se regala.</b> Es sólo de quien lo pidió.</li>
          <li><b>Una persona lo revisa</b> antes de que salga.</li>
        </ul>
      </div></section>

      {mio ? (
        <section className="ct-ll"><div className="ct-an">
          <div className={'ct-prv ct-de' + (colMio === '#0b0b0c' ? ' ct-cl' : '')}><Tinta u={mio.u} color={colMio} alt="Tu tag en el color elegido" /></div>
          <h2>El color lo pones tú</h2>
          <p className="ct-tin">Es tuyo y te lo llevas sin fondo, para tus portadas, tus videos y tus redes.{mio.puesto ? '' : ' Ahora no lo llevas puesto.'}</p>
          <Colores v={colMio} alCambiar={setColor} />
          <div className="ct-bs">
            {color && color !== mio.color ? <Boton tono="v" chico cargando={va} onClick={() => mandar({ accion: 'color', id: mio.id, color }, 'Guardado: ese es su color.')}>Guardar el color</Boton> : null}
            <Boton tono="m" chico cargando={va} onClick={() => bajar(false)}>Bajar sin fondo</Boton>
            <Boton tono="n" chico cargando={va} onClick={() => bajar(true)}>Para historia</Boton>
            {mio.puesto
              ? <button type="button" className="ct-lk" disabled={va} onClick={() => mandar({ accion: 'quitar' }, 'Listo: vuelve tu nombre en letras.')}>Quitármelo</button>
              : <button type="button" className="ct-lk" disabled={va} onClick={() => mandar({ accion: 'poner', id: mio.id }, 'Listo: ya lo llevas puesto.')}>Ponérmelo</button>}
          </div>
          {guardados.length ? (
            <>
              <p className="ct-tin"><b>Los que tienes guardados</b></p>
              <ul className="ct-gd">{guardados.map((g) => (
                <li key={g.id}><Tinta u={g.u} color={g.color} alt="Un tag guardado" />
                  <button type="button" className="ct-lk" disabled={va} onClick={() => mandar({ accion: 'poner', id: g.id }, 'Listo: ya llevas ese.')}>Ponerme este</button></li>
              ))}</ul>
            </>
          ) : null}
        </div></section>
      ) : null}

      <Hoja titulo="Tu tag, listo" abierta={!!baja} alCerrar={() => { if (baja) { try { URL.revokeObjectURL(baja.u); } catch (e) { /* ya suelta */ } } setBaja(null); }} className="ct-dl">
        {baja ? (
          <>
            <img alt="Tu tag" src={baja.u} />
            <p>Si no baja solo, mantén el dedo sobre la imagen.</p>
            <Boton tono="m" chico href={baja.u} download={baja.nombre}>Guardar</Boton>
          </>
        ) : null}
      </Hoja>
    </div>
  );
}
