// ✏️ «EDITAR PERFIL» (la hoja `.zed` del dibujo final): tu fondo, tu frase y tus redes, y arriba se ve al momento cómo queda tu cabecera.
//
// · El fondo guarda al tocarlo (`ponerFondoPerfil()` de fondos.js); la posición, al soltar la barra; la frase, al salir del campo.
// · Subir una imagen es del Premium y pasa por el filtro de siempre (`fondo()` en bot/avisos.js). El módulo que la achica se baja
//   recién al elegir una.
// · Las redes son las que ya conectaste en tu cuenta. Para cambiarlas hay que confirmarla otra vez: la página no guarda ese permiso.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { FRASE_MAX, errorPerfilTx, guardarPerfilMio } from '../../perfil_extra.js';
import { POS_PORTADA, eleccion, escenaCel, pedirMiFondo, ponerFondoPerfil, ponerPosPortada, urlFondo } from '../../fondos.js';
import { escena } from '../piezas.jsx';
import { abrirPremium } from '../premium.jsx';
import { W, useCuentaEst } from './cuenta_util.jsx';
import css from './perfiles_editar.css?inline';

const urlDe = (x) => { const m = /url\("?([^")]+)"?\)/.exec(String(x || '')); return m ? m[1] : ''; };
const MALA = /[<>@]|https?:|www\.|discord\.gg|\.(com|gg|net|org|ly|io)\b/i, llana = (s) => s.replace(/\s+/g, ' ').trim();
const NRED = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', x: 'X', twitch: 'Twitch', spotify: 'Spotify' };

