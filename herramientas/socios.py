# -*- coding: utf-8 -*-
"""LOS SERVIDORES DE LA LIGA, DE UN SOLO LUGAR, Y QUIÉN SE QUEDÓ ATRÁS.

    python herramientas/socios.py           las tres listas en la consola
    python herramientas/socios.py --auto    el self-check (CI): rojo si a un socio le falta una lista
    python herramientas/socios.py --doc     reescribe docs/servidores.md con las tres listas
    python herramientas/socios.py --red     le pregunta a Discord dónde está el bot (sólo GET) y avisa
    python herramientas/socios.py --aplicar suma los socios que faltan en worker.js y en el mapa (después, desplegar)

🔴 POR QUÉ EXISTE. Dlx, 01/12/2026: «Asegúrate que tengamos una lista donde estén todos los servidores que el bot está.
Luego otra lista donde están los servidores Tier 1, Tier 2 y Tier 3. Luego los que no están, que son randoms. Asegúrate
de que todos los servidores socios estén ahí, porque veo que hay muchos errores con esto». Medido ese día: el bot estaba
en 28 servidores y los 19 socios confirmados vivían en ~10 listas escritas a mano, y las que se escribían a mano pararon
en Chezztyle (19/11). DANGER WORLD, World Of Freestyle, Under Freestyle Legion y Salgado Records entraron por /setup o
por el Dashboard, que no tocan el código, así que:

  · `herramientas/servidores_de.py` no los listaba: el VS en vivo no mencionaba a nadie ahí (`s` de los nombres sale
    de esa lista) y `datos/bot_en.json` los sacaba en cada vuelta de ese paso y `bot/tiers.py` los volvía a poner
    (el 25/11 se fueron los cuatro y volvieron de a uno);
  · `bot/worker.js` no los tenía en `SERVIDORES`: el antiraid no reconocía sus invitaciones como de la Liga y los
    comandos que preguntan «¿dónde estoy?» sin `meta.nuevos` no los conocían;
  · `bot/multiplicadores.py` y `bot/paginas/mapa_datos.js`, tampoco.

Es la forma de «un default que no es la decisión» (CLAUDE.md): el socio estaba sumado en `datos/servidores.json` y el
código leía otra lista.

🔑 LA FUENTE ES `datos/servidores.json` (`servidores`, con `confirmado`) Y EL TIER `datos/niveles.json`. Un SOCIO es
una entrada `confirmado: true` que no dice `en_la_liga: false` y tiene `guild_id`. TWR, TFC, FTN y EFA siguen
anotados —tienen historia: su guild sirve para reconocer gente y sus cartas viejas existen—, pero no son socios, y
esto se fija en que nada los trate como activos.

⚠️ TRES CLASES DE LISTA, Y SÓLO UNA PONE ROJO:
  · `falla`: código que decide algo para cada socio (a quién se lee, a quién se menciona, qué invitación es de la
    Liga). Un socio que falta ahí es un error, y el self-check da rojo.
  · `arte`: pide un dibujo o un emoji que alguien tiene que hacer o subir (los cuadrados del VS, los temas de la
    página, las siluetas). Falta = aviso, no rojo: no se arregla con código.
  · `dato`: un archivo que escribe el ciclo (`bot_en.json`, `niveles.json`, `invitaciones.json`). Falta = aviso:
    lo arregla la vuelta siguiente, o dice que algo del ciclo no anduvo.

⚠️ LOS SERVIDORES DONDE ESTÁ EL BOT los anota `bot/tiers.py` en cada vuelta (ya le preguntaba a Discord por los
servidores que no son de la Liga) en `datos/bot_guilds.json`, y SÓLO cuando cambian: un ID o un nombre. El Dashboard
(Servidores → «La lista de servidores») los recibe del mismo objeto.
"""
import datetime as dt
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
SERVIDORES = os.path.join(BASE, 'datos', 'servidores.json')
NIVELES = os.path.join(BASE, 'datos', 'niveles.json')
BOT_GUILDS = os.path.join(BASE, 'datos', 'bot_guilds.json')
DOC = os.path.join(BASE, 'docs', 'servidores.md')
API = 'https://discord.com/api/v10'

#: ⚠️ EL ORDEN DE `herramientas/servidores_de.py`, QUE ES LA PRIORIDAD DE LOS MENSAJES DIRECTOS: en un DM no hay servidor
#: en el payload y el bot elige el primero de la lista donde está la persona. DRA primero (es donde vive la Liga) y
#: después los de siempre en el orden en que entraron; los demás socios siguen en el orden de `datos/servidores.json`.
#: Es el mismo orden que tenía la lista escrita a mano, así que `datos/servidores_de.json` no se reordena para nadie
PRIORIDAD = ('DRA', 'FFA', 'SR', 'URBF', 'FFS', 'DDF', 'ACAD', 'FVS', 'FRZ')


