# -*- coding: utf-8 -*-
"""🔴 EL FORO «『🔴』eventos-grabados» DE DRA: UN POST POR SERVIDOR, CON TODOS SUS EVENTOS (28/11/2026).

Dlx, 28/11: «no vamos a crear un post para cada uno, me parecería algo tonto… en uno alcanzaría todo, simplemente
tendríamos que poner la info necesaria y separadores, o sea FEBRERO, luego fechas, nombre del evento, o sea ser
específicos», «ahí pon el link del video de YouTube completo del evento» y «crea diferentes categorías y diferentes tags
para filtrar mejor».

LO QUE ARMA (`mensajes()`), en Components V2 —imagen y cajas, el estilo de los carteles de DRA, no un texto suelto—:
  · un post por servidor socio con eventos grabados: «[SIGLA] Nombre — eventos grabados», con su PORTADA (`portada_html()`):
    1200×800 (3:2), su escena y su color de fondo, su logo, su nombre y «eventos grabados» adentro de la ZONA SEGURA
    (x 230–970, y 92–708) que sobrevive al recorte 1:1 del teléfono y al 16:9. ⚠️ VA COMO ARCHIVO ADJUNTO del primer
    mensaje (`files[0]` = portada.png, `attachment://portada.png` en la galería): la tarjeta de la vista de galería sale de
    ahí, y una URL de afuera en una galería V2 no garantiza la miniatura (discord-api-docs #7531). Al editar se vuelve a
    adjuntar con el mismo `id: 0`, así REEMPLAZA (nunca dos portadas). El PNG se guarda en R2 sólo como caché
    (`paneles/grabados/`): se dibuja sólo si cambió su HTML. Todo eso es de bot/foros_dra.py, que hace lo mismo con los
    otros foros de DRA: se reusa (`dibujar()`, `partes()`, `SEGURA`, `hoja_recortes()`), no se copia
  · la caja con el color de su marca
  · adentro, los MESES como separadores (**NOVIEMBRE 2026**, el más nuevo arriba) y una línea por evento: el día y la hora
    (ET), el nombre exacto, el video entero de YouTube, la llave en la página (donde suenan las batallas) y cuántas batallas
  · si no entra en un mensaje (Discord: 4.000 caracteres de texto y 40 piezas por mensaje con V2), sigue en el siguiente del
    mismo hilo; los ids de cada uno quedan guardados (`grab_foro` del objeto)
  · un post fijado «📌 Cómo funciona» (`guia()`)
  · ETIQUETAS para filtrar, VARIAS (Dlx, 28/11: «es muy importante tener varias»), todas de los datos (`etiquetas()`):
    el Tier del servidor · «Con video» (hay link de YouTube) · el mes de su última grabación («Noviembre 2026») · el formato
    (1v1, 2v2, Pandillas, Triples, Todos contra todos: del nombre si lo dice, si no de la llave) · el tipo cuando el nombre
    lo dice (Evento de nuevos, Liga, Cypher; si no, Competencia) · «DRA» · y con lo que sobre, la sigla de los servidores
    con más eventos. Discord deja 20 en el foro y 5 por post: cada post toma las suyas en ese orden. Las de mes que ya no
    usa nadie se sacan del foro (son nuestras); las demás que haya puesto alguien a mano no se tocan

🔁 SE EDITA, NUNCA SE VUELVE A POSTEAR: cada post guarda la huella de lo publicado; si cambia (un evento nuevo, el video de
YouTube que llegó), se editan sus mensajes —primero se desarchiva el hilo— y se suman los que falten. Un mensaje que ya no
hace falta no se borra (los borra Dlx): queda con un «·».

DE DÓNDE SALE: los eventos, de la historia del objeto (`POST /grabados/foro-datos`, clave del ciclo: bot/grabados.js
`historia()`, que no se poda con los audios); los servidores, de `datos/servidores.json`, `bot/tiers.py` y
`datos/colores_sv_marca.json`. ⚠️ Nada de nadie: el foro lista eventos, no personas.

⚠️ PRENDIDO SÓLO CON `cfg.foro` (`python bot/grabados.py --config foro=true`): `--aplicar` con el foro apagado no hace nada.
Lo corre `shorts.yml` cada media hora (sólo edita lo que cambió).

Uso:
    python bot/grabados_foro.py --auto                 el self-check, sin red
    python bot/grabados_foro.py --vista [--muestra]    arma todo sin tocar Discord: json + html + png en la carpeta de vista
                                                        (--muestra: con las llaves reales de datos/llaves_t1.json, sin el objeto)
    python bot/grabados_foro.py --aplicar              publica / edita (sólo si cfg.foro está prendido)
"""
import datetime as dt
import hashlib
import html
import io
import json
import os
import re
import sys
import time

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path[:0] = [SCR, BASE]
# 🎀 la decoración de DRA (28/11/2026, Dlx: «hazlo más bonito… las decoraciones, las líneas»): el catálogo de bot/deco.js.
# El foro vive en DRA: sus emojis se ven
import deco as DECO  # noqa: E402
G = DECO.DRA
FORO = '1575848965503721523'
HUB = 'https://underlegends.pages.dev'
API = 'https://discord.com/api/v10'
V2 = 1 << 15
FIJADO = 2
#: lo que entra en un mensaje (Discord: 4.000 de texto y 40 piezas con V2), con margen
LIM_TEXTO, LIM_PIEZAS = 3600, 36
TAGS_MAX, TAGS_POST = 20, 5
MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE']
#: el tipo de evento, cuando el nombre lo dice (si no, «Competencia»: lo que se graba es una llave). En orden: gana el primero
#: ⚠️ «nuevos» en plural: «COMPE CHOP NUEVO CEO» (CYH) no es el evento de los que juegan por primera vez
TIPOS = [('Evento de nuevos', r'\bnuevos\b|primer evento'), ('Cypher', r'\bcypher'), ('Liga', r'\bliga\b|\bjornada\b|\bfecha \d')]
TIPO_BASE = 'Competencia'
GUIA = '_guia'
VISTA = os.environ.get('GRABADOS_VISTA') or os.path.join(os.environ.get('TEMP', '/tmp'), 'grabados_foro')


