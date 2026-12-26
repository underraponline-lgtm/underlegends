# -*- coding: utf-8 -*-
"""🧠 UN SOLO LECTOR DE LIGAS PARA TODOS LOS SERVIDORES (25/12/2026).

Dlx: «Cada servidor tiene su forma… no voy a crear un lector de llaves para únicamente este servidor, sino voy a mejorar
el lector general para que sepa etiquetar este formato. Pues lo mismo en general». Hasta hoy cada liga tenía UNA familia
(`fam`: U, D1, D2, S, F, FD, K, FF) y, si su host un día escribía distinto, esa batalla se perdía.

CÓMO LEE, batalla por batalla:
    1. `votos()` parte el canal en batallas y ETIQUETA cada mensaje: puntos de los dos («FORCE +1 / YEYOX +2»), PTB
       sumado («Forza: 84 / Martynez: 75»), voto de un jurado («# PLINK», «MTZ Por 1 Punto»), marca de réplica, DF.
    2. Los lectores que ya había (`ligas._lectores()`) leen TODOS el mismo canal: ninguno es de un servidor.
    3. `juntar()` decide con lo que dijeron todos. Cada lectura trae su FUERZA (`fuerza`):
           5  la mayoría de los jurados Y el PTB sumado, los dos para el mismo: «TROT GANA DIRECTO» lo escribió UN jurado y
              los otros dos y la suma se la dieron a MTZ (FMH España, 12/09); la tabla de la liga también
           4  el veredicto escrito («X GANA DIRECTO», «LE GANA A», los puntos de los dos)
           3  los votos de los jurados, cuando no se contradicen
           2  un cierre corto («# SOUL B», «GANADOR X»): el veredicto si es el único que hay; con varios, son votos
           1  sólo los números de una planilla
       Manda la más fuerte. Un voto no contradice a un veredicto; dos lecturas de la MISMA fuerza con ganadores distintos
       dejan la batalla pendiente, y queda anotado por qué (`motivo`).

Lo que ninguno entiende queda pendiente con su motivo: así se ve qué formato falta enseñar (`ligas.py --lector`).
Un formato nuevo se agrega ACÁ, como una etiqueta más, y sirve para todas las ligas. Nunca `if sv == …`.

python bot/ligas_lector.py        # los casos de verdad
"""
import collections
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _d in (SCR, os.path.join(BASE, 'sheet'), BASE):
    if _d not in sys.path:
        sys.path.insert(0, _d)

ACUERDO, FUERTE, VOTOS, CORTO, NUMEROS = 5, 4, 3, 2, 1

#: 📊 el rótulo del PTB sumado: «PTB TOTAL», «TOTAL PTB», «PTBs SUMADOS», «PTB MULTIPLICADO POR 3», «# PTB», «PTB BATALLA»
TOTAL = re.compile(r'\bPTBS?\s*(?:TOTAL|SUMAD|MULTIPLICAD|(?:DE\s+LA\s+)?BATALLA)|\bTOTAL\s+(?:DE\s+)?PTBS?\b|^\W*PTBS?\W*$', re.I | re.M)
#: ➕ «+3», «+ 2 PTS» detrás de un nombre: los puntos de la tabla
MAS = re.compile(r'\+\s*([0-3])(?![\d.,])')
MAS_ANTES = re.compile(r'\+\s*([0-3])(?![\d.,])\s*([A-Za-z][\w .\'-]*)')
#: 🗳️ cómo nombra al que ganó quien vota: «GANA X», «SE LA LLEVA X», «X POR 5 PUNTOS», «X X 0.5», «X POR LA MINIMA»
VOTA = re.compile(r'^\W*(?:GANA(?:DOR)?|EL\s+GANADOR\s+ES|SE\s+LA\s+LLEVA)\b\W*(.+)$', re.I)
FRASE = re.compile(r'^\W*(.+?)\s+(?:VENCE|DERROTA|LE\s+GAN[AO])\s+A\s+(.+?)\s+(DIRECT[OA]|(?:EN|CON|TRAS|DESPUES\s+DE)\s+(?:LA\s+|UNA\s+|DOS\s+)?REPLICAS?)\W*$',
                   re.I)
GANA_D = re.compile(r'^\W*(.+?)\s+GANA(?:N)?\s+(?:DIRECT|EN\s+REPLICA|X|POR)', re.I)
SE_LLEVA = re.compile(r'\bSE\s+LA\s+LLEVA\s+(.+)$', re.I)
POR = re.compile(r'^\W*(.+?)\s+(?:POR|X)\s+(?:(?:LA|EL)\s+[A-Z]+|MINIMA|MAXIMA|REPLICA|NS\s+CUANTOS|POCO|POQUITO|\d+(?:[.,]\d+)?)\b', re.I)
NUM = r'\d{1,3}(?:[.,]\s?\d+)?'
PUNTAJE = re.compile(r'^\W*([^\d:;=+]*[A-Za-z][^:;=+]*?)\s*(?:[:;=]\W*|\s)\s*(%s)\b' % NUM)
DF = re.compile(r'\bDF\W?S?\b|\bDEFAULTS?\b|RAZON\s+DE\s+BUSQUEDA|PUNTOS\s+CEDIDOS|\bCEDIO\b|NINGUNO\s+VINO|NO\s+SE\s+PRESENTO', re.I)
NADIE = re.compile(r'\bPUNTOS?\s+(?:PA|PARA)\s+(?:NINGUNO|NADIE)\b|\bSIN\s+PUNTOS\b', re.I)
DOBLE_DF = re.compile(r'\bDOBLE\s+(?:DF|DEFAULT)\b', re.I)
REP = re.compile(r'\bR+E+PLI+C\w*', re.I)
CORTE = re.compile(r'\bJORNADA\b|\bCICLO\b|^\W*$', re.I)
PAIS = {'AR': 'argentina', 'CL': 'chile', 'CO': 'colombia', 'MX': 'mexico', 'PE': 'peru', 'ES': 'espana', 'VE': 'venezuela',
        'UY': 'uruguay', 'EC': 'ecuador', 'BO': 'bolivia', 'PR': 'puertorico', 'DO': 'dominicana', 'PA': 'panama',
        'US': 'usa', 'CU': 'cuba', 'GT': 'guatemala', 'HN': 'honduras', 'NI': 'nicaragua', 'CR': 'costarica', 'SV': 'elsalvador'}