def _j(ruta, defecto=None):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _leer(rel):
    try:
        return io.open(os.path.join(BASE, rel), encoding='utf-8').read()
    except OSError:
        return ''


def tabla():
    """`{código: entrada}` de `datos/servidores.json` (todos: socios y los viejos)."""
    return (_j(SERVIDORES, {}) or {}).get('servidores') or {}


def solo_identidad():
    """`{clave: entrada}`: donde está el bot sólo para sacar Discord ID (LIVONIA, TEKKERS…). No son socios."""
    return (_j(SERVIDORES, {}) or {}).get('solo_identidad') or {}


def es_socio(x):
    """Un socio de la Liga: confirmado, sin `en_la_liga: false` y con su guild."""
    return (isinstance(x, dict) and x.get('confirmado') is True and x.get('en_la_liga') is not False
            and bool(re.match(r'^\d{15,22}$', str(x.get('guild_id') or ''))))


def socios(svs=None):
    """Los códigos de los socios, en el orden de `datos/servidores.json`."""
    svs = tabla() if svs is None else svs
    return [sv for sv, x in svs.items() if es_socio(x)]


def niveles():
    """`{código: tier}` de `datos/niveles.json` (lo escribe `bot/tiers.py` con lo que eligió Dlx)."""
    return {k: int(v) for k, v in ((_j(NIVELES, {}) or {}).get('niveles') or {}).items()}


def tier(sv, x=None, niv=None):
    """El tier de un socio: lo elegido en el Dashboard (`niveles.json`), si no su `tier` de servidores.json, si no 1.
    La misma regla que `niveles()` de bot/tiers.py."""
    niv = niveles() if niv is None else niv
    x = (tabla().get(sv) or {}) if x is None else x
    t = niv.get(sv) or x.get('tier')
    return t if t in (1, 2, 3, 4) else 1


def sigla(sv, x=None):
    """La sigla que se lee (SNK, URB, LCW, CYH, DNW, UFL): la de `servidores.json`, o el código."""
    x = (tabla().get(sv) or {}) if x is None else x
    return str(x.get('sigla') or sv)


def guilds(svs=None):
    """`((código, guild_id), …)` de los socios, en el orden de `PRIORIDAD` y después el del archivo. Es la lista de
    `herramientas/servidores_de.py`: en qué servidores está cada uno, dónde está el bot y a quién menciona el VS."""
    svs = tabla() if svs is None else svs
    ss = socios(svs)
    orden = [sv for sv in PRIORIDAD if sv in ss] + [sv for sv in ss if sv not in PRIORIDAD]
    return tuple((sv, str(svs[sv]['guild_id'])) for sv in orden)


def bot_guilds():
    """`[{g, n}]`: los servidores donde estaba el bot la última vez que se midió (`datos/bot_guilds.json`), o `None`."""
    d = _j(BOT_GUILDS)
    return (d or {}).get('guilds') if isinstance(d, dict) else None


def guardar_guilds(gs, ruta=BOT_GUILDS):
    """Anota `[{id, name}]` (lo que devuelve `GET /users/@me/guilds`) en `datos/bot_guilds.json` SÓLO si cambió un ID o un
    nombre (los miembros cambian todos los días y no se guardan: el Dashboard los recibe frescos). Devuelve si escribió."""
    nuevo = sorted(({'g': str(g.get('id') or g.get('g') or ''), 'n': str(g.get('name') or g.get('n') or '')[:80]}
                    for g in gs or [] if str(g.get('id') or g.get('g') or '').isdigit()), key=lambda x: int(x['g']))
    if not nuevo:
        return False
    viejo = (_j(ruta, {}) or {}).get('guilds') if os.path.exists(ruta) else None
    if viejo == nuevo:
        return False
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': 'Los servidores de Discord donde está el bot (ULAYA), con su nombre. Lo escribe bot/tiers.py '
                             'en cada vuelta del ciclo, sólo cuando cambia un ID o un nombre; lo leen '
                             'herramientas/socios.py (docs/servidores.md y el self-check). Los IDs de servidor son '
                             'públicos.', 'guilds': nuevo}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    return True


# ── las listas que tienen que tener a todos los socios ───────────────────────────────────────────────────────────────
def _tupla_py(rel, nombre):
    """Los strings de `NOMBRE = (…)` o `[…]` de un .py, sin importarlo."""
    m = re.search(r"^%s = [\(\[](.*?)[\)\]]$" % nombre, _leer(rel), re.M | re.S)
    return set(re.findall(r"'([^']*)'", m.group(1))) if m else None


