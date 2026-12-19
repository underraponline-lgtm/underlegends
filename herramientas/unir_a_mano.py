# -*- coding: utf-8 -*-
"""✋ LO ESCRITO A MANO SE UNE, NO SE ELIGE: los tres lados de un json (base, lo de la corrida, lo de origin).

    python herramientas/unir_a_mano.py MIO ORIGIN SALIDA BASE
    python herramientas/unir_a_mano.py --auto

🔴 19/12/2026, 6:36 PM ET: se subió «el campeón de la #771 son Bloody, Prosu y Saz» a `datos/decisiones.json` mientras
corría el ciclo. El ciclo también había tocado ese archivo, y `bot/ci/guardar.sh` pone SU copia encima de origin: la
decisión de Dlx se borró sin un solo aviso, y el evento siguió pagándole a «bloody prosu y saz». Para una medición
«gana la mía» está bien; una decisión es de quien la tomó, y los dos lados escriben en el mismo archivo.

La regla, clave por clave: lo que un lado no tocó (es igual a la base) toma lo del otro —también si el otro lo BORRÓ—.
Si los dos tocaron lo mismo, gana el que se subió (origin): es lo que alguien escribió sabiendo que el ciclo existe.
Las listas: lo de la corrida, más lo que agregó origin, menos lo que origin sacó."""
import io
import json
import re
import sys

NADA = object()


def unir(base, mio, suyo):
    if mio == suyo or suyo == base:
        return mio
    if mio == base:
        return suyo
    if isinstance(mio, dict) and isinstance(suyo, dict):
        b = base if isinstance(base, dict) else {}
        out = {}
        for k in list(suyo) + [k for k in mio if k not in suyo]:
            v = unir(b.get(k, NADA), mio.get(k, NADA), suyo.get(k, NADA))
            if v is not NADA:
                out[k] = v
        return out
    if isinstance(mio, list) and isinstance(suyo, list):
        b = base if isinstance(base, list) else []
        return [x for x in mio if x in suyo or x not in b] + [x for x in suyo if x not in mio and x not in b]
    return suyo


def _leer(ruta):
    with io.open(ruta, encoding='utf-8', newline='') as f:
        return f.read()


def main(a):
    if '--auto' in a:
        return _auto()
    mio_t, suyo_t = _leer(a[0]), _leer(a[1])
    try:
        base = json.loads(_leer(a[3]))
    except (OSError, ValueError, IndexError):
        base = {}
    mio, suyo = json.loads(mio_t), json.loads(suyo_t)
    d = unir(base, mio, suyo)
    # si no hubo nada que juntar, el archivo tal cual: varios están acomodados a mano
    if d == mio or d == suyo:
        with io.open(a[2], 'w', encoding='utf-8', newline='') as f:
            f.write(suyo_t if d == suyo else mio_t)
        return 0
    m = re.search(r'\n( +)\S', mio_t)
    t = json.dumps(d, ensure_ascii=False, indent=len(m.group(1)) if m else None,
                   separators=None if m or '": ' in mio_t[:2000] else (',', ':'))
    if mio_t.endswith('\n'):
        t += '\n'
    with io.open(a[2], 'w', encoding='utf-8', newline='\n') as f:
        f.write(t)
    return 0


def _auto():
    mal = []

    def ok(c, que):
        print('  %s %s' % ('✅' if c else '❌', que))
        if not c:
            mal.append(que)
    b = {'equipos': {'a': 1}, 'quien': {'x': 1, 'viejo': 2}, 'n': [1, 2, 3]}
    mio = {'equipos': {'a': 1}, 'quien': {'x': 1, 'viejo': 2, 'ciclo': 9}, 'n': [1, 2, 3, 4]}
    suyo = {'equipos': {'a': 1, '771': ['Bloody', 'Prosu', 'Saz']}, 'quien': {'x': 1}, 'n': [1, 3, 5]}
    r = unir(b, mio, suyo)
    ok(r['equipos'].get('771') == ['Bloody', 'Prosu', 'Saz'], 'la decisión subida durante el ciclo se queda (#771)')
    ok(r['quien'] == {'x': 1, 'ciclo': 9}, 'queda lo que escribió el ciclo, y lo borrado en origin no vuelve')
    ok(r['n'] == [1, 3, 4, 5], 'las listas suman lo de los dos y respetan lo sacado')
    ok(unir(b, mio, b) == mio and unir(b, b, suyo) == suyo, 'si un solo lado cambió, gana ése entero')
    ok(unir({'k': 1}, {'k': 2}, {'k': 3}) == {'k': 3}, 'los dos tocaron lo mismo: gana lo subido')
    ok(unir({'k': 1}, {}, {'k': 1}) == {}, 'lo que borró el ciclo queda borrado')
    import os
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        p = [os.path.join(t, x) for x in ('mio', 'suyo', 'sale', 'base')]
        for ruta, d in zip(p, (mio, suyo, {}, b)):
            with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
                f.write(json.dumps(d, ensure_ascii=False, indent=1))
        main(p)
        s = _leer(p[2])
        ok(json.loads(s) == r and '\n "equipos"' in s and not s.endswith('\n'), 'el archivo sale con el mismo formato')
    print('unir_a_mano: %s' % ('todo bien' if not mal else '%d mal' % len(mal)))
    return 1 if mal else 0


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit(main(sys.argv[1:]))
