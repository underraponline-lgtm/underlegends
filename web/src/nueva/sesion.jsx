// 🔑 «TU SESIÓN SE CERRÓ» (la barra del dibujo, final/une.js `#uls`). La página recuerda quién eres (`lg:dc`) aunque la sesión de
// verdad ya no valga: la campana quedaba en cero y los Puntos no salían, sin decir por qué. Quien lo sabe es el primer pedido
// con cuenta que contesta 401 (`BANDEJA.sinCuenta`, bot/paginas/social.js): aquí no se pregunta nada de más.
import { useState } from 'react';
import { usarCss } from '../css.js';

const CSS = `#uls{position:fixed;left:50%;translate:-50% 0;bottom:calc(22px + var(--sb,0px));z-index:62;display:flex;align-items:center;gap:20px;width:min(720px,calc(100vw - 24px));padding:16px 18px 16px 22px;background:#fff;color:#0b0b0c;box-shadow:7px 8px 0 rgba(3,3,4,.6);font:600 17px/1.3 Archivo,sans-serif}
#uls b{display:block;font-weight:900;font-size:21px;line-height:1.15}#uls span{flex:1}
#uls button{text-align:center;min-height:48px;border:0;cursor:pointer;font:800 17px/1 Archivo,sans-serif;white-space:nowrap}
#uls .en{background:#e41373;color:#fff;padding:0 22px}#uls .no{width:48px;background:none;color:#0b0b0c;font-size:26px}
.nv:has(#uls) .nvv,.nv:has(#lis) #uls{display:none}
@media(max-width:740px){#uls{bottom:calc(92px + var(--sb,0px));display:grid;grid-template-columns:1fr 48px;gap:12px 6px;padding:14px 8px 16px 18px}#uls .en{grid-column:1/3;grid-row:2;margin-right:10px}}`;
const LLAVE = 'lg:ses-no', hoy = () => new Date().toDateString();
const cerradaHoy = () => { try { return localStorage.getItem(LLAVE) === hoy(); } catch (e) { return false; } };

export default function SesionCerrada({ dc, B, entrar }) {
  usarCss('n-sesion', CSS);
  const [no, setNo] = useState(cerradaHoy);
  if (no || !dc || !B || !B.listo || !B.sinCuenta) return null;
  return (
    <div id="uls" role="status">
      <span><b>Tu sesión se cerró</b>Entra otra vez para ver lo tuyo. Se queda abierta mientras sigas viniendo.</span>
      <button type="button" className="en" onClick={entrar}>Entrar</button>
      <button type="button" className="no" aria-label="Cerrar por hoy" onClick={() => { try { localStorage.setItem(LLAVE, hoy()); } catch (e) { /* hasta recargar */ } setNo(true); }}>×</button>
    </div>
  );
}
