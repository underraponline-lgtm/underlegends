# -*- coding: utf-8 -*-
"""LAS INSIGNIAS: lo que cada uno se ganó, para siempre.

    python bot/insignias.py            quién ganaría qué, sin escribir nada
    python bot/insignias.py --aplicar  anota las nuevas en datos/insignias.json (paso 2d0)
    python bot/insignias.py --auto     el self-check, sin red ni archivos
    python bot/insignias.py --web      escribe el catálogo de la página (web/src/insignias_catalogo.json)

Dlx, 27/09/2026, a las ideas para enganchar: *«me gustan todas»* — entre
ellas, *«insignias en el perfil: primer podio, 10 eventos, cazó al Rey, jugó
en 4 servidores… se coleccionan, salen solas de datos que ya tenemos y
quedan para siempre»*.

⚠️ QUEDAN PARA SIEMPRE. Una vez ganada no se pierde, aunque la temporada
arranque de cero: por eso viven en su propio archivo, que el reset no toca.

⚠️ LAS DE LA FASE DE PRUEBA SE GUARDAN, PERO NO SE MUESTRAN desde el
arranque de la temporada: lo jugado en la prueba *«se borra»* (Dlx, 25/09).
Cada una guarda en qué temporada se ganó.

⚠️ TODO SALE DE LO QUE YA ESTÁ: el pool de Temporada (eventos, podios,
servidores, racha), los duelos de las llaves (`llaves_web.duelos()`, la
misma regla que la hoja `1v1`), el Most Wanted (`most_wanted.suma()`) y los
Clásicos (`multiplicadores.clasicos()`).
"""
import datetime as dt
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

SALIDA = os.path.join(BASE, 'datos', 'insignias.json')