#: ⏱️ una batalla con votos y sin el PTB del cierre se da por terminada cuando arranca otra o pasan estas horas
TERMINA_H = 6
#: 📊 sólo la planilla, sin que nadie diga quién ganó: vale si la diferencia es clara (una décima del puntaje). «98 a 100» puede
#: ser una réplica; «247,5 a 192,5» y «37 a 32», no
CLARA = .1


def _L():
    import ligas
    return ligas


def _llano(l):
    """Un renglón sin emojis, menciones, banderas, negritas ni lo que va entre paréntesis."""
    L = _L()
    t = L.BANDERA.sub(' ', L.EMOJI.sub(' ', L.MENCION.sub(' ', L._plano(l))))
    t = re.sub(r'~~.*?~~', ' ', t)
    t = re.sub(r'\([^)]*\)?', ' ', t)
    return re.sub(r'\s+', ' ', re.sub(r'[*_`|#]+', ' ', t)).strip()


def _banderas(t):
    """Los países que se ven en un texto: las banderas y los emojis propios con nombre de país."""
    L = _L()
    out = {''.join(chr(ord(c) - 0x1F1E6 + 65) for c in p) for p in re.findall('[\U0001F1E6-\U0001F1FF]{2}', t or '')}
    for e in L.EMOJI.findall(t or ''):
        k = re.sub(r'^(?:bandera|bn|flag)_?', '', L._plano(e).lower())
        for iso, n in PAIS.items():
            if len(k) >= 3 and (k.startswith(n) or n.startswith(k)):
                out.add(iso)
    return out


def _lado(texto, b):
    """A cuál de los dos nombra un texto, con la regla más exigente que alcance."""
    L = _L()
    # «JOSELIYO VS MTZ … # JOSELIYO»: un renglón que nombra a los dos no es de ninguno
    return (b.get('otros') or {}).get(L.clave(texto)) or L._quien(texto, b['a'], b['b']) or (L._cual(texto, b['a'], b['b']) if L.clave(texto) else None) or \
        L._lado_k(texto, b['a'], b['b'])


def _solo(texto, nom):
    """¿El renglón es el nombre y nada más (o casi)? «# STORMED» sí; «STORMED fue mejor en los minutos» no."""
    L = _L()
    return len(L.clave(texto)) <= len(L.clave(nom)) + 4 and len(texto.split()) <= len(nom.split()) + 2