# ── LOS SERVIDORES ───────────────────────────────────────────────────────────────────────────────────────────────────
def _version(ruta):
    with open(ruta, 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()[:8]


def servidores():
    """`{SV: {sigla, nombre, tier, color, tag}}`: lo que el post muestra de cada servidor (la portada lee su escena y su
    logo de los archivos de la página: `portada_html()`)."""
    S = json.load(io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8'))['servidores']
    try:
        C = json.load(io.open(os.path.join(BASE, 'datos', 'colores_sv_marca.json'), encoding='utf-8')).get('usar') or {}
    except (OSError, ValueError):
        C = {}
    try:
        import tiers
        T = tiers.niveles(S) or {}
    except Exception:
        T = {}
    out = {}
    for sv, x in S.items():
        col = str(C.get(sv) or '#E41373').lstrip('#')
        out[sv] = {'sigla': x.get('sigla') or sv, 'nombre': x.get('nombre') or sv,
                   'tier': int(T.get(x.get('sigla') or sv) or T.get(sv) or x.get('tier') or 1),
                   'color': int(col, 16) if re.fullmatch(r'[0-9A-Fa-f]{6}', col) else 0xE41373, 'tag': x.get('tag') or ''}
    return out


def tipo_de(nombre):
    n = str(nombre or '').lower()
    for t, rx in TIPOS:
        if re.search(rx, n):
            return t
    return TIPO_BASE


MESES_TAG = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
RX_MES_TAG = re.compile(r'^(%s) \d{4}$' % '|'.join(MESES_TAG))
CON_VIDEO = 'Con video'
GUIA_TAG = 'Cómo funciona'
#: cuántos meses distintos como mucho (los más nuevos): con más, se comerían el lugar de las siglas
MESES_MAX = 3
_LLAVES = {}


def _llaves():
    """Las llaves (`datos/llaves_t1.json` y las de los servidores que no suman), por número: para el formato."""
    if not _LLAVES:
        for f in ('llaves_t1.json', 'llaves_sin_sumar.json'):
            try:
                _LLAVES.update(json.load(io.open(os.path.join(BASE, 'datos', f), encoding='utf-8')) or {})
            except (OSError, ValueError):
                pass
    return _LLAVES


def formato_de(e, llaves=None):
    """El formato de un evento: lo que dice su nombre («2VS2», «1 vs 1», «PANDILLAS», «triples») y, si no dice nada, lo
    que muestra su llave (cuántos lados tiene cada batalla, la forma más común). '' si no se sabe."""
    n = str(e.get('nombre') or '').lower()
    m = re.search(r'(\d)\s*v\s*s?\s*(\d)', n)
    if m:
        return '%sv%s' % m.groups()
    if 'pandilla' in n:
        return 'Pandillas'
    if 'triple' in n:
        return 'Triples'
    L = (llaves if llaves is not None else _llaves()).get(str(e.get('ll') or ''))
    if not L:
        return ''
    cuenta = {}
    for R in L.get('rondas') or []:
        for b in R.get('b') or []:
            lados = (b[0] if b else []) or []
            k = len(lados)
            f = ('Triples' if k == 3 else 'Todos contra todos' if k >= 4 else
                 '2v2' if k == 2 and all(re.search(r'\s(&|\+|y)\s', str(x)) for x in lados) else '1v1' if k == 2 else '')
            if f:
                cuenta[f] = cuenta.get(f, 0) + 1
    return max(cuenta, key=lambda f: cuenta[f]) if cuenta else ''


def mes_tag(dia):
    d = str(dia or '')
    return '%s %s' % (MESES_TAG[int(d[5:7]) - 1], d[:4]) if re.fullmatch(r'\d{4}-\d{2}-\d{2}', d) else ''


def candidatas(sv, eventos, S, llaves=None):
    """Las etiquetas que le corresponden a un post, en orden de prioridad (se quedan las 5 primeras que existan en el foro).

    ⚠️ PRIMERO LO QUE SEPARA UN POST DE OTRO: con el mes y «Competencia» adelante, la vista previa de 15 servidores reales
    dio las MISMAS cinco etiquetas en los 15 (Tier, «Noviembre 2026», «Con video», «1v1», «Competencia») y filtrar no
    servía para nada. Ahora: el Tier, la sigla (si el foro la tiene), los formatos, los tipos que no son «Competencia»,
    «Con video», el mes y al final «Competencia»."""
    x = S.get(sv) or {}
    out = ['DRA'] if sv == 'DRA' else []
    out += ['Tier %d' % x.get('tier', 1), x.get('sigla') or sv]
    fs = {}
    for e in eventos:
        f = formato_de(e, llaves)
        if f:
            fs[f] = fs.get(f, 0) + 1
    out += sorted(fs, key=lambda f: -fs[f])
    out += [t for t, _ in TIPOS if any(tipo_de(e.get('nombre')) == t for e in eventos)]
    if any(re.fullmatch(r'[A-Za-z0-9_-]{11}', str(e.get('yt') or '')) for e in eventos):
        out.append(CON_VIDEO)
    m = mes_tag(max((str(e.get('dia') or '') for e in eventos), default=''))
    if m:
        out.append(m)
    if any(tipo_de(e.get('nombre')) == TIPO_BASE for e in eventos):
        out.append(TIPO_BASE)
    return list(dict.fromkeys(out))


def etiquetas_post(sv, eventos, S, disponibles=None, llaves=None):
    """Las de un post: sus candidatas que el foro tiene, hasta 5."""
    return [t for t in candidatas(sv, eventos, S, llaves) if disponibles is None or t in disponibles][:TAGS_POST]


def etiquetas(por_sv, S, llaves=None):
    """Las del foro (máx. 20), por grupos: los Tiers y «DRA», «Con video», los tipos, los formatos, los meses (los
    `MESES_MAX` más nuevos) y, con lo que sobre, las siglas de los servidores con más eventos. Y «Cómo funciona»."""
    cand = {sv: candidatas(sv, evs, S, llaves) for sv, evs in por_sv.items()}
    usadas = {t for c in cand.values() for t in c}
    siglas = {(S.get(sv) or {}).get('sigla') or sv for sv in por_sv}
    tipos = [t for t, _ in TIPOS] + [TIPO_BASE]
    out = [t for t in ['DRA', 'Tier 1', 'Tier 2', 'Tier 3', CON_VIDEO] + tipos if t in usadas]
    formatos = sorted((t for t in usadas if t not in out and t not in siglas and not RX_MES_TAG.match(t) and not t.startswith('Tier')),
                      key=lambda t: -sum(c.count(t) for c in cand.values()))
    out += formatos
    meses = sorted((t for t in usadas if RX_MES_TAG.match(t)), key=lambda t: (t[-4:], MESES_TAG.index(t.split()[0])), reverse=True)
    out += meses[:MESES_MAX]
    por_tamano = sorted(por_sv, key=lambda sv: -len(por_sv[sv]))
    for sv in por_tamano:
        sg = (S.get(sv) or {}).get('sigla') or sv
        if len(out) < TAGS_MAX - 1 and sg not in out:
            out.append(sg)
    return out[:TAGS_MAX - 1] + [GUIA_TAG]


# ── EL POST ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def _hora(ini):
    if not ini:
        return ''
    try:
        import zoneinfo
        t = dt.datetime.fromtimestamp(int(ini) / 1000, zoneinfo.ZoneInfo('America/New_York'))
    except Exception:
        return ''
    return '%d:%02d %s' % ((t.hour % 12) or 12, t.minute, 'AM' if t.hour < 12 else 'PM')


def _limpio(s, n=90):
    s = re.sub(r'[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]', '', str(s or ''))
    s = re.sub(r'\s+', ' ', s).strip()
    # sin markdown que rompa la línea ni menciones
    return re.sub(r'([*_`~|>\[\]])', r'\\\1', s).replace('@', '@\u200b')[:n] or 'Evento'


def linea(e):
    """Un evento: «**27/11** · 9:20 PM ET · **NOMBRE**» y abajo el video entero, la llave y cuántas batallas. 🎀 En una
    cita, con el punto blanco de DRA (como la bienvenida de DRA)."""
    d = str(e.get('dia') or '')
    fecha = '%s/%s' % (d[8:10], d[5:7]) if re.fullmatch(r'\d{4}-\d{2}-\d{2}', d) else ''
    h = _hora(e.get('ini'))
    cab = ' · '.join(x for x in ('**%s**' % fecha if fecha else '', (h + ' ET') if h else '', '**%s**' % _limpio(e.get('nombre'))) if x)
    yt = str(e.get('yt') or '')
    partes = ['▶️ [El evento entero en YouTube](https://youtu.be/%s)' % yt if re.fullmatch(r'[A-Za-z0-9_-]{11}', yt) else '▶️ YouTube: pronto']
    if re.fullmatch(r'\d{1,9}', str(e.get('ll') or '')):
        partes.append('🎧 [Las batallas en la página](%s/freestyle-rap/llave/%s)' % (HUB, e['ll']))
    n = int(e.get('n') or 0)
    if n:
        partes.append('%d %s' % (n, 'batalla' if n == 1 else 'batallas'))
    return DECO.punto(cab + '\n' + ' · '.join(partes), G)


def meses(eventos):
    """`[(clave, «NOVIEMBRE 2026», [eventos])]`, el mes más nuevo primero y, adentro, el evento más nuevo primero."""
    g = {}
    for e in eventos:
        d = str(e.get('dia') or '')
        k = d[:7] if re.fullmatch(r'\d{4}-\d{2}-\d{2}', d) else '0000-00'
        g.setdefault(k, []).append(e)
    out = []
    for k in sorted(g, reverse=True):
        nom = '%s %s' % (MESES[int(k[5:7]) - 1], k[:4]) if k != '0000-00' else 'SIN FECHA'
        out.append((k, nom, sorted(g[k], key=lambda e: (str(e.get('dia') or ''), int(e.get('ini') or 0)), reverse=True)))
    return out


def titulo(sv, S):
    x = S.get(sv) or {}
    return ('[%s] %s · eventos grabados' % (x.get('sigla') or sv, x.get('nombre') or sv))[:100]


def _cabecera(sv, S, eventos):
    x = S.get(sv) or {}
    n = len(eventos)
    # sin repetir el título: Discord ya lo muestra arriba del post
    intro = ('%s **__%s__** · Tier %d · %d %s grabado%s\n%s\n%s'
             % (DECO.e('mic', G), _limpio(x.get('nombre') or sv, 80), x.get('tier', 1), n, 'evento' if n == 1 else 'eventos', '' if n == 1 else 's',
                DECO.punto('Cada evento entero en YouTube y sus batallas en la página: con tu Pase, ' + DECO.suave('todas enteras') + '.', G),
                DECO.linea(G)))
    return [_galeria(alt_de(sv, S)), {'type': 10, 'content': intro}]


#: el archivo adjunto de la portada (el mismo nombre que bot/foros_dra.py `PORTADA`)
PORTADA = 'portada.png'


def alt_de(sv, S):
    x = S.get(sv) or {}
    return 'Portada: %s, eventos grabados de la Liga Global' % (x.get('nombre') or sv)


def _galeria(alt):
    """La portada como ADJUNTO (`attachment://`): de ahí saca Discord la tarjeta de la galería del foro."""
    return {'type': 12, 'items': [{'media': {'url': 'attachment://' + PORTADA}, 'description': alt[:1000]}]}


def _con_portada(m, alt):
    """El primer mensaje lleva el adjunto `id: 0` (= `files[0]` del pedido multipart). Al editar, reemplaza al anterior."""
    return dict(m, attachments=[{'id': 0, 'filename': PORTADA, 'description': alt[:1000]}])


def _piezas(c):
    return 1 + sum(_piezas(x) for x in c.get('components') or []) + (1 if c.get('accessory') else 0) + len(c.get('items') or [])


def _texto(c):
    return len(c.get('content') or '') + sum(_texto(x) for x in c.get('components') or [])


def _mensaje(color, dentro):
    return {'flags': V2, 'allowed_mentions': {'parse': []}, 'components': [{'type': 17, 'accent_color': color, 'components': dentro}]}


def mes_tit(nom, sigue=False):
    """🎀 El separador de un mes: `### 📅 __NOVIEMBRE 2026__` (el calendario blanco de DRA; el animado dice «BEST»), con
    «· sigue» si viene de otro mensaje"""
    return '### %s __%s__%s' % (DECO.e('evento', G), nom, ' · sigue' if sigue else '')


def mensajes(sv, eventos, S):
    """Los mensajes del post de `sv`: el primero con la imagen y la cabecera, y los meses con sus eventos; lo que no entra
    sigue en otro mensaje (con «· sigue» en el mes partido). Cada uno entra en los topes de Discord."""
    color = (S.get(sv) or {}).get('color', 0xE41373)
    out, dentro = [], list(_cabecera(sv, S, eventos))

    def cerrar():
        nonlocal dentro
        out.append(_mensaje(color, dentro))
        dentro = []

    def poner(texto):
        # el separador va entre meses, nunca arriba de todo en un mensaje que sigue
        dentro.extend(([{'type': 14, 'divider': True, 'spacing': 2}] if dentro else []) + [{'type': 10, 'content': texto}])

    def lugar(extra_txt, extra_piezas):
        c = {'components': dentro}
        return _texto(c) + extra_txt <= LIM_TEXTO and _piezas(c) + 2 + extra_piezas <= LIM_PIEZAS

    for _k, nom, evs in meses(eventos):
        bloque, sigue = [], False
        for e in evs:
            ln = linea(e)
            tit = mes_tit(nom, sigue)
            prueba = '\n\n'.join([tit] + bloque + [ln])
            if not lugar(len(prueba), 2):
                if bloque:
                    poner('\n\n'.join([tit] + bloque))
                    sigue = True
                cerrar()
                bloque = []
            bloque.append(ln)
        if bloque:
            tit = mes_tit(nom, sigue)
            if not lugar(len('\n\n'.join([tit] + bloque)), 2):
                cerrar()
            poner('\n\n'.join([tit] + bloque))
    if dentro:
        cerrar()
    out[0] = _con_portada(out[0], alt_de(sv, S))
    return out


def guia():
    """📌 El post fijado: qué hay acá y qué da el Pase."""
    t = (DECO.titulo('Cómo funciona', G, emoji='📌') + '\n'
         'Acá está cada evento grabado de la Liga, un post por servidor y un mes debajo del otro.\n'
         + DECO.linea(G) + '\n'
         + DECO.punto('**__Con el Pase T__** escuchas en la página todas las batallas enteras y la grabación completa de cada evento, y acá '
                      'tienes el video entero de YouTube.', G) + '\n>\n'
         + DECO.punto('**__Sin el Pase__**, en la página de cada evento escuchas 30 segundos de cada batalla. Si rapeaste en ese evento, tu '
                      'batalla suena entera, gratis: entra con Discord.', G) + '\n\n'
         '🏷️ Filtra con las etiquetas: el Tier del servidor y el tipo de evento.\n'
         '💎 [Hazte Premium](%s/freestyle-rap/pase/premium) · 📅 [Los eventos de la Liga](%s/freestyle-rap/eventos)' % (HUB, HUB))
    alt = 'Portada: cómo funcionan los eventos grabados de la Liga Global'
    return [_con_portada(_mensaje(0xE41373, [_galeria(alt), {'type': 10, 'content': t}]), alt)]


# ── LA PORTADA ───────────────────────────────────────────────────────────────────────────────────────────────────────
def _fd():
    import foros_dra as FD
    return FD


CSS_PORTADA = """
.gb .kick{margin-top:22px}
.gb .nom{font-size:104px;margin:12px 0 10px}
.gb .sub{color:#F6F6F6}.gb .sub b{color:#F6F6F6;font-weight:700;border-bottom:4px solid var(--c)}
.gb.guia .nom{font-size:132px;margin:22px 0 14px}
"""


def _hex(c):
    return '#%06X' % (int(c) & 0xFFFFFF)


def portada_html(sv, S, eventos):
    """🖼️ La portada de un servidor (1200×800): su escena (`bot/paginas/banners/bot/<sv>.jpg`, la de bot/foros_dra.py) o un
    fondo de su color, su logo, su nombre, «Eventos grabados» y cuántos, todo centrado en la zona segura."""
    FD = _fd()
    x = S.get(sv) or {}
    col = _hex(x.get('color', 0xE41373))
    esc = FD._escena_sv({'sv': sv, 'banner': ''}, red=False)
    logo = FD._logo_sv(sv)
    ul = FD._b64(FD.PD.LOGO_CARTEL, 'image/png')
    ult = max((str(e.get('dia') or '') for e in eventos), default='')
    n = len(eventos)
    sub = '<b>%d</b> %s%s' % (n, 'evento' if n == 1 else 'eventos', (' · último %s/%s' % (ult[8:10], ult[5:7])) if len(ult) == 10 else '')
    fondo = ('<div class="esc" style="background-image:url(%s)"></div>' % esc) if esc else '<div class="sin"></div>'
    cuerpo = ('%s<div class="velo"></div>%s<div class="col sv gb"><span class="pill tier">Tier %d</span>%s'
              '<span class="pill kick">Eventos grabados</span>'
              '<div class="nom" data-fit="740"><span class="solido">%s</span></div><div class="sub">%s</div></div><div class="franja"></div>'
              % (fondo, ('<img class="ul" src="%s" alt="">' % ul) if ul else '', x.get('tier', 1),
                 ('<div class="logo"><img src="%s" alt=""></div>' % logo) if logo else '', html.escape(str(x.get('nombre') or sv)), sub))
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s%s</style></head><body>'
            '<div id="c" style="--c:%s;--t:%s">%s</div></body></html>') % (FD._fuentes(), FD.CSS_SV, CSS_PORTADA, col, FD.tinta(col), cuerpo)


def portada_guia_html():
    """La portada del post fijado: «Cómo funciona», con el magenta de la Liga."""
    FD = _fd()
    ul = FD._b64(FD.PD.LOGO_CARTEL, 'image/png')
    cuerpo = ('<div class="sin"></div><div class="velo"></div>%s<div class="col sv gb guia"><span class="pill tier">Liga Global</span>'
              '<span class="pill kick">Eventos grabados</span><div class="nom" data-fit="740"><span class="solido">Cómo funciona</span></div>'
              '<div class="sub">30 s para todos · <b>tu batalla</b> entera · todo con el <b>Pase T</b></div></div><div class="franja"></div>'
              % (('<img class="ul" src="%s" alt="">' % ul) if ul else ''))
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s%s</style></head><body>'
            '<div id="c" style="--c:#E41373;--t:%s">%s</div></body></html>') % (FD._fuentes(), FD.CSS_SV, CSS_PORTADA, FD.tinta('#E41373'), cuerpo)


