# -*- coding: utf-8 -*-
"""🌟 EL TOP 5 DEL RANKING, CON SU ROL EN DRA (15/12/2026).

    python bot/roles_top.py            qué haría, sin tocar nada
    python bot/roles_top.py --crear    crea los dos roles (una vez), arriba del bloque RANGO y aparte en la lista
    python bot/roles_top.py --ciclo    lo que corre el ciclo (paso 2b8g2i): pone y saca
    python bot/roles_top.py --auto     el self-check, sin red (CI)

Dlx, 15/12/2026: *«crear un rol llamado TOP COMPETITIVO y TOP TEMPORADA en nuestro ranking, que esté arriba más o menos, o
crear uno solo… donde estaría el top 5 de competitivo y temporada»*. Son DOS: «「🌟」Top 5 Temporada» y «「💎」Top 5
Competitivo». Uno solo no diría en cuál de los dos estás, y quien está en los dos lleva los dos.

LA REGLA
  · Los cinco primeros de cada vitrina de la temporada en curso (`datos/<t>_vitrina_temporada.json` y `…_competitivo.json`,
    que escribe sheet/rankings.py). La Competitiva ya trae sólo a los de 10 eventos o más: debajo no hay letra.
  · Cada nombre a su cuenta por el padrón (`inactivos.mapa_ids`, como los roles de ELO). Quien no está en DRA, sin rol.
  · Quien sale del top 5, lo pierde en la vuelta siguiente.
  · Los dos van ARRIBA DEL BLOQUE RANGO (debajo de su separador) y `hoist`: aparte en la lista de miembros.
"""
import io
import os
import sys
import time
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet'), os.path.join(BASE, 'comun')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
TOP = 5
#: (vitrina, nombre del rol, color)
ROLES = (('temporada', '「🌟」Top 5 Temporada', 0xFFD700), ('competitivo', '「💎」Top 5 Competitivo', 0x00E5FF))
D_RANGO = '1221986101703741440'
#: 📣 dónde se anuncia quien entra (Dlx, 16/12/2026: «todas»): 〢🏆〉rankings, el canal de sólo lectura de DRA
CANAL = '1559629622612721765'
ESTADO = os.path.join(BASE, 'datos', 'top5.json')
WEB = 'https://underlegends.pages.dev/freestyle-rap/ranking'
TITULO = {'temporada': 'Top 5 de la Temporada', 'competitivo': 'Top 5 del Competitivo'}
COLOR = {'temporada': 0xFFD700, 'competitivo': 0x00E5FF}
RAZON = 'Top 5 del ranking (Dlx, 15/12/2026)'