#: (id, emoji, nombre, cómo se gana). El orden es el de la página.
CATALOGO = (
    ('debut', '🎤', 'Debut', 'Compitió en su primer evento de la Liga'),
    ('ev10', '🔟', 'Constante', 'Compitió en 10 eventos en una temporada'),
    ('ev25', '📅', 'Infaltable', 'Compitió en 25 eventos en una temporada'),
    ('podio', '🥉', 'Al podio', 'Terminó en el podio de un evento'),
    ('campeon', '🏆', 'Campeón', 'Ganó un evento'),
    ('tricampeon', '👑', 'Tricampeón', 'Ganó 3 eventos en una temporada'),
    ('trotamundos', '🌍', 'Trotamundos', 'Compitió en 3 servidores distintos'),
    ('racha', '🔥', 'En llamas', 'Llegó arriba de la llave en 3 eventos seguidos'),
    # 🌅 las de la página (aprobadas el 13/10/2026, NOVEDADES 3.05–3.07: «las insignias de los hitos y del día 7»): el día 7
    # de «Tus primeros 7 días» y los hitos de la racha diaria (`RACHA_HITOS` de bot/avisos.js). Las cuenta el objeto
    # (`insigniasCiclo()`); ver `de_la_pagina()`
    ('semana1', '🌅', 'Primera semana', 'Completó «Tus primeros 7 días» en la página de la Liga'),
    ('racha14', '☄️', 'Encendido', 'Entró a la Liga 14 días seguidos'),
    ('racha30', '🌋', 'Llama eterna', 'Entró a la Liga 30 días seguidos'),
    ('duelista', '⚔️', 'Duelista', 'Ganó 10 duelos en una temporada'),
    ('clasico', '🤜', 'Clásico', 'Ganó un Clásico: su tercer cruce, o más, con el mismo rival'),
    ('figura', '🌟', 'Figura', 'Fue la figura de una semana: el que más puntos hizo'),
    ('revelacion', '✨', 'Revelación', 'Fue la revelación de la semana en que debutó'),
    ('cazador', '🎯', 'Cazador', 'Cazó a un buscado del Most Wanted'),
    ('regicida', '💀', 'Regicida', 'Cazó a El Rey del Most Wanted'),
    ('sobreviviente', '🛡️', 'Sobreviviente', 'Sobrevivió siendo buscado'),
    # 🏟️ las divisiones (04/10/2026, Dlx: «2. C»): subir da Puntos de Tienda y estas. Ver `bot/divisiones.py`
    ('ascenso', '⬆️', 'Ascenso', 'Subió de división al cerrar una semana'),
    ('primera', '🏟️', 'Primera División', 'Llegó a la Primera División'),
    # 💎 el fin de temporada del Ranking ELO (27/10/2026, Dlx: «puntos de tienda e insignia»): la piedra más alta a la
    # que llegó en la temporada, una por piedra. Ver `divisiones.piedra_fin()`
    ('piedra_hierro', '⛓️', 'Hierro', 'Compitió en el Ranking ELO de una temporada: su mejor piedra fue Hierro'),
    ('piedra_jade', '🟢', 'Jade', 'Llegó a Jade en el Ranking ELO de una temporada'),
    ('piedra_zafiro', '🔷', 'Zafiro', 'Llegó a Zafiro en el Ranking ELO de una temporada'),
    ('piedra_rubi', '🔴', 'Rubí', 'Llegó a Rubí en el Ranking ELO de una temporada'),
    ('piedra_diamante', '💠', 'Diamante', 'Llegó a Diamante en el Ranking ELO de una temporada'),
    ('piedra_mitico', '🟣', 'Mítico', 'Llegó a Mítico en el Ranking ELO de una temporada'),
    # ✍️ el Writing Challenge de FFA (14/10/2026, Dlx: «cuenta para la Liga… y insignia»). Ver `bot/writing.py`
    ('pluma_oro', '✍️', 'Pluma de oro', 'Ganó una fecha del Writing Challenge'),
    ('pluma', '🖋️', 'Pluma', 'Sumó en 3 fechas del Writing Challenge'),
    # 🏟️ las ligas de los servidores (16/10/2026, Dlx: «reconocimiento a estos participantes de las ligas»). Ver
    # `bot/ligas.py`: el invicto sale de rehacer sus batallas en orden; el podio y el campeón, del Salón (✅ Decidir)
    ('liga', '📋', 'De liga', 'Compitió en una liga de los servidores'),
    ('invicto', '💎', 'Invicto', 'Llegó a 5 ganadas sin perder ninguna en una liga'),
    ('liga_podio', '🎖️', 'Podio de liga', 'Terminó entre los tres primeros de una liga'),
    ('liga_campeon', '🏅', 'Campeón de liga', 'Ganó una liga de los servidores'),
    # 🏆 los MES AWARDS (16/10/2026, Dlx: «como el Balón de Oro pero cada mes»). Ver `bot/mes_awards.py`
    ('mes_rapero', '🏆', 'Rapero del mes', 'Ganó el Rapero del mes de los MES AWARDS'),
    ('mes_revelacion', '🌠', 'Revelación del mes', 'Ganó la Revelación del mes de los MES AWARDS'),
    ('mes_batalla', '🎬', 'Batalla del mes', 'Su batalla ganó la Batalla del mes de los MES AWARDS'),
    # 🏟️ y las de cada servidor Tier 1 (18/10/2026, «cada Tier 1 con los suyos»): una por categoría, de su servidor
    ('mes_sv_rapero', '🏟️', 'Rapero del mes de su servidor', 'Ganó el Rapero del mes de un servidor en los MES AWARDS'),
    ('mes_sv_revelacion', '🌱', 'Revelación del mes de su servidor', 'Ganó la Revelación del mes de un servidor en los MES AWARDS'),
    ('mes_sv_batalla', '📼', 'Batalla del mes de su servidor', 'Su batalla ganó la Batalla del mes de un servidor en los MES AWARDS'),
    ('mes_sv_staff', '🎛️', 'Staff del mes de su servidor', 'Ganó el Staff del mes de un servidor en los MES AWARDS'),
    # 🏆 y las de «Ver las demás nominaciones» (16/10/2026, `bot/mes_otros.py`). Las de grupos —crew, país, liga— no tienen
    ('mes_organizador', '🎙️', 'Organizador del mes', 'Ganó el Organizador del mes de los MES AWARDS'),
    ('mes_staff', '🎧', 'Staff del mes', 'Ganó el Staff del mes de los MES AWARDS: jurado, host o DJ'),
    ('mes_duelista', '🗡️', 'Duelista del mes', 'Ganó el Duelista del mes de los MES AWARDS'),
    ('mes_cazador', '🏹', 'Cazador del mes', 'Ganó el Cazador del mes de los MES AWARDS'),
    ('mes_batacazo', '💥', 'Batacazo del mes', 'Su victoria fue el Batacazo del mes de los MES AWARDS'),
    ('mes_imparable', '⚡', 'Imparable del mes', 'Ganó el Imparable del mes de los MES AWARDS'),
    ('mes_evento', '🎪', 'Evento del mes', 'Organizó el Evento del mes de los MES AWARDS'),
    ('mes_promo', '📣', 'Promo del mes', 'Su promo fue la Promo del mes de los MES AWARDS'),
    ('mes_publicacion', '👏', 'Publicación del mes', 'Su publicación fue la Publicación del mes de los MES AWARDS'),
    # 🏆 y las de «Y más» (16/10/2026)
    ('mes_hincha', '🙌', 'Hincha del mes', 'Fue quien más participó en la página en un mes: el Hincha del mes'),
    ('mes_clasico', '🤝', 'Clásico del mes', 'Su rivalidad fue el Clásico del mes de los MES AWARDS'),
    ('mes_sobreviviente', '🪖', 'Sobreviviente del mes', 'Ganó el Sobreviviente del mes: el que más aguantó el Most Wanted'),
    ('mes_constante', '📈', 'Constante del mes', 'Ganó el Constante del mes: el que más podios hizo'),
    # 🎧 el staff por rol (18/10/2026, Dlx: «agrega staff por separado»)
    ('mes_jurado', '⚖️', 'Jurado del mes', 'Ganó el Jurado del mes de los MES AWARDS'),
    ('mes_host', '🎤', 'Host del mes', 'Ganó el Host del mes de los MES AWARDS'),
    ('mes_dj', '💿', 'DJ del mes', 'Ganó el DJ del mes de los MES AWARDS'),
    # 🎲 las de carácter (18/10/2026), al azar de momento
    ('mes_villano', '😈', 'Villano del mes', 'Ganó el Villano del mes de los MES AWARDS'),
    ('mes_showman', '🎭', 'Showman del mes', 'Ganó el Showman del mes de los MES AWARDS'),
    ('mes_momento', '✨', 'Momento del mes', 'Su batalla fue el Momento del mes de los MES AWARDS'),
)
# 🏆 y las de la GALA de cada temporada (17/11/2026, Dlx: «al finalizar la temporada se haría una de la Liga Global»): las
# mismas de la Liga, «de la temporada» (`bot/mes_awards.py`, `insignias()`). Salen de las del mes para no escribirlas dos
# veces; la del Rapero, con corona
CATALOGO = CATALOGO + tuple(
    ('gala_' + c[0][4:], '👑' if c[0] == 'mes_rapero' else c[1], c[2].replace(' del mes', ' de la temporada'),
     'Ganó «%s» en la gala de la Liga Global' % c[2].replace(' del mes', ' de la temporada'))
    for c in CATALOGO if c[0].startswith('mes_') and not c[0].startswith('mes_sv_'))
# 🪜 la escalera de podios (29/11/2026, bot/escalera.py): un escalón por cada tanto de podios de la carrera, desde Fogueado
import escalera as _ESCALERA
CATALOGO = CATALOGO + _ESCALERA.catalogo()
IDS = [c[0] for c in CATALOGO]
#: 🌅 las de la página: la del día 7 de la bienvenida y una por hito de la racha (`RACHA_HITOS` de bot/avisos.js; el
#: self-check revienta si allá aparece un hito sin su insignia acá)
DE_LA_PAGINA_BIEN = 'semana1'
DE_LA_PAGINA_HITOS = {14: 'racha14', 30: 'racha30'}
DE_LA_PAGINA = frozenset({DE_LA_PAGINA_BIEN} | set(DE_LA_PAGINA_HITOS.values()))
#: las de piedra, de abajo arriba como `divisiones.piedra_fin()`
PIEDRA_IDS = ('piedra_hierro', 'piedra_jade', 'piedra_zafiro', 'piedra_rubi', 'piedra_diamante', 'piedra_mitico')


