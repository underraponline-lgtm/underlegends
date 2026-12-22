# -*- coding: utf-8 -*-
"""🚫 «NO VINO»: A QUIEN SE ANOTA Y NO VA SIN AVISAR SE LE CORTA LA RACHA, Y LO MARCA EL ORGANIZADOR.

    python bot/no_vino.py --auto      el self-check (sin red)
    python bot/no_vino.py             a quién mostraría el menú en las últimas llaves (sólo lee)

Dlx, 25/09/2026: *«si un usuario se inscribe a un evento pero luego no va, a eso se le quita racha»*. Y el 22/12/2026, al
botón: *«sí al botón No vino… la idea es facilitar a los organizadores»*, y «dale» a empezar por FFA y DDF.

⚠️ POR QUÉ LO MARCA UNA PERSONA Y NO EL BOT. Medido el 22/12/2026 sobre 5.685 inscripciones: con las inscripciones y la
llave solas, 13 de cada 20 «faltas» eran gente que el organizador dejó afuera o que se anotó con otro nombre.

QUÉ VE EL ORGANIZADOR: un menú opcional en el mensaje «¿Lo leí bien?» que ya le llega (`bot/lo_lei_bien.py`), con los que
se anotaron y no están en la llave. Si nadie faltó, no hace nada. Si no hay ninguno, el menú no sale.

⚠️ LOS QUE ESTÁN EN LA LLAVE NO SALEN EN EL MENÚ: al que no se presentó ya se le cuenta como que no llegó, y la racha se le
corta igual. Preguntarlo sería trabajo de más para nada.

DÓNDE QUEDA: `datos/llaves_confirmadas.json`, en `falta` de ese evento. Lo lee `sheet/rankings.agregar()`, que mete ese
evento en la historia de la persona como uno que no llegó. No le quita puntos, ni le suma un evento, ni cuenta como derrota.
"""
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

ESTADO = os.path.join(BASE, 'datos', 'llaves_confirmadas.json')
#: cuántas horas antes de la llave cuenta una inscripción, si no hubo otra llave de ese servidor en el medio
HORAS = 12
#: lo más que entra en un menú de Discord
TOPE = 25


def _j(p, base):
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f) or base
    except (OSError, ValueError):
        return base


def _ms(mensaje):
    return (int(mensaje) >> 22) + 1420070400000 if str(mensaje or '').isdigit() else 0


def ms_llave(L):
    """Cuándo se publicó la llave (el primero de sus mensajes), en ms, o 0."""
    t = [_ms(str(u).rstrip('/').rsplit('/', 1)[-1]) for u in (L or {}).get('links') or []]
    return min([x for x in t if x] or [0])


def nombres_llave(L):
    """Los nombres que están en la llave, con los equipos partidos."""
    out = []
    for R in (L or {}).get('rondas') or []:
        for b in R.get('b') or []:
            for lado in (b[0] if b else None) or []:
                out += [p.strip() for p in str(lado or '').split(',')]
    for f in list((L or {}).get('funa') or []) + list((L or {}).get('tabla') or []):
        out.append(str(f[0]) if f else '')
    return [x for x in dict.fromkeys(out) if x]


def _parecidos(a, b):
    """El mismo nombre, o uno que empieza como el otro («darkeep» y «darkeepmc»): en la duda, estaba."""
    return a == b or (min(len(a), len(b)) >= 4 and (a.startswith(b) or b.startswith(a)))


def anotados_sin_llave(k, llaves, hist, padron, norm, canon):
    """Pura. Los nombres (como están en la Lista) de quienes se anotaron para la llave `k` y no aparecen en ella.

    `hist`: las filas de `datos/inscritos_hist.json`. Sólo gente de la Lista: a los demás no se les corta nada, y un nombre
    que no se reconoce puede ser alguien de la llave escrito de otra forma. Al revés también: si la cuenta que escribió
    está en la llave con otro nombre, esa inscripción no se muestra, salvo que haya anotado a otra persona de la Lista."""
    L = llaves.get(k) or {}
    hasta = ms_llave(L)
    if not hasta:
        return []
    antes = [t for x, o in llaves.items() if x != k and isinstance(o, dict) and o.get('sv') == L.get('sv')
             for t in [ms_llave(o)] if t and t < hasta]
    desde = max([hasta - HORAS * 3600000] + antes)
    por_nombre, por_cuenta = {}, {}
    for p in padron:
        if p.get('raw'):
            por_nombre.setdefault(norm(p['raw']), p['raw'])
            if p.get('discord_id'):
                por_cuenta.setdefault(str(p['discord_id']), p['raw'])
    dentro = set()
    for n in nombres_llave(L):
        dentro |= {norm(n), norm(canon(n))}
    dentro.discard('')
    esta = lambda raw: any(_parecidos(norm(raw), d) for d in dentro)      # noqa: E731
    de_cuenta, orden = {}, []
    for f in hist:
        if len(f) < 4 or f[1] != L.get('sv') or not desde < _ms(f[0]) <= hasta or not norm(f[3]):
            continue
        de_cuenta.setdefault(str(f[2]), set()).add(norm(f[3]))
        orden.append((str(f[2]), norm(f[3])))
    out = []
    for did, n in orden:
        raw = por_nombre.get(n) or por_nombre.get(norm(canon(n)))
        if not raw and len(de_cuenta[did]) == 1:
            raw = por_cuenta.get(did)
        if raw and raw not in out and not esta(raw) and not any(_parecidos(n, d) for d in dentro):
            out.append(raw)
    return out