def etiquetar(m, b):
    """🏷️ Lo que dice UN mensaje sobre la batalla `b`: `{pts, tot, voto, rep, marca, df, nulo, num}`.

    `pts`: los puntos de los dos (`(3, 0)`) · `tot`: el PTB sumado · `num`: una planilla (los dos puntajes) · `voto`:
    `'a'`, `'b'` o `'R'` (pide réplica) · `marca`: el mensaje ES la marca de réplica · `df` / `nulo`: no se compitió."""
    L = _L()
    texto = m.get('content') or ''
    crudas = [l for l in texto.splitlines() if l.strip() and not L.lados(l)]
    ls = [_llano(l) for l in crudas]
    todo = ' \n'.join(ls)
    e = {}
    if not [l for l in ls if l] and not texto.strip():
        return e
    con_letras = [l for l in ls if re.search(r'[^\W_]', l)]
    if DOBLE_DF.search(todo) or NADIE.search(todo) or L.NO_JUGADA_FD.search(todo):
        e['nulo'] = True
        return e
    e['marca'] = len(con_letras) == 1 and bool(L.marca_replica(con_letras[0]) or re.fullmatch(
        r'replica[sx]?\d*|resultadoreplica', L.clave(con_letras[0])))
    # ➕ los puntos de los dos lados: «FORCE +1 / YEYOX +2», «+2 MATHIAS +1 RBK», «TOKIO: 93 - +2 / GUTI: 95 - +1»
    # («7.5 + 6» es una suma y «+ 30 PTB» no son puntos: un solo dígito, sin decimales)
    pts = {}
    for l in ls:
        l2 = re.sub(r'\+\s*\d+(?:[.,]\d+)?\s*PTB\b', ' ', l, flags=re.I)
        if len(re.findall(r'\d\s*\+\s*\d', l2)) >= 2:
            continue            # «M: 1+0,75+0,5 = 4,75» es la cuenta de un jurado, no los puntos de la tabla
        ma = MAS_ANTES.findall(l2) if re.match(r'^\W*\+', l2) else []
        pares = [(n, p) for p, n in ma] or [(l2[:x.start()] if i == 0 else l2[xs[i - 1].end():x.start()], x.group(1))
                                           for xs in [list(MAS.finditer(l2))] for i, x in enumerate(xs)]
        for n, p in pares:
            lado = _lado(re.sub(r'[\d.,+=:]+', ' ', n), b) if L.clave(n) else None
            if lado:
                pts[lado] = int(p)
    if len(pts) == 2 and {pts['a'], pts['b']} in ({3, 0}, {2, 1}, {1}, {2, 0}):
        e['pts'] = (pts['a'], pts['b'])
    elif len(pts) == 1:
        lado, p = list(pts.items())[0]
        if p in (2, 3):
            e['voto'], e['mas'] = lado, p
    if DF.search(todo):
        e['df'] = True
        # «GANA ARTEZZY, NO SE PRESENTÓ EL RIVAL», «Gana SOL por df» (FDS): quién se lleva los puntos, si lo dice
        g = [_lado(x.group(1), b) for l in ls for x in [VOTA.match(l) or SE_LLEVA.search(l)] if x]
        if len({x for x in g if x}) == 1:
            e['dfg'] = next(x for x in g if x)
        return e
    # 📜 la frase entera, en su propio mensaje: «ANA LE GANA A BETO DIRECTO», «ANA VENCE A BETO EN RÉPLICA». Una sola y con los
    # dos nombres de ESTA batalla: varias juntas son el resumen de la jornada (`ligas.u_resumen()`)
    fr = [x for l in ls for x in [FRASE.match(l)] if x]
    if len(fr) == 1:
        ga, pe = _lado(fr[0].group(1), b), _lado(fr[0].group(2), b)
        if ga and pe and ga != pe:
            e['cierre'] = (ga, 'directa' if fr[0].group(3).upper().startswith('DIR') else 'replica')
            return e
    # 📊 los puntajes: el último de cada lado (una planilla termina en el total)
    nums, sueltos = {}, []
    for l in ls:
        l2 = re.sub(r'\+\s*[0-3](?![\d.,])\s*(?:PTS?|PTOS?|PUNTOS?)?\s*:?', ': ', l, flags=re.I)
        x = PUNTAJE.match(l2)
        if x and not POR.match(l):
            lado = _lado(x.group(1), b)
            n = float(re.sub(r'\s', '', x.group(2)).replace(',', '.'))
            if lado:
                nums[lado] = n
            elif L.clave(x.group(1)) and not TOTAL.search(l):
                sueltos.append((n, L.clave(x.group(1))))
    # «NATSUKI: 99 / VERGASMC: 93» en Natsuki vs Vargas: dos puntajes y uno ya tiene dueño, el otro es del otro
    if len(nums) == 1 and len(sueltos) == 1:
        otro = 'b' if 'a' in nums else 'a'
        nums[otro] = sueltos[0][0]
        # y así se aprende cómo le dicen en ESTA batalla: «Mco: 35 / Guess: 34» en MCO vs PLINK, y después «Guess x minima»
        b.setdefault('otros', {})[sueltos[0][1]] = otro
    rot = bool(TOTAL.search('\n'.join(ls)))
    if len(nums) == 2:
        par = (nums['a'], nums['b'])
        if rot or min(par) >= 60:
            e['tot'], e['rot'] = par, rot
            return e
        e['num'] = par
    if rot or e.get('pts'):
        return e
    # 🗳️ el voto
    pide = any(REP.search(l) and not re.search(r'\bNO\b', l, re.I) and not POR.match(l) for l in ls)
    votos = []
    for cruda, l in zip(crudas, ls):
        if REP.search(l) and not POR.match(l):
            continue
        g = VOTA.match(l) or SE_LLEVA.search(l)
        p = POR.match(l)
        cab = bool(re.match(r'^\s*(?:#|\*\*|__)', cruda))
        if not g and re.match(r'^\W*(?:X|POR)\s*\d', l, re.I) and _banderas(cruda):
            # «🇲🇽 X 3.5»: la bandera es el nombre, si uno solo de los dos la tiene
            bs = _banderas(cruda)
            en = [x for x in 'ab' if bs <= b['pais'][x]]
            if len(bs) == 1 and len(en) == 1 and b['pais']['b' if en[0] == 'a' else 'a']:
                votos.append(en[0])
            continue
        if not g and not p:
            g = GANA_D.match(l)
        if g:
            lado = _lado(g.group(1), b)
        elif p and not PUNTAJE.match(p.group(1)):
            lado = _lado(p.group(1), b)
        elif cab and not re.search(r'\d', l):
            lado = _lado(l, b)
            lado = lado if lado and (_solo(l, b[lado]) or L.clave(l).startswith(L.clave(b[lado]))) else None
        else:
            lado = None
        if lado:
            votos.append(lado)
    if not con_letras and len(crudas) == 1:
        bs = _banderas(texto)
        if len(bs) == 1:
            en = [x for x in 'ab' if bs <= b['pais'][x]]
            if len(en) == 1 and b['pais']['b' if en[0] == 'a' else 'a']:
                votos.append(en[0])
    if votos and len(set(votos)) == 1 and not (pide and not b.get('_fase')):
        e['voto'] = votos[0]
    elif votos and len(set(votos)) > 1:
        e['duda'] = True
    elif pide or e.get('marca'):
        e['voto'] = 'R'
    elif e.get('num') and e['num'][0] != e['num'][1] and not e.get('voto'):
        e['voto'], e['por_num'] = ('a' if e['num'][0] > e['num'][1] else 'b'), True
    return e