def _worker():
    """`{código: {'guild', 'fuera', 'sin_carta'}}` de `SERVIDORES` de bot/worker.js."""
    out = {}
    for m in re.finditer(r"^  \{ sv: '([A-Z]+)', nombre: '[^']*', guild: '(\d*)'([^\n]*)\},$", _leer('bot/worker.js'), re.M):
        out[m.group(1)] = {'guild': m.group(2), 'fuera': 'fuera: true' in m.group(3), 'sin_carta': 'sinCarta: true' in m.group(3)}
    return out


def _mapa():
    m = re.search(r"^[ \t]*partes: \[\['DRA', 'DRA'[^\n]*$", _leer('bot/paginas/mapa_datos.js'), re.M)
    return set(re.findall(r"\['([A-Z]+)', '", m.group(0))) if m else None


def _servidores_de():
    sys.path.insert(0, SCR)
    import servidores_de as SD
    return {sv for sv, _ in SD.GUILDS}


def _cruzar():
    sys.path.insert(0, SCR)
    import cruzar_miembros as CM
    return {sv for sv, _ in CM.GUILDS}


def _multiplicadores():
    sys.path.insert(0, os.path.join(BASE, 'bot'))
    import multiplicadores as MU
    return set(MU.SERVIDORES)


def _ranking():
    sys.path.insert(0, os.path.join(BASE, 'bot'))
    import tiers as TI
    return set(TI.en_el_codigo())


def _vs_sv():
    m = re.search(r"// VS_SV:inicio(.*?)// VS_SV:fin", _leer('bot/avisos.js'), re.S)
    return set(re.findall(r"^  ([A-Z]+): \[", m.group(1), re.M)) if m else None


def _temas():
    m = re.search(r"^export const TEMAS_SV = \[(.*?)\];", _leer('web/src/temas.js'), re.M | re.S)
    return set(re.findall(r"\['([A-Z]+)',", m.group(1))) if m else None


def _siluetas():
    m = re.search(r"const SILUETAS = new Set\(\[(.*?)\]\)", _leer('web/src/piezas.jsx'), re.S)
    return {x.upper() for x in re.findall(r"'([a-z]+)'", m.group(1))} if m else None


def _bot_en():
    return set(_j(os.path.join(BASE, 'datos', 'bot_en.json'), []) or [])


def _niveles_dato():
    return set(niveles())


def _invitaciones():
    return set(((_j(os.path.join(BASE, 'datos', 'invitaciones.json'), {}) or {}).get('servidores') or {}))


#: (clave, nombre que se lee, archivo, cómo se arma, clase, cómo leerla). Ver «TRES CLASES» arriba
LISTAS = (
    ('servidores_de', 'Quién está en cada servidor (VS en vivo, menú de /card, apodos)', 'herramientas/servidores_de.py',
     'sale de servidores.json (`socios.guilds()`)', 'falla', _servidores_de),
    ('cruzar', 'Sacar Discord ID de sus miembros', 'herramientas/cruzar_miembros.py',
     'escrita + los confirmados de servidores.json', 'falla', _cruzar),
    ('multiplicadores', 'El multiplicador de la semana', 'bot/multiplicadores.py',
     'sale de servidores.json (`socios.socios()`)', 'falla', _multiplicadores),
    ('worker', 'El bot de Discord (antiraid, «¿dónde estoy?», el vigía)', 'bot/worker.js',
     'escrita (el Worker no lee el repo); `desplegar.py` la compara', 'falla', lambda: set(_worker())),
    ('ranking', 'Sus llaves suman al ranking', 'sheet/rankings.py',
     'escrita + aprobados del /setup y altas del Dashboard (`tiers.con_setup()`)', 'falla', _ranking),
    ('mapa', 'El mapa de la Liga', 'bot/paginas/mapa_datos.js', 'escrita', 'falla', _mapa),
    ('vs_sv', 'El cuadrado de su color en la ficha del VS', 'bot/avisos.js `VS_SV`',
     '`python herramientas/emojis_vs.py --aplicar` (sube emojis a Discord)', 'arte', _vs_sv),
    ('temas', 'Su tema de colores en la página', 'web/src/temas.js `TEMAS_SV`', 'escrita, con su CSS en vivo.css', 'arte', _temas),
    ('siluetas', 'Su silueta atrás de los títulos', 'web/src/piezas.jsx `SILUETAS`',
     'escrita, con su máscara en comun/logos_sv/', 'arte', _siluetas),
    ('bot_en', 'Dónde está el bot', 'datos/bot_en.json', 'la escribe el ciclo (servidores_de.py)', 'dato', _bot_en),
    ('niveles', 'Su tier', 'datos/niveles.json', 'la escribe el ciclo (bot/tiers.py)', 'dato', _niveles_dato),
    ('invitaciones', 'La invitación permanente de la Liga', 'datos/invitaciones.json',
     'la escribe el ciclo (bot/invitaciones.py)', 'dato', _invitaciones),
)
#: las listas de las que un socio donde NO está el bot puede faltar sin que sea un error (no hay nada que leer ahí)
SOLO_CON_BOT = {'bot_en', 'invitaciones'}


