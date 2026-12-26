# -*- coding: utf-8 -*-
"""🏅 EL EXTRA DE CADA MES PARA EL STAFF, UNO POR ÁREA (26/12/2026). El pago y el aviso viven en bot/staff_mes.js.

    python bot/staff_mes.py                 el ensayo: quién ganaría el mes cerrado y cómo va éste, sin pagar ni mandar nada
    python bot/staff_mes.py --mes 2026-11   lo mismo, para un mes
    python bot/staff_mes.py --auto          el self-check, sin red

Dlx, 26/12/2026 («Si dale»), a: «un extra cada mes, sin votación: 1.000 Puntos de Tienda al mejor de cada área: más constante, el
que más llena, al que más gente le vuelve y jurado más activo. Con un mínimo de 4 eventos, o de 15 votos para el jurado. Son
4.000 al mes». Los MES AWARDS (nominaciones y votos) son otra cosa y no se tocan.

LAS CUATRO ÁREAS. Quién ayudó en qué y qué cuenta es cada quien sale del sueldo (bot/staff_lunes.py): llave cargada y con
campeón, identidad con certeza o nada, sin Dlx y sin los organizadores observados. Acá sólo se comparan los números.
  · constante: en cuántas SEMANAS del mes (de lunes a domingo) ayudó, en cualquier cargo; después, en cuántos días. Es quien no
    faltó, no quien hizo más en una sola semana.
  · llena: de cada evento que organizó, la gente que compitió dividida por el promedio de ESE servidor; y el promedio de esos
    números. En bruto ganaría siempre FFA (unas 17 personas por evento contra 8 o 9 de FRZ). El promedio del servidor es el de sus eventos
    con campeón de los `BASE_DIAS` (90) días que terminan con el mes, con los suyos adentro: con un mes solo, quien organiza casi
    todo su servidor se compara consigo mismo. Un servidor con menos de `BASE_MIN` (5) no tiene promedio y ese evento no entra.
  · vuelve: de la gente que compitió en un evento suyo antes de su último día del mes (la que tuvo la oportunidad de volver), la
    parte que compitió en otro evento suyo OTRO día de ese mes. Casos límite: quien vino por primera vez el último día no suma ni resta;
    dos eventos la misma noche son una sola visita (si no, partir un evento en dos daría gente «que vuelve»); la persona que organiza no
    cuenta como gente suya; con menos de `VUELVE_MIN` (10) personas con esa oportunidad no hay número: 2 de 3 no dice nada.
  · jurado: en cuántas batallas votó en #veredictos, contando la batalla una vez, si ese día (o el anterior: hay eventos que
    pasan la medianoche) ese servidor tuvo un evento con campeón. ⚠️ No se pide que la batalla cruce por nombres con la llave:
    medido el 26/12/2026, así sólo cruza la mitad (apodos, duplas, exhibiciones) y se perdía trabajo de verdad; por evento, el 87 %.
En «llena» y «vuelve» cuenta quien ORGANIZÓ (el del anuncio, y quien publicó la llave con rol): el host, el jurado y el DJ no.
La gente de un evento es la que tiene resultado en su tabla, como en los MES AWARDS: anotarse y no ir no llena nada.

EMPATES, en orden: lo de cada área (`ORDEN`); más eventos; quien empezó a ayudar antes ese mes; la cuenta de Discord más vieja.
Siempre queda una sola persona: son 4 premios y nunca más de 4.000.

UN PREMIO POR PERSONA AL MES (26/12/2026, Dlx lo dejó en manos de Claude: «te diría que decidas»). Se reparten en el orden de `AREAS`; quien
ya ganó una le deja la siguiente a quien va detrás (`reparto()`; en el objeto, el de bot/staff_mes.js, que es el que paga). En diciembre
MAT MC y NC se llevaban las cuatro: con esto el premio llega a cuatro personas. Si nadie más cumple el mínimo, esa área no se paga.

CUÁNDO: el mes se cierra a la medianoche del este y se paga desde el día `DIA_PAGO` (2) del siguiente, o en cualquier vuelta de ese
mes. Medido sobre diciembre: de las 87 llaves que entraron en 23 días, 62 estaban al terminar el día siguiente al evento, y esperar al 3 sumaba
una más; lo que tarda más, tarda semanas. La llave del pago es el mes y el área: una llave que entre después no mueve lo ya pagado.
En enero, con la Liga descansando, si nadie llega al mínimo no se paga nada.

EL INTERRUPTOR es `activo` en `datos/staff_mes.json`, con `desde`. Apagado, Dlx ve la lista en el Dashboard y nada más. ⚠️ Los
Discord IDs y los nombres van directo al objeto con el paquete del Pase (`pase.armar()`, clave `staff_mes`): nunca al repo,
a la página ni al log del ciclo.
"""
import datetime as dt
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
import staff_lunes as SL                                 # noqa: E402

