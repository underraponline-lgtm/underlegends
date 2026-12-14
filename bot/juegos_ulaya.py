# -*- coding: utf-8 -*-
"""🎮 EL BANCO DE LOS JUEGOS QUE HOSTEA ULAYA (29/11/2026): las preguntas y las personas, de los datos de la Liga.

    python bot/juegos_ulaya.py               cuántas hay de cada una y unas de muestra (no sube nada)
    python bot/juegos_ulaya.py --subir       las sube al objeto (`banco` de bot/juegos_ulaya.js), con la clave del ciclo
    python bot/juegos_ulaya.py --estado      prendidos o no, el último que se jugó y cuántas hay en el banco
    python bot/juegos_ulaya.py --ciclo       desde el ciclo (paso 2b8g4): lo sube y dice sólo cuántas (el log es público)
    python bot/juegos_ulaya.py --prender     los prende (salen solos a su hora: mar 9 PM, mié 9 PM, sáb 8 PM ET)
    python bot/juegos_ulaya.py --apagar      los apaga (el que esté en curso termina igual)
    python bot/juegos_ulaya.py --probar k    arranca YA el juego `k` (kahoot · adivina · recuerdas) en el canal: es público
    python bot/juegos_ulaya.py --auto        el self-check, sin red

Dlx, 29/11/2026: «dale, haz los juegos de ULAYA». Los tres del flyer «Actividades» (datos/actividades_dra.json):
  · 🧠 KAHOOT DE LA LIGA: preguntas de la temporada (quién es el #1, de qué país es, dónde juega, quién tiene más podios,
    cuántos eventos lleva) y de las reglas (los rangos).
  · 📼 ¿RECUERDAS CUANDO…?: las finales de verdad de la T1 (`datos/llaves_t1.json`): quién la ganó y a quién le ganó.
  · 🕵️ ADIVINA EL FREESTYLER: gente del pool con 8 eventos o más, con cuatro pistas (país, servidor, sus números, cómo
    empieza su AKA) y los nombres con los que se la puede escribir.
Todo sale de lo que ya es público en la página (el ranking, las llaves, los perfiles). Los nombres no se escriben acá: se
arman cada vez. ⚠️ Se prende con DRA a los 3.000 (Dlx: «hasta que tengamos 3k miembros, que es cuando abriremos todo»).
"""
import io
import json
import os
import random
import re
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
sys.path.insert(0, BASE)
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

#: igual que `AGENDA` de bot/juegos_ulaya.js y que las filas «ULAYA» de datos/actividades_dra.json (el self-check lo mira)
AGENDA = {'kahoot': ('mar', '9 PM', 'Kahoot de la Liga'), 'adivina': ('mie', '9 PM', 'Adivina el freestyler'),
          'recuerdas': ('sab', '8 PM', '¿Recuerdas cuando…?')}
MIN_EV_ADIVINA = 8