def votos(msgs, ahora=None):
    """🗳️ El canal, partido en batallas y con cada mensaje etiquetado. Devuelve las batallas con `gana`, `como`, `fuerza`
    y, si quedó pendiente, `motivo`."""
    L = _L()
    bats, prev = [], None
    ult_t = msgs[-1]['t'] if msgs else ''
    for m in msgs:
        texto = m.get('content') or ''
        ren = texto.splitlines()
        prim = next((i for i, x in enumerate(ren) if x.strip()), -1)
        tits = [(l, ls) for i, l in enumerate(ren) for ls in [L.lados(l, primera=i == prim)] if ls]
        # varios títulos en un mensaje: una cartelera, o varias por DF («# A VS B / A DF / # C VS D / C DF»)
        if len(tits) == 1:
            l, ls = tits[0]
            partes = L.SEP.split(L._letras(l))
            a, bb = (L.TIT_REP.sub('', x).strip() or x for x in ls[:2])
            mismo = prev is not None and L._horas(prev['t'], m['t']) <= 2 and \
                L._lado_parecido(a, prev['a'], prev['b']) and L._lado_parecido(bb, prev['a'], prev['b']) and \
                L._lado_parecido(a, prev['a'], prev['b']) != L._lado_parecido(bb, prev['a'], prev['b'])
            rep = REP.search(L._plano(texto))
            solo_tit = len([x for x in ren if re.search(r'[^\W_]', x)]) == 1
            if mismo and not any(x[1].get('pts') for x in prev['ev']) and (rep or prev.get('_fase') and solo_tit):
                # y la planilla que viene con el título es de esta vuelta: «Herorah 10.5 / Xervoe 7.5» bajo «REPLICA» (UFL)
                e = etiquetar(m, prev) if prev.get('_fase') else {}
                if rep:
                    prev['ev'].append((m, {'marca': True}, True))
                    prev['_fase'] = True
                if e.get('voto') in ('a', 'b') or e.get('pts'):
                    prev['ev'].append((m, dict(e, titulo=True), False))
                prev['ab'].append(m['id'])
            else:
                prev = {'id': m['id'], 't': m['t'], 'a': a, 'b': bb, 'au': m.get('au') or '', 'ev': [], 'ab': [],
                        'pais': {'a': _banderas(partes[0]), 'b': _banderas(partes[-1])}, 'fin': False}
                if bats:
                    bats[-1]['fin'] = True
                bats.append(prev)
        elif len(tits) > 1:
            if bats:
                bats[-1]['fin'] = True
            prev = None
            pos = [i for i, l in enumerate(ren) if L.lados(l, primera=i == prim)]
            for n, i in enumerate(pos):
                x = L.lados(ren[i], primera=i == prim)
                b = {'id': m['id'] if not n else '%s-%d' % (m['id'], n + 1), 't': m['t'], 'a': x[0], 'b': x[1], 'au': '',
                     'ev': [], 'ab': [], 'pais': {'a': set(), 'b': set()}, 'fin': True}
                e = etiquetar(dict(m, content='\n'.join(ren[i + 1:pos[n + 1] if n + 1 < len(pos) else None])), b)
                if e:
                    b['ev'].append((m, e, False))
                bats.append(b)
            continue
        if prev is None:
            continue
        cab = L._plano(texto)
        if not tits and (L.JORNADA.search(cab) and len(ren) <= 3 or re.search(r'\bDEFAULTS\b|^\W*DFS\W*$|\bCICLO\s+\d', cab, re.I)):
            prev['fin'] = True
            prev = None
            continue
        e = etiquetar(m, prev)
        if e.get('marca'):
            # la marca del HOST (quien puso el título) abre la réplica; la de un jurado es su voto
            # la marca suelta de otro, cuando los votos ya estaban (un minuto después, o de quien ya votó, o «RÉPLICA 2»),
            # también: el que la anuncia no siempre es el que puso el título
            vot = [(x, y) for x, y, _z in prev['ev'] if y.get('voto')]
            es_host = not m.get('adj') and not tits and bool(prev['au']) and (
                m.get('au') == prev['au'] or bool(vot) and (
                    L._horas(vot[-1][0]['t'], m['t']) >= 1 / 60.0 or bool(re.search(r'\d', L._plano(texto))) or
                    any(x.get('au') == m.get('au') for x, _y in vot)))
            prev['ev'].append((m, e, es_host))
            prev['_fase'] = prev.get('_fase') or es_host
        elif e:
            prev['ev'].append((m, dict(e, titulo=bool(tits)), False))
    for b in bats:
        _decidir(b, b['fin'] or L._horas(b['t'], ult_t) >= TERMINA_H or
                 (bool(ahora) and L._horas(b['t'], ahora) >= TERMINA_H))
    return bats