ARCHIVO = os.path.join(BASE, 'datos', 'staff_mes.json')
AREAS = ('constante', 'llena', 'vuelve', 'jurado')
NOMBRE = {'constante': 'más constancia', 'llena': 'más gente en sus eventos', 'vuelve': 'su gente vuelve', 'jurado': 'jurado más activo'}
BASE_DIAS, BASE_MIN, VUELVE_MIN, DIA_PAGO, TOP = 90, 5, 10, 2, 5
_MES = re.compile(r'^\d{4}-(0[1-9]|1[0-2])$')


def ajuste(d=None):
    """`{activo, puntos, desde, min_eventos, min_votos}`. Lo que falta o está mal escrito queda en lo decidido, y APAGADO."""
    d = (SL._json('datos', 'staff_mes.json') or {}) if d is None else d
    n = lambda k, tope, defecto: d[k] if type(d.get(k)) is int and 0 < d[k] <= tope else defecto   # noqa: E731
    return {'activo': d.get('activo') is True, 'puntos': n('puntos', 5000, 1000),
            'desde': d['desde'] if _MES.match(str(d.get('desde') or '')) else '2026-12',
            'min_eventos': n('min_eventos', 60, 4), 'min_votos': n('min_votos', 500, 15)}


def limites(mes):
    """`(primer día, primer día del mes que sigue)`. Pura."""
    a = dt.date(int(mes[:4]), int(mes[5:7]), 1)
    return a, (a + dt.timedelta(days=32)).replace(day=1)


def eventos(llaves, persona):
    """`{número: {sv, dia, gente}}` de las llaves con campeón. `persona`: de un nombre a la clave de esa persona. Pura."""
    out = {}
    for n, L in (llaves or {}).items():
        try:
            dia = dt.date.fromisoformat(str((L or {}).get('dia')))
        except ValueError:
            continue
        if SL.con_campeon(L):
            out[str(n)] = {'sv': L.get('sv') or '', 'dia': dia, 'gente': {persona(f[0]) for f in L.get('tabla') or [] if f and f[0]} - {'', None}}
    return out


def promedios(E, hasta):
    """`{sv: gente por evento}` de los `BASE_DIAS` días de antes de `hasta` (afuera), si tuvo al menos `BASE_MIN`. Pura."""
    por = {}
    for e in E.values():
        if hasta - dt.timedelta(days=BASE_DIAS) <= e['dia'] < hasta and e['gente']:
            por.setdefault(e['sv'], []).append(len(e['gente']))
    return {sv: sum(xs) / len(xs) for sv, xs in por.items() if len(xs) >= BASE_MIN}


def votos_de(votos, sv_de, E, desde, hasta, nombre=lambda j: ''):
    """Las batallas votadas, con la forma de `staff_lunes.ayudas()` (`n` es la batalla) para que las cuente `contar()`. Pura."""
    import zoneinfo
    et = zoneinfo.ZoneInfo('America/New_York')
    con = {(e['sv'], e['dia']) for e in E.values()}
    out = []
    for v in votos or ():
        sv = sv_de.get(v.get('sv')) or ''
        try:
            dia = dt.datetime.fromtimestamp(int(v['pub']) / 1000, et).date()
        except (KeyError, TypeError, ValueError, OSError):
            continue
        dia = next((d for d in (dia, dia - dt.timedelta(days=1)) if (sv, d) in con), None)
        if dia is None or not desde <= dia < hasta:
            continue
        lados = v.get('lados') or [v.get('a'), v.get('b')]
        # la misma batalla escrita dos veces ese día (se borra y se repite el mensaje) es una
        bat = '%s|%s|%s' % (dia, sv, '|'.join(sorted(re.sub(r'\W+', '', str(x or '').lower()) for x in lados)))
        for j in v.get('v') or {}:
            if SL.SNOW.match(str(j)):                    # «x1»: pidió salir de la Liga (bot/bajas.py), no es de nadie
                out.append({'n': bat, 'sv': sv, 'dia': dia, 'rol': 'jurado', 'nombre': nombre(str(j)) or 'jurado', 'did': str(j), 'de': 'votó'})
    return out


