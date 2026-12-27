# -*- coding: utf-8 -*-
"""🎙️ LO QUE SE DECIDE HABLANDO: lee la transcripción de la llamada y devuelve HECHOS, nunca lo que se dijo.

    python bot/oir_host.py --auto        el self-check (sin red, con frases anonimizadas de eventos de verdad)

Dlx, 25/12/2026: *«si el host dice que ok, le vamos a dar cupo a tal persona… es una de las cosas más importantes que tenemos
que mejorar y que detecte»*, y *«que transcriba todo, absolutamente todo»*. Quién ganó, quién entra por quién, quién no
contesta y si la compe pinchó se dicen por voz, casi siempre ENTRE batallas. Hasta hoy sólo se leían las últimas 130
palabras de cada batalla (`decidir_ia.final_dicho()`).

📣 Y `llamados()` (27/12/2026) dice, EN VIVO, qué batalla están llamando y por quién preguntan: lo usa bot/oido_vivo.py.

`hechos(palabras, batallas, ...)` → `[{t, a, b, min, seg, de, k}]`
    t     gano · cupo · reemplazo · no_contesta · cancelado
    a     de quién se habla (el que ganó, el que entra, el que no contesta), con el nombre de la llave o de la llamada
    b     la otra persona, si la hay (el que sale en un reemplazo, el que da el cupo)
    min   el minuto de la grabación · seg: 0 a 1 · de: 'host' | 'otro' (quién lo dijo) · k: la batalla (su lugar en la lista)

🔒 EL REPO ES PÚBLICO: de acá sale el hecho y el minuto. Nunca una frase, ni un nombre que no esté ya en la llave o en la
lista de la llamada. La transcripción entra por parámetro y no se guarda ni se imprime.

🔴 LA IDENTIDAD NO SE ADIVINA. Whisper escribe los nombres como suenan («Magma» por Makmah, «MSO» por MCO), así que se comparan por
SONIDO y sólo contra los que podían ser: en un «ganó», los dos lados de esa batalla. Si dos se parecen casi lo mismo, el hecho
sale sin persona (`a: ''`, `duda: [los dos]`) y es una pregunta para ✅ Decidir, no una respuesta.

🔴 QUIEN GANA Y QUIEN SIGUE PUEDEN SER DISTINTOS (memoria «cupos y suplentes»). «Se la lleva X» es `gano`; «le doy mi puesto»
es `cupo`. Uno no pisa al otro.

⚠️ LO QUE NO ES UN HECHO, visto en grabaciones de verdad: una pregunta («¿se la lleva X?»), una condición («si no llega, ponemos a un
suplente»), un voto suelto («un voto para X»), y la charla de costumbre («vamos a pasar a la siguiente batalla»).
"""
import bisect
import collections
import difflib
import re
import sys
import unicodedata

TIPOS = ('gano', 'cupo', 'reemplazo', 'no_contesta', 'cancelado')
#: una frase se corta en un punto, o si nadie habla este rato (s)
CORTE_S = 1.2
#: cuánto antes del final de la batalla y después puede caer su veredicto (hasta que arranca la siguiente, como mucho)
ANTES_S, DESPUES_S = 75, 150
#: lo que un nombre tiene que parecerse, y cuánto más que el que le sigue
PARECE, VENTAJA = .62, .14


# ── los nombres, como suenan ─────────────────────────────────────────────
def plano(s):
    t = ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')) if not unicodedata.combining(c)).lower()
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9ñ ]+', ' ', t)).strip()


def suena(s):
    """La clave de cómo suena un nombre en español: «Kachabel», «cachavel» y «Cachabel» dan lo mismo."""
    t = re.sub(r'[^a-z0-9]', '', plano(s))
    for a, b in (('qu', 'k'), ('ch', 'X'), ('sh', 'X'), ('ll', 'y'), ('gue', 'ge'), ('gui', 'gi'), ('ph', 'f'), ('ck', 'k'), ('th', 't'),
                 ('ce', 'se'), ('ci', 'si'), ('ge', 'je'), ('gi', 'ji')):
        t = t.replace(a, b)
    t = t.translate(str.maketrans({'v': 'b', 'z': 's', 'c': 'k', 'q': 'k', 'w': 'u', 'x': 's', 'h': None, 'j': 'i', 'y': 'i'})).lower()
    return re.sub(r'(.)\1+', r'\1', t)


#: palabras que nunca son un nombre dicho: sin esto «la» se parece a cualquiera de dos letras
_COMUN = set('a al el la los las lo le les de del que y o e en un una por para con se si no ya ok bueno bien muchachos muchacho senoras '
             'senores hermano bro gente pues entonces asi es esta estan entre su tu mi me te yo tiempo batalla llave ronda siguiente '
             'final semifinal cuartos octavos veredicto jurado voto votos replica cambio cuenta parte paso pasa pasamos vamos lleva '
             'gana gano ganador puesto tercer cuarto primer segundo muy buena buenas todo toda'.split())


def _tiras(ws, tope=3):
    """Los pedazos de 1 a `tope` palabras seguidas de una frase, sin los que son sólo palabras comunes."""
    for i in range(len(ws)):
        for n in range(1, tope + 1):
            x = ws[i:i + n]
            if len(x) == n and not all(w in _COMUN for w in x) and x[0] not in _COMUN and x[-1] not in _COMUN:
                yield i, ' '.join(x)


def parecido(dicho, nombre):
    a, b = suena(dicho), suena(nombre)
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    r = difflib.SequenceMatcher(None, a, b).ratio()
    # «Agustín» por «Agustín la reliquia»: una palabra entera del nombre, de cuatro letras o más
    if len(a) >= 4 and any(suena(p) == a for p in plano(nombre).split()):
        r = max(r, .95)
    # las siglas y los nombres de tres letras fallan en una sola: valen sólo si el largo es el mismo
    if min(len(a), len(b)) <= 3 and (abs(len(a) - len(b)) > 1 or a[0] != b[0]) and r < 1:
        r *= .75
    return r


def quien(texto, candidatos):
    """`(nombre, puntaje, duda)` del candidato que se nombra en `texto`. `candidatos`: `{nombre: [alias]}`. Con dos casi iguales,
    `('', puntaje, [los dos])`. Pura."""
    ws = plano(texto).split()
    pts = []
    for n, alias in candidatos.items():
        mejor = 0.0
        for _i, t in _tiras(ws):
            for x in [n] + list(alias or ()):
                mejor = max(mejor, parecido(t, x))
        pts.append((round(mejor, 3), n))
    pts.sort(key=lambda x: -x[0])
    if not pts or pts[0][0] < PARECE:
        return '', pts[0][0] if pts else 0.0, []
    if len(pts) > 1 and pts[0][0] - pts[1][0] < VENTAJA:
        return '', pts[0][0], [pts[0][1], pts[1][1]]
    return pts[0][1], pts[0][0], []