def _n(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')).upper() if c.isalnum())


def top(filas, n=TOP):
    """Los nombres de los `n` primeros, por su puesto (columna 0). Pura."""
    ok = [f for f in (filas or []) if isinstance(f, list) and len(f) > 1 and str(f[1]).strip()]
    ok.sort(key=lambda f: (float(f[0]) if str(f[0]).replace('.', '', 1).isdigit() else 1e9))
    return [str(f[1]).strip() for f in ok[:n]]


def plan(deberia, roles_de, rid):
    """`deberia`: set de IDs; `roles_de`: {id: [roles]}. `[(id, 'poner'|'sacar')]`. Pura."""
    out = [(q, 'sacar') for q, rs in roles_de.items() if rid in rs and q not in deberia]
    out += [(q, 'poner') for q in sorted(deberia) if q in roles_de and rid not in roles_de[q]]
    return out


def novedades(antes, ahora):
    """`(entraron, salieron)` en el orden del top de hoy. `antes` None = primera vez: nada (no se anuncia a los cinco de
    golpe). Cambiar de lugar adentro del top no es novedad. Pura."""
    if antes is None:
        return [], []
    return [x for x in ahora if x not in antes], [x for x in antes if x not in ahora]


def mensaje(cual, entraron, salieron, puesto, ment):
    """El anuncio (Componentes V2). `puesto`: {nombre: #}; `ment`: {nombre: discord id}. La mención va AFUERA del recuadro
    (adentro no suena) y sólo a quien entró. Pura."""
    esc = lambda x: ''.join('\\' + c if c in '\\*_~|`>#' else c for c in str(x))
    lineas = ['🌟 **%s** entra al %s · **#%s**' % (esc(n), TITULO[cual], puesto.get(n, '?')) for n in entraron]
    if salieron:
        lineas.append('-# Deja el top 5: ' + ', '.join(esc(n) for n in salieron))
    ids = [ment[n] for n in entraron if ment.get(n)]
    comps = []
    if ids:
        comps.append({'type': 10, 'content': ' '.join('<@%s>' % i for i in ids)})
    comps.append({'type': 17, 'accent_color': COLOR[cual], 'components': [
        {'type': 10, 'content': '## %s %s\n%s' % ('🌟' if cual == 'temporada' else '💎', TITULO[cual], '\n'.join(lineas))},
        {'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'Ver el ranking', 'url': WEB + ('' if cual == 'temporada' else '/competitivo')}]}]})
    import origen as OR
    return OR.marcar({'flags': 32768, 'components': comps, 'allowed_mentions': {'users': ids}}, 'top5')


def _estado():
    import json
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def de_esta_temporada(est, actual):
    """El estado, o uno vacío si es el de otra temporada: los cinco de la T1 no «dejan el top 5» cuando arranca la T2, ni
    `bot/roles.py` se lo sigue poniendo en el perfil a quien ya no tiene el rol. Sin `de`, es el de la T1. Pura."""
    est = est or {}
    return dict(est, de=actual) if est.get('de', 't1') == actual else {'de': actual}


def _vitrina(cual):
    import json
    import io
    import temporada as T
    p = os.path.join(BASE, 'datos', '%s_vitrina_%s.json' % (T.ACTUAL, cual))
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f).get('filas') or []
    except (OSError, ValueError):
        return None


def _pedir(s, metodo, ruta, **kw):
    for _ in range(5):
        r = s.request(metodo, API + ruta, timeout=30, **kw)
        if r.status_code != 429:
            return r
        time.sleep(float(r.json().get('retry_after', 1)) + 0.3)
    return r


def crear(s):
    """Crea los que falten y los pone debajo del separador RANGO."""
    import json
    roles = _pedir(s, 'GET', '/guilds/%s/roles' % G).json()
    por = {_n(r['name']): r for r in roles}
    ids = []
    for _, nombre, color in ROLES:
        r = por.get(_n(nombre))
        if not r:
            r = _pedir(s, 'POST', '/guilds/%s/roles' % G, data=json.dumps({'name': nombre, 'color': color, 'hoist': True,
                                                                             'permissions': '0', 'mentionable': False})).json()
            print('   🌟 creado: %s' % nombre)
        ids.append(r['id'])
    roles = _pedir(s, 'GET', '/guilds/%s/roles' % G).json()
    orden = [r['id'] for r in sorted(roles, key=lambda r: -int(r['position'])) if r['id'] != G and r['id'] not in ids]
    k = orden.index(D_RANGO) + 1
    orden[k:k] = ids
    n = len(orden)
    pos = {rid: n - i for i, rid in enumerate(orden)}
    mover = [{'id': rid, 'position': p} for rid, p in pos.items() if next(int(r['position']) for r in roles if r['id'] == rid) != p]
    r = _pedir(s, 'PATCH', '/guilds/%s/roles' % G, data=json.dumps(mover))
    print('   🌟 orden: %d roles movidos · %s' % (len(mover), 'listo' if r.ok else 'Discord dijo %s %s' % (r.status_code, r.text[:200])))
    return 0 if r.ok else 1


def correr(aplicar):
    import requests
    import fotos as F
    import inactivos as INA
    import rankings as RK
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'X-Audit-Log-Reason': RAZON,
                      'content-type': 'application/json'})
    if '--crear' in sys.argv:
        return crear(s)
    roles = _pedir(s, 'GET', '/guilds/%s/roles' % G).json()
    por = {_n(r['name']): r['id'] for r in roles}
    rid = {cual: por.get(_n(nombre)) for cual, nombre, _ in ROLES}
    if not all(rid.values()):
        print('   ⚠️ top 5: faltan los roles en DRA (python bot/roles_top.py --crear)')
        return 1
    ids = INA.mapa_ids(INA._json(os.path.join(BASE, 'datos', 'padron.json'), []), RK.canon)
    import miembros as _MI
    roles_de, after = {}, '0'
    while True:
        r = _MI.pagina(s, G, after)
        if r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 1)) + 0.3)
            continue
        if not r.ok:
            print('   ⚠️ top 5: la lista de miembros dio %s' % r.status_code)
            return 1
        ms = r.json()
        if not ms:
            break
        for m in ms:
            if not m['user'].get('bot'):
                roles_de[m['user']['id']] = m['roles']
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    import json
    from comun.temporada import ACTUAL
    est = de_esta_temporada(_estado(), ACTUAL)
    hechos = []
    for cual, nombre, _ in ROLES:
        filas = _vitrina(cual)
        if filas is None:
            print('   ⚠️ top 5: no está la vitrina de %s' % cual)
            continue
        quienes = top(filas)
        deberia = {d for d in (ids(x) for x in quienes) if d}
        p = plan(deberia, roles_de, rid[cual])
        hechos.append('%s %d en DRA de %d%s' % (cual, len(deberia & set(roles_de)), len(quienes),
                                                ' · %d cambios' % len(p) if p else ''))
        if aplicar:
            for q, que in p:
                _pedir(s, 'PUT' if que == 'poner' else 'DELETE', '/guilds/%s/members/%s/roles/%s' % (G, q, rid[cual]))
                time.sleep(0.3)
        # 📣 quien entró, al canal de rankings (sin una vitrina vacía de por medio: una temporada recién arrancada no anuncia)
        antes = est.get(cual)
        entraron, salieron = novedades(antes, quienes)
        if entraron and aplicar:
            puesto = {str(f[1]).strip(): f[0] for f in filas if isinstance(f, list) and len(f) > 1}
            ment = {n: ids(n) for n in entraron if ids(n) and ids(n) in roles_de}
            r = _pedir(s, 'POST', '/channels/%s/messages' % CANAL, data=json.dumps(mensaje(cual, entraron, salieron, puesto, ment)))
            hechos.append('📣 %d al canal%s' % (len(entraron), '' if r.ok else ' (Discord dijo %s)' % r.status_code))
            if not r.ok:
                continue
        if aplicar and quienes:
            est[cual] = quienes
    if aplicar:
        with io.open(ESTADO, 'w', encoding='utf-8') as f:
            json.dump(est, f, ensure_ascii=False, indent=1)
    print('   🌟 top 5: ' + ' · '.join(hechos))
    return 0


