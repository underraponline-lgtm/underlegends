# -*- coding: utf-8 -*-
"""🎬 LO QUE ESTÁ LISTO POR DENTRO Y APAGADO, en un solo lugar (27/12/2026).

    python bot/estreno.py                    qué hay y cómo está cada cosa (no toca nada)
    python bot/estreno.py --prender          todas las que están apagadas, comprobando una por una
    python bot/estreno.py --prender radio    sólo ésa
    python bot/estreno.py --apagar [cuál]    vuelta atrás
    python bot/estreno.py --auto             el self-check, sin red

🔴 `--prender` SÓLO CON EL SÍ DE DLX: desde ese momento la gente puede anotarse, postularse y gastar.
⚠️ Se prende y se VUELVE A PREGUNTAR: «contestó ok» no es «quedó prendido». Si una falla, se dice y las demás siguen.
"""
import os
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SCR = os.path.dirname(os.path.abspath(__file__))
if SCR not in sys.path:
    sys.path.insert(0, SCR)

simple = lambda ruta: (ruta, {'accion': 'prender'}, {'accion': 'apagar'}, {'accion': 'estado'}, lambda x: x.get('on'))  # noqa: E731
# nombre: (qué es, (ruta del Worker, prender, apagar, preguntar, cómo se lee si está prendida))
COSAS = {
    'anotarse': ('anotarse a un evento desde la página', simple('/anotarse/ciclo')),
    'postular': ('postularse al staff desde la página', ('/postulaciones', {'accion': 'web', 'on': True}, {'accion': 'web', 'on': False}, {'accion': 'estado'},
                                                       lambda x: (x.get('estado') or {}).get('web'))),
    'tag': ('pedir un tag propio', simple('/tag-propio/ciclo')),
    'radio': ('la radio', simple('/radio/mando')),
    'premios': ('los premios por seguir nuestras redes', simple('/redes-premio/ciclo')),
    'crew': ('la tarjeta de crew', simple('/avisos/crews-carta')),
    'cierre': ('las tarjetas del cierre', simple('/avisos/cierre-ciclo')),
    'minutazos': ('las mejores rimas de cada video, sin la letra', simple('/minutazos')),
}


def pide(ruta, cuerpo):
    import requests
    import ulaya_aprende as U
    try:
        r = requests.post(U._worker() + ruta, headers={'x-lg-ciclo': U._clave()}, json=cuerpo, timeout=40)
        return r.json() if r.status_code == 200 else {'error': 'contestó %d' % r.status_code}
    except (requests.RequestException, ValueError) as e:
        return {'error': type(e).__name__}


def como(k, pedir):
    """`True` / `False`, o el error en texto."""
    ruta, _si, _no, ver, lee = COSAS[k][1]
    x = pedir(ruta, ver)
    return x['error'] if x.get('error') else bool(lee(x))


def mover(ks, si, pedir):
    """Deja cada una como se pide y la vuelve a mirar. `{cuál: 'ya' | 'ok' | el problema}`"""
    out = {}
    for k in ks:
        antes = como(k, pedir)
        if antes is si:
            out[k] = 'ya'
            continue
        ruta, prende, apaga = COSAS[k][1][:3]
        x = pedir(ruta, prende if si else apaga)
        queda = como(k, pedir)
        out[k] = 'ok' if queda is si else str(x.get('error') or (queda if isinstance(queda, str) else 'no cambió'))
    return out


def _self_check():
    base = {'/anotarse/ciclo': False, '/postulaciones': False, '/tag-propio/ciclo': True, '/radio/mando': False, '/redes-premio/ciclo': False, '/minutazos': False,
            '/avisos/crews-carta': False, '/avisos/cierre-ciclo': False}

    def falso(ruta, c):
        if ruta == '/radio/mando' and c['accion'] == 'prender':
            return {'ok': True}   # dice que sí y no hace nada
        if c['accion'] in ('prender', 'apagar'):
            base[ruta] = c['accion'] == 'prender'
        if c['accion'] == 'web':
            base[ruta] = c['on']
        return {'estado': {'web': base[ruta]}} if ruta == '/postulaciones' else {'on': base[ruta]}
    r = mover(list(COSAS), True, falso)
    v = mover(['postular', 'tag'], False, falso)
    from pathlib import Path
    w = Path(SCR, 'worker.js').read_text(encoding='utf-8')
    av = Path(SCR, 'avisos.js').read_text(encoding='utf-8')      # lo de `/avisos/…` lo atiende él, con la ruta entera
    esta = lambda ruta: "'%s'" % ruta in av if ruta.startswith('/avisos/') else "'/" + ruta.split('/')[1] + "'" in w  # noqa: E731
    casos = [
        ('prende las que faltan y deja la que ya estaba', (r['anotarse'], r['postular'], r['tag']) == ('ok', 'ok', 'ya')),
        ('la que dice «ok» y no cambió, se denuncia', r['radio'] == 'no cambió'),
        ('y la vuelta atrás', v == {'postular': 'ok', 'tag': 'ok'} and not base['/postulaciones'] and not base['/tag-propio/ciclo']),
        ('un error se dice, no cuenta como apagada', mover(['tag'], True, lambda *_: {'error': 'contestó 500'}) == {'tag': 'contestó 500'}),
        ('el Worker tiene cada ruta', all(esta(v[1][0]) for v in COSAS.values())),
    ]
    for n, bien in casos:
        print('  %s %s' % ('✅' if bien else '❌', n))
    mal = sum(1 for _, b in casos if not b)
    print('✅ estreno' if not mal else '❌ estreno: %d' % mal)
    return 1 if mal else 0


def main(a):
    if '--auto' in a:
        return _self_check()
    ks = [x for x in a if not x.startswith('-')] or list(COSAS)
    if [k for k in ks if k not in COSAS]:
        print('No conozco eso. Hay: ' + ', '.join(COSAS))
        return 2
    if '--prender' in a or '--apagar' in a:
        r = mover(ks, '--prender' in a, pide)
        for k, v in r.items():
            print('  %s %-9s %s' % ('✅' if v in ('ok', 'ya') else '🔴', k, {'ok': 'quedó ' + ('prendida' if '--prender' in a else 'apagada'), 'ya': 'ya estaba así'}.get(v, v)))
        return 0 if all(v in ('ok', 'ya') for v in r.values()) else 1
    mal = 0
    for k in ks:
        v = como(k, pide)
        mal += isinstance(v, str)
        print('  %s %-9s %s' % ('🔴' if isinstance(v, str) else '🟢' if v else '⚪', k, COSAS[k][0] + (': ' + v if isinstance(v, str) else '')))
    return 1 if mal else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