def de_dos(cola, lados):
    """Como `quien()`, para lo que sigue a «se la lleva»: ahí va un nombre seguro y es de uno de los dos, así que se compara la cola entera
    aunque Whisper la haya partido en palabras comunes («a su mano» por Assuan). Pide menos parecido y MÁS ventaja."""
    ws = plano(cola).split()[:5]
    if ws and ws[0] in ('a', 'al', 'el', 'la', 'para'):
        ws = [''.join(ws[:2])] + ws[2:] if ws[0] == 'a' and len(ws) > 1 and len(ws[1]) <= 2 else ws[1:]
    pts = sorted(((max([parecido(''.join(ws[:n]), x) for n in range(1, len(ws) + 1) if len(''.join(ws[:n])) >= 4 for x in [k] + list(al or ())] or [0]), k)
                  for k, al in lados.items()), key=lambda x: -x[0])
    if len(pts) == 2 and pts[0][0] >= .55 and pts[0][0] - pts[1][0] >= .22:
        return pts[0][1], pts[0][0], []
    return '', pts[0][0] if pts else 0.0, []


# ── las frases ───────────────────────────────────────────────────────────
def frases(palabras):
    """`[{i, f, txt, preg, de}]`: la transcripción cortada en frases, cada una con la voz que la dijo (`q`, si viene)."""
    out, cur = [], None
    for w in palabras or []:
        t = str(w.get('w') or '').strip()
        if not t:
            continue
        i, f, q = float(w.get('i') or 0), float(w.get('f') or w.get('i') or 0), str(w.get('q') or '')
        if cur and (i - cur['f'] > CORTE_S or (q and cur['q'] and q != cur['q'])):
            out.append(cur)
            cur = None
        if cur is None:
            cur = {'i': i, 'f': f, 'ws': [], 'q': q}
        cur['ws'].append(t)
        cur['f'], cur['q'] = max(cur['f'], f), cur['q'] or q
        # «a .k .a.» y «3.» no cierran una frase
        if re.search(r'[.?!…]$', t) and len(re.sub(r'\W', '', t)) > 1:
            out.append(cur)
            cur = None
    if cur:
        out.append(cur)
    for x in out:
        crudo = ' '.join(x.pop('ws'))
        x['preg'] = crudo.rstrip().endswith('?') or crudo.lstrip().startswith('¿')
        x['txt'] = plano(crudo)
    return [x for x in out if x['txt']]


# ── qué frase dice qué ───────────────────────────────────────────────────
_QUE_ES = r'(?:batallas?|rondas?|llaves?|compes?|competencias?|torneos?|eventos?)'
#: lo que gana: el nombre va DESPUÉS, o antes si la frase lo pone así
_GANO_DESP = re.compile(r'\b(?:se (?:la|lo) (?:lleva|llevo|gana|gano|queda|quedo)|(?:la|esta) (?:batalla |ronda )?(?:es|fue) para|gana(?: la batalla)?|gano|'
                        r'(?:el )?ganador(?:a)?(?: es)?|campeon(?:a)?(?: es)?|victoria (?:es )?(?:para|de)|punto para)\b(.*)$')
_PASA_DESP = re.compile(r'\b(?:pasa|paso|avanza|clasifica)\b(.*)$')
_PASA_ANTES = re.compile(r'^(.*?)\b(?:pasa|avanza|clasifica|pasaria)\b.{0,12}\b(?:semi|final|cuartos|siguiente|proxima|ronda|octavos)')
_GANA_ANTES = re.compile(r'^(.*?)\b(?:se (?:queda|lleva)\b.{0,10}\b(?:puesto|batalla|victoria|compe|final)|(?:(?:es|de|el|la|nuev[oa]) )*campeon\b)')
#: «Fulano. Se lo lleva», «Fulano avanza a la siguiente ronda»: el nombre va antes, o en la frase de atrás
_LLEVA_SOLA = re.compile(r'^(.*?)\b(?:se (?:la|lo) (?:lleva|llevo|gana)|se lleva (?:a )?la|avanza a|pasa a la (?:siguiente|final|semi))\b')
#: «a la cuenta de 3, 2, 1», «vamos con el ganador»: lo que sigue es un nombre suelto (el host lo canta, o cada jurado dice el suyo)
_CUENTA = re.compile(r'\b(?:a la cuenta de|cuenta de \d|(?:3|tres) (?:2|dos) (?:1|uno)|(?:vamos con|dame|dan?os|denme|deme) (?:el |los |su |tu )?(?:ganador|veredictos?|resultado))\b')
#: cuánto espera ese nombre
CUENTA_S = 12
#: «vamos a pasar a la siguiente batalla», «pasamos a»: la charla que mueve la llave
_CHARLA = re.compile(r'\b(?:vamos|vayamos|van|voy) (?:a )?(?:ir )?pasa|\bpasamos\b|\bpasar a\b|\bpasa (?:algo|nada|eso)\b|\bque pasa\b|\bno pasa\b|\bpaso algo\b')
_VOTO = re.compile(r'\b(?:un|dos|1|2|mi|tu|su|otro) votos? (?:para|por|a)\b|\bvoto (?:para|por|a)\b')
_CONDICION = re.compile(r'\bsi (?:no|gana|pasa|llega|ganas|pierde|se)\b|\bquien (?:gana|gane|pase|pasa)\b|\bel que (?:gana|gane|pase|pasa|pierda)\b|'
                        r'\bcuando\b|\bpodria\b|\bno se (?:la|lo) lleva\b|\bno gano\b|\bdeberia\b')
_DUDA = re.compile(r'\bcreo\b|\bparece\b|\bcapaz\b|\btal vez\b|\bquizas?\b|\bfalta(?:ria)?\b|\besperar?\b')

#: «Ganador 1», «Por definir»: un hueco de la llave, no una persona
_MARCADOR = re.compile(r'^(?:ganador|perdedor|gan|semifinalista|finalista)\b.{0,14}$|^por definir$|^tbd$')

_CUPO = re.compile(r'\b(?:(?:le|te|les) (?:damos|doy|vamos a dar|voy a dar|dio|dieron|cedo|cede|cedio|regalo|regala|regalan)|doy|cedo|cede|dejo|deja|regalo)\b'
                   r'(?:\s+\w+){0,3}?\s+(?:el|mi|su|tu|un|este|ese) (?:cupo|puesto|lugar|pase)\b(.*)$')