def vuelta(dias_de):
    """`(volvieron, pudieron)`. `dias_de`: `{día: gente de sus eventos de ese día}`. Pura."""
    dias = sorted(dias_de)
    if len(dias) < 2:
        return 0, 0
    pudo = set().union(*(dias_de[d] for d in dias[:-1]))
    return sum(1 for p in pudo if sum(p in dias_de[d] for d in dias) > 1), len(pudo)


#: por qué se ordena cada área, de mayor a menor. `v` es lo que viaja: ver `detalle()` de bot/staff_mes.js
ORDEN = {'constante': lambda v: (v[0], v[1]),            # semanas, días (y `v[2]`, eventos)
         'llena': lambda v: (v[0],),                     # por ciento del promedio de su servidor, eventos, gente por evento
         'vuelve': lambda v: (v[0] / v[1], v[0]),        # volvieron, de cuántos, eventos
         'jurado': lambda v: (v[0],)}                    # batallas, días


def _orden(k, x):
    return tuple(-y for y in ORDEN[k](x['v'])) + (-x['ev'], x['ini'], int(x['q']))


def reparto(tops):
    """`{área: índice de quien se lleva el premio}`: uno por persona, en el orden de `AREAS`. `tops`: `{área: [{q, …}]}`. Pura."""
    out, ya = {}, set()
    for k in AREAS:
        i = next((i for i, x in enumerate(tops.get(k) or ()) if x['q'] not in ya), None)
        if i is not None:
            out[k] = i
            ya.add(tops[k][i]['q'])
    return out


def areas(ays, vots, E, C, prom, persona, min_eventos=4, min_votos=15, **op):
    """`{area: {'top': [{q, n, v}, …], 'ojo': texto}}`, de mejor a peor y ya sin quien no llega al mínimo. Pura."""
    todos, sin = SL.contar(ays, C, **op)
    orgs, _s = SL.contar([a for a in ays if a['rol'] == 'org'], C, **op)
    jur, jsin = SL.contar(vots, C, **op)
    out = {k: [] for k in AREAS}

    def pon(k, q, x, v, ev):
        out[k].append({'q': q, 'n': SL.NBlimpio(x['n'])[:60], 'v': v, 'ev': ev, 'ini': min(x['evs'].values()).isoformat()})
    constancia = lambda evs: [len({d.isocalendar()[:2] for d in evs.values()}), len(set(evs.values())), len(evs)]   # noqa: E731
    for q, x in todos.items():
        if len(x['evs']) >= min_eventos:
            pon('constante', q, x, constancia(x['evs']), len(x['evs']))
    for q, x in orgs.items():
        mios = [E[n] for n in x['evs'] if n in E]
        if len(mios) < min_eventos:
            continue
        con = [e for e in mios if prom.get(e['sv']) and e['gente']]
        if len(con) >= min_eventos:
            pon('llena', q, x, [round(100 * sum(len(e['gente']) / prom[e['sv']] for e in con) / len(con)), len(con),
                                round(sum(len(e['gente']) for e in con) / len(con), 1)], len(mios))
        por_dia, yo = {}, persona(x['n'])
        for e in mios:
            por_dia.setdefault(e['dia'], set()).update(e['gente'] - {yo})
        si, de = vuelta(por_dia)
        if de >= VUELVE_MIN and si:
            pon('vuelve', q, x, [si, de, len(mios)], len(mios))
    for q, x in jur.items():
        if len(x['evs']) >= min_votos:
            pon('jurado', q, x, [len(x['evs']), len(set(x['evs'].values()))], len((todos.get(q) or x)['evs']) if q in todos else 0)
    for k in AREAS:
        out[k].sort(key=lambda x, k=k: _orden(k, x))
    # 🔎 alguien que ayudó y no se sabe qué cuenta es, con un número igual o mejor que el de quien ganaría: Dlx lo mira antes de que se pague
    ojo, gana = {k: '' for k in AREAS}, reparto(out)
    for k, xs, num, minimo in (('constante', sin, lambda x: constancia(x['evs']), min_eventos), ('jurado', jsin, lambda x: [len(x['evs']), 0], min_votos)):
        xs = [(ORDEN[k](num(x)), SL.NBlimpio(x['n'])) for x in xs.values() if len(x['evs']) >= minimo]
        xs = [n for v, n in sorted(xs, reverse=True) if k not in gana or v[0] >= ORDEN[k](out[k][gana[k]]['v'])[0]]
        if xs:
            ojo[k] = 'No sé qué cuenta es «%s», y tiene tanto como quien ganaría.' % xs[0][:40]
    return {k: {'top': [{y: x[y] for y in ('q', 'n', 'v')} for x in out[k][:TOP]], 'ojo': ojo[k]} for k in AREAS}


