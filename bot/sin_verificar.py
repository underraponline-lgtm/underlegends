# -*- coding: utf-8 -*-
"""🪪 LOS QUE SE INSCRIBEN Y NO ESTÁN VERIFICADOS, AL DASHBOARD (25/12/2026).

Dlx: *«si se inscribió correctamente pero no está verificada, quiero que lo añadas a una lista de no verificados, para saber
quiénes tenemos que presionar para que se verifiquen»*. Es la otra mitad del check de las inscripciones
(`grabador/check_insc.js`), y no depende de él: sale de `datos/inscritos_hist.json`, que ya guarda cada inscripción.

    python bot/sin_verificar.py             cuántos son y cómo se reparten, sin nombres y sin mandar nada
    python bot/sin_verificar.py --aplicar   la lista al Dashboard (`/avisos/sin-verificar-ciclo`, con la clave del ciclo)
    python bot/sin_verificar.py --auto      self-check, sin red, con gente inventada

DE QUIÉN ES CADA INSCRIPCIÓN: de la persona ANOTADA, no de quien escribe (`de_quien()`, el mismo criterio que el check):
  · un nombre de la Lista con cuenta → esa cuenta (la bandera separa homónimos; si no alcanza, no se cuenta)
  · un nombre de la Lista sin cuenta → esa persona; si quien escribe no está verificado y no anota a otros, es su cuenta
  · un nombre que no está en la Lista → quien escribe, salvo que esté verificado (anotó a un amigo) o anote a otros
«Verificado» es el Miembro de DRA (`datos/verificados.json`) y nada más.

⚠️ CON NOMBRES: NUNCA AL REPO NI AL LOG, que son públicos. Va al objeto y sólo lo muestra el Dashboard.
⚠️ Quien pidió salir (`/borrar-mis-datos`) no aparece, y tampoco los que no se verifican por regla (`identidades.json`).
"""
import collections
import datetime as dt
import io
import json
import os
import re
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

DIAS = 90            # una inscripción más vieja que esto ya no cuenta
TOPE = 400           # filas que viajan (las primeras: las que más compiten)
ANOTA = 3            # con tantas personas distintas de la Lista escritas, esa cuenta anota a otros


def norm(s):
    s = re.sub('[\U0001F1E6-\U0001F1FF]', '', str(s or ''))
    return ''.join(c for c in unicodedata.normalize('NFKD', s) if c.isalnum()).lower()


