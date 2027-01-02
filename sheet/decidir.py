# -*- coding: utf-8 -*-
"""✅ DECIDIR — LA HOJA QUE UNA PERSONA USA. La rehace el ciclo.

    python sheet/decidir.py             qué hay para decidir (no toca nada)
    python sheet/decidir.py --aplicar   aplica las respuestas y rehace la hoja
    python sheet/decidir.py --auto      self-check, sin tocar el Sheet

🔴 `Pendientes` NO SE USABA, Y TENÍA RAZONES. Dlx, 24/09/2026: *«es muy
confusa… por eso no la he usado»*. Medido ese día:

    76 abiertas, de las que 55 eran distintas (21 repetidas: un 429 se
    leía como «cola vacía» y la duda se volvía a escribir)
    42 resueltas mezcladas con las abiertas
    el panel de instrucciones partido en dos —pasos 1-3 en la fila 31,
    4-6 en la 123—, porque cada fila nueva se INSERTABA y lo empujaba
    las `alta` del bot pegadas debajo del panel, en otra tabla

Y lo principal: **contestar no hacía nada**. Su paso 6 decía «Alias → se
agrega a AKAs» y ningún proceso leía la columna `Resolución`. Una cola donde
contestar no cambia nada no se usa, y con razón.

ESTA HOJA ES LA OTRA MITAD
--------------------------
Una fila por pregunta, dicha en palabras; la respuesta se elige de una
lista; y el ciclo la **aplica**:

    «Es X»                 el nombre pasa a ser alias de X en la hoja AKAs
                           (o, si vino del bot, su Discord ID va a la fila
                           de X en la Lista de Raperos)
    «Es X (en este evento)» es X sólo en esa llave (`quien` de
                           `datos/decisiones.json`): AKAs los separa, pero con
                           otra bandera u otro servidor (`alcance_alias()`)
    «Es alguien nuevo»     se cierra: queda con su nombre
    «Sí cuenta» / «No»     la decisión sobre un evento queda en
                           `datos/decisiones.json` y el lector la respeta
    lo demás               se cierra con esa respuesta

⚠️ `Pendientes` QUEDA COMO REGISTRO. La escriben tres procesos —este repo,
el backfill del repo de sync y `registrar_ids.py`— y cambiarle la forma
rompería a los otros dos. `✅ Decidir` se rehace desde ella en cada corrida,
y lo que se decide acá vuelve a ella como `Resuelto`, con quién y qué.
"""
import collections
import datetime
import difflib
import hashlib
import io
import json
import os
import re
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
import famosos as FA                                    # noqa: E402
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

HOJA = '✅ Decidir'
#: las filas de arriba son el título y cómo se usa; la tabla empieza abajo
FILA_CAB = 5
# 🔑 OCHO COLUMNAS Y NO NUEVE (28/09/2026): «Dónde apareció» pasó a ser el
# título de cada sección —el evento— y «Sugerencia» se volvió «Pistas», que
# junta lo que se sugiere con lo que se sabe de esa persona en la llave.
COLS = ['#', 'Tipo', 'Qué hay que decidir', 'Pistas',
        '✍️ RESPUESTA', '📝 NOTA', 'Estado', 'id']
# 🔴 LA COLUMNA DE NOTAS EXISTE PORQUE DLX ESCRIBIÓ EN «Sugerencia». El
# 24/09/2026, al usarla por primera vez: *«Existe elsolar y solar. Son
# personas diferentes. Solar es de Chile y su ID es 1155972121848201256»*,
# en la columna que el ciclo rehace cada media hora. Se perdía. Ahora lo
# que se escribe en 📝 NOTA se conserva de una corrida a la otra, y lo que
# se escriba igual en otra columna se rescata a la nota.
#
# ⚠️ LAS COLUMNAS SE BUSCAN POR SU NOMBRE AL LEER, no por posición: agregar
# ésta corrió `Estado` e `id`, y leer por número habría tomado las
# respuestas ya escritas como vacías — y la hoja rehecha las habría borrado.
C_RESP, C_NOTA, C_ESTADO, C_ID = 4, 5, 6, 7
POR = 'Dlx (✅ Decidir)'
DECISIONES = os.path.join(BASE, 'datos', 'decisiones.json')

#: cómo se muestra cada tipo de `Pendientes`, y en qué orden. Primero lo que
#: mueve puntos de un evento entero; después los nombres; al final identidad.
GRUPO = {
    # ❤️ el 5 vidas que el ciclo cargó solo desde #veredictos (Dlx, 28/09/2026:
    # «A y b»): se confirma o se saca. Va primero: ya suma puntos.
    'Vidas cargado': (0, '❤️ Vidas'),
    # 👯 el mismo evento cargado dos veces con dos números (Dlx, 07/10/2026): ya suma doble. Ver `duplicados_corrida()`
    'Evento duplicado': (0, '🏆 Evento'),
    'Batalla sin ganador': (0, '⚔️ Batalla'),
    'Bracket incompleto': (0, '🏆 Evento'),
    'Evento dudoso': (0, '🏆 Evento'),
    # ⚖️ la llave del organizador y la de #veredictos dicen cosas distintas (19/11/2026): ver `llave_elegida()`
    'Dos llaves': (0, '🏆 Evento'),
    'Llave sin resolver': (0, '🏆 Evento'),
    # 📣 alguien avisó desde la página que algo de esa llave está mal (Dlx,
    # 28/09/2026: «ok»). Va con su evento. Ver `bot/reportes.py`.
    'Reporte': (0, '📣 Reporte'),
    'Nombre desconocido': (1, '👤 Nombre'),
    'alta': (2, '🪪 Identidad'),
    'ambiguo': (2, '🪪 Identidad'),
    'conflicto': (2, '🪪 Identidad'),
    'Alias posible': (2, '🪪 Identidad'),
    'MW pendiente': (3, '🎯 MW'),
    # 🏆 una liga de los servidores que paró: ¿terminó, y quién la ganó? (Dlx, 16/10/2026: el Salón de campeones). Ver
    # `ligas_terminadas()`
    'Liga terminada': (3, '🏆 Ligas'),
    # 🔬 lo que leyó la IA donde el lector duda (Dlx, 22/12/2026): es una prueba y no mueve nada. Ver `bot/segunda_lectura.py`
    'Segunda lectura': (4, '🔬 Prueba de la IA'),
    # 📋 la tabla que publicó una liga y la IA leyó sin pasar los controles (25/12/2026). Ver `bot/ligas_oficial.py`
    'Tabla de liga': (3, '🏆 Ligas'),
}

#: 🔎 CUÁNTO PESA CADA PREGUNTA, para el filtro del Dashboard (Dlx, 13/10/2026: «filtros… nivel de importancia»).
#: alta: decide los puntos de un evento entero (si cuenta, si está dos veces, sin final, las vidas que ya suman);
#: media: una batalla o un nombre; baja: quién es quién y el Most Wanted, que no cambian cuántos puntos hay
IMPORTANCIA = {
    'Vidas cargado': 'alta', 'Evento duplicado': 'alta', 'Bracket incompleto': 'alta', 'Evento dudoso': 'alta',
    'Llave sin resolver': 'alta', 'Dos llaves': 'alta',
    'Batalla sin ganador': 'media', 'Nombre desconocido': 'media',
    'alta': 'baja', 'ambiguo': 'baja', 'conflicto': 'baja', 'Alias posible': 'baja', 'MW pendiente': 'baja',
    'Liga terminada': 'baja', 'Segunda lectura': 'baja', 'Tabla de liga': 'media',
}

#: 🏆 «LIGA TERMINADA: fzl · FZ League · sin batallas desde el 2026-09-10»: la liga, su nombre y el día que paró
LIGA_FIN_RE = re.compile(r'^LIGA TERMINADA: (\S+) · (.+) · sin batallas desde el (\d{4}-\d{2}-\d{2})$')
#: 📋 «TABLA DE LIGA: fmh-carimex · FMH Carimex · jornada 8 · mensaje 1566997512454410292»
TABLA_LIGA_RE = re.compile(r'^TABLA DE LIGA: (\S+) · (.+) · mensaje (\d+)$')
#: la respuesta de «sigue»: no se vuelve a preguntar hasta que juegue y pare otra vez
LIGA_SIGUE = 'Todavía no terminó'
#: 🕳️ y la que se quedó a medias (25/12/2026: FMH Andes, en la jornada 5 de 9): no se le inventa un campeón al que iba primero
LIGA_NADIE = 'Quedó a medias: no la ganó nadie'

NUEVO = 'Es alguien nuevo'
#: la batalla que no se peleó (un walkover sin nadie que pase, una anulada)
NO_SE_JUGO = 'No se jugó'
#: 🔑 LA BATALLA SE JUGÓ PERO NADIE SIGUIÓ (Dlx, 07/10/2026, la DEM UZBEKISTAN FECHA 1: *«Saz reemplazó a alguien, no
#: sé si RT o Jupiter ganó»*). En cuartos entraron Saz y Za de reemplazo, así que de tres octavos no pasó nadie y no se
#: sabe quién ganó. «No se jugó» los dejaba SIN el evento —jugaron—; esto los carga cobrando la ronda, como el que ganó y
#: no siguió (`cobra:`, Geoka, 02/10), y sin duelo: no se sabe quién ganó. Se guarda como ganador `NADIE`
NADIE_SIGUIO = 'Nadie siguió (cobran la ronda)'
NADIE = '(nadie siguió)'
#: entre los lados de una batalla, en el detalle de `Pendientes`
SEP_LADOS = ' 🆚 '
#: un nombre de broma que no es nadie: no entra a ningún ranking. Ver
#: `no_rankear()`.
TROLL = 'Es un troll (no cuenta)'
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]{2}')


def norm(s):
    """Sólo letras y números, sin tildes: la clave de identidad del repo."""
    s = unicodedata.normalize('NFKD', str(s or ''))
    return ''.join(c for c in s if c.isalnum()).lower()


def clave(tipo, detalle):
    """El id estable de una pregunta: el mismo que deduplica la cola."""
    return hashlib.sha1(('%s|%s' % (tipo, str(detalle).strip()))
                        .encode('utf-8')).hexdigest()[:10]


def _sin_bandera(s):
    return re.sub(r'\s+', ' ', _BANDERA.sub('', str(s or ''))).strip()


def lado_limpio(x):
    """Un lado como lo escribe una pregunta, sin el rótulo de ronda que se le pegó: «⚔️ Semifinales: OASIS, LETRAO» es
    «OASIS, LETRAO» (LA REDENCION VOL.3, FFA, 10/10/2026). ⚠️ SÓLO UN RÓTULO DE RONDA: «tnr :Espana:» (FFA, 11/10)
    trae dos puntos y es un nombre."""
    t = str(x or '')
    m = list(_RONDA_EN_TEXTO.finditer(t))
    return (t[m[-1].end():] if m else t).strip()


def clave_lado(x):
    """La clave para comparar dos lados: sin rótulo, sin bandera, sólo letras y números."""
    return norm(_sin_bandera(lado_limpio(x)))


def banderas_de(x):
    """Las banderas de un nombre, ordenadas: «Volk 🇲🇽» → «🇲🇽»; sin bandera, `''`."""
    return ''.join(sorted(_BANDERA.findall(str(x or ''))))


def mismo_lado(a, b):
    """¿`a` y `b` son el mismo lado? La misma clave y, si los DOS traen bandera, la misma: «Volk 🇲🇽» no es «volk 🇨🇴»
    —dos raperos—, y «Volk» sin bandera es cualquiera de los dos (lo decide quien tenga una sola opción)."""
    if not clave_lado(a) or clave_lado(a) != clave_lado(b):
        return False
    fa, fb = banderas_de(a), banderas_de(b)
    return not (fa and fb) or fa == fb


#: las rondas de una llave, de la primera a la última (para «la última ronda»)
ORDEN_RONDAS = ['filtros', 'r32', 'octavos', 'cuartos', 'semifinal', 'final']


def ronda_canon(r):
    """«SEMIFINALES», «Semi-final», «⚔️ Semifinales» → `semifinal`; «Gran final» → `final`; lo que no reconoce, como
    venga (normalizado)."""
    k = norm(r)
    if 'semi' in k:
        return 'semifinal'
    if 'final' in k:
        return 'final'
    for pre, can in (('cuart', 'cuartos'), ('octav', 'octavos'), ('dieciseis', 'r32'), ('r32', 'r32'),
                     ('filtro', 'filtros')):
        if k.startswith(pre):
            return can
    return k


_RONDA_EN_TEXTO = re.compile(r'(?i)(gran\s+final|semi\s*-?\s*finales?|final|cuartos(?:\s+de\s+final)?|'
                             r'octavos(?:\s+de\s+final)?|dieciseisavos|filtros)\s*:')


def segmentos_llave(match):
    """`[(ronda, [lados], pasó)]` de las batallas que trae el «Posible match» de un «Bracket incompleto»
    («… | cuartos: A vs B | semifinales: C vs D · pasó C»). Si el texto trae su propio rótulo de ronda («cuartos: ⚔️
    Semifinales: OASIS, LETRAO vs Verc»), manda ése. `pasó`: el que ganó esa batalla según la llave, o `None`."""
    out = []
    for seg in [x.strip() for x in str(match or '').split(' | ')[1:] if x.strip()]:
        seg = re.sub(r'\s*·\s*https?://\S+\s*$', '', seg)
        m = re.match(r'([^:]+):\s*(.*)$', seg)
        if not m:
            continue
        ronda, txt = m.group(1).strip(), m.group(2)
        paso = None
        mp = re.search(r'\s*·\s*pas[oó]\s+(.+)$', txt)
        if mp:
            paso, txt = mp.group(1).strip(), txt[:mp.start()]
        emb = list(_RONDA_EN_TEXTO.finditer(txt))
        if emb:
            ronda = emb[-1].group(1)
        lados = [lado_limpio(x) for x in re.split(r'\s+vs\.?\s+', txt, flags=re.I) if lado_limpio(x)]
        if len(lados) >= 2:
            out.append((ronda_canon(ronda), lados, paso))
    return out


def ultima_ronda(match):
    """`(ronda, [(ronda, [lados], pasó)])`: la ÚLTIMA ronda que trae la pregunta y sus batallas, o `(None, [])`."""
    segs = [x for x in segmentos_llave(match) if x[0] in ORDEN_RONDAS]
    if not segs:
        return None, []
    ult = max((x[0] for x in segs), key=ORDEN_RONDAS.index)
    return ult, [x for x in segs if x[0] == ult]


def _candidatos_campeon(match):
    """Quiénes pueden haber salido campeones, de la última ronda: todos los lados de las batallas sin ganador y, de las
    que tienen, sólo el que pasó. Sin repetir, como los muestra la pregunta."""
    _ult, bats = ultima_ronda(match)
    out = []
    # ⚠️ CON SU BANDERA: «volk 🇨🇴» y «Volk 🇲🇽» son dos opciones, no una (`mismo_lado()`)
    for _r, lados, paso in bats:
        for x in ([paso] if paso else lados):
            if clave_lado(x) and not any(clave_lado(x) == clave_lado(y) and banderas_de(x) == banderas_de(y)
                                         for y in out):
                out.append(x)
    return out


#: cómo se dice cada ronda en la pregunta
_RONDA_DICHA = {'final': 'la final', 'semifinal': 'las semifinales', 'cuartos': 'los cuartos',
                'octavos': 'los octavos', 'r32': 'la primera ronda', 'filtros': 'los filtros'}


def como_cobra(ult):
    """🏆 Qué cobra cada uno si Dlx elige al campeón de un «Bracket incompleto» cuya última ronda es `ult`. Lo dicen la
    pregunta y la nota de la decisión, y lo hace `llaves_a_entrada.con_campeon()`: ⚠️ LOS TRES DICEN LO MISMO."""
    if ult == 'final':
        return 'cobra campeón y el otro, subcampeón'
    if ult == 'semifinal':
        return ('cobra campeón; el que ganó la otra semifinal, si la llave lo dice, cobra subcampeón, y los demás de las '
                'semifinales cobran esa ronda. Si la llave no dice quién llegó a la final del otro lado, ese lugar no lo '
                'cobra nadie')
    return ('cobra campeón, y todos los demás de %s cobran esa ronda, también los que ganaron su batalla (no se sabe '
            'hasta dónde siguieron). Las rondas que faltan después no las cobra nadie' % _RONDA_DICHA.get(ult, ult))


# ── la batalla sin ganador ──────────────────────────────────────────────
# 🔑 Dlx, 28/09/2026, sobre MARRUECOS EN VENTA —ocho batallas de octavos que
# el lector no pudo resolver—: «lo resuelvo yo… pero mejora esa página de
# decidir». Hasta acá una batalla sin ganador iba a `Pendientes` como «No
# pude leer estas batallas», con «La corrijo en Discord» y «Dejala así» de
# respuestas —o sea que no se podía resolver desde la hoja—, y encima se
# cerraba sola en cuanto el evento tenía campeón. Los que perdieron esas
# batallas no cobraban su ronda y nadie lo volvía a preguntar.
#
# ⚠️ LA CLAVE NO LLEVA BANDERAS NI MAYÚSCULAS, y los lados van ordenados:
# «Mau Kc 🇨🇴» y «MAU KC» son la misma batalla escrita dos veces.

def detalle_batalla(ev, sv, fecha, ronda, lados):
    """«EVENTO · SV · 26/09 · octavos · A 🆚 B»: cómo va en `Pendientes`."""
    return ' · '.join([str(ev or '').strip(), str(sv or ''), str(fecha or ''),
                       str(ronda or '').strip().lower(),
                       SEP_LADOS.join(str(x).strip() for x in lados)])


def partes_batalla(det):
    """`(evento, servidor, fecha, ronda, [lados])` de ese detalle, o None."""
    p = str(det or '').rsplit(' · ', 4)
    if len(p) != 5:
        return None
    lados = [x.strip() for x in p[4].split(SEP_LADOS.strip()) if x.strip()]
    return p[0].strip(), p[1].strip(), p[2].strip(), p[3].strip(), lados


def clave_batalla(det):
    """La clave de una batalla en `datos/decisiones.json`."""
    x = partes_batalla(det)
    if not x:
        return norm(det)
    ev, sv, fecha, ronda, lados = x
    return '|'.join([norm(ev), sv.upper(), fecha, norm(ronda)]
                    + sorted(norm(_sin_bandera(l)) for l in lados))


def _integrantes(lado):
    """Las claves de los que están en ese lado: «Prosu y colesito y bloody» y «Prosu + Colesito + bloody» son los mismos."""
    return frozenset(k for k in (norm(_sin_bandera(p)) for p in re.split(r'\s*[,+&]\s*|\s+y\s+', str(lado or ''))) if k)


def _del_equipo_escrito_distinto(det, bs):
    """👯 La respuesta a la MISMA batalla con un equipo escrito de otra forma, con el ganador escrito como en `det`; o
    `None`. Pura.

    🔴 FVS MATHIAS CUP SOCOPO (#771, 08/12/2026): el organizador contestó «Prosu y colesito y bloody 🆚 Dios», y once días
    después el lector volvió a preguntar «Prosu + colesito + bloody 🆚 Dios». El mismo evento, el mismo día, la misma ronda y
    exactamente la misma gente de cada lado; y sólo si alguno es un equipo."""
    x = partes_batalla(det)
    if not x or len(x[4]) < 2:
        return None
    mios = [_integrantes(l) for l in x[4]]
    if not all(mios) or max(len(m) for m in mios) < 2 or len(set(mios)) != len(mios):
        return None
    pre = clave_batalla(det).split('|')[:4]
    for k2, d2 in bs.items():
        if k2.split('|')[:4] != pre:
            continue
        y = partes_batalla(d2.get('batalla'))
        if not y or sorted(map(sorted, map(_integrantes, y[4]))) != sorted(map(sorted, mios)):
            continue
        g = d2.get('ganador') or ''
        if _integrantes(g) in mios:
            return dict(d2, ganador=x[4][mios.index(_integrantes(g))])
        return d2
    return None


def decision_batalla(det):
    """Quién ganó según ✅ Decidir: un lado del detalle, `''` si no se jugó,
    `None` si todavía no se decidió. Lo lee `llaves_a_entrada.py`."""
    bs, k = _decisiones().get('batallas') or {}, clave_batalla(det)
    d = bs.get(k)
    if d is None:
        # 🏷️ LO QUE SE CONTESTÓ CUANDO EL LECTOR TODAVÍA DEJABA EL RÓTULO PEGADO AL NOMBRE (19/12/2026): el staff de WOF
        # contestó la semi del #795 como «Semifinal 1. Meta 🇲🇽 🆚 Last🇺🇾», y hoy esa batalla es «Meta 🆚 Last». Es la misma
        pre = k.split('|')[:4]
        for k2, d2 in bs.items():
            p = k2.split('|')
            if p[:4] == pre and '|'.join(pre + sorted(_ROTULO_CLAVE.sub('', x) for x in p[4:])) == k:
                d = dict(d2, ganador=_ROTULO_LADO.sub('', str(d2.get('ganador') or '')))
                break
    if d is None:
        d = _del_equipo_escrito_distinto(det, bs)
    if d is None:
        return None
    # 🧩 y un casillero no es una respuesta: a «Ganador semifinal 1 🆚 Ganador semifinal 2» el staff contestó «Ganador semifinal
    # 1», y salió campeón. Se vuelve a leer como si nadie hubiera contestado (`nombres.es_casillero()`)
    import nombres as _NB
    return None if _NB.es_casillero(d.get('ganador')) else (d.get('ganador') or '')


#: el rótulo del cruce pegado adelante del nombre, en la clave («semifinal1meta») y como se escribe («🟢 Batalla 1: Carlos»)
_ROTULO_CLAVE = re.compile(r'^(?:semifinal(?:es)?|semis?|cuartos?|octavos?|batalla|cruce)\d{1,2}(?=[a-z]{2})')
_ROTULO_LADO = re.compile(r'^[\W_]*(?:semi[ \t]*-?final(?:es)?|semis?|cuartos?|octavos?|batalla|cruce)[ \t]*#?[ \t]*\d{1,2}[ \t]*[.):\-][ \t]*(?=\S)', re.I)


# ── las preguntas ───────────────────────────────────────────────────────

_LLAVES = []


def _link_llave(origen, match):
    """(link a la llave en Discord, el match sin el link).

    🔑 Dos fuentes: si la pregunta es de un evento ya procesado
    (`evento #350`), el link sale de `datos/llaves_t1.json`; si viene del
    lector (`llaves de Discord`), lo trae el «Posible match» al final.
    """
    t = str(match or '')
    i = t.find('https://discord.com/channels/')
    if i >= 0:
        j = i
        while j < len(t) and not t[j].isspace() and t[j] not in '|,':
            j += 1
        link = t[i:j]
        resto = (t[:i] + t[j:]).strip()
        if resto.endswith('·'):
            resto = resto[:-1].strip()
        return link, resto
    m = re.match(r'evento\s*#\s*(\d+)', origen or '', re.I)
    if m:
        if not _LLAVES:
            try:
                with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'),
                             encoding='utf-8') as f:
                    _LLAVES.append(json.load(f))
            except (OSError, ValueError):
                _LLAVES.append({})
        ls = (_LLAVES[0].get(m.group(1)) or {}).get('links') or []
        if ls:
            return ls[-1], t
    return '', t


def _donde(origen, detalle, eventos):
    """«Dónde apareció», en palabras."""
    m = re.match(r'evento\s*#\s*(\d+)', origen or '', re.I)
    if m:
        ev = eventos.get(m.group(1))
        if ev:
            return '#%s · %s (%s, %s)' % (m.group(1), ev[0], ev[1], ev[2])
        return 'evento #%s' % m.group(1)
    if ' · ' in (detalle or '') and 'llaves' in (origen or '').lower():
        partes = [x.strip() for x in detalle.split(' · ')]
        if len(partes) == 3:
            return '%s (%s, %s)' % tuple(partes)
    if (origen or '').strip() == 'bot /card':
        return 'usó /card en Discord'
    if (origen or '').strip() == 'backfill':
        return 'el sync de Discord con la Lista de Raperos'
    return origen or '—'


def armar(abiertas, eventos=None):
    """`[pregunta]` desde las filas abiertas de `Pendientes`, sin repetir.

    `abiertas` es `[(n_fila, {columna: valor})]`. Cada pregunta junta todas
    las filas con el mismo (tipo, detalle): contestarla una vez las cierra
    a todas.
    """
    eventos = eventos or {}
    # para las pistas que necesitan el servidor y la fecha del evento
    _DATOS['eventos'] = eventos
    por = collections.OrderedDict()
    grupo_de = {}
    for n, f in abiertas:
        tipo, det = f.get('Tipo', '').strip(), f.get('Detalle', '').strip()
        if not tipo or not det:
            continue
        k = clave(tipo, det)
        # 🔴 LA MISMA PERSONA ESCRITA DISTINTO ES UNA SOLA PREGUNTA. Dlx vio
        # «MAU KC 🇨🇴» y «Mau Kc 🇨🇴», «DENIK» y «Denik», tres «money maker»:
        # contestar uno dejaba los otros. Se juntan por el nombre sin
        # adornos Y LA MISMA BANDERA: «Volk 🇲🇽» y «volk 🇨🇴» siguen aparte,
        # porque la bandera separa a desconocidos con el mismo nombre.
        # ⚠️ El id es el de la PRIMERA grafía: así una respuesta ya escrita
        # sigue encontrando su pregunta.
        # ⚠️ Los fragmentos de equipo NO se juntan: «kc)» con «kc» cerraba
        # la pregunta de verdad junto con la basura.
        if tipo == 'Nombre desconocido' and not es_fragmento(det):
            g = (norm(_sin_bandera(det)), ''.join(sorted(_BANDERA.findall(det))))
            if g in grupo_de and grupo_de[g] in por:
                q = por[grupo_de[g]]
                q['filas'].append(n)
                q['origenes'].append(f.get('Origen', '').strip())
                if det not in q['variantes']:
                    q['variantes'].append(det)
                continue
            grupo_de[g] = k
        if k in por:
            por[k]['filas'].append(n)
            por[k]['origenes'].append(f.get('Origen', '').strip())
            continue
        origen, match = f.get('Origen', '').strip(), f.get('Posible match', '').strip()
        link, match = _link_llave(origen, match)
        # 🔑 `origenes`: los eventos de TODAS sus filas, no sólo el de la primera. Ver `_nums()`.
        p = {'id': k, 'tipo': tipo, 'detalle': det, 'origen': origen, 'origenes': [origen],
             'match': match, 'filas': [n], 'variantes': [det], 'link': link,
             'grupo': GRUPO.get(tipo, (4, tipo)),
             'donde': _donde(origen, det, eventos)}
        por[k] = p
    # 🎭 los eventos que ya tienen su propia pregunta de cada nombre: la pista del disfraz no los nombra como suyos
    # (revisión del punto 9, 20/11/2026: la de «Showsero🇧🇮» nombraba el #655, que tiene la suya). Ver `disfraz_en()`
    _DATOS['tapados'] = {(norm(_sin_bandera(q['detalle'])), n) for q in por.values()
                         if q['tipo'] == 'Nombre desconocido' for n in _nums(q)}
    for p in por.values():
        p['que'], p['sug'], p['opciones'] = _pregunta(p)
        p['pistas'] = _pistas(p)
        # 🤖 y lo que `bot/decidir_ia.py` vio y no le alcanzó para contestarla sola
        _ia = _pista_ia(p)
        if _ia:
            p['pistas'] = (p['pistas'] + '\n' if p['pistas'] != '—' else '') + _ia
        # 🎙️ y lo que se oyó en la llamada (25/12/2026), EN PRUEBA: sólo se muestra. Lo escribe decidir_ia.py con `OIR_HOST=1`
        _oi = str((_propuestas().get('oido') or {}).get(p['id']) or '')[:300]
        if _oi:
            p['pistas'] = (p['pistas'] + '\n' if p['pistas'] != '—' else '') + _oi
        p['seccion'] = _seccion(p)
    return sorted(por.values(), key=lambda p: (p['grupo'][0], p['filas'][0]))


# ── las pistas y la sección de cada pregunta ────────────────────────────
_LLAVES_T1 = []


def _llaves_t1():
    if not _LLAVES_T1:
        try:
            with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'),
                         encoding='utf-8') as f:
                _LLAVES_T1.append(json.load(f) or {})
        except (OSError, ValueError):
            _LLAVES_T1.append({})
    return _LLAVES_T1[0]


def _num_evento(p):
    m = re.match(r'evento\s*#\s*(\d+)', p.get('origen') or '', re.I)
    if m:
        return m.group(1)
    m = re.match(r'#(\d+)', p.get('donde') or '')
    return m.group(1) if m else ''


def _nums(p):
    """Los números de TODOS los eventos de una pregunta, en orden y sin repetir.

    🔴 UN NOMBRE QUE JUGÓ DOS EVENTOS SE BUSCABA SÓLO EN EL PRIMERO. La pregunta junta las filas del mismo nombre
    (`armar()`), pero las pistas —la inscripción, el podio, la llamada— se miraban en el evento de la primera fila:
    si el nombre volvía a jugar y esa noche se anotó o estaba en la llamada, la pista estaba y no se usaba.
    """
    out = []
    for o in p.get('origenes') or [p.get('origen') or '']:
        m = re.match(r'evento\s*#\s*(\d+)', o or '', re.I)
        if m and m.group(1) not in out:
            out.append(m.group(1))
    return out or ([_num_evento(p)] if _num_evento(p) else [])


def _clave_ev(ev):
    """`'evento normalizado|sv|dd/mm'`: la clave de `podio_menciones.json` y de `identidad_llaves.json`."""
    return '%s|%s|%s' % (norm(ev[0]), ev[1], ev[2]) if ev and len(ev) > 2 else ''


def _identidad(ev=None):
    """Lo que la llave de ese evento dice de quién es quién —`{menciones, crece}`, de
    `llaves_a_entrada.identidad_de_grupo()`—; sin `ev`, todos los eventos."""
    if 'identidad' not in _DATOS:
        try:
            with io.open(os.path.join(BASE, 'datos', 'identidad_llaves.json'), encoding='utf-8') as f:
                _DATOS['identidad'] = (json.load(f) or {}).get('eventos') or {}
        except (OSError, ValueError):
            _DATOS['identidad'] = {}
    return _DATOS['identidad'] if ev is None else (_DATOS['identidad'].get(_clave_ev(ev)) or {})


def _limpio(ev):
    """«__ RAP EXHIBITION 1 8 __» -> «RAP EXHIBITION 1 8»: sin el subrayado
    de Discord, para leer. ⚠️ Sólo para mostrar: el nombre de verdad sigue
    siendo el de `Eventos Procesados`."""
    return re.sub(r'^[_\s]+|[_\s]+$', '', str(ev or '')) or str(ev or '')


def _seccion(p):
    """`(clave, título)` de la sección donde va la pregunta: su EVENTO, o el
    grupo si no es de un evento (identidad, MW)."""
    t, det = p['tipo'], p['detalle']
    ev = sv = fecha = num = ''
    if t == 'Batalla sin ganador':
        x = partes_batalla(det)
        if x:
            ev, sv, fecha = x[0], x[1], x[2]
    elif t in ('Bracket incompleto', 'Evento dudoso', 'Llave sin resolver',
               'Vidas cargado', 'Dos llaves') and ' · ' in det:
        partes = [x.strip() for x in det.split(' · ')]
        if len(partes) == 3:
            ev, sv, fecha = partes
    elif t == 'Segunda lectura' and det.count(' · ') >= 3:
        ev, sv, fecha, _id = [x.strip() for x in det.rsplit(' · ', 3)]
    if not ev:
        m = re.match(r'#(\d+) · (.+) \((\w+), ([\d/]+)\)$', p.get('donde') or '')
        if m:
            num, ev, sv, fecha = m.groups()
    if not ev:
        return ('grupo:' + p['grupo'][1], p['grupo'][1])
    if not num:
        # ⚠️ CON EL SERVIDOR (19/11/2026): «(sin titulo)» del 10/10 son dos eventos, el #444 de DDF y el #602 de DDS, y la
        # pregunta de uno se titulaba con el número del otro
        for n, L in _llaves_t1().items():
            if (norm(_limpio(L.get('nombre'))) == norm(_limpio(ev)) and L.get('fecha') == fecha
                    and (not L.get('sv') or L.get('sv') == sv)):
                num = n
                break
    tit = '%s · %s · %s%s' % (_limpio(ev), sv, fecha, ' · #%s' % num if num else '')
    return ('ev:%s|%s|%s' % (norm(_limpio(ev)), sv, fecha), tit)


def _peleas(nombre, num):
    """Lo que hizo esa persona en ese evento, de la llave: «Cuartos: perdió
    con X». Ayuda a saber quién es sin abrir Discord."""
    L = _llaves_t1().get(str(num)) or {}
    k = norm(_sin_bandera(nombre))
    out = []
    for R in L.get('rondas') or []:
        for b in R.get('b') or []:
            lados = b[0] if b else []
            mio = [x for x in lados if k and any(norm(_sin_bandera(m)) == k
                                                 for m in str(x).split(','))]
            if not mio:
                continue
            otros = [_sin_bandera(x) for x in lados if x not in mio]
            gano = b[1] and (b[1] in mio or any(norm(_sin_bandera(m)) == k
                                                for m in str(b[1]).split(',')))
            if otros:
                # ⚠️ EN UNA BATALLA DE SIETE, DOS NOMBRES Y «N MÁS»
                quien = (' y '.join(otros) if len(otros) <= 2
                         else '%s, %s y %d más' % (otros[0], otros[1], len(otros) - 2))
                out.append('%s: %s %s' % (R.get('r') or '', 'le ganó a' if gano else 'perdió con', quien))
    return out[:2]


def _termino(nombre, num):
    """«Terminó Subcampeón (3.750 pts)»: su fila en la tabla de esa llave."""
    k = norm(_sin_bandera(nombre))
    for r in (_llaves_t1().get(str(num)) or {}).get('tabla') or []:
        if k and norm(_sin_bandera(r[0])) == k:
            return 'Terminó %s (%s pts)' % (r[1], '{:,}'.format(int(r[2] or 0)).replace(',', '.'))
    return ''


_DATOS = {}


def _datos(nombre):
    """Un json de `datos/`, leído una vez. Vacío si no está."""
    if nombre not in _DATOS:
        try:
            with io.open(os.path.join(BASE, 'datos', nombre + '.json'),
                         encoding='utf-8') as f:
                _DATOS[nombre] = json.load(f)
        except (OSError, ValueError):
            _DATOS[nombre] = {}
    return _DATOS[nombre]


def _y(cosas):
    cosas = [str(x) for x in cosas if x]
    return ' y '.join(cosas) if len(cosas) <= 2 else '%s y %s' % (', '.join(cosas[:-1]), cosas[-1])


def _cuenta(did, tambien=()):
    """Lo que se sabe de una cuenta de Discord, en una línea: «en DRA y FFA ·
    Miembro de DRA · en la Lista como Shadow · 3 eventos en la T1».

    🔑 PARA CONTESTAR «¿ES LA MISMA PERSONA?» SIN ABRIR DISCORD. La pregunta
    traía dos links y nada más: había que abrir los dos perfiles para ver
    que uno está en tres servidores de la Liga y el otro en ninguno —que es
    casi siempre la respuesta—. Sale de lo que el ciclo ya guarda:
    `servidores_de`, `verificados`, `padron` y el pool de Temporada.
    """
    did = str(did or '').strip()
    if not did.isdigit():
        return ''
    # 🔴 CON EL CACHÉ DE APODOS: `servidores_de.json` guarda sólo a quien ya está en la Lista, así que un alta de /card
    # decía «no está en ningún servidor de la Liga» de alguien que acababa de usar /card en FRZ (15/10/2026)
    svs = _servidores_de(did, _datos('servidores_de') or {})
    # `tambien`: donde se sabe que está aunque el caché no lo diga todavía —el servidor donde acaba de usar /card—
    svs = list(dict.fromkeys(list(svs) + [x for x in tambien or () if x and x != '?']))
    out = ['en %s' % _y(svs) if svs else 'no está en ningún servidor de la Liga']
    ns = _nombres_de(did)
    if ns:
        out.append('en Discord: %s' % ', '.join('«%s»' % n for n in ns))
    if 'dra' not in _DATOS:
        _DATOS['dra'] = set((_datos('verificados') or {}).get('ids') or [])
    if did in _DATOS['dra']:
        out.append('Miembro de DRA')
    fila = next((r for r in _datos('padron') or []
                 if str(r.get('discord_id') or '') == did), None)
    if fila:
        out.append('en la Lista como %s' % (fila.get('raw') or fila.get('full')))
    t1 = next((r for r in _datos('temporada_pool') or []
               if str(r.get('discord_id') or '') == did), None)
    if t1 and t1.get('ev'):
        out.append('%d evento%s en la T1' % (t1['ev'], '' if t1['ev'] == 1 else 's'))
    return ' · '.join(out)


#: los nombres de Discord de cada cuenta, del paso 1b. Ver `_en_discord()`.
APODOS = os.path.join(BASE, '.cache', 'apodos_discord.json')


def _apodos():
    """`{nombre normalizado: {discord_id}}` de `APODOS`, o `{}` si no está."""
    if 'apodos' not in _DATOS:
        idx, donde, en = {}, {}, {}
        try:
            with io.open(APODOS, encoding='utf-8') as f:
                crudo = json.load(f) or {}
            for did, ns in (crudo.get('nombres') or {}).items():
                _DATOS.setdefault('nombres_de', {})[str(did)] = [x for x in ns or [] if str(x).strip()]
                for n in ns or []:
                    k = norm(_sin_bandera(n))
                    if len(k) >= 3:
                        idx.setdefault(k, set()).add(str(did))
            donde = {str(d): list(s or []) for d, s in (crudo.get('servidores') or {}).items()}
            # 🔑 cómo se llama cada cuenta EN CADA SERVIDOR (su apodo ahí, su nombre visible y su usuario): ver
            # `_cuenta_de_uno()`. Un caché viejo no lo trae, y entonces no se elige por servidor
            en = {str(d): {sv: {norm(_sin_bandera(n)) for n in ns or ()} for sv, ns in (x or {}).items()}
                  for d, x in (crudo.get('en') or {}).items()}
        except (OSError, ValueError):
            pass
        _DATOS['apodos'] = idx
        _DATOS['donde'] = donde
        _DATOS['en'] = en
    return _DATOS['apodos']


def _nombres_de(did):
    """Cómo se llama esa cuenta en Discord (su nombre y sus apodos de servidor), del caché de apodos: hasta dos."""
    _apodos()
    vistos, out = set(), []
    for n in (_DATOS.get('nombres_de') or {}).get(str(did)) or []:
        k = norm(_sin_bandera(n))
        if k and k not in vistos:
            vistos.add(k)
            out.append(str(n).strip())
    return out[:2]


def cuenta_dicha(usuario, did='', real=None):
    """🪪 UNA CUENTA, DICHA SIEMPRE IGUAL: «@usuario («su nombre en Discord») · en la Lista: X».

    Dlx, 15/10/2026: *«hay mucha confusión: a veces mencionas el discord name, el username, el aka… asegurate de que
    todo se entienda… la cosa es que toda la info esté ahí de todos los lados»*. La misma cuenta aparecía como
    «@enkil2403» en una pista, como «Enkil» en otra y como el nombre de la Lista en las opciones."""
    u = str(usuario or '').strip().lstrip('@')
    partes = ['@' + u] if u else []
    ns = [n for n in _nombres_de(did) if norm(_sin_bandera(n)) not in {norm(u), norm(_sin_bandera(real or ''))}]
    if ns:
        partes.append('(en Discord: %s)' % ', '.join('«%s»' % n for n in ns))
    if real:
        partes.append('· en la Lista: %s' % real)
    return ' '.join(partes) or ('la cuenta %s' % did)


def _servidores_de(did, svs):
    """En qué servidores de la Liga está esa cuenta hoy.

    🔴 `datos/servidores_de.json` SOLO NO ALCANZA. De Snake Rap y Urban
    Freestyle guarda sólo a quien ya está en la Lista —el repo es público y
    esas listas no son nuestras—, y un «¿quién es X?» es por definición de
    alguien que todavía no está. `por_discord()` daba a esas cuentas por idas
    de la Liga: medido el 28/09/2026, 10 de 50 nombres desconocidos, seis de
    ellos anotados con ese mismo nombre en las inscripciones del evento.
    El caché de apodos (sólo en el runner, nunca en git) trae a todos.

    🔴 Y SE JUNTAN LOS DOS, no uno o el otro (09/11/2026). Con `or`, una cuenta que también está en DRA o FFA
    —que el json guarda enteros— figuraba sólo ahí, y los otros once servidores, que guardan sólo a la gente de la
    Lista, no se veían: «Forza» estaba en FVS, en Cypherhood y en FRZ y para esto estaba sólo en FFA, así que
    `por_discord()` no la daba por jugadora de su evento de FVS.
    """
    _apodos()
    out = list(svs.get(did) or [])
    for sv in _DATOS.get('donde', {}).get(str(did)) or []:
        if sv not in out:
            out.append(sv)
    return out


#: los separadores de una inscripción de varios: «snow🇨🇴 + nc»
_SEP_INSC = re.compile(r'\s*(?:\+|&|,|/|\by\b|\be\b)\s*', re.I)
#: 🔴 Y LA BANDERA ENTRE DOS NOMBRES TAMBIÉN SEPARA. «27 🇺🇸 Piyi 🇲🇽» (FFA,
#: 28/09/2026) es una PAREJA —la llave de la VOL 16 2VS2 la escribió después
#: «[27 🇺🇸 + PIYI 🇲🇽]»— anotada desde la cuenta de Eliot, y sin esto era «un
#: solo nombre»: `por_discord()` dio de alta a «27 Piyi» en la Lista con la
#: cuenta de Eliot. La bandera del final no separa («Prrr🇦🇴», «TEAM VENECIA 🇲🇦
#: 🇻🇪»): sólo la que tiene un nombre a cada lado.
_ENTRE_BANDERAS = re.compile('(?:[\U0001F1E6-\U0001F1FF]{2}\\s*)+(?=[^\\s\U0001F1E6-\U0001F1FF])')


_UNA_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]{2}')
#: cuántas veces una cuenta se anotó con SÓLO esa bandera para que sea «la suya»
VECES_BANDERA_PROPIA = 2


def suyos_de_pareja(inscripciones):
    """`[(discord_id, servidor, nombre normalizado)]`: en una inscripción de varios, el que es la cuenta que la
    escribió, por su bandera. Pura.

    🔑 Dlx, 08/10/2026: *«Belleza es provenza, si ves el canal de inscripciones podrías saber quiénes se
    inscribieron»*. La cuenta de Provenza (`provenzaaznevorp`) anotó «fleivaman🇨🇦 + belleza🇮🇨» en FFA, y esa misma
    cuenta se anota sola escribiendo SÓLO «🇮🇨» —tres veces, y otras cuatro «🇺🇸»—. Una inscripción que es nada más
    una bandera la escribe la persona para sí misma: ésa es SU bandera. En la pareja, el único con esa bandera es esa cuenta.

    ⚠️ Pide las tres cosas: la bandera sola `VECES_BANDERA_PROPIA` veces o más desde esa cuenta, UN solo integrante
    con una de esas banderas, y la inscripción sin nota entre paréntesis («(me pidieron…)» es para otro). Si los dos
    llevan la bandera de la cuenta, no se elige. Y no pasa por la regla de «una cuenta, un nombre» de
    `indice_inscritos()`: esa cuenta se anota con un nombre distinto cada vez, y lo que la prueba acá es la bandera.
    """
    propias = collections.defaultdict(collections.Counter)
    for x in inscripciones or []:
        did, t = str(x.get('discord_id') or ''), str(x.get('texto') or '').strip()
        if did.isdigit() and _UNA_BANDERA.fullmatch(t):
            propias[did][t] += 1
    out = []
    for x in inscripciones or []:
        did, t = str(x.get('discord_id') or ''), str(x.get('texto') or '')
        mias = {b for b, k in (propias.get(did) or {}).items() if k >= VECES_BANDERA_PROPIA}
        if not mias or '(' in t:
            continue
        partes = [p for p in _SEP_INSC.split(t) if len(norm(_sin_bandera(p))) >= 2]
        if len(partes) < 2:
            continue
        suyos = [p for p in partes if set(_UNA_BANDERA.findall(p)) & mias]
        if len(suyos) != 1 or len([q for q in _ENTRE_BANDERAS.split(suyos[0]) if len(norm(_sin_bandera(q))) >= 2]) != 1:
            continue
        out.append((did, x.get('servidor') or '', norm(_sin_bandera(suyos[0]))))
    # 🔑 Y EL QUE TIENE EL NOMBRE DE LA CUENTA (Dlx, 12/10/2026: «cuando el evento ha abierto inscripciones mirá bien
    # quiénes se han inscrito… mejorar en ese aspecto»). «Metorito🇲🇽 + DXG🇲🇽» la escribió `metorito0807`: en la
    # pareja, Metorito es esa cuenta. Medido sobre las 2.151 inscripciones guardadas: 48 de las 181 de varios nombres
    # tienen UNO SOLO que es el usuario de quien la escribió (Molusco, Cronox, Makmah, Bloody, Eclipse, DXG, Snow…).
    # El compañero sigue sin cuenta: eso no lo dice la inscripción.
    ya = {(o[0], o[1]) for o in out}
    for x in inscripciones or []:
        did, t = str(x.get('discord_id') or ''), str(x.get('texto') or '')
        if not did.isdigit() or '(' in t or (did, x.get('servidor') or '') in ya:
            continue
        ns = _nombres_insc(t)
        if len(ns) < 2:
            continue
        de_cuenta = [n for n in ns if es_su_usuario(n, x.get('quien'))]
        if len(de_cuenta) == 1:
            out.append((did, x.get('servidor') or '', de_cuenta[0]))
    return out


def es_su_usuario(nombre, usuario):
    """¿`nombre` (normalizado) es el usuario de Discord `usuario`, sin los números del final? Igual, uno el principio
    del otro desde 4 letras, o parecido a 0,85: «metorito» y `metorito0807`, «molusco» y `moluscoanvriento_79058`."""
    a, b = norm(_sin_bandera(nombre)), re.sub(r'\d+$', '', norm(usuario or ''))
    if not a or not b:
        return False
    if len(a) < 4 or len(b) < 4:
        return a == b
    return a == b or a.startswith(b) or b.startswith(a) or difflib.SequenceMatcher(None, a, b).ratio() >= 0.85


def _nombres_insc(texto):
    """Los nombres de una inscripción, normalizados y sin la nota entre paréntesis."""
    t = re.sub(r'\(.*?\)|\(.*$', ' ', str(texto or ''))
    partes = [q for p in _SEP_INSC.split(t) for q in _ENTRE_BANDERAS.split(p)]
    return [x for x in (norm(_sin_bandera(p)) for p in partes) if len(x) >= 2]


def _inscritos():
    """`{servidor: {nombre normalizado: {discord_id}}}`: quién se anotó SOLO, y con qué nombre.

    🔑 Dlx, 28/09/2026, con la DESGRACIAS EN TOKYO VOL 16 2VS2 en juego: *«en
    el canal de inscripciones puedes observar los inscritos y combinar con sus
    IDs porque hay personas nuevas o con nombres trolls»*. Una inscripción la
    escribe la propia persona, así que el autor es su cuenta, firmada por
    Discord (ver `bot/inscripciones.py`): «Prrr🇦🇴» desde la cuenta *ndfue* es
    PRRR, aunque el nombre sea de broma.

    ⚠️ SÓLO LAS DE UN NOMBRE. «PARIA SIN REMEDIO + PRRR» la escribió uno de
    los dos —o un tercero: «(me pidieron…)»—, y no dice quién es quién.
    ⚠️ Y NO LAS DE QUIEN ANOTA A OTROS: una cuenta que se anotó sola con dos
    nombres distintos («Player» y «Steven», desde la del organizador) está
    anotando gente, no a sí misma. Dos grafías del mismo («prr» y «prrr»,
    «guty» y «guty campeón…») sí valen. Medido el 28/09/2026 sobre 249
    inscripciones: 140 de un nombre, de 126 cuentas; 14 con más de un nombre,
    y de ésas 6 eran el mismo escrito distinto.
    🔤 Y EL MISMO CON UN ERROR DE TIPEO TAMBIÉN (la auditoría de los lectores,
    punto 30, 19/11/2026): «PHOBOS» y «Phobia» son una grafía, aunque ninguno
    esté dentro del otro. Ver `grafias_de_cuenta()`.
    """
    if 'inscritos' not in _DATOS:
        _DATOS['inscritos_b'] = {}
        try:
            with io.open(os.path.join(BASE, 'datos', 'anuncios.json'), encoding='utf-8') as f:
                d_, u_, h_ = _resguardo()
                _DATOS['inscritos'] = indice_inscritos((json.load(f) or {}).get('inscripciones') or [], duenos=d_,
                                                       banderas=_DATOS['inscritos_b'], usados=u_, hermanas=h_)
        except (OSError, ValueError):
            _DATOS['inscritos'] = {}
    return _DATOS['inscritos']


#: 🔤 DOS GRAFÍAS DEL MISMO NOMBRE, CON UN ERROR DE TIPEO (la auditoría de los lectores, punto 30, 19/11/2026). La regla
#: de siempre pedía que el nombre más corto estuviera DENTRO de los demás («prr» y «prrr»), y un tipeo no lo está: la
#: cuenta @fobosrap17 se anotó «PHOBOS 🇲🇽» dos veces en FFA (11 y 13/11) y «Phobia 🇲🇽» una (10/11), así que quedaba
#: como alguien que anota a otros y la #55 («¿quién es PHOBOS?», #610, cuartos, 2.500) no se contestaba sola. Ahora
#: también es una grafía lo que se parece 0,8 o más, o lo que tiene hasta 2 letras de diferencia (`_letras()`, como
#: `tipeos()`) con 5 letras o más. «campoy» y «canoiy» (la cuenta de Campoy, URBF 15/11 y CEU 16/11) siguen sin ser una:
#: 0,67 y 3 letras. ⚠️ Copiado en `llaves_a_entrada._inscripciones_solas()` y en `indiceVivo()` de bot/avisos.js
GRAFIA_PARECIDO = 0.8
GRAFIA_LETRAS = 2
#: ⚠️ 6 Y NO 5 (revisión del punto 30, 20/11/2026): con 5, en la temporada 103 pares de nombres de cuentas DISTINTAS
#: pasaban por las letras sin que uno contenga al otro, y 85 eran de 5 letras —gocho/lucho, choka/geoka, gizmo/ritmo,
#: furro/zurdo, menor/tenor—. Con 6 quedan 18, y las 6 cuentas medidas siguen entrando: phobos/phobia y k1ngt0/kingto
#: tienen 6, y las demás entran por el parecido. ⚠️ La copia de bot/avisos.js va igual
GRAFIA_LARGO = 6


def misma_grafia(a, b):
    """¿`a` y `b` (normalizados) son el mismo nombre escrito distinto? Pura. Uno dentro del otro, parecido de
    `GRAFIA_PARECIDO` o más («tenor» y «tnor»: 0,89; «mato» y «matito»: 0,80), o hasta `GRAFIA_LETRAS` letras de
    diferencia con `GRAFIA_LARGO` letras o más («phobos» y «phobia», «k1ngt0» y «kingto»: 2; «gocho» y «lucho», con
    5, ya no)."""
    if not a or not b:
        return False
    if a in b or b in a or difflib.SequenceMatcher(None, a, b).ratio() >= GRAFIA_PARECIDO:
        return True
    return min(len(a), len(b)) >= GRAFIA_LARGO and _letras(a, b) <= GRAFIA_LETRAS


def grafias_de_cuenta(xs):
    """¿Los nombres con que una cuenta se anotó SOLA son uno solo escrito distinto? Pura. `xs` es
    `[(nombre normalizado, banderas)]`, una por inscripción. Devuelve:

        'siempre'    todos llevan adentro al más corto: la regla de siempre («prr» y «prrr», 28/09/2026)
        'parecido'   no, pero cada par es `misma_grafia()` y no hay dos banderas distintas («PHOBOS 🇲🇽» y «Phobia 🇲🇽»)
        ''           son nombres distintos: está anotando a otros («Player» y «Steven»)

    ⚠️ LA BANDERA PESA SÓLO EN LA NUEVA, a propósito: la regla de siempre no la miraba y no se le cambia nada. En la
    nueva sí, porque un parecido no prueba nada solo: en la temporada hay dos «Mato», 🇵🇪 y 🇧🇴, y la cuenta de MAT MC
    (🇧🇴) se anota «Mato 🇧🇴» y «Matito 🇧🇴». Una inscripción sin bandera no choca con ninguna.
    """
    ns = [n for n, _b in xs or () if n]
    if not ns:
        return ''
    corto = min(ns, key=len)
    if all(corto in n for n in ns):
        return 'siempre'
    if len({frozenset(b) for _n, b in xs if b}) > 1:
        return ''
    ds = sorted(set(ns))
    return 'parecido' if all(misma_grafia(a, b) for i, a in enumerate(ds) for b in ds[i + 1:]) else ''


def de_otra_cuenta(nombres, did, duenos, usados=None, hermanas=()):
    """El primero de `nombres` que ya es de OTRA cuenta que `did`, o None. Pura. Dos pruebas, las de la auditoría:

        `duenos`   la Lista o la hoja AKAs lo dan por de una fila con otra cuenta (`duenos_de()`)
        `usados`   otra cuenta se anotó sola con ese nombre en la temporada, o la llave o el podio la mencionan con él
                   (`{nombre: {cuentas}}`, ver `usados_de()`)

    `hermanas`: las cuentas de la misma persona que `did` (`hermanas_de()`): la otra cuenta de Shadow no es «otra».

    🔴 EL RESGUARDO DE LA GRAFÍA NUEVA (la auditoría de los lectores, punto 30). Medido el 20/11/2026 sobre las 474
    cuentas que se anotan solas, frena las dos de las ocho que entraban:
      · la de DARK ANGEL (@jake_osuna) se anotó «Infected🇨🇴» seis veces (ACAD, LKR, DDF, FFA, entre el 03 y el 10/11)
        y «Incfected🇨🇴» una (DDS, 03/11). Con la regla de siempre quedaba afuera sólo por esa letra de más; con la
        nueva entraba «infected → la cuenta de DARK ANGEL» en cuatro servidores, y «Infected» es alias de Infecte, otra
        fila con otra cuenta (@mxrio_xtz, que también se anota «Infected» y que R21 ya resolvió en el #535). Si son la
        misma persona lo pregunta `se_anota_como_otra()`; acá no se decide.
      · la de MAT MC se anota «Mato 🇧🇴» y «Matito 🇧🇴», y en la temporada OTRA cuenta (fuera de la Lista) se anotó
        «Mato» y «Matito» en FDS. Además en el #521 (FDS, 14/10) «Mato 🇧🇴» y MAT MC juegan los dos los octavos.
        «¿Mato es MAT MC?» ya es una pregunta para Dlx (`dos_nombres()`).
    """
    yo = {str(did)} | {str(x) for x in hermanas or ()}
    for n in sorted(nombres or ()):
        ids = set((duenos or {}).get(n) or ())
        if (ids and not ids & yo) or set((usados or {}).get(n) or ()) - yo:
            return n
    return None


def choca_bandera(nombre, banderas):
    """¿El nombre de la llave lleva banderas y ninguna es de las que usó la cuenta al anotarse? Pura.

    ⚠️ SÓLO PARA LO QUE ENTRÓ POR LA GRAFÍA NUEVA (`banderas` de `indice_inscritos()`): la regla de siempre no miraba la
    bandera y no se le cambia nada. Con un parecido hace falta, porque la bandera separa a dos con el mismo nombre: en
    la temporada hay un «Mato 🇧🇴» (#521 y #578) y un «MATO 🇵🇪» (#520, FDS, 04/10). Sin bandera de un lado o del otro,
    no choca."""
    q = set(_BANDERA.findall(str(nombre or '')))
    return bool(q and banderas and q.isdisjoint(banderas))


def duenos_de(padron, alias=None, cuentas=None, norm_=None):
    """`{nombre normalizado: {cuentas}}`: de qué cuentas es cada nombre que la Lista o la hoja AKAs ya dan por de
    alguien. Pura. Son la cuenta de su fila y las otras que Dlx le dio (`akas_a_mano.json` → `cuentas`: la otra de
    Shadow es Shadow); una fila sin cuenta no aparece. Los alias siguen la cadena, como
    `llaves_a_entrada._personas_base()`. `norm_`: la de quien compara (`escuchar.norm` en llaves_a_entrada)."""
    n_ = norm_ or (lambda s: norm(_sin_bandera(s)))
    filas = _filas_y_cuentas(padron, cuentas, n_)
    out = {n: set(ids) for n, ids in filas.items() if ids}
    mapa = {n_(a): n_(b) for a, b in (alias or {}).items() if n_(a) and n_(b)}
    for a in mapa:
        vis, k = set(), a
        while k in mapa and k not in vis:
            vis.add(k)
            k = mapa[k]
        if filas.get(k):
            out.setdefault(a, set()).update(filas[k])
    return out


def _filas_y_cuentas(padron, cuentas, n_):
    """`{nombre de la fila: {sus cuentas}}`: la de la Lista y las de `akas_a_mano.json` → `cuentas`."""
    otras = collections.defaultdict(set)
    for quien, ids in (cuentas or {}).items():
        otras[n_(quien)].update(str(x) for x in ids or () if str(x).strip().isdigit())
    filas = collections.defaultdict(set)
    for r in padron or ():
        did = str(r.get('discord_id') or '').strip()
        ids = ({did} if did.isdigit() else set()) | otras.get(n_(r.get('raw') or r.get('full') or ''), set())
        for n in {n_(r.get('raw')), n_(r.get('full'))} - {''}:
            filas[n] |= ids
    return filas


def hermanas_de(padron, cuentas=None):
    """`{cuenta: {todas las cuentas de esa persona}}`, de la Lista y de `akas_a_mano.json` → `cuentas`. Pura."""
    out = {}
    for ids in _filas_y_cuentas(padron, cuentas, lambda s: norm(_sin_bandera(s))).values():
        for d in ids:
            out.setdefault(d, set()).update(ids)
    return out


def usados_de(hist=(), identidad=None, podio=None, norm_=None):
    """`{nombre normalizado: {cuentas}}`: qué cuentas usaron cada nombre en la temporada. Pura. Las inscripciones de un
    nombre de `datos/inscritos_hist.json` (`[msg, sv, cuenta, nombre, banderas]`), y las menciones de las llaves
    (`identidad_llaves.json` → `menciones`) y de los podios (`podio_menciones.json`), que escribió el organizador."""
    n_ = norm_ or norm
    out = collections.defaultdict(set)
    for f in hist or ():
        if len(f) >= 4 and str(f[2]).isdigit() and n_(f[3]):
            out[n_(f[3])].add(str(f[2]))
    for x in (identidad or {}).values():
        for n, did in ((x or {}).get('menciones') or {}).items():
            if str(did).isdigit() and n_(n):
                out[n_(n)].add(str(did))
    for x in (podio or {}).values():
        for n, did in (x or {}).items():
            if str(did).isdigit() and n_(n):
                out[n_(n)].add(str(did))
    return out


def _resguardo():
    """`(duenos, usados, hermanas)` de esta corrida, para `de_otra_cuenta()`. Se arma una vez."""
    if 'resguardo' not in _DATOS:
        import construir_akas as AK
        if not _AKAS:
            _AKAS.append(AK.cargar() or {})
        padron, cuentas = _datos('padron') or [], (_datos('akas_a_mano') or {}).get('cuentas') or {}
        _DATOS['resguardo'] = (duenos_de(padron, (_AKAS[0] or {}).get('alias') or {}, cuentas),
                               usados_de((_datos('inscritos_hist') or {}).get('filas') or [], _identidad(), _podio()),
                               hermanas_de(padron, cuentas))
    return _DATOS['resguardo']


def _banderas_insc(texto):
    """Las banderas de una inscripción, sin las de la nota entre paréntesis (como `_nombres_insc()`)."""
    return frozenset(_BANDERA.findall(re.sub(r'\(.*?\)|\(.*$', ' ', str(texto or ''))))


def indice_inscritos(inscripciones, duenos=None, banderas=None, usados=None, hermanas=None):
    """El índice de `_inscritos()`, de la lista cruda de `datos/anuncios.json`. Pura.

    Lo demás es para la grafía nueva (`grafias_de_cuenta()` → 'parecido'): `duenos`, `usados` y `hermanas` son el
    resguardo de `de_otra_cuenta()` —a `usados` se le suman las inscripciones de `inscripciones`, así que sin nada igual
    frena lo que la ventana ya muestra de otra cuenta—, y `banderas`, si es un dict, se llena con
    `{(servidor, nombre, cuenta): banderas}` de lo que entró así (ver `choca_bandera()`)."""
    solos = collections.defaultdict(list)
    for x in inscripciones or []:
        ns, did = _nombres_insc(x.get('texto')), str(x.get('discord_id') or '')
        if len(ns) == 1 and did.isdigit():
            solos[did].append((x.get('servidor') or '', ns[0], _banderas_insc(x.get('texto'))))
    usado = collections.defaultdict(set)
    for n, ds in (usados or {}).items():
        usado[n].update(ds)
    for did, xs in solos.items():
        for _s, n, _b in xs:
            usado[n].add(did)
    idx = {}
    for did, xs in solos.items():
        g = grafias_de_cuenta([(n, b) for _s, n, b in xs])
        if not g or (g == 'parecido' and de_otra_cuenta({n for _s, n, _b in xs}, did, duenos, usado,
                                                         (hermanas or {}).get(did))):
            continue
        fl = next(iter({b for _s, _n, b in xs if b}), frozenset())
        for sv, n, _b in xs:
            idx.setdefault(sv, {}).setdefault(n, set()).add(did)
            if g == 'parecido' and banderas is not None:
                banderas[(sv, n, did)] = fl
    # 🔑 y el de la pareja que lleva la bandera de la cuenta: «belleza🇮🇨» es Provenza (`suyos_de_pareja()`)
    for did, sv, n in suyos_de_pareja(inscripciones):
        idx.setdefault(sv, {}).setdefault(n, set()).add(did)
    return idx


def _cuenta_de(p, eventos):
    """`([discord_id…], fuente)` de un «¿quién es X?», mirando TODOS sus eventos (`_nums()`).

    ⚠️ SI DOS EVENTOS DAN DOS CUENTAS DISTINTAS, SALEN LAS DOS: no se elige.
    """
    nums = _nums(p)
    if len(nums) <= 1:
        return _cuenta_de_uno(p, eventos)
    hallados = []
    for n in nums:
        ids, fuente = _cuenta_de_uno(dict(p, origen='evento #%s' % n), eventos, sin_apodo=True)
        if ids:
            hallados.append((ids, fuente))
    if hallados:
        todos = sorted({i for ids, _f in hallados for i in ids})
        return todos, hallados[0][1]
    return _cuenta_de_uno(p, eventos)


def _cuenta_de_uno(p, eventos, sin_apodo=False):
    """`([discord_id…], fuente)` de un «¿quién es X?» en el evento de `p`: primero la inscripción, después el podio,
    lo que dice la llave, la llamada y al final el apodo (`sin_apodo`: hasta la llamada, que es lo del evento).

    ⚠️ LA INSCRIPCIÓN MANDA: la escribió esa persona en el servidor del
    evento. Si ahí hay más de una cuenta con ese nombre, no se adivina con el
    apodo: se pregunta.
    """
    k = norm(_sin_bandera(p['detalle']))
    ev = eventos.get(_num_evento(p)) or ()
    ins = sorted(((_inscritos().get(ev[1]) or {}).get(k) or set()) if len(ev) > 1 else set())
    # 🔤 lo que entró por un tipeo de su propio nombre, sólo con su bandera (`choca_bandera()`, punto 30)
    fl = _DATOS.get('inscritos_b') or {}
    ins = [d for d in ins if not choca_bandera(p['detalle'], fl.get((ev[1], k, d)))] if fl and ins else ins
    if ins:
        return ins, 'inscripción'
    # 🔑 EL PODIO CON MENCIÓN (Dlx, 28/09/2026: «A · sí, como las
    # inscripciones»): «1ER PUESTO: @alguien» y el campeón de la final es este
    # nombre. Lo arma `llaves_a_entrada.podio_de_grupo()`.
    if len(ev) > 2:
        did = (_podio().get('%s|%s|%s' % (norm(ev[0]), ev[1], ev[2])) or {}).get(k)
        if did:
            return [str(did)], 'podio'
        # 🔑 Y LO DEMÁS QUE LA LLAVE DICE (01/10/2026): `NOMBRE <@id>` en el MVP o en un podio de dos, y la mención que
        # pasó de ronda con este nombre —SHULIOT, en MARRUECOS—. Lo escribió el organizador, como el podio. Ver
        # `llaves_a_entrada.identidad_de_grupo()`.
        did = (_identidad(ev).get('menciones') or {}).get(k)
        if did:
            return [str(did)], 'llave'
    # 🎙️ LA LLAMADA (Dlx, 29/09/2026, «1. A»): UNA sola persona que estaba en
    # la llamada de ese servidor mientras se jugaba esa llave, con EXACTAMENTE
    # ese nombre, y que ya está en la Lista. Va antes que el nombre suelto:
    # cuando «Sol» es de cinco cuentas, la que estaba ahí es la que jugó.
    # (Hasta el 01/10/2026 sólo hacía alias de alguien de la Lista: ver abajo.)
    #
    # 🔑 Y DESDE EL 01/10/2026, ESTÉ O NO EN LA LISTA. Dlx, con los nombres troll de la DESGRACIAS EN TOKYO VOL 20:
    # *«que el BOT haga la mayoría de las cosas por su propia cuenta… hasta el máximo. Si el bot no puede después de
    # haber intentado todo, ahí sí en Decidir»*. «TITO CALDERON» era UNA cuenta de la llamada con ese nombre exacto,
    # en DRA y FFA, y fuera de la Lista: es quien jugó, y entra (`por_discord()` pide que esté en el servidor).
    if len(k) >= 3:
        _ev, exactos, parecidos = _de_la_llamada(p['detalle'], _num_evento(p), eventos)
        if len(exactos) == 1:
            return [exactos[0][0]], 'llamada'
        # 🔑 Y EL PARECIDO DE UNA SOLA PERSONA DE LA LISTA QUE ESTABA EN LA LLAMADA: «ELSOLAR» era Elsoolar —en la
        # llamada mientras se jugaba—, y no Solar, que no estaba. Se compara su nombre de Discord y su nombre en
        # la Lista; con dos candidatos no se elige.
        if not exactos and len(k) > CORTO:
            cand = _parecidos_de_lista(k, _num_evento(p), eventos, parecidos)
            if len(cand) == 1:
                return cand, 'llamada_parecido'
    # 🪪🎙️ EL MICRÓFONO QUE SOBRA (22/11/2026, Dlx: «Sí, constrúyelo»): UNA sola cuenta con el micrófono abierto en el
    # lado de este nombre, en `MIC_BATALLAS` batallas distintas o más, y que no se vio en el lado de nadie más (un host
    # que habla aparecería en varios). Antes que el apodo: es quien peleó. Ver `_en_mic()`
    if len(ev) > 1:
        por, solo = _de_mic(p['detalle'], ev[1])
        if len(por) == 1:
            did = next(iter(por))
            if did in solo and len(por[did]) >= MIC_BATALLAS:
                return [did], 'microfono'
    if sin_apodo:
        return [], 'Discord'
    if len(k) < 3:
        return [], 'Discord'
    todos = sorted(_apodos().get(k) or set())
    # 🔑 LA ÚNICA CUENTA CON ESE NOMBRE EN EL SERVIDOR DEL EVENTO (Dlx, 09/11/2026, a «19 nombres de las llaves de los
    # servidores nuevos son exactamente el nombre de una cuenta de ese mismo servidor… ¿los uno solos?»: *«Sí»*, y que
    # quede como regla). Hasta acá se pedía UNA cuenta en toda la Liga, y con 13 servidores un nombre como «Gutty» u
    # «OMEGAX» es de más de una aunque en Cypherhood haya una sola: medido ese día, 18 de 154 nombres sin cuenta
    # quedaban preguntados por eso. Quien jugó un evento está en ese servidor (la misma idea que `por_discord()`).
    # ⚠️ CON EL NOMBRE QUE USA EN ESE SERVIDOR, no con cualquiera de los suyos: en FVS «Force» es el apodo de Forza, y
    # también el de «Force De fvs» en OTRO servidor; preguntar «¿quién de los de FVS se llama Force en algún lado?» daba
    # dos, o peor, el equivocado. Sale de `en` del caché (`herramientas/servidores_de.py`); sin eso no se elige.
    # ⚠️ Sigue pidiendo 3 letras o más: «QZ» o «JL» en un servidor de 11.000 no prueban nada solos.
    if len(todos) > 1:
        ev = eventos.get(_num_evento(p)) or ()
        if len(ev) > 1:
            en = _DATOS.get('en') or {}
            aca = [d for d in todos if k in ((en.get(d) or {}).get(ev[1]) or ())]
            if len(aca) == 1:
                return aca, 'Discord_servidor'
    return todos, 'Discord'


def _crecio_de(p, eventos, padron, akas):
    """El nombre en la Lista de quien la llave escribe así de una ronda a otra, o None.

    🔑 «PARIA SIN REMEDIO 🇦🇷» pasó de octavos a cuartos en el lugar de «PARIA 🇦🇷», con el mismo compañero y la
    misma bandera (VOL 18 2VS2): el lector lo ve (`escuchar._crecio()`) y lo deja en `identidad_llaves.json`. Si la
    otra forma ya es alguien de la Lista, éste es su alias. Exacto: la forma de la llave, no un parecido.
    """
    k = norm(_sin_bandera(p['detalle']))
    for n in _nums(p):
        for antes, despues in _identidad(eventos.get(n)).get('crece') or ():
            otra = despues if norm(_sin_bandera(antes)) == k else antes if norm(_sin_bandera(despues)) == k else None
            x = _persona(otra, padron, akas) if otra else None
            if x and norm(_sin_bandera(x.get('raw') or x.get('full'))) != k:
                return x.get('raw') or x.get('full')
    return None


#: 🔁 ¿`_parecio_de()` une sola? 🔴 APAGADA HASTA QUE DLX DIGA (la auditoría de los lectores, punto 8, 19/11/2026). Es
#: una regla nueva: la de 1.68 que aprobó une un parecido sólo si esa persona estaba en la llamada, y ésta no lo pide.
#: Mientras esté apagada la prueba va a las pistas de la pregunta (`_pistas()`) y Dlx contesta con un toque: la ve sin
#: mirar la fecha (`_parecido_a_la_vista()`, que `para_dlx()` pregunta; sin eso las tres de hoy quedaban escondidas).
PARECIDO_SOLO = False


def _parecio_de(p, eventos, padron, akas):
    """`(nombre en la Lista, cómo lo escribe la llave antes, número de evento)` de quien la llave hizo pasar de ronda con
    este nombre parecido, o None.

    🔑 SIX SEVEN STYLE (DDS, 27/10, #582): «Btrx» en semis y «botrax» en la final. El lector ya usa el parecido para
    decidir que pasó BTRX (`escuchar.resolver()`), pero la final la gana «botrax» —7.500 y la 🥇 para alguien que no
    existe— y BTRX queda sin fila. Lo mismo «bastty» por BastyRetro (#616, 8.750 de subcampeón) y «NOON» por Noone
    (#400, 1.250). El lector lo deja en `identidad_llaves.json` (`parecido`); si se une como alias, `canon()` junta las
    filas en la vitrina sin releer ni recalcular nada.

    ⚠️ ES UN PARECIDO Y NO UNA PRUEBA, como sí lo es `_crecio_de()` (exacto). Por eso las cinco trabas:
      · el de antes es alguien de la Lista o un alias suyo (`_persona()`);
      · el de después —esta pregunta— no es nadie;
      · el cruce es 1 a 1: en los eventos de la pregunta este nombre viene de UN solo nombre de antes, ese nombre de antes
        no pasó como ningún otro, y nunca están los dos en la misma ronda de la llave (si pelean la misma ronda, son
        dos);
      · no hay banderas distintas: ni entre las dos grafías, ni contra el país de la persona;
      · el par no está declarado distinto en AKAs (`no_confundir`) ni Dlx deshizo esa unión (`pares_deshechos()`).

    ⚔️ «LA MISMA RONDA» SE MIRA TAMBIÉN CON SU NOMBRE EN LA LISTA, Y EN LOS DEMÁS EVENTOS (revisión del punto 8,
    20/11/2026). La llave guardada (`datos/llaves_t1.json`) escribe los nombres ya canonizados: en «no se k poner style»
    (#616) el par es «BASTY» → «bastty» y la llave guarda «BastyRetro», así que buscar sólo «basty» no encontraba nunca
    nada. Y el alias que esto escribiría vale para todos los eventos: si en OTRO evento la persona y este nombre jugaron
    juntos o en contra (`_jugaron_juntos()`: el lado, la batalla, la misma llave o una liga), son dos y no se une. Los
    eventos del propio parecido no cuentan ahí: en ellos la llave escribe a la misma persona de las dos maneras.
    Medido ese día sobre las tres que motivaron la regla (BTRX, BastyRetro, Noone): ninguna jugó con su fantasma.
    """
    k = norm(_sin_bandera(p['detalle']))
    if not k:
        return None
    n_ = lambda s: norm(_sin_bandera(s))
    # ⚠️ primero lo que dice la llave, que es un diccionario: casi ninguna pregunta tiene un `parecido`, y la Lista
    # (1.186 filas) se recorre sólo para las que sí. Lo llama `_pistas()` para cada «¿quién es?» de cada corrida
    hallado, evs = None, []
    for n in _nums(p):
        pares = [(a, d) for a, d in (_identidad(eventos.get(n)).get('parecido') or ()) if n_(a) and n_(d)]
        de_k = [(a, d) for a, d in pares if n_(d) == k]
        if not de_k:
            continue
        if len({n_(a) for a, _d in de_k}) != 1:
            return None
        a, d = de_k[0]
        if {n_(d2) for a2, d2 in pares if n_(a2) == n_(a)} != {k}:
            return None
        if hallado and n_(hallado[1]) != n_(a):
            return None
        b_a, b_d = set(_BANDERA.findall(a)), set(_BANDERA.findall(d))
        if b_a and b_d and b_a != b_d:
            return None
        hallado = (a, d, n)
        evs.append(str(n))
    if not hallado or _persona(p['detalle'], padron, akas):
        return None
    a, d, n = hallado
    x = _persona(a, padron, akas)
    if not x:
        return None
    real = x.get('raw') or x.get('full')
    if not real or n_(real) == k:
        return None
    # ⚔️ nunca los dos en la misma ronda de la llave: ni como la escribe antes, ni con su nombre en la Lista
    caras = {n_(a), n_(real)}
    for ne in evs:
        for r in (_llaves_t1().get(ne) or {}).get('rondas') or ():
            lados = {n_(y) for b in r.get('b') or () for y in (b[0] if b and isinstance(b[0], list) else ())}
            if k in lados and lados & caras:
                return None
    iso = _iso_de_real(real)
    if iso and any(_iso(b) != iso for b in _BANDERA.findall(p['detalle']) + _BANDERA.findall(d)):
        return None
    import construir_akas as AK
    if AK.son_distintos(p['detalle'], real, akas) or AK.son_distintos(p['detalle'], a, akas) \
            or (k, n_(real)) in pares_deshechos():
        return None
    # ⚔️ …ni en otro evento: un lado, una batalla, la misma llave o una liga de los dos son dos personas
    try:
        jj = _jugaron_juntos(real, k)
    except Exception:                                    # noqa: BLE001
        jj = []
    if any(not (donde.startswith('#') and donde[1:] in evs) for donde, _como in jj):
        return None
    return real, _sin_bandera(a), n


def _parecido_otra_cuenta(p, real, eventos, padron):
    """🪪 ¿La cuenta de este nombre dice que es OTRA persona que `real`? La traba de la cuenta de `_parecio_de()`, que
    `por_discord()` mira antes de unir (revisión del punto 8, 20/11/2026).

    El parecido se mira ANTES que la cuenta (`_cuenta_de()`), así que si «botrax» se anotó desde una cuenta que no es la
    de BTRX se uniría igual: contra «evidencia antes de corregir» (17/11) y contra «una inscripción no siempre es del
    autor». Si la única cuenta que `_cuenta_de()` le da no es de las de `real` —la de su fila o las otras que Dlx le dio
    (`akas_a_mano.json`, `cuentas`)—, o se anotó así desde otra cuenta (`_insc`), no se une: queda la pista."""
    n_ = lambda s: norm(_sin_bandera(s))
    suyas = _filas_y_cuentas(padron, (_datos('akas_a_mano') or {}).get('cuentas') or {}, n_).get(n_(real)) or set()
    ids, _f = _cuenta_de(p, eventos)
    if len(ids or ()) == 1 and str(ids[0]) not in suyas:
        return True
    return any(str(c.get('id') or '') not in suyas for c in p.get('_insc') or [])


def _se_anoto_como(did, padron):
    """El nombre en la Lista con el que esa cuenta se anotó SOLA, si es uno y esa fila no tiene otra cuenta; o None.

    🔑 «PARIA SIN REMEDIO» es el apodo de UNA cuenta de FFA que no está en la Lista, y `por_discord()` no la daba de
    alta porque Paria se llama parecido —podía ser él sin su cuenta cargada—. Era él: esa misma cuenta se anotó dos
    veces como «Paria🇦🇷» en las inscripciones. La cuenta firmó las dos cosas.

    ⚠️ SÓLO FILAS SIN CUENTA, a propósito: si la fila ya tiene otra, esto no la decide. Cuando quien se anota así es la
    cuenta de OTRA fila (Abraham anotándose «mcarepa»), lo pregunta `se_anota_como_otra()`.
    """
    nombres = {n for sv, por_n in _inscritos().items() for n, ids in por_n.items() if str(did) in ids}
    if not nombres:
        return None
    filas = [r for r in padron if norm(_sin_bandera(r.get('raw') or r.get('full') or '')) in nombres
             and str(r.get('discord_id') or '') in ('', str(did))]
    reales = {r.get('raw') or r.get('full') for r in filas}
    return next(iter(reales)) if len(reales) == 1 else None


def _parecidos_de_lista(k, num, eventos, parecidos):
    """Las cuentas de la Lista que estaban en la llamada del evento con un nombre parecido a `k` (normalizado):
    por su nombre de Discord (`parecidos`, de `_de_la_llamada()`) o por su nombre en la Lista. Si en la llamada hay
    además alguien parecido FUERA de la Lista, no se puede elegir: vacío."""
    por_id = _lista_por_id()
    if any(d not in por_id for d, _e in parecidos):
        return []
    cand = {d for d, _e in parecidos}
    ev, desde, hasta = _ventana(num, eventos)
    if desde is not None:
        for d, e in _llamada(ev[1]).items():
            n = norm(_sin_bandera(por_id.get(d) or ''))
            if d in cand or len(n) <= CORTO or not any(desde <= t <= hasta for t in e.get('t') or ()):
                continue
            if k in n or n in k or difflib.SequenceMatcher(None, k, n).ratio() >= 0.8:
                cand.add(d)
    return sorted(cand)


def _podio():
    """`{'evento|sv|fecha': {nombre: id}}` de `datos/podio_menciones.json`."""
    if 'podio' not in _DATOS:
        try:
            with io.open(os.path.join(BASE, 'datos', 'podio_menciones.json'), encoding='utf-8') as f:
                _DATOS['podio'] = (json.load(f) or {}).get('eventos') or {}
        except (OSError, ValueError):
            _DATOS['podio'] = {}
    return _DATOS['podio']


def _en_discord(nombre, sv=''):
    """`(pista, [nombres de la Lista])` de un nombre desconocido: si es el
    apodo, el nombre visible o el usuario de alguna cuenta de los servidores
    de la Liga, y si esa cuenta ya está en la Lista con OTRO nombre.

    🔑 «¿QUIÉN ES KULRW?» SE CONTESTABA ABRIENDO DISCORD. Medido el
    28/09/2026: 24 de 53 nombres desconocidos son el nombre de alguien en
    los servidores de la Liga, y 4 son cuentas que ya están en la Lista
    como otra persona —KULRW es Jult, nacioenmilan es Deuxs, ADACCHI es
    Nobu—. ⚠️ ES UNA PISTA, NO UNA RESPUESTA: la identidad no se interpreta,
    se pregunta; esto sólo pone la respuesta probable al alcance de un click.
    """
    k = norm(_sin_bandera(nombre))
    ids = sorted((_apodos().get(k) or set()) if len(k) >= 3 else set())
    if not ids:
        return '', []
    por_id = _lista_por_id()
    en_lista = [por_id[d] for d in ids if d in por_id]
    fuera = len(ids) - len(en_lista)
    if len(ids) == 1:
        pista = ('En Discord es la cuenta de «%s» en la Lista' % en_lista[0] if en_lista
                 else 'En Discord hay una cuenta con ese nombre, que no está en la Lista')
        # 🏟️ Y SI ESA CUENTA NI ESTÁ EN EL SERVIDOR DEL EVENTO (17/11/2026): «LOKILLO» (#654, LKR) es el nombre de
        # Discord de YACO 🇧🇴, que no está en LKR —para jugar ahí hay que estar en su llamada—. Sólo se dice cuando se
        # sabe en qué servidores está (el caché de apodos es del runner): sin el dato, no se afirma nada
        donde = _servidores_de(ids[0], _datos('servidores_de') or {}) if sv else []
        if sv and donde and sv not in donde:
            pista += ', y esa cuenta no está en el servidor de %s' % sv
    else:
        pista = 'En Discord hay %d cuentas con ese nombre%s' % (len(ids), (
            ': %s en la Lista%s' % (_y(['«%s»' % x for x in en_lista]),
                                     ' y %d que no' % fuera if fuera else '')
            if en_lista else ', ninguna en la Lista'))
    return pista, en_lista


def _cuentas_posibles(nombre):
    """`[{id, nombre, usuario, sv}]` de `datos/cuentas_posibles.json` para ese nombre (sin bandera)."""
    if 'posibles' not in _DATOS:
        try:
            with io.open(os.path.join(BASE, 'datos', 'cuentas_posibles.json'), encoding='utf-8') as f:
                _DATOS['posibles'] = (json.load(f) or {}).get('nombres') or {}
        except (OSError, ValueError):
            _DATOS['posibles'] = {}
    # sin mayúsculas: la llave escribe «kc» y la búsqueda se hizo como «KC»
    k = norm(_sin_bandera(nombre))
    return next((v for n, v in _DATOS['posibles'].items() if norm(n) == k), [])


#: 🔎 la respuesta que elige una de esas cuentas: «Es la cuenta @usuario», con su nombre en Discord entre paréntesis
#: desde el 15/10/2026 (`_op_cuenta()`)
CUENTA_RE = re.compile(r'^Es la cuenta @(\S+)(?:\s+\(.*\))?$')


def _op_cuenta(c):
    """La opción «Es la cuenta @usuario («Su nombre»)»: con cómo se llama en Discord, si se sabe y no es igual."""
    ns = [n for n in _nombres_de(c.get('id')) if norm(_sin_bandera(n)) != norm(c.get('usuario'))]
    return ('Es la cuenta @%s' % c['usuario'] + (' («%s»)' % ns[0] if ns else ''))[:80]


def _posibles(nombre):
    """🔎 LAS CUENTAS QUE SE BUSCARON PARA ESE NOMBRE, con usuario y servidores: «En Discord hay 2 cuentas» no dice
    cuáles, y con un nombre de una o dos letras (L, KC, GS, 27) `_en_discord()` no dice nada. Dlx, 04/10/2026 («4. Ok»):
    los dudosos se contestan acá «con las cuentas al lado». Salen de `datos/cuentas_posibles.json`."""
    cs = _cuentas_posibles(nombre)
    if not cs:
        return ''
    return 'Cuentas con ese nombre: ' + ' · '.join(
        '«%s» @%s (%s)' % (c.get('nombre') or '?', c.get('usuario') or '?', ', '.join(c.get('sv') or [])) for c in cs)


def _lista_por_id():
    """`{discord_id: nombre en la Lista}`, del padrón."""
    if 'lista_por_id' not in _DATOS:
        _DATOS['lista_por_id'] = {str(r.get('discord_id')): (r.get('raw') or r.get('full'))
                                  for r in _datos('padron') or [] if r.get('discord_id')}
    return _DATOS['lista_por_id']


#: 🎙️ estar en la llamada cuenta desde 1 hora antes de publicada la llave
#: hasta 5 después: la llave sale al arrancar y un evento dura hasta 3 o 4 h
LLAMADA_H = (1, 5)
#: el self-check no sale a la red: sin foto cargada a mano, no hay llamada
SIN_RED = False


def _llamada(sv):
    """`{discord_id: {n, c, t}}`: quién se vio en la llamada de ese servidor
    en los últimos 3 días (`bot/en_llamada.py`, en KV), o `{}`."""
    c = _DATOS.setdefault('llamada', {})
    if sv not in c:
        c[sv] = {}
        if not SIN_RED:
            try:
                sys.path.append(os.path.join(BASE, 'bot'))
                import en_llamada as LL
                c[sv] = (LL.leer(sv) or {}).get('gente') or {}
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ no pude leer la llamada de %s: %s' % (sv, str(e)[:60]))
    return c[sv]


def _ventana(num, eventos=None):
    """`(evento, desde, hasta)`: el evento de ese número y cuándo se jugaba su llave, en ms —de 1 hora antes de
    publicada a 5 después (`LLAMADA_H`); sin el link de la llave, el día entero (hora del este)—. Sin evento o sin
    fecha, `desde` y `hasta` son `None`."""
    ev = (eventos if eventos is not None else (_DATOS.get('eventos') or {})).get(str(num or ''))
    if not ev:
        return ev, None, None
    import llaves_web as LW
    ms = LW._primero((_llaves_t1().get(str(num)) or {}).get('links'))
    if ms is not None:
        return ev, ms - LLAMADA_H[0] * 3600000, ms + LLAMADA_H[1] * 3600000
    ms = LW.ms_de_fecha(ev[2])
    if ms is None:
        return ev, None, None
    return ev, ms - 12 * 3600000, ms + 12 * 3600000


def _de_la_llamada(nombre, num, eventos=None):
    """`(evento, exactos, parecidos)`: quién estaba en la llamada de ese
    servidor mientras se jugaba esa llave, con ese nombre (`exactos`) o uno
    parecido. Cada uno es `(discord_id, {n, c, t})`. Sin foto, listas vacías.
    """
    ev, desde, hasta = _ventana(num, eventos)
    k = norm(_sin_bandera(nombre))
    if not ev or len(k) < 3 or desde is None:
        return ev, [], []
    exactos, parecidos = [], []
    for did, e in _llamada(ev[1]).items():
        if not any(desde <= t <= hasta for t in e.get('t') or ()):
            continue
        ks = {norm(_sin_bandera(x)) for x in e.get('n') or ()} - {''}
        if k in ks:
            exactos.append((did, e))
        elif any(len(x) >= CORTO and (k in x or x in k or difflib.SequenceMatcher(None, k, x).ratio() >= 0.8)
                 for x in ks):
            parecidos.append((did, e))
    return ev, exactos, parecidos


def _en_llamada(nombre, num):
    """`(pista, [nombres de la Lista])`: si el nombre desconocido es el de
    alguien que estaba en la llamada de ese servidor mientras se jugaba esa
    llave. La foto la saca el ciclo sólo con un evento en vivo; sin foto,
    no hay pista.

    🔑 Dlx, 29/09/2026: *«quizás para facilitar el proceso podrías chequear
    quiénes están en la llamada?»* — el suplente, o el que jugó sin
    anotarse. ⚠️ UN NOMBRE PARECIDO ES SÓLO PISTA: en la llamada también hay
    público. El nombre EXACTO de una sola persona que ya está en la Lista se
    resuelve solo (`_cuenta_de()`, «1. A» del 29/09).
    """
    ev, exactos, parecidos = _de_la_llamada(nombre, num)
    cuales = exactos or parecidos
    if not cuales:
        return '', []
    por_id = _lista_por_id()
    quienes = ['«%s»%s' % ((e.get('n') or ['?'])[0], ' (en la Lista: %s)' % por_id[d] if d in por_id else '')
               for d, e in cuales[:3]]
    pista = '🎙️ En la llamada de %s, mientras se jugaba, %s %s' % (
        ev[1], 'estaba' if exactos else ('había alguien parecido:' if len(cuales) == 1
                                         else 'había %d parecidos:' % len(cuales)), _y(quienes))
    return pista, [por_id[d] for d, _ in cuales if d in por_id]


#: 🪪🎙️ en cuántas batallas distintas tiene que verse la misma cuenta con el micrófono abierto, en el lado de ese
#: nombre, para darla por buena sola (`_cuenta_de_uno()`); con menos, es una pista
MIC_BATALLAS = 2


def _mic():
    """`[(sv, lado, did, llave, batalla, t)]`: en cada batalla del bot en vivo con un lado sin cuenta conocida, el
    micrófono abierto que no era de nadie de la llave (`pistasMic()` de bot/avisos.js, desde el 22/11/2026). Del objeto,
    con la clave del ciclo; sin red o sin clave, `[]`."""
    if 'mic' not in _DATOS:
        _DATOS['mic'] = []
        _DATOS.setdefault('vivo', [])
        if not SIN_RED:
            try:
                sys.path.append(os.path.join(BASE, 'bot'))
                import requests
                import fotos as F
                import clave_ciclo as CC
                from alertar import WORKER
                tok = F.env('DISCORD_TOKEN', obligatorio=False)
                if tok:
                    r = requests.get(WORKER + '/avisos/mic-ciclo', headers={'x-lg-ciclo': CC.clave(tok)}, timeout=25)
                    if r.status_code == 200:
                        _j = r.json() or {}
                        _DATOS['mic'] = [tuple(f) for f in _j.get('filas') or [] if len(f) >= 6]
                        # 🕵️ y lo que no cuadró en vivo entre la llamada y la llave (`pistasVivo()`, 01/12/2026)
                        _DATOS['vivo'] = [tuple(f) for f in _j.get('pistas') or [] if len(f) >= 9]
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ no pude leer los micrófonos: %s' % str(e)[:60])
        _DATOS['mic'] = list(_DATOS['mic']) + mic_grabado(_datos('grabadas') or {})
    return _DATOS['mic']


def mic_grabado(g):
    """🎙️ `[(sv, lado, did, llave, batalla, t)]`, como `_mic()`, de lo que se GRABÓ (`datos/grabadas.json`, de
    `bot/decidir_ia.py`): la pista de voz de cada cuenta que rapeó, en un lado de UNA persona. Lo del objeto vence a los 14
    días y esto no (19/12/2026). Pura."""
    out = []
    for mid, L in (g.get('llaves') or {}).items():
        for b in L.get('b') or []:
            for lado, ids in zip(b.get('l') or [], b.get('voz') or []):
                if len(ids or ()) == 1 and len(re.split(r'\s\+\s', str(lado))) == 1:
                    out.append((L.get('sv') or '', lado, str(ids[0]), mid, b.get('c') or '', 0))
    return out


def _de_mic(nombre, sv):
    """`({discord_id: {batallas}}, exclusivos)`: qué cuentas tenían el micrófono abierto en el lado de ese nombre, en
    los eventos de ese servidor, y en cuántas batallas distintas. `exclusivos`: las que no se vieron nunca en el lado de
    OTRO nombre (un host que habla en todas las batallas aparecería en varios)."""
    k = norm(_sin_bandera(nombre))
    if len(k) < 2 or not sv:
        return {}, set()
    por, nombres = {}, {}
    for f in _mic():
        if str(f[0]).upper() != str(sv).upper():
            continue
        kn = norm(_sin_bandera(f[1]))
        nombres.setdefault(str(f[2]), set()).add(kn)
        if kn == k:
            por.setdefault(str(f[2]), set()).add('%s|%s' % (f[3], f[4]))
    return por, {d for d in por if nombres.get(d) == {k}}


def _en_mic(nombre, num, eventos=None):
    """`(pista, [nombres de la Lista])`: de quién era el micrófono abierto en el lado de ese nombre mientras peleaba.

    🔑 Dlx, 22/11/2026: *«since now the bot is present during events can it help detecting who is who as well?»* y
    *«Sí, constrúyelo»*. Durante una batalla sólo los que pelean tienen el micrófono abierto (medido el 19/11 en la
    llamada de Cypherhood): si un lado tiene cuenta conocida y el otro no, el micrófono que sobra es el del otro."""
    ev = (eventos if eventos is not None else (_DATOS.get('eventos') or {})).get(str(num or ''))
    if not ev or len(ev) < 2:
        return '', []
    por, solo = _de_mic(nombre, ev[1])
    if not por:
        return '', []
    por_id = _lista_por_id()
    quienes = ['%s (%d batalla%s%s)' % (
        ('%s, de la Lista' % por_id[d]) if d in por_id else (_dueno_de_cuenta(d) or 'una cuenta fuera de la Lista'),
        len(b), '' if len(b) == 1 else 's', '' if d in solo else '; también en el lado de otro nombre')
        for d, b in sorted(por.items(), key=lambda x: -len(x[1]))[:3]]
    pista = '🎙️ Con el micrófono abierto en su batalla, en %s: %s' % (ev[1], _y(quienes))
    return pista, [por_id[d] for d in por if d in por_id]


def _vivo():
    """`[(sv, llave, batalla, tipo, did, [lados], {dato}, minutos, t)]`: lo que no cuadró en vivo entre la llamada y la
    llave (`pistasVivo()` de bot/avisos.js, desde el 01/12/2026), de la misma ruta que `_mic()`."""
    if 'mic' not in _DATOS:
        _mic()
    return _DATOS.get('vivo') or []


def _cuenta_dicha(did):
    """Una cuenta en palabras para una pista: su nombre en la Lista, el dueño de una «otra cuenta», o que no está."""
    por_id = _lista_por_id()
    if str(did) in por_id:
        return 'la cuenta de %s' % por_id[str(did)]
    d = _dueno_de_cuenta(did)
    return ('una cuenta de %s' % d) if d else 'una cuenta fuera de la Lista (%s)' % did


def _texto_vivo(f):
    """🕵️ Una pista en vivo (`_vivo()`) en una línea, o `''`."""
    _sv, _ll, bat, tipo, did, lados, dato, n, _t = f[:9]
    dato = dato or {}
    cruce = ' vs '.join(str(x) for x in lados or []) or 'una batalla'
    ronda = (' (%s)' % str(bat).split(':')[0]) if bat else ''
    mins = ' · %d min' % n if n else ''
    extra = ''
    if dato.get('llave') == 1:
        extra += '; juega en otra batalla de esa llave'
    if dato.get('ins') == 0:
        extra += '; no se anotó en ese servidor'
    if tipo == 'suplente':
        return '🕵️ En vivo, en «%s»%s: rapeó %s y no %s%s%s' % (
            cruce, ronda, _cuenta_dicha(did), _y(['«%s»' % x for x in dato.get('por') or []]) or 'un lado', extra, mins)
    if tipo == 'tres':
        return '🕵️ En vivo, en «%s»%s: rapearon los dos y también %s (¿un refuerzo?)%s%s' % (cruce, ronda, _cuenta_dicha(did), extra, mins)
    if tipo == 'ajeno':
        return '🕵️ En vivo, en «%s»%s: rapeó también %s, que no es de ningún lado%s%s' % (cruce, ronda, _cuenta_dicha(did), extra, mins)
    if tipo == 'orden':
        return '🕵️ En vivo se jugó «%s»%s cuando la llave decía que iba «%s»%s' % (
            cruce, ronda, ' vs '.join(str(x) for x in dato.get('llaveLados') or []) or 'otra', mins)
    if tipo == 'apodo':
        otro = (', que es el nombre de %s' % _cuenta_dicha(dato['otro'])) if dato.get('otro') else ''
        return '🕵️ En la llamada, %s se llamaba «%s»%s%s' % (_cuenta_dicha(did), dato.get('nk') or '?', otro, mins)
    if tipo == 'sin_beat':
        return '🕵️ En vivo, %s: %s s de rap sin beat%s' % (('en «%s»%s' % (cruce, ronda)) if lados else 'una batalla', dato.get('rap') or '?', mins)
    return ''


def _en_vivo(nombre=None, num=None, eventos=None, lados=None):
    """`[líneas]`: las pistas en vivo de la llave de ese evento (por su servidor y su ventana, `_ventana()`) que tocan a
    ese nombre —está en la batalla, o un apodo de la llamada era ese nombre— o, con `lados`, a esa batalla. 🔑 Dlx,
    01/12/2026: que el bot «entienda» los eventos en vivo; acá son pistas, nunca respuestas."""
    ev, desde, hasta = _ventana(num, eventos)
    if not ev or len(ev) < 2 or desde is None:
        return []
    parte = lambda l: {norm(_sin_bandera(x)) for x in re.split(r'\s*[+&,]\s*', str(l or '')) if x.strip()} - {''}
    k = norm(_sin_bandera(nombre)) if nombre else ''
    quiero = {norm(_sin_bandera(x)) for x in lados or []} - {''}
    out = []
    for f in _vivo():
        if str(f[0]).upper() != str(ev[1]).upper() or not (desde <= (f[8] or 0) <= hasta + 3600000):
            continue
        en = set().union(*[parte(x) for x in f[5] or []]) if f[5] else set()
        if f[3] == 'orden':
            en |= set().union(*[parte(x) for x in (f[6] or {}).get('llaveLados') or []]) if (f[6] or {}).get('llaveLados') else set()
        toca = False
        if k and len(k) >= 2:
            toca = k in en or (f[3] == 'apodo' and norm(_sin_bandera(str((f[6] or {}).get('nk') or '').split('|')[-1])) == k)
        if quiero and {norm(_sin_bandera(x)) for x in f[5] or []} == quiero:
            toca = True
        t = _texto_vivo(f) if toca else ''
        if t and t not in out:
            out.append(t)
    return out[:4]


#: un nombre de hasta tantas letras es «corto»: se parece a demasiada gente
CORTO = 4
#: cuántos se resuelven solos por corrida, como mucho
TOPE_DISCORD = 30
#: quién figura en `Pendientes` como que lo resolvió
POR_DISCORD = 'el ciclo (su cuenta de Discord)'


def _iso(bandera):
    """`🇻🇪` -> `'ve'`."""
    return ''.join(chr(ord(c) - 0x1F1E6 + 97) for c in bandera)


def _nombres_lado(lado):
    """Los nombres de un lado de una llave guardada («Vilca, DANU», «Revo🇻🇪 + xubaru🇻🇪»), normalizados y CON los
    repetidos: «Vilca, Vilca» son dos lugares. Como `_nombres_insc()`, pero sin el piso de dos letras: «7» es alguien."""
    t = re.sub(r'\(.*?\)|\(.*$', ' ', str(lado or ''))
    return [x for x in (norm(_sin_bandera(q)) for p in _SEP_INSC.split(t) for q in _ENTRE_BANDERAS.split(p)) if x]


def _indice_llaves(llaves):
    """`{nombre normalizado: [(número, i de la ronda, ronda, i de la batalla, i del lado, i en el lado)]}` de unas
    llaves guardadas (`datos/llaves_t1.json`). ⚠️ Se arma una vez por juego de llaves —lo pide `_pistas()` para cada
    «¿quién es?»—, y se guarda con el objeto, como `_rondas_juntos()`: otro juego (el de un self-check) no lee éste."""
    c = _DATOS.get('idx_llaves')
    if c and c[0] is llaves:
        return c[1]
    idx = {}
    for n, L in (llaves or {}).items():
        for i, R in enumerate((L or {}).get('rondas') or ()):
            for j, b in enumerate(R.get('b') or ()):
                for s, lado in enumerate((b[0] if b and isinstance(b[0], list) else ()) or ()):
                    for t, x in enumerate(_nombres_lado(lado)):
                        idx.setdefault(x, []).append((str(n), i, str(R.get('r') or ''), j, s, t))
    _DATOS['idx_llaves'] = (llaves, idx)
    return idx


def _alias_norm(akas=None):
    """`{alias normalizado: persona normalizada}` de la hoja AKAs, más lo que R2 unió en esta corrida
    (`_ALIAS_EXTRA`, como `_dos_datos()`). Sin `akas`, la que ya está cargada (`_AKAS`)."""
    if akas is None:
        import construir_akas as AK
        if not _AKAS:
            _AKAS.append(AK.cargar() or {})
        akas = _AKAS[0]
    c = _DATOS.get('al_norm')
    if not c or c[0] is not akas:
        c = (akas, {norm(_sin_bandera(a)): norm(_sin_bandera(b)) for a, b in ((akas or {}).get('alias') or {}).items()})
        _DATOS['al_norm'] = c
    # ⚠️ sin copiarlo cuando R2 no unió nada en esta corrida (revisión del punto 19, 20/11/2026): lo pide `_pistas()` para
    # cada sugerencia de cada «¿quién es?», y la copia de 1.000 alias cada vez era lo que más pesaba. Nadie lo modifica
    return c[1] if not _ALIAS_EXTRA else dict(c[1], **_ALIAS_EXTRA)


def juntos_en_llaves(real, k, llaves, alias=None):
    """⚔️ `(mismo, ronda)`: dónde `real` (su nombre en la Lista) y el nombre `k` aparecen JUNTOS en las llaves guardadas.
    Pura sobre `llaves` (`datos/llaves_t1.json`) y `alias` (`_alias_norm()`).

      · `mismo` = `[(número, ronda, 'lado' | 'lado_de_mas' | 'batalla')]`: en el MISMO LADO o en la MISMA BATALLA
        (enfrentados, o en una de varias bandas). Ahí son dos personas siempre: nadie hace pareja consigo mismo ni pelea
        contra sí mismo. ⚠️ SALVO EL LADO CON UN NOMBRE DE MÁS (`lado_de_mas`, revisión del punto 18, 20/11/2026): en la
        OKINAWA V.2 (#492, FFA, 19/10) el lado de Snake es «NC, Snake, Snake NC» contra «Teo, DO-C», un 2v2 con un nombre
        de más del lector. Ahí no se sabe si son dos: frena igual, pero no se dice «son dos personas».
      · `ronda` = `[(número, ronda)]`: en la misma ronda, pero en batallas distintas. Lo normal es que también sean dos,
        pero un REPECHAJE pone a la misma persona dos veces en la ronda: en IDS V.3 (#549, URBF, 30/10) Makmah pierde
        con Agus y vuelve en la batalla de cuatro con Vandu, Walker y ONDADISKO —que también se repiten—. Eso solo no
        prueba nada: se pregunta.

    🔴 DUO STYLE 2 VS 2 EDICION 4 (#602, DDS, 10/10) dice «[VILCA Y DANU]» en octavos, cuartos y semis, y el 16/11
    `por_discord()` unió «DANU» → Vilca porque la única cuenta de la Liga que en Discord se llama «danu» es la de Vilca.
    Desde ese día el lado es «Vilca, Vilca»: Vilca cobra 5.250 y DANU desaparece (antes, 2.625 cada uno). Nada miraba
    que los dos nombres van en el mismo lado de esa misma llave (la auditoría de los lectores, punto 18, 19/11/2026).

    ⚠️ CADA NOMBRE DE LA LLAVE SE LEE POR AKAs (`alias`), y si `k` ya es alias de `real` —los dos dan la misma persona—
    alcanza con que esa persona ocupe DOS lugares: es el «Vilca, Vilca» de después de la unión.
    ⚠️ POR LUGAR Y NO POR NOMBRE: la misma persona escrita dos veces en un lado son dos lugares (`_nombres_lado()`)."""
    al = alias or {}

    def per(x):
        vistos = set()
        while x in al and x not in vistos:
            vistos.add(x)
            x = al[x]
        return x
    kr, kk = per(norm(_sin_bandera(real))), per(norm(_sin_bandera(k)))
    if not kr or not kk:
        return [], []
    idx = _indice_llaves(llaves)

    def donde(pk):
        return [o for x in {pk} | {a for a in al if per(a) == pk} for o in idx.get(x, ())]
    mismo, ronda = {}, set()
    de_r = donde(kr)

    def de_mas(n, i, j, s_):
        """¿El lado `s_` de esa batalla tiene más nombres que todos los demás? «NC, Snake, Snake NC» contra dos."""
        try:
            lados = (llaves[n]['rondas'][i]['b'][j][0]) or []
            cuantos = [len(_nombres_lado(x)) for x in lados]
            return len(cuantos) >= 2 and cuantos[s_] > max(c for t, c in enumerate(cuantos) if t != s_)
        except (KeyError, IndexError, TypeError, ValueError):
            return False
    for a in donde(kk):
        for b in de_r:
            # el mismo lugar no cuenta (pasa cuando `k` ya es alias de `real`); otra llave u otra ronda, tampoco
            if a == b or a[:2] != b[:2]:
                continue
            if a[3] == b[3]:
                if a[4] == b[4]:
                    tipo = 'lado_de_mas' if de_mas(a[0], a[1], a[3], a[4]) else 'lado'
                    mismo[a[:3]] = 'lado' if 'lado' in (tipo, mismo.get(a[:3])) else tipo
                else:
                    mismo[a[:3]] = mismo.get(a[:3]) or 'batalla'
            else:
                ronda.add(a[:3])

    def orden(c):
        return int(c[0]) if c[0].isdigit() else 0, c[1]
    # ⚠️ SI `k` YA ES `real`, LA MISMA RONDA NO DICE NADA: dos batallas de una persona en una ronda son un repechaje o la
    # llave de perdedores de una doble eliminación —«KULRW», que ya es Jult, en la «Llave de perdedores» del #426—, y no
    # hay manera de saber cuál de los dos lugares era `k`. El mismo lado o la misma batalla sí: «Vilca, Vilca»
    return ([(c[0], c[2], mismo[c]) for c in sorted(mismo, key=orden)],
            [] if kk == kr else [(c[0], c[2]) for c in sorted(ronda - set(mismo), key=orden)])


def juntos_dicho(como, real, mismo, ronda, por_eso=True, aunque='aunque la cuenta diga que es %s'):
    """⚔️ Lo que dice `juntos_en_llaves()`, en una línea para las pistas de la pregunta, o `''`. Pura.

    «⚔️ En el #602 «DANU» y Vilca van en el mismo lado (Octavos, Cuartos y Semifinales): son dos personas, aunque la
    cuenta diga que es Vilca. Por eso no se une solo».

    ⚠️ SÓLO LO QUE SE SABE (revisión del punto 18, 20/11/2026): «por eso no se une solo» va sólo si `por_eso` —si
    `por_discord()` la habría unido por la cuenta—; si no, se dice el hecho. Y el lado con un nombre de más
    (`lado_de_mas`, el «NC, Snake, Snake NC» del #492) no es «son dos personas»: es un lado con un nombre de más.
    `aunque`: lo que dice que es `real`, con un `%s` («aunque la cuenta diga que es %s», «aunque la cuenta que se anotó así
    sea la de %s»)."""
    def por_ev(xs):
        out = collections.OrderedDict()
        for x in xs:
            out.setdefault(x[0], []).append(x)
        return list(out.items())

    def que(xs):
        out = []
        for tipo, txt in (('lado', 'van en el mismo lado'), ('lado_de_mas', 'van en un lado con un nombre de más'),
                          ('batalla', 'pelean en la misma batalla')):
            rs = [x[1] for x in xs if x[2] == tipo]
            if rs:
                out.append('%s (%s)' % (txt, _y(rs) or 'una ronda'))
        return ' y '.join(out)
    fin = '. Por eso no se une solo' if por_eso else ''
    if mismo:
        evs = por_ev(mismo)
        resto = ['en el #%s %s' % (n, que(xs)) for n, xs in evs[1:3]]
        if all(x[2] == 'lado_de_mas' for x in mismo):
            return ('⚔️ En el #%s «%s» y %s %s%s: puede ser el mismo escrito dos veces o dos personas, %s%s'
                    % (evs[0][0], como, real, que(evs[0][1]), ', y %s' % _y(resto) if resto else '', aunque % real, fin))
        return ('⚔️ En el #%s «%s» y %s %s%s: son dos personas, %s%s'
                % (evs[0][0], como, real, que(evs[0][1]), ', y %s' % _y(resto) if resto else '', aunque % real, fin))
    if ronda:
        evs = por_ev(ronda)
        return ('⚔️ En el #%s «%s» y %s están en %s, en batallas distintas%s: si fue un repechaje son la misma persona; '
                'si no, son dos%s'
                % (evs[0][0], como, real, _y([x[1] for x in evs[0][1]]) or 'la misma ronda',
                   ' (y lo mismo en %s)' % _y(['el #%s' % n for n, _xs in evs[1:3]]) if evs[1:] else '', fin))
    return ''


def juntos_en_ligas(real, k, ligas, alias=None, ps_de=None, por_alias=True):
    """⚔️ `[(liga, 'DD/MM', id del mensaje, 'contra' | 'lado')]`: las batallas de LIGA (`datos/ligas.json`) donde `real`
    (su nombre en la Lista) y el nombre `k` se enfrentaron —o van en el mismo lado, si la liga es de parejas—. Pura sobre
    `ligas`, `alias` (`_alias_norm()`) y `ps_de(sv)` (`_por_servidor()`: el nombre que EN ESE servidor es otra persona).

    🔴 FMS PERÚ J3 (DDF, 13/10/2026, msg 1559695385902059541): «CRIZJ vs PIPAS», y ganó CRIZJ. El 15/10 Dlx unió Pipas
    → CrisZJ por el #408, y `_jugaron_juntos()` sólo miraba `Resultados`, así que si se volvía a preguntar la pista decía
    «⚔️ CrisZJ y este nombre nunca jugaron la misma llave»: una pista falsa, porque en la liga se enfrentaron (la
    auditoría de los lectores, punto 19, 19/11/2026).

    ⚠️ LOS NOMBRES DE LA LIGA SON LOS QUE ESCRIBE EL JURADO («CRIZJ», «PIPAS»), así que cada uno se lee como lo lee la
    tabla de esa liga: primero el alias de ESE servidor, después los AKAs. El lado de `k` vale si es `k` tal cual, o si
    da la misma persona que `k` (cuando `k` todavía no es `real`).
    ⚠️ SI `k` YA ES ALIAS DE `real`, UNA BATALLA DE LOS DOS ES DE ALGUIEN CONTRA SÍ MISMO: eso es justamente la prueba
    («CRIZJ vs PIPAS» con el alias puesto), y por eso un lado tiene que ser `k` escrito así.
    ⚠️ `por_alias=False`: el lado de `real` cuenta sólo si es `real` escrito así o el alias de ESE servidor, no por los
    AKAs (revisión del punto 19, 20/11/2026). Es para DESCARTAR una sugerencia (`_pistas()`): justo cuando una batalla
    de liga da alguien contra sí mismo hay un AKA equivocado, y con «Pipas» → CrisZJ una pregunta abierta por «CRIZJ»
    descartaba a CrisZJ —la respuesta correcta— porque «CRIZJ vs PIPAS». Para la pista de la cuenta sí sirven."""
    al = alias or {}
    ps_de = ps_de or (lambda sv: {})

    def per(x, ps):
        x = norm(_sin_bandera(ps[x])) if x in ps else x
        vistos = set()
        while x in al and x not in vistos:
            vistos.add(x)
            x = al[x]
        return x

    def per_r(x, ps):
        """Lo de `real`: con AKAs, o sólo como lo escribe la liga (`por_alias=False`)."""
        return per(x, ps) if por_alias else (norm(_sin_bandera(ps[x])) if x in ps else x)
    kn = norm(_sin_bandera(k))
    kr = per(norm(_sin_bandera(real)), {})
    if not kn or not kr:
        return []
    # ⚠️ los lados, partidos una vez por juego de ligas: `_pistas()` lo pide para cada «¿quién es?» y cada sugerencia
    c = _DATOS.get('idx_ligas')
    if not c or c[0] is not ligas:
        c = (ligas, [(lid, x, [(b, [_nombres_lado(b[3]), _nombres_lado(b[4])]) for b in x.get('batallas') or ()
                               if len(b) >= 5])
                     for lid, x in sorted((ligas or {}).items())])
        _DATOS['idx_ligas'] = c
    out, vistos = [], set()
    for lid, x, bats in c[1]:
        ps = ps_de(x.get('sv')) or {}
        kk = per(kn, ps)
        for b, lados in bats:
            como = ''
            for i in (0, 1):
                ks = [j for j, n in enumerate(lados[i]) if n == kn or (kk != kr and per(n, ps) == kk)]
                if not ks:
                    continue
                if any(per_r(n, ps) == kr for n in lados[1 - i]):
                    como = 'contra'
                elif any(per_r(n, ps) == kr for j, n in enumerate(lados[i]) if j not in ks):
                    como = como or 'lado'
            if como and str(b[0]) not in vistos:
                vistos.add(str(b[0]))
                t = str(b[1] or '')
                out.append((str(b[1] or ''), x.get('n') or lid, '%s/%s' % (t[8:10], t[5:7]) if t else '', str(b[0]), como))
    return [o[1:] for o in sorted(out)]


def _uniria_por_cuenta(p, did, fuente, real):
    """¿`por_discord()` habría unido esta pregunta con `real` por la cuenta `did`, si no fuera por la llave? Las mismas
    condiciones, en el mismo orden: un nombre de 3 letras o más que no es troll, fragmento ni pareja; la cuenta en algún
    servidor de la Liga y, si salió sólo por el nombre, en el del evento; y sin un «no es» en AKAs."""
    det = p.get('detalle') or ''
    k = norm(_sin_bandera(det))
    if len(k) < 3 or k in no_rankear() or es_fragmento(det) or len(_nombres_insc(det)) > 1:
        return False
    donde = _servidores_de(did, _datos('servidores_de') or {})
    if not donde:
        return False
    if fuente not in ('inscripción', 'podio', 'llave'):
        ev = (_DATOS.get('eventos') or {}).get(_num_evento(p)) or ()
        if len(ev) < 2 or ev[1] not in donde:
            return False
    import construir_akas as AK
    if not _AKAS:
        _AKAS.append(AK.cargar() or {})
    return not AK.son_distintos(det, real, _AKAS[0])


def _pista_juntos(p):
    """⚔️ La pista de una pregunta «¿quién es X?» cuando la cuenta dice una persona y la llave dice dos (ver
    `juntos_en_llaves()`), o `''`. La cuenta es la misma que miraría `por_discord()` (`_cuenta_de()`).

    ⚠️ «Por eso no se une solo» SÓLO si `por_discord()` la habría unido (`_uniria_por_cuenta()`, revisión del punto 18,
    20/11/2026): si la cuenta no está en el servidor del evento, o hay un «no es», no la unía de todos modos."""
    k = norm(_sin_bandera(p.get('detalle')))
    if not k:
        return ''
    ids, _f = _cuenta_de(p, _DATOS.get('eventos') or {})
    if len(ids) != 1:
        return ''
    real = _lista_por_id().get(str(ids[0])) or _dueno_de_cuenta(ids[0])
    if not real:
        return ''
    m, r = juntos_en_llaves(real, k, _llaves_t1(), _alias_norm())
    if not (m or r):
        return ''
    return juntos_dicho(_sin_bandera(p['detalle']), real, m, r, por_eso=_uniria_por_cuenta(p, ids[0], _f, real))


def _pista_juntos_de(p, personas, ya=()):
    """⚔️ La misma pista para las personas que nombran OTRAS pistas de la pregunta: el dueño de la cuenta que se anotó
    así (✍️ `_insc`, 📜 el historial). `[línea]`, sin las de `ya` (lo que ya dijo `_pista_juntos()`).

    🔴 SIN ESTO LA PRUEBA FALTABA JUSTO CUANDO DLX TIENE QUE DECIDIR (revisión del punto 18, 20/11/2026). Después de
    «Deshacer» DANU → Vilca, con el caché de apodos de verdad —la cuenta de Vilca es «🐉 | Vilca», «VILKA» y
    «vilca_16», sin «danu»—, `_cuenta_de()` ya no da una cuenta y la pregunta del #602 decía sólo «📜 En la temporada
    se anotó así la cuenta de Vilca (4 vez/veces, en LKR)»: una pista que empuja a «Es Vilca», sin decir que en el #602
    van en el mismo lado."""
    k = norm(_sin_bandera(p.get('detalle')))
    out, vistos = [], {norm(_sin_bandera(x)) for x in ya}
    for real, quien in personas:
        if not real or not k or norm(_sin_bandera(real)) in vistos:
            continue
        vistos.add(norm(_sin_bandera(real)))
        m, r = juntos_en_llaves(real, k, _llaves_t1(), _alias_norm())
        if m or r:
            out.append(juntos_dicho(_sin_bandera(p['detalle']), real, m, r, por_eso=False, aunque=quien))
    return out


def _otra_llamada_asi(k, did, ev=None):
    """`' (hay otra cuenta llamada así fuera de FFA)'` si en Discord hay OTRAS cuentas con el nombre `k`, o `''`: lo que
    la que se anotó no dice sola (revisión del punto 30, 20/11/2026). «PHOBOS 🇲🇽» (#610, FFA) se contesta con
    @fobosrap17, que se anotó así, y en Discord hay otra cuenta llamada PHOBOS que no está en FFA."""
    otras = sorted((_apodos().get(k) or set()) - {str(did)})
    if not otras:
        return ''
    sv = (tuple(ev or ()) + ('', ''))[1]
    fuera = sv and not any(sv in _servidores_de(d, _datos('servidores_de') or {}) for d in otras)
    return ' (hay otra%s cuenta llamada así%s)' % ('' if len(otras) == 1 else 's %d' % len(otras),
                                                    ' fuera de %s' % sv if fuera else '')


def por_discord(preguntas, respuestas, eventos, dry=True):
    """🔑 «¿QUIÉN ES X?» SE CONTESTA SOLO CUANDO X TIENE UNA SOLA CUENTA.

    Dlx, 28/09/2026: *«tú que tienes acceso a los 5 servidores puedes buscar
    los nombres de los MCs que necesitas saber»*, y a «¿lo agrego a la Lista
    con esa cuenta?», *«A»*. Hasta ese día `_en_discord()` era una pista y la
    respuesta la escribía él.

    Sólo las preguntas sin contestar, y sólo si el nombre es el de UNA cuenta
    de los servidores de la Liga (apodo, nombre visible o usuario):

        la cuenta ya está en la Lista   alias de esa persona (hoja AKAs)
        no está                         fila nueva en la Lista, con esa cuenta
                                        y la bandera del nombre de la llave

    🎙️ Y LA LLAMADA (Dlx, 29/09/2026, «1. A»): el nombre EXACTO de una sola
    persona que estaba en la llamada mientras se jugaba esa llave es esa
    persona aunque el nombre sea de varias cuentas: alias si está en la Lista, y
    desde el 01/10/2026 alta si no está (Dlx: «hasta el máximo»). Y un nombre
    PARECIDO al de una sola persona de la Lista que estaba en la llamada, alias
    suyo. Ver `_cuenta_de()`.

    ⚠️ LA CUENTA QUE SALE SÓLO POR EL NOMBRE, SÓLO SI ESTÁ EN EL SERVIDOR DEL
    EVENTO: «MHS» se parece a demasiada gente, y quien jugó un evento de FFA
    está en FFA. Era sólo para los cortos hasta que Snake Rap entró entero a la
    cuenta (28/09/2026): ahí «Isaias» también es demasiada gente.
    ⚠️ Y NUNCA CONTRA UN PAR DECLARADO DISTINTO en AKAs, ni con un troll.
    Las tarjetas siguen pidiendo lo de siempre: Miembro de DRA y país.

    ⚔️ NI CONTRA LO QUE DICE LA LLAVE (la auditoría de los lectores, punto 18, 19/11/2026). Ningún alias X → Y si X e Y
    van en el mismo lado o en la misma batalla de alguna llave guardada: son dos personas. En el #602 (DDS, 10/10) la
    cuenta de Vilca se llama «danu» en Discord y la llave dice «[VILCA Y DANU]»: el 16/11 se unieron y Vilca cobró los
    puntos de los dos. Si están en la misma ronda pero en batallas distintas tampoco se une, pero sólo porque puede ser un
    repechaje (#549): queda la pregunta, con la prueba en las pistas. Ver `juntos_en_llaves()`.

    Devuelve los ids de las preguntas que resolvió (o resolvería, en seco).
    """
    import construir_akas as AK
    akas = AK.cargar() or {}
    fuera = no_rankear()
    por_id = {str(r.get('discord_id')): (r.get('raw') or r.get('full'))
              for r in _datos('padron') or [] if r.get('discord_id')}
    # 🪪 Y LAS OTRAS CUENTAS DE ALGUIEN (`cuentas` de akas_a_mano.json): son esa persona. Sin esto, el 12/11/2026 la otra
    # cuenta de Shadow —Dlx, 10/11: «esta cuenta pasa a ser otra cuenta de Shadow»— entró a la Lista como «VALLES-T»,
    # por su apodo en la llamada de LKR, y Shadow quedó partido en dos
    for quien, dids in ((_datos('akas_a_mano') or {}).get('cuentas') or {}).items():
        for d_ in dids or []:
            por_id.setdefault(str(d_), quien)
    svs = _datos('servidores_de') or {}
    en_lista_n ={norm(_sin_bandera(r.get('raw') or r.get('full') or ''))
                  for r in _datos('padron') or []}
    # 🔴 LA BANDERA DE LA LLAVE, SÓLO SI ES UNA Y ES DE LA LIGA. La misma
    # cuenta aparece como «LAST 🇬🇶» y «Last 🇺🇾», y hay banderas de broma
    # (🇯🇲, 🇦🇸): sin esto, Last entraba como de Guinea Ecuatorial. Si hay dudas
    # entra sin país, y lo completa `bot/autoverificar.py` con sus roles —la
    # regla del país que ya decidió Dlx (25/09)—.
    try:
        from padron_t1 import PAIS_ISO
        liga = set(PAIS_ISO.values())
    except Exception:                                    # noqa: BLE001
        liga = set()
    banderas_de = {}
    for p in preguntas:
        if p['tipo'] != 'Nombre desconocido':
            continue
        ids, _f = _cuenta_de(p, eventos)
        if len(ids) == 1:
            for v in p.get('variantes') or [p['detalle']]:
                banderas_de.setdefault(next(iter(ids)), set()).update(
                    _iso(b) for b in _BANDERA.findall(v))
    pares, nuevos, hechas = [], [], []
    padron_l = _datos('padron') or []
    no = deshechas()
    # ⚔️ LO QUE LA LLAVE DICE DE LOS DOS (19/11/2026): un alias que la llave desmiente no se escribe. Ver
    # `juntos_en_llaves()`. Lo frenado se dice en la corrida —también en seco— y va a las pistas (`_pista_juntos()`)
    llaves, al_n, frenados = _llaves_t1(), _alias_norm(akas), []

    def la_llave_dice_dos(det, real_x):
        m_, r_ = juntos_en_llaves(real_x, norm(_sin_bandera(det)), llaves, al_n)
        if m_ or r_:
            frenados.append(juntos_dicho(_sin_bandera(det), real_x, m_, r_))
        return bool(m_ or r_)
    for p in preguntas:
        if p['tipo'] != 'Nombre desconocido' or p['id'] in respuestas or p['id'] in no:
            continue
        det = p['detalle']
        k = norm(_sin_bandera(det))
        if len(k) < 3 or k in fuera or es_fragmento(det):
            continue
        # 🔴 UN LADO QUE SON DOS NOMBRES NO ES UNA CUENTA: «27 🇺🇸 Piyi 🇲🇽» es
        # una pareja escrita sin «+», y resolverla dio de alta a «27 Piyi»
        # con la cuenta de quien los anotó (28/09/2026). Ver `_ENTRE_BANDERAS`.
        if len(_nombres_insc(det)) > 1:
            continue
        # 👥 NI UN LADO ESCRITO COMO EQUIPO (01/12/2026): «HAT - XPIICIT - ASSUAN», «TONY - DARNBLESS», «ZAFE - GEOKA» y
        # «COLESITO - OG» de la CELEBRITY DEATH MATCH Vol. V (#731, CH, 29/11) son pandillas, y el 30/11 la regla de la
        # llamada los hizo alias de UNO de los suyos (Assuan, DarnBless, Geoka, Colesito) porque estaba en la llamada «con
        # un nombre parecido». Un equipo no es una cuenta: con guion entre espacios, «&», «+», « y », « x » o «vs», no se
        # une a nadie solo
        if parece_equipo(det):
            continue
        # 🔑 EL NOMBRE QUE CRECE EN LA LLAVE (01/10/2026): la otra forma ya es alguien de la Lista. Ver `_crecio_de()`
        real_c = _crecio_de(p, eventos, padron_l, akas)
        if real_c and not AK.son_distintos(det, real_c, akas):
            if la_llave_dice_dos(det, real_c):
                continue
            pares.append([_sin_bandera(det), real_c, ''.join(_BANDERA.findall(det))])
            hechas.append((p, 'alias de %s: la llave lo escribe así de una ronda a otra' % real_c,
                           ('Es %s' % real_c, {'alias': [_sin_bandera(det), real_c]})))
            continue
        # 🔁 Y EL QUE PASÓ DE RONDA POR PARECIDO (19/11/2026): la regla hermana de la de arriba, con sus cinco trabas y su
        # propia regla en el Dashboard (`parecido`), para que «Deshacer» la muestre aparte. Ver `_parecio_de()`.
        # 🔴 APAGADA (`PARECIDO_SOLO`): es una pregunta para Dlx
        real_p = _parecio_de(p, eventos, padron_l, akas) if PARECIDO_SOLO else None
        if real_p and not AK.son_distintos(det, real_p[0], akas):
            # 🪪 y nunca contra lo que dice la cuenta (`_parecido_otra_cuenta()`): queda la pista
            if la_llave_dice_dos(det, real_p[0]) or _parecido_otra_cuenta(p, real_p[0], eventos, padron_l):
                continue
            pares.append([_sin_bandera(det), real_p[0], ''.join(_BANDERA.findall(det))])
            hechas.append((p, 'alias de %s: en la llave del #%s pasa de ronda como «%s» y en la siguiente aparece «%s»'
                           % (real_p[0], real_p[2], real_p[1], _sin_bandera(det)),
                           ('Es %s' % real_p[0], {'alias': [_sin_bandera(det), real_p[0]]}), 'parecido'))
            continue
        # 🔑 LA CUENTA: la que se anotó con ese nombre en el servidor del
        # evento, o si no, la única de la Liga con ese apodo. Ver `_cuenta_de()`
        ids, fuente = _cuenta_de(p, eventos)
        if len(ids) != 1:
            continue
        did = ids[0]
        # ⚠️ UNA CUENTA QUE HOY NO ESTÁ EN NINGÚN SERVIDOR DE LA LIGA NO SIRVE:
        # «pollo» (EL RAP FECHA 5) daba la de «Rorromeo», y casi seguro es
        # Pollo Sport. Medido el 28/09/2026. ⚠️ Con `_servidores_de()`, que
        # también mira Snake Rap y Urban Freestyle enteros.
        donde = _servidores_de(did, svs)
        if not donde:
            continue
        # la cuenta que sale sólo por el nombre, en el servidor del evento: la
        # inscripción ya lo es (se anotó ahí). 🔴 ERA SÓLO PARA LOS CORTOS, y
        # con Snake Rap entero en la cuenta (7.297 personas) un nombre común
        # alcanza para dar con otro: «ISAIAS» jugó un evento de FFA y la única
        # cuenta «Isaias» está sólo en Snake Rap (28/09/2026).
        # ⚠️ el podio con mención tampoco: lo escribió el organizador del evento.
        # Ni lo demás que dice la llave (`llave`): `NOMBRE <@id>`, la mención que pasó de ronda
        if fuente not in ('inscripción', 'podio', 'llave'):
            ev = eventos.get(_num_evento(p)) or ()
            if len(ev) < 2 or ev[1] not in donde:
                continue
        porque = {'inscripción': 'se anotó así en inscripciones' + _otra_llamada_asi(k, did, eventos.get(_num_evento(p))),
                  'podio': 'el podio de la llave lo menciona',
                  'llave': 'la llave lo escribe con su mención',
                  'llamada': 'estaba en la llamada del evento con ese nombre',
                  'llamada_parecido': 'estaba en la llamada del evento con un nombre parecido',
                  'microfono': 'tenía el micrófono abierto en su lado de la batalla, en %d batallas' % MIC_BATALLAS,
                  'Discord_servidor': 'la única cuenta con ese nombre en el servidor del evento'}.get(
                      fuente, 'la misma cuenta de Discord')
        real = por_id.get(did)
        # 🔑 Y SI LA CUENTA NO ESTÁ EN LA LISTA PERO SE ANOTÓ CON EL NOMBRE DE ALGUIEN QUE SÍ (y sin cuenta cargada): es
        # esa persona. Antes que darla de alta: eso partiría a Paria en dos. Ver `_se_anoto_como()`.
        real_i = None if real else _se_anoto_como(did, padron_l)
        if real:
            # ⚔️ «DANU» (#602) es la cuenta de Vilca por su nombre en Discord, y la llave dice «[VILCA Y DANU]»
            if AK.son_distintos(det, real, akas) or la_llave_dice_dos(det, real):
                continue
            pares.append([_sin_bandera(det), real, ''.join(_BANDERA.findall(det))])
            hechas.append((p, 'alias de %s: %s' % (real, porque), ('Es %s' % real, {'alias': [_sin_bandera(det), real]})))
        elif real_i:
            if AK.son_distintos(det, real_i, akas) or la_llave_dice_dos(det, real_i):
                continue
            pares.append([_sin_bandera(det), real_i, ''.join(_BANDERA.findall(det))])
            hechas.append((p, 'alias de %s: %s, y esa cuenta se anotó como «%s»' % (real_i, porque, real_i),
                           ('Es %s' % real_i, {'alias': [_sin_bandera(det), real_i]})))
        elif fuente == 'llamada_parecido':
            # el parecido sólo hace alias de alguien de la Lista (ver `_cuenta_de()`): nunca da de alta
            continue
        elif len(k) > CORTO and any(k in c or c in k for c in en_lista_n if len(c) > CORTO):
            # ⚠️ ALGUIEN DE LA LISTA SE LLAMA PARECIDO («pollo» y Pollo Sport):
            # puede ser la misma persona sin su cuenta cargada. Eso lo decide
            # Dlx; agregar a otro sería partir a una persona en dos.
            continue
        elif FA.es_famoso(det):
            # 🎤 UN NOMBRE DE FAMOSO NO DA DE ALTA A NADIE (Dlx, 16/11/2026: «es muy poco probable que realmente sea uno
            # famoso»): es un apodo —VALLES-T era Shadow, Trueno es KairøX—. La pregunta queda en ✅ Decidir, con los
            # nombres de esa cuenta en Discord. Ver sheet/famosos.py
            continue
        elif len(nuevos) < TOPE_DISCORD and did not in {x[3] for x in nuevos}:
            # ⚠️ UNA FILA POR CUENTA: la otra grafía («Arez» y «AREZ») queda
            # abierta y la corrida siguiente la resuelve como alias, porque
            # su cuenta ya va a estar en la Lista
            cc = banderas_de.get(did) or set()
            # 📛 sin la arroba ni el emoji propio que la inscripción traía pegados (17/11/2026): «@j.nibbana 🇪🇸
            # <:logocypherhood:…>» (CH) entró a la Lista como «@j.nibbana». Como `equipos.limpiar()`
            nuevos.append((p, re.sub(r'\s+', ' ', re.sub(r'^@(?=\w)', '', re.sub(r'<a?:\w+:\d+>', ' ', _sin_bandera(det)).strip())).strip(),
                           next(iter(cc)) if len(cc) == 1 and cc <= liga else '', did, fuente))
    # ⚠️ EL MISMO ALIAS POR DOS PREGUNTAS —el mismo nombre con dos banderas, «PARIA SIN REMEDIO 🇦🇷» y «🇧🇲»— va UNA
    # vez a la hoja AKAs; las dos preguntas se cierran igual (`hechas`)
    _vp, _pu = set(), []
    for a, b, f in pares:
        if (norm(a), norm(b)) not in _vp:
            _vp.add((norm(a), norm(b)))
            _pu.append([a, b, f])
    pares = _pu
    if frenados:
        print('\n   ⚔️ la cuenta dice una persona y la llave dice dos: %d sin unir, quedan para Dlx' % len(frenados))
        for x in frenados:
            print('      %s' % x)
    if not (pares or nuevos):
        return set()
    print('\n   🔎 resueltos con Discord y las inscripciones: %d alias · %d nuevo(s) a la Lista'
          % (len(pares), len(nuevos)))
    for a, b, _f in pares:
        print('      alias: %s -> %s' % (a, b))
    for _p, n, cc, did, fu in nuevos:
        print('      nuevo: %s %s (Discord %s, por %s)' % (n, cc or '(sin bandera)', did, fu))
    if dry:
        for p, res, (r, esc), *rg in hechas:
            resolver_solo(p, r, rg[0] if rg else 'Discord', res, por=POR_DISCORD, escribio=esc)
        for p, n, cc, did, fu in nuevos:
            resolver_solo(p, '%s: alta con su cuenta %s' % (NUEVO, did), 'Discord', 'entraría a la Lista con la cuenta '
                          '%s (%s%s)' % (did, fu, _otra_llamada_asi(norm(_sin_bandera(p['detalle'])), did,
                                                                   eventos.get(_num_evento(p))) if fu == 'inscripción' else ''),
                          por=POR_DISCORD, escribio={'alta': [n, did]})
        return {p['id'] for p, *_ in hechas} | {p['id'] for p, *_ in nuevos}
    import lista_raperos as LR
    # 📝 TODO ANOTADO ANTES DE ESCRIBIR AFUERA (`anotar_pendientes()`), y lo que no se pudo escribir se retira. La fila de
    # `Pendientes` la cierra `flush_solas()` al final, con la regla y la prueba (Dlx, 13/10/2026)
    # 🔁 la regla de cada una: `Discord`, o `parecido` (`_parecio_de()`), que va aparte en «Lo que se resolvió solo»
    for p, res, (r, esc), *rg in hechas:
        resolver_solo(p, r, rg[0] if rg else 'Discord', res, por=POR_DISCORD, escribio=esc)
    ids_alias = {p['id'] for p, *_ in hechas}
    de_alta = {}
    for p, n, cc, did, fu in nuevos:
        if resolver_solo(p, '%s: alta con su cuenta %s' % (NUEVO, did), 'Discord', 'nuevo: entró a la Lista con %s (%s)' % (
                {'inscripción': 'la cuenta con que se anotó' + _otra_llamada_asi(norm(_sin_bandera(p['detalle'])), did,
                                                                                eventos.get(_num_evento(p))),
                 'podio': 'la cuenta que menciona el podio',
                 'llave': 'la cuenta que la llave menciona con ese nombre',
                 'llamada': 'la cuenta que estaba en la llamada con ese nombre'}
                .get(fu, 'su Discord'), did), por=POR_DISCORD, escribio={'alta': [n, did]}):
            de_alta[p['id']] = did
    anotar_pendientes(ids_alias | set(de_alta), dry=False)
    try:
        entraron = LR.agregar_varios(
            [(n, cc, did, 'alta automática · %s · %s' % ({'inscripción': 'se anotó así en inscripciones',
                                                         'podio': 'el podio de la llave lo menciona',
                                                         'llave': 'la llave lo escribe con su mención',
                                                         'llamada': 'estaba en la llamada del evento con ese nombre'}
                                                        .get(fu, 'su nombre en Discord'), _ahora_et()))
             for _p, n, cc, did, fu in nuevos], aplicar=True) if nuevos else {}
    except Exception:
        retirar_pendientes(ids_alias | set(de_alta), dry=False)
        raise
    retirar_pendientes({i for i, did in de_alta.items() if did not in (entraron or {})}, dry=False)
    if pares:
        try:
            poner_filas_aka(ids_alias, _agregar_akas(pares, []), dry=False)
        except Exception:
            retirar_pendientes(ids_alias, dry=False)
            raise
    return ids_alias | {i for i, did in de_alta.items() if did in (entraron or {})}


# ── 👥 una cuenta, dos nombres ──────────────────────────────────────────

#: la pregunta de `una_cuenta_dos_nombres()` (tipo `Alias posible`): el detalle se vuelve a leer con esto
_DOS_RE = re.compile(r'^DOS NOMBRES: «(.+?)» → «(.+?)» · cuenta (\d+)')
DOS_ORIGEN = 'el ciclo · una cuenta, dos nombres'
#: cuántas pruebas firmadas por Discord (inscripciones de su cuenta, menciones del organizador) para hacerlo solo
DOS_PRUEBAS = 2
#: cuánto hace sola una corrida de cada cosa: lo que pasa de esto se pregunta
TOPE_DOS = 10


#: un nombre de equipo: «Crack and Krank», «Ana y Bea», «Ana & Bea». Nunca se une ni se engancha solo
_EQUIPO_RE = re.compile(r'(?i)\s(?:and|y|&|\+|x|vs\.?)\s')


def parece_equipo(nombre):
    """👥 ¿Un nombre de la llave escrito como equipo? «HAT - XPIICIT - ASSUAN», «Ana & Bea», «Crack and Krank»: el guion
    entre espacios o un conector de `_EQUIPO_RE`. No es una cuenta: `por_discord()` no lo une a nadie (01/12/2026)."""
    n = ' %s ' % str(nombre or '')
    return bool(_EQUIPO_RE.search(n) or re.search(r'\s[-–—]\s', n))


def _se_parecen(a, b):
    """¿Un nombre contiene al otro, o se parecen mucho? «Emi» y «EmiZor» sí; «Steven» y «Player» no."""
    a, b = norm(_sin_bandera(a)), norm(_sin_bandera(b))
    return bool(a and b and (a in b or b in a or difflib.SequenceMatcher(None, a, b).ratio() >= 0.6))


def dos_nombres(inscripciones, menciones, lista, con_puntos, juegan, real_de,
                son_distintos=lambda a, b: False, fuera=(), en_la_liga=lambda did: True,
                preguntados=(), liga=None, es_equipo=lambda n: False, con_rol=None, iso_de=None,
                cuentas_con_nombre=lambda k: set()):
    """👥 UNA CUENTA, DOS NOMBRES: `{'unir': […], 'enganchar': […], 'preguntar': […]}`. Pura.

    🔑 Dlx, 06/10/2026, después de Velatz y Shisui (*«revisa que otros usuarios no tengan ese error»*), a «¿querés
    que el ciclo lo haga solo?»: *«sí»*. El bot ya sabía de quién es cada inscripción, pero a una cuenta que se anota
    con dos nombres distintos la daba por alguien que anota a otros (`indice_inscritos()`) y no unía ninguno, y una
    fila de la Lista sin cuenta («Shisui», «Kude») juntaba puntos sin que nadie preguntara. Velatz figuraba #12 y
    era #3.

    Las pruebas son las que firma Discord: la cuenta que escribió una inscripción de UN nombre —sin nota entre
    paréntesis: «Jr (me pidió que lo inscriba)» es para otro— y la que el organizador etiquetó con ese nombre.

    - **unir** (`[alias, real]` a la hoja AKAs): la cuenta tiene UNA fila en la Lista, usa UN solo nombre además del
      suyo y ese nombre suma aparte, con `DOS_PRUEBAS` o más; ninguna otra cuenta lo usó, nunca jugaron el mismo
      evento, no están marcados distintos ni preguntados, no es un nombre de equipo, y la cuenta juega con su nombre
      o el otro se le parece («Kude» y «Mr.Kude»).
    - **enganchar** (su cuenta a esa fila, o una fila nueva): la cuenta no está en la Lista y ése es el ÚNICO nombre
      que usa, con `DOS_PRUEBAS` o más, y está en la Liga (como `por_discord()`). Como RT y Alonso (Dlx, 06/10, «1. A»).
    - **preguntar** («¿es la misma persona?» en ✅ Decidir): lo que sería unir pero no alcanza, con dos pruebas o con
      nombres que se parecen («Emi» y «EmiZor»). Una inscripción suelta con otro nombre es casi siempre alguien
      anotando a un amigo —Player a Steven— y no se pregunta.
    - 🔑 **R2** (Dlx, 13/10/2026, «Sí», con `con_rol`): **une también si la cuenta usa VARIOS nombres** —BNA se anota
      Ckl, Armando Faso, Hinjkybesuk, Trrr—, cuando hay `DOS_PRUEBAS` inscripciones de ese nombre con la bandera de su
      dueño, la que usa sola (una inscripción que es sólo esa bandera) o ninguna; su dueño no jugó esos eventos con su
      nombre; nadie más usa ese nombre —ni otra inscripción ni otra cuenta de Discord (`cuentas_con_nombre`)—; y el
      dueño **no es organizador, staff, host ni socio** en esos servidores (el staff anota a otros: Player a Steven), y
      el nombre tiene 3 letras o más. Y si el par ya estaba preguntado, lo contesta (`preguntado`). Va con `regla: 'R2'`
      y `si_no`: lo que se hacía antes de R2, para cuando R2 no puede actuar (ver `una_cuenta_dos_nombres()`).

    🔴 LA REVISIÓN DE ESA NOCHE (dos revisores, 06/10/2026) encontró cuatro agujeros en la primera versión, y los
    cuatro unían o enganchaban de más:
      · «el único otro nombre» miraba sólo los nombres CON PUNTOS: la cuenta de un organizador que anota a Juan dos
        veces y a Pedro, Luis y Mario una se tomaba por Juan. Ahora cuentan TODOS los que usa.
      · si la cuenta jugaba, se le unía cualquier nombre con dos inscripciones: Player, el día que anotara a Steven
        otra vez, se lo quedaba. Ahora también pide que sea el único otro.
      · las pruebas se contaban por mensaje: la misma llave guardada dos veces (#366 y #409, 27/09) daba dos. Ahora
        cuentan por servidor y día.
      · la bandera de una fila nueva salía de la inscripción sin mirar si es de la Liga («Shisui 🇯🇵»). Ahora sólo
        una bandera de la Liga (`liga`), como en `por_discord()`; si no, entra sin país y lo completa autoverificar.
    """
    fila_de = collections.defaultdict(set)        # cuenta -> nombres reales de su fila
    cuenta_de, como_figura, sin_cuenta, pais_de = {}, {}, set(), {}
    for r in lista or ():
        k = real_de(r.get('raw') or r.get('full') or '')
        if not k:
            continue
        como_figura.setdefault(k, r.get('raw') or r.get('full'))
        did = str(r.get('discord_id') or '').strip()
        if did:
            fila_de[did].add(k)
            cuenta_de.setdefault(k, did)
            pais_de.setdefault(did, r.get('pais') or '')
        else:
            sin_cuenta.add(k)
    # 🔑 R2: cada inscripción con su bandera, y la bandera que cada cuenta escribe SOLA (la suya)
    flags_i = collections.defaultdict(list)                                  # (cuenta, nombre) -> [(sv, día, {iso})]
    solas_b = collections.defaultdict(set)                                   # cuenta -> {iso}
    for x in inscripciones or ():
        did, t = str(x.get('discord_id') or ''), str(x.get('texto') or '').strip()
        if did.isdigit() and _UNA_BANDERA.fullmatch(t):
            solas_b[did].add(_iso(t))
    sin_cuenta -= set(cuenta_de)
    pruebas = collections.defaultdict(lambda: collections.defaultdict(set))   # cuenta -> nombre -> {(tipo, sv, día)}
    como = collections.defaultdict(lambda: collections.defaultdict(set))      # cuenta -> nombre -> {cómo lo escribió}
    banderas = collections.defaultdict(set)                                   # (cuenta, nombre) -> {iso}
    usado = collections.defaultdict(set)                                      # nombre -> {cuentas}
    for x in inscripciones or ():
        did, t = str(x.get('discord_id') or ''), str(x.get('texto') or '')
        if not did.isdigit() or '(' in t:
            continue
        ns = _nombres_insc(t)
        if len(ns) != 1:
            continue
        k = real_de(ns[0])
        if len(k) < 2:
            continue
        pruebas[did][k].add(('i', str(x.get('servidor') or ''), str(x.get('cuando') or '')[:10]))
        flags_i[(did, k)].append((str(x.get('servidor') or ''), str(x.get('cuando') or '')[:10],
                                  {_iso(b) for b in _BANDERA.findall(t)}))
        como[did][k].add(_sin_bandera(t).strip()[:40])
        usado[k].add(did)
        banderas[(did, k)].update(_iso(b) for b in _BANDERA.findall(t))
    for ev, n, did in menciones or ():
        k, did = real_de(n), str(did or '')
        if len(k) < 2 or not did.isdigit():
            continue
        # la clave del evento es «nombre|SV|DD/MM»: la misma llave guardada con dos nombres cuenta una vez
        partes = str(ev).split('|')
        pruebas[did][k].add(('m', partes[1] if len(partes) > 2 else '', partes[-1]))
        como[did][k].add(_sin_bandera(n).strip()[:40])
        usado[k].add(did)
    # ⚠️ POR PERSONA: «¿Ckl es Hinjkybesuk?» ya pregunta «¿Ckl es BNA?» si Hinjkybesuk es BNA (14/10/2026)
    ya = {frozenset((real_de(a), real_de(b))) for a, b in preguntados or ()}
    out = {'unir': [], 'enganchar': [], 'preguntar': []}
    for did in sorted(pruebas):
        por = pruebas[did]
        propios = fila_de.get(did, set())
        otros = {k for k in por if k not in propios}         # TODOS los nombres que usa además del suyo
        for k in sorted(otros):
            if k not in con_puntos or k in fuera:
                continue                                     # sin puntos aparte no hay nada partido
            if cuenta_de.get(k) not in (None, did) or usado[k] - {did}:
                # es la fila de otra cuenta, o lo usó otra. 🪪 La de otra cuenta no se une acá, pero tampoco se pierde:
                # si se repite, la pregunta «¿son la misma persona?» `se_anota_como_otra()` (Abraham y Mc arepa)
                continue
            n, a = len(por[k]), con_puntos[k]
            visto = sorted(como[did][k])
            equipo = bool(_EQUIPO_RE.search(a)) or es_equipo(a)
            unico = otros == {k}
            if propios:
                real = sorted(propios)[0]
                b = como_figura.get(real, real)
                # ⚠️ «JUGARON EL MISMO EVENTO» SE QUEDA, aunque frene a «0223» → Geoka: en TORNEO CLANDESTINO V.2 (#628,
                # FFA, 12/11/2026) es el mismo equipo en cuartos y en la semi, no dos personas. La auditoría del 19/11
                # propuso sacarlo y se midió el 20/11 sobre los datos del ciclo: frena 7 pares y, mirados por lado
                # (el mismo lado, rivales o la misma ronda), sólo «0223» → Geoka no se cruza; los otros 6 juegan la misma
                # ronda. Sin el freno no se une ni se engancha nadie: sale UNA pregunta más, «¿TheOg es OG?», con una
                # prueba y jugando la misma ronda del #571. Por lado no cambia nada: «¿0223 es Geoka?» ya está
                # preguntada, y R2 no la contesta porque esa cuenta se anota con 🇧🇧 y Geoka es 🇦🇷. Se gana cero y se
                # toca una condición que Dlx aprobó el 06/10
                if son_distintos(a, b) or any(juegan.get(k, set()) & juegan.get(r, set()) for r in propios):
                    continue                                 # marcados distintos, o jugaron el mismo evento
                par = frozenset((real_de(a), real_de(b)))
                juega = any(r in con_puntos or juegan.get(r) for r in propios)
                x = {'alias': a, 'real': b, 'did': did, 'pruebas': n, 'como': visto}
                # 🔑 R2: varios nombres, pero cada prueba firmada por su cuenta y con su bandera, y sin rol de staff
                r2 = None
                # ⚠️ 3 LETRAS O MÁS: «nadie más usa ese nombre» sale de los apodos de Discord, que sólo guardan de 3
                # (`_apodos()`), así que con 2 daba siempre «nadie»
                if con_rol is not None and not equipo and len(propios) == 1 and len(k) >= 3:
                    deja = {(iso_de or (lambda _p: ''))(pais_de.get(did))} | solas_b.get(did, set())
                    validas = {(sv_, d_) for sv_, d_, fl in flags_i.get((did, k), []) if fl <= deja}
                    svs_v = sorted({sv_ for sv_, _d in validas})
                    if (len(validas) >= DOS_PRUEBAS and not any(con_rol(did, sv_) for sv_ in svs_v)
                            and not (set(cuentas_con_nombre(k) or ()) - {did})):
                        r2 = dict(x, regla='R2', pruebas=len(validas), svs=svs_v, preguntado=par in ya)
                if par in ya:
                    if r2:
                        out['unir'].append(r2)               # R2 contesta la pregunta que ya estaba
                    continue                                 # ya está preguntado: lo contesta Dlx
                if (n >= DOS_PRUEBAS and unico and not equipo and len(propios) == 1
                        and (juega or _se_parecen(a, b))):
                    out['unir'].append(x)
                elif r2:
                    # `si_no`: lo que se hacía antes de R2, si R2 no puede actuar (`una_cuenta_dos_nombres()`)
                    out['unir'].append(dict(r2, si_no='preguntar' if n >= DOS_PRUEBAS or _se_parecen(a, b) else None))
                elif n >= DOS_PRUEBAS or _se_parecen(a, b):
                    out['preguntar'].append(x)
            elif n >= DOS_PRUEBAS and unico and not equipo and en_la_liga(did):
                cc = {c for c in banderas.get((did, k)) or () if liga is None or c in liga}
                out['enganchar'].append({'nombre': como_figura.get(k) or a, 'did': did, 'pruebas': n,
                                         'fila': k in sin_cuenta, 'como': visto,
                                         'cc': next(iter(cc)) if len(cc) == 1 else ''})
    return out


def _dos_datos():
    """`(real_de, con_puntos, juegan, akas)` de esta corrida, para `una_cuenta_dos_nombres()` y `cierres_solos()`."""
    import construir_akas as AK
    akas = AK.cargar() or {}
    alias = {norm(_sin_bandera(a)): norm(_sin_bandera(b)) for a, b in (akas.get('alias') or {}).items()}
    # 🔑 y los que R2 unió en esta corrida: la hoja AKAs se rearma después, y sin esto «¿Ckl es Hinjkybesuk?» esperaba
    # una corrida más aunque «Ckl» ya fuera BNA
    alias.update(_ALIAS_EXTRA)

    def real_de(n):
        k, vistos = norm(_sin_bandera(n)), set()
        while k in alias and k not in vistos:
            vistos.add(k)
            k = alias[k]
        return k

    con_puntos = {}
    for r in _datos('temporada_pool') or []:
        if (r.get('pts') or 0) > 0 and r.get('raw'):
            con_puntos.setdefault(real_de(r['raw']), r['raw'])
    juegan = {}
    ll = _datos('llaves_t1') or {}
    for x in (ll.values() if isinstance(ll, dict) else ll):
        if isinstance(x, dict):
            for f in x.get('tabla') or ():
                juegan.setdefault(real_de(f[0]), set()).add(x.get('n'))
    return real_de, con_puntos, juegan, akas


def _persona_de(real_de):
    """`f(nombre) -> la persona`, normalizada: `real_de` si lo hay; si no, el nombre normalizado."""
    return (lambda n: real_de(n) or norm(_sin_bandera(n))) if real_de else (lambda n: norm(_sin_bandera(n)))


def filtrar_r2(unir, preguntas, resp, no, no_pares, dlx_nombres, dlx_pares, real_de=None):
    """🔑 R2: `(unir, de_vuelta, rel)`. Pura. De lo que `dos_nombres()` quiere unir, las de R2 se quedan sólo si tienen
    alguna pregunta ABIERTA y SIN CONTESTAR que contestar (`rel[id(x)]`) y nada las frena: una respuesta de Dlx sin
    aplicar (`resp`) a cualquier pregunta de ese nombre o ese par, una fila que él ya resolvió (`dlx_nombres`,
    `dlx_pares`), una pregunta deshecha (`no`) o el par deshecho alguna vez (`no_pares`). Las que no, `de_vuelta` si
    antes de R2 se preguntaban (`si_no`). Las que no son de R2 pasan tal cual.

    🔴 POR PERSONA, NO POR NOMBRE (la tercera revisión, 14/10/2026): en el Sheet están «Ckl → BNA» y «Ckl →
    Hinjkybesuk», y AKAs dice Hinjkybesuk → BNA. Un «Es otra persona» de Dlx a la de Hinjkybesuk es un «Ckl no es BNA»,
    y comparando los nombres escritos R2 igual escribía Ckl → BNA. Los dos lados pasan por `real_de`."""
    per = _persona_de(real_de)
    no_per = {frozenset((per(a), per(b))) for a, b in no_pares or ()}
    rel, sigue, de_vuelta = {}, [], []
    for x in unir:
        if x.get('regla') != 'R2':
            sigue.append(x)
            continue
        ka, kr = norm(_sin_bandera(x['alias'])), norm(_sin_bandera(x['real']))
        par = frozenset((per(x['alias']), per(x['real'])))
        todas = _preguntas_de_alias(preguntas, x['alias'], x['real'], real_de)
        frena = ((ka, kr) in no_pares or par in no_per or ka in dlx_nombres or per(x['alias']) in dlx_nombres
                 or par in dlx_pares or any(q['id'] in no or q['id'] in resp for q in todas))
        abiertas = [q for q in todas if q['id'] not in no and q['id'] not in resp]
        if frena or not abiertas:
            if x.get('si_no') == 'preguntar':
                de_vuelta.append(x)
            continue
        rel[id(x)] = abiertas
        sigue.append(x)
    return sigue, de_vuelta, rel


def una_cuenta_dos_nombres(dry=True, preguntas=(), respuestas=None, hechas=()):
    """👥 `dos_nombres()` con los datos de la corrida, y lo hace: los alias, las cuentas y las preguntas.

    `preguntas` son las abiertas de ✅ Decidir, contestadas o no: un par que ya está preguntado no se une solo aunque
    lleguen más pruebas —la respuesta es de Dlx—. `respuestas`: lo que Dlx contestó y todavía no se aplicó; `hechas`:
    las filas de `Pendientes` que ya resolvió él (`_abiertas_de_pendientes()`).

    🔑 R2 SÓLO CONTESTA PREGUNTAS ABIERTAS Y SIN CONTESTAR, siempre por `resolver_solo()` —se ve en el Dashboard y se
    puede deshacer— y escribiendo el alias ANTES de cerrarlas. No actúa si Dlx ya dijo algo de ese nombre o ese par
    (una respuesta sin aplicar, una fila que resolvió él) ni si deshizo esa unión alguna vez (`pares_deshechos()`, para
    siempre). Sin pregunta abierta, o frenada, hace lo de antes de R2 (`si_no`: preguntar «¿X es Y?»), y esa pregunta la
    contesta R2 en la corrida siguiente. (La revisión del 14/10/2026: R2 unía pisando un «Es otra persona» de Dlx sin
    aplicar, y lo que unía sin pregunta no se veía ni se podía deshacer.)"""
    import construir_akas as AK
    real_de, con_puntos, juegan, akas = _dos_datos()
    ident = (_datos('identidad_llaves') or {}).get('eventos') or {}
    menciones = [(ev, n, d) for ev, v in ident.items() for n, d in ((v or {}).get('menciones') or {}).items()]
    svs = _datos('servidores_de') or {}
    try:
        from padron_t1 import PAIS_ISO
        liga = set(PAIS_ISO.values())
    except Exception:                                    # noqa: BLE001
        liga = set()
    try:
        import pendientes as _PE
        es_equipo = _PE._es_equipo_con_nombre
    except Exception:                                    # noqa: BLE001
        es_equipo = lambda n: False                      # noqa: E731
    preguntados = [_DOS_RE.match(p['detalle']).groups()[:2] for p in preguntas or ()
                   if p.get('tipo') == 'Alias posible' and _DOS_RE.match(p.get('detalle') or '')]
    # 🔑 R2: el rol de staff (`llaves_a_entrada.con_rol()`, el mismo de las llaves de broma), el país de la Lista y las
    # cuentas de Discord que se llaman así
    try:
        if os.path.join(BASE, 'bot') not in sys.path:
            sys.path.append(os.path.join(BASE, 'bot'))
        import llaves_a_entrada as _LAE
        _rol = lambda did, sv: _LAE.con_rol(did, sv)    # noqa: E731
    except Exception:                                    # noqa: BLE001
        _rol = None
    try:
        from padron_t1 import PAIS_ISO as _PI
    except Exception:                                    # noqa: BLE001
        _PI = {}
    # ⚠️ R2 (14/10/2026): SIN EL CACHÉ DE APODOS NO SE SABE SI OTRA CUENTA SE LLAMA ASÍ, y «nadie más usa ese nombre»
    # daba siempre que no. Sin él, R2 no corre
    r2_ok = _rol is not None and os.path.exists(APODOS)
    # ⚠️ «otra persona» POR PERSONA (`_distintos_persona()`): «Ckl no es Hinjkybesuk» frena también Ckl → BNA
    r = dos_nombres((_datos('anuncios') or {}).get('inscripciones') or [], menciones, _datos('padron') or [],
                    con_puntos, juegan, real_de,
                    son_distintos=lambda a, b: AK.son_distintos(a, b, akas) or _distintos_persona(a, b, akas, real_de),
                    fuera=no_rankear(), en_la_liga=lambda did: bool(_servidores_de(did, svs)),
                    preguntados=preguntados, liga=liga or None, es_equipo=es_equipo,
                    con_rol=_rol if r2_ok else None, iso_de=lambda pais: _PI.get(pais) or '',
                    cuentas_con_nombre=lambda k: set(_apodos().get(k) or ()))
    # 🔑 R2: QUÉ LA FRENA y a qué pregunta contesta. Lo que no puede contestar vuelve a lo de antes (`si_no`)
    resp = respuestas or {}
    r['unir'], de_vuelta, rel = filtrar_r2(r['unir'], preguntas, resp, deshechas(), pares_deshechos(),
                                           *_lo_que_dlx_contesto(preguntas, resp, hechas, real_de), real_de=real_de)
    r['preguntar'] = r['preguntar'] + de_vuelta
    # lo que pasa del tope no se hace solo: se pregunta
    unir, eng = r['unir'][:TOPE_DOS], r['enganchar'][:TOPE_DOS]
    preg = r['preguntar'] + r['unir'][TOPE_DOS:]
    if not (unir or eng or preg):
        return r
    print('\n   👥 una cuenta, dos nombres: %d se unen · %d con su cuenta · %d a ✅ Decidir'
          % (len(unir), len(eng), len(preg)))
    for x in unir:
        print('      unir: %s -> %s (%d prueba(s))%s' % (x['alias'], x['real'], x['pruebas'],
                                                        ' [R2]' if x.get('regla') == 'R2' else ''))
    for x in eng:
        print('      cuenta: %s <- %s (%d prueba(s)%s)' % (x['nombre'], x['did'], x['pruebas'],
                                                        '' if x['fila'] else ', fila nueva'))
    for x in preg:
        print('      pregunta: ¿%s es %s? (%d prueba(s))' % (x['alias'], x['real'], x['pruebas']))

    r2s = [x for x in unir if x.get('regla') == 'R2' and rel.get(id(x))]

    def contestar_r2():
        # 🤖 R2: las preguntas que ya estaban («¿Ckl es BNA?», «¿quién es JB?») se contestan, con la prueba. ⚠️ TODAS
        # llevan el alias que se escribió: «Deshacer» cualquiera de ellas lo saca y reabre las otras (`deshacer()`)
        ids = set()
        for x in r2s:
            porque = ('«%s» se anotó %d vez/veces sola desde la cuenta de %s (%s, en %s) y %s no jugó esos eventos con '
                      'su nombre; nadie más usa ese nombre y %s no es organizador, staff, host ni socio ahí'
                      % (x['alias'], x['pruebas'], x['real'], ', '.join('«%s»' % c for c in x['como'][:3]),
                         ', '.join(x.get('svs') or []), x['real'], x['real']))
            for q in rel[id(x)]:
                if resolver_solo(q, MISMA if q['tipo'] == 'Alias posible' else 'Es %s' % x['real'], 'R2', porque,
                                 escribio={'alias': [x['alias'], x['real']]}):
                    ids.add(q['id'])
        return ids

    def unidos(filas):
        # recién con el alias escrito: el resto de la corrida ya lo ve (`_dos_datos()`), y lo que `cierres_solos()`
        # cierre gracias a él queda atado a esta unión (`_UNION_DE`)
        for x in r2s:
            k = (norm(_sin_bandera(x['alias'])), norm(_sin_bandera(x['real'])))
            _ALIAS_EXTRA[k[0]] = k[1]
            _UNION_DE[k[0]] = dict({'alias': [x['alias'], x['real']]},
                                   **({'filas': sorted(set(filas[k]))} if (filas or {}).get(k) else {}))
    ids = contestar_r2()
    if dry:
        unidos({})
        return r
    # 🔴 PRIMERO SE ESCRIBE, DESPUÉS SE CIERRA (como `por_discord()` y `tipeos()`): si la hoja AKAs falla, las
    # preguntas quedan abiertas en vez de cerradas sin alias. 📝 Y ANTES DE ESCRIBIR, ANOTADO (`anotar_pendientes()`)
    anotar_pendientes(ids, dry=False)
    filas = {}
    if unir:
        try:
            filas = _agregar_akas([[x['alias'], x['real'], ''] for x in unir], [])
        except Exception:
            retirar_pendientes(ids, dry=False)
            raise
        poner_filas_aka(ids, filas, dry=False)
    unidos(filas)
    con_fila = [(x['nombre'], x['did']) for x in eng if x['fila']]
    if con_fila:
        for did, err in (_poner_ids(con_fila) or {}).items():
            print('      ⚠️ %s: %s' % (did, err))
    nuevas = [(x['nombre'], x['cc'], x['did'], 'alta automática · una cuenta, dos nombres · %d prueba(s) · %s'
               % (x['pruebas'], _ahora_et())) for x in eng if not x['fila']]
    if nuevas:
        import lista_raperos as LR
        LR.agregar_varios(nuevas, aplicar=True)
    if preg:
        import pendientes as PE
        # 🔎 cómo se anotó de verdad: la cuenta de Pcyka escribió «CyK», que en el ranking es «Crack and Krank»
        PE.anotar_varios([('Alias posible', DOS_ORIGEN,
                           'DOS NOMBRES: «%s» → «%s» · cuenta %s' % (x['alias'], x['real'], x['did']),
                           '%d prueba(s) · se anotó como %s' % (x['pruebas'], ', '.join('«%s»' % c for c in x['como'][:3])))
                          for x in preg])
    return r


# ── 👥 dos cuentas, una persona ─────────────────────────────────────────

#: la pregunta de `dos_cuentas()` (tipo `Alias posible`): alias → real, la cuenta del alias y la del real
_DOS_C_RE = re.compile(r'^DOS CUENTAS: «(.+?)» → «(.+?)» · cuentas (\d+) y (\d+)')
DOS_C_ORIGEN = 'el ciclo · dos cuentas, una persona'
#: la pregunta de `duplicados_corrida()`: el que entró después, su nombre, servidor y fecha, el original y su nombre
_DUP_RE = re.compile(r'^DUPLICADO: #(\d+) «(.*?)» · (\S+) · (\S+) = #(\d+) «(.*?)» · (\d+) de (\d+)')
DUP_ORIGEN = 'el ciclo · el mismo evento, dos veces'
SACAR_DUP = 'Sí, es el mismo: sacar el #'
NO_DUP = 'No, son eventos distintos'
#: ⚖️ las respuestas de «Dos llaves»: cuál de las dos se carga (`llave_elegida()`)
LLAVE_ORG = 'Vale la del organizador'
LLAVE_VER = 'Vale la de #veredictos'


def dos_cuentas(lista, con_puntos, juegan, real_de, son_distintos=lambda a, b: False, preguntados=()):
    """👥 DOS CUENTAS, UNA PERSONA: `[{alias, real, did_alias, did_real}]` para preguntar en ✅ Decidir. Pura.

    🔑 Dlx, 07/10/2026: *«riferian es erian… el bot no detectó que erian se inscribió así o que le inscribieron
    así… asegurate que el bot detecte bien las cosas»*, y de la cuenta, *«sí, esa es su otra cuenta»*. Riferian
    tenía su propia fila con su propia cuenta (@_5thofnovember, «Riferian (uma cryu)» en Urban), así que
    `dos_nombres()` —que busca UNA cuenta con dos nombres— no podía verlo: eran dos cuentas.

    Se pregunta, NUNCA se une solo: dos cuentas las decide Dlx (`lista_raperos.py` tampoco fusiona dos IDs). Pide todo:
    las dos filas con cuenta, cuentas distintas, el MISMO país, un nombre dentro del otro (el corto de 4 letras o
    más: «Erian» en «Riferian») o casi iguales, los dos con puntos —si no, no hay nada partido— y que NUNCA hayan
    jugado el mismo evento. Ni marcados distintos ni ya preguntados. El alias es el que tiene menos eventos.
    """
    filas = []
    for r in lista or ():
        did = str(r.get('discord_id') or '').strip()
        k = real_de(r.get('raw') or r.get('full') or '')
        if did.isdigit() and k and k in con_puntos and juegan.get(k):
            filas.append((k, did, norm(_sin_bandera(str(r.get('pais') or ''))), r.get('raw') or r.get('full')))
    ya = {frozenset((norm(_sin_bandera(a)), norm(_sin_bandera(b)))) for a, b in preguntados or ()}
    out, vistos = [], set()
    for i, (ka, da, pa, na) in enumerate(filas):
        for kb, db, pb, nb in filas[i + 1:]:
            if ka == kb or da == db or not pa or pa != pb:
                continue
            corto, largo = sorted((ka, kb), key=len)
            if not ((len(corto) >= 4 and corto in largo)
                    or difflib.SequenceMatcher(None, ka, kb).ratio() >= 0.85):
                continue
            if juegan.get(ka, set()) & juegan.get(kb, set()):
                continue                                     # jugaron el mismo evento: son dos
            if son_distintos(na, nb) or frozenset((ka, kb)) in ya or frozenset((ka, kb)) in vistos:
                continue
            vistos.add(frozenset((ka, kb)))
            (al, dal), (re_, dre) = sorted(((na, da), (nb, db)), key=lambda x: len(juegan.get(real_de(x[0]), ())))
            out.append({'alias': al, 'real': re_, 'did_alias': dal, 'did_real': dre})
    return out


# ── 🪪 dos filas, una persona: la cuenta que se anota con el nombre de otra fila ──

#: 🪪 cuántas veces —en servidores o días distintos— la cuenta de una fila tiene que anotarse con el nombre de OTRA fila
#: que ya tiene su propia cuenta para preguntar «¿son la misma persona?» (la auditoría de los lectores, punto 17).
#: ⚠️ POR SERVIDOR Y DÍA, NO POR MENSAJE, como `dos_nombres()`: la cuenta de DARK ANGEL escribió «infected» tres veces en
#: FFA el 03/11 en hora y media, y eso es una prueba, no tres
JUNTAR_VECES = 3
JUNTAR_ORIGEN = 'el ciclo · dos filas, una persona'
#: 🪪 cómo termina el detalle de esa pregunta: qué cuenta se anotó como quién. ⚠️ SIN LAS VECES: el detalle es la clave de
#: la fila en `Pendientes` (`pendientes.anotar_varios()`), y con un número adentro cada inscripción nueva escribiría la
#: misma pregunta otra vez. Las veces van en las pistas, contadas en cada corrida (`_pistas_juntar()`)
_SE_ANOTA_RE = re.compile(r' · la cuenta de «(.+?)» se anota como «(.+?)»$')


def _dia_et(ms):
    """`'AAAA-MM-DD'` en hora del este de una hora en ms UTC, o `''`."""
    if ms is None:
        return ''
    t = datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        return t.astimezone(ZoneInfo('America/New_York')).strftime('%Y-%m-%d')
    except Exception:                                    # noqa: BLE001
        return (t - datetime.timedelta(hours=4)).strftime('%Y-%m-%d')


def anotaciones_de(hist, inscripciones):
    """📜 `[(mensaje, servidor, cuenta, nombre normalizado, {iso}, día ET)]`: cada inscripción de UN nombre, una vez. Pura.

    `hist` son las filas de `datos/inscritos_hist.json` —lo único que sobrevive a los canales que los organizadores
    vacían— y `inscripciones` las de `datos/anuncios.json` que todavía no pasaron ahí; el mismo mensaje en los dos cuenta
    una vez. El día sale del id del mensaje (`_ms_de_mensaje()`). En `anuncios.json` se saltan las que traen una nota
    entre paréntesis («Jr (me pidió que lo inscriba)» es para otro) y las de varios nombres.

    ⚠️ EL HISTORIAL NO LAS GUARDA ASÍ, Y ESTO DECÍA QUE SÍ (revisión del punto 17, 20/11/2026): las parejas no entran
    (`bot/autoidentificar.fila_hist()`), pero a la que trae una nota `identificar.nombre_de_mensaje()` le saca el «(…)» y
    guarda el nombre. O sea que la misma inscripción «para otro» cuenta si ya pasó al historial y se salta si todavía
    está sólo en `anuncios.json`. No se puede igualar desde acá —el historial ya no tiene la nota—; queda dicho."""
    out, vistos = [], set()
    for f in hist or ():
        if len(f) >= 4 and str(f[2]).isdigit() and f[3] and str(f[0]) not in vistos:
            vistos.add(str(f[0]))
            b = str(f[4]) if len(f) > 4 and f[4] else ''
            out.append((str(f[0]), str(f[1] or ''), str(f[2]), str(f[3]),
                        frozenset(b[i:i + 2] for i in range(0, len(b) - 1, 2)), _dia_et(_ms_de_mensaje(f[0]))))
    for i, x in enumerate(inscripciones or ()):
        m, t, did = str(x.get('msg_id') or ''), str(x.get('texto') or ''), str(x.get('discord_id') or '')
        if (m and m in vistos) or '(' in t or not did.isdigit():
            continue
        ns = _nombres_insc(t)
        if len(ns) != 1:
            continue
        vistos.add(m)
        out.append((m or 'a%d' % i, str(x.get('servidor') or ''), did, ns[0],
                    frozenset(_iso(b) for b in _BANDERA.findall(t)),
                    _dia_et(_ms_de_mensaje(m)) or str(x.get('cuando') or '')[:10]))
    return out


def _anotaciones():
    """`anotaciones_de()` con los datos de la corrida, armado una vez."""
    if 'anotaciones' not in _DATOS:
        _DATOS['anotaciones'] = anotaciones_de((_datos('inscritos_hist') or {}).get('filas') or [],
                                               (_datos('anuncios') or {}).get('inscripciones') or [])
    return _DATOS['anotaciones']


def anotado_por(anotaciones, real_de):
    """`({cuenta: {persona: {(servidor, día)}}}, {(cuenta, persona): Counter(iso)}, {(cuenta, persona): Counter(nombre)})`:
    con qué nombres se anotó cada cuenta, ya pasados por los AKAs (`real_de`), con qué banderas y cómo los escribió
    («infected» es Infecte). Pura."""
    por = collections.defaultdict(lambda: collections.defaultdict(set))
    banderas = collections.defaultdict(collections.Counter)
    formas = collections.defaultdict(collections.Counter)
    for _m, sv, did, n, isos, dia in anotaciones or ():
        k = real_de(n)
        if len(k) < 2:
            continue
        por[did][k].add((sv, dia))
        banderas[(did, k)].update(isos)
        formas[(did, k)][n] += 1
    return por, banderas, formas


def se_anota_como_otra(lista, anotaciones, con_puntos, juegan, real_de, son_distintos=lambda a, b: False,
                       preguntados=(), con_rol=lambda did, sv: False):
    """🪪 DOS FILAS, UNA PERSONA: la cuenta de una fila que se anota con el nombre de OTRA fila que tiene su propia cuenta.
    `[{alias, real, did_alias, did_real, quien, como, did, veces, svs, propio}]` para preguntar «Juntar filas» en
    ✅ Decidir. Pura. NUNCA JUNTA NADA SOLA: dos cuentas las decide Dlx, como en `dos_cuentas()`.

    🔑 La auditoría de los lectores (punto 17, 19/11/2026). La cuenta de la fila «Abraham 🇻🇪» (1489469731168845894) se
    anotó 6 de 6 veces como «mcarepa»: en la #611 (FDS, 29/09) escribió «mcarepa» quince minutos antes de la llave, y la
    llave lo pone «Abraham», subcampeón con 6.250. Abraham juega hasta el 14/10 y Mc arepa —otra fila, con otra cuenta—
    desde el 21/10, los dos 🇻🇪 y nunca en la misma llave: 18.925 puntos aparte de los 72.437 de Mc arepa. Y la de
    «DARK ANGEL 🇨🇴» se anotó una vez «Dark Angel» y siete «Infected», que es Infecte, con otra cuenta. Es lo mismo que
    Volg y Rodas (6.29, 17/11): la cuenta de la fila Volg se anotó «volg» una vez y «roda» 29.

    Nadie lo veía porque los dos caminos que miran esto se lo saltan a propósito: `dos_nombres()` deja pasar el nombre de
    una fila que tiene otra cuenta (puede ser alguien anotando a un amigo) y `_se_anoto_como()` mira sólo filas SIN
    cuenta. Las dos cosas siguen bien para unir sola; para PREGUNTAR, alcanza con esto:
      · la cuenta es la de UNA fila de la Lista (su Discord ID) y se anotó `JUNTAR_VECES` o más —servidores o días
        distintos— con el nombre de otra fila, que tiene en la Lista OTRO Discord ID;
      · las dos suman puntos y NUNCA jugaron el mismo evento (si no, son dos, o no hay nada partido);
      · los nombres NO se parecen (`_se_parecen()`): «.SosaATR» anotándose «sosa» o «Number VE» anotándose «number» son
        homónimos que escriben su propio nombre, y ésos los pregunta `dos_cuentas()`, con el mismo país;
      · ni marcados distintos en AKAs (`son_distintos`: Kochi y Kochi2011, Dlx, 12/11) ni ya preguntados;
      · 👥 NI LA DE QUIEN ANOTA A OTROS (revisión del punto 17, 20/11/2026), la regla que `_inscritos()` ya tenía: si la
        cuenta se anota con su propio nombre tantas veces o más que como la otra (`propio >= veces`), o todas sus
        inscripciones con ese nombre son en servidores donde tiene rol (`con_rol`). Simon y Mito: la cuenta de Mito se
        anotó «mito» 70 veces y «simon» 4, y Simon tiene su propia cuenta; El Wachin y Mosquitrap: las 6 en ACAD, donde
        esa cuenta es staff y anotó 6 nombres distintos. Con el botón de siempre, los 2.062 y 12.975 puntos y la cuenta
        verificada de Simon y de El Wachin pasaban a Mito y a Mosquitrap.

    ⚠️ SIN EL PAÍS NI LAS BANDERAS COMO TRABA. Volg era 🇵🇦 en la Lista, Rodas 🇵🇷, y sus «roda» llevaban 🇵🇦, 🇦🇷 o 🇦🇸:
    con cualquiera de las dos trabas, el caso que la motivó no salía. Van a las pistas, con el rol de staff
    (`_pistas_juntar()`), y Dlx contesta con un toque.

    📏 Medido el 20/11/2026 sobre las 6.656 inscripciones de un nombre (`inscritos_hist` más `anuncios`, 659 cuentas):
    5 preguntas. Las dos del informe —Abraham y Mc arepa (6 veces), DARK ANGEL e Infecte (4)— y tres más: Simon y Mito
    (4, con 🇺🇸 y 🇸🇪), El Wachin y Mosquitrap (6, todas en ACAD, donde esa cuenta es staff) y El Hombre Eyau y Senticide
    (4). Con la Lista de antes de la 6.29 (17/11, 8:29 PM ET) sale además Volg y Rodas (24). No salen los homónimos que
    escriben su nombre: Number VE como «number», .SosaATR como «sosa», Carlosss, AbrahamH, Kochi2011…

    El alias es la fila con menos eventos, como en `dos_cuentas()`; empatadas, la de la cuenta que se anota como la otra.
    Contestar «Juntar» hace lo de «dos cuentas, una persona» (`interpretar()`): el nombre pasa a ser alias, la cuenta de
    la Lista sigue siendo la del real, y la del alias pasa a ser su otra cuenta (`cuentas` de `akas_a_mano.json`).
    """
    fila_de = collections.defaultdict(set)              # cuenta -> personas cuya fila tiene ese Discord ID
    cuenta_de, como = {}, {}
    for r in lista or ():
        k = real_de(r.get('raw') or r.get('full') or '')
        if not k:
            continue
        como.setdefault(k, r.get('raw') or r.get('full'))
        did = str(r.get('discord_id') or '').strip()
        if did.isdigit():
            fila_de[did].add(k)
            cuenta_de.setdefault(k, did)
    # ⚠️ LAS OTRAS CUENTAS (`akas_a_mano.cuentas`) NO CUENTAN COMO FILA: la de Volg era a la vez el ID de su fila y la otra
    # cuenta de Rodas, y justo eso es lo que hay que preguntar
    por = anotado_por([x for x in anotaciones or () if x[2] in fila_de], real_de)[0]
    ya = {frozenset((real_de(a), real_de(b))) for a, b in preguntados or ()}
    out, vistos = [], set()
    for did in sorted(por):
        propios = fila_de[did]
        if len(propios) != 1:
            continue                                     # una cuenta en dos filas: eso es otra pregunta
        a = next(iter(propios))
        for k in sorted(por[did]):
            if k == a or k not in como or cuenta_de.get(k) in (None, did):
                continue                                 # su propio nombre, o una fila sin otra cuenta
            veces = len(por[did][k])
            if veces < JUNTAR_VECES or _se_parecen(como[a], como[k]):
                continue
            # 👥 quien anota a otros: se anota con su nombre tanto o más, o sólo donde es staff
            if len(por[did].get(a) or ()) >= veces or all(con_rol(did, sv) for sv, _d in por[did][k]):
                continue
            if not (a in con_puntos and k in con_puntos and juegan.get(a) and juegan.get(k)):
                continue                                 # sin puntos de los dos lados no hay nada partido
            if juegan[a] & juegan[k]:
                continue                                 # jugaron el mismo evento: son dos
            par = frozenset((a, k))
            if par in ya or par in vistos or son_distintos(como[a], como[k]):
                continue
            vistos.add(par)
            al, re_ = (k, a) if len(juegan[k]) < len(juegan[a]) else (a, k)
            out.append({'alias': como[al], 'real': como[re_], 'did_alias': cuenta_de[al], 'did_real': cuenta_de[re_],
                        'quien': como[a], 'como': como[k], 'did': did, 'veces': veces,
                        'svs': sorted({sv for sv, _d in por[did][k] if sv}), 'propio': len(por[did].get(a) or ())})
    return out


def detalle_juntar(x):
    """El detalle de la pregunta de `se_anota_como_otra()`: el de `dos_cuentas()` (`_DOS_C_RE`) y quién se anota como
    quién (`_SE_ANOTA_RE`). Así `interpretar()`, `cierres_solos()` y lo que Dlx ya contestó la leen como «dos cuentas»."""
    return 'DOS CUENTAS: «%s» → «%s» · cuentas %s y %s · la cuenta de «%s» se anota como «%s»' % (
        x['alias'], x['real'], x['did_alias'], x['did_real'], x['quien'], x['como'])


def _datos_juntar():
    """`(real_de, por, banderas, formas)` de las inscripciones de esta corrida (`anotado_por()`), armado una vez: lo piden
    la pregunta y las pistas de cada «dos filas, una persona»."""
    try:
        real_de = _DATOS['dos_pistas'][0] if 'dos_pistas' in _DATOS else _DATOS.setdefault('dos_pistas', _dos_datos())[0]
    except Exception:                                    # noqa: BLE001
        real_de = lambda n: norm(_sin_bandera(n))      # noqa: E731
    if 'por_pistas' not in _DATOS:
        _DATOS['por_pistas'] = anotado_por(_anotaciones(), real_de)
    return (real_de,) + tuple(_DATOS['por_pistas'])


def cuenta_que_queda(det):
    """🪪 `(alias, su cuenta)` si al juntar las dos filas de una pregunta de `se_anota_como_otra()` la cuenta que tendría
    que quedar en la Lista es LA DEL ALIAS y no la del real; `None` si no (revisión del punto 17, 20/11/2026).

    🔴 EL ÚNICO «SÍ» DEJABA EN LA LISTA UNA CUENTA QUE NO ERA LA DE MC AREPA. La cuenta de la fila «Mc arepa»
    (1528203989152174110) se llama en Discord «🌊 | Revito» y «Revo sanity», se anotó 5 veces como «revo», «revo will» y
    «revo xubaru» y NUNCA como «Mc arepa»; sus inscripciones del 19/10 y el 21/10 en FFA coinciden con los eventos de
    Revo (#490 y #497). La única que se anotó «mcarepa» es la de la fila Abraham (1489469731168845894, 6 de 6). Juntar
    como «dos cuentas» le sacaba a Abraham la cuenta verdadera de Mc arepa y dejaba de principal la de Revo.

    Por eso: si la cuenta del real NUNCA se anotó con su nombre y la del alias SÍ se anotó como el real, la pregunta
    ofrece juntar dejando la cuenta del alias (`JUNTAR_CON`)."""
    m = _DOS_C_RE.match(det or '')
    if not (m and _SE_ANOTA_RE.search(det or '')):
        return None
    alias, real, da, dr = m.groups()
    real_de, por = _datos_juntar()[:2]
    kr = real_de(real)
    if not (por.get(dr) or {}).get(kr) and (por.get(da) or {}).get(kr):
        return alias, da
    return None


def _pts_de(nombre, real_de=None):
    """🪪 Los puntos de la temporada de una persona (`datos/temporada_pool.json`, todas sus filas por AKAs)."""
    rd = real_de or _datos_juntar()[0]
    k = rd(nombre)
    return sum(int(r.get('pts') or 0) for r in _datos('temporada_pool') or [] if r.get('raw') and rd(r['raw']) == k)


def _pistas_juntar(det):
    """🪪 Las pistas de «¿son la misma persona?» de `se_anota_como_otra()`, contadas en esta corrida: cuántas veces y
    dónde se anotó así esa cuenta, con qué banderas, si tiene rol de staff ahí, de qué país es cada fila, y qué otras
    cuentas se anotan con el nombre de la fila cuyos puntos se moverían. ⚠️ En la #521 (14/10) hubo dos «Abraham»
    distintos —AbrahamH se anota «abraham» en DDS y FDS—: no todo lo de esa fila es de Mc arepa, y eso se dice."""
    m, j = _DOS_C_RE.match(det or ''), _SE_ANOTA_RE.search(det or '')
    if not (m and j):
        return []
    alias, real, da, dr = m.groups()
    quien, como = j.groups()
    did = da if norm(_sin_bandera(quien)) == norm(_sin_bandera(alias)) else dr
    real_de, por, banderas, formas = _datos_juntar()
    kq, kc, ka = real_de(quien), real_de(como), real_de(alias)
    veces, svs = len(por.get(did, {}).get(kc) or ()), sorted({sv for sv, _d in por.get(did, {}).get(kc) or () if sv})
    propio = len(por.get(did, {}).get(kq) or ())
    # cómo lo escribió, si no es el nombre de la fila: «infected» por Infecte
    escrito = [n for n, _v in (formas.get((did, kc)) or {}).most_common() if n != norm(_sin_bandera(como))][:3]

    def otros_de(d, *sin):
        """Los otros nombres con que se anotó esa cuenta, como los escribió: «revo» ×5, y cuántos más."""
        xs = sorted(((len(v), k) for k, v in (por.get(d) or {}).items() if k not in sin), reverse=True)
        f = lambda k: ((formas.get((d, k)) or {}) and formas[(d, k)].most_common(1)[0][0]) or k  # noqa: E731
        return ', '.join('«%s» ×%d' % (f(k), v) for v, k in xs[:3]) + (' y %d nombre%s más' % (
            len(xs) - 3, '' if len(xs) == 4 else 's') if len(xs) > 3 else ''), len(xs)
    _o, _no = otros_de(did, kq, kc)
    out = ['🪪 La cuenta de %s se anotó %d %s como «%s»%s%s, y %s con su nombre%s'
           % (_sin_bandera(quien).strip(), veces, 'vez' if veces == 1 else 'veces', _sin_bandera(como).strip(),
              (' (escrito %s)' % ', '.join('«%s»' % n for n in escrito)) if escrito else '',
              (' en %s' % _y(svs)) if svs else '', 'ninguna' if not propio else '%d' % propio,
              ('; anotó también a %s' % _o) if _no else '')]
    # 🪪 Y CÓMO SE ANOTA LA OTRA CUENTA DE LA LISTA (revisión del punto 17, 20/11/2026), que suele ser lo que decide: la
    # de Infecte se anota «infected» 12 veces; la de Mc arepa, «revo», y nunca «Mc arepa»
    for nombre, d in ((alias, da), (real, dr)):
        if d == did:
            continue
        kn = real_de(nombre)
        suyo = len(por.get(d, {}).get(kn) or ())
        _o2, _n2 = otros_de(d, kn)
        if not suyo and not _n2:
            out.append('🪪 La cuenta de %s en la Lista no aparece en ninguna inscripción' % _sin_bandera(nombre).strip())
        elif not suyo:
            out.append('🪪 La cuenta de %s en la Lista nunca se anotó «%s»: se anotó %s'
                       % (_sin_bandera(nombre).strip(), _sin_bandera(nombre).strip(), _o2))
        else:
            out.append('🪪 La cuenta de %s en la Lista se anotó %d %s con su nombre%s'
                       % (_sin_bandera(nombre).strip(), suyo, 'vez' if suyo == 1 else 'veces',
                          ('; y también %s' % _o2) if _n2 else ''))
    bs = banderas.get((did, kc)) or {}
    paises = [(n, _iso_de_real(n)) for n in (quien, como)]
    if bs or any(p for _n, p in paises):
        out.append('🏳️ Banderas que escribió como «%s»: %s · en la Lista, %s' % (
            _sin_bandera(como).strip(),
            ', '.join('%s ×%d' % (''.join(chr(0x1F1E6 + ord(c) - 97) for c in b), v) for b, v in bs.most_common()) or 'ninguna',
            ' y '.join('%s %s' % (_sin_bandera(n).strip(), ''.join(chr(0x1F1E6 + ord(c) - 97) for c in p) if p else 'sin país')
                       for n, p in paises)))
    rol = [sv for sv in svs if _con_rol_en(did, sv)]
    if rol:
        out.append('⚠️ Esa cuenta tiene rol de organizador, staff, host o socio en %s: el staff a veces anota a otros'
                   % _y(rol))
    por_id = _lista_por_id()
    otras = sorted(((len(xs[ka]), d) for d, xs in por.items() if d not in (da, dr) and xs.get(ka)), reverse=True)
    if otras:
        out.append('👥 Otras cuentas también se anotan «%s»: %s. No todo lo de esa fila tiene que ser de la misma persona'
                   % (_sin_bandera(alias).strip(), ', '.join(
                       '%s (%d)' % (por_id.get(d) or (_nombres_de(d) or [d])[0], v) for v, d in otras[:3])))
    return out


def dos_cuentas_corrida(dry=True, preguntas=()):
    """👥 `dos_cuentas()` con los datos de la corrida: lo que encuentra va a ✅ Decidir, nada más."""
    import construir_akas as AK
    real_de, con_puntos, juegan, akas = _dos_datos()
    preguntados = [_DOS_C_RE.match(p['detalle']).groups()[:2] for p in preguntas or ()
                   if p.get('tipo') == 'Alias posible' and _DOS_C_RE.match(p.get('detalle') or '')]
    r = dos_cuentas(_datos('padron') or [], con_puntos, juegan, real_de,
                    son_distintos=lambda a, b: AK.son_distintos(a, b, akas), preguntados=preguntados)
    # 🪪 Y LA CUENTA DE UNA FILA QUE SE ANOTA CON EL NOMBRE DE OTRA (`se_anota_como_otra()`): Abraham y Mc arepa. Lo que
    # `dos_cuentas()` ya pregunta en esta corrida no se pregunta dos veces
    j = se_anota_como_otra(_datos('padron') or [], _anotaciones(), con_puntos, juegan, real_de,
                           son_distintos=lambda a, b: AK.son_distintos(a, b, akas)
                           or _distintos_persona(a, b, akas, real_de),
                           preguntados=list(preguntados) + [(x['alias'], x['real']) for x in r], con_rol=_con_rol_en)
    if not (r or j):
        return r
    print('\n   👥 dos cuentas, una persona: %d a ✅ Decidir' % (len(r) + len(j)))
    for x in r:
        print('      pregunta: ¿%s es otra cuenta de %s?' % (x['alias'], x['real']))
    for x in j:
        print('      pregunta: ¿%s y %s son la misma persona? La cuenta de %s se anotó %d veces como «%s»%s'
              % (x['alias'], x['real'], x['quien'], x['veces'], x['como'], (' (en %s)' % _y(x['svs'])) if x['svs'] else ''))
    if not dry:
        import pendientes as PE
        PE.anotar_varios([('Alias posible', DOS_C_ORIGEN,
                           'DOS CUENTAS: «%s» → «%s» · cuentas %s y %s' % (x['alias'], x['real'], x['did_alias'],
                                                                        x['did_real']),
                           'el mismo país, nombres parecidos y nunca jugaron el mismo evento') for x in r]
                         + [('Alias posible', JUNTAR_ORIGEN, detalle_juntar(x),
                             'la cuenta de %s se anotó %d veces como «%s»%s y nunca jugaron el mismo evento'
                             % (x['quien'], x['veces'], x['como'], (' (en %s)' % _y(x['svs'])) if x['svs'] else ''))
                            for x in j])
    return r + j


def numeros_a_sacar():
    """Los números de evento que Dlx dijo que son OTRO evento contado dos veces (`sacar` de decisiones.json).
    `procesar_entrada.sacar_descartados()` los saca de las tres hojas y del hub."""
    out = set()
    for k in (_decisiones().get('sacar') or {}):
        try:
            out.add(int(k))
        except ValueError:
            pass
    return out


def mismo_mensaje(a, b):
    """¿Los dos eventos cargados salen del mismo mensaje de Discord? Pura."""
    ids = [{str(u).rstrip('/').rsplit('/', 1)[-1] for u in x.get('links') or ()} - {''} for x in (a or {}, b or {})]
    return bool(ids[0] & ids[1])


def duplicados_corrida(dry=True, preguntas=()):
    """👯 EL MISMO EVENTO CARGADO DOS VECES, a ✅ Decidir.

    🔑 SALE SOLO SI NO HAY DUDA: el mismo mensaje de Discord y todas las batallas del más chico adentro del otro. Dlx,
    01/12/2026: «obviamente sí… no es necesario que me preguntes eso»; el caso, la #836 y la #837 (FFA, 24/12/2026).

    🔑 Dlx, 07/10/2026 (las mejoras, «dale, haz todo»): el #358 y el #409 llevaban dos semanas y un día sumando
    doble, y los encontró un jugador que se quejaba de otra cosa. `llaves_a_entrada.duplicados_cargados()` los busca
    en cada corrida —las mismas batallas, del mismo servidor, el mismo día o el siguiente— y acá se preguntan.
    Ni lo ya preguntado, ni lo que Dlx dijo que son distintos, ni lo que ya se va a sacar.
    """
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.append(os.path.join(BASE, 'bot'))
    import llaves_a_entrada as LAE
    d = _decisiones()
    ya = {(int(m.group(1)), int(m.group(5))) for m in (_DUP_RE.match(p.get('detalle') or '') for p in preguntas or ()
                                                       if p.get('tipo') == 'Evento duplicado') if m}
    ya |= {tuple(x) for x in d.get('no_duplicados') or []}
    sacar = numeros_a_sacar()
    por_n = {}
    for x in LAE._cargadas():
        try:
            por_n[int(x.get('n'))] = x
        except (TypeError, ValueError):
            pass
    nuevos = [(dup, orig, c, t) for dup, orig, c, t in LAE.duplicados_cargados()
              if dup not in sacar and orig not in sacar and (dup, orig) not in ya]
    dichos = {frozenset(x) for x in d.get('no_duplicados') or []}
    seguros = [x for x in LAE.duplicados_cargados() if x[0] not in sacar and x[1] not in sacar and x[2] == x[3]
               and frozenset(x[:2]) not in dichos and mismo_mensaje(por_n.get(x[0]), por_n.get(x[1]))]
    if seguros:
        s = d.setdefault('sacar', {})
        for dup, orig, c, t in seguros:
            a = por_n.get(dup) or {}
            print('   👯 el #%d «%s» es el #%d: el mismo mensaje y sus %d batallas, sale solo' % (dup, a.get('nombre', ''), orig, t))
            s[str(dup)] = {'es': orig, 'nombre': a.get('nombre', ''), 'sv': a.get('sv', ''), 'fecha': a.get('fecha', ''),
                           'cuando': _ahora_et(), 'por': 'el ciclo (el mismo mensaje)',
                           'nota': 'sus %d batallas están enteras en el #%d, del mismo mensaje de Discord' % (t, orig)}
        if not dry:
            with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(d, f, ensure_ascii=False, indent=1)
                f.write('\n')
        nuevos = [x for x in nuevos if x not in seguros]
    if not nuevos:
        return nuevos
    print('\n   👯 el mismo evento dos veces: %d a ✅ Decidir' % len(nuevos))
    filas = []
    for dup, orig, c, t in nuevos:
        a, b = por_n.get(dup) or {}, por_n.get(orig) or {}
        print('      pregunta: ¿el #%d «%s» es el #%d «%s»? (%d de %d batallas)'
              % (dup, a.get('nombre', ''), orig, b.get('nombre', ''), c, t))
        filas.append(('Evento duplicado', DUP_ORIGEN,
                      'DUPLICADO: #%d «%s» · %s · %s = #%d «%s» · %d de %d batallas'
                      % (dup, a.get('nombre', ''), a.get('sv', ''), a.get('fecha', ''), orig, b.get('nombre', ''), c, t),
                      'las mismas batallas, del mismo servidor y el mismo día: suma dos veces'))
    if not dry:
        import pendientes as PE
        PE.anotar_varios(filas)
    return nuevos


def ligas_terminadas(dry=True, preguntas=()):
    """🏆 LAS LIGAS QUE PARARON, A ✅ DECIDIR (Dlx, 16/10/2026: el Salón de campeones). Nunca da a nadie por campeón
    solo: una liga puede volver después de un parón, y el campeón puede salir de una final que no es la tabla. Pregunta
    una vez por cada parada (`ligas.terminadas()`), con los tres primeros de la tabla como respuestas y el link a su
    tabla oficial."""
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.append(os.path.join(BASE, 'bot'))
    import ligas as LG
    ya = {p.get('detalle') for p in preguntas or () if p.get('tipo') == 'Liga terminada'}
    filas = []
    for L, ult in LG.terminadas(LG.para_web(), _decisiones()):
        det = 'LIGA TERMINADA: %s · %s · sin batallas desde el %s' % (L['id'], L.get('n') or L['id'], ult)
        if det in ya:
            continue
        tops = [f[0] for f in (L.get('tabla') or [])[:3]]
        print('      🏆 pregunta: ¿terminó %s? (sin batallas desde el %s; 1º %s)' % (L.get('n'), ult, tops[0] if tops else '—'))
        filas.append(('Liga terminada', 'liga ' + (L.get('n') or L['id']), det,
                      ' · '.join(tops + ([L['link']] if L.get('link') else []))))
    if filas and not dry:
        import pendientes as PE
        PE.anotar_varios(filas)
    return filas


#: 🪞 la pregunta de una batalla de liga de alguien contra sí mismo (`ligas_contra_si()`): el id de la batalla, la liga,
#: el día y los dos nombres como los escribió la liga. ⚠️ SIN LA PERSONA: el detalle es la clave de la fila en
#: `Pendientes`, y si el AKA cambia la pregunta sería otra para la misma batalla. La persona va en «Posible match»
_CONTRA_SI_RE = re.compile(r'^CONTRA SÍ: batalla (\d+) · (.+?) · (\S*) · «(.+?)» vs «(.+?)»$')
CONTRA_SI_ORIGEN = 'el ciclo · una batalla de liga contra sí mismo'


def contra_si_filas(contra, ligas, ya=()):
    """🪞 Las filas para `Pendientes` de las batallas de liga que `bot/ligas.contra_si()` dejó afuera en esta corrida.
    Pura sobre `contra` (`ligas.CONTRA_SI`: `{id: (persona, a, b, instante)}`), `ligas` (`datos/ligas.json`, para el
    nombre de la liga) y `ya` (los detalles que ya están).

    🔴 EL AVISO QUEDABA SÓLO EN EL LOG (revisión del punto 19, 20/11/2026). Antes el error se veía —CrisZJ contra CrisZJ
    en la tabla de FMS Perú—; desde que `contra_si()` saca esa batalla, si un AKA equivocado arma otra, se saca de la
    tabla, de los duelos y de Actividad EN SILENCIO, y el ganador pierde sus 3 puntos sin que nadie pregunte. Una por
    batalla, para siempre: `pendientes.anotar_varios()` no vuelve a escribir un detalle que ya está en la hoja."""
    de = {str(b[0]): (x.get('n') or lid) for lid, x in (ligas or {}).items() for b in x.get('batallas') or () if b}
    out = []
    for _id, (quien, a, b, t) in sorted((contra or {}).items(), key=lambda kv: str(kv[1][3] or '')):
        t = str(t or '')
        det = 'CONTRA SÍ: batalla %s · %s · %s · «%s» vs «%s»' % (_id, de.get(str(_id), 'una liga'),
                                                              '%s/%s' % (t[8:10], t[5:7]) if t else '', a, b)
        if det in set(ya or ()):
            continue
        out.append(('Alias posible', CONTRA_SI_ORIGEN, det, 'los dos son %s' % quien))
    return out


def ligas_contra_si(dry=True, preguntas=()):
    """🪞 `contra_si_filas()` con lo de esta corrida, a `Pendientes`. Va después de `ligas_terminadas()`, que arma las
    tablas (`ligas.para_web()`) y con eso llena `ligas.CONTRA_SI`."""
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.append(os.path.join(BASE, 'bot'))
    import ligas as LG
    filas = contra_si_filas(LG.CONTRA_SI, (LG.leer() or {}).get('ligas') or {},
                            [p.get('detalle') for p in preguntas or () if p.get('tipo') == 'Alias posible'])
    for _t, _o, det, m in filas:
        print('      🪞 pregunta: %s (%s)' % (det, m))
    if filas and not dry:
        import pendientes as PE
        PE.anotar_varios(filas)
    return filas


def _oficial():
    """`bot/ligas_oficial.py`: las tablas que publican las ligas. Se importa recién cuando hay una pregunta suya."""
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.append(os.path.join(BASE, 'bot'))
    import ligas_oficial
    return ligas_oficial


def tablas_de_liga(dry=True, preguntas=(), mem=None, nombres=None):
    """📋 LAS TABLAS QUE LA IA LEYÓ Y NO PASARON LOS CONTROLES, A ✅ DECIDIR (Dlx, 25/12/2026): lo que leyó, por qué no se
    publicó y el link a la imagen. Hasta que se conteste, la página sigue con la anterior. Sólo la más nueva de cada liga."""
    LO = _oficial()
    mem = mem if mem is not None else LO.leer()
    if nombres is None:
        import ligas as LG
        nombres = {lid: (x.get('n') or lid, x.get('sv')) for lid, x in ((LG.leer() or {}).get('ligas') or {}).items()}
        svs = json.load(io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8')).get('servidores') or {}
    else:
        svs = {}
    ya = {p.get('detalle') for p in preguntas or () if p.get('tipo') == LO.TIPO}
    ult = {}
    for t in sorted(mem['tablas'], key=lambda t: t['t']):
        if not t.get('otra'):
            ult[t['liga']] = t
    filas = []
    for lid, t in sorted(ult.items()):
        if not isinstance(t.get('dudosa'), list):
            continue
        n, sv = nombres.get(lid) or (lid, '')
        det = 'TABLA DE LIGA: %s · %s%s · mensaje %s' % (lid, n, ' · jornada %s' % t['j'] if t.get('j') else '', t['msg'])
        if det in ya:
            continue
        g = (svs.get(sv) or {}).get('guild_id')
        filas.append((LO.TIPO, 'liga ' + n, det, 'No la publiqué porque %s. Leí: %s%s' % (
            '; '.join(t['dudosa']), ', '.join('%s %s' % (f[0], f[1]) for f in t['filas'][:14]),
            ' · https://discord.com/channels/%s/%s/%s' % (g, t['canal'], t['msg']) if g and t.get('canal') else '')))
        print('      📋 pregunta: ¿está bien leída la tabla de %s?' % n)
    if filas and not dry:
        import pendientes as PE
        PE.anotar_varios(filas)
    return filas


def ligas_al_dia(filas, tops=None):
    """🏆 Las «Liga terminada» que ya estaban escritas, con los tres primeros DE HOY (25/12/2026). La fila guarda el podio del día
    en que se preguntó, y ése salía de los veredictos: a Carimex le proponía Campoy, y su tabla dice MCO. `filas`: las de
    `_abiertas_de_pendientes()`, que se tocan en su lugar. No escribe en la hoja."""
    if tops is None:
        def tops(lid, ult):
            _oficial()
            import ligas as LG
            return LG.tabla_temporada(lid, ult)[:3]
    for _n, f in filas or ():
        m = LIGA_FIN_RE.match(str(f.get('Detalle') or '')) if f.get('Tipo') == 'Liga terminada' else None
        if not m:
            continue
        try:
            t = tops(m.group(1), m.group(3))
        except Exception as e:                           # noqa: BLE001  con lo de la hoja se puede contestar igual
            print('   ⚠️ no pude poner al día el podio de %s (%s)' % (m.group(2), str(e)[:60]))
            continue
        if t:
            link = re.search(r'https?://\S+', str(f.get('Posible match') or ''))
            f['Posible match'] = ' · '.join(t + ([link.group(0)] if link else []))
    return filas


def _guardar_ligas(ligas_fin, ligas_sigue, estados, dry=True):
    """Lo contestado de las ligas que pararon, a `datos/decisiones.json`: el campeón y el podio al Salón
    (`ligas.FIN`), o que sigue (`ligas.SIGUE`). Devuelve las filas a cerrar. El campeón tiene que estar en SU tabla: si
    no está, la pregunta queda abierta y se dice por qué."""
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.append(os.path.join(BASE, 'bot'))
    import ligas as LG
    import multiplicadores as MU
    d = _decisiones()
    ahora = _ahora_et()
    t = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    cierres = []
    lg = LG.leer()
    for p, (lid, n, ult, quien) in ligas_fin:
        # 🏆 la tabla de ESA temporada (11/11/2026): una liga que vuelve a jugar y para otra vez no suma la de antes
        nombres = LG.tabla_temporada(lid, ult, d=lg, decis=d)
        c = next((x for x in nombres if quien and LG.clave(x) == LG.clave(quien)), '')
        if quien and not c:
            estados[p['id']] = '⚠️ «%s» no está en la tabla de %s: elige de la lista' % (quien, n)
            continue
        d.setdefault(LG.FIN, [])
        d[LG.FIN] = [x for x in d[LG.FIN] if not (x.get('liga') == lid and x.get('ult') == ult)]
        d[LG.FIN].append({'liga': lid, 'n': n, 'sv': (LG.LIGAS.get(lid) or {}).get('sv') or '', 'ult': ult,
                          'temporada': MU.temporada_actual(), 'campeon': c, 'podio': LG.podio(nombres, c) if c else [],
                          'cuando': ahora, 't': t, 'por': POR})
        cierres += [(f, 'campeón de %s: %s · entra al Salón' % (n, c) if c else '%s quedó a medias, sin campeón' % n) for f in p['filas']]
        print('      🏆 %s terminó: %s' % (n, 'campeón %s' % c if c else 'a medias, sin campeón'))
    for lid, ult in ligas_sigue:
        d.setdefault(LG.SIGUE, {})[lid] = {'ult': ult, 'cuando': ahora, 'por': POR}
    if not dry:
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return cierres


def _agregar_cuenta(real, did):
    """La cuenta `did` como OTRA cuenta de `real` (`cuentas` de `datos/akas_a_mano.json`: abre sus cartas)."""
    p = os.path.join(BASE, 'datos', 'akas_a_mano.json')
    with io.open(p, encoding='utf-8', newline='') as f:
        crudo = f.read()
    nl = '\r\n' if '\r\n' in crudo else '\n'
    d = json.loads(crudo)
    ids = d.setdefault('cuentas', {}).setdefault(real, [])
    if did not in ids:
        ids.append(did)
        with io.open(p, 'w', encoding='utf-8', newline='') as f:
            f.write(json.dumps(d, ensure_ascii=False, indent=1).replace('\n', nl) + (nl if crudo.endswith(nl) else ''))


def _sacar_id(nombre, did):
    """Le saca a la fila `nombre` de la Lista su Discord ID, si es `did`: pasa a ser la otra cuenta de alguien."""
    import lista_raperos as LR
    v = LR.leer()
    _i, col = LR.mapa(v)
    fs = LR.filas_de(v, nombre)
    if len(fs) != 1 or LR._celda(fs[0][1], col['Discord ID']) != did:
        return False
    letra = chr(ord('A') + col['Discord ID'])
    LR.respaldar(v, 'id')
    LR._E().poner(LR._rango(LR.HOJA, '%s%d' % (letra, fs[0][0])), [['']])
    return True


#: las dos formas de «Alias posible» que escribe el backfill del repo de sync
_ALIAS_TIENE = re.compile(r"AKA '(.+?)' \(fila (\d+)\) ya tiene ID (\d+), el log trae (\d+)")
_ALIAS_ID = re.compile(r"ID (\d+) ya pertenece a fila (\d+) \((.+?)\); no se asignó a '(.+?)'")


def _norm_lig(s):
    """`norm()` con las ligaduras abiertas: «xervœ» es «xervoe»."""
    s = str(s or '')
    for a, b in (('œ', 'oe'), ('Œ', 'OE'), ('æ', 'ae'), ('Æ', 'AE'), ('ß', 'ss')):
        s = s.replace(a, b)
    return norm(_sin_bandera(s))


def _nombres_en_resultados():
    """`{nombre normalizado sin bandera: {números de evento}}` de lo que hoy tiene alguna fila en `Resultados`; `None`
    si no se pudo leer. Una lectura por corrida (la usan `cierres_solos()` y `reglas()`)."""
    if 'resultados' in _DATOS:
        return _DATOS['resultados']
    try:
        import espejo_t1 as EJ
        out, con_b = {}, set()
        for f in EJ.fuente('Resultados', 'decidir'):
            f = [str(x).strip() for x in list(f) + [''] * 5]
            k = norm(_sin_bandera(f[4]))
            if k:
                out.setdefault(k, set()).add(f[0])
                con_b.add((k, ''.join(sorted(_BANDERA.findall(f[4])))))
        _DATOS['resultados'] = out
        # el nombre con sus banderas, como agrupa `armar()`: para R11 (`cierres_solos()`)
        _DATOS['resultados_b'] = con_b
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer Resultados: %s' % str(e)[:60])
        _DATOS['resultados'] = None
    return _DATOS['resultados']


def cierre_dos(a, b, real_de, con_puntos, nota=None):
    """🧹 Por qué «¿`a` es `b`?» (`Alias posible`: DOS NOMBRES o DOS CUENTAS) ya no hace falta preguntarlo, o `''`.
    Pura. `nota`: la del `no_confundir` de AKAs que dice que son dos (`nota_no_confundir()`), o `None` si ninguno.

      · «otra persona»: Dlx ya dijo que son dos personas
      · «la misma persona»: `a` ya es alias de `b` (lo unió otro camino, como `por_discord()` en la misma corrida)
      · «ya no hace falta»: `a` ya no suma aparte en el ranking

    🔴 «OTRA PERSONA» ES LA RESPUESTA QUE DLX YA DIO (auditoría de los lectores, 19/11/2026). «¿Kochi2011 es otra cuenta
    de Kochi?» (#100 de ✅ Decidir, hoy la #101) seguía abierta con el `no_confundir` de Dlx del 12/11 («Sí, pásalos»: dos
    personas, dos cuentas) escrito en AKAs. Nació la misma noche que esa nota: `decidir.py` corre antes que
    `construir_akas.py` en el ciclo (`bot/pipeline.py`), así que `dos_cuentas()` todavía no la veía, y después nada la
    cerraba. Cerrarla no escribe nada: el par ya está marcado como distinto, y `dos_cuentas()` y `dos_nombres()` ya no
    lo vuelven a preguntar.

    ⚠️ Si los AKAs dicen las dos cosas —el alias Y el `no_confundir`— no se cierra de ninguna manera: es un choque de
    datos y lo mira Dlx. (`construir_akas.py` ya hace ganar al «no confundir», así que hoy no pasa.)

    🔴 NUNCA POR «JUGARON LA MISMA LLAVE». Parece la prueba obvia de que son dos, y en los dos casos reales es un error
    del lector: «0223» y Geoka en el #628 —el mismo equipo escrito distinto en cada ronda— y «Mato» y MAT MC en el #521
    —una R21 que le dio a MAT MC el nombre de otro, «Evanlyne», que esa noche su cuenta anotó junto con «Mato»—. En el
    #628 contestaría al revés. Sólo la palabra de Dlx cierra como «otra»."""
    misma = real_de(a) == real_de(b)
    if nota is not None:
        if misma:
            return ''
        return ('otra persona: Dlx ya dijo que «%s» y «%s» son dos personas (AKAs, no confundir%s)'
                % (_sin_bandera(a).strip(), _sin_bandera(b).strip(), ': «%s»' % nota[:220] if nota else ''))
    if misma:
        return 'la misma persona: «%s» ya es alias de %s' % (a, b)
    if real_de(a) not in con_puntos:
        return 'ya no hace falta: «%s» ya no suma aparte en el ranking' % a
    return ''


def cierres_solos(preguntas, dry=True):
    """`{id: motivo}` de lo que no hace falta preguntar, y lo cierra (en seco, sólo lo dice).

    🔑 Dlx, 01/10/2026: *«no pongas cualquier cosa sencilla que puedas hacer tú mismo en Decidir»*. Dos cosas que
    tienen respuesta segura y se le preguntaban igual:

      · «¿es la misma persona?» (`Alias posible`, del backfill), cuando la respuesta se lee sola: el AKA es el
        mismo nombre de la fila con una ligadura —«xervœ» y «Xervoe»—, o la otra cuenta ya es OTRA persona de la
        Lista —la de «o.e.p» es la de MILICA—, o ya no está en ningún servidor de la Liga. Las dos respuestas
        cierran igual (la Lista se queda con la cuenta que tiene): se cierra diciendo cuál y por qué. Los que
        siguen abiertos son los de verdad: dos cuentas de la Liga para un mismo nombre.
      · «¿X es Y?» de `una_cuenta_dos_nombres()` y `dos_cuentas()` cuando X ya es alias de Y, ya no suma aparte, o
        Dlx ya dijo que son dos personas (`no_confundir`, desde el 19/11/2026, por Kochi2011): ver `cierre_dos()`.
      · «¿quién es X?» cuando X ya no está en ningún resultado: el lector lo lee distinto (`SIX 🇦🇷 R` ahora es
        `SIX 🇦🇷`) o ya es alias de alguien. ⚠️ Sólo con `Resultados` leído: si no se pudo, no se cierra nada.
    """
    por_id = _lista_por_id()
    svs = _datos('servidores_de') or {}
    _apodos()
    hay_donde = bool(_DATOS.get('donde'))
    out, nombres, dos, regla_de, esc_de = {}, False, None, {}, {}
    no = deshechas()
    for p in preguntas:
        if p['id'] in no:
            continue
        det = p['detalle']
        # 👥 «¿X es Y?» de `una_cuenta_dos_nombres()` que ya no hace falta: X ya es alias de Y (lo unió otro camino,
        # como `por_discord()` en la misma corrida), o X ya no suma aparte
        m = (_DOS_RE.match(det) or _DOS_C_RE.match(det)) if p['tipo'] == 'Alias posible' else None
        if m:
            if dos is None:
                try:
                    dos = _dos_datos()
                except Exception:                        # noqa: BLE001
                    dos = False
            if dos:
                real_de, con_puntos, akas = dos[0], dos[1], dos[3]
                # 🔴 Y SI DLX YA DIJO QUE SON DOS, TAMBIÉN (auditoría de los lectores, 19/11/2026): ver `cierre_dos()`
                nota = nota_no_confundir(m.group(1), m.group(2), akas, real_de)
                if nota is None:
                    try:
                        import construir_akas as AK
                        if AK.son_distintos(m.group(1), m.group(2), akas):
                            nota = ''
                    except Exception:                    # noqa: BLE001
                        pass
                r = cierre_dos(m.group(1), m.group(2), real_de, con_puntos, nota)
                if r:
                    out[p['id']] = r
                if r.startswith('la misma persona'):
                    # 🔗 si es gracias al alias que R2 escribió en esta corrida, va atada a esa unión: «Deshacer» la
                    # unión la reabre también (`_UNION_DE`, `deshacer()`)
                    u = next((_UNION_DE[norm(_sin_bandera(n))] for n in (m.group(1), m.group(2))
                              if norm(_sin_bandera(n)) in _UNION_DE), None)
                    if u:
                        esc_de[p['id']] = dict(u)
            continue
        if p['tipo'] == 'Alias posible':
            m = _ALIAS_ID.search(det)
            if m and _norm_lig(m.group(3)) == _norm_lig(m.group(4)):
                out[p['id']] = 'la misma persona: «%s» es «%s» escrito distinto' % (
                    m.group(4), _sin_bandera(m.group(3)).strip())
                continue
            m = _ALIAS_TIENE.search(det)
            if m:
                quien = por_id.get(m.group(4))
                if quien and _norm_lig(quien) != _norm_lig(m.group(1)):
                    out[p['id']] = 'otra persona: la cuenta del log es la de «%s» en la Lista' % quien
                elif not quien and hay_donde and not _servidores_de(m.group(4), svs):
                    out[p['id']] = ('otra cuenta: la del log ya no está en ningún servidor de la Liga, y la Lista se '
                                    'queda con la que tiene')
        elif p['tipo'] == 'Nombre desconocido' and _nums(p):
            if nombres is False:
                nombres = _nombres_en_resultados()
            ks = [norm(_sin_bandera(v)) for v in p.get('variantes') or [det]]
            if nombres and not any(k in nombres for k in ks):
                out[p['id']] = 'ya no está en ningún resultado: el lector lo lee distinto, o ya es alias de alguien'
            # 🔑 R11 (13/10/2026): Y SI ESTÁ, QUE SEA EN SU EVENTO. G8 (#425) se preguntaba porque «g8» seguía en el #354 y
            # el #381, pero en el #425 ya no estaba: ahí la cuenta de Gocho se había anotado «Akutagawa🇹🇼»
            # ⚠️ Y QUE ESE MISMO NOMBRE, CON SUS BANDERAS, NO SIGA EN OTRO EVENTO: la fila de `Pendientes` es UNA por
            # nombre —mientras está abierta no se vuelve a anotar en el evento siguiente; cerrada así, sí
            # (`pendientes.nombre_que_vuelve()`, 19/11/2026)—, así que «Volk 🇲🇽» del #352 es también el que sigue sin
            # resolver en el #353 y el #354. Cerrarla lo escondía
            # 🔴 Y CON `Resultados` LEÍDO Y CON ALGO: `{}` es un dict, y con la hoja vacía (o recién borrada) cerraba todo
            elif (nombres and isinstance(nombres, dict) and not any(nombres.get(k, set()) & set(_nums(p)) for k in ks)
                  and not any((norm(_sin_bandera(v)), ''.join(sorted(_BANDERA.findall(v))))
                              in (_DATOS.get('resultados_b') or set()) for v in p.get('variantes') or [det])):
                out[p['id']] = ('ya no está en su evento (#%s): el lector lo lee distinto, o ya es alias de alguien'
                                % ', #'.join(_nums(p)))
                regla_de[p['id']] = 'R11'
    if out:
        print('\n   🧹 se cierran solas %d pregunta(s):' % len(out))
        for p in preguntas:
            if p['id'] in out:
                print('      %s — %s' % (p['detalle'][:60], out[p['id']]))
    # 🤖 la fila de `Pendientes` la cierra `flush_solas()`, con la regla y la prueba
    for p in preguntas:
        if p['id'] in out:
            r = out[p['id']]
            resolver_solo(p, MISMA if r.startswith('la misma persona') else
                          OTRA if r.startswith(('otra persona', 'otra cuenta')) else YA_NO, regla_de.get(p['id'], 'cierre'), r,
                          escribio=esc_de.get(p['id']))
    return out


# ── 🤖 lo que se resolvió solo ──────────────────────────────────────────
# 🔑 Dlx, 13/10/2026: lo que el ciclo cierra o contesta solo tiene que verse en el Dashboard, con la regla, la prueba y
# un «Deshacer». TODO pasa por `resolver_solo()`: las reglas viejas (`por_discord()`, `tipeos()`, `cierres_solos()`) y
# las que Dlx aprobó ese día (`reglas()` y R2 en `una_cuenta_dos_nombres()`). `flush_solas()` cierra las filas de
# `Pendientes` en UNA escritura y las anota en `SOLAS`, que viaja al Dashboard (`publicar_web()`, clave `solas`). Lo
# que Dlx deshace vuelve a ✅ Decidir y la regla no se le aplica más (`deshacer()`, `deshechas()`).

SOLAS = os.path.join(BASE, 'datos', 'decidir_solas.json')
#: cuántos días se muestra (y se puede deshacer) lo resuelto solo
SOLAS_DIAS = 14
#: la respuesta de lo que sólo se cierra: no hay nada que decidir
YA_NO = 'Ya no hace falta'
#: 🏆 R24 (Dlx, 12/11/2026, a «si nadie dice el campeón en 7 días, los dos finalistas cobran el promedio de 1.º y 2.º»:
#: «me gustan todas»). La respuesta de un «Bracket incompleto» cuya última ronda es la final, y lo que queda escrito
#: como «ganador» en la decisión: no es nadie
SIN_CAMPEON = 'Sin campeón: los dos finalistas cobran el promedio'
CAMPEON_PROMEDIO = '(sin campeón)'
#: los días que esperan R24 y R26 desde la fecha del evento. 🔴 ERAN 7 Y SON 28 (Dlx, 12/11/2026: «siempre dar un periodo
#: de 28 días para todo si posible porfa»). Las 10 que R24 cerró esa noche con 7 se quedan: si el organizador completa
#: la final en Discord, el campeón de verdad manda solo (`con_campeon()` aplica el promedio sólo sin ganador)
SIN_CAMPEON_DIAS = 28
#: 🥈 R26 (Dlx, 12/11/2026: «semifinal para los 4, al menos que diga lo contrario alguien después o que se arregle»):
#: la respuesta de un «Bracket incompleto» que llega sólo a las semis
SIN_FINAL = 'Sin final: los de las semis cobran la semifinal'
#: ⏳ R25 (Dlx, 12/11/2026, a «¿cierro solas las de octavos y cuartos que llevan 7 días, aunque el bot no haya podido
#: preguntar?»: «28 días»): los días desde la fecha del evento
NADIE_DIAS = 28
#: qué hace cada regla, en palabras: va con cada pregunta que cerró o contestó
REGLAS = {
    'Discord': 'su cuenta de Discord: la inscripción, el podio, la llave o la llamada',
    # 🔁 apagada hasta que Dlx diga (`PARECIDO_SOLO`): ver `_parecio_de()`
    'parecido': 'la llave lo hace pasar de ronda con otro nombre parecido, y ese nombre no es nadie',
    'tipeo': 'el nombre de alguien de la Lista con una letra de diferencia',
    'cierre': 'ya no hacía falta preguntarlo',
    'R1': 'lo que ya no existe: un evento sacado, un 5 vidas ya decidido, un duplicado ya sacado',
    'R2': 'una cuenta de la Lista que se anota con otro nombre donde su dueño no jugó',
    'R3': 'un alta que no hace falta: el bot, o una cuenta que buscó otro y no jugó',
    'R4': 'una batalla que es copia de otra ya cargada',
    'R5': 'una llave «de broma» que ya se cargó o que se borró',
    'R6': '«nadie siguió», como contestaron todas las demás de esa ronda',
    'R11': 'el nombre ya no está en su evento',
    'R12': 'un bracket incompleto que es un pedazo de un evento ya cargado',
    'R16': 'Dlx dijo que no es esa persona, y no hay otra cuenta con ese nombre',
    'R19': 'la ronda que la escala 8-15 no tenía ahora paga 625',
    'R21': 'la cuenta que se anotó así para ese evento es de alguien de la Lista que esa noche no jugó con su nombre',
    # 🎭 apagada hasta que Dlx diga (`DISFRAZ_SOLO`): ver `disfraz_de()`
    'disfraz': 'la cuenta de alguien de la Lista lo escribió así dos veces o más (o es su nombre en Discord), con una '
               'bandera de broma, y nunca jugaron la misma ronda',
    'R22': 'una batalla de equipos: cualquier respuesta paga lo mismo, porque quien gana y no sigue cobra su parte',
    'R23': 'el tercer puesto que la llave escribe como otra semifinal, sin ganador: los dos quedan semifinalistas',
    'R24': 'una final sin campeón, a los 28 días: los dos finalistas cobran el promedio de 1.º y 2.º',
    'R26': 'una llave que llega sólo a las semis, a los 28 días: los de las semis cobran la semifinal',
    'R25': 'una batalla sin ganador de dieciseisavos, octavos o cuartos, a los 28 días: «nadie siguió»',
    # 🧾 R27 a R36 y la IA (19/12/2026): las propone `bot/decidir_ia.py` y las aplica `aplicar_propuestas()`
    'R27': 'la llave, como está hoy en Discord, ya dice quién ganó: la escribió su organizador',
    'R28': 'la misma llave con un título que ya cambió: queda la pregunta del título de hoy',
    'R29': 'la misma llave dos veces: la otra ya está cargada (Dlx, 01/12: se saca y se avisa)',
    'R30': 'ya no es de alguien nuevo: quien la publicó tiene otra llave que cuenta',
    'R31': 'el título dice que es una prueba',
    'R32': 'no suma, y en 28 días nadie dijo que cuente: queda como está',
    'R33': 'una semifinal sin ganador cuya final ya se jugó: la respuesta no cambia quién llegó',
    'R34': 'alguien que usó /card, no compitió y no es de ninguna fila sin cuenta: no hay nada que decidir',
    'R35': 'un choque de cuentas que ya no existe, o la cuenta de la Lista sigue siendo la que compite',
    'R36': 'la llave lo hizo pasar de ronda con su otro nombre, y además se anotó a ese evento o se oyó su voz',
    # 🧠 (Dlx, 19/12/2026) `bot/decidir_aprende.py`
    'R37': 'su cuenta se anotó sola con ese nombre en 3 eventos o más y nunca coincidieron en una ronda (en el examen: 94 bien, '
           'ninguna mal)',
    'R38': 'el modelo que aprendió de lo que contestó Dlx, por encima del umbral sin errores del examen',
    'R39': 'un Miembro de DRA que usó /card: entra a la Lista con su nombre en letras de siempre',
    'R40': 'lo que se vio en vigilancia: dos noches distintas con una prueba firme de la misma persona y ninguna de otra',
    # 🎙️ apagada hasta que Dlx diga (`decidir_ia.VOZ_CON_PRUEBA`): ver `decidir_ia.voz_con_prueba()`
    'R41': 'es su voz la que se grabó de ese lado, y además se anotó o se llama así en Discord, o se oyó en 2 batallas',
    'R42': 'se llama como otro de la Lista y es de otro país: son dos personas, y entra con su propia fila',
    'IA': 'la IA, leyendo las pruebas dos veces, con dos pruebas independientes que el programa comprobó',
}


#: 🔴 LAS RONDAS QUE SE CIERRAN SOLAS con «nadie siguió» (R22, las 48 h de `bot/finales.py`): ni la final, ni la semi, ni el
#: tercer puesto (la revisión del 11/11/2026). «Nadie siguió» en un tercer puesto dejaba en 0 a los dos de la semi —el motor
#: no paga semifinal cuando hay tercer puesto, y el tercer puesto no se cobra—, y la semi decide quién juega la final. El
#: chequeo de antes era `'final' not in ronda`, que dejaba pasar «tercer puesto» y frenaba «semifinales» sin querer
SE_CIERRAN = ('r32', 'octavos', 'cuartos')


def se_cierra_sola(ronda):
    """¿Esta ronda se puede cerrar sola con «nadie siguió»? Dieciseisavos, octavos o cuartos."""
    return _CAE.get(norm(ronda)) in SE_CIERRAN or norm(ronda) in ('dieciseisavos', 'cuartosdefinal', 'octavosdefinal')


def dias_desde(fecha, hoy=None):
    """Días desde «dd/mm» (en hora del este) hasta hoy, o `None`. Una fecha «en el futuro» es del año anterior."""
    m = re.match(r'\s*(\d{1,2})/(\d{1,2})', str(fecha or ''))
    if not m:
        return None
    try:
        import zoneinfo
        hoy = hoy or datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date()
    except Exception:                                    # noqa: BLE001
        hoy = hoy or datetime.date.today()
    try:
        f = datetime.date(hoy.year, int(m.group(2)), int(m.group(1)))
    except ValueError:
        return None
    if f > hoy:
        f = f.replace(year=hoy.year - 1)
    return (hoy - f).days


def _msg_de_link(link):
    """`(canal, mensaje)` de un link de Discord, o `None`."""
    m = re.search(r'/channels/\d+/(\d+)/(\d+)', str(link or ''))
    return (m.group(1), m.group(2)) if m else None


def releer_por_r24(ps, ruta=None, ahora=None, por='R24'):
    """🔁 Las llaves que R24 decidió, a la cola de relectura (`escuchar.RELEER`): el lector aplica el «sin campeón» al
    releer la llave (`llaves_a_entrada.con_campeon()`), y una llave que ya se releyó tres veces —casi todas: R24 espera 7
    días— no se volvía a pedir nunca. Con `vistas` 0, la corrida siguiente la trae. Devuelve cuántas anotó."""
    ruta = ruta or os.path.join(BASE, 'datos', 'releer_llaves.json')
    try:
        with io.open(ruta, encoding='utf-8') as f:
            d = json.load(f) or {}
    except (OSError, ValueError):
        d = {}
    ll = d.setdefault('llaves', {})
    n = 0
    for p in ps:
        cm = _msg_de_link(p.get('link'))
        # el evento, el servidor y la fecha: lo primero del detalle (el de una batalla sigue con la ronda y los lados)
        partes = [x.strip() for x in str(p.get('detalle') or '').split(' · ')][:3]
        if not cm or len(partes) != 3:
            continue
        ll[cm[1]] = {'canal': cm[0], 'evento': partes[0], 'sv': partes[1], 'fecha': partes[2], 'vistas': 0,
                     'desde': ahora or datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
                     'por': por}
        n += 1
    if n:
        with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
    return n


def tercer_puesto(x, L):
    """🥉 R23: por qué la «Batalla sin ganador» `x` (`partes_batalla()`) se cierra sola, o `''`. Pura con la llave `L`.

    · Una «semifinal» de más entre los dos que PERDIERON las otras semis de esa llave: es el tercer puesto, que la llave
      escribe en la misma ronda y sin ganador. Medido el 12/11/2026: 6 de las 10 «semifinales» sin ganador de DDS (la #444,
      #578, #579, #583, #584, #585). Sin ganador, los dos cobran la Semifinal, que es el promedio de 3.º y 4.º (Dlx).
    · Una batalla de dos lugares vacíos («walkover vs walkover», la #603): no hay nadie que cobre.
    ⚠️ Si uno de los dos no jugó la semi (#580: MARTINES no aparece; #586: Black D-mon), no es eso: sigue la pregunta."""
    if not x or not L:
        return ''
    ronda, lados = x[3], x[4]
    try:
        from equipos import no_es_nadie
    except Exception:                                    # noqa: BLE001
        def no_es_nadie(_):
            return False
    if lados and all(no_es_nadie(l) for l in lados):
        return 'es una batalla entre dos lugares vacíos (%s): no hay nadie que cobre' % ' vs '.join(lados)
    if not norm(ronda).startswith('semi') or len(lados) != 2:
        return ''

    def k(n):
        return norm(_sin_bandera(lado_limpio(n)))

    def igual(a, b):
        a, b = k(a), k(b)
        return bool(a and b) and (a == b or _parecido(a, b) or difflib.SequenceMatcher(None, a, b).ratio() >= 0.8)
    r = next((r for r in L.get('rondas') or [] if norm(r.get('r')).startswith('semi')), None)
    bs = [b for b in (r or {}).get('b') or [] if len(b) > 1 and b[1]]
    perdieron = [l for b in bs for l in (b[0] or []) if not igual(l, b[1])]
    if len(bs) < 2 or igual(lados[0], lados[1]) or not all(any(igual(l, q) for q in perdieron) for l in lados):
        return ''
    return ('es el tercer puesto (%s perdieron las semis) y la llave no dice quién lo ganó: los dos quedan como '
            'semifinalistas, el promedio de 3.º y 4.º' % ' y '.join(lados))


def de_equipos(lados):
    """👥 R22: ¿todos los lados son equipos (dos o más, con «+», «,» o «&»)? Un trío de personas sueltas no: ahí cada
    rival es un cruce del requisito de País y quién ganó importa."""
    return len(lados or []) >= 2 and all(len([x for x in re.split(r'[+,&]', str(l)) if x.strip()]) >= 2 for l in lados)
#: lo resuelto solo en esta corrida, hasta `flush_solas()`
_SOLAS = []
_SOLAS_D = {}
#: 🔑 los alias que R2 unió en esta corrida (`_dos_datos()` los suma): `{alias normalizado: real normalizado}`
_ALIAS_EXTRA = {}
#: 🔗 y lo que escribió cada unión, `{alias normalizado: {'alias': [a, b], 'filas': [n]}}`: lo que `cierres_solos()` cierra
#: gracias a ese alias va atado a ella, y «Deshacer» la unión lo reabre también (la tercera revisión, 14/10/2026)
_UNION_DE = {}


def _solas_d():
    """`{'solas': [...], 'deshechas': [ids]}` de `SOLAS`, leído una vez."""
    if 'd' not in _SOLAS_D:
        try:
            with io.open(SOLAS, encoding='utf-8') as f:
                d = json.load(f) or {}
        except (OSError, ValueError):
            d = {}
        d.setdefault('solas', [])
        d.setdefault('deshechas', [])
        _SOLAS_D['d'] = d
    return _SOLAS_D['d']


def deshechas():
    """Los ids que Dlx deshizo: ninguna regla los vuelve a cerrar ni a contestar."""
    return set(_solas_d().get('deshechas') or [])


def pares_deshechos():
    """`{(alias, real)}` normalizados de las uniones que Dlx deshizo: R2 no las vuelve a hacer NUNCA, haya pregunta
    abierta o no (la revisión del 14/10/2026: deshacer y después contestar «Es alguien nuevo» dejaba que R2 volviera
    a unir en la corrida siguiente)."""
    return {tuple(x) for x in _solas_d().get('pares_deshechos') or [] if len(x) == 2}


def resolver_solo(p, respuesta, regla, porque, por='el ciclo', escribio=None):
    """🤖 LA ÚNICA PUERTA de lo que el ciclo cierra o contesta solo. Anota la pregunta con la respuesta, la regla y la
    prueba en una línea; la fila de `Pendientes` la cierra `flush_solas()`. `escribio`: lo que la regla escribió y
    «Deshacer» tiene que sacar —`{'alias': [a, b]}`, `{'batalla': detalle}` o `{'alta': [nombre, id]}`—.

    ⚠️ Lo que Dlx deshizo no pasa (`deshechas()`), y una pregunta se resuelve una vez por corrida. Devuelve si la anotó.
    """
    if p['id'] in deshechas() or any(x['p']['id'] == p['id'] for x in _SOLAS):
        return False
    _SOLAS.append({'p': p, 'r': str(respuesta), 'regla': regla, 'porque': str(porque), 'por': por,
                   'escribio': escribio or {}})
    return True


def _ahora_ms():
    """Ahora, en milisegundos desde 1970 (UTC): así lo lee el Dashboard (`Number(x.t)`, `bot/avisos.js`)."""
    return int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)


def _t_ms(t):
    """`t` de una entrada de `SOLAS` en ms. Las primeras se guardaron como texto ISO: se convierten."""
    if isinstance(t, (int, float)):
        return int(t)
    return _ms_iso(str(t or '').replace('Z', '')) or 0


def _regla_dicha(regla):
    return '%s · %s' % (regla, REGLAS[regla]) if regla in REGLAS else str(regla)


def sin_repetidas(solas):
    """♻️ La misma pregunta, en la misma fila, cerrada por la misma regla y con la misma prueba, queda UNA vez: la primera.
    Pura. Lo que se deshizo, lo que está a medias y lo que escribió algo afuera (`escribio`) no se junta nunca.

    🔴 5.325 CIERRES ERAN 286 (02/01/2027). Cinco nombres se reabrían y se cerraban en cada corrida (ver `sin_fila` en
    `pendientes.anotar_varios()`, que es donde se arregló): eran las 300 que mostraba «Lo que se resolvió solo», el
    Dashboard contaba «300 dudas las resolvió ULAYA sola» en un día de tres, y el archivo entraba entero en cada commit."""
    out, vistas = [], set()
    for x in solas:
        if not (x.get('deshecha') or x.get('pendiente') or x.get('escribio')):
            k = (x.get('id'), tuple(x.get('filas') or ()), x.get('rk'), x.get('r'), x.get('porque'))
            if k in vistas:
                continue
            vistas.add(k)
        out.append(x)
    return out


def _guardar_solas(d):
    """`SOLAS`, sin lo de más de `SOLAS_DIAS` días ni lo repetido (`sin_repetidas()`). Lo deshecho no se poda: sus filas, su
    alias y su id sirven para que ninguna regla lo vuelva a tocar NUNCA (`deshechas()`, `pares_deshechos()`,
    `pendientes.barrer()`)."""
    corte = _ahora_ms() - SOLAS_DIAS * 86400000
    d['solas'] = sin_repetidas([x for x in d.get('solas') or [] if x.get('deshecha') or _t_ms(x.get('t')) >= corte])
    d['_leeme'] = ('Lo que ✅ Decidir cerró o contestó solo, con la regla y la prueba (sheet/decidir.py, '
                   'resolver_solo()), para «Lo que se resolvió solo» del Dashboard y su «Deshacer». '
                   '«deshechas»: lo que Dlx deshizo; ninguna regla lo vuelve a tocar. Dlx, 13/10/2026. '
                   '«nacidas»: el día (hora del este) que cada pregunta abierta apareció por primera vez, para los '
                   'DIAS_PARECIDO de para_dlx(); «» = ya estaba abierta el 19/11/2026 y cuenta desde su evento.')
    with io.open(SOLAS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')


def flush_solas(dry=True):
    """🤖 Cierra en `Pendientes`, en UNA escritura, todo lo anotado con `resolver_solo()`, y lo suma a `SOLAS`.
    En seco sólo lo dice. Devuelve los ids."""
    if not _SOLAS:
        return set()
    ids = {x['p']['id'] for x in _SOLAS}
    print('\n   🤖 se resolvieron solas %d pregunta(s):' % len(_SOLAS))
    for x in _SOLAS:
        print('      [%s] %s → %s · %s' % (x['regla'], x['p']['detalle'][:48], x['r'][:40], x['porque'][:110]))
    if dry:
        _SOLAS[:] = []
        return ids
    from escribir import _pedir
    _pedir('POST', '/values:batchUpdate', json={
        'valueInputOption': 'RAW',
        'data': [{'range': 'Pendientes!F%d:H%d' % (n, n),
                  'values': [['Resuelto', ('%s — %s' % (x['r'], x['porque']))[:480],
                              '%s (%s)' % (x['por'], x['regla'])]]}
                 for x in _SOLAS for n in x['p']['filas']]})
    d, t = _solas_d(), _ahora_ms()
    # ✅ lo que estaba anotado como «pendiente» (`anotar_pendientes()`) se confirma: la entrada se reemplaza
    d['solas'] = [y for y in d['solas'] if not (y.get('pendiente') and y.get('id') in ids)]
    for x in _SOLAS:
        d['solas'].append(_entrada_sola(x, t))
    try:
        _guardar_solas(d)
    except OSError as e:
        print('   ⚠️ no pude guardar lo resuelto solo (%s)' % str(e)[:60])
    _SOLAS[:] = []
    return ids


def _entrada_sola(x, t, pendiente=False):
    """La entrada de `SOLAS` de algo anotado con `resolver_solo()`. `rk`, `por` y `variantes`: con qué se escribió
    cada fila, para que «Deshacer» reabra sólo si sigue así. `pendiente`: anotado ANTES de escribir afuera."""
    q = x['p']
    e = {'id': q['id'], 'tipo': q['tipo'], 'sec': str((q.get('seccion') or ('', ''))[1])[:120],
         'que': str(q.get('que') or q['detalle'])[:400], 'r': x['r'][:160],
         'regla': _regla_dicha(x['regla']), 'rk': x['regla'], 'por': x['por'],
         'porque': x['porque'][:600], 't': t, 'filas': q['filas'],
         'variantes': list(q.get('variantes') or [q['detalle']]), 'escribio': x['escribio']}
    if pendiente:
        e['pendiente'] = True
    return e


def anotar_pendientes(ids, dry=True):
    """📝 LO QUE SE VA A ESCRIBIR AFUERA QUEDA ANOTADO ANTES (la tercera revisión, 14/10/2026). Un alias, una batalla o
    un alta se escriben y la fila de `Pendientes` la cierra `flush_solas()` al final: si la corrida se caía entre las
    dos cosas, lo escrito quedaba sin registro y no se podía deshacer. Ahora va a `SOLAS` como «pendiente» antes de
    escribir; `flush_solas()` lo confirma, `retirar_pendientes()` lo saca si la escritura falla, y
    `recuperar_pendientes()` lo termina en la corrida siguiente si quedó a medias. En seco no hace nada."""
    if dry or not ids:
        return
    d, t = _solas_d(), _ahora_ms()
    d['solas'] = [y for y in d['solas'] if not (y.get('pendiente') and y.get('id') in ids)]
    d['solas'] += [_entrada_sola(x, t, pendiente=True) for x in _SOLAS if x['p']['id'] in ids]
    _guardar_solas(d)


def retirar_pendientes(ids, dry=True):
    """Lo anotado como pendiente cuya escritura falló: sale de `SOLAS` y de lo que se cierra en esta corrida."""
    if not ids:
        return
    _SOLAS[:] = [x for x in _SOLAS if x['p']['id'] not in ids]
    if dry:
        return
    d = _solas_d()
    d['solas'] = [y for y in d['solas'] if not (y.get('pendiente') and y.get('id') in ids)]
    _guardar_solas(d)


def poner_filas_aka(ids, filas, dry=True):
    """Las filas de AKAs donde quedó cada alias (`_agregar_akas()`), en lo anotado: «Deshacer» borra ESAS filas y sólo
    si siguen diciendo eso (`_sacar_akas()`). ⚠️ Y SE VUELVE A GUARDAR LO PENDIENTE APENAS SE CONOCEN (la cuarta
    revisión, 14/10/2026): si no, lo anotado antes de escribir quedaba sin fila, y al recuperarlo se le podía atribuir
    a la regla una fila que escribió otro."""
    con = set()
    for x in _SOLAS:
        a = (x.get('escribio') or {}).get('alias')
        if x['p']['id'] in ids and a and len(a) >= 2:
            f = (filas or {}).get((norm(_sin_bandera(a[0])), norm(_sin_bandera(a[1]))))
            if f:
                x['escribio'] = dict(x['escribio'], filas=sorted(set(f)))
                con.add(x['p']['id'])
    anotar_pendientes(con, dry=dry)


def filas_escritas(esc):
    """Las filas de AKAs que escribió una regla, de su `escribio` (`filas`; `fila`, de antes)."""
    esc = esc or {}
    return list(esc.get('filas') or ([esc['fila']] if esc.get('fila') else []))


def _escrito_existe(e, aka_filas):
    """¿Lo que escribió una entrada pendiente está escrito de verdad? `aka_filas`: las filas A:C de AKAs."""
    esc = e.get('escribio') or {}
    if esc.get('alias'):
        k = (norm(_sin_bandera(esc['alias'][0])), norm(_sin_bandera(esc['alias'][1])))
        filas = [i for i, f in enumerate(aka_filas, 1)
                 if len(f) >= 2 and (norm(_sin_bandera(f[0])), norm(_sin_bandera(f[1]))) == k]
        # ⚠️ sin las filas que escribió la regla, NO SE ATRIBUYE: el par puede estar en una fila de otro (la cuarta
        # revisión, 14/10/2026). Se retira sin cerrar
        return bool(filas_escritas(esc)) and any(f in filas for f in filas_escritas(esc))
    if esc.get('batalla'):
        v = (_decisiones().get('batallas') or {}).get(clave_batalla(esc['batalla'])) or {}
        return str(v.get('por') or '').startswith('el ciclo')
    if esc.get('alta'):
        return str(esc['alta'][1]) in _lista_por_id()
    return True


def recuperar_pendientes(preguntas, dry=True, respuestas=None, hechas=()):
    """♻️ Lo que una corrida anotó como pendiente y no llegó a confirmar (`anotar_pendientes()`). Ids que se cierran.

      · si lo escrito NO está (o no se sabe en qué fila: no se atribuye), la entrada se borra y la pregunta sigue abierta;
      · si está y la pregunta ya no está abierta, queda confirmado (el registro sirve para «Deshacer»);
      · si está y la pregunta sigue abierta, se vuelve a anotar y `flush_solas()` la cierra… SALVO QUE DLX HAYA DICHO OTRA
        COSA (la cuarta revisión, 14/10/2026): una respuesta suya a esa pregunta (`respuestas`), o un freno de R2 sobre
        ese alias —lo que contestó de ese nombre o ese par (`hechas`), lo que deshizo, un `no_confundir`, POR PERSONA—.
        Entonces lo que escribió la regla es lo que Dlx no quiso: se saca (`retirar_lo_escrito()`) y la entrada se borra,
        y su respuesta la aplica `aplicar()` en esta misma corrida. Lo que no se puede sacar solo —un alias sin fila
        conocida, un alta en la Lista— queda en el Dashboard con un aviso, para que lo saque él.
    """
    d = _solas_d()
    pend = [y for y in d.get('solas') or [] if y.get('pendiente') and not y.get('deshecha')]
    if not pend:
        return set()
    aka = []
    con_alias = any((y.get('escribio') or {}).get('alias') for y in pend)
    if con_alias:
        import requests
        from escribir import _pedir
        aka = _pedir('GET', '/values/%s' % requests.utils.quote('AKAs!A1:C800')).get('values', [])
    resp = respuestas or {}
    # los frenos de R2, por persona: los datos de esta corrida (sin el alias pendiente, que justo es lo que se discute)
    real_de, akas = None, {}
    if con_alias:
        try:
            _rd, _cp, _jg, akas = _dos_datos()
            # ⚠️ el alias pendiente YA ESTÁ en AKAs: con él, «Ckl» ya sería BNA y el par Ckl–BNA se volvía una sola
            # persona. La persona de cada nombre se mira como si ese alias no estuviera
            _pa = {norm(_sin_bandera((y.get('escribio') or {})['alias'][0])) for y in pend
                   if (y.get('escribio') or {}).get('alias')}

            def real_de(n, _rd=_rd, _pa=_pa):
                k = norm(_sin_bandera(n))
                return k if k in _pa else _rd(n)
        except Exception:                                # noqa: BLE001
            real_de, akas = None, {}
    dlx_n, dlx_p = _lo_que_dlx_contesto(preguntas, resp, hechas, real_de)
    per = _persona_de(real_de)
    no_p = {frozenset((per(a), per(b))) for a, b in pares_deshechos()}
    abiertas = {p['id']: p for p in preguntas or ()}
    vuelven, sacar, contra = set(), set(), []
    for y in pend:
        esc = y.get('escribio') or {}
        if not _escrito_existe(y, aka):
            sacar.add(y['id'])
            continue
        if frena_pendiente(y, resp, dlx_n, dlx_p, no_p, akas, real_de):
            contra.append(y)
        elif y['id'] in abiertas:
            _SOLAS.append({'p': abiertas[y['id']], 'r': y.get('r') or '', 'regla': y.get('rk') or '',
                           'porque': y.get('porque') or '', 'por': y.get('por') or 'el ciclo', 'escribio': esc})
            vuelven.add(y['id'])
        else:
            y.pop('pendiente', None)
    print('\n   ♻️ lo que quedó a medias en otra corrida: %d se cierran ahora · %d sin lo escrito, se borran · %d con '
          'otra respuesta de Dlx, se saca lo escrito' % (len(vuelven), len(sacar), len(contra)))
    for y in contra:
        print('      %s — Dlx dijo otra cosa: %s' % (str(y.get('que') or y.get('id'))[:60], y.get('escribio')))
    if dry:
        return vuelven
    quedan = retirar_lo_escrito(contra, aka)
    for y in contra:
        if y['id'] in quedan:
            # ⚠️ lo que no se pudo sacar solo queda a la vista, con el aviso: «Deshacer» lo intenta de nuevo
            y.pop('pendiente', None)
            y['r'] = '⚠️ Dlx contestó otra cosa'
            y['porque'] = ('%s · ⚠️ Dlx contestó otra cosa antes de que se cerrara, y lo que escribió la regla (%s) no se '
                           'pudo sacar solo: sácalo con «Deshacer»' % (y.get('porque') or '', quedan[y['id']]))[:600]
        else:
            sacar.add(y['id'])
    d['solas'] = [y for y in d['solas'] if not (y.get('pendiente') and y.get('id') in sacar)]
    _guardar_solas(d)
    return vuelven


def frena_pendiente(y, resp, dlx_n, dlx_p, no_p, akas, real_de=None):
    """¿Dlx dijo otra cosa sobre lo que una entrada pendiente escribió? Pura. Una respuesta suya a esa pregunta
    (`resp`), y si escribió un alias, los frenos de R2 POR PERSONA: lo que contestó de ese nombre o ese par
    (`dlx_n`, `dlx_p`), una unión deshecha (`no_p`, pares de personas) o un `no_confundir` (`akas`)."""
    if y.get('id') in (resp or {}):
        return True
    a = (y.get('escribio') or {}).get('alias')
    if not a or len(a) < 2:
        return False
    per = _persona_de(real_de)
    par = frozenset((per(a[0]), per(a[1])))
    return bool(par in no_p or par in dlx_p or norm(_sin_bandera(a[0])) in dlx_n
                or _distintos_persona(a[0], a[1], akas, real_de))


def retirar_lo_escrito(entradas, aka):
    """Saca lo que escribieron unas entradas de `SOLAS` a las que Dlx les contestó otra cosa: el alias, de las filas que
    escribió la regla y si siguen diciendo eso (`filas_aka_a_sacar()`); la decisión de batalla, si es del ciclo.
    `{id: qué quedó}`: lo que no se pudo sacar solo (un alias sin fila conocida, un alta en la Lista)."""
    quedan, escritos = {}, []
    for y in entradas:
        esc = y.get('escribio') or {}
        if esc.get('alias'):
            fs = filas_escritas(esc)
            if fs:
                escritos += [(esc['alias'][0], esc['alias'][1], f) for f in fs]
            else:
                quedan[y['id']] = 'el alias «%s → %s»' % (esc['alias'][0], esc['alias'][1])
        if esc.get('alta'):
            quedan[y['id']] = 'el alta de %s con %s' % tuple(esc['alta'][:2])
    if escritos:
        import requests
        from escribir import _pedir
        filas, avisos = filas_aka_a_sacar(escritos, aka)
        for x in avisos:
            print('      ⚠️ %s' % x)
        if filas:
            _pedir('POST', '/values:batchUpdate', json={'valueInputOption': 'RAW', 'data': [
                {'range': 'AKAs!A%d:C%d' % (i, i), 'values': [['', '', '']]} for i in filas]})
    bats = [(y.get('escribio') or {}).get('batalla') for y in entradas if (y.get('escribio') or {}).get('batalla')]
    if bats:
        dd = _decisiones()
        for det in bats:
            v = (dd.get('batallas') or {}).get(clave_batalla(det))
            if v and str(v.get('por') or '').startswith('el ciclo'):
                dd['batallas'].pop(clave_batalla(det), None)
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(dd, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return quedan


def clave_sola(x):
    """🔑 La clave de UNA entrada de `SOLAS`: `«id:fila»`, con su primera fila de `Pendientes` (o su `t` si no tiene).

    🔴 «DESHACER» ERA POR PREGUNTA Y UNA PREGUNTA PUEDE TENER VARIAS ENTRADAS (revisión del frente, 20/11/2026). El id es
    `clave(tipo, detalle)`, el mismo en todas las filas de un nombre, y desde que un nombre que vuelve se pregunta otra vez
    en su evento (`pendientes.nombre_que_vuelve()`) R21 lo contesta una vez POR EVENTO: «LARRIX🇦🇷» es Terry en el #619
    (fila 1293) y en el #620, con el mismo id. Un clic en «Deshacer» del #620 deshacía también la del #619, que estaba
    bien: se borraban las dos reglas `quien`, el recálculo le devolvía a «LARRIX» los 2.500 del #619 y se reabrían las
    dos filas. Ahora se deshace la ENTRADA (`deshacer()`), y en la web cada una tiene su `k`. ⚠️ El id sigue en
    `deshechas()` —ninguna regla vuelve a contestar ese nombre, en ningún evento—: lo que Dlx deshizo no se lo vuelve a
    adivinar una regla."""
    fs = x.get('filas') or []
    return '%s:%s' % (x.get('id'), fs[0] if fs else _t_ms(x.get('t')))


def solas_web():
    """`[{id, k, tipo, sec, que, r, regla, porque, t}]`: lo resuelto solo en los últimos `SOLAS_DIAS` días y no
    deshecho, lo más nuevo primero. Va al Dashboard en `publicar_web()`. `t` en milisegundos (un número); `k`, la clave
    de la entrada (`clave_sola()`), que es lo que el Dashboard manda para deshacer."""
    corte = _ahora_ms() - SOLAS_DIAS * 86400000
    out = [dict({k: x.get(k) for k in ('id', 'tipo', 'sec', 'que', 'r', 'regla', 'porque')}, t=_t_ms(x.get('t')),
                k=clave_sola(x))
           for x in _solas_d().get('solas') or []
           if not x.get('deshecha') and not x.get('pendiente') and _t_ms(x.get('t')) >= corte]
    return sorted(out, key=lambda x: x['t'], reverse=True)[:300]


def filas_aka_a_sacar(escritos, v):
    """`(filas, avisos)`: las filas de AKAs que «Deshacer» borra. Pura. `escritos`: `[(alias, real, fila o None)]`;
    `v`: las filas A:C de la hoja.

    🔴 SÓLO LA QUE ESCRIBIÓ LA REGLA (la tercera revisión, 14/10/2026). «La última del par» no alcanzaba: si deshacer se
    caía después de borrar, el reintento borraba la ANTERIOR, que podía ser de Dlx. Con la fila anotada
    (`_agregar_akas()`), se borra ésa y sólo si sigue diciendo eso; sin fila (lo de antes de esto), sólo si el par está
    UNA vez. Si no, no se toca y se avisa."""
    filas, avisos = [], []
    for a, b, fila in escritos:
        k = (norm(_sin_bandera(a)), norm(_sin_bandera(b)))
        hay = [i for i, f in enumerate(v, 1) if len(f) >= 2 and (norm(_sin_bandera(f[0])), norm(_sin_bandera(f[1]))) == k]
        if fila:
            if fila in hay:
                filas.append(fila)
            else:
                avisos.append('la fila %d de AKAs ya no dice «%s → %s»: no se toca' % (fila, a, b))
        elif len(hay) == 1:
            filas.append(hay[0])
        elif hay:
            avisos.append('«%s → %s» está %d veces en AKAs y no sé cuál escribió la regla: no se toca' % (a, b, len(hay)))
    return sorted(set(filas)), avisos


def _sacar_akas(escritos):
    """Borra de la hoja AKAs las filas `alias -> real` que escribió una regla (Deshacer): ver `filas_aka_a_sacar()`."""
    import requests
    from escribir import _pedir
    v = _pedir('GET', '/values/%s' % requests.utils.quote('AKAs!A1:C800')).get('values', [])
    filas, avisos = filas_aka_a_sacar(escritos, v)
    for x in avisos:
        print('      ⚠️ %s' % x)
    datos = [{'range': 'AKAs!A%d:C%d' % (i, i), 'values': [['', '', '']]} for i in filas]
    if datos:
        _pedir('POST', '/values:batchUpdate', json={'valueInputOption': 'RAW', 'data': datos})
    return len(datos)


def _par_escrito(x):
    """El alias que escribió una entrada de `SOLAS`, normalizado: `(alias, real)`, o `None`."""
    a = (x.get('escribio') or {}).get('alias')
    return (norm(_sin_bandera(a[0])), norm(_sin_bandera(a[1]))) if a and len(a) >= 2 else None


def _par_de(x):
    """El par de personas que unió una entrada de `SOLAS`: el alias (`_par_escrito()`) o 🎭 el del disfraz
    (`escribio.par`, que no escribe alias sino `quien`), normalizado, o `None`."""
    a = _par_escrito(x)
    if a:
        return a
    b = (x.get('escribio') or {}).get('par')
    return (norm(_sin_bandera(b[0])), norm(_sin_bandera(b[1]))) if b and len(b) >= 2 else None


def filas_a_reabrir(hay, filas):
    """`(reabrir, no)`: las filas de `Pendientes` de lo deshecho que SIGUEN SIENDO las que cerró la regla —el mismo tipo,
    el mismo nombre, `Resuelto` y con esa regla en «Resuelto por»— y las que no (se tocaron después: no se pisan). Pura:
    `filas` es `{n: {columna: valor}}`.

    ⚠️ Y LA QUE CERRÓ `pendientes.barrer()` («el ciclo» a secas, la cuarta revisión del 14/10/2026): lo recuperado de
    una corrida a medias pudo cerrarse ahí —el nombre ya resolvía con el alias de la regla—, y Deshacer sacaba el alias
    sin reabrir la pregunta: quedaba un nombre sin pregunta."""
    si, no = [], []
    for x in hay:
        vs = {norm(_sin_bandera(v)) for v in x.get('variantes') or []}
        por = '%s (%s)' % (x.get('por') or 'el ciclo', x['rk']) if x.get('rk') else None
        for n in x.get('filas') or []:
            f = filas.get(n) or {}
            ok = (f.get('Tipo') == x.get('tipo') and str(f.get('Estado') or '').lower() == 'resuelto'
                  and (not vs or norm(_sin_bandera(f.get('Detalle'))) in vs)
                  and (f.get('Resuelto por') in (por, 'el ciclo') if por
                       else str(f.get('Resuelto por') or '').startswith('el ciclo')))
            (si if ok else no).append(n)
    return si, no


def deshacer(ids, dry=True):
    """↩️ LO QUE DLX DESHIZO EN EL DASHBOARD («Lo que se resolvió solo» → Deshacer): vuelve a ✅ Decidir y la regla
    no se le aplica más.

    Saca lo que la regla escribió —el alias de la hoja AKAs, la batalla de `decisiones.json` (sólo si la escribió el
    ciclo)— y reabre sus filas de `Pendientes`. ⚠️ UNA FILA NUEVA DE LA LISTA (un alta) NO SE BORRA SOLA: se avisa, y la
    saca una persona —borrar a alguien de la Lista es identidad—. Devuelve los ids que deshizo.

    🔑 `ids` trae claves de ENTRADA (`clave_sola()`, «id:fila», lo que manda el Dashboard desde el 20/11/2026) o ids de
    pregunta (lo de antes, sin «:»: deshace todas sus entradas). Con la clave, sólo esa: su regla `quien`, su batalla y
    sus filas. Las claves ya deshechas quedan en `deshechas_k` (el objeto las devuelve 30 días)."""
    pedidos = {str(i) for i in ids or () if str(i)}
    ya_k = set(_solas_d().get('deshechas_k') or [])
    claves = {i for i in pedidos if ':' in i} - ya_k
    nuevas = {i for i in pedidos if ':' not in i} - deshechas()
    if not nuevas and not claves:
        return []
    d = _solas_d()
    hay = [x for x in d.get('solas') or [] if not x.get('deshecha')
           and (x.get('id') in nuevas or clave_sola(x) in claves)]
    # 🔑 UNA UNIÓN ES UNA: deshacer «¿quién es Ckl?» deshace también «¿Ckl es BNA?», que R2 cerró con el mismo alias.
    # Si no, el alias se iba y la otra quedaba cerrada diciendo que eran la misma persona
    # 🎭 y el disfraz es una unión igual (revisión del punto 9, 20/11/2026): su par va con el del alias
    pares = {_par_de(x) for x in hay} - {None}
    hay += [x for x in d.get('solas') or [] if not x.get('deshecha') and x not in hay and _par_de(x) in pares]
    nuevas |= {x['id'] for x in hay}
    print('\n   ↩️ Dlx deshizo %d desde el Dashboard%s' % (len(nuevas), '' if hay else ' (ninguna la había cerrado una regla)'))
    for x in hay:
        print('      %s — %s · %s' % (x['id'], x.get('r'), (x.get('escribio') or {}) or 'no escribió nada'))
    if dry:
        return sorted(nuevas)
    from escribir import _pedir
    # ⚠️ TODAS las filas que la regla escribió para cada par (el mismo par dos veces en una corrida son dos filas); sin
    # ninguna conocida, una entrada sin fila (`filas_aka_a_sacar()` decide)
    akas, sin_fila = {}, {}
    for x in hay:
        if _par_escrito(x):
            a = x['escribio']['alias']
            fs = filas_escritas(x['escribio'])
            if fs:
                akas.setdefault(_par_escrito(x), set()).update((a[0], a[1], f) for f in fs)
            else:
                sin_fila.setdefault(_par_escrito(x), (a[0], a[1], None))
    escritos = [t for v in akas.values() for t in sorted(v)] + [v for k, v in sin_fila.items() if k not in akas]
    if escritos:
        print('      alias que se sacan de AKAs: %d' % _sacar_akas(escritos))
    bats = [x['escribio']['batalla'] for x in hay if (x.get('escribio') or {}).get('batalla')]
    if bats:
        dd = _decisiones()
        for det in bats:
            v = (dd.get('batallas') or {}).get(clave_batalla(det))
            if v and str(v.get('por') or '').startswith('el ciclo'):
                dd['batallas'].pop(clave_batalla(det), None)
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(dd, f, ensure_ascii=False, indent=1)
            f.write('\n')
    qs = claves_quien(hay)
    if qs:
        dd = _decisiones()
        for k in qs:
            v = (dd.get('quien') or {}).get(k)
            if v and str(v.get('por') or '').startswith('el ciclo'):
                dd['quien'].pop(k, None)
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(dd, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if any((x.get('escribio') or {}).get(k) for x in hay for k in ('campeon', 'evento')):
        dd = _decisiones()
        if deshacer_decisiones(dd, hay, _ahora_et()):
            with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(dd, f, ensure_ascii=False, indent=1)
                f.write('\n')
    for x in hay:
        if (x.get('escribio') or {}).get('alta'):
            print('      ⚠️ %s entró a la Lista con %s: esa fila queda (sacala a mano si no va)'
                  % tuple(x['escribio']['alta']))
    # ⚠️ SÓLO LA FILA QUE SIGUE SIENDO LA QUE SE CERRÓ: hasta 14 días después, alguien pudo haberla tocado
    filas = []
    if any(x.get('filas') for x in hay):
        import pendientes as _PE
        hoja = {n: {c: str((list(f) + [''] * _PE.ANCHO)[i]).strip() for i, c in enumerate(_PE.COLS)}
                for n, f in _PE._filas_con_n(_PE._hoja())}
        filas, otras = filas_a_reabrir(hay, hoja)
        for n in otras:
            print('      ⚠️ la fila %d de Pendientes ya no es la que cerró la regla: no se toca' % n)
    if filas:
        _pedir('POST', '/values:batchUpdate', json={
            'valueInputOption': 'RAW',
            'data': [{'range': 'Pendientes!F%d:H%d' % (n, n), 'values': [['Pendiente', '', '']]} for n in filas]})
    t = _ahora_ms()
    for x in hay:
        x['deshecha'] = t
        # ↩️ las que de verdad se reabrieron: sólo ésas las saltea `pendientes.barrer()` (las que no se tocaron, no)
        x['reabiertas'] = [n for n in x.get('filas') or [] if n in set(filas)]
    d['deshechas'] = sorted(deshechas() | nuevas)
    d['deshechas_k'] = sorted(ya_k | claves)
    # 🔑 y el par, para siempre: R2 no lo vuelve a unir aunque no haya pregunta (`pares_deshechos()`). 🔴 TAMBIÉN EL
    # DEL DISFRAZ (revisión del punto 9, 20/11/2026): sólo se guardaban los alias, y el disfraz escribe `quien`. Deshacer
    # «Leopold sedar 🇸🇳» (#563) dejaba el par vacío y en la corrida siguiente la 🇦🇷 (#593) cerraba «Es Verc (en sus 3
    # eventos)» con el #563 adentro otra vez
    d['pares_deshechos'] = sorted({tuple(x) for x in d.get('pares_deshechos') or [] if len(x) == 2}
                                  | {_par_de(x) for x in hay if _par_de(x)})
    _guardar_solas(d)
    return sorted(nuevas)


# ── 🤖 lo que propone bot/decidir_ia.py ─────────────────────────────────
# 🔑 Dlx, 19/12/2026: «asegurarnos que esa IA tenga bastante evidencia… intenta resolver tú una cosa con la evidencia que
# tenemos», y que sólo lo que la IA no sepa quede para una persona. El módulo junta las pruebas (la llave como está hoy en
# Discord, lo que se grabó, las inscripciones) y deja sus propuestas en `datos/decidir_ia.json`; acá se aplican por la
# MISMA puerta que las reglas (`resolver_solo()`), así que tienen su «Deshacer».
PROPUESTAS = os.path.join(BASE, 'datos', 'decidir_ia.json')
POR_IA = 'la IA (con pruebas)'
#: lo único que una propuesta puede hacer. Unir a dos personas o dar de alta, sólo con las dos reglas que Dlx aprobó el 19/12/2026
#: (R37 a un «¿es la misma persona?», R39 y R42); mover una cuenta, nunca
ACCIONES_IA = ('cerrar', 'campeon', 'evento', 'batalla', 'quien')


def _propuestas():
    if 'propuestas' not in _DATOS:
        try:
            with io.open(PROPUESTAS, encoding='utf-8') as f:
                _DATOS['propuestas'] = json.load(f) or {}
        except (OSError, ValueError):
            _DATOS['propuestas'] = {}
    return _DATOS['propuestas']


def _pista_ia(p):
    """🤖 «Parece «X»: por qué», de lo que no alcanzó para contestarse solo, o `''`."""
    x = (_propuestas().get('sugiere') or {}).get(p.get('id')) or {}
    if not x.get('r'):
        return ''
    if x['r'] not in (p.get('opciones') or []):
        # 👤 «Es X» también si la pregunta no lo ofrecía: se agrega primera, así se contesta de un toque. ⚠️ Si Dlx dijo que son dos,
        # no (`_son_distintos_de()`)
        if not (p.get('tipo') == 'Nombre desconocido' and x['r'].startswith('Es ') and p.get('opciones')):
            return ''
        try:
            if _son_distintos_de(p['detalle'], _svs_pregunta(p) or set())(x['r'][3:]):
                return ''
        except Exception:                                # noqa: BLE001
            return ''
        p['opciones'].insert(0, x['r'])
    return '🤖 Parece «%s»: %s' % (x['r'], str(x.get('porque') or '')[:360])


def _vigilado(p):
    """👁️ Lo que se lleva visto del nombre de esa pregunta (`bot/vigilancia.py`), o `{}` si no se mira."""
    x = ((_datos('vigilancia') or {}).get('casos') or {}).get(p.get('id')) or {}
    return x if x.get('que') and x.get('estado') in ('mira', 'pregunta') else {}


def _pista_vigila(p):
    x = _vigilado(p)
    if not x:
        return ''
    import vigilancia as V
    return V.pista(x)


def vigila_web():
    """`[{id, nombre, que, veces, estado, falta, visto, desde, hip}]` para «👁️ En vigilancia» del Dashboard: primero lo que ya hay que
    contestar."""
    xs = [dict(x, id=i) for i, x in ((_datos('vigilancia') or {}).get('casos') or {}).items() if x.get('que')]
    xs.sort(key=lambda x: (x.get('estado') != 'pregunta', not str(x['id']).startswith('fijo:'), not str(x['id']).startswith('cq:'), -int(x.get('veces') or 0)))
    return [{'id': x['id'], 'nombre': str(x.get('nombre') or '')[:60], 'que': x['que'][:160], 'veces': int(x.get('veces') or 0),
             'estado': x['estado'], 'falta': str(x.get('falta') or '')[:220], 'visto': [str(v)[:180] for v in x.get('visto') or []][:6],
             'desde': int(x.get('desde') or 0)} for x in xs[:120]]


def quien_seguro(p, real, padron=None, akas=None, sigue=False):
    """🎯 `({clave de quien: número}, '')` si «Es <real> (en este evento)» se puede escribir solo, o `({}, por qué no)`.
    Los mismos frenos que `aplicar()`: AKAs no los separa acá, `real` no compitió ya en esa llave con su nombre, y nunca
    fueron juntos ni en contra. `sigue` (R36): es el que pasó de ronda con otro nombre, así que su nombre ESTÁ en la llave;
    lo que no puede es estar en la misma ronda."""
    import construir_akas as AK
    padron = _datos('padron') or [] if padron is None else padron
    akas = (AK.cargar() or {}) if akas is None else akas
    x = _persona(real, padron, akas)
    if not x:
        return {}, 'no está en la Lista'
    real = x.get('raw') or x.get('full')
    svs_q = _svs_pregunta(p)
    if svs_q is None or alcance_alias(p['detalle'], real, akas, svs_q, _siglas()):
        return {}, 'AKAs dice que son dos personas'
    if (norm(_sin_bandera(p['detalle'])), norm(_sin_bandera(real))) in pares_deshechos():
        return {}, 'Dlx deshizo esa unión'
    claves = claves_quien_de(p)
    if not claves:
        return {}, 'no sé de qué evento es'
    if sigue and _rondas_juntos(real, norm(_sin_bandera(p['detalle'])), _llaves_t1()):
        return {}, 'van en la misma ronda de una llave'
    for n in set(claves.values()) if not sigue else ():
        if norm(_sin_bandera(real)) in _nombres_de_llave(_llaves_t1().get(str(n)) or {}):
            return {}, 'ya compitió en el #%s con su nombre' % n
    if _jugaron_juntos(real, p['detalle'], resultados=False):
        return {}, 'compitieron juntos o en contra'
    return claves, ''


def aplicar_propuestas(preguntas, dry=True):
    """🤖 Aplica lo que `bot/decidir_ia.py` dejó en `listas`: `{id: {r, regla, porque, releer}}`. Devuelve los ids.

    ⚠️ LA RESPUESTA SE VUELVE A INTERPRETAR ACÁ, con la pregunta de HOY (`interpretar()`): si ya no es una de sus
    opciones, no se aplica. ⚠️ Y SE ESCRIBE ANTES DE CERRAR, como R4 y R24: anotado como pendiente
    (`anotar_pendientes()`), después la decisión, y la fila al final (`flush_solas()`). En `decisiones.json` va «por: el
    ciclo (…)», que es lo que «Deshacer» sabe sacar; en `Pendientes` y en el Dashboard, la regla o la IA."""
    listas = _propuestas().get('listas') or {}
    camp, evs, bats, quien, releer, ids = {}, {}, {}, {}, [], set()
    pares, de_alias, altas = [], set(), {}
    for p in preguntas:
        x = listas.get(p['id'])
        if not isinstance(x, dict) or not x.get('r') or x.get('regla') not in REGLAS:
            continue
        al = x.get('alta') if (x['regla'], p['tipo']) in (('R39', 'alta'), ('R42', 'alta'), ('R42', 'conflicto')) else None
        acc = (('alta', al) if al else ('cerrar', YA_NO) if x['r'] == YA_NO else interpretar(p, x['r']))
        if not acc or acc[0] not in ACCIONES_IA + ('alta',) + (('unir',) if x['regla'] == 'R37' else ()):
            continue
        que, dato = acc
        regla, porque, esc, claves = x['regla'], str(x.get('porque') or ''), {}, {}
        if que == 'campeon':
            esc = {'campeon': p['detalle']}
            # ⚠️ `pendientes.reabrir_varios()` busca «ganó X … campeón»
            porque = 'campeón: ' + porque
        elif que == 'evento':
            esc = {'evento': p['detalle']}
        elif que == 'batalla':
            esc = {'batalla': p['detalle']}
        elif que == 'quien':
            claves, por_no = quien_seguro(p, dato, sigue=x['regla'] == 'R36')
            if not claves:
                print('   🤖 «%s» no se aplica: %s' % (p['detalle'][:40], por_no))
                continue
            esc = {'quien': sorted(claves)}
        elif que == 'unir':
            esc = {'alias': [dato[0], dato[1]]}
        elif que == 'alta':
            esc = {'alta': [dato['n'], dato['id']]}
        if not resolver_solo(p, x['r'], regla, porque, por=POR_IA if regla == 'IA' else 'el ciclo', escribio=esc):
            continue
        ids.add(p['id'])
        por = 'el ciclo (%s)' % regla
        if que == 'campeon':
            camp[p['detalle']] = (dato, por)
        elif que == 'evento':
            evs[p['detalle']] = {'decision': dato, 'por': por, 'nota': porque[:300]}
        elif que == 'batalla':
            bats[clave_batalla(p['detalle'])] = {'ganador': dato, 'batalla': p['detalle'], 'por': por, 'nota': porque[:300]}
        elif que == 'quien':
            for k in claves:
                quien[k] = {'es': dato, 'antes': _sin_bandera(p['detalle']).strip(), 'por': por, 'nota': porque[:200]}
        elif que == 'unir':
            pares.append([dato[0], dato[1], ''])
            de_alias.add(p['id'])
        elif que == 'alta':
            altas[p['id']] = (dato['n'], dato.get('cc') or '', dato['id'], 'alta automática · /card, Miembro de DRA · %s' % _ahora_et())
        if que in ('campeon', 'batalla') or x.get('releer'):
            releer.append(p)
    if dry or not ids:
        return ids
    anotar_pendientes(ids, dry=False)
    try:
        if camp or evs or bats or quien:
            d, t = _decisiones(), _ahora_et()
            for det, (c, por) in camp.items():
                poner_campeon(d.setdefault('eventos', {}), det, c, t, por)
            # ⚠️ lo que ya decidió una persona no se pisa
            for sec, xs in (('eventos', evs), ('batallas', bats), ('quien', quien)):
                for k, v in xs.items():
                    d.setdefault(sec, {}).setdefault(k, dict(v, cuando=t))
            with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(d, f, ensure_ascii=False, indent=1)
                f.write('\n')
    except Exception:
        retirar_pendientes(ids, dry=False)
        raise
    # 🪪 la Lista y AKAs, como en `por_discord()`: lo que no se pudo escribir se retira y la pregunta sigue abierta
    if altas:
        import lista_raperos as LR
        try:
            entraron = LR.agregar_varios(list(altas.values()), aplicar=True) or {}
        except Exception:
            retirar_pendientes(set(altas), dry=False)
            raise
        fuera = {i for i, x in altas.items() if x[2] not in entraron}
        retirar_pendientes(fuera, dry=False)
        ids -= fuera
    if pares:
        try:
            poner_filas_aka(de_alias, _agregar_akas(pares, []), dry=False)
        except Exception:
            retirar_pendientes(de_alias, dry=False)
            raise
    releer_por_r24(releer, por='R27')
    return ids


def deshacer_decisiones(d, hay, cuando):
    """↩️ Saca de `decisiones.json` el campeón y la decisión de evento que escribieron unas entradas de `SOLAS`, sólo si
    siguen siendo del ciclo. Pura sobre `d`; devuelve cuántas. 🔴 Hasta el 19/12/2026 «Deshacer» reabría la pregunta de R24 y
    de R26 y dejaba el campeón escrito: el lector lo seguía aplicando."""
    n, evs = 0, d.setdefault('eventos', {})
    for x in hay or ():
        esc = x.get('escribio') or {}
        if esc.get('campeon'):
            _k, v = entrada_evento(evs, esc['campeon'])
            if isinstance(v, dict) and v.get('campeon') and str(v.get('por') or '').startswith('el ciclo'):
                sacar_campeon(evs, esc['campeon'], cuando, 'Dlx (Deshacer)')
                n += 1
        if esc.get('evento') and str((evs.get(esc['evento']) or {}).get('por') or '').startswith('el ciclo'):
            evs.pop(esc['evento'])
            n += 1
    return n


def claves_quien(hay):
    """Las claves de `quien` (decisiones.json) que escribieron unas entradas de `SOLAS`, para «Deshacer». Pura. R21 deja
    una (texto); 🎭 la del disfraz, una por evento de ese nombre (`disfraz_en()`), en una lista."""
    out = []
    for x in hay or ():
        q = (x.get('escribio') or {}).get('quien')
        if isinstance(q, str):
            q = [q]
        out += [k for k in (q if isinstance(q, (list, tuple)) else ()) if isinstance(k, str) and k]
    return out


def _por_otro(match):
    """¿Un alta que buscó OTRA persona con /card (`por: 'otro'`)? Lo dice `registrar_ids.match_alta()`; las filas de
    antes sólo traían «sv FFA» —el camino propio siempre agrega el motivo—."""
    m = str(match or '').strip()
    return bool(re.match(r'^sv \S+$', m)) or 'lo buscó otra persona' in m


_AKAS = []


def _son_distintos_de(det, svs=()):
    """`f(nombre) -> bool`: si ese nombre está marcado como OTRA persona que `det` en AKAs (`no_confundir`), con la
    bandera y el servidor de esta pregunta (`distintos_aca()`): lo del Force 🇲🇽 de FVS no vale para el Force de URBF."""
    try:
        import construir_akas as AK
        if not _AKAS:
            _AKAS.append(AK.cargar() or {})
        sig = _siglas()
        return lambda y: distintos_aca(det, y, _AKAS[0], svs, sig)
    except Exception:                                    # noqa: BLE001
        return lambda y: False


def _ms_iso(x):
    """`'2026-10-12T20:14:31'` (UTC, como lo guarda `bot/anuncios.py`) → ms, o `None`."""
    try:
        t = datetime.datetime.fromisoformat(str(x or '').replace('Z', ''))
        return int(t.replace(tzinfo=datetime.timezone.utc).timestamp() * 1000)
    except ValueError:
        return None


def _dueno_de_cuenta(did):
    """🪪 De quién es una cuenta que NO es la de su fila de la Lista: las «otras cuentas» que Dlx decidió
    (`akas_a_mano.json`, `cuentas`: {persona: [ids]}). «@tenacious_dragon_23394» es la otra cuenta de Shadow (Dlx, 10/11 y
    16/11/2026); sin esto la pista del #654 decía sólo la cuenta, y lo que había que saber era de quién es."""
    for persona, ids in ((_datos('akas_a_mano') or {}).get('cuentas') or {}).items():
        if str(did) in [str(x) for x in ids or []]:
            return persona
    return None


def _cuentas_insc(p, hist=False):
    """🔎 R17: `[{id, usuario, nombre, sv, real}]` de las cuentas que se anotaron CON ESE NOMBRE para el evento de la
    pregunta: en su servidor, desde 12 h antes de la llave hasta que terminó (`_ventana()`), sola o como la de la
    pareja que lleva su usuario (`es_su_usuario()`). `real`: su nombre en la Lista, si está.

    🔑 «TRRR 🇦🇷» (#462) lo escribió la cuenta de BNA a las 4:14 PM ET y la llave salió a las 8:26 PM; las opciones eran
    Hassan, nuevo o troll. ⚠️ Es una opción, no una respuesta: el staff anota a otros (Player a Steven).

    📜 `hist`: Y TAMBIÉN DEL HISTORIAL (`datos/inscritos_hist.json`; la auditoría de los lectores, punto 9, 19/11/2026).
    `anuncios.json` guarda las últimas 4.000 y hoy arranca el 16/10: de un evento de antes no ve ninguna inscripción,
    aunque el historial la tenga. Del historial salen sólo las de UN nombre (no guarda parejas), con la hora que trae el
    id del mensaje (`_ms_de_mensaje()`), y sin usuario: lo que se sabe de esa cuenta lo dice `cuenta_dicha()`.
    ⚠️ SÓLO LO PIDE EL DISFRAZ (`disfraz_en()`), no R17 ni R21: medido el 19/11/2026 sobre las 270 preguntas sin
    contestar, con el historial R21 cerraba dos más de UNA sola inscripción —«SYEPORUTE 🏴‍☠️» (#460) como Benjixo, que
    la 4.37 dejó sin unir a propósito, y «silence papá de nexus 🇵🇪» (#622)—. Eso es cambiarle los datos a una regla
    prendida, y lo que se le pidió a ésta es lo contrario: ninguna de una sola inscripción."""
    k = norm(_sin_bandera(p.get('detalle')))
    if len(k) < 2 or p.get('tipo') != 'Nombre desconocido':
        return []
    ins = (_datos('anuncios') or {}).get('inscripciones') or []
    por_id = _lista_por_id()
    out, vistos = [], set()

    def sumar(did, sv, usuario, nombre):
        vistos.add(did)
        out.append({'id': did, 'usuario': usuario, 'nombre': nombre[:40], 'sv': [sv], 'real': por_id.get(did),
                    'dueno': _dueno_de_cuenta(did) if not por_id.get(did) else '', 'rol': _con_rol_en(did, sv)})
    for n in _nums(p):
        try:
            ev, desde, hasta = _ventana(n)
        except Exception:                                # noqa: BLE001
            continue
        if not ev or desde is None:
            continue
        for x in ins:
            did = str(x.get('discord_id') or '')
            if x.get('servidor') != ev[1] or not did.isdigit() or did in vistos:
                continue
            t = _ms_iso(x.get('cuando'))
            if t is None or not (desde - 12 * 3600000 <= t <= hasta):
                continue
            ns = _nombres_insc(x.get('texto'))
            if not ((len(ns) == 1 and ns[0] == k) or (len(ns) > 1 and k in ns and es_su_usuario(k, x.get('quien')))):
                continue
            sumar(did, ev[1], str(x.get('quien') or ''), str(x.get('texto') or ''))
        for t, did, _m in (_hist_por_nombre().get((ev[1], k)) or ()) if hist else ():
            if did not in vistos and desde - 12 * 3600000 <= t <= hasta:
                sumar(did, ev[1], '', k)
    return out


def _con_rol_en(did, sv):
    """¿Esa cuenta es organizadora, staff o host en ese servidor? (`llaves_a_entrada.con_rol()`). Sin saberlo, no."""
    try:
        if os.path.join(BASE, 'bot') not in sys.path:
            sys.path.append(os.path.join(BASE, 'bot'))
        import llaves_a_entrada as _LAE
        return _LAE.con_rol(did, sv)
    except Exception:                                    # noqa: BLE001
        return False


def _preguntas_de_alias(preguntas, alias, real, real_de=None):
    """Las preguntas abiertas que contesta «`alias` es `real`»: el «¿es la misma persona?» de ese par —POR PERSONA:
    «¿Ckl es Hinjkybesuk?» también, si Hinjkybesuk ya es BNA (`real_de`)— y el «¿quién es `alias`?». Para R2."""
    per = _persona_de(real_de)
    ka, quiero = norm(_sin_bandera(alias)), {per(alias), per(real)}
    out = []
    for q in preguntas or ():
        m = _DOS_RE.match(q.get('detalle') or '') if q.get('tipo') == 'Alias posible' else None
        if m and {per(m.group(1)), per(m.group(2))} == quiero:
            out.append(q)
        elif q.get('tipo') == 'Nombre desconocido' and norm(_sin_bandera(q.get('detalle'))) == ka:
            out.append(q)
    return out


def _distintos_persona(a, b, akas, real_de=None):
    """¿Un `no_confundir` de AKAs dice que `a` no es `b`? POR PERSONA (`real_de`): «Ckl no es Hinjkybesuk» es también
    «Ckl no es BNA» si Hinjkybesuk ya es BNA. Para `dos_nombres()`, donde antes se comparaban los nombres escritos."""
    return nota_no_confundir(a, b, akas, real_de) is not None


def nota_no_confundir(a, b, akas, real_de=None):
    """La nota del `no_confundir` de AKAs que dice que `a` no es `b` (`''` si no trae), o `None` si ninguno lo dice. Por
    persona, como `_distintos_persona()`. La usa `cierre_dos()` para decir en la respuesta QUIÉN lo dijo y cuándo."""
    per = _persona_de(real_de)
    pa, pb = per(a), per(b)
    na, nb = norm(_sin_bandera(a)), norm(_sin_bandera(b))
    for x in (akas or {}).get('no_confundir') or []:
        if len(x) < 2:
            continue
        if ({per(x[0]), per(x[1])} == {pa, pb}
                or {norm(_sin_bandera(x[0])), norm(_sin_bandera(x[1]))} == {na, nb}):
            return str((x[2] if len(x) > 2 else '') or '').strip()
    return None


def _lo_que_dlx_contesto(preguntas, respuestas, hechas, real_de=None):
    """`({nombres}, {frozenset(par)})` normalizados sobre los que Dlx ya dijo algo: lo contestado sin aplicar
    (`respuestas`) y las filas de `Pendientes` que resolvió él (`hechas`). Frenan a R2. Los pares, POR PERSONA
    (`real_de`): «¿Ckl es Hinjkybesuk?» contestado es también «¿Ckl es BNA?»."""
    per = _persona_de(real_de)
    nombres, pares = set(), set()

    def sumar(tipo, det, variantes=()):
        if tipo == 'Nombre desconocido':
            nombres.update(norm(_sin_bandera(v)) for v in list(variantes or ()) + [det] if v)
        m = (_DOS_RE.match(det or '') or _DOS_C_RE.match(det or '')) if tipo == 'Alias posible' else None
        if m:
            pares.add(frozenset((per(m.group(1)), per(m.group(2)))))
    for p in preguntas or ():
        if p['id'] in (respuestas or {}):
            sumar(p['tipo'], p['detalle'], p.get('variantes'))
    for _n, d in hechas or ():
        sumar(str(d.get('Tipo') or ''), str(d.get('Detalle') or ''))
    nombres.discard('')
    return nombres, pares


def _por_servidor(sv):
    """`{nombre normalizado: real}` de lo que en ESE servidor es otra persona (`akas_a_mano.json`, `por_servidor`)."""
    ps = ((_datos('akas_a_mano') or {}).get('por_servidor') or {}).get(sv) or {}
    return {norm(_sin_bandera(a)): b for a, b in ps.items()}


def _canon(real_de, sv):
    """`f(lado) -> clave`: un lado como lo dice la Lista —el alias del servidor, después los AKAs—, normalizado."""
    ps = _por_servidor(sv)

    def f(x):
        x0 = _sin_bandera(lado_limpio(x)).strip()
        return real_de(ps.get(norm(x0), x0))
    return f


def _personas(lado):
    """Los integrantes de un lado: «Oasis, Letrao🇨🇱» son dos."""
    return [x for x in re.split(r'\s*(?:,|\+|&)\s*', str(lado or '')) if x.strip()]


def _evento_llave(ev, sv, fecha, ll=None):
    """`(número, llave)` del evento cargado con ese nombre, servidor y fecha (`datos/llaves_t1.json`), o `(None, None)`."""
    for n, L in (ll if ll is not None else _llaves_t1()).items():
        if (norm(_limpio(L.get('nombre'))) == norm(_limpio(ev)) and L.get('fecha') == fecha
                and (not L.get('sv') or L.get('sv') == sv)):
            return n, L
    return None, None


def copia_de(det, ll, canon):
    """🔑 R4: `(número, [lados], ganador)` de la batalla YA RESUELTA de la que `det` (una «Batalla sin ganador») es copia
    —el mismo evento, la misma ronda y los mismos lados por AKAs—, o `None`. Pura.

    FVS UNDER (#461) se leyó de dos mensajes: el segundo, con las semis y la final vacías, volvió a meter los cuatro
    cuartos con los nombres crudos («Rfran🇪🇸 vs Ricard🇪🇨»), y cada uno quedó «sin ganador» aunque el cuartos ya estaba
    cargado (Refran–Richard, ganó Refran). Contestar «Ganó X» lo habría contado dos veces."""
    x = partes_batalla(det)
    if not x or len(x[4]) < 2:
        return None
    ev, sv, fecha, ronda, lados = x
    n, L = _evento_llave(ev, sv, fecha, ll)
    if not L:
        return None
    quiero = {canon(l) for l in lados}
    for R in L.get('rondas') or []:
        if ronda_canon(R.get('r')) != ronda_canon(ronda):
            continue
        for b in R.get('b') or []:
            nota = str(b[2] if len(b) > 2 else '').lower()
            if not b or not b[1] or 'sin ganador' in nota or 'nadie siguió' in nota:
                continue
            if {canon(l) for l in b[0]} == quiero:
                return n, list(b[0]), b[1]
    return None


def pedazo_de(match, sv, fecha, ll, canon):
    """🔑 R12: `(número, nombre)` del evento cargado que YA TIENE todas las batallas de un «Bracket incompleto» —el mismo
    servidor, ±1 día, las mismas personas en cada batalla—, o `None`. Pura.

    «LA REDENCION VOL.3» (FFA, 10/10/2026) traía «OASIS, LETRAO vs Verc» y «SNOW vs tam»: las semis del #447 LA
    REDENCION, que ya contaba con Oasis y Letrao campeones.

    🔴 (la revisión del 14/10/2026) CON UNA SOLA BATALLA NO ALCANZA: «final: WALKER SANITY vs NOXVELL» (11/10) se cerró
    como pedazo de un evento del 10/10 donde esos dos se cruzaron en cuartos. Ahora pide DOS batallas o más, TODAS en
    ese evento, y cada una en la MISMA ronda cuando la pregunta la dice."""
    segs = segmentos_llave(match)
    if len(segs) < 2:
        return None

    def dia(f):
        m = re.match(r'^(\d{1,2})/(\d{1,2})$', str(f or ''))
        return datetime.date(2026, int(m.group(2)), int(m.group(1))) if m else None
    d0 = dia(fecha)
    if not d0:
        return None
    for n, L in ll.items():
        dl = dia(L.get('fecha'))
        # el 31/12 y el 1/1 también son días seguidos: las fechas vienen sin año
        dif = abs((dl - d0).days) if dl else 99
        if L.get('sv') != sv or min(dif, 365 - dif) > 1:
            continue
        # cada batalla de la llave como (ronda, el conjunto de su gente); una triple viene en filas con el mismo ganador
        bats = []
        for R in L.get('rondas') or []:
            rc, por_g = ronda_canon(R.get('r')), {}
            for b in R.get('b') or []:
                gente = {canon(p) for lado in b[0] for p in _personas(lado)}
                if b[1] and 'triple' in str(b[2] if len(b) > 2 else '').lower():
                    por_g.setdefault(canon(b[1]), set()).update(gente)
                else:
                    bats.append((rc, gente))
            bats += [(rc, g) for g in por_g.values()]

        def esta(r, lados):
            gente = {canon(p) for lado in lados for p in _personas(lado)}
            return any(g == gente and (r not in ORDEN_RONDAS or rc == r) for rc, g in bats)
        if all(esta(r, lados) for r, lados, _p in segs):
            return n, L.get('nombre')
    return None


def borraria_otra(p, ll, canon):
    """🔴 `(número, por qué)` del evento CARGADO que «No cuenta» en esta pregunta borraría siendo OTRA llave, o `None`.
    Pura sobre `ll` (`datos/llaves_t1.json`) y `canon` (`_canon()`).

    La decisión de un evento se guarda por «nombre · sv · fecha» (`_decision_de_evento()`), y con esa clave el lector
    lo descarta y `procesar_entrada.sacar_descartados()` borra sus filas de las tres hojas. Dos llaves «(sin titulo)» del
    mismo servidor y día tenían la misma: la #7 de ✅ Decidir (LKR, 10/11, «final: SWEET P vs Rife») colgaba del #601,
    cuya final es Adriagner vs Calíz, y «No cuenta» ahí borraba el #601 entero —8 personas, 27.500 pts—; la #30 (LKR,
    17/11, «final: Soul B vs Adriagner») hacía lo mismo con el #659 de Puppy (auditoría de los lectores, 19/11/2026).
    Desde ese día el lector les da nombre propio (`llaves_a_entrada.choques_sin_titulo()`), pero las preguntas que ya
    estaban siguen con la clave compartida.

    Es OTRA llave si alguna batalla de la última ronda que trae la pregunta no está en el evento cargado —ni la misma
    ronda ni la misma gente—; si no trae batallas (un «Evento dudoso»), si su link no es uno de los del evento. ⚠️ POR LAS
    BATALLAS ANTES QUE POR EL LINK: el de la #7 era el de la llave del #601 —el lector lo tomaba por (nombre, servidor,
    fecha), que era el mismo—, y una reposteada es el mismo evento con otro mensaje. ⚠️ Y la misma llave sí se puede
    sacar: la que se cargó y después el organizador dejó sin campeón trae sus batallas. Los 5 vidas («Vidas cargado») no
    pasan por acá: «No cuenta» existe justamente para sacarlos."""
    if p.get('tipo') not in ('Bracket incompleto', 'Evento dudoso'):
        return None
    partes = [x.strip() for x in str(p.get('detalle') or '').split(' · ')]
    if len(partes) != 3:
        return None
    n, L = _evento_llave(partes[0], partes[1], partes[2], ll)
    if not L:
        return None
    segs = ultima_ronda(p.get('match'))[1]
    if not segs:
        mids = {str(u).rstrip('/').rsplit('/', 1)[-1] for u in L.get('links') or []}
        cm = _msg_de_link(p.get('link'))
        return (n, 'su llave es otro mensaje') if cm and mids and cm[1] not in mids else None
    bats = [(ronda_canon(R.get('r')), {canon(x) for lado in (b[0] if b else []) for x in _personas(lado)})
            for R in L.get('rondas') or [] for b in R.get('b') or []]
    for r, lados, _p in segs:
        gente = {canon(x) for lado in lados for x in _personas(lado)}
        if not any(rc == r and g == gente for rc, g in bats):
            fin = [' vs '.join(_sin_bandera(x).strip() for x in (b[0] if b else []))
                   for R in L.get('rondas') or [] if ronda_canon(R.get('r')) == r for b in R.get('b') or []]
            return n, 'su %s es %s; la de esta pregunta, %s' % (
                r, ' y '.join(fin) or 'otra', ' vs '.join(_sin_bandera(x).strip() for x in lados))
    return None


def nadie_como_las_demas(det, bat_dec, abiertas):
    """🔑 R6: `[decisiones]` de las OTRAS batallas de esa misma ronda, si TODAS se contestaron «nadie siguió» —por el
    organizador o por Dlx— y no queda otra sin contestar; si no, `None`. Pura.

    DEM UZBEKISTAN FECHA 2 (FFA, 13/10/2026): el organizador contestó «nadie siguió» a los dos tríos de octavos que le
    preguntó; el tercero no se lo preguntaron (el mensaje lleva cuatro batallas como mucho, `finales.MAX_PREGUNTAS`)."""
    x = partes_batalla(det)
    if not x:
        return None
    ev, sv, fecha, ronda, _l = x
    pref = '|'.join([norm(ev), sv.upper(), fecha, norm(ronda)]) + '|'
    yo = clave_batalla(det)
    otras = [v for k, v in (bat_dec or {}).items() if k.startswith(pref) and k != yo]
    if not otras or any((v or {}).get('ganador') != NADIE for v in otras):
        return None
    for q in abiertas or ():
        y = partes_batalla(q.get('detalle')) if q.get('tipo') == 'Batalla sin ganador' else None
        if y and clave_batalla(q['detalle']) != yo and '|'.join([norm(y[0]), y[1].upper(), y[2], norm(y[3])]) + '|' == pref:
            return None
    return otras


def vidas_no_suma(det, eventos, ll, decision, sacar=()):
    """🔑 R1: por qué un «Vidas cargado» ya no hace falta, o `''`. Pura: `decision` es `decision_evento()`; `sacar`, los
    números sacados (`numeros_a_sacar()`).

    «MAÑANA DE LLUVIA VOL 1» (FFA, 07/10/2026) se leyó como 5 vidas y se cargó dos veces (#420, #421); se sacaron por
    número y el evento quedó como lo que era, una llave común (#419). ⚠️ SE CIERRA SIN DECISIÓN: un «No cuenta» va por
    nombre y se llevaría el #419 (NOVEDADES 2.51).

    ⚠️ (la revisión del 14/10/2026) MIRA TODOS LOS CARGADOS CON ESE NOMBRE, MENOS LOS SACADOS: con el primero que
    apareciera, un #420 sacado podía tapar al #419. Y SI NO HAY NINGUNO, NO SE CIERRA: puede ser que `procesar_entrada`
    no lo haya cargado TODAVÍA (falló esa corrida), y «no está cargado» la cerraba para siempre."""
    partes = [x.strip() for x in str(det or '').split(' · ')]
    if len(partes) != 3 or not eventos:
        return ''
    ev, sv, fecha = partes
    if decision is not None:
        return 'ya está decidido: «%s»' % decision
    ns = [k for k, v in eventos.items() if len(v) > 2 and norm(_limpio(v[0])) == norm(_limpio(ev))
          and v[1] == sv and v[2] == fecha and not (str(k).isdigit() and int(k) in set(sacar or ()))]
    if not ns:
        return ''
    rondas = {}
    for n in ns:
        rs = [str(R.get('r') or '') for R in ((ll or {}).get(str(n)) or {}).get('rondas') or []]
        if not rs or any(re.search(r'vidas?', r, re.I) for r in rs):
            return ''                                   # éste sí puede ser el 5 vidas, o no se sabe
        rondas[n] = rs
    return ('%s con ese nombre %s una llave común (%s), no este 5 vidas: éste no suma por ningún lado'
            % (', '.join('el #%s' % n for n in ns), 'es' if len(ns) == 1 else 'son',
               ', '.join(rondas[ns[0]][:4])))


_ESCALA_RE = re.compile(r'^ESCALA: la ronda «([^»]+)» no tiene valor en la escala (\S+)')


def cobran_ronda(ll, nums, puesto):
    """🔑 R19: `'#418: Badterne 625, …'` si en el evento cargado (`datos/llaves_t1.json`, la tabla con la que pagó el
    motor) TODOS los de ese puesto ya cobran algo; `''` si alguno sigue en 0, si no hay nadie ahí o si no está. Pura."""
    out = []
    for n in nums or ():
        tabla = ((ll or {}).get(str(n)) or {}).get('tabla') or []
        ahi = [f for f in tabla if len(f) > 2 and norm(f[1]) == norm(puesto)]
        if not ahi or any(not isinstance(f[2], (int, float)) or f[2] <= 0 for f in ahi):
            return ''
        out.append('#%s: %s' % (n, ', '.join('%s %s' % (f[0], f[2]) for f in ahi[:4])
                                + (' y %d más' % (len(ahi) - 4) if len(ahi) > 4 else '')))
    return '; '.join(out)


#: `SUMA: el puesto «Subcampeón» reparte 12500 y vale 5000 — …`, de `motor.procesar()` (guía, Parte 2 §13)
_SUMA_RE = re.compile(r'^SUMA: el puesto «([^»]+)» reparte (\d+) y vale (\d+)')


def _suma_de(L, etq, tablas):
    """`(reparte, vale, sin_campeon)` del puesto `etq` en el evento cargado `L`: lo que suman los PUNTOS de su tabla en
    ese puesto, y lo que vale hoy con su escala y su final (`motor.vale_el_puesto()`); `None` si no se puede contar. ⚠️
    Los puntos, no los aportes que suma el motor: ver por qué no alcanza solo en `suma_ya_no()`."""
    import motor as MO
    pu = next((k for k, v in MO.ETIQUETA.items() if MO.norm(v) == MO.norm(etq)), None)
    tab = (tablas or {}).get(str((L or {}).get('escala') or ''))
    if pu not in MO.PUESTOS_SUMA or not tab:
        return None
    tabla = (L or {}).get('tabla') or []
    ahi = [f for f in tabla if len(f) > 2 and MO.norm(f[1]) == MO.norm(etq)]
    if not ahi or any(not isinstance(f[2], (int, float)) for f in ahi):
        return None
    rondas = (L or {}).get('rondas') or []
    doble = any(MO.ronda_de(R.get('r')) == MO.DOBLE_P for R in rondas)
    final = next((b for R in rondas if MO.ronda_de(R.get('r')) == 'final' for b in R.get('b') or []), None)
    # la de R24 como la ve el motor —la primera final, sin ganador y con la nota— y sin nadie cobrando de campeón
    sin = bool(final and not doble and MO.final_sin_campeon(final[1] if len(final) > 1 else '',
                                                             final[2] if len(final) > 2 else '')
               and not any(MO.norm(f[1]) == MO.norm(MO.ETIQUETA['campeon']) for f in tabla if len(f) > 1))
    return int(sum(f[2] for f in ahi)), MO.vale_el_puesto(tab, pu, sin), sin


def suma_ya_no(det, ll, nums, tablas):
    """🧹 La prueba de que el aviso de SUMA `det` de los eventos `nums` ya no sale, o `''`. Pura (`ll`: las llaves
    cargadas; `tablas`: `{escala: {puesto: puntos}}`).

    🔴 #8 Y #9 DE ✅ DECIDIR (auditoría de los lectores, 19/11/2026). El motor avisaba «el puesto «Subcampeón» reparte
    12500 y vale 5000» en el #611 (Shaoling Battles 1v1 3, FDS, 29/09) y «reparte 17500 y vale 7500» en el #613 (RED
    BULL LKR, 18/10): una final sin campeón (R24) le paga a cada finalista el promedio de 1.º y 2.º, y el chequeo lo
    comparaba contra el subcampeón solo. El 17/11 el motor dejó de dar ese aviso (`motor.vale_el_puesto()`), pero las
    dos preguntas seguían abiertas: nada sabe que un aviso del motor dejó de salir. Se cierran como R19 cierra uno de
    ESCALA: mirando el evento cargado (`datos/llaves_t1.json`, la tabla con la que pagó el motor).

    ⚠️ SÓLO SI EL REPARTO ES EL MISMO QUE AVISÓ Y AHORA ENTRA EN LO QUE VALE. La tabla tiene los puntos finales y el
    motor suma los aportes del puesto, y no son lo mismo: medido el 19/11/2026 sobre las 298 llaves cargadas, con los
    puntos de la tabla 47 puestos de 27 eventos parecen repartir de más —pandillas con su piso de equipo, revividos,
    drafteados, walk-ins— y el motor no avisó de ninguno. «Ya entra» sola no prueba nada. Si lo que reparte cambió (otro
    reparto, otra carga), no se adivina: queda para Dlx. Así sólo cierra cuando lo único que cambió es cuánto vale el
    puesto, que es justo lo que arregló el 17/11.

    ⚠️ Y QUE NINGÚN OTRO EVENTO CARGADO DÉ ESE MISMO AVISO. `pendientes.anotar_varios()` no repite una pregunta con el
    mismo texto, así que una fila puede estar hablando por varios: el #616 (no se k poner style, DDS, 28/10) avisaba lo
    mismo que el #613 y cayó en su fila. Si alguno todavía reparte eso de más, la pregunta sigue."""
    m = _SUMA_RE.match(str(det or ''))
    if not m or not nums:
        return ''
    etq, reparte, vale_antes = m.group(1), int(m.group(2)), int(m.group(3))
    out = []
    for n in nums:
        s = _suma_de((ll or {}).get(str(n)), etq, tablas)
        if not s or s[0] != reparte or s[0] > s[1]:
            return ''
        out.append('en el #%s cargado «%s» reparte %d y hoy vale %d%s' % (
            n, etq, s[0], s[1],
            ' (final sin campeón: 1.º + 2.º entre los dos finalistas, desde el 17/11)' if s[2] else ''))
    for k, L in (ll or {}).items():
        if str(k) in {str(n) for n in nums}:
            continue
        s = _suma_de(L, etq, tablas)
        if s and s[0] == reparte and s[1] == vale_antes and s[0] > s[1]:
            return ''
    return '; '.join(out)


def _siglas():
    """Las siglas de los servidores de la Liga (las de las llaves cargadas y de `Eventos Procesados`)."""
    out = {str(L.get('sv') or '') for L in _llaves_t1().values()}
    out |= {str(v[1]) for v in (_DATOS.get('eventos') or {}).values() if len(v) > 1}
    return {s for s in out if re.fullmatch(r'[A-Z]{2,5}', s)}


def _bandera_en_nota(nombre, nota):
    """La bandera que la nota de un `no_confundir` le pone a `nombre` («el Force 🇲🇽 de FVS» → «🇲🇽»), o `''`."""
    m = re.search(r'(?i)(?<![\w])%s\s*((?:[\U0001F1E6-\U0001F1FF]{2})+)' % re.escape(str(nombre or '').strip()),
                  str(nota or ''))
    return banderas_de(m.group(1)) if m else ''


def distintos_aca(det, otro, akas, svs=(), siglas=()):
    """🔑 R16: ¿un `no_confundir` de AKAs dice que `det` NO es `otro`, Y VALE PARA ESTE `det`? Pura.

    🔴 (la revisión del 14/10/2026) «Force» de URBF se cerró como «alguien nuevo» por lo que Dlx dijo del Force 🇲🇽 de
    FVS («no es ForceGP»): la tabla compara sin banderas y sin servidor. Ahora no vale si las banderas no coinciden —la
    de la celda o, si la celda no trae, la que la nota le pone a ese nombre— ni si la nota nombra servidores y
    ninguno es de esta pregunta (`svs`)."""
    kd, ko = norm(_sin_bandera(det)), norm(_sin_bandera(otro))
    fd = banderas_de(det)
    for x in (akas or {}).get('no_confundir') or []:
        a, b, nota = (list(x) + ['', '', ''])[:3]
        if {norm(_sin_bandera(a)), norm(_sin_bandera(b))} != {kd, ko}:
            continue
        lado = a if norm(_sin_bandera(a)) == kd else b
        fl = banderas_de(lado) or _bandera_en_nota(_sin_bandera(lado), nota)
        if fd and fl and fd != fl:
            continue
        nombra = {s for s in siglas or () if re.search(r'(?<![A-Za-z])%s(?![A-Za-z])' % re.escape(s), str(nota or ''))}
        if nombra and not nombra & set(svs or ()):
            continue
        return True
    return False


#: 🎯 «Es X (en este evento)» / «Es X (en sus 3 eventos)»: la respuesta que vale SÓLO en los eventos de la pregunta
#: (`quien` de `datos/decisiones.json`). La ofrece la pregunta cuando `alcance_alias()` da 'evento', y con ella cierra R21
_EN_EVENTO_RE = re.compile(r'^(?:es\s+)?(.+?)\s*\(\s*en\s+(?:este\s+evento|sus\s+\d+\s+eventos)\s*\)$', re.I)


def es_en_evento(real, n=1):
    """«Es X (en este evento)», o «Es X (en sus N eventos)» si la pregunta junta N eventos. Pura."""
    return 'Es %s (en %s)' % (real, 'este evento' if n <= 1 else 'sus %d eventos' % n)


def alcance_alias(det, real, akas, svs=(), siglas=()):
    """🎯 Hasta dónde llega «Es <real>» para el nombre `det`. Pura.

      ''        el alias de siempre, en AKAs: nada dice que sean dos personas
      'evento'  sólo en los eventos de la pregunta (`quien`): un `no_confundir` de AKAs los separa, pero con otra
                bandera o en otro servidor (`distintos_aca()` dice que no vale acá)
      'no'      el `no_confundir` vale para esta pregunta: la respuesta no se aplica

    🔴 (la auditoría de los lectores, punto 27, 19/11/2026) EL BOT RECHAZABA UNA OPCIÓN QUE ÉL MISMO OFRECÍA. «Force 🇪🇸»
    del #619 (LKR, 05/11, Cuartos, 2.000) ofrecía «Es ForceGP», porque la pregunta se arma con `distintos_aca()` —el «no
    es» de Dlx del 12/10 habla del Force 🇲🇽 de FVS—, y la respuesta se aplicaba con `son_distintos()`, que es global:
    Dlx contestó «Es ForceGP» el 13/11 y quedó trabada 6 días con «⚠️ están marcados como personas distintas». Escribirla
    como alias GLOBAL tampoco servía: `construir_akas` lo retracta porque gana el `no_confundir` a mano, o, si no, el Force
    de FVS UNDER (#461) pasa a ser ForceGP contra lo que Dlx decidió. Por eso vale sólo en ESE evento, como R21."""
    import construir_akas as AK
    if not AK.son_distintos(det, real, akas):
        return ''
    return 'no' if distintos_aca(det, real, akas, svs, siglas) else 'evento'


def _alcance_de(det, svs=()):
    """`f(nombre) -> alcance_alias()` con los AKAs y las siglas de la corrida; `''` si no se pueden leer."""
    try:
        import construir_akas as AK
        if not _AKAS:
            _AKAS.append(AK.cargar() or {})
        sig = _siglas()
        return lambda y: alcance_alias(det, y, _AKAS[0], svs, sig)
    except Exception:                                    # noqa: BLE001
        return lambda y: ''


def opciones_es(nombres, alcance=lambda y: '', n=1):
    """Las opciones «Es X» de un nombre desconocido: «Es X (en este evento)» para quien `alcance` da 'evento'. Pura."""
    return [es_en_evento(x, n) if alcance(x) == 'evento' else 'Es %s' % x for x in nombres]


def _svs_pregunta(p, ll=None, eventos=None):
    """Los servidores de los eventos de una pregunta: el de `Eventos Procesados` y, si no está, el de la llave guardada.
    `None` si de alguno no se sabe —sin servidor, `distintos_aca()` no puede ver que un «no es» de FVS vale ahí—."""
    ll = _llaves_t1() if ll is None else ll
    eventos = (_DATOS.get('eventos') or {}) if eventos is None else eventos
    # ⚠️ sin número de evento tampoco se sabe (revisión del punto 27, 20/11/2026): una pregunta de «bot /card» o del
    # «backfill» daba `set()`, la pregunta ofrecía «Es X (en este evento)» y `aplicar()` la frenaba con «no sé de qué
    # evento es: falta en Eventos Procesados», cuando no hay evento
    if not _nums(p):
        return None
    out = set()
    for n in _nums(p):
        e = tuple(eventos.get(str(n)) or ())
        sv = str((e[1] if len(e) > 1 else '') or (ll.get(str(n)) or {}).get('sv') or '').strip()
        if not sv:
            return None
        out.add(sv)
    return out


def claves_quien_de(p, ll=None, eventos=None):
    """`{«evento · sv · fecha · nombre»: número}`: las claves de `quien` (`datos/decisiones.json`) de cada evento de la
    pregunta, como las arma R21 —el nombre, el servidor y la fecha de la llave guardada, o de `Eventos Procesados`—. `{}`
    si de alguno no se sabe: un nombre a medias se aplicaría en unos eventos y no en otros. Pura con `ll` y `eventos`."""
    ll = _llaves_t1() if ll is None else ll
    eventos = (_DATOS.get('eventos') or {}) if eventos is None else eventos
    out = {}
    for n in _nums(p):
        L = ll.get(str(n)) or {}
        nom, sv, fe = ((L.get('nombre'), L.get('sv'), L.get('fecha')) if L.get('sv')
                       else (tuple(eventos.get(str(n)) or ()) + ('', '', ''))[:3])
        if not (str(nom or '').strip() and str(sv or '').strip() and str(fe or '').strip()):
            return {}
        out['%s · %s · %s · %s' % (nom, sv, fe, p['detalle'])] = str(n)
    return out


def _contra_evidencia(p, real, padron):
    """🎯 Lo que el repo dice en contra de que `p['detalle']` sea `real` en el evento de la pregunta, en palabras, o `''`:
    su cuenta no está en ese servidor (`servidores_de`), su bandera es otra, o se anotó así desde otra cuenta. La #62
    (Force 🇪🇸, #619, LKR): ForceGP no está en LKR, es 🇲🇽, y a «Force 🇪🇸» lo anotó la cuenta de MaYeuTyK (revisión
    del punto 27, 20/11/2026)."""
    out = []
    fila = next((x for x in padron or () if norm(x.get('raw') or x.get('full') or '') == norm(real)), {}) or {}
    did = str(fila.get('discord_id') or '')
    svs_q = _svs_pregunta(p) or set()
    if did and svs_q:
        donde = _servidores_de(did, _datos('servidores_de') or {})
        fuera = sorted(svs_q - set(donde)) if donde else []
        if fuera:
            out.append('%s no está en el servidor de %s' % (real, _y(fuera)))
    try:
        from padron_t1 import PAIS_ISO
        iso = PAIS_ISO.get(str(fila.get('pais') or '').strip(), '') if fila else _iso_de_real(real)
    except Exception:                                    # noqa: BLE001
        iso = _iso_de_real(real)
    bs = {_iso(b) for b in _BANDERA.findall(p.get('detalle') or '')}
    if iso and bs and iso not in bs:
        out.append('su bandera es %s' % ''.join(chr(0x1F1E6 + ord(c) - 97) for c in iso))
    otras = [c for c in p.get('_insc') or [] if str(c.get('id') or '') != did]
    if otras:
        quien = otras[0].get('real') or otras[0].get('dueno') or otras[0].get('usuario') or 'otra persona'
        out.append('a «%s» lo anotó la cuenta de %s' % (_sin_bandera(p.get('detalle')).strip(), quien))
    return (' — y ' + _y(out)) if out else ''


def _nota_distintos(det, real, akas):
    """La nota del `no_confundir` que separa a `det` de `real` (quién lo dijo y cuándo), o `''`."""
    kd, kr = norm(_sin_bandera(det)), norm(_sin_bandera(real))
    for x in (akas or {}).get('no_confundir') or []:
        a, b, nota = (list(x) + ['', '', ''])[:3]
        if {norm(_sin_bandera(a)), norm(_sin_bandera(b))} == {kd, kr}:
            return str(nota or '').strip()
    return ''


def _iso_de_real(real):
    """El país (iso) de alguien de la Lista, por su nombre; `''` si no se sabe."""
    try:
        from padron_t1 import PAIS_ISO
    except Exception:                                    # noqa: BLE001
        return ''
    k = norm(_sin_bandera(real))
    fila = next((r for r in _datos('padron') or [] if norm(_sin_bandera(r.get('raw') or '')) == k), None)
    return PAIS_ISO.get(str((fila or {}).get('pais') or '').strip(), '')


def _nombres_de_llave(L):
    """Todos los nombres de una llave guardada (`datos/llaves_t1.json`): los lados de cada batalla y la tabla."""
    out = set()
    for R in (L or {}).get('rondas') or []:
        for b in R.get('b') or []:
            for lado in (b[0] if b else []) or []:
                for x in re.split(r'\s*\+\s*', str(lado or '')):
                    if norm(_sin_bandera(x)):
                        out.add(norm(_sin_bandera(x)))
    for f in (L or {}).get('tabla') or []:
        if f and norm(_sin_bandera(f[0])):
            out.add(norm(_sin_bandera(f[0])))
    return out


#: 🎭 ¿R21 une sola el DISFRAZ de una cuenta de la Lista (`disfraz_de()`)? 🔴 APAGADA HASTA QUE DLX DIGA (la auditoría
#: de los lectores, punto 9, 19/11/2026). Es un cambio de regla: lo que la frena hoy —la bandera tiene que ser la de su
#: país— lo puso el código en la 3.16 y no Dlx, pero lo que se abre une gente y mueve puntos (medido el 19/11: 19.333
#: en 4 nombres, más 10.791 de «0223» y 1.250 de «El felpudo»; el 20/11, con las trabas de la revisión, 26.374 en 5:
#: Showsero ya no, porque la cuenta de Vilca anota a otros). Mientras esté apagada, la prueba va a las pistas de la
#: pregunta (`_pistas()`) en una línea. ⚠️ Los 7 eventos que cerraría son los de 6 preguntas «DOS NOMBRES» que Dlx
#: tiene abiertas desde la 4.37: su sí a la regla las contesta, y un «no» suyo después lo saca (`retirar_disfraz()`).
DISFRAZ_SOLO = False
#: las inscripciones de esa cuenta con ese nombre que hacen falta para que la bandera de broma no frene. 🔑 DOS Y NO UNA:
#: Dlx, en la 4.37 (05/11/2026), dejó sin unir a propósito las de una sola —«una inscripción suelta con otro nombre es
#: casi siempre alguien anotando a un amigo»—: Guaicurús, chekialo, BLUE BURKA, BRAGEURITHER…
DISFRAZ_VECES = 2
#: el epoch de los ids de Discord (snowflakes): `(id >> 22) + esto` es la hora del mensaje en ms UTC
_EPOCH_DISCORD = 1420070400000


def _ms_de_mensaje(msg):
    """🕓 La hora de un mensaje de Discord por su id (snowflake), en ms UTC, o `None`. `inscritos_hist.json` no guarda la
    hora de cada inscripción, pero su id la trae adentro: «1567005645469917236», «Leopold sedar» desde la cuenta de
    Verc, es del 02/11/2026 a las 9:40 PM ET, diez minutos antes de que saliera la llave del #563."""
    s = str(msg or '').strip()
    return (int(s) >> 22) + _EPOCH_DISCORD if s.isdigit() and len(s) >= 15 else None


def _hist_por_nombre():
    """📜 `{(servidor, nombre normalizado): [(ms, cuenta, mensaje)]}` de `datos/inscritos_hist.json`, armado una vez.
    Sólo trae inscripciones de UN nombre: `bot/autoidentificar.fila_hist()` no guarda parejas ni preguntas."""
    if 'hist_por' not in _DATOS:
        idx = {}
        for f in (_datos('inscritos_hist') or {}).get('filas') or []:
            if len(f) >= 4 and str(f[2]).isdigit() and f[3]:
                t = _ms_de_mensaje(f[0])
                if t is not None:
                    idx.setdefault((str(f[1]), str(f[3])), []).append((t, str(f[2]), str(f[0])))
        _DATOS['hist_por'] = idx
    return _DATOS['hist_por']


def _anotado_idx():
    """🎭 `{(nombre normalizado, cuenta): {(servidor, día ET)}}`: en qué EVENTOS se anotó SOLA cada cuenta con cada
    nombre. El historial que sobrevive a los canales vaciados (`inscritos_hist.json`) más lo de `anuncios.json` que
    todavía no pasó; la hora sale del id del mensaje (`_ms_de_mensaje()`) o de `cuando`. Armado una vez: lo pide
    `_pistas()` para cada «¿quién es?» de cada corrida."""
    if 'veces_idx' not in _DATOS:
        idx = {}
        for (sv, n), xs in _hist_por_nombre().items():
            for t, d, _m in xs:
                idx.setdefault((n, d), set()).add((sv, _dia_et(t)))
        for x in (_datos('anuncios') or {}).get('inscripciones') or []:
            ns = _nombres_insc(x.get('texto'))
            if len(ns) == 1 and str(x.get('discord_id') or '').isdigit():
                t = _ms_iso(x.get('cuando')) if x.get('cuando') else _ms_de_mensaje(x.get('msg_id'))
                idx.setdefault((ns[0], str(x['discord_id'])), set()).add((str(x.get('servidor') or ''), _dia_et(t)))
        _DATOS['veces_idx'] = idx
    return _DATOS['veces_idx']


def _veces_anotado(did, k, desde=''):
    """🎭 En cuántos EVENTOS la cuenta `did` se anotó SOLA con el nombre `k` (normalizado): servidores o días distintos
    (hora del este), desde el día `desde` ('AAAA-MM-DD') si se da. «Leopold sedar» desde la cuenta de Verc: 4, todas en
    FFA y en cuatro días.

    🔴 CONTABA MENSAJES, NO EVENTOS (revisión del punto 9, 20/11/2026), y una sola inscripción mandada dos veces pasaba
    el «dos o más» de `DISFRAZ_VECES`, contra la 4.37 de Dlx: *«una suelta no alcanza»*. Medido ese día sobre
    `inscritos_hist` y `anuncios`: 199 pares (cuenta de la Lista, otro nombre) con 2 o más mensajes, y en 20 todos son del
    mismo día y servidor —Rafael JR anotó «nitro» en LKR el 16/11 a las 7:53:15 PM y a las 7:53:52 PM—."""
    return len([1 for _sv, dia in _anotado_idx().get((k, str(did or ''))) or () if dia and dia >= desde])


def _cuentas_de_nombre(k):
    """🎭 Las cuentas que se anotaron SOLAS con el nombre `k` (normalizado), en el historial y en `anuncios.json`."""
    return {d for (n, d) in _anotado_idx() if n == k}


def _nombres_de_cuenta(did):
    """🎭 Los nombres (normalizados) con que la cuenta `did` se anotó SOLA."""
    return {n for (n, d) in _anotado_idx() if d == str(did or '')}


def _dia_t1():
    """El día ('AAAA-MM-DD', hora del este) en que arrancó la temporada en curso, o `''`."""
    try:
        from comun import temporada as _TE
        return str(_TE.INICIO or '')[:10]
    except Exception:                                    # noqa: BLE001
        return ''


def _es_su_nombre_discord(did, k):
    """🎭 ¿`k` es el nombre que esa cuenta usa en Discord —su nombre, su apodo en un servidor o su usuario—? Con las
    mismas tolerancias que `es_su_usuario()`: «Leopold sedar» y «Leopold Sedar Senghor», la cuenta de Verc."""
    _apodos()
    return any(es_su_usuario(k, n) for n in (_DATOS.get('nombres_de') or {}).get(str(did or '')) or ())


def _rondas_juntos(real, k, llaves):
    """⚔️ `[números]` de las llaves donde `real` (su nombre en la Lista) y el nombre `k` están EN LA MISMA RONDA: en el
    mismo lado, enfrentados o en otra batalla de esa ronda. Ahí son dos personas: nadie juega dos veces la misma ronda.

    🔴 POR RONDA Y NO POR LLAVE (la auditoría de los lectores, puntos 9 y 10, 19/11/2026). En el TORNEO CLANDESTINO V.2
    (#628, FFA, 12/11) el 2v2 pone «0223 🇧🇧 + Jahno» en cuartos y «Geoka + melomaniaco» en semis: el mismo equipo con
    otro nombre. «Jugaron la misma llave» los daba por dos personas, y la llave es justo la prueba de lo contrario.

    ⚔️ ES `juntos_en_llaves()` (revisión del punto 9, 20/11/2026): había dos funciones para la misma pregunta, y ésta no
    leía AKAs —si el dueño jugaba la misma ronda con un alias suyo, no lo veía— ni usaba el índice de la otra. Queda el
    nombre, que es lo que pregunta el disfraz: el mismo lado, la misma batalla o la misma ronda."""
    if not norm(_sin_bandera(real)) or not k:
        return []
    mismo, ronda = juntos_en_llaves(real, k, llaves, _alias_norm())
    return sorted({x[0] for x in list(mismo) + list(ronda)}, key=lambda x: int(x) if x.isdigit() else 0)


def _freno_disfraz(did, real, k, llaves=None):
    """🎭 Por qué la cuenta `did` (de `real`) NO se disfraza con el nombre `k` (normalizado) aunque lo haya escrito dos
    veces o más, en palabras, o `''`. Las dos trabas que `bot/gente_evento.py` ya tenía y el disfraz no (revisión del
    punto 9, 20/11/2026):

      · OTRA CUENTA SE ANOTÓ SOLA CON ESE NOMBRE: el nombre es de esa otra persona (17/11, la cuenta de Mito anotó
        «Lizen», y Lizen tiene su cuenta). Medido ese día: 0 de los 7 que la regla cerraba;
      · ESA CUENTA ANOTÓ A ALGUIEN QUE LA LLAVE PRUEBA QUE ES OTRA PERSONA: la cuenta de Vilca anotó «danu» 4 veces, y en
        el #602 (DDS, 10/10) DANU y Vilca van en el mismo lado (punto 18). Con 10 nombres distintos, que «Showsero»
        también sea él es la misma prueba que tenía DANU. Lo único que la frena es haber jugado juntos."""
    otras = sorted(_cuentas_de_nombre(k) - {str(did or '')})
    if otras:
        return 'otra cuenta también se anotó así (%s)' % ', '.join(otras[:2])
    ll = _llaves_t1() if llaves is None else llaves
    al = _alias_norm()
    kr = norm(_sin_bandera(real))
    for n in sorted(_nombres_de_cuenta(did) - {k, kr}):
        if al.get(n) == kr:
            continue
        mismo, _r = juntos_en_llaves(real, n, ll, al)
        if mismo:
            return ('esa cuenta también anotó a «%s», y en el #%s %s y «%s» %s: anota a otros'
                    % (n, mismo[0][0], real, n, 'van en el mismo lado' if mismo[0][2] == 'lado' else 'se enfrentan'))
    return ''


def disfraz_de(c, k, llaves=None):
    """🎭 `(prueba, [números])`: por qué el nombre `k` (normalizado) es un DISFRAZ de la cuenta `c` —de alguien de la
    Lista—, o `('', juntos)` si no lo es. `juntos`: las llaves donde los dos jugaron la misma ronda
    (`_rondas_juntos()`).

    🔑 «Leopold sedar 🇸🇳» (#563, #565, #593, FFA): la cuenta de Verc lo escribió 4 veces y su nombre en Discord es
    «Leopold Sedar Senghor». «Showsero» (#626, #655): la cuenta de Vilca lo anotó 10 veces, cada vez con otra bandera.
    R21 no los une porque la bandera no es la de su país, y en FFA las banderas son de broma.

    Hace falta UNA de las dos, además de la inscripción de ese evento que ya pide R21:
      · que esa cuenta se haya anotado SOLA con ese nombre en `DISFRAZ_VECES` EVENTOS o más (`_veces_anotado()`: días o
        servidores distintos, no mensajes);
      · o que ése sea su nombre en Discord (`_es_su_nombre_discord()`).
    Y siempre: que los dos nunca jueguen la misma ronda (ver `_rondas_juntos()`), que ninguna otra cuenta se haya anotado
    así y que esa cuenta no haya anotado a alguien que la llave prueba que es otro (`_freno_disfraz()`).

    ⚠️ «N eventos» CUENTA TODO EL HISTORIAL, que arranca en marzo, y la prueba lo dice con lo de la T1 aparte: de los 10
    «Showsero» de la cuenta de Vilca, 4 son de agosto en FDS."""
    real, did = c.get('real'), c.get('id')
    if not real or not k:
        return '', []
    veces = _veces_anotado(did, k)
    if veces >= DISFRAZ_VECES:
        t1 = _veces_anotado(did, k, _dia_t1()) if _dia_t1() else veces
        prueba = 'se anotó así en %d eventos distintos%s' % (veces, '' if t1 == veces else ' (%d en la T1)' % t1)
    elif _es_su_nombre_discord(did, k):
        prueba = 'ése es su nombre en Discord'
    else:
        return '', []
    # ⚠️ después de lo barato: esto recorre las 242 llaves, y lo pide `_pistas()` para cada «¿quién es?»
    ll = _llaves_t1() if llaves is None else llaves
    juntos = _rondas_juntos(real, k, ll)
    if juntos or _freno_disfraz(did, real, k, ll):
        return '', juntos
    return prueba, []


def disfraz_en(p, eventos, ll=None, tapados=(), dlx=None):
    """🎭 `(persona, prueba, {clave de quien: cómo lo escribe esa llave}, [números])` si «¿quién es X?» es el DISFRAZ
    de una cuenta de la Lista en TODOS los eventos de la pregunta (`r21()` con `disfraz_de()`), o None.

    🔑 Y EN CADA EVENTO DE ESE NOMBRE, no sólo en el de la pregunta (la auditoría de los lectores, punto 9, 19/11/2026).
    `Pendientes` anota un nombre una vez: «Leopold sedar 🇸🇳» tiene pregunta por el #563 (833) y no por el #565 (2.625)
    ni el #593 (1.250), donde también jugó así. Esos van con la misma pregunta —y con el mismo «Deshacer»— si en ESE
    evento la misma prueba vale sola: la inscripción de su cuenta, sin rol, sin jugar la misma ronda. Los que ya tienen
    su propia pregunta abierta (`tapados`: `{(nombre normalizado, número)}`) se cierran con la suya.

    ⚠️ No toca lo que Dlx ya habló: `dlx` es `(nombres, pares)` de `_lo_que_dlx_contesto()` —una respuesta suya a ese
    nombre o a «¿X es Y?», aplicada o no—, y tampoco una unión que deshizo (`pares_deshechos()`).

    ↩️ NI LO DESHECHO, NI LO QUE YA ESTÁ DECIDIDO (revisión del punto 9, 20/11/2026). «Deshacer» de un disfraz guarda el
    par (`deshacer()`), así que otra pregunta del mismo nombre con otra bandera —«Leopold sedar 🇦🇷» (#593) después de
    deshacer «Leopold sedar 🇸🇳» (#563)— ya no lo vuelve a unir. Y en el barrido de los eventos sin pregunta no entran
    las claves que escribió algo deshecho ni las que ya están en `quien` (`datos/decisiones.json`): dos preguntas del
    mismo nombre se llevaban las dos la del #565, y deshacer una sacaba una clave que la otra todavía declaraba."""
    ll = _llaves_t1() if ll is None else ll
    k, nums = norm(_sin_bandera(p['detalle'])), _nums(p)
    dn, dp = dlx or (set(), set())
    if len(k) < 2 or not nums or k in dn:
        return None

    def en(n, det_n):
        L, ev = ll.get(str(n)), (eventos or {}).get(str(n))
        if not L or not ev:
            return None
        q = dict(p, detalle=det_n, origen='evento #%s' % n, origenes=['evento #%s' % n])
        x = r21(det_n, _cuentas_insc(q, hist=True), L, _iso_de_real, _son_distintos_de(det_n, {ev[1]} - {''}),
                disfraz=lambda c: disfraz_de(c, k, ll)[0])
        return x and (x, '%s · %s · %s · %s' % (L.get('nombre'), L.get('sv'), L.get('fecha'), det_n))
    hechos = [en(n, p['detalle']) for n in nums]
    if not all(hechos) or len({x[0] for x, _c in hechos}) != 1 or not any(x[2] == 'disfraz' for x, _c in hechos):
        return None
    real = hechos[0][0][0]
    if frozenset((k, norm(_sin_bandera(real)))) in dp or (k, norm(_sin_bandera(real))) in pares_deshechos():
        return None
    claves = {c: p['detalle'] for _x, c in hechos}
    no_claves = set(claves_quien([x for x in _solas_d().get('solas') or [] if x.get('deshecha')]))
    ya_q = set((_decisiones().get('quien') or {}))
    otros, tapados = [], set(tapados or ())
    for n, L in sorted(ll.items(), key=lambda x: int(x[0]) if str(x[0]).isdigit() else 0):
        if n in nums or (k, n) in tapados:
            continue
        det_n = next((f[0] for f in (L or {}).get('tabla') or () if f and norm(_sin_bandera(f[0])) == k), None)
        y = en(n, det_n) if det_n else None
        if y and (y[1] in no_claves or y[1] in ya_q):
            continue
        if y and y[0][0] == real:
            claves[y[1]] = det_n
            otros.append(n)
    porque = hechos[0][0][1] + (' (y lo mismo en %s)' % ', '.join('el #%s' % n for n in otros) if otros else '')
    return real, porque, claves, list(nums) + otros


def disfraz_desmentido(quien, akas, deshechos=()):
    """🎭 Las claves de `quien` (`datos/decisiones.json`) que escribió el disfraz y que Dlx DESPUÉS desmintió. Pura.

    🔴 SU «NO» A «¿X ES Y?» NO SACABA NADA (revisión del punto 9, 20/11/2026). Los 7 eventos que la regla cerraría son
    justo los de 6 preguntas «DOS NOMBRES» que Dlx tiene abiertas desde la 4.37 —Leopold → Verc, Showsero → Vilca,
    Lautaro y 0223 → Geoka, Cazafla → Soulb, El felpudo → Number VE—: la regla cierra cada evento y deja abierta la del
    par. Si Dlx contesta «Es otra persona» ahí, eso escribe el par en `no_confundir` y frena lo que viene, pero lo que el
    disfraz ya escribió quedaba: Leopold seguía siendo Verc en 3 eventos contra lo que dijo. Ahora se saca: lo que el
    ciclo escribió como disfraz (`por: el ciclo (disfraz)`) cuyo par AKAs declara distinto, o que Dlx deshizo alguna vez
    (`deshechos`, de `pares_deshechos()`). Mira `quien` y no `SOLAS`, que se olvida a los 14 días."""
    import construir_akas as AK
    dsh = {tuple(x) for x in deshechos or ()}
    out = []
    for kq, v in sorted((quien or {}).items()):
        # `_leeme` es la nota del archivo, un texto: sin esto se caía entero y no se sacaba nada (22/12/2026)
        if not isinstance(v, dict) or str(v.get('por') or '') != 'el ciclo (disfraz)':
            continue
        a, b = str(v.get('antes') or ''), str(v.get('es') or '')
        if (norm(_sin_bandera(a)), norm(_sin_bandera(b))) in dsh or AK.son_distintos(a, b, akas or {}):
            out.append(kq)
    return out


def retirar_disfraz(dry=True):
    """🎭 Saca de `quien` lo que el disfraz escribió y Dlx desmintió (`disfraz_desmentido()`). Las claves sacadas."""
    import construir_akas as AK
    d = _decisiones()
    ks = disfraz_desmentido(d.get('quien') or {}, AK.cargar() or {}, pares_deshechos())
    if not ks:
        return []
    print('\n   🎭 lo que el disfraz escribió y Dlx desmintió después: %d clave(s) que se sacan de `quien`' % len(ks))
    for kq in ks:
        print('      %s' % kq)
    if not dry:
        for kq in ks:
            d['quien'].pop(kq, None)
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return ks


def r21(det, cs, L, iso_real=lambda real: '', distinto=lambda real: False, disfraz=None):
    """🤖 R21: `(persona, prueba, regla)` si «¿quién es `det`?» lo contesta la cuenta que se anotó así para ESE evento, o
    `None`. Pura. `regla` es 'R21', o 'disfraz' si lo que lo dejó pasar es `disfraz` (ver abajo).

    🔑 Dlx, 15/10/2026: *«a veces el bot en decisiones me pregunta que no sabe quién es MC 1 pero sabe que la persona
    llamada CRONOX es MC 1… está bien preguntar eso, porque a veces hay personas que inscriben a sus amigos… pero creo
    que a veces podrías automatizar eso»*. Se contesta solo cuando todo apunta a la misma persona:

      · UNA sola cuenta se anotó con ese nombre para ese evento (`_cuentas_insc()`), y es de alguien de la Lista;
      · se anotó con ESE nombre solo, no con una pareja;
      · no es organizador, staff ni host de ese servidor: ésos anotan a otros (Player anotó a Steven);
      · esa persona NO jugó ese evento con su nombre: si estaba en la llave, «MC 1» es otro —el amigo que anotó—;
      · si el nombre de la llave trae bandera, es la de su país;
      · Dlx no dijo que no es esa persona (`no_confundir`).

    ⚠️ VALE PARA ESE EVENTO Y NADA MÁS: va a `quien` de `datos/decisiones.json`, no a la hoja AKAs. «MC 1» puede ser
    otra persona la semana que viene. Y queda en «Lo que se resolvió solo», con «Deshacer».

    🔁 Y EL EVENTO SIGUIENTE CON ESE NOMBRE TIENE SU PROPIA FILA (19/11/2026): antes no volvía a la cola —«dyzzcord» en el
    #587 después del #574, «LARRIX» en el #620 después del #619— y nadie lo miraba. Ahora se abre una por evento
    (`pendientes.nombre_que_vuelve()`) y R21 mira la inscripción de ESE evento: no copia la respuesta de otro.

    🎭 EL DISFRAZ (`disfraz`: `f(cuenta) -> prueba o ''`, ver `disfraz_de()`; la auditoría de los lectores, punto 9,
    19/11/2026). Dos de esas trabas frenan también al que se disfraza siempre igual: la bandera —en FFA son de broma:
    la cuenta de Vilca anotó «Showsero» 10 veces, con 🇵🇬, 🇦🇼, 🇵🇾, 🇲🇭…—. Con la prueba del disfraz la bandera no frena;
    las demás no cambian: una sola cuenta, sola, sin rol, sin `no_confundir` y SIN QUE SU DUEÑO HAYA JUGADO ESA LLAVE.

    ⚠️ «JUGÓ ESA LLAVE» SIGUE FRENANDO (revisión del punto 9, 20/11/2026). El disfraz lo había cambiado por «nunca la
    misma ronda», y ningún caso real lo necesitaba: en las 14 claves de los 7 que cerraría, el dueño no juega nunca esa
    llave. R21 lo frena a propósito —si estaba, «MC 1» es el amigo que anotó— y la lección del 17/11 dice lo mismo. La
    misma ronda se sigue mirando, pero en TODAS las llaves (`disfraz_de()`): así el #628, donde 0223 y Geoka juegan la
    misma llave en rondas distintas, no frena a 0223 en sus otros eventos."""
    if len(cs or ()) != 1 or not L:
        return None
    c = cs[0]
    real = c.get('real')
    if not real or c.get('rol') or len(_nombres_insc(c.get('nombre'))) != 1:
        return None
    if distinto(real):
        return None
    bs = {_iso(b) for b in _BANDERA.findall(str(det or ''))}
    iso = iso_real(real)
    ajena = bool(bs and iso and iso not in bs)
    jugo = norm(_sin_bandera(real)) in _nombres_de_llave(L)
    quien, como = cuenta_dicha(c.get('usuario'), c.get('id'), real), _sin_bandera(det).strip()
    sv = (c.get('sv') or ['ese servidor'])[0]
    if not ajena and not jugo:
        return real, ('la cuenta %s se anotó como «%s» para ese evento, no es staff de %s y esa noche no jugó con su '
                      'nombre' % (quien, como, sv)), 'R21'
    prueba = disfraz(c) if disfraz else ''
    if not prueba or jugo:
        return None
    return real, ('la cuenta %s se anotó como «%s» para ese evento y %s; la bandera no es la de su país, no es staff de '
                  '%s, esa noche no jugó con su nombre y nunca jugaron la misma ronda' % (quien, como, prueba, sv)), 'disfraz'


def reglas(preguntas, eventos, dry=True, todas=None, hechas_dlx=()):
    """🤖 LAS REGLAS QUE DLX APROBÓ EL 13/10/2026 —las que sólo cierran o evitan duplicados («sin pedirle nada») y las
    que le pidieron su «Sí»—. Cada una pasa por `resolver_solo()` con su prueba. Devuelve los ids.

      R1  lo que ya no existe: la pregunta de un evento sacado o que ya no está en `Eventos Procesados`; el 5 vidas ya
          decidido o que no es el evento cargado con ese nombre (`vidas_no_suma()`); el duplicado ya sacado
      R3  el alta del bot, y la de una cuenta que buscó otro (`_por_otro()`) y no jugó en la T1
      R4  la batalla que es copia de otra ya resuelta (`copia_de()`): «No se jugó», escrito como del ciclo
      R5  la llave «de broma» (sólo ésa: «nunca había publicado una llave») que ya se cargó (su mensaje es la llave de un
          evento) o que se borró (`cancelados.json`)
      R6  «nadie siguió» si el organizador o Dlx lo contestó a TODAS las demás de esa ronda (`nadie_como_las_demas()`)
      R12 el bracket incompleto que es un pedazo de un evento cargado (`pedazo_de()`)
      R16 el nombre cuya única cuenta es de alguien que Dlx dijo que NO es, con su bandera y su servidor
          (`distintos_aca()`): «Es alguien nuevo». Sin el caché de apodos, no
      R19 el aviso de ESCALA de una ronda que ahora paga (`motor.pago_fuera_de_escala()`) Y que en el evento cargado ya
          cobra (`cobran_ronda()`). Y, sin número de regla porque sólo cierra («cierre», como el de R8): el aviso de
          SUMA que el motor ya no da sobre el evento cargado (`suma_ya_no()`, 19/11/2026)
      R21 el nombre que se anotó desde la cuenta de alguien de la Lista que esa noche no jugó con su nombre (`r21()`):
          es él, EN ESE EVENTO (`quien` de `datos/decisiones.json`)
      R22 la batalla de EQUIPOS sin ganador, que no sea la final (`de_equipos()`): «nadie siguió». Dlx, 11/11/2026, a
          «¿quien gana y no sigue cobra su ronda automáticamente?»: «Sí, cobra solo» (`motor`, «Ganó en equipo y no
          siguió»). Con eso cualquier respuesta paga lo mismo, y en equipos no hay duelo: preguntarla no cambia nada
      R23 la «semifinal» de más entre los dos que perdieron las semis —el tercer puesto que la llave no marca—, y la
          batalla de dos lugares vacíos («walkover vs walkover»): «no se jugó» (`tercer_puesto()`). Dlx, 12/11/2026:
          «el sistema o guía dice que es un promedio de 3ero y 4to», y eso es la Semifinal (5.250 = (6.000 + 4.500) / 2),
          lo que los dos ya cobran por la semi que perdieron. Contestarla no cambiaba nada
      R24 el «Bracket incompleto» cuya última ronda es la final, a los `SIN_CAMPEON_DIAS` días de la fecha del evento:
          «sin campeón», y los dos finalistas cobran el promedio de 1.º y 2.º (8.750 en la 16+), como la semifinal es el
          de 3.º y 4.º. Dlx, 12/11/2026: «me gustan todas». Había 16 así —10 de LKR, que no deja escribir al bot— y no le
          sumaban nada a nadie de la llave
      R26 el «Bracket incompleto» cuya última ronda es la semifinal, a los `SIN_CAMPEON_DIAS` días: «sin final», y los
          de las semis cobran la semifinal (5.250 en la 16+), también el que ganó la suya; la final no la cobra nadie.
          Dlx, 12/11/2026: «semifinal para los 4, al menos que diga lo contrario alguien después o que se arregle»
      R25 la «Batalla sin ganador» de dieciseisavos, octavos o cuartos (`se_cierra_sola()`), a los `NADIE_DIAS` días de
          la fecha del evento: «nadie siguió», la misma respuesta que las 48 h de `bot/finales.py`. Ésas cierran sólo lo
          que se le pudo preguntar al organizador; en un servidor donde el bot no escribe, la pregunta no se cerraba
          nunca (12 el 12/11/2026, de 9 a 50 días). Dlx: «28 días». Cada uno cobra la ronda y nadie cobra dos veces (el
          motor paga «cobra:» sólo a quien no tiene puesto)

    ⚠️ R4 y R6 ESCRIBEN una decisión de batalla (`datos/decisiones.json`, `por: el ciclo (R4)`): así el lector no la
    vuelve a dejar «sin ganador». «Deshacer» la saca. ⚠️ Y CIERRAN DESPUÉS DE ESCRIBIRLA: si la escritura falla, la
    pregunta queda abierta. Las demás sólo cierran: no escriben nada.

    `preguntas`: las abiertas SIN contestar; `todas`: también las contestadas, para R6 (una hermana con «Ganó X» sin
    aplicar todavía cuenta como abierta). `hechas_dlx`: las filas de `Pendientes` que Dlx ya resolvió (el tercer valor de
    `_abiertas_de_pendientes()`), para que el disfraz no pise lo que contestó y ya se aplicó."""
    no = deshechas()
    # 🎭 los eventos que ya tienen su propia pregunta de ese nombre, CON LAS DESHECHAS (revisión del punto 9, 20/11/2026):
    # sin ellas, el barrido de otra pregunta del mismo nombre metía de nuevo el evento que Dlx deshizo
    tapados = {(norm(_sin_bandera(q['detalle'])), n) for q in list(preguntas) + list(todas or ())
               if q['tipo'] == 'Nombre desconocido' for n in _nums(q)}
    ps = [p for p in preguntas if p['id'] not in no]
    if not ps:
        return set()
    todas = list(todas) if todas is not None else ps
    hechas = set()
    ll = _llaves_t1()
    sacar = numeros_a_sacar()
    dec = _decisiones()
    bat_dec = dec.get('batallas') or {}
    nuevas_dec = {}
    try:
        import construir_akas as AK
        akas = AK.cargar() or {}
    except Exception:                                    # noqa: BLE001
        AK, akas = None, {}
    real_de = None
    try:
        import motor as MO
    except Exception:                                    # noqa: BLE001
        MO = None
    try:
        with io.open(os.path.join(BASE, 'datos', 'cancelados.json'), encoding='utf-8') as f:
            borradas = {str((v or {}).get('llave') or '') for v in ((json.load(f) or {}).get('eventos') or {}).values()}
        borradas.discard('')
    except (OSError, ValueError):
        borradas = set()
    try:
        sys.path.append(os.path.join(BASE, 'bot'))
        import escuchar as _E
        bot = str(_E.BOT_ID)
    except Exception:                                    # noqa: BLE001
        bot = ''
    por_id = _lista_por_id()
    hay_apodos = os.path.exists(APODOS)
    siglas = _siglas()
    # R4 y R6: lo que se cierra recién cuando su decisión de batalla quedó escrita
    con_dec = []
    # R21: ídem, con su regla `quien`
    con_quien = []
    # 🎭 el disfraz (`disfraz_en()`): los eventos que ya tienen su propia pregunta de ese nombre (`tapados`, arriba), y
    # lo que Dlx ya contestó —lo contestado sin aplicar, que `aplicar()` escribe recién después de esto, y 🔴 LO YA
    # APLICADO (`hechas_dlx`, revisión del punto 9, 20/11/2026): un «Es alguien nuevo» o «Es un troll» ya aplicado a
    # «Leopold sedar 🇦🇷» (#593) no deja clave `quien`, y el barrido de la 🇸🇳 lo volvía a meter como Verc—
    _abiertas_ids = {q['id'] for q in preguntas}
    _ya_dijo = [q for q in todas if q['id'] not in _abiertas_ids]
    dlx_dijo = _lo_que_dlx_contesto(_ya_dijo, {q['id']: True for q in _ya_dijo}, hechas_dlx) if DISFRAZ_SOLO else None
    # R24: el campeón «sin campeón», que se escribe en la decisión del evento
    con_camp = []
    # el aviso de SUMA: las tablas de `Config` (su copia), una vez y sólo si hay uno
    tablas_esc = None

    def sola(p, r, regla, porque, escribio=None):
        if resolver_solo(p, r, regla, porque, escribio=escribio):
            hechas.add(p['id'])

    for p in ps:
        t, det = p['tipo'], p['detalle']
        nums = _nums(p) if re.match(r'evento\s*#', p.get('origen') or '', re.I) else []
        # ── R1 · el evento de la pregunta ya no existe
        if nums and eventos and t in ('Evento dudoso', 'Nombre desconocido'):
            fuera = [n for n in nums if int(n) in sacar or n not in eventos]
            if len(fuera) == len(nums):
                n = fuera[0]
                nota = ((dec.get('sacar') or {}).get(n) or {}).get('nota') or ''
                sola(p, YA_NO, 'R1', ('el #%s se sacó%s' % (n, ': ' + nota.split(':')[0][:120] if nota else ''))
                     if int(n) in sacar else 'el #%s ya no está en Eventos Procesados' % n)
                continue
        if t == 'Vidas cargado':
            partes = [x.strip() for x in det.split(' · ')]
            por = vidas_no_suma(det, eventos, ll, decision_evento(*partes) if len(partes) == 3 else None, sacar)
            if por:
                sola(p, YA_NO, 'R1', por)
            continue
        if t == 'Evento duplicado':
            m = _DUP_RE.match(det)
            if m and int(m.group(1)) in sacar:
                sola(p, SACAR_DUP + m.group(1), 'R1', 'el #%s ya se sacó (%s)' % (
                    m.group(1), ((dec.get('sacar') or {}).get(m.group(1)) or {}).get('por') or 'ya no está'))
            elif m and int(m.group(5)) in sacar:
                sola(p, YA_NO, 'R1', 'el #%s ya se sacó: queda el #%s' % (m.group(5), m.group(1)))
            # ⚠️ si ya no está, no se «sacó»: la respuesta no dice que lo sacamos
            elif m and eventos and m.group(1) not in eventos:
                sola(p, YA_NO, 'R1', 'el #%s ya no está en Eventos Procesados' % m.group(1))
            continue
        # ── R3 · el alta que no hace falta
        if t == 'alta':
            did = det.split(' = ')[-1].strip() if ' = ' in det else ''
            if bot and did == bot:
                sola(p, 'Ya está resuelto', 'R3', 'es el bot de la Liga (ULAYA): alguien le hizo /card')
            elif did.isdigit() and _por_otro(p.get('match')) and not _jugo(did, det.split(' = ')[0]):
                sola(p, 'Ya está resuelto', 'R3', 'no usó /card: lo buscó otra persona, y no jugó en la T1 (ni su '
                     'nombre ni con lo que se anotó está en ningún resultado). Si se anota sola, entra como cualquiera')
            continue
        # ── R4 y R6 · la batalla sin ganador
        if t == 'Batalla sin ganador':
            x = partes_batalla(det)
            if not x:
                continue
            if real_de is None:
                real_de = _dos_datos()[0]
            c = copia_de(det, ll, _canon(real_de, x[1]))
            if c:
                n, lados, g = c
                porque = ('es la misma batalla que «%s» (ganó %s), ya cargada en el #%s: contestar «Ganó» la contaría dos '
                          'veces' % (' vs '.join(lados), g, n))
                nuevas_dec[clave_batalla(det)] = {'ganador': '', 'batalla': det, 'cuando': _ahora_et(),
                                                  'por': 'el ciclo (R4)', 'nota': porque}
                con_dec.append((p, NO_SE_JUGO, 'R4', porque, {'batalla': det}))
                continue
            # ── R22 · la de equipos: cualquier respuesta paga lo mismo (Dlx, 11/11/2026: «Sí, cobra solo»)
            # ── R23 · el tercer puesto que la llave escribe como otra semi (Dlx, 12/11/2026: «es un promedio de 3ero y 4to»)
            _L3 = _llave_de(x[0], x[1], x[2], ll)
            _t3 = tercer_puesto(x, _L3)
            if _t3:
                nuevas_dec[clave_batalla(det)] = {'ganador': '', 'batalla': det, 'cuando': _ahora_et(),
                                                  'por': 'el ciclo (R23)', 'nota': _t3}
                con_dec.append((p, NO_SE_JUGO, 'R23', _t3, {'batalla': det}))
                continue
            _ysx = _ys_de(_L3)
            if de_equipos([_ysx.get(str(l or '').strip(), l) for l in x[4]]) and se_cierra_sola(x[3]):
                porque = ('es de equipos (%s): quien gana y no sigue cobra su parte, así que cualquier respuesta paga lo '
                          'mismo, y en equipos no hay duelo' % ' vs '.join(x[4])[:160])
                nuevas_dec[clave_batalla(det)] = {'ganador': NADIE, 'batalla': det, 'cuando': _ahora_et(),
                                                  'por': 'el ciclo (R22)', 'nota': porque}
                con_dec.append((p, NADIE_SIGUIO, 'R22', porque, {'batalla': det}))
                continue
            # ── R25 · la de dieciseisavos, octavos o cuartos que nadie contestó en 28 días (Dlx, 12/11/2026)
            _dn = dias_desde(x[2])
            if se_cierra_sola(x[3]) and _dn is not None and _dn >= NADIE_DIAS:
                porque = ('nadie dijo quién ganó en %d días: cada uno cobra la ronda, como las 48 h cuando se le pudo '
                          'preguntar al organizador' % _dn)
                nuevas_dec[clave_batalla(det)] = {'ganador': NADIE, 'batalla': det, 'cuando': _ahora_et(),
                                                  'por': 'el ciclo (R25)', 'nota': porque}
                con_dec.append((p, NADIE_SIGUIO, 'R25', porque, {'batalla': det}))
                continue
            if 'no aparece nadie' in (p.get('match') or ''):
                # ⚠️ contra TODAS, también las contestadas sin aplicar: un «Ganó X» de una hermana no es «nadie»
                otras = nadie_como_las_demas(det, bat_dec, [q for q in todas if q['id'] != p['id']])
                if otras:
                    quien = sorted({str(v.get('por') or '?') for v in otras})
                    porque = ('en esa misma ronda contestaron «nadie siguió» a las otras %d (%s): %s'
                              % (len(otras), ', '.join(quien)[:120],
                                 '; '.join((v.get('batalla') or '').split(' · ')[-1] for v in otras)[:200]))
                    nuevas_dec[clave_batalla(det)] = {'ganador': NADIE, 'batalla': det, 'cuando': _ahora_et(),
                                                      'por': 'el ciclo (R6)', 'nota': porque}
                    con_dec.append((p, NADIE_SIGUIO, 'R6', porque, {'batalla': det}))
            continue
        # ── R5 y R19 · el evento dudoso
        if t == 'Evento dudoso':
            if 'llaves' in (p.get('origen') or '').lower():
                mid = str(p.get('link') or '').rstrip('/').rsplit('/', 1)[-1]
                # ⚠️ SÓLO LA DE BROMA (`llaves_a_entrada.llave_de_broma()`): una retenida por Interserver o por una fase
                # sin batallas espera el «Sí cuenta» de Dlx aunque su llave se haya cargado con otro nombre
                if mid.isdigit() and 'nunca había publicado una llave' in (p.get('match') or ''):
                    n = next((k for k, L in ll.items() if any(str(u).rstrip('/').rsplit('/', 1)[-1] == mid
                                                             for u in L.get('links') or [])), None)
                    if n:
                        sola(p, YA_NO, 'R5', 'esa llave ya se cargó como el #%s «%s»: cuenta con ese nombre'
                             % (n, _limpio((ll.get(n) or {}).get('nombre'))))
                    elif mid in borradas:
                        sola(p, YA_NO, 'R5', 'esa llave se borró y no hubo otra (`cancelados.json`): no suma')
                continue
            # 🧹 el aviso de «alguien contra sí mismo» de antes de R8 (13/10/2026): desde entonces el motor saca esa batalla
            # solo y el aviso ya no viene acá (`motor.procesar()`, «CONSIGO MISMO»). Quedaba abierto el de la #461
            if 'pelean en la misma batalla' in det:
                sola(p, YA_NO, 'cierre', 'desde R8 (13/10/2026) la batalla de alguien contra sí mismo se saca sola y no '
                     'paga ni es duelo: no hay nada que revisar')
                continue
            m = _ESCALA_RE.match(det)
            if m and MO is not None:
                puesto = dict(MO.CAIDA).get(MO.ronda_de(m.group(1)))
                pago = MO.pago_fuera_de_escala(m.group(2), puesto) if puesto else 0
                # 🔑 o que la escala sí paga: «clasificatorias» paga como dieciseisavos desde el 12/11/2026 (Dlx)
                if puesto and not pago:
                    try:
                        pago = int((MO.tablas_guardadas()[0].get(m.group(2)) or {}).get(puesto) or 0)
                    except Exception:                    # noqa: BLE001
                        pago = 0
                # ⚠️ (la revisión del 14/10/2026) Y QUE YA PAGUE DE VERDAD: el evento cargado tiene que haberse
                # recalculado con la regla —los de esa ronda con puntos—. Hasta entonces el aviso sigue siendo cierto
                ya = cobran_ronda(ll, _nums(p), puesto) if pago else ''
                if ya:
                    sola(p, 'Está bien así', 'R19', 'la ronda «%s» de la escala %s paga %d desde la regla de Dlx del '
                         '13/10 («la ronda que la escala 8-15 no tiene paga 625»), y en el evento cargado ya cobran: %s'
                         % (m.group(1), m.group(2), pago, ya))
            # 🧹 el aviso de SUMA que el motor ya no da (#8 del #611 y #9 del #613, 19/11/2026): ver `suma_ya_no()`. Como
            # el de R8 de arriba, sólo cierra —no cambia ningún punto— y sólo lo que nadie contestó (`ps`)
            elif _SUMA_RE.match(det) and MO is not None and nums:
                if tablas_esc is None:
                    try:
                        tablas_esc = MO.tablas_guardadas()[0]
                    except Exception:                    # noqa: BLE001
                        tablas_esc = {}
                ya = suma_ya_no(det, ll, nums, tablas_esc)
                if ya:
                    sola(p, YA_NO, 'cierre', 'el motor ya no da este aviso: %s' % ya)
            continue
        # ── R12 · el bracket incompleto que ya está cargado con otro nombre
        if t == 'Bracket incompleto':
            partes = [x.strip() for x in det.split(' · ')]
            if len(partes) == 3:
                if real_de is None:
                    real_de = _dos_datos()[0]
                pd = pedazo_de(p.get('match'), partes[1], partes[2], ll, _canon(real_de, partes[1]))
                if pd:
                    sola(p, YA_NO, 'R12', 'sus batallas ya están en el #%s «%s», que ya cuenta: es un pedazo de ese '
                         'evento' % (pd[0], _limpio(pd[1])))
                    continue
                # ── R24 · la final sin campeón, a los 7 días: los dos finalistas cobran el promedio
                dias = dias_desde(partes[2])
                # ⚠️ CON SU LINK: la decisión la aplica el lector al RELEER la llave (`releer_por_r24()`), y sin el
                # mensaje no hay qué releer: cerrarla la dejaba sin puntos y sin pregunta
                if dias is not None and dias >= SIN_CAMPEON_DIAS and _msg_de_link(p.get('link')):
                    q = interpretar(p, SIN_CAMPEON)
                    if q[0] == 'campeon':
                        con_camp.append((p, q[1], 'la llave no dice el campeón y pasaron %d días: los dos finalistas '
                                         '(%s) cobran el promedio de 1.º y 2.º' % (dias, ' y '.join(q[1]['batallas'][0])),
                                         SIN_CAMPEON, 'R24'))
                    else:
                        # ── R26 · la llave que llega sólo a las semis: los de las semis cobran la semifinal
                        q = interpretar(p, SIN_FINAL)
                        if q[0] == 'campeon':
                            con_camp.append((p, q[1], 'la llave llega sólo a las semis y pasaron %d días: los de las semis '
                                             'cobran la semifinal' % dias, SIN_FINAL, 'R26'))
            continue
        # ── R16 · la única cuenta con ese nombre es de alguien que Dlx dijo que NO es
        # ⚠️ sin el caché de apodos no se sabe si hay OTRA cuenta con ese nombre: no actúa
        if t == 'Nombre desconocido' and AK is not None and hay_apodos:
            k = norm(_sin_bandera(det))
            ids = set(_apodos().get(k) or ()) if len(k) >= 3 else set()
            ids |= {str(c.get('id')) for c in _cuentas_posibles(det) if c.get('id')}
            quienes = [por_id.get(i) for i in ids]
            svs_p = {(eventos.get(n) or ('', ''))[1] for n in _nums(p)} - {''}
            if ids and all(quienes) and all(distintos_aca(det, q, akas, svs_p, siglas) for q in quienes):
                sola(p, NUEVO, 'R16', 'Dlx dijo que «%s» no es %s, y no hay otra cuenta con ese nombre: queda con su '
                     'nombre' % (_sin_bandera(det), ' ni '.join(sorted(set(quienes)))))
                continue
        # ── R21 · la cuenta que se anotó así es de alguien de la Lista que esa noche no jugó con su nombre
        # ⚠️ DE UN SOLO EVENTO, a propósito: la respuesta es de ese evento. El siguiente se pregunta en su propia fila
        # cuando ésta se cierra (`pendientes.nombre_que_vuelve()`), con su propia inscripción
        if t == 'Nombre desconocido' and len(_nums(p)) == 1 and p['id'] not in hechas:
            n = str(_nums(p)[0])
            L = ll.get(n)
            ev = eventos.get(n) or ('', '', '')
            distinto = _son_distintos_de(det, {ev[1]} - {''})
            x = r21(det, p.get('_insc') or _cuentas_insc(p), L, _iso_de_real, distinto) if L else None
            if x:
                clave_q = '%s · %s · %s · %s' % (L.get('nombre'), L.get('sv'), L.get('fecha'), det)
                con_quien.append((p, x[0], x[1], clave_q))
                continue
        # ── 🎭 R21 · el disfraz: la bandera de broma no frena si la cuenta lo escribió 2 veces o más (`disfraz_en()`).
        # 🔴 APAGADA (`DISFRAZ_SOLO`): con la regla apagada la prueba va a las pistas (`_pistas()`)
        if DISFRAZ_SOLO and t == 'Nombre desconocido' and p['id'] not in hechas:
            dz = disfraz_en(p, eventos, ll, tapados=tapados, dlx=dlx_dijo)
            if dz:
                con_quien.append((p, dz[0], dz[1], dz[2], 'disfraz'))
                # ⚠️ el evento sin pregunta va con UNA: la siguiente del mismo nombre ya no se lo lleva
                tapados |= {(norm(_sin_bandera(det)), n) for n in dz[3]}
    # 📝 R4 y R6: ANOTADO ANTES (`anotar_pendientes()`), DESPUÉS LA DECISIÓN, y el cierre al final (`flush_solas()`). Si
    # la decisión no se pudo escribir, se retira: no cierran nada
    ids_dec, dets = set(), set()
    for p, r, regla, porque, esc in con_dec:
        if resolver_solo(p, r, regla, porque, escribio=esc):
            ids_dec.add(p['id'])
            dets.add(esc['batalla'])
            hechas.add(p['id'])
    nuevas_dec = {k: v for k, v in nuevas_dec.items() if v.get('batalla') in dets}
    # 🤖 R21: la regla `quien` de ese evento, y la pregunta cerrada como «Es X (en este evento)»
    nuevas_q, ids_q = {}, set()
    for p, real, porque, clave_q, *disf in con_quien:
        # 🎭 el disfraz trae una clave por evento (`disfraz_en()`: {clave: cómo lo escribe esa llave}), y su propia regla
        claves = clave_q if isinstance(clave_q, dict) else {clave_q: p['detalle']}
        regla = disf[0] if disf else 'R21'
        resp = es_en_evento(real, len(claves))
        # ↩️ el disfraz guarda también el par: «Deshacer» lo anota para siempre (`deshacer()`, `disfraz_en()`)
        esc_q = ({'quien': sorted(claves), 'par': [_sin_bandera(p['detalle']).strip(), real]} if disf
                 else {'quien': clave_q})
        if resolver_solo(p, resp, regla, porque, escribio=esc_q):
            ids_q.add(p['id'])
            hechas.add(p['id'])
            for kq, antes in claves.items():
                nuevas_q[kq] = {'es': real, 'antes': _sin_bandera(antes).strip(), 'cuando': _ahora_et(),
                                'por': 'el ciclo (%s)' % regla, 'nota': porque[:200]}
    if nuevas_q and not dry:
        anotar_pendientes(ids_q, dry=False)
        try:
            d = _decisiones()
            q = d.setdefault('quien', {})
            for k, v in nuevas_q.items():
                q.setdefault(k, v)
            with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(d, f, ensure_ascii=False, indent=1)
                f.write('\n')
        except Exception:
            retirar_pendientes(ids_q, dry=False)
            hechas.difference_update(ids_q)
            raise
    # 🏆 R24: la decisión del evento (`poner_campeon()`), como si Dlx hubiera contestado «Sin campeón»
    camp, ids_c = {}, set()
    for p, c, porque, resp, regla in con_camp:
        if resolver_solo(p, resp, regla, porque, escribio={'campeon': p['detalle']}):
            ids_c.add(p['id'])
            hechas.add(p['id'])
            camp[p['detalle']] = c
    if camp and not dry:
        anotar_pendientes(ids_c, dry=False)
        try:
            d = _decisiones()
            for det, c in camp.items():
                poner_campeon(d.setdefault('eventos', {}), det, c, _ahora_et(),
                              'el ciclo (%s)' % ('R26' if c.get('sin_final') else 'R24'))
            with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(d, f, ensure_ascii=False, indent=1)
                f.write('\n')
        except Exception:
            retirar_pendientes(ids_c, dry=False)
            hechas.difference_update(ids_c)
            raise
        releer_por_r24([x[0] for x in con_camp if x[0]['id'] in ids_c])
    if nuevas_dec and not dry:
        anotar_pendientes(ids_dec, dry=False)
        try:
            d = _decisiones()
            d.setdefault('batallas', {}).update(nuevas_dec)
            with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(d, f, ensure_ascii=False, indent=1)
                f.write('\n')
        except Exception:
            retirar_pendientes(ids_dec, dry=False)
            hechas.difference_update(ids_dec)
            raise
        # 🔁 Y SU LLAVE, A RELEER (12/11/2026): la decisión de una batalla la aplica el lector al leer la llave, y una
        # llave vieja ya no se relee —R25 espera 28 días—: sin esto quedaba escrita y los puntos no se movían
        releer_por_r24([p for p, _r, _g, _q, _e in con_dec if p['id'] in ids_dec], por='batalla')
    return hechas


def _nombre_de_otra(p, did):
    """👯 `(nombre, país)` con que entra «otra persona con el mismo nombre», o `('', '')` si hoy no es Miembro de DRA con un país.
    El mismo nombre lleva su país atrás («Ana MX»); si la Lista ya tiene ése también, no entra solo."""
    import decidir_ia as DI
    import letras
    cc, apodo = DI._pais_dra(did)
    if not cc:
        return '', ''
    hay = {letras.llano(x.get('raw') or x.get('full')) for x in _datos('padron') or []}
    n = DI.otra_persona(apodo or p['detalle'].rsplit(' = ', 1)[0], cc, ['x'], lambda _x: '?', hay)
    return (n, cc) if n else ('', '')


def _jugo(did, nombre):
    """¿Esa cuenta jugó en la T1? Con su nombre, con algo con que se anotó o con su apodo de Discord: si alguno está en
    `Resultados` o en alguna llave cargada. `True` si no se puede saber (sin `Resultados` no se cierra nada)."""
    res = _nombres_en_resultados()
    if res is None:
        return True
    ns = {norm(_sin_bandera(_sin_decoracion(_reparar(nombre))))}
    for x in (_datos('anuncios') or {}).get('inscripciones') or []:
        if str(x.get('discord_id') or '') == str(did):
            ns |= set(_nombres_insc(x.get('texto')))
    try:
        with io.open(APODOS, encoding='utf-8') as f:
            ns |= {norm(_sin_bandera(n)) for n in ((json.load(f) or {}).get('nombres') or {}).get(str(did)) or []}
    except (OSError, ValueError):
        pass
    ns = {n for n in ns if len(n) >= 2}
    en_llaves = {norm(_sin_bandera(p)) for L in _llaves_t1().values() for R in L.get('rondas') or []
                 for b in R.get('b') or [] for lado in (b[0] if b else []) for p in _personas(lado)}
    return bool(ns & (set(res) | en_llaves))


# ── 🔤 el tipeo: «Enkil» es Enkill ──────────────────────────────────────

#: menos letras que esto no es un tipeo, es otro nombre: «Ola» y Olaf, «Ger9» y Gero
TIPEO_MIN = 5
TIPEO_POR = 'el ciclo (una letra de diferencia)'


def _letras(a, b):
    """Cuántas letras separan a `a` de `b`: agregar, sacar, cambiar una, o dar vuelta dos seguidas."""
    d = [[i + j if not i * j else 0 for j in range(len(b) + 1)] for i in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] != b[j - 1]))
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                d[i][j] = min(d[i][j], d[i - 2][j - 2] + 1)
    return d[len(a)][len(b)]


def tipeo_de(det, variantes, padron, svs_ev, juega_en, son_distintos=lambda a, b: False):
    """El nombre de la Lista del que `det` es un tipeo, o `None`. Ver `tipeos()`."""
    k = norm(_sin_bandera(det))
    if len(k) < TIPEO_MIN or not svs_ev:
        return None
    ccs = {_iso(b) for v in (variantes or [det]) for b in _BANDERA.findall(v)}
    if len(ccs) != 1:
        return None
    cc = next(iter(ccs))
    try:
        from padron_t1 import PAIS_ISO
    except Exception:                                    # noqa: BLE001
        return None
    cerca = []
    for r in padron:
        kr = norm(_sin_bandera(r.get('raw') or r.get('full') or ''))
        if kr and kr != k and abs(len(kr) - len(k)) <= 2:
            d = _letras(k, kr)
            if d <= 2:
                cerca.append((d, r))
    uno = [r for d, r in cerca if d == 1]
    if len(uno) != 1 or PAIS_ISO.get(uno[0].get('pais')) != cc:
        return None
    # ⚠️ NI OTRO DEL MISMO PAÍS A DOS LETRAS: entre «Kaell», «Kael» y «Kaelo» no hay uno que sea el obvio
    if any(d == 2 and PAIS_ISO.get(r.get('pais')) == cc for d, r in cerca):
        return None
    real = uno[0].get('raw') or uno[0].get('full')
    if son_distintos(det, real) or not (set(svs_ev) & set(juega_en(uno[0]))):
        return None
    return real


def tipeos(preguntas, respuestas, eventos, dry=True):
    """🔤 «¿QUIÉN ES ENKIL?» SE CONTESTA SOLO CUANDO ES UN TIPEO OBVIO DE ALGUIEN DE LA LISTA.

    Dlx, 12/10/2026, sobre ✅ Decidir: *«la idea es que la gran mayoría lo soluciones tú»*. Ese día había
    «Enkil 🇦🇷» (Enkill), «Hasan🇦🇷» (Hassan) y «Launnok🇨🇱» (Launok) esperando su respuesta: el nombre de alguien
    de la Lista con una letra de más o de menos, que es lo que contestaría cualquiera que los conozca.

    Alias (hoja AKAs) sólo si se cumple TODO:

      · el nombre tiene `TIPEO_MIN` letras o más, y una sola bandera;
      · hay UNA persona de la Lista a una letra (`_letras()`), del país de esa bandera, y ninguna otra de ese país
        a dos;
      · esa persona ya jugó en el servidor del evento, o su cuenta está ahí;
      · nadie en Discord se llama así (`_cuenta_de()`): si hay una cuenta con ese nombre, es un nombre, no un
        tipeo;
      · y el par no está marcado distinto en AKAs.

    ⚠️ NO DA DE ALTA A NADIE: sólo junta con quien ya está. Lo que no cumple sigue en `Pendientes`.
    Devuelve los ids de las preguntas que resolvió (o resolvería, en seco).
    """
    import construir_akas as AK
    akas = AK.cargar() or {}
    padron = _datos('padron') or []
    svs = _datos('servidores_de') or {}
    fuera = no_rankear()
    no = deshechas()
    cand = [p for p in preguntas if p['tipo'] == 'Nombre desconocido' and p['id'] not in (respuestas or {})
            and p['id'] not in no and len(norm(_sin_bandera(p['detalle']))) >= TIPEO_MIN]
    if not cand:
        return set()
    try:
        import espejo_t1 as EJ
        jugo = {}
        for f in EJ.fuente('Resultados', 'decidir'):
            f = [str(x).strip() for x in list(f) + [''] * 5]
            jugo.setdefault(norm(_sin_bandera(f[4])), set()).add(f[2])
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer Resultados para los tipeos: %s' % str(e)[:60])
        return set()

    def juega_en(r):
        out = set(jugo.get(norm(_sin_bandera(r.get('raw') or r.get('full') or ''))) or ())
        if r.get('discord_id'):
            out |= set(_servidores_de(str(r['discord_id']), svs))
        return out

    pares, hechas = [], []
    for p in cand:
        svs_ev = {(eventos.get(n) or ('', '', ''))[1] for n in _nums(p)} - {''}
        real = tipeo_de(p['detalle'], p.get('variantes'), padron, svs_ev, juega_en,
                        lambda a, b: AK.son_distintos(a, b, akas))
        if not real or norm(real) in fuera:
            continue
        ids, _f = _cuenta_de(p, eventos)
        if ids:
            continue
        a = _sin_bandera(p['detalle']).strip()
        pares.append([a, real, ''.join(_BANDERA.findall(p['detalle']))])
        hechas.append((p, 'alias de %s: «%s» con una letra de diferencia, del mismo país, y %s juega en %s'
                       % (real, a, real, _y(sorted(svs_ev)))))
    if not hechas:
        return set()
    print('\n   🔤 tipeos de alguien de la Lista: %d' % len(hechas))
    for p, res in hechas:
        print('      %s — %s' % (p['detalle'][:40], res))
    # 🤖 la fila de `Pendientes` la cierra `flush_solas()`. 📝 Anotado antes de escribir (`anotar_pendientes()`)
    for (p, res), (a, real, _f) in zip(hechas, pares):
        resolver_solo(p, 'Es %s' % real, 'tipeo', res, por=TIPEO_POR, escribio={'alias': [a, real]})
    ids = {p['id'] for p, _r in hechas}
    if not dry:
        anotar_pendientes(ids, dry=False)
        try:
            poner_filas_aka(ids, _agregar_akas(pares, []), dry=False)
        except Exception:
            retirar_pendientes(ids, dry=False)
            raise
    return ids


#: cómo se dice cada motivo del lector
_MOTIVO = {
    'no aparece nadie después': 'Ninguno aparece en la ronda siguiente, y la llave no marca quién pasó.',
    'última ronda y no dice campeón': 'Es la última ronda y la llave no dice quién salió campeón.',
}


def _otros_de_cuenta(did, k, tope=5):
    """👥 `(cuántos, [nombres])`: los OTROS nombres que esa cuenta anotó en toda la temporada (sin `k`, que es el de la
    pregunta). Pura sobre `anuncios.inscripciones`.

    🔑 17/11/2026, «LOKILLO 🇨🇴» (#654): lo anotó la otra cuenta de Shadow, y eso parecía decir «es Shadow». No lo
    dice: esa cuenta anotó también a SKONE, ZASKO, NAVAS y DREXX —Drexx 🇵🇪 tiene su cuenta—, o sea que anota a sus
    amigos. Dlx: *«create something so we avoid having to dig under this again»*. `suele anotar a otros` ya existía,
    pero sólo para el staff con rol: esto lo dice de cualquier cuenta, con los nombres a la vista"""
    vistos = {}
    for x in (_datos('anuncios') or {}).get('inscripciones') or []:
        if str(x.get('discord_id') or '') != str(did):
            continue
        for n in _nombres_insc(x.get('texto')):
            if n != k and n not in vistos:
                vistos[n] = _sin_bandera(x.get('texto') or n).strip()[:24]
    return len(vistos), list(vistos.values())[:tope]


def _jugaron_juntos(real, k, resultados=True, por_alias=True):
    """⚔️ `[(dónde, cómo)]`: dónde «real» (su nombre en la Lista) y el nombre `k` jugaron JUNTOS o EN CONTRA. Si hay
    algo, ahí son dos personas: nadie pelea contra sí mismo ni hace pareja consigo mismo. `cómo`:

      · 'lado' / 'batalla'   el mismo lado o la misma batalla de una llave guardada (`juntos_en_llaves()`, `mismo`):
                             los equipos —«[CRIZJ Y PIPA]» en el #602—
      · 'liga' / 'liga_lado' una batalla de liga, enfrentados o de pareja (`juntos_en_ligas()`): «CRIZJ vs PIPAS» en FMS
                             Perú, el 13/10
      · 'llave'              la misma llave en `Resultados` (`resultados.filas`), sin más detalle: lo de antes del
                             19/11, para los eventos que la llave no cubre. `resultados=False` lo saltea

    🔴 HASTA EL 19/11/2026 SÓLO MIRABA `Resultados`, y la pista que daba era falsa: con el alias Pipas → CrisZJ, decía
    «⚔️ CrisZJ y este nombre nunca jugaron la misma llave», y se enfrentaron en FMS Perú y fueron pareja en el #602
    (la auditoría de los lectores, punto 19).
    ⚠️ 'llave' NO SE USA PARA DESCARTAR UNA SUGERENCIA (`_pistas()`): en una llave el mismo nombre puede salir dos veces
    escrito distinto —el que pasa de ronda por parecido, el que crece— y eso deja dos filas de una persona en el mismo
    evento. El mismo lado, la misma batalla y una batalla de liga no tienen esa salida."""
    if not real:
        return []
    kr = norm(_sin_bandera(real))
    k = norm(_sin_bandera(k))
    out, ya = [], set()
    try:
        mismo, _ronda = juntos_en_llaves(real, k, _llaves_t1(), _alias_norm())
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mirar las llaves de «%s» (%s)' % (real, str(e)[:60]))
        mismo = []
    for n, _r, como in mismo:
        if ('#%s' % n, como) not in out:
            out.append(('#%s' % n, como))
            ya.add(str(n))
    try:
        lg = juntos_en_ligas(real, k, (_datos('ligas') or {}).get('ligas') or {}, _alias_norm(), _por_servidor,
                             por_alias=por_alias)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mirar las ligas de «%s» (%s)' % (real, str(e)[:60]))
        lg = []
    # una liga, con sus días: «FMS Perú (13/10)»
    dias = collections.OrderedDict()
    for liga, dia, _id, como in lg:
        dias.setdefault((liga, 'liga' if como == 'contra' else 'liga_lado'), []).append(dia)
    for (liga, como), ds in dias.items():
        ds = [d for d in dict.fromkeys(ds) if d]
        out.append(('%s (%s)' % (liga, _y(ds)) if ds else liga, como))
    if resultados:
        ev = {}
        for f in _resultados_filas():
            if len(f) > 4:
                ev.setdefault(str(f[0]), set()).add(norm(_sin_bandera(f[4])))
        out += [('#%s' % n, 'llave') for n in sorted((n for n, s in ev.items() if kr in s and k in s and n not in ya),
                                                     key=lambda x: int(x) if x.isdigit() else 0)]
    return out


def juntos_contra_dicho(jj):
    """⚔️ Lo que dice `_jugaron_juntos()`, en palabras: «van en el mismo lado en el #602 y se enfrentaron en FMS Perú
    (13/10)». Pura. `''` sin nada."""
    por = collections.OrderedDict()
    for donde, como in jj:
        por.setdefault(como, []).append(donde)
    frases = {'lado': 'van en el mismo lado en %s', 'lado_de_mas': 'van en un lado con un nombre de más en %s',
              'batalla': 'se enfrentan en %s',
              'liga': 'se enfrentaron en %s', 'liga_lado': 'fueron pareja en %s', 'llave': 'jugaron la misma llave (%s)'}
    out = []
    for como, ds in por.items():
        ds = list(dict.fromkeys(ds))
        if como in ('lado', 'lado_de_mas', 'batalla'):
            ds = ['el %s' % d for d in ds]               # «en el #512 y el #536»
        out.append(frases.get(como, '%s') % (_y(ds) if len(ds) <= 3 else '%s y %d más' % (', '.join(ds[:3]), len(ds) - 3)))
    return _y(out)


def _resultados_filas():
    if 'res_filas' not in _DATOS:
        try:
            import espejo_t1 as _ESP
            _DATOS['res_filas'] = [list(f) for f in (_ESP.fuente('Resultados') or [])]
        except Exception:                                # noqa: BLE001
            d = _datos('t1_resultados')
            _DATOS['res_filas'] = d.get('filas') if isinstance(d, dict) else (d or [])
    return _DATOS['res_filas']


def _anotados_sin_jugar(num, tope=6, nombre=''):
    """📝 `[(lo que escribió, de quién es la cuenta o '')]`: los que se anotaron para el evento `num` y NO aparecen en su
    llave, de `datos/gente_eventos.json` (`bot/gente_evento.py`, que los guarda antes de que vacíen el canal).

    🔑 Dlx, 17/11/2026: *«mejorar eso de inscripciones… quiénes se inscribieron, quiénes participaron realmente, para
    luego saber quién fue quién, a pesar de que se pongan nombres tontos»*. Un nombre que nadie conoce en la llave suele
    ser uno de éstos: alguien que se anotó con un nombre y jugó con otro (Oasis como «Park-Ji Sung»). ⚠️ ES UNA PISTA Y
    NADA MÁS: con dos o más candidatos no se elige, y una cuenta puede haber anotado a un amigo que no vino."""
    import decidir_pruebas as DP
    g = (_datos('gente_eventos') or {}).get(str(num)) or {}
    por_id = _lista_por_id()
    out = []
    for x in g.get('ins') or []:
        if x.get('es'):
            continue
        # 🔑 el texto ya no se guarda en el repo (19/12/2026): el nombre que escribió sale de `inscritos_hist.json`
        out.append((str(x.get('t') or '').strip() or DP.nombre_de_inscripcion(x.get('id')), por_id.get(str(x.get('cuenta') or '')) or _dueno_de_cuenta(x.get('cuenta') or '') or ''))
    # los que se escriben parecido, primero (29/12/2026)
    out = DP.parecidos_primero(out, nombre, norm) if nombre else [x for x in out if x[0]]
    return out[:tope], max(0, len(out) - tope)


def _historial_de_nombre(k):
    """📜 `{cuenta: (veces, {servidores})}` de las inscripciones de UN nombre con esa clave, en TODA la temporada
    (`datos/inscritos_hist.json`, que guarda cada inscripción aunque el organizador vacíe el canal).

    🔑 17/11/2026, medido: de los 205 «Nombre desconocido» abiertos, 47 los escribió UNA sola cuenta, que está en la
    Lista, y ✅ Decidir no lo decía: `_cuentas_insc()` sólo mira `anuncios.json`, que guarda las últimas 4.000. ⚠️ ES PISTA:
    «Steven» lo anotó la cuenta de Player, que es staff y anota a otros (ver `inscripcion-no-siempre-es-el-autor`)."""
    if 'hist_idx' not in _DATOS:
        idx = {}
        for f in (_datos('inscritos_hist') or {}).get('filas') or []:
            if len(f) >= 4 and f[3]:
                c = idx.setdefault(str(f[3]), {}).setdefault(str(f[2]), [0, set()])
                c[0] += 1
                c[1].add(str(f[1]))
        _DATOS['hist_idx'] = idx
    return {did: (n, svs) for did, (n, svs) in (_DATOS['hist_idx'].get(k) or {}).items()}


def _pistas(p):
    """La columna «Pistas»: lo que ayuda a contestar."""
    import decidir_pruebas as DP
    t, out = p['tipo'], []
    if t == 'Nombre desconocido':
        # ✍️ R17: quién se anotó así para ese evento, firmado por su cuenta (`_cuentas_insc()`)
        k = norm(_sin_bandera(p.get('detalle')))
        for c in p.get('_insc') or []:
            out.append('✍️ Se anotó así desde la cuenta %s%s' % (
                cuenta_dicha(c.get('usuario'), c.get('id'), c.get('real') or c.get('dueno')),
                ' (es organizador o staff de %s: suele anotar a otros)' % c['sv'][0] if c.get('rol') else ''))
            # 👥 y a quién más anotó esa cuenta, y si su dueño ya jugó con este nombre (17/11/2026, ver `_otros_de_cuenta`)
            cu, ns = _otros_de_cuenta(c.get('id'), k)
            if cu >= 2:
                out.append('👥 Esa cuenta anotó también a %d nombre%s más (%s%s): puede ser alguien que anota a sus amigos'
                           % (cu, 's' if cu != 1 else '', ', '.join(ns), '…' if cu > len(ns) else ''))
            # ⚠️ el dueño de una OTRA cuenta (`dueno`, de `akas_a_mano.cuentas`) va SÓLO a las pistas: como `real`, R21 lo
            # daba por resuelto solo, y la otra cuenta de Shadow anota a sus amigos (revisión del 17/11/2026)
            quien = c.get('real') or c.get('dueno')
            # ⚔️ y si jugaron juntos o en contra: la llave, el lado de un equipo y las ligas (punto 19, 19/11/2026). Con el
            # alias Pipas → CrisZJ decía «nunca jugaron la misma llave», y se enfrentaron en FMS Perú el 13/10
            jj = _jugaron_juntos(quien, k)
            if jj:
                out.append('⚔️ %s y este nombre %s: ahí son dos personas' % (quien, juntos_contra_dicho(jj)))
            elif quien:
                out.append('⚔️ %s y este nombre nunca jugaron la misma llave ni se enfrentaron en una liga' % quien)
        # ⚔️ Y LA SUGERENCIA QUE LA LLAVE O LA LIGA DESMIENTEN NO SE SUGIERE (punto 19, 19/11/2026): «PIPA» (#602, DDS,
        # 10/10) sugería «¿Será CrisZJ?», y la llave dice «[CRIZJ Y PIPA]», el mismo lado. Sin `Resultados`: ahí una
        # persona puede salir dos veces escrita distinto (ver `_jugaron_juntos()`)
        sug = []
        for x in _sugerencias(p['match']):
            try:
                # ⚠️ el lado con un nombre de más no prueba que sean dos (revisión del punto 18): no descarta
                jx = [y for y in _jugaron_juntos(x, k, resultados=False, por_alias=False) if y[1] != 'lado_de_mas']
            except Exception:                            # noqa: BLE001
                jx = []
            if jx:
                out.append('⚔️ No es %s: %s y este nombre %s' % (x, x, juntos_contra_dicho(jx)))
            else:
                sug.append(x)
        if sug:
            out.append('¿Será %s?' % ' o '.join(sug))
        # 🔁 LA LLAVE LO HIZO PASAR DE RONDA POR PARECIDO (19/11/2026, `_parecio_de()`): con la regla apagada, ésta es la
        # prueba, dicha en una línea. «botrax» (#582): el bot ya dio por BTRX a «Btrx» para decidir quién pasó
        try:
            import construir_akas as AK
            if not _AKAS:
                _AKAS.append(AK.cargar() or {})
            _pp = _parecio_de(p, _DATOS.get('eventos') or {}, _datos('padron') or [], _AKAS[0])
        except Exception:                                # noqa: BLE001
            _pp = None
        if _pp:
            out.append('🔁 En la llave del #%s, «%s» (%s, de la Lista) pasa de ronda y en la siguiente aparece con este '
                       'nombre: el bot ya lo tomó por %s para decidir quién pasó' % (_pp[2], _pp[1], _pp[0], _pp[0]))
        # 🎭 EL DISFRAZ CON BANDERA DE BROMA (19/11/2026, `disfraz_en()`): con la regla apagada, la prueba en una línea.
        # «Leopold sedar 🇸🇳» (#563): la cuenta de Verc lo escribió 4 veces y nunca jugaron la misma ronda
        _dz = None
        # ⚠️ sólo si alguna cuenta de la Lista lo escribió (en este evento o en la temporada): lo demás no se mira
        if not DISFRAZ_SOLO and (any(c.get('real') and not c.get('rol') for c in p.get('_insc') or [])
                                 or any(_lista_por_id().get(d) for d in _historial_de_nombre(k))):
            try:
                _dz = disfraz_en(p, _DATOS.get('eventos') or {}, tapados=_DATOS.get('tapados') or ())
            except Exception:                            # noqa: BLE001
                _dz = None
            # 🎭 y si lo escribió varias veces pero algo lo frena, la pista lo dice (revisión del punto 9, 20/11/2026):
            # «Showsero» desde la cuenta de Vilca, que también anotó a DANU, y DANU es otra persona (#602)
            if not _dz:
                try:
                    _fz = next(((_c, _fr) for _c in [c for c in p.get('_insc') or [] if c.get('real') and not c.get('rol')]
                                + [{'id': d_, 'real': _lista_por_id().get(d_)} for d_ in _historial_de_nombre(k)
                                   if _lista_por_id().get(d_)]
                                if _veces_anotado(_c.get('id'), k) >= DISFRAZ_VECES
                                for _fr in [_freno_disfraz(_c.get('id'), _c['real'], k)] if _fr), None)
                except Exception:                        # noqa: BLE001
                    _fz = None
                if _fz:
                    out.append('🎭 La cuenta de %s se anotó así en %d eventos, pero no lo uno solo: %s'
                               % (_fz[0]['real'], _veces_anotado(_fz[0].get('id'), k), _fz[1]))
        if _dz:
            _id0 = next((d for d in _historial_de_nombre(k) if _lista_por_id().get(d) == _dz[0]), '')
            _c0 = (next((c for c in p.get('_insc') or [] if c.get('real') == _dz[0]), None)
                   or {'real': _dz[0], 'id': _id0})
            _iso0 = _iso_de_real(_dz[0])
            _broma = _iso0 and any(_iso(b) != _iso0 for b in _BANDERA.findall(p['detalle']))
            out.append('🎭 Parece un disfraz de %s: su cuenta %s y nunca jugaron la misma ronda%s. La regla que lo '
                       'uniría sola en %s espera tu sí' % (_dz[0], disfraz_de(_c0, k)[0] or 'se anotó así',
                                                           ', así que la bandera sería de broma' if _broma else '',
                                                           _y(['el #%s' % n for n in _dz[3]])))
        try:
            _sv_ev = (_ventana(_num_evento(p))[0] or ('', ''))[1]
        except Exception:                                # noqa: BLE001
            _sv_ev = ''
        out.append(_en_discord(p['detalle'], _sv_ev)[0])
        # ⚔️ Y SI LA LLAVE LA DESMIENTE (la auditoría de los lectores, punto 18, 19/11/2026): «En Discord es la cuenta de
        # Vilca» y, al lado, por qué `por_discord()` no lo unió —en el #602 «DANU» y Vilca van en el mismo lado—. Ver
        # `juntos_en_llaves()`. ⚠️ Una pista rota no frena la pregunta
        try:
            _pj = _pista_juntos(p)
            out.append(_pj)
            # ⚔️ …y lo mismo para el dueño de la cuenta que se anotó así (✍️, 📜), con la misma llave (revisión del punto
            # 18, 20/11/2026): DANU (#602) después de «Deshacer», con la cuenta de Vilca sin «danu» en Discord
            _ids_pj = _cuenta_de(p, _DATOS.get('eventos') or {})[0]
            _ya_pj = [(_lista_por_id().get(str(_ids_pj[0])) or _dueno_de_cuenta(_ids_pj[0]) or '')] if _pj and len(_ids_pj) == 1 else []
            _pers = [(c.get('real') or c.get('dueno'), 'aunque la cuenta que se anotó así sea la de %s')
                     for c in p.get('_insc') or []]
            _pers += [(_lista_por_id().get(d_) or _dueno_de_cuenta(d_), 'aunque la cuenta que se anotó así sea la de %s')
                      for d_ in _historial_de_nombre(norm(_sin_bandera(p.get('detalle'))))]
            out += _pista_juntos_de(p, _pers, _ya_pj)
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude mirar la llave de «%s» (%s)' % (str(p.get('detalle'))[:40], str(e)[:60]))
        # 📜 quién se anotó con ESE nombre en toda la temporada (el historial que sobrevive a los canales vaciados), si no
        # lo dijo ya la inscripción de este evento (`_insc`)
        _ya = {str(c.get('id')) for c in p.get('_insc') or []}
        _por_id = _lista_por_id()
        _hs = [(did, n, svs) for did, (n, svs) in _historial_de_nombre(norm(_sin_bandera(p.get('detalle')))).items() if did not in _ya]
        if _hs:
            out.append('📜 En la temporada se anotó así %s' % '; '.join(
                'la cuenta de %s (%d vez/veces, en %s)' % (_por_id.get(did) or _dueno_de_cuenta(did) or 'alguien fuera de la Lista',
                                                           n, ', '.join(sorted(svs))) for did, n, svs in _hs[:3]))
        # 📝 los que se anotaron a ese evento y no aparecen en la llave: el nombre desconocido suele ser uno de ellos
        _sj, _mas = _anotados_sin_jugar(_num_evento(p), nombre=p['detalle'])
        if _sj:
            out.append('📝 Se anotaron y no aparecen en la llave: %s%s' % (
                ', '.join('«%s»%s' % (txt, ' (cuenta de %s)' % q if q else '') for txt, q in _sj),
                ' y %d más' % _mas if _mas else ''))
        out.append(_posibles(p['detalle']))
        out.append(_en_llamada(p['detalle'], _num_evento(p))[0])
        out.append(_en_mic(p['detalle'], _num_evento(p))[0])
        # 🕵️ lo que no cuadró en vivo con ese nombre (01/12/2026): quién rapeó por él, su apodo, el orden
        out += _en_vivo(p['detalle'], _num_evento(p))
        out.append(_termino(p['detalle'], _num_evento(p)))
        out += _peleas(p['detalle'], _num_evento(p))
    elif t == 'Batalla sin ganador':
        mot = (p['match'] or '').strip()
        out.append(_MOTIVO.get(mot, mot) if mot else '')
        out += DP.de_la_llave(p.get('link'))
        # 🕵️ y lo que no cuadró en vivo en esa batalla: quién rapeó de verdad (01/12/2026)
        _pb = partes_batalla(p.get('detalle'))
        if _pb:
            out += _en_vivo(num=_num_evento(p), lados=_pb[4])
    elif t == 'alta':
        if p['sug'] and p['sug'] != '—':
            out.append('¿Será %s?' % p['sug'].replace(', ', ' o '))
        did = p['detalle'].split(' = ')[-1].strip() if ' = ' in p['detalle'] else ''
        m_ = str(p.get('match') or '')
        sv_ = m_[3:].split(' · ')[0].strip() if m_.startswith('sv ') and not _por_otro(m_) else ''
        out.append(('Su cuenta: ' + _cuenta(did, [sv_])) if _cuenta(did, [sv_]) else '')
        out += DP.de_cuentas([('Su cuenta', did)])
    elif t == 'Alias posible':
        m = re.search(r"ya tiene ID (\d+), el log trae (\d+)", p['detalle'])
        m2 = re.search(r"^ID (\d+) ya pertenece", p['detalle'])
        m3 = _DOS_RE.match(p['detalle'])
        m4 = _DOS_C_RE.match(p['detalle'])
        if m4:
            out += ['La de «%s»: ' % m4.group(1) + _cuenta(m4.group(3)), 'La de %s: ' % m4.group(2) + _cuenta(m4.group(4))]
            # 🪪 y si es de `se_anota_como_otra()`, la prueba contada hoy (⚠️ no le frena una pista rota a la pregunta)
            try:
                _pj4 = _pistas_juntar(p['detalle'])
                out += _pj4
                # 🗓️ con qué nombre se anota cada una, y si las dos se anotaron la misma noche (29/12/2026)
                out += [x for x in DP.de_cuentas([('La de «%s»' % m4.group(1), m4.group(3)), ('La de %s' % m4.group(2), m4.group(4))])
                        if not _pj4 or x.startswith('👥')]
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ no pude armar las pistas de «%s» (%s)' % (p['detalle'][:40], str(e)[:60]))
        elif m:
            out += ['La que tiene: ' + _cuenta(m.group(1)), 'La otra: ' + _cuenta(m.group(2))]
            out += DP.de_cuentas([('La que tiene', m.group(1)), ('La otra', m.group(2))])
        elif m2:
            out.append('Esa cuenta: ' + _cuenta(m2.group(1)))
        elif m3:
            out.append('Esa cuenta: ' + _cuenta(m3.group(3)))
            out += DP.de_cuentas([('Esa cuenta', m3.group(3))])
    elif t == 'conflicto':
        # 🪪 las dos cuentas, con lo que se sabe de cada una (12/11/2026): la bandeja muestra la pregunta en una línea
        nuevo = p['detalle'].split(' = ', 1)[1].strip() if ' = ' in p['detalle'] else ''
        mv = re.search(r'(\d{6,})', p.get('match') or '')
        _dos = (('La que usó /card', nuevo), ('La de la Lista', mv.group(1) if mv else ''))
        for et, did in _dos:
            if did.isdigit():
                out.append('%s: https://discord.com/users/%s%s' % (et, did, (' · ' + _cuenta(did)) if _cuenta(did) else ''))
        out += DP.de_cuentas(_dos)
    elif t == 'Vidas cargado':
        # cómo quedó: las batallas, el campeón y el orden en que cayeron
        out += [x.strip() for x in (p['match'] or '').split(' | ') if x.strip()]
    elif t == 'Bracket incompleto':
        # 🏆 lo que dice hoy el mensaje y si se le preguntó a quien organizó (29/12/2026), y después lo que la llave sí
        # dice: sus batallas, para decidir sin abrirla
        out += DP.de_la_llave(p.get('link'), opciones=p.get('opciones'))
        for x in (p['match'] or '').split(' | ')[1:5]:
            x = x.strip()
            out.append(x[:1].upper() + x[1:])
    elif p['sug'] and p['sug'] != '—':
        out.append(p['sug'])
    # ⚠️ EL LINK DE LA LLAVE NO VA ACÁ: va una vez, en la franja de su evento
    return '\n'.join(x for x in out if x) or '—'


def es_fragmento(det):
    """¿Es un pedazo de equipo y no un nombre? «a + b + c», «x(kc)», «kc)».

    🔴 SON DE UNA VERSIÓN ANTERIOR DEL LECTOR, que reportaba el lado entero
    de una batalla por equipos como si fuera una persona. El de hoy los
    parte —los puntos ya se reparten entre los integrantes, y cada uno
    que falta tiene su propia pregunta—, pero las filas viejas seguían
    abiertas: «marto🇦🇷+ erian 🇵🇦 + melomaniaco» como un solo nombre.
    """
    return '+' in det or '(' in det or ')' in det


def _reparar(s):
    """Un texto que pasó por la codificación equivocada, arreglado.

    «!馃挆ValenAdoratesJuan馃挆» es «!💗ValenAdoratesJuan💗»: los bytes UTF-8
    del emoji leídos como GBK. «Kingđź‡¦đź‡·» es «King🇦🇷» leído como
    Windows-1250.

    🔴 LAS DOS VENÍAN DEL MISMO LUGAR: `registrar_ids.py` decodificaba lo
    que baja de KV con `r.text`, y requests ADIVINA el charset cuando la
    respuesta no lo dice. Arreglado en la fuente el 24/09/2026; esto queda
    para las filas que ya estaban escritas en `Pendientes`.

    ⚠️ LA PRUEBA ES LA VUELTA ENTERA, no un parecido: se recodifica con la
    codificación sospechada y se lee como UTF-8. Un nombre de verdad con
    tildes —«José», «Łukasz», «Ñandú»— no forma UTF-8 válido al revés y
    queda como estaba.
    """
    t = str(s or '')
    if t.isascii():
        return t
    for cod in ('gbk', 'cp1250', 'cp1252'):
        try:
            r = t.encode(cod).decode('utf-8')
        except (UnicodeEncodeError, UnicodeDecodeError):
            continue
        if r != t:
            return r
    return t


def _sin_decoracion(nombre):
    """«👤 | DRAKO MC» -> «DRAKO MC»: el prefijo del apodo de DRA."""
    return re.sub(r'^[^\w]*\|\s*', '', str(nombre or '')).strip() or nombre


def _conflicto_en_palabras(det):
    """Los conflictos del sync, dichos para una persona y con los links.

    🔴 VENÍAN ASÍ: *«AKA 'Shadow' (fila 237) ya tiene ID 1461433944237936829,
    el log trae 821825142556196895»*. Para contestar había que ir a buscar
    dos números a mano. Ahora dice qué pasó y deja los dos perfiles a un
    click.
    """
    # ⚠️ «SÓLO QUEDA ANOTADO» VA DICHO: contestar no mueve ningún Discord
    # ID —`_poner_ids()` nunca pisa uno—, y sin la frase «es la misma
    # persona» parecía que la Lista pasaba a la cuenta nueva.
    # 👥 la de `una_cuenta_dos_nombres()`: ésta SÍ hace algo, y lo dice
    m = _DOS_C_RE.match(det)
    j = _SE_ANOTA_RE.search(det) if m else None
    if j:
        # 🪪 la de `se_anota_como_otra()`: los nombres NO se parecen, así que no se dice que se parecen. Lo que la
        # motiva es quién se anota como quién; las veces y las banderas van en las pistas
        a, b, da, db = m.groups()
        quien, como = j.groups()
        # 🧮 LOS PUNTOS QUE SE MUEVEN, contados ahora y fuera del detalle, que es la clave de la fila (revisión del punto
        # 17, 20/11/2026: «lo que toque quién está verificado se pregunta antes, con el número medido»)
        try:
            pa, pb = _pts_de(a), _pts_de(b)
        except Exception:                                # noqa: BLE001
            pa = pb = 0
        mil = lambda n: '{:,}'.format(n).replace(',', '.')  # noqa: E731
        pts = ('los %s puntos de «%s» pasan a %s (%s → %s)' % (mil(pa), a, b, mil(pb), mil(pa + pb)) if pa
               else 'los puntos de «%s» pasan a %s' % (a, b))
        # 🪪 y qué cuenta queda: si la de la Lista del real nunca se anotó con su nombre, se elige (`cuenta_que_queda()`)
        try:
            cq = cuenta_que_queda(det)
        except Exception:                                # noqa: BLE001
            cq = None
        cuenta = ('la cuenta de %s sigue siendo la de la Lista y la de «%s» pasa a ser su otra cuenta (las dos abren sus '
                  'cartas)' % (b, a)) if not cq else (
            'y hay que elegir qué cuenta queda en la Lista: la de %s NUNCA se anotó «%s» en las inscripciones, y la de «%s» '
            'sí. Si eliges juntar dejando la cuenta de «%s», la de %s va a las notas de la fila' % (b, b, a, a, b))
        return ('¿«%s» y %s son la misma persona con dos filas? La cuenta de Discord de %s se anota en las inscripciones '
                'como «%s», que en la Lista tiene otra cuenta, y nunca jugaron el mismo evento. Si es la misma persona, se '
                'juntan las dos filas: %s, %s.\nLa de «%s»: https://discord.com/users/%s\n'
                'La de %s: https://discord.com/users/%s'
                % (a, b, quien, como, pts, cuenta, a, da, b, db))
    if m:
        a, b, da, db = m.groups()
        return ('¿«%s» es otra cuenta de %s? Tienen cuentas de Discord distintas, son del mismo país, los nombres se '
                'parecen y nunca jugaron el mismo evento. Si es la misma persona, los puntos de «%s» pasan a %s y esa '
                'cuenta abre sus cartas.\nLa de «%s»: https://discord.com/users/%s\nLa de %s: https://discord.com/users/%s'
                % (a, b, a, b, a, da, b, db))
    # 🪞 la batalla de liga de alguien contra sí mismo (`ligas_contra_si()`)
    m = _CONTRA_SI_RE.match(det)
    if m:
        _id, liga, dia, a, b = m.groups()
        return ('En %s%s, «%s» le peleó a «%s», y hoy los dos nombres son la misma persona: alguien contra sí mismo. Esa '
                'batalla no suma en la tabla, ni en los duelos ni en Actividad. ¿Cuál de los dos AKAs sobra? Si uno es otra '
                'persona, sácalo o márcalo en AKAs (o di si vale sólo en un evento), y la batalla vuelve a sumar en la '
                'corrida siguiente. (Batalla %s.)' % (liga, ' el %s' % dia if dia else '', a, b, _id))
    m = _DOS_RE.match(det)
    if m:
        a, b, did = m.groups()
        return ('¿«%s» es %s? La cuenta de %s en la Lista se anotó como «%s», y en el ranking suman aparte. Si es '
                'la misma persona, los puntos de «%s» pasan a %s.\nLa cuenta: https://discord.com/users/%s'
                % (a, b, b, a, a, b, did))
    m = re.search(r"AKA '(.+?)' \(fila \d+\) ya tiene ID (\d+), el log trae (\d+)", det)
    if m:
        return ('«%s» ya tiene una cuenta de Discord en la Lista, y el sync '
                'encontró OTRA cuenta con ese nombre. ¿Es la misma persona '
                'con dos cuentas, u otra persona? (Contestar sólo lo anota: '
                'la Lista se queda con la cuenta que tiene.)\nLa que tiene: '
                'https://discord.com/users/%s\nLa otra: '
                'https://discord.com/users/%s' % m.groups())
    m = re.search(r"ID (\d+) ya pertenece a fila \d+ \((.+?)\); no se asignó a '(.+?)'", det)
    if m:
        did, dueno, otro = m.groups()
        return ('La cuenta de Discord de «%s» en la Lista apareció en el sync '
                'también como «%s». ¿«%s» es %s? (Contestar sólo lo anota.)'
                '\nLa cuenta: https://discord.com/users/%s'
                % (dueno, otro, otro, _sin_bandera(dueno), did))
    return 'Conflicto de identidad que encontró el sync: %s' % det


_PADRON_NOMBRES = []


def _parecidos_padron(nombre):
    """Hasta tres nombres de la Lista que se parecen a ese."""
    import difflib
    if not _PADRON_NOMBRES:
        try:
            with io.open(os.path.join(BASE, 'datos', 'padron.json'),
                         encoding='utf-8') as f:
                _PADRON_NOMBRES.extend(x.get('raw') for x in json.load(f)
                                       if x.get('raw'))
        except (OSError, ValueError):
            return []
    k = norm(nombre)
    if not k:
        return []
    por = {}
    for r in _PADRON_NOMBRES:
        por.setdefault(norm(r), r)
    return [por[x] for x in difflib.get_close_matches(k, list(por), n=3,
                                                      cutoff=0.8)]


def _sugerencias(match):
    # ⚠️ SIN REPETIR: «¿Será PichulaMc o PichulaMc o PichulaMc?» (CARABOBO) y tres «Es Erian» seguidos en la lista
    return list(dict.fromkeys(x.strip() for x in re.split(r',|;', match or '') if x.strip()))[:3]


def _pregunta(p):
    """(qué, sugerencia, opciones) de una pregunta, en palabras."""
    t, det, match = p['tipo'], p['detalle'], p['match']
    if t == 'Liga terminada':
        # 🏆 `match`: los tres primeros de su tabla, «Ceko · Juasmio · Mr.Kude» (el link a su tabla ya salió aparte)
        m = LIGA_FIN_RE.match(det)
        tops = [x.strip() for x in str(match or '').split(' · ') if x.strip()]
        # 📅 los días de verdad (12/11/2026): decía «tres semanas» siempre, también de FMS Tricolor LKR, que se preguntó
        # a los 6 porque se quedó sin canales (`ligas.terminadas()`, `cerrada`)
        dias = dias_desde('%s/%s' % (m.group(3)[8:10], m.group(3)[5:7])) if m else None
        cuanto = ('%d días sin batallas' % dias + (' y sin una fecha anunciada' if dias >= 21 else '')
                  if dias is not None else 'semanas sin batallas')
        return ('¿Terminó %s? Lleva %s. Si terminó, ¿quién la ganó? '
                'El campeón entra al Salón de campeones, con su insignia' % (m.group(2) if m else det, cuanto),
                ', '.join('%dº %s' % (i + 1, x) for i, x in enumerate(tops)) or '—',
                ['Terminó: la ganó %s' % x for x in tops] + [LIGA_NADIE, LIGA_SIGUE])
    if t == 'Reporte':
        # `detalle` es «<qué>: <texto> · #<id>» y `match`, quién lo mandó
        que = re.sub(r'\s*·\s*#\d+$', '', det)
        return ('Alguien avisó desde la página que algo de esta llave está mal: «%s»' % que,
                match or '—', ['Ya lo revisé', 'Dejar para después'])
    if t == 'Nombre desconocido':
        sug = _sugerencias(match)
        otras = [v for v in p.get('variantes', [det]) if v != det]
        tambien = (' (también escrito %s)' % ', '.join('«%s»' % v for v in otras)
                   if otras else '')
        # ⚠️ CORTA: «no está en la Lista… escribí su nombre como figura ahí»
        # se repetía en 44 filas, y ahora está una vez, arriba (ver `pintar()`)
        # 🔑 Y PRIMERO LA CUENTA DE DISCORD QUE YA ESTÁ EN LA LISTA con otro
        # nombre: es la respuesta más probable. Ver `_en_discord()`.
        dc = [x for x in _en_discord(det)[1] if norm(x) not in {norm(s) for s in sug}]
        # 🎙️ y quien estaba en la llamada con ese nombre, si está en la Lista
        ll = [x for x in _en_llamada(det, _num_evento(p))[1]
              if norm(x) not in {norm(s) for s in dc + sug}]
        # 🪪🎙️ y de quién era el micrófono abierto en su batalla (22/11/2026), si está en la Lista: va primero
        ll = [x for x in _en_mic(det, _num_evento(p))[1] if norm(x) not in {norm(s) for s in dc + sug + ll}] + ll
        # 🔎 y las cuentas que se buscaron para ese nombre (Dlx, 04/10/2026, «4. Ok»): elegir una lo carga con ella
        cuentas = [_op_cuenta(c) for c in _cuentas_posibles(det) if c.get('usuario')]
        # 🔑 R17 (13/10/2026): PRIMERO LA CUENTA QUE SE ANOTÓ ASÍ PARA ESE EVENTO. «TRRR» lo escribió la cuenta de BNA y
        # las opciones eran Hassan, nuevo o troll: la respuesta correcta no se podía elegir. Si la cuenta está en la
        # Lista, «Es <ella>»; si no, «Es la cuenta @usuario» (la carga con ella). Ver `_cuentas_insc()`
        p['_insc'] = _cuentas_insc(p)
        # ⚠️ la de alguien con rol en ese servidor va al final: el staff anota a otros (Player anotó a Steven en URBF)
        de_insc = [c['real'] for c in p['_insc'] if c.get('real') and not c.get('rol')]
        de_staff = [c['real'] for c in p['_insc'] if c.get('real') and c.get('rol')]
        cuentas = [_op_cuenta(c) for c in p['_insc'] if not c.get('real') and c.get('usuario')] + cuentas
        # 🔑 R16 (13/10/2026): Y NO SE OFRECE A QUIEN DLX DIJO QUE NO ES. «Force» ofrecía «Es ForceGP» después de que
        # Dlx dijo «el Force 🇲🇽 de FVS no es ForceGP» (`no_confundir` de AKAs)
        # 🎯 Y SI ESE «NO ES» ES DE OTRA BANDERA U OTRO SERVIDOR, LA OPCIÓN DICE QUE VALE SÓLO ACÁ (la auditoría, punto 27,
        # 19/11/2026): «Force 🇪🇸» del #619 (LKR) ofrecía «Es ForceGP» y `aplicar()` la frenaba. Ahora es «Es ForceGP (en
        # este evento)», y se aplica así (`alcance_alias()`). Los servidores, los mismos que mira `aplicar()`
        svs_q = _svs_pregunta(p)
        distinto = _son_distintos_de(det, svs_q if svs_q is not None else
                                     {((_DATOS.get('eventos') or {}).get(n) or ('', ''))[1] for n in _nums(p)})
        es = [x for x in dict.fromkeys(de_insc + dc + ll + sug + de_staff) if not distinto(x)]
        # ⚠️ sin el servidor de algún evento, `aplicar()` frena lo que AKAs separa en algún lado (revisión del punto 27,
        # 20/11/2026): ofrecerlo era ofrecer algo que después no se aplica
        if svs_q is None:
            try:
                import construir_akas as AK
                es = [x for x in es if not AK.son_distintos(det, x, _AKAS[0] if _AKAS else AK.cargar() or {})]
            except Exception:                            # noqa: BLE001
                pass
        return ('¿Quién es «%s»?%s' % (det, tambien),
                ', '.join(sug) if sug else '—',
                opciones_es(es, _alcance_de(det, svs_q) if svs_q is not None else (lambda y: ''),
                            max(1, len(_nums(p)))) + list(dict.fromkeys(cuentas)) + [NUEVO, TROLL])
    if t == 'alta':
        quien = _sin_decoracion(_reparar(det.split(' = ')[0].strip()))
        did = det.split(' = ')[-1].strip() if ' = ' in det else ''
        # ⚠️ «sv FFA» NO ES UNA SUGERENCIA: es dónde usó /card. Va dicho, y
        # la sugerencia pasa a ser lo que la palabra promete: nombres de la
        # Lista que se le parecen.
        sv = match[3:].split(' · ')[0].strip() if match.startswith('sv ') else ''
        sug = _parecidos_padron(quien)
        # 🔑 R3 (13/10/2026): A QUIEN LO BUSCÓ OTRA PERSONA NO SE LE DICE QUE «USÓ /card». Así apareció «ULAYA», que es
        # el bot: alguien le hizo /card. Ver `_por_otro()`
        dice = ('a «%s» lo buscó otra persona con /card%s (no lo usó él)' % (quien, ' en %s' % sv if sv and sv != '?' else '')
                if _por_otro(match) else '«%s» usó /card%s' % (quien, ' en %s' % sv if sv and sv != '?' else ''))
        return ('%s y no está en la Lista de Raperos. Si ya '
                'está con otro nombre, elígelo o escríbelo: le pongo su '
                'Discord.%s' % (dice[0].upper() + dice[1:],
                                '\nSu cuenta: https://discord.com/users/%s' % did
                                if did.isdigit() else ''),
                ', '.join(sug) if sug else '—',
                ['Es %s' % x for x in sug] + [NUEVO, 'Ya está resuelto'])
    if t == 'conflicto':
        # 🪪 QUIÉN ES QUIÉN, CON LAS DOS CUENTAS (12/11/2026). Decía «Revísalo en Discord» y sólo dejaba «Ya lo revisé»:
        # no decía de quién era la fila ni dejaba decir qué pasó
        quien, nuevo = [x.strip() for x in det.split(' = ', 1)] if ' = ' in det else (det.strip(), '')
        mv = re.search(r'(\d{6,})', match or '')
        viejo = mv.group(1) if mv else ''
        fila = _lista_por_id().get(viejo, '') if viejo else ''
        otra = _lista_por_id().get(nuevo, '') if nuevo.isdigit() else ''
        if fila and otra and otra != fila:
            return ('«%s» usó /card desde una cuenta que en la Lista es «%s», y «%s» tiene otra: ¿es la misma persona '
                    'con dos filas, u otra con el mismo nombre?' % (quien, otra, fila),
                    '—', [JUNTAR_FILAS, OTRA_CUENTA, 'Dejar para después'])
        return ('«%s» usó /card desde una cuenta que no es la de la Lista (ahí %s tiene otra): ¿es la misma persona, '
                'que cambió de cuenta, u otra con el mismo nombre?' % (quien, ('«%s»' % fila) if fila else 'esa fila'),
                '—',
                ([CAMBIO_CUENTA] if fila and nuevo.isdigit() else []) + [OTRA_CUENTA, 'Dejar para después'])
    if t in ('conflicto', 'ambiguo'):
        quien = det.split(' = ')[0].strip()
        return ('«%s» usó /card y su nombre choca con la lista (%s). '
                'Revísalo en Discord.' % (quien, match or t),
                match or '—', ['Ya lo revisé', 'Dejar para después'])
    if t == 'Alias posible':
        # ⚠️ LA PREGUNTA ES «¿ES LA MISMA PERSONA?» Y LAS OPCIONES ERAN «YA LO
        # REVISÉ»: contestar no decía qué se había decidido. Las dos cierran
        # igual —no hay nada que mover: la Lista se queda con la cuenta que
        # tiene—, pero queda escrito cuál fue.
        # 🪪 la de `se_anota_como_otra()` dice qué hace el «sí»: juntar las dos filas (`JUNTAR_FILAS`, como el conflicto
        # de /card con dos filas)
        # 🪞 la de alguien contra sí mismo (`ligas_contra_si()`): lo arregla Dlx en AKAs, y esto sólo la cierra
        if _CONTRA_SI_RE.match(det):
            return (_conflicto_en_palabras(det), match or '—', ['Ya lo revisé', 'Dejar para después'])
        juntar = bool(_SE_ANOTA_RE.search(det) and _DOS_C_RE.match(det))
        try:
            cq = cuenta_que_queda(det) if juntar else None
        except Exception:                                # noqa: BLE001
            cq = None
        # 🪪 y si la cuenta que tiene que quedar es la del alias, esa opción va primero (`cuenta_que_queda()`)
        return (_conflicto_en_palabras(det), match or '—',
                ([JUNTAR_CON % cq[0]] if cq else []) + [JUNTAR_FILAS if juntar else MISMA, OTRA, 'Dejar para después'])
    if t == 'Batalla sin ganador':
        x = partes_batalla(det)
        lados = x[4] if x else [det]
        dos = len(lados) == 2
        return ('¿Quién %s en %s?\n%s' % ('ganó' if dos else 'pasó',
                                          (x[3] if x else '') or 'esta batalla',
                                          SEP_LADOS.join(lados)),
                match or '—',
                ['%s %s' % ('Ganó' if dos else 'Pasó', l) for l in lados]
                + [NADIE_SIGUIO, NO_SE_JUGO, 'Dejar para después'])
    if t == 'Evento duplicado' and _DUP_RE.match(det):
        dup, nd, sv, fe, orig, no, com, tot = _DUP_RE.match(det).groups()
        return ('El #%s «%s» (%s · %s) tiene las mismas batallas que el #%s «%s»: %s de %s. Los dos suman puntos y '
                'duelos. ¿Es el mismo evento contado dos veces?' % (dup, nd, sv, fe, orig, no, com, tot),
                '—', [SACAR_DUP + dup, NO_DUP, 'Dejar para después'])
    if t == 'Vidas cargado':
        ev = det.split(' · ')[0].strip()
        return ('«%s» es un 5 vidas que el ciclo cargó solo desde #veredictos: '
                'los puntos ya están en el ranking. ¿Está bien?' % ev,
                '—', ['Está bien así', 'No cuenta'])
    if t == 'Bracket incompleto':
        # 🏆 Dlx, 13/10/2026: *«¿cómo digo quién ganó ahí si no me deja seleccionar al ganador?»*. «Ganó X» por cada
        # lado de la ÚLTIMA ronda que trae la llave; lo aplica `llaves_a_entrada.con_campeon()`
        ult, _b = ultima_ronda(match)
        # ⚠️ «Ganó SEMI 1» no es una respuesta: saldría campeón un lugar vacío (WOF #819, 29/12/2026)
        if os.path.join(BASE, 'bot') not in sys.path:
            sys.path.append(os.path.join(BASE, 'bot'))
        import nombres as _NB
        gan = [x for x in _candidatos_campeon(match) if not _NB.es_casillero(x)]
        if not gan:
            return ('Esta llave no dice quién ganó y lleva más de 12 h sin '
                    'cambios, así que no sumó nada. ¿Cuenta?',
                    '—', ['No cuenta', 'La completo en Discord'])
        return ('Esta llave no dice quién ganó y lleva más de 12 h sin cambios, así que no sumó nada. Si sabes quién '
                'salió campeón, elígelo: %s. Si no, ¿cuenta?%s' % (
                    como_cobra(ult), ' A los %d días sin campeón, el ciclo la carga solo: los dos finalistas cobran el '
                    'promedio de 1.º y 2.º.' % SIN_CAMPEON_DIAS if ult == 'final' else ' A los %d días sin final, el ciclo '
                    'la carga sola: los de las semis cobran la semifinal.' % SIN_CAMPEON_DIAS if ult == 'semifinal' else ''),
                '—', ['Ganó %s' % x for x in gan] + ([SIN_CAMPEON] if ult == 'final' else [SIN_FINAL] if ult == 'semifinal'
                                                     else []) + ['No cuenta', 'La completo en Discord'])
    if t == 'Dos llaves':
        # ⚖️ la del organizador y la de #veredictos no coinciden (`llaves_a_entrada.llave_de_veredictos_para()`)
        mot = re.sub(r'\.?\s*(?:NO se sumó nada|Queda como está hasta que elijas)\.?\s*$', '', match or '').strip()
        # ⚠️ lo que la comparación de las dos no distingue (20/11/2026): quien no se presentó a un 1 contra 1 de la
        # primera ronda y una batalla que #veredictos anota en otra ronda (un 3.er puesto). Se dice, para que lo mire
        ojo = (' Ojo: si en la primera ronda alguien no se presentó, las dos lo pueden contar distinto, y una batalla '
               'que #veredictos anota en otra ronda (un 3.er puesto) cuenta como distinta.')
        # 🔒 la que YA ESTÁ CARGADA con la de #veredictos (`llaves_a_entrada.traba_de_veredictos()`, #556 y #564):
        # no se sumó nada nuevo, y lo cargado sigue como está
        if 'ya cargado' in str(p.get('origen') or '').lower():
            return ('Este evento ya está cargado con la llave de #veredictos (la que escriben los jueces mientras se '
                    'juega), y la del organizador dice otra cosa%s. Sigue cargado como está hasta que elijas cuál vale. '
                    '¿Cuál vale?%s' % (': %s' % (mot[0].lower() + mot[1:]) if mot else '', ojo),
                    '—', [LLAVE_ORG, LLAVE_VER, 'No cuenta', 'Dejar para después'])
        return ('Este evento tiene dos llaves que no coinciden, la del organizador y la de #veredictos (la que '
                'escriben los jueces mientras se juega)%s. No sumó nada hasta que elijas cuál vale. ¿Cuál vale?%s'
                % (': %s' % (mot[0].lower() + mot[1:]) if mot else '', ojo),
                '—', [LLAVE_ORG, LLAVE_VER, 'No cuenta', 'Dejar para después'])
    if t == 'Evento dudoso' and 'llaves' in p['origen'].lower():
        mot = re.sub(r'\.?\s*NO se sumó nada\.?\s*$', '', match).strip()
        return ('No sumó nada porque %s' % mot[0].lower() + mot[1:] if mot
                else 'No sumó nada. ¿Cuenta?', '—', ['No cuenta', 'Sí cuenta'])
    # ⏸️ la que espera a Dlx (`llaves_a_entrada.ORIGEN_ESPERA`, 02/12/2026): la pregunta vive en «Posible match» y la
    # suelta «Sí cuenta». Caía en «Algo raro al puntuar» con el nombre del evento y sin ese botón, así que no se podía
    # contestar desde ✅ Decidir
    if t == 'Evento dudoso' and str(p.get('origen') or '').strip().lower() == 'lector: espera a dlx':
        # ⚠️ «No cuenta» sólo si la pregunta es de sacarlo (#831, la plantilla vacía): en las demás borraría el evento entero
        return ((match or det).strip(), '—',
                # …y el «no» (29/12/2026): sin él, a la que no había que corregir sólo se le podía decir «después»
                ['No cuenta' if '«No cuenta» =' in match else 'Sí cuenta', 'Está bien así', 'Dejar para después'])
    if t == 'Evento dudoso':
        return ('Algo raro al puntuar: %s' % det, '—',
                ['Está bien así', 'Hay que revisarlo'])
    if t == 'Tabla de liga':
        m = TABLA_LIGA_RE.match(det)
        return ('Leí la tabla que publicó %s y no estoy seguro. Mira la imagen: ¿está bien?' % (m.group(2) if m else 'la liga'),
                match.strip() or '—', list(_oficial().RESPUESTAS))
    if t == 'Segunda lectura':
        import pendientes as PE
        return (match.strip(), '—', list(PE._segunda().RESPUESTAS))
    if t == 'Llave sin resolver':
        return ('No pude leer estas batallas: %s' % (match or det), '—',
                ['La corrijo en Discord', 'Déjala así'])
    return ('%s: %s' % (t, det), match or '—', ['Hecho', 'Dejar para después'])


# ── las respuestas ──────────────────────────────────────────────────────

#: lo que cierra la pregunta tal cual, sin hacer nada más
MISMA, OTRA = 'Es la misma persona', 'Es otra persona'
#: 🪪 el conflicto de /card (12/11/2026, Dlx: «sure lets go», a que la pregunta diga quién es quién y qué pasó): la cuenta
#: nueva es de la misma persona —la fila pasa a ella, `lista_raperos.cuenta_nueva()`— o de otra con el mismo nombre
CAMBIO_CUENTA = 'Es la misma persona: cambió de cuenta'
OTRA_CUENTA = 'Es otra persona con el mismo nombre'
#: ⚠️ y si la cuenta nueva YA TIENE SU FILA (₁₉: su cuenta nueva era «19 FLEIVA WACK»), pasarle la fila no se puede —una
#: cuenta es de una sola fila—: «es la misma» junta las dos, como «dos cuentas, una persona» (`que == 'dos_cuentas'`)
JUNTAR_FILAS = 'Es la misma persona: juntar las dos filas'
#: 🪪 …y cuando la cuenta que tiene que quedar es la de la fila que se va (`cuenta_que_queda()`, revisión del punto 17,
#: 20/11/2026): las dos filas se juntan y la del real pasa a la cuenta del alias, como «--cuenta-nueva» con Deko (6.29)
JUNTAR_CON = 'Es la misma persona: juntar, y que quede la cuenta de «%s»'
_JUNTAR_CON_RE = re.compile(r'^Es la misma persona: juntar, y que quede la cuenta de «(.+)»$')
CIERRAN = {'Ya lo revisé', 'Ya está resuelto', 'La completo en Discord',
           'Está bien así', 'La corrijo en Discord', 'Déjala así', 'Hecho',
           MISMA, OTRA}
#: lo que la deja abierta, con la respuesta anotada
ESPERAN = {'Dejar para después', 'Hay que revisarlo'}


def interpretar(p, respuesta):
    """Qué hacer con una respuesta: `(accion, dato)`.

        ('cerrar', resolución)   se cierra con ese texto
        ('alias', nombre)        es otra persona de la lista
        ('quien', nombre)        lo es sólo en los eventos de la pregunta («Es X (en este evento)»)
        ('evento', decisión)     'cuenta' / 'no cuenta'
        ('esperar', nota)        queda abierta
        ('error', motivo)        no se entiende; queda abierta y se dice
    """
    r = re.sub(r'\s+', ' ', str(respuesta or '')).strip()
    if not r:
        return None
    if r in ESPERAN:
        return ('esperar', r)
    # 🔬 LA PRUEBA DE LA IA NUNCA HACE NADA MÁS QUE CONTAR (22/12/2026): antes que todo lo demás, para que ninguna respuesta
    # llegue a un evento, una batalla o un nombre. Ver `bot/segunda_lectura.py`
    if p['tipo'] == 'Segunda lectura':
        import pendientes as PE
        return ('segunda', r) if r in PE._segunda().RESPUESTAS else ('error', 'elige una de las tres respuestas')
    # 📋 la tabla de una liga: tampoco llega a un evento ni a un nombre
    if p['tipo'] == 'Tabla de liga':
        m = TABLA_LIGA_RE.match(p['detalle'])
        return ('tabla_liga', (m.group(3), r)) if m and r in _oficial().RESPUESTAS else ('error', 'elige una de las tres respuestas')
    # ⚠️ ANTES QUE `CIERRAN`: en un 5 vidas cargado, «Está bien así» no sólo
    # cierra —queda como decisión del evento, y la pregunta no vuelve—
    if p['tipo'] == 'Vidas cargado' and r in ('Está bien así', 'Sí cuenta'):
        return ('evento', 'cuenta')
    # 👥 UNA CUENTA, DOS NOMBRES (`una_cuenta_dos_nombres()`): «es la misma» los une, y «otra» los marca distintos
    # para que no se vuelva a preguntar
    if p['tipo'] == 'Alias posible' and r in (MISMA, OTRA) and _DOS_RE.match(p['detalle']):
        a, b, _did = _DOS_RE.match(p['detalle']).groups()
        return ('unir' if r == MISMA else 'distintos', (a, b))
    # 👥 DOS CUENTAS, UNA PERSONA (`dos_cuentas()`): «es la misma» une los nombres y la cuenta del alias pasa a ser la
    # otra cuenta del real; «otra» los marca distintos. 🪪 «Juntar las dos filas» (`se_anota_como_otra()`) es lo mismo
    if p['tipo'] == 'Alias posible' and r in (MISMA, OTRA, JUNTAR_FILAS) and _DOS_C_RE.match(p['detalle']):
        a, b, da, _db = _DOS_C_RE.match(p['detalle']).groups()
        return ('distintos', (a, b)) if r == OTRA else ('dos_cuentas', (a, b, da))
    # 🪪 juntar las dos filas y que quede la cuenta del alias (`JUNTAR_CON`): el nombre pasa a alias, la fila del alias se
    # queda sin ID y la del real pasa a esa cuenta (`lista_raperos.cuenta_nueva()`, la vieja queda en sus notas)
    if p['tipo'] == 'Alias posible' and _JUNTAR_CON_RE.match(r) and _DOS_C_RE.match(p['detalle']):
        a, b, da, db = _DOS_C_RE.match(p['detalle']).groups()
        if _JUNTAR_CON_RE.match(r).group(1) != a:
            return ('error', 'esa cuenta no es la de «%s»: elige de la lista' % a)
        return ('dos_cuentas_cambio', (a, b, da, db))
    # 👯 EL MISMO EVENTO DOS VECES (`duplicados_corrida()`): «sí» saca el de número más alto —por número, no por
    # nombre: el #421 se llamaba casi igual que el #419—; «no» los marca distintos y no se vuelve a preguntar
    if p['tipo'] == 'Evento duplicado' and _DUP_RE.match(p['detalle']):
        dup, nd, sv, fe, orig = _DUP_RE.match(p['detalle']).groups()[:5]
        # 🔴 y si el otro ya salió, éste es el que queda: sacarlo dejaría el evento sin ninguno (#836 y #837, 26/12/2026)
        if int(orig) in numeros_a_sacar():
            return ('cerrar', 'el #%s ya salió del ranking: queda el #%s' % (orig, dup))
        if r.startswith(SACAR_DUP):
            return ('sacar_num', (int(dup), int(orig), nd, sv, fe))
        if r == NO_DUP:
            return ('no_duplicado', (int(dup), int(orig)))
    # ⚖️ DOS LLAVES QUE NO COINCIDEN: la que eligió Dlx se carga en la corrida siguiente (`llave_elegida()`)
    if p['tipo'] == 'Dos llaves' and r in (LLAVE_ORG, LLAVE_VER):
        return ('llave', 'organizador' if r == LLAVE_ORG else 'veredictos')
    # 🏆 una liga que paró: «Terminó: la ganó X» la manda al Salón; «Todavía no terminó», que espere a parar otra vez
    if p['tipo'] == 'Liga terminada':
        m = LIGA_FIN_RE.match(p['detalle'])
        if not m:
            return ('error', 'no entiendo esta pregunta de liga')
        if r == LIGA_SIGUE:
            return ('liga_sigue', (m.group(1), m.group(3)))
        if r == LIGA_NADIE:
            return ('liga_fin', (m.group(1), m.group(2), m.group(3), ''))
        g = re.match(r'termin[oó]\s*:?\s*(?:la\s+)?gan[oó]\s+(.+)$', r, re.I)
        if g:
            return ('liga_fin', (m.group(1), m.group(2), m.group(3), g.group(1).strip()))
    # 🪪 el conflicto de /card: la fila pasa a la cuenta nueva, o queda como está
    if p['tipo'] == 'conflicto' and r == CAMBIO_CUENTA:
        nuevo = p['detalle'].split(' = ', 1)[1].strip() if ' = ' in p['detalle'] else ''
        mv = re.search(r'(\d{6,})', p.get('match') or '')
        fila = _lista_por_id().get(mv.group(1), '') if mv else ''
        if not (fila and nuevo.isdigit()):
            return ('error', 'no encuentro la fila de la Lista de esa cuenta')
        return ('cuenta_nueva', (fila, nuevo))
    if p['tipo'] == 'conflicto' and r == JUNTAR_FILAS:
        nuevo = p['detalle'].split(' = ', 1)[1].strip() if ' = ' in p['detalle'] else ''
        mv = re.search(r'(\d{6,})', p.get('match') or '')
        fila = _lista_por_id().get(mv.group(1), '') if mv else ''
        otra = _lista_por_id().get(nuevo, '') if nuevo.isdigit() else ''
        if not (fila and otra and otra != fila):
            return ('error', 'no encuentro las dos filas de la Lista')
        # la de la cuenta nueva pasa a ser alias de la que ya estaba, y su cuenta, la otra cuenta de esa
        return ('dos_cuentas', (otra, fila, nuevo))
    if p['tipo'] == 'conflicto' and r == OTRA_CUENTA:
        # 👯 (27/12/2026) decir «es otra persona» la dejaba afuera de la Lista para siempre: ahora entra con su propia fila
        nuevo = p['detalle'].rsplit(' = ', 1)[1].strip() if ' = ' in p['detalle'] else ''
        if nuevo.isdigit() and nuevo not in _lista_por_id():
            return ('otra_persona', nuevo)
        return ('cerrar', 'es otra persona con el mismo nombre: la Lista queda como está')
    if r in CIERRAN:
        return ('cerrar', r)
    # ⚠️ ANTES QUE EL ALIAS: «Es un troll» empieza con «es », y la rama de
    # abajo lo leería como «alias de "un troll"».
    if r == TROLL:
        if p['tipo'] == 'Nombre desconocido':
            return ('troll', _sin_bandera(p['detalle']))
        return ('error', '«%s» no aplica a esta pregunta' % r)
    if r == NUEVO:
        return ('cerrar', 'nuevo: queda con este nombre')
    # 🔎 «Es la cuenta @usuario»: una de las cuentas buscadas para ese nombre. ⚠️ ANTES que el alias: «Es la cuenta…»
    # empieza con «Es »
    m = CUENTA_RE.match(r)
    if m:
        if p['tipo'] != 'Nombre desconocido':
            return ('error', '«%s» no aplica a esta pregunta' % r)
        # 🔑 R17: también la cuenta que se anotó así para ese evento (`_cuentas_insc()`)
        c = next((c for c in _cuentas_posibles(p['detalle']) + (p.get('_insc') or _cuentas_insc(p))
                  if c.get('usuario') == m.group(1)), None)
        return ('cuenta', c) if c else ('error', '@%s no es una de las cuentas de «%s»' % (m.group(1), p['detalle']))
    # 🏆 «Ganó X» en un «Bracket incompleto» (Dlx, 13/10/2026): X campeón. Ver `llaves_a_entrada.con_campeon()`
    if p['tipo'] == 'Bracket incompleto':
        # 🏆 R24: la final sin campeón, cada finalista con el promedio de 1.º y 2.º
        # 🥈 R26: sin final, los de las semis cobran la semifinal
        if r == SIN_FINAL:
            ult, bats = ultima_ronda(p.get('match'))
            sin = [lados for _r, lados, paso in bats if not paso]
            if ult != 'semifinal' or not sin:
                return ('error', 'sólo vale cuando la última ronda de la llave es la semifinal')
            return ('campeon', {'ganador': CAMPEON_PROMEDIO, 'sin_final': True, 'ronda': 'semifinal', 'batallas': sin,
                                'pasaron': [paso for _r, _l, paso in bats if paso]})
        if r == SIN_CAMPEON:
            ult, bats = ultima_ronda(p.get('match'))
            sin = [lados for _r, lados, paso in bats if not paso]
            if ult != 'final' or len(sin) != 1 or len(sin[0]) != 2:
                return ('error', 'sólo vale cuando la última ronda de la llave es la final, sin ganador')
            return ('campeon', {'ganador': CAMPEON_PROMEDIO, 'promedio': True, 'ronda': 'final', 'batallas': sin,
                                'pasaron': []})
        m = re.match(r'gan[oó]\s+(.+)$', r, re.I)
        if m:
            ult, bats = ultima_ronda(p.get('match'))
            # ⚠️ con bandera si la hay: «Ganó volk 🇨🇴» no es «Volk 🇲🇽». Y si sin bandera son dos, no se adivina
            hit = [x for x in _candidatos_campeon(p.get('match')) if mismo_lado(x, m.group(1))]
            if len(hit) > 1:
                hit = [x for x in hit if banderas_de(x) == banderas_de(m.group(1))]
            if len(hit) != 1:
                return ('error', '«%s» no está en la última ronda de la llave: elige de la lista' % m.group(1))
            return ('campeon', {'ganador': hit[0], 'ronda': ult,
                                'batallas': [lados for _r, lados, paso in bats if not paso],
                                'pasaron': [paso for _r, _l, paso in bats if paso]})
    # ⚠️ ANTES QUE EL ALIAS: «Ganó X» no es «es X»
    if p['tipo'] == 'Batalla sin ganador':
        if r == NO_SE_JUGO:
            return ('batalla', '')
        if r == NADIE_SIGUIO or norm(r) in (norm('nadie siguió'), norm('nadie pasó')):
            return ('batalla', NADIE)
        m = re.match(r'(?:gan[oó]|pas[oó])\s+(.+)$', r, re.I)
        quien = norm(_sin_bandera(m.group(1) if m else r))
        x = partes_batalla(p['detalle'])
        hit = [l for l in (x[4] if x else []) if norm(_sin_bandera(l)) == quien]
        if len(hit) == 1:
            return ('batalla', hit[0])
        return ('error', '«%s» no es uno de los que pelearon: elige de la lista' % r)
    if r in ('No cuenta', 'Sí cuenta'):
        if p['tipo'] in ('Bracket incompleto', 'Evento dudoso', 'Vidas cargado') or (
                p['tipo'] == 'Dos llaves' and r == 'No cuenta'):
            return ('evento', 'cuenta' if r == 'Sí cuenta' else 'no cuenta')
        return ('error', '«%s» no aplica a esta pregunta' % r)
    if p['tipo'] in ('Nombre desconocido', 'alta'):
        # 🎯 «Es X (en este evento)»: X sólo en los eventos de esta pregunta (`alcance_alias()`). ⚠️ ANTES QUE EL ALIAS:
        # leído como alias buscaría en la Lista a «ForceGP (en este evento)»
        m = _EN_EVENTO_RE.match(r) if p['tipo'] == 'Nombre desconocido' else None
        if m and m.group(1).strip():
            return ('quien', m.group(1).strip())
        nombre = r[3:].strip() if r.lower().startswith('es ') else r
        if nombre:
            return ('alias', nombre)
    return ('error', 'no entiendo «%s»: elige una opción de la lista' % r)


def _decisiones():
    try:
        with io.open(DECISIONES, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def anotar_sacados(quien):
    """🚫 `{nombre: número del evento}` de la gente de un evento que se sacó, en `sacados_quien` de `decisiones.json`: quien
    jugó sólo ahí se va de la vitrina, y `rankings.salen_por_no_cuenta()` lo pregunta acá."""
    if not quien:
        return
    from comun.claves import clave
    d = _decisiones()
    d.setdefault('sacados_quien', {}).update({clave(k): v for k, v in quien.items() if clave(k)})
    with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')


def no_rankear():
    """Los nombres que no entran a NINGÚN ranking, normalizados.

    🔴 LA REGLA EXISTÍA Y NO LA APLICABA NADIE. `datos/identidades.json`
    tiene a Farmeador y Manito como *«joke/placeholder, se filtra del
    ranking (§6)»*, pero sólo la leían las herramientas de IDs y roles:
    las vitrinas de la T1 no. Dlx, 24/09/2026, mirando el hub: *«why the
    ultra man is still on the list? If it is a troll name right?»* —
    «El ultra knowledge instintivo», puesto 45.

    Son dos fuentes y se suman: lo que Dlx marca en ✅ Decidir como
    «Es un troll» (`datos/decisiones.json`, `no_rankear`) y los joke de
    las reglas de identidad.

    ⚠️ SALE DEL RANKING, NO DE LA LLAVE: quien le ganó al troll conserva
    su duelo ganado. Ver `rankings.agregar()`.
    """
    out = {norm(k) for k in (_decisiones().get('no_rankear') or {})}
    try:
        with io.open(os.path.join(BASE, 'datos', 'identidades.json'),
                     encoding='utf-8') as f:
            ident = json.load(f)
        out |= {norm(k) for k, v in (ident.get('no_verificar') or {}).items()
                if 'joke' in str(v).lower()}
    except (OSError, ValueError):
        pass
    return {x for x in out if x}


def decision_evento(ev, sv, fecha):
    """'cuenta' / 'no cuenta' / None para `ev · sv · fecha`. Lo lee el lector.

    ⚠️ TAMBIÉN POR NOMBRE, Y CON `*` COMO FECHA, para lo que se decide ANTES
    de que exista la llave. Dlx, 24/09/2026, sobre «RAP EXHIBITION 1/8» de
    Snake Rap —jugado el 22/09 y sin llave en ningún canal—: *«no debería
    contar»*. El título y la fecha exactos que va a tener si alguien la
    publica tarde no se conocen: el nombre se compara sin adornos y `*`
    vale cualquier día.
    """
    return (_decision_de_evento(ev, sv, fecha) or {}).get('decision')


def llave_elegida(ev, sv, fecha, eventos=None):
    """⚖️ 'organizador' / 'veredictos' / None: cuál de las dos llaves de `ev · sv · fecha` eligió Dlx en «Dos llaves».
    Lo lee el lector (`llaves_a_entrada.llave_de_veredictos_para()`), con la misma búsqueda que `decision_evento()`.
    `eventos`: `llaves_elegidas` de `decisiones.json`, si ya se tiene (para probarla)."""
    el = eventos if eventos is not None else (_decisiones().get('llaves_elegidas') or {})
    v = entrada_evento(el, '%s · %s · %s' % (ev, sv, fecha), (ev, sv, fecha))[1]
    return (v or {}).get('llave') if (v or {}).get('llave') in ('organizador', 'veredictos') else None


def _decision_de_evento(ev, sv, fecha):
    """La decisión entera de `ev · sv · fecha` (ver `decision_evento()`), o `None`."""
    return entrada_evento(_decisiones().get('eventos') or {}, '%s · %s · %s' % (ev, sv, fecha), (ev, sv, fecha))[1]


def entrada_evento(eventos, det, partes=None):
    """`(clave, decisión)` de un evento en `decisiones.json` (`eventos`), o `(None, None)`. Pura: la clave exacta y, si
    no, el mismo nombre normalizado y servidor con esa fecha —primero— o con `*`. Es la búsqueda del lector
    (`_decision_de_evento()`) y la de `poner_campeon()`: tienen que ser la misma. `partes`: `(evento, sv, fecha)`, si
    ya se saben (un nombre con « · » adentro no se parte bien)."""
    if det in eventos:
        return det, eventos[det]
    partes = [str(x).strip() for x in partes] if partes else [x.strip() for x in str(det or '').split(' · ')]
    if len(partes) != 3 or not norm(partes[0]):
        return None, None
    mismo = estrella = None
    for clave, v in eventos.items():
        ps = [x.strip() for x in clave.split(' · ')]
        if len(ps) == 3 and norm(ps[0]) == norm(partes[0]) and ps[1] == partes[1]:
            if ps[2] == partes[2] and mismo is None:
                mismo = (clave, v)
            elif ps[2] == '*' and estrella is None:
                estrella = (clave, v)
    return mismo or estrella or (None, None)


#: cómo empieza la nota del campeón elegido en un «Bracket incompleto» (`poner_campeon()`)
_NOTA_CAMPEON = 'Dlx en ✅ Decidir, a «Bracket incompleto»'


def _sin_nota_campeon(nota):
    """La nota de un evento sin el tramo del campeón (se reescribe entero cada vez que Dlx elige otro)."""
    return ' · '.join(x for x in str(nota or '').split(' · ') if x.strip() and not x.startswith(_NOTA_CAMPEON))


def poner_campeon(eventos, det, c, cuando, por):
    """🏆 Suma el campeón que Dlx eligió a la decisión del evento. Pura sobre `eventos` (la sección de `decisiones.json`).

    ⚠️ SE SUMA, NO PISA (la tercera revisión, 14/10/2026): la entrada se busca como la busca el lector
    (`entrada_evento()`) —otra grafía del nombre no perdía `paga` ni `final`— y la nota que tenía se conserva. Una entrada
    con `*` vale para cualquier día, así que el campeón va en la clave de ESTE evento, con lo de la `*`. Y SIN
    `decision: cuenta`: ésa va por nombre y destrabaría la retención de broma de OTRA llave «(sin titulo)» de ese
    servidor y ese día."""
    clave, v0 = entrada_evento(eventos, det)
    destino = clave if clave and clave.split(' · ')[-1].strip() != '*' else det
    v = dict(v0 or {})
    nueva = ('%s: sin final. La llave llegaba sólo a las semis: los de las semis cobran la semifinal '
             '(`llaves_a_entrada.con_campeon()`)' % _NOTA_CAMPEON if c.get('sin_final') else
             '%s: sin campeón. La llave no lo decía: los dos finalistas cobran el promedio de 1.º y 2.º '
             '(`llaves_a_entrada.con_campeon()`)' % _NOTA_CAMPEON if c.get('promedio') else
             '%s: ganó %s. La llave no decía el campeón: %s %s (`llaves_a_entrada.con_campeon()`)'
             % (_NOTA_CAMPEON, c['ganador'], c['ganador'], como_cobra(c['ronda'])))
    vieja = _sin_nota_campeon(v.get('nota'))
    v.update({'campeon': c, 'cuando': cuando, 'por': por, 'nota': (vieja + ' · ' if vieja else '') + nueva})
    eventos[destino] = v
    return destino


def sacar_campeon(eventos, det, cuando, por):
    """Le saca a la decisión del evento el campeón elegido (Dlx contestó otra cosa a la pregunta que volvió). Pura."""
    clave, v = entrada_evento(eventos, det)
    if not isinstance(v, dict) or v.pop('campeon', None) is None:
        return
    nota = _sin_nota_campeon(v.get('nota'))
    if nota:
        v['nota'] = nota
    else:
        v.pop('nota', None)
    v.update({'cuando': cuando, 'por': por})
    if not any(k for k in v if k not in ('cuando', 'por')):
        eventos.pop(clave, None)


def final_decidida(ev, sv, fecha):
    """`{'lados': [a, b], 'ganador': a}` si Dlx dijo cuál fue la final que la llave no escribió, o `None`.

    🔑 COMPE DE UDDI (la ACADEMIA, 22/09/2026) puso en la final sólo «ERIAN» y nunca la batalla; quién llegó del otro
    lado lo dicen sus votaciones (COLESITO, 2 a 1 en la segunda réplica) y quién ganó, Dlx (*«3. Sí»*). Lo lee
    `llaves_a_entrada` cuando la llave no tiene campeón."""
    f = (_decision_de_evento(ev, sv, fecha) or {}).get('final') or {}
    lados = [str(x).strip() for x in (f.get('lados') or []) if str(x).strip()]
    gana = str(f.get('ganador') or '').strip()
    return {'lados': lados, 'ganador': gana} if len(lados) == 2 and gana in lados else None


def campeon_decidido(ev, sv, fecha):
    """🏆 `{ganador, ronda, batallas, pasaron}` si Dlx eligió el campeón de un «Bracket incompleto» (`campeon` en la
    decisión del evento), o `None`. Lo lee `llaves_a_entrada.con_campeon()`."""
    _dec = _decision_de_evento(ev, sv, fecha) or {}
    c = _dec.get('campeon')
    if not isinstance(c, dict) or not str(c.get('ganador') or '').strip():
        return None
    return {'ganador': str(c['ganador']).strip(), 'ronda': ronda_canon(c.get('ronda')),
            'batallas': [[str(x) for x in b] for b in c.get('batallas') or [] if isinstance(b, list)],
            'pasaron': [str(x) for x in c.get('pasaron') or []], 'promedio': bool(c.get('promedio')),
            'sin_final': bool(c.get('sin_final')),
            # 🤖 lo contestó el ciclo solo (R24, R26) y no una persona: si la llave hoy dice el campeón, manda la llave
            **({'solo': True} if str(_dec.get('por') or '').startswith('el ciclo') else {})}


def integrantes_equipo(ev, sv, fecha, equipo):
    """Quiénes eran un equipo que la llave nombra con UN nombre, si Dlx lo dijo.

    `datos/decisiones.json`, `equipos`: «evento · sv · fecha · equipo» ->
    `[nombres]`, y `[]` es «nadie: no se sabe». `None` si no hay decisión:
    entonces manda la inscripción (`llaves_a_entrada.marcar_equipos()`).

    🔑 Dlx, 29/09/2026, sobre TEAM VENECIA: *«debería reconocer los
    integrantes del equipo; si no se puede, ya fue»*. Lo que el lector no
    puede saber —ME TIENE SIN CUIDADO se anotó como PARIA + KRAVITZ y la
    llave los pone además como pareja aparte— lo dice él, acá.
    """
    eq = _decisiones().get('equipos') or {}
    ke = norm(_sin_bandera(equipo))
    for clave, v in eq.items():
        if clave.startswith('_'):
            continue
        p = [x.strip() for x in clave.split(' · ')]
        if (len(p) == 4 and norm(p[0]) == norm(ev) and p[1] == sv
                and p[2] in (fecha, '*') and norm(_sin_bandera(p[3])) == ke):
            if isinstance(v, dict):                  # con quién y cuándo
                v = v.get('integrantes')
            return [str(x).strip() for x in (v or []) if str(x).strip()]
    return None


def paga_ronda(ev, sv, fecha):
    """`{ronda: puntos}` que Dlx dijo para las rondas que la escala de ese evento no paga (`paga` en la decisión del
    evento), o `{}`. Ver `motor._paga()`: FVS UNDER, «octavos» a 625 (12/10/2026)."""
    d = (_decision_de_evento(ev, sv, fecha) or {}).get('paga') or {}
    return {norm(r): int(v) for r, v in d.items() if str(v).isdigit()}


def cobra_ronda(ev, sv, fecha):
    """Quiénes cobran una ronda que GANARON y después no siguieron, si Dlx lo dijo: `{nombre: ronda}`.

    `datos/decisiones.json`, `cobra`: «evento · sv · fecha · nombre» -> `{"ronda": "octavos", ...}`. Lo lee
    `llaves_a_entrada.marcar_cobra()`, que deja la nota `cobra: <nombre>` en esa batalla, y `sheet/motor.py` le paga
    la ronda como a quien la perdió.

    🔑 Dlx, 02/10/2026, sobre Geoka en la DOS GENERACIONES VOL 2 (FFA, 01/10): ganó su octavo y en cuartos peleó
    Zignos en su lugar. El motor paga al que PIERDE cada ronda, así que quien gana y no sigue se queda en 0. *«3. B»*:
    cobra lo que jugó, el octavo.

    ⚠️ NO ES UNA REGLA GENERAL, A PROPÓSITO. Quien gana y no vuelve a aparecer también puede ser un nombre troll que
    el lector no unió con su dueño —Oasis jugó octavos como «Park-Ji Sung»—, y pagarle crearía puntos para alguien
    que no existe. Por eso se decide por persona.

    🎟️ DESDE EL 26/12/2026 ESTO ES PARA LO QUE NO SE SABE. Si los que entraron en la ronda siguiente están en la Lista y ninguno se
    llama parecido, no es él con apodo y cobra solo: `sheet/motor.py`, `gano_y_no_siguio()`.
    """
    out = {}
    for clave, v in (_decisiones().get('cobra') or {}).items():
        if clave.startswith('_'):
            continue
        p = [x.strip() for x in clave.split(' · ')]
        if (len(p) == 4 and norm(p[0]) == norm(ev) and p[1] == sv
                and p[2] in (fecha, '*') and p[3]):
            r = v.get('ronda') if isinstance(v, dict) else v
            if r:
                out[p[3]] = str(r).strip().lower()
    return out


def _del_evento(seccion, ev, sv, fecha):
    """`[(nombre de la clave, valor)]` de una sección «evento · sv · fecha · nombre» de `datos/decisiones.json`."""
    out = []
    for clave, v in (_decisiones().get(seccion) or {}).items():
        if clave.startswith('_'):
            continue
        p = [x.strip() for x in clave.split(' · ')]
        if len(p) == 4 and norm(p[0]) == norm(ev) and p[1] == sv and p[2] in (fecha, '*') and p[3]:
            out.append((p[3], v))
    return out


def quien_en_evento(ev, sv, fecha):
    """`{nombre normalizado sin bandera: persona}`: quién era de verdad un nombre de ESA llave, si Dlx lo dijo.

    `datos/decisiones.json`, `quien`: «evento · sv · fecha · nombre» -> `{"es": "AGUSTÍN51K", ...}`. Lo lee
    `llaves_a_entrada.otro_en_evento()`, que cambia el nombre en las filas de ese evento y de ningún otro.

    🔑 Dlx, 13/10/2026, a los reportes de la página (*«me llegaron los reportes pero ¿qué acciones puedo hacer acá?»*,
    y a la propuesta, *«Sí, todas»*): «Agus» es un nombre común y el lector une por nombre, así que todo «Agus» iba a
    Agus 🇦🇷 —la #464 de URBF era AGUSTÍN51K 🇨🇱, y la #423 y la #429 de FFA, un Agustin 🇺🇾 que no está en la Lista—.
    `akas_a_mano.json` (`por_servidor`) lo resuelve para un servidor entero; esto, para un evento. Se decide desde el
    Dashboard («Corregir» en el reporte) y lo aplica `bot/reportes.py --corregir`.

    🚩 CON BANDERA SI HACE FALTA (01/12/2026, la qcyo rapeen 17, #681): el equipo «Funk🇦🇷+Funk🇻🇪+blitz🇦🇷» son
    Provenza, Tenor y BLITZ, y sin la bandera las dos decisiones eran la misma clave: «Funk🇦🇷» cobraba las dos partes.
    Si en un evento hay dos decisiones con el mismo nombre y banderas distintas, la clave lleva la bandera
    (`'funk|🇦🇷'`) y `otro_en_evento()` la busca primero. Con una sola, la clave es la de siempre, sin bandera: las
    decisiones de antes siguen valiendo aunque la llave escriba el nombre sin bandera o con otra.
    """
    por_nombre = {}
    for nombre, v in _del_evento('quien', ev, sv, fecha):
        es = v.get('es') if isinstance(v, dict) else v
        if es and norm(_sin_bandera(nombre)):
            por_nombre.setdefault(norm(_sin_bandera(nombre)), {})[banderas_de(nombre)] = str(es).strip()
    out = {}
    for k, d in por_nombre.items():
        if len(d) == 1:
            out[k] = next(iter(d.values()))
            continue
        for b, es in d.items():
            out[('%s|%s' % (k, b)) if b else k] = es
    return out


def pokemones_decididos(ev, sv, fecha):
    """🎮 `{ronda: [nombres]}`: los que en una ronda de ESE evento eran refuerzos —«pokémon»—, si Dlx lo dijo.

    `datos/decisiones.json`, `pokemon`: «evento · sv · fecha · ronda» -> `{"nombres": [...], ...}`. Lo lee
    `llaves_a_entrada.pokemon_decidido()`, que deja `Pokemon: X` en las filas de esa ronda: no cobran, no dividen y la
    batalla no es un duelo (`equipos.es_duelo()`), como el `(P)` de la llave (§10.2).

    🔑 Dlx, 01/12/2026, por KISS OF SHINIGAMI (#633, FFA, 13/11): la final es «Oasis-Nacho-Rizas VS Snow-7-ZIgnos» en una
    llave de 1v1, y *«son Pokémon: eliges a tu Pokémon, a cualquier usuario, para batallar contigo»*. ⚠️ POR DECISIÓN Y NO
    COMO REGLA: medido sobre las 371 llaves de la T1, «la final en grupos con un nombre del podio por lado» la cumplen
    dos, y la otra es la FINAL REVIVIDOS de la DEM UZBEKISTAN FECHA 1 (#411), donde los cuatro jugaron la llave; y
    la de Dlx («los de más nunca aparecieron antes») no la cumple ni la #633: Zignos perdió su semifinal.
    """
    out = {}
    for ronda, v in _del_evento('pokemon', ev, sv, fecha):
        ns = v.get('nombres') if isinstance(v, dict) else v
        ns = [str(x).strip() for x in (ns if isinstance(ns, list) else [ns]) if str(x or '').strip()]
        if ns:
            out.setdefault(ronda_canon(ronda), []).extend(ns)
    return out


def ganadores_forzados(ev, sv, fecha):
    """`[{ronda, lados, ganador}]`: las batallas de ese evento cuyo ganador corrigió Dlx, AUNQUE LA LLAVE DIGA OTRO.

    `datos/decisiones.json`, `ganador`: «evento · sv · fecha · ronda» -> `[{"lados": [...], "ganador": "X"}, ...]`.
    Lo lee `llaves_a_entrada.ganador_forzado()`. ⚠️ No es `batallas`: ésa sólo completa lo que la llave NO dijo
    (`decision_batalla()`), y un reporte de «el ganador está mal» es justo lo contrario (Dlx, 13/10/2026).
    """
    out = []
    for ronda, v in _del_evento('ganador', ev, sv, fecha):
        for b in (v if isinstance(v, list) else [v]):
            if not isinstance(b, dict):
                continue
            lados = [str(x).strip() for x in (b.get('lados') or []) if str(x).strip()]
            gana = str(b.get('ganador') or '').strip()
            if len(lados) >= 2 and norm(_sin_bandera(gana)) in {norm(_sin_bandera(x)) for x in lados}:
                out.append({'ronda': str(ronda).strip().lower(), 'lados': lados, 'ganador': gana})
    return out


def _persona(nombre, padron, akas):
    """El nombre de la Lista de Raperos al que se refiere, o None."""
    k = norm(_sin_bandera(nombre))
    if not k:
        return None
    for x in padron:
        if norm(x.get('raw') or x.get('full')) == k:
            return x
    real = (akas.get('alias') or {}).get(k)
    if real:
        for x in padron:
            if norm(x.get('raw') or x.get('full')) == norm(real):
                return x
    return None


# ── el Sheet ────────────────────────────────────────────────────────────

def _abiertas_de_pendientes():
    """(abiertas, repetidas, resueltas_por_dlx) de la hoja cruda."""
    import pendientes as P
    h = P._hoja()
    todas = P._filas_con_n(h)
    abiertas, vistas, repetidas, hechas = [], {}, [], []
    for n, f in todas:
        f = list(f) + [''] * P.ANCHO
        d = {c: str(f[i]).strip() for i, c in enumerate(P.COLS)}
        if d['Estado'].lower() not in ('', 'pendiente'):
            if d['Resuelto por'] == POR:
                hechas.append((n, d))
            continue
        k = clave(d['Tipo'], d['Detalle'])
        if k in vistas:
            repetidas.append((n, vistas[k]))
            continue
        vistas[k] = n
        abiertas.append((n, d))
    return abiertas, repetidas, hechas


def _eventos():
    """{'353': ('ELRAP FECHA 6', 'FFA', '24/09')} desde `Eventos Procesados`."""
    try:
        import espejo_t1 as EJ
        out = {}
        for f in EJ.fuente('Eventos Procesados', 'decidir'):
            f = [str(x).strip() for x in list(f) + [''] * 4]
            if f[0].isdigit():
                out[f[0]] = (f[1], f[2], f[3])
        return out
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude leer los nombres de los eventos: %s' % str(e)[:60])
        return {}


_ID = {}


def _hoja_id(crear=False):
    from escribir import _pedir
    if _ID.get(HOJA) is not None:
        return _ID[HOJA]
    d = _pedir('GET', '?fields=sheets.properties(sheetId,title)')
    for s in d.get('sheets') or []:
        if s['properties']['title'] == HOJA:
            _ID[HOJA] = s['properties']['sheetId']
            return _ID[HOJA]
    if not crear:
        return None
    r = _pedir('POST', ':batchUpdate', json={'requests': [{'addSheet': {
        'properties': {'title': HOJA, 'index': 0,
                       'gridProperties': {'frozenRowCount': FILA_CAB}}}}]})
    _ID[HOJA] = r['replies'][0]['addSheet']['properties']['sheetId']
    return _ID[HOJA]


def _respuestas():
    """{id: (respuesta, estado)} de lo que hay escrito en la hoja.

    También deja en `_respuestas.notas` `{id: nota}` y en
    `_respuestas.sugerencias` `{id: lo que dice la columna Sugerencia}`,
    para rescatar lo que alguien escribió ahí. Ver `C_NOTA`.
    """
    import requests
    from escribir import _pedir
    _respuestas.notas, _respuestas.sugerencias = {}, {}
    if _hoja_id() is None:
        return {}
    v = _pedir('GET', '/values/%s' % requests.utils.quote(
        "'%s'!A%d:Z" % (HOJA, FILA_CAB))).get('values', [])
    if not v:
        return {}
    cab = [str(c).strip() for c in v[0]]

    def col(nombre, antes):
        return cab.index(nombre) if nombre in cab else antes
    i_resp, i_id = col('✍️ RESPUESTA', C_RESP), col('id', C_ID)
    # ⚠️ «Pistas» en la hoja nueva, «Sugerencia» en la de antes: la primera
    # corrida después del cambio lee la vieja
    i_est, i_sug = col('Estado', C_ESTADO), col('Pistas', col('Sugerencia', None))
    i_nota = col('📝 NOTA', None)
    out = {}
    for f in v[1:]:
        f = list(f) + [''] * (len(cab) + len(COLS))
        k = str(f[i_id]).strip()
        if not k:
            continue
        r = str(f[i_resp]).strip()
        if r:
            out[k] = (r, str(f[i_est]).strip())
        if i_nota is not None and str(f[i_nota]).strip():
            _respuestas.notas[k] = str(f[i_nota]).strip()
        if i_sug is not None:
            _respuestas.sugerencias[k] = str(f[i_sug]).strip()
    # 🌐 Y LO CONTESTADO EN EL DASHBOARD (13/10/2026, «Sí, con Reportes»): manda sobre la hoja, que es la vieja
    for k, x in _respuestas_web().items():
        if str(x.get('r') or '').strip():
            out[k] = (str(x['r']).strip(), '')
        # 🔐 y quién la contestó, si no fue Dlx (13/10/2026: los permisos del Dashboard): queda en la nota de la hoja
        quien = str(x.get('por') or '').strip()
        nota = str(x.get('nota') or '').strip()
        if quien and quien != 'Dlx':
            nota = (nota + ' · ' if nota else '') + 'lo contestó %s' % quien
        if nota:
            _respuestas.notas[k] = nota
    return out


#: las líneas que escribe `_pistas()`, de esta versión y de las anteriores
_PISTA_SISTEMA = re.compile(
    r'^(—|¿Será .*\?|Terminó .*\(.* pts\)|[^:]{1,40}: (le ganó a|perdió con) .*'
    r'|(La que tiene|La otra|Su cuenta|Esa cuenta|La que usó /card|La de la Lista): .*|[^:]{1,40}: .+ vs .+|En Discord .*|✍️ Se anotó así .*'
    r'|(📜|📝|👥|⚔️|🎭|🕵️|🎙️|🔁|💡|🤖) .*|Cuentas con ese nombre: .*'
    r'|Ninguno aparece en la ronda siguiente.*|Es la última ronda.*)$')


def _nota(p):
    """La nota de esa pregunta: la de 📝 NOTA, más lo que se haya escrito en
    «Sugerencia» encima de lo que puso el sistema."""
    nota = (getattr(_respuestas, 'notas', {}) or {}).get(p['id'], '')
    s_hoja = (getattr(_respuestas, 'sugerencias', {}) or {}).get(p['id'], '')
    # ⚠️ Lo que escribió el SISTEMA antes no es una nota: la sugerencia de
    # la corrida anterior era el «Posible match» crudo («sv FFA»).
    sistema = [x for x in (p.get('pistas'), p['sug']) if x]
    if s_hoja and s_hoja not in sistema + [(p.get('match') or '').strip()]:
        de = next((x for x in sistema if s_hoja.startswith(x)), '')
        extra = s_hoja[len(de):] if de else s_hoja
        if not de:
            # 🔴 CUANDO CAMBIAN LAS PISTAS, LAS DE LA CORRIDA ANTERIOR NO
            # SON UNA NOTA. «¿Será King?» pasó a «¿Será King?» + «Su
            # cuenta: …», y lo que había en la hoja ya no era el comienzo
            # de lo nuevo: se copiaba entero a 📝 NOTA. Línea por línea, lo
            # que tiene forma de pista es del sistema.
            extra = '\n'.join(x for x in extra.split('\n')
                              if x.strip() and not _PISTA_SISTEMA.match(x.strip()))
        extra = extra.strip(' —-·')
        if extra and extra not in nota:
            nota = (nota + ' · ' if nota else '') + extra
    return nota


def _agregar_akas(pares, distintos):
    """Escribe los alias nuevos al final de la tabla de la hoja AKAs. Devuelve `{(alias, real) normalizados: [filas]}`:
    en qué filas quedó cada uno —TODAS: el mismo par escrito dos veces en una corrida son dos filas—, para que
    «Deshacer» borre ésas y no otras (`_sacar_akas()`)."""
    import requests
    from escribir import _pedir
    if not pares and not distintos:
        return {}
    v = _pedir('GET', '/values/%s' % requests.utils.quote('AKAs!A1:G800')
               ).get('values', [])
    datos, filas = [], {}
    if pares:
        ult = max([i for i, f in enumerate(v, 1) if f and str(f[0]).strip()]
                  or [1])
        datos.append({'range': 'AKAs!A%d:C%d' % (ult + 1, ult + len(pares)),
                      'values': pares})
        for i, a in enumerate(pares):
            filas.setdefault((norm(_sin_bandera(a[0])), norm(_sin_bandera(a[1]))), []).append(ult + 1 + i)
    if distintos:
        ult = max([i for i, f in enumerate(v, 1)
                   if len(f) > 4 and str(f[4]).strip()] or [2])
        datos.append({'range': 'AKAs!E%d:G%d' % (ult + 1, ult + len(distintos)),
                      'values': distintos})
    _pedir('POST', '/values:batchUpdate',
           json={'valueInputOption': 'RAW', 'data': datos})
    return filas


def _poner_ids(ids):
    """Escribe Discord IDs en la Lista de Raperos. `[(nombre, id)]` -> errores.

    ⚠️ NUNCA PISA UN ID NI USA UNO QUE YA ESTÁ EN OTRA FILA: es la regla de
    `registrar_ids.py`, que existe porque el nombre de Discord coincide con
    el de otra persona más seguido de lo que parece (9 sospechas, 6 falsas).
    """
    import requests
    from escribir import Hoja, _pedir
    if not ids:
        return {}
    h = Hoja('Lista de Raperos')
    iR, iID = h.cabecera.index('Rapero'), h.cabecera.index('Discord ID')
    filas = h.filas()
    en_uso = {str((list(f) + [''] * (iID + 1))[iID]).strip()
              for f in filas} - {''}
    errores, datos = {}, []
    for nombre, did in ids:
        if did in en_uso:
            errores[did] = 'ese Discord ya está en otra fila de la lista'
            continue
        fila = None
        for i, f in enumerate(filas):
            f = list(f) + [''] * (max(iR, iID) + 1)
            if norm(_sin_bandera(f[iR])) == norm(_sin_bandera(nombre)):
                fila = (i, f)
                break
        if fila is None:
            errores[did] = 'no encontré «%s» en la Lista de Raperos' % nombre
        elif str(fila[1][iID]).strip():
            errores[did] = '«%s» ya tiene otro Discord' % nombre
        else:
            n = h.fila_datos + fila[0]
            datos.append({'range': "'Lista de Raperos'!%s%d"
                                   % (chr(ord('A') + iID), n),
                          'values': [[str(did)]]})
            en_uso.add(did)
    if datos:
        _pedir('POST', '/values:batchUpdate',
               json={'valueInputOption': 'RAW', 'data': datos})
    return errores


def aplicar(preguntas, respuestas, repetidas, dry=True, padron=None, akas=None):
    """Aplica lo contestado. Devuelve `{id: estado}` para la hoja.

    ⚠️ UNA RESPUESTA QUE NO SE PUEDE APLICAR NO SE PIERDE: queda escrita en
    su celda con el motivo al lado. Borrarla sería hacerle creer a quien
    contestó que se aplicó.

    `padron` y `akas`, para el self-check; si no, los de `datos/`. Deja en `aplicar.quien` y `aplicar.pares` lo que
    escribiría —también en seco—.
    """
    import construir_akas as AK
    if padron is None:
        padron = json.load(io.open(os.path.join(BASE, 'datos', 'padron.json'),
                                   encoding='utf-8'))
    akas = (AK.cargar() or {}) if akas is None else akas
    estados, cierres, pares, eventos, ids = {}, [], [], {}, []
    # 🎯 «Es X» que vale sólo en los eventos de la pregunta (`alcance_alias()`): `{clave de quien: {es, antes, …}}`
    quien_n = {}
    # 👥 los que Dlx dijo que son otra persona (`interpretar()`): a la tabla de distintos de AKAs
    distintos = []
    # 🔎 las altas con la cuenta que eligió Dlx (`Es la cuenta @usuario`)
    altas = []
    # 🪪 las filas que pasan a la cuenta nueva (el conflicto de /card)
    cuentas_nuevas = []
    batallas = {}
    trolls = []
    # 👯 los números que Dlx dijo que son otro evento contado dos veces, y los pares que no
    sacar, no_dup = {}, []
    # 🏆 el campeón que Dlx eligió en un «Bracket incompleto»: `{detalle: (dato, pregunta)}`; y los que ya no lo tienen
    campeones, sin_campeon = {}, []
    # 🏆 las ligas que terminaron (al Salón) y las que siguen: ver `ligas_terminadas()`
    ligas_fin, ligas_sigue = [], []
    # ⚖️ cuál de las dos llaves vale, en «Dos llaves»: `{detalle: 'organizador' | 'veredictos'}`
    llaves_el = {}
    fuera = no_rankear()
    canon_de = {}                         # el `_canon()` de cada servidor, para `borraria_otra()`
    for p in preguntas:
        r = respuestas.get(p['id'])
        # un nombre que ya se sabe troll no se vuelve a preguntar
        if (not r and p['tipo'] == 'Nombre desconocido'
                and norm(_sin_bandera(p['detalle'])) in fuera):
            cierres += [(n, 'troll: no cuenta (ya decidido)') for n in p['filas']]
            continue
        if not r and p['tipo'] == 'Nombre desconocido' and es_fragmento(p['detalle']):
            cierres += [(n, 'fragmento de equipo: sus integrantes ya están '
                            'por separado') for n in p['filas']]
            continue
        acc = interpretar(p, r[0] if r else '')
        if not acc:
            continue
        que, dato = acc
        if que == 'esperar':
            estados[p['id']] = '🕐 anotado: queda abierta'
        elif que == 'error':
            estados[p['id']] = '⚠️ ' + dato
        elif que == 'cerrar':
            cierres += [(n, dato) for n in p['filas']]
            # 🏆 «La completo en Discord» a un bracket que ya tenía campeón elegido (la llave cambió y la pregunta volvió):
            # el campeón de antes se olvida, o el lector la volvería a abrir en cada corrida
            if p['tipo'] == 'Bracket incompleto':
                sin_campeon.append(p['detalle'])
        elif que == 'evento':
            # 🔴 «No cuenta» en la pregunta de OTRA llave con la misma clave no borra el evento cargado: ver `borraria_otra()`
            if dato == 'no cuenta' and p['tipo'] in ('Bracket incompleto', 'Evento dudoso'):
                _sv = (str(p.get('detalle') or '').split(' · ') + ['', ''])[1].strip()
                if _sv not in canon_de:
                    canon_de[_sv] = _canon(_dos_datos()[0], _sv)
                _otra = borraria_otra(p, _llaves_t1(), canon_de[_sv])
                if _otra:
                    estados[p['id']] = ('⚠️ «No cuenta» acá borraría el #%s, que es otra llave del mismo día (%s). Esta '
                                        'llave no está cargada, así que no suma nada: si sale con su propio nombre, '
                                        'contéstala ahí' % _otra)
                    continue
            eventos[p['detalle']] = dato
            # 🔴 UN 5 VIDAS YA ESTÁ EN EL RANKING: «no cuenta» lo saca
            # `procesar_entrada.sacar_descartados()` en la corrida siguiente
            cierres += [(n, ('no cuenta: sale del ranking en la corrida siguiente'
                             if p['tipo'] == 'Vidas cargado' and dato == 'no cuenta'
                             else 'evento: %s' % dato)) for n in p['filas']]
        elif que == 'cuenta':
            ya = next((x for x in padron if str(x.get('discord_id') or '') == str(dato['id'])), None)
            if ya:
                real = ya.get('raw') or ya.get('full')
                pares.append([_sin_bandera(p['detalle']), real, ''.join(_BANDERA.findall(p['detalle']))])
                cierres += [(n, 'alias de %s: es su cuenta (@%s)' % (real, dato['usuario'])) for n in p['filas']]
            else:
                altas.append((p, _sin_bandera(p['detalle']).strip(), dato))
        elif que == 'cuenta_nueva':
            cuentas_nuevas.append((p, dato))
        elif que == 'otra_persona':
            n, cc = _nombre_de_otra(p, dato)
            if n:
                altas.append((p, n, {'id': dato, 'usuario': n, 'cc': cc}))
            else:
                cierres += [(x, 'es otra persona con el mismo nombre: la Lista queda como está (no es Miembro de DRA con un '
                                'país)') for x in p['filas']]
        elif que == 'troll':
            trolls.append(dato)
            cierres += [(n, 'troll: no cuenta') for n in p['filas']]
        elif que == 'batalla':
            batallas[p['detalle']] = dato
            cierres += [(n, 'nadie siguió: cobran la ronda, sin duelo' if dato == NADIE
                         else ('ganó %s: entra en la corrida siguiente' % dato) if dato
                         else 'no se jugó: queda afuera') for n in p['filas']]
        elif que == 'unir':
            pares.append([dato[0], dato[1], ''])
            cierres += [(n, 'alias de %s: es la misma persona' % dato[1]) for n in p['filas']]
        elif que == 'dos_cuentas':
            # el nombre, como alias; la cuenta, como la otra de él (abre sus cartas); y la fila del alias, sin ID
            pares.append([dato[0], dato[1], ''])
            if not dry:
                try:
                    _agregar_cuenta(dato[1], dato[2])
                    _sacar_id(dato[0], dato[2])
                except Exception as e:                   # noqa: BLE001
                    print('   ⚠️ %s -> %s: no pude mover la cuenta (%s)' % (dato[0], dato[1], str(e)[:60]))
            cierres += [(n, 'otra cuenta de %s: es la misma persona' % dato[1]) for n in p['filas']]
        elif que == 'dos_cuentas_cambio':
            # 🪪 el nombre, como alias; y después de lo seco (`cuentas_nuevas`): la fila del alias sin ID y la del real con
            # esa cuenta, en ese orden —`cuenta_nueva()` no toma una cuenta que tiene otra fila—
            pares.append([dato[0], dato[1], ''])
            cuentas_nuevas.append((p, (dato[1], dato[2], 'en ✅ Decidir: es la misma persona que «%s», y ésa es la cuenta '
                                       'que se anota con su nombre' % dato[0], dato[0])))
        elif que == 'segunda':
            if not dry:
                import pendientes as PE
                PE._segunda().contestada({PE._segunda().id_de(p['detalle'])}, dato)
            cierres += [(n, 'anotado para la prueba: %s' % dato.lower()) for n in p['filas']]
        elif que == 'tabla_liga':
            if dry or _oficial().contestada(*dato):
                cierres += [(n, {_oficial().SI: 'publicada', _oficial().NO_ES: 'es de otra liga: no se publica'}.get(
                    dato[1], 'mal leída: queda la anterior')) for n in p['filas']]
        elif que == 'liga_fin':
            ligas_fin.append((p, dato))
        elif que == 'liga_sigue':
            ligas_sigue.append(dato)
            cierres += [(n, 'sigue: se vuelve a preguntar si juega y para otra vez') for n in p['filas']]
        elif que == 'campeon':
            campeones[p['detalle']] = (dato, p)
            cierres += [(n, 'sin final: los de las semis cobran la semifinal en la corrida siguiente' if dato.get('sin_final')
                         else 'sin campeón: los dos finalistas cobran el promedio en la corrida siguiente' if dato.get('promedio')
                         else 'ganó %s: entra como campeón en la corrida siguiente' % dato['ganador']) for n in p['filas']]
        elif que == 'sacar_num':
            dup, orig, nd, sv, fe = dato
            sacar[str(dup)] = {'es': orig, 'nombre': nd, 'sv': sv, 'fecha': fe}
            cierres += [(n, 'el #%d es el #%d otra vez: sale del ranking en la corrida siguiente' % (dup, orig))
                        for n in p['filas']]
        elif que == 'no_duplicado':
            no_dup.append(list(dato))
            cierres += [(n, 'son eventos distintos: no se vuelve a preguntar') for n in p['filas']]
        elif que == 'llave':
            llaves_el[p['detalle']] = dato
            cierres += [(n, 'vale la %s: entra en la corrida siguiente'
                         % ('del organizador' if dato == 'organizador' else 'de #veredictos')) for n in p['filas']]
        elif que == 'distintos':
            distintos.append([dato[0], dato[1], 'Dlx en ✅ Decidir (%s): es otra persona' % _ahora_et()])
            cierres += [(n, 'otra persona: quedan separados') for n in p['filas']]
        elif que in ('alias', 'quien'):
            x = _persona(dato, padron, akas)
            if x is None:
                estados[p['id']] = ('⚠️ no encontré «%s» en la Lista de '
                                    'Raperos: escríbelo como figura ahí' % dato)
                continue
            real = x.get('raw') or x.get('full')
            if p['tipo'] == 'alta':
                did = p['detalle'].split(' = ')[-1].strip()
                ids.append((real, did, p))
                continue
            # 🎯 EL MISMO FRENO QUE LA PREGUNTA (la auditoría, punto 27, 19/11/2026): el «no es» de AKAs con su bandera y
            # su servidor (`alcance_alias()`). «Force 🇪🇸» del #619 (LKR) es ForceGP SÓLO en ese evento: lo del 12/10 es
            # del Force 🇲🇽 de FVS. ⚠️ Sin el servidor de algún evento no se sabe si ese «no es» vale ahí: queda frenada
            svs_q = _svs_pregunta(p)
            alc = alcance_alias(p['detalle'], real, akas, svs_q or (), _siglas())
            if alc == 'evento' and svs_q is None:
                alc = 'no'
            if alc == 'no':
                # y quién lo dijo: la #2 (FVS UNDER, #461) choca con lo de Dlx del 12/10, y así se ve con qué
                nota = _nota_distintos(p['detalle'], real, akas).rstrip('. ')
                estados[p['id']] = ('⚠️ «%s» y «%s» están marcados como '
                                    'personas distintas en AKAs' % (p['detalle'], real)
                                    + (' — %s. Si eso cambió, avisa y se saca de AKAs' % nota[:160] if nota else ''))
                continue
            # 🔴 EL «ES X» DE SIEMPRE NO SE CONVIERTE SOLO EN «SÓLO EN ESTE EVENTO» (revisión del punto 27, 20/11/2026). La
            # #62 de hoy («Force 🇪🇸», #619, LKR, Cuartos, 2.000) dice «Es ForceGP», contestada cuando la opción era ésa, y
            # la prueba del repo la contradice: ForceGP no está en LKR, es 🇲🇽, y a «Force 🇪🇸» lo anotó la cuenta de
            # MaYeuTyK. Es la regla del 17/11 («evidencia antes de corregir»): una decisión de Dlx es evidencia, y si la
            # prueba la contradice se le pregunta. Queda frenada con lo que se sabe; para que valga sólo ahí, Dlx elige
            # «Es X (en este evento)», que la pregunta ya ofrece y se aplica
            if que == 'alias' and alc == 'evento':
                n_ev = max(1, len(_nums(p)))
                estados[p['id']] = ('⚠️ «%s» y «%s» están marcados como personas distintas en AKAs para otra bandera u '
                                    'otro servidor%s%s. Si es %s sólo acá, elige «%s»'
                                    % (p['detalle'], real, ' (%s)' % _nota_distintos(p['detalle'], real, akas)[:120]
                                       if _nota_distintos(p['detalle'], real, akas) else '',
                                       _contra_evidencia(p, real, padron), real, es_en_evento(real, n_ev)))
                continue
            if que == 'quien' or alc == 'evento':
                claves = claves_quien_de(p)
                if not claves:
                    estados[p['id']] = ('⚠️ «%s» es %s sólo en este evento, y no sé de qué evento es: '
                                        'falta en Eventos Procesados' % (p['detalle'], real))
                    continue
                # ⚠️ y si ya jugó esa llave con su nombre, serían dos lugares de una persona (revisión del punto 27)
                ya_esta = [n for n in dict.fromkeys(claves.values())
                           if norm(_sin_bandera(real)) in _nombres_de_llave(_llaves_t1().get(str(n)) or {})]
                if ya_esta:
                    estados[p['id']] = ('⚠️ %s ya jugó el %s con su nombre: «%s» sería él dos veces en la misma llave'
                                        % (real, ', '.join('#%s' % n for n in ya_esta), p['detalle']))
                    continue
                nota = _nota_distintos(p['detalle'], real, akas).rstrip('. ')
                por_que = ('Dlx en ✅ Decidir: «%s»' % r[0]
                           + ('. Vale sólo en %s: lo que separa AKAs es de otra bandera u otro servidor (%s)'
                              % ('este evento' if len(claves) == 1 else 'estos eventos', nota[:160]) if alc else ''))
                for kq in claves:
                    quien_n[kq] = {'es': real, 'antes': _sin_bandera(p['detalle']).strip(), 'por': POR, 'nota': por_que}
                donde = ', '.join('#%s' % n for n in dict.fromkeys(claves.values()))
                cierres += [(n, 'es %s sólo en %s: el alias no va a AKAs' % (real, donde)) for n in p['filas']]
                continue
            flags = ''.join(_BANDERA.findall(p['detalle']))
            pares.append([_sin_bandera(p['detalle']), real, flags])
            cierres += [(n, 'alias de %s' % real) for n in p['filas']]
    cierres += [(n, 'repetida de la fila %d' % m) for n, m in repetidas]

    print('   %d respuesta(s) · %d fila(s) se cierran · %d alias nuevo(s) · %d sólo en su evento · '
          '%d decisión(es) de evento · %d Discord ID'
          % (sum(1 for p in preguntas if p['id'] in respuestas),
             len(cierres), len(pares), len(quien_n), len(eventos), len(ids)))
    for a, b, _f in pares:
        print('      alias: %s -> %s' % (a, b))
    for kq, v in quien_n.items():
        print('      sólo en ese evento: %s -> %s' % (kq, v['es']))
    for ev, dec in eventos.items():
        print('      evento: %s -> %s' % (ev, dec))
    for det, g in batallas.items():
        print('      batalla: %s -> %s' % (det, g or 'no se jugó'))
    for _p, n, c in altas:
        print('      alta: %s con la cuenta @%s' % (n, c['usuario']))
    for det, (c, _p) in campeones.items():
        print('      campeón: %s -> %s' % (det, c['ganador']))
    aplicar.hubo = bool(cierres or pares or eventos or ids or trolls or batallas or altas or distintos or campeones
                        or sin_campeon or cuentas_nuevas or quien_n)
    aplicar.quien, aplicar.pares = quien_n, pares
    # ⚠️ LAS NOTAS DE LO QUE SE CIERRA NO SE PIERDEN: van a
    # `datos/decisiones.json` con la pregunta, para quien tenga que actuar.
    cerradas = {n for n, _d in cierres}
    notas_cerradas = {p['id']: {'pregunta': p['detalle'], 'nota': _nota(p)}
                      for p in preguntas if _nota(p) and set(p['filas']) & cerradas}
    if dry:
        return estados

    if cuentas_nuevas:
        import lista_raperos as LR
        for p, (fila, did, *mot) in cuentas_nuevas:
            # 🪪 `JUNTAR_CON`: primero se le saca la cuenta a la fila del alias
            if len(mot) > 1 and not _sacar_id(mot[1], did):
                estados[p['id']] = '⚠️ no pude sacarle la cuenta a «%s»: mira la Lista' % mot[1]
                continue
            if LR.cuenta_nueva(fila, did, mot[0] if mot else 'en ✅ Decidir: usó /card desde esta cuenta', aplicar=True):
                cierres += [(n, 'la fila de %s pasó a la cuenta %s' % (fila, did)) for n in p['filas']]
            else:
                estados[p['id']] = '⚠️ no pude pasar la fila a la cuenta nueva: mira la Lista'
    if altas:
        # la bandera de la llave, si es una (como `por_discord()`); si no, sin país: lo completa autoverificar
        import lista_raperos as LR
        filas_a = []
        for p, n, c in altas:
            cc = {_iso(b) for b in _BANDERA.findall(p['detalle'])}
            filas_a.append((n, c.get('cc') or (next(iter(cc)) if len(cc) == 1 else ''), str(c['id']),
                            'Dlx en ✅ Decidir: es la cuenta @%s' % c['usuario']))
        entraron = LR.agregar_varios(filas_a, aplicar=True)
        for p, n, c in altas:
            if str(c['id']) in (entraron or {}):
                cierres += [(f, 'alta con la cuenta @%s' % c['usuario']) for f in p['filas']]
            else:
                estados[p['id']] = '⚠️ no pude cargarlo: mira la Lista'
    if ids:
        errores = _poner_ids([(real, did) for real, did, _p in ids])
        for real, did, p in ids:
            if did in errores:
                estados[p['id']] = '⚠️ ' + errores[did]
            else:
                cierres += [(n, 'Discord %s puesto en %s' % (did, real))
                            for n in p['filas']]
    if pares or distintos:
        _agregar_akas(pares, distintos)
    if quien_n:
        # 🎯 lo que vale sólo en ese evento, como R21: lo lee `llaves_a_entrada.otro_en_evento()`. Gana lo último que
        # contestó Dlx. ⚠️ ANTES DE CERRAR: si la escritura falla, la pregunta sigue abierta
        d = _decisiones()
        ahora = _ahora_et()
        for kq, v in quien_n.items():
            d.setdefault('quien', {})[kq] = {'es': v['es'], 'antes': v['antes'], 'cuando': ahora, 'por': v['por'],
                                             'nota': v['nota']}
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if eventos:
        d = _decisiones()
        d.setdefault('_leeme', [
            'Lo que Dlx decidió sobre eventos en la hoja ✅ Decidir.',
            'La clave es «evento · servidor · fecha», como en Pendientes.',
            'llaves_a_entrada.py lo respeta: «no cuenta» no se suma nunca;',
            '«cuenta» no se retiene por Interserver ni por fase sin batallas.'])
        ahora = _ahora_et()
        for ev, dec in eventos.items():
            d.setdefault('eventos', {})[ev] = {'decision': dec, 'cuando': ahora,
                                               'por': POR}
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if campeones or sin_campeon:
        d = _decisiones()
        ahora = _ahora_et()
        for det, (c, _p) in campeones.items():
            poner_campeon(d.setdefault('eventos', {}), det, c, ahora, POR)
        for det in sin_campeon:
            sacar_campeon(d.setdefault('eventos', {}), det, ahora, POR)
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if ligas_fin or ligas_sigue:
        cierres += _guardar_ligas(ligas_fin, ligas_sigue, estados, dry=dry)
    if sacar or no_dup:
        d = _decisiones()
        ahora = _ahora_et()
        for n, v in sacar.items():
            d.setdefault('sacar', {})[n] = dict(v, cuando=ahora, por=POR)
        for par in no_dup:
            if par not in d.setdefault('no_duplicados', []):
                d['no_duplicados'].append(par)
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if llaves_el:
        d = _decisiones()
        ahora = _ahora_et()
        for det, cual in llaves_el.items():
            d.setdefault('llaves_elegidas', {})[det] = {'llave': cual, 'cuando': ahora, 'por': POR}
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if batallas:
        d = _decisiones()
        ahora = _ahora_et()
        for det, g in batallas.items():
            d.setdefault('batallas', {})[clave_batalla(det)] = {
                'ganador': g, 'batalla': det, 'cuando': ahora, 'por': POR}
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if notas_cerradas:
        d = _decisiones()
        ahora = _ahora_et()
        for k, v in notas_cerradas.items():
            v['cuando'] = ahora
            d.setdefault('notas', {})[k] = v
            print('      📝 nota guardada: %s — %s' % (v['pregunta'], v['nota']))
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if trolls:
        d = _decisiones()
        ahora = _ahora_et()
        for t in trolls:
            d.setdefault('no_rankear', {})[t] = {'motivo': 'troll',
                                                 'cuando': ahora, 'por': POR}
        with io.open(DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1)
            f.write('\n')
        print('      troll: %s' % ', '.join(trolls))
    if cierres:
        from escribir import _pedir
        _pedir('POST', '/values:batchUpdate', json={
            'valueInputOption': 'RAW',
            'data': [{'range': 'Pendientes!F%d:H%d' % (n, n),
                      'values': [['Resuelto', res,
                                  'el ciclo' if res.startswith('repetida')
                                  else POR]]}
                     for n, res in cierres]})
    return estados


def _ahora_et():
    """«2026-09-24 7:40 PM ET»: la fecha y hora que queda escrita.

    ⚠️ EN HORA DEL ESTE, NUNCA UTC. Dlx, 24/09/2026: *«I told you to refer
    everything as my local time zone EST»*. Este archivo guardaba
    «2026-09-24 23:40 UTC» y Dlx lo lee en GitHub.
    """
    ahora = datetime.datetime.now(datetime.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        et = ahora.astimezone(ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        et = ahora - datetime.timedelta(hours=4)
    return et.strftime('%Y-%m-%d ') + et.strftime('%I:%M %p ET').lstrip('0')


def _hora_et():
    ahora = datetime.datetime.now(datetime.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        return ahora.astimezone(ZoneInfo('America/New_York')).strftime(
            '%d/%m %I:%M %p ET')
    except Exception:                                    # noqa: BLE001
        return (ahora - datetime.timedelta(hours=4)).strftime('%d/%m %I:%M %p ET')


PROTECCION = 'decidir: la rehace el ciclo'


def _protecciones(sid):
    """Los ids de las protecciones que puso esta hoja en corridas anteriores."""
    from escribir import _pedir
    d = _pedir('GET', '?fields=sheets(properties.sheetId,protectedRanges('
                      'protectedRangeId,description))')
    for x in d.get('sheets') or []:
        if x['properties']['sheetId'] == sid:
            return [p['protectedRangeId'] for p in x.get('protectedRanges') or []
                    if p.get('description') == PROTECCION]
    return []


#: 🎨 los colores de la hoja (RGB de 0 a 1). Los de la Liga: el verde agua del
#: hub y el fondo oscuro, y un color claro por tipo de pregunta.
_OSCURO = {'red': .055, 'green': .098, 'blue': .09}
_AGUA = {'red': .161, 'green': .698, 'blue': .596}
_BLANCO = {'red': 1, 'green': 1, 'blue': 1}
_GRIS = {'red': .45, 'green': .47, 'blue': .47}
_AMARILLO = {'red': 1, 'green': .969, 'blue': .82}
_VERDE = {'red': .85, 'green': .949, 'blue': .87}
_ROJO = {'red': .988, 'green': .878, 'blue': .878}
#: el fondo de la franja de cada sección, por el tipo de su primera pregunta
_FRANJA = {'❤️ Vidas': {'red': .992, 'green': .878, 'blue': .886},
           '⚔️ Batalla': {'red': 1, 'green': .918, 'blue': .835},
           '🏆 Evento': {'red': 1, 'green': .953, 'blue': .78},
           '👤 Nombre': {'red': .867, 'green': .949, 'blue': .929},
           '🪪 Identidad': {'red': .925, 'green': .91, 'blue': .988},
           '🎯 MW': {'red': .992, 'green': .898, 'blue': .929}}


#: 🔑 CONTESTAR UN EVENTO ENTERO. Dlx, 28/09/2026, a «un botón para decir
#: "todos los nombres de este evento son gente nueva"»: *«va»*. RAP EXHIBITION
#: 1/8 tenía diez nombres fuera de la Lista, y contestar «Es alguien nuevo»
#: diez veces es lo que hace que una hoja se deje de usar.
EN_BLOQUE = 'Todos son gente nueva'
#: desde cuántos nombres desconocidos en un evento aparece la fila del bloque
BLOQUE_MIN = 2


def id_bloque(k):
    """El id de la fila «⚡ Todo el evento» de la sección `k`."""
    return 'todos:' + hashlib.sha1(str(k).encode('utf-8')).hexdigest()[:10]


def bloques(preguntas):
    """`{id_bloque: [preguntas]}`: los nombres desconocidos de cada evento, si son varios."""
    por = collections.defaultdict(list)
    for p in preguntas:
        if p['tipo'] == 'Nombre desconocido':
            k = (p.get('seccion') or _seccion(p))[0]
            if str(k).startswith('ev:'):
                por[id_bloque(k)].append(p)
    return {b: ps for b, ps in por.items() if len(ps) >= BLOQUE_MIN}


def repartir(preguntas, respuestas):
    """Las respuestas, con la de «⚡ Todo el evento» repartida a cada nombre.

    ⚠️ LA RESPUESTA DE CADA FILA MANDA: si uno de los diez es de la Lista, se
    contesta en su fila y el bloque no la pisa.
    """
    out = dict(respuestas)
    for b, ps in bloques(preguntas).items():
        if (respuestas.get(b) or ('',))[0] != EN_BLOQUE:
            continue
        for p in ps:
            if not (respuestas.get(p['id']) or ('',))[0]:
                out[p['id']] = (NUEVO, '')
    return out


def secciones(preguntas):
    """`[(título, [preguntas])]`: una sección por evento con TODO lo de ese
    evento —batallas, el evento, los nombres—, y al final lo que no es de un
    evento (identidad, MW).

    🔑 POR EVENTO Y NO POR TIPO. Dlx piensa en eventos —«MARRUECOS lo resuelvo
    yo»— y la hoja los tenía desparramados: las batallas de MARRUECOS arriba,
    sus nombres cuarenta filas más abajo. Primero van los eventos que tienen
    algo que MUEVE PUNTOS de varios (una batalla sin ganador, un evento
    dudoso), después los que sólo tienen nombres.
    """
    por, orden = {}, []
    for p in preguntas:
        k, tit = p.get('seccion') or _seccion(p)
        if k not in por:
            por[k] = (tit, [])
            orden.append(k)
        por[k][1].append(p)

    def peso(k):
        ps = por[k][1]
        return (2 if k.startswith('grupo:') else 0 if min(x['grupo'][0] for x in ps) == 0 else 1,
                min(x['grupo'][0] for x in ps), min(x['filas'][0] for x in ps))
    out = []
    for k in sorted(orden, key=peso):
        tit, ps = por[k]
        out.append((tit, sorted(ps, key=lambda x: (x['grupo'][0], x['filas'][0]))))
    return out


# ── 🌐 ✅ DECIDIR EN EL DASHBOARD ───────────────────────────────────────
# 🔑 Dlx, 13/10/2026: *«estaba pensando en mover lo de decidir del sheet, aquí»*, y a la propuesta, *«Sí, con
# Reportes»*: las MISMAS preguntas, en la pestaña «Decisiones» del Dashboard, con sus pistas y sus opciones. Lo que
# se contesta ahí lo guarda el objeto y entra por `_respuestas()` como si estuviera escrito en la hoja, así que lo
# aplica `aplicar()` de siempre y no hay una regla nueva en ningún lado. La hoja sigue una semana en paralelo.
#: el Worker, para hablar con el objeto con la clave del ciclo
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


# ── 🧮 LO QUE PAGA CADA RESPUESTA (Dlx, 11/11/2026, la maqueta de ✅ Decidir: «Dale, arma A»). Cada respuesta a una
# «Batalla sin ganador» dice qué cobra DE ESA RONDA cada uno de los que no siguen en la llave; los que siguen cobran lo de
# más adelante pase lo que pase y no se nombran. Las reglas son las del motor: el que pierde cobra la ronda; el que gana y
# no sigue, 0 en el 1 contra 1 (Geoka) y su parte en equipos (11/11, «Sí, cobra solo»); «Nadie siguió», todos la ronda;
# «No se jugó», nadie. Los puntos salen de `datos/escala.json` (la copia de Config): es para mostrar, no para pagar
_CAE = {'r32': 'r32', 'octavos': 'octavos', 'cuartos': 'cuartos', 'semifinal': 'semifinal', 'semifinales': 'semifinal'}


def _miembros(lado):
    return [x.strip() for x in re.split(r'[+,&]', lado_limpio(lado)) if x.strip()]


def _ys_de(L):
    """👥 `{lado: lado con « + »}` de una llave que escribe sus equipos con « y » (`equipos.con_y()`), o `{}`."""
    try:
        from equipos import con_y
    except Exception:                                    # noqa: BLE001
        return {}
    lados = [lado for r in (L or {}).get('rondas') or [] for b in r.get('b') or [] for lado in (b[0] or [])]
    # 🔴 YA CARGADA, LA LLAVE TRAE LOS EQUIPOS CON COMA (12/11/2026, la #602): `llaves_t1.json` escribe lo resuelto como
    # «SOL, Sadik» y deja con su « Y » sólo lo que no se resolvió —la batalla sin ganador—, y con comas a la vista
    # `con_y()` decía «no es una llave con y» y R22 no la veía de equipos. Para contar, la coma y el « + » son « y »
    def comoy(x):
        return re.sub(r'\s*[+,]\s*', ' y ', str(x or '')).strip()
    m = con_y([comoy(x) for x in lados])
    return {x: m[comoy(x)] for x in lados if comoy(x) in m and comoy(x) == str(x or '').strip()}


def _llave_de(ev, sv, fe, llaves):
    return next((v for v in (llaves or {}).values() if isinstance(v, dict) and norm(v.get('nombre')) == norm(ev)
                 and v.get('sv') == sv and v.get('fecha') == fe), None)


def efectos(p, llaves, tab):
    """`({respuesta: [[nombre, puntos]]}, igual)` de una «Batalla sin ganador», o `({}, False)` si no se puede saber
    (otra pregunta, una llave que no está, una ronda que no paga). `igual`: «Ganó X» y «Nadie siguió» pagan lo mismo a
    todos. Pura."""
    x = partes_batalla(p.get('detalle')) if p.get('tipo') == 'Batalla sin ganador' else None
    if not x:
        return {}, False
    ev, sv, fe, ronda, lados = x
    puesto = _CAE.get(norm(ronda))
    L = _llave_de(ev, sv, fe, llaves)
    if not puesto or not L:
        return {}, False
    rs = L.get('rondas') or []
    _ys = _ys_de(L)

    def _mie(lado):
        return _miembros(_ys.get(str(lado or '').strip(), lado))
    i = next((k for k, r in enumerate(rs) if _CAE.get(norm(r.get('r'))) == puesto), None)
    if i is None:
        return {}, False
    pts = int(((tab or {}).get(L.get('escala')) or {}).get(puesto) or 0)
    despues = {norm(_sin_bandera(m)) for r in rs[i + 1:] for b in r.get('b') or [] for lado in (b[0] or [])
               for m in _mie(lado)}
    # 🪙 Y QUIEN YA PERDIÓ OTRA BATALLA DE LA LLAVE, TAMPOCO (12/11/2026, mirándolo con Dlx): ya cobra por ésa. «CARLOS
    # vs MARTINES» (DDS, #580) decía «CARLOS queda en 0», y Carlos cobra 5.250 por la semi que perdió con Vilca
    def _k(x):
        return norm(_sin_bandera(lado_limpio(x)))
    cayo = {_k(m) for r in rs for b in r.get('b') or [] if len(b) > 1 and str(b[1] or '').strip()
            for lado in (b[0] or []) if _k(lado) != _k(b[1]) for m in _mie(lado)}
    equipos = de_equipos([_ys.get(str(l or '').strip(), l) for l in lados])
    quedan = [(lado, m) for lado in lados for m in _mie(lado)
              if norm(_sin_bandera(m)) not in despues and _k(m) not in cayo]
    cuota = {lado: pts // max(1, len(_mie(lado))) for lado in lados}
    out = {}
    for op in p.get('opciones') or []:
        if op.startswith(('Ganó ', 'Pasó ')):
            g = op.split(' ', 1)[1]
            out[op] = [[m, cuota[lado] if (lado != g or equipos) else 0] for lado, m in quedan]
        elif op == NADIE_SIGUIO:
            out[op] = [[m, cuota[lado]] for lado, m in quedan]
        elif op == NO_SE_JUGO:
            out[op] = [[m, 0] for lado, m in quedan]
    cuentan = [json.dumps(v) for k, v in out.items() if k != NO_SE_JUGO]
    return out, len(set(cuentan)) <= 1


def _parecido(a, b):
    """¿El mismo nombre, uno más largo que el otro? «Erian» y «ERIAN EL MAS WACK🇱🇰» sí; «Ana» y «Anabel» también: es
    una SUGERENCIA, la confirma Dlx. Sin banderas ni mayúsculas, y con tres letras o más."""
    na, nb = norm(_sin_bandera(lado_limpio(a))), norm(_sin_bandera(lado_limpio(b)))
    return min(len(na), len(nb)) >= 3 and (na == nb or na.startswith(nb) or nb.startswith(na))


def sugerencia(p, llaves):
    """💡 LO QUE SUGIERE EL BOT (Dlx, 11/11/2026: «dale, haz lo de la sugerencia del bot»): `(respuesta, por qué)` de una
    «Batalla sin ganador», o `('', '')`. Si en las rondas de después aparece alguien de UN SOLO lado —con su nombre o con
    uno más largo o más corto, como el «Erian» de la semi y «ERIAN EL MAS WACK🇱🇰» en cuartos (NOCHE DE BOOMBAP, DDF,
    06/10)—, ese lado es el que siguió. ⚠️ NO TOCA EL LECTOR: no escribe nada ni cambia ningún punto; sólo pone primera esa
    respuesta en ✅ Decidir, y Dlx la confirma con un toque. Si aparece gente de los dos lados, o de ninguno, no sugiere.
    Pura con `llaves`."""
    x = partes_batalla(p.get('detalle')) if p.get('tipo') == 'Batalla sin ganador' else None
    if not x:
        return '', ''
    ev, sv, fe, ronda, lados = x
    L = _llave_de(ev, sv, fe, llaves)
    if not L or len(lados) < 2:
        return '', ''
    rs = L.get('rondas') or []
    _ys = _ys_de(L)

    def _mie(lado):
        return _miembros(_ys.get(str(lado or '').strip(), lado))
    i = next((k for k, r in enumerate(rs) if norm(r.get('r')) == norm(ronda)
              or (_CAE.get(norm(r.get('r'))) and _CAE.get(norm(r.get('r'))) == _CAE.get(norm(ronda)))), None)
    if i is None or i + 1 >= len(rs):
        return '', ''
    despues = [(r.get('r'), m) for r in rs[i + 1:] for b in r.get('b') or [] for lado in (b[0] or []) for m in _mie(lado)]
    hits = []
    for lado in lados:
        quien = next(((r, m) for r, m in despues if any(_parecido(n, m) for n in _mie(lado))), None)
        if quien:
            hits.append((lado, quien))
    if len(hits) != 1:
        return '', ''
    lado, (r, m) = hits[0]
    op = ('Ganó %s' if len(lados) == 2 else 'Pasó %s') % lado
    if op not in (p.get('opciones') or []):
        return '', ''
    return op, '«%s» juega %s, y es el único de esta batalla que sigue: parece %s.' % (
        _sin_bandera(m), ('la ' if norm(r) == 'final' else 'las ' if norm(r).startswith('semi') else 'los ') + str(r).lower(),
        _sin_bandera(lado))


def _pi(p):
    """Las pistas de una pregunta, sin el «—» de cuando no hay."""
    x = str(p.get('pistas') or '')
    return '' if x.strip() == '—' else x


def vence_de(p, fin):
    """⏳ Cuándo se cierra sola una «Batalla sin ganador» que se le preguntó al organizador (`bot/finales.py`, 48 h):
    ms, o 0. Sólo las que se preguntaron desde el 11/11/2026 (`t_pregunta`); la final, nunca. Pura con `fin`."""
    x = partes_batalla(p.get('detalle')) if p.get('tipo') == 'Batalla sin ganador' else None
    if not x or not se_cierra_sola(x[3]):
        return 0
    ks = sorted(norm(_sin_bandera(lado)) for lado in x[4])
    for f in (fin or {}).values():
        if (not isinstance(f, dict) or not f.get('t_pregunta') or f.get('cerrada') or norm(f.get('evento')) != norm(x[0])
                or str(f.get('sv') or '') != x[1] or str(f.get('fecha') or '') != x[2]):
            continue
        for q in f.get('preguntas') or []:
            if norm(q.get('ronda')) == norm(x[3]) and sorted(norm(_sin_bandera(lado)) for lado in q.get('lados') or []) == ks:
                try:
                    t = datetime.datetime.fromisoformat(str(f['t_pregunta']).replace('Z', '+00:00'))
                except ValueError:
                    return 0
                return int((t + datetime.timedelta(hours=48)).timestamp() * 1000)
    return 0


def lista_web():
    """🔎 `[[nombre con bandera, país]]` de la Lista (`datos/padron.json`), para el buscador del Dashboard (11/11/2026: la
    maqueta, «Es alguien de la Lista» con lista desplegable). Sin Discord ID: el buscador sólo muestra nombres."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            pad = json.load(f) or []
    except (OSError, ValueError):
        return []
    return [[str(x.get('full') or x.get('raw') or '')[:60], str(x.get('pais') or '')[:30]]
            for x in pad if isinstance(x, dict) and (x.get('full') or x.get('raw'))][:3000]


def para_web(preguntas, staff=()):
    """`[{id, tipo, sec, que, pistas, opciones, link, libre, grupo, imp, staff}]`: las preguntas como las ve Dlx en el
    Dashboard, por evento y en el orden de la hoja. Sin los «Reporte»: ésos tienen su pestaña. `libre`: se puede
    escribir «Es <nombre>». `grupo` y `imp` son para los filtros (`GRUPO`, `IMPORTANCIA`).

    🏟️ `staff`: las que Dlx no ve y el staff de su servidor sí (`solo_staff()`, punto 29, 19/11/2026). Viajan en la misma
    lista porque el panel «¿quién es?» lee la del Dashboard y contesta por su camino (`duenoDecidir()`, que sólo acepta
    lo que está ahí); el Dashboard de Dlx las saca (`decidirDueno()`). ⚠️ Van al final: el objeto guarda 150, y si
    sobran, se cortan éstas y no las de Dlx."""
    out = []
    solo = {p['id'] for p in staff or ()}
    preguntas = list(preguntas) + [p for p in staff or () if p['id'] not in {q['id'] for q in preguntas}]
    try:
        import motor as MO
        tab = MO.tablas_guardadas()[0]
    except Exception:                                    # noqa: BLE001
        tab = {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'finales.json'), encoding='utf-8') as f:
            fin = json.load(f) or {}
    except (OSError, ValueError):
        fin = {}
    ll = _llaves_t1()
    import decidir_pruebas as DP
    por_id = _lista_por_id()
    for tit, ps in secciones([p for p in preguntas if p['tipo'] != 'Reporte']):
        for p in ps:
            link = str(p.get('link') or '')
            ef, igual = efectos(p, ll, tab)
            # 💡 lo que sugiere el bot: va en `sug` (la respuesta, primera en el Dashboard) y su porqué arriba de las pistas
            sug, porque = sugerencia(p, ll)
            # 🧠 …o lo que parece por las pruebas (`bot/decidir_ia.py`): va primera y con su porqué
            if not sug and _pista_ia(p):
                sug = _propuestas()['sugiere'][p['id']]['r']
            lg_ = LIGA_FIN_RE.match(str(p.get('detalle') or '')) or TABLA_LIGA_RE.match(str(p.get('detalle') or ''))
            out.append({'id': p['id'], 'tipo': p['tipo'], 'sec': str(tit)[:120],
                        # 🏆 de qué liga es (29/12/2026): hay dos «FMS España», y por el nombre se mostraba la tabla de la otra
                        'liga': lg_.group(1) if lg_ else '',
                        # ✂️ 900 y 1.600 (29/12/2026): con 400, 20 de 114 llegaban cortadas justo donde dice qué hace cada respuesta.
                        # Y las pistas en el orden en que ayudan, sin números de cuenta (`decidir_pruebas.para_leer()`)
                        'que': DP.sin_ids(p.get('que'), por_id)[:900],
                        'pistas': DP.para_leer('\n'.join(x for x in ('💡 ' + porque[:280] if porque else '', _pi(p), _pista_vigila(p)) if x), por_id)[:1600],
                        'opciones': [str(x)[:80] for x in p.get('opciones') or []][:14],
                        'link': link if link.startswith('https://discord.com/') else '',
                        'libre': p['tipo'] == 'Nombre desconocido',
                        'grupo': GRUPO.get(p['tipo'], (4, p['tipo']))[1], 'imp': 'baja' if _vigilado(p).get('estado') == 'mira' else IMPORTANCIA.get(p['tipo'], 'media'),
                        # 🧮 qué cobra cada uno con cada respuesta, y ⏳ cuándo se cierra sola (11/11/2026)
                        'efectos': {k[:80]: [[str(n)[:40], int(v)] for n, v in xs[:12]] for k, xs in ef.items()},
                        'igual': bool(ef) and igual, 'vence': vence_de(p, fin),
                        'sug': sug[:80], 'staff': p['id'] in solo})
    out.sort(key=lambda x: x['staff'])
    return out[:150]


def _objeto(metodo, ruta, cuerpo=None):
    """El objeto, con la clave del ciclo. `None` si no contesta (no frena ✅ Decidir)."""
    try:
        import requests
        sys.path.insert(0, os.path.join(BASE, 'bot'))
        import fotos as F
        import clave_ciclo as CC
        tok = F.env('DISCORD_TOKEN', obligatorio=False)
        if not tok:
            return None
        h = {'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}
        r = (requests.get(WORKER + ruta, headers=h, timeout=30) if metodo == 'GET' else
             requests.post(WORKER + ruta, data=json.dumps(cuerpo, ensure_ascii=False).encode('utf-8'), headers=h, timeout=30))
        return r.json() if r.ok else None
    except Exception:                                    # noqa: BLE001
        return None


_CICLO = {}


def _decidir_ciclo():
    """Lo que el objeto le guarda al ciclo (`/avisos/decidir-ciclo`), leído una vez por corrida. `{}` si no contesta."""
    if 'd' not in _CICLO:
        _CICLO['d'] = _objeto('GET', '/avisos/decidir-ciclo') or {}
    return _CICLO['d']


def _respuestas_web():
    """`{id: {r, nota}}`: lo contestado en el Dashboard. `{}` si el objeto no contesta."""
    d = _decidir_ciclo()
    return {str(k): v for k, v in (d.get('respuestas') or {}).items() if isinstance(v, dict)}


def deshacer_web():
    """↩️ Los ids que Dlx deshizo en «Lo que se resolvió solo» del Dashboard (`deshacer` de `/avisos/decidir-ciclo`)."""
    return {str(x).strip() for x in (_decidir_ciclo().get('deshacer') or []) if str(x).strip()}


def publicar_web(preguntas, staff=()):
    """Las preguntas abiertas, al Dashboard, y lo que se resolvió solo en los últimos `SOLAS_DIAS` días (`solas`, con
    la regla y la prueba, para «Deshacer»). El objeto borra lo contestado de las que ya no están (se aplicaron).
    `staff`: las que sólo ve el staff de su servidor (`solo_staff()`)."""
    w = para_web(preguntas, staff=staff)
    d = _objeto('POST', '/avisos/decidir-estados', {'preguntas': w, 'solas': solas_web(), 'lista': lista_web(), 'vigila': vigila_web()})
    n_st = sum(1 for x in w if x['staff'])
    print('   🌐 %s' % ('%d pregunta(s) en el Dashboard%s' % (len(w) - n_st, ' · %d sólo para el staff de su servidor' % n_st
                                                             if n_st else '') if d else
                        '⚠️ el objeto no contestó: el Dashboard queda con las de antes'))
    return bool(d)


def _u16(texto):
    """El largo en unidades UTF-16, que es como cuenta la API de Sheets los
    índices de un tramo de texto: un emoji son dos."""
    return len(texto.encode('utf-16-le')) // 2


def link_de_franja(tit, ps):
    """`(link, rótulo)` de la franja de una sección de ✅ Decidir: el link que va arriba, y cómo se llama en cada pregunta
    el suyo cuando no es ése (`''` si todas llevan al mismo). Pura salvo `_llaves_t1()`.

    🔴 ERA EL LINK DE LA PRIMERA PREGUNTA (auditoría de los lectores, 19/11/2026). En «(sin titulo) · LKR · 17/11 · #659»
    la primera era «Caquiña vs Alek», de la llave del #659, y la #30 —la final Soul B vs Adriagner— es de OTRO mensaje: la
    franja llevaba a una llave y la pregunta hablaba de otra. Dos llaves sin título del mismo día compartían la sección
    porque compartían el nombre (`llaves_a_entrada.choques_sin_titulo()`), y una llave en dos mensajes también trae dos
    links.

    Si todas traen el mismo, ése. Si traen varios, el de la llave del evento cargado de la sección (`#N` en el título) y
    cada pregunta de otro mensaje lleva el suyo, «de otra llave»; si ninguno es el del evento, la franja va sin link y
    cada una lleva el suyo —ante la duda, sin link, que es mejor que el equivocado—. Sin ninguno, el del evento.

    ⚠️ «DE OTRA LLAVE» ES DE NINGUNO DE LOS MENSAJES DEL EVENTO (revisión del frente, 20/11/2026): se comparaba sólo con el
    último de sus `links`, y un evento cargado de una llave en dos mensajes tiene dos. Ver `links_de_seccion()`: la
    pregunta del otro mensaje es de la misma llave."""
    lks = list(dict.fromkeys(p['link'] for p in ps if p.get('link')))
    del_ev_l = links_de_seccion(tit)
    del_ev = del_ev_l[-1] if del_ev_l else ''
    if len(lks) == 1:
        return lks[0], ''
    if lks:
        suyo = next((u for u in reversed(del_ev_l) if u in lks), '')
        return (suyo, 'de otra llave') if suyo else ('', 'su llave')
    return next((((_llaves_t1().get(_num_evento(p)) or {}).get('links') or [''])[-1]
                 for p in ps if _num_evento(p)), '') or del_ev, ''


def links_de_seccion(tit):
    """Los `links` del evento cargado de una sección de ✅ Decidir (el `#N` al final de su título), o `[]`."""
    m = re.search(r' · #(\d+)$', str(tit or ''))
    return [str(u) for u in ((_llaves_t1().get(m.group(1)) or {}).get('links') or []) if u] if m else []


def con_links(texto):
    """`(texto, [(desde, hasta, url)])`: cada URL cambiada por una palabra
    que se toca —«perfil ↗», «ver la llave ↗»—.

    🔴 LAS URL IBAN ESCRITAS ENTERAS Y NO ERAN LINKS: la API escribe en
    RAW, y una URL dentro de un texto queda como texto. Ciento veinte
    caracteres de `discord.com/channels/4923…` en cada franja, y para
    abrirla había que copiarla a mano.
    """
    out, runs, i = '', [], 0
    for m in re.finditer(r'https?://[^\s»)]+', texto or ''):
        out += texto[i:m.start()]
        url = m.group(0)
        et = ('perfil ↗' if '/users/' in url else 'ver la llave ↗' if '/channels/' in url
              else 'abrir ↗')
        runs.append((_u16(out), _u16(out) + _u16(et), url))
        out += et
        i = m.end()
    return out + (texto or '')[i:], runs


def tramos(filas):
    """`[(desde, hasta)]` de las rachas de filas seguidas, `hasta` excluido:
    `3, 4, 5, 7, 8` → `(3, 6), (7, 9)`."""
    out = []
    for f in sorted(filas):
        if out and out[-1][1] == f:
            out[-1][1] = f + 1
        else:
            out.append([f, f + 1])
    return [tuple(t) for t in out]


def _condicionales(sid):
    """Cuántas reglas de formato condicional tiene esta hoja: se borran antes
    de poner las nuevas, de atrás para adelante (ver `rankings._adornos()`)."""
    from escribir import _pedir
    d = _pedir('GET', '?fields=sheets(properties.sheetId,conditionalFormats)')
    for x in d.get('sheets') or []:
        if x['properties']['sheetId'] == sid:
            return len(x.get('conditionalFormats') or [])
    return 0


def pintar(preguntas, estados, respuestas, hechas, dry=True):
    """Rehace la hoja entera: la franja de arriba, cómo se usa, cada evento con
    sus preguntas, y lo último que se aplicó.

    🎨 Dlx, 28/09/2026: *«mejora esa página de decidir incluso más… hazla.
    Más mejor y bonita»*. Lo que cambió, y por qué:

      · UNA SECCIÓN POR EVENTO, con su franja de color, su servidor, su fecha
        y el link a la llave. Ver `secciones()`.
      · LA PREGUNTA, CORTA. «No está en la Lista de Raperos. Si es alguien
        que ya está, escribí su nombre como figura ahí» se repetía en 44
        filas: ahora se dice una vez, arriba.
      · «PISTAS»: con quién peleó en esa llave y si ganó, y a quién se parece
        en la Lista (`_pistas()`). Para saber quién es sin abrir Discord.
      · LA FILA SE PONE VERDE AL CONTESTARLA, y roja si la respuesta no se
        entendió: se ve de un vistazo qué falta.
      · Sin cuadrícula, con la franja de arriba oscura como el hub.
    """
    import requests
    from escribir import _pedir
    ANCHO = len(COLS)
    cuenta = collections.Counter(p['grupo'][1] for p in preguntas)
    DICHO = {'⚔️ Batalla': ('batalla', 'batallas'), '🏆 Evento': ('evento', 'eventos'),
             '❤️ Vidas': ('5 vidas para confirmar', '5 vidas para confirmar'),
             '👤 Nombre': ('nombre', 'nombres'), '🪪 Identidad': ('de identidad', 'de identidad'),
             '🎯 MW': ('del MW', 'del MW')}
    resumen = '   ·   '.join(
        '%s %d %s' % (g.split(' ')[0], n, DICHO.get(g, (g, g))[n != 1])
        for g, n in sorted(cuenta.items(), key=lambda x: GRUPO.get(
            next((t for t, v in GRUPO.items() if v[1] == x[0]), ''), (9, ''))[0]))
    secs = secciones(preguntas)
    filas = [
        ['✅  DECIDIR'] + [''] * (ANCHO - 1),
        ['Lo que el sistema no pudo resolver solo. Elige una respuesta en la columna '
         'amarilla ✍️ —si es alguien que ya está en la Lista de Raperos, escribe su '
         'nombre como figura ahí— y el ciclo la aplica en menos de media hora. La fila '
         'se pone verde cuando está contestada. Para aclarar algo, 📝 NOTA: se guarda.']
        + [''] * (ANCHO - 1),
        [('%d para decidir   —   %s' % (len(preguntas), resumen) if preguntas
          else '🎉 No hay nada para decidir')
         + '   ·   actualizado %s' % _hora_et()] + [''] * (ANCHO - 1),
        [''] * ANCHO,
        COLS,
    ]
    fila_sec, fila_preg = [], []          # índices (0) de cada franja y cada pregunta
    links = []                            # (fila, columna, texto, [(desde, hasta, url)])
    n = 0
    for tit, ps in secs:
        fila_sec.append((len(filas), ps[0]['grupo'][1]))
        k0 = (ps[0].get('seccion') or _seccion(ps[0]))[0]
        link, otras = link_de_franja(tit, ps)
        # 🔗 EL RÓTULO POR PREGUNTA, SÓLO EN LA SECCIÓN DE UN EVENTO (revisión del frente, 20/11/2026). En las de grupo —👤
        # Nombre, 🏆 Evento— cada pregunta es de su llave, hay muchos links y ningún #N: `link_de_franja()` daba «su llave»
        # y 197 de las 273 preguntas abiertas (casi todas «Nombre desconocido») ganaban una línea «🔗 su llave: ver la
        # llave ↗», contra «LA PREGUNTA, CORTA» de arriba. Ahí sólo se saca el link de la franja, que con varios era el de
        # la primera pregunta. ⚠️ Y nunca para un link que es de los mensajes del evento (`links_de_seccion()`)
        if not str(k0).startswith('ev:'):
            otras = ''
        del_ev = set(links_de_seccion(tit))
        txt, runs = con_links('▸  %s%s' % (tit, ('   ·   %s' % link) if link else ''))
        if runs:
            links.append((len(filas), 0, txt, runs))
        filas.append([txt] + [''] * (ANCHO - 1))
        # ⚡ el evento entero, cuando tiene varios nombres fuera de la Lista.
        # ⚠️ Una fila y no la franja: la franja está combinada de A a H.
        nd = [p for p in ps if p['tipo'] == 'Nombre desconocido']
        if len(nd) >= BLOQUE_MIN and str(k0).startswith('ev:'):
            b = id_bloque(k0)
            rb = respuestas.get(b)
            fila_preg.append((len(filas), {'opciones': [EN_BLOQUE, 'Dejar para después'], 'id': b}))
            filas.append(['', '⚡ Todo el evento',
                          '¿Los %d nombres de este evento que no están en la Lista son todos '
                          'gente nueva?' % len(nd),
                          ('Si alguno ya está en la Lista, contestalo en su fila: esa respuesta '
                           'manda. · %s' % ', '.join(_sin_bandera(p['detalle']) for p in nd))[:500],
                          rb[0] if rb else '', '', estados.get(b, ''), b])
        for p in ps:
            n += 1
            r = respuestas.get(p['id'])
            # la respuesta se conserva si la pregunta sigue abierta: si se
            # borrara, parecería aplicada
            fila_preg.append((len(filas), p))
            que, runs = con_links(p['que'] + (('\n🔗 %s: %s' % (otras, p['link'])) if otras and p.get('link')
                                              and p['link'] != link and p['link'] not in del_ev else ''))
            if runs:
                links.append((len(filas), 2, que, runs))
            filas.append([str(n), p['grupo'][1], que, p.get('pistas') or p['sug'],
                          r[0] if r else '', _nota(p), estados.get(p['id'], ''), p['id']])
    if not preguntas:
        filas.append(['', '', '🎉 No hay nada para decidir.'] + [''] * (ANCHO - 3))
    fila_hechas = None
    if hechas:
        filas.append([''] * ANCHO)
        fila_hechas = len(filas)
        filas.append(['✔️  Lo último que se aplicó'] + [''] * (ANCHO - 1))
        for _n, d in hechas[-8:][::-1]:
            filas.append(['', GRUPO.get(d['Tipo'], (4, d['Tipo']))[1], d['Detalle'],
                          d['Origen'], d['Resolución'], '', '✔️ aplicado', ''])
    if dry:
        print('   (simulacro) la hoja tendría %d fila(s): %d pregunta(s) en %d sección(es)'
              % (len(filas), len(preguntas), len(secs)))
        pintar.filas, pintar.links = filas, links
        return
    sid = _hoja_id(crear=True)
    # 🔴 PRIMERO SE DESCOMBINA, DESPUÉS SE ESCRIBE. Una fila que en la
    # pintada anterior era la franja de un evento está combinada de A a H,
    # y escribir en una celda combinada se traga el valor SIN ERROR: quedaba
    # el número en A y la pregunta vacía. Medido el 28/09/2026 a las 11:54
    # AM ET: entraron las 11 batallas, las secciones se corrieron, y cuatro
    # preguntas —la batalla de cuatro de MARRUECOS entre ellas— salieron en
    # blanco. El `unmergeCells` del batch de abajo llegaba tarde.
    _pedir('POST', ':batchUpdate', json={'requests': [{'unmergeCells': {'range': {
        'sheetId': sid, 'startRowIndex': 0, 'endRowIndex': 2000,
        'startColumnIndex': 0, 'endColumnIndex': 10}}}]})
    _pedir('POST', '/values/%s:clear' % requests.utils.quote("'%s'!A1:J2000" % HOJA))
    _pedir('PUT', '/values/%s?valueInputOption=RAW'
           % requests.utils.quote("'%s'!A1" % HOJA), json={'values': filas})
    fin = len(filas)

    def rango(f0, f1, c0=0, c1=ANCHO):
        return {'sheetId': sid, 'startRowIndex': f0, 'endRowIndex': f1,
                'startColumnIndex': c0, 'endColumnIndex': c1}

    def pinta(r, fmt, campos):
        return {'repeatCell': {'range': r, 'cell': {'userEnteredFormat': fmt},
                               'fields': 'userEnteredFormat(%s)' % campos}}
    reqs = [
        # lo de la corrida anterior: formato, validaciones, uniones, reglas
        {'unmergeCells': {'range': rango(0, 2000, 0, 10)}},
        {'setDataValidation': {'range': rango(FILA_CAB, 2000, 0, 10)}},
        {'repeatCell': {'range': rango(0, 2000, 0, 10), 'cell': {'userEnteredFormat': {}},
                        'fields': 'userEnteredFormat'}},
        # los links de la corrida anterior: la fila que era franja ahora
        # puede ser una pregunta
        {'updateCells': {'range': rango(0, 2000, 0, 10), 'fields': 'textFormatRuns'}},
    ]
    for k in range(_condicionales(sid) - 1, -1, -1):
        reqs.append({'deleteConditionalFormatRule': {'sheetId': sid, 'index': k}})
    reqs += [
        {'updateSheetProperties': {'properties': {
            'sheetId': sid, 'tabColorStyle': {'rgbColor': _AGUA},
            'gridProperties': {'frozenRowCount': FILA_CAB, 'hideGridlines': True}},
            'fields': 'tabColorStyle,gridProperties.frozenRowCount,gridProperties.hideGridlines'}},
        # 🔝 la franja de arriba: oscura, como el hub
        {'mergeCells': {'range': rango(0, 1), 'mergeType': 'MERGE_ALL'}},
        {'mergeCells': {'range': rango(1, 2), 'mergeType': 'MERGE_ALL'}},
        {'mergeCells': {'range': rango(2, 3), 'mergeType': 'MERGE_ALL'}},
        pinta(rango(0, 3), {'backgroundColor': _OSCURO, 'wrapStrategy': 'WRAP',
                            'verticalAlignment': 'MIDDLE', 'padding': {'left': 14, 'top': 6, 'bottom': 6},
                            'textFormat': {'foregroundColor': _BLANCO, 'fontSize': 10}},
              'backgroundColor,wrapStrategy,verticalAlignment,padding,textFormat'),
        pinta(rango(0, 1), {'textFormat': {'foregroundColor': _BLANCO, 'fontSize': 20, 'bold': True}},
              'textFormat'),
        pinta(rango(2, 3), {'textFormat': {'foregroundColor': _AGUA, 'fontSize': 11, 'bold': True}},
              'textFormat'),
        pinta(rango(3, 4), {'backgroundColor': _OSCURO}, 'backgroundColor'),
        # la cabecera de la tabla
        pinta(rango(FILA_CAB - 1, FILA_CAB), {
            'backgroundColor': {'red': .106, 'green': .169, 'blue': .157},
            'textFormat': {'foregroundColor': _BLANCO, 'bold': True, 'fontSize': 10},
            'verticalAlignment': 'MIDDLE', 'padding': {'left': 8}},
            'backgroundColor,textFormat,verticalAlignment,padding'),
        # el cuerpo: se lee de arriba abajo, con aire
        pinta(rango(FILA_CAB, fin), {'wrapStrategy': 'WRAP', 'verticalAlignment': 'TOP',
                                     'padding': {'left': 8, 'right': 8, 'top': 6, 'bottom': 6},
                                     'textFormat': {'fontSize': 10}},
              'wrapStrategy,verticalAlignment,padding,textFormat'),
        {'updateDimensionProperties': {'range': {'sheetId': sid, 'dimension': 'ROWS',
                                                 'startIndex': 0, 'endIndex': 1},
                                       'properties': {'pixelSize': 52}, 'fields': 'pixelSize'}},
        {'updateDimensionProperties': {'range': {'sheetId': sid, 'dimension': 'ROWS',
                                                 'startIndex': 3, 'endIndex': 4},
                                       'properties': {'pixelSize': 8}, 'fields': 'pixelSize'}},
    ]
    # ▸ la franja de cada evento
    for f, grupo in fila_sec:
        reqs += [
            {'mergeCells': {'range': rango(f, f + 1), 'mergeType': 'MERGE_ALL'}},
            pinta(rango(f, f + 1), {'backgroundColor': _FRANJA.get(grupo, _FRANJA['👤 Nombre']),
                                    'verticalAlignment': 'MIDDLE', 'wrapStrategy': 'CLIP',
                                    'padding': {'left': 10, 'top': 8, 'bottom': 8},
                                    'textFormat': {'bold': True, 'fontSize': 11}},
                  'backgroundColor,verticalAlignment,wrapStrategy,padding,textFormat'),
        ]
    # las preguntas: el número y el tipo, apagados; la pregunta, en negrita;
    # las pistas, en gris; y las dos columnas para escribir, amarillas
    for f, p in fila_preg:
        reqs.append({'setDataValidation': {
            'range': rango(f, f + 1, C_RESP, C_RESP + 1),
            # ⚠️ NO ESTRICTA: «Es X» con un X que no está en la lista se
            # escribe a mano, y una validación estricta lo rechazaría.
            'rule': {'condition': {'type': 'ONE_OF_LIST', 'values': [
                {'userEnteredValue': o} for o in p['opciones']]},
                'strict': False, 'showCustomUi': True}}})
    if fila_preg:
        f0, f1 = fila_preg[0][0], fila_preg[-1][0] + 1
        # ⚠️ POR TRAMO, NO DE LA PRIMERA A LA ÚLTIMA: entre medio están las
        # franjas de los eventos, y un formato de columna de f0 a f1 las
        # pisaba —la segunda franja en adelante salía gris, chica y
        # centrada—. Un tramo es una racha de preguntas seguidas.
        for a, b in tramos(f for f, _p in fila_preg):
            reqs += [
                pinta(rango(a, b, 0, 2), {'textFormat': {'foregroundColor': _GRIS, 'fontSize': 9},
                                          'horizontalAlignment': 'CENTER'},
                      'textFormat,horizontalAlignment'),
                pinta(rango(a, b, 2, 3), {'textFormat': {'bold': True, 'fontSize': 10}}, 'textFormat'),
                pinta(rango(a, b, 3, 4), {'textFormat': {'foregroundColor': _GRIS, 'fontSize': 9}},
                      'textFormat'),
                pinta(rango(a, b, C_ESTADO, C_ESTADO + 1),
                      {'textFormat': {'foregroundColor': _GRIS, 'fontSize': 9}}, 'textFormat'),
            ]
        for f, _p in fila_preg:
            reqs.append(pinta(rango(f, f + 1, C_RESP, C_NOTA + 1),
                              {'backgroundColor': _AMARILLO}, 'backgroundColor'))
            # una línea finita entre pregunta y pregunta, sin la cuadrícula
            reqs.append({'updateBorders': {'range': rango(f, f + 1),
                                           'bottom': {'style': 'SOLID', 'colorStyle': {
                                               'rgbColor': {'red': .9, 'green': .91, 'blue': .91}}}}})
        # ✅ la fila contestada, verde; ⚠️ la que no se entendió, roja
        reqs += [
            {'addConditionalFormatRule': {'index': 0, 'rule': {
                'ranges': [rango(f0, f1)],
                'booleanRule': {'condition': {'type': 'CUSTOM_FORMULA', 'values': [
                    {'userEnteredValue': '=AND($H%d<>"",$E%d<>"")' % (f0 + 1, f0 + 1)}]},
                    'format': {'backgroundColor': _VERDE}}}}},
            {'addConditionalFormatRule': {'index': 0, 'rule': {
                'ranges': [rango(f0, f1)],
                'booleanRule': {'condition': {'type': 'CUSTOM_FORMULA', 'values': [
                    {'userEnteredValue': '=LEFT($G%d,1)="⚠"' % (f0 + 1)}]},
                    'format': {'backgroundColor': _ROJO}}}}},
        ]
    if fila_hechas is not None:
        reqs += [
            {'mergeCells': {'range': rango(fila_hechas, fila_hechas + 1), 'mergeType': 'MERGE_ALL'}},
            pinta(rango(fila_hechas, fila_hechas + 1), {
                'backgroundColor': {'red': .93, 'green': .94, 'blue': .94},
                'textFormat': {'bold': True, 'fontSize': 10, 'foregroundColor': _GRIS},
                'padding': {'left': 10, 'top': 6, 'bottom': 6}},
                'backgroundColor,textFormat,padding'),
            pinta(rango(fila_hechas + 1, fin), {'textFormat': {'foregroundColor': _GRIS, 'fontSize': 9}},
                  'textFormat'),
        ]
    # 🔗 los links, al final: van sobre el texto ya escrito y ya formateado.
    # El tramo del link lleva su color; el que sigue vuelve al de la celda.
    for f, c, txt, runs in links:
        tr = []
        for a, b, url in runs:
            tr.append({'startIndex': a, 'format': {
                'link': {'uri': url}, 'underline': True, 'bold': True,
                'foregroundColor': {'red': .02, 'green': .45, 'blue': .38}}})
            if b < _u16(txt):
                tr.append({'startIndex': b, 'format': {}})
        reqs.append({'updateCells': {
            'range': rango(f, f + 1, c, c + 1),
            'rows': [{'values': [{'userEnteredValue': {'stringValue': txt},
                                  'textFormatRuns': tr}]}],
            'fields': 'userEnteredValue,textFormatRuns'}})
    for k, ancho in enumerate((34, 92, 420, 300, 230, 200, 170, 60)):
        reqs.append({'updateDimensionProperties': {
            'range': {'sheetId': sid, 'dimension': 'COLUMNS', 'startIndex': k, 'endIndex': k + 1},
            'properties': {'pixelSize': ancho, 'hiddenByUser': k == C_ID},
            'fields': 'pixelSize,hiddenByUser'}})
    # 🔴 LO QUE NO ES PARA ESCRIBIR, AVISA SI SE ESCRIBE. Protección con
    # aviso —no bloquea: la hoja es de Dlx—: quien edite fuera de RESPUESTA
    # o NOTA ve que eso lo rehace el ciclo. La de la corrida anterior se
    # saca antes, o se apilan.
    for pr in _protecciones(sid):
        reqs.append({'deleteProtectedRange': {'protectedRangeId': pr}})
    reqs.append({'addProtectedRange': {'protectedRange': {
        'range': {'sheetId': sid},
        'description': PROTECCION,
        'warningOnly': True,
        'unprotectedRanges': [rango(f, f + 1, C_RESP, C_NOTA + 1) for f, _p in fila_preg][:200]
        or [rango(FILA_CAB, FILA_CAB + 1, C_RESP, C_NOTA + 1)]}}})
    _pedir('POST', ':batchUpdate', json={'requests': reqs})
    print('   ✅ `%s`: %d pregunta(s) en %d sección(es)' % (HOJA, len(preguntas), len(secs)))


#: 🙈 los días que una batalla o una llave sin campeón le tocan al organizador (`bot/finales.py`) antes que a Dlx
DIAS_ORGANIZADOR = 2
#: los días que un nombre desconocido con un parecido en la Lista se le muestra a Dlx. 🐣 Desde que NACE LA PREGUNTA, no
#: sólo desde el evento (19/11/2026): ver `nacidas()`
DIAS_PARECIDO = 7


def _hoy_et():
    """Hoy, en hora del este (`datetime.date`): el día que queda escrito. Nunca UTC (Dlx, 24/09/2026)."""
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo('America/New_York')).date()
    except Exception:                                    # noqa: BLE001
        return (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=5)).date()


def nacidas(preguntas, dry=True, hoy=None):
    """🐣 `{id: datetime.date | None}`: el día que ✅ Decidir vio cada pregunta abierta por primera vez, para que los
    `DIAS_PARECIDO` de `para_dlx()` cuenten desde ahí y no sólo desde el evento (la auditoría de los lectores, punto 8,
    19/11/2026).

    🔴 UNA PREGUNTA QUE NACE TARDE NACÍA VENCIDA, Y DLX NO LA VEÍA NI UN DÍA. SIX SEVEN STYLE (DDS, 27/10, #582) entró
    al ciclo el 09/11, trece días después de jugarse: «¿Quién es botrax?» —el campeón, 7.500, que es BTRX escrito
    distinto— ya tenía el evento a más de 7 días el día que apareció. Igual «bastty» (#616, 28/10, cargado el 12/11) y
    «NOON» (#400, 04/10): el evento se cargó al otro día, pero el lector empezó a leer «NOON» en vez de Noone el 06/11.

    Vive en `SOLAS` (`decidir_solas.json`, que el ciclo ya guarda), bajo «nacidas»: `{id: 'AAAA-MM-DD'}`, en hora del
    este. Sólo las abiertas: la que se cierra se olvida, y si alguien la reabre nace de nuevo.

    ⚠️ LAS QUE YA ESTABAN ABIERTAS LA PRIMERA VEZ QUEDAN CON `''` y cuentan desde su evento, como antes: si nacieran
    todas ese día, Dlx vería de golpe, durante una semana, todos los parecidos viejos —lo contrario de «sólo cosas muy
    raras» (12/10)—. ⚠️ Y LO QUE SUMA, SABIDO: medido por la revisión del 20/11 sobre el historial de git de
    `t1_pendientes.json` (107 commits, del 11/11 al 19/11), 21 «¿quién es?» con parecido nacieron con su evento a más de
    7 días, unos 2,6 por día: entre 15 y 20 de más a la vez, sobre los 100 que Dlx ve. Llegan en ráfagas cuando el lector
    cambia (10 el 12/11, entre ellos DANU, KUN, NIT NATION y PIPA del #602, de 33 días), y se repiten los que cambian de
    bandera de broma («Mr still ballin 🇳🇴» y «Mr Still Billin 🇧🇻»). Se aceptó así; si molesta, que nazca de nuevo sólo
    la que trae un `parecido` o un match nuevo, y no cualquiera que se reabre. ⚠️ En seco no escribe: lo nuevo nace hoy
    sólo en memoria. ⚠️ Y una corrida sin preguntas no borra
    lo anotado: con `Pendientes` vacío por un error, la siguiente las haría nacer todas de nuevo."""
    hoy = hoy or _hoy_et()
    d = _solas_d()
    previas = d.get('nacidas')
    ids = [p['id'] for p in preguntas if p.get('id')]
    if not ids:
        nuevas = dict(previas or {})
    elif previas is None:
        nuevas = {i: '' for i in ids}
    else:
        nuevas = {i: previas.get(i, hoy.isoformat()) for i in ids}
    if not dry and nuevas != previas:
        d['nacidas'] = nuevas
        _guardar_solas(d)
    out = {}
    for i, v in nuevas.items():
        try:
            out[i] = datetime.date.fromisoformat(v) if v else None
        except ValueError:
            out[i] = None
    return out


def _dia_de_pregunta(p, eventos):
    """El día del evento de una pregunta (`datetime.date`), o `None`: del número de evento o de su detalle."""
    ev = eventos.get(_num_evento(p)) or ()
    f = ev[2] if len(ev) > 2 else ''
    if not f:
        partes = [x.strip() for x in str(p.get('detalle') or '').split(' · ')]
        f = next((x for x in partes if re.match(r'^\d{1,2}/\d{1,2}$', x)), '')
    m = re.match(r'^(\d{1,2})/(\d{1,2})$', f or '')
    if not m:
        return None
    hoy = datetime.date.today()
    try:
        d = datetime.date(hoy.year, int(m.group(2)), int(m.group(1)))
    except ValueError:
        return None
    return d if d <= hoy + datetime.timedelta(days=1) else datetime.date(hoy.year - 1, d.month, d.day)


#: ⏳ a los 28 días, un «¿quién es?» cuya única pista es que hay cuentas que se llaman así (nadie se anotó con ese nombre, la
#: llave no lo une a nadie) deja de mostrársele a Dlx (19/12/2026: «sólo si la IA no está segura quede para una persona»).
#: NO SE CIERRA: sigue en `Pendientes`, conserva sus puntos con su nombre, y si un día su cuenta aparece se une sola
#:
#: ✅ PRENDIDA (Dlx, 19/12/2026, a «¿escondo los «¿quién es?» de más de 28 días sin otra prueba?»: «sí»). Medido ese día: 13 menos
SIN_PRUEBA_FUERA = True
DIAS_SIN_PRUEBA = 28


def sin_prueba_vieja(p, dia, nacio, fuente, hoy):
    """⏳ ¿Ese «¿quién es?» lleva `DIAS_SIN_PRUEBA` días —desde el evento y desde que nació— sin más prueba que el nombre?"""
    return bool(dia and (hoy - dia).days >= DIAS_SIN_PRUEBA and not (nacio and (hoy - nacio).days < DIAS_SIN_PRUEBA)
                and fuente == 'Discord' and not p.get('_insc'))


#: 🏟️ ¿la «¿quién es?» cuya ÚNICA cuenta no está en el servidor del evento va sólo al staff de ese servidor? (la auditoría
#: de los lectores, punto 29, 19/11/2026). `False` se la vuelve a mostrar a Dlx, como antes. Ver `cuenta_fuera()`.
#: 🔴 APAGADA HASTA QUE DLX DIGA (revisión del punto 29, 20/11/2026): esconderle preguntas es cambiar lo que Dlx ve, y
#: el informe se lo dejaba a él («¿Las saco de tu lista y las dejo sólo para el staff de cada servidor?»), igual que los
#: puntos 8 y 9 dejaron apagadas sus reglas. El código y el self-check prueban las dos posiciones
SOLO_STAFF_FUERA = False


def cuenta_fuera(p, eventos, ids=None, fuente=None):
    """🏟️ El servidor del evento si la ÚNICA cuenta que `_cuenta_de()` le da a este «¿quién es?» es una que
    `por_discord()` descarta por no estar en ese servidor; `''` si no.

    🔴 ALTER 🇨🇱 (#414, FFA, 06/10): *«En Discord hay una cuenta con ese nombre, que no está en la Lista, y esa cuenta no
    está en el servidor de FFA»*. `por_discord()` no la usa —quien jugó un evento de FFA está en FFA—, pero `para_dlx()`
    la contaba como «una cuenta que no se pudo confirmar sola» y se la mostraba a Dlx. Así no se resuelve nunca: el bot no
    la une, y Dlx tampoco sabe quién es. Medido el 19/11/2026 sobre la hoja de las 10 PM: 16 nombres con esa pista, y 12
    sin nada más —ni parecido reciente, ni inscripción—, de 19 a 57 días (Steven, ALTER, LKS, PETER, Cody, MATUK, Zack,
    FABRI, Isabella, ZBK, Manolito y PIPA).

    Sólo lo que `por_discord()` descarta por el servidor, y de eso, sólo lo que no tiene otra prueba que el nombre:
      · UNA cuenta. Con dos o más, `por_discord()` ni llega a mirar el servidor —no se elige— y las pistas no dicen si
        están ahí: «LUIS» (#557) o «MANU» (#602) siguen como hasta hoy;
      · que salió SÓLO POR EL NOMBRE (`Discord`): la inscripción, el podio y la llave valen aunque la cuenta no esté (se
        anotó ahí, la mencionó el organizador), y la de la llamada se vio en ese servidor aunque el caché no lo diga;
      · 🪪 que NO ES DE ALGUIEN DE LA LISTA (revisión del punto 29, 20/11/2026): si lo es, la pregunta ofrece «Es X» y
        Dlx sí tiene a quién elegir —la forma de LOKILLO (#654, LKR, 17/11), que contestó—;
      · y que no está en el servidor de NINGUNO de los eventos de la pregunta (revisión del punto 29: se miraba sólo el
        primero, y BENJI —#512 FFA y #580 DDS— o Mato 🇧🇴 —#520 FDS y #578 DDS— se iban al staff del primero aunque la
        cuenta estuviera en el del segundo), sabiendo cuáles son: sin el servidor del evento no se afirma nada.

    ⚠️ ES LA CONDICIÓN DE `por_discord()`, NO LA DE LA PISTA: `_en_discord()` escribe «no está en el servidor de FFA» sólo
    si la cuenta está en ALGÚN servidor de la Liga; esto devuelve el servidor también si no está en ninguno (que en el
    caché de apodos no pasa: los nombres y los servidores se escriben juntos).
    """
    if p.get('tipo') != 'Nombre desconocido':
        return ''
    if ids is None:
        ids, fuente = _cuenta_de(p, eventos)
    if len(ids or ()) != 1 or fuente != 'Discord':
        return ''
    if str(ids[0]) in _lista_por_id():
        return ''
    svs_ev = [((eventos.get(n) or ()) + ('', ''))[1] for n in _nums(p)]
    sv = svs_ev[0] if svs_ev else ''
    donde = _servidores_de(ids[0], _datos('servidores_de') or {})
    if not sv or any(s in donde for s in svs_ev if s):
        return ''
    return sv


def solo_staff(preguntas, vistas, eventos):
    """🏟️ Las «¿quién es?» que `para_dlx()` no le muestra a Dlx SÓLO porque su única cuenta está fuera del servidor
    (`cuenta_fuera()`). No se cierran ni se interpretan: van al panel «¿quién es?» del staff de ese servidor —el dueño
    del servidor y el equipo que él sumó (`sociosDe`), y Dlx desde el panel de cada servidor—, que Dlx aprobó el 16/11/2026
    (5.83, *«Me gustan todas»*; `socioStaff()` de bot/avisos.js), con `staff` en `para_web()` para que el Dashboard de
    Dlx no las cuente. Ahí van primero, antes que las demás de ese servidor: el panel muestra 40.

    🔑 EL STAFF ES QUIEN PUEDE SABERLO. Dlx, 12/10/2026: *«la idea es que la gran mayoría lo soluciones tú, y ahora con
    los organizadores»*. Quién era ALTER en la llave de FFA lo sabe quien la armó, no quien mira la Lista. Lo que el
    staff contesta vuelve por el mismo camino que el Dashboard y se aplica igual (`_respuestas()`, `aplicar()`)."""
    if not SOLO_STAFF_FUERA:
        return []
    ya = {p.get('id') for p in vistas}
    return [p for p in preguntas if p.get('id') not in ya and cuenta_fuera(p, eventos)]


def _parecido_a_la_vista(p, eventos):
    """🔁 ¿Es un «¿quién es?» con la prueba de `_parecio_de()`, mientras la regla esté apagada (`PARECIDO_SOLO`)? Ésas
    se le muestran a Dlx SIN MIRAR LA FECHA (revisión del punto 8, 20/11/2026).

    🔴 SIN ESTO LA PISTA NO LA VEÍA NADIE. Las tres que motivaron la regla son viejas —«botrax» (#582, 27/10), «bastty»
    (#616, 28/10) y «NOON🇵🇪» (#400, 04/10)— y nacieron antes que `nacidas()`, así que cuentan desde su evento y
    `para_dlx()` las escondía: medido el 20/11, 100 de 273 a la vista y ninguna de las tres. El comentario de
    `PARECIDO_SOLO` prometía «Dlx contesta con un toque», y los 17.500 sólo le llegaban por el informe de la auditoría.
    Son cosas muy raras con la respuesta lista, que es lo que Dlx pidió ver (12/10). Con la regla encendida se unen
    solas y esto no hace falta."""
    if PARECIDO_SOLO or p.get('tipo') != 'Nombre desconocido':
        return False
    try:
        import construir_akas as AK
        if not _AKAS:
            _AKAS.append(AK.cargar() or {})
        return bool(_parecio_de(p, eventos, _datos('padron') or [], _AKAS[0]))
    except Exception:                                    # noqa: BLE001
        return False


def para_dlx(preguntas, eventos, respuestas=None, hoy=None, nacidas=None):
    """🙈 LO QUE ✅ DECIDIR LE MUESTRA A DLX: sólo lo que de verdad necesita su decisión.

    Dlx, 12/10/2026: *«esa página hasta ahora sólo la he visto 2 veces desde que se creó… sólo cosas muy raras que no se
    entiendan aparezcan ahí… no que yo entre y vea 104 cosas pendientes. La idea es que la gran mayoría lo soluciones
    tú, y ahora con los organizadores»*. Medido ese día: 115 preguntas abiertas, y 43 eran nombres que nadie tiene en
    Discord ni se parecen a nadie de la Lista —no hay a quién elegir—.

    · NOMBRE DESCONOCIDO: sólo si hay cuentas que no se pudieron confirmar solas (`_cuenta_de()`), o si se parece a
      alguien de la Lista y el evento —o la pregunta (`nacidas`, ver `nacidas()`)— es de los últimos `DIAS_PARECIDO`
      días. Sin nada de eso, Dlx tampoco sabe quién es: queda en `Pendientes` y se cierra sola si algún día resuelve
      (`pendientes.barrer()`). 🔁 Con la prueba de `_parecio_de()` y la regla apagada, se ve siempre
      (`_parecido_a_la_vista()`). 🏟️ La única cuenta que no está en el servidor del evento no es alguien a quien elegir: ésas
      van al staff de ese servidor (`cuenta_fuera()`, `solo_staff()`), salvo que se haya anotado alguna cuenta con ese
      nombre para el evento.
    · BATALLA SIN GANADOR y BRACKET INCOMPLETO: los primeros `DIAS_ORGANIZADOR` días son del organizador, que tiene la
      pregunta con botones (`bot/finales.py`).
    · Lo demás —altas dudosas, eventos dudosos, alias, conflictos—, siempre: eso sí es raro.
    · Y lo que Dlx ya contestó en la hoja no se esconde nunca, o la respuesta se perdería.

    ⚠️ NO CIERRA NADA: sólo decide qué se pinta. Todo sigue en `Pendientes`."""
    hoy = hoy or _hoy_et()
    out = []
    for p in preguntas:
        if respuestas and p.get('id') in respuestas:
            out.append(p)
            continue
        t, d = p.get('tipo'), _dia_de_pregunta(p, eventos)
        if t == 'Nombre desconocido':
            ids, _f = _cuenta_de(p, eventos)
            # 🏟️ la única cuenta, fuera del servidor del evento: no hay a quién elegir, y va al staff (`solo_staff()`).
            # ⚠️ SALVO QUE UNA CUENTA SE HAYA ANOTADO ASÍ PARA ESE EVENTO (`_insc`): «PHOBOS 🇲🇽» (#610, FFA, 11/11) lo
            # escribió @fobosrap17, que el índice de inscripciones descarta («Phobia» una vez) y la pregunta ofrece como
            # «Es la cuenta @fobosrap17». Ésa sí es alguien a quien elegir, y escondida se perdía
            if SOLO_STAFF_FUERA and ids and not p.get('_insc') and cuenta_fuera(p, eventos, ids, _f):
                ids = []
            # 🐣 desde el evento O desde que nació la pregunta: la llave que entra tarde no nace vencida (`nacidas()`)
            reciente = any(x is not None and (hoy - x).days <= DIAS_PARECIDO
                           for x in (d, (nacidas or {}).get(p.get('id'))))
            if not ids and not (p.get('match') and reciente) and not _parecido_a_la_vista(p, eventos):
                continue
            if (SIN_PRUEBA_FUERA and sin_prueba_vieja(p, d, (nacidas or {}).get(p.get('id')), _f, hoy)
                    and not _parecido_a_la_vista(p, eventos)):
                continue
        elif t in ('Batalla sin ganador', 'Bracket incompleto'):
            if d is not None and (hoy - d).days < DIAS_ORGANIZADOR:
                continue
        out.append(p)
    return out


def correr(dry=True):
    abiertas, repetidas, hechas = _abiertas_de_pendientes()
    eventos = _eventos()
    preguntas = armar(ligas_al_dia(abiertas), eventos)
    respuestas = _respuestas()
    print('\n══ ✅ DECIDIR ══\n')
    print('   %d pregunta(s) abierta(s) · %d fila(s) repetida(s) en '
          '`Pendientes`' % (len(preguntas), len(repetidas)))
    # ↩️ LO QUE DLX DESHIZO EN EL DASHBOARD, ANTES QUE NADA: vuelve a ✅ Decidir y la regla no se le aplica más
    try:
        dsh = deshacer(deshacer_web(), dry=dry)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude deshacer lo pedido (%s)' % str(e)[:80])
        dsh = []
    if dsh and not dry:
        abiertas, repetidas, hechas = _abiertas_de_pendientes()
        preguntas = armar(ligas_al_dia(abiertas), eventos)
    # 🎭 Y LO QUE EL DISFRAZ ESCRIBIÓ Y DLX DESMINTIÓ DESPUÉS: un «no es» suyo o un «Deshacer» (`retirar_disfraz()`)
    try:
        retirar_disfraz(dry=dry)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar lo que escribió el disfraz (%s)' % str(e)[:80])
    # ♻️ Y LO QUE OTRA CORRIDA DEJÓ A MEDIAS (escrito afuera y sin cerrar): ver `recuperar_pendientes()`. ⚠️ Con lo que
    # Dlx contestó: su respuesta manda sobre la de la regla
    try:
        rec = recuperar_pendientes(preguntas, dry=dry, respuestas=repartir(preguntas, respuestas), hechas=hechas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar lo que quedó a medias (%s)' % str(e)[:80])
        rec = set()
    # 🤖 LAS REGLAS QUE DLX APROBÓ EL 13/10/2026: ver `reglas()`. ⚠️ Ninguna toca lo que Dlx ya contestó, tampoco con
    # «⚡ Todo el evento» (`repartir()`)
    contestadas = repartir(preguntas, respuestas)
    try:
        rr = reglas([p for p in preguntas if p['id'] not in contestadas], eventos, dry=dry, todas=preguntas,
                    hechas_dlx=hechas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude correr las reglas (%s)' % str(e)[:80])
        rr = set()
    preguntas = [p for p in preguntas if p['id'] not in rr]
    # 🤖 Y LO QUE TRAE PRUEBAS DE `bot/decidir_ia.py` (19/12/2026): ver `aplicar_propuestas()`
    try:
        rr |= aplicar_propuestas([p for p in preguntas if p['id'] not in contestadas], dry=dry)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude aplicar las propuestas (%s)' % str(e)[:80])
    preguntas = [p for p in preguntas if p['id'] not in rr]
    # 🔑 PRIMERO LO QUE SE CONTESTA SOLO CON DISCORD: ver `por_discord()`
    try:
        solas = por_discord(preguntas, respuestas, eventos, dry=dry)
    except Exception as e:                               # noqa: BLE001
        # ⚠️ NO FRENA ✅ DECIDIR: si falla, las preguntas quedan para Dlx
        print('   ⚠️ no pude resolver con Discord (%s)' % str(e)[:80])
        solas = set()
    preguntas = [p for p in preguntas if p['id'] not in solas]
    # 🔤 Y EL TIPEO OBVIO DE ALGUIEN DE LA LISTA: ver `tipeos()`
    try:
        tip = tipeos(preguntas, respuestas, eventos, dry=dry)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar los tipeos (%s)' % str(e)[:80])
        tip = set()
    if tip:
        preguntas = [p for p in preguntas if p['id'] not in tip]
        solas = set(solas) | tip
    # 👥 Y LA CUENTA QUE JUEGA CON DOS NOMBRES: ver `una_cuenta_dos_nombres()`. Lo que pregunta aparece la próxima vez
    try:
        una_cuenta_dos_nombres(dry=dry, preguntas=preguntas, respuestas=contestadas, hechas=hechas)
    except Exception as e:                               # noqa: BLE001
        # ⚠️ NO FRENA ✅ DECIDIR, como `por_discord()`
        print('   ⚠️ no pude revisar las cuentas con dos nombres (%s)' % str(e)[:80])
    # 👥 Y LA PERSONA CON DOS CUENTAS: ver `dos_cuentas()`. Sólo pregunta
    try:
        dos_cuentas_corrida(dry=dry, preguntas=preguntas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar las personas con dos cuentas (%s)' % str(e)[:80])
    # 👯 Y EL MISMO EVENTO CARGADO DOS VECES: ver `duplicados_corrida()`. Sólo pregunta
    try:
        duplicados_corrida(dry=dry, preguntas=preguntas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar los eventos repetidos (%s)' % str(e)[:80])
    # 🏆 Y LAS LIGAS QUE PARARON: ver `ligas_terminadas()`. Sólo pregunta
    try:
        ligas_terminadas(dry=dry, preguntas=preguntas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar las ligas que pararon (%s)' % str(e)[:80])
    # 📋 Y LA TABLA DE UNA LIGA QUE LA IA LEYÓ CON DUDAS: ver `tablas_de_liga()`. Sólo pregunta
    try:
        tablas_de_liga(dry=dry, preguntas=preguntas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar las tablas de las ligas (%s)' % str(e)[:80])
    # 🪞 Y LA BATALLA DE LIGA DE ALGUIEN CONTRA SÍ MISMO, que la tabla deja afuera: ver `ligas_contra_si()`. Sólo pregunta
    try:
        ligas_contra_si(dry=dry, preguntas=preguntas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude revisar las batallas de liga contra sí mismo (%s)' % str(e)[:80])
    # 🧹 Y LO QUE TIENE RESPUESTA SEGURA SIN PREGUNTAR: ver `cierres_solos()`. Sin lo que ya contestó R2 en esta corrida
    ya_solas = {x['p']['id'] for x in _SOLAS}
    try:
        cerradas = cierres_solos([p for p in preguntas if p['id'] not in contestadas and p['id'] not in ya_solas],
                                 dry=dry)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude cerrar lo seguro (%s)' % str(e)[:80])
        cerradas = {}
    if cerradas:
        preguntas = [p for p in preguntas if p['id'] not in cerradas]
    # 🤖 Y TODO LO QUE SE RESOLVIÓ SOLO, EN UNA ESCRITURA: `Pendientes`, y la lista para el Dashboard (`flush_solas()`)
    preguntas = [p for p in preguntas if p['id'] not in {x['p']['id'] for x in _SOLAS}]
    try:
        solas_n = flush_solas(dry=dry)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude cerrar lo resuelto solo (%s)' % str(e)[:80])
        solas_n = set()
    # ⚡ lo que se contestó para el evento entero, a cada nombre sin respuesta
    respuestas = repartir(preguntas, respuestas)
    estados = aplicar(preguntas, respuestas, repetidas, dry=dry)
    if (solas or cerradas or solas_n or rr or dsh or rec) and not dry:
        aplicar.hubo = True
    # lo que se acaba de cerrar ya no se pregunta. ⚠️ Y SI NO SE CERRÓ NADA
    # NO SE RELEE: dos lecturas menos en cada corrida, que es la mayoría.
    if not dry and getattr(aplicar, 'hubo', True):
        abiertas, repetidas, hechas = _abiertas_de_pendientes()
        preguntas = armar(ligas_al_dia(abiertas), eventos)
    # 🙈 y a Dlx, sólo lo que necesita su decisión (`para_dlx()`), con el día que nació cada pregunta (`nacidas()`)
    antes = len(preguntas)
    try:
        nac = nacidas(preguntas, dry=dry)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude anotar cuándo nació cada pregunta (%s)' % str(e)[:80])
        nac = {}
    todas = preguntas
    preguntas = para_dlx(preguntas, eventos, respuestas, nacidas=nac)
    # 🏟️ y las que van sólo al staff de su servidor: su única cuenta no está ahí (`solo_staff()`)
    try:
        staff = solo_staff(todas, preguntas, eventos)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude separar las del staff (%s)' % str(e)[:80])
        staff = []
    print('   🙈 %d de %d pregunta(s) se le muestran a Dlx: lo demás espera al organizador o no tiene a quién elegir%s'
          % (len(preguntas), antes, ' · %d sólo al staff de su servidor (su única cuenta no está ahí)' % len(staff)
             if staff else ''))
    # 🌐 y las mismas, al Dashboard (pestaña «Decisiones»): ver `para_web()`
    if not dry:
        publicar_web(preguntas, staff=staff)
    pintar(preguntas, estados, respuestas, hechas, dry=dry)
    return 0


def _self_check():
    global SIN_RED
    print('\n  decidir.py — self-check\n')
    mal = 0
    # la llamada vive en KV: el self-check no la pide (ver `_llamada()`)
    SIN_RED = True

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('✅' if cond else '🔴', que))
    # 📝 los anotados que no jugaron, de la foto del evento (17/11/2026)
    _DATOS['gente_eventos'] = {'901': {'ins': [{'t': 'Park-Ji Sung 🇰🇷', 'cuenta': '999000111', 'es': ''},
                                              {'t': 'Tam', 'cuenta': '', 'es': 'Tam', 'por': 'nombre'}]}}
    _sj = _anotados_sin_jugar('901')
    ok(_sj[0] and _sj[0][0][0] == 'Park-Ji Sung 🇰🇷' and len(_sj[0]) == 1 and _anotados_sin_jugar('1') == ([], 0),
       'los anotados que no aparecen en la llave, de datos/gente_eventos.json; quien jugó no sale; sin foto, nada')
    _DATOS['inscritos_hist'] = {'filas': [['m1', 'FFA', '555', 'parkjisung', 'kr'], ['m2', 'SR', '555', 'parkjisung', ''],
                                          ['m3', 'FFA', '666', 'otro', '']]}
    _DATOS.pop('hist_idx', None)
    ok(_historial_de_nombre('parkjisung') == {'555': (2, {'FFA', 'SR'})} and _historial_de_nombre('nadie') == {},
       'el historial de un nombre: qué cuenta lo escribió, cuántas veces y en qué servidores')
    _DATOS.pop('inscritos_hist', None)
    # 👯 la misma batalla con el equipo escrito distinto es la misma pregunta (FVS MATHIAS CUP SOCOPO, #771)
    _b_soc = {'x|FVS|08/12|cuartos|dios|prosuycolesitoybloody': {
        'ganador': 'Prosu y colesito y bloody', 'batalla': 'X · FVS · 08/12 · cuartos · Prosu y colesito y bloody 🆚 Dios 🇲🇽'}}
    _d_soc = lambda *l: (_del_equipo_escrito_distinto(detalle_batalla('X', 'FVS', '08/12', 'cuartos', l), _b_soc)      # noqa: E731
                         or {}).get('ganador')
    ok(_d_soc('Prosu + colesito + bloody', 'Dios') == 'Prosu + colesito + bloody' and _d_soc('Prosu + colesito', 'Dios') is None
       and _d_soc('Prosu', 'Dios') is None,
       '«Prosu + colesito + bloody 🆚 Dios» ya estaba contestada como «Prosu y colesito y bloody»; con otra gente, no')
    # 🚩🎮 lo decidido por evento (01/12/2026): `quien` con bandera sólo si hace falta, y los pokémon de una ronda
    global _decisiones
    _dec_antes = _decisiones
    try:
        _decisiones = lambda: {'quien': {'qcyo rapeen 17 · FFA · 23/11 · Funk🇦🇷': {'es': 'Provenza'},  # noqa: E731
                                         'qcyo rapeen 17 · FFA · 23/11 · Funk🇻🇪': {'es': 'Tenor'},
                                         'IDS V.2 · URBF · 12/10 · Agus 🇦🇷': {'es': 'AGUSTÍN51K'}},
                               'pokemon': {'KISS OF SHINIGAMI · FFA · 13/11 · final': {'nombres': ['Nacho', '7']}}}
        ok(quien_en_evento('qcyo rapeen 17', 'FFA', '23/11') == {'funk|🇦🇷': 'Provenza', 'funk|🇻🇪': 'Tenor'}
           and quien_en_evento('IDS V.2', 'URBF', '12/10') == {'agus': 'AGUSTÍN51K'},
           '«quien»: dos decisiones con el mismo nombre y otra bandera llevan la bandera en la clave; una sola, la de '
           'siempre (vale aunque la llave lo escriba sin bandera)')
        ok(pokemones_decididos('KISS OF SHINIGAMI', 'FFA', '13/11') == {'final': ['Nacho', '7']}
           and pokemones_decididos('KISS OF SHINIGAMI', 'FFA', '14/11') == {},
           '«pokemon»: los refuerzos de una ronda de ESE evento, y de ningún otro')
    finally:
        _decisiones = _dec_antes
    _DATOS.pop('hist_idx', None)
    _DATOS.pop('gente_eventos', None)

    ab = [(2, {'Tipo': 'Nombre desconocido', 'Origen': 'evento #350',
               'Detalle': 'JAHNO 🇦🇷', 'Posible match': 'Juano',
               'Estado': 'Pendiente'}),
          (3, {'Tipo': 'Nombre desconocido', 'Origen': 'evento #350',
               'Detalle': 'JAHNO 🇦🇷', 'Posible match': 'Juano',
               'Estado': 'Pendiente'}),
          (4, {'Tipo': 'Bracket incompleto', 'Origen': 'llaves de Discord',
               'Detalle': '(sin titulo) · FFA · 23/09', 'Posible match': 'x',
               'Estado': 'Pendiente'}),
          (5, {'Tipo': 'Evento dudoso', 'Origen': 'llaves de Discord',
               'Detalle': 'COPA X · FFA · 24/09',
               'Posible match': 'es una llave rumbo al Interserver. NO se sumó nada.',
               'Estado': 'Pendiente'})]
    ps = armar(ab, {'350': ('DESGRACIAS EN TOKYO VOL.10', 'FFA', '23/09')})
    _lk = 'https://discord.com/channels/1/2/3'
    dud = armar([(9, {'Tipo': 'Evento dudoso', 'Origen': 'llaves de Discord',
                      'Detalle': 'COPA Y · FFA · 24/09',
                      'Posible match': 'es una llave rumbo al Interserver. NO se sumó nada. · ' + _lk,
                      'Estado': 'Pendiente'})])[0]
    ok(dud['link'] == _lk and _lk not in dud['que'] and _lk not in dud['pistas'],
       'el link a la llave queda aparte: va una vez, en la franja del evento')
    pintar([dud], {}, {}, [], dry=True)
    ok(not any(_lk in str(c) for f in pintar.filas for c in f)
       and [u for _f, _c, _t, rs in pintar.links for _a, _b, u in rs] == [_lk]
       and any('ver la llave ↗' in t for _f, _c, t, _r in pintar.links),
       'y la franja lo trae, una vez y como link: «ver la llave ↗»')
    _t, _r = con_links('La que tiene: https://discord.com/users/146\nLa otra: https://discord.com/users/821')
    ok(_t == 'La que tiene: perfil ↗\nLa otra: perfil ↗'
       and [u for _a, _b, u in _r] == ['https://discord.com/users/146', 'https://discord.com/users/821']
       and _t.encode('utf-16-le')[2 * _r[0][0]:2 * _r[0][1]].decode('utf-16-le') == 'perfil ↗',
       'los perfiles, como links cortos, con los índices en UTF-16')
    _t, _r = con_links('▸  🐍 SNAKE · https://discord.com/channels/1/2/3')
    ok(_t.encode('utf-16-le')[2 * _r[0][0]:2 * _r[0][1]].decode('utf-16-le') == 'ver la llave ↗',
       'un emoji antes del link no corre el tramo')
    ok(tramos([7, 3, 4, 5, 8]) == [(3, 6), (7, 9)] and tramos([]) == [],
       'el formato de las preguntas va por tramo: no pisa las franjas de en medio')
    ok(_lk not in dud['match'], 'y el motivo queda sin el link')
    ok(len(ps) == 3, 'las dos filas de JAHNO son UNA pregunta')
    ok(ps[0]['grupo'][1] == '🏆 Evento', 'los eventos van primero')
    jahno = next(p for p in ps if p['tipo'] == 'Nombre desconocido')
    ok(jahno['filas'] == [2, 3], 'y contestarla cierra las dos filas')
    ok('DESGRACIAS EN TOKYO VOL.10' in jahno['donde'],
       'el evento se dice por su nombre, no por el número')
    # 🔑 R16: JAHNO y Juano son dos personas (Dlx, 24/09/2026, en `no_confundir`): la sugerencia no se ofrece
    ok(jahno['opciones'][-2:] == [NUEVO, TROLL]
       and ('Es Juano' in jahno['opciones']) != _son_distintos_de(jahno['detalle'])('Juano'),
       'la sugerencia es una opción, salvo la que Dlx marcó como otra persona (R16: JAHNO no es Juano)')
    ok(interpretar(jahno, TROLL) == ('troll', jahno['detalle'].replace('🇦🇷', '').strip()),
       '«Es un troll» es troll')
    ok(interpretar(jahno, TROLL)[0] != 'alias',
       'y no se lee como «alias de "un troll"»')

    # 🔴 LO QUE DLX VIO LA PRIMERA VEZ QUE LA USÓ (24/09/2026)
    nd = 'Nombre desconocido'
    filas = [(10, {'Tipo': nd, 'Detalle': 'MAU KC 🇨🇴', 'Origen': 'evento #350'}),
             (11, {'Tipo': nd, 'Detalle': 'Mau Kc 🇨🇴', 'Origen': 'evento #354'}),
             (12, {'Tipo': nd, 'Detalle': 'Volk 🇲🇽', 'Origen': 'evento #352'}),
             (13, {'Tipo': nd, 'Detalle': 'volk 🇨🇴', 'Origen': 'evento #353'}),
             (14, {'Tipo': nd, 'Detalle': 'kc)', 'Origen': 'evento #353'}),
             (15, {'Tipo': nd, 'Detalle': 'kc', 'Origen': 'evento #353'})]
    g = armar(filas)
    mau = next(p for p in g if p['detalle'] == 'MAU KC 🇨🇴')
    ok(mau['filas'] == [10, 11] and 'Mau Kc' in mau['que'],
       'la misma persona escrita distinto es UNA pregunta')
    ok(sum(1 for p in g if norm(p['detalle']) == 'volk') == 2,
       'con otra bandera, sigue aparte')
    ok(next(p for p in g if p['detalle'] == 'kc')['filas'] == [15],
       'un fragmento no se junta con el nombre de verdad')
    ok(es_fragmento('marto🇦🇷+ erian 🇵🇦 + melomaniaco') and es_fragmento('kc)')
       and not es_fragmento('Konan'), 'los fragmentos de equipo se reconocen')
    ok(_reparar('!馃挆ValenAdoratesJuan馃挆') == '!💗ValenAdoratesJuan💗',
       'el emoji mal decodificado se arregla')
    ok(_reparar('Kingđź‡¦đź‡·') == 'King🇦🇷',
       'arregla un emoji leído como Windows-1250 (el de registrar_ids)')
    ok(all(_reparar(x) == x for x in ('José', 'Łukasz', 'Ñandú', 'King🇦🇷', 'Konan')),
       'no toca nombres de verdad: la vuelta entera no da UTF-8')
    ok(_sin_decoracion('👤 | DRAKO MC') == 'DRAKO MC', 'sin el «👤 |» de DRA')
    c = _conflicto_en_palabras("AKA 'Shadow' (fila 237) ya tiene ID 146, el log trae 821")
    ok('discord.com/users/146' in c and 'discord.com/users/821' in c,
       'el conflicto del sync, en palabras y con los dos perfiles')
    _respuestas.notas, _respuestas.sugerencias = {}, {mau['id']: '— son la misma'}
    mau['sug'], mau['pistas'] = '—', '—'
    ok(_nota(mau) == 'son la misma', 'lo escrito en «Pistas» se rescata como nota')
    _respuestas.sugerencias = {mau['id']: mau['pistas'] + ' los dos de Colombia'}
    ok(_nota(mau) == 'los dos de Colombia', 'y lo agregado al final de las pistas, también')
    _respuestas.sugerencias = {mau['id']: 'sv FFA'}
    mau['match'] = 'sv FFA'
    ok(_nota(mau) == '', 'y lo que puso el sistema antes, no')
    _respuestas.sugerencias = {mau['id']: '¿Será King?\nOctavos: perdió con Zeta'}
    mau['pistas'] = '¿Será King?\nSu cuenta: en SR'
    ok(_nota(mau) == '', 'ni las pistas de una versión anterior')
    _respuestas.sugerencias = {mau['id']: '¿Será King?\nes el de SR, seguro'}
    ok(_nota(mau) == 'es el de SR, seguro', 'pero lo que se escribió entre medio, sí')
    _alias = {'tipo': 'Alias posible', 'detalle': "AKA 'Shadow' (fila 237) ya tiene ID 146, "
              "el log trae 821", 'match': 'Shadow', 'sug': 'Shadow', 'origen': 'backfill'}
    ok(_pregunta(_alias)[2][:2] == [MISMA, OTRA]
       and interpretar(_alias, MISMA)[0] == 'cerrar' and interpretar(_alias, OTRA)[0] == 'cerrar',
       '«¿es la misma persona?» se contesta con «es la misma» u «otra», y cierra')
    _DATOS.update({'servidores_de': {'146': ['DRA', 'FFA']}, 'dra': {'146'},
                   'padron': [{'raw': 'Shadow', 'discord_id': '146'}], 'temporada_pool': []})
    ok(_pistas(_alias).startswith('La que tiene: en DRA y FFA · Miembro de DRA · en la Lista como Shadow'
                                  '\nLa otra: no está en ningún servidor de la Liga')
       and '🗓️ La otra nunca se anotó en un evento' in _pistas(_alias),
       'las pistas dicen qué es cada cuenta, y con qué nombre se anota')
    # 🔑 el nombre desconocido que es el apodo de alguien de la Lista
    _DATOS.clear()
    _DATOS.update({'apodos': {'kulrw': {'500'}, 'sol': {'7', '8'}},
                   'padron': [{'raw': 'Jult', 'discord_id': '500'}], 'posibles': {}})
    _ku = {'tipo': 'Nombre desconocido', 'detalle': 'KULRW🇦🇷', 'match': '', 'variantes': ['KULRW🇦🇷'],
           'origen': 'evento #360', 'donde': ''}
    _so = dict(_ku, detalle='SOL🇵🇪', variantes=['SOL🇵🇪'])
    ok(_en_discord('KULRW🇦🇷') == ('En Discord es la cuenta de «Jult» en la Lista', ['Jult'])
       and _pregunta(_ku)[2][0] == 'Es Jult',
       'el apodo de Discord de alguien de la Lista: la pista lo dice y «Es Jult» va primero')
    ok(_en_discord('SOL🇵🇪')[0] == 'En Discord hay 2 cuentas con ese nombre, ninguna en la Lista'
       and _pregunta(_so)[2][0] == NUEVO and _en_discord('L🇨🇴') == ('', []),
       'dos cuentas sin Lista se dicen, y un nombre de una letra no busca nada')
    # 🔎 las cuentas buscadas (04/10/2026): la pista las nombra, la pregunta ofrece elegir una y elegirla es «cuenta»
    _DATOS['posibles'] = {'SOL': [{'id': '7', 'nombre': 'Sol', 'usuario': 'sol_x', 'sv': ['FFA']}]}
    ok('Es la cuenta @sol_x' in _pregunta(_so)[2] and _posibles('SOL🇵🇪') == 'Cuentas con ese nombre: «Sol» @sol_x (FFA)'
       and interpretar(_so, 'Es la cuenta @sol_x') == ('cuenta', _DATOS['posibles']['SOL'][0])
       and interpretar(_so, 'Es la cuenta @otro')[0] == 'error',
       'las cuentas buscadas: la pista, la opción y elegir una carga con esa cuenta')
    _DATOS['posibles'] = {}
    _DATOS.clear()
    _vi = {'tipo': 'Vidas cargado', 'detalle': 'SNAKE ARENA VOL. 2 · SR · 27/09', 'sug': '—',
           'origen': 'veredictos de Discord',
           'match': '23 batallas · 5 raperos | Campeón: DELUXE 🇦🇷 | 2.º JIMMY 🇵🇪 · 3.º DTR 🇨🇴'}
    ok(_pregunta(_vi)[2] == ['Está bien así', 'No cuenta']
       and interpretar(_vi, 'Está bien así') == ('evento', 'cuenta')
       and interpretar(_vi, 'No cuenta') == ('evento', 'no cuenta'),
       'el 5 vidas cargado se confirma o se saca, y queda como decisión del evento')
    ok(_pistas(_vi).split('\n')[1] == 'Campeón: DELUXE 🇦🇷'
       and _seccion(_vi)[0] == 'ev:snakearenavol2|SR|27/09'
       and _seccion(_vi)[1].startswith('SNAKE ARENA VOL. 2 · SR · 27/09'),
       'con el campeón en las pistas, en la sección de su evento')
    _br = {'tipo': 'Bracket incompleto', 'detalle': 'X · FFA · 23/09', 'sug': '—', 'match':
           'sin campeón | cuartos: a vs b | semifinales: c vs d'}
    ok(_pistas(_br) == 'Cuartos: a vs b\nSemifinales: c vs d', 'la llave incompleta muestra sus batallas')
    _respuestas.notas, _respuestas.sugerencias = {}, {}
    ok(interpretar(jahno, 'Es Juano') == ('alias', 'Juano'),
       '«Es Juano» es un alias')
    ok(interpretar(jahno, 'Makmah') == ('alias', 'Makmah'),
       'un nombre escrito a mano también')
    ok(interpretar(jahno, NUEVO)[0] == 'cerrar', '«Es alguien nuevo» cierra')
    ok(interpretar(jahno, 'Sí cuenta')[0] == 'error',
       '«Sí cuenta» no aplica a un nombre: se dice, no se adivina')
    # 🏆 una liga que paró (16/10/2026): la pregunta, sus respuestas y lo que hace cada una
    lg = {'id': 'lg1', 'tipo': 'Liga terminada', 'detalle': 'LIGA TERMINADA: fzl · FZ League · sin batallas desde el 2026-09-10',
          'match': 'Ceko · Juasmio · Mr.Kude', 'filas': [9]}
    q_, s_, o_ = _pregunta(lg)
    ok('FZ League' in q_ and o_ == ['Terminó: la ganó Ceko', 'Terminó: la ganó Juasmio', 'Terminó: la ganó Mr.Kude', LIGA_NADIE, LIGA_SIGUE]
       and s_.startswith('1º Ceko'),
       'liga que paró: «¿terminó FZ League?», con los tres primeros de su tabla y «todavía no»')
    ok(interpretar(lg, 'Terminó: la ganó Juasmio') == ('liga_fin', ('fzl', 'FZ League', '2026-09-10', 'Juasmio'))
       and interpretar(lg, 'termino la gano Ceko')[1][3] == 'Ceko'
       and interpretar(lg, LIGA_NADIE) == ('liga_fin', ('fzl', 'FZ League', '2026-09-10', ''))
       and interpretar(lg, LIGA_SIGUE) == ('liga_sigue', ('fzl', '2026-09-10')),
       '«Terminó: la ganó X» va al Salón (también escrito a mano); «todavía no» espera a que pare otra vez')
    # 📋 la tabla que la IA leyó con dudas (25/12/2026), y el podio de una pregunta vieja, puesto al día
    _tm = {'tablas': [{'liga': 'x', 't': '2026-12-01T00:00:00Z', 'msg': '99', 'canal': '5', 'j': 3, 'dudosa': ['hay un nombre dos veces'],
                       'filas': [['Ana', 9, None], ['Beto', 6, None]]}]}
    _tf = tablas_de_liga(True, (), _tm, {'x': ('Liga X', 'FFA')})
    _tq = armar([(78, dict(zip(('Tipo', 'Origen', 'Detalle', 'Posible match'), _tf[0])))])[0]
    ok('Liga X' in _tq['que'] and len(_tq['opciones']) == 3 and interpretar(_tq, _tq['opciones'][0]) == ('tabla_liga', ('99', _tq['opciones'][0]))
       and interpretar(_tq, 'Sí cuenta')[0] == 'error' and interpretar(_tq, 'Es Ana')[0] == 'error'
       and tablas_de_liga(True, [_tq], _tm, {'x': ('Liga X', 'FFA')}) == [],
       '📋 la tabla dudosa de una liga se pregunta una vez, con sus tres respuestas y ninguna más')
    _al = ligas_al_dia([(9, {'Tipo': 'Liga terminada', 'Detalle': lg['detalle'], 'Posible match': 'Campoy · MCO · https://discord.com/channels/1/2'})],
                       lambda lid, ult: ['MCO', 'Campoy', 'Plink'])
    ok(_al[0][1]['Posible match'] == 'MCO · Campoy · Plink · https://discord.com/channels/1/2',
       '🏆 la «Liga terminada» que ya estaba escrita propone el podio de hoy (Carimex: MCO y no Campoy)')
    inc = next(p for p in ps if p['tipo'] == 'Bracket incompleto')
    ok(interpretar(inc, 'No cuenta') == ('evento', 'no cuenta'),
       '«No cuenta» queda como decisión del evento')
    dud = next(p for p in ps if p['tipo'] == 'Evento dudoso')
    ok(dud['que'].startswith('No sumó nada porque es una llave rumbo'),
       'el motivo se dice en palabras')
    ok(interpretar(dud, 'Sí cuenta') == ('evento', 'cuenta'),
       '«Sí cuenta» destraba un evento retenido')
    _esp = dict(dud, origen='lector: espera a Dlx', match='¿MARTINES es MARTINEZ? «Sí cuenta» = así. Queda como está')
    ok(_pregunta(_esp)[2] == ['Sí cuenta', 'Está bien así', 'Dejar para después'] and 'MARTINES' in _pregunta(_esp)[0]
       and interpretar(_esp, 'Sí cuenta') == ('evento', 'cuenta'),
       '⏸️ la que espera a Dlx dice su pregunta y trae «Sí cuenta»')
    # 🔬 la prueba de la IA: su sección es la del evento, y ninguna respuesta toca nada
    _sl = armar([(77, {'Tipo': 'Segunda lectura', 'Origen': 'lector: segunda lectura (prueba)', 'Detalle': 'COPA · X · WOF · 16/12 · lectura 0123456789ab',
                       'Posible match': 'Prueba: no cambia puntos. ¿La IA lo leyó bien? · https://discord.com/channels/1/2/3'})])[0]
    ok(_sl['que'] == 'Prueba: no cambia puntos. ¿La IA lo leyó bien?' and _sl['link'].endswith('/2/3') and _sl['seccion'][1].startswith('COPA · X · WOF · 16/12')
       and _sl['opciones'] == ['Sí, la leyó bien', 'No, la leyó mal', 'Sólo en parte'] and para_dlx([_sl], {}) == [_sl] and not solo_staff([_sl], [_sl], {}) and not solo_staff([_sl], [], {}),
       '🔬 la segunda lectura se pregunta en su evento, sólo a Dlx')
    ok([interpretar(_sl, x)[0] for x in _sl['opciones']] == ['segunda'] * 3 and interpretar(_sl, 'Dejar para después')[0] == 'esperar'
       and all(interpretar(_sl, x)[0] == 'error' for x in ('No cuenta', 'Sí cuenta', 'Ganó Ana', 'Es Ana', 'Es alguien nuevo', 'Es un troll')),
       '🔬 …y sólo acepta sus tres respuestas: ninguna mueve un evento, una batalla ni un nombre')
    ok(_pregunta(dict(_esp, match='es una plantilla. «No cuenta» = sacarla'))[2] == ['No cuenta', 'Está bien así', 'Dejar para después']
       and interpretar(_esp, 'No cuenta') == ('evento', 'no cuenta'), '⏸️ y si lo que hay que hacer es sacarlo, trae «No cuenta» y no «Sí cuenta»')
    ok(interpretar(dud, 'Dejar para después')[0] == 'esperar',
       '«Dejar para después» la deja abierta')
    ok(clave('A', ' x ') == clave('A', 'x'), 'el id no depende de espacios')
    pad = [{'raw': 'Juano', 'full': 'Juano 🇪🇸'}]
    ok((_persona('Juano', pad, {}) or {}).get('raw') == 'Juano',
       'el nombre se busca en la lista')
    ok(_persona('Zzz', pad, {}) is None, 'y lo que no está no se inventa')
    # ⚔️ la batalla sin ganador (28/09/2026): una pregunta por batalla
    det = detalle_batalla('__ MARRUECOS EN VENTA V.1 __', 'FFA', '26/09', 'OCTAVOS',
                          ['Richard 🇪🇨', 'Number 🇺🇾'])
    bt = armar([(20, {'Tipo': 'Batalla sin ganador', 'Origen': 'llaves de Discord',
                      'Detalle': det, 'Posible match': 'no aparece nadie después · ' + _lk,
                      'Estado': 'Pendiente'}),
                (21, {'Tipo': nd, 'Detalle': 'OKAM🇨🇷', 'Origen': 'evento #359'})],
               {'359': ('__ MARRUECOS EN VENTA V.1 __', 'FFA', '26/09')})
    b = next(p for p in bt if p['tipo'] == 'Batalla sin ganador')
    ok(b['opciones'][:2] == ['Ganó Richard 🇪🇨', 'Ganó Number 🇺🇾'] and NO_SE_JUGO in b['opciones'],
       'la batalla se contesta eligiendo quién ganó')
    ok(interpretar(b, 'Ganó Number 🇺🇾') == ('batalla', 'Number 🇺🇾')
       and interpretar(b, 'gano number') == ('batalla', 'Number 🇺🇾'),
       'con o sin bandera, con o sin tilde')
    ok(interpretar(b, NO_SE_JUGO) == ('batalla', '') and interpretar(b, 'Ganó Zzz')[0] == 'error',
       '«No se jugó» cierra sin ganador, y un nombre que no peleó es un error')
    ok(interpretar(b, NADIE_SIGUIO) == ('batalla', NADIE) and interpretar(b, 'nadie siguio') == ('batalla', NADIE)
       and NADIE_SIGUIO in b['opciones'],
       '«Nadie siguió»: se jugó, nadie pasó y cobran la ronda (DEM UZBEKISTAN, 07/10)')
    ok(clave_batalla(det) == clave_batalla(det.replace('Richard 🇪🇨', 'RICHARD')),
       'la clave no depende de banderas ni mayúsculas')
    ok(partes_batalla(det)[4] == ['Richard 🇪🇨', 'Number 🇺🇾'], 'el detalle se lee de vuelta')
    sec = secciones(bt)
    ok(len(sec) == 1 and sec[0][0].startswith('MARRUECOS EN VENTA V.1 · FFA · 26/09')
       and [p['tipo'] for p in sec[0][1]] == ['Batalla sin ganador', nd],
       'la batalla y el nombre del mismo evento van en UNA sección, la batalla primero')
    ok('Richard 🇪🇨 🆚 Number 🇺🇾' in b['que'] and 'ronda siguiente' in b['pistas'],
       'la pregunta dice quiénes pelearon, y las pistas por qué no se sabe')
    pintar(bt, {}, {}, [], dry=True)
    ok(any(str(f[0]).startswith('▸  MARRUECOS') for f in pintar.filas),
       'la hoja tiene la franja del evento')

    # 🔑 «¿quién es X?» con una sola cuenta, en seco (28/09/2026, «2. A»)
    antes = dict(_DATOS)
    # ⚔️ SIN LAS LLAVES DE VERDAD: desde el punto 18 (19/11/2026) `por_discord()` mira `datos/llaves_t1.json`
    # (`juntos_en_llaves()`), y estos casos no pueden depender de lo que el ciclo guardó esta semana. Los que necesitan
    # una llave ponen la suya
    _ll_antes = list(_LLAVES_T1)
    _LLAVES_T1[:] = [{}]
    try:
        _DATOS['apodos'] = {'praiseriza': {'1'}, 'kulrw': {'2'}, 'mhs': {'3'},
                            'rorro': {'4'}, 'pollo': {'5'}}
        _DATOS['padron'] = [{'raw': 'Jult', 'discord_id': '2'}, {'raw': 'Pollo Sport'}]
        _DATOS['servidores_de'] = {'1': ['FFA'], '2': ['FFA'], '3': ['DRA'], '5': ['FFA']}
        # 🔴 AISLADO DE LOS DATOS DE VERDAD: sin esto leía `datos/anuncios.json`
        # —PRAISERIZA sí se anotó— y el caché de apodos de la máquina, y pasaba
        # acá y fallaba en CI, que no tiene caché (28/09/2026)
        _DATOS.update({'inscritos': {}, 'donde': {}, 'podio': {}})
        ev = {'359': ('MARRUECOS', 'FFA', '26/09')}
        qs = armar([(30, {'Tipo': nd, 'Detalle': 'PRAISERIZA 🇻🇪', 'Origen': 'evento #359'}),
                    (31, {'Tipo': nd, 'Detalle': 'KULRW🇦🇷', 'Origen': 'evento #359'}),
                    (32, {'Tipo': nd, 'Detalle': 'MHS 🇦🇷', 'Origen': 'evento #359'}),
                    (33, {'Tipo': nd, 'Detalle': 'RORRO', 'Origen': 'evento #359'}),
                    (34, {'Tipo': nd, 'Detalle': 'pollo', 'Origen': 'evento #359'})], ev)
        ids = {p['detalle']: p['id'] for p in qs}
        solas = por_discord(qs, {}, ev, dry=True)
        ok(ids['PRAISERIZA 🇻🇪'] in solas and ids['KULRW🇦🇷'] in solas,
           'con una sola cuenta: nuevo (PRAISERIZA) o alias (KULRW = Jult)')
        ok(ids['MHS 🇦🇷'] not in solas,
           'un nombre corto con la cuenta en OTRO servidor que el del evento, no')
        ok(ids['RORRO'] not in solas and ids['pollo'] not in solas,
           'ni una cuenta que no está en la Liga, ni un nombre que se parece a alguien de la Lista')
        ok(not por_discord(qs, {ids['PRAISERIZA 🇻🇪']: ('Es alguien nuevo',)}, ev, dry=True)
           - {ids['KULRW🇦🇷']}, 'lo que Dlx ya contestó no se toca')
        # 🔑 y la inscripción (Dlx, 28/09/2026: «combinar con sus IDs»)
        _DATOS['inscritos'] = indice_inscritos([
            {'servidor': 'FFA', 'texto': 'Prrr🇦🇴', 'discord_id': '9'},
            {'servidor': 'FFA', 'texto': 'PARIA SIN REMEDIO🇧🇲 +PRRR🇦🇴', 'discord_id': '9'},
            {'servidor': 'FFA', 'texto': 'Player 🇻🇪', 'discord_id': '7'},
            {'servidor': 'FFA', 'texto': 'Steven 🇨🇴', 'discord_id': '7'},
            {'servidor': 'URBF', 'texto': 'Iguana 🇵🇪', 'discord_id': '8'}])
        ok(_DATOS['inscritos'] == {'FFA': {'prrr': {'9'}}, 'URBF': {'iguana': {'8'}}},
           'sólo las de un nombre, y no las de quien anota a otros (Player y Steven)  %s' % _DATOS['inscritos'])
        _prov = [{'servidor': 'FFA', 'texto': '🇮🇨', 'discord_id': '30'}] * 2 + [
            {'servidor': 'FFA', 'texto': 'fleivaman🇨🇦 + belleza🇮🇨', 'discord_id': '30'},
            {'servidor': 'FFA', 'texto': 'uno🇮🇨 + otro🇮🇨', 'discord_id': '30'},
            {'servidor': 'FFA', 'texto': '🇦🇷', 'discord_id': '31'},
            {'servidor': 'FFA', 'texto': 'ana🇦🇷 + beto🇨🇱', 'discord_id': '31'}]
        ok(suyos_de_pareja(_prov) == [('30', 'FFA', 'belleza')],
           '«fleivaman🇨🇦 + belleza🇮🇨» desde la cuenta que se anota sola con «🇮🇨»: belleza es esa cuenta; '
           'con los dos de esa bandera, o con la bandera una sola vez, no  %s' % suyos_de_pareja(_prov))
        _DATOS['servidores_de'].update({'9': ['FFA'], '7': ['FFA'], '8': ['URBF']})
        qs = armar([(40, {'Tipo': nd, 'Detalle': 'PRRR 🇦🇴', 'Origen': 'evento #359'}),
                    (41, {'Tipo': nd, 'Detalle': 'PARIA SIN REMEDIO 🇧🇲', 'Origen': 'evento #359'}),
                    (42, {'Tipo': nd, 'Detalle': 'IGUANA 🇵🇪', 'Origen': 'evento #359'}),
                    (43, {'Tipo': nd, 'Detalle': 'Steven', 'Origen': 'evento #359'})], ev)
        ids = {p['detalle']: p['id'] for p in qs}
        solas = por_discord(qs, {}, ev, dry=True)
        ok(ids['PRRR 🇦🇴'] in solas and ids['PARIA SIN REMEDIO 🇧🇲'] not in solas,
           'PRRR se anotó solo desde su cuenta: sale; PARIA SIN REMEDIO sólo va en la de dos, no')
        ok(ids['IGUANA 🇵🇪'] not in solas and ids['Steven'] not in solas,
           'la inscripción de OTRO servidor no vale, ni la de quien anota a otros')
        # 🔴 y la cuenta de Snake Rap o Urban que todavía no está en la Lista:
        # `servidores_de.json` no la tiene —guarda sólo las del padrón—, el
        # caché de apodos sí. 28/09/2026: 10 de 50 preguntas quedaban por eso.
        _DATOS['inscritos'] = indice_inscritos([
            {'servidor': 'SR', 'texto': 'leteletras🇨🇱', 'discord_id': '11'}])
        _DATOS['apodos'].update({'isaias': {'12'}, 'jimmy': {'13'}})
        _DATOS['donde'] = {'11': ['SR'], '12': ['SR'], '13': ['SR']}
        ev2 = {'363': ('RAP EXHIBITION', 'SR', '22/09'), '351': ('TOKYO VOL 11', 'FFA', '23/09')}
        qs = armar([(50, {'Tipo': nd, 'Detalle': 'leteletras🇨🇱', 'Origen': 'evento #363'}),
                    (51, {'Tipo': nd, 'Detalle': 'ISAIAS 🇪🇸', 'Origen': 'evento #351'}),
                    (52, {'Tipo': nd, 'Detalle': 'JIMMY 🇵🇪', 'Origen': 'evento #363'})], ev2)
        ids = {p['detalle']: p['id'] for p in qs}
        solas = por_discord(qs, {}, ev2, dry=True)
        ok(ids['leteletras🇨🇱'] in solas and ids['JIMMY 🇵🇪'] in solas,
           'la cuenta que sólo está en Snake Rap y no en la Lista: por su inscripción, o por su nombre en el servidor del evento')
        ok(ids['ISAIAS 🇪🇸'] not in solas,
           'pero no un nombre suelto con la cuenta en otro servidor que el del evento (ISAIAS)')
        # 🔴 una pareja escrita sin «+» no es una persona (VOL 16 2VS2, 28/09/2026)
        _DATOS['inscritos'] = indice_inscritos([
            {'servidor': 'FFA', 'texto': '27 🇺🇸 Piyi 🇲🇽', 'discord_id': '20'},
            {'servidor': 'FFA', 'texto': 'Garxziiscity 🇦🇿🇲🇽 🇻🇪🇦🇷', 'discord_id': '21'}])
        ok(_DATOS['inscritos'] == {'FFA': {'garxziiscity': {'21'}}},
           'la bandera ENTRE dos nombres separa («27 🇺🇸 Piyi 🇲🇽» son dos); las del final no  %s'
           % _DATOS['inscritos'])
        _DATOS['apodos'].update({'27piyi': {'20'}})
        _DATOS['donde'].update({'20': ['FFA']})
        qs = armar([(60, {'Tipo': nd, 'Detalle': '27 🇺🇸 Piyi 🇲🇽', 'Origen': 'evento #359'})], ev)
        ok(not por_discord(qs, {}, ev, dry=True),
           'y un lado que son dos nombres no se resuelve como una cuenta, aunque alguien se llame así')
        # 🔑 el podio con mención (Dlx, 28/09/2026: «A · sí, como las inscripciones»)
        _DATOS['podio'] = {'rapexhibition18|SR|22/09': {'antorchaolimpica': '30'}}
        _DATOS['donde'].update({'30': ['SR']})
        ev3 = {'363': ('__ RAP EXHIBITION 1 8 __', 'SR', '22/09')}
        qs = armar([(70, {'Tipo': nd, 'Detalle': 'ANTORCHA OLIMPICA', 'Origen': 'evento #363'}),
                    (71, {'Tipo': nd, 'Detalle': 'KIRITO', 'Origen': 'evento #363'})], ev3)
        ids = {p['detalle']: p['id'] for p in qs}
        ok(por_discord(qs, {}, ev3, dry=True) == {ids['ANTORCHA OLIMPICA']},
           'el campeón que el podio menciona se resuelve con esa cuenta; el que no sube al podio, no')
        # ⚡ el evento entero (Dlx, 28/09/2026: «va»)
        qs = armar([(80, {'Tipo': nd, 'Detalle': 'KIRITO', 'Origen': 'evento #363'}),
                    (81, {'Tipo': nd, 'Detalle': 'PLA PLA', 'Origen': 'evento #363'}),
                    (82, {'Tipo': nd, 'Detalle': 'RIQUEZA', 'Origen': 'evento #363'}),
                    (83, {'Tipo': nd, 'Detalle': 'SOLITO', 'Origen': 'evento #359'})],
                   dict(ev3, **ev))
        ids = {p['detalle']: p['id'] for p in qs}
        bq = bloques(qs)
        ok(len(bq) == 1 and len(next(iter(bq.values()))) == 3,
           'la fila «⚡ Todo el evento» sale en el evento con varios nombres, no en el de uno')
        b = next(iter(bq))
        rp = repartir(qs, {b: (EN_BLOQUE, ''), ids['PLA PLA']: ('Es Pollo Sport', '')})
        ok(rp[ids['KIRITO']][0] == NUEVO and rp[ids['RIQUEZA']][0] == NUEVO
           and rp[ids['PLA PLA']][0] == 'Es Pollo Sport' and ids['SOLITO'] not in rp,
           'y «Todos son gente nueva» contesta a los que no tienen respuesta: la de su fila manda')
        pintar(qs, {}, {b: (EN_BLOQUE, '')}, [], dry=True)
        ok(sum(1 for f in pintar.filas if f[-1] == b) == 1,
           'la hoja tiene la fila del bloque, con su id')
        # 🎙️ la llamada (Dlx, 29/09/2026: «podrías chequear quiénes están en
        # la llamada?»): la foto se carga a mano, el self-check no sale a la red
        t0 = 1790660472174                 # 03:41 UTC del 29/09, la llave del 1vs1
        viejas = list(_LLAVES_T1)
        _LLAVES_T1[:] = [{'371': {'links': ['https://discord.com/channels/1/2/%d'
                                            % ((t0 - 1420070400000) << 22)]}}]
        _DATOS.pop('lista_por_id', None)
        _DATOS['llamada'] = {'FFA': {
            '2': {'n': ['MOTERA', 'motera_x'], 'c': ['🎤'], 't': [t0 + 600000]},
            '7': {'n': ['snowzzzz'], 'c': ['🎤'], 't': [t0 + 1200000]},
            '8': {'n': ['ZORRO'], 'c': ['🎤'], 't': [t0 - 3 * 86400000]}}}
        ev4 = {'371': ('DESGRACIAS EN TOKYO VOL 16', 'FFA', '28/09')}
        try:
            qs = armar([(90, {'Tipo': nd, 'Detalle': 'MOTERA 🇨🇴', 'Origen': 'evento #371'})], ev4)
            pz, en = _en_llamada('MOTERA 🇨🇴', '371')
            ok('estaba «MOTERA» (en la Lista: Jult)' in pz and en == ['Jult'],
               'el nombre raro de la llave estaba en la llamada mientras se jugaba: es una cuenta de la Lista  %s' % pz)
            ok('Es Jult' in qs[0]['opciones'] and pz in qs[0]['pistas'],
               'y va como pista y como opción de la pregunta')
            ok('había alguien parecido: «snowzzzz»' in _en_llamada('snow', '371')[0],
               'un nombre parecido dice «parecido», no «estaba»')
            ok(_en_llamada('ZORRO', '371')[0] == '' and _en_llamada('MOTERA', '999')[0] == '',
               'quien estuvo en la llamada tres días antes no cuenta, y sin evento no hay pista')
            # 🔑 «1. A» (29/09): el nombre EXACTO de UNA persona de la llamada
            # que ya está en la Lista se resuelve solo, como alias
            ok(por_discord(qs, {}, ev4, dry=True) == {qs[0]['id']},
               'la llamada resuelve sola: «MOTERA» es alias de Jult, que estaba en la llamada con ese nombre')
            # 🪪🎙️ el micrófono que sobra (22/11/2026): Jult (cuenta «2») peleó como «PEPE» con el micrófono abierto
            _DATOS['mic'] = [('FFA', 'PEPE 🇻🇪', '2', 'L1', 'Octavos:0', t0)]
            qm = armar([(97, {'Tipo': nd, 'Detalle': 'PEPE 🇻🇪', 'Origen': 'evento #371'})], ev4)
            ok(_cuenta_de(qm[0], ev4)[1] != 'microfono' and 'Con el micrófono abierto' in qm[0]['pistas']
               and 'Es Jult' in qm[0]['opciones'],
               '🎙️ una sola batalla con su micrófono: pista y opción, no se resuelve sola')
            _DATOS['mic'].append(('FFA', 'PEPE', '2', 'L2', 'Cuartos:1', t0))
            qm = armar([(98, {'Tipo': nd, 'Detalle': 'PEPE 🇻🇪', 'Origen': 'evento #371'})], ev4)
            ok(_cuenta_de(qm[0], ev4) == (['2'], 'microfono') and por_discord(qm, {}, ev4, dry=True) == {qm[0]['id']},
               '🎙️ en dos batallas, la misma cuenta y sólo en el lado de ese nombre: es Jult, solo')
            _DATOS['mic'].append(('FFA', 'OTRO', '2', 'L3', 'Octavos:2', t0))
            qm = armar([(99, {'Tipo': nd, 'Detalle': 'PEPE 🇻🇪', 'Origen': 'evento #371'})], ev4)
            ok(_cuenta_de(qm[0], ev4)[1] != 'microfono',
               '🎙️ si esa cuenta también se vio en el lado de otro nombre (un host), no se resuelve sola')
            _DATOS['mic'] = [('FFA', 'PEPE', '2', 'L1', 'Octavos:0', t0), ('FFA', 'PEPE', '9', 'L2', 'Cuartos:1', t0)]
            qm = armar([(100, {'Tipo': nd, 'Detalle': 'PEPE 🇻🇪', 'Origen': 'evento #371'})], ev4)
            ok(_cuenta_de(qm[0], ev4)[1] != 'microfono', '🎙️ dos cuentas distintas para el mismo nombre: no elige')
            # 🕵️ las pistas en vivo (01/12/2026): la llave decía «PEPE vs LALO» y rapeó la cuenta de Jult por LALO
            _DATOS['vivo'] = [
                ('FFA', 'L9', 'Octavos:0', 'suplente', '2', ['PEPE 🇻🇪', 'LALO'], {'por': ['LALO'], 'llave': 0, 'ins': 0, 'rap': 40}, 3, t0 + 600000),
                ('FFA', 'L9', 'Octavos:1', 'orden', '', ['TITO', 'CHAN'], {'llave': 'Octavos:0', 'llaveLados': ['PEPE', 'LALO']}, 2, t0 + 700000),
                ('FFA', 'L9', '', 'apodo', '2', [], {'nk': '#4 | LALO', 'otro': '', 'fuerte': 0}, 2, t0 + 800000),
                ('FFA', 'L9', 'Octavos:0', 'tres', '2', ['ZETA', 'YOYO'], {'llave': 0, 'ins': 1}, 2, t0 + 5 * 86400000)]
            pv = _en_vivo('LALO', '371', ev4)
            ok(len(pv) == 3 and 'rapeó la cuenta de Jult y no «LALO»' in pv[0] and 'no se anotó' in pv[0]
               and 'la llave decía que iba «PEPE vs LALO»' in pv[1] and 'se llamaba «#4 | LALO»' in pv[2],
               '🕵️ las pistas en vivo de ese nombre: quién rapeó por él, el orden y su apodo en la llamada  %s' % pv)
            ok(_en_vivo('ZETA', '371', ev4) == [] and _en_vivo('LALO', '999', ev4) == [],
               '🕵️ lo de otra noche no es de este evento, y sin evento no hay pista')
            ok(len(_en_vivo(num='371', eventos=ev4, lados=['PEPE 🇻🇪', 'LALO'])) == 1,
               '🕵️ y la «Batalla sin ganador» de esos dos lados la trae')
            _DATOS['vivo'] = []
            _DATOS['mic'] = []
            _DATOS['llamada']['FFA']['5'] = {'n': ['Motera'], 'c': ['🎤'], 't': [t0 + 900000]}
            qs = armar([(91, {'Tipo': nd, 'Detalle': 'MOTERA 🇨🇴', 'Origen': 'evento #371'})], ev4)
            ok(por_discord(qs, {}, ev4, dry=True) == set(),
               'con dos «MOTERA» en la llamada no elige: queda la pregunta')
            del _DATOS['llamada']['FFA']['5']
            _DATOS['llamada']['FFA']['6'] = {'n': ['RAREZA'], 'c': ['🎤'], 't': [t0 + 900000]}
            qs = armar([(92, {'Tipo': nd, 'Detalle': 'RAREZA', 'Origen': 'evento #371'})], ev4)
            ok(por_discord(qs, {}, ev4, dry=True) == set() and 'estaba «RAREZA»' in qs[0]['pistas'],
               'una cuenta de la llamada que no está en NINGÚN servidor de la Liga no entra: sólo la pista')
            # 🔑 01/10/2026 (Dlx: «que el BOT haga la mayoría de las cosas por su propia cuenta… hasta el máximo»):
            # UNA cuenta con ese nombre exacto en la llamada, en el servidor del evento, entra a la Lista aunque no
            # estuviera. Es «TITO CALDERON» de la DESGRACIAS EN TOKYO VOL 20
            _DATOS['servidores_de']['6'] = ['FFA']
            qs = armar([(93, {'Tipo': nd, 'Detalle': 'RAREZA', 'Origen': 'evento #371'})], ev4)
            ok(por_discord(qs, {}, ev4, dry=True) == {qs[0]['id']},
               'una sola cuenta con ese nombre exacto en la llamada, en el servidor del evento: entra a la Lista')
            # 🔑 y el PARECIDO de una sola persona de la Lista que estaba en la llamada: «ELSOLAR» era Elsoolar (en
            # la llamada), no Solar (que no estaba)
            _DATOS['padron'] = list(_DATOS['padron']) + [{'raw': 'Elsoolar', 'discord_id': '20'},
                                                         {'raw': 'Solar', 'discord_id': '21'}]
            _DATOS.pop('lista_por_id', None)
            _DATOS['llamada']['FFA']['20'] = {'n': ['elsoolar'], 'c': ['🎤'], 't': [t0 + 900000]}
            qs = armar([(94, {'Tipo': nd, 'Detalle': 'ELSOLAR 🇨🇴', 'Origen': 'evento #371'})], ev4)
            ok(_cuenta_de(qs[0], ev4) == (['20'], 'llamada_parecido') and por_discord(qs, {}, ev4, dry=True) == {qs[0]['id']},
               'un nombre parecido al de UNA persona de la Lista que estaba en la llamada: es alias suyo (Elsoolar)')
            _DATOS['llamada']['FFA']['21'] = {'n': ['Solar'], 'c': ['🎤'], 't': [t0 + 950000]}
            qs = armar([(95, {'Tipo': nd, 'Detalle': 'ELSOLAR 🇨🇴', 'Origen': 'evento #371'})], ev4)
            ok(por_discord(qs, {}, ev4, dry=True) == set(),
               'con dos parecidos en la llamada (Elsoolar y Solar) no elige: queda la pregunta')
            del _DATOS['llamada']['FFA']['21']
            _DATOS['llamada']['FFA']['22'] = {'n': ['elsolarr'], 'c': ['🎤'], 't': [t0 + 950000]}
            qs = armar([(96, {'Tipo': nd, 'Detalle': 'ELSOLAR 🇨🇴', 'Origen': 'evento #371'})], ev4)
            ok(por_discord(qs, {}, ev4, dry=True) == set(),
               'y si en la llamada hay además un parecido FUERA de la Lista, tampoco')
        finally:
            _LLAVES_T1[:] = viejas

        # 🔑 01/10/2026 —«mejorar la detección de personas automáticamente»—: lo que la llave dice, todos los
        # eventos de un nombre, el nombre que crece, quien se anotó con su nombre, y lo que se cierra solo
        print('\n  lo que la llave dice de quién es quién, y lo que se cierra solo')
        nd = 'Nombre desconocido'
        ev5 = {'358': ('__ MARRUECOS EN VENTA V.1 __', 'FFA', '23/09'),
               '359': ('__ MARRUECOS EN VENTA V.1 __', 'FFA', '26/09'),
               '375': ('__ DESGRACIAS EN TOKYO VOL 18 2VS2 __', 'FFA', '30/09')}
        _DATOS['identidad'] = {
            'marruecosenventav1|FFA|26/09': {'menciones': {'shuliot': '77'}},
            'desgraciasentokyovol182vs2|FFA|30/09': {'crece': [['Paria🇦🇷', 'PARIA SIN REMEDIO 🇦🇷']]}}
        _DATOS['padron'] = [{'raw': 'Paria', 'discord_id': ''}, {'raw': 'MILICA 👑', 'discord_id': '6'},
                            {'raw': 'Xervoe', 'discord_id': '1'}]
        _DATOS.pop('lista_por_id', None)
        _DATOS['inscritos'] = {'FFA': {'paria': {'55'}}}
        _DATOS['podio'] = {}
        _DATOS['apodos'], _DATOS['donde'] = {}, {'8': ['DRA', 'FFA']}
        _DATOS['servidores_de'] = {'77': ['FFA'], '55': ['FFA']}
        qs = armar([(101, {'Tipo': nd, 'Detalle': 'SHULIOT🇦🇷', 'Origen': 'evento #358'}),
                    (102, {'Tipo': nd, 'Detalle': 'SHULIOT🇦🇷', 'Origen': 'evento #359'})], ev5)
        ok(_nums(qs[0]) == ['358', '359'], 'un nombre de dos eventos se busca en los dos, no sólo en el primero')
        ok(_cuenta_de(qs[0], ev5) == (['77'], 'llave'),
           'la mención que pasó de ronda con ese nombre dice qué cuenta es (SHULIOT, del segundo evento)')
        ok(por_discord(qs, {}, ev5, dry=True) == {qs[0]['id']}, '… y entra a la Lista con esa cuenta')
        qs = armar([(103, {'Tipo': nd, 'Detalle': 'PARIA SIN REMEDIO 🇦🇷', 'Origen': 'evento #375'})], ev5)
        ok(_crecio_de(qs[0], ev5, _DATOS['padron'], {}) == 'Paria'
           and por_discord(qs, {}, ev5, dry=True) == {qs[0]['id']},
           'el nombre que crece de una ronda a otra es alias de quien ya está en la Lista (Paria)')
        ok(_se_anoto_como('55', _DATOS['padron']) == 'Paria'
           and _se_anoto_como('55', [{'raw': 'Paria', 'discord_id': '99'}]) is None,
           'la cuenta que se anotó sola como alguien de la Lista sin cuenta es esa persona; con otra cuenta, no')
        # 🔁 EL QUE PASÓ DE RONDA POR PARECIDO (la auditoría de los lectores, punto 8, 19/11/2026): SIX SEVEN STYLE (DDS,
        # 27/10, #582) escribe «Btrx» en semis y «botrax» en la final, y BTRX quedaba sin sus 7.500. Ver `_parecio_de()`
        print('\n  el que pasó de ronda por parecido (BTRX, #582) y el día que nace la pregunta')
        import construir_akas as _AK7
        _g7 = (dict(_DATOS), dict(_SOLAS_D), list(_SOLAS), list(_LLAVES_T1), PARECIDO_SOLO, list(_AKAS), _AK7.cargar)
        try:
            # 🔴 SIN LOS AKAs DE VERDAD (revisión del punto 8, 20/11/2026): `armar()` (las pistas) y `por_discord()` los
            # leen, y el día que Dlx conteste «Es BTRX» el alias botrax → BTRX entra a datos/akas.json, «botrax» pasa a
            # ser alguien y este bloque se ponía rojo solo. Lo mismo `Resultados`, las ligas y las otras cuentas
            _AKAS[:] = [{}]
            _AK7.cargar = lambda: {}
            _DATOS.update({'res_filas': [], 'ligas': {}, 'akas_a_mano': {}, 'apodos': {}, 'inscritos': {}, 'podio': {},
                           'en': {}, 'llamada': {}, 'servidores_de': {}})
            _DATOS.pop('al_norm', None)
            ev7 = {'582': ('SIX SEVEN STYLE', 'DDS', '27/10'), '583': ('LLAVES PARA LA DISCORD STYLE 18', 'DDS', '30/10')}
            _DATOS['identidad'] = {'sixsevenstyle|DDS|27/10': {'parecido': [['Btrx', 'botrax']]},
                                   'llavesparaladiscordstyle18|DDS|30/10': {'parecido': [['BOTRAXX', 'BROTAXX']]}}
            _DATOS['padron'] = [{'raw': 'BTRX', 'pais': 'Perú', 'discord_id': ''}, {'raw': 'Richard', 'discord_id': ''}]
            _DATOS.pop('lista_por_id', None)
            _SOLAS_D['d'] = {'solas': [], 'deshechas': []}
            _SOLAS[:] = []
            _LLAVES_T1[:] = [{'582': {'rondas': [{'r': 'Semifinales', 'b': [[['BTRX', 'NXUZ'], 'BTRX', '']]},
                                                 {'r': 'Final', 'b': [[['botrax', 'Richard'], 'botrax', '']]}]}}]
            q7 = armar([(130, {'Tipo': nd, 'Detalle': 'botrax', 'Origen': 'evento #582', 'Posible match': 'BTRX'}),
                        (131, {'Tipo': nd, 'Detalle': 'BROTAXX', 'Origen': 'evento #583', 'Posible match': 'BTRX'})], ev7)
            pad7 = _DATOS['padron']
            ok(_parecio_de(q7[0], ev7, pad7, {}) == ('BTRX', 'Btrx', '582'),
               '«botrax» es BTRX: la llave del #582 lo hace pasar de semis como «Btrx», y «botrax» no es nadie')
            ok(_parecio_de(q7[1], ev7, pad7, {}) is None,
               '«BROTAXX» (#583) no: el de antes, «BOTRAXX», tampoco es nadie de la Lista')
            globals()['PARECIDO_SOLO'] = False
            ok(por_discord(q7[:1], {}, ev7, dry=True) == set() and '🔁 En la llave del #582, «Btrx» (BTRX' in q7[0]['pistas'],
               'con la regla apagada no une: queda la pregunta, con la prueba en las pistas')
            globals()['PARECIDO_SOLO'] = True
            _hecha = por_discord(q7[:1], {}, ev7, dry=True)
            _s7 = next((x for x in _SOLAS if x['p']['id'] == q7[0]['id']), {})
            ok(_hecha == {q7[0]['id']} and _s7.get('regla') == 'parecido' and _s7.get('r') == 'Es BTRX'
               and _s7.get('escribio') == {'alias': ['botrax', 'BTRX']},
               'encendida, une como alias con su propia regla y lo que «Deshacer» tiene que sacar')
            _SOLAS[:] = []
            # 🪪 …salvo que la cuenta diga otra cosa (revisión del punto 8, 20/11): el parecido se mira antes que la
            # cuenta, y «botrax» anotado desde una cuenta que no es la de BTRX se unía igual
            _DATOS['apodos'] = {'botrax': {'888'}}
            _q7c = armar([(133, {'Tipo': nd, 'Detalle': 'botrax', 'Origen': 'evento #582', 'Posible match': 'BTRX'})], ev7)
            _sin_c = por_discord(_q7c, {}, ev7, dry=True)
            _DATOS['apodos'] = {}
            _q7c[0]['_insc'] = [{'id': '889', 'usuario': 'otro', 'nombre': 'botrax', 'sv': ['DDS'], 'real': None}]
            _otra_i = por_discord(_q7c, {}, ev7, dry=True)
            _DATOS['padron'] = [dict(pad7[0], discord_id='888')] + pad7[1:]
            _DATOS.pop('lista_por_id', None)
            _DATOS['apodos'] = {'botrax': {'888'}}
            _q7c[0]['_insc'] = []
            _suya = por_discord(_q7c, {}, ev7, dry=True)
            _DATOS['padron'], _DATOS['apodos'] = pad7, {}
            _DATOS.pop('lista_por_id', None)
            _SOLAS[:] = []
            ok(_sin_c == set() and _otra_i == set() and _suya == {_q7c[0]['id']},
               'y no si la cuenta de «botrax» no es de BTRX (por su nombre o porque se anotó desde otra): queda la pista; '
               'con la de BTRX, sí')
            _SOLAS_D['d'] = {'solas': [], 'deshechas': [q7[0]['id']]}
            ok(por_discord(q7[:1], {}, ev7, dry=True) == set(), 'lo que Dlx deshizo no se vuelve a unir')
            _SOLAS_D['d'] = {'solas': [], 'deshechas': [], 'pares_deshechos': [['botrax', 'btrx']]}
            ok(_parecio_de(q7[0], ev7, pad7, {}) is None, '… tampoco con otra pregunta: el par deshecho no se une nunca')
            _SOLAS_D['d'] = {'solas': [], 'deshechas': []}
            # las cinco trabas, de a una
            ok(_parecio_de(q7[0], ev7, pad7 + [{'raw': 'botrax', 'discord_id': ''}], {}) is None,
               'si el de después ya es alguien de la Lista, no se toca')
            _DATOS['identidad']['sixsevenstyle|DDS|27/10'] = {'parecido': [['Btrx', 'botrax'], ['Richard', 'botrax']]}
            _uno_a_uno = _parecio_de(q7[0], ev7, pad7, {})
            _DATOS['identidad']['sixsevenstyle|DDS|27/10'] = {'parecido': [['Btrx', 'botrax'], ['Btrx', 'botraz']]}
            ok(_uno_a_uno is None and _parecio_de(q7[0], ev7, pad7, {}) is None,
               'el cruce es 1 a 1: si dos de antes pasan como «botrax», o «Btrx» pasa como dos, no se elige')
            _DATOS['identidad']['sixsevenstyle|DDS|27/10'] = {'parecido': [['Btrx 🇵🇪', 'botrax 🇦🇷']]}
            _dos_b = _parecio_de(q7[0], ev7, pad7, {})
            _DATOS['identidad']['sixsevenstyle|DDS|27/10'] = {'parecido': [['Btrx', 'botrax']]}
            q7b = armar([(132, {'Tipo': nd, 'Detalle': 'botrax 🇦🇷', 'Origen': 'evento #582', 'Posible match': 'BTRX'})], ev7)
            ok(_dos_b is None and _parecio_de(q7b[0], ev7, pad7, {}) is None,
               'con banderas distintas no: ni entre las dos grafías, ni contra el país de BTRX (Perú)')
            _LLAVES_T1[:] = [{'582': {'rondas': [{'r': 'Semifinales', 'b': [[['BTRX', 'botrax'], 'BTRX', '']]}]}}]
            ok(_parecio_de(q7[0], ev7, pad7, {}) is None, 'si los dos pelean la misma ronda de la llave, son dos')
            # ⚔️ «no se k poner style» (#616, DDS, 28/10): el par es «BASTY» → «bastty», alias de BastyRetro, y la llave
            # guardada escribe «BastyRetro». Buscar sólo «basty» en la ronda no encontraba nunca nada
            _ev616 = {'616': ('no se k poner style', 'DDS', '28/10')}
            _DATOS['identidad'] = {'nosekponerstyle|DDS|28/10': {'parecido': [['BASTY', 'bastty']]}}
            _p616 = [{'raw': 'BastyRetro', 'discord_id': ''}]
            _q616 = armar([(134, {'Tipo': nd, 'Detalle': 'bastty', 'Origen': 'evento #616', 'Posible match': 'BastyRetro'})],
                          _ev616)
            _a616 = {'alias': {'basty': 'BastyRetro'}}
            _LLAVES_T1[:] = [{'616': {'rondas': [{'r': 'Final', 'b': [[['NC', 'bastty'], 'NC', '']]}]}}]
            _bien616 = _parecio_de(_q616[0], _ev616, _p616, _a616)
            _LLAVES_T1[:] = [{'616': {'rondas': [{'r': 'Final', 'b': [[['BastyRetro', 'bastty'], 'NC', '']]}]}}]
            ok(_bien616 == ('BastyRetro', 'BASTY', '616') and _parecio_de(_q616[0], _ev616, _p616, _a616) is None,
               '«bastty» es BastyRetro por el alias «BASTY» (#616), y no si la llave guarda «BastyRetro» en la misma ronda')
            # ⚔️ y en OTRO evento: el alias vale para todos, y en el #700 los dos van en el mismo lado
            _DATOS['identidad'] = {'sixsevenstyle|DDS|27/10': {'parecido': [['Btrx', 'botrax']]}}
            _LLAVES_T1[:] = [{'582': {'rondas': [{'r': 'Final', 'b': [[['botrax', 'Richard'], 'botrax', '']]}]},
                              '700': {'rondas': [{'r': 'Octavos', 'b': [[['BTRX, botrax', 'Richard'], 'Richard', '']]}]}}]
            _DATOS.pop('idx_llaves', None)
            _otro_ev = _parecio_de(q7[0], ev7, pad7, {})
            ok(_otro_ev is None, 'si en otro evento la persona y el nombre jugaron juntos (#700, el mismo lado), son dos')
            _LLAVES_T1[:] = [{}]
            ok(_parecio_de(q7[0], ev7, pad7, {'no_confundir': [['botrax', 'BTRX', '']]}) is None
               and _parecio_de(q7[0], ev7, pad7, {}) == ('BTRX', 'Btrx', '582'),
               'y el par declarado distinto en AKAs tampoco; sin la llave guardada se decide con lo demás')
            # 🐣 el día que nace la pregunta (`nacidas()`, `para_dlx()`): «botrax» nació el 09/11, con su evento del
            # 27/10 ya a 13 días, y Dlx no la vio nunca
            _hoy7 = datetime.date(2026, 11, 19)
            _escrito, _gs7 = [], globals()['_guardar_solas']
            globals()['_guardar_solas'] = lambda d: _escrito.append(dict(d.get('nacidas') or {}))
            try:
                _SOLAS_D['d'] = {'solas': [], 'deshechas': []}
                _n1 = nacidas(q7, dry=False, hoy=_hoy7)
                ok(_n1 == {q7[0]['id']: None, q7[1]['id']: None} and _escrito[-1] == {q7[0]['id']: '', q7[1]['id']: ''},
                   'la primera vez, las que ya estaban abiertas cuentan desde su evento: no aparecen todas de golpe')
                _n2 = nacidas(q7[:1] + q7b, dry=False, hoy=_hoy7)
                ok(_n2 == {q7[0]['id']: None, q7b[0]['id']: _hoy7}
                   and _escrito[-1] == {q7[0]['id']: '', q7b[0]['id']: '2026-11-19'},
                   'la nueva nace hoy; la que se cerró se olvida')
                _k = len(_escrito)
                ok(nacidas([], dry=False, hoy=_hoy7) == _n2 and len(_escrito) == _k
                   and nacidas(q7, dry=True, hoy=_hoy7)[q7[1]['id']] == _hoy7 and len(_escrito) == _k,
                   'una corrida sin preguntas no borra lo anotado, y en seco no se escribe')
            finally:
                globals()['_guardar_solas'] = _gs7
            # los 7 días, con «BROTAXX» (#583, 30/10): se parece a BTRX y no tiene la prueba del parecido
            _id7 = q7[1]['id']
            ok(not para_dlx(q7[1:2], ev7, hoy=_hoy7)
               and para_dlx(q7[1:2], ev7, hoy=_hoy7, nacidas={_id7: datetime.date(2026, 11, 15)}) == q7[1:2]
               and not para_dlx(q7[1:2], ev7, hoy=_hoy7, nacidas={_id7: datetime.date(2026, 11, 9)})
               and not para_dlx(q7[1:2], ev7, hoy=_hoy7, nacidas={_id7: None}),
               'los 7 días cuentan desde que nace la pregunta: del 30/10, nacida el 15/11, se ve el 19/11; nacida el '
               '09/11, ya no')
            # 🔁 y la que trae la prueba del parecido se ve siempre mientras la regla esté apagada (revisión del punto 8,
            # 20/11): «botrax» (#582, 27/10) nació antes que `nacidas()` y quedaba escondida, con la pista adentro
            globals()['PARECIDO_SOLO'] = False
            _visto = para_dlx(q7[:1], ev7, hoy=_hoy7, nacidas={q7[0]['id']: None})
            globals()['PARECIDO_SOLO'] = True
            ok(_visto == q7[:1] and not para_dlx(q7[:1], ev7, hoy=_hoy7, nacidas={q7[0]['id']: None}),
               '«botrax» (#582), con la prueba del parecido, se le muestra a Dlx sin mirar la fecha; encendida, se une sola')
        finally:
            _DATOS.clear()
            _DATOS.update(_g7[0])
            _SOLAS_D.clear()
            _SOLAS_D.update(_g7[1])
            _SOLAS[:] = _g7[2]
            _LLAVES_T1[:] = _g7[3]
            globals()['PARECIDO_SOLO'] = _g7[4]
            _AKAS[:] = _g7[5]
            _AK7.cargar = _g7[6]
        # 🏟️ LA ÚNICA CUENTA, FUERA DEL SERVIDOR DEL EVENTO (la auditoría de los lectores, punto 29, 19/11/2026). «ALTER
        # 🇨🇱» (#414, FFA, 06/10): una sola cuenta con ese nombre, que no está en FFA. `por_discord()` no la usa y
        # `para_dlx()` se la mostraba a Dlx: 44 días sin respuesta. Ver `cuenta_fuera()` y `solo_staff()`. Las cuentas
        # son de mentira (el caché de apodos es del runner); dónde está cada una, lo que dijo la pista del 19/11
        print('\n  la única cuenta fuera del servidor (ALTER, #414): sólo al staff de FFA')
        _g29 = (dict(_DATOS), SOLO_STAFF_FUERA)
        try:
            ev29 = {'414': ('__ DESGRACIAS EN TOKYO VOL 26 PANDILLAS __', 'FFA', '06/10'),
                    '633': ('KISS OF SHINIGAMI', 'FFA', '13/11'), '610': ('__qcyo rapeen Pandillas__', 'FFA', '11/11'),
                    '551': ('Rap para Raperos 2', 'FFA', '31/10'), '512': ('__ FREESTYLE FOR ALL ESPECIAL 1800 2v2 __', 'FFA', '24/10')}
            _DATOS.update({'inscritos': {}, 'podio': {}, 'identidad': {}, 'en': {}, 'llamada': {},
                           'anuncios': {'inscripciones': []}, 'servidores_de': {},
                           'apodos': {'alter': {'70'}, 'xxxx': {'71'}, 'phobos': {'72'}, 'kaiser': {'74', '75'}, 'oni': {'76'}},
                           'donde': {'70': ['DRA'], '71': ['SR'], '72': ['DRA'], '74': ['DRA'], '75': ['URBF'], '76': ['FFA', 'DRA']}})
            q29 = armar([(140, {'Tipo': nd, 'Detalle': 'ALTER 🇨🇱', 'Origen': 'evento #414', 'Posible match': 'Ale, Walker, Leiter'}),
                         (141, {'Tipo': nd, 'Detalle': 'Xxxx', 'Origen': 'evento #633', 'Posible match': 'Xubaru'}),
                         (142, {'Tipo': nd, 'Detalle': 'PHOBOS 🇲🇽', 'Origen': 'evento #610'}),
                         (143, {'Tipo': nd, 'Detalle': 'kaiser🇵🇷', 'Origen': 'evento #551', 'Posible match': 'Kartier'}),
                         (144, {'Tipo': nd, 'Detalle': 'Oni 🇦🇷', 'Origen': 'evento #414', 'Posible match': 'Onix'})], ev29)
            _q = {p['detalle']: p for p in q29}
            # ✍️ @fobosrap17 se anotó «PHOBOS» para el #610; el índice de inscripciones la descartaba hasta el punto 30 y acá
            # va vacío: sólo R17 la ve
            _q['PHOBOS 🇲🇽']['_insc'] = [{'id': '73', 'usuario': 'fobosrap17', 'nombre': 'PHOBOS', 'sv': ['FFA'], 'real': None}]
            _h29 = datetime.date(2026, 11, 19)
            globals()['SOLO_STAFF_FUERA'] = True
            ok(cuenta_fuera(_q['ALTER 🇨🇱'], ev29) == 'FFA' and _cuenta_de(_q['ALTER 🇨🇱'], ev29) == (['70'], 'Discord')
               and 'esa cuenta no está en el servidor de FFA' in _q['ALTER 🇨🇱']['pistas'],
               '«ALTER 🇨🇱» (#414): su única cuenta, por el nombre, no está en FFA (lo mismo que dice su pista)')
            ok(cuenta_fuera(_q['Oni 🇦🇷'], ev29) == '' and cuenta_fuera(_q['kaiser🇵🇷'], ev29) == ''
               and cuenta_fuera(dict(_q['ALTER 🇨🇱'], origen='evento #9999', origenes=['evento #9999']), ev29) == '',
               'no si la cuenta está en FFA, ni con dos cuentas («kaiser🇵🇷», #551), ni sin saber el servidor del evento')
            ok(cuenta_fuera(_q['ALTER 🇨🇱'], ev29, ['70'], 'inscripción') == '' and cuenta_fuera(_q['ALTER 🇨🇱'], ev29, ['70'], 'llamada') == '',
               'ni si la cuenta se anotó así o estaba en la llamada: ésas valen aunque la cuenta no figure en el servidor')
            # 🪪 ni si la cuenta es de alguien de la Lista (revisión del punto 29, 20/11/2026): la pregunta ofrece «Es X», y
            # Dlx sí tiene a quién elegir. La forma de LOKILLO (#654, LKR, 17/11), que Dlx contestó
            _DATOS['padron'] = [{'raw': 'Yaco', 'pais': 'Bolivia', 'discord_id': '70'}]
            _DATOS.pop('lista_por_id', None)
            _qy = armar([(145, {'Tipo': nd, 'Detalle': 'ALTER 🇨🇱', 'Origen': 'evento #414'})], ev29)[0]
            _yaco = cuenta_fuera(_qy, ev29)
            _DATOS['padron'] = []
            _DATOS.pop('lista_por_id', None)
            ok(_yaco == '' and 'es la cuenta de «Yaco» en la Lista' in _qy['pistas'],
               '… ni si esa cuenta es de alguien de la Lista: «Es Yaco» se puede elegir')
            # 🏟️ y el servidor de CUALQUIERA de los eventos (revisión del punto 29): BENJI juega el #512 (FFA) y el #580 (DDS)
            ev29['580'] = ('GALAXIA', 'DDS', '07/10')
            _DATOS['donde']['70'] = ['DDS']
            _q2s = armar([(146, {'Tipo': nd, 'Detalle': 'ALTER 🇨🇱', 'Origen': 'evento #414'}),
                          (147, {'Tipo': nd, 'Detalle': 'ALTER 🇨🇱', 'Origen': 'evento #580'})], ev29)[0]
            _f2s = cuenta_fuera(_q2s, ev29)
            _DATOS['donde']['70'] = ['DRA']
            ok(_nums(_q2s) == ['414', '580'] and _f2s == '' and cuenta_fuera(_q2s, ev29) == 'FFA',
               'con dos eventos, la cuenta en el servidor del segundo (DDS) alcanza; fuera de los dos, va al staff del primero')
            del ev29['580']
            # ⏳ con los 28 días prendidos (Dlx, 19/12/2026), ALTER, Oni y kaiser, sin más prueba que el nombre, ya no se ven
            ok(not {'ALTER 🇨🇱', 'Oni 🇦🇷', 'kaiser🇵🇷'} & {p['detalle'] for p in para_dlx(q29, ev29, {}, hoy=datetime.date(2026, 12, 19))},
               'a los 28 días, el que sólo tiene cuentas que se llaman así no se le muestra a Dlx (sigue en Pendientes)')
            globals()['SIN_PRUEBA_FUERA'] = False
            _v29 = para_dlx(q29, ev29, {}, hoy=_h29)
            _vi = [p['detalle'] for p in _v29]
            ok('ALTER 🇨🇱' not in _vi and 'Oni 🇦🇷' in _vi and 'kaiser🇵🇷' in _vi,
               'a Dlx no se le muestra ALTER (44 días, nadie a quien elegir); Oni, con su cuenta en FFA, y kaiser, con dos, sí')
            ok('Xxxx' in _vi and 'Xxxx' not in [p['detalle'] for p in para_dlx(q29, ev29, {}, hoy=datetime.date(2026, 11, 21))],
               '«Xxxx» (#633, 13/11) se le parece a Xubaru y es reciente: sigue; a los 8 días, ya no')
            ok('PHOBOS 🇲🇽' in _vi and 'PHOBOS 🇲🇽' not in [p['detalle'] for p in para_dlx(
                [dict(_q['PHOBOS 🇲🇽'], _insc=[])], ev29, {}, hoy=_h29)],
               '«PHOBOS 🇲🇽» (#610) sigue: @fobosrap17 se anotó así y la pregunta la ofrece; sin esa inscripción, no')
            _id29 = _q['ALTER 🇨🇱']['id']
            ok([p['detalle'] for p in para_dlx(q29, ev29, {_id29: ('Es Ale', '')}, hoy=_h29)].count('ALTER 🇨🇱') == 1,
               'lo que ya se contestó (Dlx o el staff de FFA) se muestra siempre, o la respuesta se perdería')
            _s29 = solo_staff(q29, _v29, ev29)
            ok([p['detalle'] for p in _s29] == ['ALTER 🇨🇱'] and solo_staff(q29, q29, ev29) == [],
               'va sólo al staff de FFA la que Dlx no ve por eso; lo que Dlx ve, no')
            globals()['SOLO_STAFF_FUERA'] = False
            ok('ALTER 🇨🇱' in [p['detalle'] for p in para_dlx(q29, ev29, {}, hoy=_h29)] and solo_staff(q29, [], ev29) == [],
               'con `SOLO_STAFF_FUERA` apagado, Dlx la vuelve a ver, como antes')
            globals()['SOLO_STAFF_FUERA'] = True
            globals()['SIN_PRUEBA_FUERA'] = True
            # la batalla sin ganador del #414 pone su sección primero (mueve puntos): sin el orden, ALTER iría antes que lo
            # que sí es de Dlx
            _s414 = ('ev:414', '__ DESGRACIAS EN TOKYO VOL 26 PANDILLAS __ · FFA · 06/10 · #414')
            _pw29 = [{'id': 'a3', 'tipo': 'Batalla sin ganador', 'detalle': 'y', 'que': '¿Quién ganó?', 'pistas': 'p',
                      'opciones': ['Ganó A', 'Ganó B'], 'link': '', 'seccion': _s414, 'grupo': (0, 'b'), 'filas': [2]},
                     {'id': 'a4', 'tipo': 'Nombre desconocido', 'detalle': 'Xxxx', 'que': '¿Quién es «Xxxx»?', 'pistas': '—',
                      'opciones': ['Es alguien nuevo'], 'link': '', 'seccion': ('ev:633', 'KISS OF SHINIGAMI · FFA · 13/11 · #633'),
                      'grupo': (1, 'n'), 'filas': [3]}]
            _st29 = [{'id': 'a9', 'tipo': 'Nombre desconocido', 'detalle': 'ALTER 🇨🇱', 'que': '¿Quién es «ALTER 🇨🇱»?',
                      'pistas': '—', 'opciones': ['Es alguien nuevo'], 'link': '', 'seccion': _s414, 'grupo': (1, 'n'), 'filas': [1]}]
            _w29 = para_web(_pw29, staff=_st29)
            ok([(x['id'], x['staff']) for x in _w29] == [('a3', False), ('a4', False), ('a9', True)] and _w29[2]['libre']
               and 'FFA' in [x.strip() for x in _w29[2]['sec'].split(' · ')],
               'al Dashboard viaja con `staff` y al final (si sobran, se corta antes que las de Dlx), con su servidor en la '
               'sección: así lo encuentra el panel de FFA')
        finally:
            _DATOS.clear()
            _DATOS.update(_g29[0])
            globals()['SOLO_STAFF_FUERA'] = _g29[1]
        # 🔤 UN TIPEO DE SU PROPIO NOMBRE NO ES ANOTAR A OTROS (la auditoría de los lectores, punto 30, 19/11/2026).
        # @fobosrap17 se anotó «PHOBOS 🇲🇽» el 11 y el 13/11 y «Phobia 🇲🇽» el 10/11, todo en FFA: el índice la daba por
        # alguien que anota a otros y la #55 («¿quién es PHOBOS?», #610, 11/11, cuartos, 2.500) no se contestaba sola.
        # Las inscripciones, las cuentas y las filas son las de verdad (`datos/anuncios.json`, `inscritos_hist.json`)
        print('\n  un tipeo de su propio nombre (PHOBOS y Phobia, #610) y sus dos resguardos')
        _g30 = (dict(_DATOS), list(_LLAVES_T1), list(_AKAS))
        try:
            ok(misma_grafia('phobos', 'phobia') and misma_grafia('tenor', 'tnor') and misma_grafia('mato', 'matito')
               and misma_grafia('k1ngt0', 'kingto') and misma_grafia('prr', 'prrr'),
               'una grafía: 2 letras con 5 o más (phobos/phobia, k1ngt0/kingto), 0,8 o más (tenor/tnor, mato/matito), '
               'o uno dentro del otro')
            ok(not misma_grafia('campoy', 'canoiy') and not misma_grafia('player', 'steven')
               and not misma_grafia('ola', 'olx') and not misma_grafia('', 'ola'),
               'no: «campoy» y «canoiy» (3 letras, 0,67), Player y Steven, ni dos cortos a una letra (0,67)')
            ok(not misma_grafia('gocho', 'lucho') and not misma_grafia('choka', 'geoka') and GRAFIA_LARGO == 6,
               'ni dos de 5 letras a dos letras (revisión del punto 30): «gocho» y «lucho» son dos cuentas de la temporada')
            _mx, _ar = frozenset(['🇲🇽']), frozenset(['🇦🇷'])
            ok(grafias_de_cuenta([('phobos', _mx), ('phobos', _mx), ('phobia', _mx)]) == 'parecido'
               and grafias_de_cuenta([('prr', frozenset()), ('prrr', frozenset(['🇦🇴']))]) == 'siempre'
               and grafias_de_cuenta([('player', frozenset()), ('steven', frozenset())]) == ''
               and grafias_de_cuenta([('tenor', frozenset(['🇻🇪'])), ('tenor', frozenset()), ('tnor', frozenset(['🇻🇪']))])
               == 'parecido',
               'la cuenta de PHOBOS es una grafía nueva; «prr» y «prrr» la de siempre; Player y Steven anotan a otros; una '
               'inscripción sin bandera no choca («tenor» sin bandera)')
            ok(grafias_de_cuenta([('phobos', _mx), ('phobia', _ar)]) == ''
               and grafias_de_cuenta([('prr', _mx), ('prrr', _ar)]) == 'siempre',
               'con dos banderas distintas la nueva no vale; la de siempre no miraba la bandera y sigue igual')
            _i30 = [{'servidor': 'FFA', 'texto': 'PHOBOS 🇲🇽', 'discord_id': '721593404726968451', 'msg_id': '1570943676228571247'},
                    {'servidor': 'FFA', 'texto': 'PHOBOS 🇲🇽', 'discord_id': '721593404726968451', 'msg_id': '1570284723643748375'},
                    {'servidor': 'FFA', 'texto': 'Phobia 🇲🇽', 'discord_id': '721593404726968451', 'msg_id': '1569585440284090439'},
                    {'servidor': 'URBF', 'texto': 'Campoy🇪🇸', 'discord_id': '1533174828855722102', 'msg_id': '1571453885472571513'},
                    {'servidor': 'CEU', 'texto': 'canoiy🇪🇸', 'discord_id': '1533174828855722102', 'msg_id': '1571994005783322795'},
                    {'servidor': 'ACAD', 'texto': 'Infected🇨🇴', 'discord_id': '1451400270264274944', 'msg_id': '1569849199581732865'},
                    {'servidor': 'FFA', 'texto': 'Infected', 'discord_id': '1451400270264274944', 'msg_id': '1567330082479935562'},
                    {'servidor': 'DDS', 'texto': 'Incfected🇨🇴', 'discord_id': '1451400270264274944', 'msg_id': '1567355656028037281'},
                    {'servidor': 'DDS', 'texto': 'Mato 🇧🇴', 'discord_id': '1555731451180482560'},
                    {'servidor': 'FDS', 'texto': 'Matito 🇧🇴', 'discord_id': '1555731451180482560'}]
            _pad30 = [{'raw': 'Infecte', 'discord_id': '1174409397397631030'},
                      {'raw': 'DARK ANGEL', 'full': 'DARK ANGEL 🇨🇴', 'discord_id': '1451400270264274944'},
                      {'raw': 'MAT MC', 'discord_id': '1555731451180482560'}, {'raw': 'Sin cuenta'}]
            _du30 = duenos_de(_pad30, {'Infected': 'Infecte', 'Infectado': 'Infected'})
            ok(_du30.get('infected') == {'1174409397397631030'} and _du30.get('infectado') == {'1174409397397631030'}
               and _du30.get('darkangel') == {'1451400270264274944'} and 'sincuenta' not in _du30,
               '«Infected» es de la cuenta de Infecte por AKAs (y un alias de alias también); una fila sin cuenta no es de '
               'nadie  %s' % _du30)
            _b30 = {}
            _x30 = indice_inscritos(_i30, duenos=_du30, banderas=_b30)
            ok(_x30.get('FFA', {}).get('phobos') == {'721593404726968451'} and _x30['FFA'].get('phobia') == {'721593404726968451'}
               and _b30.get(('FFA', 'phobos', '721593404726968451')) == _mx,
               'PHOBOS y Phobia entran con la cuenta de @fobosrap17, y con su bandera  %s' % _x30.get('FFA'))
            ok('infected' not in _x30.get('ACAD', {}) and 'incfected' not in _x30.get('DDS', {})
               and 'campoy' not in _x30.get('URBF', {}),
               'la cuenta de DARK ANGEL no: «Infected» es de Infecte, otra fila con otra cuenta (ni su «Incfected»); '
               'Campoy y canoiy tampoco')
            _x30b = indice_inscritos(_i30)
            ok(_x30b.get('ACAD', {}).get('infected') == {'1451400270264274944'}
               and _x30b.get('DDS', {}).get('mato') == {'1555731451180482560'},
               'sin el resguardo, «infected» entraba como la cuenta de DARK ANGEL en ACAD, y «Mato» como MAT MC')
            _u30 = usados_de([['1539782826092793866', 'FDS', '702969188121313352', 'mato', 'bo'],
                              ['1541985192086999101', 'FDS', '702969188121313352', 'matito', 'bo']],
                             {'x|FFA|01/10': {'menciones': {'otro': '5'}}}, {'y|SR|02/10': {'otro2': '6'}})
            ok(_u30.get('mato') == {'702969188121313352'} and _u30.get('otro') == {'5'} and _u30.get('otro2') == {'6'},
               'quién usó cada nombre: el historial de inscripciones, las menciones de la llave y las del podio')
            ok('mato' not in indice_inscritos(_i30, duenos=_du30, usados=_u30).get('DDS', {}),
               'MAT MC tampoco: OTRA cuenta se anotó «Mato» y «Matito» en FDS en la temporada (y en el #521 juegan los dos)')
            _i30c = _i30 + [{'servidor': 'DDS', 'texto': 'Infected', 'discord_id': '1174409397397631030'}]
            ok('incfected' not in indice_inscritos(_i30c).get('DDS', {}),
               'y sin la Lista también: que la cuenta de Infecte se anote «Infected» alcanza para frenarla')
            _h30 = hermanas_de([{'raw': 'Shadow', 'discord_id': '1'}], {'Shadow': ['1548906948307451906']})
            _i30d = [{'servidor': 'LKR', 'texto': 'Shadow', 'discord_id': '1548906948307451906'},
                     {'servidor': 'LKR', 'texto': 'Shadw', 'discord_id': '1548906948307451906'}]
            _du30d = duenos_de([{'raw': 'Shadow', 'discord_id': '1'}], {}, {'Shadow': ['1548906948307451906']})
            ok(_h30.get('1548906948307451906') == {'1', '1548906948307451906'}
               and indice_inscritos(_i30d, duenos=_du30d, usados={'shadow': {'1'}}, hermanas=_h30).get('LKR', {}).get('shadw')
               == {'1548906948307451906'},
               'la otra cuenta de Shadow (Dlx, 10/11) escribiendo su nombre no es «otra»: sus dos cuentas son una persona')
            ok(choca_bandera('PHOBOS 🇵🇪', _mx) and not choca_bandera('PHOBOS 🇲🇽', _mx) and not choca_bandera('PHOBOS', _mx)
               and not choca_bandera('PHOBOS 🇵🇪', None),
               'la bandera de la llave contra la de la cuenta: otra choca; la misma, ninguna, o sin bandera de la cuenta, no')
            # de punta a punta: la #55 se contesta sola, y un «PHOBOS 🇵🇪» no se lo lleva
            _LLAVES_T1[:] = [{}]
            ev30 = {'610': ('__qcyo rapeen Pandillas__', 'FFA', '11/11')}
            _DATOS.update({'inscritos': _x30, 'inscritos_b': _b30, 'podio': {}, 'identidad': {}, 'en': {}, 'llamada': {},
                           'apodos': {}, 'donde': {'721593404726968451': ['FFA']}, 'servidores_de': {},
                           'padron': [r for r in _pad30 if r.get('discord_id')]})
            _DATOS.pop('lista_por_id', None)
            q30 = armar([(150, {'Tipo': nd, 'Detalle': 'PHOBOS 🇲🇽', 'Origen': 'evento #610'}),
                         (151, {'Tipo': nd, 'Detalle': 'PHOBOS 🇵🇪', 'Origen': 'evento #610'})], ev30)
            _q = {p['detalle']: p for p in q30}
            ok(_cuenta_de(_q['PHOBOS 🇲🇽'], ev30) == (['721593404726968451'], 'inscripción')
               and _cuenta_de(_q['PHOBOS 🇵🇪'], ev30)[0] == [],
               'la #55: «PHOBOS 🇲🇽» del #610 es la cuenta que se anotó así; un «PHOBOS 🇵🇪» no')
            _SOLAS[:] = []
            _r30 = por_discord(q30, {}, ev30, dry=True)
            _a30 = [x for x in _SOLAS if x['p']['id'] == _q['PHOBOS 🇲🇽']['id']]
            ok(_r30 == {_q['PHOBOS 🇲🇽']['id']} and _a30 and _a30[0]['escribio'] == {'alta': ['PHOBOS', '721593404726968451']},
               'y se contesta sola, como cualquier inscripción: alta en la Lista con su cuenta  %s' % [x['r'] for x in _SOLAS])
            _SOLAS[:] = []
            # 🪪 y si en Discord hay OTRA cuenta llamada así, la prueba lo dice (revisión del punto 30, 20/11/2026): fuera de
            # FFA hay otra PHOBOS
            _DATOS.update({'apodos': {'phobos': {'721593404726968451', '999000000000000001'}},
                           'donde': {'721593404726968451': ['FFA'], '999000000000000001': ['DRA']}})
            por_discord(q30, {}, ev30, dry=True)
            _a30 = [x for x in _SOLAS if x['p']['id'] == _q['PHOBOS 🇲🇽']['id']]
            _sin_otra = _otra_llamada_asi('phobos', '721593404726968451', ev30['610'])
            # …y lo mismo si la cuenta ya es de alguien de la Lista (el alias): «Fobos», con la cuenta de @fobosrap17
            _SOLAS[:] = []
            _pad30b = _DATOS['padron']
            _DATOS['padron'] = _pad30b + [{'raw': 'Fobos', 'pais': 'México', 'discord_id': '721593404726968451'}]
            _DATOS.pop('lista_por_id', None)
            por_discord(q30[:1], {}, ev30, dry=True)
            _al30 = [x.get('porque') for x in _SOLAS if x['p']['id'] == _q['PHOBOS 🇲🇽']['id']]
            _DATOS['padron'] = _pad30b
            _DATOS.pop('lista_por_id', None)
            _DATOS.update({'apodos': {'phobos': {'721593404726968451'}}, 'donde': {'721593404726968451': ['FFA']}})
            ok(_a30 and _a30[0].get('porque', '').endswith('(hay otra cuenta llamada así fuera de FFA))')
               and _sin_otra == ' (hay otra cuenta llamada así fuera de FFA)'
               and _otra_llamada_asi('phobos', '721593404726968451', ev30['610']) == ''
               and _al30 == ['alias de Fobos: se anotó así en inscripciones (hay otra cuenta llamada así fuera de FFA)'],
               'la #55 dice que fuera de FFA hay otra cuenta llamada PHOBOS; sin otra, nada  %s' % (_a30 and _a30[0].get('porque')))
            _SOLAS[:] = []
        finally:
            _DATOS.clear()
            _DATOS.update(_g30[0])
            _LLAVES_T1[:] = _g30[1]
            _AKAS[:] = _g30[2]
            _SOLAS[:] = []
        # 🎭 EL DISFRAZ CON BANDERA DE BROMA (la auditoría de los lectores, punto 9, 19/11/2026): «Leopold sedar 🇸🇳» en
        # los #563 (02/11), #565 (03/11) y #593 (08/11) de FFA es Verc —su cuenta lo escribió 4 veces— y R21 no lo unía
        # porque la bandera no es la de Chile. Ver `disfraz_de()` y `disfraz_en()`
        print('\n  el disfraz con bandera de broma (Leopold sedar = Verc, #563) y la regla apagada')
        import tempfile as _tf9
        _g9 = (dict(_DATOS), dict(_SOLAS_D), list(_SOLAS), list(_LLAVES_T1), DISFRAZ_SOLO, list(_AKAS), _con_rol_en,
               DECISIONES, globals()['_guardar_solas'])
        _dec9 = os.path.join(_tf9.mkdtemp(), 'decisiones.json')
        try:
            # ⚠️ sin `datos/decisiones.json` de verdad (revisión del punto 9, 20/11/2026): `disfraz_en()` lo lee para no
            # pisar lo ya decidido, y `deshacer()` lo escribe
            globals()['DECISIONES'] = _dec9
            _escr9 = []
            globals()['_guardar_solas'] = lambda d: _escr9.append(json.loads(json.dumps(d)))
            _VE, _NE = '913652602208649226', '520210394078248971'
            _snow = lambda iso: str((_ms_iso(iso) - _EPOCH_DISCORD) << 22)
            _DATOS.clear()
            _DATOS['padron'] = [{'raw': 'Verc', 'discord_id': _VE, 'pais': 'Chile'},
                                {'raw': 'Neo', 'discord_id': _NE, 'pais': 'Argentina'}]
            _DATOS['anuncios'] = {'inscripciones': []}
            # como las guarda el historial: las cuatro de la cuenta de Verc (el id trae la hora: 02/11 9:40 PM ET,
            # 03/11, 05/11 y 08/11) y la única de la de Neo como «Guaicurús» (29/10)
            _DATOS['inscritos_hist'] = {'filas': [
                [m, 'FFA', _VE, 'leopoldsedar', 'sn'] for m in ('1567005645469917236', '1567356988374126676',
                                                                '1567932385020874914', '1569183863815807057')]
                + [['1565515360017584320', 'FFA', _NE, 'guaicurus', 'kr']]}
            _DATOS.update({'apodos': {}, 'nombres_de': {_VE: ['Tata Barahona', 'jovenvesta'], _NE: ['HatshepsuT']},
                           'donde': {}, 'en': {}, 'podio': {}, 'inscritos': {}, 'akas_a_mano': {}})
            _AKAS[:] = [{}]
            globals()['_con_rol_en'] = lambda did, sv: False
            _SOLAS_D['d'] = {'solas': [], 'deshechas': []}
            _SOLAS[:] = []
            _lk9 = 'https://discord.com/channels/1468472442925092958/1487207377601040516/'
            ev9 = {'563': ('qcyo rapeen', 'FFA', '02/11'), '565': ('qcyo rapeen 10', 'FFA', '03/11'),
                   '593': ('QCYO RAPEEN 12', 'FFA', '08/11'), '545': ('qcyo rapeen 7', 'FFA', '29/10')}
            # las llaves como las guarda `llaves_t1.json`, con el link de verdad (la hora de la llave) y lo justo
            _ll9 = {n: {'nombre': ev9[n][0], 'sv': 'FFA', 'fecha': ev9[n][2], 'links': [_lk9 + m]}
                    for n, m in (('563', '1567008051813154879'), ('565', '1567359151468712137'),
                                 ('593', '1569188786393452595'), ('545', '1565518702235877487'))}
            _ll9['563'].update(rondas=[{'r': 'Cuartos', 'b': [[['PRAISERIZA', 'Deuxs, Leopold sedar 🇸🇳, 0223 🇧🇧'],
                                                               'PRAISERIZA', '']]}],
                               tabla=[['PRAISERIZA', 'Subcampeón', 7500], ['Leopold sedar 🇸🇳', 'Cuartos', 833]])
            _ll9['565'].update(rondas=[{'r': 'Octavos', 'b': [[['PichulaMc', 'Leopold sedar 🇸🇳', 'Geoka'], '', '']]}],
                               tabla=[['Leopold sedar 🇸🇳', 'Semifinal', 2625]])
            _ll9['593'].update(rondas=[{'r': 'Octavos', 'b': [[['Tam', 'Leopold sedar 🇸🇳'], 'Tam', '']]}],
                               tabla=[['Leopold sedar 🇸🇳', 'Octavos', 1250]])
            _ll9['545'].update(rondas=[{'r': 'Octavos', 'b': [[['Guaicurús🇰🇷', 'OKAM'], 'Guaicurús🇰🇷', '']]}],
                               tabla=[['Guaicurús🇰🇷', 'Subcampeón', 7500]])
            _LLAVES_T1[:] = [_ll9]
            _t9 = datetime.datetime.fromtimestamp(_ms_de_mensaje('1567005645469917236') / 1000,
                                                  __import__('zoneinfo').ZoneInfo('America/New_York'))
            ok(_t9.strftime('%d/%m/%Y %H:%M') == '02/11/2026 21:40' and _ms_de_mensaje('m1') is None,
               'la hora de una inscripción del historial sale del id del mensaje: la de Verc, 02/11 9:40 PM ET')
            # ⚠️ `armar()` ordena por fila: la de «Guaicurús» (947) va antes que la de «Leopold sedar» (1040)
            q9 = sorted(armar([(1040, {'Tipo': nd, 'Detalle': 'Leopold sedar 🇸🇳', 'Origen': 'evento #563'}),
                               (947, {'Tipo': nd, 'Detalle': 'Guaicurús🇰🇷', 'Origen': 'evento #545'})], ev9),
                        key=lambda q: q['detalle'] != 'Leopold sedar 🇸🇳')
            _c9 = _cuentas_insc(q9[0], hist=True)
            ok(not q9[0]['_insc'] and [(c['id'], c['real'], c['usuario']) for c in _c9] == [(_VE, 'Verc', '')],
               'la cuenta de Verc se anotó así para el #563: `anuncios.json` ya no la tiene y el historial sí')
            _DATOS['anuncios'] = {'inscripciones': [{'discord_id': _VE, 'texto': 'Leopold sedar 🇸🇳',
                                                     'servidor': 'FFA', 'msg_id': '1567005645469917236',
                                                     'quien': 'jovenvesta'}]}
            _DATOS.pop('veces_idx', None)
            ok(_veces_anotado(_VE, 'leopoldsedar') == 4 and _veces_anotado(_NE, 'guaicurus') == 1,
               'en cuántos eventos se anotó así cada cuenta, sin contar dos veces la que está en los dos archivos')
            _DATOS['anuncios']['inscripciones'][0]['msg_id'] = _snow('2026-11-10T01:00:00')
            _DATOS.pop('veces_idx', None)
            ok(_veces_anotado(_VE, 'leopoldsedar') == 5, '… y una de `anuncios.json` de otro día, que el historial no tiene, sí')
            # 🔴 EVENTOS Y NO MENSAJES (revisión del punto 9, 20/11/2026): Rafael JR anotó «nitro» en LKR el 16/11 a las
            # 7:53:15 PM y otra vez a las 7:53:52 PM. Es UNA inscripción mandada dos veces, y pasaba el «dos o más»
            _RJ = '700000000000000002'
            _DATOS['inscritos_hist']['filas'] += [[_snow('2026-11-17T00:53:15'), 'LKR', _RJ, 'nitro', ''],
                                                  [_snow('2026-11-17T00:53:52'), 'LKR', _RJ, 'nitro', '']]
            _DATOS['padron'].append({'raw': 'Rafael JR', 'discord_id': _RJ, 'pais': 'Venezuela'})
            _DATOS.pop('hist_por', None)
            _DATOS.pop('veces_idx', None)
            _DATOS.pop('lista_por_id', None)
            ok(_veces_anotado(_RJ, 'nitro') == 1 and disfraz_de({'id': _RJ, 'real': 'Rafael JR'}, 'nitro', _ll9) == ('', []),
               '«nitro» dos veces en 37 segundos desde la cuenta de Rafael JR (LKR, 16/11) es un evento: no alcanza')
            _DATOS['anuncios'] = {'inscripciones': []}
            _DATOS.pop('veces_idx', None)
            _dz9 = lambda c: disfraz_de(c, 'leopoldsedar', _ll9)[0]
            _x9 = r21('Leopold sedar 🇸🇳', _c9, _ll9['563'], _iso_de_real)
            _y9 = r21('Leopold sedar 🇸🇳', _c9, _ll9['563'], _iso_de_real, disfraz=_dz9)
            ok(_x9 is None and _y9 and _y9[0] == 'Verc' and _y9[2] == 'disfraz' and 'en 4 eventos distintos' in _y9[1],
               'R21 de siempre no lo une (🇸🇳 no es Chile); con la prueba del disfraz, sí: es Verc')
            ok(r21('Leopold sedar 🇸🇳', [dict(_c9[0], rol=True)], _ll9['563'], _iso_de_real, disfraz=_dz9) is None
               and r21('Leopold sedar 🇸🇳', _c9, _ll9['563'], _iso_de_real, lambda _r: True, disfraz=_dz9) is None
               and r21('Leopold sedar 🇸🇳', _c9 * 2, _ll9['563'], _iso_de_real, disfraz=_dz9) is None,
               'el disfraz no salta las otras trabas: ni staff, ni un «no es» de Dlx, ni dos cuentas')
            _e9 = disfraz_en(q9[0], ev9, _ll9)
            ok(_e9 and _e9[0] == 'Verc' and _e9[3] == ['563', '565', '593']
               and sorted(_e9[2].values()) == ['Leopold sedar 🇸🇳'] * 3
               and '(y lo mismo en el #565, el #593)' in _e9[1],
               'en cada evento de ese nombre: la pregunta es del #563, y el #565 y el #593 (sin pregunta) van con ella')
            ok(disfraz_en(q9[0], ev9, _ll9, tapados={('leopoldsedar', '565')})[3] == ['563', '593'],
               '… menos el que ya tiene su propia pregunta abierta: ése se cierra con la suya')
            ok(disfraz_en(q9[1], ev9, _ll9) is None,
               '«Guaicurús» (#545) no: la cuenta de Neo lo escribió una sola vez (4.37: una suelta no alcanza)')
            _DATOS['nombres_de'][_NE] = ['HatshepsuT', 'Guaicurús']
            ok(disfraz_de({'id': _NE, 'real': 'Neo'}, 'guaicurus', _ll9)[0] == 'ése es su nombre en Discord',
               '… salvo que ése sea su nombre en Discord: es la segunda prueba')
            _DATOS['nombres_de'][_NE] = ['HatshepsuT']
            _ll9b = dict(_ll9, **{'599': {'rondas': [{'r': 'Octavos',
                                                      'b': [[['Verc', 'Leopold sedar 🇸🇳'], 'Verc', '']]}]}})
            ok(disfraz_de(_c9[0], 'leopoldsedar', _ll9b) == ('', ['599']) and disfraz_en(q9[0], ev9, _ll9b) is None,
               'si alguna vez jugaron la misma ronda, son dos personas: no se une en ningún evento')
            # ⚔️ …también con un alias del dueño (revisión del punto 9: `_rondas_juntos()` no leía AKAs)
            _AKAS[:] = [{'alias': {'vercito': 'Verc'}}]
            _DATOS.pop('al_norm', None)
            _ll9c = dict(_ll9, **{'598': {'rondas': [{'r': 'Octavos', 'b': [[['Vercito', 'OKAM'], 'Vercito', ''],
                                                                             [['Leopold sedar 🇸🇳', 'Tam'], 'Tam', '']]}]}})
            _al9 = disfraz_de(_c9[0], 'leopoldsedar', _ll9c)
            _AKAS[:] = [{}]
            _DATOS.pop('al_norm', None)
            ok(_al9 == ('', ['598']),
               '… y con un alias suyo en la misma ronda (Vercito, #598), tampoco')
            # 🎭 LAS DOS TRABAS DE gente_evento.py (revisión del punto 9, 20/11/2026)
            _DATOS['inscritos_hist']['filas'].append([_snow('2026-11-12T01:00:00'), 'FFA', '700000000000000003',
                                                      'leopoldsedar', ''])
            _DATOS.pop('hist_por', None)
            _DATOS.pop('veces_idx', None)
            _otra9 = disfraz_de(_c9[0], 'leopoldsedar', _ll9)
            _DATOS['inscritos_hist']['filas'].pop()
            _DATOS.pop('hist_por', None)
            _DATOS.pop('veces_idx', None)
            ok(_otra9 == ('', []) and _freno_disfraz(_VE, 'Verc', 'leopoldsedar', _ll9) == '',
               'si OTRA cuenta también se anotó sola como «Leopold sedar», el nombre es de esa otra: no se une')
            # «Showsero» (#626, #655, FFA) desde la cuenta de Vilca, que también anotó «danu» 4 veces, y en el #602 (DDS,
            # 10/10) DANU y Vilca van en el mismo lado: esa cuenta anota a otros
            _VI = '700000000000000001'
            _DATOS['padron'].append({'raw': 'Vilca', 'discord_id': _VI, 'pais': 'Perú'})
            _DATOS.pop('lista_por_id', None)
            _DATOS['inscritos_hist']['filas'] += [[_snow(t), 'FFA', _VI, 'showsero', ''] for t in
                                                  ('2026-11-10T23:00:00', '2026-11-16T23:00:00')]
            _DATOS['inscritos_hist']['filas'] += [[_snow(t), 'LKR', _VI, 'danu', ''] for t in
                                                  ('2026-10-20T23:00:00', '2026-11-11T23:00:00')]
            _DATOS.pop('hist_por', None)
            _DATOS.pop('hist_idx', None)
            _DATOS.pop('veces_idx', None)
            _ll9d = dict(_ll9, **{'602': {'rondas': [{'r': 'Octavos', 'b': [[['Vilca, DANU', 'NOBU, NIT NATION'],
                                                                             'Vilca, DANU', '']]}]}})
            _sw9 = disfraz_de({'id': _VI, 'real': 'Vilca'}, 'showsero', _ll9d)
            _sw9b = disfraz_de({'id': _VI, 'real': 'Vilca'}, 'showsero', _ll9)
            ok(_sw9 == ('', []) and 'anotó a «danu», y en el #602 Vilca y «danu» van en el mismo lado'
               in _freno_disfraz(_VI, 'Vilca', 'showsero', _ll9d) and _sw9b[0].startswith('se anotó así en 2 eventos'),
               '«Showsero» desde la cuenta de Vilca no: esa cuenta anotó a DANU, que el #602 prueba que es otro')
            # el 2v2 del TORNEO CLANDESTINO V.2 (#628, FFA, 12/11): el mismo equipo, rebautizado de cuartos a semis
            _L628 = {'rondas': [{'r': 'Cuartos', 'b': [[['0223 🇧🇧, y Jahno 🇧🇧', 'Diz🇨🇱, Mc arepa'], '', '']]},
                                {'r': 'Semifinales', 'b': [[['NC, Paria', 'Geoka, melomaniaco'], '', '']]}],
                     'tabla': [['Geoka', 'Semifinal', 2625], ['0223 🇧🇧', 'Cuartos', 1250]]}
            _cg = [{'id': '1325042155819106324', 'usuario': 'goksito_8', 'nombre': '0223', 'sv': ['FFA'],
                    'real': 'Geoka', 'rol': False}]
            _L628b = {'rondas': [{'r': 'Cuartos', 'b': [[['0223 🇧🇧', 'Geoka'], '', '']]}], 'tabla': _L628['tabla']}
            _L628c = {'rondas': [{'r': 'Cuartos', 'b': [[['0223 🇧🇧, y Jahno 🇧🇧', 'Diz🇨🇱, Mc arepa'], '', '']]}],
                      'tabla': [['0223 🇧🇧', 'Cuartos', 1250]]}
            _sx = lambda c: 'x'
            ok(_rondas_juntos('Geoka', '0223', {'628': _L628}) == []
               and _rondas_juntos('Geoka', '0223', {'1': _L628b}) == ['1']
               and r21('0223 🇧🇧', _cg, _L628, lambda _r: 'ar') is None
               and r21('0223 🇧🇧', _cg, _L628, lambda _r: 'ar', disfraz=_sx) is None
               and (r21('0223 🇧🇧', _cg, _L628c, lambda _r: 'ar', disfraz=_sx) or ('', '', ''))[2] == 'disfraz',
               'en el #628 Geoka juega la llave: R21 frena también al disfraz ahí (era el amigo que anotó); la misma '
               'ronda se mira en todas las llaves, y en el #628 no lo son: no frena a 0223 en sus otros eventos')
            # la regla en `reglas()`: apagada no une y deja la prueba en las pistas; prendida, une con su regla
            ok('🎭 Parece un disfraz de Verc: su cuenta se anotó así en 4 eventos distintos' in q9[0]['pistas']
               and 'el #563, el #565 y el #593 espera tu sí' in q9[0]['pistas'] and '🎭' not in q9[1]['pistas'],
               'apagada, la prueba va a las pistas en una línea; a «Guaicurús», nada')
            # 🎭 la pista dice por qué no se une cuando lo frena `_freno_disfraz()`
            _LLAVES_T1[:] = [_ll9d]
            _qsw = armar([(1100, {'Tipo': nd, 'Detalle': 'Showsero🇧🇮', 'Origen': 'evento #563'})], ev9)
            _LLAVES_T1[:] = [_ll9]
            ok('🎭 La cuenta de Vilca se anotó así en 2 eventos, pero no lo uno solo: esa cuenta también anotó a «danu»'
               in _qsw[0]['pistas'],
               '«Showsero»: la pista dice que la cuenta de Vilca también anotó a DANU, que es otra persona')
            globals()['DISFRAZ_SOLO'] = False
            ok(reglas(q9[:1], ev9, dry=True, todas=q9[:1]) == set() and not _SOLAS,
               'con la regla apagada no se cierra nada')
            globals()['DISFRAZ_SOLO'] = True
            _h9 = reglas(q9[:1], ev9, dry=True, todas=q9[:1])
            _s9 = next((x for x in _SOLAS if x['p']['id'] == q9[0]['id']), {})
            ok(_h9 == {q9[0]['id']} and _s9.get('regla') == 'disfraz'
               and _s9.get('r') == 'Es Verc (en sus 3 eventos)'
               and _s9.get('escribio') == {'quien': sorted(_e9[2]), 'par': ['Leopold sedar', 'Verc']},
               'prendida, la cierra como Verc en sus 3 eventos, con su regla, las 3 claves y el par que «Deshacer» saca')
            _SOLAS[:] = []
            _ap9 = {'id': 'ap9', 'tipo': 'Alias posible',
                    'detalle': 'DOS NOMBRES: «Leopold sedar» → «Verc» · cuenta ' + _VE}
            _nd9 = {'id': 'nd9', 'tipo': nd, 'detalle': 'Leopold sedar 🇨🇱'}
            ok(reglas(q9[:1], ev9, dry=True, todas=q9[:1] + [_ap9]) == set() and not _SOLAS
               and reglas(q9[:1], ev9, dry=True, todas=q9[:1] + [_nd9]) == set() and not _SOLAS,
               'si Dlx ya contestó «¿Leopold sedar es Verc?» o «¿quién es Leopold sedar?» con otra bandera (aunque '
               'no se haya aplicado), no se toca')
            # 🔴 …ni lo que ya se aplicó (revisión del punto 9, 20/11/2026): «Es alguien nuevo» a la 🇦🇷 del #593, ya
            # resuelto en `Pendientes`, no deja clave `quien`, y el barrido de la 🇸🇳 lo volvía a meter como Verc
            ok(reglas(q9[:1], ev9, dry=True, todas=q9[:1], hechas_dlx=[(77, {'Tipo': nd, 'Detalle': 'Leopold sedar 🇦🇷',
                                                                             'Resolución': NUEVO})]) == set()
               and not _SOLAS, '… ni si ya lo contestó y se aplicó (las filas que Dlx resolvió en Pendientes)')
            _SOLAS_D['d'] = {'solas': [], 'deshechas': [], 'pares_deshechos': [['leopoldsedar', 'verc']]}
            ok(reglas(q9[:1], ev9, dry=True, todas=q9[:1]) == set() and not _SOLAS,
               '… ni si deshizo esa unión alguna vez')
            # ↩️ «DESHACER» DE VERDAD (revisión del punto 9, 20/11/2026): «Leopold sedar 🇸🇳» (#563) se cierra, Dlx la
            # deshace, y la 🇦🇷 (#593), abierta, no tiene que volver a meter con Verc el #563
            _q593 = armar([(1041, {'Tipo': nd, 'Detalle': 'Leopold sedar 🇦🇷', 'Origen': 'evento #593'})], ev9)
            _ll9['593']['tabla'] = [['Leopold sedar 🇦🇷', 'Octavos', 1250]]
            _ll9['593']['rondas'] = [{'r': 'Octavos', 'b': [[['Tam', 'Leopold sedar 🇦🇷'], 'Tam', '']]}]
            # la 🇦🇷 deshecha antes por otra cosa: su evento sigue siendo suyo (`tapados` con las deshechas)
            _SOLAS_D['d'] = {'solas': [], 'deshechas': [_q593[0]['id']]}
            _h9b = reglas(q9[:1] + _q593, ev9, dry=True, todas=q9[:1] + _q593)
            _s9b = next((x for x in _SOLAS if x['p']['id'] == q9[0]['id']), {})
            ok(_h9b == {q9[0]['id']} and len(_s9b.get('escribio', {}).get('quien') or ()) == 2,
               'la 🇸🇳 (#563) se lleva el #565; el #593 tiene su propia pregunta (la 🇦🇷), aunque esté deshecha')
            _SOLAS_D['d'] = {'solas': [dict(_s9b, id=q9[0]['id'], t=_ahora_ms(), rk='disfraz')], 'deshechas': []}
            _SOLAS[:] = []
            with io.open(_dec9, 'w', encoding='utf-8') as f:
                json.dump({'quien': {kq: {'es': 'Verc', 'antes': 'Leopold sedar', 'por': 'el ciclo (disfraz)'}
                                     for kq in _s9b['escribio']['quien']}}, f, ensure_ascii=False)
            _dsh9 = deshacer([q9[0]['id']], dry=False)
            ok(_dsh9 == [q9[0]['id']] and ('leopoldsedar', 'verc') in pares_deshechos()
               and not (_decisiones().get('quien') or {}),
               '«Deshacer» del disfraz saca sus 2 claves y guarda el par, como el de un alias')
            ok(reglas(q9[:1] + _q593, ev9, dry=True, todas=q9[:1] + _q593) == set() and not _SOLAS,
               '… y la 🇦🇷 del #593 ya no la vuelve a unir: el par quedó deshecho')
            # …y aunque el par no esté, lo que escribió algo deshecho y lo que ya está decidido no entran al barrido
            _SOLAS_D['d'] = {'solas': [{'id': 'z9', 'deshecha': 1,
                                        'escribio': {'quien': ['qcyo rapeen 10 · FFA · 03/11 · Leopold sedar 🇸🇳']}}],
                             'deshechas': ['z9']}
            _ll9['593']['tabla'] = [['Leopold sedar 🇸🇳', 'Octavos', 1250]]
            _ll9['593']['rondas'] = [{'r': 'Octavos', 'b': [[['Tam', 'Leopold sedar 🇸🇳'], 'Tam', '']]}]
            _nd65 = (disfraz_en(q9[0], ev9, _ll9) or [0, 0, 0, []])[3]
            _SOLAS_D['d'] = {'solas': [], 'deshechas': []}
            with io.open(_dec9, 'w', encoding='utf-8') as f:
                json.dump({'quien': {'QCYO RAPEEN 12 · FFA · 08/11 · Leopold sedar 🇸🇳': {'es': 'Tam'}}}, f,
                          ensure_ascii=False)
            _nd93 = (disfraz_en(q9[0], ev9, _ll9) or [0, 0, 0, []])[3]
            ok(_nd65 == ['563', '593'] and _nd93 == ['563', '565'],
               'en el barrido no entra la clave de algo deshecho (#565) ni la que ya está en `quien` (#593)')
            with io.open(_dec9, 'w', encoding='utf-8') as f:
                json.dump({}, f)
            # dos preguntas abiertas del mismo nombre no se llevan las dos el evento sin pregunta
            _q593b = armar([(1042, {'Tipo': nd, 'Detalle': 'Leopold sedar 🇸🇳', 'Origen': 'evento #593'})], ev9)
            _q593b[0]['id'] = 'otra9'
            _SOLAS[:] = []
            _dos9 = reglas(q9[:1] + _q593b, ev9, dry=True, todas=q9[:1] + _q593b)
            _cl9 = [kq for x in _SOLAS for kq in (x.get('escribio') or {}).get('quien') or ()]
            ok(len(_dos9) == 2 and len(_cl9) == len(set(_cl9)) == 3,
               'dos preguntas de «Leopold sedar 🇸🇳» (#563 y #593): el #565, que no tiene pregunta, va con una sola')
            _SOLAS[:] = []
            # 🎭 el «no» de Dlx después: lo que el disfraz escribió se saca (`disfraz_desmentido()`)
            _qd = {'_leeme': 'la nota del archivo, que es un texto', 'a · FFA · 01/11 · Leopold sedar 🇸🇳': {'es': 'Verc', 'antes': 'Leopold sedar', 'por': 'el ciclo (disfraz)'},
                   'b · FFA · 02/11 · Leopold sedar 🇸🇳': {'es': 'Verc', 'antes': 'Leopold sedar', 'por': 'Dlx (✅ Decidir)'},
                   'c · FFA · 03/11 · Showsero': {'es': 'Vilca', 'antes': 'Showsero', 'por': 'el ciclo (disfraz)'}}
            ok(disfraz_desmentido(_qd, {'no_confundir': [['Leopold sedar', 'Verc', 'Dlx']]}) == ['a · FFA · 01/11 · Leopold sedar 🇸🇳']
               and disfraz_desmentido(_qd, {}, [('showsero', 'vilca')]) == ['c · FFA · 03/11 · Showsero']
               and disfraz_desmentido(_qd, {}) == [],
               'si Dlx dice después que «Leopold sedar» no es Verc (DOS NOMBRES, 4.37), sale lo que escribió el disfraz; '
               'lo que escribió él, no')
            ok(claves_quien([{'escribio': {'quien': 'a · FFA · 01/10 · x'}}, {'escribio': {'quien': ['b', 'c']}},
                             {'escribio': {'alias': ['x', 'y']}}]) == ['a · FFA · 01/10 · x', 'b', 'c'],
               '«Deshacer» saca la clave de R21 y las del disfraz, una por evento')
        finally:
            _DATOS.clear()
            _DATOS.update(_g9[0])
            _SOLAS_D.clear()
            _SOLAS_D.update(_g9[1])
            _SOLAS[:] = _g9[2]
            _LLAVES_T1[:] = _g9[3]
            globals()['DISFRAZ_SOLO'] = _g9[4]
            _AKAS[:] = _g9[5]
            globals()['_con_rol_en'] = _g9[6]
            globals()['DECISIONES'] = _g9[7]
            globals()['_guardar_solas'] = _g9[8]
        # ⚔️ LA CUENTA DICE UNA PERSONA Y LA LLAVE DICE DOS (la auditoría de los lectores, punto 18, 19/11/2026): DUO
        # STYLE 2 VS 2 EDICION 4 (#602, DDS, 10/10) dice «[VILCA Y DANU]» en octavos, cuartos y semis, y el 16/11
        # `por_discord()` unió «DANU» → Vilca porque la única cuenta de la Liga que en Discord se llamaba «danu» era la de
        # Vilca. Las llaves, como las guardaba `llaves_t1.json` ese día. Ver `juntos_en_llaves()`
        print('\n  la cuenta dice una persona y la llave dice dos (DANU y Vilca, #602) y el repechaje (#549)')
        import construir_akas as _AK18
        _g18 = (dict(_DATOS), dict(_SOLAS_D), list(_SOLAS), list(_LLAVES_T1), list(_AKAS), _AK18.cargar)
        try:
            _VI, _MK = '846870712950194196', '897942226955563068'
            _L602 = {'n': 602, 'sv': 'DDS', 'fecha': '10/10', 'rondas': [
                {'r': 'Octavos', 'b': [[['AbrahamH, Chop', 'CrisZJ, PIPA'], 'AbrahamH, Chop', ''],
                                       [['Vilca, DANU', 'Nobu, NIT NATION'], 'Vilca, DANU', '']]},
                {'r': 'Cuartos', 'b': [[['Vilca, DANU', 'CrisZJ, NXUZ'], 'Vilca, DANU', '']]},
                {'r': 'Semifinales', 'b': [[['AbrahamH, Chop', 'Vilca, DANU'], 'AbrahamH, Chop', '']]}]}
            # IDS V.3 (#549, URBF, 30/10): Makmah pierde con Agus y vuelve en la batalla de cuatro. ⚠️ EL REPECHAJE ES REAL Y
            # LA GRAFÍA ES SUPUESTA (revisión del punto 18, 20/11/2026): la llave guardada dice «Makmah» las dos veces desde
            # su primera versión (d6727f615), y ninguna pregunta «MAKMA» salió del #549. El caso real de punta a punta de
            # «misma ronda» es la réplica del #632, más abajo
            _L549 = {'n': 549, 'sv': 'URBF', 'fecha': '30/10', 'rondas': [
                {'r': 'Octavos', 'b': [[['Agus', 'Makmah'], 'Agus', ''],
                                       [['Vandu', 'Walker', 'MAKMA', 'ONDADISKO'], 'Vandu, Walker',
                                        'triple (4 bandas, pasan 2)']]}]}
            _ll18 = {'602': _L602, '549': _L549}
            _t3 = [('602', 'Octavos', 'lado'), ('602', 'Cuartos', 'lado'), ('602', 'Semifinales', 'lado')]
            ok(juntos_en_llaves('Vilca', 'danu', _ll18) == (_t3, []),
               'en el #602 «DANU» y Vilca van en el mismo lado en octavos, cuartos y semis: son dos personas')
            _despues = {'602': dict(_L602, rondas=[
                {'r': R['r'], 'b': [[[x.replace('DANU', 'Vilca') for x in b[0]]] + b[1:] for b in R['b']]}
                for R in _L602['rondas']])}
            ok(juntos_en_llaves('Vilca', 'danu', _despues, {'danu': 'vilca'}) == (_t3, []),
               '… y después de unirlos también se ve: «Vilca, Vilca» son dos lugares de una persona')
            ok(juntos_en_llaves('Makmah', 'makma', _ll18) == ([], [('549', 'Octavos')]),
               '«MAKMA» y Makmah en octavos del #549, en batallas distintas: puede ser el repechaje, sólo se pregunta')
            _rep = {'549': dict(_L549, rondas=[{'r': 'Octavos', 'b': [
                [['Agus', 'Makmah'], 'Agus', ''], [['Vandu', 'Walker', 'Makmah', 'ONDADISKO'], 'Vandu, Walker', '']]}])}
            ok(juntos_en_llaves('Makmah', 'makma', _rep, {'makma': 'makmah'}) == ([], []),
               'si ya es la misma persona, la misma ronda no dice nada: el repechaje no se marca')
            ok(juntos_en_llaves('Vilca', 'danu', {'1': {'rondas': [{'r': 'Final', 'b': [[['Vilca', 'DANU'], 'Vilca', '']]}]}})
               == ([('1', 'Final', 'batalla')], []), 'enfrentados también son dos: nadie pelea contra sí mismo')
            _l492 = {'492': {'rondas': [{'r': 'Cuartos', 'b': [[['NC, Snake, Snake NC', 'Teo, DO-C'], 'NC, Snake, Snake NC', '']]}]}}
            _j492 = juntos_en_llaves('Snake', 'snakenc', _l492)
            ok(_j492 == ([('492', 'Cuartos', 'lado_de_mas')], [])
               and 'puede ser el mismo escrito dos veces o dos personas' in juntos_dicho('Snake NC', 'Snake', *_j492)
               and 'son dos personas' not in juntos_dicho('Snake NC', 'Snake', *_j492),
               '«Snake NC» en el lado de Snake (#492, OKINAWA V.2, 19/10): se pregunta, pero en un 2v2 un lado de tres tiene '
               'un nombre de más, y no se dice «son dos personas»')
            ok(juntos_en_llaves('Raizer', 'replicaraizer', {'632': {'rondas': [{'r': 'Cuartos', 'b': [
                [['Dios', 'Raizer', "4'C 🇲🇽"], 'Dios', 'triple (3 bandas)'], [['Dios', 'REPLICA : RAIZER'], 'Dios', '']]}]}})
               == ([], [('632', 'Cuartos')]),
               'la réplica de una batalla (#632, RANKED 2, 13/11) es la misma ronda: se pregunta, aunque sea él')
            ok(juntos_en_llaves('Paria', 'pariasinremedio', {'375': {'rondas': [
                {'r': 'Octavos', 'b': [[['Paria, PRRR', 'X, Y'], 'Paria, PRRR', '']]},
                {'r': 'Cuartos', 'b': [[['PARIA SIN REMEDIO, PRRR', 'Z, W'], 'PARIA SIN REMEDIO, PRRR', '']]}]}}) == ([], []),
               'en rondas distintas no dice nada: «PARIA» crece a «PARIA SIN REMEDIO» de una ronda a otra (VOL 18 2VS2)')
            # y `por_discord()` de punta a punta, con la cuenta de Vilca llamándose «danu» (el caché de apodos del 16/11)
            _AK18.cargar = lambda: {}
            _AKAS[:] = [{}]
            _SOLAS_D['d'] = {'solas': [], 'deshechas': []}
            _SOLAS[:] = []
            _DATOS.update({'padron': [{'raw': 'Vilca', 'pais': 'Perú', 'discord_id': _VI},
                                      {'raw': 'Makmah', 'pais': 'Venezuela', 'discord_id': _MK}],
                           'apodos': {'danu': {_VI}, 'makma': {_MK}}, 'donde': {_VI: ['DDS'], _MK: ['URBF']}, 'en': {},
                           'servidores_de': {}, 'inscritos': {}, 'podio': {}, 'identidad': {}, 'llamada': {},
                           'inscritos_hist': {'filas': []}, 'anuncios': {'inscripciones': []}, 'gente_eventos': {}})
            _DATOS.pop('lista_por_id', None)
            _LLAVES_T1[:] = [_ll18]
            ev18 = {'602': ('(sin titulo)', 'DDS', '10/10'), '549': ('IDS V.3', 'URBF', '30/10')}
            q18 = armar([(140, {'Tipo': nd, 'Detalle': 'DANU', 'Origen': 'evento #602'}),
                         (141, {'Tipo': nd, 'Detalle': 'MAKMA', 'Origen': 'evento #549'})], ev18)
            ok(_cuenta_de(q18[0], ev18) == ([_VI], 'Discord') and por_discord(q18, {}, ev18, dry=True) == set(),
               'la cuenta dice Vilca y la llave dice dos: no se une «DANU»; «MAKMA» tampoco, queda la pregunta')
            ok('En Discord es la cuenta de «Vilca»' in q18[0]['pistas']
               and '⚔️ En el #602 «DANU» y Vilca van en el mismo lado (Octavos, Cuartos y Semifinales): son dos '
                   'personas' in q18[0]['pistas'],
               'y la pregunta dice por qué, al lado de «En Discord es la cuenta de Vilca»')
            ok('⚔️ En el #549 «MAKMA» y Makmah están en Octavos, en batallas distintas: si fue un repechaje'
               in q18[1]['pistas'], 'el repechaje se pregunta, con la prueba a la vista')
            _LLAVES_T1[:] = [{}]
            ok(por_discord(q18, {}, ev18, dry=True) == {q18[0]['id'], q18[1]['id']}
               and [x['escribio'] for x in _SOLAS] == [{'alias': ['DANU', 'Vilca']}, {'alias': ['MAKMA', 'Makmah']}],
               'sin esas llaves se unen como antes: lo que frena es la llave')
            _SOLAS[:] = []
            # ⚔️ LOS OTROS CAMINOS DE `por_discord()` (revisión del punto 18, 20/11/2026): el commit decía «por ninguno de
            # sus cuatro caminos» y sólo se probaba el de la cuenta
            _LLAVES_T1[:] = [_ll18]
            _DATOS.update({'apodos': {}, 'donde': {}})
            # (1) «el nombre que crece»: la llave del #602 escribe «DANU» y después «Vilca», y sin cuenta
            _DATOS['identidad'] = {'sintitulo|DDS|10/10': {'crece': [['DANU', 'Vilca']]}}
            q18c = armar([(142, {'Tipo': nd, 'Detalle': 'DANU', 'Origen': 'evento #602'})], ev18)
            _crece = por_discord(q18c, {}, ev18, dry=True)
            _LLAVES_T1[:] = [{}]
            _crece_sin = por_discord(q18c, {}, ev18, dry=True)
            _SOLAS[:] = []
            ok(_crecio_de(q18c[0], ev18, _DATOS['padron'], {}) == 'Vilca' and _crece == set() and _crece_sin == {q18c[0]['id']},
               'el nombre que crece tampoco une lo que la llave desmiente (#602); sin la llave, sí')
            # (2) «la cuenta se anotó como alguien de la Lista»: una cuenta fuera de la Lista que se llama «danu» y se anotó
            # «Vilca», con la fila de Vilca sin cuenta
            _DATOS['identidad'] = {}
            _DATOS.update({'padron': [{'raw': 'Vilca', 'pais': 'Perú', 'discord_id': ''}],
                           'apodos': {'danu': {'777'}}, 'donde': {'777': ['DDS']}, 'inscritos': {'DDS': {'vilca': {'777'}}}})
            _DATOS.pop('lista_por_id', None)
            q18i = armar([(143, {'Tipo': nd, 'Detalle': 'DANU', 'Origen': 'evento #602'})], ev18)
            _LLAVES_T1[:] = [_ll18]
            _insc_c = por_discord(q18i, {}, ev18, dry=True)
            _LLAVES_T1[:] = [{}]
            _insc_sin = por_discord(q18i, {}, ev18, dry=True)
            _SOLAS[:] = []
            ok(_se_anoto_como('777', _DATOS['padron']) == 'Vilca' and _insc_c == set() and _insc_sin == {q18i[0]['id']},
               '… ni la cuenta que se anotó como alguien de la Lista (Vilca, sin cuenta cargada); sin la llave, sí')
            # 📜 LA PISTA CON EL HISTORIAL (revisión del punto 18, 20/11/2026): después de «Deshacer», con el caché de
            # verdad la cuenta de Vilca ya no se llama «danu», y lo único que queda es que se anotó así 4 veces en LKR
            _LLAVES_T1[:] = [_ll18]
            _DATOS.update({'padron': [{'raw': 'Vilca', 'pais': 'Perú', 'discord_id': _VI}], 'apodos': {}, 'donde': {},
                           'inscritos': {}, 'inscritos_hist': {'filas': [
                               ['1561000000000000000', 'LKR', _VI, 'danu', ''], ['1563000000000000000', 'LKR', _VI, 'danu', ''],
                               ['1565000000000000000', 'LKR', _VI, 'danu', ''], ['1569000000000000000', 'LKR', _VI, 'danu', '']]}})
            for _k18 in ('lista_por_id', 'hist_idx', 'hist_por', 'veces_idx'):
                _DATOS.pop(_k18, None)
            q18h = armar([(144, {'Tipo': nd, 'Detalle': 'DANU', 'Origen': 'evento #602'})], ev18)
            ok('📜 En la temporada se anotó así la cuenta de Vilca' in q18h[0]['pistas']
               and '⚔️ En el #602 «DANU» y Vilca van en el mismo lado (Octavos, Cuartos y Semifinales): son dos personas, '
                   'aunque la cuenta que se anotó así sea la de Vilca' in q18h[0]['pistas']
               and 'Por eso no se une solo' not in q18h[0]['pistas'],
               'sin el apodo «danu», la pista del historial va con lo que dice la llave del #602 (y sin «por eso»)')
            # ⚠️ «por eso no se une solo» sólo si `por_discord()` la habría unido: con la cuenta fuera de DDS, no
            _DATOS.update({'apodos': {'danu': {_VI}}, 'donde': {_VI: ['DDS']}, 'inscritos_hist': {'filas': []}})
            for _k18 in ('hist_idx', 'hist_por', 'veces_idx'):
                _DATOS.pop(_k18, None)
            _q18d = armar([(145, {'Tipo': nd, 'Detalle': 'DANU', 'Origen': 'evento #602'})], ev18)
            _DATOS['donde'] = {_VI: ['URBF']}
            _q18f = armar([(146, {'Tipo': nd, 'Detalle': 'DANU', 'Origen': 'evento #602'})], ev18)
            ok('van en el mismo lado (Octavos, Cuartos y Semifinales): son dos personas, aunque la cuenta diga que es Vilca. '
               'Por eso no se une solo' in _q18d[0]['pistas']
               and 'aunque la cuenta diga que es Vilca' in _q18f[0]['pistas']
               and 'Por eso no se une solo' not in _q18f[0]['pistas'],
               '«por eso no se une solo» sólo si la habría unido: con la cuenta de Vilca fuera de DDS, se dice el hecho')
        finally:
            _DATOS.clear()
            _DATOS.update(_g18[0])
            _SOLAS_D.clear()
            _SOLAS_D.update(_g18[1])
            _SOLAS[:] = _g18[2]
            _LLAVES_T1[:] = _g18[3]
            _AKAS[:] = _g18[4]
            _AK18.cargar = _g18[5]
        # ⚔️ JUGARON JUNTOS O EN CONTRA: LA LIGA Y EL EQUIPO (la auditoría de los lectores, punto 19, 19/11/2026). FMS
        # Perú J3 (DDF, 13/10, msg 1559695385902059541): «CRIZJ vs PIPAS», y el 15/10 Dlx unió Pipas → CrisZJ por el
        # #408. `_jugaron_juntos()` sólo miraba `Resultados`, así que la pista decía «nunca jugaron la misma llave»; y
        # «PIPA» (#602, DDS, 10/10) sugería «¿Será CrisZJ?» con la llave diciendo «[CRIZJ Y PIPA]». Las 13 batallas
        # reales de CRIZJ, CRISZJ y PIPAS (`datos/ligas.json`, 13/11) y la llave del #602 como la guarda `llaves_t1.json`
        print('\n  jugaron juntos o en contra: la liga (CRIZJ vs PIPAS, FMS Perú, 13/10) y el equipo (PIPA, #602)')
        _g19 = (dict(_DATOS), list(_LLAVES_T1), list(_AKAS), dict(_ALIAS_EXTRA))
        try:
            _fp19 = [['1557138200290529313', '2026-10-06T21:11:17Z', 1, 'CRIZJ', 'NEXUS', 'NEXUS', 'directa', ''],
                     ['1557141675460137072', '2026-10-06T21:25:05Z', 1, 'LSD', 'PIPAS', 'LSD', 'directa', ''],
                     ['1557151769702957208', '2026-10-06T22:05:12Z', 1, 'PIPAS', 'DREXX', 'DREXX', 'directa', ''],
                     ['1557155534686134314', '2026-10-06T22:20:10Z', 1, 'CRIZJ', 'SILENCE', 'SILENCE', 'directa', ''],
                     ['1557814887151833099', '2026-10-08T18:00:11Z', 2, 'CRISZJ', 'DOMINICK', 'CRISZJ', 'directa', ''],
                     ['1557826883758858321', '2026-10-08T18:47:52Z', 2, 'PIPAS', 'NEXUS', 'PIPAS', 'directa', ''],
                     ['1558287387149336587', '2026-10-10T01:17:44Z', 2, 'JEIXDER', 'PIPAS', 'JEIXDER', 'directa', ''],
                     ['1558599598531022859', '2026-10-10T21:58:21Z', 3, 'DREXX', 'CRISZJ', 'CRISZJ', 'directa', ''],
                     ['1558626659580649583', '2026-10-10T23:45:53Z', 3, 'DOMINICK', 'PIPAS', 'DOMINICK', 'directa', ''],
                     ['1558924510663544924', '2026-10-11T19:29:26Z', 3, 'PIPAS', 'SOL', 'SOL', 'directa', ''],
                     ['1559321821692694599', '2026-10-12T21:48:13Z', 3, 'FISICS', 'CRIZJ', 'CRIZJ', 'directa', ''],
                     ['1559695385902059541', '2026-10-13T22:32:37Z', 3, 'CRIZJ', 'PIPAS', 'CRIZJ', 'directa', ''],
                     ['1560026077584294039', '2026-10-14T20:26:40Z', 3, 'CRIZJ', 'LSD', 'LSD', 'directa', '']]
            _lg19 = {'fms-peru': {'n': 'FMS Perú', 'sv': 'DDF', 'batallas': _fp19}}
            _al19 = {'crizj': 'criszj', 'criezj': 'criszj', 'pipas': 'criszj'}
            _yo19 = [('FMS Perú', '13/10', '1559695385902059541', 'contra')]
            ok(juntos_en_ligas('CrisZJ', 'Pipas🇵🇪', _lg19, _al19) == _yo19,
               'con el alias puesto, «CRIZJ vs PIPAS» es la prueba: CrisZJ contra «Pipas» en FMS Perú, el 13/10')
            ok(juntos_en_ligas('CrisZJ', 'Pipas', _lg19, {'crizj': 'criszj'}) == _yo19,
               '… y antes del alias (el 13/10 «Pipas» no era nadie) también')
            ok(juntos_en_ligas('CrisZJ', 'pipas', _lg19, {}, lambda sv: {'crizj': 'CrisZJ'} if sv == 'DDF' else {}) == _yo19
               and juntos_en_ligas('CrisZJ', 'pipas', _lg19, {}) == [],
               'el nombre del jurado se lee como en la tabla, con el alias de ESE servidor; sin ninguno, «CRIZJ» no es nadie')
            ok(juntos_en_ligas('JEIXDER', 'SOL', _lg19, _al19) == [] and juntos_en_ligas('', 'pipas', _lg19, _al19) == [],
               'dos que no se cruzaron en esas batallas no dicen nada')
            ok(juntos_en_ligas('CrisZJ', 'PIPA', {'x': {'n': 'Liga de parejas', 'sv': 'DDS', 'batallas': [
                ['1', '2026-10-20T01:00:00Z', 1, 'CRIZJ Y PIPA', 'VILCA Y DANU', 'VILCA Y DANU', 'directa', '']]}}, _al19)
               == [('Liga de parejas', '20/10', '1', 'lado')], 'en una liga de parejas, el mismo lado también cuenta')
            # y `_jugaron_juntos()` de punta a punta: la liga, la llave guardada y `Resultados`
            _DATOS.update({'ligas': {'ligas': _lg19}, 'akas_a_mano': {},
                           'res_filas': [[602, '10/10', 'DDS', '16+', 'CrisZJ'], [602, '10/10', 'DDS', '16+', 'PIPA'],
                                         [408, '05/10', 'DDF', '8-15', 'CrisZJ'], [613, '18/10', 'LKR', '16+', 'BTRX']]})
            for _x in ('idx_ligas', 'idx_llaves', 'al_norm'):
                _DATOS.pop(_x, None)
            _AKAS[:] = [{'alias': {'crizj': 'CrisZJ', 'criezj': 'CrisZJ', 'pipas': 'CrisZJ'}}]
            _ALIAS_EXTRA.clear()
            _LLAVES_T1[:] = [{'602': {'n': 602, 'sv': 'DDS', 'fecha': '10/10', 'rondas': [
                {'r': 'Octavos', 'b': [[['AbrahamH, Chop', 'CrisZJ, PIPA'], 'AbrahamH, Chop', '']]},
                {'r': 'Cuartos', 'b': [[['Vilca, DANU', 'CrisZJ, NXUZ'], 'Vilca, DANU', '']]}]}}]
            ok(_jugaron_juntos('CrisZJ', 'Pipas') == [('FMS Perú (13/10)', 'liga')],
               'con el alias de Pipas, la liga dice que se enfrentaron: ya no «nunca jugaron la misma llave»')
            ok(_jugaron_juntos('CrisZJ', 'PIPA') == [('#602', 'lado')],
               '«PIPA» y CrisZJ van en el mismo lado en el #602: el equipo, y la misma llave de Resultados no se repite')
            ok(_jugaron_juntos('CrisZJ', 'Dominick') == [('FMS Perú (08/10 y 10/10)', 'liga')]
               and _jugaron_juntos('CrisZJ', 'BTRX') == [],
               'contra Dominick, dos veces (una como CRISZJ y otra como PIPAS); quien no se cruzó con él, nada')
            _LLAVES_T1[:] = [{}]
            ok(_jugaron_juntos('CrisZJ', 'PIPA') == [('#602', 'llave')] and _jugaron_juntos('CrisZJ', 'PIPA', resultados=False) == [],
               'sin la llave guardada queda lo de antes, la misma llave de Resultados, y sin Resultados nada')
            ok(juntos_contra_dicho([('#512', 'batalla'), ('#536', 'batalla'), ('FMS Perú (13/10)', 'liga'), ('#516', 'llave')])
               == 'se enfrentan en el #512 y el #536, se enfrentaron en FMS Perú (13/10) y jugaron la misma llave (#516)',
               'y dicho en palabras')
            _LLAVES_T1[:] = [{'602': {'n': 602, 'sv': 'DDS', 'fecha': '10/10', 'rondas': [
                {'r': 'Octavos', 'b': [[['AbrahamH, Chop', 'CrisZJ, PIPA'], 'AbrahamH, Chop', '']]}]}}]
            _DATOS.pop('idx_llaves', None)
            _DATOS.update({'padron': [{'raw': 'CrisZJ', 'pais': 'Perú', 'discord_id': '1462237816829513971'}],
                           'apodos': {}, 'donde': {}, 'en': {}, 'servidores_de': {}, 'inscritos': {}, 'podio': {},
                           'identidad': {}, 'llamada': {}, 'inscritos_hist': {'filas': []},
                           'anuncios': {'inscripciones': []}, 'gente_eventos': {}, 'eventos': {}})
            _DATOS.pop('lista_por_id', None)
            # la pregunta del #408 si se volviera a hacer: la cuenta de CrisZJ anotó «pipas» (DDF, 06/10 01:33 UTC)
            _p408 = {'id': 'p408', 'tipo': 'Nombre desconocido', 'detalle': 'Pipas🇵🇪', 'origen': 'evento #408',
                     'origenes': ['evento #408'], 'match': '', 'filas': [1], 'variantes': ['Pipas🇵🇪'], 'link': '',
                     'donde': '', '_insc': [{'id': '1462237816829513971', 'usuario': 'criszj', 'nombre': 'pipas',
                                             'sv': ['DDF'], 'real': 'CrisZJ', 'dueno': '', 'rol': False}]}
            _pi = _pistas(_p408)
            ok('⚔️ CrisZJ y este nombre se enfrentaron en FMS Perú (13/10): ahí son dos personas' in _pi
               and 'nunca jugaron' not in _pi, 'la pista de la cuenta dice la batalla de la liga')
            _p602 = {'id': 'p602', 'tipo': 'Nombre desconocido', 'detalle': 'PIPA', 'origen': 'evento #602',
                     'origenes': ['evento #602'], 'match': 'CrisZJ, Pipo, Pipe', 'filas': [2], 'variantes': ['PIPA'],
                     'link': '', 'donde': '', '_insc': []}
            _pi = _pistas(_p602)
            ok('⚔️ No es CrisZJ: CrisZJ y este nombre van en el mismo lado en el #602' in _pi
               and '¿Será Pipo o Pipe?' in _pi and '¿Será CrisZJ' not in _pi,
               '«PIPA» ya no sugiere a CrisZJ: la llave dice que son pareja, y queda dicho por qué')
            _LLAVES_T1[:] = [{}]
            _DATOS.pop('idx_llaves', None)
            _DATOS['res_filas'] = [[602, '10/10', 'DDS', '16+', 'CrisZJ'], [602, '10/10', 'DDS', '16+', 'PIPA']]
            ok('¿Será CrisZJ o Pipo o Pipe?' in _pistas(_p602),
               'y la misma llave de Resultados sola no la descarta: el que pasa de ronda por parecido deja dos filas')
            # ⚔️ UN AKA DE LA LIGA NO DESCARTA UNA SUGERENCIA (revisión del punto 19, 20/11/2026): con «Pipas» → CrisZJ y una
            # pregunta abierta por «CRIZJ», «CRIZJ vs PIPAS» (FMS Perú, 13/10) decía «No es CrisZJ», y justo cuando una batalla
            # da alguien contra sí mismo hay un AKA equivocado. Para la pista de la cuenta, sí sirve
            _AKAS[:] = [{'alias': {'pipas': 'CrisZJ'}}]
            for _x in ('idx_ligas', 'al_norm'):
                _DATOS.pop(_x, None)
            _DATOS['res_filas'] = []
            _pcz = {'id': 'pcz', 'tipo': 'Nombre desconocido', 'detalle': 'CRIZJ', 'origen': 'evento #408',
                    'origenes': ['evento #408'], 'match': 'CrisZJ', 'filas': [3], 'variantes': ['CRIZJ'], 'link': '',
                    'donde': '', '_insc': []}
            _pi = _pistas(_pcz)
            ok('¿Será CrisZJ?' in _pi and 'No es CrisZJ' not in _pi
               and _jugaron_juntos('CrisZJ', 'CRIZJ') == [('FMS Perú (13/10)', 'liga')]
               and _jugaron_juntos('CrisZJ', 'CRIZJ', por_alias=False) == [],
               '«CRIZJ» abierta sigue sugiriendo a CrisZJ: «CRIZJ vs PIPAS» es contra CrisZJ sólo por el AKA de Pipas')
            # 🪞 la batalla de liga contra sí mismo, a ✅ Decidir (revisión del punto 19, 20/11/2026), una vez por batalla
            _cs = {'1559695385902059541': ('CrisZJ', 'CRIZJ', 'PIPAS', '2026-10-13T22:32:37Z')}
            _fcs = contra_si_filas(_cs, _lg19)
            _dcs = 'CONTRA SÍ: batalla 1559695385902059541 · FMS Perú · 13/10 · «CRIZJ» vs «PIPAS»'
            _qcs = {'tipo': 'Alias posible', 'detalle': _dcs, 'match': 'los dos son CrisZJ', 'sug': '—'}
            _pcs = _pregunta(_qcs)
            ok(_fcs == [('Alias posible', CONTRA_SI_ORIGEN, _dcs, 'los dos son CrisZJ')]
               and contra_si_filas(_cs, _lg19, ya=[_dcs]) == [] and contra_si_filas({}, _lg19) == []
               and _pcs[2] == ['Ya lo revisé', 'Dejar para después']
               and 'hoy los dos nombres son la misma persona' in _pcs[0] and '¿Cuál de los dos AKAs sobra?' in _pcs[0]
               and interpretar(_qcs, 'Ya lo revisé') == ('cerrar', 'Ya lo revisé'),
               '«CRIZJ vs PIPAS» (FMS Perú, 13/10) va a ✅ Decidir una sola vez, con la liga, el día y los dos nombres')
        finally:
            _DATOS.clear()
            _DATOS.update(_g19[0])
            _LLAVES_T1[:] = _g19[1]
            _AKAS[:] = _g19[2]
            _ALIAS_EXTRA.clear()
            _ALIAS_EXTRA.update(_g19[3])
        # 🔑 09/11/2026 (Dlx: «Sí, los 20»): la única cuenta con ese nombre EN EL SERVIDOR DEL EVENTO, aunque en la Liga
        # haya otra; con dos ahí, o con un nombre de dos letras, no
        ev6 = {'568': ('LA COPA CH', 'CH', '05/11'), '461': ('FVS UNDER', 'FVS', '22/10')}
        _antes6 = {x: _DATOS.get(x) for x in ('inscritos', 'podio', 'servidores_de', 'apodos', 'donde', 'en')}
        _DATOS.update({'inscritos': {}, 'podio': {},
                       # 61 está en la Lista, así que el json lo guarda con FVS; 60 también está en FFA y el json dice
                       # sólo eso: FVS sale del caché (ver `_servidores_de()`)
                       'servidores_de': {'60': ['FFA'], '61': ['DRA', 'FVS']},
                       'apodos': {'gutty': {'30', '31'}, 'omegax': {'40', '41'}, 'qz': {'50'}, 'force': {'60', '61'}},
                       'donde': {'30': ['CH'], '31': ['FFA'], '40': ['CH'], '41': ['CH', 'DRA'], '50': ['CH'],
                                 '60': ['FVS', 'FFA'], '61': ['DRA', 'FVS']},
                       'en': {'30': {'CH': {'gutty'}}, '31': {'FFA': {'gutty'}},
                              '40': {'CH': {'omegax'}}, '41': {'CH': {'omegax'}, 'DRA': {'omegax'}}, '50': {'CH': {'qz'}},
                              '60': {'FVS': {'force', 'forza'}, 'FFA': {'forza'}},
                              '61': {'DRA': {'force'}, 'FVS': {'forcedefvs'}}}})
        qs = armar([(120, {'Tipo': nd, 'Detalle': 'Gutty', 'Origen': 'evento #568'}),
                    (121, {'Tipo': nd, 'Detalle': 'OMEGAX🇪🇸', 'Origen': 'evento #568'}),
                    (122, {'Tipo': nd, 'Detalle': 'QZ🇦🇷', 'Origen': 'evento #568'}),
                    (123, {'Tipo': nd, 'Detalle': 'Force', 'Origen': 'evento #461'})], ev6)
        ok(_cuenta_de(qs[0], ev6) == (['30'], 'Discord_servidor') and _cuenta_de(qs[1], ev6) == (['40', '41'], 'Discord')
           and _cuenta_de(qs[2], ev6) == ([], 'Discord'),
           'la única cuenta con ese nombre en el servidor del evento es esa persona, aunque en otro servidor haya otra; '
           'con dos en ese servidor no se elige, y un nombre de dos letras no busca')
        ok(_cuenta_de(qs[3], ev6) == (['60'], 'Discord_servidor') and _servidores_de('60', _DATOS['servidores_de']) == ['FFA', 'FVS'],
           'con el nombre que usa EN ESE servidor: en FVS «Force» es Forza, no quien se llama así en DRA; y los servidores '
           'de una cuenta son los del json y los del caché juntos')
        ok(por_discord(qs, {}, ev6, dry=True) == {qs[0]['id'], qs[3]['id']},
           '… y entran a la Lista con esa cuenta, solos')
        _DATOS.update(_antes6)
        _guarda = _nombres_en_resultados
        try:
            globals()['_nombres_en_resultados'] = lambda: {'six', 'papa'}
            al = 'Alias posible'
            qs = armar([(110, {'Tipo': al, 'Detalle': "ID 1 ya pertenece a fila 3 (Xervoe 🇨🇱); no se asignó a 'xervœ'"}),
                        (111, {'Tipo': al, 'Detalle': "AKA 'o.e.p' (fila 622) ya tiene ID 5, el log trae 6"}),
                        (112, {'Tipo': al, 'Detalle': "AKA 'Ññ' (fila 407) ya tiene ID 7, el log trae 8"}),
                        (113, {'Tipo': nd, 'Detalle': 'SIX 🇦🇷 R', 'Origen': 'evento #375'}),
                        (114, {'Tipo': nd, 'Detalle': 'papa', 'Origen': 'evento #375'})], ev5)
            c = cierres_solos(qs, dry=True)

            def de(pref):
                return next(q['id'] for q in qs if q['detalle'].startswith(pref))
            ok(de('ID 1 ya') in c and de("AKA 'o.e.p'") in c and de("AKA 'Ññ'") not in c,
               '«¿es la misma persona?» se cierra sola cuando la respuesta se lee: la ligadura, o la otra cuenta ya es '
               'otra persona de la Lista; dos cuentas de la Liga siguen preguntando')
            ok(de('SIX') in c and de('papa') not in c,
               'un nombre que ya no está en ningún resultado se cierra; uno que sigue, se pregunta')
            globals()['_nombres_en_resultados'] = lambda: None
            ok(not cierres_solos([q for q in qs if q['tipo'] == nd], dry=True),
               'sin Resultados leído no se cierra ningún nombre')
        finally:
            globals()['_nombres_en_resultados'] = _guarda
        # 🔴 «¿Kochi2011 es otra cuenta de Kochi?» (#100 de ✅ Decidir, hoy #101) con el «no confundir» de Dlx del 12/11
        # en AKAs: se cierra como «otra persona», citando la nota. «¿0223 es Geoka?» (el #628: jugaron la misma llave
        # porque el lector escribió distinto al mismo equipo) sigue abierta: eso no es la palabra de Dlx
        _guarda_dd, _solas_dd = _dos_datos, list(_SOLAS)
        _SOLAS[:] = []
        try:
            _akk = {'no_confundir': [['Kochi 🇨🇱', 'Kochi2011', 'Dlx, 12/11/2026 («Sí, pásalos»): dos personas, dos '
                                      'cuentas; el de la Lista no es miembro de DDS y el de DDS es el que se anota ahí']]}
            _rdk = lambda n: norm(_sin_bandera(n))      # noqa: E731
            globals()['_dos_datos'] = lambda: (_rdk, {'kochi': 'Kochi', 'kochi2011': 'Kochi2011', '0223': '0223',
                                                      'geoka': 'Geoka'}, {'kochi': {'1'}}, _akk)
            _qk = armar([(1334, {'Tipo': 'Alias posible', 'Origen': DOS_C_ORIGEN,
                                 'Detalle': 'DOS CUENTAS: «Kochi2011» → «Kochi» · cuentas 1564405977493545130 y '
                                            '1357885526404894870'}),
                         (1350, {'Tipo': 'Alias posible', 'Origen': DOS_ORIGEN,
                                 'Detalle': 'DOS NOMBRES: «0223» → «Geoka» · cuenta 777'})], ev5)
            _ck = cierres_solos(_qk, dry=True)
            _kq = next(q['id'] for q in _qk if 'Kochi2011' in q['detalle'])
            ok(set(_ck) == {_kq} and _ck[_kq].startswith('otra persona') and '12/11/2026' in _ck[_kq]
               and any(x['p']['id'] == _kq and x['r'] == OTRA for x in _SOLAS),
               'cierres_solos: «¿Kochi2011 es Kochi?» se cierra «Es otra persona» con la nota de Dlx (12/11); «¿0223 es '
               'Geoka?» sigue abierta')
        finally:
            globals()['_dos_datos'] = _guarda_dd
            _SOLAS[:] = _solas_dd
        _rdx = lambda n: {'leopoldsedar': 'verc'}.get(norm(_sin_bandera(n)), norm(_sin_bandera(n)))  # noqa: E731
        _cpx = {'kochi': 1, 'kochi2011': 1, '0223': 1, 'geoka': 1, 'mato': 1, 'matmc': 1}
        _nk = nota_no_confundir('Kochi2011', 'Kochi', _akk, _rdx)
        ok(_nk and _nk.startswith('Dlx, 12/11/2026') and nota_no_confundir('0223', 'Geoka', _akk, _rdx) is None
           and cierre_dos('Kochi2011', 'Kochi', _rdx, _cpx, _nk).startswith('otra persona')
           and cierre_dos('0223', 'Geoka', _rdx, _cpx, None) == '' and cierre_dos('Mato', 'MAT MC', _rdx, _cpx, None) == ''
           # el alias Y el «no confundir» a la vez: choque de datos, no se cierra de ninguna manera
           and cierre_dos('Leopold sedar', 'Verc', _rdx, _cpx, '') == ''
           and cierre_dos('Leopold sedar', 'Verc', _rdx, _cpx, None).startswith('la misma persona')
           and cierre_dos('Nadie', 'Geoka', _rdx, _cpx, None).startswith('ya no hace falta'),
           'cierre_dos: «otra persona» sólo con un «no confundir» (Kochi2011, 12/11), nunca por jugar la misma llave '
           '(0223 y Geoka en el #628, Mato y MAT MC en el #521); con alias Y «no confundir», abierta')
        ok(_sugerencias('PichulaMc, PichulaMc, PichulaMc') == ['PichulaMc'], 'las sugerencias no se repiten')
    finally:
        _DATOS.clear()
        _DATOS.update(antes)
        _LLAVES_T1[:] = _ll_antes
    # 👥 una cuenta, dos nombres (Velatz y Shisui, 06/10/2026, y la revisión de esa noche)
    _rd = lambda n: {'shishui': 'shisui', 'cyk': 'crackandkrank'}.get(norm(_sin_bandera(n)), norm(_sin_bandera(n)))  # noqa: E731
    _ls = [{'raw': 'Velatz', 'discord_id': '1'}, {'raw': 'Mr.Kude', 'discord_id': '2'},
           {'raw': 'Player', 'discord_id': '3'}, {'raw': 'Org', 'discord_id': '4'}, {'raw': 'Cris', 'discord_id': '5'},
           {'raw': 'Alonso', 'discord_id': ''}, {'raw': 'EmiZor', 'discord_id': '9'}, {'raw': 'Mudo', 'discord_id': '13'},
           {'raw': 'Pcyka', 'discord_id': '12'}, {'raw': 'Dos', 'discord_id': '15'}, {'raw': 'DosBis', 'discord_id': '15'}]
    _cp = {k: k.title() for k in ('velatz', 'shisui', 'kude', 'player', 'steven', 'ana', 'bea', 'cris', 'pipas', 'rt',
                                    'alonso', 'zeta', 'emi', 'sol', 'amigo', 'juan', 'shinji', 'otro', 'xname')}
    _cp['crackandkrank'] = 'Crack and Krank'
    _i = lambda d, t, dia='2026-10-04', sv='FFA': {'discord_id': d, 'texto': t, 'cuando': dia + 'T20:00', 'servidor': sv}  # noqa: E731
    _ins = [_i('1', 'Shisui 🇯🇵'), _i('1', 'Shishui 🇯🇵', '2026-10-05'), _i('1', 'Velatz 🇨🇱'),
            _i('2', 'Kude 🇦🇷'), _i('2', 'Kude 🇦🇷', '2026-10-05'), _i('2', 'Jr 🇵🇪 (me pidió que lo inscriba)'),
            _i('3', 'Steven 🇨🇴'), _i('3', 'Player 🇻🇪'),
            _i('4', 'Ana'), _i('4', 'Ana', '2026-10-05'), _i('4', 'Bea'), _i('4', 'Bea', '2026-10-05'),
            _i('5', 'Pipas'), _i('5', 'Pipas', '2026-10-05'),
            _i('6', 'RT 🇲🇽'), _i('6', 'RT 🇲🇽', '2026-10-05'), _i('6', 'RT 🇲🇽', '2026-10-05'),
            _i('7', 'Alonso 🇨🇱'), _i('7', 'Alonso 🇨🇱', '2026-10-05'),
            _i('8', 'Zeta'), _i('8', 'Zeta', '2026-10-05'), _i('10', 'Zeta'),
            _i('9', 'Emi 🇲🇽'),
            _i('12', 'CyK'), _i('12', 'CyK', '2026-10-05'),
            _i('13', 'Amigo'), _i('13', 'Amigo', '2026-10-05'),
            _i('14', 'Juan 🇦🇷'), _i('14', 'Juan 🇦🇷', '2026-10-05'), _i('14', 'Pedro'), _i('14', 'Luis'),
            _i('16', 'Shinji 🇯🇵'), _i('16', 'Shinji 🇯🇵', '2026-10-05'),
            _i('15', 'Xname'), _i('15', 'Xname', '2026-10-05')]
    _men = [('ffaworldcup|FFA|27/09', 'sol', '11'), ('sintitulo|FFA|27/09', 'sol', '11'),
            ('copa|FFA|28/09', 'sol', '11')]
    _jg = {'cris': {1}, 'pipas': {1}, 'velatz': {2}, 'shisui': {3}, 'player': {4}, 'ana': {5}, 'bea': {6}, 'org': {7}}
    _liga = {'mx', 'cl', 'ar', 'co', 've', 'pe'}
    d2 = dos_nombres(_ins, _men, _ls, _cp, _jg, _rd, liga=_liga)
    _u = {(x['alias'], x['real']) for x in d2['unir']}
    _e = {x['nombre']: x for x in d2['enganchar']}
    _p = {(x['alias'], x['real']) for x in d2['preguntar']}
    ok(('Shisui', 'Velatz') in _u,
       'Velatz: su cuenta se anotó como Shisui (y Shishui) en dos días, y juega con su nombre: se unen solos')
    ok(('Kude', 'Mr.Kude') in _u,
       'Mr.Kude no juega, pero Kude es el único otro nombre y se le parece: se unen («(me pidió…)» es para otro)')
    ok(all(a != 'Steven' for a, _b in _u | _p), 'Player anotó a Steven una vez y no se parecen: nada')
    ok(('Ana', 'Org') in _p and ('Bea', 'Org') in _p and all(b != 'Org' for _a, b in _u),
       'una cuenta que JUEGA y anota a dos es la de un organizador: se pregunta, no se une (antes: los dos solos)')
    ok(('Amigo', 'Mudo') in _p and all(b != 'Mudo' for _a, b in _u),
       'una cuenta que no juega y anota a uno que no se le parece: se pregunta, no se une')
    ok(all(a != 'Pipas' for a, _b in _u | _p), 'jugaron el mismo evento: son dos')
    ok('Rt' in _e and not _e['Rt']['fila'] and _e['Rt']['cc'] == 'mx' and _e['Rt']['pruebas'] == 2,
       'RT: tres inscripciones en dos días son dos pruebas; fila nueva, con su bandera de la Liga')
    ok('Shinji' in _e and _e['Shinji']['cc'] == '', 'una bandera que no es de la Liga («Shinji 🇯🇵») no da país')
    ok('Alonso' in _e and _e['Alonso']['fila'], 'Alonso: su fila no tiene cuenta: se le pone')
    ok('Sol' in _e and _e['Sol']['pruebas'] == 2,
       'SOL: la misma llave guardada dos veces (27/09) cuenta UNA; con la del 28/09, dos')
    ok('Juan' not in _e, 'la cuenta que anota a Juan dos veces y a Pedro y Luis una no es la de Juan (antes: sí)')
    ok(all(a != 'Zeta' for a, _b in _u | _p) and 'Zeta' not in _e, 'un nombre que usaron dos cuentas no es de ninguna')
    ok(('Emi', 'EmiZor') in _p, 'Emi y EmiZor: una sola prueba, pero se parecen: se pregunta')
    ok(('Crack and Krank', 'Pcyka') in _p and all(a != 'Crack and Krank' for a, _b in _u),
       'un nombre de equipo («Crack and Krank») no se une solo: se pregunta')
    ok(('Xname', 'Dos') in _p and all(a != 'Xname' for a, _b in _u),
       'una cuenta con dos filas en la Lista no se une sola: se pregunta')
    _d3 = dos_nombres(_ins, _men, _ls, _cp, _jg, _rd, son_distintos=lambda a, b: {a, b} == {'Shisui', 'Velatz'})
    ok(all((x['alias'], x['real']) != ('Shisui', 'Velatz') for x in _d3['unir'] + _d3['preguntar']),
       'marcados distintos en AKAs: ni se unen ni se pregunta')
    _d4 = dos_nombres(_ins, _men, _ls, _cp, _jg, _rd, preguntados=[('Shisui', 'Velatz')])
    ok(all((x['alias'], x['real']) != ('Shisui', 'Velatz') for x in _d4['unir'] + _d4['preguntar']),
       'un par que ya está preguntado no se une solo aunque lleguen más pruebas: lo contesta Dlx')
    _d5 = dos_nombres(_ins, _men, _ls, _cp, _jg, _rd, en_la_liga=lambda did: did != '6')
    ok('Rt' not in {x['nombre'] for x in _d5['enganchar']}, 'una cuenta que no está en la Liga no se engancha')
    _d6 = dos_nombres(_ins, _men, _ls, _cp, _jg, _rd, es_equipo=lambda n: n == 'Kude')
    ok(all(a != 'Kude' for a, _b in {(x['alias'], x['real']) for x in _d6['unir']}),
       'un equipo que la llave nombra con UN nombre (`es_equipo`) tampoco se une solo')
    # 👥 la pandilla escrita con guion no es una cuenta (#731, 30/11/2026: «HAT - XPIICIT - ASSUAN» quedó alias de Assuan)
    ok(parece_equipo('HAT - XPIICIT - ASSUAN') and parece_equipo('TONY - DARNBLESS') and parece_equipo('Ana & Bea')
       and not parece_equipo('YIN-SON 🇺🇸') and not parece_equipo('Park-Ji Sung') and not parece_equipo('Leonar-T'),
       'una pandilla escrita con guion entre espacios no se une sola a uno de los suyos; YIN-SON y Leonar-T son nombres')
    _q = {'tipo': 'Alias posible', 'detalle': 'DOS NOMBRES: «Shisui» → «Velatz» · cuenta 1'}
    ok(interpretar(_q, MISMA) == ('unir', ('Shisui', 'Velatz'))
       and interpretar(_q, OTRA) == ('distintos', ('Shisui', 'Velatz')),
       '«¿es la misma persona?»: «es la misma» los une y «otra» los marca distintos')
    ok('los puntos de «Shisui» pasan a Velatz' in _conflicto_en_palabras(_q['detalle']),
       'y la pregunta dice qué pasa si contestas que sí')

    # 👥 DOS CUENTAS, UNA PERSONA (07/10/2026): Riferian y Erian, como estaban en la Lista
    _rd = lambda n: norm(_sin_bandera(n))                                 # noqa: E731
    _lista = [{'raw': 'Erian', 'pais': 'Panamá', 'discord_id': '1055'},
              {'raw': 'Riferian', 'pais': 'Panamá', 'discord_id': '6815'},
              {'raw': 'Ana', 'pais': 'Chile', 'discord_id': '1'}, {'raw': 'Mariana', 'pais': 'Chile', 'discord_id': '2'},
              {'raw': 'Snow', 'pais': 'Colombia', 'discord_id': '3'}, {'raw': 'Snowy', 'pais': 'Chile', 'discord_id': '4'},
              {'raw': 'Kairo', 'pais': 'Ecuador', 'discord_id': '5'}, {'raw': 'Kairos', 'pais': 'Ecuador', 'discord_id': '6'},
              {'raw': 'Lex', 'pais': 'Perú', 'discord_id': '7'}, {'raw': 'Lexus', 'pais': 'Perú', 'discord_id': '8'}]
    _cp = {_rd(r['raw']): r['raw'] for r in _lista}
    _jg = {'erian': {349, 353, 357}, 'riferian': {359, 380}, 'ana': {1}, 'mariana': {2}, 'snow': {3}, 'snowy': {4},
           'kairo': {5}, 'kairos': {5}, 'lex': {6}, 'lexus': {7}}
    _dc = dos_cuentas(_lista, _cp, _jg, _rd)
    ok([(x['alias'], x['real'], x['did_alias']) for x in _dc] == [('Riferian', 'Erian', '6815')],
       'dos cuentas: «Riferian» es la otra cuenta de Erian, y nada más  %s' % _dc)
    ok(not any(x['real'] in ('Ana', 'Mariana') for x in _dc),
       'el nombre de 3 letras adentro de otro no alcanza (Ana en Mariana)')
    ok(not any(x['real'] in ('Snow', 'Snowy') for x in _dc), 'de distinto país, no')
    ok(not any(x['real'] in ('Kairo', 'Kairos') for x in _dc), 'si jugaron el mismo evento, no: son dos')
    ok(not dos_cuentas(_lista, _cp, _jg, _rd, preguntados=[('Riferian', 'Erian')]),
       'lo ya preguntado no se vuelve a preguntar')
    ok(not dos_cuentas(_lista, _cp, _jg, _rd, son_distintos=lambda a, b: {a, b} == {'Riferian', 'Erian'}),
       'ni lo marcado distinto')
    _q2 = {'tipo': 'Alias posible', 'detalle': 'DOS CUENTAS: «Riferian» → «Erian» · cuentas 6815 y 1055'}
    ok(interpretar(_q2, MISMA) == ('dos_cuentas', ('Riferian', 'Erian', '6815'))
       and interpretar(_q2, OTRA) == ('distintos', ('Riferian', 'Erian')),
       '«es la misma» la hace la otra cuenta de Erian; «otra», distintos')
    ok('otra cuenta de Erian' in _conflicto_en_palabras(_q2['detalle']) and '6815' in _conflicto_en_palabras(_q2['detalle']),
       'y la pregunta lleva las dos cuentas')
    # 🪪 DOS FILAS, UNA PERSONA (la auditoría de los lectores, punto 17, 19/11/2026): la cuenta de Abraham 🇻🇪 se anotó
    # 6 de 6 veces «mcarepa» —en la #611 (FDS, 29/09) quince minutos antes de la llave que lo pone subcampeón—, la de DARK
    # ANGEL «infected» (Infecte) y la de Volg «roda» (antes de la 6.29). Las inscripciones, como las guarda el historial
    print('\n  dos filas, una persona: la cuenta que se anota con el nombre de otra fila (Abraham y Mc arepa)')
    _AB, _MC, _DA, _IN = '1489469731168845894', '1528203989152174110', '1451400270264274944', '1174409397397631030'
    _VO, _RO, _AH, _BT = '1492592375812587551', '1428556720510079168', '1027996523117690901', '1122273746099638354'
    _l17 = [{'raw': 'Abraham', 'pais': 'Venezuela', 'discord_id': _AB},
            {'raw': 'Mc arepa', 'pais': 'Venezuela', 'discord_id': _MC},
            {'raw': 'DARK ANGEL', 'pais': 'Colombia', 'discord_id': _DA},
            {'raw': 'Infecte', 'pais': 'Colombia', 'discord_id': _IN},
            {'raw': 'Volg', 'pais': 'Panamá', 'discord_id': _VO},
            {'raw': 'Rodas', 'pais': 'Puerto Rico', 'discord_id': _RO},
            {'raw': 'AbrahamH', 'pais': 'El Salvador', 'discord_id': _AH},
            {'raw': 'BTRX', 'pais': 'Perú', 'discord_id': _BT},
            {'raw': 'Fisics', 'pais': 'Perú', 'discord_id': '1232411599940223026'}]
    _h17 = ([[m, sv, _AB, 'mcarepa', b] for m, sv, b in (
        ('1546402182243287140', 'FVS', 've'), ('1548458742243270677', 'ACAD', 've'), ('1554636802730754190', 'FDS', ''),
        ('1565915807819759798', 'FFA', 've'), ('1570606624928829572', 'FFA', 've'), ('1570972145419554828', 'FFA', 've'))]
        # ⚠️ las tres primeras de DARK ANGEL son de FFA el 03/11, en hora y media: una prueba, no tres
        + [[m, sv, _DA, 'infected', b] for m, sv, b in (
            ('1567330082479935562', 'FFA', ''), ('1567330362873614437', 'FFA', 'co'), ('1567355144528466023', 'FFA', 'co'),
            ('1567677391277658123', 'DDF', 'co'), ('1569821138123489352', 'LKR', 'co'), ('1569849199581732865', 'ACAD', 'co'))]
        + [[m, sv, _VO, 'roda', b] for m, sv, b in (
            ('1553591789850730539', 'SR', 'as'), ('1556458502916935772', 'FFA', 'ar'), ('1557067664851996725', 'DDF', 'ar'))]
        # el «Abraham» de DDS (AbrahamH, 🇸🇻) se anota «abraham»: un homónimo que escribe su nombre
        + [[m, sv, _AH, 'abraham', ''] for m, sv in (
            ('1557872147911807017', 'DDS'), ('1559321047772430398', 'DDS'), ('1560060266673078354', 'FDS'))]
        # la cuenta de BTRX se anota «fisics», y jugaron los dos el #396 y el #526: son dos
        + [[m, sv, _BT, 'fisics', 'pe'] for m, sv in (
            ('1555330877188341903', 'FFA'), ('1556822824897880245', 'DDF'), ('1565144787441549323', 'DDS'))])
    _rd17 = lambda n: {'infected': 'infecte', 'roda': 'rodas'}.get(norm(_sin_bandera(n)), norm(_sin_bandera(n)))  # noqa: E731
    _cp17 = {_rd17(r['raw']): r['raw'] for r in _l17}
    _jg17 = {'abraham': {475, 519, 520, 521, 611}, 'mcarepa': {524, 527, 548, 550, 591, 626, 627, 628, 632, 653},
             'darkangel': {503}, 'infecte': {364, 398, 535, 578, 579, 580, 655}, 'volg': {435, 561},
             'rodas': {362, 412, 427, 440, 441, 464, 465, 470, 486, 507, 565, 577, 599}, 'abrahamh': {578, 579, 602, 603},
             'btrx': {367, 384, 396, 526, 589}, 'fisics': {396, 526, 583}}
    _a17 = anotaciones_de(_h17, [])
    ok(len(_a17) == 21 and _a17[2][5] == '2026-09-29' and _a17[8][5] == '2026-11-03',
       'el día de cada inscripción sale de su id y en hora del este: la de la #611 es del 29/09, y la de DARK ANGEL de las '
       '8:49 PM del 03/11 sigue siendo del 03/11 (en UTC ya era el 04)  %s' % [x[5] for x in _a17[:9]])
    _a17b = anotaciones_de(_h17[:1], [{'msg_id': '1546402182243287140', 'discord_id': _AB, 'texto': 'mcarepa 🇻🇪',
                                       'servidor': 'FVS'},
                                      {'msg_id': '1', 'discord_id': _AB, 'texto': 'Mc arepa (me pidió que lo anote)'},
                                      {'msg_id': '2', 'discord_id': _AB, 'texto': 'Diz🇨🇱 + MCAREPA 🇻🇪'},
                                      {'msg_id': '1570000000000000000', 'discord_id': _AB, 'texto': 'Mc arepa 🇻🇪',
                                       'servidor': 'FFA'}])
    ok([(x[0], x[3], sorted(x[4])) for x in _a17b] == [('1546402182243287140', 'mcarepa', ['ve']),
                                                       ('1570000000000000000', 'mcarepa', ['ve'])],
       'el historial más anuncios: el mismo mensaje una vez, y sin la nota para otro ni la pareja  %s' % _a17b)
    _j17 = se_anota_como_otra(_l17, _a17, _cp17, _jg17, _rd17)
    ok([(x['alias'], x['real'], x['did_alias'], x['did_real'], x['quien'], x['veces']) for x in _j17]
       == [('DARK ANGEL', 'Infecte', _DA, _IN, 'DARK ANGEL', 4), ('Abraham', 'Mc arepa', _AB, _MC, 'Abraham', 6),
           ('Volg', 'Rodas', _VO, _RO, 'Volg', 3)],
       'las dos filas de una persona: Abraham y Mc arepa, DARK ANGEL e Infecte, y Volg y Rodas; el alias es el de menos '
       'eventos  %s' % [(x['alias'], x['real'], x['veces']) for x in _j17])
    ok(not se_anota_como_otra(_l17, anotaciones_de(_h17[6:10], []), _cp17, _jg17, _rd17),
       'tres «infected» en FFA el mismo día y uno en DDF son dos pruebas, no cuatro: no se pregunta')
    ok(not any('AbrahamH' in (x['alias'], x['real']) for x in _j17),
       'el homónimo que escribe su propio nombre (AbrahamH como «abraham») no: eso es de `dos_cuentas()`')
    ok(not any('BTRX' in (x['alias'], x['real']) for x in _j17), 'si jugaron el mismo evento (#396, #526), son dos')
    ok(not any(x['real'] == 'Mc arepa' for x in se_anota_como_otra(
        _l17, _a17, {k: v for k, v in _cp17.items() if k != 'mcarepa'}, _jg17, _rd17)),
       'sin puntos de los dos lados no hay nada partido')
    ok([x['alias'] for x in se_anota_como_otra(_l17, _a17, _cp17, _jg17, _rd17, preguntados=[('Mc arepa', 'Abraham')],
                                               son_distintos=lambda a, b: {a, b} == {'DARK ANGEL', 'Infecte'})] == ['Volg'],
       'lo ya preguntado (por persona, en cualquier orden) y lo marcado distinto no se vuelve a preguntar')
    ok(not any(x['alias'] == 'Volg' for x in se_anota_como_otra([r for r in _l17 if r['raw'] != 'Volg'], _a17, _cp17,
                                                                 _jg17, _rd17)),
       'después de la 6.29 la cuenta de Volg ya no es de ninguna fila (es la otra de Rodas): no se pregunta más')
    # 👥 QUIEN ANOTA A OTROS NO SE PREGUNTA (revisión del punto 17, 20/11/2026): la cuenta de Mito se anota «mito» 70
    # veces y «simon» 4, y Simon tiene su cuenta; El Wachin anotó a Mosquitrap 6 veces, todas en ACAD, donde es staff
    _SI, _MI, _WA, _MO = '1100000000000000001', '1100000000000000002', '1100000000000000003', '1100000000000000004'
    _l17x = _l17 + [{'raw': 'Simon', 'pais': 'Estados Unidos', 'discord_id': _SI},
                    {'raw': 'Mito', 'pais': 'Suecia', 'discord_id': _MI},
                    {'raw': 'El Wachin', 'pais': 'Argentina', 'discord_id': _WA},
                    {'raw': 'Mosquitrap', 'pais': 'Argentina', 'discord_id': _MO}]
    _sn = lambda d: str((_ms_iso('2026-%s' % d) - _EPOCH_DISCORD) << 22)  # noqa: E731
    _a17x = _a17 + anotaciones_de(
        [[_sn('10-%02dT23:00:00' % i), 'FFA', _MI, 'mito', ''] for i in range(1, 6)]
        + [[_sn('11-%02dT23:00:00' % i), 'FFA', _MI, 'simon', ''] for i in range(1, 5)]
        + [[_sn('10-%02dT21:00:00' % i), 'ACAD', _WA, 'mosquitrap', ''] for i in range(1, 7)], [])
    _cp17x = dict(_cp17, simon='Simon', mito='Mito', elwachin='El Wachin', mosquitrap='Mosquitrap')
    _jg17x = dict(_jg17, simon={700}, mito={701}, elwachin={702}, mosquitrap={703})
    _jx = lambda **k: [(x['quien'], x['como']) for x in se_anota_como_otra(_l17x, _a17x, _cp17x, _jg17x, _rd17, **k)]  # noqa: E731
    ok(('Mito', 'Simon') not in _jx() and ('El Wachin', 'Mosquitrap') in _jx()
       and ('El Wachin', 'Mosquitrap') not in _jx(con_rol=lambda did, sv: did == _WA and sv == 'ACAD')
       and ('Abraham', 'Mc arepa') in _jx(con_rol=lambda did, sv: did == _WA and sv == 'ACAD'),
       'quien anota a otros no se pregunta: Mito se anota «mito» más veces que «simon», y El Wachin anotó a Mosquitrap '
       'sólo en ACAD, donde es staff')
    # una cuenta que es el Discord ID de DOS filas es otra pregunta (`len(propios) != 1`)
    ok(not any(x['did'] == _AB for x in se_anota_como_otra(
        _l17 + [{'raw': 'Abraham Bis', 'pais': 'Venezuela', 'discord_id': _AB}], _a17,
        dict(_cp17, abrahambis='Abraham Bis'), dict(_jg17, abrahambis={999}), _rd17)),
       'si la cuenta de Abraham es la de dos filas, no se pregunta «juntar»: eso es otra pregunta')
    # 🪪 la cuenta de la fila «Mc arepa» se llama «Revito» en Discord y se anotó «revo» 5 veces, nunca «Mc arepa»: lo que
    # tiene que quedar es la cuenta de Abraham (revisión del punto 17, 20/11/2026)
    _a17r = _a17 + anotaciones_de([[_sn(d), 'FFA', _MC, n, 've'] for d, n in (
        ('10-19T23:00:00', 'revo'), ('10-21T23:00:00', 'revo'), ('10-23T23:00:00', 'revowill'),
        ('10-26T23:00:00', 'revoxubaru'), ('10-29T23:00:00', 'revo'))]
        # …y la de Infecte, que sí se anota con su nombre: «infected»
        + [[_sn(d), 'DDF', _IN, 'infected', 'co'] for d in ('10-05T20:00:00', '10-12T20:00:00', '10-20T20:00:00')], [])
    _dj = detalle_juntar(_j17[1])
    _qj17 = {'tipo': 'Alias posible', 'detalle': _dj, 'match': '', 'sug': '—'}
    _g17, _r17 = dict(_DATOS), globals()['_con_rol_en']
    try:
        _DATOS.clear()
        _DATOS.update({'padron': _l17, 'lista_por_id': {r['discord_id']: r['raw'] for r in _l17}, 'apodos': {},
                       'nombres_de': {}, 'dos_pistas': (_rd17, _cp17, _jg17, {}),
                       'por_pistas': anotado_por(_a17r, _rd17),
                       'temporada_pool': [{'raw': 'Abraham', 'pts': 18925}, {'raw': 'Mc arepa', 'pts': 72437},
                                          {'raw': 'DARK ANGEL', 'pts': 1875}, {'raw': 'Infecte', 'pts': 12762}]})
        _pj = _pregunta(_qj17)
        ok(_DOS_C_RE.match(_dj).groups() == ('Abraham', 'Mc arepa', _AB, _MC)
           and _pj[2][:2] == [JUNTAR_CON % 'Abraham', JUNTAR_FILAS]
           and interpretar(_qj17, JUNTAR_CON % 'Abraham') == ('dos_cuentas_cambio', ('Abraham', 'Mc arepa', _AB, _MC))
           and interpretar(_qj17, JUNTAR_CON % 'Otro')[0] == 'error'
           and interpretar(_qj17, JUNTAR_FILAS) == ('dos_cuentas', ('Abraham', 'Mc arepa', _AB))
           and interpretar(_qj17, OTRA) == ('distintos', ('Abraham', 'Mc arepa'))
           and _pregunta(dict(_q2, match=''))[2][0] == MISMA,
           'Mc arepa: la cuenta de su fila nunca se anotó «Mc arepa», así que primero va «juntar, y que quede la cuenta '
           'de Abraham»; «Juntar las dos filas» sigue siendo «dos cuentas, una persona»  %s' % _pj[2])
        ok('se juntan las dos filas' in _pj[0] and 'se anota en las inscripciones como «Mc arepa»' in _pj[0]
           and 'se parecen' not in _pj[0] and _AB in _pj[0] and _MC in _pj[0]
           and 'los 18.925 puntos de «Abraham» pasan a Mc arepa (72.437 → 91.362)' in _pj[0]
           and 'hay que elegir qué cuenta queda en la Lista' in _pj[0] and 'sigue siendo la de la Lista' not in _pj[0],
           'y dice quién se anota como quién, cuántos puntos se mueven y que la cuenta que queda se elige  %s' % _pj[0][:80])
        _dj0 = detalle_juntar(_j17[0])
        _pj0 = _pregunta({'tipo': 'Alias posible', 'detalle': _dj0, 'match': '', 'sug': '—'})
        ok(_pj0[2][0] == JUNTAR_FILAS and 'la cuenta de Infecte sigue siendo la de la Lista' in _pj0[0]
           and 'los 1.875 puntos de «DARK ANGEL» pasan a Infecte (12.762 → 14.637)' in _pj0[0],
           'DARK ANGEL e Infecte: la cuenta de Infecte se anota con su nombre, y queda la de siempre')
        globals()['_con_rol_en'] = lambda did, sv: did == _AB and sv in ('FDS', 'FFA')
        _pp = _pistas_juntar(_dj)
        ok(any('🪪 La cuenta de Abraham se anotó 6 veces como «Mc arepa» en ACAD, FDS, FFA y FVS, y ninguna' in x for x in _pp)
           and any('rol de organizador, staff, host o socio en FDS y FFA' in x for x in _pp)
           and any('Otras cuentas también se anotan «Abraham»: AbrahamH (3)' in x for x in _pp)
           and any('🇻🇪 ×5' in x for x in _pp),
           'las pistas: cuántas veces y dónde, el rol de staff, las banderas y el otro «Abraham» (#521)  %s' % _pp)
        ok(any(x.startswith('🪪 La cuenta de Mc arepa en la Lista nunca se anotó «Mc arepa»: se anotó «revo» ×3')
               for x in _pp),
           '…y cómo se anota la OTRA cuenta de la Lista: la de Mc arepa, «revo», y nunca «Mc arepa»  %s' % _pp)
        _pp0 = _pistas_juntar(_dj0)
        ok(any('(escrito «infected»)' in x for x in _pp0)
           and any('🪪 La cuenta de Infecte en la Lista se anotó 3 veces con su nombre' in x for x in _pp0),
           'y cómo lo escribió, si no es el nombre de la fila: «infected» por Infecte; la de Infecte, con su nombre')
        # 🪪 el «sí» con la cuenta del alias, en seco: el alias va a AKAs y la cuenta, a la fila de Mc arepa
        _qj17b = dict(_qj17, id='qj17', filas=[1], variantes=[_dj], origenes=[''], origen='', opciones=_pj[2])
        aplicar([_qj17b], {'qj17': (JUNTAR_CON % 'Abraham', '')}, [], dry=True, padron=_l17, akas={})
        ok(['Abraham', 'Mc arepa', ''] in (aplicar.pares or []),
           'en seco, «juntar y que quede la cuenta de Abraham» une los nombres (la cuenta se mueve al aplicar)')
    finally:
        globals()['_con_rol_en'] = _r17
        _DATOS.clear()
        _DATOS.update(_g17)
    # 👥 Y EN LA CORRIDA (`dos_cuentas_corrida()`): lo que `dos_cuentas()` ya pregunta no se repite, y lo que AKAs separa
    # por persona (`_distintos_persona()`) tampoco
    _g17c, _dd17 = dict(_DATOS), globals()['_dos_datos']
    try:
        _DATOS.clear()
        _DATOS.update({'padron': _l17, 'anotaciones': _a17, 'apodos': {}, 'nombres_de': {}})
        globals()['_con_rol_en'] = lambda did, sv: False
        globals()['_dos_datos'] = lambda: (_rd17, _cp17, _jg17, {})
        _c17 = dos_cuentas_corrida(dry=True)
        globals()['_dos_datos'] = lambda: (_rd17, _cp17, _jg17, {'no_confundir': [['infected', 'DARK ANGEL', 'Dlx']]})
        _c17b = dos_cuentas_corrida(dry=True)
        _d17 = globals()['dos_cuentas']
        globals()['dos_cuentas'] = lambda *a, **k: [{'alias': 'Abraham', 'real': 'Mc arepa', 'did_alias': _AB,
                                                     'did_real': _MC}]
        try:
            _c17c = dos_cuentas_corrida(dry=True)
        finally:
            globals()['dos_cuentas'] = _d17
        ok(sorted(x['alias'] for x in _c17) == ['Abraham', 'DARK ANGEL', 'Volg']
           and sorted(x['alias'] for x in _c17b) == ['Abraham', 'Volg']
           and [x.get('quien') for x in _c17c if x['alias'] == 'Abraham'] == [None],
           'en la corrida: un «no es» de AKAs por persona («infected» es Infecte) frena, y lo que `dos_cuentas()` ya '
           'pregunta (Abraham y Mc arepa) no sale dos veces  %s' % [x['alias'] for x in _c17c])
    finally:
        globals()['_dos_datos'] = _dd17
        globals()['_con_rol_en'] = _r17
        _DATOS.clear()
        _DATOS.update(_g17c)
    # 👯 el mismo evento dos veces (`duplicados_corrida()`): «sí» saca el número más alto, POR NÚMERO; «no», nunca más
    _qd = {'tipo': 'Evento duplicado', 'detalle': 'DUPLICADO: #409 «(sin titulo)» · FFA · 27/09 = #366 «FFA WORLD CUP '
                                                  'EL ESTADIO DEL FREESTYLE 2026» · 7 de 7 batallas', 'match': '', 'sug': '—'}
    _pd = _pregunta(_qd)
    ok('#409' in _pd[0] and '#366' in _pd[0] and _pd[2][0] == SACAR_DUP + '409'
       and interpretar(_qd, SACAR_DUP + '409') == ('sacar_num', (409, 366, '(sin titulo)', 'FFA', '27/09'))
       and interpretar(_qd, NO_DUP) == ('no_duplicado', (409, 366)),
       'el mismo evento dos veces: «sí» saca el #409 por número, «no» los deja y no se vuelve a preguntar')
    _qd2 = dict(_qd, detalle='DUPLICADO: #837 «Persephone Hades» · FFA · 24/12 = #836 «Jardin e Inframundo» · 3 de 3 batallas')
    ok(interpretar(_qd2, SACAR_DUP + '837')[0] == 'cerrar',
       '… y si el otro ya salió, no se saca el que queda (#836 y #837)')
    ok(mismo_mensaje({'links': ['https://discord.com/channels/1/2/3']}, {'links': ['https://discord.com/channels/1/2/3/']})
       and not mismo_mensaje({'links': ['https://discord.com/channels/1/2/3']}, {'links': []}) and not mismo_mensaje(None, None),
       '👯 el mismo mensaje se compara por su número, y sin link no lo es')
    # ⚖️ dos llaves que no coinciden (19/11/2026, `llaves_a_entrada.llave_de_veredictos_para()`): se elige una, o no
    # cuenta; y lo elegido lo encuentra el lector por evento, servidor y fecha, como `decision_evento()`
    _ql = {'tipo': 'Dos llaves', 'detalle': 'DOS · URBF · 03/11', 'origen': 'llaves de Discord', 'sug': '—',
           'match': 'A la de #veredictos le falta una batalla que se jugó (cuartos: Gabo 🆚 Hugo 🆚 Ines) y trae 1 '
                    'que la del organizador no tiene (tercer lugar: Caro 🆚 Gabo). NO se sumó nada.'}
    _pl = _pregunta(_ql)
    _el = {'DOS · URBF · 03/11': {'llave': 'veredictos', 'cuando': 'x', 'por': POR},
           'OTRA · FFA · 01/11': {'llave': 'cualquiera', 'cuando': 'x', 'por': POR}}
    ok(_pl[2][:3] == [LLAVE_ORG, LLAVE_VER, 'No cuenta'] and 'tercer lugar: Caro 🆚 Gabo' in _pl[0]
       and 'NO se sumó' not in _pl[0] and 'Dos llaves' in GRUPO
       and interpretar(_ql, LLAVE_ORG) == ('llave', 'organizador')
       and interpretar(_ql, LLAVE_VER) == ('llave', 'veredictos')
       and interpretar(_ql, 'No cuenta') == ('evento', 'no cuenta')
       and interpretar(_ql, 'Sí cuenta')[0] == 'error'
       and _seccion(dict(_ql, grupo=GRUPO['Dos llaves']))[0] == 'ev:dos|URBF|03/11'
       and llave_elegida('Dos', 'URBF', '03/11', _el) == 'veredictos'
       and llave_elegida('OTRA', 'FFA', '01/11', _el) is None and llave_elegida('DOS', 'URBF', '04/11', _el) is None,
       'dos llaves que no coinciden: se elige la del organizador o la de #veredictos (o no cuenta), y el lector la '
       'encuentra por evento, servidor y fecha')
    # 🔒 y la de un evento YA cargado con la de #veredictos (#556, FFA, 01/11; 20/11/2026): no dice «no sumó nada»
    _qc = dict(_ql, detalle='la palera del edi · FFA · 01/11', origen='llaves de Discord · ya cargado con #veredictos',
               match='Ya está cargado con la de #veredictos (#556: 19.500 pts entre 13 personas), y con la del '
                     'organizador sería 48.000 pts entre 17 personas. Queda como está hasta que elijas.')
    _pc = _pregunta(_qc)
    ok(_pc[2][:3] == [LLAVE_ORG, LLAVE_VER, 'No cuenta'] and 'ya está cargado' in _pc[0]
       and '19.500' in _pc[0] and '48.000' in _pc[0] and 'No sumó nada' not in _pc[0] and 'Queda como está' not in _pc[0]
       and '3.er puesto' in _pc[0] and interpretar(_qc, LLAVE_ORG) == ('llave', 'organizador'),
       'dos llaves de un evento ya cargado con la de #veredictos (#556): dice que sigue cargado, con los puntos de antes '
       'y de después, y no que no sumó nada')
    # 🔤 el tipeo obvio (`tipeo_de()`)
    _pt = [{'raw': 'Enkill', 'pais': 'Argentina'}, {'raw': 'Hassan', 'pais': 'Argentina'},
           {'raw': 'HadaH', 'pais': 'México'}, {'raw': 'Olaf', 'pais': 'México'},
           {'raw': 'Kael', 'pais': 'Chile'}, {'raw': 'Kaelo', 'pais': 'Chile'}]
    _je = lambda r: {'FFA'}                              # noqa: E731
    ok(tipeo_de('Enkil 🇦🇷', None, _pt, {'FFA'}, _je) == 'Enkill'
       and tipeo_de('Hasan🇦🇷', None, _pt, {'FFA'}, _je) == 'Hassan',
       'el tipeo obvio: una letra, el mismo país, y juega en ese servidor')
    ok(tipeo_de('Enkil 🇦🇷', None, _pt, {'DRA'}, _je) is None, 'si nunca jugó en ese servidor, no')
    ok(tipeo_de('Hasan 🇲🇽', None, _pt, {'FFA'}, _je) is None, 'de otro país, no')
    ok(tipeo_de('Ola🇲🇽', None, _pt, {'FFA'}, _je) is None, 'menos de cinco letras, no: «Ola» no es Olaf')
    ok(tipeo_de('Kaell 🇨🇱', None, _pt, {'FFA'}, _je) is None, 'dos parecidos del mismo país, no')
    ok(tipeo_de('Enkil', None, _pt, {'FFA'}, _je) is None
       and tipeo_de('Enkil', ['Enkil 🇦🇷', 'Enkil 🇨🇱'], _pt, {'FFA'}, _je) is None, 'sin bandera o con dos, no')
    ok(tipeo_de('Enkil 🇦🇷', None, _pt, {'FFA'}, _je, lambda a, b: True) is None, 'ni lo marcado distinto')
    # 🌐 las preguntas para el Dashboard (13/10/2026): por evento, sin los reportes, y «Es <nombre>» libre sólo en nombres
    _pw = [{'id': 'a1', 'tipo': 'Nombre desconocido', 'detalle': 'ZORRO', 'que': '¿Quién es ZORRO?', 'pistas': '—',
            'opciones': ['Es alguien nuevo'], 'link': 'https://discord.com/channels/1/2/3', 'seccion': ('ev:x', 'COPA · FFA · 07/10'),
            'grupo': (3, 'n'), 'filas': [5]},
           {'id': 'a2', 'tipo': 'Reporte', 'detalle': 'x · #4', 'que': 'r', 'pistas': '', 'opciones': [],
            'link': '', 'seccion': ('ev:x', 'COPA · FFA · 07/10'), 'grupo': (0, 'r'), 'filas': [6]},
           {'id': 'a3', 'tipo': 'Batalla sin ganador', 'detalle': 'y', 'que': '¿Quién ganó?', 'pistas': 'p',
            'opciones': ['Ganó A', 'Ganó B'], 'link': 'javascript:x', 'seccion': ('ev:x', 'COPA · FFA · 07/10'),
            'grupo': (0, 'b'), 'filas': [2]}]
    _w = para_web(_pw)
    ok([x['id'] for x in _w] == ['a3', 'a1'] and _w[1]['libre'] and not _w[0]['libre'] and _w[0]['link'] == ''
       and _w[1]['sec'] == 'COPA · FFA · 07/10',
       'las preguntas del Dashboard: en el orden de la hoja, sin los reportes, y sólo links de Discord')

    # ── 🤖 lo que se resolvió solo y las reglas del 13/10/2026 ─────────────────────────────────────────────────────────
    _guarda_d, _guarda_s = dict(_DATOS), dict(_SOLAS_D)
    try:
        _SOLAS[:] = []
        _SOLAS_D['d'] = {'solas': [], 'deshechas': ['yaNo']}
        _q = {'id': 'q1', 'tipo': 'Evento dudoso', 'detalle': 'x', 'filas': [3], 'seccion': ('', 'X · FFA · 01/10'),
              'que': '¿?'}
        ok(resolver_solo(_q, YA_NO, 'R1', 'porque sí') and not resolver_solo(_q, YA_NO, 'R1', 'otra vez')
           and not resolver_solo(dict(_q, id='yaNo'), YA_NO, 'R1', 'p')
           and flush_solas(dry=True) == {'q1'} and not _SOLAS,
           'todo lo resuelto solo pasa por resolver_solo(): una vez por corrida, y nunca lo que Dlx deshizo')
        ok(_regla_dicha('R2').startswith('R2 · una cuenta') and _regla_dicha('Discord').startswith('Discord · '),
           'la regla va en palabras al Dashboard')
        ok(deshacer(['yaNo'], dry=True) == [] and deshacer(['q9'], dry=True) == ['q9'],
           'Deshacer: lo ya deshecho no se repite')
        # 🏆 el «Bracket incompleto» con «Ganó X» (Dlx, 13/10/2026)
        _m22 = ('sin campeón y sin tocar hace 12 h o más: la guía (Parte 1) lo descarta y NO se sumó nada. Si cuenta, '
                'completa la final en la llave | cuartos: cinefilo vs solar vs marco polo | cuartos: nc vs mi sicario '
                'vs regional (masino | semifinales: los 3 vs nacho vs baltrip')
        _mr3 = ('sin campeón y sin tocar hace 12 h o más: x | cuartos: ⚔️ Semifinales: OASIS, LETRAO vs Verc | '
                'semifinales: ⚔️ Semifinales: SNOW vs tam')
        _m19 = 'sin campeón: x | final: WALKER SANITY vs NOXVELL'
        _mp = 'sin campeón: x | semifinales: ANA vs BEA | semifinales: CID vs DAN · pasó CID'
        ok(ultima_ronda(_m22)[0] == 'semifinal' and _candidatos_campeon(_m22) == ['los 3', 'nacho', 'baltrip'],
           'la última ronda de la (sin titulo) del 22/09: la semifinal de tres, y cada uno puede ser el campeón')
        ok(ultima_ronda(_mr3)[0] == 'semifinal' and _candidatos_campeon(_mr3) == ['OASIS, LETRAO', 'Verc', 'SNOW', 'tam'],
           'LA REDENCION VOL.3: el rótulo que trae el texto manda («⚔️ Semifinales») y el equipo es un lado')
        ok(_candidatos_campeon(_mp) == ['ANA', 'BEA', 'CID'], 'de una batalla con ganador, sólo el que pasó')
        _b = {'id': 'b1', 'tipo': 'Bracket incompleto', 'detalle': '(sin titulo) · FFA · 22/09', 'match': _m22,
              'origen': 'llaves de Discord', 'sug': '—'}
        _pb = _pregunta(_b)
        ok(_pb[2] == ['Ganó los 3', 'Ganó nacho', 'Ganó baltrip', SIN_FINAL, 'No cuenta', 'La completo en Discord']
           and 'las semifinales cobran esa ronda' in _pb[0],
           'el bracket incompleto ofrece «Ganó X» por cada lado de la última ronda, y dice cómo paga')
        ok('el otro, subcampeón' in _pregunta(dict(_b, match=_m19))[0], 'si la última ronda es la final, el otro es subcampeón')
        ok(interpretar(_b, 'Ganó nacho') == ('campeon', {'ganador': 'nacho', 'ronda': 'semifinal',
                                                           'batallas': [['los 3', 'nacho', 'baltrip']], 'pasaron': []})
           and interpretar(_b, 'Ganó Konan')[0] == 'error' and interpretar(_b, 'No cuenta') == ('evento', 'no cuenta'),
           '«Ganó X» es el campeón de esa llave; alguien que no está, error; «No cuenta» sigue igual')
        ok(_pregunta(dict(_b, match='sin campeón: x'))[2] == ['No cuenta', 'La completo en Discord'],
           'sin batallas que leer, las dos de siempre')
        # R1 · lo que ya no existe
        _ll = {'419': {'nombre': '__ MAÑANA DE LLUVIA VOL 1 __', 'sv': 'FFA', 'fecha': '07/10',
                       'rondas': [{'r': 'Cuartos', 'b': []}, {'r': 'Final', 'b': []}]},
               '365': {'nombre': 'SNAKE ARENA VOL. 2', 'sv': 'SR', 'fecha': '27/09', 'rondas': [{'r': '5 vidas', 'b': []}]}}
        _evs = {'419': ('__ MAÑANA DE LLUVIA VOL 1 __', 'FFA', '07/10'), '365': ('SNAKE ARENA VOL. 2', 'SR', '27/09')}
        ok('llave común' in vidas_no_suma('MAÑANA DE LLUVIA VOL 1 · FFA · 07/10', _evs, _ll, None)
           and 'decidido' in vidas_no_suma('5 VIDAS 07:57 · FFA · 07/10', _evs, _ll, 'no cuenta')
           and vidas_no_suma('SNAKE ARENA VOL. 2 · SR · 27/09', _evs, _ll, None) == '',
           'R1: el 5 vidas que no es el evento cargado con ese nombre (MAÑANA DE LLUVIA) se cierra; uno de verdad, no')
        # 🔴 la revisión del 14/10: «no está cargado» puede ser que procesar_entrada no lo cargó TODAVÍA; y un sacado
        # con ese nombre no tapa a otro cargado que sí es el 5 vidas
        _ll2 = dict(_ll, **{'420': {'nombre': '__ MAÑANA DE LLUVIA VOL 1 __', 'sv': 'FFA', 'fecha': '07/10',
                                    'rondas': [{'r': '5 vidas', 'b': []}]}})
        _evs2 = dict(_evs, **{'420': ('__ MAÑANA DE LLUVIA VOL 1 __', 'FFA', '07/10')})
        ok(vidas_no_suma('OTRO · FFA · 07/10', _evs, _ll, None) == ''
           and vidas_no_suma('MAÑANA DE LLUVIA VOL 1 · FFA · 07/10', _evs2, _ll2, None) == ''
           and 'llave común' in vidas_no_suma('MAÑANA DE LLUVIA VOL 1 · FFA · 07/10', _evs2, _ll2, None, {420}),
           'R1: uno que no está cargado queda abierto, y con dos con ese nombre manda el que no se sacó')
        # R4 · la copia de una batalla ya resuelta (FVS UNDER, #461)
        _l461 = {'461': {'nombre': 'FVS UNDER', 'sv': 'FVS', 'fecha': '26/09', 'rondas': [
            {'r': 'Cuartos', 'b': [[['Refran', 'Richard'], 'Refran', ''], [['Drexx', 'Astral'], 'Drexx', ''],
                                   [['Astral🇦🇷', 'Draxx🇨🇱'], '', 'sin ganador: espera en ✅ Decidir']]}]}}
        _al = {'rfran': 'refran', 'ricard': 'richard', 'draxx': 'drexx'}
        _cn = lambda x: _al.get(norm(_sin_bandera(lado_limpio(x))), norm(_sin_bandera(lado_limpio(x))))  # noqa: E731
        ok(copia_de('FVS UNDER · FVS · 26/09 · cuartos · Rfran🇪🇸 🆚 Ricard🇪🇨', _l461, _cn) == ('461', ['Refran', 'Richard'], 'Refran')
           and copia_de('FVS UNDER · FVS · 26/09 · cuartos · Astral🇦🇷 🆚 Draxx🇨🇱', _l461, _cn)[2] == 'Drexx'
           and copia_de('FVS UNDER · FVS · 26/09 · semifinales · Rfran🇪🇸 🆚 Ricard🇪🇨', _l461, _cn) is None
           and copia_de('FVS UNDER · FVS · 26/09 · cuartos · Rfran🇪🇸 🆚 Otro', _l461, _cn) is None,
           'R4: la batalla que ya está resuelta con otros nombres es copia; otra ronda u otro rival, no')
        # R12 · el bracket incompleto que es un pedazo de un evento cargado (LA REDENCION VOL.3 en el #447)
        _l447 = {'447': {'nombre': 'LA REDENCION', 'sv': 'FFA', 'fecha': '10/10', 'rondas': [
            {'r': 'Semifinales', 'b': [[['Oasis, Letrao🇨🇱', 'Verc'], 'Oasis, Letrao🇨🇱', ''], [['Snow', 'Tam'], 'Snow', '']]}]}}
        ok(pedazo_de(_mr3, 'FFA', '10/10', _l447, _cn) == ('447', 'LA REDENCION')
           and pedazo_de(_mr3, 'DDF', '10/10', _l447, _cn) is None and pedazo_de(_m22, 'FFA', '10/10', _l447, _cn) is None,
           'R12: un bracket incompleto con las mismas batallas que un evento del mismo servidor y día es un pedazo')
        ok(pedazo_de(_mr3, 'FFA', '01/01', {'447': dict(_l447['447'], fecha='31/12')}, _cn) == ('447', 'LA REDENCION')
           and pedazo_de(_mr3, 'FFA', '01/01', {'447': dict(_l447['447'], fecha='29/12')}, _cn) is None,
           'R12: el 31/12 y el 1/1 son días seguidos')
        # 🔴 «No cuenta» en la pregunta de OTRA llave con la misma clave (LKR, 10/11 y 17/11/2026: la #7 colgaba del #601
        # y la #30 del #659, dos llaves «(sin titulo)» cada día). Ver `borraria_otra()`
        _g = 'https://discord.com/channels/1558611504046153750/'
        _lk601, _lk659 = _g + '1560645507095728278/1569860821947777190', _g + '1558611505040064607/1572443914546450443'
        _l601 = {'601': {'nombre': '(sin titulo)', 'sv': 'LKR', 'fecha': '10/11', 'links': [_lk601], 'rondas': [
            {'r': 'Semifinales', 'b': [[['Adriagner', 'MaYeuTyK'], 'Adriagner'], [['Calíz', 'Miniboy'], 'Calíz']]},
            {'r': 'Final', 'b': [[['Adriagner', 'Calíz'], 'Adriagner']]}]},
                 '659': {'nombre': '(sin titulo)', 'sv': 'LKR', 'fecha': '17/11', 'links': [_lk659], 'rondas': [
                     {'r': 'Final', 'b': [[['Puppy', 'MaYeuTyK'], 'Puppy']]}]}}
        _inc = 'sin campeón y sin tocar hace 12 h o más: la guía (Parte 1) lo descarta y NO se sumó nada | '
        _p7 = {'tipo': 'Bracket incompleto', 'detalle': '(sin titulo) · LKR · 10/11',
               'match': _inc + 'final: SWEET P 🇪🇸 vs Rife 🇦🇷', 'link': _lk601}
        _p30 = {'tipo': 'Bracket incompleto', 'detalle': '(sin titulo) · LKR · 17/11',
                'match': _inc + 'final: Soul B 🇨🇱 vs Adriagner🇳🇮', 'link': _g + '1558611505040064607/1572429715107741818'}
        _b7 = borraria_otra(_p7, _l601, _cn)
        ok(_b7 is not None and _b7[0] == '601' and 'Adriagner vs Calíz' in _b7[1] and 'SWEET P vs Rife' in _b7[1]
           and (borraria_otra(_p30, _l601, _cn) or ('',))[0] == '659',
           '«No cuenta» en la #7 borraría el #601 siendo otra llave (otra final, aunque el link era el del #601), y en '
           'la #30 el #659: no se aplica  %s' % (_b7,))
        _dud = {'tipo': 'Evento dudoso', 'detalle': '(sin titulo) · LKR · 10/11', 'match': 'la publicó X. NO se sumó nada.'}
        ok(borraria_otra(dict(_p7, match=_inc + 'final: ADRIAGNER vs CALIZ'), _l601, _cn) is None
           and borraria_otra(dict(_p7, match=_inc + 'final: ADRIAGNER vs CALIZ', link=_p30['link']), _l601, _cn) is None
           and borraria_otra(dict(_p7, detalle='(sin titulo) 9:49 PM · LKR · 10/11'), _l601, _cn) is None
           and borraria_otra(dict(_p7, tipo='Vidas cargado'), _l601, _cn) is None
           and borraria_otra(dict(_p7, detalle='(sin titulo) · DDF · 10/11'), _l601, _cn) is None,
           'pero sí la misma llave (su final, también reposteada con otro mensaje), la que tiene su propio nombre, un 5 '
           'vidas o la de otro servidor')
        ok(borraria_otra(dict(_dud, link=_p30['link']), _l601, _cn) == ('601', 'su llave es otro mensaje')
           and borraria_otra(dict(_dud, link=_lk601), _l601, _cn) is None,
           'y el «Evento dudoso», que no trae batallas, por el link: de otro mensaje no se aplica, del suyo sí')
        _viejas_ll = list(_LLAVES_T1)
        _LLAVES_T1[:] = [_l601]
        try:
            # y de verdad, por `aplicar()`: la #7 queda con el motivo y sin decisión; la misma pregunta de la llave del #601
            # (su final), sí se cierra
            _q7, _q7b = armar([
                (7, {'Tipo': 'Bracket incompleto', 'Origen': 'llaves de Discord', 'Detalle': '(sin titulo) · LKR · 10/11',
                     'Posible match': _p7['match'] + ' · ' + _lk601, 'Estado': 'Pendiente'}),
                (8, {'Tipo': 'Bracket incompleto', 'Origen': 'llaves de Discord', 'Detalle': '(sin titulo) · LKR · 17/11',
                     'Posible match': _inc + 'final: Puppy vs MaYeuTyK · ' + _lk659, 'Estado': 'Pendiente'})])
            _e7 = aplicar([_q7, _q7b], {_q7['id']: ('No cuenta', ''), _q7b['id']: ('No cuenta', '')}, [], dry=True)
            ok(str(_e7.get(_q7['id']) or '').startswith('⚠️ «No cuenta» acá borraría el #601') and _q7b['id'] not in _e7,
               '«No cuenta» en la #7 no se aplica (queda escrito por qué) y en la del propio #659, sí  %s'
               % str(_e7.get(_q7['id']))[:90])
            # 🔗 la franja: con dos llaves en la sección, la del evento cargado arriba y la otra en su pregunta (la #30)
            _s30 = armar([
                (29, {'Tipo': 'Batalla sin ganador', 'Origen': 'llaves de Discord',
                      'Detalle': '(sin titulo) · LKR · 17/11 · cuartos · Caquiña🇵🇪 🆚 Alek🇪🇸',
                      'Posible match': 'no aparece nadie después · ' + _lk659, 'Estado': 'Pendiente'}),
                (30, {'Tipo': 'Bracket incompleto', 'Origen': 'llaves de Discord', 'Detalle': '(sin titulo) · LKR · 17/11',
                      'Posible match': _p30['match'] + ' · ' + _p30['link'], 'Estado': 'Pendiente'})])
            pintar(_s30, {}, {}, [], dry=True)
            _fr = [(f, [u for _a, _b, u in rs]) for f, c, t, rs in pintar.links if c == 0]
            _pr = [(f, [u for _a, _b, u in rs]) for f, c, t, rs in pintar.links if c == 2]
            ok(link_de_franja('(sin titulo) · LKR · 17/11 · #659', _s30) == (_lk659, 'de otra llave')
               and [u for _f, u in _fr] == [[_lk659]] and [u for _f, u in _pr] == [[_p30['link']]]
               and any('de otra llave: ver la llave ↗' in str(f[2]) for f in pintar.filas),
               'la franja del #659 lleva a su llave, no a la de la primera pregunta, y la #30 lleva a la suya')
            ok(link_de_franja('(sin titulo) · LKR · 17/11', _s30) == ('', 'su llave')
               and link_de_franja('X', [q for q in _s30 if q['tipo'] == 'Batalla sin ganador']) == (_lk659, ''),
               'si ninguna es la del evento, la franja va sin link y cada una con el suyo; con una sola, la de siempre')
            # 🔗 (revisión del frente, 20/11/2026) el #659 cargado de una llave en DOS mensajes: la pregunta del primero es
            # de la misma llave, no «de otra llave» (se comparaba sólo con el último de sus links)
            _lk659a = _g + '1558611505040064607/1572440000000000001'
            _LLAVES_T1[:] = [dict(_l601, **{'659': dict(_l601['659'], links=[_lk659a, _lk659])})]
            _s30b = [dict(q, link=_lk659a) if q['tipo'] == 'Batalla sin ganador' else q for q in _s30]
            _s30b.append(dict(_s30b[0], id='x-659b', link=_lk659, detalle=_s30b[0]['detalle'].replace('Caquiña', 'Otro')))
            pintar(_s30b, {}, {}, [], dry=True)
            _rot = [f[-1] for f in pintar.filas if len(f) > 2 and '🔗' in str(f[2])]
            ok(_rot == [next(q['id'] for q in _s30b if q['tipo'] == 'Bracket incompleto')],
               'con el evento en dos mensajes, sólo la #30 (otro mensaje) lleva «de otra llave»; la del primer mensaje del '
               '#659 no  (%d)' % len(_rot))
            # y en una sección de grupo (sin #N), cada pregunta es de su llave: ni link en la franja ni «🔗 su llave» en
            # cada una. Sin `Eventos Procesados`, los nombres van por grupo: así 197 de 273 ganaban la línea
            _LLAVES_T1[:] = [_l601]
            _gr = armar([(41, {'Tipo': 'Nombre desconocido', 'Origen': 'evento #601', 'Detalle': 'Zeta🇦🇷',
                               'Posible match': ' · ' + _lk601, 'Estado': 'Pendiente'}),
                         (42, {'Tipo': 'Nombre desconocido', 'Origen': 'evento #659', 'Detalle': 'Ypsilon🇦🇷',
                               'Posible match': ' · ' + _lk659, 'Estado': 'Pendiente'})])
            _kg = {str((q.get('seccion') or _seccion(q))[0])[:3] for q in _gr}
            pintar(_gr, {}, {}, [], dry=True)
            ok(_kg == {'gru'} and not any('🔗' in str(f[2]) for f in pintar.filas if len(f) > 2),
               'en una sección de grupo (👤 Nombre) ninguna pregunta gana la línea «🔗 su llave»  (%s)' % sorted(_kg))
            # y el número de la sección, del evento de SU servidor: «(sin titulo)» del 10/10 es el #444 de DDF y el #602 de DDS
            _LLAVES_T1[:] = [{'444': {'nombre': '(sin titulo)', 'sv': 'DDF', 'fecha': '10/10'},
                              '602': {'nombre': '(sin titulo)', 'sv': 'DDS', 'fecha': '10/10'}}]
            ok(_seccion({'tipo': 'Bracket incompleto', 'detalle': '(sin titulo) · DDS · 10/10', 'grupo': (1, 'x')})[1]
               == '(sin titulo) · DDS · 10/10 · #602', 'la sección lleva el número del evento de su servidor (#602, no #444)')
        finally:
            _LLAVES_T1[:] = _viejas_ll
        # R6 · «nadie siguió» como contestaron todas las demás (DEM UZBEKISTAN FECHA 2)
        _bd = {'demuzbekistanfecha2|FFA|13/10|octavos|chop|marto|sinlimites': {'ganador': NADIE, 'por': 'el organizador'},
               'demuzbekistanfecha2|FFA|13/10|octavos|bna|vandu|yor': {'ganador': NADIE, 'por': 'el organizador'}}
        _d6 = 'DEM UZBEKISTAN FECHA 2 · FFA · 13/10 · octavos · SAIK 🆚 Xubaru prime 🇧🇲 🆚 warap🇦🇷'
        _otra = {'tipo': 'Batalla sin ganador', 'detalle': 'DEM UZBEKISTAN FECHA 2 · FFA · 13/10 · octavos · A 🆚 B'}
        ok(len(nadie_como_las_demas(_d6, _bd, [{'tipo': 'Batalla sin ganador', 'detalle': _d6}]) or []) == 2
           and nadie_como_las_demas(_d6, _bd, [_otra]) is None
           and nadie_como_las_demas(_d6, dict(_bd, **{'demuzbekistanfecha2|FFA|13/10|octavos|x|y': {'ganador': 'X'}}), []) is None
           and nadie_como_las_demas(_d6.replace('octavos', 'cuartos'), _bd, []) is None,
           'R6: si todas las demás de esa ronda son «nadie siguió», ésta también; con otra abierta o un ganador, no')
        # R22 · la de equipos (la #491): cualquier respuesta paga lo mismo; un trío de personas sueltas, no
        ok(de_equipos(['MAJIZTRAL 🇨🇴 + MINIBOY 🇨🇱', 'MCO 🇦🇷 + MATHIAS 🇻🇪']) and de_equipos(['Oasis, Letrao', 'Verc & Tam'])
           and not de_equipos(['Dios 🇲🇽', 'Lvel 🇻🇪', 'Iguana 🇵🇪']) and not de_equipos(['YIN - SON', 'Ana + Bea'])
           and not de_equipos(['Ana + Bea']) and 'R22' in REGLAS,
           'R22: todos los lados son equipos («+», «,» o «&»); un trío suelto o un lado de uno, no')
        # 🧮 lo que paga cada respuesta: la NOCHE DE BOOMBAP (8-15) y la #491 (pandillas, 16+)
        _llb = {'415': {'nombre': 'NOCHE DE BOOMBAP', 'sv': 'DDF', 'fecha': '06/10', 'escala': '8-15', 'rondas': [
            {'r': 'Cuartos', 'b': [[['ERIAN EL MAS WACK🇱🇰', 'XNOAH🇦🇷'], '', '']]},
            {'r': 'Semifinales', 'b': [[['Erian', 'CrisZJ'], 'Erian', '']]}]},
            '491': {'nombre': 'FATS', 'sv': 'ACAD', 'fecha': '19/10', 'escala': '16+', 'rondas': [
                {'r': 'Cuartos', 'b': [[['MAJIZTRAL 🇨🇴 + MINIBOY 🇨🇱', 'MCO 🇦🇷 + MATHIAS 🇻🇪'], '', '']]},
                {'r': 'Semifinales', 'b': [[['Erian', 'Makmah, MCO, Majiztral'], 'Erian', '']]}]}}
        _tb = {'8-15': {'cuartos': 2000}, '16+': {'cuartos': 2500}}
        _pb = {'tipo': 'Batalla sin ganador', 'detalle': 'NOCHE DE BOOMBAP · DDF · 06/10 · cuartos · ERIAN EL MAS WACK🇱🇰 🆚 XNOAH🇦🇷'}
        _pb['opciones'] = _pregunta(dict(_pb, match=''))[2]
        _eb, _ib = efectos(_pb, _llb, _tb)
        _pe = {'tipo': 'Batalla sin ganador', 'detalle': 'FATS · ACAD · 19/10 · cuartos · MAJIZTRAL 🇨🇴 + MINIBOY 🇨🇱 🆚 MCO 🇦🇷 + MATHIAS 🇻🇪'}
        _pe['opciones'] = _pregunta(dict(_pe, match=''))[2]
        _ee, _ie = efectos(_pe, _llb, _tb)
        ok(_eb['Ganó XNOAH🇦🇷'] == [['ERIAN EL MAS WACK🇱🇰', 2000], ['XNOAH🇦🇷', 0]] and _eb[NADIE_SIGUIO][1] == ['XNOAH🇦🇷', 2000]
           and not _ib and _ie and _ee[NADIE_SIGUIO] == [['MINIBOY 🇨🇱', 1250], ['MATHIAS 🇻🇪', 1250]]
           and _ee[NO_SE_JUGO] == [['MINIBOY 🇨🇱', 0], ['MATHIAS 🇻🇪', 0]] and efectos(dict(_pb, detalle='X · Y · 1/1 · final · a 🆚 b'), _llb, _tb) == ({}, False),
           'lo que paga cada respuesta: en el 1 contra 1 el que gana y no sigue, 0; en equipos todas pagan lo mismo; quien sigue no se nombra')
        # 💡 la sugerencia: el «Erian» de la semi es ERIAN EL MAS WACK; con gente de los dos lados después, nada
        _sg, _sp = sugerencia(_pb, _llb)
        _ll2 = {'415': dict(_llb['415'], rondas=[_llb['415']['rondas'][0], {'r': 'Semifinales', 'b': [[['Erian', 'Xnoah'], '', '']]}])}
        ok(_sg == 'Ganó ERIAN EL MAS WACK🇱🇰' and '«Erian» juega las semifinales' in _sp and sugerencia(_pb, _ll2) == ('', '')
           and sugerencia(dict(_pb, detalle=_pb['detalle'].replace('cuartos', 'semifinales')), _llb) == ('', '')
           and not _parecido('Al', 'Alan') and _parecido('MATI🇦🇷', 'MATICERNA 🇦🇷'),
           'lo que sugiere el bot: el único lado que sigue después, con su nombre más largo o más corto; si siguen los dos, nada')
        _L3 = {'rondas': [{'r': 'Semifinales', 'b': [[['Benji 🇵🇪', 'Mark'], 'Benji 🇵🇪'], [['oriuz', 'Miniboy'], 'oriuz'],
                                                   [['Miniboy🇨🇱', 'Mark'], '']]}, {'r': 'Final', 'b': [[['oriuz', 'Benji'], 'oriuz']]}]}
        _x3 = ('X', 'DDS', '30/10', 'semifinales', ['Miniboy🇨🇱', 'Mark'])
        ok(tercer_puesto(_x3, _L3) and not tercer_puesto(_x3[:4] + (['Miniboy🇨🇱', 'Martines'],), _L3)
           and not tercer_puesto(_x3[:3] + ('cuartos', ['Miniboy🇨🇱', 'Mark']), _L3)
           and tercer_puesto(_x3[:3] + ('octavos', ['walkover', 'WALKOVER']), _L3) and 'R23' in REGLAS,
           'R23: la «semifinal» de más entre los dos que perdieron las semis es el tercer puesto; con uno que no la jugó, no')
        # 👥 la llave ya cargada trae los equipos con coma, y la batalla sin ganador con su « Y » (la #602)
        _L602 = {'rondas': [{'r': 'Octavos', 'b': [[['Abraham, Chop', 'CrisZJ, PIPA'], 'Abraham, Chop'],
                                                   [['SOL, Sadik'], ''], [['KUN, Carlos', 'Dios, ICON'], 'KUN, Carlos'],
                                                   [['TOBALSILLO Y MARK', 'DOMINICK Y SAMGAMING'], '']]}]}
        ok(_ys_de(_L602) == {'TOBALSILLO Y MARK': 'TOBALSILLO + MARK', 'DOMINICK Y SAMGAMING': 'DOMINICK + SAMGAMING'}
           and _ys_de({'rondas': [{'r': 'Final', 'b': [[['Ana y Beto', 'Caro'], 'Caro']]}]}) == {},
           'una llave ya cargada (equipos con coma) sigue viendo de equipos la batalla que quedó con « Y »')
        ok('R25' in REGLAS and NADIE_DIAS == 28 and se_cierra_sola('octavos') and not se_cierra_sola('semifinales')
           and dias_desde('15/10', datetime.date(2026, 11, 12)) == 28,
           'R25: dieciseisavos, octavos y cuartos, a los 28 días de la fecha del evento; la semi y la final, no')
        _DATOS['lista_por_id'] = {k: v for k, v in dict(_lista_por_id(), **{'1087195409685954561': 'NUEVE'}).items()
                                  if k != '1345454905325781012'}
        _pc = {'tipo': 'conflicto', 'detalle': '₁₉ = 1345454905325781012', 'match': 'la fila ya tiene 1087195409685954561',
               'origen': 'bot /card'}
        _qc = _pregunta(_pc)
        ok(_qc[2][:2] == [CAMBIO_CUENTA, OTRA_CUENTA] and '«NUEVE»' in _qc[0] and '\n' not in _qc[0]
           and 'users/1345454905325781012' in _pistas(dict(_pc, sug=_qc[1]))
           and 'La de la Lista: https://discord.com/users/1087195409685954561' in _pistas(dict(_pc, sug=_qc[1]))
           and interpretar(_pc, CAMBIO_CUENTA) == ('cuenta_nueva', ('NUEVE', '1345454905325781012'))
           and interpretar(_pc, OTRA_CUENTA) == ('otra_persona', '1345454905325781012')
           and CAMBIO_CUENTA not in _pregunta(dict(_pc, match='la fila ya tiene 999999999'))[2],
           'el conflicto de /card dice de quién es la fila, con las dos cuentas, y deja decir si cambió de cuenta')
        _DATOS['lista_por_id'].update({'1345454905325781012': 'NUEVE FW'})
        _qj = _pregunta(_pc)
        ok(_qj[2][0] == JUNTAR_FILAS and CAMBIO_CUENTA not in _qj[2] and '«NUEVE FW»' in _qj[0]
           and interpretar(_pc, JUNTAR_FILAS) == ('dos_cuentas', ('NUEVE FW', 'NUEVE', '1345454905325781012')),
           'si la cuenta nueva ya tiene su fila, «es la misma» junta las dos filas en vez de pisar la cuenta')
        _DATOS.pop('lista_por_id', None)
        _hoy = datetime.date(2026, 11, 12)
        _pi = {'tipo': 'Bracket incompleto', 'detalle': 'X · LKR · 05/11', 'match': 'x | final: LARRIX🇦🇷 vs Gazir🇪🇸'}
        _ps = dict(_pi, match='x | semifinales: A vs B | semifinales: C vs D')
        _qi = interpretar(_pi, SIN_CAMPEON)
        _q26 = interpretar(_ps, SIN_FINAL)
        ok(SIN_CAMPEON_DIAS == 28 and _q26[0] == 'campeon' and _q26[1]['sin_final'] and len(_q26[1]['batallas']) == 2
           and interpretar(_pi, SIN_FINAL)[0] == 'error' and SIN_FINAL in _pregunta(_ps)[2] and 'R26' in REGLAS,
           'R26: «sin final» sólo con la semifinal como última ronda; R24 y R26 esperan 28 días (Dlx: «28 días para todo»)')
        ok(dias_desde('05/11', _hoy) == 7 and dias_desde('06/11', _hoy) == 6 and dias_desde('20/12', _hoy) > 300
           and _qi[0] == 'campeon' and _qi[1]['promedio'] and _qi[1]['batallas'] == [['LARRIX🇦🇷', 'Gazir🇪🇸']]
           and interpretar(_ps, SIN_CAMPEON)[0] == 'error' and SIN_CAMPEON in _pregunta(_pi)[2]
           and SIN_CAMPEON not in _pregunta(_ps)[2] and 'R24' in REGLAS,
           'R24: «sin campeón» sólo con la final como última ronda; los días se cuentan desde la fecha del evento')
        import tempfile
        _rt = os.path.join(tempfile.mkdtemp(), 'releer.json')
        _nr = releer_por_r24([dict(_pi, link='https://discord.com/channels/1/22/333'), dict(_pi, link='')], ruta=_rt,
                             ahora='x')
        with io.open(_rt, encoding='utf-8') as _f:
            _rl = json.load(_f)['llaves']
        ok(_nr == 1 and _rl['333'] == {'canal': '22', 'evento': 'X', 'sv': 'LKR', 'fecha': '05/11', 'vistas': 0,
                                      'desde': 'x', 'por': 'R24'},
           'R24 manda la llave a releer (con su canal y su mensaje); sin link no la anota')
        _nb = releer_por_r24([{'detalle': 'EL ONMITRIX VOL 1 · CH · 23/09 · octavos · A 🆚 B',
                               'link': 'https://discord.com/channels/1/44/555'}], ruta=_rt, ahora='y', por='batalla')
        with io.open(_rt, encoding='utf-8') as _f:
            _rl = json.load(_f)['llaves']
        ok(_nb == 1 and _rl['555']['evento'] == 'EL ONMITRIX VOL 1' and _rl['555']['fecha'] == '23/09'
           and _rl['555']['por'] == 'batalla' and '333' in _rl,
           '… y la de una batalla decidida también (R22, R23, R25), sin borrar las que ya estaban')
        ok(se_cierra_sola('OCTAVOS') and se_cierra_sola('cuartos') and not se_cierra_sola('SEMIFINALES')
           and not se_cierra_sola('Tercer puesto') and not se_cierra_sola('final'),
           'se cierran solas sólo dieciseisavos, octavos y cuartos: ni la semi, ni el tercer puesto, ni la final')
        _fin = {'1': {'evento': 'NOCHE DE BOOMBAP', 'sv': 'DDF', 'fecha': '06/10', 't_pregunta': '2026-11-11T20:00:00+00:00',
                      'preguntas': [{'ronda': 'CUARTOS', 'lados': ['XNOAH🇦🇷', 'ERIAN EL MAS WACK🇱🇰']}]}}
        ok(vence_de(_pb, _fin) == int(datetime.datetime(2026, 11, 13, 20, tzinfo=datetime.timezone.utc).timestamp() * 1000)
           and vence_de(_pb, {'1': dict(_fin['1'], t_pregunta='')}) == 0 and vence_de(_pe, _fin) == 0,
           'cuándo se cierra sola: 48 h después de preguntarle al organizador; lo que no se le preguntó, nunca')
        # R3 · el alta que buscó otro, y el texto
        _qa = {'id': 'a9', 'tipo': 'alta', 'detalle': 'Seba = 1382549511775191060', 'match': 'sv FFA', 'sug': '—'}
        ok(_por_otro('sv FFA') and _por_otro('sv FFA · lo buscó otra persona con /card')
           and not _por_otro('sv FFA · sin país (ni bandera en el apodo ni rol de país)')
           and _pregunta(_qa)[0].startswith('A «Seba» lo buscó otra persona con /card en FFA (no lo usó él)')
           and _pregunta(dict(_qa, match='sv DRA · ¿es Villa?'))[0].startswith('«Seba» usó /card en DRA'),
           'R3: el alta que buscó otra persona no dice «usó /card»; la propia, sí')
        # R2 · una cuenta que usa varios nombres, con la bandera de su dueño y sin rol de staff
        _rd2 = lambda n: {'hinjkybesuk': 'bna'}.get(norm(_sin_bandera(n)), norm(_sin_bandera(n)))  # noqa: E731
        _ins2 = [{'discord_id': '849', 'servidor': 'FFA', 'texto': 'Ckl', 'cuando': '2026-10-06T00:57:10'},
                 {'discord_id': '849', 'servidor': 'DDF', 'texto': 'Ckl', 'cuando': '2026-10-11T17:01:04'},
                 {'discord_id': '849', 'servidor': 'FFA', 'texto': 'Armando Faso 🇦🇫', 'cuando': '2026-10-07T22:45:08'},
                 {'discord_id': '849', 'servidor': 'FFA', 'texto': 'Armando faso🇦🇷', 'cuando': '2026-10-11T02:15:44'},
                 {'discord_id': '849', 'servidor': 'FFA', 'texto': '🇦🇫', 'cuando': '2026-10-11T16:47:13'},
                 {'discord_id': '849', 'servidor': 'FFA', 'texto': 'Trrr🇦🇷', 'cuando': '2026-10-12T20:14:31'},
                 {'discord_id': '849', 'servidor': 'FFA', 'texto': 'Bna', 'cuando': '2026-10-12T20:13:27'},
                 {'discord_id': '1439', 'servidor': 'DDF', 'texto': 'Riley🇵🇪', 'cuando': '2026-10-11T16:59:52'},
                 {'discord_id': '1439', 'servidor': 'DDF', 'texto': 'Riley🇵🇪', 'cuando': '2026-10-12T15:50:44'},
                 {'discord_id': '1439', 'servidor': 'DDF', 'texto': 'Dm🇵🇪', 'cuando': '2026-10-07T01:32:12'}]
        _ls2 = [{'raw': 'BNA', 'discord_id': '849', 'pais': 'Argentina'},
                {'raw': 'Dominick', 'discord_id': '1439', 'pais': 'Perú'}]
        _cp2 = {'ckl': 'Ckl', 'armandofaso': 'Armando Faso', 'trrr': 'TRRR 🇦🇷', 'riley': 'Riley🇵🇪', 'dm': 'Dm🇵🇪',
                'bna': 'BNA', 'dominick': 'Dominick'}
        _jg2 = {'ckl': {407}, 'armandofaso': {425}, 'trrr': {462}, 'bna': {449}, 'riley': {451}, 'dm': {415},
                'dominick': {440}}
        _iso2 = lambda pais: {'Argentina': 'ar', 'Perú': 'pe'}.get(pais, '')  # noqa: E731
        _rol2 = lambda did, sv: did == '1439' and sv == 'DDF'  # noqa: E731
        _r2 = dos_nombres(_ins2, [], _ls2, _cp2, _jg2, _rd2, con_rol=_rol2, iso_de=_iso2,
                          preguntados=[('Ckl', 'BNA')])
        _u2 = {(x['alias'], x['real']): x for x in _r2['unir']}
        ok(('Ckl', 'BNA') in _u2 and _u2[('Ckl', 'BNA')].get('regla') == 'R2' and _u2[('Ckl', 'BNA')]['preguntado']
           and ('Armando Faso', 'BNA') in _u2 and ('TRRR 🇦🇷', 'BNA') not in _u2,
           'R2: Ckl y Armando Faso son BNA (2 pruebas cada uno, su bandera o la que usa sola); TRRR, con una, no')
        ok(not any(x['alias'] == 'Riley🇵🇪' for x in _r2['unir']),
           'R2: la cuenta de alguien con rol de staff ahí (Dominick en DDF) no se une sola: anota a otros')
        ok(not any(x.get('regla') == 'R2' for x in dos_nombres(_ins2, [], _ls2, _cp2, _jg2, _rd2, con_rol=_rol2,
                                                                iso_de=_iso2, cuentas_con_nombre=lambda k: {'7'})['unir']),
           'R2: si otra cuenta de Discord se llama así, no')
        ok(not any(x.get('regla') == 'R2' for x in dos_nombres(_ins2, [], _ls2, _cp2, dict(_jg2, ckl={449}, armandofaso={449}),
                                                                _rd2, con_rol=_rol2, iso_de=_iso2)['unir']),
           'R2: si jugaron el mismo evento, no: son dos')
        # R11 · el nombre ya no está en SU evento
        _gr = _nombres_en_resultados
        try:
            globals()['_nombres_en_resultados'] = lambda: {'g8': {'354', '381'}, 'papa': {'349'}, 'volk': {'353'}}
            _DATOS['resultados_b'] = {('g8', '🇨🇴'), ('g8', '🇯🇴'), ('papa', ''), ('volk', '🇲🇽')}
            _qs = armar([(201, {'Tipo': 'Nombre desconocido', 'Detalle': 'G8', 'Origen': 'evento #425'}),
                         (202, {'Tipo': 'Nombre desconocido', 'Detalle': 'papa', 'Origen': 'evento #349'}),
                         (203, {'Tipo': 'Nombre desconocido', 'Detalle': 'Volk 🇲🇽', 'Origen': 'evento #352'})],
                        {'425': ('PRITTY FREE', 'FFA', '07/10'), '349': ('EL RAP FECHA 5', 'FFA', '22/09'),
                         '352': ('DESGRACIAS CON TOKIO', 'FFA', '23/09')})
            _c11 = cierres_solos(_qs, dry=True)
            ok(_qs[0]['id'] in _c11 and _qs[1]['id'] not in _c11 and _qs[2]['id'] not in _c11
               and any(x['regla'] == 'R11' for x in _SOLAS),
               'R11: un nombre que ya no está en SU evento se cierra (G8 del #425); si sigue con su bandera en otro '
               '(Volk 🇲🇽 en el #353), no: la fila es una por nombre')
            # (6, la revisión del 14/10/2026) con `Resultados` vacío no se cierra nada: `{}` también es un dict
            _SOLAS[:] = []
            globals()['_nombres_en_resultados'] = lambda: {}
            _DATOS['resultados_b'] = set()
            ok(not cierres_solos(_qs, dry=True) and not _SOLAS, 'R11: con `Resultados` vacío no cierra nada')
        finally:
            globals()['_nombres_en_resultados'] = _gr
            _SOLAS[:] = []
        # R17 · la cuenta que se anotó así para ese evento, entre las opciones
        _DATOS['anuncios'] = {'inscripciones': [
            {'discord_id': '849', 'quien': 'benjaclink31', 'servidor': 'FFA', 'texto': 'Trrr🇦🇷', 'cuando': '2026-10-12T20:14:31'},
            {'discord_id': '55', 'quien': 'nadie', 'servidor': 'FFA', 'texto': 'Trrr🇦🇷', 'cuando': '2026-10-01T20:14:31'},
            {'discord_id': '66', 'quien': 'otro', 'servidor': 'URBF', 'texto': 'Trrr🇦🇷', 'cuando': '2026-10-12T20:14:31'}]}
        _DATOS['padron'] = [{'raw': 'BNA', 'discord_id': '849', 'pais': 'Argentina'}]
        _DATOS.pop('lista_por_id', None)
        _DATOS['eventos'] = {'9462': ('COMPE POR 1.5 DOLARES', 'FFA', '12/10')}
        _q17 = {'id': 't1', 'tipo': 'Nombre desconocido', 'detalle': 'TRRR 🇦🇷', 'origen': 'evento #9462',
                'origenes': ['evento #9462'], 'match': 'Hassan', 'variantes': ['TRRR 🇦🇷'], 'sug': 'Hassan'}
        _o17 = _pregunta(_q17)[2]
        ok([c['id'] for c in _cuentas_insc(_q17)] == ['849'] and _o17[0] == 'Es BNA',
           'R17: la cuenta que se anotó «Trrr» para ese evento es la primera opción («Es BNA»); otro día u otro '
           'servidor, no')
        # R21 (15/10/2026, Dlx: «creo que a veces podrías automatizar eso»): la cuenta que se anotó así, sola y sin rol,
        # es de alguien que esa noche no jugó con su nombre → es él, en ese evento. Si jugó, si es staff, si anotó una
        # pareja o si la bandera es de otro país, se pregunta como antes
        _c21 = [{'id': '849', 'usuario': 'benjaclink31', 'nombre': 'MC 1🇦🇷', 'sv': ['FFA'], 'real': 'BNA', 'rol': False}]
        _L21 = {'rondas': [{'b': [[['MC 1🇦🇷', 'Hassan'], 'Hassan', '']]}], 'tabla': [['Hassan'], ['MC 1']]}
        _r = r21('MC 1🇦🇷', _c21, _L21, lambda _r: 'ar')
        ok(_r and _r[0] == 'BNA' and '@benjaclink31' in _r[1]
           and r21('MC 1🇦🇷', _c21, dict(_L21, tabla=[['BNA'], ['MC 1']]), lambda _r: 'ar') is None
           and r21('MC 1🇦🇷', [dict(_c21[0], rol=True)], _L21, lambda _r: 'ar') is None
           and r21('MC 1🇦🇷', [dict(_c21[0], nombre='MC 1 + Pepe')], _L21, lambda _r: 'ar') is None
           and r21('MC 1🇨🇱', _c21, _L21, lambda _r: 'ar') is None
           and r21('MC 1🇦🇷', _c21 * 2, _L21, lambda _r: 'ar') is None
           and r21('MC 1🇦🇷', _c21, _L21, lambda _r: 'ar', distinto=lambda _r: True) is None,
           'R21: la cuenta de BNA anotó «MC 1» y BNA no jugó esa noche → es BNA en ese evento; si jugó, si es staff, '
           'si anotó una pareja, si la bandera es de otro país, si son dos cuentas o si Dlx dijo que no, se pregunta')
        ok(CUENTA_RE.match('Es la cuenta @enkil2403 («Enkil»)').group(1) == 'enkil2403'
           and cuenta_dicha('enkil2403', '', 'Enkill') == '@enkil2403 · en la Lista: Enkill',
           'una cuenta se dice siempre igual —@usuario, su nombre en Discord y el de la Lista— y la opción con su nombre '
           'sigue siendo «Es la cuenta @usuario»')

        # ── 🔴 la revisión del 14/10/2026 ──────────────────────────────────────────────────────────────────────────
        # (1, 2) R2 no pisa a Dlx: lo contestado sin aplicar, una fila que resolvió él, lo deshecho; y sin pregunta
        # abierta no une (vuelve a preguntar, como antes de R2)
        _x2 = {'alias': 'Ckl', 'real': 'BNA', 'regla': 'R2', 'si_no': 'preguntar'}
        _pq = [{'id': 'nd1', 'tipo': 'Nombre desconocido', 'detalle': 'Ckl'},
               {'id': 'ap1', 'tipo': 'Alias posible', 'detalle': 'DOS NOMBRES: «Ckl» → «BNA» · cuenta 849'}]

        def _f2(ps=_pq, resp=None, no=(), np=(), dn=(), dp=()):
            return filtrar_r2([_x2, {'alias': 'A', 'real': 'B'}], ps, resp or {}, set(no), set(np), set(dn), set(dp))
        _s0 = _f2()
        ok(_s0[0] == [_x2, {'alias': 'A', 'real': 'B'}] and [q['id'] for q in _s0[2][id(_x2)]] == ['nd1', 'ap1']
           and not _s0[1], 'R2 contesta las preguntas abiertas de ese par, y lo que no es de R2 pasa igual')
        ok(all(_x2 not in s[0] and s[1] == [_x2] for s in (
            _f2(resp={'ap1': (OTRA, '')}), _f2(no={'nd1'}), _f2(np={('ckl', 'bna')}), _f2(dn={'ckl'}),
            _f2(dp={frozenset(('ckl', 'bna'))}), _f2(ps=[]))),
           'R2 no une si Dlx contestó algo de ese nombre o ese par (sin aplicar o ya resuelto), si lo deshizo alguna '
           'vez, ni sin una pregunta abierta: vuelve a preguntarse, como antes de R2')
        _dn, _dp = _lo_que_dlx_contesto(_pq, {'nd1': (NUEVO, '')},
                                        [(9, {'Tipo': 'Alias posible', 'Detalle': 'DOS NOMBRES: «Jb» → «JHEYSON» · cuenta 1'})])
        ok(_dn == {'ckl'} and _dp == {frozenset(('jb', 'jheyson'))}, 'lo que Dlx contestó, por nombre y por par')
        # (4) R2 pide 3 letras: «nadie más usa ese nombre» sale de apodos de 3 o más
        _ins4 = _ins2 + [{'discord_id': '849', 'servidor': 'FFA', 'texto': 'Jb🇦🇷', 'cuando': '2026-10-02T01:00:00'},
                         {'discord_id': '849', 'servidor': 'URBF', 'texto': 'Jb', 'cuando': '2026-10-03T01:00:00'}]
        ok(not any(x['alias'] == 'JB' and x.get('regla') == 'R2' for x in dos_nombres(
            _ins4, [], _ls2, dict(_cp2, jb='JB'), dict(_jg2, jb={300}), _rd2, con_rol=_rol2, iso_de=_iso2)['unir']),
           'R2: un nombre de 2 letras no se une solo')
        # (7) R12 con una sola batalla, o en otra ronda, no es un pedazo
        _lw = {'1': {'nombre': 'COPA A', 'sv': 'FFA', 'fecha': '10/10', 'rondas': [
            {'r': 'Cuartos', 'b': [[['WALKER SANITY', 'NOXVELL'], 'NOXVELL', ''], [['ANA', 'BEA'], 'ANA', '']]}]}}
        ok(pedazo_de(_m19, 'FFA', '11/10', _lw, _cn) is None
           and pedazo_de('x | final: WALKER SANITY vs NOXVELL | final: ANA vs BEA', 'FFA', '11/10', _lw, _cn) is None
           and pedazo_de('x | cuartos: WALKER SANITY vs NOXVELL | cuartos: ANA vs BEA', 'FFA', '11/10', _lw, _cn)
           == ('1', 'COPA A'),
           'R12: una sola batalla no alcanza («final: WALKER vs NOXVELL» no es un pedazo de un cuartos), ni dos en otra '
           'ronda; dos en la misma, sí')
        # (8) «Ganó X» con su bandera
        _bv = dict(_b, match='x | final: Volk 🇲🇽 vs volk 🇨🇴')
        ok(_candidatos_campeon(_bv['match']) == ['Volk 🇲🇽', 'volk 🇨🇴']
           and interpretar(_bv, 'Ganó volk 🇨🇴')[1]['ganador'] == 'volk 🇨🇴'
           and interpretar(_bv, 'Ganó volk')[0] == 'error'
           and mismo_lado('Volk', 'volk 🇨🇴') and not mismo_lado('Volk 🇲🇽', 'volk 🇨🇴'),
           '«Ganó volk 🇨🇴» no es «Volk 🇲🇽»: son dos opciones, y sin bandera no se adivina')
        # (10) lo que dice la pregunta es lo que paga `con_campeon()`
        ok('también los que ganaron su batalla' in como_cobra('cuartos')
           and 'la otra semifinal' in como_cobra('semifinal') and como_cobra('final').endswith('subcampeón'),
           'la pregunta dice qué cobra cada uno según la última ronda: cuartos, semis o final')
        # (11) R19 sólo si el evento cargado ya paga esa ronda
        _l19 = {'418': {'tabla': [['Pomberito', 'Campeón', 7500], ['Badterne', 'Octavos', 625], ['Desio', 'Octavos', 625]]},
                '422': {'tabla': [['EmiZor', 'Octavos', 0], ['Krish', 'Octavos', 625]]}}
        ok(cobran_ronda(_l19, ['418'], 'octavos').startswith('#418: Badterne 625')
           and cobran_ronda(_l19, ['422'], 'octavos') == '' and cobran_ronda(_l19, ['999'], 'octavos') == '',
           'R19: el aviso de ESCALA se cierra sólo si en el evento cargado los de esa ronda ya cobran')
        # (11b) 🧹 el aviso de SUMA que el motor ya no da: #8 del #611 (FDS, 29/09) y #9 del #613 (LKR, 18/10), las dos
        # finales sin campeón (R24) que el chequeo comparaba contra el subcampeón solo hasta el 17/11
        _n24 = 'sin campeón: ✅ Decidir (los dos finalistas cobran el promedio de 1.º y 2.º)'
        _fin = lambda a, b, g='', n=_n24: [                                        # noqa: E731
            {'r': 'Semifinales', 'b': [[[a, 'X'], a, ''], [[b, 'Y'], b, '']]}, {'r': 'Final', 'b': [[[a, b], g, n]]}]
        _ts = {'8-15': {'campeon': 7500, 'subcampeon': 5000}, '16+': {'campeon': 10000, 'subcampeon': 7500}}
        _lsu = {'611': {'escala': '8-15', 'rondas': _fin('Abraham', 'CrisZJ'),
                       'tabla': [['Abraham', 'Subcampeón', 6250], ['CrisZJ', 'Subcampeón', 6250],
                                 ['NXUZ', 'Semifinal', 3500]]},
               '613': {'escala': '16+', 'rondas': _fin('BTRX', 'Leonart'),
                       'tabla': [['BTRX', 'Subcampeón', 8750], ['Leonart', 'Subcampeón', 8750]]},
               '616': {'escala': '16+', 'rondas': _fin('NC', 'bastty'),
                       'tabla': [['NC', 'Subcampeón', 8750], ['bastty', 'Subcampeón', 8750]]}}
        _s611 = 'SUMA: el puesto «Subcampeón» reparte 12500 y vale 5000 — ¿un equipo que no se dividió? (guía, Parte 2 §13)'
        _s613 = 'SUMA: el puesto «Subcampeón» reparte 17500 y vale 7500 — ¿un equipo que no se dividió? (guía, Parte 2 §13)'
        _y611, _y613 = suma_ya_no(_s611, _lsu, ['611'], _ts), suma_ya_no(_s613, _lsu, ['613'], _ts)
        # lo mismo, con un campeón (no es R24: el subcampeón vale 5.000), con otro reparto, sin el evento, y con otro
        # evento —el #616 cayó en la fila del #613, que tiene su mismo texto— que todavía avisaría eso
        _lc = dict(_lsu, **{'611': dict(_lsu['611'], rondas=_fin('Abraham', 'CrisZJ', 'Abraham', ''),
                                       tabla=[['Abraham', 'Campeón', 6250], ['CrisZJ', 'Subcampeón', 6250],
                                              ['Kai', 'Subcampeón', 6250]])})
        _lr = dict(_lsu, **{'611': dict(_lsu['611'], tabla=[['Abraham', 'Subcampeón', 6250],
                                                             ['CrisZJ', 'Subcampeón', 5000]])})
        _l616 = dict(_lsu, **{'616': dict(_lsu['616'], rondas=_fin('NC', 'bastty', 'NC', ''),
                                         tabla=[['NC', 'Campeón', 10000], ['bastty', 'Subcampeón', 8750],
                                                ['Lvel', 'Subcampeón', 8750]])})
        ok('#611' in _y611 and '12500' in _y611 and 'sin campeón' in _y611 and '#613' in _y613 and '17500' in _y613
           and suma_ya_no(_s611, _lc, ['611'], _ts) == '' and suma_ya_no(_s611, _lr, ['611'], _ts) == ''
           and suma_ya_no(_s611, _lsu, ['999'], _ts) == '' and suma_ya_no(_s613, _l616, ['613'], _ts) == ''
           and suma_ya_no(_s613, _lsu, [], _ts) == '' and suma_ya_no(_m19, _lsu, ['611'], _ts) == '',
           'SUMA: el aviso del #611 y del #613 se cierra si el evento cargado reparte lo mismo y hoy entra (final sin '
           'campeón: 1.º + 2.º); con campeón, con otro reparto, sin el evento o si otro evento todavía lo da, sigue')
        _qs = armar([(1276, {'Tipo': 'Evento dudoso', 'Origen': 'evento #611', 'Detalle': _s611}),
                     (1277, {'Tipo': 'Evento dudoso', 'Origen': 'evento #613', 'Detalle': _s613})],
                    {'611': ('Shaoling Battles 1v1 3', 'FDS', '29/09'), '613': ('RED BULL LKR', 'LKR', '18/10')})
        import motor as _MOs
        _gll, _gtg, _solas_s = _llaves_t1, _MOs.tablas_guardadas, list(_SOLAS)
        _SOLAS[:] = []
        try:
            globals()['_llaves_t1'] = lambda: _lsu
            _MOs.tablas_guardadas = lambda: (_ts, {})
            _rs = reglas(_qs, {'611': ('x', 'FDS', '29/09'), '613': ('x', 'LKR', '18/10')}, dry=True)
            ok(_rs == {q['id'] for q in _qs} and all(x['r'] == YA_NO and x['regla'] == 'cierre' for x in _SOLAS),
               'reglas(): las dos preguntas de SUMA (#8 y #9) se cierran solas, «Ya no hace falta», sin regla nueva')
        finally:
            globals()['_llaves_t1'] = _gll
            _MOs.tablas_guardadas = _gtg
            _SOLAS[:] = _solas_s
        # (15) Deshacer: sólo la fila que sigue siendo la que se cerró, y la unión entera
        _hay = [{'tipo': 'alta', 'rk': 'R3', 'por': 'el ciclo', 'variantes': ['Seba = 1'], 'filas': [5, 6, 7]}]
        _hj = {5: {'Tipo': 'alta', 'Estado': 'Resuelto', 'Detalle': 'Seba = 1', 'Resuelto por': 'el ciclo (R3)'},
               6: {'Tipo': 'alta', 'Estado': 'Resuelto', 'Detalle': 'Otro = 2', 'Resuelto por': 'el ciclo (R3)'},
               7: {'Tipo': 'alta', 'Estado': 'Resuelto', 'Detalle': 'Seba = 1', 'Resuelto por': 'Dlx en ✅ Decidir'}}
        ok(filas_a_reabrir(_hay, _hj) == ([5], [6, 7]), 'Deshacer reabre sólo la fila que sigue como la dejó la regla')
        _SOLAS_D['d'] = {'solas': [{'id': 's1', 'escribio': {'alias': ['Ckl', 'BNA']}},
                                   {'id': 's2', 'escribio': {'alias': ['ckl', 'BNA']}}, {'id': 's3'}],
                         'deshechas': [], 'pares_deshechos': [['jb', 'jheyson']]}
        ok(deshacer(['s1'], dry=True) == ['s1', 's2'] and ('jb', 'jheyson') in pares_deshechos(),
           'Deshacer una pregunta de R2 deshace las otras que cerró con ese alias, y el par queda deshecho para siempre')
        # 🔑 (revisión del frente, 20/11/2026) DESHACER POR ENTRADA: R21 contestó «LARRIX🇦🇷» como Terry en el #619 (fila
        # 1293) y en el #620 (fila 1600, la que abre `pendientes.nombre_que_vuelve()`), con el mismo id. Deshacer la del
        # #620 saca su regla `quien` y reabre su fila; la del #619, su regla y su fila 1293 quedan. En archivos de mentira
        import shutil as _sh
        import tempfile as _tf
        import escribir as _ES
        import pendientes as _PEd
        _tmp = _tf.mkdtemp()
        _gs = (globals()['SOLAS'], globals()['DECISIONES'], _ES._pedir, _PEd._filas_con_n, _PEd._hoja)
        _sd0 = dict(_SOLAS_D)
        _pd = []
        _k619, _k620 = '(sin titulo) · LKR · 05/11 · LARRIX🇦🇷', 'TORNEOS · LKR · 05/11 · LARRIX🇦🇷'
        _e = lambda fila, kq: {'id': '80dfbe776a', 'tipo': 'Nombre desconocido', 'rk': 'R21',       # noqa: E731
                               'por': 'el ciclo', 'r': 'Es Terry (en este evento)', 'filas': [fila], 't': _ahora_ms(),
                               'variantes': ['LARRIX🇦🇷'], 'escribio': {'quien': kq}}
        try:
            globals()['SOLAS'] = os.path.join(_tmp, 'solas.json')
            globals()['DECISIONES'] = os.path.join(_tmp, 'decisiones.json')
            with io.open(DECISIONES, 'w', encoding='utf-8') as f:
                json.dump({'quien': {_k619: {'quien': 'Terry', 'por': 'el ciclo (R21)'},
                                     _k620: {'quien': 'Terry', 'por': 'el ciclo (R21)'}}}, f)
            _SOLAS_D['d'] = {'solas': [_e(1293, _k619), _e(1600, _k620)], 'deshechas': []}
            _ES._pedir = lambda m, c, **kw: _pd.append((m, c, kw)) or {}
            _fila = lambda n: ['', 'Nombre desconocido', 'evento', 'LARRIX🇦🇷', '', 'Resuelto', 'Es Terry', 'el ciclo (R21)']  # noqa
            _PEd._filas_con_n = lambda h: [(1293, _fila(1293)), (1600, _fila(1600))]
            _PEd._hoja = lambda: None
            _sw = solas_web()
            _dh = deshacer(['80dfbe776a:1600'], dry=False)
            _quien = _decisiones().get('quien') or {}
            _ent = {x['filas'][0]: x for x in _SOLAS_D['d']['solas']}
            ok(sorted(x['k'] for x in _sw) == ['80dfbe776a:1293', '80dfbe776a:1600'],
               'cada entrada va a la web con su clave: «80dfbe776a:1293» y «80dfbe776a:1600»')
            ok(_dh == ['80dfbe776a'] and set(_quien) == {_k619} and not _ent[1293].get('deshecha')
               and _ent[1600].get('reabiertas') == [1600]
               and [x[2]['json']['data'] for x in _pd if x[0] == 'POST']
               == [[{'range': 'Pendientes!F1600:H1600', 'values': [['Pendiente', '', '']]}]]
               and '80dfbe776a' in deshechas() and deshacer(['80dfbe776a:1600'], dry=True) == [],
               'deshacer la del #620 deja la regla del #619 y su fila 1293 cerrada; el id queda deshecho (ninguna regla vuelve a '
               'contestar LARRIX) y la clave no se deshace dos veces')
        finally:
            globals()['SOLAS'], globals()['DECISIONES'], _ES._pedir, _PEd._filas_con_n, _PEd._hoja = _gs
            _SOLAS_D.clear()
            _SOLAS_D.update(_sd0)
            _sh.rmtree(_tmp, ignore_errors=True)
        # (16) R16 con bandera y servidor: lo del Force 🇲🇽 de FVS no vale para el Force de URBF
        _ak16 = {'no_confundir': [['Force', 'ForceGP', 'Dlx, 12/10/2026: el Force 🇲🇽 de FVS no es ForceGP 🇲🇽.'],
                                  ['JAHNO', 'Juano', 'JAHNO es de Argentina y Juano de Espana']]}
        _sg = {'FVS', 'URBF', 'FFA'}
        ok(not distintos_aca('Force 🇦🇷', 'ForceGP', _ak16, {'FVS'}, _sg)
           and not distintos_aca('Force', 'ForceGP', _ak16, {'URBF'}, _sg)
           and distintos_aca('Force', 'ForceGP', _ak16, {'FVS'}, _sg)
           and distintos_aca('JAHNO 🇦🇷', 'Juano', _ak16, {'FFA'}, _sg),
           'R16: el «no es» de Dlx vale con su bandera y en su servidor; sin ninguno de los dos, en todos')
        # (16b) 🎯 Y LA RESPUESTA SE APLICA CON EL MISMO FRENO QUE LA PREGUNTA (la auditoría de los lectores, punto 27,
        # 19/11/2026). «Force 🇪🇸» del #619 ((sin titulo), LKR, 05/11, Cuartos, 2.000; la #62 de la grilla el 20/11): la
        # pregunta ofrecía «Es ForceGP», Dlx la contestó el 13/11 y `aplicar()` la frenaba con el `son_distintos()` global,
        # por lo del Force 🇲🇽 de FVS. El Force de FVS UNDER (#461, 26/09) es otra: ahí lo del 12/10 sí vale
        _g27 = (list(_LLAVES_T1), list(_AKAS), dict(_DATOS))
        try:
            _LLAVES_T1[:] = [{'619': {'n': 619, 'nombre': '(sin titulo)', 'sv': 'LKR', 'fecha': '05/11'},
                              '461': {'n': 461, 'nombre': 'FVS UNDER', 'sv': 'FVS', 'fecha': '26/09'}}]
            _DATOS['eventos'] = {'619': ('(sin titulo)', 'LKR', '05/11'), '461': ('FVS UNDER', 'FVS', '26/09')}
            _sg27 = _sg | {'LKR'}
            ok(alcance_alias('Force 🇪🇸', 'ForceGP', _ak16, {'LKR'}, _sg27) == 'evento'
               and alcance_alias('Force', 'ForceGP', _ak16, {'FVS'}, _sg27) == 'no'
               and alcance_alias('Force 🇪🇸', 'Florez', _ak16, {'LKR'}, _sg27) == '',
               'R16 al aplicar: «Es ForceGP» en el #619 vale sólo ahí; en FVS UNDER no vale; Florez, el alias de siempre')
            _a27 = lambda y: alcance_alias('Force 🇪🇸', y, _ak16, {'LKR'}, _sg27)   # noqa: E731
            ok(opciones_es(['ForceGP', 'Florez'], _a27) == ['Es ForceGP (en este evento)', 'Es Florez']
               and opciones_es(['ForceGP'], _a27, 2) == ['Es ForceGP (en sus 2 eventos)'],
               'y la opción lo dice: «Es ForceGP (en este evento)», la que se aplica')
            _f619 = {'id': 'f619', 'tipo': nd, 'detalle': 'Force 🇪🇸', 'origen': 'evento #619',
                     'origenes': ['evento #619'], 'filas': [113], 'variantes': ['Force 🇪🇸'], 'sug': '', 'match': ''}
            _f461 = dict(_f619, id='f461', detalle='Force', origen='evento #461', origenes=['evento #461'], filas=[7],
                         variantes=['Force'])
            _f999 = dict(_f619, id='f999', origen='evento #999', origenes=['evento #999'], filas=[9])
            ok(interpretar(_f619, 'Es ForceGP (en este evento)') == ('quien', 'ForceGP')
               and interpretar(_f619, es_en_evento('Verc', 3)) == ('quien', 'Verc')
               and interpretar(_f619, 'Es ForceGP') == ('alias', 'ForceGP')
               and interpretar(dict(_f619, tipo='alta'), 'Es ForceGP (en este evento)')[0] == 'alias',
               '«Es X (en este evento)» se lee como X sólo en ese evento, no como alguien llamado «X (en este evento)»')
            _f2ev = dict(_f619, origenes=['evento #619', 'evento #999'])
            _fsin = dict(_f619, id='fsin', origen='bot /card', origenes=['bot /card'])
            ok(claves_quien_de(_f619) == {'(sin titulo) · LKR · 05/11 · Force 🇪🇸': '619'} and claves_quien_de(_f999) == {}
               and claves_quien_de(_f2ev) == {} and _svs_pregunta(_f619) == {'LKR'} and _svs_pregunta(_f999) is None
               and _svs_pregunta(_f2ev) is None and _svs_pregunta(_fsin) is None,
               'la clave de `quien` es la de R21 (la llave guardada); si falta un evento, ninguna; y sin número de evento '
               '(«bot /card»), tampoco se sabe el servidor')
            # 🗂️ el servidor de la llave guardada, cuando el evento no está en `Eventos Procesados` (revisión del punto 27)
            _LLAVES_T1[0]['700'] = {'n': 700, 'nombre': 'X', 'sv': 'FFA', 'fecha': '01/11'}
            ok(_svs_pregunta(dict(_f619, origen='evento #700', origenes=['evento #700'])) == {'FFA'},
               'sin el evento en Eventos Procesados, el servidor sale de la llave guardada')
            del _LLAVES_T1[0]['700']
            # 🔴 la respuesta vieja «Es ForceGP» del #619 NO se convierte sola (revisión del punto 27, 20/11/2026): la prueba
            # del repo la contradice —ForceGP no está en LKR, es 🇲🇽, y a «Force 🇪🇸» lo anotó la cuenta de MaYeuTyK—
            _pd27 = [{'raw': 'ForceGP', 'pais': 'México', 'discord_id': '884190151180447744'}, {'raw': 'Florez'}]
            _DATOS['servidores_de'] = {'884190151180447744': ['DRA', 'FFA', 'URBF', 'FFS', 'ACAD', 'FVS']}
            _DATOS['donde'] = {}
            _f619i = dict(_f619, _insc=[{'id': '756958777126682674', 'usuario': 'mayeutyk', 'real': 'MaYeuTyK', 'sv': ['LKR']}])
            _e27 = aplicar([_f619i, _f461, _f999], {'f619': ('Es ForceGP', ''), 'f461': ('Es ForceGP', ''),
                                                    'f999': ('Es ForceGP', '')}, [], dry=True, padron=_pd27, akas=_ak16)
            ok(_e27.get('f619', '').startswith('⚠️ «Force 🇪🇸» y «ForceGP» están marcados como personas distintas en AKAs '
                                               'para otra bandera u otro servidor')
               and 'ForceGP no está en el servidor de LKR' in _e27['f619'] and 'su bandera es 🇲🇽' in _e27['f619']
               and 'lo anotó la cuenta de MaYeuTyK' in _e27['f619']
               and _e27['f619'].endswith('elige «Es ForceGP (en este evento)»')
               and not aplicar.quien and aplicar.pares == [],
               'el «Es ForceGP» viejo del #619 queda frenado con lo que dice el repo, y nada se escribe  %s' % _e27.get('f619'))
            ok(_e27.get('f461', '').startswith('⚠️ «Force» y «ForceGP» están marcados como personas distintas')
               and 'el Force 🇲🇽 de FVS no es ForceGP' in _e27['f461'],
               'FVS UNDER (#461) sigue frenada, y dice qué la frena: lo de Dlx del 12/10')
            ok(_e27.get('f999', '').startswith('⚠️ «Force 🇪🇸» y «ForceGP» están marcados'),
               'sin el servidor del evento no se sabe si lo del 12/10 vale ahí: queda frenada')
            _e27 = aplicar([_f619, _f461], {'f619': ('Es ForceGP (en este evento)', ''),
                                            'f461': ('Es ForceGP (en este evento)', '')}, [], dry=True, padron=_pd27,
                           akas=_ak16)
            ok('f619' not in _e27 and list(aplicar.quien) == ['(sin titulo) · LKR · 05/11 · Force 🇪🇸']
               and aplicar.quien['(sin titulo) · LKR · 05/11 · Force 🇪🇸']['es'] == 'ForceGP' and aplicar.pares == []
               and _e27.get('f461', '').startswith('⚠️'),
               '«Es ForceGP (en este evento)», elegido, vale sólo en el #619 y no va a AKAs; en FVS UNDER no pasa')
            # 🎯 lo que Dlx dice «sólo en este evento» queda así aunque AKAs no los separe (revisión del punto 27, M7)
            aplicar([_f619], {'f619': ('Es Florez (en este evento)', '')}, [], dry=True, padron=_pd27, akas=_ak16)
            ok(list(aplicar.quien) == ['(sin titulo) · LKR · 05/11 · Force 🇪🇸'] and not aplicar.pares,
               '«Es Florez (en este evento)» queda en `quien`, no como alias global')
            aplicar([_f619], {'f619': ('Es Florez', '')}, [], dry=True, padron=_pd27, akas=_ak16)
            ok(aplicar.pares == [['Force', 'Florez', '🇪🇸']] and not aplicar.quien,
               'lo que AKAs no separa sigue siendo el alias de siempre')
            # ⚠️ y si ya jugó esa llave con su nombre, serían dos lugares de una persona
            _LLAVES_T1[0]['619']['tabla'] = [['ForceGP', 'Octavos', 625]]
            _e27 = aplicar([_f619], {'f619': ('Es ForceGP (en este evento)', '')}, [], dry=True, padron=_pd27, akas=_ak16)
            ok(_e27.get('f619', '').startswith('⚠️ ForceGP ya jugó el #619 con su nombre') and not aplicar.quien,
               'si ForceGP ya está en la tabla del #619, «Force 🇪🇸» no puede ser él también')
            _LLAVES_T1[0]['619'].pop('tabla')
            # y la pregunta de verdad, con las sugerencias de su fila de `Pendientes` («ForceGP, Florez, Flores»)
            _AKAS[:] = [_ak16]
            _o619 = _pregunta(dict(_f619, match='ForceGP, Florez, Flores'))[2]
            _o461 = _pregunta(dict(_f461, match='ForceGP, Florez, Flores'))[2]
            _osin = _pregunta(dict(_fsin, match='ForceGP, Florez, Flores'))[2]
            ok('Es ForceGP (en este evento)' in _o619 and 'Es ForceGP' not in _o619 and 'Es Florez' in _o619
               and not any('ForceGP' in o for o in _o461) and 'Es Florez' in _o461
               and not any('ForceGP' in o for o in _osin) and 'Es Florez' in _osin,
               'el #619 ofrece «Es ForceGP (en este evento)»; FVS UNDER, ningún ForceGP; y sin servidor (bot /card) '
               'tampoco: no se ofrece lo que después no se aplica')
        finally:
            _LLAVES_T1[:] = _g27[0]
            _AKAS[:] = _g27[1]
            _DATOS.clear()
            _DATOS.update(_g27[2])
        # (18) el Dashboard lee `t` como número
        _SOLAS_D['d'] = {'solas': [{'id': 'z', 't': _ahora_ms()}, {'id': 'v', 't': '2020-01-01T00:00:00Z'}]}
        _sw = solas_web()
        ok([x['id'] for x in _sw] == ['z'] and isinstance(_sw[0]['t'], int)
           and _t_ms('2026-10-14T04:00:00Z') == 1791950400000,
           'lo resuelto solo va con `t` en milisegundos, y lo de más de 14 días no')
        # ♻️ (02/01/2027) y lo que se cerró igual en cada corrida, una vez
        _rep = {'id': 'a', 'filas': [1545], 'rk': 'cierre', 'r': YA_NO, 'porque': 'x', 'escribio': {}}
        _rs = sin_repetidas([dict(_rep, t=1), dict(_rep, t=2), dict(_rep, t=3, filas=[9]), dict(_rep, t=4, porque='y'),
                             dict(_rep, t=5, escribio={'alias': ['a', 'b']}), dict(_rep, t=6, escribio={'alias': ['a', 'b']}),
                             dict(_rep, t=7, deshecha=1), dict(_rep, t=8, pendiente=True), dict(_rep, t=9)])
        ok([x['t'] for x in _rs] == [1, 3, 4, 5, 6, 7, 8],
           'el mismo cierre, con la misma fila y la misma prueba, queda una vez; otra fila, otra prueba, lo que escribió algo y '
           'lo deshecho, aparte')
        # (14) R5 sólo la llave de broma; (1) las reglas no tocan lo contestado
        _lk1 = next(((L['links'][0], n) for n, L in _llaves_t1().items() if L.get('links')), None)
        if _lk1:
            _SOLAS[:] = []
            _q5 = {'id': 'r5a', 'tipo': 'Evento dudoso', 'detalle': 'X · FFA · 01/10', 'origen': 'llaves de Discord',
                   'link': _lk1[0], 'filas': [1], 'match': 'es una llave rumbo al Interserver: ¿cuenta?'}
            _q5b = dict(_q5, id='r5b', match='la publicó @x, que nunca había publicado una llave, y ningún anuncio')
            ok(reglas([_q5, _q5b], {_lk1[1]: ('x', 'FFA', '01/10')}, dry=True) == {'r5b'},
               'R5: se cierra la llave de broma que ya se cargó; la retenida por Interserver espera a Dlx')
            _SOLAS[:] = []

        # ── 🔴 la tercera revisión (14/10/2026) ───────────────────────────────────────────────────────────────────────
        # (A) R2 POR PERSONA: «Ckl → BNA» y «Ckl → Hinjkybesuk», con Hinjkybesuk → BNA en AKAs (`_rd2`)
        _xa = {'alias': 'Ckl', 'real': 'BNA', 'regla': 'R2', 'si_no': 'preguntar'}
        _pa = [{'id': 'ndc', 'tipo': 'Nombre desconocido', 'detalle': 'Ckl'},
               {'id': 'apb', 'tipo': 'Alias posible', 'detalle': 'DOS NOMBRES: «Ckl» → «BNA» · cuenta 849'},
               {'id': 'aph', 'tipo': 'Alias posible', 'detalle': 'DOS NOMBRES: «Ckl» → «Hinjkybesuk» · cuenta 849'}]
        _sa = filtrar_r2([_xa], _pa, {}, set(), set(), set(), set(), real_de=_rd2)
        ok([q['id'] for q in _sa[2][id(_xa)]] == ['ndc', 'apb', 'aph'],
           'R2 por persona: «¿Ckl es Hinjkybesuk?» también es «¿Ckl es BNA?», y la contesta la misma unión')
        _ro = {'aph': (OTRA, '')}
        _hh = [(7, {'Tipo': 'Alias posible', 'Detalle': 'DOS NOMBRES: «Ckl» → «Hinjkybesuk» · cuenta 849'})]
        _akn = {'no_confundir': [['Ckl', 'Hinjkybesuk', 'Dlx en ✅ Decidir: es otra persona']]}
        ok(filtrar_r2([_xa], _pa, _ro, set(), set(), *_lo_que_dlx_contesto(_pa, _ro, [], _rd2), real_de=_rd2)[0] == []
           and filtrar_r2([_xa], _pa[:2], {}, set(), set(), *_lo_que_dlx_contesto([], {}, _hh, _rd2),
                          real_de=_rd2)[0] == []
           and filtrar_r2([_xa], _pa[:2], {}, set(), {('ckl', 'hinjkybesuk')}, set(), set(), real_de=_rd2)[0] == []
           and _distintos_persona('Ckl', 'BNA', _akn, _rd2) and not _distintos_persona('Armando Faso', 'BNA', _akn, _rd2)
           and not any(x['alias'] == 'Ckl' for x in dos_nombres(
               _ins2, [], _ls2, _cp2, _jg2, _rd2, son_distintos=lambda a, b: _distintos_persona(a, b, _akn, _rd2),
               con_rol=_rol2, iso_de=_iso2)['unir']),
           'R2 por persona: un «Es otra persona» a «¿Ckl es Hinjkybesuk?» —sin aplicar, aplicado o como no_confundir— o '
           'esa unión deshecha frena Ckl → BNA')
        # (C) lo que `cierres_solos()` cierra gracias al alias de R2 va atado a esa unión
        _gd = _dos_datos
        try:
            globals()['_dos_datos'] = lambda: (lambda n: {'ckl': 'bna', 'hinjkybesuk': 'bna'}.get(
                norm(_sin_bandera(n)), norm(_sin_bandera(n))), {}, {}, {})
            _UNION_DE['ckl'] = {'alias': ['Ckl', 'BNA'], 'filas': [300]}
            _SOLAS[:] = []
            cierres_solos([_pa[2]], dry=True)
            ok([x['escribio'] for x in _SOLAS] == [{'alias': ['Ckl', 'BNA'], 'filas': [300]}],
               'lo que se cierra gracias al alias que R2 escribió lleva esa unión: «Deshacer» la reabre con ella')
        finally:
            globals()['_dos_datos'] = _gd
            _UNION_DE.clear()
            _SOLAS[:] = []
        # (D) Deshacer borra la fila que escribió la regla, y sólo si sigue diciendo eso
        _va = [['Ckl', 'BNA', ''], ['Otro', 'X', ''], ['Ckl', 'BNA', '']]
        ok(filas_aka_a_sacar([('Ckl', 'BNA', 3)], _va) == ([3], [])
           and filas_aka_a_sacar([('Ckl', 'BNA', 3)], _va[:2] + [['', '', '']])[0] == []
           and filas_aka_a_sacar([('Ckl', 'BNA', None)], _va)[0] == []
           and filas_aka_a_sacar([('Ckl', 'BNA', None)], _va[:2])[0] == [1],
           'Deshacer: la fila anotada, si sigue igual; al reintentar no borra otra; sin fila, sólo si está una vez')
        # (E) lo escrito afuera, anotado antes; lo que quedó a medias, se termina o se borra
        _dpp = 'COPA · FFA · 01/10 · cuartos · A 🆚 B'
        _SOLAS_D['d'] = {'solas': [
            {'id': 'pp1', 'pendiente': True, 'escribio': {}, 'r': YA_NO, 'rk': 'R1', 'porque': 'x', 'por': 'el ciclo'},
            {'id': 'pp2', 'pendiente': True, 'escribio': {'batalla': _dpp}, 'r': NO_SE_JUGO, 'rk': 'R4'},
            {'id': 'pp3', 'pendiente': True, 'escribio': {}, 'r': YA_NO, 'rk': 'R1'}], 'deshechas': []}
        _SOLAS[:] = []
        _rp = recuperar_pendientes([{'id': 'pp1', 'tipo': 'Evento dudoso', 'detalle': 'x', 'filas': [4]},
                                    {'id': 'pp2', 'tipo': 'Batalla sin ganador', 'detalle': _dpp, 'filas': [5]}], dry=True)
        ok(_rp == {'pp1'} and [x['p']['id'] for x in _SOLAS] == ['pp1'] and solas_web() == []
           and _escrito_existe({'escribio': {'alias': ['Ckl', 'BNA'], 'fila': 3}}, _va)
           and not _escrito_existe({'escribio': {'alias': ['Ckl', 'BNA'], 'fila': 2}}, _va),
           'lo pendiente: si lo escrito está y sigue abierta se vuelve a cerrar; si lo escrito no está, no; y no se '
           'muestra hasta confirmarse')
        retirar_pendientes({'pp1'}, dry=True)
        ok(not _SOLAS, 'y si la escritura falla, se retira')
        # (I) el campeón se suma a la decisión del evento como la busca el lector, y la nota se conserva
        _ev = {'COPA X · FFA · 22/09': {'paga': {'octavos': 625}, 'nota': 'Dlx: octavos a 625'},
               'COPA Y · FFA · *': {'final': {'lados': ['A', 'B'], 'ganador': 'A'}}}
        _c1 = {'ganador': 'ANA', 'ronda': 'final', 'batallas': [['ANA', 'BEA']], 'pasaron': []}
        ok(poner_campeon(_ev, 'Copa x · FFA · 22/09', _c1, 't', 'Dlx') == 'COPA X · FFA · 22/09'
           and _ev['COPA X · FFA · 22/09']['paga'] == {'octavos': 625}
           and _ev['COPA X · FFA · 22/09']['nota'].startswith('Dlx: octavos a 625 · Dlx en ✅ Decidir')
           and 'decision' not in _ev['COPA X · FFA · 22/09']
           and poner_campeon(_ev, 'COPA Y · FFA · 23/09', _c1, 't', 'Dlx') == 'COPA Y · FFA · 23/09'
           and _ev['COPA Y · FFA · 23/09']['final']['ganador'] == 'A' and 'campeon' not in _ev['COPA Y · FFA · *'],
           'el campeón se suma a la decisión del evento (otra grafía, sin perder paga ni la nota; una «*» no se toca)')
        poner_campeon(_ev, 'COPA X · FFA · 22/09', dict(_c1, ganador='BEA'), 't', 'Dlx')
        sacar_campeon(_ev, 'COPA X · FFA · 22/09', 't', 'Dlx')
        ok(_ev['COPA X · FFA · 22/09'].get('nota') == 'Dlx: octavos a 625' and 'campeon' not in _ev['COPA X · FFA · 22/09'],
           'elegir otro reemplaza el tramo del campeón; sacarlo deja la nota de antes')

        # ── 🔴 la cuarta revisión (14/10/2026) ───────────────────────────────────────────────────────────────────────
        # (1) lo que quedó a medias no pisa una respuesta de Dlx, ni pasa los frenos de R2 (por persona)
        _SOLAS_D['d'] = {'solas': [{'id': 'pq', 'pendiente': True, 'escribio': {}, 'r': YA_NO, 'rk': 'R1'}],
                         'deshechas': []}
        _SOLAS[:] = []
        ok(recuperar_pendientes([{'id': 'pq', 'tipo': 'Nombre desconocido', 'detalle': 'Ckl', 'filas': [4]}],
                                dry=True, respuestas={'pq': ('Es Hassan', '')}) == set() and not _SOLAS,
           'lo que quedó a medias no se cierra si Dlx ya contestó esa pregunta: su respuesta manda')
        _yc = {'id': 'pc', 'escribio': {'alias': ['Ckl', 'BNA'], 'filas': [3]}}
        _dn4, _dp4 = _lo_que_dlx_contesto([], {}, _hh, _rd2)
        ok(frena_pendiente(_yc, {}, _dn4, _dp4, set(), {}, _rd2)
           and frena_pendiente(_yc, {}, set(), set(), set(), _akn, _rd2)
           and frena_pendiente(_yc, {}, set(), set(), {frozenset(('ckl', 'bna'))}, {}, _rd2)
           and not frena_pendiente(_yc, {}, set(), set(), set(), {}, _rd2),
           'y con un alias, los frenos de R2 por persona: «Ckl no es Hinjkybesuk» (contestado o no_confundir) o la '
           'unión deshecha')
        # (2) sin las filas que escribió la regla, no se le atribuye nada
        ok(not _escrito_existe({'escribio': {'alias': ['Ckl', 'BNA']}}, _va)
           and _escrito_existe({'escribio': {'alias': ['Ckl', 'BNA'], 'filas': [1, 3]}}, _va)
           and filas_escritas({'fila': 7}) == [7] and filas_escritas({'filas': [1, 3]}) == [1, 3],
           'lo pendiente sin la fila del alias no se atribuye: se retira sin cerrar')
        # (3) Deshacer reabre también lo que `barrer()` cerró con «el ciclo»
        _hj3 = dict(_hj)
        _hj3[8] = {'Tipo': 'alta', 'Estado': 'Resuelto', 'Detalle': 'Seba = 1', 'Resuelto por': 'el ciclo'}
        ok(filas_a_reabrir([dict(_hay[0], filas=[5, 8])], _hj3) == ([5, 8], []),
           'Deshacer reabre también la fila que barrer() cerró («el ciclo»): no queda un nombre sin pregunta')
        # (4) el mismo par escrito dos veces: Deshacer saca las dos filas
        ok(filas_aka_a_sacar([('Ckl', 'BNA', 1), ('Ckl', 'BNA', 3)], _va) == ([1, 3], []),
           'el mismo par escrito dos veces en una corrida: Deshacer saca las dos filas de la regla')
    finally:
        _DATOS.clear()
        _DATOS.update(_guarda_d)
        _SOLAS_D.clear()
        _SOLAS_D.update(_guarda_s)
        _SOLAS[:] = []
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _self_check()
    # 🔒 los textos de las inscripciones viven en R2 (bot/insc_privadas.py); adentro del ciclo ya están abiertos
    if os.path.join(BASE, 'bot') not in sys.path:
        sys.path.append(os.path.join(BASE, 'bot'))
    import insc_privadas
    insc_privadas.abrir()
    return correr(dry='--aplicar' not in sys.argv)


if __name__ == '__main__':
    sys.exit(main())