def del_mes(mes, X, E, sv_de, persona, aj):
    """`{mes, ev, con_org, areas: [{k, top, ojo}]}`: `con_org`, de cuántos eventos se sabe quién organizó."""
    desde, hasta = limites(mes)
    ays = SL.ayudas_de(X, desde, hasta)
    F = X['F']
    vots = votos_de(F.votos, sv_de, E, desde, hasta, lambda j: F.por_id.get(j) or F.jnombre.get(j) or '')
    r = areas(ays, vots, E, X['C'], promedios(E, hasta), persona, aj['min_eventos'], aj['min_votos'], **X['op'])
    return {'mes': mes, 'ev': sum(desde <= e['dia'] < hasta for e in E.values()),
            'con_org': len({a['n'] for a in ays if a['rol'] == 'org' and X['C'].quien(a['nombre'], a['did'], a['sv'])[0]}),
            'areas': [dict(r[k], k=k) for k in AREAS]}


def ciclo(meses=None, aj=None):
    """El paquete para el objeto: `{activo, puntos, dia, mes, ev, con_org, areas, va}`: el mes cerrado y, en `va`, cómo va éste. Sin red."""
    import competencias as CO
    import multiplicadores as MU
    aj = ajuste() if aj is None else aj
    hoy = SL.hoy_et()
    este = hoy.strftime('%Y-%m')
    cerrado = (hoy.replace(day=1) - dt.timedelta(days=1)).strftime('%Y-%m')
    X, persona = SL.fuentes(), MU._clave_persona
    E, sv_de = eventos(X['F'].llaves, persona), CO.servidor_de_los_votos()
    if meses:
        return [del_mes(m, X, E, sv_de, persona, aj) for m in meses]
    r = del_mes(cerrado, X, E, sv_de, persona, aj)
    return dict(r, activo=aj['activo'] and cerrado >= aj['desde'], puntos=aj['puntos'], dia=DIA_PAGO, desde=aj['desde'],
                # ⚠️ cambia el día que se puede pagar: `paseCiclo()` no mira un paquete idéntico al anterior, y sin esto, si del
                # 1 al 2 no se movió nada, ese día no se pagaba
                abre=int(hoy.day >= DIA_PAGO),
                min_eventos=aj['min_eventos'], min_votos=aj['min_votos'], va=del_mes(este, X, E, sv_de, persona, aj))