def medir(svs=None):
    """`{clave: {'ok', 'faltan', 'sobran', 'error'}}` de cada lista de `LISTAS`. `sobran`: los no socios que la lista trata
    como activos (TWR, TFC, FTN, EFA)."""
    svs = tabla() if svs is None else svs
    ss = set(socios(svs))
    viejos = {sv for sv, x in svs.items() if isinstance(x, dict) and not es_socio(x)}
    bot = bot_guilds()
    con_bot = {sv for sv in ss if bot is None or str(svs[sv]['guild_id']) in {g['g'] for g in bot}}
    out = {}
    for k, _n, _a, _c, _t, leer in LISTAS:
        try:
            hay = leer()
        except Exception as e:                           # noqa: BLE001
            out[k] = {'ok': False, 'faltan': [], 'sobran': [], 'error': '%s: %s' % (type(e).__name__, str(e)[:80])}
            continue
        if hay is None:
            out[k] = {'ok': False, 'faltan': [], 'sobran': [], 'error': 'no encontré la lista'}
            continue
        piden = con_bot if k in SOLO_CON_BOT else ss
        if k == 'ranking':
            # 🧭 un /setup sin aprobar no suma A PROPÓSITO (`tiers.pendientes_setup()`): espera el «Que sumen» de Dlx
            sys.path.insert(0, os.path.join(BASE, 'bot'))
            import tiers as TI
            piden = piden - set(TI.pendientes_setup(svs))
        faltan = sorted(piden - hay, key=lambda s: list(svs).index(s))
        sobran = sorted(viejos & hay) if k in ('servidores_de', 'multiplicadores', 'mapa', 'bot_en', 'niveles') else []
        out[k] = {'ok': not faltan and not sobran, 'faltan': faltan, 'sobran': sobran, 'error': ''}
    # 🚪 y en el Worker, los viejos tienen que decir `fuera: true` (si no, salen en el menú de /card)
    w = _worker()
    mal = sorted(sv for sv in viejos if sv in w and not w[sv]['fuera']) + sorted(sv for sv in ss if sv in w and w[sv]['fuera'])
    if mal:
        out['worker']['sobran'] = sorted(set(out['worker']['sobran']) | set(mal))
        out['worker']['ok'] = False
    return out


def aplicar(svs=None):
    """Suma a `bot/worker.js` y a `bot/paginas/mapa_datos.js` los socios que les faltan (las dos listas escritas que no
    pueden leer el repo). Sin carta de Servidor (`sinCarta`) salvo que esté en las camisetas (`que_cambio.SERVIDORES`).
    Devuelve `[(archivo, siglas)]`. ⚠️ El Worker hay que desplegarlo después (`python bot/desplegar.py`)."""
    svs = tabla() if svs is None else svs
    hechos = []
    nom = lambda sv: str(svs[sv].get('nombre') or sv).replace("'", "\\'")  # noqa: E731
    w = _worker()
    faltan = [sv for sv in socios(svs) if sv not in w]
    if faltan:
        sys.path.insert(0, os.path.join(BASE, 'bot'))
        import que_cambio as QC
        js = _leer('bot/worker.js')
        m = list(re.finditer(r"^  \{ sv: '[A-Z]+',[^\n]*\},\n", js, re.M))
        filas = ''.join("  { sv: '%s', nombre: '%s', guild: '%s', invita: '%s', sigla: '%s'%s },\n" % (
            sv, nom(sv), svs[sv]['guild_id'], svs[sv].get('invitacion') or '', sigla(sv, svs[sv]),
            '' if sv in QC.SERVIDORES else ', sinCarta: true') for sv in faltan)
        js = js[:m[-1].end()] + filas + js[m[-1].end():]
        io.open(os.path.join(BASE, 'bot', 'worker.js'), 'w', encoding='utf-8', newline='\n').write(js)
        hechos.append(('bot/worker.js', faltan))
    hay = _mapa()
    faltan = [sv for sv in socios(svs) if hay is not None and sv not in hay]
    if faltan:
        t = _leer('bot/paginas/mapa_datos.js')
        m = re.search(r"^[ \t]*partes: \[\['DRA', 'DRA'[^\n]*$", t, re.M)
        linea = m.group(0)
        i = linea.rindex(']]')
        linea = linea[:i] + ''.join("], ['%s', '%s', ''" % (sv, nom(sv)) for sv in faltan) + linea[i:]
        io.open(os.path.join(BASE, 'bot', 'paginas', 'mapa_datos.js'), 'w', encoding='utf-8',
                newline='\n').write(t[:m.start()] + linea + t[m.end():])
        hechos.append(('bot/paginas/mapa_datos.js', faltan))
    return hechos


