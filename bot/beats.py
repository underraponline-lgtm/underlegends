# -*- coding: utf-8 -*-
"""🥁 QUÉ BEAT SONABA EN CADA BATALLA: su nombre, su productor y su link (19/12/2026).

Dlx: «en cada servidor hay un canal llamado beats; ahí los organizadores ponen los beats de los eventos, y los links y el nombre
ya aparecen… hay mucha información que puedes sacar». Para los videos por género, para dar crédito y para saber qué beats gustan.

    python bot/beats.py --auto              el self-check (sin red)
    python bot/beats.py --aplicar           lee lo nuevo de los canales, cruza con las grabaciones y lo guarda (beats.yml)
    python bot/beats.py --ver               la cobertura por servidor y por género de lo guardado (sólo cuentas)
    python bot/beats.py                     lo mismo que --aplicar, sin escribir y sin gastar IA

1. LEER (`leer()`): el canal de beats de cada socio se encuentra solo (`es_canal()`: por el nombre, en cualquier letra) y
   también el chat de cada sala de voz, que es donde más habla el bot de música. De cada canal, sólo lo de después del cursor; si
   no hay nada nuevo (`last_message_id`), ni se pide. `anuncio()` entiende a Jockie, BMO, MusicMan, Betty, Rythm y Pancake.
   El productor y el link de un beat de YouTube no los dice Jockie: salen de la vista previa del link que alguien pegó.
2. CRUZAR (`cruzar()`): el motor deja el guion de cada batalla en R2 (`motor/diag`): a qué hora fue y cuándo sonó la música.
   🔑 EL HILO ES EL BOT, NO EL CANAL: un bot de música está en una sola llamada por servidor, así que sus anuncios son de una sola
   sala aunque se los pidan desde otro canal. Cuál bot era: lo dice el guion (desde el 14/12); si no, el que anunció justo
   cuando la música arrancó, o el que habla en el chat de la sala que se grabó.
3. GÉNERO (`genero()`): las palabras del título. El de un beat de batalla («A vs B», FMS, Red Bull) casi nunca lo dice: va el tempo
   medido en la grabación. Lo demás, a la IA gratis (`IA_DIA` pedidos por día: el cupo es de todos).

🔒 De las personas no se guarda nada: ni quién lo pidió ni lo que escribió. Sólo pistas. Va a R2 con una clave que sólo calcula
quien tiene el token del bot, nunca a `datos/`, y el log dice cuántas. No escribe en Discord.

EL MOTOR lo importa de este checkout (`Banco`): `Banco().de_guion(guion)` → `[{i, f, t, n, a, u, d, g}]` (t: el título entero, n: el nombre solo), en segundos de esa batalla."""
import bisect
import collections
import concurrent.futures as futuros
import datetime as dt
import gzip
import hashlib
import html
import io
import json
import os
import re
import sys
import time
import unicodedata

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet'), BASE):
    if _p not in sys.path:
        sys.path.append(_p)

#: hasta dónde va la primera lectura, y cuánto se guarda una pista
DIAS_ATRAS, DIAS_GUARDA = 35, 120
PAGINAS = 60                                             # de 100 mensajes, por canal y corrida
GENEROS = ('boom bap', 'trap', 'drill', 'reggae', 'latino', 'electronica', 'funk', 'otro')
IA_DIA, IA_LOTE, IA_RESERVA = 5, 60, 30
BUSCAR_TOPE = 40                                         # links que se buscan por corrida
#: cuánto antes (o después) de que arranque la música sale su anuncio. Medido el 19/12/2026 en 206 arranques de bots que el guion
#: nombra: 168 entre 1 s después y 6 s antes; el resto, un beat en pausa que siguió
ANTES_S, DESPUES_S = 6.0, 1.5
#: sin un anuncio más nuevo ni un «me voy», una pista se da por la que sigue sonando hasta este rato después (pausas incluidas)
SIGUE_S = 15 * 60
#: cada cuánto se mira en qué otros canales de texto habla un bot de música
MIRAR_DIAS = 7
SUENA_MIN = 5.0                                          # menos que esto en la batalla no es «el beat de la batalla»


# ── lo puro: leer un mensaje ─────────────────────────────────────────────
def plano(s):
    """En minúsculas, sin tildes ni letras de adorno («𝑩𝑬𝑨𝑻𝑺» es «beats»), con un espacio entre palabras."""
    x = unicodedata.normalize('NFKD', str(s or '')).lower()
    return ' '.join(re.sub(r'[^a-z0-9ñ]+', ' ', ''.join(c for c in x if not unicodedata.combining(c))).split())


def es_canal(nombre):
    """¿Es un canal de texto de beats? Por las palabras del nombre, en cualquier letra («ʙᴇᴀᴛꜱ» también). Pura."""
    import letras
    return any(re.search(r'\bbeats?\b|\binstrumental(es)?\b|\bjockie\b|\bmusica\b|\bmusic\b', plano(n)) for n in (nombre, letras.limpio(nombre)))


def limpio(t):
    """El título como se muestra: sin las barras de Discord, sin asteriscos y sin el «[FREE]» del principio."""
    t = re.sub(r'\\([\\|*_~`\[\]()<>#-])', r'\1', html.unescape(str(t or ''))).replace('［', '[').replace('］', ']')
    t = re.sub(r'\*\*|\s+', lambda m: '' if m.group(0) == '**' else ' ', t).strip()
    return re.sub(r'^(?:[\[(]\s*(?:free|uso libre)[^\])]*[\])]|free\b\s*[-|:]?)\s*', '', t, flags=re.I).strip(' -|') or t


def clave(t):
    """La misma pista escrita por otro bot: el título sin signos, sin «free» ni «prod by»."""
    return re.sub(r'\b(free|sold|official|uso libre|for profit|non profit)\b|\s', '', plano(limpio(t)))[:90]


def segundos(x):
    """«04:56» o «00:05:01» → 296, 301. 0 si no es una duración."""
    m = re.fullmatch(r'(?:(\d+):)?(\d{1,2}):(\d{2})', str(x or '').strip())
    return int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) if m else 0


_MARCA = r'(?:started playing|now playing:?|reproduciendo|sonando ahora:?)'
_RX_LINK = re.compile(_MARCA + r'\s*\[(.+)\]\((https?://[^\s)]+)', re.I | re.S)
_RX_NEGRITA = re.compile(_MARCA + r'\s*\*\*(.+?)\*\*(?:\s*(?:\*\*)?\s*by\s*(?:\*\*)?\s*\*\*(.+?)\*\*)?\s*$', re.I | re.S)
_RX_RYTHM = re.compile(r'now playing:\s*`([^`]+)`', re.I)
#: cuando el bot se va o se queda sin nada: lo último que anunció ya no suena
_RX_FIN = re.compile(r'no tracks have been playing|no one has been listening|kicked from the voice|session over|^left <#|stopped playing', re.I)


def _util(u):
    return '' if not u or re.search(r'bmo\.bot|bmo\.gg|discord', u) else u


def _de_otro(texto):
    """«Canal - Título», como lo escribe BMO → (título, canal)."""
    a, sep, b = texto.partition(' - ')
    if not sep:
        return texto, ''
    return (b[8:] if b.startswith('Topic - ') else b), a