def _decidir(b, terminada):
    """Quién ganó con lo etiquetado. Deja `gana`, `como`, `fuerza`; o `motivo`."""
    b.update(gana='', como='', fuerza=0, motivo='')
    ev = b['ev']
    b['rot'] = any(e.get('rot') for _m, e, _h in ev)
    b['num'] = next((e.get('tot') or e.get('num') for _m, e, _h in reversed(ev) if e.get('tot') or e.get('num')), None)

    def pon(lado, como, fuerza):
        b['gana'], b['como'], b['fuerza'] = b[lado], como, fuerza
    # «# TERRY +3», del que lleva la batalla (el del título), es el cierre; el de un jurado es su voto
    host = [e for m, e, _h in ev if e.get('mas') and b['au'] and m.get('au') == b['au'] and not e.get('df')]
    if any(e.get('nulo') for _m, e, _h in ev):
        b['nulo'] = True
        return
    df = any(e.get('df') for _m, e, _h in ev)
    pts = [e['pts'] for _m, e, _h in ev if e.get('pts')]
    if df:
        b['df'] = True
        if pts:
            b['dfpts'] = pts[-1]
        b['dfg'] = next((e['dfg'] for _m, e, _h in reversed(ev) if e.get('dfg')), None)
        return
    fr = [e['cierre'] for _m, e, _h in ev if e.get('cierre')]
    if len(set(fr)) == 1 and not pts:
        pon(fr[0][0], fr[0][1], FUERTE)
        return
    if pts:
        x = pts[-1]
        if x == (1, 1):
            b['nulo'] = True
        elif sorted(x) == [0, 2]:
            # +2 y +0 no sale de una batalla: el otro no apareció («PIPE NO APARECIO», UFL)
            b['df'], b['dfpts'] = True, x
        else:
            pon('a' if x[0] > x[1] else 'b', 'directa' if max(x) == 3 else 'replica', FUERTE)
        return
    if host:
        pon(host[-1]['voto'], 'directa' if host[-1]['mas'] == 3 else 'replica', FUERTE)
        return
    marca = max([i for i, (_m, _e, h) in enumerate(ev) if h] or [-1])
    # la última marca sin nada atrás (se repite el cartel) no borra los votos de la anterior
    if marca >= 0 and not any(e.get('voto') in ('a', 'b') for _m, e, _h in ev[marca + 1:]):
        antes = [i for i, (_m, _e, h) in enumerate(ev[:marca]) if h]
        marca = antes[-1] if antes else marca
    fase = ev[marca + 1:] if marca >= 0 else ev
    por_autor = {}
    for i, (m, e, _h) in enumerate(fase):
        if e.get('voto') and not e.get('tot'):
            por_autor[m.get('au') or i] = e
    c = collections.Counter(e['voto'] for e in por_autor.values())
    tot = [e['tot'] for _m, e, _h in ev if e.get('tot')]
    dif = tot[-1][0] - tot[-1][1] if tot else None
    b['votos'] = dict(c)
    if marca >= 0:
        ga, gb = c['a'], c['b']
        if ga == gb:
            b['motivo'] = 'réplica sin los votos del final' if not ga else 'réplica con los votos empatados'
        elif not (terminada or tot):
            b['motivo'] = 'réplica en curso'
        else:
            pon('a' if ga > gb else 'b', 'replica', VOTOS)
        return
    # sin réplica del host: el PTB sumado con diferencia de directa (6 en la suma de tres, 2 en promedio), o los votos
    vt = None if dif is None or abs(dif) < 6 else 'a' if dif > 0 else 'b'
    n = sum(c.values())
    gan = next((x for x in 'ab' if c[x] >= 2 and c[x] > n / 2.0), None)
    otro = {'a': 'b', 'b': 'a'}.get(gan)
    if vt and (not gan or gan == vt):
        pon(vt, 'directa', ACUERDO if gan else VOTOS)
    elif gan and terminada and (dif is None or (dif > 0) == (gan == 'a') and dif):
        # la mayoría de los jurados, sin que nadie abriera la réplica
        pon(gan, 'directa', VOTOS if dif is None else ACUERDO)
    elif vt and gan:
        b['motivo'] = 'los votos y el PTB sumado no dicen lo mismo'
    elif n == 1 and not c['R'] and terminada and dif is None:
        # uno solo: la planilla del host en el mismo mensaje del título, con diferencia clara
        e = list(por_autor.values())[0]
        x = e.get('num')
        if x and e.get('titulo') and abs(x[0] - x[1]) >= CLARA * max(x):
            pon(e['voto'], 'directa', NUMEROS)
        else:
            b['motivo'] = 'un solo voto, sin cierre'
    elif dif is not None:
        b['motivo'] = 'el PTB sumado es de réplica y nadie dijo quién la ganó'
    else:
        b['motivo'] = 'sin veredicto en el canal' if not ev else 'los votos no alcanzan para un ganador'


def con_jurados(vs):
    """¿En este canal votan los jurados, cada uno en su mensaje? Lo dicen sus batallas, no su servidor: en 4 de cada 10
    votaron dos personas distintas o más. Ahí un cierre corto es un voto; en los demás canales es el veredicto."""
    con = [b for b in vs if b['ev'] and not b.get('df')]
    var = [b for b in con if len({m.get('au') for m, e, _h in b['ev'] if e.get('voto') and m.get('au')}) >= 2]
    return len(con) >= 3 and len(var) >= .4 * len(con)