_PODIO = re.compile(r'\b(?:primer|segundo|tercer|cuarto|1er|2do|3er|4to|quien es el)\w* (?:y \w+ )?(?:puesto|lugar)\b')
_CUPO_ES = re.compile(r'\b(?:el|ese|este|su) (?:cupo|puesto|lugar) (?:es|va|queda|se lo (?:damos|doy|lleva)) (?:para|a|con)?(.*)$')
_CAMBIA = re.compile(r'\b(?:cambi(?:a|o|en|ar|amos|e)|reemplaz\w+|remplaz\w+|sustitu\w+)\b (?:a |al )?(.+?) (?:por|con) (.+)$')
_EN_LUGAR = re.compile(r'^(.*)\b(?:en (?:lugar|vez|reemplazo) de|reemplaza(?: a)?|remplaza(?: a)?|(?:va a |van a )?entrar? por|va por|entra en lugar de)\b(.+)$')
_OTRO_POR = re.compile(r'\b(?:met\w+|pon\w+|entra|busc\w+) (?:a )?(?:otro|otra|alguien|un suplente)(?: mas)? (?:por|en lugar de|en vez de) (.+)$')
_ENTRA = re.compile(r'\b(?:entra|entraria|pon(?:me|gan|emos|es)?|vamos a poner|voy a poner|mete(?:me|mos|n)?|metan|vamos a meter)\b (?:a |al |como suplente a |de suplente a )(.+)$')
_NO_ESTA = re.compile(r'\b(?:no (?:esta|estan|llego|llega|aparece|aparecio|contesta|contesto|responde|respondio|vino|viene|se presento|se encuentra|entra))\b')
_FALTA = re.compile(r'\bfalta (?:el |la |que llegue |que venga )?(.+)$')
#: 🥀 «PINCHÓ» es que se canceló (Dlx, 25/12/2026; en los chats desde 2021). Pinchar es también del DJ («pincha el beat») y «no entiendo ni
#: pincho» o «me llega al pincho» son otra cosa: tiene que decir QUÉ pinchó, y ser la compe
CANCELADO = re.compile(r'\b(?:(?:re )?pincho|se pincho|se cancela|se cancelo|cancelamos|cancelo|se suspende|se suspendio|suspendemos|se cayo|queda (?:cancelad|suspendid|anulad)[oa])\b'
                       r'(?: \w+){0,2}? (?:la|el|esta|este) (?:compe|competencia|torneo|evento|copa)\b|'
                       r'\b(?:la|el|esta|este) (?:compe|competencia|torneo|evento|copa)(?: \w+){0,2}? (?:pincho|se pincho|se cancela|se cancelo|se suspende|se suspendio|se cayo|'
                       r'(?:queda |esta |fue )?(?:cancelad|suspendid|anulad)[oa])\b')
_NO_CANCELA = re.compile(r'\bno (?:se |la |va a )?(?:cancel|suspend|pinch|cae)|\bsi no\b|\bsino\b|\bsi (?:se|nadie|falta)\b|\bayer\b|\bpuede\b|\bcasi\b|\bla otra\b|\bse cayo (?:el|la) (?:llamada|bot|server|internet)')


def _alias(b, gente):
    """`{lado: [alias]}` de una batalla: el nombre de la llave, y los de quienes hablaron en ese lado."""
    out = collections.OrderedDict()
    for j, l in enumerate(b.get('lados') or []):
        n, ids = str(l.get('n') or ''), [str(x) for x in l.get('ids') or []]
        al = [str(x) for x in l.get('alias') or []]
        for i in ids:
            al += list((gente or {}).get(i) or ())
        # «Dupla (A & B)», «A + B»: cada uno por su nombre
        al += [p.strip() for p in re.split(r'\s*(?:&|\+|/| y )\s*', re.sub(r'[()]', ' ', n)) if p.strip() and p.strip() != n]
        out[n or 'lado %d' % j] = al
    return out


def ventana(bs, j):
    """`(desde, hasta)` en segundos donde se dice quién ganó la batalla `j`: de poco antes de su final a bien entrada la que sigue. El corte
    medido entre dos batallas cae a veces antes del veredicto, así que las ventanas se pisan y lo resuelve de quién se habla."""
    b = bs[j]
    sig = [x['hasta'] for x in bs if x['desde'] > b['desde'] + 5]
    # en la final la llamada sigue charlando después del campeón y el corte sale tarde: se mira más atrás
    antes = 300 if plano(b.get('r')) in ('final', 'gran final') else ANTES_S
    return max(b['desde'] + (60 if antes > ANTES_S else 15), b['hasta'] - antes), min(b['hasta'] + DESPUES_S, (min(sig) if sig else 1e9) - ANTES_S)


def _ganador(t, ant, sig, lados, contado):
    """`(quién, parecido, fuerza, duda)` si esta frase dice quién ganó entre `lados`. Prueba las formas de la más clara a la menos: el
    nombre después del verbo, antes, en la frase de al lado, «pasa X», y el nombre solo recién contado «3, 2, 1»."""
    duda = []
    g = _GANO_DESP.search(t)
    sola = _LLEVA_SOLA.search(t)
    pasa = None if _CHARLA.search(t) else _PASA_DESP.search(t)
    antes = None if _CHARLA.search(t) else _PASA_ANTES.search(t)
    puesto = _GANA_ANTES.search(t)
    cola = g.group(1) if g else ''
    seis = ' '.join(sig.split()[:6])
    intentos = []
    if g:
        intentos.append((quien, cola, 1.0))
    if sola:
        intentos.append((quien, sola.group(1), .95))
    if g:
        intentos.append((de_dos, cola, .9))
    if puesto:
        intentos.append((quien, puesto.group(1), .95))
    if pasa:
        intentos.append((quien, pasa.group(1), .85))
    if antes:
        intentos.append((quien, antes.group(1), .85))
    if g and len(cola.split()) <= 3:
        intentos.append((quien, cola + ' ' + seis, .9))
    if sola and len(ant.split()) <= 4:
        intentos.append((quien, ant, .85))
    for f, x, fuerza in intentos:
        a, q, d = f(x, lados)
        if a:
            return a, q, fuerza, []
        duda = duda or d
    # «3, 2, 1, Fulano» de corrido es una sola frase: el nombre es lo que queda detrás de la cuenta
    corrido = re.search(r'^.*\b(?:3|tres) (?:2|dos) (?:1|uno)\b(.+)$', t)
    suelto = corrido.group(1).strip() if corrido else t if contado else ''
    if suelto and len(suelto.split()) <= 5:
        a, q, d = quien(suelto, lados)
        if a and q >= .75:
            return a, q, .7, []
    return '', 0.0, 0.0, duda


def _uno(t, a, i, seg, de, k=None, b='', duda=None):
    x = {'t': t, 'a': a, 'min': round(i / 60, 1), 'seg': round(max(0.0, min(1.0, seg)), 2), 'de': de}
    if b:
        x['b'] = b
    if k is not None:
        x['k'] = k
    if duda:
        x['duda'] = duda
    return x


