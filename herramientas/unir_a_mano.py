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
Las listas: lo de la corrida, más lo que agregó origin, menos lo que origin sacó.

🔴 31/12/2026: a `servidores.json` y a `t1_lista.json` nadie los había sumado. El ciclo le devolvió a MOB la sigla vieja a los 20 minutos,
y el 1/12 había deshecho la bandera de Makmah (Dlx: «es venezuela»), que siguió mal un mes. La Lista es una TABLA (`FILAS`): se une fila
por fila, y celda por celda; como lista suelta, quien cambió de los dos lados quedaba dos veces.

🔴 02/01/2027, Y TAMBIÉN LO QUE ESCRIBEN DOS TRABAJOS A LA VEZ (`DOS_TRABAJOS` en guardar.sh). `dibujar` puede tardar más de media hora,
y mientras tanto corre otro `escuchar`: el que termina último ponía SU copia entera encima. El 27/12 `bot/fuera.py` borró de R2 las
tarjetas de dos personas que se fueron, y tres minutos después `dibujar` las volvió a anotar en `cartas_r2.json`: si volvían, el sistema
creía que su tarjeta estaba y no la dibujaba más. En tres semanas: 83 tarjetas así, 1.255 sellos de imágenes y 190 avisos personales."""
import io
import json
import os
import re
import sys

NADA = object()
#: los que son una tabla (`grilla`): qué columna dice de quién es la fila, y qué columnas no se pueden repetir
FILAS = {'t1_lista': (7, (4, 7))}
#: los que guardan un dato EN una lista (`[sello, fecha]`, `[texto, temporada, cuándo]`): esa lista es un valor y no se junta con otra, o
#: quedaría de cuatro. Si los dos la tocaron: `mia`, la de la corrida (un sello que no es el de hoy se vuelve a hacer solo), o `suya`,
#: la que ya estaba subida (el TAG se ganó la primera vez)
LISTAS = {'og_links': 'mia', 'tags_ganados': 'suya'}


def _con_clave(filas, col):
    """`{clave: fila}`; las que no tienen nombre (títulos y renglones vacíos), por su orden"""
    out, n = {}, 0
    for r in filas:
        k = str(r[col]).strip() if len(r) > col else ''
        if not k:
            k, n = ('', n), n + 1
        if k in out:
            raise ValueError('dos filas con «%s»' % (k,))
        out[k] = r
    return out


def unir_filas(base, mio, suyo, col, unicas):
    """Tres tablas en una: el orden es el de la corrida y lo que agregó origin entra detrás de su vecina"""
    b, m, s = (_con_clave(x, col) for x in (base, mio, suyo))
    orden = list(m)
    antes = None
    for k in s:
        if k not in m:
            orden.insert(orden.index(antes) + 1 if antes in m or antes in orden else 0, k)
        antes = k
    out = []
    for k in orden:
        tres = [x.get(k, NADA) for x in (b, m, s)]
        if all(isinstance(x, list) for x in tres) and len({len(x) for x in tres}) == 1:
            out.append([unir(*celdas) for celdas in zip(*tres)])
        else:
            r = unir(*[x if x is NADA else tuple(x) for x in tres])
            if r is not NADA:
                out.append(list(r))
    for c in unicas:
        v = [str(r[c]) for r in out if len(r) > c and str(r[c]).strip()]
        if len(v) != len(set(v)):
            raise ValueError('la unión repite a alguien (columna %d)' % c)
    return out


def unir(base, mio, suyo, listas=''):
    if mio == suyo or suyo == base:
        return mio
    if mio == base:
        return suyo
    if isinstance(mio, dict) and isinstance(suyo, dict):
        b = base if isinstance(base, dict) else {}
        out = {}
        claves = list(suyo) + [k for k in mio if k not in suyo]
        # lo que estaba en orden sigue en orden: si no, el commit siguiente lo mueve todo
        if list(mio) == sorted(mio) and list(suyo) == sorted(suyo):
            claves.sort()
        for k in claves:
            v = unir(b.get(k, NADA), mio.get(k, NADA), suyo.get(k, NADA), listas)
            if v is not NADA:
                out[k] = v
        return out
    if isinstance(mio, list) and isinstance(suyo, list):
        if listas:
            return mio if listas == 'mia' else suyo
        b = base if isinstance(base, list) else []
        return [x for x in mio if x in suyo or x not in b] + [x for x in suyo if x not in mio and x not in b]
    return suyo


def _leer(ruta):
    with io.open(ruta, encoding='utf-8', newline='') as f:
        return f.read()


def _escribir(d, mio, mio_t):
    """`d` con la misma forma que tenía el archivo de la corrida: la que lo reproduce exacto y, si ninguna, su sangría"""
    for como in ({'indent': 1}, {'indent': 0}, {'indent': 2}, {}, {'separators': (',', ':')}):
        if json.dumps(mio, ensure_ascii=False, **como) == mio_t.rstrip('\n'):
            return json.dumps(d, ensure_ascii=False, **como)
    m = re.search(r'\n( +)\S', mio_t)
    return json.dumps(d, ensure_ascii=False, indent=len(m.group(1)) if m else None,
                      separators=None if m or '": ' in mio_t[:2000] else (',', ':'))


def main(a):
    if '--auto' in a:
        return _auto()
    mio_t, suyo_t = _leer(a[0]), _leer(a[1])
    try:
        base = json.loads(_leer(a[3]))
    except (OSError, ValueError, IndexError):
        base = {}
    mio, suyo = json.loads(mio_t), json.loads(suyo_t)
    nombre = os.path.splitext(os.path.basename(a[2]))[0]
    como = FILAS.get(nombre)
    if como:
        try:
            d = dict(unir({k: v for k, v in base.items() if k != 'grilla'}, {k: v for k, v in mio.items() if k != 'grilla'},
                          {k: v for k, v in suyo.items() if k != 'grilla'}))
            d['grilla'] = unir_filas(base.get('grilla') or [], mio['grilla'], suyo['grilla'], *como)
        except (KeyError, ValueError) as e:
            print('⚠️ %s no se pudo unir (%s): queda lo de la corrida' % (os.path.basename(a[2]), e))
            return 1
    else:
        d = unir(base, mio, suyo, LISTAS.get(nombre, ''))
    # si no hubo nada que juntar, el archivo tal cual: varios están acomodados a mano
    if d == mio or d == suyo:
        with io.open(a[2], 'w', encoding='utf-8', newline='') as f:
            f.write(suyo_t if d == suyo else mio_t)
        return 0
    t = _escribir(d, mio, mio_t)
    if como:
        # la tabla, un renglón por persona, como la escribe el ciclo
        cabeza = json.dumps({k: v for k, v in d.items() if k != 'grilla'}, ensure_ascii=False, indent=1)[:-2]
        t = '%s,\n "grilla": [\n%s\n ]\n}' % (cabeza, ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in d['grilla']))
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
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        p = [os.path.join(t, x) for x in ('mio', 'suyo', 'sale', 'base')]
        for ruta, d in zip(p, (mio, suyo, {}, b)):
            with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
                f.write(json.dumps(d, ensure_ascii=False, indent=1))
        main(p)
        s = _leer(p[2])
        ok(json.loads(s) == r and '\n "equipos"' in s and not s.endswith('\n'), 'el archivo sale con el mismo formato')
    # 📋 la Lista: la bandera corregida a mano se queda, la foto nueva que trajo el ciclo también, y nadie sale dos veces
    F = lambda n, cc, i, foto, k: [n, cc, '', '', i, foto, '', k]   # noqa: E731
    b2 = [['', '', '', '', '', '', '', ''], F('Makmah AR', 'VE', '1', 'a', 'Makmah'), F('Ana', 'AR', '2', 'a', 'Ana'), F('Leo', 'AR', '', '', 'Leo')]
    m2 = [b2[0], F('Makmah AR', 'VE', '1', 'b', 'Makmah'), b2[2], b2[3], F('Nuevo', 'CL', '9', 'c', 'Nuevo')]
    s2 = [b2[0], F('Makmah VE', 'VE', '1', 'a', 'Makmah'), F('Tito', 'PE', '5', '', 'Tito'), b2[2], F('Leo', 'AR', '7', '', 'Leo')]
    r2 = unir_filas(b2, m2, s2, 7, (4, 7))
    ok([x[7] for x in r2] == ['', 'Makmah', 'Tito', 'Ana', 'Leo', 'Nuevo'] and r2[1][0] == 'Makmah VE' and r2[1][5] == 'b' and r2[4][4] == '7',
       'la Lista, celda por celda: la bandera de Makmah (1/12) y la foto nueva se quedan las dos')
    ok(unir_filas(b2, b2, s2, 7, (4, 7)) == s2 and unir_filas(b2, m2, b2, 7, (4, 7)) == m2, 'la Lista: si un solo lado cambió, gana ése')
    ok([x[7] for x in unir_filas(b2, m2, b2[:2] + b2[3:], 7, (4, 7))] == ['', 'Makmah', 'Leo', 'Nuevo'], 'quien se sacó a mano no vuelve')
    try:
        unir_filas(b2, b2 + [F('Ana 2', 'AR', '3', '', 'Ana 2')], b2 + [F('Otra', 'AR', '3', '', 'Otra')], 7, (4, 7))
        ok(False, 'dos altas de la misma cuenta')
    except ValueError:
        ok(True, 'dos altas de la misma cuenta: no se une a ciegas')
    ok(unir({'s': {'MMO': {'sigla': 'MMO'}}}, {'s': {'MMO': {'sigla': 'MMO', 'lg': [1]}}}, {'s': {'MMO': {'sigla': 'MOB'}}})
       == {'s': {'MMO': {'sigla': 'MOB', 'lg': [1]}}}, 'la sigla de MOB corregida mientras corría el ciclo (31/12)')
    # 👥 lo de dos trabajos a la vez (02/01/2027): el caso de verdad del 27/12 y los que guardan un dato en una lista
    ok(unir({'tho': {'pais': 'u', 'servidor': 'u'}, 'ana': {'pais': 'u'}}, {'tho': {'pais': 'u', 'servidor': 'u'}, 'ana': {'pais': 'u', 'servidor': 'u'}},
            {'ana': {'pais': 'u'}}) == {'ana': {'pais': 'u', 'servidor': 'u'}},
       'la tarjeta borrada mientras se dibujaba no vuelve al inventario, y la recién dibujada queda (27/12)')
    sb, sm, ss = {'perfil': {'a': ['1', 'd1'], 'b': ['1', 'd1']}}, {'perfil': {'a': ['2', 'd2'], 'b': ['1', 'd1']}}, {'perfil': {'a': ['3', 'd2'], 'b': ['5', 'd2'], 'c': ['7', 'd2']}}
    ok(unir(sb, sm, ss, 'mia') == {'perfil': {'a': ['2', 'd2'], 'b': ['5', 'd2'], 'c': ['7', 'd2']}} and unir(sb, sm, ss, 'suya')['perfil']['a'] == ['3', 'd2'],
       'un sello es un valor: no se juntan dos en uno de cuatro, y los que hizo el otro trabajo quedan')
    ok(list(unir({'a': 1}, {'a': 1, 'c': 1}, {'a': 1, 'b': 1})) == ['a', 'b', 'c'], 'lo que estaba en orden sigue en orden')
    for como in ({'indent': 0}, {'indent': 1}, {'separators': (',', ':')}):
        ok(_escribir({'x': [1]}, {'y': {'z': [2]}}, json.dumps({'y': {'z': [2]}}, **como) + '\n') == json.dumps({'x': [1]}, **como), 'sale con la forma que tenía: %s' % como)
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sh = _leer(os.path.join(raiz, 'bot', 'ci', 'guardar.sh'))
    dos = {n: (re.search(r'(?m)^%s=" ([a-z0-9_ ]+) "' % n, sh) or [None, ''])[1].split() for n in ('A_MANO', 'DOS_TRABAJOS')}
    sueltos = [x for xs in dos.values() for x in xs if 'datos/%s.json' % x not in sh.split('ARCHIVOS="', 1)[1].split('json"', 1)[0] + 'json']
    ok(all(dos.values()) and not sueltos and not set(LISTAS) - set(dos['DOS_TRABAJOS']), 'cada archivo que se une está entre los que se guardan  %s' % sueltos)
    print('unir_a_mano: %s' % ('todo bien' if not mal else '%d mal' % len(mal)))
    return 1 if mal else 0


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit(main(sys.argv[1:]))