def _n(x):
    try:
        return float(str(x or 0).replace(',', ''))
    except ValueError:
        return 0.0


def cumple(pool, mw=None, reyes=None, duelos_g=None, clasicos_g=None, figuras=None, revelaciones=None,
           subieron=None, primera=None, plumas_oro=None, plumas=None, ligas=None, escalera=None, pagina=None, a_mano=None):
    """`{raw: {ids}}`: lo que cada uno cumple HOY con los datos de la temporada.

    `mw` es `{raw: {'caz', 'czd', 'sob'}}` (`most_wanted.suma()`), `reyes` el
    conjunto de quienes cazaron a El Rey, y `duelos_g` y `clasicos_g`
    `{raw: cuántos ganó}`. `subieron` y `primera`, de las divisiones: quién
    subió alguna vez y quién llegó a Primera. Todo por el nombre del pool (`raw`).

    ✍️ `plumas_oro` (quién ganó una fecha del Writing Challenge) y `plumas` (`{raw: en cuántas fechas sumó}`), de
    `writing.plumas()`. ⚠️ ESTAS DOS NO PIDEN ESTAR EN EL POOL: el Writing no es un evento, y quien escribe y nunca
    jugó también se la gana (con su nombre de la Lista).

    🏟️ `ligas`: `{raw: {ids}}` de las cuatro de liga (`_ligas()`). Tampoco piden el pool: hay quien juega ligas y no
    eventos (el staff, ForceGP).

    🪜 `escalera`: `{raw: {id: [día, temporada]}}` de `escalera.insignias()`, de toda la carrera. Tampoco pide el
    pool de hoy: los podios de una temporada pasada cuentan.

    🌅 `pagina`: `{raw: {id: [cuándo, temporada]}}` de `de_la_pagina()` (el día 7 de la bienvenida y los hitos de la
    racha). Tampoco pide el pool: la racha es de entrar a la página, no de jugar.

    ✋ `a_mano`: `{raw: {id: [cuándo, temporada]}}` de `de_a_mano()`, las que Dlx dio desde el Dashboard. Cualquiera del
    catálogo, sin pedir el pool.
    """
    plumas_oro, plumas = plumas_oro or set(), plumas or {}
    subieron, primera = subieron or set(), primera or set()
    mw, reyes = mw or {}, reyes or set()
    figuras, revelaciones = figuras or set(), revelaciones or set()
    duelos_g, clasicos_g = duelos_g or {}, clasicos_g or {}
    out = {}
    for p in pool:
        raw = p.get('raw')
        if not raw:
            continue
        ev, oro = _n(p.get('ev')), _n(p.get('oro'))
        pod = oro + _n(p.get('seg')) + _n(p.get('ter'))
        m = mw.get(raw) or {}
        reglas = {
            'debut': ev >= 1, 'ev10': ev >= 10, 'ev25': ev >= 25,
            'podio': pod >= 1, 'campeon': oro >= 1, 'tricampeon': oro >= 3,
            'trotamundos': _n(p.get('srv')) >= 3, 'racha': _n(p.get('racha')) >= 3,
            'duelista': duelos_g.get(raw, 0) >= 10, 'clasico': clasicos_g.get(raw, 0) >= 1,
            'cazador': m.get('caz', 0) >= 1, 'regicida': raw in reyes, 'sobreviviente': m.get('sob', 0) >= 1,
            'figura': raw in figuras, 'revelacion': raw in revelaciones,
            'ascenso': raw in subieron, 'primera': raw in primera,
        }
        ya = {k for k, v in reglas.items() if v}
        if ya:
            out[raw] = ya
    from writing import PLUMA_FECHAS
    for raw in set(plumas_oro) | set(plumas):
        ya = ({'pluma_oro'} if raw in plumas_oro else set()) | (
            {'pluma'} if plumas.get(raw, 0) >= PLUMA_FECHAS else set())
        if raw and ya:
            out.setdefault(raw, set()).update(ya)
    for raw, ya in (ligas or {}).items():
        ya = set(ya) & ({'liga', 'invicto', 'liga_podio', 'liga_campeon'} | {i for i in IDS if i.startswith('mes_')}
                        | {i for i in IDS if i.startswith('piedra_')})
        if raw and ya:
            out.setdefault(raw, set()).update(ya)
    esc_ids = {i for i in IDS if i.startswith('esc_')}
    for raw, ya in (escalera or {}).items():
        ya = set(ya) & esc_ids
        if raw and ya:
            out.setdefault(raw, set()).update(ya)
    for raw, ya in (pagina or {}).items():
        ya = set(ya) & DE_LA_PAGINA
        if raw and ya:
            out.setdefault(raw, set()).update(ya)
    for raw, ya in (a_mano or {}).items():
        ya = set(ya) & set(IDS)
        if raw and ya:
            out.setdefault(raw, set()).update(ya)
    return out


def con_fecha_de_escalera(registro, escalera, real, cuando):
    """🪜 Las de la escalera que se anotaron en ESTA corrida (`cuando`) llevan la fecha del podio que las dio, no la de
    hoy: si no, la primera vuelta las mostraría a todos como «Insignias nuevas» en el próximo aviso de evento.

    🌅 Lo mismo las de la página (`de_la_pagina()`), con la hora en que se llegó: ésas ya traen la hora entera (`…Z`), y
    una fecha sola (la del podio) va a las 17:00 UTC como siempre."""
    n = 0
    for raw, ids in (escalera or {}).items():
        tiene = registro.get(real(raw) or raw) or {}
        for i, f in (ids or {}).items():
            if i in tiene and tiene[i][0] == cuando and f and f[0]:
                d = str(f[0])
                tiene[i] = [d if len(d) > 10 else d + 'T17:00:00Z', f[1] or tiene[i][1]]
                n += 1
    return n


