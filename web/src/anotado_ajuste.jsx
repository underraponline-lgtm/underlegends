// ⏰ «15 MINUTOS ANTES, SI ME ANOTÉ» (22/12/2026): el interruptor de cada uno, en Ajustes → Avisos, al lado del buzón. Va por
// `/api/avisos/bandeja` con `anotado` (true · false · 'ver'), sin ruta nueva. Lo que hace: bot/anotado.js.
// ⚠️ Con el aviso apagado de nuestro lado (`encendido: false`, el Dashboard) no se dibuja: no hay nada que elegir todavía
import { useEffect, useState } from 'react';

const W = typeof window !== 'undefined' ? window : {};
const pedir = (anotado) => (W.pedirConCuenta ? W.pedirConCuenta('/api/avisos/bandeja', { anotado }, false) : Promise.resolve(null));

export function ParteAnotado({ Caja, dc }) {
  const [e, setE] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (dc && dc.id) pedir('ver').then((j) => { if (vivo && j && j.ok && j.anotado) setE(j.anotado); }).catch(() => {});
    return () => { vivo = false; };
  }, [dc && dc.id]);
  if (!dc || !dc.id || !e || !e.encendido) return null;
  const poner = (si) => {
    setOcupado(true);
    pedir(si).then((j) => { if (j && j.ok && j.anotado) setE(j.anotado); }).catch(() => {}).finally(() => setOcupado(false));
  };
  return (
    <Caja t="Tus eventos" d="Cuando te anotas a un evento con hora, te avisa 15 minutos antes: en tu campana, en este celular si activaste los avisos, y en tu hilo de Discord si tienes uno abierto. Una sola vez por evento.">
      <label className="cu-sw"><span><b>Avisarme 15 minutos antes</b></span>
        <input type="checkbox" checked={!!e.si} disabled={ocupado} onChange={(x) => poner(x.target.checked)} /><i aria-hidden="true" /></label>
    </Caja>
  );
}
