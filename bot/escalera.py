# -*- coding: utf-8 -*-
"""🪜 LA ESCALERA DE PODIOS (29/11/2026). Cada podio de tu carrera te sube un escalón, y no se baja nunca.

    python bot/escalera.py          cuántos hay en cada escalón y los de arriba (sólo lee)
    python bot/escalera.py --auto   el self-check, sin red

Dlx, 29/11/2026, a «lo que tienen los otros servidores y DRA no» (URB: «+1 iniciado» a «+50»): «haz lo que recomiendes».
Es para los que vuelven: el 80 % juega una sola vez, y esto premia el podio número diez tanto como el primero.

· QUÉ CUENTA: cada vez que quedaste campeón, subcampeón o en semifinal de una llave de la Liga (las mismas tablas del
  Salón de la fama, `muro_campeones.podios()`), en TODAS las temporadas (`datos/llaves_t*.json`). Los equipos no
  cuentan: el podio es de una persona.
· DÓNDE SE VE: las insignias del perfil (desde Fogueado, `insignias.py`: «Iniciado» ya es «Al podio»), el Salón de la
  fama de la página (`para_web()`, dentro de `campeones` de `web:salon`) y el canal 〢🏛️〉salón-de-la-fama, que anuncia
  a quien llega a Gladiador o más arriba (`muro_campeones.py`).
· LA FECHA de cada escalón es la del podio que te subió, no la de la corrida: así la primera vuelta no los muestra a
  todos como «Insignias nuevas» en el próximo aviso de evento.

⚠️ POR PERSONA, NO POR NOMBRE: se cuenta con `rankings.canon()`, el mismo que siguen el MW, el rango y los TAGs.
"""
import glob
import io
import json
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
if AQUI not in sys.path:
    sys.path.insert(0, AQUI)

#: (podios, id de la insignia, emoji, nombre). El primero no tiene insignia propia: es «Al podio».
ESCALONES = (
    (1, '', '🌱', 'Iniciado'),
    (3, 'esc_3', '🎙️', 'Fogueado'),
    (5, 'esc_5', '🥊', 'Contendiente'),
    (10, 'esc_10', '🗡️', 'Gladiador'),
    (15, 'esc_15', '🗿', 'Coloso'),
    (25, 'esc_25', '🔱', 'Titán'),
    (35, 'esc_35', '🏛️', 'Monumento'),
    (50, 'esc_50', '🐉', 'Inmortal'),
)
# ⚠️ NOMBRES QUE NO ESTÉN EN OTRO LADO: la carta de Servidor ya tiene su propia «escalera» de títulos por OVR (MITO,
# LEYENDA, ÉLITE, MAESTRO, VETERANO, HABITUAL…, `ESCALERA` de 03_Servidor/disenos/todos_sv.py), y por eso los TAG de la
# Temporada se llaman BICENTENARIO y CURTIDO. La primera versión de esta (29/11) usaba Habitual, Veterano, Élite, Maestro
# y Leyenda: se renombró antes de que el ciclo diera una sola insignia
#: desde acá el canal del Salón lo anuncia (los de abajo son muchos: 135 llegan a Fogueado en la T1)
ANUNCIA_DESDE = 3   # índice en ESCALONES: Gladiador


def catalogo():
    """Las insignias de la escalera para `insignias.CATALOGO`: `(id, emoji, nombre, cómo)`."""
    return tuple((i, e, n, 'Llegó a %d podios en la Liga: escalón %s de la escalera' % (u, n)) for u, i, e, n in ESCALONES if i)


def escalon(n):
    """El índice del escalón más alto con `n` podios, o -1 sin ninguno."""
    k = -1
    for j, x in enumerate(ESCALONES):
        if n >= x[0]:
            k = j
    return k


def _temp(ruta):
    m = re.search(r'llaves_(t\d+)\.json$', ruta.replace('\\', '/'))
    return m.group(1) if m else ''


def leer_todas(raiz=RAIZ):
    """`[(temporada, llaves)]` de `datos/llaves_t*.json`, en orden de temporada."""
    out = []
    for r in sorted(glob.glob(os.path.join(raiz, 'datos', 'llaves_t*.json')), key=lambda p: int(re.sub(r'\D', '', _temp(p)) or 0)):
        try:
            out.append((_temp(r), json.load(io.open(r, encoding='utf-8')) or {}))
        except (OSError, ValueError):
            continue
    return out


def carrera(temporadas, canon=None, equipos=None):
    """`{persona: {'n': podios, 'nombre': cómo se escribe hoy, 'f': {índice del escalón: [día, temporada]}}}`. Pura.

    `temporadas`: `[(temporada, llaves)]`; `equipos`: `{temporada: frozenset((llave, nombre))}` de los equipos."""
    import muro_campeones as M
    canon = canon or M._canon
    out = {}
    for temp, L in temporadas:
        for p in M.podios(L, canon=canon, equipos=(equipos or {}).get(temp, frozenset())):
            if p.get('equipo'):
                continue
            vistos = set()
            for q in p['camp'] + p['sub'] + p['semis']:
                n = M._limpio(q)
                k = canon(n)
                if not k or k in vistos:
                    continue
                vistos.add(k)
                c = out.setdefault(k, {'n': 0, 'nombre': n, 'f': {}})
                c['n'] += 1
                c['nombre'] = n
                j = escalon(c['n'])
                if j >= 0 and ESCALONES[j][0] == c['n']:
                    c['f'][j] = [str(p.get('dia') or ''), temp]
    return out


