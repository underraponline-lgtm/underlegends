# -*- coding: utf-8 -*-
"""🧊 CUANDO UN ORGANIZADOR O UN SERVIDOR SE FRENA, AL DASHBOARD (26/12/2026).

    python bot/frenado.py                  a quién avisaría hoy, sin mandar nada
    python bot/frenado.py --aplicar        lo mismo, al Dashboard (el ciclo, 2b8h4)
    python bot/frenado.py --medir [JSON]   hacia atrás, día por día: cuántos avisos por semana y cuántos sobraban. `JSON`:
                                           más publicadores (`{número: {id, n}}`), de antes de lo guardado
    python bot/frenado.py --auto           el self-check, sin red

Dlx, 26/12/2026, a «el aviso cuando un organizador se frena»: «Si dale». Los eventos bajaron de unos 47 por semana en octubre a
17-23 en diciembre, seis personas que publicaban llaves seguido llevaban 15 a 30 días sin subir una, y nada lo avisaba.

LA REGLA. A cada quien CON SU PROPIO RITMO: la mitad de las veces, cada cuántos días publicaba (la mediana de sus últimos
`ULTIMOS` huecos entre días con llave). Se frenó cuando su silencio pasa de `VECES` veces eso, del hueco más largo que ya había
tenido y de un piso (`PISO_P` días una persona, `PISO_S` un servidor). Con `MINIMO` llaves o más.

  · PUBLICAR NO ES ORGANIZAR. Lo que se sabe es quién subió la llave: los textos dicen «publicaba las llaves de…». Y si un
    anuncio posterior nombra a esa persona como organizador o host, sigue activa aunque la llave la suba otro.
  · UNA PERSONA CON DOS CUENTAS es una (`staff_lunes.Cuentas`). Si su cuenta no está en la Lista y se llama como alguien que sí,
    pueden ser la misma persona o dos: no se adivina, y sólo se avisa si ninguna de las dos sigue activa.
  · LAS FIESTAS (`FIESTAS`): del 20/12 al 3/1 cada día de silencio vale la mitad.
  · TOPE: `POR_SEMANA` avisos nuevos por semana (de lunes a domingo, ET), primero quien más llaves subió en sus últimos 60 días.
    Un silencio de más de `VIEJO` días ya no es una frenada: no entra. Lo avisado y sin contestar se va a los `DURA` días.
  · EL SERVIDOR Y SU PERSONA SON UN AVISO: si quien publicaba la mitad o más de sus llaves también se frenó, sale sólo ella.
  · VOLVIÓ: la primera llave (o anuncio) después de su silencio. Se cuenta, para saber si escribirle sirve.

⚠️ NOMBRES DE GENTE QUE DEJÓ DE HACER ALGO: NUNCA AL REPO, que es público, ni al log. La lista y su memoria (qué se avisó, cuándo
y si volvió) viven en el objeto (bot/frenado.js), como lo demás de Pendientes. Sin esa memoria no se manda nada: se avisaría dos veces.
⚠️ EL BOT NO LE ESCRIBE A NADIE. El mensaje es para que Dlx lo copie, lo cambie y lo mande.
"""
import collections
import datetime as dt
import hashlib
import io
import json
import os
import re
import statistics
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'herramientas')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

#: 📏 MEDIDOS EL 26/12/2026 con `--medir`, del 5/10 a ese día y con quién publicó 453 de las 472 llaves (los de antes del 20/11 se
#: leyeron de Discord para medir): 23 avisos en 12 semanas, 2 de ellos de más (volvió solo en 7 días o menos). Con el piso de las
#: personas en 10 sobraban 4; con el de los servidores en 10, 4. Sin el tope por semana habrían sido 34, con 3 de más
MINIMO = 3
ULTIMOS = 8
VECES = 3
PISO_P = 12
PISO_S = 14
VIEJO = 45
DURA = 30
POR_SEMANA = 2
#: cuántos días antes de frenar se miran para decir cuánto sostenía
VENTANA = 60
#: [desde, hasta], incluidos: cada día de silencio de acá vale la mitad
FIESTAS = ((12, 20), (1, 3))
UN = dt.timedelta(days=1)


def fiesta(d):
    return (d.month, d.day) >= FIESTAS[0] or (d.month, d.day) <= FIESTAS[1]


