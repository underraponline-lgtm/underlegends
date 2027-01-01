"""🔢 La 10.00 está guardada, y hasta que Dlx la use sale UNA versión por día.

Dlx, 27/12/2026: «sí, dale, haz que todos los chats sepan de esa regla». El porqué está en la memoria privada. Ese día íbamos por la 9.80 y el anterior había gastado 11
números: a ese ritmo la 10.00 salía en unos días con cualquier arreglo.

    · un número por día como mucho: lo que sale el mismo día se SUMA a los `items` de la versión de hoy
    · lo que nadie nota (un arreglo por dentro) se publica sin número: va a NOVEDADES.md y no a `cambios.json`
    · si se llega a la 9.99 antes de tiempo, lo que salga se suma a la 9.99
    · la 10.00 sólo sale con el sí de Dlx: ese día `LANZADA = True`

    python herramientas/versiones.py          lo que hay y cuál sigue
    python herramientas/versiones.py --auto   el chequeo (CI)
"""
import datetime
import io
import json
import os
import re
import sys
import zoneinfo

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAMBIOS = os.path.join(BASE, 'bot', 'paginas', 'cambios.json')
#: 🚀 en `True` sólo el día que Dlx lo diga
LANZADA = False
#: la última de antes de la regla: de ésta para atrás no se mira
DESDE = (9, 80)
RESERVADA = (10, 0)


def _v(x):
    return tuple(int(n) for n in str(x).split('.'))


def problemas(cambios, lanzada=LANZADA):
    """Lo que no cumple la regla, en palabras. Pura. `cambios`: la lista de `cambios.json`, de la más nueva a la más vieja."""
    out, dias = [], {}
    for c in cambios:
        v = str(c.get('version') or '')
        if not re.fullmatch(r'\d+\.\d\d', v):
            out.append('«%s» no es una versión: van como 9.81' % v)
            continue
        if _v(v) >= RESERVADA and not lanzada:
            out.append('la %s está guardada y sólo sale con el sí de Dlx: suma esto a la 9.99' % v)
        if _v(v) > DESDE:
            dias.setdefault(c.get('dia'), []).append(v)
    for d, vs in dias.items():
        if len(vs) > 1:
            out.append('el %s hay %d versiones (%s): es una por día, junta los `items` en la %s' % (d, len(vs), ', '.join(vs), min(vs, key=_v)))
    orden = [_v(c['version']) for c in cambios if re.fullmatch(r'\d+\.\d\d', str(c.get('version') or ''))]
    if len(orden) > 1 and orden[0] <= orden[1]:
        out.append('la más nueva va arriba y con un número más alto')
    return out


def sigue(cambios, hoy):
    """Qué número lleva lo próximo que se publique. Pura."""
    ult = cambios[0]
    a, b = _v(ult['version'])
    if ult.get('dia') == hoy or (a, b) == (9, 99):
        return 'súmalo a la %s, que ya está publicada' % ult['version']
    return 'le toca la %d.%02d' % ((a, b + 1) if b < 99 else (a + 1, 0))


def _self_check():
    mal = []

    def ok(x, que):
        print('  %s %s' % ('ok ' if x else '🔴 ', que))
        if not x:
            mal.append(que)
    c = lambda v, d: {'version': v, 'dia': d}  # noqa: E731
    viejo = [c('9.80', '2026-12-27'), c('9.79', '2026-12-27')]
    ok(not problemas(viejo), 'lo de antes de la regla no se mira')
    ok(not problemas([c('9.82', '2026-12-29'), c('9.81', '2026-12-28')] + viejo), 'una por día, bien')
    ok(problemas([c('9.82', '2026-12-28'), c('9.81', '2026-12-28')] + viejo), 'dos el mismo día, no')
    ok(problemas([c('10.00', '2027-01-20')] + viejo, False) and not problemas([c('10.00', '2027-01-20')] + viejo, True),
       'la 10.00 sólo cuando se suelta')
    ok(problemas([c('9.78', '2026-12-28')] + viejo) and problemas([c('9.81.1', '2026-12-28')] + viejo), 'ni para atrás ni con otra forma')
    ok('9.80' in sigue(viejo, '2026-12-27') and '9.81' in sigue(viejo, '2026-12-28') and 'súmalo' in sigue([c('9.99', '2027-01-01')], '2027-01-02'),
       'dice cuál sigue')
    with io.open(CAMBIOS, encoding='utf-8') as f:
        ps = problemas(json.load(f)['cambios'])
    ok(not ps, 'cambios.json cumple la regla' + ''.join('\n       · ' + p for p in ps))
    return 1 if mal else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    with io.open(CAMBIOS, encoding='utf-8') as f:
        cs = json.load(f)['cambios']
    hoy = datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).strftime('%Y-%m-%d')
    print('va por la %s (%s) · %s · quedan %d hasta la 9.99' % (cs[0]['version'], cs[0]['dia'], sigue(cs, hoy), 99 - _v(cs[0]['version'])[1]))
    for p in problemas(cs):
        print('   🔴 ' + p)