def _self_check():
    mal = [0]

    def ok(c, q, extra=''):
        mal[0] += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, '' if c else '  %s' % (extra,)))
    D = dt.date
    pad = [{'raw': r, 'discord_id': i} for r, i in (('Ana', '222222'), ('Bea', '333333'), ('Caro', '444444'), ('Dueno', '999999'), ('Obs', '888888'))]
    C = SL.Cuentas(pad)
    op = {'observado': lambda q: q == '888888', 'dueno': '999999'}
    per = lambda n: str(n).lower()                       # noqa: E731
    ok(limites('2026-12') == (D(2026, 12, 1), D(2027, 1, 1)) and limites('2026-02')[1] == D(2026, 3, 1), 'el mes, de punta a punta')

    # ── la gente que vuelve ──
    ok(vuelta({1: {'a', 'b', 'c'}, 2: {'a'}, 3: {'b', 'z'}}) == (2, 3), 'volvieron a y b, c no, y z (vino por primera vez el último día) no suma ni resta')
    ok(vuelta({1: {'a', 'b'}}) == (0, 0) and vuelta({}) == (0, 0), 'todo en un solo día: nadie tuvo la oportunidad')

    # ── un mes entero ──
    fila = lambda ps: [[p, 'Campeón' if not i else 'Cuartos', 0] for i, p in enumerate(ps)]   # noqa: E731
    P = lambda a, b: ['p%d' % i for i in range(a, b)]    # noqa: E731
    lla, ays = {}, []

    def ev(n, sv, dia, gente, *quienes):
        lla[str(n)] = {'sv': sv, 'dia': dia.isoformat(), 'tabla': fila(gente)}
        for q in quienes:
            q, rol = (q + ':org').split(':')[:2]
            ays.append({'n': str(n), 'sv': sv, 'dia': dia, 'rol': rol, 'nombre': q, 'did': '', 'de': 'anuncio'})
    # FFA: de a 20, los de Bea de 20, siempre gente nueva, los cuatro la misma semana. FRZ: de a 8, los de Ana de 12, y le vuelven
    for i in range(4):
        ev(10 + i, 'FFA', D(2026, 12, 7 + i), P(100 * i, 100 * i + 20), 'Bea', 'Dueno', 'Obs')
        ev(20 + i, 'FRZ', D(2026, 12, 2 + 7 * i), ['Ana'] + P(5000, 5010) + ['q%d' % i], 'Ana', 'Caro:jurado')
        ev(30 + i, 'FRZ', D(2026, 11, 2 + i), P(900, 906), 'Nadie')
    ev(40, 'DW', D(2026, 12, 9), P(0, 60), 'Caro')
    lla['41'] = {'sv': 'FRZ', 'dia': '2026-12-10', 'tabla': [['p1', 'Cuartos', 0]] * 50}
    E = eventos(lla, per)
    ok('41' not in E and len(E['20']['gente']) == 12, 'una llave sin campeón no entra')
    pr = promedios(E, D(2027, 1, 1))
    ok(set(pr) == {'FRZ'} and pr['FRZ'] == 9 and promedios(E, D(2026, 12, 1)) == {}, 'el promedio de cada servidor, y sin él si tuvo menos de %d eventos' % BASE_MIN, pr)
    ev(14, 'FFA', D(2026, 10, 9), P(0, 20))
    E = eventos(lla, per)
    pr = promedios(E, D(2027, 1, 1))
    r = areas(ays, [], E, C, pr, per, **op)
    gana = lambda r, k: (r[k]['top'] or [{'n': None}])[0]['n']   # noqa: E731
    ok(gana(r, 'llena') == 'Ana' and r['llena']['top'][0]['v'] == [133, 4, 12.0] and r['llena']['top'][1] == {'q': '333333', 'n': 'Bea', 'v': [100, 4, 20.0]},
       'llena: 12 donde van 9 le gana a 20 donde van 20', r['llena'])
    ok(r['vuelve']['top'] == [{'q': '222222', 'n': 'Ana', 'v': [10, 13, 4]}], 'vuelve: 10 de 13, sin contarse a sí misma; a Bea no le volvió nadie', r['vuelve'])
    ok([(x['n'], x['v']) for x in r['constante']['top']] == [('Caro', [4, 4, 5]), ('Ana', [4, 4, 4]), ('Bea', [1, 4, 4])],
       'constante: cuatro semanas le ganan a cuatro días de la misma, y a igual semanas y días, más eventos', r['constante'])
    ok({x['q'] for k in AREAS for x in r[k]['top']} <= {'222222', '333333', '444444'}, 'ni Dlx ni alguien en observación')
    ok(not any(areas(ays, [], E, C, pr, per, min_eventos=6, **op)[k]['top'] for k in AREAS), 'sin el mínimo no hay ganador')
    ok(reparto({'constante': [{'q': 'a'}, {'q': 'b'}], 'llena': [{'q': 'b'}], 'vuelve': [{'q': 'a'}, {'q': 'b'}, {'q': 'c'}], 'jurado': [{'q': 'a'}]})
       == {'constante': 0, 'llena': 0, 'vuelve': 2}, 'un premio por persona: quien ya ganó le deja el lugar a quien va detrás')
    ok(all(len(areas(ays[::-1], [], E, C, pr, per, **op)[k]['top']) == len(r[k]['top']) and areas(ays[::-1], [], E, C, pr, per, **op)[k] == r[k] for k in AREAS),
       'el resultado no depende del orden en que se lee')
    emp = [{'q': q, 'v': [4, 5, 6], 'ev': 6, 'ini': i} for q, i in (('900000', '2026-12-02'), ('700000', '2026-12-03'), ('800000', '2026-12-02'))]
    ok([x['q'] for x in sorted(emp, key=lambda x: _orden('constante', x))] == ['800000', '900000', '700000'], 'empate total: quien empezó antes, y después la cuenta más vieja')
    no = areas(ays + [{'n': '2%d' % i, 'sv': 'FRZ', 'dia': D(2026, 12, 2 + 7 * i), 'rol': 'dj', 'nombre': 'Quien', 'did': '', 'de': 'anuncio'} for i in range(4)], [], E, C, pr, per, **op)
    ok('Quien' in no['constante']['ojo'] and gana(no, 'constante') == 'Caro' and not r['constante']['ojo'], 'alguien sin identificar que empata arriba: se avisa y no se le paga', no['constante'])

    # ── el jurado ──
    ms = lambda dia, h: int(dt.datetime(2026, 12, dia, h, tzinfo=dt.timezone.utc).timestamp() * 1000)   # noqa: E731
    v = [{'sv': 'Freestyle', 'pub': ms(3, 2), 'a': 'x%d' % i, 'b': 'y', 'v': {'222222': 'a', '888888': 'b', 'x1': 'a'}} for i in range(16)]   # el 2 a las 9 PM ET
    v += [{'sv': 'Freestyle', 'pub': ms(3, 7), 'a': 'Y', 'b': 'X0 ', 'v': {'222222': 'a'}}]              # la x0 otra vez, a las 2 AM del 3
    v += [{'sv': 'Freestyle', 'pub': ms(4, 20), 'a': 'n%d' % i, 'b': 'y', 'v': {'222222': 'a'}} for i in range(9)]   # un día sin evento
    v += [{'sv': 'Otro', 'pub': ms(3, 2), 'a': 'o', 'b': 'y', 'v': {'222222': 'a'}}, {'sv': 'Freestyle', 'pub': None, 'v': {'222222': 'a'}}]
    vt = votos_de(v, {'Freestyle': 'FRZ'}, E, D(2026, 12, 1), D(2027, 1, 1))
    r = areas(ays, vt, E, C, pr, per, **op)
    ok(r['jurado']['top'] == [{'q': '222222', 'n': 'Ana', 'v': [16, 1]}],
       'jurado: 16 batallas de un día con evento; ni la repetida, ni las de un día sin evento, ni otro servidor, ni quien pidió salir', r['jurado'])
    ok(not areas(ays, vt[:14], E, C, pr, per, **op)['jurado']['top'], 'con menos de 15 votos, no')
    ok(ajuste({}) == {'activo': False, 'puntos': 1000, 'desde': '2026-12', 'min_eventos': 4, 'min_votos': 15} and ajuste({'activo': 1, 'puntos': 9e9, 'desde': '2026-13'}) == ajuste({}),
       'apagado mientras no diga `true`, y lo mal escrito no pasa')
    with io.open(ARCHIVO, encoding='utf-8') as f:
        ok(isinstance(json.load(f).get('activo'), bool), 'el interruptor de verdad está bien escrito')
    print('   %s staff_mes.py' % ('🔴 %d mal' % mal[0] if mal[0] else '✅ todo bien'))
    return mal[0]