def _json(*ruta, defecto=None):
    try:
        with io.open(os.path.join(BASE, *ruta), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _limpio(n):
    """El AKA sin banderas ni emojis (lo que se muestra en una pregunta). Pura."""
    return re.sub(r'[^\w .\-\'áéíóúüñÁÉÍÓÚÜÑ]', '', str(n or ''), flags=re.U).strip()


def _sv(sv):
    """La sigla que se lee (UFL y no UFLUC: Dlx, 26/11/2026), de bot/siglas.py. Pura salvo el archivo de servidores."""
    try:
        import siglas
        return siglas.sigla(sv) or sv
    except Exception:                                          # noqa: BLE001
        return sv


def _cuatro(ok, otros, rnd):
    """La correcta y tres distintas, mezcladas: `(ops, índice de la correcta)` o None si no alcanzan. Pura."""
    xs = [o for o in dict.fromkeys(otros) if o and o != ok]
    if len(xs) < 3:
        return None
    ops = rnd.sample(xs, 3) + [ok]
    rnd.shuffle(ops)
    return ops, ops.index(ok)


def kahoot(pool, paises, rnd=None):
    """Las preguntas de la temporada, del pool (`datos/temporada_pool.json`). `[{p, ops, ok}]`. Pura."""
    rnd = rnd or random.Random(1)
    out = []
    gente = [p for p in pool if p.get('ev') and _limpio(p.get('raw'))]
    por_pos = sorted([p for p in gente if p.get('pos')], key=lambda p: p['pos'])
    nombres = [_limpio(p['raw']) for p in por_pos[:40]]

    def q(p, ok, otros):
        c = _cuatro(ok, otros, rnd)
        if c:
            out.append({'p': p, 'ops': c[0], 'ok': c[1]})
    if por_pos:
        q('¿Quién es el #1 del ranking de Temporada?', _limpio(por_pos[0]['raw']), nombres[1:12])
    top_pod = sorted(gente, key=lambda p: -(p.get('pod') or 0))
    if top_pod and (top_pod[0].get('pod') or 0) > (top_pod[1].get('pod') or 0 if len(top_pod) > 1 else 0):
        q('¿Quién tiene más podios en la temporada?', _limpio(top_pod[0]['raw']), [_limpio(p['raw']) for p in top_pod[1:10]])
    top_ev = sorted(gente, key=lambda p: -(p.get('ev') or 0))
    if len(top_ev) > 1 and top_ev[0]['ev'] > top_ev[1]['ev']:
        q('¿Quién jugó más eventos en la temporada?', _limpio(top_ev[0]['raw']), [_limpio(p['raw']) for p in top_ev[1:10]])
    todos_paises = sorted({paises.get(p.get('cc')) for p in gente if paises.get(p.get('cc'))})
    todos_sv = sorted({_sv(p.get('sv')) for p in gente if p.get('sv')})
    for p in por_pos[:30]:
        n = _limpio(p['raw'])
        if paises.get(p.get('cc')):
            q('¿De qué país es %s?' % n, paises[p['cc']], todos_paises)
        if p.get('sv'):
            q('¿En qué servidor jugó más eventos %s?' % n, _sv(p['sv']), todos_sv)
        if p.get('ev', 0) >= 8:
            e = int(p['ev'])
            q('¿Cuántos eventos lleva %s en la temporada?' % n, str(e), [str(max(1, e + d)) for d in (-9, -5, -3, 4, 6, 11)])
    # las reglas (de comun/rangos.py: la fuente de los rangos)
    try:
        from comun import rangos as R
        q('¿Cuál es el rango más alto de la Liga?', R.ORDEN[0], R.ORDEN[1:])
        q('¿Desde qué Score se es rango %s?' % R.UMBRAL[0][0], str(R.UMBRAL[0][1]), [str(t) for _, t in R.UMBRAL[1:]] + ['90', '95'])
    except Exception:                                          # noqa: BLE001
        pass
    return out


def _uno(lado):
    """El nombre de un lado de una batalla si es UNA persona (los de equipos traen comas). Pura."""
    s = str(lado or '')
    return '' if ',' in s or ' y ' in s.lower() or not _limpio(s) else _limpio(s)


def evento_lindo(nombre):
    """El nombre de un evento para leerlo en voz alta (Dlx, 14/12/2026, sobre «FAT BATTLES PALOOZA T.3 FECHA 4 🏆 ( DOMINGO -
    HOY )»): sin emojis ni lo de entre paréntesis o corchetes, y en Tipo Título si venía todo en mayúsculas (lo que lleva
    números, como «T.3» o «V.1», queda como está). `''` si no queda nada o es una tira de letras sin sentido. Pura."""
    t = re.sub(r'[\(\[][^\)\]]*[\)\]]?', ' ', str(nombre or ''))
    t = ''.join(ch for ch in t if ch.isalnum() or ch in " .,-:#/'&+!¡?¿")
    t = re.sub(r'\s+', ' ', t).strip(' -:.,/#')
    # una tira de letras sin sentido: una palabra larga casi sin vocales («JKWODJAKB»)
    raro = any(len(w) >= 7 and sum(c in 'aeiouáéíóú' for c in w) / len(w) < .25 for w in re.findall(r'[^\W\d_]+', t.lower()))
    if not t or raro or re.search(r'[bcdfghjklmnñpqrstvwxyz]{5,}', t.lower()):
        return ''
    if t.upper() == t:
        t = ' '.join(w if any(c.isdigit() for c in w) or len(w) <= 1 else w[:1] + w[1:].lower() for w in t.split(' '))
    return t[:60]


def recuerdas(llaves, rnd=None):
    """Las finales de verdad de la T1 (`datos/llaves_t1.json`): quién la ganó y a quién le ganó. `[{p, ops, ok}]`. Pura."""
    rnd = rnd or random.Random(2)
    out = []
    for ll in sorted((llaves or {}).values(), key=lambda x: str(x.get('dia') or '')):
        rondas = ll.get('rondas') or []
        if not rondas or 'final' not in str(rondas[-1].get('r') or '').lower():
            continue
        fin = (rondas[-1].get('b') or [None])[0]
        if not fin or not isinstance(fin, list) or len(fin[0] or []) != 2:
            continue
        a, b = (_uno(x) for x in fin[0])
        g = _uno(fin[1])
        if not (a and b and g) or g not in (a, b):
            continue
        perdio = b if g == a else a
        otros = [_uno(x) for r in rondas[:-1] for bat in (r.get('b') or []) for x in (bat[0] or [])]
        otros = [o for o in otros if o and o not in (a, b)]
        lindo = evento_lindo(ll.get('nombre'))
        if not lindo:
            continue
        ev = '%s, el %s' % (lindo, ll.get('fecha') or ll.get('dia') or '')
        c = _cuatro(g, [perdio] + otros, rnd)
        if c:
            out.append({'p': '¿Quién ganó la final de %s?' % ev, 'ops': c[0], 'ok': c[1]})
        c = _cuatro(perdio, otros, rnd)
        if c:
            out.append({'p': '¿A quién le ganó %s la final de %s?' % (g, ev), 'ops': c[0], 'ok': c[1]})
    return out


#: los rankings de la página cuyo top 10 entra en «Adivina» (Dlx, 29/11/2026: «freestylers dentro del top 10 en cualquier
#: ranking o freestylers pros»): las vitrinas de la temporada, y del pool las rachas y la caza del Most Wanted
VITRINAS = [('temporada', 'Temporada'), ('competitivo', 'Competitivo'), ('duelos', 'Duelos'), ('podios', 'Podios')]
TOP = 10


def tops(vitrinas, pool):
    """`{AKA limpio: (nombre del ranking, puesto)}`: el MEJOR puesto de cada uno en el top 10 de algún ranking. Pura."""
    out = {}

    def poner(n, rk, pos):
        n = _limpio(n)
        if n and pos <= TOP and (n not in out or pos < out[n][1]):
            out[n] = (rk, pos)
    for k, rk in VITRINAS:
        v = (vitrinas or {}).get(k) or {}
        cab = v.get('cabecera') or []
        if 'Rapero' not in cab:
            continue
        ir = cab.index('Rapero')
        for i, f in enumerate((v.get('filas') or [])[:TOP]):
            if len(f) > ir:
                poner(f[ir], rk, i + 1)
    for campo, rk in (('racha', 'Rachas'), ('caz', 'Most Wanted')):
        orden = sorted([p for p in pool if (p.get(campo) or 0) > 0], key=lambda p: -(p.get(campo) or 0))
        for i, p in enumerate(orden[:TOP]):
            poner(p.get('raw'), rk, i + 1)
    return out


def _letras(n):
    return 'Su AKA empieza con «%s» y tiene %d letras.' % (n[0].upper(), len(n.replace(' ', '')))


def adivina(pool, paises, vitrinas=None, pros=None):
    """Los del top 10 de algún ranking de la Liga y los pros conocidos (`datos/freestylers_pro.json`), con cuatro pistas y
    cómo se los puede escribir. `[{n, alias, pistas}]`. Pura."""
    out = []
    por = {_limpio(p.get('raw')): p for p in pool if _limpio(p.get('raw'))}
    for n, (rk, pos) in sorted(tops(vitrinas, pool).items(), key=lambda kv: (kv[1][1], kv[0])):
        p = por.get(n)
        if not p or not p.get('cc') or len(n) < 3:
            continue
        pistas = ['Es de %s.' % paises.get(p['cc'], p['cc'].upper()),
                  'Compite sobre todo en %s.' % _sv(p['sv']) if p.get('sv') else 'Compite en la Liga Global.',
                  'Está #%d en el ranking de %s.' % (pos, rk), _letras(n)]
        alias = list(dict.fromkeys(x for x in (n, _limpio(p.get('full')), n.replace(' ', '')) if x))
        out.append({'n': n, 'alias': alias, 'pistas': pistas})
    for x in (pros or []):
        n = _limpio(x.get('n'))
        if n and len(x.get('pistas') or []) >= 3:
            out.append({'n': n, 'alias': list(dict.fromkeys([n] + list(x.get('alias') or []))), 'pistas': list(x['pistas'][:3]) + [_letras(n)]})
    return out


def trivia(preguntas, rnd=None):
    """🎤 Las preguntas del freestyle EN GENERAL (`datos/trivia_freestyle.json`: Red Bull, FMS, los famosos, cada una con su
    fuente). Dlx, 14/12/2026: *«Kahoot de la Liga que no sea sólo de la Liga Global… hay muchos eventos… incluye también
    preguntas de los famosos raperos»*. `[{p, ops, ok}]`, con las cuatro opciones mezcladas. Pura."""
    rnd = rnd or random.Random(7)
    out = []
    for x in preguntas or []:
        mal = [m for m in dict.fromkeys(x.get('mal') or []) if m and m != x.get('ok')]
        if not x.get('p') or not x.get('ok') or len(mal) < 3:
            continue
        ops = mal[:3] + [x['ok']]
        rnd.shuffle(ops)
        out.append({'p': x['p'], 'ops': ops, 'ok': ops.index(x['ok'])})
    return out


#: de cada tres preguntas del Kahoot, cuántas son del freestyle en general (el resto, de la Liga): «gran parte»
GENERAL_DE_3 = 2


#: en «¿Recuerdas cuando…?», la mitad de la historia del freestyle y la mitad de la Liga (Dlx: «incluye de todo»)
RECUERDAS_GENERAL = 0.5


def mezclar(general, liga, rnd=None, parte=GENERAL_DE_3 / 3):
    """Un banco: todas las generales y de la Liga sólo las que mantienen la proporción (`parte` del banco es general), así
    al sacar al azar sale esa parte del freestyle en general. Pura."""
    rnd = rnd or random.Random(3)
    tope = int(len(general) * (1 - parte) / parte) if general and parte else len(liga)
    liga = list(liga)
    rnd.shuffle(liga)
    return list(general) + liga[:tope]


def banco():
    pool = _json('datos', 'temporada_pool.json', defecto=[]) or []
    paises = _json('bot', 'paginas', 'og', 'pais', 'nombres.json', defecto={}) or {}
    llaves = _json('datos', 'llaves_t1.json', defecto={}) or {}
    vitrinas = {k: _json('datos', 't1_vitrina_%s.json' % k, defecto={}) for k, _ in VITRINAS}
    pros = (_json('datos', 'freestylers_pro.json', defecto={}) or {}).get('pros') or []
    general = trivia((_json('datos', 'trivia_freestyle.json', defecto={}) or {}).get('preguntas'))
    historia = trivia((_json('datos', 'recuerdas_freestyle.json', defecto={}) or {}).get('preguntas'))
    return {'kahoot': mezclar(general, kahoot(pool, paises)),
            'recuerdas': mezclar(historia, recuerdas(llaves), parte=RECUERDAS_GENERAL),
            'adivina': adivina(pool, paises, vitrinas, pros)}


def _pedir(cuerpo):
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('sin DISCORD_TOKEN')
        return None
    r = requests.post(WORKER + '/avisos/juegos-ulaya', data=json.dumps(cuerpo, ensure_ascii=False).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=120)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def _self_check():
    mal = 0

    def ok(c, que, extra=None):
        nonlocal mal
        mal += not c
        print('   %s %s%s' % ('✅' if c else '❌', que, '' if c or extra is None else '  → %s' % (extra,)))
    js = io.open(os.path.join(AQUI, 'juegos_ulaya.js'), encoding='utf-8').read()
    dias = {'dom': 0, 'lun': 1, 'mar': 2, 'mie': 3, 'jue': 4, 'vie': 5, 'sab': 6}
    for k, (d, h, t) in AGENDA.items():
        hh = int(h.split()[0]) % 12 + (12 if 'PM' in h else 0)
        ok(re.search(r"\{ k: '%s', semana: %d, hora: %d, t: '%s'" % (k, dias[d], hh, re.escape(t)), js) is not None,
           '%s: el mismo día, la misma hora y el mismo nombre en bot/juegos_ulaya.js' % t)
    act = _json('datos', 'actividades_dra.json', defecto={}) or {}
    ul = {(d, f[0], f[1]) for d, fs in (act.get('semana') or {}).items() for f in fs if len(f) > 3 and f[3] == 'ULAYA'}
    ok(ul == {(d, h, t) for d, h, t in AGENDA.values()}, 'y los del flyer (datos/actividades_dra.json) que hostea ULAYA son esos tres')
    pool = [{'raw': 'Uno 🇦🇷', 'full': 'Uno', 'cc': 'ar', 'sv': 'FFA', 'ev': 30, 'pod': 9, 'pos': 1},
            {'raw': 'Dos', 'cc': 'cl', 'sv': 'DRA', 'ev': 20, 'pod': 4, 'pos': 2},
            {'raw': 'Tres', 'cc': 'co', 'sv': 'SR', 'ev': 12, 'pod': 2, 'pos': 3},
            {'raw': 'Cuatro', 'cc': 'mx', 'sv': 'FRZ', 'ev': 9, 'pod': 1, 'pos': 4},
            {'raw': 'Cinco', 'cc': 'pe', 'sv': 'WOF', 'ev': 3, 'pod': 0, 'pos': 5}]
    paises = {'ar': 'Argentina', 'cl': 'Chile', 'co': 'Colombia', 'mx': 'México', 'pe': 'Perú'}
    k = kahoot(pool, paises)
    ok(k and all(len(q['ops']) == 4 and len(set(q['ops'])) == 4 and 0 <= q['ok'] < 4 for q in k), 'Kahoot: cuatro opciones distintas y una correcta')
    q1 = next((q for q in k if q['p'].startswith('¿Quién es el #1')), None)
    ok(q1 and q1['ops'][q1['ok']] == 'Uno', 'el #1 es el de pos 1, y sin la bandera en el nombre')
    qp = next((q for q in k if q['p'] == '¿De qué país es Dos?'), None)
    ok(qp and qp['ops'][qp['ok']] == 'Chile', '«¿De qué país es…?», con el país de verdad')
    ok(evento_lindo('FAT BATTLES PALOOZA T.3 FECHA 4 🏆 ( DOMINGO - HOY )') == 'Fat Battles Palooza T.3 Fecha 4', 'el nombre del evento, limpio',
       evento_lindo('FAT BATTLES PALOOZA T.3 FECHA 4 🏆 ( DOMINGO - HOY )'))
    ok(evento_lindo('JKWODJAKB V.1') == '' and evento_lindo('Copa Soolar 3') == 'Copa Soolar 3', 'las letras al azar no entran; lo escrito normal queda igual')
    tv = trivia([{'p': '¿Quién?', 'ok': 'A', 'mal': ['B', 'C', 'D']}, {'p': 'corta', 'ok': 'A', 'mal': ['A', 'B']}])
    ok(len(tv) == 1 and tv[0]['ops'][tv[0]['ok']] == 'A' and len(set(tv[0]['ops'])) == 4, 'el freestyle en general: cuatro opciones, y la que no tiene tres malas no entra')
    mz = mezclar([{'g': i} for i in range(60)], [{'l': i} for i in range(100)])
    ok(len(mz) == 90 and sum('g' in x for x in mz) == 60, 'el Kahoot: dos de cada tres del freestyle en general', len(mz))
    real = trivia((_json('datos', 'trivia_freestyle.json', defecto={}) or {}).get('preguntas'))
    ok(len(real) >= 60, 'datos/trivia_freestyle.json trae al menos 60 preguntas que entran', len(real))
    hist = trivia((_json('datos', 'recuerdas_freestyle.json', defecto={}) or {}).get('preguntas'))
    ok(len(hist) >= 40, 'datos/recuerdas_freestyle.json trae al menos 40 momentos que entran', len(hist))
    mr = mezclar([{'g': i} for i in range(40)], [{'l': i} for i in range(300)], parte=RECUERDAS_GENERAL)
    ok(len(mr) == 80, '¿Recuerdas?: mitad historia del freestyle, mitad la Liga', len(mr))
    ll = {'1': {'nombre': 'COPA X', 'fecha': '01/10', 'rondas': [
        {'r': 'Semifinales', 'b': [[['Uno', 'Tres'], 'Uno', ''], [['Dos', 'Cuatro'], 'Dos', '']]},
        {'r': 'Cuartos', 'b': [[['Cinco', 'Seis'], 'Cinco', '']]},
        {'r': 'Final', 'b': [[['Uno', 'Dos'], 'Uno', '']]}]},
        '2': {'nombre': 'DUO', 'rondas': [{'r': 'Final', 'b': [[['A, B', 'C, D'], 'A, B', '']]}]}}
    r = recuerdas(ll)
    ok(len(r) == 2 and r[0]['ops'][r[0]['ok']] == 'Uno' and r[1]['ops'][r[1]['ok']] == 'Dos' and 'Copa X, el 01/10' in r[0]['p'],
       '¿Recuerdas cuando…?: quién ganó la final y a quién le ganó; las de equipos no')
    vit = {'competitivo': {'cabecera': ['#', 'Rapero', 'Sv'], 'filas': [[1, 'Tres', 'SR'], [2, 'Uno 🇦🇷', 'FFA']]},
           'temporada': {'cabecera': ['#', 'Rapero'], 'filas': [[1, 'Uno 🇦🇷']]}}
    pool2 = pool + [{'raw': 'Lejos', 'cc': 'ar', 'sv': 'FFA', 'ev': 40, 'pos': 50}]
    a = adivina(pool2, paises, vit, [{'n': 'Pro Uno', 'alias': ['ProUno'], 'pistas': ['Es de México.', 'b', 'c']}, {'n': 'Corto', 'pistas': ['x']}])
    ok([x['n'] for x in a] == ['Tres', 'Uno', 'Pro Uno'], 'Adivina: sólo el top 10 de algún ranking (no el que juega mucho y no está arriba) y los pros', [x['n'] for x in a])
    ok(a[1]['pistas'][2] == 'Está #1 en el ranking de Temporada.' and a[0]['pistas'][2] == 'Está #1 en el ranking de Competitivo.',
       'su mejor puesto: Uno es #1 de Temporada (y #2 del Competitivo)')
    ok(a[2]['pistas'][0] == 'Es de México.' and a[2]['pistas'][3].startswith('Su AKA empieza con «P» y tiene 6') and 'ProUno' in a[2]['alias'],
       'los pros: sus tres pistas, la de las letras y sus alias; uno con menos de tres pistas no entra')
    ok(not any('—' in json.dumps(x, ensure_ascii=False) for x in k + r + a), 'sin rayas largas')
    print('   todo bien' if not mal else '   %d mal' % mal)
    return mal


def main(argv):
    if '--auto' in argv:
        return 1 if _self_check() else 0
    for ac in ('--prender', '--apagar'):
        if ac in argv:
            r = _pedir({'accion': ac[2:]})
            print(json.dumps(r[1] if r else {}, ensure_ascii=False))
            return 0 if r and r[0] == 200 else 1
    if '--probar' in argv:
        i = argv.index('--probar')
        k = argv[i + 1] if len(argv) > i + 1 else ''
        if k not in AGENDA:
            print('¿cuál? kahoot · adivina · recuerdas')
            return 2
        r = _pedir({'accion': 'probar', 'k': k})
        print(json.dumps(r[1] if r else {}, ensure_ascii=False))
        return 0 if r and r[0] == 200 else 1
    if '--estado' in argv:
        r = _pedir({'accion': 'estado'})
        print(json.dumps(r[1] if r else {}, ensure_ascii=False, indent=1))
        return 0
    b = banco()
    if '--ciclo' in argv:
        # 🔒 el log del ciclo es público: sólo números, ni una pregunta ni un nombre
        r = _pedir(dict(b, accion='banco'))
        n = (r[1].get('banco') if r and r[0] == 200 else None) or {}
        print('      🎮 banco de los juegos de ULAYA: %s Kahoot · %s ¿Recuerdas? · %s Adivina' % (n.get('kahoot', '?'), n.get('recuerdas', '?'), n.get('adivina', '?')))
        return 0 if n else 1
    print('banco: %d de Kahoot · %d de ¿Recuerdas cuando…? · %d para Adivina' % (len(b['kahoot']), len(b['recuerdas']), len(b['adivina'])))
    rnd = random.Random()
    for k in ('kahoot', 'recuerdas'):
        for q in rnd.sample(b[k], min(3, len(b[k]))):
            print('  [%s] %s  →  %s   (%s)' % (k, q['p'], q['ops'][q['ok']], ' · '.join(q['ops'])))
    for x in rnd.sample(b['adivina'], min(2, len(b['adivina']))):
        print('  [adivina] %s: %s' % (x['n'], ' | '.join(x['pistas'])))
    if '--subir' in argv:
        r = _pedir(dict(b, accion='banco'))
        print('subido:', json.dumps(r[1].get('banco') if r else {}, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