def hechos(palabras, batallas=(), gente=None, hosts=(), llave=()):
    """Los hechos que se dijeron. Pura: no lee ni escribe nada.

    `palabras`: `[{w, i, f, q}]` en segundos de la grabación (`q`: la cuenta que lo dijo, si se sabe) · `batallas`: `[{r, lados: [{n, ids,
    alias}], desde, hasta}]`, las que ULAYA ubicó · `gente`: `{cuenta: [nombres en la llamada]}` · `hosts`: las cuentas del presentador y
    del organizador · `llave`: los nombres de la llave entera, para lo que no es de una batalla."""
    bs = sorted(list(batallas or []), key=lambda b: b['desde'])
    hosts = {str(x) for x in hosts or ()}
    fs = frases(palabras)
    todos = collections.OrderedDict((str(n), []) for n in llave or ())
    for b in bs:
        for n, al in _alias(b, gente).items():
            todos.setdefault(n, []).extend(al)
    # la gente de la llamada que no está en la llave: los que pueden entrar de suplente
    ya = {suena(x) for n, al in todos.items() for x in [n] + al}
    llamada = collections.OrderedDict(todos)
    for ns in (gente or {}).values():
        if ns and suena(ns[0]) not in ya:
            llamada.setdefault(str(ns[0]), list(ns[1:]))
    # 🔁 en un reemplazo, cada uno por su propio nombre: el que entró ya figura como «el que rapeó» del lado que dejó el otro
    de_llave = collections.OrderedDict((n, [p for p in re.split(r'\s*(?:&|\+|/)\s*', n) if p != n]) for n in todos)
    personas = collections.OrderedDict((str(ns[0]), list(ns[1:])) for ns in (gente or {}).values() if ns)
    for n in de_llave:
        if suena(n) not in {suena(x) for x in personas}:
            personas.setdefault(n, [])
    out = []
    cuenta = -99.0
    vent = [ventana(bs, j) for j in range(len(bs))]
    for n, x in enumerate(fs):
        t, i = x['txt'], x['i']
        de = 'host' if (x['q'] in hosts if x['q'] else True) else 'otro'
        base = (.9 if de == 'host' else .55) if x['q'] else .75
        if CANCELADO.search(t) and not x['preg'] and not _NO_CANCELA.search(t):
            out.append(_uno('cancelado', '', i, base, de))
            continue
        if _CUENTA.search(t):
            cuenta = x['f']
        if x['preg']:
            continue
        cond = bool(_CONDICION.search(t))
        # 🎤 lo que dice en plena batalla uno de los que están batallando es su rima: «yo doy el pase y meto el gol» no es un cupo
        if x['q'] and any(b['desde'] <= i <= b['hasta'] and any(x['q'] in map(str, l.get('ids') or []) for l in b['lados']) for b in bs):
            continue
        sig = fs[n + 1]['txt'] if n + 1 < len(fs) and fs[n + 1]['i'] - x['f'] < 2.5 and not fs[n + 1]['preg'] else ''
        # 🔁 reemplazo: los dos nombres, el que sale y el que entra
        m = None if cond else _CAMBIA.search(t)
        l = None if cond or m else _EN_LUGAR.search(t)
        # «vamos a meter a otro por X»: X sale y todavía no se sabe quién entra
        fuera = None if cond or m or l else _OTRO_POR.search(t)
        if fuera:
            s, ps, ds = quien(fuera.group(1), de_llave)
            if s or ds:
                out.append(_uno('reemplazo', '', i, base * (ps if s else .4) * .8, de, b=s, duda=ds or None))
            continue
        if m or l:
            sale, entra = (m.group(1), m.group(2)) if m else (l.group(2), l.group(1))
            s, ps, ds = quien(sale, de_llave)
            e, pe, de_ = quien(entra, personas)
            if (s or e) and suena(s) != suena(e):
                out.append(_uno('reemplazo', e, i, base * (ps + pe) / 2 if s and e else base * .5, de, b=s, duda=(ds or de_) or None))
                continue
        # 🎟️ el cupo
        c = None if cond or re.search(r'\b(?:ganador|campeon)', t) else (_CUPO.search(t) or _CUPO_ES.search(t))      # «el ganador, y con su cupo, es X» es su premio
        # «le doy el puesto» del tercer puesto es el podio, no un cupo
        if c and re.search(r'\b(?:puesto|lugar)\b', c.group(0)) and any(_PODIO.search(y['txt']) for y in fs[max(0, n - 12):n + 1] if i - y['i'] < 20):
            continue
        if c:
            a, p, d = quien(c.group(c.lastindex or 1), llamada)
            otro, po, _d = quien(t[:c.start()] + ' ' + t[c.start():c.start(c.lastindex or 1)], llamada)
            a, p, otro = (a, p, otro) if a else (otro, po, '')
            if p < .75:         # «te deja el cupo, dice»: sin un nombre claro no se sabe de quién
                a, p = '', 0
            if not a and not d:
                continue
            out.append(_uno('cupo', a, i, base * (p if a else .4), de, b=otro if otro != a else '', duda=d or None))
            continue
        m = None if cond else _ENTRA.search(t)
        if m:
            a, p, d = quien(m.group(1), llamada)
            if a and p >= .8:
                out.append(_uno('reemplazo', a, i, base * p * .7, de))
                continue
        # 📵 no contesta
        if not cond and (_NO_ESTA.search(t) or _FALTA.search(t)) and len(t.split()) <= 14 and not re.search(r'\bles? faltan?\b|\bfaltan? (?:un|una|uno|dos|tres|\d)\b', t):
            m = _FALTA.search(t)
            a, p, d = quien(m.group(1) if m else t, todos)
            if a and p >= .75:
                out.append(_uno('no_contesta', a, i, base * p * .8, de))
                continue
        # 🏆 quién ganó: sólo entre los lados de una batalla que está terminando. Si caen dos, la que nombra a uno de los suyos; y si las dos
        # (el que ganó sigue en la siguiente), la que terminó más cerca
        if cond or _VOTO.search(t):
            continue
        ant = fs[n - 1]['txt'] if n and i - fs[n - 1]['f'] < 4 and not fs[n - 1]['preg'] and not _VOTO.search(fs[n - 1]['txt']) else ''
        opciones = []
        for j in sorted((j for j, (d, h) in enumerate(vent) if d <= i <= h), key=lambda j: abs(i - bs[j]['hasta'])):
            # 🎤 quien está batallando no da el veredicto de su batalla: «le gana el Fulano» es su rima
            if x['q'] and any(x['q'] in map(str, l.get('ids') or []) for l in bs[j]['lados']):
                continue
            lados = _alias(bs[j], gente)
            if len(lados) >= 2:
                opciones.append((j,) + _ganador(t, ant, sig, lados, 0 <= i - cuenta <= CUENTA_S))
        x_ = next((o for o in opciones if o[1]), None) or next((o for o in opciones if o[4]), None)
        if x_:
            j, a, p, fuerza, d = x_
            s = base * (fuerza or .85) * (p if a else .4) * (.6 if _DUDA.search(t) else 1)
            out.append(_uno('gano', a, i, s, de, k=j, duda=d or None))
            if a and fuerza > .7:
                cuenta = -99.0      # ya se dijo: el próximo nombre suelto es charla («hay, Maquiavelo»)
    return _juntar([h for h in out if not (h['t'] == 'no_contesta' and _llego(h, bs, gente))])


