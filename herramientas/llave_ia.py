# -*- coding: utf-8 -*-
"""EL SEGUNDO LECTOR DE LLAVES: UNA IA TRANSCRIBE, EL CÓDIGO COMPRUEBA. EN SOMBRA.

    python herramientas/llave_ia.py --auto                  el self-check, sin red
    python herramientas/llave_ia.py llave.txt               las dudas del lector y lo que lee la IA
    python herramientas/llave_ia.py llave.txt --solo-dudas  sin gastar un pedido
    python herramientas/llave_ia.py llave.txt --con groq    con Groq en vez de Workers AI

🔬 NO CAMBIA NADA DE LO REAL: lo usa `bot/segunda_lectura.py`, que sólo pregunta en ✅ Decidir; no lee Discord y no escribe en `datos/` ni en el Sheet.
Dlx, 22/12/2026: «¿no sería más fácil si una IA revisara esas llaves? Si alguien ve las llaves, yo las entiendo, pero el
robot no». Esto es la prueba.

🔑 EL REPARTO. La IA sólo copia lo que está escrito: rondas, batallas, quién ganó y el campeón. No dice quién es cada
persona (`decidir.py`) ni suma nada. Lo que devuelve pasa por `validar()`, que no le cree:

  · cada nombre tiene que estar literalmente en el texto, y los de una batalla, juntos (`VENTANA` renglones);
  · quién ganó lo deduce el CÓDIGO (`quien_paso()`): el que aparece en la ronda siguiente. Si no hay ronda siguiente,
    o pasan dos, vale lo que dijo la IA sólo si la llave lo marca (negrita, los demás tachados, un trofeo pegado, «Ganador: X»);
  · el campeón tiene que estar en la final y en su renglón (🥇, CAMPEÓN, GANADOR…).
  · los cupos sin llenar («Por definir», «SINEDITAR», «Ganador semifinal 1») no son nadie.

🚨 CUÁNDO SE LO LLAMA: `dudas()`, que no gasta nada. La más útil es `renglon`: un renglón con un «contra» y dos nombres
que el lector de reglas no puso en ninguna batalla.

🔒 A la IA va sólo el texto de la llave, que es público: las menciones salen como `@M1` y nunca con su ID.
"""
import difflib
import io
import json
import os
import re
import sys
import unicodedata

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet'), BASE):
    if _p not in sys.path:
        sys.path.append(_p)
import escuchar as E                                     # noqa: E402

GROQ = 'https://api.groq.com/openai/v1/chat/completions'
MODELOS = {'groq': 'openai/gpt-oss-120b', 'groq20': 'openai/gpt-oss-20b', 'cf': '@cf/google/gemma-4-26b-a4b-it'}
#: en cuántos renglones con texto seguidos tienen que estar los lados de una batalla: «A / vs / B / vs / C» son cinco
VENTANA = 7
#: letras de texto que se mandan, como mucho
LETRAS = 6000

SISTEMA = (
    'Transcribes llaves (cuadros de eliminación) de batallas de freestyle escritas a mano en Discord. Sólo copias lo que '
    'está escrito: no completas, no corriges nombres y no adivinas.\n'
    'Devuelve SÓLO un JSON: {"rondas":[{"r":"CUARTOS","b":[{"l":["A","B"],"g":["A"]}]}],"campeon":"","sub":""}\n'
    '- "r": FILTROS, DIECISEISAVOS, OCTAVOS, CUARTOS, SEMIFINALES, TERCER LUGAR o FINAL, en el orden del texto.\n'
    '- "l": los lados de la batalla, cada nombre copiado letra por letra, sin banderas, emojis, corchetes ni números de '
    'orden. Un equipo es un solo lado: "A + B". Una batalla puede tener 3 lados o más, y estar partida en varios '
    'renglones. El «contra» puede ser vs, 🆚, un emoji como :emoji_4: o un dibujo que se repite entre los nombres.\n'
    '- "g": quién ganó ESA batalla, copiado de "l": está marcado (en **negrita** con los demás en ~~tachado~~, con un '
    'trofeo, «Ganador: X») o aparece en la ronda siguiente. Si pasan dos, los dos. Si el texto no lo dice, [].\n'
    '- Alguien que aparece en dos batallas de la misma ronda perdió una y volvió: en "g" ponlo sólo en la que ganó.\n'
    '- "campeon" y "sub": lo que dice el podio, copiado; "" si está vacío. @M1 es una mención: cópiala así.\n'
    '- Los lugares vacíos o sin definir ([ ], «Por definir», «Ganador batalla 4») no se copian. MVP, jurados y '
    'organizador no son batallas. Si el texto no es una llave, {"rondas":[],"campeon":"","sub":""}.')

_EMOJI = re.compile(r'<a?:(\w+):\d+>')
_MENC = re.compile(r'<@!?(\d+)>')
_VS = re.compile(r'🆚|⚔|(?<![a-z0-9])(?:vs|versus|contra)(?![a-z])|(?-i:(?<=\s)vs(?=[A-Z]))|:\w*(?:vs|versus)\w*:', re.I)
#: un cupo que todavía no es nadie
CUPO = re.compile(r'^(?:|n|a|b|tbd|sin\s*edit\w*|por\s*defini\w*|participante\s*\d*|finalista\s*\d*|rapero\s*\d*|mc\s*\d+|'
                  r'suplentes?|rep?r?echaje\s*\d*|(?:ganador|perdedor|winner)(?:es)?(?:\s+(?:de|del|la|el|batalla|semi\w*|cuartos?|octavos?|llave|otra|ronda|'
                  r'previa|c|sf|\d+))*)$')