def _self_check():
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    f = [[3, 'C'], [1, 'A'], [2, 'B'], ['', ''], [4, 'D'], [5, 'E'], [6, 'F']]
    ok(top(f) == ['A', 'B', 'C', 'D', 'E'], 'top(): los cinco primeros por puesto, sin filas vacías: %s' % top(f))
    ok(top([]) == [] and top(None) == [], 'top(): vitrina vacía (temporada recién arrancada)')
    p = plan({'a', 'b', 'fuera'}, {'a': ['r'], 'b': [], 'c': ['r', 'x']}, 'r')
    ok(p == [('c', 'sacar'), ('b', 'poner')], 'plan(): saca al que salió, pone al que entró, ignora a quien no está en DRA: %s' % p)
    ok(len(ROLES) == 2 and all(n.startswith('「') for _, n, _ in ROLES), 'los dos roles, con su marco')
    ok(novedades(None, ['A']) == ([], []) and novedades(['A', 'B', 'C'], ['B', 'A', 'D']) == (['D'], ['C'])
       and novedades(['A', 'B'], ['B', 'A']) == ([], []), 'novedades(): la primera vez nada; entra D, sale C; moverse adentro no')
    e1 = {'temporada': ['A'], 'competitivo': ['B']}
    ok(de_esta_temporada(e1, 't1') == dict(e1, de='t1') and de_esta_temporada(dict(e1, de='t1'), 't2') == {'de': 't2'}
       and de_esta_temporada(dict(e1, de='t2'), 't2') == dict(e1, de='t2') and de_esta_temporada(None, 't1') == {'de': 't1'},
       'de_esta_temporada(): con la temporada nueva se empieza de cero, sin anunciar que salen los de la anterior')
    m = mensaje('competitivo', ['D_x'], ['C'], {'D_x': 4}, {'D_x': '123'})
    t = m['components'][1]['components'][0]['content']
    ok(m['components'][0] == {'type': 10, 'content': '<@123>'} and m['allowed_mentions'] == {'users': ['123']}
       and 'D\\_x' in t and '#4' in t and 'Deja el top 5: C' in t and m['flags'] == 32768,
       'mensaje(): la mención afuera del recuadro y sólo a quien entra; el puesto, quién sale y el nombre escapado: %s' % t[:300])
    if mal:
        print('  🔴 top 5: ' + ', '.join(mal))
        return 1
    print('  ✅ top 5: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    return correr('--ciclo' in argv or '--aplicar' in argv or '--crear' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