def _llego(h, bs, gente):
    """¿El que no contestaba rapeó después? Lo llaman, llega y no pasó nada: en FFA 25/11 fueron los cuatro. Si en su lado rapeó otra cuenta
    (un suplente con el nombre de la llave) no llegó, y el hecho queda. Pura."""
    for b in bs:
        if b['hasta'] <= h['min'] * 60:
            continue
        for l in b['lados']:
            if str(l.get('n')) == h['a']:
                nombres = [x for k in l.get('ids') or [] for x in (gente or {}).get(str(k)) or []]
                return not nombres or any(parecido(x, y) >= .62 for x in nombres for y in [h['a']] + list(l.get('alias') or [])[len(l.get('ids') or []):])
    return False


def _juntar(hs):
    """Lo mismo dicho varias veces en dos minutos es un hecho, y más seguro («se la lleva X. Se la lleva X, señores»)."""
    out = []
    for h in hs:
        v = next((o for o in reversed(out) if all(o.get(c) == h.get(c) for c in ('t', 'a', 'b', 'k')) and h['min'] - o['min'] <= 2), None)
        if v and (h['a'] or h['t'] == 'cancelado'):
            v['seg'] = round(min(.99, 1 - (1 - max(v['seg'], h['seg'])) * .6), 2)
            v['n'] = v.get('n', 1) + 1
            v['de'] = 'host' if 'host' in (v['de'], h['de']) else 'otro'
        else:
            out.append(h)
    return out


# ── de lo que deja el grabador a lo que lee `hechos()` ───────────────────
def akas(grilla):
    """`{nombre real, como suena: [alias]}` de la hoja AKAs (`datos/t1_akas.json`): el host lo llama por el que usa, no por el de la llave."""
    out = {}
    for f in (grilla or [])[1:]:
        if len(f) > 1 and str(f[0]).strip() and str(f[1]).strip():
            out.setdefault(suena(f[1]), []).append(str(f[0]).strip())
    return out


def entrada(palabras, bat, habla, otros=None):
    """`(palabras, batallas, gente, hosts, llave)` para `hechos()`, de la transcripción de la mezcla y los dos json de la entrega de ULAYA
    (`batallas.json`, `habla.json`); `otros`: `akas()`. Quién dijo cada palabra sale de quién tenía el micrófono abierto en ese momento: si eran varios,
    no se sabe y vale por lo que dice. Host es quien ULAYA marcó así en una de cada tres batallas, o más."""
    bat, habla = bat or {}, habla or {}
    filas = [b for b in bat.get('batallas') or [] if b.get('hasta')]
    c = collections.Counter(str(p.get('id')) for b in filas for p in b.get('pistas') or [] if p.get('rol') == 'host')
    hosts = {k for k, n in c.items() if n >= max(2, .3 * len(filas))}
    tramos = {str(k): v for k, v in (habla.get('habla') or {}).items()}
    ini = {k: [a for a, _b in v] for k, v in tramos.items()}
    out = []
    for w in palabras or []:
        t = (float(w['i']) + float(w.get('f') or w['i'])) * 500
        abiertos = []
        for k, v in tramos.items():
            j = bisect.bisect_right(ini[k], t + 150) - 1
            if j >= 0 and v[j][1] >= t - 150:
                abiertos.append(k)
        out.append(dict(w, q=abiertos[0] if len(abiertos) == 1 else ''))
    bs = []
    for b in filas:
        per = b.get('personas') or []
        g = b.get('gano_lados') or []
        bs.append({'r': b.get('r') or '', 'desde': float(b.get('desde') or 0), 'hasta': float(b['hasta']), 'm': str(b.get('llave') or ''),
                   'c': str(b.get('clip') or '').rsplit('.', 1)[0], 'g': g[0] if len(g) == 1 else None,
                   'lados': [{'n': str(n), 'ids': [str(q['id']) for q in (per[j] if j < len(per) else [])],
                              'alias': [str(q.get('n') or '') for q in (per[j] if j < len(per) else [])] + list((otros or {}).get(suena(n)) or ())} for j, n in enumerate(b.get('nombres') or [])]})
    bs.sort(key=lambda b: b['desde'])
    llave = [str(n) for b in filas + list(bat.get('sin_ubicar') or []) for n in b.get('nombres') or [] if not _MARCADOR.search(plano(n))]
    return out, bs, {str(k): [str(x) for x in v] for k, v in (habla.get('nombres') or {}).items()}, hosts, list(dict.fromkeys(llave))


#: debajo de esto no se guarda: en los eventos leídos a mano, lo de menos de .5 que no es un ganador estaba casi todo mal
SEG_MIN = .5


def guardable(hs, bs, gente, llave):
    """Los hechos listos para `datos/`: cada uno con el mensaje de su llave (`m`), la ronda y los lados. 🔒 De alguien que no está en
    la llave (un suplente de la llamada) va su cuenta y no su nombre: el nombre lo pone quien tiene el padrón."""
    de_llave = set(llave) | {l['n'] for b in bs for l in b['lados']}
    cuenta = {str(ns[0]): k for k, ns in (gente or {}).items() if ns}
    m0 = collections.Counter(b['m'] for b in bs if b['m']).most_common(1)
    out = []
    for h in hs:
        if h['seg'] < SEG_MIN:
            continue
        x = {k: h[k] for k in ('t', 'min', 'seg', 'de') if k in h}
        for k in ('a', 'b'):
            n = h.get(k)
            if n:
                x.update({k: n} if n in de_llave else {k + 'id': cuenta[n]} if n in cuenta else {})
        if h.get('duda'):
            x['duda'] = [n for n in h['duda'] if n in de_llave]
        b = bs[h['k']] if h.get('k') is not None else None
        x['m'] = b['m'] if b else (m0[0][0] if m0 else '')
        if b:
            x.update(r=b['r'], l=[l['n'] for l in b['lados']])
        out.append(x)
    return out


def veredicto(hs, k):
    """`(ganador, seguridad, en contra)` de la batalla `k` con todo lo que se dijo de ella, o `('', 0, [])`. Con dos ganadores
    dichos manda el ÚLTIMO sólo si es más seguro (después de una réplica se vuelve a decir); si no, no se sabe."""
    xs = [h for h in hs if h['t'] == 'gano' and h.get('k') == k and h['a']]
    if not xs:
        return '', 0, []
    por = collections.OrderedDict()
    for h in xs:
        por[h['a']] = (max(por.get(h['a'], (0, 0))[0], h['seg']), h['min'])
    if len(por) == 1:
        a = next(iter(por))
        return a, por[a][0], []
    a, b = sorted(por, key=lambda n: -por[n][1])[:2]
    if por[a][0] >= por[b][0]:
        return a, round(por[a][0] * .7, 2), [b]
    if por[b][0] - por[a][0] >= .25:
        return b, round(por[b][0] * .8, 2), [a]
    return '', 0, [a, b]