#: cuántos días puede un servidor que entró solo faltar en las dos listas escritas sin dejar las pruebas en rojo
DIAS_RECIEN = 3


def recien(svs, faltan, hoy=None):
    """¿Todos los que faltan entraron solos con /setup hace `DIAS_RECIEN` días o menos? El Worker ya los conoce por `meta.nuevos`, así que
    no se rompe nada, y el ciclo no puede escribir fuera de `datos/`. Antes cada alta ponía en rojo el trabajo de otro: MOB, EFS y GDF en
    dos días (01/01/2027). Pura."""
    hoy = hoy or dt.date.today()

    def uno(sv):
        x = svs.get(sv) or {}
        try:
            d = dt.date.fromisoformat(str((x.get('setup') or {}).get('desde') or ''))
        except ValueError:
            return False
        return x.get('alta') == 'setup' and (hoy - d).days <= DIAS_RECIEN
    return bool(faltan) and all(uno(sv) for sv in faltan)


def faltan_de(sv, m=None):
    """Las listas (nombre que se lee) donde falta ese socio. Para el Dashboard y el doc."""
    m = medir() if m is None else m
    nom = {k: n for k, n, *_ in LISTAS}
    return [nom[k] for k, x in m.items() if sv in x['faltan']]


# ── las tres listas ──────────────────────────────────────────────────────────────────────────────────────────────────
def listas(svs=None, bot=None, niv=None, m=None):
    """Las tres listas de Dlx: `{'bot': [...], 'tiers': {1: [...], 2: [...], 3: [...]}, 'randoms': [...], 'viejos': [...],
    'medido': bool}`. `bot`: `[{g, n}]` (por defecto, `datos/bot_guilds.json`)."""
    svs = tabla() if svs is None else svs
    niv = niveles() if niv is None else niv
    bot = bot_guilds() if bot is None else bot
    m = medir(svs) if m is None else m
    por_g = {str(x.get('guild_id')): sv for sv, x in svs.items() if isinstance(x, dict) and x.get('guild_id')}
    sid = {str(x.get('guild_id')): k for k, x in solo_identidad().items() if isinstance(x, dict)}
    en = {str(g['g']) for g in bot or []}
    filas_bot, randoms = [], []
    for g in bot or []:
        sv = por_g.get(g['g'])
        es = sv if sv and es_socio(svs.get(sv)) else None
        f = {'g': g['g'], 'n': g['n'], 'sv': es, 'sigla': sigla(es, svs[es]) if es else '',
             'antes': sv if sv and not es else '', 'ids': sid.get(g['g'], '')}
        filas_bot.append(f)
        if not es:
            randoms.append(f)
    tiers = {1: [], 2: [], 3: [], 4: []}
    nom = {k: n for k, n, *_ in LISTAS}
    for sv in socios(svs):
        x = svs[sv]
        g = str(x['guild_id'])
        tiers[tier(sv, x, niv)].append({
            'sv': sv, 'sigla': sigla(sv, x), 'n': x.get('nombre') or sv, 'g': g,
            'bot': (g in en) if bot is not None else None,
            # 🎙️ el grabador entra a todo socio con una llave en juego o un evento anunciado (GRABAR_TODOS, grabador/index.js);
            # FFA, además, siempre (GRABAR_EN)
            'graba': ('siempre' if sv == 'FFA' else 'con llave o anuncio') if (bot is None or g in en) else 'no: sin bot',
            # ⚔️ el VS en vivo lee su chat si el vigía lo escucha (socio con bot) y menciona a quien `servidores_de` ubica
            'vs': (bot is None or g in en) and sv not in m.get('servidores_de', {}).get('faltan', []),
            'faltan': [nom[k] for k, y in m.items() if sv in y['faltan']]})
    viejos = [{'sv': sv, 'n': x.get('nombre') or sv, 'g': str(x.get('guild_id') or '')}
              for sv, x in svs.items() if isinstance(x, dict) and not es_socio(x)]
    return {'bot': filas_bot, 'tiers': tiers, 'randoms': randoms, 'viejos': viejos, 'medido': bot is not None}