def anuncio(m):
    """Lo que dice un mensaje de un bot de música. `{'que': 'pista', t, a, u, d}` si arrancó una; `'dato'` si habla de una que no
    arrancó recién (la cola, «qué suena»: sirve para el link y la duración); `'fin'` si se fue. None si no es nada. Pura."""
    if not (m.get('author') or {}).get('bot'):
        return None
    for e in m.get('embeds') or []:
        tit, d = e.get('title') or '', e.get('description') or ''
        campos = {str(f.get('name')): str(f.get('value') or '') for f in e.get('fields') or []}
        cab = (e.get('author') or {}).get('name') or ''
        dato = campos.get('Playing') or campos.get('Track')
        if dato:                                         # Jockie: «Now Playing ♪» y «Added Track»
            x = re.search(r'\[\*\*(.+?)\*\*[^\]]*\]\((https?://[^\s)]+)', dato)
            t, u = (x.group(1), x.group(2)) if x else (dato, '')
            t, _, a = re.sub(r'\*\*', '', t).partition(' by ') if ' by ' in dato and '** **by' in dato else (t, '', '')
            return {'que': 'dato', 't': limpio(t), 'a': a.strip(), 'u': _util(u),
                    'd': segundos(campos.get('Length') or campos.get('Track Length'))}
        if tit.strip().lower() == 'now playing':         # MusicMan y Pancake
            x = re.search(r'\((https?://[^\s)]+)', d)
            t = re.sub(r'\[?listen here.*', '', d, flags=re.I | re.S).split('\n')[0]
            t = re.sub(r'^\[(.+)\]\(https?:.*$', r'\1', t.strip())
            return {'que': 'pista', 't': limpio(t), 'a': '', 'u': _util(x.group(1) if x else ''), 'd': segundos(campos.get('Duration'))} if limpio(t) else None
        x = _RX_LINK.search(d)
        if x:
            t, u = x.group(1), _util(x.group(2))
            if 'bmo.' in x.group(2):
                t, a = _de_otro(limpio(t))
            else:
                y = re.match(r'\*\*(.+?)\*\*\s*(?:\*\*by\*\*\s*\*\*(.+?)\*\*)?\s*$', t, re.S)
                t, a = (y.group(1), y.group(2) or '') if y else (t, '')
            return {'que': 'pista', 't': limpio(t), 'a': limpio(a), 'u': u, 'd': 0}
        x = _RX_NEGRITA.search(d)
        if x:
            return {'que': 'pista', 't': limpio(x.group(1)), 'a': limpio(x.group(2) or ''), 'u': '', 'd': 0}
        if _RX_FIN.search(d) or _RX_FIN.search(tit) or _RX_FIN.search(cab):
            return {'que': 'fin'}
    c = m.get('content') or ''
    x = _RX_RYTHM.search(c)
    if x:
        t, _, a = x.group(1).rpartition(' - ')
        return {'que': 'pista', 't': limpio(t or a), 'a': a.strip() if t else '', 'u': '', 'd': 0}
    return {'que': 'fin'} if _RX_FIN.search(c) else None


def id_youtube(u):
    m = re.search(r'(?:youtu\.be/|youtube\.com/(?:watch\?(?:[^\s#]*&)?v=|shorts/|embed/))([\w-]{11})(?![\w-])', str(u or ''))
    return m.group(1) if m else ''


def links(m):
    """Los temas de YouTube de un mensaje: `[(id, título, canal)]` de su vista previa; sin vista previa, el título va vacío. Del
    texto no se toma nada más. Pura."""
    out = {}
    for e in m.get('embeds') or []:
        i = id_youtube(e.get('url'))
        if i and e.get('type') == 'video' and e.get('title'):
            out[i] = (i, html.unescape(e['title']), ((e.get('author') or {}).get('name') or ''))
    if not (m.get('author') or {}).get('bot'):
        for u in re.findall(r'https?://\S+', m.get('content') or ''):
            i = id_youtube(u)
            if i and i not in out:
                out[i] = (i, '', '')
    return list(out.values())


def mismo(titulo, visto):
    """¿El título que anunció el bot es el de esa vista previa? Discord la corta en «…». Pura."""
    corto = re.search(r'(\.\.\.|…)\s*$', visto or '')
    a, b = clave(titulo), clave(re.sub(r'(\.\.\.|…)\s*$', '', visto or ''))
    return bool(a and b) and (a == b or (bool(corto) and len(b) >= 18 and a.startswith(b)))


# ── lo puro: el género ───────────────────────────────────────────────────
#: en orden: gana la primera. «reggaetón» antes que «reggae», «dance» nunca por «dancehall»
PALABRAS = (
    ('latino', r'\breg+a?eton|reggaet|\bdembow|\bperreo|\bcumbia|\bsalsa\b|\bbachata|\bmerengue|\bbolero|\bcorridos?\b|\bguaracha|\brkt\b|\bturreo|\blatin[oa]?s?\b|\bbellak|\bbad bunny|\bmyke towers|\bduki\b'),
    ('reggae', r'\breggae|\bregue\b|\bdancehall|\bragga|\broots\b|\bska\b|\brub a dub'),
    ('drill', r'\bdrill'),
    ('electronica', r'\b(deep|tech|afro|uk|acid|bass|electro|progressive|chicago|hip) ?house\b|\bhouse (beat|type|music|instrumental)|\btechno\b|\bedm\b|\belectr(o|onica|onic)\b|\bdance\b|\bjersey|\bgarage\b|\bafro ?beats?\b|\bamapiano|\bdrum (and|n) bass|\bdnb\b|\bjungle\b|\bdubstep|\btrance\b|\bbaile funk|\bbrazilian funk|\bfunk brasil|\bdisco\b|\bbailable'),
    ('boom bap', r'\bboom ?bap|\bboombap|\bbumbap|\bgriselda|\bwestside gunn|\bold ?school|\boldskool|\b90 ?s\b|\b90er|\bgolden era|\bwu ?tang|\bmobb deep|\bnas\b|\bmf doom|\balchemist\b|\bj dilla|\bdilla\b|\bbig ?l\b|\bconway|\bbenny the butcher|\bdj premier|\bpremier type|\bjazz(y| rap| hop)?\b|\blo ?fi\b|\bnotorious|\b2pac|\btupac|\beast coast|\bunderground (hip|rap|boom)|\bjoey bada|\bdrumless|\brakim|\bgang ?starr|\bsampled\b'),
    ('funk', r'\bfunk|\bg ?funk|\bwest ?coast|\bsnoop|\bdr dre'),
    ('trap', r'\btrap|\b808s?\b|\brage (beat|type)|\bpluggn?b?\b|\bdetroit|\btravis scott|\bmetro boomin|\byeat|\bplayboi carti|\bken carson|\bkendrick|\bdrake|\b21 savage|\bmigos|\bfuture type|\bgunna|\blil \w+ type|\btrippie|\bj ?i ?d\b|\bbaby keem|\bhard type|\bphonk|\bmemphis|\bgangsta'),
)


def de_batalla(titulo):
    return bool(re.search(r'\bvs\b|\bred ?bull\b|\bfms\b|\bgod level\b', plano(titulo)))