R2_PORTADAS = 'paneles/grabados/'


def portada_png(clave, htm, carpeta):
    """Los bytes de la portada: de la caché de R2 si ya se dibujó ese HTML, si no se dibuja (y se guarda en la caché).
    Avisa si lo importante se salió de la zona segura."""
    import requests
    import subir_cartas as SC
    FD = _fd()
    k = '%s%s-%s.png' % (R2_PORTADAS, re.sub(r'[^a-z0-9]+', '-', clave.lower()).strip('-') or 'x', hashlib.sha1(htm.encode('utf-8')).hexdigest()[:10])
    try:
        r = requests.get('%s/%s' % (SC.PUBLICA, k), timeout=30)
        if r.status_code == 200 and r.content[:8] == b'\x89PNG\r\n\x1a\n':
            return r.content
    except Exception:
        pass
    ruta = FD.dibujar({clave: htm}, carpeta)[clave]
    for kk, caja in FD.fuera_de_zona({clave: FD.CAJAS.get(clave)}):
        print('foro: ⚠️ la portada de %s se sale de la zona segura: %r' % (kk, caja))
    with open(ruta, 'rb') as f:
        png = f.read()
    try:
        FD.subir_r2(k, png, 'image/png')
    except Exception:
        pass        # la caché es sólo eso
    return png