def de_la_pagina(objeto, raw_de_did, temporada_de):
    """🌅 `{raw: {id: [cuándo, temporada]}}` de lo que contó el objeto (`insigniasCiclo()` en bot/avisos.js:
    `{bien: [[discord_id, t]], hitos: [[discord_id, n, t]]}`, `t` en ms).

    ⚠️ VAN POR NOMBRE, como todas: el Discord ID se lleva al nombre con la Lista (`raw_de_did`). Quien no está en la Lista
    no tiene perfil donde mostrarla, así que todavía no se anota; el objeto lo sigue guardando (`tienda` no se borra), y
    se le anota sola la primera vuelta después de que entre. `temporada_de(datetime)` dice de qué temporada es (las de la
    prueba no se muestran después, como todas)."""
    out = {}

    def poner(did, i, t):
        raw = raw_de_did.get(str(did or ''))
        try:
            cuando = dt.datetime.fromtimestamp(float(t) / 1000, dt.timezone.utc)
        except (TypeError, ValueError, OverflowError, OSError):
            return
        if not raw or not i or float(t) <= 0:
            return
        ya = out.setdefault(raw, {})
        f = cuando.strftime('%Y-%m-%dT%H:%M:%SZ')
        if i not in ya or f < ya[i][0]:
            ya[i] = [f, temporada_de(cuando)]
    for x in (objeto or {}).get('bien') or []:
        if isinstance(x, (list, tuple)) and len(x) >= 2:
            poner(x[0], DE_LA_PAGINA_BIEN, x[1])
    for x in (objeto or {}).get('hitos') or []:
        if isinstance(x, (list, tuple)) and len(x) >= 3:
            try:
                n = int(x[1])
            except (TypeError, ValueError):
                continue
            poner(x[0], DE_LA_PAGINA_HITOS.get(n), x[2])
    return out


WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'


def _del_objeto():
    """Lo que contó el objeto (`/avisos/insignias-ciclo`, con la clave del ciclo), o `None` sin token o sin red: esa
    vuelta no anota las de la página, y la próxima sí (nada se pierde)."""
    try:
        import requests
        import clave_ciclo as CC
        import fotos as F
        tok = F.env('DISCORD_TOKEN', obligatorio=False)
        if not tok:
            return None
        r = requests.get(WORKER + '/avisos/insignias-ciclo', headers={'x-lg-ciclo': CC.clave(tok)}, timeout=25)
        return r.json() if r.ok else None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin las insignias de la página (%s)' % str(e)[:80])
        return None


def _pagina(temporada_de):
    """🌅 Las de la página (`de_la_pagina()`), con la Lista para llevar cada Discord ID a su nombre."""
    obj = _del_objeto()
    if not obj:
        return {}
    did_raw = {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            for p in json.load(f) or []:
                did = str(p.get('discord_id') or '')
                if p.get('raw') and did.isdigit():
                    did_raw.setdefault(did, p['raw'])
    except (OSError, ValueError) as e:
        print('   ⚠️ sin la Lista para las insignias de la página (%s)' % str(e)[:80])
        return {}
    return de_la_pagina(obj, did_raw, temporada_de)


#: ✋ las que Dlx dio desde el Dashboard («A mano», 01/12/2026): las escribe bot/a_mano.py
A_MANO = os.path.join(BASE, 'datos', 'insignias_a_mano.json')


def de_a_mano(dadas, temporada_de):
    """✋ `{raw: {id: [cuándo, temporada]}}` de lo dado a mano (`dadas` de datos/insignias_a_mano.json: `{quien,
    insignia, t}`), con la hora en que se dio. Sólo ids del catálogo; entre dos de la misma, la primera."""
    out = {}
    for x in dadas or []:
        if not isinstance(x, dict):
            continue
        i, q, t = x.get('insignia'), x.get('quien'), str(x.get('t') or '')
        try:
            cuando = dt.datetime.strptime(t, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=dt.timezone.utc)
        except ValueError:
            continue
        if i not in IDS or not q:
            continue
        ya = out.setdefault(q, {})
        if i not in ya or t < ya[i][0]:
            ya[i] = [t, temporada_de(cuando)]
    return out


def _a_mano(temporada_de, ruta=None):
    try:
        with io.open(ruta or A_MANO, encoding='utf-8') as f:
            return de_a_mano((json.load(f) or {}).get('dadas'), temporada_de)
    except (OSError, ValueError) as e:
        print('   ⚠️ sin las insignias dadas a mano (%s)' % str(e)[:80])
        return {}


def anotar(registro, cumplen, ahora, temporada):
    """Suma al registro lo que se ganó y todavía no tenía. Devuelve cuántas."""
    nuevas = 0
    for raw, ids in cumplen.items():
        tiene = registro.setdefault(raw, {})
        for i in sorted(ids):
            if i not in tiene:
                tiene[i] = [ahora.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), temporada]
                nuevas += 1
    return nuevas


def juntar(registro, real):
    """El registro con UNA entrada por persona: la de su nombre de hoy (`real`, el de `most_wanted._real()`).

    🔴 EL REGISTRO ES POR NOMBRE, Y LA GENTE CAMBIA DE NOMBRE (17/11/2026, «Mr Still Ballin» pasó a ser Over). Lo que
    se ganó con el nombre viejo quedaba colgado de él: el perfil busca por el nombre de hoy y no lo veía, y la corrida
    siguiente se lo volvía a «ganar» con la fecha de ese día —las «🎖️ Insignias nuevas» del aviso del evento y, con el
    Invicto, un Nido de más (`drops_merito.de_ligas()` lo cobra por fecha)—. Medido ese día: 229 de 1.149 entradas eran
    un alias de otra persona, y 8 de la gente de hoy cambiaba de nombre en cuanto se destrabara la vitrina.

    ⚠️ LO QUE LA PERSONA YA TIENE CON SU NOMBRE MANDA: el alias sólo agrega las que le faltan, con su fecha (entre dos
    alias, la más vieja). Reemplazar una fecha ya cobrada por otra le daría un premio nuevo.
    """
    out, de_alias = {}, set()
    for raw in sorted(registro or {}):
        if (real(raw) or raw) == raw:
            out.setdefault(raw, {}).update(registro[raw] or {})
    for raw in sorted(registro or {}):
        r = real(raw) or raw
        if r == raw:
            continue
        dest = out.setdefault(r, {})
        for i, v in (registro[raw] or {}).items():
            if i not in dest or ((r, i) in de_alias and str(v[0]) < str(dest[i][0])):
                dest[i] = v
                de_alias.add((r, i))
    return out