def _j(n, defecto):
    try:
        with io.open(os.path.join(BASE, 'datos', n), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _dia(msg):
    """El día (hora del este) de un mensaje, por su ID."""
    t = dt.datetime.fromtimestamp((int(msg) >> 22) / 1000 + 1420070400, dt.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        t = t.astimezone(ZoneInfo('America/New_York'))
    except Exception:                                     # noqa: BLE001  (sin tzdata: UTC-5)
        t = t - dt.timedelta(hours=5)
    return t.date()


def indice(padron, akas, cc_de):
    """`{nombre normalizado: [(raw, cuenta, bandera)]}`, con los otros nombres de cada uno."""
    ix, de = collections.defaultdict(list), {}
    for p in padron or []:
        did = str(p.get('discord_id') or '')
        x = (p.get('raw') or '', did if re.fullmatch(r'\d{15,22}', did) else '', cc_de(p))
        n = norm(x[0])
        if n:
            ix[n].append(x)
            de.setdefault(n, x)
    for otro, real in ((akas or {}).get('alias') or {}).items():
        x, n = de.get(norm(real)), norm(otro)
        if x and n and x not in ix[n]:
            ix[n].append(x)
    return ix


def de_quien(n, ccs, autor, ix, ver, anota):
    """`(clave, nombre, cuenta)` de quien se anotó, o `None` si no se sabe (o es alguien verificado que anotó a otro)."""
    xs = [x for x in ix.get(n) or [] if not (ccs and x[2]) or x[2] in ccs]
    if len({x[1] or x[0] for x in xs}) > 1:
        return None
    if xs and xs[0][1]:
        return xs[0][1], xs[0][0], xs[0][1]
    suya = bool(autor) and autor not in ver and autor not in anota
    if xs:
        return (autor, xs[0][0], autor) if suya else ('n:' + n, xs[0][0], '')
    return (autor, '', autor) if suya else None


def armar(filas, padron, akas, pool, ver, fuera=(), fuera_n=(), hoy=None, cc_de=lambda p: ''):
    """La lista: `[[nombre, [servidores], inscripciones, eventos que compitió, último día, cuenta,
    ¿figura verificado en la Lista?, clave], …]`. Pura. Lo último pasa cuando alguien sale de DRA o le sacan el rol: ya lo hizo una vez."""
    from comun.claves import clave
    hoy = hoy or dt.datetime.now(dt.timezone.utc).date()
    ix = indice(padron, akas, cc_de)
    escritos = collections.defaultdict(set)
    for _m, _sv, did, n, *_ in filas:
        if ix.get(n):
            escritos[did].add(ix[n][0][0])
    anota = {d for d, s in escritos.items() if len(s) >= ANOTA}
    ev = {}
    for p in pool or []:
        for c in (str(p.get('discord_id') or ''), 'n:' + norm(p.get('raw'))):
            ev[c] = max(ev.get(c, 0), int(p.get('ev') or 0))
    antes = {str(p.get('discord_id')) for p in padron or [] if p.get('verificado') and p.get('discord_id')}
    G = {}
    for m, sv, did, n, *r in filas:
        try:
            d = _dia(m)
        except (TypeError, ValueError):
            continue
        if (hoy - d).days > DIAS:
            continue
        q = de_quien(n, [c for c in re.split(r'[^a-z]+', str(r[0] if r else '')) if c], str(did or ''), ix, ver, anota)
        if not q or q[2] in ver or q[2] in fuera or str(did) in fuera or norm(q[1]) in fuera_n or n in fuera_n:
            continue
        g = G.setdefault(q[0], {'raw': '', 'id': q[2], 'n': collections.Counter(), 'sv': collections.Counter(), 'm': set(), 'd': d})
        g['raw'] = g['raw'] or q[1]
        g['n'][n] += 1
        g['sv'][sv] += 1
        g['m'].add(str(m))
        g['d'] = max(g['d'], d)
    out = []
    for k, g in G.items():
        nombre = g['raw'] or g['n'].most_common(1)[0][0]
        e = max(ev.get(k, 0), ev.get('n:' + norm(g['raw']), 0) if g['raw'] else 0)
        out.append([nombre[:40], [s for s, _ in g['sv'].most_common()], len(g['m']), e, g['d'].isoformat(), g['id'], int(g['id'] in antes), clave(nombre) if g['raw'] else ''])
    out.sort(key=lambda f: (-f[3], -f[2], f[4] and -int(f[4].replace('-', '')), f[0]))
    return out


def lista():
    import bajas
    from padron_t1 import PAIS_ISO
    V = _j('verificados.json', {}) or {}
    ver = {str(x) for x in V.get('ids') or []}
    if len(ver) < 100:
        # sin la lista de verificados saldrían TODOS como no verificados: mejor la de antes
        raise SystemExit('   ⚠️ datos/verificados.json vino corto (%d): no armo la lista' % len(ver))
    no = {norm(x) for x in ((_j('identidades.json', {}) or {}).get('no_verificar') or {})}
    no |= {norm(x) for x in ((_j('decisiones.json', {}) or {}).get('no_rankear') or [])}
    return armar((_j('inscritos_hist.json', {}) or {}).get('filas') or [], _j('padron.json', []), _j('akas.json', {}), _j('temporada_pool.json', []),
                 ver, bajas.ids(), no, cc_de=lambda p: PAIS_ISO.get(p.get('pais') or '', ''))


def mandar(L):
    import requests
    import avisar
    import clave_ciclo as CC
    from alertar import WORKER
    tok = avisar._token()
    if not tok:
        print('   ⚠️ sin DISCORD_TOKEN: no mando la lista')
        return False
    x = {'filas': L[:TOPE], 'n': len(L), 'dias': DIAS, 'cuando': dt.datetime.now(dt.timezone.utc).isoformat()}
    r = requests.post(WORKER + '/avisos/sin-verificar-ciclo', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                      data=json.dumps(x, ensure_ascii=False).encode('utf-8'), timeout=25)
    if r.status_code != 200:
        print('   ⚠️ los sin verificar no llegaron al Dashboard (%s)' % r.status_code)
    return r.status_code == 200


def auto():
    mal = []

    def ok(c, que, det=''):
        print(('  ✅ ' if c else '  🔴 ') + que + ('' if c else '   %s' % (det,)))
        if not c:
            mal.append(que)
    A, B, C, D, E = ('70000000000000000%d' % k for k in range(1, 6))
    hoy = dt.date(2026, 12, 25)
    seq = iter(range(1, 999))

    def msg(dias):
        t = dt.datetime(2026, 12, 25, 18, tzinfo=dt.timezone.utc) - dt.timedelta(days=dias)
        return str((int((t.timestamp() - 1420070400) * 1000) << 22) + next(seq))
    P = [{'raw': 'Rayana 🇦🇷', 'discord_id': A, 'cc': 'ar'}, {'raw': 'Betov', 'discord_id': B, 'cc': 'mx', 'verificado': True}, {'raw': 'Sincuenta', 'discord_id': '', 'cc': 'pe'},
         {'raw': 'Gemelo', 'discord_id': A, 'cc': 'cl'}, {'raw': 'Gemelo', 'discord_id': B, 'cc': 'pe'}]
    pool = [{'raw': 'Betov', 'discord_id': B, 'ev': 9}]
    F = [[msg(1), 'FFA', B, 'betov', 'mx'], [msg(5), 'WOF', B, 'betito', ''],          # Betov: dos, una por su apodo
         [msg(2), 'FFA', A, 'betov', 'mx'],                                            # lo anotó Rayana: suma a Betov
         [msg(1), 'FFA', A, 'rayana', 'ar'],                                           # verificada: no va
         [msg(3), 'FFA', C, 'kazuki', 'pe'], [msg(4), 'FFA', A, 'unamigo', 'pe'],      # fuera de la Lista: el suyo sí, el de Rayana no se sabe
         [msg(1), 'FFA', D, 'sincuenta', 'pe'],                                        # de la Lista sin cuenta, y se anota solo
         [msg(200), 'FFA', C, 'kazuki', 'pe'], [msg(1), 'FFA', E, 'olvidado', 'pe'], [msg(1), 'FFA', C, 'gemelo', '']]
    kw = dict(padron=P, akas={'alias': {'betito': 'Betov'}}, pool=pool, ver={A}, fuera={E}, hoy=hoy, cc_de=lambda p: p['cc'])
    L = armar(F, **kw)
    ok([f[0] for f in L][0] == 'Betov' and L[0][1:6] == [['FFA', 'WOF'], 3, 9, '2026-12-24', B], 'primero quien más compite, con todas sus inscripciones (también la que le hizo otro)', L)
    ok([f[6] for f in L].count(1) == 1 and L[0][6] == 1, 'quien figura verificado en la Lista y ya no tiene el rol, marcado')
    ok(sorted(f[0] for f in L) == ['Betov', 'Sincuenta', 'kazuki'], 'sin los verificados, sin quien pidió salir, sin lo que no se sabe de quién es', [f[0] for f in L])
    ok(next(f for f in L if f[0] == 'kazuki')[2] == 1, 'lo de hace más de %d días no cuenta' % DIAS)
    ok(next(f for f in L if f[0] == 'Sincuenta')[5] == D, 'la persona de la Lista sin cuenta: la de quien se anotó con su nombre')
    G = [[msg(1), 'FFA', C, n, ''] for n in ('rayana', 'betov', 'sincuenta', 'otromas')]
    ok(not any(f[0] == 'otromas' for f in armar(G, **kw)), 'quien anota a %d o más no suma lo de los demás' % ANOTA)
    ok(armar(F, **dict(kw, fuera_n={'kazuki'})) and not any(f[0] == 'kazuki' for f in armar(F, **dict(kw, fuera_n={'kazuki'}))), 'los que no se verifican por regla quedan afuera')
    ok(armar([], **kw) == [], 'sin inscripciones: vacía')
    print('  todo bien' if not mal else '  %d fallo(s)' % len(mal))
    return 1 if mal else 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return auto()
    L = lista()
    con = [f for f in L if f[3]]
    print('   🪪 se inscriben y no están verificados: %d (en %d días) · %d ya compitieron en la temporada · %d con 5 inscripciones o más · %d sin cuenta conocida'
          % (len(L), DIAS, len(con), sum(f[2] >= 5 for f in L), sum(not f[5] for f in L)))
    if '--aplicar' in a and mandar(L):
        print('   🪪 la lista, al Dashboard')
    return 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                     # noqa: BLE001
        pass
    sys.exit(main())