def _md(s):
    return str(s or '').replace('|', '¦').replace('\n', ' ')


def doc(L=None, m=None):
    """El texto de docs/servidores.md (sin fecha: así sólo cambia cuando cambia algo)."""
    m = medir() if m is None else m
    L = listas(m=m) if L is None else L
    T = sum(len(v) for t, v in L['tiers'].items() if t != 4)
    o = ['# Los servidores de la Liga', '',
         '> Generado por `python herramientas/socios.py --doc`. No se edita a mano: la fuente es `datos/servidores.json`',
         '> (los socios, con `confirmado`), `datos/niveles.json` (el tier) y `datos/bot_guilds.json` (dónde está el bot,',
         '> lo anota `bot/tiers.py`). El Dashboard lo muestra en vivo en Servidores → «La lista de servidores».', '',
         '## 1. Todos los servidores donde está el bot', '']
    if not L['medido']:
        o += ['Todavía no se midió (falta `datos/bot_guilds.json`).', '']
    else:
        o += ['%d servidores: %d socios y %d que no son socios.' % (len(L['bot']), len(L['bot']) - len(L['randoms']),
                                                                    len(L['randoms'])), '',
              '| Servidor | ID | Socio |', '|---|---|---|']
        for f in L['bot']:
            o.append('| %s | `%s` | %s |' % (_md(f['n']), f['g'], f['sigla'] or 'no es socio'))
        o.append('')
    o += ['## 2. Los socios, por tier', '',
          '%d socios. «Bot»: si el bot está adentro. «Graba»: cuándo entra el grabador. «VS»: si el VS en vivo puede leer '
          'y mencionar ahí (se prende o apaga en el Dashboard). «Le falta»: las listas del código donde no está.' % T, '']
    for t in (1, 2, 3, 4):
        xs = L['tiers'][t]
        if t == 4 and not xs:
            continue
        o += ['### Tier %d (%d)' % (t, len(xs)), '', '| Sigla | Servidor | ID | Bot | Graba | VS | Le falta |', '|---|---|---|---|---|---|---|']
        for x in xs:
            o.append('| %s | %s | `%s` | %s | %s | %s | %s |' % (
                x['sigla'], _md(x['n']), x['g'], '¿?' if x['bot'] is None else ('sí' if x['bot'] else '**no**'), x['graba'],
                'sí' if x['vs'] else '**no**', _md(', '.join(x['faltan'])) or '—'))
        o.append('')
    o += ['## 3. Donde está el bot y no son socios (randoms)', '']
    if not L['medido']:
        o += ['Todavía no se midió.', '']
    elif not L['randoms']:
        o += ['Ninguno.', '']
    else:
        o += ['| Servidor | ID | Para qué |', '|---|---|---|']
        for f in L['randoms']:
            o.append('| %s | `%s` | %s |' % (_md(f['n']), f['g'], 'sacar Discord ID (`solo_identidad`: %s)' % f['ids'] if f['ids']
                                             else ('ex socio (%s)' % f['antes'] if f['antes'] else 'nada: nadie lo anotó')))
        o.append('')
    o += ['## Los que ya no son socios', '', 'Siguen anotados en `datos/servidores.json` por su historia; nada los trata como activos.', '']
    o += ['- %s · %s · `%s`' % (x['sv'], _md(x['n']), x['g']) for x in L['viejos']] + ['']
    o += ['## Las listas que se revisan', '', '| Lista | Dónde | Cómo se arma | Clase | Le faltan |', '|---|---|---|---|---|']
    for k, n, a, c, t, _l in LISTAS:
        x = m.get(k) or {}
        o.append('| %s | `%s` | %s | %s | %s |' % (_md(n), a, _md(c), t, _md(x.get('error') or ', '.join(x.get('faltan') or []))
                                                    or '—'))
    o.append('')
    return '\n'.join(o)


def red(tok=None):
    """`GET /users/@me/guilds` (sólo lectura). Devuelve `[{id, name, approximate_member_count}]` o `None`."""
    import requests
    tok = tok or os.environ.get('DISCORD_TOKEN') or ''
    if not tok:
        for linea in _leer('.env').splitlines():
            if linea.strip().startswith('DISCORD_TOKEN='):
                tok = linea.split('=', 1)[1].strip().strip('"\'')
    if not tok:
        return None
    try:
        r = requests.get(API + '/users/@me/guilds?with_counts=true', timeout=20,
                         headers={'Authorization': 'Bot ' + tok, 'User-Agent': 'DiscordBot (underlegends, 1.0)'})
        return r.json() if r.status_code == 200 else None
    except (OSError, ValueError):
        return None