_CAMP = re.compile(r'campe[o]n|ganador|primer|🥇|🏆|👑|^\W*1(?:ro|er)?\W|1erpuesto|1erlugar', re.I)
_SUB = re.compile(r'sub\s*-?\s*campe|segund|🥈|^\W*2(?:do)?\W|2opuesto|2dolugar', re.I)
_ORDEN = ('FILTROS', 'DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINALES', 'FINAL')


# ── el texto que se manda ────────────────────────────────────────────────
def _letras(s):
    """Las letras de fantasía («𝐂𝐔𝐀𝐑𝐓𝐎𝐒», «ᴄᴜᴀʀᴛᴏꜱ»), como letras de verdad, sin tocar los emojis."""
    return ''.join(unicodedata.normalize('NFKC', c) if ord(c) > 0x7f and unicodedata.normalize('NFKC', c).isascii() else c for c in str(s or ''))


def limpio(crudo):
    """`(texto, {'@M1': id})`: lo que lee la IA. Conserva la negrita y el tachado, que dicen quién ganó."""
    ids, out = {}, []

    def _m(m):
        k = next((a for a, b in ids.items() if b == m.group(1)), None) or '@M%d' % (len(ids) + 1)
        ids[k] = m.group(1)
        return k
    t = re.sub(r'<@&\d+>|@everyone|@here|https?://\S+', '', _letras(crudo))
    t = _MENC.sub(_m, _EMOJI.sub(lambda m: ':%s:' % m.group(1), t))
    for l in t.splitlines():
        l = re.sub(r'([─━═╴┈▬_\-—=~])\1{4,}', '', re.sub(r'[\s\u3164\u200b-\u200f\ufeff]+', ' ', l)).strip()
        if re.search(r'\w|🏆|🥇|🥈|🥉|👑|🆚', l):
            out.append(l)
    return '\n'.join(out)[:LETRAS], ids


# ── los nombres ──────────────────────────────────────────────────────────
def clave(s):
    """El nombre pelado, para comparar: sin banderas, tildes, marcas ni lo de entre paréntesis («(R)», «(suplente)»)."""
    s = re.sub(r':\w+:', ' ', _letras(s))
    s = re.sub(r'\([^)]*\)|\[\s*[a-z]\s*\]', ' ', s, flags=re.I) if re.sub(r'\([^)]*\)', '', s).strip(' *~`') else s
    s = unicodedata.normalize('NFD', s.lower())
    return ' '.join(re.sub(r'[^a-z0-9ñ@]+', ' ', ''.join(c for c in s if not unicodedata.combining(c))).split())


def miembros(lado):
    """Los integrantes de un lado, pelados. «A + B», «A & B»."""
    return frozenset(x for x in (clave(p) for p in re.split(r'\s*[+&]\s*', str(lado or ''))) if x)


def _igual(a, b):
    """Dos formas de escribir a la misma persona en la MISMA llave: «makmah» y «makma», «Ojitos» y «Ojitos canabicos»."""
    if not a or not b:
        return False
    x, y = a.replace(' ', ''), b.replace(' ', '')
    if x == y or (min(len(x), len(y)) >= 4 and (x.startswith(y) or y.startswith(x))):
        return True
    return min(len(x), len(y)) >= 4 and difflib.SequenceMatcher(None, x, y).ratio() >= .8


def mismo_lado(a, b):
    """Dos lados comparten a alguien: los equipos se arman y se cortan de una ronda a otra."""
    return any(_igual(x, y) for x in miembros(a) for y in miembros(b))


def es_cupo(s):
    return all(CUPO.match(m) for m in (miembros(s) or {''}))


# ── la prueba de cada cosa que dice la IA ────────────────────────────────
def _renglones(texto):
    return [(l, ' %s ' % clave(re.sub(r'[()\[\]]', ' ', l))) for l in texto.splitlines()]


def _donde(n, R):
    """Los renglones en que `n` está escrito, letra por letra."""
    return [i for i, (_l, k) in enumerate(R) if ' %s ' % n in k or (len(n) >= 4 and n.replace(' ', '') in k.replace(' ', ''))]


def _juntos(lados, R, usados=(), desde=0):
    """`(renglón, largo)` del tramo más corto con todos los integrantes, sin repetir uno de `usados`. `None` si alguno no está."""
    ds = [_donde(m, R) for l in lados for m in miembros(l)]
    if not ds or not all(ds):
        return None
    mejor = None
    for i in sorted({x for d in ds for x in d if x >= desde}):
        f = [min((x for x in d if x >= i), default=None) for d in ds]
        if None not in f and (i, max(f) - i) not in usados and (mejor is None or max(f) - i < mejor[1]):
            mejor = (i, max(f) - i)
    return mejor


