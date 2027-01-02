# -*- coding: utf-8 -*-
"""🗂️ LOS TRES FOROS DE DRA, AL DÍA: servidores-rap, crews y ligas (Dlx, 28/11/2026).

    python bot/foros_dra.py --vista [carpeta]   dibuja cada imagen y cada publicación (PNG + HTML), sin tocar Discord ni R2
    python bot/foros_dra.py --ver               el plan contra lo que hay en Discord: cuántas crea, edita y deja (sólo lee)
    python bot/foros_dra.py --aplicar           lo hace (lo corre el ciclo, paso 2c2f; apagado hasta el sí de Dlx)
    python bot/foros_dra.py --aplicar --prender la primera vez, con el sí de Dlx a la vista previa
    python bot/foros_dra.py --auto              el self-check, sin red ni navegador

    opciones de --aplicar: --ya (sin esperar la hora) · --etiquetas (crea las etiquetas que falten en crews y ligas)
                           · --desfijar-viejo (saca el fijado de otro para fijar el del bot: un foro fija UNA publicación)

🔑 Dlx: *«¿Ves la categoría de servidores de RAP? Vamos a actualizar eso con la información actual, socios actuales y
todo eso. Sigue el estilo que tiene cada servidor y ponlo dentro de aquí. Lo mismo haz con CREWS y ligas, y pon botones
si es necesario, como cómo ascender, etc.»*. Y sus reglas de siempre para Discord: nada de mensajes planos —imagen con
estilo, cosas reales y botones que HACEN algo— y *«no todo debería llevar a la página»*.

LO QUE HAY EN CADA FORO
  · 〢🌎〉servidores-rap: una publicación por SOCIO ACTUAL (`tiers.niveles()`: confirmado y en la Liga; DRA no, es la
    casa y el foro vive adentro), con SU estilo: su escena de fondo (la del banner que aprobó su equipo en «Tu página»,
    o la portada de su bot), su color (`datos/colores_sv_marca.json`) y su logo. El texto: qué es (lo que escribió su
    equipo), su tier y qué le cuenta, sus eventos de la temporada, sus ligas, su multiplicador de la semana y sus redes.
    Botones: «Unirme» (su invitación de la Liga), «Su página» y «📅 Sus próximos eventos» (sólo a quien toca, sin ir a
    la página). La etiqueta: Tier 1, 2 o 3, de su tier. Hermandad, Aliado y Pagado NO: no hay ningún dato de hoy que
    diga quién es qué (eran la taxonomía de mayo de Dlx), y una etiqueta inventada es peor que ninguna.
    Y una fijada del bot, «📌 Tiers y beneficios», con «🚀 Cómo ascender de tier» y «🤝 Sumar mi servidor».
  · crews: una por crew (`datos/crews_vivas.json`) con su escudo o su logo, su tier (Bronce…Leyenda, `crews_tiers`),
    su gente y su Líder. Botones: «Ver la crew», «➕ Cómo unirme» (y adentro, «Pedir entrar», que hace lo mismo que
    `/crew unirme`) y «📈 Cómo sube de tier». Y una fijada, «📌 Cómo funcionan las crews», con «🛡️ Crear una crew».
  · ligas: una por liga EN JUEGO (`ligas.para_web()`: sin campeón, con sus canales y con una batalla en los últimos
    `LIGA_ACTIVA_DIAS`), con su tabla dibujada en los colores de su servidor y su afiche al lado. Botones: «Ver la
    tabla» (el top 10, sólo a quien toca), «La liga» y «Su servidor». La que ya tiene publicación se sigue editando
    cuando termina (con su campeón). El cartel fijado de ese foro es de `bot/paneles_dra.py` (`ligas`): no se toca.

⚠️ UNA PUBLICACIÓN POR COSA, QUE SE EDITA. Nunca otra: el hilo y el mensaje quedan en `datos/foros_dra.json` (en
`ARCHIVOS` de `bot/ci/guardar.sh`: un runner nuevo no tiene memoria) y sólo se tocan si cambió su FIRMA —el título, las
etiquetas, el texto, los botones y la huella de la imagen—. Si alguien borró el hilo (404), se vuelve a crear.
⚠️ LA IMAGEN VA A R2 (`paneles/foros/…`, pública, con su huella en el nombre: Discord guarda lo que bajó de una URL) y
se dibuja y se sube SÓLO cuando cambió su HTML. Un ciclo quieto no abre el navegador.
⚠️ LOS BOTONES QUE HACEN ALGO los atiende el Worker (`bot/foros.js`, `fo:<qué>:<de quién>`) con lo que este script
deja en R2 (`paneles/foros/info.json`): textos ya armados acá, con las reglas de verdad (`tiers.py`, `crews_tiers.py`,
`crews.js`), y los próximos eventos de cada socio. Ni KV ni el lobby entero: una lectura chica de R2 por clic. Hasta que
ese Worker esté desplegado (`WORKER_LISTO`), `--aplicar` publica sólo los botones de link.
⚠️ UN FORO FIJA UNA SOLA PUBLICACIÓN. En servidores-rap ya está la de Dlx («INFO 〉TIERS, BENEFICIOS, ETC»): la nuestra
sale sin fijar hasta que Dlx diga (`--desfijar-viejo`). Un bot no puede editar la de Dlx.
⚠️ APAGADO HASTA EL SÍ DE DLX (`ENCENDIDO`), una vez por hora como mucho (`CADA_MIN`) y nunca de 3 a 11 AM ET.
"""
import base64
import datetime as dt
import hashlib
import html
import io
import json
import os
import re
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, SCR, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

import paneles_dra as PD  # noqa: E402  el estilo de DRA (el cartel), las fuentes y cómo se encuentra un canal
import deco as DECO  # noqa: E402  🎀 la decoración de DRA (el título, el punto blanco, la línea): el catálogo de bot/deco.js

#: 🔒 hasta que Dlx apruebe la vista previa: con `False`, `--aplicar` no hace nada (salvo `--prender`)
ENCENDIDO = False
#: 🤖 el Worker con `bot/foros.js` desplegado: hasta entonces sólo salen los botones de link (uno sin handler contesta
#: «Esta interacción falló», que es peor que no tenerlo)
WORKER_LISTO = True
#: una vez por hora como mucho: casi nada de esto cambia más seguido
CADA_MIN = 55
#: una liga sin batallas en estos días no está «en juego» (si ya tiene publicación, se sigue editando igual)
LIGA_ACTIVA_DIAS = 45
#: entra a la firma: cambiarlo vuelve a editar todas una vez (no las vuelve a publicar)
VERSION = '1'

GUILD = PD.GUILD
HUB = 'https://underlegends.pages.dev'
WEB = HUB + '/freestyle-rap'
ESTADO = os.path.join(BASE, 'datos', 'foros_dra.json')
R2_DIR = 'paneles/foros/'
INFO_R2 = R2_DIR + 'info.json'
API = 'https://discord.com/api/v10'
#: el nombre de cada foro, como lo compara `PD.canal_de()` (NFKD, sólo letras y números)
FOROS = {'sv': 'servidoresrap', 'crews': 'crews', 'ligas': 'ligas'}
TAG_TIER = {1: 'Tier 1', 2: 'Tier 2', 3: 'Tier 3'}
#: el botón para agregar el bot: el mismo `BOT_LINK` de web/src/sumar2.jsx (administrador, con su propio rol)
BOT_LINK = ('https://discord.com/oauth2/authorize?client_id=1550026808404217926&permissions=8&integration_type=0'
            '&scope=bot+applications.commands')
#: los `que` que atiende `bot/foros.js` (`QUE` allá): el self-check compara las dos listas
QUE = ('tiers', 'sumar', 'ev', 'cu', 'cp', 'ct', 'cr', 'lt')
NEGRO, BLANCO, MAGENTA, VERDE = '#030304', '#F6F6F6', PD.MAGENTA, PD.VERDE
#: lo que suma cada tier, en palabras: COPIA de `DA` de web/src/sumar2.jsx (`['cuenta'|'tiene', frase]`). El self-check
#: compara las claves y el tipo con ese archivo: si allá se suma una, acá se pide
DA = {
    'suma': ('cuenta', 'tus eventos de {min} o más raperos suman a la Temporada'),
    'competitivo': ('cuenta', 'tus eventos cuentan para el Competitivo'),
    'duelos': ('cuenta', 'tus ligas cuentan como duelos'),
    'unirse': ('cuenta', 'sales en «Unirme a los Tier 1», el botón que suma gente a tu Discord con un toque'),
    'carta': ('tiene', 'la carta de tu servidor para tu gente'),
    'mes_awards': ('tiene', 'tus MES AWARDS'),
    'pagina': ('tiene', 'tu página en Socios'),
    'calendario': ('tiene', 'tus eventos en el calendario y la campana'),
    'ligas': ('tiene', 'tus ligas'),
    'panel': ('tiene', 'tu panel'),
    'estilos': ('cuenta', 'tus eventos dan estilos de juego'),
    'pases_t1': ('cuenta', 'regalas los Pases premium que te da la Liga a tus campeones'),
    'tarea_t1': ('cuenta', 'el Pase tiene una Tarea que lleva gente a tus eventos'),
    'redes2': ('tiene', '2 imágenes por semana para tus redes'),
    'redes5': ('tiene', '5 imágenes por semana para tus redes'),
    'consejo': ('tiene', 'tu voto en el consejo de socios'),
    'bienvenida': ('tiene', 'la bienvenida del bot a quien llega a tu Discord'),
    'perfil': ('tiene', 'el bot con el nombre, la foto y el banner de tu servidor'),
    'lo_nuevo': ('tiene', 'lo nuevo antes que nadie'),
    'prendas': ('tiene', 'la posibilidad de camisetas y prendas de tu servidor, hechas por la Liga'),
}
ORDEN_DA = ('suma', 'competitivo', 'duelos', 'estilos', 'unirse', 'pases_t1', 'tarea_t1', 'carta', 'mes_awards', 'redes2',
            'redes5', 'consejo', 'bienvenida', 'perfil', 'lo_nuevo', 'prendas', 'pagina', 'calendario', 'ligas', 'panel')
REDES = {'instagram': 'Instagram', 'youtube': 'YouTube', 'tiktok': 'TikTok', 'x': 'X', 'twitch': 'Twitch',
         'kick': 'Kick', 'facebook': 'Facebook', 'threads': 'Threads', 'discord': 'Discord', 'web': 'Web'}
MEDALLA = {1: '🥇', 2: '🥈', 3: '🥉'}


# ── lo básico ────────────────────────────────────────────────────────────────────────────────────────────────────────
def _e(s):
    return html.escape(str(s if s is not None else ''), quote=True)