def avisos_red(gs, svs=None):
    """Las dos preguntas de la auditoría: socios donde NO está el bot, y servidores donde está y nadie anotó."""
    svs = tabla() if svs is None else svs
    en = {str(g.get('id') or g.get('g')): str(g.get('name') or g.get('n') or '') for g in gs or []}
    sin_bot = [sv for sv in socios(svs) if str(svs[sv]['guild_id']) not in en]
    conocidos = {str(x.get('guild_id')) for x in svs.values() if isinstance(x, dict)} | \
                {str(x.get('guild_id')) for x in solo_identidad().values() if isinstance(x, dict)}
    sueltos = [(g, n) for g, n in en.items() if g not in conocidos]
    return sin_bot, sueltos


def _imprimir(L):
    print('\n══ 1. DONDE ESTÁ EL BOT (%s) ══' % (len(L['bot']) if L['medido'] else 'sin medir'))
    for f in L['bot']:
        print('   %-6s %-20s %s' % (f['sigla'] or '·', f['g'], f['n']))
    print('\n══ 2. LOS SOCIOS POR TIER ══')
    for t in (1, 2, 3, 4) if L['tiers'].get(4) else (1, 2, 3):
        print('   Tier %d: %s' % (t, ', '.join('%s%s' % (x['sigla'], '' if x['bot'] is not False else ' (sin bot)')
                                             for x in L['tiers'][t])))
    print('\n══ 3. LOS QUE NO SON SOCIOS ══')
    for f in L['randoms']:
        print('   %-20s %s%s' % (f['g'], f['n'], '  · solo IDs: ' + f['ids'] if f['ids'] else ''))