def con_planillas(vs, escrito, fam=''):
    """¿En este canal alcanza con la planilla? Hay hosts que cierran escribiendo los puntajes y nada más (LKR, CEU, UFL): se
    ve porque lo hacen seguido, 2 veces o más y en 1 de cada 10. En los demás, sólo con una diferencia clara (`CLARA`).
    `escrito`: las batallas donde alguien escribió quién ganó."""
    con = [b for b in vs if b['ev'] and not b.get('df')]
    solo = [b for b in con if b.get('num') and b['id'] not in escrito and b.get('fuerza', 0) < FUERTE]
    return len(solo) >= max(2, .1 * len(con)) or (fam == 'K' and len(con) < 12)


def _fuerza_de(fam, b, v, jurados, planillas=False):
    """Cuánto vale lo que leyó cada lector. Los cierres cortos y los números de una planilla son el veredicto en un canal
    donde escribe uno solo; donde votan varios (`jurados`), son un voto más y ya los contó `votos()`."""
    via = b.get('via') or ''
    if via == 'total':
        return VOTOS
    if via not in ('corto', 'numeros'):
        return FUERTE
    n = (v or {}).get('votos') or {}
    # un cierre corto con jurados que dijeron otra cosa es un voto más
    if n.get('a') and n.get('b'):
        return 0
    pt = (v or {}).get('num')
    if jurados:
        # `pocas`: con dos batallas no se sabe si votan varios. La planilla y «ANA por 3 puntos» juntas cierran; «GANA ANA», no
        return CORTO if jurados == 'pocas' and via == 'corto' and pt and (pt[0] > pt[1]) == (b['gana'] == b['a']) else 0
    if via == 'numeros' and not planillas and pt and abs(pt[0] - pt[1]) < CLARA * max(pt):
        return 0
    return CORTO if via == 'corto' else NUMEROS


def juntar(lecturas, vs, fam='', quien=None):
    """⚖️ Una lectura por batalla con lo que dijeron todos. `lecturas`: `{familia: [batallas]}`; `vs`: las de `votos()`."""
    L = _L()
    por, orden = {}, []
    # con menos de tres batallas el canal todavía no dice cómo cierra: vale lo que se sabe de esa liga (`jurados`)
    jurados = con_jurados(vs) or (fam == 'U' and len(vs) < 3 and 'pocas')
    escrito = {b['id'] for bs in lecturas.values() for b in bs if b.get('gana') and b.get('via') not in ('numeros', 'total')}
    planillas = not jurados and con_planillas(vs, escrito, fam)
    escribe = not planillas and len(escrito) >= 3 and len(escrito) >= .5 * len([b for b in vs if b['ev'] and not b.get('nulo') and not b.get('df')])
    for bs in lecturas.values():
        for b in bs:
            for x in 'ab':
                n = L.TIT_REP.sub('', b[x]).strip()
                if n and n != b[x]:
                    if b.get('gana') == b[x]:
                        b['gana'] = n
                    b[x] = n
    # la réplica con su propio título es de la batalla de arriba: `{id de la réplica: id de la batalla}`
    de = {str(x): str(b['id']) for b in vs for x in b['ab']}
    for bs in lecturas.values():
        for b in bs:
            for x in b.get('absorbe') or ():
                de.setdefault(str(x), str(b['id']))
    absorbidas = set(de)
    for fam, bs in lecturas.items():
        for b in bs:
            k = (b['id'], frozenset((L.clave(b['a']), L.clave(b['b']))))
            if b['id'] not in por:
                orden.append(b['id'])
            por.setdefault(b['id'], []).append((fam, k[1], b))
    out = []
    for i in orden:
        grupos = collections.OrderedDict()
        # un solo título en el mensaje es una sola batalla, aunque un lector la llame «BENJA» y otro «BENJAMVP»
        una = max(collections.Counter(fam for fam, _p, _b in por[i]).values()) == 1
        for fam, _par, b in por[i]:
            # la misma batalla en dos lectores: el mismo mensaje y los mismos dos (con otra grafía también)
            g = next((g for g in grupos.values() if una or L._lado_parecido(b['a'], g[0][1]['a'], g[0][1]['b']) and
                      L._lado_parecido(b['b'], g[0][1]['a'], g[0][1]['b'])), None)
            if g is None:
                grupos[len(grupos)] = [(fam, b)]
            else:
                g.append((fam, b))
        for n, g in enumerate(grupos.values()):
            b = _una(g, next((v for v in vs if una and v['id'] == i or str(v['id']).split('-')[0] == str(i).split('-')[0] and
                              L._lado_parecido(v['a'], g[0][1]['a'], g[0][1]['b']) and
                              L._lado_parecido(v['b'], g[0][1]['a'], g[0][1]['b'])), None), L, jurados, planillas, escribe)
            # dos batallas en un mensaje: cada una con su id, o al guardarlas se pisan
            if n and str(b['id']) in {str(x['id']) for x in out}:
                b['id'] = '%s-%d' % (str(b['id']).split('-')[0], n + 1)
            if not any(str(x['id']) == str(b['id']) and L.clave(x['a']) == L.clave(b['a']) for x in out):
                out.append(b)
    out = [b for b in out if str(b['id']) not in absorbidas or b.get('gana')]
    for b in out:
        if str(b['id']) in absorbidas and b.get('gana'):
            # si el veredicto quedó leído en la réplica («Herorah vs Xervoe», UFL), es el de la batalla
            m = next((x for x in out if str(x['id']) == de[str(b['id'])] and x is not b), None)
            if m and not m.get('gana') and not m.get('df') and not m.get('nulo'):
                lado = L._lado_parecido(b['gana'], m['a'], m['b'])
                if lado:
                    m.update(gana=m[lado], como='replica', motivo='', quien=b.get('quien'))
            b['gana'] = b['como'] = ''
            b['nulo'] = True
    out.sort(key=lambda b: L._orden(b['id']))
    L._unificar_k(out, quien)
    ab = sorted(absorbidas)
    if out and ab:
        out[0].setdefault('absorbe', []).extend(ab)
    return out


