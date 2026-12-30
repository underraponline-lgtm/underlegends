// Una parte que se baja al abrirla y que, si ya bajó, se dibuja en el momento. `lazy` con una promesa siempre enseña antes un cuadro de
// espera, aunque el archivo ya esté; contestándole al instante, no.
// Una página que tiene partes así exporta `antes(ruta)`: lo que le falta bajar para esa dirección (una promesa) o `null`. Con eso, al
// cambiar de página se espera todo junto y lo nuevo aparece entero, sin un hueco negro en medio (App.jsx).
import { lazy } from 'react';

export function perezosa(trae) {
  let listo = null;
  const baja = () => (listo ? Promise.resolve(listo) : trae().then((m) => { listo = m; return m; }));
  const C = lazy(() => (listo ? { then: (ok) => ok(listo) } : baja()));
  C.falta = () => (listo ? null : baja());
  return C;
}