def insignias(c):
    """`{nombre: {id: [día, temporada]}}`: las insignias de la escalera de cada uno. Pura."""
    out = {}
    for x in c.values():
        for j, f in x['f'].items():
            if ESCALONES[j][1]:
                out.setdefault(x['nombre'], {})[ESCALONES[j][1]] = f
    return out


def para_web(c, n=12):
    """Lo de la página: los escalones con cuántos hay en cada uno (en el suyo, no acumulado) y los de arriba. Pura."""
    cuantos = [0] * len(ESCALONES)
    for x in c.values():
        j = escalon(x['n'])
        if j >= 0:
            cuantos[j] += 1
    top = sorted(c.values(), key=lambda x: (-x['n'], x['nombre'].lower()))[:n]
    return {'pasos': [[u, e, nom, cuantos[j]] for j, (u, _i, e, nom) in enumerate(ESCALONES)],
            'top': [[x['nombre'], x['n'], escalon(x['n'])] for x in top], 'total': sum(cuantos)}


def subieron(c, antes):
    """Los que pasaron a un escalón que se anuncia desde `antes` (`{persona: índice}`): `[(persona, nombre, n, índice)]`. Pura."""
    out = []
    for k, x in c.items():
        j = escalon(x['n'])
        if j >= ANUNCIA_DESDE and j > int((antes or {}).get(k, -1)):
            out.append((k, x['nombre'], x['n'], j))
    return sorted(out, key=lambda t: (-t[3], -t[2]))


def indices(c):
    """`{persona: índice del escalón}` de hoy: la semilla de lo ya anunciado. Pura."""
    return {k: escalon(x['n']) for k, x in c.items()}


def equipos_por_temporada(raiz=RAIZ):
    import muro_campeones as M
    out = {}
    for r in glob.glob(os.path.join(raiz, 'datos', 't*_resultados.json')):
        t = re.search(r'(t\d+)_resultados\.json$', r.replace('\\', '/'))
        if t:
            try:
                out[t.group(1)] = M.equipos_de(json.load(io.open(r, encoding='utf-8')))
            except Exception:
                pass
    return out


def de_hoy():
    """La carrera con los datos de hoy."""
    return carrera(leer_todas(), equipos=equipos_por_temporada())


def _self_check():
    fallas = []
    ok = lambda c, t: c or fallas.append(t)
    ok([escalon(x) for x in (0, 1, 2, 3, 9, 10, 49, 50, 80)] == [-1, 0, 0, 1, 2, 3, 6, 7, 7], 'los escalones: 1, 3, 5, 10, 15, 25, 35, 50')
    ok(len({x[1] for x in ESCALONES if x[1]}) == len(ESCALONES) - 1 and len({x[2] for x in ESCALONES}) == len(ESCALONES), 'ids y emojis únicos')
    t = lambda nombre, dia, tabla: {'nombre': nombre, 'dia': dia, 'tabla': tabla}
    L1 = {str(i): t('E%d' % i, '2026-10-%02d' % i, [['Nube🇦🇷', 'Campeón', 1], ['Zurdo', 'Subcampeón', 1], ['Sol', 'Semifinal', 1]])
          for i in range(1, 4)}
    L1['4'] = t('EQ', '2026-10-04', [['A-B', 'Campeón', 1]])
    L2 = {'1': t('NUEVA', '2027-01-03', [['Otro', 'Campeón', 1], ['Nube', 'Semifinal', 1], ['Nube', 'Semifinal', 1]])}
    c = carrera([('t1', L1), ('t2', L2)], canon=lambda n: n.lower(), equipos={'t1': frozenset({(4, 'A-B')})})
    ok(c['nube']['n'] == 4 and c['zurdo']['n'] == 3 and 'a-b' not in c, 'cuenta todas las temporadas, una vez por llave, y los equipos no')
    ok(c['nube']['f'] == {0: ['2026-10-01', 't1'], 1: ['2026-10-03', 't1']} and c['nube']['nombre'] == 'Nube',
       'la fecha es la del podio que lo subió, y el nombre el de hoy (sin bandera)')
    ins = insignias(c)
    ok(ins.get('Nube') == {'esc_3': ['2026-10-03', 't1']} and 'esc_3' in ins.get('Zurdo', {}), 'Iniciado no es insignia (es «Al podio»); Fogueado sí')
    w = para_web(c)
    ok(w['pasos'][1][3] == 3 and w['pasos'][0][3] == 1 and w['top'][0][:2] == ['Nube', 4] and w['total'] == 4, 'la página: cuántos en cada uno y los de arriba')
    big = {'x': {'n': 10, 'nombre': 'X', 'f': {}}, 'y': {'n': 9, 'nombre': 'Y', 'f': {}}}
    ok(subieron(big, {}) == [('x', 'X', 10, 3)] and subieron(big, {'x': 3}) == [], 'se anuncia desde Gladiador, una vez por escalón')
    ok(all(len(x) == 4 for x in catalogo()) and len(catalogo()) == 7, 'el catálogo: siete insignias')
    for f in fallas:
        print('  🔴 ' + f)
    print('  %s escalera.py: %d fallas' % ('🔴' if fallas else '✅', len(fallas)))
    return 1 if fallas else 0


def main():
    if '--auto' in sys.argv[1:]:
        return _self_check()
    c = de_hoy()
    w = para_web(c, n=10)
    print('\n══ LA ESCALERA ══\n')
    for u, e, nom, n in w['pasos']:
        print('   %s %-13s %3d+  %4d' % (e, nom, u, n))
    print('\n   arriba: ' + ', '.join('%s (%d)' % (x[0], x[1]) for x in w['top']))
    return 0


if __name__ == '__main__':
    sys.exit(main())