def _una(g, v, L, jurados, planillas=False, escribe=False):
    """Una batalla, de lo que leyó cada lector (`g`) y los votos (`v`)."""
    base = dict(g[0][1])
    # «me equivoqué, es Kusoh 11 Ismel 9»: el que leyó la corrección sabe quién fue
    corr = next((b for _f, b in g if b.get('corregido')), None)
    if corr:
        base['a'], base['b'] = corr['a'], corr['b']
        v = None
    a, b_ = base['a'], base['b']
    for campo in ('j', 'ptbv', 'dfg', 'dfn', 'dfpt'):
        if not base.get(campo):
            base[campo] = next((b[campo] for _f, b in g if b.get(campo)), base.get(campo))
    base['exh'] = any(b.get('exh') for _f, b in g)
    base['ea'], base['eb'] = any(b.get('ea') for _f, b in g), any(b.get('eb') for _f, b in g)
    # en un canal que escribe «Ganador: X», una batalla con el PTB y sin ganador todavía espera (Adriagner vs Medster, FMS ARG)
    espera = escribe and bool(v) and max(v.get('num') or (0,)) >= 60
    cands = []
    for fam, b in g:
        if b.get('gana') and not b.get('df') and not b.get('nulo'):
            lado = 'a' if L.clave(b['gana']) == L.clave(b['a']) else 'b'
            f = _fuerza_de(fam, b, v, jurados, planillas)
            if f and not (f == NUMEROS and espera):
                cands.append((f, lado, b['como'], fam))
    if v and v.get('gana') and not (espera and v['fuerza'] in (NUMEROS, VOTOS) and not v.get('votos') and not v.get('rot')):
        cands.append((v['fuerza'], 'a' if v['gana'] == v['a'] else 'b', v['como'], 'votos'))
    base.update(gana='', como='', motivo='')
    no = [fam for fam, b in g if b.get('df') or b.get('nulo')] + (['votos'] if v and (v.get('df') or v.get('nulo')) else [])
    top = max((c[0] for c in cands), default=0)
    if no and top < FUERTE:
        nulo = any(b.get('nulo') for _f, b in g) or bool(v and v.get('nulo'))
        base['df'], base['nulo'] = not nulo, nulo
        if v and v.get('dfpts') and not nulo:
            base['dfv'] = list(v['dfpts'])      # lo que el host repartió por DF: «Campoy +2 / Plink +1»
        if v and v.get('dfg') and not nulo and not base.get('dfg'):
            base['dfg'] = 'a' if L._lado_parecido(v[v['dfg']], a, b_) == 'a' else 'b'
        return base
    base['df'] = base['nulo'] = False
    tope = [c for c in cands if c[0] == top]
    lados = {c[1] for c in tope}
    if len(lados) > 1:
        base['motivo'] = 'dos lecturas dan ganadores distintos: ' + ', '.join(
            '%s dice %s' % (c[3], a if c[1] == 'a' else b_) for c in tope)
    elif tope:
        comos = {c[2] for c in tope if c[2]}
        base['gana'] = a if lados == {'a'} else b_
        base['como'] = comos.pop() if len(comos) == 1 else 'replica'
        base['quien'] = sorted({c[3] for c in tope})
    else:
        base['motivo'] = (v or {}).get('motivo') or 'ningún formato entiende el cierre'
    return base


def leer(msgs, conf=None, ahora=None, quien=None):
    """🧠 Las batallas de un canal, sin saber de qué servidor es. `conf`: los DATOS de esa liga (`emoji`: el canal es de
    dos ligas y el emoji del título dice de cuál; `tit`: el encabezado de lo suyo)."""
    L = _L()
    conf = conf or {}
    # «XERVŒ» y «Xervoe» son el mismo: la ligadura se pierde al sacar los acentos
    msgs = [dict(m, content=re.sub('[Œœ]', 'OE', re.sub('[Ææ]', 'AE', m.get('content') or ''))) for m in msgs]
    lect = {}
    cop = lambda: json.loads(json.dumps(msgs))           # noqa: E731
    lect['S'] = L._s(cop(), conf.get('emoji') or '')
    # un canal de dos ligas: sólo lo que dice de cuál es (el emoji). Lo otro no se sabe de quién es
    if not conf.get('emoji'):
        lect['F'] = L._f(cop(), conf.get('tit') or '')
        for fam, f in L._lectores().items():
            lect[fam] = f(cop())
    return juntar(lect, votos(msgs, ahora) if not conf.get('emoji') else [], conf.get('fam') or '', quien)


