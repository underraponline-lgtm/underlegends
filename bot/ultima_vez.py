# -*- coding: utf-8 -*-
"""🔁 CUÁNDO FUE LA ÚLTIMA VEZ QUE COMPITIÓ CADA CUENTA: `datos/ultima_vez.json`, `{cuenta: 'AAAA-MM-DD'}`.

    python bot/ultima_vez.py --aplicar     lo escribe (el ciclo, paso 2b4c0)
    python bot/ultima_vez.py --auto        self-check, sin red

Lo lee el check de las inscripciones (grabador/check_insc.js) para la marca de quien REGRESA y la de quien es NUEVO (Dlx, 26/12/2026:
«uno para que reconozca que son nuevos y otro quienes regresan después de mucho tiempo»).

🔴 POR QUÉ NO ALCANZA CON LAS INSCRIPCIONES. Mucha gente compite sin anotarse (la anota un amigo, o entra en la llamada). Medido con
diciembre: de 24 que «volvían» tras 45 días mirando sólo `inscritos_hist.json`, 10 habían competido hacía días. Sale de las hojas
Resultados y 1v1, por la cuenta de la Lista: un nombre sin cuenta no entra, y entonces no se marca nada."""
import datetime as dt
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path[:0] = [SCR, os.path.join(BASE, 'sheet'), BASE]
RUTA = os.path.join(BASE, 'datos', 'ultima_vez.json')
LEEME = ('Cuándo compitió por última vez cada cuenta de Discord de la Lista. Lo escribe bot/ultima_vez.py (el ciclo) y lo lee '
         'grabador/check_insc.js para marcar a quien regresa y a quien es nuevo.')


def ultimas(resultados, duelos, Q, hoy, antes=None):
    """`{cuenta: fecha}`: la más nueva entre lo que ya se sabía (`antes`), Resultados y los 1v1. Una fecha futura no cuenta."""
    from aviso_ganadores import _fecha
    out = dict(antes or {})
    for filas, campos in ((resultados, ('Rapero',)), (duelos, ('Ganador', 'Perdedor'))):
        cab = [str(c) for c in (filas[0] if filas else [])]
        cs = [cab.index(c) for c in campos if c in cab]
        if 'Fecha' not in cab or not cs:
            continue
        f0 = cab.index('Fecha')
        for f in filas[1:]:
            d = _fecha(f[f0], hoy) if len(f) > max(cs + [f0]) else None
            if not d or d > hoy:
                continue
            for c in cs:
                i = Q.get(str(f[c] or '').strip().rstrip('*').strip())
                if i and d.isoformat() > out.get(i, ''):
                    out[i] = d.isoformat()
    return out


def main():
    import zoneinfo
    import drops_merito as DM
    import espejo_t1 as ES
    try:
        with io.open(RUTA, encoding='utf-8') as f:
            antes = (json.load(f) or {}).get('cuentas') or {}
    except (OSError, ValueError):
        antes = {}
    hoy = dt.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date()
    # `antes` queda: la temporada nueva vacía las hojas, y quien vuelve en febrero compitió en diciembre
    x = ultimas(DM._hoja(ES, 'Resultados'), DM._hoja(ES, '1v1'), DM.quienes(), hoy, antes)
    if '--aplicar' in sys.argv and x != antes:
        with io.open(RUTA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump({'_leeme': LEEME, 'cuentas': x}, f, ensure_ascii=False, indent=0, sort_keys=True)
            f.write('\n')
    print('   🔁 la última vez de cada uno: %d cuentas, %d cambiaron' % (len(x), sum(1 for k in x if x[k] != antes.get(k))))
    return 0


def _self_check():
    hoy = dt.date(2026, 12, 26)
    R = [['Evento #', 'Fecha', 'Rapero'], ['1', '01/11/2026', 'Ana'], ['2', '20/12/2026', 'Ana'], ['3', '30/12/2026', 'Ana'], ['2', '20/12/2026', 'Nadie']]
    V = [['Evento #', 'Fecha', 'Ganador', 'Perdedor'], ['2', '21/12/2026', 'Beto*', 'Ana']]
    x = ultimas(R, V, {'Ana': '111', 'Beto': '222'}, hoy, {'333': '2026-10-01', '222': '2026-12-25'})
    bien = x == {'111': '2026-12-21', '222': '2026-12-25', '333': '2026-10-01'} and ultimas([], [], {}, hoy) == {}
    print('  %s la última vez: la más nueva de las dos hojas, nunca una fecha futura, y lo de antes no se pierde' % ('✅' if bien else '❌'))
    if not bien:
        print('     ', x)
    return 0 if bien else 1


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:                                    # noqa: BLE001
        pass
    raise SystemExit(_self_check() if '--auto' in sys.argv else main())
