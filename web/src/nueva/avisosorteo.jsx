// El aviso del sorteo no va a quien ya tiene Premium: `useSorteo()` le trae `null` (avisoweb.jsx)
import { useSorteo } from '../panel.jsx';

export default function SiLeToca({ dc, children }) {
  const [S] = useSorteo(dc);
  return S && S.sorteo ? children : null;
}