def marcado(g, lados, trozo):
    """La llave marca a `g` en su batalla: negrita y los demás no, los demás tachados, un trofeo pegado o «Ganador: g»."""
    def en(patron):
        return [clave(x) for x in re.findall(patron, trozo)]
    def esta(l, xs):
        return any(_igual(m, x) or ' %s ' % m in ' %s ' % x for m in miembros(l) for x in xs if x)
    otros = [l for l in lados if l is not g]
    tach, neg = en(r'~~(.+?)~~'), en(r'\*\*(.+?)\*\*')
    if tach and not esta(g, tach) and all(esta(o, tach) for o in otros):
        return True
    if neg and esta(g, neg) and not any(esta(o, neg) for o in otros):
        return True
    dicho = [clave(x) for x in re.findall(r'(?i)(?:ganador\w*|gana|➔|➡️?|→|=>)\s*:?\s*([^\n]+)', trozo)]
    dicho = [] if _VS.search(trozo.split('\n')[0]) and re.search(r'^\W*(?:➔|➡️?|→|=>)', trozo) else dicho     # «➡️ [A] 🆚 [B]»: la flecha es una viñeta
    if dicho and esta(g, dicho) and not any(any(' %s ' % d.split(' vs ')[0] == ' %s ' % m for m in miembros(o)) for o in otros for d in dicho):
        return True
    piezas = re.split(r'(?i)🆚|\bvs\b|:\w*vs\w*:|\n', trozo)
    con = [p for p in piezas if re.search('🏆|✅|👑|🥇', p)]
    return bool(con) and all(not esta(o, [clave(p) for p in con]) for o in otros) and esta(g, [clave(p) for p in con])


#: lo que puede haber entre dos nombres de un equipo: espacios, banderas y emojis propios
_ENTRE = r'(?::\w+:|[^\w\n:+&])*'


def unir_equipos(lados, trozo):
    """La IA separó un equipo en dos lados: si en el texto hay un «+» entre los dos, es uno solo."""
    out = []
    for l in lados:
        a = re.split(r'\s*[+&]\s*', out[-1])[-1] if out else ''
        # o están en el mismo corchete: «[OG - MAKMAH] vs […]»
        m = re.search(r'[\[⌞「][^\[\]⌞⌝「」\n]*' + re.escape(a) + r'([^\[\]⌞⌝「」\n]*)' + re.escape(l), trozo, re.I) if out else None
        if m and not _VS.search(m.group(1)):
            out[-1] += ' + ' + l
        elif out and re.search(re.escape(a) + _ENTRE + '[+&]' + _ENTRE + re.escape(l), trozo, re.I):
            out[-1] += ' + ' + l
        else:
            out.append(l)
    return out


def _sobran(lados, trozo):
    """Más lados que «contras», y no están cada uno en su corchete: son pedazos de un equipo escrito sin «+»."""
    n = len(_VS.findall(trozo))
    return bool(n) and len(lados) > n + 1 and len(re.findall(r'\[[^\[\]]*\w[^\[\]]*\]', trozo)) < len(lados)


def _pegados(lados, trozo):
    """Entre dos lados sólo hay espacios, banderas, un salto de renglón o una «y»: «MR STILL Y NAHUEL» no es una batalla,
    y el último de un cruce con el primero del siguiente tampoco."""
    entre = r'(?:[\s\U0001F1E6-\U0001F1FF\u2500-\u257f\u25aa\ufe0f•*>#·]|\by\b)*'
    juntos = lambda t: any(re.search(re.escape(a) + entre + re.escape(b), t, re.I) for a in lados for b in lados if a is not b)
    # si un renglón solo ya trae el cruce entero con su contra, ese manda: los vecinos pueden repetir los nombres
    if any(re.search('🆚|⚔|vs|contra', l, re.I) and all(x.lower() in l.lower() for x in lados) and not juntos(l) for l in trozo.split('\n')):
        return False
    return juntos(trozo)


def _ronda(s):
    """El nombre de la ronda como lo escribe el lector: «Semis», «TERCER Y CUARTO PUESTO»."""
    k = clave(s).upper()
    return ('TERCER LUGAR' if re.search(r'TERCER|3E?R|CUARTO PUESTO', k) else 'SEMIFINALES' if k.startswith('SEMI') else
            next((r for r in ('DIECISEISAVOS', 'OCTAVOS', 'CUARTOS') if r in k), 'FINAL' if 'FINAL' in k else k))