def huella(*xs):
    return hashlib.sha1(json.dumps(xs, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:16]


def plan(eventos, S):
    """Todo lo que el foro tendría que mostrar: `{sv: {titulo, tags, mensajes, huella}}` + la guía, y la lista de etiquetas."""
    por = {}
    for e in eventos:
        sv = str(e.get('sv') or '').upper()
        if sv in S:
            por.setdefault(sv, []).append(e)
    disponibles = etiquetas(por, S)
    posts = {}
    for sv, evs in sorted(por.items()):
        ms = mensajes(sv, evs, S)
        tg = etiquetas_post(sv, evs, S, disponibles)
        ph = portada_html(sv, S, evs)
        posts[sv] = {'titulo': titulo(sv, S), 'tags': tg, 'mensajes': ms, 'portada': ph,
                     'huella': huella(titulo(sv, S), tg, ms, hashlib.sha1(ph.encode('utf-8')).hexdigest())}
    g = guia()
    gh = portada_guia_html()
    posts[GUIA] = {'titulo': '📌 Cómo funciona', 'tags': [GUIA_TAG], 'mensajes': g, 'portada': gh,
                   'huella': huella('guia', g, hashlib.sha1(gh.encode('utf-8')).hexdigest()), 'fijado': True}
    return posts, disponibles


# ── DISCORD ──────────────────────────────────────────────────────────────────────────────────────────────────────────
def _token():
    import grabados
    return grabados._env('DISCORD_TOKEN')


def _dc(metodo, ruta, cuerpo=None, png=None):
    """Un pedido a Discord. Con `png`, multipart: `payload_json` + `files[0]` = portada.png (`partes()` de foros_dra)."""
    import requests
    kw = _fd().partes(cuerpo, png) if png is not None else {'json': cuerpo}
    for _ in range(4):
        r = requests.request(metodo, API + ruta, timeout=60, **kw,
                             headers={'Authorization': 'Bot ' + _token(), 'User-Agent': 'DiscordBot (https://underlegends.pages.dev, 1)'})
        if r.status_code == 429:
            time.sleep(float((r.json() or {}).get('retry_after', 2)) + 0.5)
            continue
        return r
    return r


def sincronizar_tags(necesarias):
    """Suma al foro las etiquetas que faltan (sin tocar las que ya hay) y devuelve `{nombre: id}`. Un PATCH del canal."""
    r = _dc('GET', '/channels/' + FORO)
    r.raise_for_status()
    hay = r.json().get('available_tags') or []
    nombres = {t['name'] for t in hay}
    faltan = [n for n in necesarias if n not in nombres]
    viejas = [t['name'] for t in hay if RX_MES_TAG.match(t['name']) and t['name'] not in necesarias]
    if faltan or viejas:
        lista = [{'id': t['id'], 'name': t['name'], 'moderated': t.get('moderated', False),
                  'emoji_id': t.get('emoji_id'), 'emoji_name': t.get('emoji_name')} for t in hay if t['name'] not in viejas]
        lista += [{'name': n[:20], 'moderated': n == GUIA_TAG} for n in faltan][:max(0, TAGS_MAX - len(lista))]
        r = _dc('PATCH', '/channels/' + FORO, {'available_tags': lista})
        r.raise_for_status()
        hay = r.json().get('available_tags') or []
        print('foro: etiquetas nuevas: %s%s' % (', '.join(faltan) or '—', (' · fuera: ' + ', '.join(viejas)) if viejas else ''))
    return {t['name']: t['id'] for t in hay}


def _al_worker(ruta, cuerpo):
    import grabados
    return grabados._al_worker(ruta, cuerpo)


def madrugada(ahora=None):
    """🌙 de 3 a 11 AM ET no se le manda nada a Discord (la regla de siempre: el ciclo duerme y de madrugada no suena nada)"""
    import zoneinfo
    t = ahora or dt.datetime.now(zoneinfo.ZoneInfo('America/New_York'))
    return 3 <= t.hour < 11


def portada(sv, P, carpeta):
    return portada_png(sv, P['portada'], carpeta)


def aplicar(forzar=False):
    if madrugada() and not forzar:
        print('foro: de madrugada no se toca Discord')
        return 0
    st, D = _al_worker('/grabados/foro-datos', {})
    if st != 200:
        print('foro: el Worker dijo %d' % st)
        return 1
    if not (D.get('cfg') or {}).get('foro') and not forzar:
        print('foro: apagado (python bot/grabados.py --config foro=true)')
        return 0
    S = servidores()
    posts, tags = plan(D.get('eventos') or [], S)
    ids = sincronizar_tags(tags)
    viejos = {p['sv']: p for p in D.get('posts') or []}
    hechos = 0
    import tempfile
    tmp = tempfile.mkdtemp(prefix='grab-foro-')
    for sv, P in posts.items():
        V = viejos.get(sv)
        if V and V.get('huella') == P['huella']:
            continue
        tags_id = [ids[t] for t in P['tags'] if t in ids][:TAGS_POST]
        png = portada(sv, P, tmp)
        if not V or not V.get('hilo'):
            r = _dc('POST', '/channels/%s/threads' % FORO, {'name': P['titulo'], 'applied_tags': tags_id, 'message': P['mensajes'][0]}, png)
            if not r.ok:
                print('foro: %s no se pudo crear (%d)' % (sv, r.status_code))
                continue
            hilo = r.json()['id']
            msgs = [hilo]
            if P.get('fijado'):
                _dc('PATCH', '/channels/' + hilo, {'flags': FIJADO})
        else:
            hilo, msgs = V['hilo'], list(V.get('mensajes') or [V['hilo']])
            _dc('PATCH', '/channels/' + hilo, {'archived': False, 'name': P['titulo'], 'applied_tags': tags_id})
            # 🖼️ con la portada otra vez: el adjunto `id: 0` reemplaza al de antes (nunca dos)
            r = _dc('PATCH', '/channels/%s/messages/%s' % (hilo, msgs[0]), P['mensajes'][0], png)
            if not r.ok:
                print('foro: %s no se pudo editar (%d)' % (sv, r.status_code))
                continue
        for i, m in enumerate(P['mensajes'][1:], 1):
            if i < len(msgs):
                _dc('PATCH', '/channels/%s/messages/%s' % (hilo, msgs[i]), m)
            else:
                r = _dc('POST', '/channels/%s/messages' % hilo, m)
                if r.ok:
                    msgs.append(r.json()['id'])
        # 🙅 lo que sobra no se borra (eso lo hace Dlx): queda con un punto
        for mid in msgs[len(P['mensajes']):]:
            _dc('PATCH', '/channels/%s/messages/%s' % (hilo, mid), {'flags': V2, 'components': [{'type': 10, 'content': '·'}]})
        _al_worker('/grabados/foro-guardar', {'sv': sv, 'hilo': hilo, 'mensajes': msgs, 'huella': P['huella']})
        hechos += 1
        time.sleep(0.5)
    print('foro: %d posts al día, %d editados o nuevos' % (len(posts), hechos))
    return 0


# ── LA VISTA ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def muestra():
    """Eventos de mentira con datos de verdad: las últimas llaves de datos/llaves_t1.json (nombre, servidor, día, batallas)."""
    L = json.load(io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8'))
    out = []
    for n in sorted(L, key=lambda k: int(k) if k.isdigit() else 0)[-90:]:
        x = L[n]
        d = str(x.get('dia') or x.get('fecha') or '')[:10]
        nb = sum(len(R.get('b') or []) for R in x.get('rondas') or [])
        yt = hashlib.sha1(n.encode()).hexdigest()[:11] if int(n) % 3 else ''
        ini = int(dt.datetime.fromisoformat(d + 'T21:00:00+00:00').timestamp() * 1000) + (int(n) % 5) * 1800000 if d else 0
        out.append({'ev': 'm-' + n, 'll': n, 'sv': x.get('sv') or '', 'nombre': x.get('nombre') or '', 'dia': d, 'ini': ini, 'n': nb, 'yt': yt})
    return out


def _md(t):
    t = html.escape(t)
    t = re.sub(r'\\([*_`~|>\[\]])', r'\1', t)
    t = re.sub(r'\[([^\]]+)\]\((https?://[^)]+)\)', r'<a href="\2">\1</a>', t)
    t = re.sub(r'^## (.*)$', r'<h2>\1</h2>', t, flags=re.M)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    return t.replace('\n', '<br>')


def _html(c, png=''):
    ty = c.get('type')
    if ty == 17:
        return '<div class="cont" style="border-left-color:#%06x">%s</div>' % (c.get('accent_color') or 0, ''.join(_html(x, png) for x in c['components']))
    if ty == 10:
        return '<div class="txt">%s</div>' % _md(c['content'])
    if ty == 14:
        return '<hr>'
    if ty == 12:
        return ''.join('<img class="gal" src="%s">' % html.escape(png if i['media']['url'] == 'attachment://' + PORTADA else i['media']['url'])
                       for i in c['items'])
    if ty == 9:
        return '<div class="sec"><div>%s</div><img class="th" src="%s"></div>' % (''.join(_html(x) for x in c['components']), html.escape(c['accessory']['media']['url']))
    return ''


CSS = ('body{margin:0;background:#313338;color:#dbdee1;font:15px/1.45 "gg sans","Segoe UI",sans-serif;padding:16px}'
       '.post{max-width:640px;margin:0 auto 28px}.titulo{font:700 20px/1.2 sans-serif;color:#f2f3f5;margin-bottom:6px}'
       '.tags span{display:inline-block;margin:0 6px 8px 0;padding:2px 8px;border-radius:10px;background:#404249;font-size:12px}'
       '.msg{margin:6px 0 14px}.msgn{font-size:11px;color:#949ba4;margin:10px 0 4px}'
       '.cont{background:#2b2d31;border-left:4px solid;border-radius:8px;padding:12px 14px}.txt{margin:6px 0}'
       '.txt h2{font-size:20px;margin:4px 0 6px;color:#f2f3f5}a{color:#00a8fc;text-decoration:none}b{color:#f2f3f5}'
       'hr{border:0;border-top:1px solid #3f4147;margin:12px 0}.gal{width:100%;border-radius:6px;display:block}'
       '.sec{display:flex;gap:12px;align-items:flex-start;justify-content:space-between}.th{width:84px;height:84px;border-radius:6px;object-fit:cover}')


def vista(eventos, carpeta):
    os.makedirs(carpeta, exist_ok=True)
    S = servidores()
    posts, tags = plan(eventos, S)
    FD = _fd()
    pngs = FD.dibujar({sv.strip('_'): P['portada'] for sv, P in posts.items()}, os.path.join(carpeta, 'portadas'))
    FD.hoja_recortes(pngs, os.path.join(carpeta, 'recortes.png'))
    fuera = FD.fuera_de_zona({k: FD.CAJAS.get(k) for k in pngs})
    print('vista: %d portadas 1200×800 · fuera de la zona segura: %s · recortes en %s' % (
        len(pngs), fuera or 'ninguna', os.path.join(carpeta, 'recortes.png')))
    hojas = []
    for sv, P in posts.items():
        png = 'portadas/%s.png' % sv.strip('_')
        with io.open(os.path.join(carpeta, '%s.json' % sv.strip('_')), 'w', encoding='utf-8') as f:
            json.dump({'titulo': P['titulo'], 'tags': P['tags'], 'mensajes': P['mensajes'], 'adjunto': 'files[0] = ' + PORTADA}, f, ensure_ascii=False, indent=1)
        cuerpo = ''.join('<div class="msgn">mensaje %d de %d · %d caracteres</div><div class="msg">%s</div>' % (
            i + 1, len(P['mensajes']), sum(_texto(c) for c in m['components']), ''.join(_html(c, png) for c in m['components']))
            for i, m in enumerate(P['mensajes']))
        hojas.append((sv, '<div class="post"><div class="titulo">%s</div><div class="tags">%s</div>%s</div>' % (
            html.escape(P['titulo']), ''.join('<span>%s</span>' % html.escape(t) for t in P['tags']), cuerpo)))
    for sv, h in hojas:
        with io.open(os.path.join(carpeta, '%s.html' % sv.strip('_')), 'w', encoding='utf-8') as f:
            f.write('<!doctype html><meta charset="utf-8"><style>%s</style>%s' % (CSS, h))
    with io.open(os.path.join(carpeta, 'tags.json'), 'w', encoding='utf-8') as f:
        json.dump(tags, f, ensure_ascii=False)
    print('vista: %d posts, %d etiquetas (%s) en %s' % (len(posts), len(tags), ', '.join(tags), carpeta))
    for sv, P in posts.items():
        print('   %-6s %-55s %d mensaje(s) · %s' % (sv, P['titulo'][:55], len(P['mensajes']), ', '.join(P['tags'])))
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            pg = b.new_page(viewport={'width': 700, 'height': 900})
            from comun import candado as CANDADO   # la página que dibuja no abre nada más (comun/candado.py)
            CANDADO.pon(pg)
            for sv, _h in hojas:
                pg.goto('file:///' + os.path.join(carpeta, '%s.html' % sv.strip('_')).replace('\\', '/'))
                pg.wait_for_timeout(600)
                pg.screenshot(path=os.path.join(carpeta, '%s.png' % sv.strip('_')), full_page=True)
            b.close()
    except Exception as e:
        print('vista: sin capturas (%s)' % type(e).__name__)
    return posts, tags


# ── EL SELF-CHECK ────────────────────────────────────────────────────────────────────────────────────────────────────
def _auto():
    fallas = []
    S = {'FFA': {'sigla': 'FFA', 'nombre': 'Freestyle For All', 'tier': 1, 'color': 0x26045B, 'tag': 'COMUNIDAD'},
         'WOF': {'sigla': 'WOF', 'nombre': 'World Of Freestyle', 'tier': 3, 'color': 0xD20608, 'tag': ''},
         'DRA': {'sigla': 'DRA', 'nombre': 'Discord Rap Español', 'tier': 1, 'color': 0x5964E0, 'tag': ''}}
    if [tipo_de(x) for x in ('DESGRACIAS EN TOKYO VOL 40', 'Cypher de los jueves', 'LIGA FMH JORNADA 3', 'Evento de Nuevos', 'Primer evento', 'COMPE CHOP NUEVO CEO')] != \
            ['Competencia', 'Cypher', 'Liga', 'Evento de nuevos', 'Evento de nuevos', 'Competencia']:
        fallas.append('tipo_de()')
    evs = [{'ev': 'a', 'll': '701', 'sv': 'FFA', 'nombre': 'VOL 40', 'dia': '2026-11-27', 'ini': 1764291600000, 'n': 9, 'yt': 'abcdefghijk'},
           {'ev': 'b', 'll': '650', 'sv': 'FFA', 'nombre': 'Cypher **raro** @everyone', 'dia': '2026-10-02', 'ini': 0, 'n': 4, 'yt': ''},
           {'ev': 'c', 'll': '702', 'sv': 'FFA', 'nombre': 'VOL 41', 'dia': '2026-11-28', 'ini': 0, 'n': 7, 'yt': ''}]
    M = meses(evs)
    if [m[1] for m in M] != ['NOVIEMBRE 2026', 'OCTUBRE 2026'] or [e['ev'] for e in M[0][2]] != ['c', 'a']:
        fallas.append('meses(): el mes más nuevo arriba y el evento más nuevo primero: %r' % [(m[1], [e['ev'] for e in m[2]]) for m in M])
    l0 = linea(evs[0])
    # 🎀 en una cita, con el punto blanco de DRA delante (28/11/2026)
    if not (l0.startswith('> %s **27/11** · ' % DECO.e('punto', G)) and '\n> ▶️ ' in l0 and 'ET' in l0 and 'https://youtu.be/abcdefghijk' in l0 and '/freestyle-rap/llave/701' in l0 and '9 batallas' in l0):
        fallas.append('linea(): %s' % l0)
    l1 = linea(evs[1])
    if 'YouTube: pronto' not in l1 or '@everyone' in l1 or '**raro**' in l1:
        fallas.append('linea() sin video, sin menciones ni markdown del nombre: %s' % l1)
    ms = mensajes('FFA', evs, S)
    txt = json.dumps(ms, ensure_ascii=False)
    if len(ms) != 1 or ms[0]['flags'] != V2 or ms[0]['components'][0]['type'] != 17 or ms[0]['components'][0]['components'][0]['type'] != 12:
        fallas.append('mensajes(): uno, V2, en una caja con la portada arriba')
    gal = ms[0]['components'][0]['components'][0]
    if gal['items'][0]['media']['url'] != 'attachment://portada.png' or ms[0].get('attachments') != [
            {'id': 0, 'filename': 'portada.png', 'description': alt_de('FFA', S)}]:
        fallas.append('mensajes(): la portada es un ADJUNTO (attachment://portada.png, id 0), no una URL: de ahí sale la galería')
    g0 = guia()[0]
    if g0['components'][0]['components'][0]['items'][0]['media']['url'] != 'attachment://portada.png' or g0['attachments'][0]['id'] != 0:
        fallas.append('guia(): también con su portada adjunta')
    if txt.index('NOVIEMBRE 2026') > txt.index('OCTUBRE 2026') or '"type": 14' not in txt:
        fallas.append('mensajes(): los meses con separador, noviembre antes que octubre')
    FD = _fd()
    pt = FD.partes(ms[0], b'PNG')
    if list(pt['files']) != ['files[0]'] or pt['files']['files[0]'][0] != PORTADA or json.loads(pt['data']['payload_json'])['attachments'][0]['id'] != 0:
        fallas.append('el pedido multipart: payload_json + files[0] = portada.png')
    if (FD.ANCHO, FD.ALTO) != (1200, 800) or tuple(FD.SEGURA) != (230, 92, 970, 708):
        fallas.append('la portada es 3:2 (1200×800) con la zona segura x 230–970, y 92–708: %r' % ((FD.ANCHO, FD.ALTO), FD.SEGURA))
    ph = portada_html('WOF', S, evs[:1])
    if 'class="col sv gb"' not in ph or 'Eventos grabados' not in ph or 'World Of Freestyle' not in ph or '.col{position:absolute;left:230px;top:92px;width:740px;height:616px' not in ph:
        fallas.append('portada_html(): lo importante en .col, que ES la zona segura')
    if 'Cómo funciona' not in portada_guia_html():
        fallas.append('portada_guia_html()')
    # 📐 y dibujada de verdad, si hay navegador (en esta PC; en CI no se baja uno sólo para esto): 1200×800 y lo importante
    # adentro de la zona segura, con el nombre más largo que hay
    if not os.environ.get('CI'):
        try:
            import tempfile
            from PIL import Image
            t = tempfile.mkdtemp(prefix='grab-portada-')
            largo = dict(S, LKR={'sigla': 'LKR', 'nombre': 'LATÍN KING RAP CHAMPIONS LEAGUE', 'tier': 3, 'color': 0x1A5FFF, 'tag': ''})
            rs = FD.dibujar({'LKR': portada_html('LKR', largo, evs), 'guia': portada_guia_html()}, t)
            for k, r in rs.items():
                if Image.open(r).size != (1200, 800):
                    fallas.append('la portada %s no mide 1200×800: %r' % (k, Image.open(r).size))
            fz = FD.fuera_de_zona({k: FD.CAJAS.get(k) for k in rs})
            if fz:
                fallas.append('lo importante se sale de la zona segura: %r' % fz)
        except ImportError:
            print('  ⓘ sin Playwright o PIL: la portada no se dibuja')
    # 🧱 muchos eventos: se parte en varios mensajes, cada uno en los topes, y el mes partido dice «sigue»
    muchos = [{'ev': 'x%d' % i, 'll': str(800 + i), 'sv': 'FFA', 'nombre': 'DESGRACIAS EN TOKYO VOLUMEN ESPECIAL NÚMERO %d' % i,
               'dia': '2026-%02d-%02d' % (9 + i % 3, 1 + i % 28), 'ini': 1764291600000, 'n': 8, 'yt': 'abcdefghijk'} for i in range(90)]
    mm = mensajes('FFA', muchos, S)
    tot = sum(_texto(c) for m in mm for c in m['components'])
    if len(mm) < 3 or any(sum(_texto(c) for c in m['components']) > 4000 or sum(_piezas(c) for c in m['components']) > 40 for m in mm):
        fallas.append('mensajes(): con 90 eventos, varios mensajes y cada uno en los topes (%d mensajes)' % len(mm))
    if any(m.get('attachments') for m in mm[1:]):
        fallas.append('mensajes(): sólo el primero lleva la portada')
    if any(m['components'][0]['components'][0]['type'] != 10 for m in mm[1:]):
        fallas.append('mensajes(): un mensaje que sigue arranca con el mes, no con un separador')
    if 'sigue' not in json.dumps(mm, ensure_ascii=False) or sum(json.dumps(m, ensure_ascii=False).count('youtu.be') for m in mm) != 90 or tot < 1000:
        fallas.append('mensajes(): los 90 eventos están, una sola vez, y el mes partido dice «sigue»')
    LL = {'701': {'rondas': [{'b': [[['Ana', 'Bea']], [['Cata', 'Dani']]]}, {'b': [[['Ana', 'Cata', 'Eli']]]}]},
          '650': {'rondas': [{'b': [[['Ana & Bea', 'Cata + Dani']]]}]},
          '702': {'rondas': [{'b': [[['A', 'B', 'C', 'D']]]}]}}
    if [formato_de(e, LL) for e in ({'nombre': 'VOL 16 2VS2'}, {'nombre': 'VOL 30 1 VS 1'}, {'nombre': 'qcyo rapeen Pandillas'},
                                    {'nombre': 'x', 'll': '701'}, {'nombre': 'x', 'll': '650'}, {'nombre': 'x', 'll': '702'},
                                    {'nombre': 'x', 'll': '999'})] != ['2v2', '1v1', 'Pandillas', '1v1', '2v2', 'Todos contra todos', '']:
        fallas.append('formato_de(): del nombre primero, si no de la llave')
    if mes_tag('2026-11-27') != 'Noviembre 2026' or mes_tag('') != '':
        fallas.append('mes_tag()')
    c = candidatas('DRA', [evs[1], evs[0]], S, LL)
    if c != ['DRA', 'Tier 1', '2v2', '1v1', 'Cypher', 'Con video', 'Noviembre 2026', 'Competencia']:
        fallas.append('candidatas(): Tier, el mes de la última, Con video, el formato, los tipos, la sigla: %r' % c)
    if candidatas('WOF', [evs[1]], S, LL) != ['Tier 3', 'WOF', '2v2', 'Cypher', 'Octubre 2026']:
        fallas.append('candidatas() sin video: %r' % candidatas('WOF', [evs[1]], S, LL))
    por = {'FFA': evs, 'WOF': evs[:1], 'DRA': evs[:1]}
    todas = etiquetas(por, S, LL)
    if todas[:4] != ['DRA', 'Tier 1', 'Tier 3', 'Con video'] or todas[-1] != 'Cómo funciona' or 'Noviembre 2026' not in todas \
            or 'FFA' not in todas or len(todas) > TAGS_MAX or len(set(todas)) != len(todas):
        fallas.append('etiquetas(): %r' % todas)
    tg = etiquetas_post('DRA', [evs[1], evs[0]], S, todas, LL)
    if tg != ['DRA', 'Tier 1', '2v2', '1v1', 'Cypher'] or len(tg) > TAGS_POST:
        fallas.append('etiquetas_post(): 5, en orden, de las del foro: %r' % tg)
    # 20 servidores con muchos meses: nunca más de 20, los meses topados y las siglas al final
    S20 = {('S%02d' % i): {'sigla': 'S%02d' % i, 'nombre': 'x', 'tier': 1 + i % 3, 'color': 1, 'tag': ''} for i in range(20)}
    p20 = {sv: [{'ev': sv + str(k), 'll': '', 'sv': sv, 'nombre': ['VOL 1v1', 'Liga 2v2', 'Cypher triples', 'Evento de nuevos'][k % 4],
                 'dia': '2026-%02d-10' % (1 + (i + k) % 12), 'yt': 'abcdefghijk' if k % 2 else ''} for k in range(i + 1)] for i, sv in enumerate(S20)}
    t20 = etiquetas(p20, S20, {})
    if len(t20) != TAGS_MAX or sum(1 for t in t20 if RX_MES_TAG.match(t)) > MESES_MAX or t20[-1] != 'Cómo funciona' \
            or 'Evento de nuevos' not in t20 or 'S19' not in t20:
        fallas.append('etiquetas() con 20 servidores: %r' % t20)
    posts, _t = plan(evs + [dict(evs[0], ev='z', sv='NOEXISTE')], S)
    if set(posts) != {'FFA', GUIA} or posts['FFA']['titulo'] != '[FFA] Freestyle For All · eventos grabados' or not posts[GUIA].get('fijado'):
        fallas.append('plan(): un post por servidor conocido, más la guía fijada')
    if posts['FFA']['huella'] != plan(evs, S)[0]['FFA']['huella'] or posts['FFA']['huella'] == plan(evs[:2], S)[0]['FFA']['huella']:
        fallas.append('huella(): igual con lo mismo, distinta si entra un evento')
    if 'Pase T' not in json.dumps(guia(), ensure_ascii=False) or '30 segundos' not in json.dumps(guia(), ensure_ascii=False):
        fallas.append('guia(): qué da el Pase T y los 30 s')
    fallas += _auto_aplicar(S, evs, muchos)
    # 🏷️ con los servidores y las llaves de verdad, los posts no pueden salir todos con las mismas etiquetas
    try:
        reales, _tg = plan(muestra(), servidores())
        juegos = {tuple(P['tags']) for k, P in reales.items() if k != GUIA}
        if len(reales) > 3 and len(juegos) < (len(reales) - 1) // 2:
            fallas.append('con datos de verdad, %d posts y sólo %d juegos de etiquetas distintos' % (len(reales) - 1, len(juegos)))
    except (OSError, ValueError, KeyError):
        pass
    for f in fallas:
        print('🔴 ' + f)
    print('todo ok · grabados_foro' if not fallas else '%d fallas' % len(fallas))
    return 1 if fallas else 0


def _auto_aplicar(S, evs, muchos):
    """`aplicar()` contra un Discord y un Worker de mentira: crea, no repite, edita, se parte, no borra, etiquetas."""
    g = globals()
    antes = {k: g[k] for k in ('_dc', '_al_worker', 'servidores', 'madrugada', 'portada')}
    con_png = []
    fallas, pedidos, estado = [], [], {'posts': {}, 'eventos': list(evs), 'foro': True, 'tags': [{'id': '9', 'name': 'Destacado'}]}

    class R:
        def __init__(self, j, st=200):
            self.j, self.status_code, self.ok = j, st, st < 400

        def json(self):
            return self.j

        def raise_for_status(self):
            pass

    n = [1590000000000000000]

    def dc(metodo, ruta, cuerpo=None, png=None):
        pedidos.append((metodo, ruta, cuerpo))
        if png is not None:
            con_png.append((metodo, ruta))
        if ruta == '/channels/' + FORO and metodo == 'GET':
            return R({'available_tags': estado['tags']})
        if ruta == '/channels/' + FORO and metodo == 'PATCH':
            estado['tags'] = [dict(t, id=t.get('id') or str(100 + i)) for i, t in enumerate(cuerpo['available_tags'])]
            return R({'available_tags': estado['tags']})
        if metodo == 'POST':
            n[0] += 1
            return R({'id': str(n[0])})
        return R({})

    def worker(ruta, cuerpo):
        if ruta == '/grabados/foro-datos':
            return 200, {'cfg': {'foro': estado['foro']}, 'eventos': estado['eventos'], 'posts': list(estado['posts'].values())}
        if ruta == '/grabados/foro-guardar':
            estado['posts'][cuerpo['sv']] = dict(cuerpo)
        return 200, {'ok': True}

    g.update(_dc=dc, _al_worker=worker, servidores=lambda: S, madrugada=lambda ahora=None: False, portada=lambda sv, P, c: b'PNG')
    try:
        estado['foro'] = False
        aplicar()
        if pedidos:
            fallas.append('aplicar(): con el foro apagado no toca Discord')
        estado['foro'] = True
        aplicar()
        hilos = [p for p in pedidos if p[0] == 'POST' and p[1].endswith('/threads')]
        if len(hilos) != 2 or not all(p[2]['message']['flags'] == V2 and p[2]['applied_tags'] for p in hilos):
            fallas.append('aplicar(): un hilo por servidor + la guía, en V2 y con etiquetas: %d' % len(hilos))
        if sorted(r for _m, r in con_png) != sorted(p[1] for p in hilos):
            fallas.append('aplicar(): cada hilo nuevo va con su portada como archivo: %r' % con_png)
        if not any(p[0] == 'PATCH' and p[1] == '/channels/' + FORO and any(t['name'] == 'Destacado' for t in p[2]['available_tags']) for p in pedidos):
            fallas.append('aplicar(): las etiquetas nuevas se suman sin borrar las que ya había')
        if not any(p == ('PATCH', '/channels/%s' % estado['posts'][GUIA]['hilo'], {'flags': FIJADO}) for p in pedidos):
            fallas.append('aplicar(): la guía queda fijada')
        pedidos.clear()
        aplicar()
        if [p for p in pedidos if p[0] in ('POST', 'PATCH') and p[1] != '/channels/' + FORO]:
            fallas.append('aplicar(): sin cambios no edita nada')
        # entran 90 eventos: el mismo hilo se edita y suma mensajes; nunca otro hilo
        estado['eventos'] = list(evs) + muchos
        pedidos.clear()
        aplicar()
        if any(p[1].endswith('/threads') for p in pedidos) or not any(p[0] == 'PATCH' and p[2] and p[2].get('archived') is False for p in pedidos):
            fallas.append('aplicar(): un evento nuevo EDITA el post (desarchivado), no crea otro')
        ms = estado['posts']['FFA']['mensajes']
        if ('PATCH', '/channels/%s/messages/%s' % (estado['posts']['FFA']['hilo'], ms[0])) not in con_png \
                or any(r.endswith('/messages') or any(r.endswith(x) for x in ms[1:]) for _m, r in con_png):
            fallas.append('aplicar(): al editar, la portada se vuelve a adjuntar al primer mensaje (la reemplaza) y a ningún otro')
        if len(ms) < 3:
            fallas.append('aplicar(): el post partido guarda los ids de cada mensaje: %r' % ms)
        # y si vuelve a entrar en menos mensajes, lo que sobra queda con un punto (no se borra)
        estado['eventos'] = list(evs)
        pedidos.clear()
        aplicar()
        if any(p[0] == 'DELETE' for p in pedidos) or not any(p[0] == 'PATCH' and p[2] and '·' in json.dumps(p[2], ensure_ascii=False) and p[1].endswith(ms[-1]) for p in pedidos):
            fallas.append('aplicar(): lo que sobra queda con «·» y no se borra')
    finally:
        g.update(antes)
    return fallas


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return _auto()
    if '--vista' in a:
        if '--muestra' in a:
            evs = muestra()
        else:
            try:
                st, D = _al_worker('/grabados/foro-datos', {})
            except Exception:
                st, D = 0, {}
            evs = (D or {}).get('eventos') or []
            if st != 200 or not evs:
                print('vista: el objeto no tiene eventos (%d): uso la muestra' % st)
                evs = muestra()
        i = a.index('--vista')
        carpeta = a[i + 1] if i + 1 < len(a) and not a[i + 1].startswith('--') else VISTA
        vista(evs, carpeta)
        return 0
    if '--aplicar' in a:
        return aplicar('--forzar' in a)
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