def _self_check():
    print('\n══ LOS SERVIDORES DE LA LIGA, EN TODAS SUS LISTAS ══\n')
    mal = 0

    def ok(c, q, extra=''):
        nonlocal mal
        mal += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, ('  ' + extra) if extra and not c else ''))

    # la regla, con datos de mentira
    S = {'DRA': {'confirmado': True, 'guild_id': '841017460341604382'}, 'VJO': {'guild_id': '111111111111111111', 'en_la_liga': False},
         'FUE': {'confirmado': True, 'en_la_liga': False, 'guild_id': '222222222222222222'},
         'NUE': {'confirmado': True, 'guild_id': '333333333333333333', 'tier': 3}, 'SIN': {'confirmado': True},
         'FFA': {'confirmado': True, 'guild_id': '1468472442925092958', 'sigla': 'FF'}}
    ok(socios(S) == ['DRA', 'NUE', 'FFA'], 'socio = confirmado, en la Liga y con guild (los viejos y los sin ID, no)')
    ok([sv for sv, _ in guilds(S)] == ['DRA', 'FFA', 'NUE'], 'el orden de los DM: PRIORIDAD primero, después el del archivo')
    ok(tier('NUE', S['NUE'], {'NUE': 4}) == 4 and tier('NUE', S['NUE'], {'NUE': 9}) == 1, 'un Tier 4 es 4, no cae a 1')
    ok(tier('NUE', S['NUE'], {}) == 3 and tier('NUE', S['NUE'], {'NUE': 1}) == 1 and tier('DRA', S['DRA'], {}) == 1
       and sigla('FFA', S['FFA']) == 'FF', 'el tier: lo elegido, el del archivo, 1; la sigla que se lee')
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'g.json')
        a = guardar_guilds([{'id': '22222222222222222', 'name': 'B'}, {'id': '111111111111111111', 'name': 'A'}], p)
        b = guardar_guilds([{'id': '111111111111111111', 'name': 'A', 'approximate_member_count': 9},
                            {'id': '22222222222222222', 'name': 'B'}], p)
        c = guardar_guilds([{'id': '111111111111111111', 'name': 'A2'}], p)
        ok(a and not b and c and _j(p)['guilds'] == [{'g': '111111111111111111', 'n': 'A2'}] and not guardar_guilds([], p),
           'bot_guilds.json se escribe sólo si cambia un ID o un nombre (los miembros no cuentan; vacío no pisa)')
    sb, su = avisos_red([{'id': '841017460341604382', 'name': 'DRA'}, {'id': '9' * 18, 'name': 'Suelto'}], S)
    ok(sb == ['NUE', 'FFA'] and su == [('9' * 18, 'Suelto')], 'la auditoría: socios sin bot y servidores sin anotar')

    N = {'AAA': {'alta': 'setup', 'setup': {'desde': '2027-01-02'}}, 'BBB': {'alta': 'setup', 'setup': {'desde': '2026-12-20'}},
         'CCC': {'setup': {'desde': '2027-01-02'}}, 'DDD': {'alta': 'setup'}}
    h = dt.date(2027, 1, 5)
    ok(recien(N, ['AAA'], h) and not recien(N, ['AAA'], dt.date(2027, 1, 6)) and not recien(N, ['AAA', 'BBB'], h)
       and not any(recien(N, [k], h) for k in ('BBB', 'CCC', 'DDD', 'ZZZ')) and not recien(N, [], h),
       'recién entrado con /setup: %d días de aviso, y después rojo; uno sin fecha o viejo, rojo siempre' % DIAS_RECIEN)

    # lo de verdad
    svs = tabla()
    ss = socios(svs)
    ok(len(ss) >= 19, '%d socios en datos/servidores.json' % len(ss))
    m = medir(svs)
    for k, n, a, c, t, _l in LISTAS:
        x = m[k]
        if x['error']:
            ok(t != 'falla', '%s (%s): %s' % (n, a, x['error']))
        elif t == 'falla' and k in ('worker', 'mapa') and not x['sobran'] and recien(svs, x['faltan']):
            print('   ⚠️  %s (%s): acaba de entrar con /setup: %s → python herramientas/socios.py --aplicar, y desplegar' % (
                n, a, ', '.join(x['faltan'])))
        elif t == 'falla':
            ok(x['ok'], '%s (%s): los %d socios' % (n, a, len(ss)),
               'falta: %s%s · %s%s' % (', '.join(x['faltan']) or '—', ' · activos y no son socios: ' + ', '.join(x['sobran'])
                                       if x['sobran'] else '', c, ' → python herramientas/socios.py --aplicar'
                                       if k in ('worker', 'mapa') else ''))
        else:
            print('   %s %s (%s): %s' % ('✅' if x['ok'] else '⚠️ ', n, a, 'todos' if x['ok'] else 'falta %s — %s' % (
                ', '.join(x['faltan'] + x['sobran']), c)))
    # los viejos, quietos: ni en el tier, ni en la lista del bot
    viejos = [sv for sv in svs if sv not in ss]
    ok(not set(viejos) & set(niveles()), 'los que no son socios (%s) no tienen tier' % ', '.join(viejos))
    # 📄 el doc, al día (aviso: lo regenera `--doc`; el ciclo cambia bot_guilds.json y no commitea docs/)
    hoy = _leer('docs/servidores.md')
    if hoy.strip() != doc(m=m).strip():
        print('   ⚠️  docs/servidores.md no está al día: python herramientas/socios.py --doc')
    else:
        print('   ✅ docs/servidores.md al día')
    print('\n%s' % ('🔴 %d mal' % mal if mal else '✅ todo bien'))
    return mal


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    a = sys.argv[1:]
    if '--auto' in a:
        sys.exit(1 if _self_check() else 0)
    if '--red' in a:
        gs = red()
        if gs is None:
            print('⚠️ no pude preguntarle a Discord (sin token o sin red): no aviso nada')
            return
        sin_bot, sueltos = avisos_red(gs)
        print('el bot está en %d servidores' % len(gs))
        for sv in sin_bot:
            print('⚠️ el bot NO está en %s (%s), que es socio' % (sigla(sv), sv))
        for g, n in sueltos:
            print('⚠️ el bot está en «%s» (%s) y no está anotado: ¿socio (Dashboard → Sumar un servidor) o sólo IDs '
                  '(`solo_identidad`)?' % (n, g))
        if not sin_bot and not sueltos:
            print('✅ el bot está en todos los socios, y todo servidor donde está tiene su lugar')
        if '--guardar' in a and guardar_guilds(gs):
            print('-> datos/bot_guilds.json')
        return
    if '--aplicar' in a:
        for rel, xs in aplicar() or [('nada que sumar', [])]:
            print('-> %s: %s' % (rel, ', '.join(xs) or 'los socios ya están en las dos listas escritas'))
        return
    if '--doc' in a:
        t = doc()
        os.makedirs(os.path.dirname(DOC), exist_ok=True)
        with io.open(DOC, 'w', encoding='utf-8', newline='\n') as f:
            f.write(t.rstrip('\n') + '\n')
        print('-> docs/servidores.md')
        return
    _imprimir(listas())


if __name__ == '__main__':
    main()
