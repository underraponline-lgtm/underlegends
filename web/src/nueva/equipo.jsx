// 🛠️ Lo del equipo, en la ventana de quien eres: el Dashboard, Mods y el panel de tu servidor, sólo a quien los tiene. La puerta de verdad
// la pone el Worker en cada pedido. Abren la página de hoy (su remake va después del 4 de enero).
import { tieneMods, useQuienMod } from '../mods.js';
import { useSocio } from '../panelsocio.js';

export default function Equipo({ dc, va }) {
  const Q = useQuienMod(dc, dc.clave || '', '');
  const s = useSocio(true);
  const l = [
    Q.admin ? ['dashboard', 'Dashboard', 'Lo que espera que decidas'] : null,
    tieneMods(Q) ? ['mods', 'Mods', 'Corregir y cuidar la página'] : null,
    s ? ['socio', 'Tu servidor', 'Su panel, su gente y sus eventos'] : null,
  ].filter(Boolean);
  return l.map(([r, t, d]) => <li key={r}><button type="button" onClick={() => va(r)}><b className="gr">{t}</b><span>{d}</span></button></li>);
}