def quien_paso(bats, sig, medias=0):
    """El ganador de cada batalla de una ronda por quién aparece en la siguiente. `[[lados que pasan]]`, uno por batalla.

    `medias`: las batallas de esa ronda con un lado vacío. Quien está en dos batallas de la ronda (perdió y volvió) ganó una sola: la que no ganó otro."""
    def cuanto(l):                                       # pandillas: el que gana se lleva a uno del otro, y pasa entero
        if any(set(clave(l).split()) <= set(clave(s).split()) for s in sig):
            return 1                                     # «NC TAM» sin el «+» también es NC + TAM
        return max((sum(any(_igual(m, x) for x in miembros(s)) for m in miembros(l)) / len(miembros(l)) for s in sig), default=0)
    pasa = []
    for b in bats:
        v = [cuanto(l) for l in b['lados']]
        pasa.append([l for l, x in zip(b['lados'], v) if x and (x == 1 or max(v) < 1)])
    if sum(len(miembros(s)) for s in sig) > len(bats) + medias:   # pasan dos por batalla, o son equipos: no se descarta a nadie
        return pasa
    veces = [[sum(any(mismo_lado(l, x) for x in c['lados']) for c in bats) for l in p] for p in pasa]
    out = [[l for l, n in zip(p, v) if n == 1] for p, v in zip(pasa, veces)]
    for i, (p, v) in enumerate(zip(pasa, veces)):
        for l, n in zip(p, v):
            if n > 1 and not out[i] and all(out[j] or j == i for j, c in enumerate(bats) if any(mismo_lado(l, x) for x in c['lados'])):
                out[i] = [l]
    return out


def _en_podio(n, R, si, no=None):
    """`n` está escrito en un renglón del podio que dice `si` y no `no`, o en los dos de abajo si ese no nombra a nadie."""
    for i, (l, _k) in enumerate(R):
        l = unicodedata.normalize('NFD', l).replace('\u0301', '')
        # «👑 GRAN FINAL» es el título de la ronda, no el podio
        if not si.search(l) or (re.search(r'(?i)\bfinal', l) and not re.search(r'(?i)campe|ganador', l)) or (no and no.search(l)) or _VS.search(l) and not re.search(r'(?i)campe', l):
            continue
        for j in range(i, min(i + 3, len(R))):
            if j > i and ((no and no.search(R[j][0])) or _VS.search(R[j][0]) or E.RONDA.search(R[j][0].upper())):
                break
            if any(j in _donde(m, R) for m in miembros(n)):
                return True
    return False


def _k(lados):
    return frozenset(m for l in lados for m in miembros(l))


def validar(ia, texto):
    """`{'rondas': [(ronda, [{'lados', 'ganan', 'por'}])], 'campeon', 'sub', 'fuera': [(qué, por qué)]}` con lo que se comprobó."""
    R, fuera, rondas, solos, usados, ult = _renglones(texto), [], [], {}, {}, 0
    for r in (ia or {}).get('rondas') or []:
        nom, bats = _ronda((r or {}).get('r')), []
        for b in (r or {}).get('b') or []:
            ls = [str(x).strip() for x in (b or {}).get('l') or [] if not es_cupo(x)]
            if len(ls) < 2:
                # ya pasó y todavía no tiene rival: no es una batalla, pero prueba quién ganó la anterior
                solos.setdefault(nom, []).extend(x for x in ls if _juntos([x], R))
                continue
            va = usados.get(_k(ls), ())                  # la llave se lee de arriba a abajo: primero, desde la anterior
            j = _juntos(ls, R, va, ult) or _juntos(ls, R, va)
            if j is None:
                fuera.append((' vs '.join(ls), 'el mismo renglón dos veces' if _k(ls) in usados else 'un nombre no está en el texto'))
                continue
            trozo = '\n'.join(l for l, _x in R[j[0]:j[0] + j[1] + 1])
            usados.setdefault(_k(ls), []).append(j)
            ult = j[0]
            ls = unir_equipos(ls, trozo)
            if len(ls) == 1:                             # un equipo que ya pasó y espera rival
                solos.setdefault(nom, []).append(ls[0])
            elif j[1] >= VENTANA:
                fuera.append((' vs '.join(ls), 'los nombres no están juntos'))
            elif len({miembros(x) for x in ls}) < len(ls):
                fuera.append((' vs '.join(ls), 'un lado repetido'))
            elif nom == 'TERCER LUGAR' and not re.search(r'tercer|3e?r|cuarto\s+(?:puesto|lugar)|bronce', texto, re.I):
                fuera.append((' vs '.join(ls), 'la llave no nombra un tercer lugar'))
            elif any(_VS.search(x) for x in ls):
                fuera.append((' vs '.join(ls), 'un lado con un contra adentro'))
            elif _pegados(ls, trozo):
                fuera.append((' vs '.join(ls), 'nada los separa'))
            elif _sobran(ls, trozo):
                fuera.append((' vs '.join(ls), 'más lados que contras'))
            else:
                bats.append({'lados': ls, 'dice': [str(x) for x in (b or {}).get('g') or []], 'trozo': trozo})
        if bats or solos.get(nom):
            rondas.append((nom, bats))
    orden = [i for i, (n, _b) in enumerate(rondas) if n != 'TERCER LUGAR']
    camp, sub = str((ia or {}).get('campeon') or '').strip(), str((ia or {}).get('sub') or '').strip()
    if camp and (es_cupo(camp) or not _en_podio(camp, R, _CAMP, _SUB)):
        fuera.append((camp, 'el campeón no está en su renglón'))
        camp = ''
    if sub and (es_cupo(sub) or not _en_podio(sub, R, _SUB)):
        sub = ''
    for i, (nom, bats) in enumerate(rondas):
        j = next((j for j in orden if j > i), None) if nom != 'TERCER LUGAR' else None
        sig = [] if j is None else [l for x in rondas[j][1] for l in x['lados']] + solos.get(rondas[j][0], [])
        for b, pasan in zip(bats, quien_paso(bats, sig, len(solos.get(nom, [])))):
            trozo, dijo = b.pop('trozo'), b.pop('dice')
            dice = [l for l in b['lados'] if any(miembros(l) == miembros(g) for g in dijo)]
            b['ganan'], b['por'] = pasan, 'pasa' if pasan else ''
            if len(pasan) > 1 and len(dice) == 1 and marcado(dice[0], b['lados'], trozo):
                b['ganan'], b['por'] = dice, 'marca'     # el otro volvió por el repechaje
            elif not pasan and len(dice) == 1:
                if nom == 'FINAL' and camp and mismo_lado(dice[0], camp):
                    b['ganan'], b['por'] = dice, 'podio'
                elif marcado(dice[0], b['lados'], trozo):
                    b['ganan'], b['por'] = dice, 'marca'
                else:
                    fuera.append((dice[0], 'ganador sin prueba en %s' % nom))
    rondas = [(n, b) for n, b in rondas if b]
    fin = next((b for n, bs in reversed(rondas) if n == 'FINAL' for b in bs), None)
    mencion = camp.startswith('@M')
    if fin and camp and not mencion:
        g = [l for l in fin['lados'] if mismo_lado(l, camp)]
        if len(g) == 1:
            fin['ganan'], fin['por'] = g, 'podio'
        else:
            fuera.append((camp, 'el campeón no está en la final'))
            camp = ''
    return {'rondas': rondas, 'campeon': camp, 'sub': sub, 'final': bool(fin), 'fuera': fuera}