def silencio(ult, hoy):
    """Los días sin nada desde `ult`, con los de las fiestas a la mitad. Pura."""
    n = max(0, (hoy - ult).days)
    return n - sum(fiesta(ult + UN * i) for i in range(1, n + 1)) / 2


def umbral(dias, piso):
    """`(cada cuántos días, silencio que ya no es lo suyo)` de los días con llave, o None con menos de `MINIMO` llaves o un solo
    día (sin un hueco no hay ritmo). `dias`: uno por llave, con repetidos. Pura."""
    uni = sorted(set(dias))
    if len(dias) < MINIMO or len(uni) < 2:
        return None
    g = [(b - a).days for a, b in zip(uni, uni[1:])][-ULTIMOS:]
    m = statistics.median(g)
    return m, max(piso, VECES * m, max(g))


def mirar(dias, mas, hoy, piso):
    """¿Se frenó? `{ult, act, ritmo, peso, lleva}` o None. `dias`: los de sus llaves; `mas`: otros días en que se lo vio
    organizando. Sólo mira lo de `hoy` para atrás. Pura."""
    dias = [d for d in dias if d <= hoy]
    u = umbral(dias, piso)
    if not u:
        return None
    ult = max(dias)
    act = max([ult] + [d for d in mas if d <= hoy])
    if not u[1] <= silencio(act, hoy) or (hoy - act).days > VIEJO:
        return None
    return {'ult': ult, 'act': act, 'ritmo': u[0], 'peso': sum(d > ult - UN * VENTANA for d in dias), 'lleva': (hoy - ult).days}


def frenados(per, svs, hoy):
    """Los que hoy están en silencio de más, de los que más sostenían a los que menos: `[{k, t, …}]`. Pura.

    `en_sv` de `de_sv`: cuántas subió de las de su servidor en esos 60 días, contando sólo las que se sabe quién subió. `peso`:
    sus llaves; `orden`: ésas, o las del servidor entero si paró con esa persona. `de`: de quién dependía el servidor.

    `per`: `{cuenta: {n, u, ll: [(día, servidor)], mas: [día]}}`; `svs`: `{servidor: [(día, cuenta o '')]}`. `k`: la huella de
    la persona (nunca su cuenta) o la sigla."""
    out, quietos = [], {}
    for q, p in per.items():
        r = mirar([d for d, _s in p['ll']], p.get('mas') or [], hoy, PISO_P)
        if not r:
            continue
        de = collections.Counter(s for d, s in p['ll'] if r['ult'] - UN * VENTANA < d <= r['ult'])
        sv = de.most_common(1)[0][0]
        todas = sum(r['ult'] - UN * VENTANA < d <= r['ult'] for d, y in svs.get(sv) or [] if y)
        quietos[q] = r
        out.append(dict(r, k='p' + huella(q), t='p', n=p['n'], u=p.get('u') or '', sv=sv, en_sv=de[sv], de_sv=max(todas, de[sv]), orden=r['peso'],
                        otros=[s for s, _n in de.most_common(4)[1:]]))
    por_q = {'p' + huella(q): q for q in quietos}
    for sv, xs in svs.items():
        r = mirar([d for d, _q in xs], [], hoy, PISO_S)
        if not r:
            continue
        de = collections.Counter(q for d, q in xs if q and r['ult'] - UN * VENTANA < d <= r['ult'])
        sabe = sum(de.values())
        # con una sola llave no se dice de quién es el servidor
        q, n = de.most_common(1)[0] if de and de.most_common(1)[0][1] > 1 else ('', 0)
        suyo = bool(q) and 2 * n >= sabe
        if q in quietos and suyo:
            for x in out:                                # el servidor entero depende de esa persona: se dice en su aviso
                if por_q.get(x['k']) == q:
                    x['paro'] = (x.get('paro') or []) + [sv]
                    x['orden'] = max(x['orden'], r['peso'])
            continue
        p = per.get(q) or {}
        out.append(dict(r, k='s' + sv, t='s', n=p.get('n') or '', u=p.get('u') or '', sv=sv, en_sv=n, de_sv=sabe, otros=[],
                        orden=r['peso'], de='p' + huella(q) if suyo else ''))
    return sorted(out, key=lambda x: (-x['orden'], -x['peso'], -x['lleva'], x['k']))


def huella(q):
    return hashlib.sha1(('frenado:' + str(q)).encode()).hexdigest()[:16]


def lunes_de(d):
    return d - UN * d.weekday()