def _j(*p):
    try:
        with io.open(os.path.join(BASE, *p), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def _h(x, n=16):
    return hashlib.sha256((x if isinstance(x, str) else json.dumps(x, ensure_ascii=False, sort_keys=True)).encode('utf-8')).hexdigest()[:n]


def _mil(n):
    return '{:,}'.format(int(round(float(n or 0)))).replace(',', '.')


def _limpio(s):
    return ' '.join(str(s or '').replace('_', ' ').split())


def _md(s):
    """Un texto de afuera (una descripción, un nombre) sin que su markdown ni sus menciones rompan el nuestro."""
    s = re.sub(r'<[@#&!][^>]*>|@everyone|@here', '', str(s or ''))
    return re.sub(r'([*_~`|>\[\]])', r'\\\1', s).strip()


def _hex(c, defecto=0x29B298):
    try:
        return int(str(c).lstrip('#')[:6], 16)
    except ValueError:
        return defecto


def tinta(hexa):
    """Negra sobre los colores claros, blanca sobre los oscuros (la `tinta()` de web/src/escudo.jsx)."""
    try:
        n = int(str(hexa).lstrip('#')[:6], 16)
    except ValueError:
        return BLANCO
    return NEGRO if (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150 else BLANCO


def _ahora():
    return dt.datetime.now(dt.timezone.utc)


def _iso(t):
    try:
        x = dt.datetime.fromisoformat(str(t).replace('Z', '+00:00'))
        return x if x.tzinfo else x.replace(tzinfo=dt.timezone.utc)
    except ValueError:
        return None


def _b64(ruta, tipo):
    try:
        return 'data:%s;base64,%s' % (tipo, base64.b64encode(open(ruta, 'rb').read()).decode())
    except OSError:
        return ''


def _b64_url(url, cache={}):                             # noqa: B006  (memoria de una corrida, a propósito)
    """Una imagen de R2 embebida (Chromium aislado no llega a la red). `''` si no se pudo."""
    if url in cache:
        return cache[url]
    out = ''
    try:
        import requests
        r = requests.get(url, timeout=20)
        if r.status_code == 200 and len(r.content) > 500:
            tipo = r.headers.get('content-type') or 'image/webp'
            out = 'data:%s;base64,%s' % (tipo.split(';')[0], base64.b64encode(r.content).decode())
    except Exception:                                    # noqa: BLE001
        out = ''
    cache[url] = out
    return out


def _temporada():
    try:
        from comun import temporada as T
        return str(T.ACTUAL or 't1').upper()
    except Exception:                                    # noqa: BLE001
        return 'T1'


def _nombres():
    """`{clave: nombre}` de la Lista, para mostrar a la gente de una crew por su nombre y no por su clave."""
    from comun.claves import clave
    out = {}
    for p in _j('datos', 'padron.json') or []:
        if isinstance(p, dict) and p.get('raw'):
            out.setdefault(clave(p['raw']), _limpio(p['raw']))
    return out


def _js_const(ruta, nombre):
    """Lee un `const NOMBRE = {…}` o `[…]` / `new Set([…])` de un archivo JS sin ejecutarlo: así el escudo de una crew
    se dibuja con los MISMOS catálogos que la página (web/src/escudo.jsx), sin copiarlos."""
    try:
        txt = io.open(os.path.join(BASE, ruta), encoding='utf-8').read()
    except OSError:
        return None
    m = re.search(r'const %s = (\{.*?\n\};|new Set\(\[.*?\]\);|\[.*?\];)' % re.escape(nombre), txt, re.S)
    if not m:
        return None
    cuerpo = m.group(1)
    if cuerpo.startswith('{'):
        return dict(re.findall(r"^\s+(\w+): '([^']*)',", cuerpo, re.M))
    return re.findall(r"'([^']*)'", cuerpo)


# ── 🛡️ el escudo armado de una crew (web/src/escudo.jsx, sin copiar sus piezas) ─────────────────────────────────────
_ESC = {}


def _esc_cat():
    if not _ESC:
        # las piezas, del catálogo único; las de `del_nombre()`, de la página
        for r, ks in (('bot/escudo_piezas.js', ('FORMAS', 'SIMBOLOS', 'DIVISIONES', 'TRAZO', 'HUECOS', 'COLORES')),
                      ('web/src/escudo.jsx', ('FORMAS_ANTES', 'SIMBOLOS_ANTES'))):
            for k in ks:
                _ESC[k] = _js_const(r, k)
    return _ESC


def leer_escudo(logo):
    """`{forma, simb, a, b, div, borde, c, sigla}` de un `esc:…`, o `None` (`leerEscudo()` de escudo.jsx)."""
    # 🧩 el que trae extras o un borde nuevo (26/12/2026) lo lee y lo dibuja comun/logo_crew.py, como en las cartas
    from comun import logo_crew as LC
    nuevo = LC.leer(logo)
    if nuevo and LC.es_nuevo(nuevo):
        return nuevo
    C = _esc_cat()
    m = re.match(r'^esc:([a-z]+)\.([a-z]+)\.([0-9a-f]{6})\.([0-9a-f]{6})(?:\.([a-z]+)\.([a-z]+)\.([0-9a-f]{6}))?(?:\.(\w{2,4}))?$',
                 str(logo or ''))
    if not m or not C.get('FORMAS') or m.group(1) not in C['FORMAS'] or m.group(2) not in (C.get('SIMBOLOS') or {}):
        return None
    e = {'forma': m.group(1), 'simb': m.group(2), 'a': m.group(3), 'b': m.group(4), 'div': 'liso', 'borde': 'fino',
         'c': m.group(4), 'sigla': m.group(8) or ''}
    if m.group(5):
        e.update(div=m.group(5), borde=m.group(6), c=m.group(7))
    return e


def del_nombre(nombre):
    """El escudo de una crew sin logo, sacado de su nombre (`delNombre()` de escudo.jsx: FNV-1a, `>>> 0`)."""
    C = _esc_cat()
    h = 2166136261
    for ch in str(nombre or '').lower().strip():
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    fa, sa, ca = C['FORMAS_ANTES'], C['SIMBOLOS_ANTES'], C['COLORES'][:10]
    e = {'forma': fa[h % len(fa)], 'simb': sa[(h >> 3) % len(sa)], 'a': ca[(h >> 7) % len(ca)], 'b': ca[(h >> 11) % len(ca)],
         'div': 'liso', 'borde': 'fino', 'sigla': ''}
    if e['b'] == e['a']:
        e['b'] = '0e0e10' if e['a'] == 'f6f6f6' else 'f6f6f6'
    e['c'] = e['b']
    return e


def svg_escudo(e, sigla=''):
    """El SVG del escudo (`Escudo` de escudo.jsx), 100 × 100 de viewBox."""
    from comun import logo_crew as LC
    if LC.es_nuevo(e):
        return LC.svg(e, sigla)
    C = _esc_cat()
    forma = C['FORMAS'][e['forma']]
    div = (C.get('DIVISIONES') or {}).get(e.get('div') or 'liso') or ''
    c = '#' + (e.get('c') or e['b'])
    borde = e.get('borde') or 'fino'
    trazo = e['simb'] in (C.get('TRAZO') or [])
    out = ['<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">']
    if div:
        out.append('<defs><clipPath id="cl"><path d="%s"/></clipPath></defs>' % forma)
    out.append('<path d="%s" fill="#%s"/>' % (forma, e['a']))
    if div:
        out.append('<path d="%s" fill="%s" clip-path="url(#cl)"/>' % (div, c))
    out.append('<path d="%s" fill="none" stroke="#030304" stroke-width="%d" stroke-linejoin="round"/>'
               % (forma, 8 if borde == 'grueso' else 4))
    if borde == 'doble':
        out.append('<path d="%s" fill="none" stroke="%s" stroke-width="3" stroke-linejoin="round" '
                   'transform="translate(50 50) scale(0.84) translate(-50 -50)"/>' % (forma, c))
    if e['simb'] == 'sigla':
        t = (e.get('sigla') or sigla or '?')[:4]
        out.append('<text x="50" y="50" dy="0.35em" text-anchor="middle" font-size="%d" font-weight="900" fill="#%s" '
                   'stroke="#030304" stroke-width="2" paint-order="stroke" font-family="Archivo">%s</text>'
                   % (36 if len(t) <= 2 else 29 if len(t) == 3 else 23, e['b'], _e(t)))
    else:
        out.append('<path d="%s" fill="%s" %s stroke="#%s" stroke-width="%d" stroke-linejoin="round" stroke-linecap="round"/>'
                   % (C['SIMBOLOS'][e['simb']], 'none' if trazo else '#' + e['b'],
                      'fill-rule="evenodd"' if e['simb'] in (C.get('HUECOS') or []) else '', e['b'], 6 if trazo else 2))
    out.append('</svg>')
    return ''.join(out)


# ── los datos ────────────────────────────────────────────────────────────────────────────────────────────────────────
def paginas_socios():
    """Lo que escribió el equipo de cada socio en «Tu página» (`paginasPublicas()` del objeto, público). `{}` sin red."""
    try:
        import requests
        from alertar import WORKER
        r = requests.get(WORKER + '/avisos/socio-paginas', timeout=10)
        if r.status_code == 200:
            return (r.json() or {}).get('paginas') or {}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las páginas de los socios no llegaron (%s): van con lo de datos/servidores.json' % str(e)[:60])
    return {}


def ligas_web():
    """Las ligas de la página (`ligas.para_web()`, las que tienen resultados) más las POR ARRANCAR: las que el lector ya
    conoce, sin resultados, con sus canales y con una próxima fecha anunciada (`prox`). `None` si no se pudo leer."""
    try:
        import ligas as LG
        out = (LG.para_web() or {}).get('ligas') or []
        ya = {x.get('id') for x in out}
        for lid, x in ((LG.hacia_afuera(LG.leer()) or {}).get('ligas') or {}).items():
            if lid in ya or x.get('_rec') or x.get('cerrada') or any(len(b) > 5 and b[5] for b in x.get('batallas') or []):
                continue
            if (x.get('prox') or {}).get('d') or (x.get('prox') or {}).get('t'):
                out.append({'id': lid, 'n': x.get('n'), 'sv': x.get('sv'), 'bat': 0, 'tabla': [], 'prox': x.get('prox'),
                            'flyer': ({'u': x['flyer']['url']} if str((x.get('flyer') or {}).get('url') or '').startswith('https://')
                                      else None),
                            'info': LG.info_de(lid) if hasattr(LG, 'info_de') else None})
        return out
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ las ligas no se leyeron (%s): el foro de ligas queda como está' % str(e)[:80])
        return None


def multiplicadores(ahora=None):
    """`{sv: ×}` de la semana en curso (`datos/multiplicadores.json`, que sortea bot/multiplicadores.py)."""
    ahora = ahora or _ahora()
    from comun import temporada as T
    if T.descanso(ahora.isoformat()):
        return {}                                        # 🌙 en pretemporada un multiplicador no suma nada
    for s in reversed((_j('datos', 'multiplicadores.json') or {}).get('semanas') or []):
        a, b = _iso(s.get('inicio')), _iso(s.get('fin'))
        if a and b and a <= ahora < b:
            return s.get('sv') or {}
    return {}


def proximos(ahora=None):
    """`{sv: [[nombre, unix, link], …]}`: los eventos anunciados que todavía no empezaron (`cuando.proximos()`)."""
    try:
        import cuando as CU
        an = (_j('datos', 'anuncios.json') or {}).get('anuncios') or []
        xs = CU.proximos(an, (ahora or _ahora()).replace(tzinfo=None), cuantos=500)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los próximos eventos no se leyeron (%s)' % str(e)[:80])
        return {}
    out = {}
    for x in xs:
        t = _iso(x.get('cuando'))
        if not t:
            continue
        link = ('https://discord.com/channels/%s/%s/%s' % (x['guild_id'], x['canal_id'], x['msg_id'])
                if x.get('guild_id') and x.get('canal_id') and x.get('msg_id') else '')
        out.setdefault(x.get('servidor') or '', []).append([_limpio(x.get('nombre'))[:90], int(t.timestamp()), link])
    return {k: v[:8] for k, v in out.items()}


def discord_info():
    """`{sv: {desc, miembros}}` de cada socio, de Discord (`GET /guilds/{id}`, sólo lee): la descripción de su servidor
    para quien no escribió la suya en «Tu página», y cuánta gente tiene. Sin token o sin red, `{}`."""
    h = _cab()
    if not h:
        return {}
    import tiers as TI
    svs = (_j('datos', 'servidores.json') or {}).get('servidores') or {}
    out = {}
    for sv in TI.niveles(svs):
        gid = (svs.get(sv) or {}).get('guild_id')
        if not gid or sv in TI.CASA:
            continue
        try:
            r = _pedir('GET', '%s/guilds/%s?with_counts=true' % (API, gid), headers=h)
        except Exception:                                # noqa: BLE001
            continue
        if r.status_code == 200:
            j = r.json()
            out[sv] = {'desc': _limpio(j.get('description'))[:300], 'miembros': j.get('approximate_member_count')}
        time.sleep(0.25)
    return out


def _gente(n):
    """Cuánta gente, redondeado para abajo (7.356 → «más de 7.300»): así la publicación no se edita cada hora."""
    try:
        n = int(n)
    except (TypeError, ValueError):
        return ''
    if n < 50:
        return ''
    paso = 100 if n >= 1000 else 10
    return 'Más de %s' % _mil(n // paso * paso)


def socios(paginas=None, ligas=None, ahora=None, dc=None):
    """Los socios de hoy, con lo que dicen sus publicaciones: `[{sv, sigla, nombre, tier, …}]`, por tier y eventos."""
    import tiers as TI
    svs = (_j('datos', 'servidores.json') or {}).get('servidores') or {}
    niv = TI.niveles(svs)
    nb = _j('datos', 'niveles.json') or {}
    sin_t, sin_c = TI.sin('suma', nb), TI.sin('competitivo', nb)
    col = (_j('datos', 'colores_sv_marca.json') or {}).get('usar') or {}
    mult = multiplicadores(ahora)
    ev = {}
    for x in (_j('datos', 'llaves_t1.json') or {}).values():
        if isinstance(x, dict) and x.get('sv'):
            ev[str(x['sv']).upper()] = ev.get(str(x['sv']).upper(), 0) + 1
    lg = {}
    for L in ligas or []:
        if es_activa(L, ahora):
            lg.setdefault(L.get('sv'), []).append((L.get('id'), L.get('n')))
    paginas = paginas or {}
    out = []
    for sv, t in niv.items():
        if sv in TI.CASA or t not in TI.DE_LA_LIGA:      # 🚪 un Tier 4 no tiene su publicación de socio
            continue
        x = svs.get(sv) or {}
        pg = paginas.get(sv) or {}
        sig = x.get('sigla') or sv
        out.append({
            'sv': sv, 'sigla': sig, 'nombre': _limpio(x.get('nombre') or sv), 'tier': t, 'tag': x.get('tag') or '',
            'color': col.get(sv) or '#7E8B89', 'desc': _limpio(pg.get('desc') or ((dc or {}).get(sv) or {}).get('desc'))[:600],
            'gente': _gente(((dc or {}).get(sv) or {}).get('miembros')),
            'redes': [[str(a), str(b)] for a, b in (pg.get('redes') or x.get('redes') or [])][:6],
            'banner': pg.get('banner') if str(pg.get('banner') or '').startswith('https://') else '',
            'invita': x.get('invitacion') or '', 'pagina': WEB + '/sv/' + sig, 'eventos': ev.get(sv, 0),
            'ligas': lg.get(sv) or [], 'suma': sv not in sin_t, 'comp': sv not in sin_c, 'mult': mult.get(sv),
            'min': TI.MIN_SOLO_TEMPORADA,
        })
    return sorted(out, key=lambda d: (d['tier'], -d['eventos'], d['nombre'].lower()))


def es_activa(L, ahora=None):
    """En juego: sin campeón, con sus canales y con una batalla en los últimos `LIGA_ACTIVA_DIAS`; o por arrancar, con su
    próxima fecha todavía por venir."""
    if L.get('fin') or L.get('cerrada'):
        return False
    if estado_liga(L) == 'Por arrancar':
        pr = L.get('prox') or {}
        t = _iso(pr.get('t')) or _iso(str(pr.get('d') or '') + 'T23:59:00Z')
        return bool(t) and t >= (ahora or _ahora())
    t = _iso(L.get('ult_t'))
    return bool(t) and ((ahora or _ahora()) - t).days <= LIGA_ACTIVA_DIAS


def _padron():
    """`{clave: fila de la Lista}` (la primera de cada clave)."""
    from comun.claves import clave
    out = {}
    for p in _j('datos', 'padron.json') or []:
        if isinstance(p, dict) and p.get('raw'):
            out.setdefault(clave(p['raw']), p)
    return out


def _verificados():
    return set((_j('datos', 'verificados.json') or {}).get('ids') or [])


ORDEN_ROL = {'lider': 0, 'colider': 1, 'veterano': 2, 'miembro': 3}
ROL = {'lider': 'Líder', 'colider': 'Colíder', 'veterano': 'Veterano', 'miembro': 'Miembro'}


def crews(ahora=None):
    """Las crews de hoy con su tier, su semana, su gente y su historia: `[{id, nombre, sigla, logo, gente, hist, …}]`.
    `gente`: `[{k, n, rol, v}]` por jerarquía (`v`: verificado, el único que lleva su cara en la portada)."""
    import crews_tiers as CT
    vivas = _j('datos', 'crews_vivas.json') or {}
    est = _j('datos', 'crews_tiers.json') or {}
    web = CT.para_web(est, vivas) if est else {'crews': {}}
    pad, ver = _padron(), _verificados()
    ult = ((est.get('ult') or {}).get('crews') or {})
    out = []
    for c in vivas.get('crews') or []:
        cid = c.get('id')
        if not cid:
            continue
        fila = (web.get('crews') or {}).get(cid) or [0, 0, 0]
        gente = []
        for g in c.get('gente') or []:
            if not g:
                continue
            p = pad.get(g[0]) or {}
            gente.append({'k': g[0], 'n': _limpio(p.get('raw')) or str(g[0]).capitalize(), 'rol': g[1] if len(g) > 1 else 'miembro',
                          'v': bool(p.get('discord_id')) and str(p.get('discord_id')) in ver})
        gente.sort(key=lambda x: (ORDEN_ROL.get(x['rol'], 9), x['n'].lower()))
        lider = next((x['n'] for x in gente if x['rol'] == 'lider'), '')
        out.append({'id': cid, 'nombre': _limpio(c.get('nombre') or cid), 'sigla': c.get('sigla') or '',
                    'logo': str(c.get('logo') or ''), 'desc': _limpio(c.get('desc'))[:300], 'entrada': c.get('entrada') or 'pedido',
                    'oficial': bool(c.get('oficial')), 'n': len(gente), 'max': int(vivas.get('max') or 20), 'lider': lider,
                    'gente': gente, 'tier': int(fila[0] or 0), 'pts': int(fila[1] or 0), 'jugaron': int(fila[2] or 0),
                    'req': c.get('req') or {}, 'pagina': WEB + '/crew/' + _url(cid), 'ult': ult.get(cid) or {},
                    'sem_ult': (est.get('ult') or {}).get('sem') or '',
                    'hist': [h for h in est.get('hist') or [] if len(h) >= 4 and h[1] == cid][:6]})
    return sorted(out, key=lambda d: (-d['tier'], -d['n'], d['nombre'].lower()))


def _url(s):
    from urllib.parse import quote
    return quote(str(s), safe='')


# ── 🖼️ las imágenes ──────────────────────────────────────────────────────────────────────────────────────────────────
def _fuentes():
    return PD._fuente_cartel() + PD._fuentes()


def _logo_sv(sv):
    p = os.path.join(BASE, 'bot', 'paginas', 'logos', str(sv).lower() + '.webp')
    return _b64(p, 'image/webp') if os.path.exists(p) else ''


def _escena_sv(d, red=True):
    """El fondo de un socio: el banner que aprobó su equipo, si no la portada de su bot (`bot/paginas/banners/bot/`)."""
    if d.get('banner') and red:
        b = _b64_url(d['banner'])
        if b:
            return b
    p = os.path.join(BASE, 'bot', 'paginas', 'banners', 'bot', str(d['sv']).lower() + '.jpg')
    return _b64(p, 'image/jpeg') if os.path.exists(p) else ''


#: 📐 LA PORTADA DE CADA PUBLICACIÓN, PARA LA VISTA DE GALERÍA (Dlx, 28/11/2026: «el tamaño perfecto para que se vea en
#: todos los dispositivos bien… en modo grande», «creo que es más cuadrado que un rectángulo»).
#: ⚠️ DISCORD NO PUBLICA CÓMO RECORTA. Lo que se sabe: la tarjeta de la galería en la compu mide ~354×236 (3:2, medido por
#: Dlx sobre servidores-rap), la imagen se RECORTA para llenarla (no se achica: es la queja de la gente en el centro de
#: ayuda de Discord) y en el teléfono y en la vista de lista los recortes son más cuadrados. Por eso: lienzo 3:2 de
#: 1200×800 y todo lo que importa —nombre, logo, el número— adentro de la ZONA SEGURA del centro, que sobrevive a un
#: recorte 1:1 (x 200–1000) y a uno 16:9 (y 62–737). Lo de afuera (escena, rayas, franja, el logo de UL) es decorado:
#: si se corta, no se pierde nada. `--vista` arma `recortes.png` con los tres recortes para mirarlo.
ANCHO, ALTO = 1200, 800
SEGURA = (230, 92, 970, 708)                             # x0, y0, x1, y1: 740 × 616, con aire adentro de 1:1 ∩ 16:9

CSS_BASE = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#030304}
#c{position:relative;width:1200px;height:800px;overflow:hidden;background:#030304;color:#F6F6F6;font-family:'Archivo',sans-serif}
.esc{position:absolute;inset:0;background-size:cover;background-position:center}
.sin{position:absolute;inset:0;background:radial-gradient(90% 80% at 50% 30%,var(--c) 0%,#030304 70%)}
.sin:after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.05) 0 2px,transparent 2px 22px)}
.velo{position:absolute;inset:0;background:radial-gradient(70% 75% at 50% 52%,rgba(3,3,4,.82) 0%,rgba(3,3,4,.62) 60%,rgba(3,3,4,.35) 100%)}
.col{position:absolute;left:230px;top:92px;width:740px;height:616px;display:flex;flex-direction:column;align-items:center;
  justify-content:center;text-align:center}
.ul{position:absolute;right:34px;top:30px;height:66px;width:auto;filter:drop-shadow(3px 3px 0 #030304)}
.franja{position:absolute;left:0;right:0;bottom:0;height:14px;background:var(--c)}
.pill{display:inline-block;background:var(--c);color:var(--t);font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;
  font-size:28px;letter-spacing:.16em;padding:5px 16px 3px;text-transform:uppercase;white-space:nowrap}
.nom{font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;font-stretch:125%;line-height:.95;text-transform:uppercase;
  white-space:nowrap;text-shadow:5px 5px 0 #030304;max-width:740px}
.sub{font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;font-size:32px;letter-spacing:.18em;text-transform:uppercase}
"""

CSS_SV = CSS_BASE + """
.logo{width:250px;height:250px;flex:none;border-radius:50%;background:#030304;border:9px solid var(--c);overflow:hidden;
  box-shadow:8px 8px 0 rgba(3,3,4,.9)}
.logo img{width:100%;height:100%;object-fit:cover}
.tier{margin-bottom:20px;font-size:30px;box-shadow:5px 5px 0 #030304}
.kick{margin-top:24px}
.sv .nom{font-size:110px;margin:14px 0 10px}
.sv .sub{color:#F6F6F6}.sv .sub b{color:var(--c);font-weight:700}
"""


def html_sv(d, red=True):
    """La portada de un socio, con SU estilo: su escena, su color, su logo y su nombre, centrados."""
    esc = _escena_sv(d, red)
    logo = _logo_sv(d['sv'])
    ul = _b64(PD.LOGO_CARTEL, 'image/png')
    fondo = ('<div class="esc" style="background-image:url(%s)"></div>' % esc) if esc else '<div class="sin"></div>'
    tag = ' · '.join(_e(x) for x in (d.get('tag'), d['sigla']) if x)
    cuerpo = ('%s<div class="velo"></div>%s<div class="col sv"><span class="pill tier">Tier %d</span>%s'
              '<span class="pill kick">Servidor socio · Liga Global</span>'
              '<div class="nom" data-fit="740"><span class="solido">%s</span></div><div class="sub">%s</div></div>'
              '<div class="franja"></div>'
              % (fondo, ('<img class="ul" src="%s" alt="">' % ul) if ul else '', d['tier'],
                 ('<div class="logo"><img src="%s" alt=""></div>' % logo) if logo else '', _e(d['nombre']), tag))
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body>'
            '<div id="c" style="--c:%s;--t:%s">%s</div></body></html>') % (_fuentes(), CSS_SV, d['color'], tinta(d['color']), cuerpo)


def _rayas(ancho=ANCHO, alto=ALTO):
    """Las diagonales del banner de DRA, desde las esquinas de abajo (fuera de la zona segura: son decorado)."""
    ls = ''
    for col, y1, x2 in ((VERDE, 430, 250), (MAGENTA, 520, 180), (MAGENTA, 560, 420), (VERDE, 620, 300)):
        for a, b in ((0, x2), (ancho, ancho - x2)):
            ls += '<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="%s" stroke-width="4"/>' % (a, y1, b, alto, col)
    return '<svg class="rayas" viewBox="0 0 %d %d">%s</svg>' % (ancho, alto, ls)


# ── 🎨 los colores de una crew: los de su escudo, o los que dominan su logo ──────────────────────────────────────────
def _mezcla(hexa, con, t):
    """`hexa` llevado hacia `con` en `t` (0–1)."""
    a = [int(hexa.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    b = [int(con.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)]
    return '#%02x%02x%02x' % tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def colores_de_imagen(datos):
    """Los dos colores que mandan en un logo (bytes): los más vistos y con más color, sin el negro ni el blanco del fondo.
    `None` si no se puede."""
    try:
        from PIL import Image
        import colorsys
        im = Image.open(io.BytesIO(datos)).convert('RGBA').resize((64, 64))
        cuenta = {}
        for r, g, b, a in (im.get_flattened_data() if hasattr(im, 'get_flattened_data') else im.getdata()):
            if a < 128:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum < 28 or lum > 236:
                continue
            k = (r // 24 * 24, g // 24 * 24, b // 24 * 24)
            cuenta[k] = cuenta.get(k, 0) + 1
        if not cuenta:
            return None
        def peso(kv):
            (r, g, b), n = kv
            s = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)[1]
            return n * (0.25 + s)
        orden = [k for k, _n in sorted(cuenta.items(), key=peso, reverse=True)]
        p = orden[0]
        s = next((k for k in orden[1:] if sum(abs(x - y) for x, y in zip(k, p)) > 150), None)
        f = lambda k: '#%02x%02x%02x' % k                # noqa: E731
        return f(p), (f(s) if s else '#f6f6f6')
    except Exception:                                    # noqa: BLE001
        return None


def _logo_bytes(c, red=True):
    lg = c.get('logo') or ''
    if lg.startswith('https://') and red:
        u = _b64_url(lg)
        if u:
            return base64.b64decode(u.split(',', 1)[1])
    p = os.path.join(BASE, 'bot', 'paginas', 'logos', 'crews', c['id'] + '.webp')
    if not lg.startswith('esc:') and os.path.exists(p):
        return open(p, 'rb').read()
    return None


def colores_crew(c, red=True):
    """`(principal, segundo)` de una crew: su escudo armado si lo tiene; si su logo es una imagen, los que dominan ahí; y
    si no, los del escudo de su nombre (el mismo que dibuja la página)."""
    e = leer_escudo(c.get('logo'))
    if e:
        return '#' + e['a'], '#' + e['b']
    b = _logo_bytes(c, red)
    cs = colores_de_imagen(b) if b else None
    if cs:
        return cs
    e = del_nombre(c['nombre'])
    return '#' + e['a'], '#' + e['b']


def _es_verificado(nombre, cache={}):                   # noqa: B006  (memoria de una corrida, a propósito)
    """¿Ese nombre de la Lista está verificado? (la cara va sólo para ellos, como en las cartas)"""
    if 'pad' not in cache:
        cache['pad'], cache['ver'] = _padron(), _verificados()
    from comun.claves import clave
    p = cache['pad'].get(clave(nombre or '')) or {}
    return bool(p.get('discord_id')) and str(p['discord_id']) in cache['ver']


def _cara(nombre, v):
    """La foto de alguien verificado (`comun/respaldo.py`, la misma de sus cartas), o `''`."""
    if not v:
        return ''
    try:
        from comun import respaldo as RE
        return RE.avatar(nombre) or ''
    except Exception:                                    # noqa: BLE001
        return ''


def _circulo(nombre, cara, tam, fondo, borde, clase=''):
    ini = ''.join(ch for ch in _limpio(nombre) if ch.isalnum())[:2].upper() or '?'
    if cara:
        return '<span class="cara %s" style="width:%dpx;height:%dpx;border-color:%s"><img src="%s" alt=""></span>' % (
            clase, tam, tam, borde, cara)
    return ('<span class="cara ini %s" style="width:%dpx;height:%dpx;border-color:%s;background:%s;color:%s;font-size:%dpx">%s</span>'
            % (clase, tam, tam, borde, fondo, tinta(fondo), int(tam * .4), _e(ini)))


CSS_CREW = CSS_BASE + """
#c{background:radial-gradient(85% 95% at 50% 38%,var(--p1) 0%,var(--p2) 62%,#030304 100%)}
.pat{position:absolute;inset:-260px;background-size:150px 150px;opacity:.11;transform:rotate(-14deg)}
.esq{position:absolute;width:520px;height:90px;transform:rotate(-35deg)}
.esq.a{left:-170px;top:30px;background:var(--p)}.esq.b{right:-170px;bottom:40px;background:var(--s)}
.cr{justify-content:center}
.top{display:flex;align-items:center;gap:32px;width:740px}
.escudo{width:236px;height:236px;flex:none;display:flex;align-items:center;justify-content:center;
  filter:drop-shadow(8px 8px 0 var(--s))}
.escudo svg,.escudo img{width:100%;height:100%;object-fit:contain}
.escudo img{border-radius:22px}
.info{flex:1;min-width:0;text-align:left}
.cw{font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;font-size:28px;letter-spacing:.2em;color:var(--sc);
  text-transform:uppercase}
.cr .nom{font-size:96px;color:#F6F6F6;text-shadow:5px 5px 0 var(--p2);margin:6px 0 14px;max-width:472px}
.fila{display:flex;align-items:center;gap:14px}
.sig,.tn{font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;font-size:40px;padding:2px 16px;text-transform:uppercase}
.sig{background:var(--s);color:var(--st)}.tn{background:var(--tc);color:var(--tt)}
.gente{display:flex;align-items:flex-end;gap:26px;margin-top:40px;width:740px}
.lid{display:flex;flex-direction:column;align-items:center;flex:none}
.lid b{font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;font-size:28px;margin-top:8px;max-width:190px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.corona{font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;font-size:22px;letter-spacing:.16em;background:var(--tc);
  color:var(--tt);padding:2px 10px;margin-top:-16px;position:relative;z-index:2}
.cara{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;border:5px solid;overflow:hidden;flex:none;
  font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;box-shadow:4px 4px 0 rgba(3,3,4,.8)}
.cara img{width:100%;height:100%;object-fit:cover}
.resto{display:flex;align-items:center;flex-wrap:wrap;gap:0;padding-bottom:40px}
.resto .cara{margin-left:-14px}.resto .cara:first-child{margin-left:0}
.mas{font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;font-size:30px;margin-left:12px}
.cuenta{margin-left:auto;text-align:right;padding-bottom:34px;font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;
  font-size:30px;letter-spacing:.08em;text-transform:uppercase;line-height:1.05}
.cuenta b{display:block;font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;font-size:62px;letter-spacing:0}
"""


def _patron_crew(c, red=True):
    """El fondo de la crew: su escudo (o su logo) repetido, tenue y girado."""
    e = leer_escudo(c.get('logo'))
    b = None if e else _logo_bytes(c, red)
    if b:
        return 'data:image/png;base64,' + base64.b64encode(b).decode()
    svg = svg_escudo(e or del_nombre(c['nombre']), c.get('sigla'))
    return 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode('utf-8')).decode()


def html_crew(c, red=True):
    """La portada de UNA crew, no de una plantilla: sus colores (los de su escudo o su logo), su escudo repetido de fondo,
    su logo grande, su tier, y su gente —el Líder adelante, con su cara si está verificado; si no, sus iniciales—."""
    import crews_tiers as CT
    tn, tc = CT.TIERS[min(max(c['tier'], 0), len(CT.TIERS) - 1)]
    p, s = colores_crew(c, red)
    p1, p2 = _mezcla(p, '#030304', .45), _mezcla(p, '#030304', .8)
    lid = next((g for g in c['gente'] if g['rol'] == 'lider'), None)
    otros = [g for g in c['gente'] if g is not lid]
    caras = ''.join(_circulo(g['n'], _cara(g['n'], g['v']), 78, s if i % 2 else p, '#030304') for i, g in enumerate(otros[:8]))
    mas = ('<span class="mas">+%d</span>' % (len(otros) - 8)) if len(otros) > 8 else ''
    lider = ('<div class="lid">%s<span class="corona">👑 LÍDER</span><b>%s</b></div>'
             % (_circulo(lid['n'], _cara(lid['n'], lid['v']), 150, p, tc), _e(lid['n']))) if lid else ''
    pat = _patron_crew(c, red)
    cuerpo = ('%s<div class="esq a"></div><div class="esq b"></div>'
              '<div class="col cr"><div class="top"><div class="escudo">%s</div><div class="info"><div class="cw">Crew · Liga Global</div>'
              '<div class="nom" data-fit="472"><span class="solido">%s</span></div><div class="fila">%s<span class="tn">%s</span></div>'
              '</div></div><div class="gente">%s<div class="resto">%s%s</div><div class="cuenta"><b>%d</b>de %d</div></div></div>'
              % (('<div class="pat" style="background-image:url(%s)"></div>' % pat) if pat else '', _logo_crew(c, red), _e(c['nombre']),
                 ('<span class="sig">%s</span>' % _e(c['sigla'])) if c['sigla'] else '', _e(tn), lider, caras, mas, c['n'], c['max']))
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body>'
            '<div id="c" style="--p:%s;--s:%s;--p1:%s;--p2:%s;--sc:%s;--st:%s;--tc:%s;--tt:%s">%s</div></body></html>') % (
        _fuentes(), CSS_CREW, p, s, p1, p2, _mezcla(s, '#f6f6f6', .25), tinta(s), tc, tinta(tc), cuerpo)


# ── 🏟️ las ligas: la portada es la IDENTIDAD, no la tabla ───────────────────────────────────────────────────────────
def estado_liga(L):
    if (L.get('fin') or {}).get('c') or L.get('cerrada'):
        return 'Terminada'
    if not int(L.get('bat') or 0) and not L.get('tabla'):
        return 'Por arrancar'
    return 'En juego'


def _paises_nombre():
    """`{CC: nombre}` de la Lista (la bandera del nombre y su país)."""
    out = {}
    for p in _j('datos', 'padron.json') or []:
        m = re.search('[\U0001F1E6-\U0001F1FF]{2}', str((p or {}).get('full') or ''))
        if m and p.get('pais'):
            out.setdefault(''.join(chr(ord(ch) - 0x1F1E6 + 65) for ch in m.group(0)), _limpio(p['pais']))
    return out


def pais_liga(L, nombres=None):
    """El país de una liga SÓLO si la liga lo dice (en su nombre o en su «cómo funciona»): el `cc` de `ligas.py` es el
    país de la HORA, y la Snake League no es argentina. `(cc, nombre)` o `('', '')`."""
    try:
        import ligas as LG
        cc = (LG.LIGAS.get(L.get('id')) or {}).get('cc') or ''
    except Exception:                                    # noqa: BLE001
        cc = ''
    nom = (nombres if nombres is not None else _paises_nombre()).get(cc.upper(), '')
    if not cc or not nom:
        return '', ''
    texto = PD._n(' '.join([str(L.get('n') or '')] + list(((L.get('info') or {}).get('fmt') or [])[:1])))
    return (cc.lower(), nom) if PD._n(nom) in texto else ('', '')


def formato_liga(L):
    """«Escritas», «2v2» o «1v1», de lo que dicen la liga y sus batallas; `''` si no hay con qué."""
    t = PD._n(' '.join([str(L.get('n') or '')] + list((L.get('info') or {}).get('fmt') or [])))
    if 'escrit' in t:
        return 'Escritas'
    lados = [x for f in L.get('fechas') or [] for b in f.get('b') or [] for x in b[:2] if x]
    if not lados:
        return ''
    dos = sum(1 for x in lados if re.search(r'\s(&|y|\+|/|x)\s', ' %s ' % x))
    return '2v2' if dos * 2 >= len(lados) else '1v1'


CSS_LIGA = CSS_BASE + """
.velo{background:linear-gradient(135deg,var(--ca) 0%,rgba(3,3,4,.78) 45%,rgba(3,3,4,.9) 100%)}
.bandera{position:absolute;left:-60px;top:46px;width:330px;height:62px;transform:rotate(-30deg);background-size:cover;
  background-position:center;box-shadow:0 0 0 6px #030304}
.lg{flex-direction:row;align-items:center;justify-content:center;gap:28px;text-align:left}
.fly{flex:none;width:312px;height:400px;border:6px solid var(--c);box-shadow:10px 10px 0 rgba(3,3,4,.85);transform:rotate(-2deg);
  background:#030304;overflow:hidden}
.fly img{width:100%;height:100%;object-fit:cover}
.der{width:380px;display:flex;flex-direction:column;align-items:flex-start}
.der.sola{width:740px;align-items:center;text-align:center}
.cab{display:flex;align-items:center;gap:14px}
.cab img{width:70px;height:70px;border-radius:50%;border:5px solid var(--c);background:#030304}
.lg .nom{font-size:72px;white-space:normal;margin:16px 0 22px;max-width:100%}
.der.sola .nom{font-size:104px}
.head{display:flex;align-items:center;gap:18px}
.der.sola .head{justify-content:center}
.head .txt b{display:block;font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;font-size:44px;line-height:1;
  text-transform:uppercase;white-space:nowrap}
.head .txt .meta{display:block;font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;font-size:24px;letter-spacing:.08em;white-space:nowrap;
  margin-top:6px;text-transform:uppercase;opacity:.9}
.etq{display:inline-block;font-family:'Barlow Condensed','Archivo',sans-serif;font-weight:700;font-size:26px;letter-spacing:.18em;
  padding:3px 12px;margin-bottom:8px;background:var(--c);color:var(--t)}
.etq.oro{background:#F5C542;color:#030304}
.cara{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;border:6px solid;overflow:hidden;flex:none;
  font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;box-shadow:6px 6px 0 rgba(3,3,4,.85)}
.cara img{width:100%;height:100%;object-fit:cover}
.fecha b{font-size:64px}
"""


def html_liga(L, d, red=True):
    """La portada de una liga: la escena y los colores de su servidor, su nombre grande, su afiche si tiene, y UNA cosa
    que cambia con su estado —en juego, la cara del que va arriba («LÍDER»); terminada, la del campeón («CAMPEÓN»); por
    arrancar, el día que arranca—. La tabla va adentro de la publicación, en texto."""
    esc = _escena_sv(d, red) if d else ''
    col = (d or {}).get('color') or '#29B298'
    rgb = tuple(int(col.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4))
    logo = _logo_sv(L.get('sv'))
    fl = (L.get('flyer') or {}).get('u') or ''
    fly = _b64_url(fl) if (fl and red) else ''
    est = estado_liga(L)
    tam = 128 if fly else 168
    if est == 'Terminada' and (L.get('fin') or {}).get('c'):
        n = _limpio(L['fin']['c'])
        head = '%s<div class="txt"><span class="etq oro">🏆 CAMPEÓN</span><b data-fit="%d"><span class="solido">%s</span></b></div>' % (
            _circulo(n, _cara(n, _es_verificado(n)), tam, col, '#F5C542'), 220 if fly else 460, _e(n))
    elif est == 'Por arrancar':
        t0 = _iso((L.get('prox') or {}).get('t')) or _iso((L.get('prox') or {}).get('d'))
        dia = PD._et(t0.isoformat()).strftime('%d/%m') if t0 else 'pronto'
        head = '<div class="txt fecha"><span class="etq">ARRANCA</span><b>%s</b></div>' % _e(dia)
    else:
        t = (L.get('tabla') or [[]])[0]
        n = _limpio(t[0]) if t else ''
        head = ('%s<div class="txt"><span class="etq">👑 LÍDER</span><b data-fit="%d"><span class="solido">%s</span></b><span class="meta">%s pts · %d batallas</span></div>' % (
            _circulo(n, _cara(n, _es_verificado(n)), tam, col, col), 220 if fly else 460, _e(n), _mil(t[3] if len(t) > 3 else 0), int(L.get('bat') or 0))) if n else ''
    cc, _nom = pais_liga(L)
    bandera = ''
    if cc:
        try:
            from comun import banderas as BA
            src = BA.src(cc)
            bandera = ('<div class="bandera" style="background-image:url(%s)"></div>' % src) if src else ''
        except Exception:                                # noqa: BLE001
            bandera = ''
    der = ('<div class="der%s"><div class="cab">%s<span class="pill">Liga · %s</span></div>'
           '<div class="nom" data-alto="%d">%s</div><div class="head">%s</div></div>'
           % ('' if fly else ' sola', ('<img src="%s" alt="">' % logo) if logo else '', _e((d or {}).get('sigla') or L.get('sv')),
              220 if fly else 230, _e(L.get('n')), head))
    cuerpo = ('%s<div class="velo"></div>%s<div class="col lg">%s%s</div><div class="franja"></div>'
              % (('<div class="esc" style="background-image:url(%s)"></div>' % esc) if esc else '<div class="sin"></div>', bandera,
                 ('<div class="fly"><img src="%s" alt=""></div>' % fly) if fly else '', der))
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body>'
            '<div id="c" style="--c:%s;--t:%s;--ca:rgba(%d,%d,%d,.55)">%s</div></body></html>') % (
        _fuentes(), CSS_LIGA, col, tinta(col), rgb[0], rgb[1], rgb[2], cuerpo)


CSS_CARTEL = CSS_BASE + """
#c{color:#EFEFEF}
.rayas{position:absolute;inset:0;width:1200px;height:800px}
.marca{display:flex;align-items:center;gap:16px;font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;font-stretch:125%;
  font-size:34px;text-transform:uppercase;margin-bottom:26px}
.marca img{height:60px;width:auto}
.g{position:relative;font-family:'UL Cartel','Archivo',sans-serif;font-weight:900;font-stretch:125%;line-height:1;
  text-transform:uppercase;white-space:nowrap}
.g .eco{position:absolute;left:0;color:transparent}
.g .solido{position:relative;z-index:1}
.arriba{font-size:76px;color:#E41373}.arriba .eco{-webkit-text-stroke:2px #29B298}
.grande{font-size:200px;color:#29B298;margin:4px 0 26px}.grande .eco{-webkit-text-stroke:3px #E41373}
.linea{display:flex;align-items:center;justify-content:center;gap:24px;font-size:46px;color:#EFEFEF}
.chev{position:relative;width:56px;height:56px;flex:none}
.chev i{position:absolute;left:0;width:56px;height:34px}.chev i:first-child{top:0}.chev i:last-child{top:22px}
"""


def html_cartel(arriba, grande, linea):
    """El cartel de DRA (`PD.html_cartel()`: magenta, teal, ecos, chevrones y rayas) rehecho en 3:2 y centrado, para que
    sobreviva al recorte de la galería. El de 1920×1080 dejaba «SERVIDORES SOCIOS» fuera del recorte cuadrado."""
    def chev(a, b):
        v = lambda c: ('<i><svg viewBox="0 0 104 62" width="56" height="34"><polyline points="8,8 52,50 96,8" fill="none" '
                       'stroke="%s" stroke-width="20"/></svg></i>' % c)
        return '<span class="chev">%s%s</span>' % (v(a), v(b))
    ecos_a = ''.join('<span class="eco" style="top:%.2fem;opacity:%.2f">%s</span>' % (-0.22 * i, 1 - 0.3 * (i - 1), _e(arriba))
                     for i in (2, 1))
    ecos_g = ''.join('<span class="eco" style="top:%.2fem;opacity:%.2f">%s</span>' % (0.12 * i, 1 - 0.25 * (i - 1), _e(grande))
                     for i in (3, 2, 1))
    ul = _b64(PD.LOGO_CARTEL, 'image/png')
    cuerpo = ('%s<div class="col"><div class="marca"><span>Under</span>%s<span>Legends</span></div>'
              '<div class="g arriba" data-fit="740">%s<span class="solido">%s</span></div>'
              '<div class="g grande" data-fit="740">%s<span class="solido">%s</span></div>'
              '<div class="g linea" data-fit="740">%s<span class="solido">%s</span>%s</div></div>'
              % (_rayas(), ('<img src="%s" alt="">' % ul) if ul else '', ecos_a, _e(arriba), ecos_g, _e(grande),
                 chev(VERDE, MAGENTA), _e(linea), chev(MAGENTA, VERDE)))
    return ('<!doctype html><html><head><meta charset="utf-8"><style>%s%s</style></head><body><div id="c">%s</div>'
            '</body></html>') % (_fuentes(), CSS_CARTEL, cuerpo)


#: después de `PD.ENCAJAR` (que angosta y achica cada `data-fit` hasta su ancho): lo que puede ir en dos renglones
#: (`data-alto`, el nombre de una liga) se achica hasta entrar en ese alto y sin que una palabra se salga de la columna
#: —una palabra no se parte: «GENERATIONS» pisaba la tabla—
ENCAJAR_ALTO = """() => { for (const g of document.querySelectorAll('[data-alto]')) {
  const max = +g.dataset.alto; let fs = parseFloat(getComputedStyle(g).fontSize);
  for (let i = 0; i < 80 && (g.getBoundingClientRect().height > max || g.scrollWidth > g.clientWidth + 1) && fs > 30; i++) {
  fs *= 0.95; g.style.fontSize = fs + 'px'; } } }"""

#: mide que lo importante quede adentro de la zona segura: `[clave, x0, y0, x1, y1]` de la unión de `.col *` visibles
MEDIR = """() => { const c = document.querySelector('#c').getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const e of document.querySelectorAll('.col *')) { if (e.classList.contains('eco') || e.closest('svg')) continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    x0 = Math.min(x0, r.left - c.left); y0 = Math.min(y0, r.top - c.top); x1 = Math.max(x1, r.right - c.left); y1 = Math.max(y1, r.bottom - c.top); }
  return [x0, y0, x1, y1]; }"""


def _logo_crew(c, red=True):
    """El logo de una crew: la imagen que subió (R2), el del repo (`bot/paginas/logos/crews/`), su escudo armado o el
    de su nombre — el mismo orden que la página (`escudoDe()`)."""
    lg = c.get('logo') or ''
    if lg.startswith('https://') and red:
        b = _b64_url(lg)
        if b:
            return '<img src="%s" alt="">' % b
    p = os.path.join(BASE, 'bot', 'paginas', 'logos', 'crews', c['id'] + '.webp')
    if not lg.startswith('esc:') and os.path.exists(p):
        return '<img src="%s" alt="">' % _b64(p, 'image/webp')
    e = leer_escudo(lg) or del_nombre(c['nombre'])
    return svg_escudo(e, c.get('sigla'))


#: `{clave: [x0, y0, x1, y1]}` de lo importante de cada portada que dibujó `dibujar()` (lo mira `--vista`)
CAJAS = {}


def dibujar(htmls, carpeta):
    """`{clave: html}` → `{clave: ruta del PNG}`, con UN navegador para todas. Cada `data-fit` se angosta y achica hasta
    entrar (`PD.ENCAJAR`), como los carteles."""
    os.makedirs(carpeta, exist_ok=True)
    if not htmls:
        return {}
    import navegador
    navegador.hace_falta()
    from playwright.sync_api import sync_playwright
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox'])
        try:
            pg = b.new_page(viewport={'width': ANCHO, 'height': ALTO}, device_scale_factor=1)
            from comun import candado as CANDADO   # la página que dibuja no abre nada más (comun/candado.py)
            CANDADO.pon(pg)
            pg.set_default_timeout(60000)
            for k, htm in htmls.items():
                ruta = os.path.join(carpeta, re.sub(r'[^\w.-]+', '_', k) + '.png')
                pg.set_content(htm, wait_until='load', timeout=60000)
                pg.evaluate('() => document.fonts.ready.then(() => true)')
                pg.evaluate(PD.ENCAJAR)
                pg.evaluate(ENCAJAR_ALTO)
                pg.wait_for_timeout(250)
                w, h = pg.evaluate("() => { const r = document.querySelector('#c').getBoundingClientRect();"
                                   " return [Math.ceil(r.width), Math.ceil(r.height)]; }")
                pg.screenshot(path=ruta, clip={'x': 0, 'y': 0, 'width': int(w), 'height': int(h)}, timeout=60000)
                out[k] = ruta
                CAJAS[k] = pg.evaluate(MEDIR)
        finally:
            b.close()
    return out


# ── ✍️ los textos ────────────────────────────────────────────────────────────────────────────────────────────────────
def _lista(xs):
    xs = [x for x in xs if x]
    return (', '.join(xs[:-1]) + ' y ' + xs[-1]) if len(xs) > 1 else (xs[0] if xs else '')


def _xmult(m):
    return ('×%s' % ('%g' % float(m))).replace('.', ',')


def _ts(iso):
    t = _iso(iso)
    return int(t.timestamp()) if t else None


def _dm(dia):
    """«2026-11-22» → «22/11»."""
    s = str(dia or '')
    return '%s/%s' % (s[8:10], s[5:7]) if len(s) >= 10 else s


def _hilo(hilo):
    return '<#%s>' % hilo if hilo else ''


def texto_sv(d, ctx=None):
    """Lo de un socio: qué es, qué le cuenta, sus ligas (con su publicación en el foro de ligas), sus próximos eventos, sus
    eventos grabados y sus redes. `ctx`: `{grab: {sv: hilo}, ligas: {id: hilo}, prox: {sv: [[n, unix, link]]}}`."""
    ctx = ctx or {}
    tmp = _temporada()
    L = ['## %s' % _md(d['nombre']), '-# Tier %d de la Liga Global%s · %s' % (d['tier'], (' · ' + _md(d['tag'])) if d['tag'] else '',
                                                                          _md(d['sigla']))]
    L.append(_md(d['desc']) if d['desc'] else 'Servidor socio de la Liga Global: sus eventos y su gente están en el ranking.')
    L.append('')
    L.append('**En la Liga**')
    if d.get('gente'):
        L.append('👥 %s personas en su Discord' % d['gente'])
    if d['eventos']:
        L.append('🎤 **%s** %s en la %s' % (_mil(d['eventos']), 'evento jugado' if d['eventos'] == 1 else 'eventos jugados', tmp))
    if d['suma'] and d['comp']:
        L.append('🏆 Sus eventos suman a la Temporada y cuentan para el Competitivo')
    elif d['suma']:
        L.append('🏆 Sus eventos de %d o más raperos suman a la Temporada' % d['min'])
    else:
        L.append('📅 Sus eventos salen en el calendario y la campana')
    if d['mult'] and float(d['mult']) != 1:
        L.append('⚡ Esta semana sus eventos valen **%s**' % _xmult(d['mult']))
    if d['ligas']:
        L.append('')
        L.append('**%s**' % ('Su liga' if len(d['ligas']) == 1 else 'Sus ligas'))
        for lid, n in d['ligas']:
            h = (ctx.get('ligas') or {}).get(lid)
            L.append('🏟️ %s%s' % (_md(n), (' · ' + _hilo(h)) if h else ''))
    evs = [e for e in (ctx.get('prox') or {}).get(d['sv']) or [] if e[1] >= time.time() - 1800][:5]
    if evs:
        L.append('')
        L.append('**Sus próximos eventos**')
        for n, u, link in evs:
            L.append('📅 %s · <t:%d:F>%s' % (_md(n), u, (' · [el anuncio](%s)' % link) if link else ''))
    g = (ctx.get('grab') or {}).get(d['sv'])
    if g:
        L.append('')
        L.append('🔴 Sus eventos grabados: %s' % _hilo(g))
    redes = [(REDES.get(r.lower()) or r.capitalize(), u) for r, u in d['redes'] if str(u).startswith('https://')]
    if redes:
        L.append('🔗 ' + ' · '.join('[%s](%s)' % (n, u) for n, u in redes))
    return '\n'.join(L)


def texto_crew(c):
    """Lo de una crew: quiénes son (por jerarquía), cómo entrar, cómo le fue la semana pasada y su historia de tiers."""
    import crews_tiers as CT
    T = CT.TIERS
    tn = T[min(max(c['tier'], 0), len(T) - 1)][0]
    nom = lambda i: T[min(max(int(i or 0), 0), len(T) - 1)][0]                     # noqa: E731
    entra = {'abierta': 'Abierta: entras directo', 'pedido': 'Con pedido: su Líder o un Colíder te acepta',
             'invitacion': 'Sólo por invitación'}.get(c['entrada'], '')
    L = ['## %s%s' % (_md(c['nombre']), ('  `%s`' % c['sigla']) if c['sigla'] else ''),
         '-# Crew de la Liga Global · Tier %s' % tn]
    if c['desc']:
        L.append(_md(c['desc']))
    L.append('')
    L.append('🏆 Tier **%s** · esta semana lleva **%s** puntos y jugaron **%d**' % (tn, _mil(c['pts']), c['jugaron']))
    u = c.get('ult') or {}
    if u:
        mov = ('subió de %s a **%s**' % (nom(u.get('de')), nom(u.get('a'))) if int(u.get('a') or 0) > int(u.get('de') or 0) else
               'bajó de %s a **%s**' % (nom(u.get('de')), nom(u.get('a'))) if int(u.get('a') or 0) < int(u.get('de') or 0) else
               'se mantuvo en **%s**' % nom(u.get('a')))
        L.append('📊 La semana pasada%s %s, con %s puntos' % ((' (desde el %s)' % _dm(c.get('sem_ult'))) if c.get('sem_ult') else '',
                                                               mov, _mil(u.get('pts'))))
    if entra:
        L.append('🚪 ' + entra)
    L.append('')
    L.append('**Su gente · %d de %d**' % (c['n'], c['max']))
    for rol in ('lider', 'colider', 'veterano', 'miembro'):
        xs = [g['n'] for g in c['gente'] if g['rol'] == rol]
        if xs:
            plural = {'lider': 'Líder', 'colider': 'Colíderes', 'veterano': 'Veteranos', 'miembro': 'Miembros'}[rol]
            L.append('%s **%s:** %s' % ({'lider': '👑', 'colider': '⭐', 'veterano': '🎖️', 'miembro': '👤'}[rol],
                                        ROL[rol] if len(xs) == 1 and rol != 'miembro' else plural, ', '.join(_md(x) for x in xs)))
    hs = c.get('hist') or []
    mejor = max([int(h[3]) for h in hs] + [c['tier']])
    if hs:
        L.append('')
        L.append('**Su historia**')
        L.append('🏅 Lo más alto que llegó: **%s**' % nom(mejor))
        for h in hs[:4]:
            L.append('%s %s: %s → %s%s' % ('📈' if h[3] > h[2] else '📉' if h[3] < h[2] else '➖', _dm(h[0]), nom(h[2]), nom(h[3]),
                                         (' (%s pts)' % _mil(h[4])) if len(h) > 4 and h[4] else ''))
    return '\n'.join(L)


def texto_liga(L, d):
    """Lo de una liga, en texto: cómo se juega, la tabla entera, lo que falta jugar, los últimos resultados, sus videos y
    la página. Lo largo sigue en otro mensaje del mismo hilo (`trozos()`)."""
    fin = L.get('fin') or {}
    est = estado_liga(L)
    out = ['## %s' % _md(L.get('n')), '-# Liga de %s · %s%s' % (_md((d or {}).get('nombre') or L.get('sv')), est,
                                                               (' · temporada %s' % L['lt']) if L.get('lt') else '')]
    fmt = ((L.get('info') or {}).get('fmt') or [])[:2]
    for f in fmt:
        out.append(_md(f)[:420])
    out.append('')
    if fin.get('c'):
        out.append('🏆 Campeón: **%s**%s' % (_md(_limpio(fin['c'])), (' · podio: ' + ' · '.join(_md(_limpio(x)) for x in fin['p'][:3]))
                                             if fin.get('p') else ''))
    pr = L.get('prox') or {}
    t0 = _ts(pr.get('t'))
    if t0 and not fin.get('c'):
        out.append('📅 Próxima fecha: <t:%d:F>%s' % (t0, (' · jornada %s' % pr['j']) if pr.get('j') else ''))
    elif pr.get('d') and not fin.get('c'):
        out.append('📅 Próxima fecha: %s%s' % (_dm(pr['d']), (' · jornada %s' % pr['j']) if pr.get('j') else ''))
    t = L.get('tabla') or []
    if t:
        out.append('')
        out.append('**La tabla**%s · %d batallas' % ((' · jornada %s' % L['j']) if L.get('j') else '', int(L.get('bat') or 0)))
        for i, f in enumerate(t[:20]):
            n, jug, gan, pts = (list(f) + [0, 0, 0, 0])[:4]
            out.append('%s **%s** · %s pts (%d de %d)' % (MEDALLA.get(i + 1, '`%d.`' % (i + 1)), _md(_limpio(n)), _mil(pts), gan, jug))
        if len(t) > 20:
            out.append('-# y %d más en la página' % (len(t) - 20))
    pend = [(f.get('d'), b) for f in L.get('fechas') or [] for b in f.get('b') or [] if len(b) > 2 and not b[2]]
    if pend:
        out.append('')
        out.append('**Lo que falta jugar**')
        for dia, b in pend[:6]:
            out.append('⚔️ %s vs %s%s' % (_md(_limpio(b[0])), _md(_limpio(b[1])), (' · %s' % _dm(dia)) if dia else ''))
    hechas = [(f.get('d'), b) for f in L.get('fechas') or [] for b in f.get('b') or [] if len(b) > 2 and b[2]]
    if hechas:
        out.append('')
        out.append('**Los últimos resultados**')
        for dia, b in hechas[:8]:
            otro = b[1] if _limpio(b[2]) == _limpio(b[0]) else b[0]
            modo = {'directa': 'directa', 'replica': 'en réplica'}.get(b[3] if len(b) > 3 else '', '')
            out.append('✅ **%s** le ganó a %s%s%s' % (_md(_limpio(b[2])), _md(_limpio(otro)), (' · ' + modo) if modo else '',
                                                    (' · %s' % _dm(dia)) if dia else ''))
    vids = [v for v in L.get('vids') or [] if v and v[0]][:5]
    if vids:
        out.append('')
        out.append('**Sus videos**')
        for v in vids:
            out.append('▶️ [%s](https://youtu.be/%s)' % (_md(_limpio(v[1] if len(v) > 1 else 'el video'))[:90], v[0]))
    out.append('')
    out.append('🌐 [Todo, en su página](%s)' % (WEB + '/ligas/' + L['id'] + '?de=dc-foro-tabla'))
    return '\n'.join(out)


#: lo que entra en un mensaje: Discord deja 4.000 letras de texto por mensaje con Components V2; el resto sigue en otro
TROZO = 3600


def trozos(texto, tope=TROZO):
    """El texto en pedazos de hasta `tope`, cortados entre bloques (una línea en blanco) y, si un bloque solo no entra,
    entre renglones. Pura."""
    out, cur = [], ''
    for bloque in str(texto).split('\n\n'):
        partes = [bloque] if len(bloque) <= tope else bloque.split('\n')
        for pz in partes:
            sep = '\n\n' if pz is bloque else '\n'
            if cur and len(cur) + len(sep) + len(pz) > tope:
                out.append(cur)
                cur = pz[:tope]
            else:
                cur = (cur + sep + pz) if cur else pz[:tope]
    if cur:
        out.append(cur)
    return out or ['']


def _da(claves, minimo):
    return [DA[k][1].replace('{min}', str(minimo)) for k in ORDEN_DA if k in claves and k in DA]


def texto_tiers(svs=None):
    """La fijada de servidores-rap: qué da cada tier (`tiers.reglas()`, con las frases de la página) y quién está en cada uno."""
    import tiers as TI
    R = TI.reglas()
    L = ['## Tiers y beneficios', '-# Los servidores socios de la Liga Global, y lo que gana cada uno', '']
    for t, (nom, antes) in ((3, ('🥉 Tier 3', '')), (2, ('🥈 Tier 2', 'Todo lo del Tier 3 y además: ')),
                            (1, ('🥇 Tier 1', 'Todo lo del Tier 2 y además: '))):
        xs = _da(R['da'].get(str(t)) or [], TI.MIN_SOLO_TEMPORADA)
        L.append('**%s** · se recomiendan %s miembros' % (nom, _mil(R['rec'].get(str(t)))))
        frase = '; '.join(xs)
        L.append(antes + (frase if antes else frase[:1].upper() + frase[1:]) + '.')
        if svs:
            ss = [d['sigla'] for d in svs if d['tier'] == t]
            if ss:
                L.append('-# Hoy: %s' % ' · '.join(ss))
        L.append('')
    L.append('**De todos, en cualquier tier:** sus eventos se promocionan en el calendario, la campana y Publicaciones, '
             'y sus redes salen en Socios.')
    return '\n'.join(L).strip()


def texto_ascenso():
    import tiers as TI
    R = TI.reglas()
    S = TI.SEGUIR
    rec = R['rec']
    return '\n'.join([
        '### 🚀 Cómo sube un servidor de tier',
        '**Tier 3 → Tier 2:** %s.' % R['sube']['2'],
        '**Tier 2 → Tier 1:** %s.' % R['sube']['1'],
        '',
        '**Para quedarse** (las últimas 8 semanas):',
        '· Tier 1: %d eventos con %d raperos por evento de promedio' % (S[1]['eventos'], S[1]['por_evento']),
        '· Tier 2: %d eventos%s' % (S[2]['eventos'], (' y %d de estilo de juego' % S[2]['estilos']) if S[2].get('estilos') else ''),
        '· Tier 3: seguir vivo, un evento o una fecha de liga por mes',
        '',
        '👥 Los miembros de tu Discord no son requisito: se recomiendan %s (Tier 1), %s (Tier 2) y %s (Tier 3).'
        % (_mil(rec['1']), _mil(rec['2']), _mil(rec['3'])),
        'El panel de tu servidor muestra cómo vas (actividad, alcance, calidad y comunidad) y el paso lo decide Dlx.',
    ])


def texto_sumar():
    return '\n'.join([
        '### 🤝 Cómo se suma un servidor a la Liga',
        '**1.** Agrega el bot a tu servidor (botón de abajo).',
        '**2.** Un admin corre **`/setup`** y elige cómo quiere al bot: «Liga completa», «Lo básico» o «Sólo leer». '
        'El bot no crea canales ni roles: sólo la invitación de la Liga a tu servidor.',
        '**3.** Entras como **Tier 3**: tus eventos en el calendario y la campana, tu página en Socios y tus ligas.',
        '**4.** Que tus eventos sumen a la Temporada lo aprueba Dlx. Después subes de tier con tus eventos.',
        '',
        '-# Todo el paso a paso, los comandos y las preguntas, en «Suma tu servidor».',
    ])


def texto_crews_fijo(vivas=None):
    import crews_tiers as CT
    v = vivas or (_j('datos', 'crews_vivas.json') or {})
    return '\n'.join([
        '## Cómo funcionan las crews',
        '-# Un grupo que juega junto, se apoya en las llaves y sube de tier cada semana',
        '',
        '🛡️ **Crear una:** estar verificado (Miembro de DRA) y **%s Puntos de Tienda**. Nombre, sigla, logo o escudo y una '
        'descripción.' % _mil(v.get('precio') or 2500),
        '👥 **Hasta %d por crew.** Líder · Colíder · Veterano · Miembro. El Líder elige cómo se entra: abierta, con pedido o '
        'sólo por invitación.' % int(v.get('max') or 20),
        '🔁 Si sales de una crew, esperas %d días para entrar a otra.' % espera_dias(),
        '🏆 **Tiers:** %s. Cada lunes a las 11 AM ET una crew sube, baja o se mantiene con los puntos de Temporada que hizo '
        'su gente esa semana.' % ' · '.join(t[0] for t in CT.TIERS),
        # 🔌 mientras la tarjeta está apagada (`tj`, bot/estreno.py), el mensaje fijado queda como estaba
        ('🃏 **La tarjeta de crew:** con %d miembros verificados, la diseña el Líder y cada uno la tiene con su foto. Desde **%s** se '
         'abren más marcos y efectos.' % (CT.GENTE_TARJETA, CT.TIERS[CT.TARJETA][0])) if v.get('tj') else
        '💎 En **%s** se desbloquea la tarjeta de crew.' % CT.TIERS[CT.TARJETA][0],
        '',
        '-# Cada publicación de este foro es una crew: tócala para ver cómo entrar y cómo va su semana.',
    ])


def espera_dias():
    """Los días entre crews, de `ESPERA_MS` de bot/crews.js (sin copiarlo)."""
    try:
        m = re.search(r'ESPERA_MS = (\d+) \* DIA', io.open(os.path.join(SCR, 'crews.js'), encoding='utf-8').read())
        return int(m.group(1)) if m else 7
    except OSError:
        return 7


def texto_crear(vivas=None):
    v = vivas or (_j('datos', 'crews_vivas.json') or {})
    return '\n'.join([
        '### 🛡️ Crear una crew',
        '· Estar **verificado** (Miembro de DRA) y tener **%s Puntos de Tienda**.' % _mil(v.get('precio') or 2500),
        '· Se crea en la página: nombre, **sigla** (obligatoria), logo o escudo armado y una descripción de 10 a 160 letras.',
        '· Hasta **%d** por crew. Eliges cómo se entra: abierta, con pedido o sólo por invitación, y si pides una letra o '
        'eventos mínimos.' % int(v.get('max') or 20),
        '· Invita con **`/crew invitar`** o comparte un link con **`/crew link`**.',
        '· Toda crew arranca en Bronce y sube cada lunes con lo que juega su gente.',
    ])


def texto_unirme(c):
    lleno = c['n'] >= c['max']
    req = c.get('req') or {}
    L = ['### ➕ Cómo entrar a %s' % _md(c['nombre'])]
    if lleno:
        L.append('Está llena (%d de %d): cuando se libere un lugar, podrás pedir entrar.' % (c['n'], c['max']))
    elif c['entrada'] == 'abierta':
        L.append('Es **abierta**: entras directo con el botón de abajo o con `/crew unirme`.')
    elif c['entrada'] == 'invitacion':
        L.append('Es **sólo por invitación**: pídele a alguien de la crew (Líder, Colíder o Veterano) que te invite con '
                 '`/crew invitar`.')
    else:
        L.append('Es **con pedido**: lo pides con el botón de abajo (o `/crew unirme`) y su Líder o un Colíder te acepta.')
    pide = [('rango **%s** o más' % _md(req['rg'])) if req.get('rg') else '',
            ('**%d** eventos en la temporada' % int(req['ev'])) if req.get('ev') else '']
    if any(pide):
        L.append('Pide %s.' % _lista(pide))
    L.append('')
    L.append('-# Para estar en una crew tienes que estar verificado (Miembro de DRA). Si sales de una, esperas %d días para '
             'entrar a otra.' % espera_dias())
    return '\n'.join(L)


def pedir_vale(c):
    return c['n'] < c['max'] and c['entrada'] in ('abierta', 'pedido')


def texto_tier_crew(c=None):
    import crews_tiers as CT
    T = CT.TIERS
    if not c:
        return '\n'.join(['### 📈 Cómo suben las crews', 'Cada lunes a las 11 AM ET, con los puntos de Temporada que hizo su '
                          'gente esa semana:'] + ['· **%s → %s:** %s puntos y %d jugando' % (T[i][0], T[i + 1][0], _mil(CT.SUBE[i]),
                                                                                           CT.JUEGAN[i + 1])
                                                 for i in range(len(T) - 1)] + ['', '-# Con poco, bajan: una crew que no juega, baja.'])
    t = min(max(c['tier'], 0), len(T) - 1)
    L = ['### 📈 %s y su tier' % _md(c['nombre']),
         'Está en **%s**. Esta semana lleva **%s** puntos y jugaron **%d** de la crew.' % (T[t][0], _mil(c['pts']), c['jugaron'])]
    if t < len(T) - 1 and CT.SUBE[t]:
        L.append('📈 Sube a **%s** con **%s** puntos en la semana y al menos **%d** jugando.' % (T[t + 1][0], _mil(CT.SUBE[t]),
                                                                                              CT.JUEGAN[t + 1]))
    else:
        L.append('👑 Ya está en lo más alto.')
    if t > 0 and CT.BAJA[t]:
        L.append('📉 Baja a **%s** con menos de **%s**.' % (T[t - 1][0], _mil(CT.BAJA[t])))
    L.append('')
    L.append('-# La semana cierra el lunes a las 11 AM ET. Suman los puntos de Temporada que hace su gente esa semana.')
    return '\n'.join(L)


def texto_tabla(L, d):
    t = L.get('tabla') or []
    out = ['### 📋 %s' % _md(L.get('n')), '-# Liga de %s%s' % (_md((d or {}).get('nombre') or L.get('sv')),
                                                              (' · jornada %s' % L['j']) if L.get('j') else '')]
    for i, f in enumerate(t[:10]):
        n, jug, gan, pts = (list(f) + [0, 0, 0, 0])[:4]
        out.append('%s **%s** · %s pts (%d de %d)' % (MEDALLA.get(i + 1, '`%d.`' % (i + 1)), _md(_limpio(n)), _mil(pts), gan, jug))
    if (L.get('fin') or {}).get('c'):
        out.append('')
        out.append('🏆 Campeón: **%s**' % _md(_limpio(L['fin']['c'])))
    return '\n'.join(out)


# ── 🧱 las publicaciones ─────────────────────────────────────────────────────────────────────────────────────────────
def _boton(etiqueta, url=None, cid=None, emoji=None):
    b = {'type': 2, 'label': etiqueta[:80]}
    if url:
        import origen as OR
        b.update(style=5, url=OR.con(url, 'foro', etiqueta))
    else:
        b.update(style=2, custom_id=cid[:100])
    if emoji:
        b['emoji'] = {'name': emoji}
    return b


#: 🏷️ las etiquetas que se crean en cada foro (Discord: 20 por foro, 5 por publicación). Salen de los datos: en crews los
#: siete tiers siempre (así un cambio de tier no espera a que exista la etiqueta); en ligas el estado, la sigla de su
#: servidor, el formato y el país (sólo si la liga lo dice); en servidores-rap el tier y «Con ligas»
ESTADOS_LIGA = ('En juego', 'Terminada', 'Por arrancar')
TOPE_ETIQUETAS = 20


def etiquetas_de(posts, foro, existentes=()):
    """Las etiquetas que necesita un foro, en orden de importancia, sin pasar las 20 (contando las que ya tiene). Si no
    entran, se caen primero los países y después los formatos. Pura."""
    if foro == 'crews':
        import crews_tiers as CT
        quiero = [t[0] for t in CT.TIERS]
    elif foro == 'ligas':
        quiero = list(ESTADOS_LIGA)
    else:
        quiero = []
    vistos = {PD._n(x) for x in quiero}
    capas = {}
    for p in posts:
        if p['foro'] != foro:
            continue
        for t in p['tags']:
            if PD._n(t) not in vistos:
                vistos.add(PD._n(t))
                capas.setdefault(p.get('capa', {}).get(t, 0), []).append(t)
    for c in sorted(capas):
        quiero += capas[c]
    ya = {PD._n(t) for t in existentes}
    libres = TOPE_ETIQUETAS - len(ya)
    nuevas = [t for t in quiero if PD._n(t) not in ya]
    return [t for t in quiero if PD._n(t) in ya] + nuevas[:max(libres, 0)]


def _es_emoji(c):
    """¿El renglón arranca con un emoji? (los de la lista de cada publicación: 👥, 🎤, 🏆…)"""
    import unicodedata
    return bool(c) and unicodedata.category(c[0]) == 'So'


def decorar(texto, g=DECO.DRA):
    """🎀 Una publicación de los foros con la decoración de DRA (Dlx, 28/11/2026: «hazlo más bonito; mira… las
    decoraciones de los mensajes, las líneas»). Las PALABRAS no cambian; cambia cómo se ven:
      · el `## Título` del principio: en cuadraditos si están subidos (bot/deco.js), si no con el dragón de UL y subrayado;
      · debajo de la bajada (`-# …`), la línea `▬▬▬ 🐉 ▬▬▬`;
      · cada renglón que es sólo `**Sección**`: el punto rosa y **__negrita subrayada__** (y el que arranca con una
        sección y sigue, `**🥉 Tier 3** · …`, con el punto rosa);
      · los renglones de una lista (los que arrancan con un emoji, `· ` o `**1.**`): en una cita, como la bienvenida de DRA,
        y los de `· `, con el punto blanco.
    Pura: la usa `publicaciones()`, así la firma de cada post cambia una sola vez y el ciclo edita los que ya están."""
    out = []
    ls = str(texto or '').split('\n')
    for i, l in enumerate(ls):
        if i == 0 and l.startswith('## '):
            out.append(DECO.titulo(l[3:].strip(), g, emoji=DECO.e('ul', g)))
            continue
        if l.startswith('-# ') and i == 1 and ls[0].startswith('## '):
            out += [l, DECO.linea(g)]
            continue
        m = re.fullmatch(r'\*\*([^*]+)\*\*', l.strip())
        if m:
            out.append('%s **__%s__**' % (DECO.e('rosa', g), m.group(1)))
        elif l.startswith('· '):
            out.append(DECO.punto(l[2:], g))
        elif _es_emoji(l) or re.match(r'\*\*\d+\.\*\*', l):
            out.append('> ' + l)
        elif l.startswith('**'):
            # una sección con su texto al lado (`**🥉 Tier 3** · se recomiendan…`): con el punto rosa
            out.append('%s %s' % (DECO.e('rosa', g), l))
        else:
            out.append(l)
    return '\n'.join(out)


def publicaciones(svs, cws, ligas, estado=None, red=True, ctx=None):
    """`[{foro, k, titulo, tags, fijar, html, alt, texto, color, botones, extra}]`: todo lo que tiene que haber en los
    tres foros. Pura salvo los HTML, que leen imágenes (`red=False` en el self-check). `ctx`: lo de `texto_sv()`; los
    hilos de las ligas salen de `estado` si no vienen."""
    estado = estado or {}
    ctx = dict(ctx or {})
    ctx.setdefault('ligas', {k: v.get('hilo') for k, v in (estado.get('ligas') or {}).items() if v.get('hilo')})
    out = []
    por_sv = {d['sv']: d for d in svs}
    out.append({'foro': 'sv', 'k': '_fijo', 'titulo': '📌 Tiers y beneficios', 'tags': ['Información'], 'fijar': True,
                'html': html_cartel('Servidores socios', 'Tiers', 'Cómo sumarte y subir'), 'alt': 'Tiers y beneficios',
                'texto': texto_tiers(svs), 'color': _hex(MAGENTA), 'extra': '',
                'botones': [_boton('Cómo ascender de tier', cid='fo:tiers', emoji='🚀'),
                            _boton('Sumar mi servidor', cid='fo:sumar', emoji='🤝'),
                            _boton('Suma tu servidor', url=WEB + '/socios/sumar', emoji='🌐')]})
    for d in svs:
        bot = [_boton('Unirme', url=d['invita'], emoji='🚪') if d['invita'] else None,
               _boton('Su página', url=d['pagina'], emoji='🌐'),
               _boton('Sus próximos eventos', cid='fo:ev:' + d['sv'], emoji='📅')]
        out.append({'foro': 'sv', 'k': d['sv'], 'titulo': '[%s] %s' % (d['sigla'], d['nombre']),
                    'tags': [TAG_TIER[d['tier']]] + (['Con ligas'] if d['ligas'] else []),
                    'fijar': False, 'html': html_sv(d, red), 'alt': '%s · Tier %d de la Liga Global' % (d['nombre'], d['tier']),
                    'texto': texto_sv(d, ctx), 'color': _hex(d['color']), 'extra': '', 'botones': [b for b in bot if b]})
    import crews_tiers as CT
    out.append({'foro': 'crews', 'k': '_fijo', 'titulo': '📌 Cómo funcionan las crews', 'tags': [], 'fijar': True,
                'html': html_cartel('Cómo funcionan las', 'Crews', 'Arma la tuya · sube de tier'), 'alt': 'Cómo funcionan las crews',
                'texto': texto_crews_fijo(), 'color': _hex(VERDE), 'extra': '',
                'botones': [_boton('Crear una crew', cid='fo:cr', emoji='🛡️'), _boton('Los tiers', cid='fo:ct:_', emoji='📈'),
                            _boton('Las crews', url=WEB + '/crews', emoji='🌐')]})
    for c in cws:
        tn, tc = CT.TIERS[min(max(c['tier'], 0), len(CT.TIERS) - 1)]
        out.append({'foro': 'crews', 'k': c['id'], 'titulo': ('[%s] %s' % (c['sigla'], c['nombre'])) if c['sigla'] else c['nombre'],
                    'tags': [tn], 'fijar': False, 'html': html_crew(c, red), 'alt': 'La crew %s, tier %s' % (c['nombre'], tn),
                    'texto': texto_crew(c), 'color': _hex(colores_crew(c, red)[0]), 'extra': '',
                    'botones': [_boton('Ver la crew', url=c['pagina'], emoji='👥'),
                                _boton('Cómo unirme', cid='fo:cu:' + c['id'], emoji='➕'),
                                _boton('Cómo sube de tier', cid='fo:ct:' + c['id'], emoji='📈')]})
    ya = (estado.get('ligas') or {})
    nombres = _paises_nombre()
    for L in ligas or []:
        if not (es_activa(L) or L.get('id') in ya):
            continue
        d = por_sv.get(L.get('sv'))
        if d is None and L.get('id') not in ya:
            continue                                     # una liga de un servidor que ya no es socio no se abre
        est = estado_liga(L)
        sig = (d or {}).get('sigla') or L.get('sv')
        fmt, (cc, pais) = formato_liga(L), pais_liga(L, nombres)
        tags = [est, sig] + ([fmt] if fmt else []) + ([pais] if pais else [])
        # (la tabla entera ya va en el texto: «Ver la tabla» —`fo:lt`, que el Worker sigue sabiendo contestar— sobraba)
        bot = [_boton('La liga', url=WEB + '/ligas/' + L['id'], emoji='🏟️'),
               _boton('Su servidor', url=d['pagina'], emoji='🌐') if d else None]
        out.append({'foro': 'ligas', 'k': L['id'], 'titulo': '[%s] %s' % (sig, _limpio(L.get('n'))),
                    'tags': tags, 'capa': {sig: 0, fmt: 1, pais: 2}, 'fijar': False, 'html': html_liga(L, d, red),
                    'alt': '%s · %s' % (_limpio(L.get('n')), est), 'texto': texto_liga(L, d),
                    'color': _hex((d or {}).get('color') or VERDE), 'extra': '',
                    'botones': [b for b in bot if b]})
    # 🎀 la decoración de DRA, a todas (los foros viven en DRA)
    for p in out:
        p['texto'] = decorar(p['texto'])
    return out


def info(svs, cws, ligas, ahora=None):
    """Lo que leen los botones del Worker (`bot/foros.js`), a R2. Textos armados acá, con las reglas de verdad."""
    pr = proximos(ahora)
    por_sv = {d['sv']: d for d in svs}
    return {
        'v': 1, 'tiers': texto_ascenso(), 'sumar': texto_sumar(), 'crear': texto_crear(), 'crews_tiers': texto_tier_crew(None),
        'bot': BOT_LINK, 'guia_sumar': WEB + '/socios/sumar',
        'sv': {d['sv']: {'n': d['nombre'], 'p': d['pagina'], 'ev': pr.get(d['sv']) or []} for d in svs},
        'crews': {c['id']: {'n': c['nombre'], 'p': c['pagina'], 'unir': texto_unirme(c), 'pedir': pedir_vale(c),
                            'tier': texto_tier_crew(c)} for c in cws},
        'ligas': {L['id']: {'n': L.get('n'), 'p': WEB + '/ligas/' + L['id'], 'tabla': texto_tabla(L, por_sv.get(L.get('sv')))}
                  for L in ligas or []},
    }


def botones_finales(botones, worker=None):
    """Sin el Worker desplegado (`WORKER_LISTO`), sólo los de link."""
    worker = WORKER_LISTO if worker is None else worker
    return [b for b in botones if worker or b.get('style') == 5][:5]


#: el nombre del archivo de la portada: va ADJUNTO al primer mensaje y la galería lo nombra con `attachment://`
PORTADA = 'portada.png'


def cuerpo(p, worker=None):
    """El mensaje V2 de una publicación: un recuadro con su color, la portada (y el afiche, si hay), el texto y los botones.

    🖼️ LA PORTADA VA COMO ARCHIVO ADJUNTO, NO COMO LINK (28/11/2026, para la vista de galería). La tarjeta de un foro toma
    su imagen del PRIMER MENSAJE, y con Components V2 lo que cuenta es un adjunto nombrado en la galería con
    `attachment://` (discord/discord-api-docs#7531: con V2 no salía de miniatura; Discord lo arregló el 23/05/2025 para
    los adjuntos). Una URL de afuera adentro de la galería se ve en el mensaje pero no garantiza la miniatura. El afiche
    de una liga sí va como link: es la segunda imagen y no tiene que ser la portada. `attachments` con `id: 0` es el
    archivo `files[0]` del pedido (`partes()`)."""
    galeria = [{'media': {'url': 'attachment://' + PORTADA}, 'description': p['alt'][:1000]}]
    if p.get('extra'):
        galeria.append({'media': {'url': p['extra']}, 'description': 'El afiche'})
    dentro = [{'type': 12, 'items': galeria}, {'type': 10, 'content': trozos(p['texto'])[0]}]
    bs = botones_finales(p['botones'], worker)
    if bs:
        dentro += [{'type': 14, 'divider': True, 'spacing': 1}, {'type': 1, 'components': bs}]
    return {'flags': 32768, 'components': [{'type': 17, 'accent_color': p['color'], 'components': dentro}],
            'attachments': [{'id': 0, 'filename': PORTADA, 'description': p['alt'][:1000]}],
            'allowed_mentions': {'parse': []}}


def partes(payload, png):
    """El pedido multipart: `payload_json` + `files[0]` (la portada). Lo mismo para crear el hilo y para editar: al
    editar, `attachments` con sólo el `id: 0` REEMPLAZA el adjunto de antes, así nunca quedan dos portadas."""
    return {'data': {'payload_json': json.dumps(payload, ensure_ascii=False)}, 'files': {'files[0]': (PORTADA, png, 'image/png')}}


def img_h(p):
    return _h(p['html'], 10)


def firma(p, worker=None):
    """La huella de todo lo que se ve. Sin la hora: un ciclo quieto no edita nada."""
    return _h([VERSION, p['titulo'], sorted(p['tags']), p['texto'], botones_finales(p['botones'], worker), img_h(p),
               p.get('extra') or '', p['color'], bool(p['fijar'])])


def plan(posts, estado, worker=None):
    """`[(accion, post)]`: `crear` lo que no tiene hilo, `editar` lo que cambió, `igual` el resto. Nunca crea dos veces lo
    mismo: con hilo guardado se EDITA. Pura."""
    out = []
    for p in posts:
        e = ((estado or {}).get(p['foro']) or {}).get(p['k']) or {}
        if not e.get('hilo'):
            out.append(('crear', p))
        elif e.get('firma') != firma(p, worker):
            out.append(('editar', p))
        else:
            out.append(('igual', p))
    return out


def limites(p, worker=True):
    """Lo que Discord rechazaría (el mensaje entero): `[problema]`."""
    mal = []
    if not (1 <= len(p['titulo']) <= 100):
        mal.append('título de %d letras' % len(p['titulo']))
    if len(p['texto']) > 3800:
        mal.append('texto de %d letras' % len(p['texto']))
    bs = botones_finales(p['botones'], worker)
    if len(p['botones']) > 5:
        mal.append('%d botones' % len(p['botones']))
    for b in bs:
        if len(b['label']) > 80:
            mal.append('etiqueta larga')
        cid = b.get('custom_id')
        if cid is not None and (len(cid) > 100 or not re.match(r'^fo:(%s)(:[^:]{1,80})?$' % '|'.join(QUE), cid)):
            mal.append('custom_id «%s»' % cid)
        if b.get('url') is not None and not str(b['url']).startswith('https://'):
            mal.append('link «%s»' % b['url'])
    if len(p['tags']) > 5:
        mal.append('más de 5 etiquetas')
    return mal


def tag_ids(nombres, disponibles):
    """Las etiquetas por nombre → sus ids del foro (NFKD, como `PD._n`). Las que no existen no van. Pura."""
    por = {PD._n(t.get('name')): t.get('id') for t in disponibles or [] if t.get('id')}
    return [por[PD._n(n)] for n in nombres if PD._n(n) in por]


# ── 🌐 Discord y R2 ──────────────────────────────────────────────────────────────────────────────────────────────────
def _pedir(metodo, url, **kw):
    """Un pedido a Discord que respeta el 429 (espera `retry_after` y repite, hasta tres veces)."""
    import requests
    for _ in range(4):
        r = requests.request(metodo, url, timeout=60, **kw)
        if r.status_code != 429:
            return r
        try:
            espera = float(r.json().get('retry_after') or 2)
        except ValueError:
            espera = 2
        time.sleep(min(espera, 30) + 0.3)
    return r


def _cab():
    import avisar as AV
    tok = AV._token()
    return {'Authorization': 'Bot ' + tok} if tok else None


def leer_discord(h):
    """`{foro: {canal, tags, hilos}}` de los tres foros, sólo leyendo."""
    rc = _pedir('GET', '%s/guilds/%s/channels' % (API, GUILD), headers=h)
    canales = rc.json() if rc.status_code == 200 else []
    act = _pedir('GET', '%s/guilds/%s/threads/active' % (API, GUILD), headers=h)
    activos = (act.json() or {}).get('threads') or [] if act.status_code == 200 else []
    out = {}
    for k, sfx in FOROS.items():
        c = PD.canal_de(canales, sfx) if canales else None
        if not c or c.get('type') != 15:
            out[k] = None
            continue
        hs = [t for t in activos if t.get('parent_id') == c['id']]
        ra = _pedir('GET', '%s/channels/%s/threads/archived/public?limit=100' % (API, c['id']), headers=h)
        if ra.status_code == 200:
            hs += (ra.json() or {}).get('threads') or []
        out[k] = {'canal': c, 'tags': c.get('available_tags') or [], 'hilos': hs}
    return out


def viejos(foro, bot_id, svs):
    """🗄️ Las publicaciones que no son del bot en servidores-rap, con a qué socio de hoy se parecen: la lista para Dlx."""
    if not foro:
        return []
    def norm(s):
        return PD._n(re.sub(r'[^\w\s]', ' ', str(s or '')))
    out = []
    for t in foro['hilos']:
        if t.get('owner_id') == bot_id:
            continue
        n = norm(t.get('name'))
        socio = next((d['sigla'] for d in svs if norm(d['nombre']) and (norm(d['nombre']) in n or n in norm(d['nombre']))), '')
        if not socio and 'info' in n:
            socio = 'INFO'                               # la de tiers de mayo, de Dlx
        elif not socio and 'underlegends' in n:
            socio = 'DRA'                                # la casa: no lleva publicación nueva
        meta = t.get('thread_metadata') or {}
        out.append({'id': t['id'], 'nombre': t.get('name'), 'socio': socio, 'fijada': bool(int(t.get('flags') or 0) & 2),
                    'archivada': bool(meta.get('archived')), 'cerrada': bool(meta.get('locked'))})
    return out


def subir_r2(clave, datos, tipo):
    import subir_cartas as SC
    r = SC.sesion().put('%s/objects/%s' % (SC.API, clave), data=datos, headers={'Content-Type': tipo}, timeout=60)
    return ('%s/%s' % (SC.PUBLICA, clave)) if SC._ok(r, clave) is not None else None


def url_img(p):
    import subir_cartas as SC
    return '%s/%s%s/%s-%s.png' % (SC.PUBLICA, R2_DIR, p['foro'], re.sub(r'[^a-z0-9]+', '-', PD._n(p['k']) or 'x'), img_h(p))


def _leer_estado():
    e = _j('datos', 'foros_dra.json') or {}
    for k in FOROS:
        e.setdefault(k, {})
    return e


def _guardar_estado(e):
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(e, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def _imprimir_plan(pl, est=None):
    n = {'crear': 0, 'editar': 0, 'igual': 0}
    for acc, p in pl:
        n[acc] += 1
        if acc != 'igual':
            print('  %-7s %-6s %-26s %s%s' % (acc, p['foro'], p['k'][:26], p['titulo'], '  📌' if p['fijar'] else ''))
    print('\n  → crear %d · editar %d · sin tocar %d' % (n['crear'], n['editar'], n['igual']))
    return n


def ver():
    """El plan contra Discord, sólo leyendo."""
    h = _cab()
    posts, inf, svs, _c, _l, _x = armar(True)
    estado = _leer_estado()
    pl = plan(posts, estado)
    print('🗂️ los foros de DRA — el plan (no se toca nada)\n')
    _imprimir_plan(pl)
    if not h:
        print('\n  (sin token: no miré Discord)')
        return 0
    D = leer_discord(h)
    me = _pedir('GET', API + '/users/@me', headers=h).json().get('id')
    for k in FOROS:
        F = D.get(k)
        if not F:
            print('\n  ⚠️ no encontré el foro «%s»' % FOROS[k])
            continue
        tienen = {PD._n(t.get('name')) for t in F['tags']}
        faltan = [t for t in etiquetas_de(posts, k, [x.get('name') for x in F['tags']]) if PD._n(t) not in tienen]
        fij =[t.get('name') for t in F['hilos'] if int(t.get('flags') or 0) & 2]
        lay = {1: 'lista', 2: 'galería'}.get(F['canal'].get('default_forum_layout'), 'sin elegir')
        print('\n  %s (%s): %d publicaciones hoy · vista: %s · fijada: %s%s' % (
            F['canal'].get('name'), F['canal']['id'], len(F['hilos']),
            lay + ('' if lay == 'galería' else ' (→ galería con --aplicar --layout)'), ', '.join(fij) or 'ninguna',
                                                                  (' · etiquetas que faltan: %s (con --etiquetas)' % ', '.join(faltan)) if faltan else ''))
    vs = viejos(D.get('sv'), me, svs)
    if vs:
        print('\n  🗄️ las publicaciones viejas de servidores-rap (de Dlx; el bot no las puede editar):')
        for v in vs:
            que = {'INFO': 'la info de tiers vieja', 'DRA': 'es DRA, la casa'}.get(v['socio']) or (('→ hoy socio %s' % v['socio']) if v['socio'] else 'ya no es socio')
            print('     %s  %-44s %s%s%s' % (v['id'], v['nombre'][:44], que,
                                           ' · 📌 fijada' if v['fijada'] else '', ' · archivada' if v['archivada'] else ''))
    print('\n  info para los botones: %d socios, %d crews, %d ligas (paneles/foros/info.json, %s)'
          % (len(inf['sv']), len(inf['crews']), len(inf['ligas']), 'igual' if estado.get('info_h') == _h(inf) else 'cambia'))
    return 0


#: 🖼️ los foros que van en GALERÍA (`default_forum_layout: 2`, tarjetas grandes con la portada): estos tres y el de los
#: eventos grabados (bot/grabados_foro.py). Los del staff (registros, reportes…) siguen en LISTA: los maneja
#: herramientas/dra_staff_foros.py. Se cambia sólo con `--layout`: es un ajuste del canal
GALERIA = dict(FOROS, grabados='eventosgrabados')


def poner_galeria(h):
    """`--layout`: pone en galería los foros de `GALERIA` que no lo están. Devuelve cuántos cambió."""
    rc = _pedir('GET', '%s/guilds/%s/channels' % (API, GUILD), headers=h)
    canales = rc.json() if rc.status_code == 200 else []
    n = 0
    for k, sfx in GALERIA.items():
        c = PD.canal_de(canales, sfx) if canales else None
        if not c or c.get('type') != 15:
            print('  layout: no encontré el foro «%s»' % sfx)
            continue
        if c.get('default_forum_layout') == 2:
            print('  layout: %s ya está en galería' % c.get('name'))
            continue
        r = _pedir('PATCH', '%s/channels/%s' % (API, c['id']), headers=dict(h, **{'Content-Type': 'application/json'}),
                   json={'default_forum_layout': 2})
        print('  layout: %s → galería %s' % (c.get('name'), '✓' if r.status_code == 200 else '✗ %s %s' % (r.status_code, r.text[:120])))
        n += r.status_code == 200
    return n


def _bajar(url):
    """Los bytes de una portada ya dibujada (de R2), o `None`."""
    try:
        import requests
        r = requests.get(url, timeout=30)
        return r.content if r.status_code == 200 and len(r.content) > 1024 else None
    except Exception:                                    # noqa: BLE001
        return None


def hilos_grabados(h=None):
    """`{sv: hilo}` de las publicaciones de `『🔴』eventos-grabados` («[SIGLA] Nombre — eventos grabados», las de
    bot/grabados_foro.py), leyendo el foro. `{}` sin token o sin red."""
    h = h or _cab()
    if not h:
        return {}
    try:
        rc = _pedir('GET', '%s/guilds/%s/channels' % (API, GUILD), headers=h)
        c = PD.canal_de(rc.json() if rc.status_code == 200 else [], GALERIA['grabados'])
        if not c:
            return {}
        act = _pedir('GET', '%s/guilds/%s/threads/active' % (API, GUILD), headers=h)
        hs = [t for t in ((act.json() or {}).get('threads') or [] if act.status_code == 200 else []) if t.get('parent_id') == c['id']]
        ra = _pedir('GET', '%s/channels/%s/threads/archived/public?limit=100' % (API, c['id']), headers=h)
        hs += (ra.json() or {}).get('threads') or [] if ra.status_code == 200 else []
    except Exception:                                    # noqa: BLE001
        return {}
    svs = (_j('datos', 'servidores.json') or {}).get('servidores') or {}
    por_sigla = {PD._n(x.get('sigla') or k): k for k, x in svs.items()}
    out = {}
    for t in hs:
        m = re.match(r'\s*\[([^\]]+)\]', t.get('name') or '')
        sv = por_sigla.get(PD._n(m.group(1))) if m else None
        if sv:
            out.setdefault(sv, t['id'])
    return out


def armar(red=True):
    """Todo lo que hace falta para un plan: `(posts, info, svs, cws, ligas, ctx)`."""
    pg = paginas_socios() if red else {}
    dc = discord_info() if red else {}
    lg = ligas_web()
    svs = socios(pg, lg or [], dc=dc)
    cws = crews()
    ctx = {'prox': proximos(), 'grab': hilos_grabados() if red else {}}
    estado = _leer_estado()
    return publicaciones(svs, cws, lg or [], estado, red, ctx), info(svs, cws, lg or []), svs, cws, lg, ctx


def mensaje_mas(p, texto):
    """Lo que sigue de una publicación larga: otro mensaje del mismo hilo, un recuadro con su color y el texto."""
    return {'flags': 32768, 'components': [{'type': 17, 'accent_color': p['color'], 'components': [{'type': 10, 'content': texto}]}],
            'allowed_mentions': {'parse': []}}


#: lo que queda en un mensaje de más que ya no hace falta (no se borra: los borra Dlx si quiere)
VACIO = '-# ·'


def _en_hilo(metodo, url, hilo, h, **kw):
    """Un pedido adentro de un hilo: si está archivado (50083), se abre y se repite."""
    r = _pedir(metodo, url, headers=h, **kw)
    if r.status_code == 400 and '50083' in r.text:
        _pedir('PATCH', '%s/channels/%s' % (API, hilo), headers=dict(h, **{'Content-Type': 'application/json'}), json={'archived': False})
        r = _pedir(metodo, url, headers=h, **kw)
    return r


def aplicar():
    est = _leer_estado()
    prender = '--prender' in sys.argv
    if '--layout' in sys.argv:
        hl = _cab()
        if hl:
            poner_galeria(hl)
    if not (ENCENDIDO or est.get('prendido') or prender):
        print('  🗂️ los foros de DRA están apagados hasta que Dlx apruebe la vista previa (--aplicar --prender la primera vez)')
        return 0
    if PD.madrugada() and '--ya' not in sys.argv:
        print('  🌙 de 3 a 11 AM ET no se tocan los foros')
        return 0
    t0 = _iso(est.get('t'))
    if t0 and (_ahora() - t0).total_seconds() < CADA_MIN * 60 and '--ya' not in sys.argv:
        print('  los foros se miraron hace menos de %d minutos: hasta la próxima' % CADA_MIN)
        return 0
    h = _cab()
    if not h:
        print('Falta el token del bot.')
        return 1
    hj = dict(h, **{'Content-Type': 'application/json'})
    try:
        import crews_tiers as CT
        import multiplicadores as _M
        CT.usar_reglas(_M.ajustes_dueno())
    except Exception:                                    # noqa: BLE001
        pass
    posts, inf, svs, cws, lg, ctx = armar(True)
    D = leer_discord(h)
    est['prendido'] = True
    # 1 · lo que leen los botones, primero: una publicación nueva no puede tener un botón que todavía no sabe contestar
    hi = _h(inf)
    if est.get('info_h') != hi:
        if subir_r2(INFO_R2, json.dumps(inf, ensure_ascii=False).encode('utf-8'), 'application/json; charset=utf-8'):
            est['info_h'] = hi
            print('  ✓ info de los botones en R2')
    # 2 · las etiquetas que faltan (sólo con --etiquetas): las de `etiquetas_de()`, hasta 20 por foro
    if '--etiquetas' in sys.argv:
        for k in FOROS:
            F = D.get(k)
            if not F:
                continue
            tienen = {PD._n(t.get('name')) for t in F['tags']}
            suma = [{'name': n[:20]} for n in etiquetas_de(posts, k, [t.get('name') for t in F['tags']]) if PD._n(n) not in tienen]
            if suma:
                r = _pedir('PATCH', '%s/channels/%s' % (API, F['canal']['id']), headers=hj,
                           json={'available_tags': [{'id': t['id'], 'name': t['name']} for t in F['tags']] + suma})
                if r.status_code == 200:
                    F['tags'] = r.json().get('available_tags') or F['tags']
                    print('  ✓ %s: etiquetas %s' % (k, ', '.join(x['name'] for x in suma)))
                else:
                    print('  ✗ %s: etiquetas %s %s' % (k, r.status_code, r.text[:120]))
    import tempfile
    carpeta = tempfile.mkdtemp()
    hechos = 0
    # 3 · las ligas primero: las publicaciones de los socios las nombran con su hilo (`<#…>`), así que se rearman después
    for foro in ('ligas', 'crews', 'sv'):
        if foro == 'crews':
            posts = publicaciones(svs, cws, lg or [], est, True, ctx)
        if lg is None and foro == 'ligas':
            continue
        F = D.get(foro)
        for acc, p in plan([x for x in posts if x['foro'] == foro], est):
            if acc == 'igual':
                continue
            if not F:
                print('  %-6s %-20s sin foro: no se toca' % (p['foro'], p['k']))
                continue
            hechos += _publicar(p, acc, est, F, h, hj, carpeta)
            time.sleep(1.2)
    est['t'] = _ahora().strftime('%Y-%m-%dT%H:%M:%SZ')
    _guardar_estado(est)
    print('  🗂️ foros de DRA: %d publicaciones tocadas' % hechos)
    return 0


def _publicar(p, acc, est, F, h, hj, carpeta):
    """Crea o edita UNA publicación (y sus mensajes de más). 1 si quedó, 0 si no."""
    e = est[p['foro']].get(p['k']) or {}
    # 🖼️ la portada va ADJUNTA en cada edición (`partes()`): si no cambió, se baja la que quedó en R2 (la copia, para no
    # abrir el navegador en un ciclo quieto); si cambió o no está, se dibuja y se guarda la copia nueva
    url = e.get('img') if e.get('img_h') == img_h(p) else None
    png = _bajar(url) if url else None
    if png is None:
        png = open(dibujar({p['k']: p['html']}, carpeta)[p['k']], 'rb').read()
        url = subir_r2(url_img(p).split('.r2.dev/')[1], png, 'image/png') or ''
    msg = cuerpo(p)
    tags = tag_ids(p['tags'], F['tags'])
    hilo, mid = e.get('hilo'), e.get('msg')
    if hilo:
        r = _en_hilo('PATCH', '%s/channels/%s/messages/%s' % (API, hilo, mid), hilo, h, **partes(msg, png))
        if r.status_code == 404:
            print('  %-6s %-20s el hilo ya no está: se vuelve a crear' % (p['foro'], p['k']))
            hilo, e = None, {}
        elif r.status_code != 200:
            print('  %-6s %-20s ✗ %s %s' % (p['foro'], p['k'], r.status_code, r.text[:160]))
            return 0
        elif e.get('titulo') != p['titulo'] or e.get('tags') != tags:
            _pedir('PATCH', '%s/channels/%s' % (API, hilo), headers=hj, json={'name': p['titulo'][:100], 'applied_tags': tags})
    nuevo = not hilo
    if nuevo:
        r = _pedir('POST', '%s/channels/%s/threads' % (API, F['canal']['id']), headers=h,
                   **partes({'name': p['titulo'][:100], 'applied_tags': tags, 'auto_archive_duration': 10080, 'message': msg}, png))
        if r.status_code not in (200, 201):
            print('  %-6s %-20s ✗ %s %s' % (p['foro'], p['k'], r.status_code, r.text[:160]))
            return 0
        j = r.json()
        hilo, mid = j.get('id'), (j.get('message') or {}).get('id') or j.get('id')
        if p['fijar']:
            otros = [t for t in F['hilos'] if int(t.get('flags') or 0) & 2 and t.get('id') != hilo]
            if otros and '--desfijar-viejo' not in sys.argv:
                print('  %-6s %-20s ⚠️ sin fijar: ya está fijada «%s» (--desfijar-viejo)' % (p['foro'], p['k'], otros[0].get('name')))
            else:
                for t in otros:
                    _pedir('PATCH', '%s/channels/%s' % (API, t['id']), headers=hj, json={'flags': int(t.get('flags') or 0) & ~2})
                _pedir('PATCH', '%s/channels/%s' % (API, hilo), headers=hj, json={'flags': 2})
    # 📄 lo que no entra en el primer mensaje sigue en otros del mismo hilo, que también se EDITAN
    mas = list(e.get('mas') or []) if not nuevo else []
    resto = trozos(p['texto'])[1:]
    for i, t in enumerate(resto):
        if i < len(mas):
            r = _en_hilo('PATCH', '%s/channels/%s/messages/%s' % (API, hilo, mas[i]), hilo, hj, json=mensaje_mas(p, t))
        else:
            r = _en_hilo('POST', '%s/channels/%s/messages' % (API, hilo), hilo, hj, json=mensaje_mas(p, t))
            if r.status_code in (200, 201):
                mas.append(r.json().get('id'))
        if r.status_code not in (200, 201):
            print('  %-6s %-20s ⚠️ el mensaje %d: %s' % (p['foro'], p['k'], i + 2, r.status_code))
        time.sleep(0.6)
    for x in mas[len(resto):]:
        _en_hilo('PATCH', '%s/channels/%s/messages/%s' % (API, hilo, x), hilo, hj, json=mensaje_mas(p, VACIO))
    est[p['foro']][p['k']] = {'hilo': hilo, 'msg': mid, 'mas': mas, 'firma': firma(p), 'img': url, 'img_h': img_h(p),
                              'titulo': p['titulo'], 'tags': tags, 't': _ahora().strftime('%Y-%m-%dT%H:%M:%SZ')}
    print('  %-6s %-20s ✓ %s' % (p['foro'], p['k'], 'publicada' if nuevo else 'editada'))
    _guardar_estado(est)                                 # de a una: un corte a mitad no deja publicaciones sin dueño
    return 1


# ── 👀 la vista previa ───────────────────────────────────────────────────────────────────────────────────────────────
def _md_html(t):
    """Un markdown de Discord, más o menos como se ve (sólo para la vista previa)."""
    out = []
    for l in str(t).split('\n'):
        x = _e(l)
        x = re.sub(r'\[([^\]]+)\]\((https?://[^)]+)\)', r'<a href="\2">\1</a>', x)
        x = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', x)
        x = re.sub(r'`([^`]+)`', r'<code>\1</code>', x)
        x = re.sub(r'&lt;#(\d+)&gt;', r'<a href="#">#hilo-\1</a>', x)
        x = re.sub(r'&lt;t:(\d+):[A-Za-z]&gt;', lambda m: dt.datetime.fromtimestamp(int(m.group(1)), PD._et().tzinfo)
                   .strftime('%d/%m %I:%M %p ET'), x)
        if x.startswith('## '):
            out.append('<h2>%s</h2>' % x[3:])
        elif x.startswith('### '):
            out.append('<h3>%s</h3>' % x[4:])
        elif x.startswith('-# '):
            out.append('<small>%s</small>' % x[3:])
        else:
            out.append('<p>%s</p>' % (x or '&nbsp;'))
    return ''.join(out)


CSS_VISTA = """body{background:#313338;color:#dbdee1;font-family:system-ui,sans-serif;margin:0;padding:24px}
h1{color:#fff;font-size:22px}.foro{color:#fff;margin:28px 0 8px;font-size:20px}
.post{max-width:620px;margin:18px 0 34px}.tit{color:#fff;font-weight:700;font-size:17px;margin-bottom:4px}
.tags span{display:inline-block;background:#404249;border-radius:10px;padding:2px 9px;font-size:12px;margin-right:5px}
.caja{background:#2b2d31;border-left:4px solid;border-radius:6px;padding:12px;margin-top:8px}
.gal{display:flex;gap:4px}.gal img{width:100%;border-radius:4px;min-width:0}.gal img.af{width:30%;object-fit:cover}
.caja h2{font-size:20px;color:#fff;margin:10px 0 2px}.caja h3{font-size:16px;color:#fff;margin:8px 0 2px}.caja p{margin:2px 0;font-size:14.5px}
.caja small{display:block;color:#949ba4;font-size:12.5px}.caja a{color:#00a8fc;text-decoration:none}
code{background:#1e1f22;padding:1px 4px;border-radius:3px}
.bs{border-top:1px solid #3f4147;margin-top:10px;padding-top:10px;display:flex;flex-wrap:wrap;gap:8px}
.bs span{background:#4e5058;color:#fff;border-radius:4px;padding:6px 12px;font-size:14px}.bs span.w{opacity:.55;outline:1px dashed #f0b232}
.nota{color:#949ba4;font-size:13px}.ef{background:#1e1f22;border-radius:6px;padding:10px 12px;margin:8px 0 0 18px;font-size:13.5px}
.ef b.t{color:#949ba4;font-size:11px;display:block;margin-bottom:4px}"""


def _efimeras(p, inf):
    """Lo que contesta cada botón de acción, para la vista previa (lo mismo que arma `respuesta()` de bot/foros.js)."""
    out = []
    for b in p['botones']:
        cid = b.get('custom_id') or ''
        partes = cid.split(':')
        que, arg = (partes[1] if len(partes) > 1 else ''), (partes[2] if len(partes) > 2 else '')
        t = ''
        if que in ('tiers', 'sumar', 'crear'):
            t = inf.get(que) or ''
        elif que == 'cr':
            t = inf['crear']
        elif que == 'ev':
            evs = (inf['sv'].get(arg) or {}).get('ev') or []
            t = ('### 📅 Los próximos eventos de %s\n' % (inf['sv'].get(arg) or {}).get('n', arg)
                 + ('\n'.join('**%s** · <t:%d:F>' % (n, u) for n, u, _l in evs) if evs else 'No tiene eventos anunciados ahora.'))
        elif que == 'cu':
            t = (inf['crews'].get(arg) or {}).get('unir', '') + ('\n[Pedir entrar]' if (inf['crews'].get(arg) or {}).get('pedir') else '')
        elif que == 'ct':
            t = inf['crews_tiers'] if arg == '_' else (inf['crews'].get(arg) or {}).get('tier', '')
        elif que == 'lt':
            t = (inf['ligas'].get(arg) or {}).get('tabla', '')
        if t:
            out.append('<div class="ef"><b class="t">al tocar «%s» (sólo lo ve quien toca)</b>%s</div>' % (_e(b['label']), _md_html(t)))
    return ''.join(out)


def hoja_recortes(pngs, ruta):
    """📐 Cómo se ve cada portada recortada del centro: entera (3:2, la tarjeta de la galería en la compu, a 354×236, con
    la zona segura marcada), cuadrada (1:1, el teléfono y la lista) y 16:9."""
    from PIL import Image, ImageDraw
    W, H = 354, 236
    filas = []
    for k, r in pngs.items():
        im = Image.open(r).convert('RGB')
        w, h = im.size
        ent = im.resize((W, H))
        x0, y0, x1, y1 = SEGURA
        ImageDraw.Draw(ent).rectangle([x0 * W / w, y0 * H / h, x1 * W / w, y1 * H / h], outline=(41, 178, 152))
        cua = im.crop(((w - h) // 2, 0, (w + h) // 2, h)).resize((H, H))
        h9 = w * 9 // 16
        anc = im.crop((0, (h - h9) // 2, w, (h + h9) // 2)).resize((W, W * 9 // 16))
        filas.append((k, ent, cua, anc))
    pad, cols = 10, 2
    ancho_fila, alto_fila = W + H + W + pad * 4, H + 26
    hoja = Image.new('RGB', (cols * ancho_fila, ((len(filas) + cols - 1) // cols) * alto_fila + 30), (49, 51, 56))
    d = ImageDraw.Draw(hoja)
    d.text((pad, 8), 'cada fila: entera 3:2 (galeria en la compu, con la zona segura) | 1:1 (telefono y lista) | 16:9', fill=(220, 220, 220))
    for i, (k, ent, cua, anc) in enumerate(filas):
        x, y = (i % cols) * ancho_fila + pad, (i // cols) * alto_fila + 30
        d.text((x, y), k, fill=(200, 200, 200))
        hoja.paste(ent, (x, y + 14))
        hoja.paste(cua, (x + W + pad, y + 14))
        hoja.paste(anc, (x + W + H + 2 * pad, y + 14))
    hoja.save(ruta)
    return ruta


def fuera_de_zona(cajas):
    """`[(clave, caja)]` de las portadas cuyo contenido importante se sale de la zona segura (2 px de tolerancia)."""
    x0, y0, x1, y1 = SEGURA
    return [(k, [round(v) for v in c]) for k, c in cajas.items()
            if c and (c[0] < x0 - 2 or c[1] < y0 - 2 or c[2] > x1 + 2 or c[3] > y1 + 2)]


def vista(carpeta):
    os.makedirs(carpeta, exist_ok=True)
    posts, inf, svs, cws, lg, _ctx = armar(True)
    estado = _leer_estado()
    pngs =dibujar({'%s__%s' % (p['foro'], p['k']): p['html'] for p in posts}, carpeta)
    secciones = {'sv': '〢🌎〉servidores-rap', 'crews': '🛡️˚┊crews', 'ligas': '〢🏟️〉ligas'}
    partes = []
    for k, nom in secciones.items():
        cards = []
        for p in [x for x in posts if x['foro'] == k]:
            img = os.path.basename(pngs['%s__%s' % (p['foro'], p['k'])])
            bs = ''.join('<span class="%s">%s%s</span>' % ('' if b.get('style') == 5 else 'w', (b.get('emoji') or {}).get('name', '') + ' ',
                                                         _e(b['label'])) for b in p['botones'])
            mal = limites(p)
            cards.append('<div class="post"><div class="tit">%s%s</div><div class="tags">%s</div><div class="caja" style="border-color:#%06x">'
                         '<div class="gal"><img src="%s">%s</div>%s<div class="bs">%s</div></div>%s%s</div>' % (
                             _e(p['titulo']), ' 📌' if p['fijar'] else '', ''.join('<span>%s</span>' % _e(t) for t in p['tags']),
                             p['color'], img, ('<img class="af" src="%s">' % _e(p['extra'])) if p['extra'] else '',
                             '<hr class="corte"><p class="nota">↓ sigue en otro mensaje del hilo ↓</p>'.join(
                                 _md_html(t) for t in trozos(p['texto'])), bs, _efimeras(p, inf),
                             ('<p class="nota">⚠️ %s</p>' % _e('; '.join(mal))) if mal else ''))
        partes.append('<h2 class="foro">%s · %d publicaciones</h2>%s' % (nom, len(cards), ''.join(cards)))
    doc = ('<!doctype html><html><head><meta charset="utf-8"><title>Foros de DRA</title><style>%s</style></head><body>'
           '<h1>Los foros de DRA — vista previa</h1><p class="nota">Los botones punteados los atiende el Worker '
           '(bot/foros.js): salen cuando esté desplegado. Debajo de cada publicación, lo que contesta cada uno.</p>%s</body></html>'
           % (CSS_VISTA, ''.join(partes)))
    ruta = os.path.join(carpeta, 'foros.html')
    with io.open(ruta, 'w', encoding='utf-8') as f:
        f.write(doc)
    with io.open(os.path.join(carpeta, 'info.json'), 'w', encoding='utf-8') as f:
        json.dump(inf, f, ensure_ascii=False, indent=1)
    with io.open(os.path.join(carpeta, 'payloads.json'), 'w', encoding='utf-8') as f:
        json.dump([{'foro': p['foro'], 'k': p['k'], 'titulo': p['titulo'], 'tags': p['tags'], 'fijar': p['fijar'],
                    'mensaje': cuerpo(p, worker=True)} for p in posts], f, ensure_ascii=False, indent=1)
    rec = hoja_recortes(pngs, os.path.join(carpeta, 'recortes.png'))
    fz = fuera_de_zona({k: CAJAS.get(k) for k in pngs})
    print('🗂️ vista previa: %s (%d imágenes)\n   los recortes: %s' % (ruta, len(pngs), rec))
    print('   zona segura: %s\n' % ('todo adentro ✓' if not fz else '⚠️ se salen: %s' % fz))
    _imprimir_plan(plan(posts, estado))
    return 0


# ── ✅ el self-check ─────────────────────────────────────────────────────────────────────────────────────────────────
def _self_check():
    mal = 0

    def ok(c, que):
        nonlocal mal
        print('  %s %s' % ('✓' if c else '✗', que))
        if not c:
            mal += 1

    # el escudo, con los catálogos de la página
    C = _esc_cat()
    ok(C.get('FORMAS') and len(C['FORMAS']) >= 8 and C.get('SIMBOLOS') and C.get('COLORES') and C.get('FORMAS_ANTES'),
       'los catálogos del escudo se leen de bot/escudo_piezas.js (%d formas, %d símbolos)' % (len(C.get('FORMAS') or {}), len(C.get('SIMBOLOS') or {})))
    e = leer_escudo('esc:circulo.estrella.e5484d.29b298')
    ok(e and e['forma'] == 'circulo' and e['div'] == 'liso' and '<svg' in svg_escudo(e), 'un escudo corto se lee y se dibuja')
    e2 = leer_escudo('esc:circulo.calavera.2f6fdb.e5484d.franja.fino.f6f6f6')
    ok(e2 and e2['div'] == 'franja' and e2['c'] == 'f6f6f6', 'y uno largo, con su división')
    ok(leer_escudo('https://x/y.webp') is None and leer_escudo('esc:nada.estrella.e5484d.29b298') is None, 'lo que no es escudo, no')
    ok(del_nombre('Follombia') == del_nombre(' follombia ') and del_nombre('KS') != del_nombre('Follombia'),
       'el escudo del nombre es siempre el mismo')
    # las frases de los tiers, iguales en claves y tipo a las de la página
    try:
        jsx = io.open(os.path.join(BASE, 'web', 'src', 'sumar2.jsx'), encoding='utf-8').read()
        bloque = re.search(r'const DA = \{(.*?)\n\};', jsx, re.S).group(1)
        web = dict(re.findall(r"^\s+(\w+): \['(cuenta|tiene)'", bloque, re.M))
        ok(web == {k: v[0] for k, v in DA.items()}, 'DA es la de web/src/sumar2.jsx (%d frases)' % len(web))
    except (OSError, AttributeError):
        ok(False, 'no pude leer DA de web/src/sumar2.jsx')
    import tiers as TI
    da = TI.reglas()['da']
    ok(all(k in DA for t in da.values() for k in t), 'cada beneficio de tiers.reglas() tiene su frase')
    # las etiquetas
    disp = [{'id': '1', 'name': 'Tier 1'}, {'id': '2', 'name': 'Tier 2'}, {'id': '3', 'name': 'Tier 3'},
            {'id': '9', 'name': 'Información'}, {'id': '7', 'name': 'Hermandad'}]
    ok(tag_ids(['Tier 2'], disp) == ['2'] and tag_ids(['informacion'], disp) == ['9'] and tag_ids(['Platino'], disp) == [],
       'las etiquetas: por nombre (sin tildes ni mayúsculas); la que no existe no va')
    # los datos y las publicaciones, sin red
    svs = socios({}, [])
    ok(svs and all(d['tier'] in (1, 2, 3) for d in svs) and 'DRA' not in {d['sv'] for d in svs},
       '%d socios, cada uno con su tier; DRA no (es la casa)' % len(svs))
    ok(not ({d['sv'] for d in svs} & {'TFC', 'EFA', 'TWR', 'FTN'}), 'los que no están en la Liga no salen')
    cws = crews()
    lg = [{'id': 'liga-a', 'n': 'Liga A', 'sv': svs[0]['sv'], 'bat': 10, 'pend': 2, 'j': 4,
           'tabla': [['Ana', 3, 3, 9], ['Beto', 3, 2, 6]], 'ult_t': _ahora().strftime('%Y-%m-%dT%H:%M:%SZ')},
          {'id': 'liga-vieja', 'n': 'Liga Vieja', 'sv': svs[0]['sv'], 'bat': 10, 'tabla': [['Ana', 3, 3, 9]],
           'ult_t': '2026-01-01T00:00:00Z'},
          {'id': 'liga-fin', 'n': 'Liga Fin', 'sv': svs[0]['sv'], 'bat': 10, 'tabla': [['Ana', 3, 3, 9]], 'fin': {'c': 'Ana', 'p': ['Ana']},
           'ult_t': _ahora().strftime('%Y-%m-%dT%H:%M:%SZ')}]
    posts = publicaciones(svs, cws, lg, red=False)
    ks = {(p['foro'], p['k']) for p in posts}
    ok(('ligas', 'liga-a') in ks and ('ligas', 'liga-vieja') not in ks and ('ligas', 'liga-fin') not in ks,
       'ligas: sólo las en juego se abren')
    ok(('ligas', 'liga-fin') in {(p['foro'], p['k']) for p in publicaciones(svs, cws, lg, {'ligas': {'liga-fin': {'hilo': '1'}}}, red=False)},
       'y la que ya tiene publicación se sigue editando cuando termina')
    ok(len(ks) == len(posts), 'una publicación por cosa (sin claves repetidas)')
    ok(sum(1 for p in posts if p['fijar'] and p['foro'] == 'sv') == 1 and sum(1 for p in posts if p['fijar'] and p['foro'] == 'crews') == 1
       and not any(p['fijar'] for p in posts if p['foro'] == 'ligas'),
       'una fijada en servidores y una en crews; en ligas ninguna (la de paneles_dra.py se queda)')
    malos = [(p['k'], limites(p)) for p in posts if limites(p)]
    ok(not malos, 'todas entran en los topes de Discord%s' % (': %s' % malos[:3] if malos else ''))
    ok(all(TAG_TIER[d['tier']] in p['tags'] for d in svs for p in posts if p['foro'] == 'sv' and p['k'] == d['sv']),
       'la etiqueta de cada socio es la de su tier')
    ok(not any(t in ('Hermandad', 'Aliado', 'Pagado') for p in posts for t in p['tags']), 'Hermandad, Aliado y Pagado no se inventan')
    vos = [p['k'] for p in posts if PD.re_vos(p['texto'] + p['titulo'])]
    inf = info(svs, cws, lg)
    vos += [k for k in ('tiers', 'sumar', 'crear', 'crews_tiers') if PD.re_vos(inf[k])]
    vos += [k for k, c in inf['crews'].items() if PD.re_vos(c['unir'] + c['tier'])]
    ok(not vos, 'todo en «tú», sin voseo%s' % (': %s' % vos if vos else ''))
    # la firma y el plan: editar, nunca volver a publicar
    p = posts[1]
    f1 = firma(p)
    ok(f1 == firma(dict(p)) and f1 != firma(dict(p, texto=p['texto'] + '.')), 'la firma cambia con el texto y sólo con lo que se ve')
    ok(firma(p, worker=False) != firma(p, worker=True), 'y con los botones que salen (el Worker listo o no)')
    est = {'sv': {p['k']: {'hilo': '10', 'msg': '10', 'firma': f1}}}
    pl = dict(((x['foro'], x['k']), a) for a, x in plan(posts, est))
    ok(pl[(p['foro'], p['k'])] == 'igual', 'sin cambios: no se toca')
    est2 = {'sv': {p['k']: {'hilo': '10', 'msg': '10', 'firma': 'otra'}}}
    ok(dict(((x['foro'], x['k']), a) for a, x in plan(posts, est2))[(p['foro'], p['k'])] == 'editar',
       'con cambios y con hilo: se EDITA, no se publica otra')
    ok(all(a == 'crear' for a, _x in plan(posts, {})), 'sin hilo guardado: se crea')
    ok(not any(b.get('custom_id') for b in botones_finales(posts[1]['botones'], worker=False)),
       'sin el Worker desplegado, sólo botones de link')
    ok('fo:ev:' + svs[0]['sv'] in json.dumps(cuerpo(posts[1], worker=True)), 'con el Worker, «Sus próximos eventos»')
    m = cuerpo(posts[1], worker=True)
    ok(m['flags'] == 32768 and m['components'][0]['type'] == 17 and m['allowed_mentions'] == {'parse': []},
       'el mensaje: V2, un recuadro, sin menciones')
    gal = m['components'][0]['components'][0]
    ok(gal['type'] == 12 and gal['items'][0]['media']['url'] == 'attachment://' + PORTADA
       and m['attachments'] == [{'id': 0, 'filename': PORTADA, 'description': posts[1]['alt'][:1000]}],
       'la portada es un ADJUNTO del primer mensaje, nombrado con attachment:// (de ahí sale la tarjeta de la galería)')
    pt = partes({'name': 'x', 'message': m}, b'png')
    ok(list(pt['files']) == ['files[0]'] and pt['files']['files[0]'][0] == PORTADA and
       json.loads(pt['data']['payload_json'])['message']['attachments'][0]['id'] == 0, 'el pedido multipart: payload_json + files[0]')
    ok(not any('https://' in it['media']['url'] for p2 in posts for it in cuerpo(p2)['components'][0]['components'][0]['items'][:1]),
       'ninguna portada es una URL de afuera')
    ok(all(('width:%dpx;height:%dpx' % (ANCHO, ALTO)) in p2['html'] for p2 in posts) and ANCHO * 2 == ALTO * 3,
       'todas las portadas en 3:2 (%d×%d), como la tarjeta de la galería' % (ANCHO, ALTO))
    x0, y0, x1, y1 = SEGURA
    ok(x0 >= (ANCHO - ALTO) // 2 and x1 <= (ANCHO + ALTO) // 2 and y0 >= (ALTO - ANCHO * 9 // 16) // 2 and y1 <= (ALTO + ANCHO * 9 // 16) // 2,
       'la zona segura sobrevive a un recorte 1:1 y a uno 16:9')
    ok(set(GALERIA) == {'sv', 'crews', 'ligas', 'grabados'} and not ({'registros', 'reportes', 'recursos'} & set(GALERIA.values())),
       'galería: los tres foros y eventos-grabados; los del staff no se tocan')
    # 🏷️ las etiquetas: de los datos, ≤5 por publicación y ≤20 por foro
    for f in FOROS:
        et = etiquetas_de(posts, f, ['Hermandad', 'Tier 1', 'Tier 2', 'Tier 3', 'Aliado', 'Pagado', 'Información'] if f == 'sv' else [])
        ok(len(et) <= TOPE_ETIQUETAS and all(PD._n(t) in {PD._n(x) for x in et} for p2 in posts if p2['foro'] == f for t in p2['tags']),
           '%s: %d etiquetas en el foro y cada publicación usa las suyas' % (f, len(et)))
    ok(all(len(p2['tags']) <= 5 for p2 in posts), 'ninguna publicación lleva más de 5 etiquetas')
    lp = [p2 for p2 in posts if p2['foro'] == 'ligas' and p2['k'] == 'liga-a'][0]
    ok(lp['tags'][0] == 'En juego' and svs[0]['sigla'] in lp['tags'], 'una liga: su estado y la sigla de su servidor')
    many = [{'id': 'x%d' % i, 'n': 'Liga %d' % i, 'sv': 'SV%d' % i, 'bat': 1, 'tabla': [['A', 1, 1, 3]],
             'ult_t': _ahora().strftime('%Y-%m-%dT%H:%M:%SZ')} for i in range(30)]
    falsos = [dict(svs[0], sv='SV%d' % i, sigla='S%02d' % i) for i in range(30)]
    ok(len(etiquetas_de([x for x in publicaciones(falsos, [], many, red=False) if x['foro'] == 'ligas'], 'ligas')) == TOPE_ETIQUETAS,
       'con 30 servidores, el foro igual se queda en 20')
    ok(estado_liga({'bat': 0, 'tabla': [], 'prox': {'d': '2099-01-01'}}) == 'Por arrancar'
       and es_activa({'bat': 0, 'tabla': [], 'prox': {'d': '2099-01-01'}}) and not es_activa({'bat': 0, 'tabla': [], 'prox': {'d': '2001-01-01'}}),
       'por arrancar: con su próxima fecha por venir')
    ok(formato_liga({'n': 'Copa', 'fechas': [{'b': [['Ana & Beto', 'Caro y Dani', '', '']]}]}) == '2v2'
       and formato_liga({'n': 'Copa', 'fechas': [{'b': [['Ana', 'Beto', '', '']]}]}) == '1v1'
       and formato_liga({'n': 'Liga de Escritas'}) == 'Escritas', 'el formato sale de la liga y sus batallas')
    ok(pais_liga({'id': 'snake-generations', 'n': 'Snake League Generations'}) == ('', ''),
       'el país sólo si la liga lo dice (la Snake League no es argentina por su hora)')
    # 📄 lo largo sigue en otro mensaje
    tz = trozos('\n\n'.join(['x' * 1000] * 9))
    ok(len(tz) >= 3 and all(len(t) <= TROZO for t in tz) and '\n\n'.join(tz).count('x') == 9000, 'un texto largo se parte sin perder nada')
    ok(all(len(t) <= TROZO for p2 in posts for t in trozos(p2['texto'])), 'cada mensaje entra en el tope de V2')
    # 🎨 cada crew con sus colores
    cols = {colores_crew(c, False) for c in cws}
    ok(len(cols) == len(cws), 'cada crew con sus colores (%d crews, %d juegos de color)' % (len(cws), len(cols)))
    ok(all(g['rol'] in ROL for c in cws for g in c['gente']) and all(c['gente'][0]['rol'] == 'lider' for c in cws if c['lider']),
       'la gente de cada crew, por jerarquía y el Líder primero')
    ok(colores_de_imagen(b'no es una imagen') is None, 'un logo que no se lee no rompe nada')
    # el Worker sabe contestar lo mismo que se publica
    try:
        js = io.open(os.path.join(SCR, 'foros.js'), encoding='utf-8').read()
        q = re.search(r'export const QUE = \[([^\]]*)\]', js).group(1)
        ok(sorted(re.findall(r"'(\w+)'", q)) == sorted(QUE), 'los `que` de los botones son los de bot/foros.js')
        ok(INFO_R2 in js, 'y lee la info del mismo lugar de R2')
    except (OSError, AttributeError):
        ok(False, 'no pude leer bot/foros.js')
    ok(all(k in inf for k in ('tiers', 'sumar', 'crear', 'crews_tiers', 'sv', 'crews', 'ligas')) and len(json.dumps(inf)) < 200000,
       'la info de los botones (%d KB)' % (len(json.dumps(inf)) // 1024))
    # el ciclo
    try:
        g = io.open(os.path.join(SCR, 'ci', 'guardar.sh'), encoding='utf-8').read()
        ok('datos/foros_dra.json' in g, 'datos/foros_dra.json va en ARCHIVOS de guardar.sh')
        pl_txt = io.open(os.path.join(SCR, 'pipeline.py'), encoding='utf-8').read()
        ok("'bot/foros_dra.py', '--aplicar'" in pl_txt, 'el ciclo lo corre (bot/pipeline.py)')
    except OSError:
        ok(False, 'no pude leer guardar.sh o pipeline.py')
    ok(os.path.exists(ESTADO), 'datos/foros_dra.json existe (CI pide que cada archivo de ARCHIVOS esté)')
    _d = decorar('## Hola\n-# bajada\n\n**Sección**\n👥 gente\n· punto\n**🥉 Tier 3** · algo\ntexto')
    _sin = re.sub(r'<a?:\w+:\d+> ?', '', _d)
    ok(_d.split('\n')[0].startswith('## <:ul2_icon_UL:') and '▬▬▬' in _d and '**__Sección__**' in _d and '\n> 👥 gente' in _d
       and '> <:D_PuntoBlanco_UL:' in _d and 'texto' in _sin.split('\n') and '—' not in texto_ascenso(),
       '🎀 decorar(): el título, la línea, las secciones, las listas en una cita y el punto blanco; las palabras, iguales')
    ok(ENCENDIDO is False, 'apagado hasta el sí de Dlx')
    print('\n%s' % ('todo bien' if not mal else '%d mal' % mal))
    return mal == 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        sys.exit(0 if _self_check() else 1)
    if '--vista' in a:
        i = a.index('--vista')
        carpeta = a[i + 1] if len(a) > i + 1 and not a[i + 1].startswith('--') else os.path.join(SCR, 'salida', 'foros_dra')
        sys.exit(vista(carpeta))
    if '--aplicar' in a:
        sys.exit(aplicar())
    sys.exit(ver())


if __name__ == '__main__':
    main()