def visibles(registro, temporada_actual):
    """`{raw: [[id, cuándo], …]}` para la página: todas, sean de la temporada que sean.

    🔴 HASTA EL 31/12/2026 ESCONDÍA LAS DE `'prueba'` DESPUÉS DE LA PRUEBA, y desde el 08/10 la prueba ES la T1 (Dlx: «A», sin
    corte): el día que arrancara la T2 se iban de la página las de 1.164 personas, y quien repitiera no la recibía de nuevo
    porque ya la tenía anotada. `temporada_actual` queda en la firma para quien ya la pasa."""
    out = {}
    for raw, tiene in (registro or {}).items():
        xs = [[i, v[0]] for i, v in tiene.items() if i in IDS]
        if xs:
            out[raw] = sorted(xs, key=lambda x: IDS.index(x[0]))
    return out


def leer(ruta=None):
    """`datos/insignias.json` -> `{raw: {id: [cuándo, temporada]}}`, o `{}`."""
    try:
        with io.open(ruta or SALIDA, encoding='utf-8') as f:
            return (json.load(f) or {}).get('insignias') or {}
    except (OSError, ValueError):
        return {}


def con_lo_de_despues(pool, evs, cierre):
    """🌙 El pool con los eventos de después del cierre sumados: `ev`, `oro`, `seg` y `ter`, y los servidores nuevos.

    La tabla de la temporada queda congelada al cerrar y las insignias siguen en la pretemporada (Dlx, 25/12/2026): sin
    esto, en enero nadie ganaba la del debut, la de 10 o 25 eventos, el podio ni la de campeón. Copia las filas que toca.
    La racha no: es la de la tabla."""
    puesto = {'campeon': 'oro', 'subcampeon': 'seg', 'tercero': 'ter'}
    mas, antes, ahora_ = {}, {}, {}
    for e in evs:
        nuevo = e['t'] >= cierre
        for raw, f in (e.get('fase') or {}).items():
            (ahora_ if nuevo else antes).setdefault(raw, set()).add(e.get('sv'))
            if nuevo:
                m = mas.setdefault(raw, {'ev': 0, 'oro': 0, 'seg': 0, 'ter': 0})
                m['ev'] += 1
                k = puesto.get(str(f or '').strip().lower().replace('ó', 'o'))
                if k:
                    m[k] += 1
    out = []
    for p in pool:
        m = mas.get(p.get('raw'))
        if m:
            p = dict(p, **{k: _n(p.get(k)) + v for k, v in m.items()})
            p['srv'] = _n(p.get('srv')) + len(ahora_[p['raw']] - antes.get(p['raw'], set()))
        out.append(p)
    return out


def _datos():
    """Lo que las reglas necesitan, desde `datos/`: `(pool, mw, reyes, duelos_g, clasicos_g,
    figuras, revelaciones)`."""
    import llaves_web as LW
    import most_wanted as MW
    import multiplicadores as MU
    with io.open(os.path.join(BASE, 'datos', 'temporada_pool.json'), encoding='utf-8') as f:
        pool = json.load(f) or []
    from comun import temporada as T
    if T.descanso():
        pool, evs, _R = MW.cargar_todo(todos=True)
        pool = con_lo_de_despues(pool, evs, dt.datetime.fromisoformat(T.fin()))
    idx = {MU._clave_persona(p.get('raw'), p.get('cc')): p.get('raw') for p in pool if p.get('raw')}
    raw_de = lambda nombre: idx.get(MU._clave_persona(nombre))
    mw = MW.suma(todo=True)[0]                           # 🏁 las insignias no son de la temporada: siguen después del cierre
    reyes = set()
    for per in MW.periodos(MW.leer()):
        for b in per.get('buscados') or []:
            if b.get('cat') == 'rey' and b.get('caza'):
                reyes.update(y['n'] for y in b['caza'].get('por') or [])
    duelos_g = {}
    for _n_, _a, _b, g in LW.duelos():
        r = raw_de(g)
        if r:
            duelos_g[r] = duelos_g.get(r, 0) + 1
    clasicos_g = {}
    temp = MU.temporada_actual()
    for c in MU.clasicos():
        if c['temporada'] == temp:
            r = raw_de(c['g'])
            if r:
                clasicos_g[r] = clasicos_g.get(r, 0) + 1
    # los premios de las semanas cerradas de esta temporada
    figuras, revelaciones = set(), set()
    for sem in MU.leer().get('semanas') or []:
        if sem.get('temporada', 'prueba') != temp:
            continue
        ps = sem.get('premios_semana') or {}
        for clave, dest in (('figura', figuras), ('revelacion', revelaciones)):
            r = raw_de((ps.get(clave) or [''])[0])
            if r:
                dest.add(r)
    # 🏟️ las divisiones: quién subió alguna vez y quién llegó a Primera (`bot/divisiones.py`)
    import divisiones as DV
    subieron, primera = set(), set()
    for _sem, q, div in DV.leer().get('subidas') or []:
        r = raw_de(q)
        if r:
            subieron.add(r)
            if div == 0:
                primera.add(r)
    # ✍️ el Writing Challenge (`bot/writing.py`): por el nombre del pool si está; si no, el de la Lista
    import writing as WR
    oro_w, cuenta_w = WR.plumas()
    plumas_oro = {raw_de(q) or q for q in oro_w}
    plumas = {}
    for q, n in cuenta_w.items():
        r = raw_de(q) or q
        plumas[r] = plumas.get(r, 0) + n
    # 💎 y la piedra de fin de temporada del Ranking ELO (sólo cuando la temporada terminó): va con las de liga, que
    # tampoco piden el pool
    lg = _ligas(raw_de)
    for q, p in DV.piedra_fin(DV.leer()).items():
        lg.setdefault(raw_de(q) or q, set()).add(PIEDRA_IDS[p])
    # 🪜 la escalera de podios, de toda la carrera (`bot/escalera.py`): por el nombre del pool si está
    esc = {}
    try:
        for n, ids in _ESCALERA.insignias(_ESCALERA.de_hoy()).items():
            esc.setdefault(raw_de(n) or n, {}).update(ids)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin la escalera (%s)' % str(e)[:80])
    # 🌅 y las de la página: el día 7 de la bienvenida y los hitos de la racha, del objeto
    pag = _pagina(MU.temporada_actual)
    # ✋ y las que Dlx dio a mano desde el Dashboard (bot/a_mano.py): por el nombre del pool si está, como las demás
    mano = {}
    for n, ids in _a_mano(MU.temporada_actual).items():
        mano.setdefault(raw_de(n) or n, {}).update(ids)
    return (pool, mw, reyes, duelos_g, clasicos_g, figuras, revelaciones, subieron, primera, plumas_oro, plumas, lg, esc, pag, mano)