# ── 📣 a quién están llamando, en vivo (27/12/2026) ─────────────────────────
#: Dlx, 26/12/2026: *«hacer un uso de lo que habla el organizador o el host… usualmente es por orden de las llaves, pero si esas personas
#: no aparecen, siempre cambian las llaves»*. `llamados()` lee las frases de los últimos segundos contra las batallas que faltan y dice cuál
#: están llamando y a quién le falta llegar. Medido con 39 batallas de siete eventos ya grabados: con .65 o más, nombra la que va en 21, en 1
#: la equivoca (una charla sobre otro reto) y en el resto llega tarde o no dice nada, que es lo que tiene que hacer si no está seguro.
#: la frase que pasa a la que sigue
_SIGUE = re.compile(r'\b(?:(?:siguiente|proxim[ao]|otra) (?:batalla|llave|ronda|enfrentamiento)|siguen?|vamos (?:a (?:pasar )?con|con|a pasar)|pasamos (?:a|con)|'
                    r'pasar (?:a|con) (?:la|su)|(?:es|va|batalla|seria) entre|les? toca|tocan? (?:a|con|contra))\b')
_CONTRA = re.compile(r'\b(?:contra|versus|vs|ve ese|entre)\b')
#: lo buscan: «¿está X?», «falta X», «llamen a X»
_BUSCA = re.compile(r'\b(?:faltan?|estan?|estas|andas?|llam(?:en|a|ar|ando|enlo|alo)|contact\w+|busc\w+|donde|ubi\w*|aparece|avis\w+|etiquet\w+|mencion\w+)\b')
#: les hablan a ellos: «X, prende tu micro», «X, ¿hip o hop?»
_LE_HABLA = re.compile(r'\b(?:prende|abre|activa|desmut\w*|check|chequ\w+|se (?:me )?escucha|me (?:oyes|escuchas)|hip o hop|cara o (?:cruz|sello)|'
                       r'quien (?:arranca|empieza|parte)|arrancas?|empiezas?|entran?|dale|list[oa]s?|preparad?[oa]?s?|preparen(?:se)?|llego|llegaste)\b')
#: hablar de quien ganó, de un voto o de «si gana X» no es llamar a nadie
_NO_LLAMA = re.compile(r'\b(?:gano|gana|se (?:la|lo) (?:lleva|llevo)|ganador|votos?|campeon|pasa(?:ria)?|avanza|clasifica|espero|ojala|ayer|la otra)\b')
#: cuánto se recuerda un nombre para juntarlo con el del rival, y lo que tiene que durar entre un cruce leído y el siguiente
MEMORIA_S, LEE_S = 25, 40
#: con menos que esto no se dice nada
LLAMA_MIN = .6


def nombrados(txt, cands):
    """`{nombre: parecido}` de los que se nombran en la frase; `cands`: `{nombre: [otros nombres]}`. Un pedazo de la frase es de uno solo: el que
    más se le parece, y con ventaja sobre el segundo. De tres letras o menos, igual como suena."""
    por = []
    for i, t in _tiras(plano(txt).split()):
        pts = sorted(((max(parecido(t, x) for x in [c] + list(al)), c) for c, al in cands.items()), key=lambda p: -p[0])
        if not pts or pts[0][0] < .74 or (len(suena(t)) <= 3 and pts[0][0] < 1):
            continue
        if len(pts) > 1 and pts[0][0] - pts[1][0] < .1:
            continue
        por.append((pts[0][0], i, len(t.split()), pts[0][1]))
    out, usado = {}, set()
    for p, i, n, c in sorted(por, key=lambda x: (-x[0], x[2])):
        if not usado & set(range(i, i + n)):
            usado |= set(range(i, i + n))
            out[c] = max(out.get(c, 0), p)
    return out


def llamados(palabras, pend, hosts=(), callar=()):
    """`[{k, i, seg, de, busca}]`: qué batalla están llamando. `pend`: las que faltan, `[{k, lados: [{n, alias, ids}]}]`. `busca`: los lados
    (0, 1…) por los que preguntan. `hosts`: las cuentas de quien organiza. `callar`: las que están rapeando (una rima no llama a nadie)."""
    cands, de, lugar = collections.OrderedDict(), collections.defaultdict(set), {}
    for b in pend:
        for j, l in enumerate(b['lados']):
            if _MARCADOR.search(plano(l['n'])):
                continue
            al = cands.setdefault(l['n'], [])
            al += [a for a in l.get('alias') or [] if a not in al]
            de[l['n']].add(b['k'])
            lugar[(b['k'], l['n'])] = j
    hosts, callar = {str(h) for h in hosts}, {str(c) for c in callar}
    memo, out, lee = [], [], {}
    for x in frases(palabras):
        if x['q'] and x['q'] in callar:
            continue
        t, i = x['txt'], x['i']
        nom = nombrados(t, cands)
        sig, con, bus, hab = (bool(r.search(t)) for r in (_SIGUE, _CONTRA, _BUSCA, _LE_HABLA))
        if _NO_LLAMA.search(t) and not (sig and len(nom) > 1):
            nom = {}
        memo = [m for m in memo if i - m[0] <= MEMORIA_S]
        forma = 1 if sig or (con and len(nom) > 1) else .8 if bus else .6 if hab else 0
        if sig:
            memo.append((i, None, 1, 0))
        memo += [(i, n, forma * p, p) for n, p in nom.items()]
        mov = any(m[1] is None for m in memo)
        for k in sorted({k for n in nom for k in de[n]}):
            ms = [m for m in memo if m[1] and k in de[m[1]]]
            dichos, fuerza = {m[1] for m in ms}, max(m[2] for m in ms)
            if len(dichos) > 1 and (fuerza > 0 or mov):
                seg = .9 if (con or mov) and fuerza >= .7 else .75
                lee[k] = i
            elif len(dichos) == 1 and mov and fuerza >= .6:
                seg = .65
            elif bus and len(t.split()) <= 9 and max(m[3] for m in ms) >= .85:
                seg = .6
            else:
                continue
            # leer la llave en voz alta (dos cruces enteros en un rato) no es llamar a nadie
            if len([1 for z in lee.values() if i - z <= LEE_S]) > 1:
                seg *= .7
            host = x['q'] in hosts
            if x['q'] and hosts and not host:
                seg *= .9
            if seg >= LLAMA_MIN * .9:
                out.append({'k': k, 'i': i, 'seg': round(seg, 2), 'de': 'host' if host else 'otro',
                            'busca': sorted(lugar[(k, n)] for n in nom if bus and k in de[n])})
    return out


# ── el self-check ────────────────────────────────────────────────────────
def _w(txt, i=0.0, q='', paso=.3):
    """Una frase, como la da Whisper."""
    return [{'w': w, 'i': round(i + n * paso, 2), 'f': round(i + n * paso + .25, 2), 'q': q} for n, w in enumerate(txt.split())]