def para_menu(nombres, rachas):
    """Los primeros `TOPE`: quien tiene una racha en juego va arriba (es a quien le importa), y el resto como se anotó."""
    return sorted(nombres, key=lambda n: -int(rachas.get(n) or 0))[:TOPE]


def de_la_llave(k, llaves):
    """`para_menu()` con los archivos de verdad."""
    import rankings as RK
    import escuchar as E
    pool = _j(os.path.join(BASE, 'datos', 'temporada_pool.json'), [])
    rachas = {p.get('raw'): p.get('racha_act') or 0 for p in pool if isinstance(p, dict)}
    hist = (_j(os.path.join(BASE, 'datos', 'inscritos_hist.json'), {}) or {}).get('filas') or []
    padron = _j(os.path.join(BASE, 'datos', 'padron.json'), [])
    return para_menu(anotados_sin_llave(str(k), llaves, hist, padron, E.norm, RK.canon), rachas)


def faltas(estado=None):
    """`[(evento, nombre)]`: lo que marcaron los organizadores y vale. Un organizador observado no cuenta."""
    if estado is None:
        estado = (_j(ESTADO, {}) or {}).get('llaves') or {}
    out = []
    for k, f in sorted((estado or {}).items()):
        x = f.get('falta') if isinstance(f, dict) else None
        if isinstance(x, dict) and x.get('prueba') and str(k).isdigit():
            out += [(int(k), str(n)) for n in x.get('nombres') or [] if n]
    return out


def self_check():
    """`[lo que salió mal]`. Sin red ni archivos."""
    import re
    import unicodedata
    norm = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', str(s or '').lower()))     # noqa: E731
    H = 3600000
    t0 = 1797000000000
    sn = lambda t, x=0: str(((t - 1420070400000) << 22) + x)                                         # noqa: E731
    url = lambda t: 'https://discord.com/channels/1/2/' + sn(t)                                      # noqa: E731
    B = lambda *g: [[[x, y], x, ''] for x, y in g]                                                   # noqa: E731
    ll = {'700': {'sv': 'FFA', 'links': [url(t0 - 6 * H)], 'rondas': []},
          '701': {'sv': 'FFA', 'links': [url(t0), url(t0 - 1000)], 'rondas': [{'r': 'Final', 'b': B(('Ana 🇦🇷, Bea', 'Darkeep'))}]},
          '702': {'sv': 'DDF', 'links': [url(t0 - H)], 'rondas': []}, '703': {'sv': 'FFA', 'links': []}}
    pad = [{'raw': n, 'discord_id': str(i)} for i, n in enumerate(['Ana', 'Bea', 'Darkeep MC', 'Eze', 'Vandu', 'Zoe', 'Teo', 'Iris'], 1)]
    f = lambda t, did, n, sv='FFA': [sn(t), sv, did, n, 'ar']                                        # noqa: E731
    hist = [f(t0 - 2 * H, '1', 'ana'), f(t0 - 2 * H, '4', 'eze'), f(t0 - H, '4', 'eze'), f(t0 - H, '3', 'darkeepmc'),
            f(t0 - H, '2', 'beita'),                     # Bea con otro nombre: su cuenta está en la llave
            f(t0 - 7 * H, '6', 'zoe'),                   # era para la llave de antes
            f(t0 + H, '6', 'zoe'),                       # después de la llave
            f(t0 - H, '7', 'teo', 'DDF'),                # otro servidor
            f(t0 - H, '99', 'nadieconocido'),            # no está en la Lista
            f(t0 - H, '1', 'vandu')]                     # Ana anotó a Vandu: es Vandu, no Ana
    malos = []
    r = anotados_sin_llave('701', ll, hist, pad, norm, lambda n: n)
    if r != ['Eze', 'Vandu']:
        malos.append('a quién muestra el menú (%s)' % r)
    if anotados_sin_llave('703', ll, hist, pad, norm, lambda n: n) or anotados_sin_llave('9', ll, hist, pad, norm, lambda n: n):
        malos.append('una llave sin fecha no tiene menú')
    if para_menu(['A', 'B', 'C'], {'C': 3, 'B': 0}) != ['C', 'A', 'B'] or len(para_menu(map(str, range(40)), {})) != TOPE:
        malos.append('primero quien tiene una racha en juego, y hasta %d' % TOPE)
    e = {'5': {'falta': {'nombres': ['Ana', 'Bea'], 'prueba': True}}, '6': {'falta': {'nombres': ['Zed'], 'prueba': False}},
         '7': {'v': 1}, 'x': {'falta': {'nombres': ['Q'], 'prueba': True}}}
    if faltas(e) != [(5, 'Ana'), (5, 'Bea')] or faltas({}):
        malos.append('lo marcado que vale (%s)' % faltas(e))
    return malos


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        malos = self_check()
        for x in malos:
            print('   ❌ %s' % x)
        print('   %s no vino: a quién se muestra, en qué orden y qué vale' % ('❌' if malos else '✅'))
        return 1 if malos else 0
    ll = _j(os.path.join(BASE, 'datos', 'llaves_t1.json'), {})
    import lo_lei_bien as LB
    for k in [x for x in sorted(ll, key=lambda y: int(y) if str(y).isdigit() else 0) if (ll[x] or {}).get('sv') in LB.SERVIDORES][-8:]:
        print('#%s %s %s: %s' % (k, ll[k].get('sv'), ll[k].get('nombre'), ', '.join(de_la_llave(k, ll)) or 'sin menú'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