# ── el lector de reglas y sus señales de duda ────────────────────────────
def con_reglas(crudo):
    """`(¿es llave?, [(ronda, [lados], ganador)])` del lector de hoy, sin inscripciones ni menciones."""
    t = E.traducir(E.plano(crudo or ''))
    return bool(E.es_llave(t) or E.es_cypher(t)), [(x[0], list(x[1]), x[2]) for x in E.resolver(t)]


def _separador(texto):
    """El emoji que hace de «contra» en esta llave: el que más veces queda entre dos nombres. `None` si no hay."""
    n = {}
    for l in texto.splitlines():
        for m in re.finditer(r':\w+:', l):
            if re.search(r'\w', re.sub(r':\w+:', '', l[:m.start()])) and re.search(r'\w', re.sub(r':\w+:', '', l[m.end():])):
                n[m.group(0)] = n.get(m.group(0), 0) + 1
    k = max(n, key=n.get, default=None)
    return k if k and n[k] >= 3 and not any(_VS.search(l) for l in texto.splitlines()) else None


def _en_un_renglon(texto):
    """«A / VS / B / vs / C», un nombre por renglón, en uno solo."""
    out, sigue = [], False
    for l in texto.splitlines():
        solo = bool(_VS.search(l)) and not _VS.sub(' ', l).strip(' *_.')
        if (solo or sigue) and out:
            out[-1] += ' ' + l
        else:
            out.append(l)
        sigue = solo
    return out


def renglones_perdidos(texto, bats):
    """Los renglones con un «contra» y dos nombres donde alguno no está en ninguna batalla del lector."""
    sep, dichos, out = _separador(texto), {m for _r, ls, _g in bats for l in ls for m in miembros(l)}, []
    for l in _en_un_renglon(texto):
        if (_CAMP.search(l) and not _VS.search(l)) or len(l) > 260:
            continue
        ps = [p for p in (_VS.split(l) if not sep else l.split(sep)) if clave(p)]
        if len(ps) < 2:
            continue
        # un renglón de «A vs B»: cada pieza, algo del lector tiene que nombrarla
        perd = [clave(p) for p in ps if not es_cupo(p) and not any(_igual(d, clave(p)) or ' %s ' % d in ' %s ' % clave(p) for d in dichos)]
        if perd and sum(len(p) <= 60 for p in map(clave, ps)) >= 2:
            out.append((l, perd))
    return out