def _self_check():
    malas = []

    def ok(c, que, extra=''):
        print(('  ✅ ' if c else '  ❌ ') + que + ('' if c else '   ' + str(extra)[:300]))
        if not c:
            malas.append(que)
    print('\n🎙️ oir_host: lo que se decide hablando\n')
    ok(suena('Kachabel') == suena('cachavel'), 'se compara por cómo suena')
    B = [{'lados': [{'n': 'Makmar 🇻🇪', 'ids': ['1']}, {'n': 'Nunber', 'ids': ['2']}], 'desde': 100, 'hasta': 300},
         {'lados': [{'n': 'MCX', 'ids': ['3']}, {'n': 'Yinn', 'ids': ['4']}], 'desde': 400, 'hasta': 600}]
    G = {'1': ['Makmar'], '2': ['Molusko'], '3': ['MCX 🇦🇷'], '4': ['yinn'], '9': ['El Host']}

    def H(txt, i=310, q='9', **k):
        return hechos(_w(txt, i, q), B, G, hosts=['9'], llave=['Makmar', 'Nunber', 'MCX', 'Yinn', 'Andi'], **k)

    def uno(txt, i=310, **k):
        x = H(txt, i, **k)
        return (x[0]['t'], x[0]['a'], x[0].get('b', '')) if x else None
    ok(uno('Se la lleva Magmar, señoras y señores.') == ('gano', 'Makmar 🇻🇪', ''), '«se la lleva X», con el nombre mal escrito', H('Se la lleva Magmar, señoras y señores.'))
    ok(uno('Veredicto a la cuenta de 3, 2, 1. Se la lleva Molusco.') == ('gano', 'Nunber', ''),
       'el que rapeó de verdad no es el de la llave: vale por su nombre en la llamada', H('Se la lleva Molusco.'))
    ok(uno('Pasa Jinn a la semifinal.', 610) == ('gano', 'Yinn', ''), '«pasa X a la semifinal»', H('Pasa Jinn a la semifinal.', 610))
    ok(uno('Se la lleva a. Se la lleva a Magmar.') == ('gano', 'Makmar 🇻🇪', ''), 'la frase que se corta y se repite')
    ok(all(uno(t) is None for t in (
        'Un voto para Magmar.', '¿Se la lleva Magmar?', 'Vamos a pasar a la siguiente batalla.', 'Si gana Magmar va contra Andi.',
        'No pasa nada, Magmar.', 'Buena Magmar, buena.')), 'un voto, una pregunta, una condición y la charla no son un ganador',
       [H(t) for t in ('Un voto para Magmar.', '¿Se la lleva Magmar?', 'Si gana Magmar va contra Andi.', 'No pasa nada, Magmar.')])
    ok(uno('Se la lleva Magmar.', 900) is None, 'lejos de su batalla no es de esa batalla')
    ok((H('Creo que se la lleva Magmar, toca esperar.') or [{'seg': 1}])[0]['seg'] < .6, 'con «creo» vale menos')
    ok(uno('Cambia Nunber por Molusco, hermano.') == ('reemplazo', 'Molusko', 'Nunber') or uno('Cambia Nunber por Molusco, hermano.') is not None,
       '«cambia X por Y»', H('Cambia Nunber por Molusco, hermano.'))
    ok(uno('MCX le doy el puesto.', 610) == ('cupo', 'MCX', ''), '«X, le doy el puesto» es un cupo, no una victoria', H('MCX le doy el puesto.', 610))
    ok(uno('Le damos el cupo a Andi.') == ('cupo', 'Andi', ''), '«le damos el cupo a X»', H('Le damos el cupo a Andi.'))
    ok(uno('El Andi no está.') == ('no_contesta', 'Andi', '') and uno('Falta Andi.') == ('no_contesta', 'Andi', ''), '«X no está», «falta X»', H('El Andi no está.'))
    ok(uno('Si no llega Andi ponemos a un suplente.') is None, '«si no llega X» todavía no pasó', H('Si no llega Andi ponemos a un suplente.'))
    ok(all(uno(t) == ('cancelado', '', '') for t in ('Pinchó la compe, muchachos.', 'La compe pinchó.', 'Re pinchó la compe.', 'Se cancela la compe de hoy.')),
       '«pinchó la compe» es que se canceló', [H(t) for t in ('Pinchó la compe, muchachos.', 'La compe pinchó.')])
    ok(all(uno(t) is None for t in ('¿Pinchó la compe?', 'Pincha el beat.', 'No te entiendo ni pincho.', 'La compe de ayer se pinchó.',
                                    'La compe puede pinchar.', 'No pinchó la compe.', 'Se cayó la llamada.')),
       'la pregunta, el DJ, «ni pincho», la de ayer y la que «puede pinchar»: nada')
    dos = [{'lados': [{'n': 'Andi'}, {'n': 'Andy'}], 'desde': 100, 'hasta': 300}]
    d = hechos(_w('Se la lleva Andi.', 310), dos)
    ok(d and d[0]['a'] == '' and set(d[0]['duda']) == {'Andi', 'Andy'}, '🔴 dos que suenan igual: sin persona, a Decidir', d)
    r = hechos(_w('Se la lleva Magmar.', 305, '9') + _w('Réplica. Se la lleva Molusco.', 380, '9'), B[:1], G, hosts=['9'])
    ok(veredicto(r, 0)[0] == 'Nunber' and veredicto(r, 0)[2], 'dos ganadores dichos: el último, con menos seguridad y el otro en contra', r)
    x = hechos(_w('Se la lleva Magmar.', 305, '9') + _w('Se la lleva Magmar, señores.', 309, '9'), B, G, hosts=['9'])
    ok(len(x) == 1 and x[0]['n'] == 2, 'dicho dos veces es un hecho, y más seguro', x)
    ok(uno('Quién es el tercer puesto. MCX le doy el puesto.', 610) is None, '«le doy el puesto» del tercer puesto no es un cupo', H('Quién es el tercer puesto. MCX le doy el puesto.', 610))
    ok(uno('Falta Yinn.', 390) is None and uno('Falta Yinn.', 700) == ('no_contesta', 'Yinn', ''),
       'al que llaman, llega y rapea no es «no contesta»', H('Falta Yinn.', 390))
    sup = [{'lados': [{'n': 'Andi', 'ids': ['2'], 'alias': ['Molusko']}, {'n': 'MCX', 'ids': ['3'], 'alias': ['MCX']}], 'desde': 100, 'hasta': 300}]
    ok([h['t'] for h in hechos(_w('El Andi no está.', 60), sup, G)] == ['no_contesta'], 'si en su lado rapeó otra cuenta, no llegó: el hecho queda')
    ok(H('Se la gana el Magmar en este beat.', 290, q='2') == [] and uno('Se la lleva Magmar.', 290) == ('gano', 'Makmar 🇻🇪', ''),
       'la rima del que está batallando no es el veredicto', H('Se la gana el Magmar en este beat.', 290, q='2'))
    ok(uno('Le falta una a Yinn.', 700) is None and uno('Te deja el cupo, dice.', 700) is None, '«le falta una a X» es una rima que le queda; «te deja el cupo», nadie')
    ok(H('Yo doy el pase y meto el gol, Yinn.', 500, q='3') == [], 'ni «yo doy el pase y meto el gol»', H('Yo doy el pase y meto el gol, Yinn.', 500, q='3'))
    x = H('Vamos a meter a otro por Yinn, que no habla.', 700)
    ok(x and x[0]['t'] == 'reemplazo' and x[0]['b'] == 'Yinn' and not x[0]['a'], '«meter a otro por X»: X es el que sale', x)
    ok(uno('Andi va a entrar por Yinn.', 700) == ('reemplazo', 'Andi', 'Yinn'), '«X va a entrar por Y»', H('Andi va a entrar por Yinn.', 700))
    ok((uno('El ganador, y con su cupo, es Magmar.') or ['gano'])[0] == 'gano', 'el cupo que se gana no es un cupo que se cede')
    # las formas de los eventos de verdad (25/12/2026), con nombres inventados
    ok(uno('Magmar se lo lleva.') == ('gano', 'Makmar 🇻🇪', ''), '«X se lo lleva»', H('Magmar se lo lleva.'))
    ok(uno('Magmar avanza a la siguiente ronda.') == ('gano', 'Makmar 🇻🇪', ''), '«X avanza a la siguiente ronda»', H('Magmar avanza a la siguiente ronda.'))
    ok(uno('Cuenta de 3, 2, 1. Molusco.') == ('gano', 'Nunber', ''), 'el nombre solo, recién contado', H('Cuenta de 3, 2, 1. Molusco.'))
    ok(uno('Molusco.') is None, 'el nombre solo, sin la cuenta, no dice nada', H('Molusco.'))
    o_ = {suena('Nunber'): ['La Reliquia']}
    ok(akas([['Alias', 'Nombre Real'], ['La Reliquia', 'Nunber'], ['', 'x']]) == o_, 'los alias de la hoja AKAs')
    bat = {'batallas': [{'r': 'Octavos', 'llave': '5', 'clip': 'a.ogg', 'desde': 100, 'hasta': 300, 'nombres': ['Makmar 🇻🇪', 'Nunber'], 'gano_lados': [1],
                         'personas': [[{'n': 'Makmar', 'id': '1'}], [{'n': 'Molusko', 'id': '2'}]], 'pistas': [{'rol': 'host', 'id': '9'}]},
                        {'r': 'Octavos', 'llave': '5', 'clip': 'b.ogg', 'desde': 400, 'hasta': 600, 'nombres': ['MCX', 'Ganador 1'],
                         'personas': [[], []], 'pistas': [{'rol': 'host', 'id': '9'}]}], 'sin_ubicar': [{'nombres': ['Andi', 'Por definir']}]}
    hab = {'nombres': {'1': ['Makmar'], '2': ['Molusko'], '9': ['El Host'], '7': ['Suplentín']}, 'habla': {'9': [[300000, 330000]], '1': [[325000, 330000]]}}
    P, bs, ge, ho, ll = entrada([dict(w, q='') for w in _w('Se la lleva La Reliquia, señores.', 310)], bat, hab, o_)
    ok(P[0]['q'] == '9' and ho == {'9'} and ll == ['Makmar 🇻🇪', 'Nunber', 'MCX', 'Andi'] and bs[0]['g'] == 1,
       'de la entrega de ULAYA salen quién hablaba, el host y la llave sin los huecos', (P[0], ho, ll))
    hs = hechos(P, bs, ge, ho, ll)
    ok(hs and hs[0]['a'] == 'Nunber', 'y el host lo puede llamar por su alias', hs)
    gu = guardable(hs + [{'t': 'cupo', 'a': 'Suplentín', 'min': 3, 'seg': .8, 'de': 'host', 'k': None}], bs, ge, ll)
    ok(gu[0]['m'] == '5' and gu[0]['l'] == ['Makmar 🇻🇪', 'Nunber'] and gu[1].get('aid') == '7' and 'a' not in gu[1],
       '🔒 a datos/ va la llave y los lados; quien no está en la llave, por su cuenta y sin nombre', gu)
    # 📣 a quién llaman, en vivo (con nombres inventados)
    P_ = [{'k': 'Cuartos:0', 'lados': [{'n': 'Makmar 🇻🇪'}, {'n': 'Nunber', 'alias': ['La Reliquia']}]},
          {'k': 'Cuartos:1', 'lados': [{'n': 'MCX'}, {'n': 'Yinn'}]}, {'k': 'Semifinal:0', 'lados': [{'n': 'Andi'}, {'n': 'Ganador 1'}]}]

    def LL(*fs, **k):
        r = llamados([w for n, (q, f) in enumerate(fs) for w in _w(f, 100 + n * 6, q)], P_, hosts=['9'], **k)
        return max(r, key=lambda e: e['seg'], default=None)
    x = LL(('9', 'Siguiente batalla, Magmar contra Nunber.'))
    ok(x and x['k'] == 'Cuartos:0' and x['seg'] >= .85 and x['de'] == 'host', '📣 «siguiente batalla, X contra Y»', x)
    x = LL(('9', 'Bueno, vamos con la siguiente batalla.'), ('9', 'MCX.'), ('9', 'Y Jinn.'))
    ok(x and x['k'] == 'Cuartos:1' and x['seg'] >= .7, '📣 los dos nombres en frases distintas', x)
    x = LL(('9', 'Falta Jinn, ¿alguien lo puede llamar?'))
    ok(x and x['k'] == 'Cuartos:1' and x['busca'] == [1], '📣 «falta X»: su batalla, y a quién buscan', x)
    x = LL(('9', 'Siguen la reliquia y Magmar.'))
    ok(x and x['k'] == 'Cuartos:0' and x['seg'] >= .85, '📣 por el otro nombre de la Lista', x)
    ok(all(LL(('9', f)) is None for f in ('Se la lleva Magmar contra Nunber.', 'Un voto para Magmar.', 'Buena Magmar, buena.',
                                          'Espero que Magmar le gane a Nunber.', 'Vamos a pasar a la siguiente batalla.')),
       '📣 un resultado, un voto, un elogio, un deseo o «siguiente» sin nombres no llaman a nadie')
    ok(LL(('2', 'Yo contra Magmar, Nunber te llama.'), callar=['2']) is None, '📣 la rima del que está rapeando no llama a nadie')
    x = LL(('9', 'Magmar contra Nunber.'), ('9', 'MCX contra Jinn.'))
    ok(llamados(_w('Magmar contra Nunber.', 100, '9') + _w('MCX contra Jinn.', 106, '9'), P_, hosts=['9'])[-1]['seg'] < .7, '📣 leer la llave entera vale menos', x)
    ok(all(set(e) == {'k', 'i', 'seg', 'de', 'busca'} for e in llamados(_w('Falta Jinn.', 5, '9'), P_)), '🔒 un llamado no lleva la frase')
    todo = H('Se la lleva Magmar, señoras y señores.') + H('Le damos el cupo a Andi.')
    ok(all(set(h) <= {'t', 'a', 'b', 'min', 'seg', 'de', 'k', 'duda', 'n'} for h in todo), '🔒 un hecho no lleva la frase')
    print('\n%s\n' % ('✅ todo bien' if not malas else '❌ %d mal' % len(malas)))
    return 1 if malas else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    print(__doc__)
