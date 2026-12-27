// ⏳ DESPUÉS DE UN PEDIDO QUE FALLÓ, SE ESPERA (27/12/2026). Lo que se guarda cinco minutos en memoria (el Pase, los niveles, los
// roles, los fondos, los servidores) se pedía de nuevo con cada pieza que se dibujaba si el anterior había fallado: con el
// Worker caído, una pestaña quieta hacía 145 pedidos en diez minutos en vez de 29, justo cuando menos convenía. Medido ese día.
// La primera espera son 15 s, lo que el borde guarda un error (`delBorde()` de bot/paginas/_worker.js); después, el doble
/** `{puede, bien, mal}`: `puede()` dice si ya se puede volver a pedir */
export function esperaTrasFallo(primera = 15000, tope = 300000) {
  let n = 0, hasta = 0;
  return {
    puede: () => Date.now() >= hasta,
    bien() { n = 0; hasta = 0; },
    mal() { hasta = Date.now() + Math.min(tope, primera * 2 ** n); n += 1; },
  };
}