def dudas(crudo, leido=None, nombre=''):
    """`[(señal, detalle)]`: por qué conviene un segundo lector. Vacío = el lector de reglas alcanza. No gasta nada.

    `nombre`: el que quedó cargado para ese evento; si es una batalla («Crisz vsMi lidel»), esa batalla se perdió."""
    es, bats = leido or con_reglas(crudo)
    texto, _ids = limpio(crudo)
    R, out = _renglones(texto), []
    perd = renglones_perdidos(texto, bats)
    if not es and (len(perd) < 2 or not E.RONDA.search(texto.upper())):
        return []                                        # no es una llave: charla, un anuncio, un cartel
    if not es:
        out.append(('no_leida', '%d renglones con batallas' % len(perd)))
    elif perd:
        out.append(('renglon', ' · '.join(l[:60] for l, _p in perd[:3])))
    fin = [b for b in bats if b[0] == 'FINAL' and len(b[1]) > 1]
    # el podio nombra a alguien de la llave y la final no tiene ganador
    if not any(b[2] for b in fin):
        gente = {m for _r, ls, _g in bats for l in ls for m in miembros(l) if len(m) >= 3 and not CUPO.match(m)}
        c = next((m for m in sorted(gente, key=len, reverse=True) if _en_podio(m, R, _CAMP, _SUB)), None)
        if c:
            out.append(('campeon', 'el podio dice «%s»' % c))
    if re.search(r'[^\W\d]\W*\s(?i:vs)\.?\s+\W*[^\W\d]|\sv?(?:vs|VS)(?=[A-Z][a-z])|🆚|(?i:^\W*(?:batalla|llave)\s*\d+\W*$)', nombre or ''):
        out.append(('titulo', 'el evento se llama «%s»' % nombre[:50]))
    # el lector no dice quién ganó y un solo lado tiene a alguien en la ronda siguiente
    for i, (nom, ls, g) in enumerate(bats):
        sig = next((x[0] for x in bats[i:] if x[0] not in (nom, 'TERCER LUGAR')), None)
        if not g and sig and nom != 'TERCER LUGAR':
            pasan = [l for l in ls if any(mismo_lado(l, y) for x in bats if x[0] == sig for y in x[1])]
            if len(pasan) == 1:
                out.append(('ganador', '%s: %s' % (nom, ' | '.join(ls)[:70])))
                break
    raros = [l for _r, ls, _g in bats for l in ls if re.search(r'(?i)^\s*:|\bvs|^\W*ganador\b.+\w', l) or es_cupo(l) or len(clave(l)) > 45]
    if raros:
        out.append(('nombre', ' · '.join(raros[:3])))
    return out


# ── la IA ────────────────────────────────────────────────────────────────
def leer_json(txt):
    """El primer objeto JSON de la respuesta, o `None`."""
    i = str(txt or '').find('{')
    try:
        d = json.JSONDecoder().raw_decode(txt[i:])[0] if i >= 0 else None
    except ValueError:
        return None
    return d if isinstance(d, dict) and isinstance(d.get('rondas'), list) else None


def preguntar(texto, con='cf', env=None, espera=120):
    """`(json | None, {'entra', 'sale', 'quedan', 'estado'})`. Un pedido, sin reintentos: el que llama decide."""
    import requests
    if env is None:
        import subir_cartas as SC
        env = SC.env
    m = [{'role': 'system', 'content': SISTEMA}, {'role': 'user', 'content': texto}]
    if con == 'cf':
        import subir_cartas as SC
        r = requests.post('https://api.cloudflare.com/client/v4/accounts/%s/ai/run/%s' % (SC.CUENTA, MODELOS[con]), timeout=espera,
                          headers={'Authorization': 'Bearer ' + env('CLOUDFLARE_API_TOKEN')},
                          json={'messages': m, 'max_tokens': 3000, 'temperature': 0, 'chat_template_kwargs': {'enable_thinking': False}})
    else:
        r = requests.post(GROQ, timeout=espera, headers={'Authorization': 'Bearer ' + env('GROQ_API_KEY')},
                          json={'model': MODELOS[con], 'messages': m, 'max_tokens': 4000, 'temperature': 0, 'reasoning_effort': 'low'})
    info = {'estado': r.status_code, 'quedan': r.headers.get('x-ratelimit-remaining-requests'), 'espera': r.headers.get('retry-after')}
    if not r.ok:
        return None, info
    d = r.json()
    d = d.get('result') or d
    uso = d.get('usage') or {}
    info.update(entra=uso.get('prompt_tokens'), sale=uso.get('completion_tokens'))
    t = d['choices'][0]['message'].get('content') if d.get('choices') else d.get('response')
    return (t if isinstance(t, dict) else leer_json(t)), info


# ── los dos juntos ───────────────────────────────────────────────────────
def _misma(a, b):
    """La misma batalla leída dos veces: cada lado de una tiene el suyo en la otra."""
    return len(a) == len(b) and all(any(mismo_lado(x, y) for y in b) for x in a) and all(any(mismo_lado(x, y) for y in a) for x in b)


def juntar(bats, v):
    """`{'suma': […], 'ganador': […], 'campeon': …, 'choca': […]}`: lo que la IA, comprobada, le agrega al lector.

    `suma`: `(ronda, lados, ganan, en_vez_de)`; `en_vez_de` es la batalla del lector que era la misma, a medias.
    🔑 El lector manda: la IA no le cambia un ganador ni le saca una batalla. Si dicen cosas distintas, va a `choca`."""
    out = {'suma': [], 'ganador': [], 'campeon': '', 'choca': []}
    libres, faltan = set(range(len(bats))), []
    for misma_ronda in (True, False):
        for nom, b in ([(n, b) for n, bs in v['rondas'] for b in bs] if misma_ronda else faltan[:]):
            i = next((i for i in sorted(libres) if (not misma_ronda or bats[i][0][:5] == nom[:5]) and _misma(bats[i][1], b['lados'])), None)
            if i is None:
                if misma_ronda:
                    faltan.append((nom, b))
                continue
            libres.discard(i)
            if not misma_ronda:
                faltan.remove((nom, b))
                out['choca'].append((nom, 'el lector pone %s en %s' % (' vs '.join(b['lados']), bats[i][0])))
                continue
            g = bats[i][2]
            if len(b['ganan']) == 1 and not g:
                out['ganador'].append((nom, b['lados'], b['ganan'][0], b['por']))
            elif g and b['ganan'] and not any(mismo_lado(g, x) for x in b['ganan']):
                out['choca'].append((nom, 'el lector dice %s y la IA %s' % (g, ', '.join(b['ganan']))))
    for nom, b in faltan:
        i = next((i for i in sorted(libres) if bats[i][0][:5] == nom[:5] and len(_k(bats[i][1]) & _k(b['lados'])) >= 2), None)
        libres.discard(i)
        if i is not None and not all(any(_igual(m, x) for x in _k(b['lados'])) for m in _k(bats[i][1])):
            out['choca'].append((nom, 'el lector lee %s y la IA %s' % (' vs '.join(bats[i][1]), ' vs '.join(b['lados']))))
            continue                                     # cambiarla borraría a alguien
        out['suma'].append((nom, b['lados'], b['ganan'], None if i is None else bats[i][1]))
    if v['campeon'] and not any(x[0] == 'FINAL' and x[2] for x in bats):
        out['campeon'] = v['campeon']
    return out