def paso(mem, xs, per, svs, hoy):
    """La memoria al día: marca quién volvió y suma los avisos nuevos, hasta `POR_SEMANA`. Pura; devuelve otra lista.

    `mem`: `[{i, k, ult, a, v, m}]`: el número del aviso, de quién, su último día antes del silencio, cuándo se avisó, cuándo
    volvió y qué mensaje le tocó. Un silencio se avisa UNA vez: para avisar otro, tiene que haber vuelto en el medio."""
    mem = [dict(x) for x in mem]
    vivos = {'p' + huella(q): [d for d, _s in p['ll']] + list(p.get('mas') or []) for q, p in per.items()}
    vivos.update({'s' + sv: [d for d, _q in ys] for sv, ys in svs.items()})
    for x in mem:
        ds = [d for d in vivos.get(x['k']) or [] if dt.date.fromisoformat(x['ult']) < d <= hoy]
        x['v'] = min(ds).isoformat() if ds else ''
    abiertos = {x['k'] for x in mem if not x['v']}
    quedan = POR_SEMANA - sum(x['a'] >= lunes_de(hoy).isoformat() for x in mem)
    for x in xs:
        if quedan <= 0:
            break
        if x['k'] in abiertos or x.get('de') in abiertos:  # ni el servidor de alguien que ya se avisó
            continue
        i = max([y['i'] for y in mem] + [0]) + 1
        mem.append({'i': i, 'k': x['k'], 'ult': x['act'].isoformat(), 'a': hoy.isoformat(), 'v': '', 'm': i - 1})
        quedan -= 1
    return mem[-MEMORIA:]


#: cuántos avisos se recuerdan (dos por semana: más de un año)
MEMORIA = 120

# ✉️ LO QUE DLX PUEDE COPIAR. Corto, de una persona a otra: pregunta cómo está y no pide nada (ni que vuelva, ni un evento). Sin
# contarle los días: a nadie le gusta que le lleven la cuenta. `{sv}` es el servidor. A cada aviso le toca el que sigue, así dos
# seguidos nunca dicen lo mismo. MUCHO: 8 llaves o más en sus últimos 60 días
MUCHO = (
    'Hola {n}, ¿cómo estás? Hace un tiempo que no nos cruzamos y me acordé de ti. Todo lo que hiciste por {sv} se nota, gracias por eso. Espero que andes bien.',
    '{n}, ¿cómo va todo? Te escribo sólo para saludar y saber cómo andas. Mucho de lo bueno que pasó en {sv} esta temporada tiene tu mano.',
    '¿Qué tal, {n}? Estaba mirando los eventos de {sv} de esta temporada y apareces en un montón. Quería agradecértelo y saber cómo estás.',
    'Ey {n}, ¿todo bien por ahí? Nada urgente, sólo quería saber de ti. Se valora mucho lo que le diste a {sv}.',
)
POCO = (
    'Hola {n}, ¿cómo estás? Hace unas semanas que no te leo y quería saber de ti. Espero que todo bien por tu lado.',
    '{n}, ¿cómo andas? Me acordé de los eventos de {sv} donde estuviste y quise pasar a saludar.',
    '¿Qué tal, {n}? Te escribo para saludar, nada más. ¿Cómo te está yendo?',
    'Ey {n}, ¿cómo va todo? Vi lo que ayudaste en {sv} y nunca te lo agradecí como se debe. Espero que estés bien.',
)
SERVIDOR = (
    'Hola {n}, ¿cómo estás? ¿Y cómo va todo por {sv}? Pasaba a saludar y a saber de ustedes.',
    '{n}, ¿qué tal? Me acordé de la gente de {sv} y quise saber cómo andan. Espero que todo bien.',
    'Ey {n}, ¿cómo va la vida? ¿Todo bien por {sv}? Un saludo para todos por allá.',
)


def mensaje(x, m, nombre_sv, hoy):
    ys = SERVIDOR if x['t'] == 's' else MUCHO if x['peso'] >= 8 else POCO
    t = ys[m % len(ys)].format(n=x['n'], sv=nombre_sv)
    if not x['n']:                                       # un servidor sin nadie conocido: sin el nombre no queda una coma suelta
        t = re.sub(r'^(Hola|Ey)? ?, ', '', t)
        t = 'Hola, ' + t[:1].lower() + t[1:]
    return t + (' Felices fiestas.' if fiesta(hoy) else '')