def _texto(k, v):
    return {'constante': lambda: '%d semanas, %d días, %d eventos' % tuple(v), 'llena': lambda: '%d %% del promedio de su servidor, %d eventos, %s por evento' % tuple(v),
            'vuelve': lambda: '%d %% (%d de %d), %d eventos' % (round(100 * v[0] / v[1]), *v), 'jurado': lambda: '%d batallas en %d días' % tuple(v)}[k]()


def main():
    if '--mes' in sys.argv:
        meses = [sys.argv[sys.argv.index('--mes') + 1]]
        if not _MES.match(meses[0]):
            print('   el mes va así: 2026-11')
            return 1
    else:
        hoy = SL.hoy_et()
        meses = [(hoy.replace(day=1) - dt.timedelta(days=1)).strftime('%Y-%m'), hoy.strftime('%Y-%m')]
    aj = ajuste()
    print('\n🏅 EL EXTRA DEL STAFF · %s desde %s · ensayo, no paga nada' % ('PRENDIDO' if aj['activo'] else 'apagado', aj['desde']))
    for r in ciclo(meses, aj):
        print('\n   %s · %d eventos con campeón, y en %d se sabe quién organizó' % (r['mes'], r['ev'], r['con_org']))
        gana = reparto({a['k']: a['top'] for a in r['areas']})
        for a in r['areas']:
            print('   %-26s %s' % (NOMBRE[a['k']], '\n                              '.join('%s%s: %s' % ('🏅 ' if gana.get(a['k']) == i else '   ', x['n'], _texto(a['k'], x['v'])) for i, x in enumerate(a['top'])) or 'nadie llega al mínimo'))
            if a['ojo']:
                print('                              🔎 ' + a['ojo'])
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit((1 if _self_check() else 0) if '--auto' in sys.argv else main())