def _self_check():
    mal = []

    def ok(que, cond):
        print('   %s %s' % ('✅' if cond else '🔴', que))
        if not cond:
            mal.append(que)
    T = ('# CUARTOS\n**[Ana 🇦🇷]** <:vs:1> ~~[Beto]~~\n1. Joel contra Diersis\nLuz\nvs\nTeo\n[Kai] vs [Mia]\n# SEMIFINALES\n[Ana] vs [Joel]\n'
         '[Luz] vs [Por definir]\n# FINAL\n[Ana] vs [Luz]\n🥇 CAMPEÓN: Ana\n🥈 Luz\nMVP: <@123456789012345678>')
    t, ids = limpio(T)
    ok('la mención sale sin su ID', '@M1' in t and '123456789012345678' not in t and ids['@M1'] == '123456789012345678')
    ia = {'rondas': [{'r': 'CUARTOS', 'b': [{'l': ['Ana', 'Beto'], 'g': ['Ana']}, {'l': ['Joel', 'Diersis'], 'g': ['Joel']},
                                            {'l': ['Luz', 'Teo'], 'g': ['Luz']}, {'l': ['Kai', 'Mia'], 'g': ['Kai']},
                                            {'l': ['Ana', 'Pepe'], 'g': ['Ana']}, {'l': ['Beto', 'Mia'], 'g': []}]},
                     {'r': 'SEMIFINALES', 'b': [{'l': ['Ana', 'Joel'], 'g': ['Ana']}, {'l': ['Luz', 'Por definir'], 'g': ['Luz']}]},
                     {'r': 'FINAL', 'b': [{'l': ['Ana', 'Luz'], 'g': ['Luz']}]}], 'campeon': 'Ana', 'sub': 'Luz'}
    v = validar(ia, t)
    c = dict(v['rondas'])
    ok('el nombre inventado saca la batalla', ('Ana vs Pepe', 'un nombre no está en el texto') in v['fuera'])
    ok('el ganador sin prueba no vale', next(b for b in c['CUARTOS'] if 'Kai' in b['lados'])['ganan'] == [])
    ok('quién ganó sale de la ronda siguiente', [b['por'] for b in c['CUARTOS']][:3] == ['pasa'] * 3)
    m = dict(validar({'rondas': [{'r': 'CUARTOS', 'b': [{'l': ['Ana', 'Beto'], 'g': ['Ana']}, {'l': ['Kai', 'Mia'], 'g': ['Mia']}]}]}, t)['rondas'])
    ok('sin ronda siguiente vale la marca, y sin marca nada', [b['ganan'] for b in m['CUARTOS']] == [['Ana'], []])
    ok('dos en el mismo corchete son un equipo', unir_equipos(['Ana', 'Beto', 'Luz'], '[Ana - Beto] vs [Luz]') == ['Ana + Beto', 'Luz'])
    ok('«A y B» no es una batalla', _pegados(['Ana', 'Beto'], 'TERCER LUGAR: Ana Y Beto') and not _pegados(['Ana', 'Beto'], 'Ana ❄️ Beto'))
    ok('el último de un cruce y el primero del siguiente no son rivales', _pegados(['Luz', 'Teo'], '┃ Ana\n┃ VS\n┃ Luz\n┃ Teo\n┃ VS\n┃ Kai'))
    ok('nadie se borra: si a la IA le falta uno, se avisa', (lambda j: not j['suma'] and len(j['choca']) == 1)(juntar([('CUARTOS', ['Ana', 'XXX', 'Luz'], None)], {'rondas': [('CUARTOS', [{'lados': ['Ana', 'Luz'], 'ganan': [], 'por': ''}])], 'campeon': ''})))
    ok('el cruce en su renglón vale aunque el vecino repita los nombres', not _pegados(['Mar', 'Gus'], '* Sosa VS Gus\n* Mar VS Lamb\n* Mar VS Gus'))
    w = validar({'rondas': [{'r': 'TERCER LUGAR', 'b': [{'l': ['Ana', 'Beto']}]}]}, 'TRAICIÓN\n[Ana] vs [Beto]')
    ok('no se inventa un tercer lugar', not any(b for _r, b in w['rondas']))
    ok('la flecha de viñeta no es una marca', not marcado('Beto', ['Ana', 'Beto'], '➡️ [Ana] 🆚 [Beto]') and marcado('Beto', ['Ana', 'Beto'], '[Ana] 🆚 [Beto] ➡️ Beto'))
    q = quien_paso([{'lados': ['Mol', 'Rodas']}, {'lados': ['Bau', 'Rodas']}], ['Rodas', 'Bau'])
    ok('el que perdió y volvió ganó una sola', q == [['Rodas'], ['Bau']])
    q = quien_paso([{'lados': ['Ana + Beto', 'Luz + Teo']}], ['Ana + Beto + Luz', 'Kai'])
    ok('en pandillas gana el equipo que pasa entero', q == [['Ana + Beto']])
    q = quien_paso([{'lados': ['Ana', 'Zaf']}, {'lados': ['Zaf', 'Mia']}], ['Ana', 'Zaf', 'Mia'])
    ok('si pasan dos por batalla no se descarta a nadie', q == [['Ana', 'Zaf'], ['Zaf', 'Mia']])
    ok('un equipo partido se vuelve a unir', unir_equipos(['Ana', 'Beto', 'Luz'], '[Ana 🇦🇷 + Beto] vs Luz') == ['Ana + Beto', 'Luz'])
    ok('una batalla con un cupo vacío no es una batalla', len(c['SEMIFINALES']) == 1)
    ok('el campeón de la final sale del podio', c['FINAL'][0]['ganan'] == ['Ana'])
    ok('el campeón que no está en la final se cae', validar(dict(ia, campeon='Beto'), t)['campeon'] == '')
    ok('dos batallas mezcladas de lejos se caen', any(p == 'los nombres no están juntos' for _q, p in validar(
        {'rondas': [{'r': 'CUARTOS', 'b': [{'l': ['Beto', 'Zoe'], 'g': []}]}]}, t + '\n' + '\n'.join('renglon %d' % i for i in range(9)) + '\nZoe')['fuera']))
    ok('un cupo no es una persona', es_cupo('Por definir') and es_cupo('Ganador semifinal 1') and es_cupo('SINEDITAR') and not es_cupo('Ganador Jaber'))
    ok('«Joel contra Diersis» es un renglón perdido si el lector no lo leyó',
       any('Joel' in l for l, _p in renglones_perdidos(t, [('CUARTOS', ['Ana', 'Beto'], 'Ana'), ('CUARTOS', ['Kai', 'Mia'], None)])))
    ok('una charla no despierta a la IA', dudas('Tu nariz contra mis manos') == [] and dudas('SOL vs MAYNUN es la primera batalla') == [])
    ok('una llave limpia no despierta a la IA', dudas('CUARTOS\n[A1] vs [B1]\n[C1] vs [D1]\nFINAL\n[A1] vs [C1]\nCAMPEÓN: A1') == [])
    ok('el nombre del evento es una batalla', [d[0] for d in dudas('CUARTOS\n[A1] vs [B1]\n[C1] vs [D1]\nFINAL\n[A1] vs [C1]\nCAMPEÓN: A1', nombre='Darnbless vVSEfimero')] == ['titulo'])
    j = juntar([('CUARTOS', ['Ana', 'Beto'], 'Beto'), ('FINAL', ['Ana', 'Luz'], None)], v)
    ok('el lector manda: lo que choca se avisa', len(j['choca']) == 1 and j['campeon'] == 'Ana' and j['ganador'])
    ok('lo que falta se suma', any('Joel' in b[1] for b in j['suma']))
    ok('el JSON con texto alrededor se lee', leer_json('claro:\n{"rondas":[]}\nlisto') == {'rondas': []} and leer_json('nada') is None)
    print('\n   %s\n' % ('✅ todo bien' if not mal else '🔴 %d mal' % len(mal)))
    return 1 if mal else 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return _self_check()
    ruta = next((a for a in sys.argv[1:] if a.endswith('.txt')), None)
    if not ruta:
        print(__doc__)
        return 1
    with io.open(ruta, encoding='utf-8') as f:
        crudo = f.read()
    leido = con_reglas(crudo)
    d = dudas(crudo, leido)
    print('\n   el lector: %s · %d batallas' % ('es una llave' if leido[0] else 'no es una llave', len(leido[1])))
    for x in d or [('ninguna', 'el lector alcanza')]:
        print('   duda · %s: %s' % x)
    if '--solo-dudas' in sys.argv:
        return 0
    con = sys.argv[sys.argv.index('--con') + 1] if '--con' in sys.argv else 'cf'
    t, _ids = limpio(crudo)
    ia, info = preguntar(t, con)
    if ia is None:
        print('   la IA no contestó: %s' % info)
        return 1
    v = validar(ia, t)
    for nom, bs in v['rondas']:
        for b in bs:
            print('   %-12s %s => %s %s' % (nom, ' | '.join(b['lados']), ', '.join(b['ganan']) or '—', b['por']))
    print('   campeón: %s · fuera: %s' % (v['campeon'] or '—', v['fuera'] or 'nada'))
    print('   sobre el lector: %s\n' % json.dumps(juntar(leido[1], v), ensure_ascii=False))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
