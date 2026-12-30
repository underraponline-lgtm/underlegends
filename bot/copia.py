# -*- coding: utf-8 -*-
"""🛟 LA COPIA DE EMERGENCIA: los datos públicos de la página, en R2, por si Cloudflare se queda sin cupo (30/12/2026).

    python bot/copia.py --aplicar   # lo corre cada vuelta del ciclo
    python bot/copia.py --aplicar --ya
    python bot/copia.py             # dice qué subiría
    python bot/copia.py --auto

Cada `/api/…` pasa por el Worker, y el Worker tiene 100.000 pedidos por día entre la página y el bot. Si se acaban, los archivos de la página
se siguen sirviendo —ésos no tienen tope— pero se queda sin datos: «No pude cargar los datos» para todos hasta las 7 PM ET. Acá se guarda lo
que contesta cada ruta PÚBLICA en `copia/<ruta>.json`, que se lee directo de R2 sin pasar por el Worker. Quien la usa es el guion del principio
de `index.html` (`COPIA` en web/montar.py): si una de estas rutas falla, pide la copia y la página abre igual.

⚠️ SÓLO LO QUE CUALQUIERA VE SIN CUENTA. Nunca algo con sesión, ni lo que cambia al minuto (`/api/ahora`, lo en vivo): una copia vieja ahí
sería mentira. Ni Plazas: contesta según desde dónde se pide, y la copia llevaría la zona de la máquina del ciclo. ⚠️ Y NUNCA SE PISA UNA BUENA: si la ruta falla o viene vacía, queda la de antes.
⚠️ La lista es la de `COPIA` de web/montar.py: `--auto` se pone rojo si se separan.
"""
import hashlib
import io
import json
import os
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
PAGINA = 'https://underlegends.pages.dev'
#: cada cuánto se rehace, en minutos
CADA_MIN = 150
#: ruta de `/api/…` → qué tiene que traer para darla por buena
RUTAS = {
    'lobby': lambda d: bool(d.get('tabla')), 'perfiles': lambda d: len(d) > 0, 'muro': lambda d: bool(d.get('items')),
    'caras': lambda d: len(d) > 0, 'ligas': lambda d: len(d) > 0, 'semanas': lambda d: len(d) > 0, 'tags': lambda d: len(d) > 0,
    'competencias': lambda d: len(d) > 0, 'historias-hoy': lambda d: isinstance(d, dict), 'salon': lambda d: len(d) > 0,
    'avisos/crews': lambda d: len(d) > 0, 'avisos/pases': lambda d: len(d) > 0,
    'avisos/precios': lambda d: isinstance(d, dict),
}


def clave(ruta):
    return 'copia/%s.json' % ruta.replace('/', '_')


def hace_cuanto(cab, ahora=None):
    """Minutos desde que se subió, del `Last-Modified` de R2; None si no se sabe. Pura"""
    from email.utils import parsedate_to_datetime
    import datetime
    try:
        t = parsedate_to_datetime(cab.get('last-modified') or cab.get('Last-Modified'))
        return ((ahora or datetime.datetime.now(datetime.timezone.utc)) - t).total_seconds() / 60
    except (TypeError, ValueError):
        return None


def correr(aplicar=False, forzar=False):
    import requests
    import subir_cartas as SC
    # cada 2 horas y media alcanza para una emergencia: trece pedidos por vuelta también salen del cupo que esto cuida
    hace = hace_cuanto(requests.head('%s/%s' % (SC.PUBLICA, clave('lobby')), timeout=20).headers)
    if aplicar and not forzar and hace is not None and hace < CADA_MIN:
        print('🛟 la copia de emergencia es de hace %d min: queda' % hace)
        return [], []
    s, puestas, iguales, mal = SC.sesion() if aplicar else None, [], 0, []
    for ruta, buena in RUTAS.items():
        try:
            r = requests.get('%s/api/%s' % (PAGINA, ruta), headers={'accept': 'application/json', 'user-agent': 'lg-copia'}, timeout=30)
            d = r.json() if r.status_code == 200 else None
            if d is None or not buena(d):
                mal.append('%s (%s)' % (ruta, r.status_code))
                continue
            cuerpo = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
            # R2 contesta el md5 de lo que ya tiene: lo que no cambió no se vuelve a subir
            ya = requests.head('%s/%s' % (SC.PUBLICA, clave(ruta)), timeout=20)
            if ya.status_code == 200 and (ya.headers.get('etag') or '').strip('W/"') == hashlib.md5(cuerpo).hexdigest():
                iguales += 1
                continue
            if aplicar:
                p = s.put('%s/objects/%s' % (SC.API, clave(ruta)), data=cuerpo, timeout=60,
                          headers={'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=120'})
                if SC._ok(p, clave(ruta)) is None:
                    mal.append(ruta + ' (al subir)')
                    continue
            puestas.append('%s %d KB' % (ruta, len(cuerpo) // 1024))
        except Exception as e:                           # noqa: BLE001
            mal.append('%s (%s)' % (ruta, str(e)[:50]))
    print('🛟 la copia de emergencia: %d %s, %d iguales%s' % (len(puestas), 'al día' if aplicar else 'por subir', iguales,
                                                              ' · ⚠️ quedó la de antes: ' + ', '.join(mal) if mal else ''))
    return puestas, mal


def _auto():
    t = io.open(os.path.join(AQUI, '..', 'web', 'montar.py'), encoding='utf-8').read()
    m = re.search(r"var COPIA = '([^']+)'", t)
    assert m, 'web/montar.py perdió la lista COPIA'
    assert sorted(m.group(1).split()) == sorted(RUTAS), ('las dos listas se separaron', sorted(m.group(1).split()), sorted(RUTAS))
    assert clave('avisos/crews') == 'copia/avisos_crews.json'
    import datetime
    u = datetime.datetime(2026, 12, 30, 21, 0, tzinfo=datetime.timezone.utc)
    assert hace_cuanto({'last-modified': 'Wed, 30 Dec 2026 20:00:00 GMT'}, u) == 60 and hace_cuanto({}) is None
    assert not RUTAS['lobby']({'error': 'x'}) and not RUTAS['muro']({})
    print('✅ copia: las mismas rutas que la página')


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:                                    # noqa: BLE001
        pass
    if '--auto' in sys.argv:
        _auto()
    else:
        correr('--aplicar' in sys.argv, '--ya' in sys.argv)