export default function Editar({ liga, k, f, fo, frase, redes, svg, foco, alEscribir, alMover }) {
  usarCss('n-perfil-editar', css);
  const est = useCuentaEst(), caja = useRef(null), campo = useRef(null), [mio, setMio] = useState(null), [fMal, setFMal] = useState('');
  const [oc, setOc] = useState(''), [tx, setTx] = useState(frase || ''), [msgT, setMsgT] = useState(''), [msgR, setMsgR] = useState(null), [msgF, setMsgF] = useState('');
  const ini = fo && Array.isArray(fo[4]) && fo[4].length === 2 ? fo[4] : POS_PORTADA, [y, setY] = useState(ini[1]);
  const guardada = useRef(frase || ''), ult = useRef(frase || ''), mov = useRef(null);
  ult.current = tx;
  useEffect(() => { let vivo = true; pedirMiFondo().then((j) => { if (vivo) setMio(j); }).catch(() => {}); return () => { vivo = false; }; }, []);

  // arriba tiene que verse la cabecera que estás cambiando: la página se acomoda para que su final quede sobre la hoja, y al cerrar vuelve
  useLayoutEffect(() => {
    const d = caja.current && caja.current.closest('dialog'), r = caja.current && caja.current.getRootNode(), pie = r && r.querySelector && (r.querySelector('.pf-zhe .pf-zt9') || r.querySelector('.pf-zhe .pf-zac'));
    if (!d || !pie) return undefined;
    const antes = window.scrollY, t = requestAnimationFrame(() => {
      const alto = d.getBoundingClientRect().height;
      window.scrollTo({ top: Math.max(0, window.scrollY + pie.getBoundingClientRect().bottom - (window.innerHeight - alto) + 12), behavior: 'instant' });
      if (foco === 'fr' && campo.current) campo.current.focus({ preventScroll: true });
      if (foco === 're') { const b = caja.current.querySelector('.pf-zr9 button'); if (b) b.focus({ preventScroll: true }); }
    });
    return () => { cancelAnimationFrame(t); window.scrollTo({ top: antes, behavior: 'instant' }); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── tu fondo ──
  const pu = (mio && mio.puede) || {}, mf = (mio && mio.fondo) || null, mia = urlDe(urlFondo((mf && (mf.pend || mf.url)) || (fo && fo[0])));
  const e = eleccion(fo, 'perfil'), hay = !!(fo && urlFondo(fo[0])), on = (e === 'mia' && !hay) || e === 'auto' ? (hay && fo[1] ? 'mia' : 'auto') : e;
  const ops = [['auto', 'El de la Liga', escena(liga, 'escena')], ['bandera', 'Tu bandera', f.cc ? '/banderas/g/' + String(f.cc).toLowerCase() + '.webp' : ''], ['servidor', 'Tu servidor', escenaCel(f.sv)], ['mia', 'Tu imagen', mia || escena(liga, 'ia-callejon')]].filter((x) => x[2]);
  const elige = async (op) => {
    if (oc) return;
    if (op === 'mia' && !hay) { const i = caja.current.querySelector('#pf-zfi9'); if (pu.si && i) i.click(); else noPuede(); return; }
    setOc(op); setMsgF('');
    try { await ponerFondoPerfil(k, op); setMsgF('Guardado. Ya se ve arriba.'); } catch (er) { setMsgF('No se pudo guardar. Prueba de nuevo.'); }
    setOc('');
  };
  const noPuede = () => { if (pu.prem && pu.pFalta) setMsgF('Subir tu imagen se abre en el nivel ' + pu.pFalta + ' del Pase' + (pu.pNivel != null ? '. Vas en el ' + pu.pNivel : '') + '.'); else abrirPremium(); };
  const sube = async (a) => {
    if (!a) return;
    setOc('mia'); setMsgF('Subiendo tu imagen');
    try {
      const [{ achicarFondo, pedirFondo }, { aBase64 }] = await Promise.all([import('../../cuenta.jsx'), import('../../imagen.js')]);
      const b = await achicarFondo(a), j = await pedirFondo('fondo', { img: await aBase64(b), perfil: true });
      setMio(j);
      await ponerFondoPerfil(k, 'mia', j.fondo && j.fondo.url);
      setMsgF(j.filtro === 'ok' ? 'Lista. Ya se ve arriba.' : 'La Liga la mira primero. Cuando la apruebe, se ve.');
    } catch (er) { setMsgF((er && er.message) || 'No se pudo subir. Prueba de nuevo.'); }
    setOc('');
  };
  const mueve = (n) => {
    setY(n); alMover([ini[0], n]); clearTimeout(mov.current);
    mov.current = setTimeout(() => { mov.current = null; ponerPosPortada(k, [ini[0], n]).then(() => setMsgF('Guardado. Así la ven todos.')).catch(() => setMsgF('No se pudo guardar la posición.')); }, 700);
  };

  // ── tu frase: arriba se ve mientras la escribes y se guarda al salir del campo o al cerrar ──
  const mala = MALA.test(tx), guarda = (x) => {
    const l = llana(x);
    if (MALA.test(l) || l === guardada.current) return;
    const a = guardada.current; guardada.current = l;
    guardarPerfilMio({ frase: l }).then((j) => { if (j.error) { guardada.current = a; setFMal(errorPerfilTx(j.error)); } else setMsgT(l ? 'Guardada.' : 'Listo, quitaste tu frase.'); });
  };
  useEffect(() => () => { guarda(ult.current); alEscribir(null); alMover(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── tus redes ──
  const R = est.REDES, sabe = !!(R && est.token && !R.error), ya = (sabe && R.guardadas) || [], pub = (sabe && R.publicas) || [];
  const puesta = (t) => (sabe ? ya.some((x) => x.t === t) : redes.some((x) => x[0] === t));
  const red = async (t) => {
    if (!sabe) { setMsgR({ t: 'Para cambiarlas, confirma tu cuenta otra vez.', b: true }); return; }
    const m = pub.find((x) => x.t === t);
    if (!m && !puesta(t)) { setMsgR({ t: 'No la encontré. Conéctala en los ajustes de tu cuenta, en Conexiones, con «Mostrar en el perfil».' }); return; }
    const ids = ya.map((x) => x.t + ':' + x.n);
    setOc('red'); setMsgR({ t: 'Guardando' });
    const r = W.cuentaRedes ? await W.cuentaRedes(puesta(t) ? ids.filter((x) => x.split(':')[0] !== t) : ids.concat(m.t + ':' + m.n)) : '';
    setMsgR({ t: String(r || 'Guardado.').replace(/^✓ /, '') }); setOc('');
  };

  return (
    <div className="pf-zed" ref={caja}>
      <div><h3>Tu fondo</h3>
        <div className="pf-zfo9" role="group" aria-label="Elige tu fondo">{ops.map(([op, t, u]) => <button key={op} type="button" aria-pressed={on === op} disabled={!!oc} onClick={() => elige(op)}><img src={u} alt="" /><b>{t}</b></button>)}</div>
        {mio && !pu.si ? <button type="button" className="pf-lk pf-zsub9" onClick={noPuede}>Subir una imagen</button>
          : <><input className="ocu" id="pf-zfi9" type="file" accept="image/*" disabled={!mio || !!oc} onChange={(ev) => { sube(ev.target.files && ev.target.files[0]); ev.target.value = ''; }} /><label className="pf-lk pf-zsub9" htmlFor="pf-zfi9">Subir una imagen</label></>}
        <label className="pf-ftpo" htmlFor="pf-ftpo">Súbela o bájala</label><input id="pf-ftpo" className="pf-ftra" type="range" min="0" max="100" value={y} onChange={(ev) => mueve(Number(ev.target.value))} />
        <p role="status">{msgF || 'También sale en tu lado del cara a cara. La imagen que subas pasa por una revisión.'}</p></div>
      <div><h3><label htmlFor="pf-zfr1">Tu frase</label></h3>
        <div className="pf-ed4"><input id="pf-zfr1" ref={campo} maxLength={FRASE_MAX} value={tx} placeholder="Algo que te represente" autoComplete="off" enterKeyHint="done"
          onChange={(ev) => { const v = ev.target.value; setTx(v); setMsgT(''); setFMal(''); if (!MALA.test(v)) alEscribir(llana(v)); }} onBlur={() => guarda(tx)} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.currentTarget.blur(); } }} /><span>{llana(tx).length} de {FRASE_MAX}</span></div>
        <p role="status">{fMal || (mala ? 'Quita el enlace o la arroba para guardarla.' : msgT || (llana(tx) && llana(tx) !== guardada.current ? 'Ya se ve arriba.' : 'Sin enlaces ni arrobas.'))}</p></div>
      <div><h3>Tus redes</h3>
        <div className="pf-zr9">{Object.keys(NRED).map((t) => <button key={t} type="button" aria-pressed={puesta(t)} disabled={oc === 'red'} onClick={() => red(t)}><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">{svg[t]}</svg><b>{NRED[t]}</b></button>)}</div>
        <p role="status">{msgR ? msgR.t : 'Salen las que ya tienes conectadas en tu cuenta. Toca para mostrar u ocultar.'}{msgR && msgR.b ? <> <button type="button" className="pf-lk" onClick={() => { if (W.urlLogin) window.location.href = W.urlLogin(true); }}>Confirmar mi cuenta</button></> : null}</p></div>
    </div>
  );
}