def _ligas(raw_de):
    """🏟️ `{raw: {ids}}` de las insignias de liga: quién jugó alguna, quién llegó invicto a 5 (`ligas.hitos()`) y el
    podio y el campeón de las que terminaron (el Salón, `datos/decisiones.json`). Por el nombre del pool si está; si no,
    el de la Lista. Si algo falla, ninguna: nunca frena a las demás."""
    out = {}
    try:
        import ligas as LG
        d = LG.hacia_afuera(LG.leer())                   # 🚪 sin lo de los Tier 4 desde que bajaron

        def poner(n, i):
            if n:
                out.setdefault(raw_de(n) or n, set()).add(i)
        for nombres in LG.tablas(d, desde=LG._desde()).values():
            for n in nombres:
                poner(n, 'liga')
        for h in LG.hitos(d):
            if h.get('que') == 'invicto':
                poner((h.get('quien') or [''])[0], 'invicto')
        # 🏆 los que contestó Dlx y, desde el 11/11/2026, los que anunció su servidor (`ligas.campeones()`)
        for x in LG.campeones(d=d):
            for i, n in enumerate(x.get('podio') or []):
                poner(n, 'liga_campeon' if i == 0 else 'liga_podio')
                if i == 0:
                    poner(n, 'liga_podio')
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin las insignias de liga (%s)' % str(e)[:80])
    # 🏆 y las de los MES AWARDS (`bot/mes_awards.py`): los ganadores, por el mismo camino (no piden el pool)
    try:
        import mes_awards as MA
        for n, ids in MA.insignias().items():
            out.setdefault(raw_de(n) or n, set()).update(ids)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin las insignias de los MES AWARDS (%s)' % str(e)[:80])
    return out


#: 🧹 LOS QUE NO SON PERSONAS (07/10/2026): equipos que una llave mal leída cargó como uno solo —el #425, PRITTY FREE,
#: tomado de #votaciones, donde los equipos van sin separar— y que se ganaron el debut. Las insignias no se borran
#: solas (son para siempre), así que se sacan en cada corrida: no importa en cuál se arregló, ni que haya otra en curso
NO_SON_PERSONAS = frozenset({'CRONOX XCLUSIVO', 'NEMI PRESAGIO DELUX', 'Nemi x presagio x dantedelux',
                             'PRESAGIO DELUX NEMI', 'SIX MAILEN'})


def correr(ahora=None, aplicar=False):
    import multiplicadores as MU
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    import most_wanted as MW
    # 🪪 por persona y no por cómo se escribía su nombre ese día (ver `juntar()`): el registro y lo que se cumple hoy
    real = MW._real()
    registro = juntar(leer(), real)
    # 🚫 y «Dupla 4» o un pedazo de bandera, siempre (#841, 25/12/2026): ver `equipos.es_marcador()`
    from equipos import es_marcador, no_es_persona
    for k in [k for k in registro if k in NO_SON_PERSONAS or es_marcador(k) or no_es_persona(k)]:
        registro.pop(k, None)
    c = {}
    datos = _datos()
    for raw, ids in cumple(*datos).items():
        c.setdefault(real(raw) or raw, set()).update(ids)
    nuevas = anotar(registro, c, ahora, MU.temporada_actual(ahora))
    cuando = ahora.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    # 🪜 la escalera, 🌅 las de la página y ✋ las dadas a mano, con la fecha en que se ganaron
    con_fecha_de_escalera(registro, datos[12], real, cuando)
    con_fecha_de_escalera(registro, datos[13], real, cuando)
    con_fecha_de_escalera(registro, datos[14], real, cuando)
    if aplicar:
        with io.open(SALIDA, 'w', encoding='utf-8') as f:
            json.dump({'_leeme': 'Las insignias de cada uno: {id: [cuándo, temporada]}. Las anota '
                                 'bot/insignias.py (paso 2d0) y NO se borran con la temporada.',
                       'insignias': dict(sorted(registro.items()))}, f, ensure_ascii=False, indent=0)
    return registro, nuevas


# ── self-check ───────────────────────────────────────────────────────────
# 📦 EL CATÁLOGO VIAJA CON LA PÁGINA, NO EN EL LOBBY (21/11/2026, Dlx: «dale», a mudar algo del lobby que se pasó de su
# tope). Es una lista fija del código: bajarla en cada visita (1,6 KB comprimidos) era pagar por algo que sólo cambia
# cuando cambia este archivo. Ahora es un JSON que se commitea y entra al build (`web/src/liga.js` lo pone en
# `liga.d.insignias`, así quien lo lee no cambió). ⚠️ Se regenera con `--web`; el self-check da rojo si se separan
WEB = os.path.join(BASE, 'web', 'src', 'insignias_catalogo.json')


def para_la_web():
    """El catálogo tal como lo usa la página: `[[id, emoji, nombre, cómo], …]`, en el orden de `CATALOGO`."""
    return [list(c) for c in CATALOGO]


