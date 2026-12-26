# -*- coding: utf-8 -*-
"""📋 LA TABLA OFICIAL: donde la liga publica su tabla, ésa manda (Dlx, 25/12/2026: «está muy mal, muchas quejas de lo mismo»).

    python bot/ligas_oficial.py            el self-check, sin red
    python bot/ligas_oficial.py --control  cada liga contra su tabla publicada, con lo guardado (sin red)

Lo que lee `bot/ligas.py` de los veredictos sirve para las BATALLAS (los duelos, las fechas, los videos). La tabla no sale de
ahí si la liga publica la suya: la de ellos trae sanciones, puntos por DF y a mano que ningún veredicto dice. Medido el
25/12/2026: de 94 filas de 10 ligas, 28 coincidían.

UN SOLO LECTOR, PARA CUALQUIER DISEÑO. `leer_texto()` toma el texto de un mensaje o el que copió la IA de una imagen
(`anuncios.texto_de_imagen()`) y busca filas «[puesto] NOMBRE números». Qué número son los puntos lo dice, en este orden: la
etiqueta al lado («7 PTS»), el encabezado («AKA PTS PTB VIC.»), o los propios números (la columna de enteros que baja). No hay
plantillas por liga: un diseño nuevo se lee si tiene filas.

SE PUBLICA SÓLO SI PASA `controlar()`: los puntos bajan de arriba abajo, cada uno alcanza para sus victorias, nadie está dos
veces, y todos los nombres son de esa liga o de la Lista. Si no, queda como `dudosa` y ✅ Decidir pregunta con el link a la
imagen. Una vez por imagen (`vistas`), con cupo.

QUÉ SE MUESTRA (`armar()`): la oficial más nueva de esa temporada, más las batallas leídas DESPUÉS de su fecha con ganador
claro. Quien compitió y no está en la oficial no se suma: puede ser un invitado, un cubridor o un reemplazo, y eso lo dice la
liga. Queda anotado (`fuera`).

🔒 EL REPO ES PÚBLICO: `datos/ligas_tablas.json` guarda nombres de rapero, puntos y el link al mensaje, que ya son públicos.
Nunca el texto del mensaje ni quién lo escribió.
"""
import collections
import datetime as dt
import difflib
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, os.path.join(BASE, 'sheet'), BASE):
    if _p not in sys.path:
        sys.path.append(_p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

DATOS = os.path.join(BASE, 'datos', 'ligas_tablas.json')
CONTROL = os.path.join(BASE, 'datos', 'ligas_control.json')
#: imágenes nuevas que se le piden a la IA, por corrida y por día (las neuronas gratis se comparten con los afiches y las llaves)
TOPE_CORRIDA, TOPE_DIA = 4, 16
#: de una imagen más vieja que esto no se aprende nada: la liga ya publicó otra, o terminó
DIAS_IMAGEN = 21
#: el tipo de la pregunta en `Pendientes` y sus respuestas
TIPO = 'Tabla de liga'
SI, NO_MAL, NO_ES = 'Está bien leída: publícala', 'Está mal leída', 'No es la tabla de esa liga'
RESPUESTAS = (SI, NO_MAL, NO_ES)
#: un reclamo de liga abierto más de estos días sale arriba en el Dashboard
RECLAMO_DIAS = 2

NUM = re.compile(r'(?<![\w.,])[+\-]?\d{1,4}(?:[.,]\d{1,3})?(?![\w])')
#: las columnas que se reconocen. `PTB`, si no hay otra de puntos («PTB · PTBS» de FMS Caribe), son los puntos
COL = [('pts', r'PUNTOS?|PTOS?|PTS?'), ('ptb', r'PTBS?(?:\s+TOTAL(?:ES)?)?|PBT(?:\s+TOTAL)?'), ('vic', r'VICTORIAS?|VIC|GANADAS?|PG|G'),
       ('der', r'DERROTAS?|PERDIDAS?|PP|D'), ('vd', r'VD'), ('vr', r'VR'), ('dr', r'DR'), ('dd', r'DD'), ('pj', r'PJ|JUGADAS?|BATALLAS?')]
ETIQ = re.compile(r'(?<![A-Z0-9])(?:%s)(?![A-Z0-9])\.?' % '|'.join('(?P<%s>%s)' % c for c in COL), re.I)
ETIQ_S = r'(?<![A-Z0-9])(?:%s)(?![A-Z0-9])\.?' % '|'.join(c for _n_, c in COL)
NOMBRE_COL = re.compile(r'\b(?:NOMBRES?|AKA|PARTICIPANTES?|COMPETIDOR(?:ES)?|M\W?C\W?S?|RAPEROS?)\b', re.I)
ORDINAL = {'PRIMERA': 1, 'SEGUNDA': 2, 'TERCERA': 3, 'CUARTA': 4, 'QUINTA': 5, 'SEXTA': 6, 'SEPTIMA': 7, 'OCTAVA': 8, 'NOVENA': 9,
           'DECIMA': 10}
ROMANO = {'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7, 'VIII': 8, 'IX': 9, 'X': 10}


def _L():
    import ligas
    return ligas


# ── 📋 leer ──────────────────────────────────────────────────────────────
def jornada(texto):
    """La jornada que dice una tabla: «JORNADA 8», «NOVENA JORNADA», «LA J5», «JORNADA VI». `None` si no la dice."""
    p = _L()._plano(texto or '')
    m = re.search(r'\bJORNADA\s*(?:N\W*)?(\d{1,2})\b|\bJ\s?(\d{1,2})\b', p, re.I)
    if m:
        return int(m.group(1) or m.group(2))
    m = re.search(r'\b(%s)\s+JORNADA\b' % '|'.join(ORDINAL), p, re.I)
    if m:
        return ORDINAL[m.group(1).upper()]
    m = re.search(r'\bJORNADA\s+([IVX]{1,4})\b', p)
    return ROMANO.get(m.group(1)) if m else None


def _n(x):
    x = x.replace('+', '').replace(',', '.')
    # «2,600» es dos mil seiscientos; «78,75», no
    if re.fullmatch(r'-?\d{1,3}\.\d{3}', x):
        x = x.replace('.', '')
    return float(x)


def _fila(l):
    """`(nombre, [(número, etiqueta o '')])` de un renglón de la tabla, o `None`."""
    L = _L()
    t = L.BANDERA.sub(' ', L.EMOJI.sub(' ', L.MENCION.sub(' ', L._letras(l)))).replace('*', ' ').replace('_', ' ').replace('$', ' ')
    t = re.sub(r'(?<=\d)(?=(?:PTS|PTOS|PUNTOS|PTB)\b)', ' ', t, flags=re.I)      # «22PTS»
    t = re.sub(r'\s+', ' ', t).strip()
    # el puesto, adelante: «1», «1.», «1.º», «#1», «1 -»
    t = re.sub(r'^\W*\d{1,2}\s*(?:[.)º°ª]+\s*)*[-–|:]?\s+(?=\S*[^\W\d_])', '', t)
    # el nombre termina donde empieza la tira de números (con sus etiquetas) que llega hasta el final
    m = re.search(r'(?:(?:[\s|•:=\-–·,/()]+|^)(?:%s|%s))+[\s|•:=\-–+·.()]*$' % (NUM.pattern, ETIQ_S), t, re.I)
    if not m:
        return None
    nom, cola = L.limpio(t[:m.start()]), t[m.start():]
    if not nom or not re.search(r'[^\W\d_]', nom) or len(nom) > 30 or len(nom.split()) > 5 or re.fullmatch(ETIQ, nom.strip()):
        return None
    toks = sorted([(x.start(), 'n', _n(x.group(0))) for x in NUM.finditer(cola)] +
                  [(x.start(), 'e', x.lastgroup) for x in ETIQ.finditer(cola)])
    if not any(k == 'n' for _i, k, _v in toks):
        return None
    out, i = [], 0
    antes = toks[0][1] == 'e'                              # «PTOS 17» o «17 PTS»
    while i < len(toks):
        _p, k, v = toks[i]
        sig = toks[i + 1] if i + 1 < len(toks) else None
        if antes and k == 'e' and sig and sig[1] == 'n':
            out.append((sig[2], v))
            i += 2
        elif not antes and k == 'n' and sig and sig[1] == 'e':
            out.append((v, sig[2]))
            i += 2
        else:
            if k == 'n':
                out.append((v, ''))
            i += 1
    return nom, out


def _encabezado(ls):
    """Las columnas de números, en orden, si algún renglón las nombra: `['pts', 'ptb', 'vic']`."""
    L = _L()
    for l in ls:
        p = L._plano(l)
        if re.search(r'\d', p):
            continue
        cols = [x.lastgroup for x in ETIQ.finditer(NOMBRE_COL.sub(' ', p))]
        if len(cols) >= 2 or (cols and NOMBRE_COL.search(p)):
            return cols
    return []


def leer_texto(texto, minimo=4):
    """📋 La tabla que hay en un texto: `{filas: [[nombre, puntos, victorias|None]], j, final, cero}`, o `None` si no hay.

    `texto`: un mensaje, o lo que copió la IA de una imagen. Los resultados de una fecha, un MVP y un cartel no son una tabla."""
    ls = [l for l in str(texto or '').splitlines() if l.strip()]
    fs = [f for f in (_fila(l) for l in ls) if f]
    if len(fs) < minimo:
        return None
    # la misma cantidad de números en cada fila: la más común; las demás (un «MVP 109.5», una fila cortada) no entran
    ancho = collections.Counter(len(x) for _n_, x in fs).most_common(1)[0][0]
    fs = [f for f in fs if len(f[1]) == ancho]
    if len(fs) < minimo:
        return None
    et = collections.Counter(tuple(e for _v, e in x) for _n_, x in fs).most_common(1)[0][0]
    cols = list(et) if any(et) else _encabezado(ls)
    if len(cols) != ancho:
        cols = [''] * ancho
    col = lambda i: [x[i][0] for _n_, x in fs]            # noqa: E731
    entera = lambda i: all(v == int(v) and 0 <= v < 100 for v in col(i))  # noqa: E731
    baja = lambda i: all(a >= b for a, b in zip(col(i), col(i)[1:]))      # noqa: E731
    ip = next((cols.index(c) for c in ('pts', 'ptb') if c in cols and entera(cols.index(c))), None)
    if ip is None:
        # sin encabezado: la columna de enteros que baja; con dos (puntos y victorias), la de números más grandes
        cand = [i for i in range(ancho) if entera(i) and baja(i) and (not cols[i] or cols[i] in ('pts', 'ptb'))]
        if not cand:
            return None
        ip = max(cand, key=lambda i: (sum(col(i)), -i))
    iv = cols.index('vic') if 'vic' in cols else None
    vic = [int(v) for v in col(iv)] if iv is not None and entera(iv) else [None] * len(fs)
    if iv is None and 'vd' in cols and 'vr' in cols:
        vic = [int(a + b) for a, b in zip(col(cols.index('vd')), col(cols.index('vr')))]
    filas = [[f[0], int(p), v] for f, p, v in zip(fs, col(ip), vic)]
    p = _L()._plano(texto)
    return {'filas': filas, 'j': jornada(texto), 'final': bool(re.search(r'\bTABLA\s+FINAL\b|\bFINALIZO\b', p, re.I)),
            'cero': not any(f[1] for f in filas)}


# ── 🛂 los controles ─────────────────────────────────────────────────────
def _parecido(k, ks, corte=.6):
    """La clave más parecida de `ks`, si hay una sola clara."""
    xs = sorted(((difflib.SequenceMatcher(None, k, x).ratio(), x) for x in ks), reverse=True)
    if xs and xs[0][0] >= corte and (len(xs) < 2 or xs[0][0] - xs[1][0] >= .08):
        return xs[0][1]
    return None


def variantes(sobran, estan):
    """🪞 `{nombre que sobra: el de la tabla}`: el mismo rapero escrito de otra forma en la MISMA liga. Sólo con 5 letras o más,
    casi igual (.84) y a uno solo: «LIZZENIN» y «LIZENNIN». «MTZ» y «MTX» no se unen: con tres letras no prueba nada."""
    L = _L()
    ks = {L.clave(n): n for n in estan}
    out = {}
    for n in sobran:
        k = L.clave(n)
        if k in ks or len(k) < 5:
            continue
        x = _parecido(k, [y for y in ks if len(y) >= 5], .84)
        if x:
            out[n] = ks[x]
    return out


def quienes(filas, nombres, conocido=None, puntos=None):
    """🪪 A quién nombra cada fila, entre los de ESA liga: `[nombre o None]`. Dentro de una liga la tabla dice quiénes son.

    Primero el nombre igual; después el que está en la Lista (`conocido`); después el más parecido de los que nadie usó
    («JAINOR» de la imagen es JAHNOH); y si queda uno solo de cada lado con los mismos puntos, es ése (`puntos`)."""
    L = _L()
    libres = collections.OrderedDict((L.clave(n), n) for n in nombres if L.clave(n))
    out = [None] * len(filas)
    ks = [L.clave(f[0]) for f in filas]
    for i, k in enumerate(ks):
        if k in libres:
            out[i] = libres.pop(k)
    for i, k in enumerate(ks):
        if out[i] is None and conocido:
            c = conocido(filas[i][0])
            if c and L.clave(c) in libres:
                out[i] = libres.pop(L.clave(c))
    # el principio de su nombre, 4 letras o más: «GUTI» y «GUTIERREZ», «AGUS» y «AGUSTÍN51K»
    for i, k in enumerate(ks):
        if out[i] is None and len(k) >= 4:
            xs = [x for x in libres if len(x) >= 4 and (x.startswith(k) or k.startswith(x))]
            if len(xs) == 1:
                out[i] = libres.pop(xs[0])
    # los otros nombres de uno que ya está («AFIN PAPA» y «ALFINPAPA», Ceuta): no son de nadie más de la tabla (`variantes()`)
    for x in variantes(list(libres.values()), [n for n in out if n]):
        libres.pop(L.clave(x), None)
    # quien está en la Lista con ese mismo nombre no es una letra mal leída: hace falta parecerse más. Shadow no es AFIN PAPA
    sabido = [bool(conocido and conocido(f[0])) for f in filas]
    for i, k in enumerate(ks):
        if out[i] is None:
            x = _parecido(k, list(libres), .8 if sabido[i] else .6)
            if x:
                out[i] = libres.pop(x)
    if puntos:
        for i, k in enumerate(ks):
            if out[i] is None and filas[i][1] and not sabido[i]:
                xs = [x for x in libres if puntos.get(x) == filas[i][1]]
                if len(xs) == 1 and sum(1 for j, f in enumerate(filas) if out[j] is None and f[1] == filas[i][1]) == 1:
                    out[i] = libres.pop(xs[0])
    for i, k in enumerate(ks):
        if out[i] is None and conocido:
            out[i] = conocido(filas[i][0]) or None
    return out


def controlar(t, nombres=(), conocido=None, puntos=None, antes=None):
    """🛂 `(motivos, quién es cada fila)`: por qué NO se publica sola lo que leyó la IA. Sin motivos, se publica.

    ⚠️ Los puntos entre 1× y 3× las victorias no alcanza como regla: AGUS tiene 4 con 1 (Carimex, J8) y KOCHI 7 con 2 (Andes),
    porque perder en réplica también suma. Lo que tiene que cumplirse es 2 por victoria como poco, y como mucho 3 por victoria
    y 1 por cada una de las que perdió (las demás filas son los rivales que tiene)."""
    f = t['filas']
    q = quienes(f, nombres, conocido, puntos)
    m = []
    if any(a[1] < b[1] for a, b in zip(f, f[1:])):
        m.append('los puntos no bajan de arriba abajo')
    if len(f) < 4:
        m.append('tiene %d filas' % len(f))
    v = [x for x in f if x[2] is not None and not 2 * x[2] <= x[1] <= 3 * x[2] + max(0, max(t.get('j') or 0, len(f) - 1) - x[2])]
    if v and not t.get('cero'):
        m.append('los puntos de %s no salen de sus victorias' % ', '.join(x[0] for x in v[:3]))
    ks = [_L().clave(x[0]) for x in f]
    if len(set(ks)) < len(ks) or len({_L().clave(x) for x in q if x}) < len([x for x in q if x]):
        m.append('hay un nombre dos veces')
    sin = [f[i][0] for i, x in enumerate(q) if not x]
    if sin:
        m.append('no se sabe quién es %s' % ', '.join(sin[:4]))
    if antes and not t.get('cero'):
        # los puntos de una temporada no bajan: si a uno le bajan, o se leyó mal o hubo una sanción, y lo mira una persona
        vie = {_L().clave(x[0]): x[1] for x in antes}
        baja = [a[0] for a, b in zip(f, q) if vie.get(_L().clave(b or a[0]), 0) > a[1]]
        if baja:
            m.append('%s tenía más puntos en la anterior' % ', '.join(baja[:3]))
    return m, q


# ── 💾 lo guardado ───────────────────────────────────────────────────────
def leer(ruta=None):
    try:
        with io.open(ruta or DATOS, encoding='utf-8') as f:
            d = json.load(f)
    except (OSError, ValueError):
        d = {}
    d = d if isinstance(d, dict) else {}
    d.setdefault('tablas', [])
    d.setdefault('vistas', {})
    d.setdefault('uso', {})
    return d


def guardar(d, ruta=None):
    """Una tabla por renglón: se lee y se corrige a mano."""
    d['tablas'].sort(key=lambda t: (t['liga'], t['t'], t.get('grupo') or ''))
    x = ['{', ' "_leeme": %s,' % json.dumps(d.get('_leeme') or '', ensure_ascii=False), ' "tablas": [']
    x.append(',\n'.join('  ' + json.dumps(t, ensure_ascii=False) for t in d['tablas']))
    x += [' ],', ' "uso": %s,' % json.dumps(d['uso'], ensure_ascii=False),
          ' "vistas": %s' % json.dumps(d['vistas'], ensure_ascii=False, indent=1, sort_keys=True).replace('\n', '\n '), '}']
    with io.open(ruta or DATOS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(x) + '\n')


def elegir(tablas, lid, desde='', hasta=''):
    """La oficial más nueva de esa liga entre `desde` y `hasta` (los de su temporada): la lista de sus grupos (casi siempre
    uno), o `[]`. Ni las de otra liga publicadas en su canal (`otra`), ni las dudosas, ni las que están en cero."""
    ts = [t for t in tablas or [] if t.get('liga') == lid and not t.get('otra') and not t.get('dudosa') and not t.get('cero')
          and (not desde or t['t'] >= desde) and (not hasta or t['t'] <= hasta)]
    ult = {}
    for t in sorted(ts, key=lambda t: t['t']):
        ult[t.get('grupo') or ''] = t
    if not ult:
        return []
    # con grupos (UFL: Andes, Tricolor y Carimex) la última de cada uno; una sin grupo más nueva los reemplaza a todos
    gr = [t for g, t in ult.items() if g]
    una = ult.get('')
    if una and (not gr or una['t'] >= max(t['t'] for t in gr)):
        return [una]
    return sorted(gr, key=lambda t: t['grupo'])


def contestada(msg, r, ruta=None):
    """✅ Lo que Dlx contestó de una tabla dudosa (`decidir.py`): bien leída, se publica como está escrita; mal leída, se va y
    no se vuelve a pedir; de otra liga, queda anotada y no se muestra. `False` si ya no está."""
    mem = leer(ruta)
    xs = [t for t in mem['tablas'] if t.get('msg') == str(msg) and t.get('dudosa')]
    if not xs:
        return False
    for t in xs:
        if r == NO_MAL:
            mem['tablas'].remove(t)
            continue
        t.pop('dudosa')
        t['quien'] = 'ia, revisada'
        if r == NO_ES:
            t['otra'] = 1
    guardar(mem, ruta)
    return True


def ya_se_sabe(detalle, mem=None):
    """Por qué una «Tabla de liga» ya no hace falta preguntarla, o `''`."""
    m = re.match(r'^TABLA DE LIGA: (\S+) · .+ · mensaje (\d+)$', str(detalle or ''))
    if not m:
        return ''
    mem = mem if mem is not None else leer()
    t = next((t for t in mem['tablas'] if t.get('msg') == m.group(2) and t.get('dudosa')), None)
    if not t:
        return 'esa tabla ya no está en duda'
    if any(x['liga'] == m.group(1) and x['t'] > t['t'] and not x.get('dudosa') and not x.get('otra') for x in mem['tablas']):
        return 'la liga publicó otra después, y ésa se leyó bien'
    return ''


# ── 🧮 la tabla que se muestra ───────────────────────────────────────────
def armar(oficiales, bats, dfs, tabla, r=None, conocido=None):
    """🧮 `(filas como las de `ligas.tabla()`, {t, j, mas, fuera…})`: la oficial, más lo que vino DESPUÉS con ganador claro.

    `bats` y `dfs`, de esa temporada; `tabla`, `ligas.tabla`. Las jugadas y ganadas salen de las batallas leídas (con las
    victorias de la oficial si las trae): los puntos, sólo de la oficial y de lo de después."""
    L = _L()
    r = r or (lambda x: x)
    out, meta = [], {'t': max(t['t'] for t in oficiales), 'mas': 0, 'fuera': []}
    js = {t.get('j') for t in oficiales if t.get('j')}
    if len(js) == 1:
        meta['j'] = js.pop()
    if any(t.get('final') for t in oficiales):
        meta['final'] = 1
    vistos, fuera = set(), collections.Counter()
    ids = set()
    # 🪞 dentro de una liga la tabla dice quiénes son: el que sobra y es casi igual a uno de ella es ese mismo
    q0 = [n or f[0] for t in oficiales for f, n in zip(t['filas'], quienes(t['filas'], [f[0] for f in tabla(bats, r, dfs)], conocido))]
    va = {L.clave(a): b for a, b in variantes([f[0] for f in tabla(bats, r, dfs)], q0).items()}
    if va:
        r1, meta['unidos'] = r, sorted(set(va.values()))
        r = lambda x: va.get(L.clave(r1(x)), r1(x))      # noqa: E731
    todos = {L.clave(f[0]): f for f in tabla(bats, r, dfs)}
    for t in oficiales:
        # lo que se leyó hasta ese día: con eso se reconoce a cada uno y se cuentan sus jugadas
        antes = {L.clave(f[0]): f for f in tabla([b for b in bats if str(b[1]) <= t['t']], r, [e for e in dfs or [] if str(e[1]) <= t['t']])}
        noms = [f[0] for f in antes.values()] + [f[0] for k, f in todos.items() if k not in antes]
        q = quienes(t['filas'], [n for n in noms if L.clave(n) not in vistos], conocido, {k: f[3] for k, f in antes.items()})
        desp = [b for b in bats if str(b[1]) > t['t'] and b[5]]
        dd = [e for e in dfs or [] if str(e[1]) > t['t']]
        mas = {L.clave(f[0]): f for f in tabla(desp, r, dd)}
        for (nom, pts, vic), n in zip(t['filas'], q):
            n = n or nom
            k = L.clave(n)
            vistos.add(k)
            a, b = antes.get(k) or [n, 0, 0, 0], mas.get(k) or [n, 0, 0, 0]
            gan = a[2] if vic is None else vic
            f = [n, max(a[1], gan) + b[1], gan + b[2], pts + b[3]]
            out.append(f)
            if t.get('grupo'):
                meta.setdefault('gr', {})[n] = t['grupo']
        ids |= {b[0] for b in desp if any(L.clave(r(b[i])) in vistos for i in (3, 4))}
    for k, f in todos.items():
        if k not in vistos:
            fuera[f[0]] = f[1]
    meta['mas'] = len(ids)
    meta['fuera'] = [n for n, _c in fuera.most_common()]
    out.sort(key=lambda x: (-x[3], -x[2], x[1], x[0].lower()))
    # empatados, en el orden de la liga: ella desempata por el PTB
    orden = {L.clave(f[0]): i for i, f in enumerate(out)}
    pos = {}
    for t in oficiales:
        for i, (f, n) in enumerate(zip(t['filas'], quienes(t['filas'], [x[0] for x in out], conocido))):
            pos[L.clave(n or f[0])] = i
    if not meta['mas'] and len(oficiales) == 1:
        out.sort(key=lambda x: (-x[3], pos.get(L.clave(x[0]), 99), orden[L.clave(x[0])]))
    return out, meta


def de_temporada(lid, x, ts, t, tabla, r=None):
    """📋 La tabla que se MUESTRA de una temporada, y de dónde sale: `(filas, meta)`, o `(la de los veredictos, None)` si la
    liga no publicó la suya. `x`: la liga de `datos/ligas.json` (`of`: sus tablas); `ts`: sus temporadas; `t`: ésta."""
    of = elegir((x or {}).get('of'), lid, *_ventana(ts, t)) if t in ts else []
    if not of:
        return tabla(t['bats'], r, t['df']), None
    return armar(of, t['bats'], t['df'], tabla, r, r_conocido(r or (lambda n: n)))


def nombre_de(lid, x, ts, t):
    """El nombre con que la liga publica ESA temporada, si es otro («FMS Caribe» en el canal «Champions League» de LKR)."""
    a, b = _ventana(ts, t)
    # la tabla en cero se publica ANTES de la primera batalla: vale desde el cierre de la anterior
    i = ts.index(t)
    a = (ts[i - 1]['hasta'] or a) if i else a
    xs = [y for y in (x or {}).get('of') or [] if y.get('liga') == lid and not y.get('otra') and y.get('nombre')
          and (not a or y['t'] >= a) and (not b or y['t'] <= b)]
    return max(xs, key=lambda y: y['t'])['nombre'] if xs else ''


def de_quien(t, nombres, conocido=None):
    """¿La tabla es de estos raperos? Cuántas de sus filas son de `nombres` (0 a 1). «FMS KRONOS» se publicó en el canal de
    LKR «FMS España» con otra gente: el canal es el mismo y la liga es otra."""
    q = quienes(t['filas'], nombres, conocido)
    ks = {_L().clave(n) for n in nombres}
    return sum(1 for x in q if x and _L().clave(x) in ks) / float(len(q) or 1)


# ── 🔎 lo nuevo del canal ────────────────────────────────────────────────
def _dia_et(ahora):
    return (ahora - dt.timedelta(hours=5)).strftime('%Y-%m-%d')


def _grupo(texto, liga):
    """El grupo del título de una tabla: «UFL ANDES J3» en «UFL Premier» es «Andes». `''` si no dice nada más que la liga."""
    L = _L()
    p = L.limpio(L._plano(next((l for l in texto.splitlines() if l.strip()), '')))
    fuera = {L.clave(x) for x in liga.split()} | {'tabla', 'tablas', 'de', 'la', 'posiciones', 'jornada', 'liga', 'general', 'clasificacion', 'final'}
    ws = [w for w in re.findall(r'[A-Za-z]{3,}', p) if L.clave(w) not in fuera]
    return ws[0].capitalize() if 1 <= len(ws) <= 2 else ''


def buscar(lid, msgs, bats, mem, cuenta, ahora=None, leer_imagen=None, conocido=None, tabla=None, puntos=None):
    """🔎 Las tablas nuevas de su canal (de la más nueva a la más vieja), a `mem`. Devuelve las que entraron.

    `msgs`: los de `ligas._mensajes()`. Cada mensaje se mira una vez (`vistas`), salvo que falle la red. Se para en la primera
    tabla buena: las de antes ya no dicen nada. `leer_imagen(mensaje, i)` → texto, `''` sin texto o `None` si falló."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    L = _L()
    dia = _dia_et(ahora)
    corte = (ahora - dt.timedelta(days=DIAS_IMAGEN)).strftime('%Y-%m-%dT%H:%M:%SZ')
    de_liga = [t for t in mem['tablas'] if t['liga'] == lid]
    ultima = max((t['t'] for t in de_liga if not t.get('dudosa')), default='')
    nombres = list(collections.OrderedDict((L.clave(x), x) for b in bats for x in (b[3], b[4])).values())
    compiten = list(nombres)
    # y los de sus tablas de antes: quien todavía no compitió ya tiene su nombre ahí
    nombres = nombres + [f[0] for t in de_liga for f in t['filas'] if L.clave(f[0]) not in {L.clave(x) for x in nombres}]
    # ♻️ las que se leyeron cuando ese canal se creía de otra liga («FMS KRONOS» en el canal que fue de FMS España): si son de
    # ésta, pasan a ésta. Cada imagen se le pide a la IA una sola vez
    ids = {str(m['id']) for m in msgs or []}
    # (y las de una que ya no se lee: UFL Premier, que eran cuatro; sus mensajes llegan elegidos por el título)
    por_titulo = L.LIGAS.get(lid, {}).get('gente') is not None
    for t in mem['tablas']:
        # …y las publicadas después de que a la de antes le vaciaron los canales (`desde_nueva`): son de la nueva
        vieja = L.LIGAS.get(t['liga'])
        tarde = bool(vieja and vieja.get('desde_nueva') and str(t['t']) >= vieja['desde_nueva'])
        if t['liga'] != lid and (t.get('otra') or not vieja or tarde) and str(t.get('msg')) in ids and (
                por_titulo or tarde or len(nombres) >= 4 and de_quien(t, nombres) >= .4):
            t['liga'] = lid
            t.pop('otra', None)
            t.pop('grupo', None)
    nuevas, mias = [], []
    for m in sorted(msgs or [], key=lambda m: int(m['id']), reverse=True):
        if m['t'] <= ultima or m['t'] < corte:
            break
        partes = [('', m.get('content') or '')] + [(str(i), None) for i in range(len(m.get('adj') or []))]
        hallada = None
        for i, texto in partes:
            k = '%s%s' % (m['id'], '_' + i if i else '')
            if k in mem['vistas']:
                continue
            if i:
                if leer_imagen is None or cuenta[0] >= TOPE_CORRIDA or mem['uso'].get('dia') == dia and mem['uso'].get('n', 0) >= TOPE_DIA:
                    continue
                cuenta[0] += 1
                mem['uso'] = {'dia': dia, 'n': (mem['uso'].get('n', 0) if mem['uso'].get('dia') == dia else 0) + 1}
                texto = leer_imagen(m, int(i))
                if texto is None:
                    continue                                # no contestó: se prueba en la próxima corrida
            t = leer_texto(texto)
            if not t:
                if i:
                    mem['vistas'][k] = 'no'
                continue
            ant = elegir(mem['tablas'], lid)
            mot, q = controlar(t, nombres, conocido, puntos, ant[0]['filas'] if len(ant) == 1 else None)
            t = dict(t, liga=lid, t=m['t'], msg=m['id'], quien='ia' if i else 'texto')
            if i:
                t['img'] = int(i)
            # lo que copió la IA puede traer una letra mal: el nombre es el de la persona. Lo escrito queda como está
            if i and not mot:
                t['filas'] = [[n or f[0], f[1], f[2]] for f, n in zip(t['filas'], q)]
            if not i:
                g = _grupo(texto, bats and L.LIGAS.get(lid, {}).get('n') or '')
                if g:
                    t['grupo'] = g
            for c in ('cero', 'final', 'j'):
                if not t.get(c):
                    t.pop(c, None)
            if nombres and len(nombres) >= 4 and not t.get('cero') and de_quien(t, nombres) < .4:
                t['otra'] = 1
            elif mot:
                t['dudosa'] = mot
            mem['vistas'][k] = 'dudosa' if t.get('dudosa') else 'tabla'
            if i and not t.get('otra') and not mot and not nombres:
                t['dudosa'] = ['no hay batallas con quién compararla']
            mem['tablas'].append(t)
            nuevas.append(t)
            hallada = t
            break
        if hallada and not hallada.get('dudosa') and not hallada.get('otra'):
            if hallada.get('cero') or not nombres:
                break
            # 👥 ¿faltan los de otro grupo? («UFL ANDES», «UFL TRICOLOR» y «UFL CARIMEX», una tabla cada una). Se sigue hacia atrás
            # hasta que las halladas junten a casi todos los que compitieron, o hasta la versión anterior de una de ellas
            mias.append(hallada)
            if de_quien({'filas': [[n, 0, None] for n in compiten]}, [f[0] for t2 in mias for f in t2['filas']]) >= .7:
                break
            rep = [t2 for t2 in mias[:-1] if len({L.clave(f[0]) for f in t2['filas']} & {L.clave(f[0]) for f in hallada['filas']}) > 1]
            if rep:
                mias.remove(hallada)
                mem['tablas'].remove(hallada)
                nuevas.remove(hallada)
                break
    if len(mias) > 1:
        for t2 in mias:
            t2['grupo'] = t2.get('grupo') or 'grupo %d' % (mias.index(t2) + 1)
    for t2 in nuevas:
        if t2.get('grupo') and len(mias) < 2:
            t2.pop('grupo')
    return nuevas


# ── ✂️ la temporada que cambia, la liga cancelada y los avisos ──────────
SEP_TEMP = re.compile(r'^\W*(?:(?:LA\s+)?(?:(\d{1,2})\s*(?:ERA|RA|DA|TA|MA|NA|VA|º|ª|°)?|(%s))\s+TEMPORADA|NUEVA\s+TEMPORADA|CICLO\s+(?:[2-9]|1\d)|'
                      r'(?:INICIO|COMIENZO|ARRANCA)\s+(?:DE\s+)?(?:LA\s+)?(?:NUEVA\s+)?TEMPORADA(?:\s+\d{1,2})?)\W*$' % '|'.join(ORDINAL), re.I)
RESETEO = re.compile(r'\b(?:LIGA|TABLA|TEMPORADA)\s+(?:FUE\s+|QUEDA\s+|HA\s+SIDO\s+)?(?:RESETEAD|REINICIAD)A\b|'
                     r'\bSE\s+(?:RESETEO|REINICIO)\s+(?:LA\s+)?(?:LIGA|TABLA|TEMPORADA)\b|\bLEAGUE:?\s+RESET\b', re.I)
CANCELADA = re.compile(r'\b(?:LIGA|TEMPORADA)\s+(?:QUEDA\s+|FUE\s+|HA\s+SIDO\s+)?CANCELADA\b|\bSE\s+(?:CANCELA|CANCELO)\s+LA\s+(?:LIGA|TEMPORADA)\b', re.I)
#: lo que piensa hacer no es lo que hizo: «lo voy a resetear», «si no juegan se cancela la liga»
INTENCION = re.compile(r'\b(?:VOY\s+A|VAMOS\s+A|VA\s+A|PIENSO|QUIZAS?|TAL\s+VEZ|SI\s+(?:NO|SIGUEN?)|PODRIA|PUEDE\s+QUE|SERA|SERIA)\b|\?', re.I)
#: 🔁 quién entra por quién, quién se fue y quién cubrió: se anota para que lo mire una persona, nunca se adivina
AVISO = re.compile(r'\bREE?MPLAZ\w+|\bSUPLENTE\s+DE\b|\bABANDON\w+\s+(?:DE\s+)?LA\s+LIGA\b|\b(?:LO|LA|LE)\s+CUBRE\b|\bCUBRE\s+A\b|'
                   r'\bENTRA\s+(?:EN\s+LUGAR\s+DE|POR)\b|\bEN\s+LUGAR\s+DE\b|\bEXPULSAD[OA]\b|\bSE\s+BAJA\s+DE\s+LA\s+LIGA\b', re.I)


def cortes_de(msgs, tablas=(), bats=()):
    """✂️ `[{t, que, msg}]`: dónde una temporada dejó de ser la misma sin que nadie anuncie un campeón. `que`: `temporada` (un
    separador, o un reseteo ya hecho), `cero` (publicaron la tabla en cero cuando ya se había competido) o `cancelada`.

    Ceuta lo separa con «2DA TEMPORADA» en cada canal; UFL, con «CICLO 2» solo en un mensaje (cada ciclo tiene su ascenso y su
    descenso, y en el segundo ya se cruzan los de grupos distintos); LKR publicó «LA LIGA», jornada 1, toda en cero, en el canal donde había
    otra. Un mensaje que cuenta lo que PIENSAN hacer no corta nada."""
    L = _L()
    out = []
    for m in msgs or []:
        p = L._plano(m.get('content') or '')
        ls = [x for x in p.splitlines() if re.search(r'[^\W_]', x)]
        if not ls:
            continue
        if len(ls) <= 2 and any(SEP_TEMP.match(re.sub(r'<[^>]*>|[-=_#*]+', ' ', x)) for x in ls):
            out.append({'t': m['t'], 'que': 'temporada', 'msg': str(m['id'])})
            continue
        for x in ls:
            if INTENCION.search(x):
                continue
            q = 'cancelada' if CANCELADA.search(x) else 'temporada' if RESETEO.search(x) and len(ls) <= 6 else ''
            if q:
                out.append({'t': m['t'], 'que': q, 'msg': str(m['id'])})
                break
    for t in tablas or []:
        if t.get('cero') and any(b[5] and str(b[1]) < t['t'] for b in bats or []):
            out.append({'t': t['t'], 'que': 'cero', 'msg': str(t.get('msg') or '')})
    # el mismo corte en varios canales (el separador de veredictos y el de la tabla), una vez: el primero
    lim = []
    for c in sorted(out, key=lambda c: c['t']):
        a, b = (L._instante(c['t']), L._instante(lim[-1]['t'])) if lim else (None, None)
        if lim and a and b and (a - b).days < 2 and (c['que'] == 'cancelada') == (lim[-1]['que'] == 'cancelada'):
            continue
        lim.append(c)
    return lim


def avisos_de(msgs, desde=''):
    """🔁 Los mensajes que hablan de un reemplazo, una baja o un cubridor: `[{t, msg}]`. Sin el texto: el repo es público."""
    return [{'t': m['t'], 'msg': str(m['id'])} for m in msgs or [] if m['t'] >= desde and AVISO.search(_L()._plano(m.get('content') or ''))]


# ── 🔔 el control ────────────────────────────────────────────────────────
def control(d, mem, decis=None, reportes=None, ahora=None, resolver=None):
    """🔔 Cada liga contra su tabla publicada, y lo que hay que mirar: `{t, ligas: [...], sin: [...], reclamos: [...]}`.

    `ligas`: las que se comprobaron, con sus filas distintas `[nombre, la suya, la nuestra]` (lo que leímos HASTA ese día) y,
    si pasó, quién compitió sin estar en la tabla, los avisos de reemplazo y la tabla que no se pudo leer. `sin`: las que no se
    pudieron comprobar y por qué. No cambia nada: la que se muestra ya es la oficial, y esto dice qué batalla falta leer."""
    L = _L()
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    r0 = L._resolvedor_de(resolver)
    ps = L.por_servidor() if resolver is None else {}
    out, sin = [], []
    for lid, x in sorted((d.get('ligas') or {}).items()):
        conf = L.LIGAS.get(lid) or {}
        r = L._de_servidor(x.get('sv'), r0, ps)
        ts = [t for t in L.temporadas(x.get('batallas') or [], L.cierres_de(lid, x, decis), x.get('df')) if any(b[5] for b in t['bats'])]
        act = ts[-1] if ts else None
        base = {'id': lid, 'n': x.get('n'), 'sv': x.get('sv')}
        falt = (d.get('faltan') or {}).get(lid) or []
        dud = [t for t in mem['tablas'] if t['liga'] == lid and t.get('dudosa')]
        of = elegir(mem['tablas'], lid, *_ventana(ts, act)) if act else []
        if dud and (not of or max(t['t'] for t in dud) > max(t['t'] for t in of)):
            u = max(dud, key=lambda t: t['t'])
            base['dudosa'] = {'t': u['t'], 'msg': u['msg'], 'por': u['dudosa'] if isinstance(u['dudosa'], list) else []}
        if not of:
            otra = [t for t in mem['tablas'] if t['liga'] == lid and t.get('otra')]
            por = 'todavía no hay batallas con resultado' if not act else \
                'sus canales ya no están' if x.get('cerrada') or 'tabla' in falt else \
                'no tiene canal de tabla' if not conf.get('tabla') else \
                'en su canal publican la tabla de otra liga (%s)' % (otra[-1].get('nombre') or 'con otra gente') if otra else \
                'leí una tabla y no pasó los controles' if base.get('dudosa') else 'no ha publicado una tabla con puntos en esta temporada'
            sin.append(dict(base, por=por))
            continue
        dif, n = [], 0
        for t in of:
            nos = L.tabla([b for b in act['bats'] if str(b[1]) <= t['t']], r, [e for e in act['df'] or [] if str(e[1]) <= t['t']])
            k = {L.clave(f[0]): f for f in nos}
            q = quienes(t['filas'], [f[0] for f in nos], r_conocido(r), {a: f[3] for a, f in k.items()})
            n += len(t['filas'])
            for f, quien in zip(t['filas'], q):
                m = k.get(L.clave(quien or f[0]))
                if not m and f[1] or m and m[3] != f[1]:
                    dif.append([quien or f[0], f[1], m[3] if m else None])
        _f, meta = armar(of, act['bats'], act['df'], L.tabla, r, r_conocido(r))
        y = dict(base, t=meta['t'], filas=n, dif=dif, msg=of[-1]['msg'], canal=conf.get('tabla') or '')
        if meta.get('j'):
            y['j'] = meta['j']
        despues = {L.clave(r(b[i])): r(b[i]) for b in act['bats'] if b[5] and str(b[1]) > meta['t'] for i in (3, 4)
                   if ('a' if i == 3 else 'b') not in b[7]}
        en = {L.clave(f[0]) for f in _f}
        fu = [v for k2, v in despues.items() if k2 not in en]
        if fu:
            y['fuera'] = fu
        av = [a for a in x.get('avisos') or [] if a['t'] >= act['desde']]
        if av:
            y['avisos'] = av[-3:]
        out.append(y)
    lim = (ahora - dt.timedelta(days=RECLAMO_DIAS)).timestamp() * 1000
    rec = [{'id': q.get('id'), 'que': 'liga', 'liga': q.get('liga') or '', 'dias': int((ahora.timestamp() * 1000 - q['t']) // 86400000)}
           for q in reportes or [] if q.get('t') and q['t'] < lim]
    return {'t': ahora.strftime('%Y-%m-%dT%H:%M:%SZ'), 'ligas': out, 'sin': sin, 'reclamos': rec}


def leer_control():
    try:
        with io.open(CONTROL, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def guardar_control(c):
    with io.open(CONTROL, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict({'_leeme': 'Cada liga contra la tabla que publicó (bot/ligas_oficial.py, control()). dif: [nombre, sus puntos, los '
                                  'leídos hasta ese día]. sin: las que no se pudieron comprobar y por qué. reclamos: los de una liga, '
                                  'abiertos hace más de %d días. Lo muestra el Dashboard.' % RECLAMO_DIAS}, **c), f, ensure_ascii=False, indent=1)
        f.write('\n')


def _ventana(ts, act):
    """Desde cuándo y hasta cuándo una tabla publicada es de esa temporada: desde su primera batalla hasta la primera de la
    siguiente (la tabla final se publica después del campeón, y sin batallas no hay tabla con puntos)."""
    i = ts.index(act)
    return act['desde'] if i else '', ts[i + 1]['desde'] if i + 1 < len(ts) else ''


#: los nombres de la Lista, una vez por corrida
_RAWS = set()


def r_conocido(r):
    """`conocido` a partir del resolvedor de una liga: el nombre de la Lista, o `''` si no es de nadie."""
    if not _RAWS:
        try:
            with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
                _RAWS.update(p['raw'] for p in json.load(f) or [] if p.get('raw'))
        except (OSError, ValueError):
            pass
    return lambda n: r(n) if r(n) in _RAWS else ''


def _imprime(c):
    tot = sum(x['filas'] for x in c['ligas'])
    mal = sum(len(x['dif']) for x in c['ligas'])
    print('   📋 %d liga(s) contra su tabla: %d de %d filas iguales · %d sin comprobar' % (len(c['ligas']), tot - mal, tot, len(c['sin'])))
    for x in c['ligas']:
        print('   %s %-26s %s%s: %d de %d' % ('✅' if not x['dif'] else '⚠️', x['n'], x['t'][:10],
                                            ' · J%s' % x['j'] if x.get('j') else '', x['filas'] - len(x['dif']), x['filas']) +
              ''.join('\n        %-18s suya %2d · leída %s' % (a, b, '—' if q is None else q) for a, b, q in x['dif']) +
              ('\n        compitió y no está en la tabla: %s' % ', '.join(x['fuera']) if x.get('fuera') else ''))
    for x in c['sin']:
        print('   ·  %-26s %s' % (x['n'], x['por']))


def _self_check():
    """Con tablas de verdad: lo que copió la IA de sus imágenes, y los textos de sus canales."""
    L = _L()
    bien = [0, 0]

    def ok(c, t):
        bien[0 if c else 1] += 1
        print('   %s %s' % ('✅' if c else '🔴', t))
    print('\n  ligas_oficial.py: la tabla que publica la liga\n')
    t = leer_texto('FMH CARIMEX\nTABLA DE POSICIONES\nJORNADA 8\nAKA PTS PTB VIC.\n1 MCO 21 736 8\n2 CAMPOY 19 710.5 7\n3 PLINK 14 690 5\n'
                   '4 YEYOX 11 650 3\n5 AGUS 4 610 1')
    ok(t and t['filas'][0] == ['MCO', 21, 8] and t['filas'][4] == ['AGUS', 4, 1] and t['j'] == 8, 'imagen con encabezado «PTS PTB VIC.»')
    ok(not controlar(t, ['MCO', 'CAMPOY', 'PLINK', 'YEYOX', 'AGUS'])[0], 'y pasa los controles: 4 puntos con 1 victoria es verdad (réplicas perdidas)')
    t2 = leer_texto('# UFL TRICOLOR J3 🇨🇴\n-# CAMPEÓN\n<:U:1541603833476808782> **Mathias** 🇻🇪 | 7 PTS • 155 PTB\n**Lvel** 🇻🇪 | 7 PTS • 107.5 PTB\n'
                    '**Mochi** 🇪🇨 | 6 PTS • 152.5 PTB\n5. **Ismel** 🇻🇪 | 2 PTS • 110 PTB\n**Pipelindo** 🇨🇴 | 1 PT • 150 PTB\n\nMVP: N/A')
    ok(t2 and [f[1] for f in t2['filas']] == [7, 7, 6, 2, 1] and t2['j'] == 3 and _grupo('# UFL TRICOLOR J3 🇨🇴', 'UFL Premier') == 'Tricolor',
       'texto con las etiquetas en cada fila, y su grupo')
    t3 = leer_texto('NOMBRE PTB PTBS\n1 Mosquitrap 6 210\n2 Leonar T 6 200\n3 Nobu 3 190\n4 Last 1 180\n5 Kyron 0 0')
    ok(t3 and [f[1] for f in t3['filas']] == [6, 6, 3, 1, 0], '«PTB · PTBS» sin otra columna: PTB son los puntos (LKR)')
    ok(leer_texto('1. ROAD 06 01 02 00 1300 22PTS\n2. PARTIM 05 02 02 00 1290 21PTS\n3. LIBERIA 06 01 00 02 1280 20PTS\n4. KYSS 04 01 01 03 1200 15PTS')['filas'][0][:2]
       == ['ROAD', 22], 'los puntos al final y pegados a su etiqueta (Snake)')
    ok(leer_texto('MVP DE LA JORNADA\nMOSQUI\nPTB 109.5') is None and leer_texto('112.5 GP +1\n108 DELUXE +1\nGANA GP\nREPLICA') is None
       and leer_texto('SÁBADO 20:00\nCUARTOS\nANA VS BETO\nCAMI VS DANI') is None, 'un MVP, los votos de una batalla y un cartel no son una tabla')
    z = leer_texto('JORNADA 1\n1 LIZENNIN 0 0\n2 MOSQUITO 0 0\n3 SOL 0 0\n4 TOKIO 0 0')
    ok(z and z['cero'] and z['j'] == 1, 'una tabla en cero es que arrancó una temporada')
    ok('los puntos no bajan de arriba abajo' in controlar({'filas': [['A1', 3, None], ['B1', 9, None], ['C1', 2, None], ['D1', 1, None]]}, ['A1', 'B1', 'C1', 'D1'])[0]
       and any('victorias' in m for m in controlar({'filas': [['Ana', 21, 1], ['Beto', 6, 2], ['Cami', 3, 1], ['Dani', 0, 0]]}, ['Ana', 'Beto', 'Cami', 'Dani'])[0])
       and any('quién es Zutano' in m for m in controlar({'filas': [['Ana', 9, 3], ['Beto', 6, 2], ['Zutano', 3, 1], ['Dani', 0, 0]]}, ['Ana', 'Beto', 'Cami Rap', 'Dani'])[0]),
       'desordenada, con puntos imposibles o con alguien que nadie conoce: no se publica sola')
    ok(quienes([['JAINOR', 9, 3], ['AGUS', 4, 1]], ['JAHNOH', 'AGUSTÍN51K', 'MCO']) == ['JAHNOH', 'AGUSTÍN51K'],
       'la letra que la IA leyó mal es el de la liga que se parece (JAINOR es JAHNOH)')
    ok(quienes([['Alfinpapa', 6, None], ['Shadow', 3, None]], ['ALFINPAPA', 'AFIN PAPA', '1200'], lambda n: n if n == 'Shadow' else '', {'afinpapa': 3})
       == ['ALFINPAPA', 'Shadow'], 'y Shadow no es AFIN PAPA porque tengan los mismos puntos (Ceuta)')
    ok(variantes(['LIZZENIN', 'MTX'], ['LIZENNIN', 'MTZ']) == {'LIZZENIN': 'LIZENNIN'}, 'LIZZENIN es LIZENNIN; con tres letras no se une a nadie')
    # 🧮 lo que se muestra
    b = lambda i, d, a, c, g, como='directa', ex='': [str(i), '2026-11-%02dT20:00:00Z' % d, None, a, c, g, como, ex]  # noqa: E731
    bats = [b(1, 1, 'Ana', 'Beto', 'Ana'), b(2, 2, 'Cami', 'Dani', 'Dani'), b(3, 9, 'Beto', 'Cami', 'Beto', 'replica'), b(4, 9, 'Ana', 'Dani', ''),
            b(5, 10, 'Ana', 'Fulano', 'Ana', ex='b')]
    of = {'liga': 'x', 't': '2026-11-05T00:00:00Z', 'msg': '7', 'j': 1, 'filas': [['ANA', 6, 2], ['DANI', 3, 1], ['BETO', 0, 0], ['CAMI', 0, 0]]}
    f, m = armar([of], bats, [], L.tabla)
    ok([[x[0], x[3]] for x in f] == [['Ana', 9], ['Dani', 3], ['Beto', 2], ['Cami', 1]] and m['mas'] == 2 and m['j'] == 1 and not m['fuera'],
       'la oficial más las de DESPUÉS con ganador; la que no tiene ganador no suma y el invitado no entra')
    x = {'of': [of], 'batallas': bats}
    ts = L.temporadas(bats, [])
    ok(de_temporada('x', x, ts, ts[0], L.tabla)[1]['t'] == of['t'] and de_temporada('x', {}, ts, ts[0], L.tabla)[1] is None
       and not elegir([dict(of, otra=1)], 'x') and not elegir([dict(of, dudosa=['x'])], 'x') and not elegir([dict(of, cero=1)], 'x'),
       'ni la de otra liga en el mismo canal, ni la dudosa, ni la que está en cero')
    # ✂️ temporadas
    me = lambda i, d, c, **k: dict({'id': str(i), 't': '2026-11-%02dT20:00:00Z' % d, 'content': c}, **k)  # noqa: E731
    ok([c['que'] for c in cortes_de([me(1, 14, '# ------------- 2DA TEMPORADA -------------')])] == ['temporada']
       and [c['que'] for c in cortes_de([me(1, 14, '# CICLO 2')])] == ['temporada'] and [c['que'] for c in cortes_de([me(1, 14, 'LA LIGA QUEDA CANCELADA')])] == ['cancelada']
       and not cortes_de([me(1, 14, 'si no hay interés la liga lo voy a resetear')]) and not cortes_de([me(1, 14, 'Esta es la 2da temporada que organizo y viene con todo\nvamos\nanótense')])
       and [c['que'] for c in cortes_de([], [{'cero': 1, 't': '2026-11-08T00:00:00Z', 'msg': '1'}], bats)] == ['cero'],
       'un separador, un ciclo, una cancelada y la tabla en cero cortan; lo que piensa hacer, no')
    cs = L.cierres_de('x', {'cortes': [{'t': '2026-11-05T00:00:00Z', 'que': 'cero', 'msg': '1'}]}, {})
    ok([len(q['bats']) for q in L.temporadas(bats, cs)] == [2, 3], 'lo de antes del corte no se suma a la temporada nueva, aunque sean los mismos')
    ok(len(avisos_de([me(1, 17, 'ENTRA GP COMO REMPLAZANTE DE ZIGNOS'), me(2, 17, 'ADRIANEX SE BAJA DE LA LIGA'), me(3, 17, 'gran jornada')])) == 2,
       'un reemplazo o una baja quedan anotados, sin el texto')
    # 🔎 el canal: la nueva, una vez; la que no pasa los controles queda dudosa
    pide = []
    img = lambda m_, i: pide.append(m_['id']) or m_['ia']  # noqa: E731
    bb = [b(i, 1, 'Ana', 'Beto', 'Ana') for i in range(1)] + [b(9, 1, 'Cami', 'Dani', 'Cami')]
    adj = [{'u': 'x', 'w': 1, 'h': 1, 'ct': 'image/png'}]
    ms = [me(10, 5, '', adj=adj, ia='1 ANA 3 1\n2 CAMI 3 1\n3 BETO 0 0\n4 DANI 0 0'), me(11, 6, '', adj=adj, ia='MVP ANA')]
    mem, ah = {'tablas': [], 'vistas': {}, 'uso': {}}, dt.datetime(2026, 11, 7, tzinfo=dt.timezone.utc)
    n1 = buscar('x', ms, bb, mem, [0], ah, img)
    n2 = buscar('x', ms, bb, mem, [0], ah, img)
    ok(len(n1) == 1 and not n1[0].get('dudosa') and n1[0]['filas'][0] == ['Ana', 3, None] and not n2 and len(pide) == 2, 'cada imagen se lee una sola vez')
    ms2 = ms + [me(12, 6, '', adj=adj, ia='1 ANA 6 2\n2 CAMI 3 1\n3 QWERTY 3 1\n4 DANI 0 0')]
    n3 = buscar('x', ms2, bb, mem, [0], ah, img)
    ok(len(n3) == 1 and n3[0].get('dudosa') and elegir(mem['tablas'], 'x')[0]['msg'] == '10', 'la que no pasa los controles espera la respuesta, y sigue la anterior')
    mem2 = {'tablas': [], 'vistas': {}, 'uso': {}}
    ok(not buscar('x', ms, bb, mem2, [0], ah, lambda m_, i: None) and not mem2['vistas'], 'si la IA no contestó no queda como vista: se pide otra vez')
    ok(buscar('x', [me(13, 6, '', adj=adj, ia='1 PEPE 9 3\n2 JUAN 6 2\n3 LUIS 3 1\n4 RAUL 0 0')], bb + [b(8, 1, 'Eva', 'Flor', 'Eva')],
              {'tablas': [], 'vistas': {}, 'uso': {}}, [0], ah, img)[0].get('otra') == 1, 'la tabla de otra liga en el mismo canal no es de ésta (FMS KRONOS en LKR)')
    # 🔔 el control, y lo guardado de verdad
    c = control({'ligas': {'x': {'n': 'X', 'sv': 'FFA', 'batallas': bats}}}, {'tablas': [of]}, {}, [{'id': 21, 'liga': 'x', 't': 1764000000000}],
                dt.datetime(2026, 11, 20, tzinfo=dt.timezone.utc) + dt.timedelta(days=365), lambda n: n)
    ok(c['ligas'][0]['dif'] == [['Ana', 6, 3]] and c['reclamos'][0]['id'] == 21, 'el control dice la fila que no cuadra y el reclamo viejo')
    d = leer()
    mal = [(t_['liga'], controlar(dict(t_, j=t_.get('j')), [f_[0] for f_ in t_['filas']])[0]) for t_ in d['tablas'] if t_.get('quien') == 'a mano' and not t_.get('cero')]
    ok(d['tablas'] and not [m_ for m_ in mal if m_[1]], 'las %d de datos/ligas_tablas.json pasan los mismos controles %s' % (len(d['tablas']), [m_ for m_ in mal if m_[1]] or ''))
    print('\n  %s\n' % ('todo ok' if not bien[1] else '🔴 %d mal' % bien[1]))
    return 1 if bien[1] else 0


if __name__ == '__main__':
    if '--control' in sys.argv:
        _lg = _L()
        _lg._sumar_nuevas(_lg.LIGAS, _lg.leer())
        _imprime(control(_lg.leer(), leer(), _lg._decis()))
        sys.exit(0)
    sys.exit(_self_check())