def _self_check():
    """Con mensajes de verdad (los nombres de rapero son públicos; sin quién los escribió)."""
    bien = [0, 0]

    def ok(c, t):
        bien[0 if c else 1] += 1
        print('   %s %s' % ('✅' if c else '🔴', t))

    def lee(*textos, **conf):
        ms = [{'id': str(1500000000000000000 + i), 't': '2026-09-12T%02d:%02d:00Z' % (17 + i // 60, i % 60), 'content': c}
              for i, c in enumerate(textos)]
        return leer(ms, conf, '2026-12-26T00:00:00Z')

    def una(*textos, **conf):
        x = [b for b in lee(*textos, **conf) if not b.get('nulo')]
        return x[0] if len(x) == 1 else {'gana': 'son %d batallas' % len(x)}

    print('\n  ligas_lector.py: los casos de verdad\n')
    mtz = ('# MTZ 🇲🇽 VS TROT 🇪🇸', '**TROT 🇪🇸 : 31.5**\nMTZ 🇲🇽 : 29\n**TROT 🇪🇸 GANA DIRECTO, POR 2.5 PTS! +3**',
           '## MTZ🇲🇽  ##\n\nMTZ🇲🇽 : 27\nTrot🇪🇸 :25', '# MTZ 🇲🇽', '# PTB TOTAL \nMTZ 🇲🇽 : 90.5\nTROT 🇪🇸 : 87.5')
    b = una(*mtz)
    ok(b.get('gana') == 'MTZ', '«TROT GANA DIRECTO» de UN jurado no le gana a los otros dos y a la suma (FMH España, 12/09)')
    b = una('# VELATZ 🇨🇱 VS ZIGNOS 🇩🇴', 'VELATZ 🇨🇱: 32\nZIGNOS 🇵🇦: 35.5\n\n**ZIGNOSSS 🇵🇦**',
            'VELATZ 🇨🇱 : 17\nZIGNOS 🇩🇴 : 25.5\n\n** 🏆 GANADOR 🏆 ** \n# ZIGNOS 🇩🇴',
            '## Zignos 🇩🇴: 43.5\n## ~~Velatz 🇨🇱: 37.5~~\n# El ganador es Zignos 🇩🇴, por 6 pts!', '# PTB TOTAL\nVelatz: 86.5\nZignos: 104.5')
    ok(b.get('gana') == 'ZIGNOS' and b.get('como') == 'directa', 'tres jurados y la suma, con el nombre tachado del que perdió (Albiceleste, 30/08)')
    uf = lee('# 🇨🇱 HEDORAH 🆚 XERVŒ 🇨🇱', '# 🇨🇱  Herorah 🆚  Xervoe 🇨🇱 \n \n——————\n\nHeroah 🇨🇱 54\nXervoe 🇨🇱  53\n\n# REPLICA',
             '# 🇨🇱 HEDORAH 🆚 XERVŒ 🇨🇱', '# 🇨🇱  Herorah 🆚  Xervoe 🇨🇱 \n REPLICA\n——————\n\nHeroah 🇨🇱  10.5\nXervoe 🇨🇱  7.5\n\n# HEDORAHHHHH 🇨🇱')
    g = [x for x in uf if x.get('gana')]
    ok(len(g) == 1 and g[0]['gana'].startswith('HED') and g[0]['como'] == 'replica',
       'el título repetido para la réplica es la MISMA batalla: una, en réplica (UFL, 04/10)')
    d = lee('# Artezzy 🆚 Cronox \n\n##  Gana Artezzy por df el rival no se presentó.')
    ok(len(d) == 1 and not (d[0].get('gana') and not d[0].get('df')), '«por df, el rival no se presentó» no es una batalla ganada (FDS Perú)')
    v = una('# ANA 🇦🇷 VS BETO 🇨🇱')
    ok(not v.get('gana') and v.get('motivo'), 'sin veredicto queda pendiente, con su motivo: «%s»' % v.get('motivo'))
    j = leer([{'id': str(i), 't': '2026-09-1%dT17:00:00Z' % i, 'content': c} for i, c in enumerate((
        '# ANA VS JAHNO', 'ANA +3\nJAHNO +0', '# JAHNOH VS BETO', 'JAHNOH +3\nBETO +0', '# JAHNOH VS CAMI', 'JAHNOH +3\nCAMI +0'))],
        {}, None, lambda n: 'melomaniaco' if n == 'JAHNO' else '')
    ok({x for b in j for x in (b['a'], b['b']) if x.startswith('JAH')} == {'JAHNO'} and j[1]['gana'] == 'JAHNO',
       'de dos grafías manda la que la Lista conoce, aunque se use menos: JAHNO es un AKA y JAHNOH no (Albiceleste)')
    # 🧠 general: la misma batalla escrita como la escribe cada servidor, sin decirle de cuál es
    for que, tx in (('LE GANA A', ('# ANA 🇦🇷 VS BETO 🇨🇱', '# ANA 🇦🇷 LE GANA A BETO 🇨🇱 DIRECTO')),
                    ('VENCE A', ('# ANA 🇦🇷 VS BETO 🇨🇱', '**ANA VENCE A BETO DIRECTO**')),
                    ('los puntos de los dos', ('# ANA 🇦🇷 VS BETO 🇨🇱', 'ANA +3\nBETO +0'))):
        for fam in ('U', 'D1', 'K', 'FD', ''):
            b = una(*tx, fam=fam)
            if b.get('gana') != 'ANA':
                break
        ok(b.get('gana') == 'ANA', '«%s» se entiende en la liga de cualquier servidor' % que)
    print('\n  %s\n' % ('todo ok' if not bien[1] else '🔴 %d mal' % bien[1]))
    return 1 if bien[1] else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    sys.exit(_self_check())