def _self_check():
    print('\n══ INSIGNIAS ══\n')
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', que))

    pool = [{'raw': 'Ana', 'ev': 12, 'oro': 3, 'seg': 1, 'ter': 0, 'srv': 3, 'racha': 3},
            {'raw': 'Bea', 'ev': 1, 'oro': 0, 'seg': 0, 'ter': 0, 'srv': 1, 'racha': 0},
            {'raw': 'Cid', 'ev': 0}]
    c = cumple(pool, mw={'Bea': {'caz': 1, 'sob': 0}}, reyes={'Bea'}, duelos_g={'Ana': 10},
               clasicos_g={'Ana': 1}, revelaciones={'Bea'})
    ok(c['Ana'] == {'debut', 'ev10', 'podio', 'campeon', 'tricampeon', 'trotamundos', 'racha',
                    'duelista', 'clasico'},
       'Ana: 12 eventos, 3 oros, 3 servidores, racha de 3, 10 duelos y un Clásico')
    ok(c['Bea'] == {'debut', 'cazador', 'regicida', 'revelacion'} and 'Cid' not in c,
       'Bea: su debut, cazó a El Rey y fue la revelación de su semana; Cid, que no jugó, nada')
    reg = {}
    t0 = dt.datetime(2026, 9, 27, 18, tzinfo=dt.timezone.utc)
    ok(anotar(reg, c, t0, 'prueba') == 13 and anotar(reg, c, t0, 'prueba') == 0,
       'se anotan una vez: la segunda corrida no suma nada')
    c2 = cumple([{'raw': 'Ana', 'ev': 2, 'oro': 0}])
    anotar(reg, c2, t0, 't1')
    ok('tricampeon' in reg['Ana'], 'quedan para siempre: en la T1 Ana tiene 2 eventos y sigue siendo Tricampeona')
    anotar(reg, {'Dan': {'debut'}}, t0, 't1')
    v_prueba, v_t1 = visibles(reg, 'prueba'), visibles(reg, 't1')
    ok(len(v_prueba['Ana']) == 9 and v_t1 == v_prueba and v_t1.get('Dan') == [['debut', '2026-09-27T18:00:00Z']],
       'una insignia ganada se ve siempre: la temporada que sigue no esconde las de ésta')
    ok(len(IDS) == len(set(IDS)) and all(len(x) == 4 for x in CATALOGO), 'el catálogo: ids únicos, cuatro campos')
    # 🌙 la pretemporada: la tabla congelada más lo de después del cierre
    ci = dt.datetime(2027, 1, 4, 5, tzinfo=dt.timezone.utc)
    ee = [{'t': ci - dt.timedelta(days=1), 'sv': 'DRA', 'fase': {'Ana': 'Campeón'}},
          {'t': ci + dt.timedelta(days=4), 'sv': 'DRA', 'fase': {'Ana': 'Campeón', 'Nuevo': 'Tercero'}},
          {'t': ci + dt.timedelta(days=5), 'sv': 'FFA', 'fase': {'Ana': 'Cuartos', 'Nuevo': 'Subcampeón'}}]
    pq = [{'raw': 'Ana', 'ev': '9', 'oro': 2, 'srv': 1}, {'raw': 'Nuevo', 'solo_lista': True}, {'raw': 'Quieto', 'ev': 4}]
    cd = {p['raw']: p for p in con_lo_de_despues(pq, ee, ci)}
    ok(cd['Ana']['ev'] == 11 and cd['Ana']['oro'] == 3 and cd['Ana']['srv'] == 2 and cd['Quieto'] is pq[2]
       and pq[0]['ev'] == '9' and {'debut', 'podio'} <= cumple(list(cd.values()))['Nuevo'],
       'en la pretemporada lo de después del cierre suma para las insignias: el debut, los 10 eventos y el podio')
    # 🪪 un nombre viejo (o un alias) se junta con la persona: lo suyo manda, el alias sólo completa
    rj = juntar({'Over': {'debut': ['2026-10-16T00:00:00Z', 't1']},
                 'Mr Viejo': {'debut': ['2026-10-08T00:00:00Z', 't1'], 'campeon': ['2026-10-09T00:00:00Z', 't1']},
                 'mrviejo': {'campeon': ['2026-10-01T00:00:00Z', 't1']}, 'Ana': {'podio': ['x', 't1']}},
                lambda n: 'Over' if n in ('Mr Viejo', 'mrviejo') else n)
    ok(set(rj) == {'Over', 'Ana'} and rj['Over']['debut'][0].startswith('2026-10-16')
       and rj['Over']['campeon'][0].startswith('2026-10-01'),
       'un nombre viejo se junta con el de hoy: su fecha no pisa la de la persona, y entre dos alias va la más vieja')
    # ✍️ el Writing Challenge: la pluma de oro por ganar una fecha, la pluma por sumar en 3; sin pedir estar en el pool
    cw = cumple(pool, plumas_oro={'Ana', 'Dlx'}, plumas={'Ana': 3, 'Bea': 2, 'Dlx': 1})
    ok({'pluma_oro', 'pluma'} <= cw['Ana'] and not ({'pluma_oro', 'pluma'} & cw['Bea'])
       and cw.get('Dlx') == {'pluma_oro'},
       'la Pluma de oro a quien ganó una fecha, la Pluma con 3 fechas; quien no está en el pool también (Dlx)')
    # 🏟️ las de liga: sin pedir el pool, y sólo las cuatro suyas
    cl = cumple(pool, ligas={'Ana': {'liga', 'invicto'}, 'Staff': {'liga', 'liga_podio', 'liga_campeon', 'ev25'}})
    ok({'liga', 'invicto'} <= cl['Ana'] and cl.get('Staff') == {'liga', 'liga_podio', 'liga_campeon'},
       'las de liga: también a quien no juega eventos (el staff), y de ahí no entra otra insignia')
    # 🪜 la escalera: sin pedir el pool, y con la fecha del podio que la dio
    ce = cumple(pool, escalera={'Ana': {'esc_3': ['2026-10-03', 't1'], 'esc_5': ['2026-10-09', 't1']}, 'Eva': {'esc_3': ['2026-11-01', 't1']}})
    ok({'esc_3', 'esc_5'} <= ce['Ana'] and ce.get('Eva') == {'esc_3'}, 'la escalera: a quien la ganó, esté o no en el pool de hoy')
    rg = {}
    anotar(rg, ce, t0, 't1')
    con_fecha_de_escalera(rg, {'Eva': {'esc_3': ['2026-11-01', 't1']}}, lambda n: n, '2026-09-27T18:00:00Z')
    ok(rg['Eva']['esc_3'] == ['2026-11-01T17:00:00Z', 't1'] and rg['Ana']['esc_3'][0] == '2026-09-27T18:00:00Z',
       'la fecha de la escalera es la del podio, sólo para las que se anotaron en esta corrida')
    # 🌅 las de la página: del Discord ID al nombre, la primera vez de cada una, y quien no está en la Lista todavía no
    T1 = dt.datetime(2026, 10, 20, 15, tzinfo=dt.timezone.utc)
    ms = lambda d: int(d.timestamp() * 1000)
    obj = {'bien': [['111', ms(T1)], ['999', ms(T1)]],
           'hitos': [['111', 14, ms(T1 + dt.timedelta(days=9))], ['111', 14, ms(T1 + dt.timedelta(days=3))],
                     ['222', 30, ms(T1)], ['222', 7, ms(T1)], ['x', 'nada', 0]]}
    pg = de_la_pagina(obj, {'111': 'Ana', '222': 'Bea'}, lambda d: 't1')
    ok(pg.get('Ana') == {'semana1': ['2026-10-20T15:00:00Z', 't1'], 'racha14': ['2026-10-23T15:00:00Z', 't1']}
       and pg.get('Bea') == {'racha30': ['2026-10-20T15:00:00Z', 't1']} and len(pg) == 2,
       'las de la página: por el nombre de la Lista, la primera vez que llegó; un hito que no existe y quien no está en la '
       'Lista, nada')
    cp = cumple(pool, pagina=dict(pg, Cid={'racha30': ['x', 't1'], 'ev25': ['x', 't1']}))
    ok({'semana1', 'racha14'} <= cp['Ana'] and cp.get('Cid') == {'racha30'},
       'las de la página no piden el pool, y por ahí no entra otra insignia')
    rp = {}
    anotar(rp, cp, t0, 't1')
    con_fecha_de_escalera(rp, pg, lambda n: n, '2026-09-27T18:00:00Z')
    ok(rp['Ana']['racha14'] == ['2026-10-23T15:00:00Z', 't1'] and anotar(rp, cp, t0, 't1') == 0,
       'y quedan con la hora en que se llegó (no la de la corrida), una sola vez')
    # ✋ las dadas a mano desde el Dashboard (bot/a_mano.py): cualquiera del catálogo, sin pedir el pool, con su hora
    dm = de_a_mano([{'quien': 'Eva', 'insignia': 'campeon', 't': '2026-12-01T20:12:00Z'},
                    {'quien': 'Eva', 'insignia': 'campeon', 't': '2026-12-01T21:00:00Z'},
                    {'quien': 'Eva', 'insignia': 'inventada', 't': '2026-12-01T20:12:00Z'},
                    {'quien': '', 'insignia': 'debut', 't': '2026-12-01T20:12:00Z'}, {'quien': 'Fer', 'insignia': 'debut', 't': 'ayer'}, 'basura'],
                   lambda d: 't1')
    cm = cumple(pool, a_mano=dict(dm, Cid={'mes_sv_rapero': ['2026-12-01T20:12:00Z', 't1']}))
    rm = {}
    anotar(rm, cm, t0, 't1')
    con_fecha_de_escalera(rm, dm, lambda n: n, '2026-09-27T18:00:00Z')
    ok(dm == {'Eva': {'campeon': ['2026-12-01T20:12:00Z', 't1']}} and cm.get('Eva') == {'campeon'} and cm.get('Cid') == {'mes_sv_rapero'}
       and rm['Eva']['campeon'] == ['2026-12-01T20:12:00Z', 't1'] and anotar(rm, cm, t0, 't1') == 0,
       'las dadas a mano: del catálogo, a quien no está en el pool también, con la hora en que se dio, una sola vez')
    ok(all(i in IDS for i in DE_LA_PAGINA) and len({c[1] for c in CATALOGO if c[0] in DE_LA_PAGINA}) == 3
       and not ({c[1] for c in CATALOGO if c[0] in DE_LA_PAGINA} & {c[1] for c in CATALOGO if c[0] not in DE_LA_PAGINA}),
       'las tres de la página están en el catálogo, con emojis que no usa ninguna otra')
    # 🔗 los hitos y los días de la bienvenida viven en bot/avisos.js: si allá cambian, acá tiene que haber su insignia
    try:
        import re
        with io.open(os.path.join(SCR, 'avisos.js'), encoding='utf-8') as f:
            js = f.read()
        hitos = [int(x) for x in re.findall(r'\[(\d+),\s*\d+\]', re.search(r'RACHA_HITOS = \[(.*?)\];', js).group(1))]
        dias = len(re.findall(r"\[\d+, '\w+', '", re.search(r'BIENVENIDA = \[(.*?)\];', js, re.S).group(1)))
        ok(sorted(hitos) == sorted(DE_LA_PAGINA_HITOS) and dias == 7,
           'cada hito de `RACHA_HITOS` (%s) tiene su insignia, y la bienvenida sigue en 7 días (%d)' % (hitos, dias))
    except (OSError, AttributeError) as e:
        ok(False, 'no pude leer `RACHA_HITOS` y `BIENVENIDA` de bot/avisos.js (%s)' % e)
    try:
        with io.open(WEB, encoding='utf-8') as f:
            igual = json.load(f) == para_la_web()
    except (OSError, ValueError):
        igual = False
    ok(igual, 'el catálogo de la página (`web/src/insignias_catalogo.json`) está al día — si no: '
              '`python bot/insignias.py --web`')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return 1 if _self_check() else 0
    if '--web' in a:
        with io.open(WEB, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(para_la_web(), f, ensure_ascii=False, indent=0)
            f.write('\n')
        print('   ✅ %s: %d insignias' % (os.path.relpath(WEB, BASE).replace(os.sep, '/'), len(CATALOGO)))
        return 0
    registro, nuevas = correr(aplicar='--aplicar' in a)
    print('\n══ LAS INSIGNIAS ══\n')
    cuenta = {}
    for tiene in registro.values():
        for i in tiene:
            cuenta[i] = cuenta.get(i, 0) + 1
    for i, emo, nom, _como in CATALOGO:
        print('   %s %-14s %3d' % (emo, nom, cuenta.get(i, 0)))
    print('\n   %d persona(s) con alguna · %d nueva(s) en esta corrida' % (len(registro), nuevas))
    if '--aplicar' not in a:
        print('   (simulacro: no escribí nada — `--aplicar`)')
    print()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