def paquete(mem, xs, per, svs, nombres, hoy):
    """Lo que viaja al objeto: `{t, xs, volv, mem}`. `xs`, lo que espera en Pendientes; `volv`, los que volvieron. Pura."""
    de = {x['k']: x for x in xs}
    out, volv = [], []
    corte = (hoy - UN * DURA).isoformat()
    noms = {'p' + huella(q): (p['n'], '') for q, p in per.items()}
    noms.update({'s' + sv: ('', sv) for sv in svs})
    for e in mem:
        if e['v']:
            n, sv = noms.get(e['k']) or ('', '')
            # el que ya había vuelto cuando se avisó (su llave se cargó tarde) no cuenta: el aviso sobraba
            if e['v'] >= e['a'] and (n or sv):
                volv.append({'i': e['i'], 'n': n, 'sv': sv, 'a': e['a'], 'v': e['v']})
        elif e['a'] >= corte and e['k'] in de:
            x = de[e['k']]
            out.append({'i': e['i'], 't': x['t'], 'n': x['n'], 'u': x['u'], 'sv': x['sv'], 'otros': x['otros'], 'paro': x.get('paro') or [],
                        'en_sv': x['en_sv'], 'de_sv': x['de_sv'], 'peso': x['peso'], 'ritmo': round(x['ritmo']), 'lleva': x['lleva'],
                        'ult': x['ult'].isoformat(), 'a': e['a'], 'msg': mensaje(x, e['m'], nombres.get(x['sv']) or x['sv'], hoy)})
    out.sort(key=lambda x: (x['a'], x['i']))
    return {'t': hoy.isoformat(), 'xs': out, 'volv': volv[-40:], 'mem': mem}


def simular(per, svs, desde, hasta):
    """La regla corrida cada día de `desde` a `hasta`, con lo que se sabía ese día. La memoria final. Pura."""
    mem, d = [], desde
    while d <= hasta:
        mem = paso(mem, frenados(per, svs, d), per, svs, d)
        d += UN
    return mem


def medir(per, svs, desde, hasta, sobra=7):
    """`{avisos, semanas, volvio, sobraban, por_semana, crudos}`: de los avisos de `simular()`, cuántos volvieron y cuántos lo
    hicieron en `sobra` días o menos (el aviso sobraba). `crudos`: cuántos habría sin el tope por semana."""
    global POR_SEMANA
    mem = simular(per, svs, desde, hasta)
    dias = [(dt.date.fromisoformat(x['v']) - dt.date.fromisoformat(x['a'])).days for x in mem if x['v']]
    tope, POR_SEMANA = POR_SEMANA, 10 ** 6
    try:
        crudos = simular(per, svs, desde, hasta)
    finally:
        POR_SEMANA = tope
    cd = [(dt.date.fromisoformat(x['v']) - dt.date.fromisoformat(x['a'])).days for x in crudos if x['v']]
    return {'avisos': len(mem), 'semanas': round(((hasta - desde).days + 1) / 7, 1), 'volvio': len(dias), 'sobraban': sum(x <= sobra for x in dias),
            'por_semana': dict(sorted(collections.Counter(lunes_de(dt.date.fromisoformat(x['a'])).isoformat() for x in mem).items())),
            'crudos': [len(crudos), len(cd), sum(x <= sobra for x in cd)], 'mem': mem}


