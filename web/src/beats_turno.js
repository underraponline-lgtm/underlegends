// 🔁 A QUÉ BEAT LE TOCA (22/12/2026). Dlx: *«se repiten casi siempre los mismos cuando la cosa es promocionar»*.
//
// Hasta ese día el beat salía del nombre del círculo (`hash(id) % cuántos`): «La Liga», «Promos» y cada servidor tenían UNO
// para siempre, hubiera 5 o 500. Ahora se reparte como un mazo: suena el que esta persona todavía no escuchó y, cuando ya los
// escuchó todos, uno de los que hace más que no suena.
//   · lo escuchado se anota en este navegador (`lg:beats-oidos`: archivo → en qué orden sonó), recién cuando SUENA: bajarlo
//     de antes no cuenta
//   · mientras el visor está abierto, un círculo no cambia de beat: `precargar()` baja el mismo que después toca `tocar()`
//   · dos seguidos del mismo beatmaker, sólo si no queda otro
// Sin React ni audio: lo prueba `node herramientas/probar_beats_turno.mjs`.
export function hacerTurno(leer, escribir, azar = Math.random) {
  let oidos = null;                 // {archivo: orden}
  let ultimo = '';                  // el beatmaker que sonó último
  const guardado = new Map();       // 'estilo|semilla' → archivo
  const cargar = () => {
    if (oidos) return oidos;
    try { oidos = JSON.parse(leer() || '{}'); } catch (e) { oidos = null; }
    if (!oidos || typeof oidos !== 'object' || Array.isArray(oidos)) oidos = {};
    return oidos;
  };
  const cuando = (p) => Number(cargar()[p.a]) || 0;
  const sacar = (xs, menos) => {
    let c = xs.filter((p) => !menos.has(p.a));
    if (!c.length) c = xs;
    const nuevos = c.filter((p) => !cuando(p));
    // (de los ya oídos, el cuarto que hace más que no suena: siempre el más viejo repetiría el mismo orden cada vuelta)
    if (nuevos.length) c = nuevos;
    else c = c.slice().sort((x, y) => cuando(x) - cuando(y)).slice(0, Math.ceil(c.length / 4));
    const otros = c.filter((p) => p.b !== ultimo);
    if (otros.length) c = otros;
    return c[Math.floor(azar() * c.length) % c.length];
  };
  return {
    /** El lugar en `xs` del beat de ese círculo. El mismo mientras no se llame a `soltar()` */
    elegir(estilo, semilla, xs) {
      if (xs.length < 2) return 0;
      const k = estilo + '|' + semilla;
      const ya = xs.findIndex((p) => p.a === guardado.get(k));
      if (ya >= 0) return ya;
      const p = sacar(xs, new Set(guardado.values()));
      guardado.set(k, p.a);
      return xs.indexOf(p);
    },
    /** El que sigue cuando `xs[i]` se termina y la historia es del mismo estilo */
    siguiente(xs, i) {
      if (xs.length < 2) return 0;
      return xs.indexOf(sacar(xs, new Set([...guardado.values(), xs[i % xs.length].a])));
    },
    /** Empezó a sonar */
    sono(p) {
      const o = cargar();
      o[p.a] = Object.values(o).reduce((m, n) => Math.max(m, Number(n) || 0), 0) + 1;
      ultimo = p.b;
      try { escribir(JSON.stringify(o)); } catch (e) { /* sin guardar: vale para esta visita */ }
    },
    /** Se cerró el visor: la próxima vez, otro beat */
    soltar() { guardado.clear(); },
  };
}