def tempo(golpes, i, f):
    """Los golpes por minuto de ese pedazo, o 0 si hay pocos para decirlo. Pura."""
    d = sorted(b - a for a, b in zip(golpes, golpes[1:]) if i <= a < f and .25 < b - a < 1.2)
    return round(60 / d[len(d) // 2]) if len(d) >= 20 else 0


def genero(titulo, bpm=0):
    """El género que dice el título, o '' si no dice. `bpm`, el medido: en un beat de batalla, de 78 a 102 es boom bap (medido el
    19/12/2026: ahí caen 97 de 128, igual que los que sí lo dicen); con otro tempo no se adivina. Pura."""
    p = plano(re.sub(r'&', ' and ', titulo))
    g = next((g for g, rx in PALABRAS if re.search(rx, p)), '')
    m = re.search(r'\b(\d{2,3}) ?bpm\b', p)
    return g or ('boom bap' if de_batalla(titulo) and 78 <= int(m.group(1) if m else bpm) <= 102 else '')


# ── lo puro: de quién es ─────────────────────────────────────────────────
#: los que hacen beats de batalla, además de los de `datos/beatmakers.json`: los canales que suben el beat de una batalla casi nunca son
#: de quien lo hizo («SNK vs REVERSE | BEAT 2: ZURNA de BAGHIRA», subido por Dj Master)
PRODUCTORES = ('Baghira', 'DJ Sonicko', 'Alcazone', 'Nerso & Verse', 'Jbeat', 'Gradozero', 'Katsuro', 'Yunflex', 'Pacobeats', 'DJ Affair',
               'DJ Stuart', 'Nexubeats', 'Danny Brasco', 'Zornbeats', 'Chalobeatz', 'Niksonbeats', 'Nikson', 'Enfabeats', 'Oker Beatz', 'Akup',
               'Tecnics Beatz', 'Vazone', 'Hueco Prods', 'Desapercibeats', 'Zkrach', 'RST Beats', 'Satiorbeats', 'Isaias', 'DJ Teaz',
               'DJ Verse', 'Focuz', 'Beatmosferah', 'Reconoced Beats', 'Eznar', 'Verse', 'Nerso', 'Vshe')
_CONOCIDOS = []


def conocidos():
    if not _CONOCIDOS:
        try:
            with io.open(os.path.join(BASE, 'datos', 'beatmakers.json'), encoding='utf-8') as f:
                suyos = tuple(x['nombre'] for x in json.load(f)['beatmakers'])
        except (OSError, ValueError, KeyError):
            suyos = ()
        vistos = {}
        for n in suyos + PRODUCTORES:
            k = re.sub(r'\band\b|\by\b', ' ', plano(n.replace('&', ' '))).split()
            vistos.setdefault(' '.join(k), n)
        _CONOCIDOS.extend(sorted(vistos.items(), key=lambda x: -len(x[0])))
    return _CONOCIDOS


def productor(titulo, canal=''):
    """A quién se le da el crédito: lo que dice el título («Prod. X», un beatmaker conocido) y, si no dice, el canal que lo subió. El beat
    de una batalla («A vs B») que subió un canal cualquiera queda sin productor: antes nadie que el equivocado. Pura."""
    m = re.search(r'\bprod(?:uced)?\.?\s*(?:by|por)?\.?\s*[:.]?\s*([^|\[\]()/•~"“”]{2,40})', titulo or '', re.I)
    if m and plano(m.group(1)) and not m.group(1).startswith('@'):
        return m.group(1).strip(' -·.')
    q = ' %s ' % ' '.join(re.sub(r'\band\b|\by\b', ' ', plano(str(titulo or '').replace('&', ' '))).split())
    out = []
    for k, n in conocidos():
        if ' %s ' % k in q:
            out.append((q.index(' %s ' % k), n))
            q = q.replace(' %s ' % k, ' ' + '_' * len(k) + ' ')
    if out:
        return ' y '.join(n for _i, n in sorted(out)[:2])
    # «BEAT 3: UNGA LUNGA de PACHAONEBEATS (Resubido)» · «ARKEON - WARZONE | FMS BEATS VOL 8» (así los titula su canal)
    m = re.search(r'\bBEAT\b[^|:]*:[^|]*? de ([^|(\[]{3,30}?)\s*(?:[|(\[]|$)', titulo or '') or \
        (re.match(r'([^|]{3,30}?) - [^|]+\|.*\bFMS BEATS\b', titulo or '') if ' vs ' not in (titulo or '').split('|')[0].lower() else None)
    if m:
        return m.group(1).strip()
    canal = re.sub(r'\s*-\s*Topic$', '', canal or '').strip()
    return canal if not de_batalla(titulo) or (plano(canal) and plano(canal) in plano(titulo)) else ''


def nombre_corto(titulo, prod=''):
    """El nombre del beat solo, para el crédito: «GAZIR vs NEKROOS | BEAT 2: REAL de JBEAT» es «REAL»; sin eso, el título sin los pedazos que
    sólo nombran el torneo de donde salió. Pura."""
    ps = [x.strip() for x in re.split(r'\|+|//| / ', titulo or '') if x.strip()]
    if len(ps) < 2 and not de_batalla(titulo):
        return titulo
    llano = lambda x: plano(x).replace(' ', '')                          # noqa: E731
    p1 = llano(prod.split(' y ')[0])
    for x in ps if p1 else ():
        y = re.sub(r'^\W*(?:\d\w* )?BEAT \w{1,2}\s*:\s*', '', x, flags=re.I)
        if p1 not in llano(y):
            continue
        for sep in (r'\s*:\s+', r'\s+de\s+', r'\s+[-–]\s+'):
            q = [z.strip(' "“”') for z in re.split(sep, y, maxsplit=1)]
            otro = [z for z in q if p1 not in llano(z)] if len(q) == 2 else []
            if otro and len(otro) < 2:
                z = re.sub(r'\s*[(\[].*', '', otro[0]).strip(' "“”-')
                if len(z) > 1 and not re.search(r'\bvs\b|instrumental|\bbattles?\b', plano(z)):
                    return z
    quedan = [x for x in ps if not re.search(r'\bred ?bull\b|\bfms\b|\burban roosters\b|^instrumental\b.{0,12}$', plano(x))]
    return ' | '.join(quedan) or titulo


# ── lo puro: cruzar ──────────────────────────────────────────────────────
def _ms(iso):
    try:
        return int(dt.datetime.fromisoformat(str(iso).replace('Z', '+00:00')).timestamp() * 1000)
    except ValueError:
        return 0


def de_guion(G):
    """Una batalla, de su `guion.json`: `{g, rec, t, dur, mus, bot, ll, clip}` (t: cuándo arrancó, en ms), o None. Pura."""
    b = (G or {}).get('batalla') or {}
    rec = _ms(b.get('_inicio'))
    if not b.get('_servidor') or not rec or b.get('desde') is None:
        return None
    reloj = b.get('reloj') or []
    t = int(reloj[0]) if reloj and reloj[0] else int(rec + float(b['desde']) * 1000)
    bots = [str(p.get('id')) for p in b.get('pistas') or [] if p.get('rol') == 'beat' and not p.get('por_mic')]
    return {'g': str(b['_servidor']), 'rec': rec, 't': t, 'dur': float(G.get('dur') or float(b.get('hasta') or 0) - float(b['desde'])),
            'mus': G.get('musica'), 'bot': bots[0] if bots else '', 'll': str(b.get('llave') or ''),
            'mic': any(p.get('rol') == 'beat' and p.get('por_mic') for p in b.get('pistas') or []),
            'clip': re.sub(r'\.ogg$', '', str(b.get('clip') or ''))}


def id_batalla(x):
    """El nombre de una batalla, igual en todas las corridas del motor: el servidor y el segundo en que arrancó."""
    return '%s@%d' % (x['g'], round(x['t'] / 1000))


def _alineados(x, T):
    """Cuántos arranques de música de la batalla tienen un anuncio de ese bot al lado."""
    n = 0
    for a, _z in x['mus'] or []:
        if a < 1:
            continue
        q = x['t'] + a * 1000
        k = bisect.bisect_left(T, q - ANTES_S * 1000)
        n += k < len(T) and T[k] <= q + DESPUES_S * 1000
    return n


def elegir_bot(xs, hilos, sala=''):
    """Qué bot ponía los beats en una grabación. `xs`: sus batallas; `hilos`: `{bot: [[t, canal, clave o ''], …]}` del servidor,
    en orden; `sala`: el canal de voz que se grabó. `(bot, cómo)`: 'arranque' · 'sala' · 'unico' · ''. Pura.
    ⚠️ Una coincidencia suelta no alcanza (SGR, 11/12: el bot del cypher de al lado cayó justo una vez de diez): tiene que
    estar al lado de un arranque de cada cuatro. El que de verdad ponía los beats está al lado de casi todos."""
    a, z = min(x['t'] for x in xs) - 20 * 60000, max(x['t'] + x['dur'] * 1000 for x in xs)
    S, pts = sum(1 for x in xs for m in x['mus'] or [] if m[0] >= 1), []
    for bot, L in hilos.items():
        T = [f[0] for f in L if f[2]]
        n = sum(_alineados(x, T) for x in xs)
        en_sala = sum(1 for f in L if f[2] and f[1] == sala and a <= f[0] <= z) if sala else 0
        pts.append((n if n * 4 >= S else 0, en_sala, sum(1 for t in T if a <= t <= z), bot))
    pts = sorted((p for p in pts if p[2]), reverse=True)
    if not pts:
        return '', ''
    n, en_sala, _c, bot = pts[0]
    otro = pts[1] if len(pts) > 1 else (0, 0, 0, '')
    if n and (n > otro[0] or en_sala > otro[1]):
        return bot, 'arranque'
    if S >= 4:                                           # se sabe cuándo arrancó la música y ningún bot coincide: la hora no es de fiar
        return '', ''
    s = sorted(pts, key=lambda p: -p[1])
    if s[0][1] and (len(s) < 2 or s[0][1] >= 2 * s[1][1]):
        return s[0][3], 'sala'
    if len(pts) == 1 and any(x['mus'] for x in xs):
        return bot, 'unico'
    return '', ''


def pistas_de(x, hilo):
    """`[[i, f, clave]]`: las pistas de una batalla en orden, con sus segundos. `hilo`: lo de `elegir_bot()`, de ese bot. Pura."""
    ini, fin = x['t'], x['t'] + x['dur'] * 1000
    T = [f[0] for f in hilo]
    k = bisect.bisect_right(T, ini + 500) - 1
    filas = []
    if k >= 0 and hilo[k][2] and ini - hilo[k][0] <= SIGUE_S * 1000:
        filas.append([0.0, hilo[k][2]])
    filas += [[(f[0] - ini) / 1000, f[2]] for f in hilo[k + 1:] if f[0] < fin]
    mus = x['mus'] if x['mus'] is not None else [[0, x['dur']]]
    out = []
    for j, (a, c) in enumerate(filas):
        z = filas[j + 1][0] if j + 1 < len(filas) else x['dur']
        # el anuncio llega un instante antes o después que el sonido: manda la música del guion
        cerca = [m[0] for m in mus if a > 0 and -DESPUES_S <= m[0] - a <= ANTES_S]
        a2 = min(cerca, key=lambda q: abs(q - a)) if cerca else a
        tr = [[max(a2, m[0]), min(z, m[1])] for m in mus if min(z, m[1]) - max(a2, m[0]) > 0]
        if not c or sum(q - p for p, q in tr) < SUENA_MIN:
            continue
        if out and out[-1][2] == c:
            out[-1][1] = round(tr[-1][1], 1)
        else:
            out.append([round(tr[0][0], 1), round(tr[-1][1], 1), c])
    return out


def cruzar(batallas, hilos, salas=None):
    """`{id: [cómo, [[i, f, clave]]]}`. `hilos`: `{servidor de Discord: {bot: filas}}`; `salas`: `{'guild@minuto': canal}`. Pura."""
    grupos = collections.defaultdict(list)
    for x in batallas:
        grupos[x['g'], x['rec']].append(x)
    out = {}
    for (g, rec), xs in grupos.items():
        H = hilos.get(g) or {}
        sala = sala_de(g, rec, salas or {})
        propio = collections.Counter(x['bot'] for x in xs if x['bot'])
        bot, como = elegir_bot(xs, H, sala)
        for x in xs:
            b, c = (x['bot'], 'guion') if x['bot'] else (propio.most_common(1)[0][0], 'guion') if propio else (bot, como)
            P = pistas_de(x, H.get(b) or []) if b and x['mus'] != [] else []
            if not P and x['mus'] and not x['bot']:      # en ésta puso otro bot: el que anunció justo en sus arranques
                b2, c2 = elegir_bot([x], H)
                P, c = (pistas_de(x, H[b2]), c2) if c2 == 'arranque' else (P, c)
            out[id_batalla(x)] = [c if P else 'sin musica' if x['mus'] == [] else 'por micro' if x['mic'] else '', P]
    return out


def sala_de(g, rec, salas):
    """El canal de voz que se grabó: la entrega de Logs de ese servidor que arrancó a la misma hora (su encabezado no dice segundos)."""
    m = rec // 60000
    return next((salas['%s@%d' % (g, m + d)] for d in (0, -1, 1) if '%s@%d' % (g, m + d) in salas), '')


def hilos_de(pistas):
    """`{bot: [[t, canal, clave]]}` de las filas guardadas `[t, bot, canal, clave]` de un servidor, en orden. Pura."""
    H = collections.defaultdict(list)
    for t, bot, canal, c in pistas:
        H[bot].append([t, canal, c])
    return {b: sorted(L) for b, L in H.items()}


# ── R2 ───────────────────────────────────────────────────────────────────
def prefijo(token):
    """`beats/<32 hex>/`, o '' sin token: nunca se escribe en un lugar adivinable."""
    return 'beats/%s/' % hashlib.sha256(('lg-beats:' + token).encode('utf-8')).hexdigest()[:32] if token else ''


class Guarda:
    def __init__(self):
        import subir_cartas as SC
        self.api, self.s, self.pre = SC.API + '/objects/', SC.sesion(), prefijo(SC.env('DISCORD_TOKEN'))
        self.pesa = 0

    def leer(self, n):
        r = self.s.get(self.api + self.pre + n + '.json.gz', timeout=60)
        if r.status_code == 404:
            return {}
        if r.status_code != 200:                         # ⚠️ sin saber qué había, no se escribe encima
            raise RuntimeError('R2 contestó %d' % r.status_code)
        return json.loads(gzip.decompress(r.content).decode('utf-8'))

    def poner(self, n, d):
        x = gzip.compress(json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), mtime=0)
        self.pesa += len(x)
        r = self.s.put(self.api + self.pre + n + '.json.gz', data=x, timeout=120,
                       headers={'Content-Type': 'application/gzip', 'Cache-Control': 'private, no-store'})
        if not r.ok:
            raise RuntimeError('R2 contestó %d' % r.status_code)


# ── Discord ──────────────────────────────────────────────────────────────
def socios():
    """`{servidor de Discord: sigla}` de todos los que la Liga conoce."""
    with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
        return {str(v['guild_id']): k for k, v in json.load(f)['servidores'].items() if v.get('guild_id')}


def canales(s, g, otros=()):
    """`(los canales que hay que leer, por qué no)` de un servidor: los de texto con nombre de beats (y `otros`, donde se vio hablar
    a un bot de música) y el chat de cada sala."""
    import chats as C
    r = C._get(s, '%s/guilds/%s/channels' % (C.API, g))
    if r is None or r.status_code != 200:
        return [], 'sin acceso'
    return [c for c in r.json() or [] if c.get('last_message_id') and (c['type'] in (2, 13) or (c['type'] in (0, 5) and (c['id'] in otros or es_canal(c['name']))))], ''


def descubrir(s, guilds):
    """Los canales de texto sin nombre de beats donde un bot de música anuncia («borrador», en FDS). Uno por uno, sus últimos 100
    mensajes: una vez por semana."""
    import chats as C
    hace, cs = int(C._snow((time.time() - 30 * 86400) * 1000)), []

    def uno(c):
        r = C._get(s, '%s/channels/%s/messages' % (C.API, c), params={'limit': 100})
        return c if r is not None and r.status_code == 200 and sum((anuncio(m) or {}).get('que') == 'pista' for m in r.json() or []) >= 2 else None
    for g in guilds:
        r = C._get(s, '%s/guilds/%s/channels' % (C.API, g))
        if r is not None and r.status_code == 200:
            cs += [c['id'] for c in r.json() or [] if c['type'] == 0 and int(c.get('last_message_id') or 0) > hace and not es_canal(c['name'])]
    with futuros.ThreadPoolExecutor(4) as ex:
        return sorted(c for c in ex.map(uno, cs) if c)


def leer_canal(s, canal, desde):
    """`(filas [t, bot, canal, clave], catálogo, links, último id)` de lo que hay después de `desde`."""
    import chats as C
    filas, cat, vistos, ult = [], {}, [], int(desde)
    for _ in range(PAGINAS):
        r = C._get(s, '%s/channels/%s/messages' % (C.API, canal), params={'limit': 100, 'after': str(ult)})
        if r is None or r.status_code != 200:
            break
        ms = sorted(r.json() or [], key=lambda m: int(m['id']))
        for m in ms:
            t = C._ms(m['id'])
            vistos += [(t,) + x for x in links(m)]
            x = anuncio(m)
            if not x:
                continue
            k = clave(x['t']) if x['que'] != 'fin' else ''
            if k:
                sumar(cat, k, x)
            if x['que'] == 'fin' or (x['que'] == 'pista' and k):
                filas.append([t, str(m['author']['id']), str(canal), k])
        ult = int(ms[-1]['id']) if ms else ult
        if len(ms) < 100:
            break
    return filas, cat, vistos, str(ult)


def sumar(cat, k, x):
    """Una pista al catálogo: lo que ya se sabía no se pisa."""
    y = cat.setdefault(k, {'t': x.get('t') or ''})
    for c in ('a', 'u', 'd', 'g', 'bpm'):
        if x.get(c) and not y.get(c):
            y[c] = x[c]


def atar_links(filas, cat, vistos):
    """El productor y el link, de las vistas previas pegadas en ese servidor hasta 3 h antes o 5 min después. Devuelve los IDs sin
    vista previa que estaban cerca de una pista sin link (para preguntarle a YouTube cómo se llaman). Pura sobre `cat`."""
    con = [(t, i, n, a) for t, i, n, a in sorted(vistos) if n]
    sin = [(t, i) for t, i, n, _a in sorted(vistos) if not n]
    T, preguntar = [x[0] for x in con], set()
    for t, _b, _c, k in filas:
        y = cat.get(k)
        if not k or not y or y.get('u') and y.get('a'):
            continue
        for j in range(bisect.bisect_left(T, t - 3 * 3600000), bisect.bisect_right(T, t + 300000)):
            if mismo(y['t'], con[j][2]):
                sumar(cat, k, {'a': con[j][3], 'u': 'https://youtu.be/' + con[j][1]})
                break
        else:
            preguntar |= {i for t2, i in sin if -120000 <= t - t2 <= 3 * 3600000}
    return preguntar


def leer(s, cursor, guilds, apagado=lambda g: False, otros=(), desde_ms=None):
    """Lo nuevo de esos servidores: `(filas por servidor, catálogo, cursores, {servidor: por qué no se leyó}, pedidos)`."""
    import chats as C
    base = C._snow(desde_ms or int((time.time() - DIAS_ATRAS * 86400) * 1000))
    out, cat, cur, sin, pedir = collections.defaultdict(list), {}, dict(cursor), {}, []
    with futuros.ThreadPoolExecutor(4) as ex:
        def uno(g):
            return g, ([], 'apagado en su panel') if apagado(g) else canales(s, g, otros)
        for g, (cs, porque) in ex.map(uno, guilds):
            if porque or not cs:
                sin[g] = porque or 'sin canales'
            pedir += [(g, c['id']) for c in cs if int(c['last_message_id']) > int(cur.get(c['id']) or base)]
        vistos = collections.defaultdict(list)
        for (g, c), (f, k, v, u) in zip(pedir, ex.map(lambda p: leer_canal(s, p[1], cur.get(p[1]) or base), pedir)):
            out[g] += f
            vistos[g] += v
            cur[c] = u
            for q, y in k.items():
                sumar(cat, q, y)
    faltan = set()
    for g in out:
        faltan |= atar_links(out[g], cat, vistos[g])
    for g, v in _oembed(sorted(faltan)[:BUSCAR_TOPE * 3], vistos).items():
        atar_links(out[g], cat, v)
    return out, cat, cur, sin, len(pedir) + len(guilds)


# ── YouTube (sin clave): cómo se llama un link y de quién es ─────────────
def _oembed(ids, vistos):
    """Los links pegados sin vista previa, con su título y su canal (oembed de YouTube). `{servidor: [(t, id, título, canal)]}`."""
    import requests

    def uno(i):
        try:
            r = requests.get('https://www.youtube.com/oembed', params={'url': 'https://youtu.be/' + i, 'format': 'json'}, timeout=10)
            j = r.json() if r.ok else {}
            return i, j.get('title') or '', j.get('author_name') or ''
        except (requests.RequestException, ValueError):
            return i, '', ''
    with futuros.ThreadPoolExecutor(4) as ex:
        N = {i: (n, a) for i, n, a in ex.map(uno, ids) if n}
    return {g: [(t, i) + N[i] for t, i, _n, _a in v if i in N] for g, v in vistos.items()}


def de_busqueda(pagina, titulo):
    """`(id, canal, segundos)` del primer resultado de YouTube que se llama EXACTAMENTE igual, o None. Pura."""
    for x in re.finditer(r'"videoRenderer":\{"videoId":"([\w-]{11})"(.{0,6000}?)"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"', pagina, re.S):
        n = re.search(r'"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"', x.group(2))
        if n and clave(json.loads('"%s"' % n.group(1))) == clave(titulo):
            d = re.search(r'"lengthText":\{.{0,160}?"simpleText":"([\d:]+)"', x.group(2), re.S)
            return x.group(1), json.loads('"%s"' % x.group(3)), segundos(d.group(1)) if d else 0
    return None


def buscar_links(cat, claves, tope=BUSCAR_TOPE):
    """Las pistas de una batalla que siguen sin link: se busca su título. Cada una, una sola vez (`b`). Devuelve cuántas encontró."""
    import requests
    xs = [k for k in claves if k in cat and not (cat[k].get('u') and cat[k].get('a')) and not cat[k].get('b') and len(k) >= 8][:tope]

    def uno(k):
        try:
            r = requests.get('https://www.youtube.com/results', params={'search_query': cat[k]['t'], 'hl': 'es'}, timeout=15,
                             headers={'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es'}, cookies={'CONSENT': 'YES+1'})
            return k, r.status_code == 200 and 'videoRenderer' in r.text, de_busqueda(r.content.decode('utf-8', 'replace'), cat[k]['t'])
        except (requests.RequestException, ValueError):
            return k, False, None
    n = 0
    with futuros.ThreadPoolExecutor(3) as ex:
        for k, contesto, x in ex.map(uno, xs):
            if contesto:
                cat[k]['b'] = 1
            if x:
                n += 1
                sumar(cat, k, {'u': 'https://youtu.be/' + x[0], 'a': x[1], 'd': x[2]})
    return n, len(xs)


# ── la IA, sólo para el género que el título no dice ─────────────────────
SISTEMA = ('Clasificas beats de rap por género. De cada uno tienes el título y quién lo subió. Guíate por los artistas que nombra un «type '
           'beat» y por las palabras (R&B y soul son «otro»; una canción conocida, por su artista). Contesta una de: boom bap, trap, drill, '
           'reggae, latino (reggaetón, dembow, cumbia), electronica (house, jersey, afrobeat, dance), funk, otro. Sólo si no hay ninguna '
           'pista, «?». Responde sólo JSON, sin explicar: {"1": "trap", "2": "?"}')


def de_respuesta(txt, claves):
    """`{clave: género}` de lo que contestó la IA; lo que no es un género conocido queda en '?'. Pura."""
    m = re.search(r'\{.*\}', txt or '', re.S)
    try:
        J = json.loads(m.group(0)) if m else {}
    except ValueError:
        J = {}
    return {k: (str(J[str(i)]).strip().lower() if str(J[str(i)]).strip().lower() in GENEROS else '?') for i, k in enumerate(claves, 1) if str(i) in J}


def _ia(txt):
    """`(respuesta, cuántos pedidos quedan hoy)`: el modelo chico de Groq y, si no tiene cupo, el de Cloudflare (como `ia.py` del motor)."""
    import requests
    import subir_cartas as SC
    m = [{'role': 'system', 'content': SISTEMA}, {'role': 'user', 'content': txt}]
    try:
        r = requests.post('https://api.groq.com/openai/v1/chat/completions', headers={'Authorization': 'Bearer ' + SC.env('GROQ_API_KEY')}, timeout=90,
                          json={'model': 'openai/gpt-oss-20b', 'temperature': 0, 'max_tokens': 4000, 'reasoning_effort': 'low', 'messages': m})
        if r.ok:
            return r.json()['choices'][0]['message']['content'], int(r.headers.get('x-ratelimit-remaining-requests') or 99)
    except (requests.RequestException, SystemExit, ValueError, KeyError):
        pass
    try:
        r = SC.sesion().post('https://api.cloudflare.com/client/v4/accounts/%s/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast' % SC.CUENTA, timeout=120,
                             json={'messages': m, 'max_tokens': 900, 'temperature': 0})
        t = (r.json().get('result') or {}).get('response')
        return (t if isinstance(t, str) else json.dumps(t or {})), 0
    except (requests.RequestException, ValueError):
        return '', 0


def preguntar_generos(cat, claves, estado, tope=IA_DIA):
    """Los géneros que faltan, en lotes. Los de batalla no: su título no dice nada que una IA pueda saber. Cada pista, una vez."""
    hoy = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%d')
    if (estado.get('ia') or ['', 0])[0] != hoy:
        estado['ia'] = [hoy, 0]
    faltan = [k for k in claves if k in cat and not cat[k].get('g') and not genero(cat[k]['t']) and not de_batalla(cat[k]['t'])]
    n = 0
    while faltan and estado['ia'][1] < tope:
        lote, faltan = faltan[:IA_LOTE], faltan[IA_LOTE:]
        estado['ia'][1] += 1
        t, quedan = _ia('\n'.join('%d. %s%s' % (i, cat[k]['t'][:110], ' · ' + cat[k]['a'][:40] if cat[k].get('a') else '') for i, k in enumerate(lote, 1)))
        for k, g in de_respuesta(t, lote).items():
            cat[k]['g'] = g
            n += g != '?'
        if quedan < IA_RESERVA:                          # el cupo es de los videos también: si queda poco, hasta mañana
            break
        if faltan:
            time.sleep(45)                               # 8.000 tokens por minuto
    return n


# ── las grabaciones ──────────────────────────────────────────────────────
def grabaciones_nuevas(vistas, tope=400):
    """Las batallas de las corridas del motor que no se vieron: `(batallas, corridas)`. Es la lista de `decidir_ia.py`."""
    import decidir_ia as DI
    s, api = DI._r2()
    claves, cur = [], None
    while True:
        j = s.get(api, params=dict({'prefix': 'motor/diag/', 'per_page': 1000}, **({'cursor': cur} if cur else {})), timeout=40).json()
        if not j.get('success'):
            raise IOError('R2 no listó motor/diag')
        claves += [x['key'] for x in j.get('result') or [] if x.get('size', 0) > 1500]
        cur = (j.get('result_info') or {}).get('cursor')
        if not cur:
            break
    nuevas, out, hechas = [k for k in sorted(claves) if k not in vistas][:tope], [], []

    def uno(k):
        try:
            out = []
            for x in DI._abrir(s, api, k, ('guion.json', 'golpes.json')).values():
                b, g = de_guion(x.get('guion.json')), x.get('golpes.json')
                if b:
                    out.append(dict(b, gol=sorted(next(iter(g.values()), {}).get('golpes') or []) if g else []))
            return k, out
        except Exception:                                # noqa: BLE001 — ésa, en la próxima
            return k, None
    with futuros.ThreadPoolExecutor(6) as ex:
        for k, xs in ex.map(uno, nuevas):
            if xs is not None:
                hechas.append(k)
                out += xs
    return out, hechas


def salas_de_logs(s, desde):
    """`{'guild@minuto': canal de voz}` de las entregas de ULAYA en Logs desde esa hora."""
    import auditar_grabaciones as AG
    import chats as C
    yo = C._get(s, C.API + '/users/@me')
    try:
        ms = AG.leer_canal(s, desde, 40)
    except RuntimeError as e:                            # sin Logs, el bot igual se reconoce por los arranques
        print('   🥁 sin las salas: %s' % e)
        return {}
    autor = (yo.json() or {}).get('id') if yo is not None and yo.ok else ''
    try:
        with io.open(AG.ESTADO, encoding='utf-8') as f:
            cache = json.load(f).get('canales') or {}
    except (OSError, ValueError):
        cache = {}
    G = AG.guild_de_canales(s, AG.canales_de(ms, autor), cache, list(socios()))
    return {'%s@%d' % (x['guild'], x['ini'].timestamp() // 60): x['canal'] for x in AG.leer_logs(ms, autor, G)[0] if x['guild']}


# ── para el motor ────────────────────────────────────────────────────────
class Banco:
    """Lo guardado, leído una vez. `fresco=True`: además lee de Discord lo último del servidor de la batalla (una batalla recién
    grabada puede ser más nueva que la última corrida). Nunca hace fallar a quien lo usa: sin dato, lista vacía."""

    def __init__(self, guarda=None, fresco=False):
        self.g, self.fresco, self._d, self._frescos, self._dicho = guarda, fresco, {}, set(), False

    def _no(self, e):
        if not self._dicho:                              # una vez: si R2 no contesta, son ochenta candidatas
            self._dicho = True
            print('beats: no pude (%s)' % type(e).__name__)
        return []

    def _doc(self, n):
        if n not in self._d:
            self.g = self.g or Guarda()
            self._d[n] = self.g.leer(n)
        return self._d[n]

    def _refrescar(self, g):
        import chats as C
        self._frescos.add(g)
        if C._apagado(g) is not False:
            return
        f, cat, _cur, _sin, _n = leer(C._sesion(), self._doc('estado').get('cursor') or {}, [g], otros=self._doc('estado').get('otros') or ())
        self._doc('pistas').setdefault(g, []).extend(f.get(g) or [])
        for k, y in cat.items():
            sumar(self._doc('catalogo'), k, y)

    def de_guion(self, G):
        """`[{i, f, t, n, a, u, d, g}]`: qué beat sonó de qué segundo a qué segundo de esa batalla."""
        try:
            x = de_guion(G)
            if not x:
                return []
            ya = (self._doc('batallas') or {}).get(id_batalla(x))
            if ya is None or not ya[1]:
                if self.fresco and x['g'] not in self._frescos:
                    self._refrescar(x['g'])
                ya = cruzar([x], {x['g']: hilos_de(self._doc('pistas').get(x['g']) or [])}, self._doc('estado').get('salas'))[id_batalla(x)]
            return [ficha(self._doc('catalogo').get(c) or {}, i, f) for i, f, c in ya[1]]
        except (Exception, SystemExit) as e:             # noqa: BLE001
            return self._no(e)

    def de_clip(self, sv, dia, clip):
        """Lo mismo, de una batalla que se conoce por su servidor, su día (ET, el del evento) y el nombre de su clip (`__2`: la segunda
        que se llama igual esa noche)."""
        try:
            base, _, k = str(clip or '').partition('__')
            xs = sorted((int(q.split('@')[1]), v) for q, v in self._doc('batallas').items() if v[2] == sv and v[4] == base and _dia(q) == dia)
            v = xs[int(k or 1) - 1][1] if len(xs) >= int(k or 1) else ['', []]
            return [ficha(self._doc('catalogo').get(c) or {}, i, f) for i, f, c in v[1]]
        except (Exception, SystemExit) as e:             # noqa: BLE001
            return self._no(e)

    def generos(self):
        """El género de cada beat de cada batalla, sin repetir adentro de una (para contar)."""
        cat = self._doc('catalogo')
        return [g for v in self._doc('batallas').values() for g in {ficha(cat.get(c) or {})['g'] for _i, _f, c in v[1]} if g]


def _dia(id_):
    """El día (ET) de una batalla, del nombre con que se guarda; la madrugada es de la noche de antes."""
    from zoneinfo import ZoneInfo
    return dt.datetime.fromtimestamp(int(id_.split('@')[1]) - 6 * 3600, ZoneInfo('America/New_York')).strftime('%Y-%m-%d')


def ficha(y, i=0, f=0):
    g = genero(y.get('t') or '', y.get('bpm') or 0) or y.get('g') or ''
    a = productor(y.get('t') or '', y.get('a') or '')
    return {'i': i, 'f': f, 't': y.get('t') or '', 'n': nombre_corto(y.get('t') or '', a), 'a': a, 'u': y.get('u') or '', 'd': y.get('d') or 0, 'g': '' if g == '?' else g}


# ── correr ───────────────────────────────────────────────────────────────
def correr(aplicar=False):
    import chats as C
    t0, s, g = time.time(), C._sesion(), Guarda()
    if not s or not g.pre:
        print('   🥁 sin el token del bot no se lee nada')
        return 0
    est, pistas, cat, bat = (g.leer(n) for n in ('estado', 'pistas', 'catalogo', 'batallas'))
    sv = socios()
    apagados = {x for x in sv if C._apagado(x) is True}
    if time.time() - (est.get('mirado') or 0) > MIRAR_DIAS * 86400:
        est.update(otros=sorted(set(est.get('otros') or []) | set(descubrir(s, [x for x in sv if x not in apagados]))), mirado=int(time.time()))
        print('   🥁 un bot de música habla en otros %d canal(es) de texto: también se leen' % len(est['otros']))
    nuevas, cat2, cur, sin, n = leer(s, est.get('cursor') or {}, sorted(sv), apagados.__contains__, est.get('otros') or ())
    corte = int((time.time() - DIAS_GUARDA * 86400) * 1000)
    for x in set(pistas) | set(nuevas):
        unicas = {tuple(f[:2]): f for f in (pistas.get(x) or []) + (nuevas.get(x) or []) if f[0] > corte}
        pistas[x] = [unicas[k] for k in sorted(unicas)]
    for k, y in cat2.items():
        sumar(cat, k, y)
    print('   🥁 %d pista(s) nueva(s) en %d servidor(es), %d pedido(s)%s' % (
        sum(bool(f[3]) for v in nuevas.values() for f in v), len(nuevas), n,
        ' · sin leer: ' + ', '.join('%s (%s)' % (sv[x], p) for x, p in sorted(sin.items(), key=lambda q: sv[q[0]])) if sin else ''))
    # las grabaciones: las corridas nuevas, y otra vez las que quedaron sin beat por si el anuncio llegó después
    xs, hechas = grabaciones_nuevas(set(est.get('vistas') or []))
    todas = dict(est.get('por_cruzar') or {}, **{id_batalla(x): x for x in xs})
    if xs or not est.get('salas'):
        desde = dt.datetime.fromtimestamp(min([x['rec'] for x in xs] or [int(time.time() * 1000)]) / 1000 - 7200, dt.timezone.utc)
        est['salas'] = dict(est.get('salas') or {}, **salas_de_logs(s, desde))
    nuevo = cruzar(todas.values(), {x: hilos_de(v) for x, v in pistas.items()}, est.get('salas'))
    for k, (como, P) in nuevo.items():
        x = todas[k]
        bat[k] = [como, P, sv.get(x['g'], ''), x['ll'], x['clip'], round(x['dur'])]
        for i, f, c in P:
            sumar(cat, c, {'bpm': tempo(x.get('gol') or [], i, f)})
    hace3 = int((time.time() - 3 * 86400) * 1000)
    est['por_cruzar'] = {k: {q: z for q, z in x.items() if q != 'gol'} for k, x in todas.items() if not nuevo[k][1] and x['t'] > hace3}
    bat = {k: v for k, v in bat.items() if int(k.split('@')[1]) * 1000 > corte}
    usadas = list(dict.fromkeys(c for v in bat.values() for _i, _f, c in v[1]))
    hallados = buscar_links(cat, usadas) if aplicar else (0, 0)
    ia = preguntar_generos(cat, usadas, est) if aplicar else 0
    est.update(cursor=cur, vistas=sorted(set(est.get('vistas') or []) | set(hechas)), t=int(time.time()))
    print('   🥁 %d batalla(s) cruzada(s), %d con beat · %d de %d link(s) buscados · %d género(s) de la IA (%d pedido(s) hoy)' % (
        len(nuevo), sum(bool(v[1]) for v in nuevo.values()), hallados[0], hallados[1], ia, (est.get('ia') or ['', 0])[1]))
    if aplicar:
        # ⚠️ el estado al final: si algo falla antes, la próxima corrida vuelve a leer lo mismo
        for n, d in (('pistas', pistas), ('catalogo', cat), ('batallas', bat), ('estado', est)):
            g.poner(n, d)
    resumen(bat, cat)
    print('   🥁 %.0f s%s' % (time.time() - t0, ' · %.0f KB a R2' % (g.pesa / 1024) if aplicar else ' · simulacro, no se guardó nada'))
    return 0


def resumen(bat, cat):
    """La cobertura, por servidor y por género. Sólo cuentas."""
    S = collections.defaultdict(lambda: [0, 0, 0, 0])
    G = collections.Counter()
    for como, P, sv, _ll, _c, _d in bat.values():
        F = [ficha(cat.get(c) or {}) for _i, _f, c in P]
        x = S[sv or '?']
        x[0] += 1
        x[1] += bool(P)
        x[2] += any(f['a'] for f in F)
        x[3] += any(f['u'] for f in F)
        G.update({f['g'] or 'sin saber' for f in F})
    tot = [sum(x[i] for x in S.values()) for i in range(4)]
    print('\n   servidor  batallas  con beat   productor   link')
    for sv, x in sorted(S.items(), key=lambda q: -q[1][0]) + [('TODOS', tot)]:
        print('   %-8s  %8d  %4d %3.0f%%  %9d  %5d' % (sv, x[0], x[1], 100 * x[1] / max(1, x[0]), x[2], x[3]))
    print('   por género (batallas donde sonó): ' + ' · '.join('%s %d' % x for x in G.most_common()) + '\n')


# ── EL SELF-CHECK ────────────────────────────────────────────────────────
def _auto():
    mal = 0

    def ok(c, q):
        nonlocal mal
        mal += not c
        print('  %s  %s' % ('✅' if c else '🔴', q))
    print('\n══ 🥁 EL BEAT DE CADA BATALLA ══\n')
    ok(all(map(es_canal, ('【💿】pon-beats', '‧「💽」𝑩𝑬𝑨𝑻𝑺', '🎵╏beat´s', '🔊┇instrumentales・', 'banco-de-beats', '💽︱beat-compes', '「🪩」ʙᴇᴀᴛꜱ'))) and
       not any(map(es_canal, ('general', 'beatmakers-chat', 'llaves', 'beatriz'))), 'el canal de beats se encuentra por su nombre, en cualquier letra')

    def M(d='', bot=True, **k):
        return {'author': {'bot': bot, 'id': '9'}, 'content': k.pop('c', ''), 'embeds': [dict({'description': d}, **k)] if d or k else []}
    J = anuncio(M('<:spotify:1> \u200b Started playing [**No Somos** **by** **Penyair**](https://open.spotify.com/track/7)'))
    ok(J == {'que': 'pista', 't': 'No Somos', 'a': 'Penyair', 'u': 'https://open.spotify.com/track/7', 'd': 0}, 'Jockie con link: título, autor y link')
    J = anuncio(M('Started playing **A VS B \\| BEAT \\| NEXU: DRAGON**'))
    ok(J and J['t'] == 'A VS B | BEAT | NEXU: DRAGON' and not J['a'], 'Jockie con un beat de YouTube: sólo el título, sin las barras')
    J = anuncio(M('Started playing **Hail Mary** by **2Pac**'))
    ok(J and (J['t'], J['a']) == ('Hail Mary', '2Pac'), '«TÍTULO by AUTOR»')
    J = anuncio(M('Now playing: [VICI - ［FREE\\] Griselda type beat "STRIKE"](https://bmo.bot) [<@1>]\nVolume: `50`', title='Music | Play'))
    ok(J and (J['t'], J['a'], J['u']) == ('Griselda type beat "STRIKE"', 'VICI', ''), 'BMO: el canal va adelante y su link no sirve')
    J = anuncio(M('**[FREE] RELIC**\n[Listen here](https://www.youtube.com/watch?v=l6RpOp2tDt4)', title='Now Playing', fields=[{'name': 'Duration', 'value': '3:19'}]))
    ok(J and (J['t'], J['u'], J['d']) == ('RELIC', 'https://www.youtube.com/watch?v=l6RpOp2tDt4', 199), 'MusicMan: con link y duración')
    J = anuncio(M(c='Now playing: `MIDNIGHT - PLAYAMANE, Nateki` ✨'))
    ok(J and (J['t'], J['a']) == ('MIDNIGHT', 'PLAYAMANE, Nateki'), 'Rythm, en el texto')
    J = anuncio(M(fields=[{'name': 'Playing', 'value': '**Inoportuno**'}, {'name': 'Length', 'value': '04:56'}], author={'name': 'Now Playing ♪'}))
    ok(J and (J['que'], J['d']) == ('dato', 296), '«qué suena» no es un arranque: sirve para la duración')
    ok(anuncio(M('No tracks have been playing for the past 3 minutes, leaving :wave:')) == {'que': 'fin'} and anuncio(M('Started playing **x**', bot=False)) is None
       and anuncio(M('Skipping, **1**/**4**')) is None and anuncio(M(c='Nothing is playing right now.')) is None, 'cuándo se va, y lo que no es un anuncio')
    U = {'author': {'bot': False}, 'content': 'm!p https://youtu.be/yR4N6j6b70k?is=x hola', 'embeds': [{
        'type': 'video', 'url': 'https://www.youtube.com/watch?v=yR4N6j6b70k', 'title': '[FREE] Westside Gunn x Griselda Type Beat - Bulls...', 'author': {'name': 'majinkrom ii'}}]}
    ok(links(U) == [('yR4N6j6b70k', '[FREE] Westside Gunn x Griselda Type Beat - Bulls...', 'majinkrom ii')]
       and links(dict(U, embeds=[])) == [('yR4N6j6b70k', '', '')], 'de lo que pega la gente, sólo el link de YouTube')
    cat = {}
    sumar(cat, clave('Westside Gunn x Griselda Type Beat - Bullseye'), {'t': 'Westside Gunn x Griselda Type Beat - Bullseye'})
    k = next(iter(cat))
    atar_links([[1000000, 'b', 'c', k]], cat, [(990000,) + links(U)[0]])
    ok(cat[k].get('a') == 'majinkrom ii' and cat[k]['u'] == 'https://youtu.be/yR4N6j6b70k' and not mismo('Griselda', 'Gris...'),
       'el productor y el link salen de la vista previa, aunque esté cortada')
    ok([genero(x) for x in ('Dark Westside Gunn x Griselda Type Beat', 'Dancehall Riddim', 'BEAT REGGAETON PERREO', 'UK Drill', 'Jersey Club type beat', 'DANCE beat',
                            'BEAT 808 | EZNAR', 'West Coast G-Funk', 'ARKANO vs JONY B | Red Bull', 'Reggae Type Beat - "Roots"', 'Funk de los 70')]
       == ['boom bap', 'reggae', 'latino', 'drill', 'electronica', 'electronica', 'trap', 'funk', '', 'reggae', 'funk'], 'el género que dice el título; si no dice, nada')
    ok([productor(*x) for x in (('SNK vs REVERSE | BEAT 2: ZURNA de BAGHIRA', 'Dj Master'), ('FAT N vs SOPHIA || BEAT 1', 'NeisMasterMC'), ('"GOOD GUY" (Prod. ABAZ)', 'x'),
                                ('Griselda Type Beat', 'majinkrom ii'), ('ARTEPACTO vs FORCE || BEAT 1 || NERSO Y VERSE: LA RUTA', 'MC'), ('La Nueva Era', 'Dj Affair - Topic'),
                                ('EXE vs GOTTI | BEAT 3: UNGA LUNGA de PACHAONEBEATS (Resubido) Prod. @Berett_G', 'x'), ('ARKEON - WARZONE | FMS BEATS VOL 8', 'fmsbeats'))]
       == ['Baghira', '', 'ABAZ', 'majinkrom ii', 'Nerso & Verse', 'Dj Affair', 'PACHAONEBEATS', 'ARKEON'] and genero('Busan || Red Bull 2026 || Instrumental 2° [85 BPM]') == 'boom bap'
       and genero('A vs B', 92) == 'boom bap' and genero('A vs B', 125) == genero('Chrono', 92) == '' and tempo([x * .6 for x in range(60)], 0, 20) == 100,
       'el crédito es de quien hizo el beat, no del canal que subió la batalla')
    ok([nombre_corto(x, productor(x)) for x in ('GAZIR vs NEKROOS | BEAT 2: REAL de JBEAT', 'YUNFLEX - LAST FIGHT | FMS BEATS | URBAN ROOSTERS', 'Griselda Type Beat - "Thesis"',
                                               'A VS B || BEAT 1 || BAGHIRA: EPIC SHEET || Red Bull 2026', 'Jbeat - Detox || El menor vs Chuty || Red Bull 2024 || Instrumental 1° [91 BPM]',
                                               'ABEL VS CACHA BEAT 2 | RED BULL BATALLA ARGENTINA 2026/27')]
       == ['REAL', 'LAST FIGHT', 'Griselda Type Beat - "Thesis"', 'EPIC SHEET', 'Detox', 'ABEL VS CACHA BEAT 2'], 'y el nombre del beat, sin el torneo de donde salió')
    # una noche: el bot 1 en la llamada grabada, el 2 en otra sala
    R = 1_797_000_000_000
    H = {'1': [[R + 100000, 's', 'uno'], [R + 190000, 's', 'dos'], [R + 400000, 's', '']], '2': [[R + 130000, 'z', 'ajeno']]}

    def X(t, dur, mus, **kw):
        return dict({'g': 'G', 'rec': R, 't': R + t * 1000, 'dur': dur, 'mus': mus, 'bot': '', 'll': '7', 'clip': 'x', 'mic': False}, **kw)
    ok(elegir_bot([X(90, 200, [[10, 60], [101, 200]])], H) == ('1', 'arranque'), 'el bot es el que anunció cuando la música arrancó')
    ok(elegir_bot([X(90, 200, None)], H, 's') == ('1', 'sala') and elegir_bot([X(90, 200, None)], H) == ('', ''),
       'un guion viejo, sin la música: el que habla en el chat de la sala grabada; si no se sabe cuál, ninguno')
    ok(pistas_de(X(90, 200, [[10, 60], [101, 200]]), H['1']) == [[10.0, 60.0, 'uno'], [101.0, 200.0, 'dos']], 'dos beats en orden, cada uno con sus segundos')
    ok(pistas_de(X(150, 30, None), H['1']) == [[0.0, 30.0, 'uno']] and pistas_de(X(500, 60, None), H['1']) == [], 'el que ya venía sonando vale, hasta que el bot se va')
    C = cruzar([X(90, 200, [[10, 60]]), X(300, 50, []), X(90.4, 200, [[10, 60]], bot='2', rec=R + 5)], {'G': H})
    ok(len(C) == 2 and C['G@1797000300'] == ['sin musica', []], 'a capela no tiene beat, y la misma batalla de dos corridas es una')
    g = {'dur': 60, 'musica': [[0, 60]], 'batalla': {'_servidor': 'G', '_inicio': '2026-12-18T22:01:01.353Z', 'desde': 630, 'hasta': 690, 'clip': 'a.ogg', 'llave': '5',
                                                     'pistas': [{'rol': 'beat', 'id': '9', 'por_mic': True}, {'rol': 'beat', 'id': '8'}]}}
    x = de_guion(g)
    ok(x['bot'] == '8' and x['t'] - x['rec'] == 630000 and x['clip'] == 'a' and de_guion({}) is None, 'la batalla, de su guion: la hora de verdad y su bot')
    ok(sala_de('G', 60000 * 10, {'G@9': 'v'}) == 'v' and sala_de('G', 60000 * 10, {'H@10': 'v'}) == '', 'la sala grabada, por su minuto')
    P = '"videoRenderer":{"videoId":"abcdefghijk","title":{"runs":[{"text":"[FREE] Otro"}]},"ownerText":{"runs":[{"text":"X"' \
        '"videoRenderer":{"videoId":"ABCDEFGHIJK","title":{"runs":[{"text":"(FREE) El \\u0026 Mío"}]},"lengthText":{"simpleText":"3:07"},"ownerText":{"runs":[{"text":"Prod"'
    ok(de_busqueda(P, 'El & Mío') == ('ABCDEFGHIJK', 'Prod', 187) and de_busqueda(P, 'Nada') is None, 'un link buscado vale sólo si se llama igual')
    ok(de_respuesta('x {"1": "Trap", "2": "rock", "9": "trap"}', ['a', 'b']) == {'a': 'trap', 'b': '?'}, 'de la IA, sólo los géneros de la lista')
    ok(prefijo('a') != prefijo('b') and re.fullmatch(r'beats/[0-9a-f]{32}/', prefijo('a')) and prefijo('') == '', 'la clave de R2 no se adivina y sin token no hay')

    class Mem:
        pre = 'x'

        def __init__(self, d):
            self.d = d

        def leer(self, n):
            return self.d.get(n) or {}
    B = Banco(Mem({'pistas': {'G': [[x['t'] - 5000, '8', 'c', 'k']]}, 'catalogo': {'k': {'t': 'Reggae X', 'a': 'Prod', 'u': 'l'}}}))
    ok(B.de_guion(g) == [{'i': 0.0, 'f': 60.0, 't': 'Reggae X', 'n': 'Reggae X', 'a': 'Prod', 'u': 'l', 'd': 0, 'g': 'reggae'}] and B.de_guion({}) == [], 'lo que recibe el motor')
    B = Banco(Mem({'batallas': {id_batalla(x): ['guion', [[0, 9, 'k']], 'FFA', '5', 'a', 60], 'G@%d' % (x['t'] // 1000 + 900): ['', [], 'FFA', '5', 'a', 60]},
                   'catalogo': {'k': {'t': 'Reggae X', 'g': '?'}}}))
    ok([len(B.de_clip(*q)) for q in (('FFA', '2026-12-18', 'a'), ('FFA', '2026-12-18', 'a__2'), ('WOF', '2026-12-18', 'a'), ('FFA', '2026-12-20', 'a'))] == [1, 0, 0, 0],
       'y de una candidata, por su servidor, su día y su clip')
    print()
    return 1 if mal else 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return _auto()
    if '--ver' in a:
        g = Guarda()
        resumen(g.leer('batallas'), g.leer('catalogo'))
        return 0
    return correr('--aplicar' in a)


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    raise SystemExit(main() or 0)