def _json(*ruta, defecto=None):
    try:
        with io.open(os.path.join(BASE, *ruta), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def datos(hoy, extra=None, desde=None):
    """`(per, svs, nombres de los servidores)` de los datos de verdad, sin red. `extra`: más publicadores (`--medir`)."""
    import nombres as NB
    import publicadores as PU
    import staff_lunes as SL
    X = SL.fuentes()
    C, op = X['C'], X['op']
    pubs = dict(extra or {}, **PU.leer())
    # sólo los socios de hoy: a uno que se fue no se le escribe por sus llaves
    svs = {sv: [] for sv in X['svs']}
    per, dudas = {}, {}
    for n, L in X['F'].llaves.items():
        try:
            dia = dt.date.fromisoformat(str((L or {}).get('dia')))
        except ValueError:
            continue
        sv, p = L.get('sv') or '', pubs.get(str(n)) or {}
        q = ''
        # ni un bot ni la cuenta del servidor: no son una persona (`staff_lunes.publico()`)
        if p.get('id') and not p.get('bot') and NB.clave(NB.limpio(p.get('n'))) != NB.clave(X['svs'].get(sv)):
            q, nom = C.quien(p.get('n'), p['id'], sv)
            if not q:                                    # se llama como otra persona de la Lista: capaz es su otra cuenta
                q, nom = str(p['id']), p.get('n')
                dudas[q] = C.por_nombre(nom, sv)[0]
            if not {q, dudas.get(q)} & {op['dueno']} and not any(op['observado'](y) for y in (q, dudas.get(q)) if y):
                y = per.setdefault(q, {'n': NB.limpio(nom) or nom, 'u': str(p.get('u') or ''), 'll': [], 'mas': []})
                y['ll'].append((dia, sv))
            else:
                q = ''
        if sv in svs:
            svs[sv].append((dia, q))
    # 👀 y quien sigue organizando aunque la llave la suba otro: lo que dicen los anuncios
    for a in SL.ayudas_de(X, desde or hoy - UN * (VIEJO + 15), hoy + UN):
        if a['rol'] not in ('org', 'host') or a['de'] == 'publicó la llave':
            continue
        q = C.quien(a['nombre'], a['did'], a['sv'])[0]
        if q in per:
            per[q]['mas'].append(a['dia'])
    for q, otra in dudas.items():
        if q in per and otra in per:
            per[q]['mas'] += [d for d, _s in per[otra]['ll']] + per[otra]['mas']
    return per, svs, X['svs']


def _pedir(cuerpo):
    """Un pedido al objeto con la clave del ciclo: `(estado, json)`, o `(0, None)` sin token o sin red."""
    import requests
    import fotos as F
    import clave_ciclo as CC
    from alertar import WORKER
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return 0, None
    try:
        r = requests.post(WORKER + '/avisos/frenado-ciclo', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                          data=json.dumps(cuerpo, ensure_ascii=False).encode('utf-8'), timeout=25)
        return r.status_code, r.json()
    except (requests.RequestException, ValueError):
        return 0, None


def _self_check():
    mal = [0]

    def ok(c, q, extra=''):
        mal[0] += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, '' if c else '  %s' % (extra,)))
    D = dt.date
    cada = lambda a, n, paso_: [a + UN * paso_ * i for i in range(n)]
    ok(silencio(D(2026, 11, 1), D(2026, 11, 11)) == 10 and silencio(D(2026, 12, 19), D(2026, 12, 25)) == 3
       and silencio(D(2026, 12, 31), D(2027, 1, 5)) == 3.5, 'del 20/12 al 3/1 cada día de silencio vale la mitad')
    a = cada(D(2026, 10, 1), 6, 2)                       # una cada 2 días, la última el 11/10
    ok(umbral(a, 10) == (2, 10) and umbral(cada(D(2026, 10, 1), 4, 7), PISO_P) == (7, 21), 'el ritmo de cada uno: 2 días espera el piso; 7 días, 21')
    ok(umbral(a[:2], 10) is None and umbral([a[0]] * 5, 10) is None, 'con dos llaves, o todas el mismo día, no hay ritmo')
    ok(umbral([a[0], a[1], a[1] + UN * 16], 10)[1] == 27 and umbral(a + [a[-1] + UN * 16], 10)[1] == 16, 'quien ya había parado 16 días no se avisa antes de los 16')
    ok(mirar(a, [], D(2026, 10, 20), 10) is None and mirar(a, [], D(2026, 10, 21), 10)['lleva'] == 10, 'el día 9 no, el 10 sí')
    ok(mirar(a, [D(2026, 10, 19)], D(2026, 10, 25), 10) is None, 'si un anuncio lo nombra después, sigue activo aunque la llave la suba otro')
    ok(mirar(a, [], D(2026, 12, 1), 10) is None, 'un silencio de más de %d días ya no es una frenada' % VIEJO)
    ok(mirar(a + [D(2026, 10, 23)], [], D(2026, 10, 21), 10)['lleva'] == 10, 'para medir hacia atrás no se mira el futuro')

    P = lambda n, dias, sv='FFA', **x: dict({'n': n, 'u': n.lower(), 'll': [(d, sv) for d in dias], 'mas': []}, **x)
    per = {'1': P('Ana', a), '2': P('Beto', cada(D(2026, 10, 5), 4, 2), 'DDS'), '3': P('Caro', a[-3:], 'SR'), '4': P('Dani', a + cada(D(2026, 10, 13), 30, 2))}
    svs = {'FFA': [(d, '1') for d in a] + [(d, '4') for d, _s in per['4']['ll']], 'DDS': [(d, '2') for d, _s in per['2']['ll']],
           'SR': [(d, '3') for d, _s in per['3']['ll']], 'FRZ': [(d, '') for d in a]}
    svs['FFA'].append((D(2026, 10, 10), ''))             # una que no se sabe quién subió: no entra en la cuenta
    hoy = D(2026, 10, 26)                                # un lunes
    xs = frenados(per, svs, hoy)
    ok([(x['t'], x['n'] or x['sv']) for x in xs] == [('p', 'Ana'), ('s', 'FRZ'), ('p', 'Beto'), ('p', 'Caro')], 'quien más sostenía, primero; Dani sigue', [(x['t'], x['n'], x['sv']) for x in xs])
    ok(xs[2].get('paro') == ['DDS'] and not any(x['t'] == 's' and x['sv'] == 'DDS' for x in xs), 'el servidor que dependía de esa persona va en su aviso, no aparte')
    ok(xs[0]['en_sv'] == 6 and xs[0]['de_sv'] == 12, 'cuántas subió de las de ese servidor', xs[0])
    solo = frenados({}, {'FRZ': [(d, '9' if i == 0 else '') for i, d in enumerate(a)]}, hoy)
    ok(solo[0]['n'] == '' and solo[0]['de'] == '' and solo[0]['en_sv'] == 0, 'por una llave suelta no se dice que el servidor es de alguien')
    ok(paso([{'i': 1, 'k': 'pX', 'ult': '2026-10-11', 'a': '2026-10-20', 'v': ''}], [dict(solo[0], de='pX')], {}, {}, hoy)[1:] == [],
       'el servidor de alguien que ya se avisó no sale aparte')
    ok(not any(q in json.dumps(xs, default=str) for q in ('"1"', '"2"')) and xs[0]['k'] == 'p' + huella('1'), 'la clave es una huella, no la cuenta')
    m1 = paso([], xs, per, svs, hoy)
    ok([x['i'] for x in m1] == [1, 2] and paso(m1, xs, per, svs, hoy) == m1, 'dos por semana, y volver a correr no suma')
    m2 = paso(m1, frenados(per, svs, hoy + UN * 6), per, svs, hoy + UN * 6)
    m3 = paso(m2, frenados(per, svs, hoy + UN * 7), per, svs, hoy + UN * 7)
    ok(m2 == m1 and [x['i'] for x in m3] == [1, 2, 3, 4], 'los que no entraron, la semana que viene (el lunes)')
    per2 = dict(per, **{'1': P('Ana', a + cada(D(2026, 10, 28), 5, 2))})
    m4 = paso(m3, frenados(per2, svs, D(2026, 11, 9)), per2, svs, D(2026, 11, 9))
    ok(m4[0]['v'] == '2026-10-28' and len(m4) == 4, 'volvió: el día de su primera llave después del silencio')
    d5 = D(2026, 11, 23)
    # la última el 5/11 y ya había parado 17 días: su silencio nuevo se avisa recién a los 17
    m5 = paso(m4, frenados(per2, svs, d5), per2, svs, d5)
    ok([x['k'] for x in m5[4:]] == ['p' + huella('1')] and m5[4]['ult'] == '2026-11-05', 'y un silencio nuevo se avisa de nuevo', m5[4:])
    nom = {'FFA': 'Freestyle For All', 'FRZ': 'Freestyle Zone'}
    pq = paquete(m4, frenados(per2, svs, D(2026, 11, 9)), per2, svs, nom, D(2026, 11, 9))
    ok([x['n'] for x in pq['volv']] == ['Ana'] and sorted(x['n'] or x['sv'] for x in pq['xs']) == ['Beto', 'Caro', 'FRZ'], 'lo que espera y los que volvieron', pq)
    ok(not re.search(r'\d{15,}', json.dumps(pq)), 'sin un Discord ID en lo que viaja')
    tarde = paquete([dict(m1[0], v='2026-10-20')], [], per2, svs, nom, hoy)
    ok(tarde['volv'] == [], 'si su llave se cargó tarde y ya había vuelto, no cuenta como que volvió por el aviso')
    ok(paquete(m1, xs, per, svs, nom, hoy + UN * (DURA + 1))['xs'] == [], 'lo avisado y sin contestar se va a los %d días' % DURA)
    base = {'t': 'p', 'n': 'Ana', 'peso': 9}
    todos = [mensaje(dict(base, **y), m, 'Snake Rap', h) for y in ({}, {'peso': 3}, {'t': 's'}, {'t': 's', 'n': ''}) for m in range(4) for h in (D(2026, 11, 1), D(2026, 12, 26))]
    ok(all(not re.search(r'[—–{}]|\bjug|\bvos\b|\bandás\b|\bevento nuevo|\bvuelv|\bvolv|\d', t, re.I) and '¿' in t and len(t) < 260 for t in todos)
       and all('Ana' in t for t in todos[:24]) and not any(re.search(r'^\W*,|  |, ,', t) for t in todos), 'los mensajes: preguntan, no piden, sin contar los días, sin rayas largas y con «tú»', todos)
    ok(len({mensaje(base, m, 'X', hoy) for m in range(4)}) == 4, 'cuatro avisos seguidos, cuatro mensajes distintos')
    r = medir(per, svs, D(2026, 10, 12), D(2026, 11, 8))
    ok(r['avisos'] == 4 and r['sobraban'] == 0 and max(r['por_semana'].values()) <= POR_SEMANA == 2 and r['crudos'][0] >= r['avisos'], 'la medición hacia atrás respeta el tope y lo deja como estaba', r)
    ok(frenados({}, {}, hoy) == [] and paso([], [], {}, {}, hoy) == [], 'sin nadie, sin nada')
    print('   %s frenado.py' % ('🔴 %d mal' % mal[0] if mal[0] else '✅ todo bien'))
    return mal[0]


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return 1 if _self_check() else 0
    from staff_lunes import hoy_et
    hoy = hoy_et()
    if '--medir' in sys.argv:
        i = sys.argv.index('--medir') + 1
        extra = {}
        if i < len(sys.argv):
            with io.open(sys.argv[i], encoding='utf-8') as f:
                extra = json.load(f)
        per, svs, _nom = datos(hoy, extra, dt.date(2026, 9, 1))
        dias = [d for p in per.values() for d, _s in p['ll']]
        r = medir(per, svs, min(dias) + UN * 14, hoy)
        mem = r.pop('mem')
        print(json.dumps(r, ensure_ascii=False, indent=1))
        nom = {'p' + huella(q): p['n'] for q, p in per.items()}
        for x in mem:
            print('   %s  %-24s callaba desde %s%s' % (x['a'], nom.get(x['k']) or 'servidor ' + x['k'][1:], x['ult'], '  volvió ' + x['v'] if x['v'] else ''))
        return 0
    aplicar = '--aplicar' in sys.argv
    mem = []
    if aplicar:
        e, j = _pedir({'leer': True})
        if e != 200 or not isinstance((j or {}).get('mem'), list):
            print('   ⚠️ no se pudo leer qué se avisó antes (%s): no se manda nada, así nadie sale dos veces' % e)
            return 0
        mem = j['mem']
    per, svs, nombres = datos(hoy)
    xs = frenados(per, svs, hoy)
    pq = paquete(paso(mem, xs, per, svs, hoy), xs, per, svs, nombres, hoy)
    # ⚠️ al log del ciclo, que es público, sólo cantidades
    print('   🧊 frenados: %d en silencio de más · %d en Pendientes · %d volvieron después del aviso' % (len(xs), len(pq['xs']), len(pq['volv'])))
    if not aplicar:
        ya = {x['i'] for x in pq['xs']}
        for x in xs:
            print('   %-8s %-22s %-5s %2d llaves (%d de las %d de ahí) · una cada %s días · lleva %d%s' % (
                'servidor' if x['t'] == 's' else 'persona', x['n'] or '—', x['sv'], x['peso'], x['en_sv'], x['de_sv'], round(x['ritmo'], 1), x['lleva'],
                ' · y paró ' + ', '.join(x['paro']) if x.get('paro') else ''))
        for x in pq['xs']:
            print('   → sale hoy: %s (%s)\n     %s' % (x['n'] or x['sv'], x['sv'], x['msg']))
        print('   (simulacro, sin lo ya avisado: no mandé nada — `--aplicar`)%s' % ('' if ya else ' nadie'))
        return 0
    e, _j = _pedir(pq)
    if e != 200:
        print('   ⚠️ los frenados no llegaron al Dashboard (%s): queda la lista de antes' % e)
    return 0


if __name__ == '__main__':
    sys.exit(main())
