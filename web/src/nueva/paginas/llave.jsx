// La llave por su dirección: `#/llave/<n>` (los links que ya circulan y «Compartir»). Monta la misma ventana que abre Eventos
// (`VentanaLlave`, de eventos_llave.jsx); al cerrarla se va a Eventos (salvo que ya se haya ido a otra página desde adentro).
// ⚠️ `#/llave/v:<id>` es la llave EN VIVO y sigue siendo de la página de hoy: si llega acá, esta visita vuelve a la de hoy
// (la misma marca que usa la app cuando la página nueva no carga, `lg:nueva-no`).
import { useEffect } from 'react';
import { Vacio } from '../piezas.jsx';
import { VentanaLlave } from './eventos_llave.jsx';

export default function Llave({ liga, ruta, ir }) {
  const n = String(((ruta && ruta.partes) || [])[0] || '');
  const enVivo = n.indexOf('v:') === 0;
  const vale = /^\d{1,9}$/.test(n);
  useEffect(() => {
    if (!enVivo) return;
    try {
      if (sessionStorage.getItem('lg:nueva-no')) return;
      sessionStorage.setItem('lg:nueva-no', '1');
      window.__lgRecargando = true;
      location.reload();
    } catch (e) { /* sin almacenamiento: queda el aviso de abajo */ }
  }, [enVivo]);
  if (!vale) {
    return (
      <div className="ev-nada" style={{ padding: '80px 24px' }}>
        <Vacio titulo={enVivo ? 'Esta llave se está armando' : 'Esa llave no está'} texto={enVivo ? 'Mírala desde los eventos de hoy.' : 'Puede que el enlace esté mal copiado.'}
          boton={{ texto: 'Ver los eventos', onClick: () => ir('eventos') }} />
      </div>
    );
  }
  return <VentanaLlave liga={liga} n={n} alCerrar={() => { if (/llave/.test(location.pathname + location.hash)) ir('eventos'); }} abrir={(x) => ir('llave/' + encodeURIComponent(x))} ir={ir} />;
}
