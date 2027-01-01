# -*- coding: utf-8 -*-
"""🏆 LOS MES AWARDS: lo mejor de cada mes de la Liga Global, votado por la gente, como un Balón de Oro mensual.

    python bot/mes_awards.py            cómo va el mes y qué haría, sin escribir nada
    python bot/mes_awards.py --aplicar  y lo deja en datos/mes_awards.json y en KV `web:salon` (el ciclo, paso 2b8d)
    python bot/mes_awards.py --auto     el self-check, sin red ni archivos

Dlx, 16/10/2026: *«estaba pensando en construir un MES AWARDS, donde se vota a lo mejor de lo mejor como el Balón de
Oro pero cada mes»*; a la propuesta corta, *«de momento empecemos con tu propuesta corta, ahí luego expandiremos»*, y a
las preguntas: las cuatro categorías, vota cualquiera con Discord, los nominados salen solos de los números y el
ganador se lleva insignia, Puntos de Tienda y su lugar en el Salón de la fama.

CÓMO VA
  1. EL 1º DE CADA MES, desde las 11 AM ET (la primera corrida del día), salen los nominados del mes que terminó: los
     `NOMINADOS` mejores de cada categoría, de los números (`numeros()`). Hasta las 6 PM (`ABRE_H`) Dlx puede sacar a
     alguno desde el Dashboard (`mes_sacar`) y entra el siguiente.
  2. A LAS 6 PM ABRE LA VOTACIÓN y dura `DIAS_VOTO` días (en enero de 2027, hasta el 10: `DIAS_VOTO_DE`): una encuesta
     por categoría (`encuestas()`), con las mismas reglas que El Elegido y el ×2 —un voto por cuenta de Discord, se cambia hasta que cierra, las cuentas de menos de
     30 días no votan—. Los votos los guarda el objeto (`bot/avisos.js`, tabla `votos`).
  3. AL CERRAR, el más votado gana. Con menos de `encuestas.MIN_VOTOS` votos gana el primero de los números, y se dice.
     El ganador: la insignia de su categoría (`bot/insignias.py`), Puntos de Tienda (`tienda()`, por `bot/precios.py`),
     la publicación en el muro y su lugar en el Salón de la fama, para siempre.

LAS CATEGORÍAS (los números del mes, en hora del este)
  · RAPERO DEL MES: los puntos de Temporada del mes, con todo lo que multiplica (como la figura de la semana:
    `multiplicadores.factor_de()`). Al lado, sus títulos y sus eventos del mes.
  · REVELACIÓN DEL MES: lo mismo, entre los que jugaron su primer evento en la Liga ese mes (`datos/vistos.json`).
  · BATALLA DEL MES: los videos de batallas de los canales de los socios publicados ese mes, con alguien de la Lista
    (`datos/videos.json`, `meta`), por vistas. La insignia es de los dos lados.
  · SERVIDOR DEL MES: el que más gente movió en el mes (y, a igual gente, más eventos). No lleva insignia ni Tienda:
    se lleva el Salón y la publicación.
⚠️ Quien juega FUERA DE CONCURSO no se nomina, como en la Superliga y la Clausura: no tiene número en los rankings.
⚠️ El primero es OCTUBRE de 2026 (`DESDE`): se vota del 1 al 4 de noviembre.

🏆 Y DIECISÉIS MÁS, DETRÁS DE «VER LAS DEMÁS NOMINACIONES» (Dlx, 16/10/2026: *«más nominaciones… pero tampoco rellenar todo
de eso, sino como el botón que dirá ver las demás nominaciones»*): organizador, staff, duelista, cazador, batacazo,
imparable, evento, promo, publicación, crew, país y liga, y las cuatro de «Y más» —hincha, clásico, sobreviviente y
constante—. Sus números salen de `bot/mes_otros.py`; lo demás —nominar,
sacar, votar, cerrar— es igual. El ganador se lleva su insignia y `mes_otros.PREMIO_OTRA` Puntos de Tienda (*«Insignia
+ 1.000 PdT»*); los de grupos —crew, país y liga—, el Salón y la publicación, como el Servidor del mes. Sus ganadores
salen en UNA publicación por mes, no dieciséis (`muro()`).

🏟️ Y LOS DE CADA SERVIDOR TIER 1 (Dlx, 18/10/2026: *«hacer también los awards para servidor TIER 1»*, y a la pregunta,
*«cada Tier 1 con los suyos»*: su rapero, su revelación, su batalla y su staff del mes, con lo que se jugó ahí; los votan
sus jugadores). `CATS_SV`, de los mismos números pero sólo con lo de ese servidor (`numeros_sv()`): sus eventos, sus
videos, quién debutó en la Liga ahí y su staff. Se nominan, se sacan, se votan y se cierran junto con los de la Liga; la
encuesta lleva `sv` y **sólo vota quien jugó ahí ese mes** (`votantes()` → KV `encuestas.solo`, y `validarVoto()` en
bot/avisos.js). Sólo los Tier 1 y, desde el 19/11/2026, los Tier 2 (Dlx: «1. A»; `datos/niveles.json`; sin elegir,
Tier 1) y sólo los que tienen algo que votar. El
ganador se lleva la insignia de su categoría «de su servidor», `PREMIO_SV` Puntos de Tienda (1.000: *«yes sure»*), su
lugar en la página de su servidor y una publicación por servidor.

🔁 DESDE NOVIEMBRE (Dlx, 17/11/2026: *«sería cada mes por servidor, luego al finalizar la temporada se haría una de la liga
global»*) cada mes es SÓLO de los servidores (`SOLO_SV_DESDE`), y lo de toda la Liga es LA GALA de cada temporada: las 26
(`TODAS`) con los números de la temporada entera (`periodo('t1')`, de `comun/temporada.py`), nominada el día siguiente al
cierre (`tiempos_gala()`), votada por cualquiera con Discord (encuestas `mes:t1:<cat>`, sin `sv`) y cerrada como un mes.
Se guarda en `galas`. Los premios son Dragón Drops (`DROP_SV`, `DROP_GALA`; los da `bot/drops_merito.py`): los de servidor
un Nido o un Star; los de la gala el Tesoro, la Funda o el Baúl. Votan los de un servidor quienes jugaron ahí y quienes lo
eligieron como su servidor (`validarVoto()` de bot/avisos.js). ⚠️ La gala lee los duelos y el staff de la temporada `ACTUAL`:
el cambio de temporada va DESPUÉS de que se nomine (`espejo_t1.nueva_temporada()` se niega antes).
"""
import datetime as dt
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

SALIDA = os.path.join(BASE, 'datos', 'mes_awards.json')
#: la clave de KV que lee la página (por el Worker, `/salon`)
CLAVE_WEB = 'web:salon'
#: el primer mes que se premia
DESDE = '2026-10'
#: 🏟️ DESDE NOVIEMBRE, CADA MES ES SÓLO DE LOS SERVIDORES (Dlx, 17/11/2026: *«sería cada mes por servidor, luego al
#: finalizar la temporada se haría una de la Liga Global»*; ya lo había dicho el 02/11). Octubre fue el único mes de toda
#: la Liga y queda como está. Lo de la Liga pasa a la GALA del cierre de la temporada (⏳ la tanda 2)
SOLO_SV_DESDE = '2026-11'
#: cuántos nominados por categoría
NOMINADOS = 5
#: a qué hora (ET) del día 1 salen los nominados, y a qué hora abre la votación; cuántos días dura
NOMINA_H, ABRE_H, DIAS_VOTO = 11, 18, 3
#: 🎄 los meses en que se vota más tiempo, por el mes en que ABRE la votación (Dlx, 24/12/2026: «Del 1 al 10»): en enero
#: abren juntos los de cada servidor de diciembre y la gala de la T1, y mucha gente está de viaje por las fiestas
DIAS_VOTO_DE = {'2027-01': 9}
#: (clave, nombre, de qué) en el orden de la página
CATS = (('rapero', 'Rapero del mes', 'los puntos de Temporada del mes'),
        ('revelacion', 'Revelación del mes', 'los puntos del mes de los que debutaron ese mes'),
        ('batalla', 'Batalla del mes', 'las vistas de los videos de batallas de los socios publicados ese mes'),
        ('servidor', 'Servidor del mes', 'cuánta gente movió en el mes'))
#: los Puntos de Tienda de cada ganador (la batalla, a cada lado). El servidor no cobra: no es una persona
PREMIO = {'rapero': 3000, 'revelacion': 2000, 'batalla': 1500}
#: 🏆 las diecinueve de «Ver las demás nominaciones» y del staff (`bot/mes_otros.py`), y las veintitrés juntas
import mes_otros as MO  # noqa: E402
OTRAS = tuple((c, n, de) for c, n, de, _t in MO.OTRAS)
TODAS = CATS + OTRAS
#: 🏟️ las de cada servidor Tier 1 (18/10/2026, «cada Tier 1 con los suyos»): (clave, nombre, de qué)
CATS_SV = (('rapero', 'Rapero del mes', 'los puntos de Temporada del mes en sus eventos'),
           ('revelacion', 'Revelación del mes', 'los puntos del mes de los que debutaron en la Liga ahí'),
           ('batalla', 'Batalla del mes', 'las vistas de sus videos de batallas publicados ese mes'),
           ('staff', 'Staff del mes', 'las fechas en que fue jurado, host o DJ ahí, o publicó sus veredictos'))
#: los Puntos de Tienda de los de cada servidor (Dlx, 18/10/2026, a «¿pagan Puntos de Tienda? nada / 500 / 1.000 como las
#: demás»: «yes sure»): 1.000, como las de «Ver las demás nominaciones»; la batalla, a cada lado
PREMIO_SV = {'rapero': 1000, 'revelacion': 1000, 'batalla': 1000, 'staff': 1000}
#: 🐉 DESDE `SOLO_SV_DESDE` LOS DE CADA SERVIDOR SE PAGAN EN DRAGÓN DROPS Y NO EN PUNTOS (Dlx, 17/11/2026, a «¿los premios
#: pasan a Dragón Drops?»: «A»): el Rapero del mes un Nido, los demás un Star Dragon. Los da `bot/drops_merito.py`
#: (`de_mes_awards()`) al cierre; acá sólo se dice qué es cada uno, para la página
DROP_SV = {'rapero': 'nido', 'revelacion': 'star', 'batalla': 'star', 'staff': 'star'}
#: 🏆 y los de la gala (Dlx, 17/11/2026, «4: A»): el Rapero de la temporada el Tesoro del Dragón, la Revelación y la
#: Batalla la Funda del Campeón, y las de personas el Baúl de los objetos. El Servidor y los grupos (crew, país, liga),
#: el Salón y la publicación. Los da `bot/drops_merito.py` (`de_gala()`)
DROP_GALA = {'rapero': 'cofre:4', 'revelacion': 'cofre:3', 'batalla': 'cofre:3', 'personas': 'cofre:2'}
NIVELES = os.path.join(BASE, 'datos', 'niveles.json')
MESES = ('enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre',
         'noviembre', 'diciembre')


# ── el tiempo, en hora del este ─────────────────────────────────────────────────────────────────────────────────────
def _et():
    try:
        from zoneinfo import ZoneInfo
        return ZoneInfo('America/New_York')
    except Exception:                                    # noqa: BLE001
        return dt.timezone(dt.timedelta(hours=-4))


def mes_de(t):
    """`'2026-10'`: el mes de ese instante, en hora del este."""
    return t.astimezone(_et()).strftime('%Y-%m')


def siguiente(mes):
    y, m = int(mes[:4]), int(mes[5:7])
    return '%04d-%02d' % (y + (m == 12), 1 if m == 12 else m + 1)


def anterior(mes):
    y, m = int(mes[:4]), int(mes[5:7])
    return '%04d-%02d' % (y - (m == 1), 12 if m == 1 else m - 1)


def en_et(mes, dia=1, hora=0):
    """El instante (UTC) de ese día y hora del este del mes."""
    y, m = int(mes[:4]), int(mes[5:7])
    return dt.datetime(y, m, dia, hora, tzinfo=_et()).astimezone(dt.timezone.utc)


def _fechas():
    """`{temporada: (arranca, termina)}` de `comun/temporada.py` (`FECHAS`)."""
    try:
        from comun import temporada as T
        return dict(T.FECHAS)
    except Exception:                                    # noqa: BLE001
        return {}


def es_temporada(clave):
    return bool(clave) and str(clave)[:1] == 't' and str(clave)[1:].isdigit()


def periodo(mes):
    """`(inicio, fin)` del mes en UTC: del 1 a las 00:00 ET al 1 del siguiente. 🏆 Con una temporada (`'t1'`), la temporada
    entera: del día que arranca a las 00:00 ET al día siguiente del que termina (`comun/temporada.py`)."""
    if es_temporada(mes):
        a, f = _fechas()[mes]
        a, f = dt.date.fromisoformat(a), dt.date.fromisoformat(f) + dt.timedelta(days=1)
        return (dt.datetime(a.year, a.month, a.day, tzinfo=_et()).astimezone(dt.timezone.utc),
                dt.datetime(f.year, f.month, f.day, tzinfo=_et()).astimezone(dt.timezone.utc))
    return en_et(mes), en_et(siguiente(mes))


def nombre_mes(mes):
    if es_temporada(mes):
        return 'la temporada ' + str(mes)[1:]
    return MESES[int(mes[5:7]) - 1]


def dias_voto(mes):
    """Cuántos días se vota lo que abre en `mes` ('AAAA-MM'): `DIAS_VOTO`, salvo los de `DIAS_VOTO_DE`."""
    return DIAS_VOTO_DE.get(mes, DIAS_VOTO)


def tiempos_gala(temp):
    """🏆 `(nominados, abre, cierra)` de la gala de una temporada: el día siguiente al que termina, como un mes (los
    nominados a las `NOMINA_H` ET, la votación a las `ABRE_H`). Cierra junto con los del mes (la T1: el 10/1), y nunca con
    menos de `DIAS_VOTO` días: la temporada que termina el 3 no deja la gala votándose sola hasta el 13."""
    _a, f = _fechas()[temp]
    d = dt.date.fromisoformat(f) + dt.timedelta(days=1)
    mes = '%04d-%02d' % (d.year, d.month)
    return en_et(mes, d.day, NOMINA_H), en_et(mes, d.day, ABRE_H), en_et(mes, max(d.day + DIAS_VOTO, 1 + dias_voto(mes)), ABRE_H)


def _iso(t):
    return t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def _de_iso(s):
    try:
        t = dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)


# ── los números de un mes ───────────────────────────────────────────────────────────────────────────────────────────
def numeros(mes, eventos, fx, vistos, fuera, videos, svs, clave, otros=None):
    """`{cat: [opción, …]}` ordenadas de mejor a peor, sin cortar. Cada opción `{op, n, …}`.

    `eventos`: `[(n, sv, instante, tabla, nombre)]` (`multiplicadores.eventos_de()`); `fx`: el factor de cada evento
    (`factor_de()`); `vistos`: `{persona: [primer evento, sv]}`; `fuera`: las personas fuera de concurso; `videos`:
    `{video: [título, sv, gente, publicado, vistas]}`; `svs`: `{sigla: nombre}`; `clave`: nombre -> persona. Con
    `otros` (`mes_otros.datos()`), también las doce de «Ver las demás nominaciones»."""
    ini, fin = periodo(mes)
    pts, nombre, oro, ev = {}, {}, {}, {}
    gente_sv, ev_sv = {}, {}
    for n, sv, t, tabla, _nom in eventos:
        if not t or not (ini <= t < fin):
            continue
        ev_sv[sv] = ev_sv.get(sv, 0) + 1
        for f in tabla or []:
            if not f or len(f) < 3 or not f[0]:
                continue
            k = clave(f[0])
            if not k:
                continue
            gente_sv.setdefault(sv, set()).add(k)
            try:
                p = float(str(f[2]).replace(',', '') or 0)
            except ValueError:
                p = 0.0
            pts[k] = pts.get(k, 0) + p * fx(sv, t, n, f[0])
            nombre.setdefault(k, f[0])
            ev[k] = ev.get(k, 0) + 1
            if str(f[1]).lower().startswith('campe'):
                oro[k] = oro.get(k, 0) + 1
    gente = [k for k in pts if k not in fuera and pts[k] > 0]
    gente.sort(key=lambda k: (-pts[k], -oro.get(k, 0), nombre[k].lower()))
    fila = lambda k: {'op': nombre[k], 'n': nombre[k], 'pts': int(round(pts[k])), 'oro': oro.get(k, 0), 'ev': ev[k]}  # noqa: E731
    debut = {k for k, v in (vistos or {}).items() if v and _de_iso(v[0]) and ini <= _de_iso(v[0]) < fin}
    bats = []
    for vid, x in (videos or {}).items():
        t = _de_iso(x[3]) if len(x) > 3 else None
        if t and ini <= t < fin and x[2]:
            bats.append({'op': vid, 'n': x[0], 'sv': x[1], 'gente': list(x[2]), 'vistas': int(x[4] or 0)})
    bats.sort(key=lambda b: (-b['vistas'], b['op']))
    sv_l = sorted(gente_sv, key=lambda s: (-len(gente_sv[s]), -ev_sv.get(s, 0), s))
    out = {'rapero': [fila(k) for k in gente],
           'revelacion': [fila(k) for k in gente if k in debut],
           'batalla': bats,
           'servidor': [{'op': s, 'n': svs.get(s) or s, 'gente': len(gente_sv[s]), 'ev': ev_sv.get(s, 0)} for s in sv_l]}
    if otros is not None:
        # 🔴 una falla en las de «Ver las demás» no tumba el paso entero (pasada del 19/10/2026): sin esto, ni cierre ni pago
        try:
            out.update(MO.numeros(ini, fin, otros, out['rapero']))
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ MES AWARDS sin las demás nominaciones (%s)' % str(e)[:80])
    return out


def numeros_sv(mes, sv, eventos, fx, vistos, fuera, videos, svs, clave, otros=None):
    """🏟️ Los números de UN servidor en el mes: `{cat: [opción, …]}` de `CATS_SV`, más `juegan` (los nombres de todos los
    que jugaron ahí ese mes: son los que votan). Los mismos de `numeros()`, con sólo lo de ese servidor: sus eventos, sus
    videos, la revelación entre los que debutaron en la Liga AHÍ (`vistos[persona][1]`) y el staff de sus anuncios y sus
    veredictos."""
    ini, fin = periodo(mes)
    evs = [e for e in eventos or [] if e[1] == sv]
    vis = {k: v for k, v in (vistos or {}).items() if v and len(v) > 1 and v[1] == sv}
    vids = {k: v for k, v in (videos or {}).items() if len(v) > 1 and v[1] == sv}
    base = numeros(mes, evs, fx, vis, fuera, vids, svs, clave)
    out = {'rapero': base['rapero'], 'revelacion': base['revelacion'], 'batalla': base['batalla'], 'staff': []}
    if otros is not None:
        o2 = dict(otros, eventos=[e for e in otros.get('eventos') or [] if e[1] == sv],
                  ver={kd: ns for kd, ns in (otros.get('ver') or {}).items() if str(kd).partition('|')[0] == sv})
        try:
            out['staff'] = MO.numeros(ini, fin, o2, out['rapero']).get('staff') or []
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ MES AWARDS de %s sin el staff (%s)' % (sv, str(e)[:60]))
    juegan = {}
    for _n, _sv, t, tabla, _nom in evs:
        if t and ini <= t < fin:
            for f in tabla or []:
                if f and f[0] and clave(f[0]):
                    juegan.setdefault(clave(f[0]), f[0])
    out['juegan'] = sorted(juegan.values(), key=lambda x: x.lower())
    return out


def nominados_sv(nums, sv, sacar=()):
    """Los `NOMINADOS` primeros de cada categoría de un servidor, sin los que sacó Dlx (`'SV/cat:op'`)."""
    sacar = set(sacar or ())
    return {c: [x for x in nums.get(c) or [] if '%s/%s:%s' % (sv, c, x['op']) not in sacar][:NOMINADOS] for c, _n, _d in CATS_SV}


def niveles():
    """`{sigla: tier}` de `datos/niveles.json` (lo escribe bot/tiers.py). Sin elegir, Tier 1."""
    try:
        with io.open(NIVELES, encoding='utf-8') as f:
            return {k: int(v) for k, v in ((json.load(f) or {}).get('niveles') or {}).items()}
    except (OSError, ValueError, TypeError):
        return {}


def nominar_sv(mes, datos, sacar=(), niv=None):
    """🏟️ `{sigla: {cats: {cat: {nom}}, juegan}}` de los servidores Tier 1 y 2 que jugaron en el mes y tienen algo que
    votar (alguna categoría con dos nominados o más)."""
    niv = niveles() if niv is None else niv
    ini, fin = periodo(mes)
    out = {}
    for sv in sorted({e[1] for e in datos[0] or [] if e[2] and ini <= e[2] < fin and e[1]}):
        # 🥈 Tier 1 y 2 (Dlx, 19/11/2026, a «¿los MES AWARDS van también para el Tier 2?»: «A»); el 3 no
        # 🚪 y sólo los socios (01/12/2026): `niveles.json` tiene a todos y a nadie más, así que uno que no está ahí (TWR,
        # TFC, FTN, EFA, que ya no son de la Liga) no se toma por Tier 1. Sin niveles, como antes
        if niv and sv not in niv:
            continue
        if int(niv.get(sv, 1) or 1) > 2:
            continue
        ns = numeros_sv(mes, sv, *datos)
        noms = nominados_sv(ns, sv, sacar)
        if any(len(v) >= 2 for v in noms.values()):
            out[sv] = {'cats': {c: {'nom': noms[c]} for c, _n, _d in CATS_SV if noms[c]}, 'juegan': ns['juegan']}
    return out


def nominados(nums, sacar=()):
    """Los `NOMINADOS` primeros de cada categoría, sin los que sacó Dlx (`'cat:op'`): entra el que sigue."""
    sacar = set(sacar or ())
    return {c: [x for x in nums.get(c) or [] if '%s:%s' % (c, x['op']) not in sacar][:NOMINADOS] for c, _n, _d in TODAS}


#: 🎬 nuestro canal figura como de DRA en `datos/canales.json`, pero ahí salen los shorts de TODOS los servidores
CANAL_LIGA = 'DRA'
#: hasta cuántos días después de rapearse sale el short de una batalla
DIAS_SHORT = 21


def _persona(nombre, alias):
    """La clave de un nombre de un título o de una llave, con sus alias (`datos/akas.json`)."""
    from comun.claves import clave
    k = clave(nombre)
    return clave(alias[k]) if k in alias else k


def _lados(titulo):
    """Los nombres de «LO QUE DIJO 🔥 | Six y Paria vs Luzzano y Agus #batallasderap» o de «Refran vs Campoy · Semifinal ·
    EL TORNEO»: `(texto, [nombres])`, o `('', [])` si no dice quién contra quién."""
    for p in reversed(re.split(r'\s*\|\s*', re.sub(r'\s#\S.*$', '', str(titulo or '')))):
        p = p.split(' · ')[0].strip()
        ls = re.split(r'(?i)\s+(?:vs\.?|v\.s\.?)\s+', p)
        if len(ls) > 1:
            return p, [n.strip() for x in ls for n in re.split(r'\s*(?:,|\+)\s*|\s+y\s+', x) if n.strip()]
    return '', []


def donde_se_rapeo(videos, regs, clave, archivo=(), canal=CANAL_LIGA):
    """🎬 LA BATALLA ES DEL SERVIDOR DONDE SE RAPEÓ, no del canal que la subió (31/12/2026). Dlx, 18/10/2026: «cada Tier 1 con los
    suyos… con lo que se jugó ahí». Nuestro canal sube shorts de todos, y figura como de DRA: el ensayo de los de
    diciembre nominaba «de DRA» batallas de FFA y de Cypherhood, y animados de batallas de otros años.

    `videos` como los pide `numeros()`; `regs` las llaves (`llaves_web.leer()`); `clave`: nombre -> persona; `archivo`, el del
    robot de los shorts (`reels/archivo.json`: `nombres`, `dia`, `ll`), que dice de qué llave salió cada uno pero sólo
    guarda 30 días. Sólo toca los de `canal`: primero el archivo y, si no está, la llave de los `DIAS_SHORT` días anteriores
    donde esos nombres se cruzaron. ⚠️ Si se cruzaron en dos servidores no se elige, y si no hay ninguna tampoco: ese video
    no se nomina (los animados de batallas viejas no son de un evento del mes)."""
    def gente(lados):
        return {clave(n) for x in lados for n in re.split(r'\s*(?:,|\+)\s*|\s+y\s+', str(x or '')) if n.strip()}
    cruces = []
    for r in (regs or {}).values():
        if not r.get('dia') or not r.get('sv'):
            continue
        for ronda in r.get('rondas') or []:
            for b in ronda.get('b') or []:
                g = {clave(n) for lado in (b[0] or []) for n in re.split(r'\s*,\s*', str(lado or '')) if n}
                if len(g) > 1:
                    cruces.append((r['dia'], g, r))
    cruces.sort(key=lambda x: x[0], reverse=True)
    del_robot = sorted(((str(a.get('dia') or ''), gente(a.get('nombres') or []), (regs or {}).get(str(a.get('ll'))))
                        for a in archivo or [] if isinstance(a, dict)), key=lambda x: x[0], reverse=True)
    out = {}
    for vid, x in (videos or {}).items():
        if x[1] != canal:
            out[vid] = x
            continue
        texto, ns = _lados(x[0])
        ks = {clave(n) for n in ns}
        try:
            pub = _de_iso(x[3])
        except (TypeError, ValueError):
            continue
        if len(ks) < 2:
            continue
        # el día de la llave es en hora del este y el del video en UTC: un día de más no deja afuera a nadie
        desde, hasta = (pub - dt.timedelta(days=DIAS_SHORT)).strftime('%Y-%m-%d'), pub.strftime('%Y-%m-%d')
        r = next((r for dia, g, r in del_robot if r and r.get('sv') and desde <= dia <= hasta and ks == g), None)
        if not r:
            # el cruce justo de esos nombres; si no hay, uno que los tenga (a un título le puede faltar el tercero)
            cerca = [(g, r) for dia, g, r in cruces if desde <= dia <= hasta and ks <= g]
            rs = [r for g, r in cerca if g == ks] or [r for _g, r in cerca]
            r = rs[0] if rs and len({y['sv'] for y in rs}) == 1 else None
        if r:
            ev = str(r.get('nombre') or '').strip(' -·')
            ev = '' if ev.lower().strip('()') in ('sin titulo', 'sin título') else ev
            out[vid] = [(texto + ' · ' + ev).strip(' ·'), r['sv']] + list(x[2:])
    return out


def _datos(vistas=None):
    """Lo que piden los números, de `datos/`. `vistas` es lo contado de a poco (`mes_otros.vistas()`)."""
    import multiplicadores as MU
    pool = []
    try:
        with io.open(os.path.join(BASE, 'datos', 'temporada_pool.json'), encoding='utf-8') as f:
            pool = json.load(f) or []
    except (OSError, ValueError):
        pass
    fuera = {MU._clave_persona(p.get('raw'), p.get('cc')) for p in pool if p.get('fc') and p.get('raw')}
    evs = MU.eventos_de()
    d = MU.leer()
    filas = [(e[0], e[1], e[2], f[0], MU._num(f[2])) for e in evs if e[2] for f in (e[3] or []) if f and len(f) >= 3]
    fx = MU.factor_de(d, filas, rivales=[])
    vistos = MU.leer_vistos()
    videos = {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'videos.json'), encoding='utf-8') as f:
            vj = json.load(f) or {}
        meta = vj.get('meta') or {}
        for vid, x in (vj.get('videos') or {}).items():
            m = meta.get(vid)
            if m:
                videos[vid] = [x[0], x[1], x[2], m[0], m[1]]
    except (OSError, ValueError):
        pass
    try:
        import llaves_web as LW
        with io.open(os.path.join(BASE, 'datos', 'akas.json'), encoding='utf-8') as f:
            alias = (json.load(f) or {}).get('alias') or {}
        import muro as MR
        videos = donde_se_rapeo(videos, LW.leer(), lambda n: _persona(n, alias), MR._shorts_r2() or [])
    except Exception as e:                               # noqa: BLE001
        # sin las llaves no se sabe de quién es cada short: los de nuestro canal no se nominan, los demás siguen
        print('   ⚠️ MES AWARDS sin saber dónde se rapeó cada batalla (%s)' % str(e)[:80])
        videos = {k: v for k, v in videos.items() if v[1] != CANAL_LIGA}
    svs = {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'servidores.json'), encoding='utf-8') as f:
            svs = {k: v.get('nombre') or k for k, v in ((json.load(f) or {}).get('servidores') or {}).items()}
    except (OSError, ValueError):
        pass
    try:
        otros = MO.datos(vistas)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ MES AWARDS sin las demás nominaciones (%s)' % str(e)[:80])
        otros = None
    return evs, fx, vistos, fuera, videos, svs, MU._clave_persona, otros


def _hinchas_meses(d, datos):
    """🙌 `{mes: [[discord_id, xp], …]}` guardado de a poco: el objeto sólo recuerda 65 días (`hinchas()` de avisos.js), así
    que para la Hincha de la temporada cada mes se guarda acá (el máximo de cada uno)."""
    out = {m: [list(x) for x in v] for m, v in ((d or {}).get('hinchas') or {}).items()}
    nuevos = ((datos[7] if datos and len(datos) > 7 else None) or {}).get('hinchas') or {}
    for m, xs in nuevos.items():
        ya = {str(x[0]): int(x[1] or 0) for x in out.get(m) or []}
        for did, xp in xs or []:
            ya[str(did)] = max(ya.get(str(did), 0), int(xp or 0))
        out[m] = sorted([[k, v] for k, v in ya.items()], key=lambda x: -x[1])[:60]
    return out


def _datos_gala(temp, datos, hinchas):
    """Los datos de `numeros()` para la gala de `temp`: los mismos, con la Hincha sumada de todos los meses de la
    temporada (`mes_otros.numeros()` la busca por el mes en que arranca el período)."""
    if len(datos) < 8 or datos[7] is None:
        return datos
    ini, fin = periodo(temp)
    suma = {}
    for m, xs in (hinchas or {}).items():
        if mes_de(ini) <= m <= mes_de(fin - dt.timedelta(seconds=1)):
            for did, xp in xs or []:
                suma[str(did)] = suma.get(str(did), 0) + int(xp or 0)
    clave = (ini + dt.timedelta(hours=12)).strftime('%Y-%m')
    otros = dict(datos[7], hinchas={clave: sorted([[k, v] for k, v in suma.items()], key=lambda x: -x[1])[:30]}, temporada=temp)
    return tuple(datos[:7]) + (otros,)


def ganadores_gala(d=None, con_x=False):
    """🏆 `[(temporada, cat, opción, la fila del nominado)]` de las galas cerradas."""
    d = leer() if d is None else d
    out = []
    for temp, g in sorted((d.get('galas') or {}).items()):
        if not g.get('cerrado'):
            continue
        cats = g.get('cats') or {}
        for cat in _orden(cats, TODAS):
            x = cats.get(cat) or {}
            fila = next((y for y in x.get('nom') or [] if y['op'] == x.get('gana')), None)
            if fila:
                out.append((temp, cat, x['gana'], fila, x) if con_x else (temp, cat, x['gana'], fila))
    return out


def leer(ruta=None):
    try:
        with io.open(ruta or SALIDA, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


# ── qué se vota ─────────────────────────────────────────────────────────────────────────────────────────────────────
def encuestas(ahora=None, d=None):
    """Las encuestas de los MES AWARDS que se pueden votar ahora, con la forma de `bot/encuestas.py`: una por categoría
    con dos nominados o más, `{id: 'mes:2026-10:rapero', tipo: 'mes', cat, hasta, min, op}`."""
    import encuestas as EN
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    d = leer() if d is None else d
    out = []
    for mes, m in sorted((d.get('meses') or {}).items()):
        a, c = _de_iso(m.get('abre')), _de_iso(m.get('cierra'))
        if not a or not c or not (a <= ahora < c) or m.get('cerrado'):
            continue
        for cat, _n, _de in TODAS:
            nom = (m.get('cats') or {}).get(cat, {}).get('nom') or []
            if len(nom) >= 2:
                out.append({'id': 'mes:%s:%s' % (mes, cat), 'tipo': 'mes', 'cat': cat, 'hasta': m['cierra'],
                            'min': EN.MIN_VOTOS, 'op': [x['op'] for x in nom]})
        # 🏟️ las de cada servidor: llevan `sv`, y por eso sólo las votan los que jugaron ahí (`votantes()`)
        for sv, s in sorted((m.get('sv') or {}).items()):
            for cat, _n, _de in CATS_SV:
                nom = ((s.get('cats') or {}).get(cat) or {}).get('nom') or []
                if len(nom) >= 2:
                    out.append({'id': 'mes:%s:%s:%s' % (mes, sv, cat), 'tipo': 'mes', 'cat': cat, 'sv': sv,
                                'hasta': m['cierra'], 'min': EN.MIN_VOTOS, 'op': [x['op'] for x in nom]})
    # 🏆 la gala de cada temporada: las de la Liga, sin `sv` (vota cualquiera con Discord), id `mes:<temporada>:<cat>`
    for temp, g in sorted((d.get('galas') or {}).items()):
        a, c = _de_iso(g.get('abre')), _de_iso(g.get('cierra'))
        if not a or not c or not (a <= ahora < c) or g.get('cerrado'):
            continue
        for cat, _n, _de in TODAS:
            nom = (g.get('cats') or {}).get(cat, {}).get('nom') or []
            if len(nom) >= 2:
                out.append({'id': 'mes:%s:%s' % (temp, cat), 'tipo': 'mes', 'cat': cat, 'gala': temp, 'hasta': g['cierra'],
                            'min': EN.MIN_VOTOS, 'op': [x['op'] for x in nom]})
    return out


def votantes(lista, d=None, dids=None, clave=None):
    """🏟️ `{id de la encuesta: [discord_id]}`: quién puede votar cada encuesta de un servidor —los que jugaron ahí ese mes
    y tienen su Discord en el padrón—. ⚠️ Con Discord IDs: sólo a KV (`encuestas.para_kv()`), nunca a la página."""
    d = leer() if d is None else d
    if clave is None:
        import multiplicadores as MU
        clave = MU._clave_persona
    por_k = {}
    for raw, did in (_dids_padron() if dids is None else dids).items():
        if clave(raw):
            por_k.setdefault(clave(raw), str(did))
    out = {}
    for e in lista or []:
        if not e.get('sv'):
            continue
        mes = str(e.get('id') or '').split(':')[1] if str(e.get('id') or '').count(':') >= 3 else ''
        jj = ((((d.get('meses') or {}).get(mes) or {}).get('sv') or {}).get(e['sv']) or {}).get('juegan') or []
        out[e['id']] = sorted({por_k[clave(n)] for n in jj if clave(n) in por_k})
    return out


def jugaron(temp, eventos=None, dids=None, clave=None):
    """🏆 Los Discord IDs de los que jugaron en la temporada `temp` (del padrón): a ellos les llega el aviso de la gala.
    ⚠️ Discord IDs: sólo al objeto (`pase.mes_votan()`), nunca a la página."""
    import multiplicadores as MU
    eventos = MU.eventos_de() if eventos is None else eventos
    clave = clave or MU._clave_persona
    por_k = {}
    for raw, did in (_dids_padron() if dids is None else dids).items():
        if clave(raw):
            por_k.setdefault(clave(raw), str(did))
    ini, fin = periodo(temp)
    out = set()
    for _n, _sv, t, tabla, _nom in eventos or []:
        if t and ini <= t < fin:
            for f in tabla or []:
                if f and f[0] and clave(f[0]) in por_k:
                    out.add(por_k[clave(f[0])])
    return sorted(out)


def _paga(cat, sv=False, mes=''):
    """Los Puntos de Tienda de un premio, con los números de HOY (sólo se usan al cerrar: después quedan congelados).
    Los de cada servidor desde `SOLO_SV_DESDE`, 0: se pagan en drops (`DROP_SV`)."""
    if es_temporada(mes):
        return 0
    if sv:
        return 0 if mes and mes >= SOLO_SV_DESDE else (PREMIO_SV.get(cat) or 0)
    return PREMIO.get(cat) or (MO.PREMIO_OTRA if cat in dict((c, 1) for c, _n, _d in OTRAS) else 0)


def _resolver_did():
    """`did_de(persona, fila)`: el Discord de quien cobra. El de la fila primero (el Hincha trae el suyo y puede no estar en
    la Lista), después el del padrón por la CLAVE de la persona y no por el texto exacto: «Lvel 🇻🇪» y «Lvel» son la misma
    (pasada del 19/10/2026: con el texto exacto, 4 de 167 nominados de octubre no cobraban)."""
    pad = _dids_padron()
    try:
        import multiplicadores as MU
        k = MU._clave_persona
    except Exception:                                    # noqa: BLE001
        k = (lambda n: str(n or '').lower())             # noqa: E731
    por_k = {}
    for raw, did in pad.items():
        if k(raw):
            por_k.setdefault(k(raw), did)

    def did_de(q, fila):
        if fila.get('did') and q == fila.get('n'):
            return str(fila['did'])
        return pad.get(q) or por_k.get(k(q)) or ''
    return did_de


def cerrar(mes, m, votos, ahora, did_de=None):
    """Quién ganó cada categoría: el más votado (`encuestas.ganador()`), o con pocos votos el primero de los números.
    Devuelve el mes cerrado.

    🔒 Y CONGELA EL PREMIO (pasada del 19/10/2026): `premio` = `[[persona, discord, puntos]]` al cierre. Antes la Tienda se
    rearmaba en cada corrida con los nombres y los números de ese día: renombrar a alguien en la Lista, sacar una categoría
    «de momento» o cambiar un premio borraba o cambiaba lo YA pagado de un mes cerrado."""
    import encuestas as EN

    def premiar(x, cat, sv=False):
        fila = next((y for y in x.get('nom') or [] if y['op'] == x.get('gana')), None)
        if fila:
            ps = personas_sv(cat, fila) if sv else personas(cat, fila)
            x['premio'] = [[q, (did_de(q, fila) if did_de else '') or '', _paga(cat, sv, mes)] for q in ps]
        return x

    def una(eid, x):
        x = dict(x)
        nom = x.get('nom') or []
        if nom:
            ops = [y['op'] for y in nom]
            g = EN.ganador((votos or {}).get(eid) or {}, validas=ops, semilla=eid)
            # 📊 los votos de cada nominado, para publicar los porcentajes (Dlx, 18/10/2026: «me gusta lo de porcentajes»)
            vv = (votos or {}).get(eid) or {}
            x['cuenta'] = {op: int(vv[op]) for op in ops if str(vv.get(op) or '').isdigit() and int(vv[op]) > 0}
            if g:
                x['gana'], x['votos'], x['total'], x['por'] = g[0], g[1], g[2], 'votos'
            else:
                x['gana'], x['por'] = ops[0], 'numeros'
                x['total'] = sum(int(v) for v in vv.values() if str(v).isdigit())
        return x
    m = dict(m)
    m['cats'] = {cat: premiar(una('mes:%s:%s' % (mes, cat), x), cat) for cat, x in (m.get('cats') or {}).items()}
    # 🏟️ y los de cada servidor, con su id de encuesta (`mes:<mes>:<SV>:<cat>`)
    if m.get('sv'):
        m['sv'] = {sv: dict(s, cats={cat: premiar(una('mes:%s:%s:%s' % (mes, sv, cat), x), cat, True)
                                     for cat, x in (s.get('cats') or {}).items()})
                   for sv, s in m['sv'].items()}
    m['cerrado'] = _iso(ahora)
    return m


#: cada cuánto se le pide a Discord el staff de los veredictos y los nombres, cuando no hay nada que nominar (horas)
STAFF_CADA_H = 6


def toca_staff(leido, ahora, galas=None):
    """⏱️ ¿Esta corrida lee el staff en Discord? (31/12/2026) Son ~220 pedidos —los miembros de cada servidor y los veredictos—
    y 66 s de cada ciclo, y sólo deciden algo cuando se nomina. Lo leído se acumula en `vistas`, así que alcanza con una
    vez cada `STAFF_CADA_H`. ⚠️ Los primeros 5 días del mes y mientras se nomina una gala, en TODAS: ahí el dato de esta
    corrida es el que sale. Pura si se le pasan las `galas` (`[(nomina, abre), …]`)."""
    et = ahora.astimezone(_et())
    if et.day <= 5:
        return True
    if galas is None:
        galas = []
        for temp in _fechas():
            try:
                galas.append(tiempos_gala(temp)[:2])
            except (KeyError, ValueError, TypeError):
                continue
    if any(a - dt.timedelta(days=1) <= ahora < b for a, b in galas):
        return True
    t = _de_iso(leido)
    return t is None or ahora - t >= dt.timedelta(hours=STAFF_CADA_H)


def correr(aplicar=False, ahora=None, datos=None, votos=None, ajustes=None, niv=None):
    """Una vuelta: «así va» el mes en curso, los nominados del que terminó (si es el día), lo que Dlx sacó, y el cierre.
    Devuelve lo que se guarda. `datos`, `votos`, `ajustes` y `niv` (los Tier) son para el self-check."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    # la corrida de verdad (no la del self-check): sólo ahí se busca el Discord de quien cobra en el padrón
    real = datos is None
    d = leer()
    meses = dict(d.get('meses') or {})
    # 📣👏 lo contado de a poco para la Promo y la Publicación del mes (no en el self-check, que trae sus `datos`)
    vistas = d.get('vistas') or {}
    leido = d.get('staff_leido')
    if datos is None:
        red = not aplicar or toca_staff(leido, ahora)
        try:
            vistas = MO.vistas(vistas, ahora, mes_de, red=red)
            leido = _iso(ahora) if red else leido
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ MES AWARDS: no pude contar promos y felicitaciones (%s)' % str(e)[:60])
        datos = _datos(vistas)
    actual = mes_de(ahora)
    # 📈 así va el mes en curso: la página sólo usa qué mes es (los nominados no se ven hasta que termina); los números,
    # sólo a mano (`main()`), que en el ciclo costaban ~2 s por corrida para nada (pasada del 19/10/2026)
    vivo = {'mes': actual} if actual >= DESDE else None
    if vivo and not aplicar:
        vivo['cats'] = nominados(numeros(actual, *datos))
    # 🗳️ los nominados del mes que terminó, el día 1 desde las 11 AM ET, y hasta que abre se rehacen con lo que sacó Dlx
    prev = anterior(actual)
    if ajustes is None:
        try:
            import multiplicadores as MU
            ajustes = MU.ajustes_dueno()
        except Exception:                                # noqa: BLE001
            ajustes = None
    # 🔴 UN DASHBOARD QUE NO CONTESTA NO ES «DLX NO SACÓ A NADIE» (pasada del 19/10/2026): si no se pudo leer, lo nominado
    # queda como estaba, con lo que ya había sacado
    ajustes_ok = ajustes is not None
    sacar = []
    ms = (ajustes or {}).get('mes_sacar') or {}
    if ms.get('mes') == prev:
        sacar = [str(x) for x in ms.get('quitar') or []]
    if prev >= DESDE and ahora >= en_et(actual, 1, NOMINA_H):
        m = meses.get(prev)
        abre, cierra = en_et(actual, 1, ABRE_H), en_et(actual, 1 + dias_voto(actual), ABRE_H)
        # 🔁 HASTA QUE ABRE, SE RECALCULA EN CADA CORRIDA (pasada del 19/10/2026): las llaves del 31 que se procesan
        # después de las 11 AM del 1 también entran (la madrugada no corre), y lo que Dlx saca entra igual
        if m is None or (ahora < _de_iso(m['abre']) and ajustes_ok):
            # 🏟️ desde `SOLO_SV_DESDE` la Liga no se nomina cada mes: `cats` queda vacío y todo lo que lee los ganadores
            # de la Liga (insignias, Tienda, el muro, la página) no encuentra nada que hacer
            liga = prev < SOLO_SV_DESDE
            noms = nominados(numeros(prev, *datos), sacar) if liga else {}
            meses[prev] = {'nominado': (m or {}).get('nominado') or _iso(ahora), 'abre': _iso(abre), 'cierra': _iso(cierra),
                           'sacar': sacar, 'cats': {c: {'nom': noms[c]} for c, _n, _d in TODAS} if liga else {}}
            if liga:
                print('   🏆 MES AWARDS de %s: nominados (%s)' % (nombre_mes(prev), ', '.join(
                    '%s %d' % (c, len(noms[c])) for c, _n, _d in TODAS)))
            # 🏟️ y los de cada servidor Tier 1. Nunca frena los de la Liga
            try:
                meses[prev]['sv'] = nominar_sv(prev, datos, sacar, niv)
                print('   🏟️ MES AWARDS de cada servidor: %s' % (', '.join(sorted(meses[prev]['sv'])) or 'ninguno con qué votar'))
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ MES AWARDS de cada servidor: %s' % str(e)[:80])
    # 🏆 LA GALA DE CADA TEMPORADA QUE TERMINÓ (Dlx, 17/11/2026: «al finalizar la temporada se haría una de la Liga
    # Global»): las 26 de la Liga con los números de la temporada entera, el día siguiente al cierre (`tiempos_gala()`)
    galas = dict(d.get('galas') or {})
    hinchas = _hinchas_meses(d, datos)
    for temp in sorted(_fechas()):
        try:
            t_nom, t_abre, t_cierra = tiempos_gala(temp)
        except (KeyError, ValueError, TypeError):
            continue
        g = galas.get(temp)
        # una que ya pasó hace mucho y nunca se hizo no se inventa ahora
        if ahora < t_nom or (g is None and ahora > t_cierra) or (g and g.get('cerrado')):
            continue
        if g is None or (ahora < _de_iso(g['abre']) and ajustes_ok):
            dg = _datos_gala(temp, datos, hinchas)
            noms = nominados(numeros(temp, *dg), [])
            galas[temp] = {'nominado': (g or {}).get('nominado') or _iso(ahora), 'abre': _iso(t_abre), 'cierra': _iso(t_cierra),
                           'cats': {c: {'nom': noms[c]} for c, _n, _d in TODAS}}
            print('   🏆 LA GALA DE LA %s: nominados (%s)' % (temp.upper(), ', '.join(
                '%s %d' % (c, len(noms[c])) for c, _n, _d in TODAS if noms[c])))
    for temp, g in sorted(galas.items()):
        c = _de_iso(g.get('cierra'))
        if c and ahora >= c and not g.get('cerrado'):
            if votos is None:
                import encuestas as EN
                votos = EN.leer_votos()
            if votos is None:
                print('   ⚠️ la gala de la %s: no pude leer los votos; se cierra en la corrida siguiente' % temp.upper())
                continue
            galas[temp] = cerrar(temp, g, votos, ahora, did_de=_resolver_did() if real else None)
            print('   🏆 LA GALA DE LA %s: cerrada (%s)' % (temp.upper(), ', '.join(
                '%s %s' % (c2, x.get('gana')) for c2, x in galas[temp]['cats'].items() if x.get('gana'))))
    # 🏁 el cierre
    for mes, m in sorted(meses.items()):
        c = _de_iso(m.get('cierra'))
        if c and ahora >= c and not m.get('cerrado'):
            if votos is None:
                import encuestas as EN
                votos = EN.leer_votos()
            if votos is None:
                print('   ⚠️ MES AWARDS de %s: no pude leer los votos; se cierra en la corrida siguiente' % nombre_mes(mes))
                continue
            meses[mes] = cerrar(mes, m, votos, ahora, did_de=_resolver_did() if real else None)
            print('   🏆 MES AWARDS de %s: cerrado (%s)' % (nombre_mes(mes), ', '.join(
                '%s %s' % (c2, x.get('gana')) for c2, x in meses[mes]['cats'].items() if x.get('gana'))))
    out = {'_leeme': 'Los MES AWARDS: los nominados, los votos al cierre y los ganadores de cada mes. Los escribe '
                     'bot/mes_awards.py (paso 2b8d); los votos los guarda el objeto (bot/avisos.js). `vistas`: las promos '
                     'abiertas y las felicitaciones, contadas de a poco (bot/mes_otros.py).',
           'meses': meses, 'vivo': vivo, 'vistas': vistas, 'galas': galas, 'hinchas': hinchas,
           'staff_leido': leido}
    if aplicar:
        with io.open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return out


# ── lo que sale de los ganadores ────────────────────────────────────────────────────────────────────────────────────
def _orden(cats, base):
    """Las categorías GUARDADAS de un mes, en el orden de `base`, y al final las que ya no están en el catálogo: un mes
    cerrado no pierde un ganador porque después se sacó su categoría (pasada del 19/10/2026)."""
    ks = [c for c, _n, _d in base if c in cats]
    return ks + sorted(c for c in cats if c not in ks)


def ganadores(d=None, con_x=False):
    """`[(mes, cat, opción, la fila del nominado)]` de los meses cerrados (con `con_x`, también lo guardado de la categoría)."""
    d = leer() if d is None else d
    out = []
    for mes, m in sorted((d.get('meses') or {}).items()):
        if not m.get('cerrado'):
            continue
        cats = m.get('cats') or {}
        for cat in _orden(cats, TODAS):
            x = cats.get(cat) or {}
            fila = next((y for y in x.get('nom') or [] if y['op'] == x.get('gana')), None)
            if fila:
                out.append((mes, cat, x['gana'], fila, x) if con_x else (mes, cat, x['gana'], fila))
    return out


def ganadores_sv(d=None, con_x=False):
    """🏟️ `[(mes, sigla, cat, opción, la fila del nominado)]` de los de cada servidor, de los meses cerrados."""
    d = leer() if d is None else d
    out = []
    for mes, m in sorted((d.get('meses') or {}).items()):
        if not m.get('cerrado'):
            continue
        for sv, s in sorted((m.get('sv') or {}).items()):
            cats = s.get('cats') or {}
            for cat in _orden(cats, CATS_SV):
                x = cats.get(cat) or {}
                fila = next((y for y in x.get('nom') or [] if y['op'] == x.get('gana')), None)
                if fila:
                    out.append((mes, sv, cat, x['gana'], fila, x) if con_x else (mes, sv, cat, x['gana'], fila))
                # 🤝 `tambien`: otro ganador agregado a mano después del cierre (Dlx, 01/12/2026, el rapero de octubre en FRZ:
                # «dáselo también a Dynoco», que con los datos corregidos del #533 iba arriba). El de antes NO se saca: ya cobró.
                # Cobra por `premio` (agregarlo ahí con su Discord) y sale en la publicación y en el Salón como uno más
                for op2 in x.get('tambien') or []:
                    f2 = next((y for y in x.get('nom') or [] if y['op'] == op2), None)
                    if f2 and op2 != x.get('gana'):
                        out.append((mes, sv, cat, op2, f2, x) if con_x else (mes, sv, cat, op2, f2))
    return out


def personas(cat, fila):
    """Las personas que se llevan el premio: el rapero, o los dos lados de la batalla. El servidor, nadie. De las doce
    de `mes_otros`, las que dice su `quien` —el organizador del evento, quien comparte la promo…—; los grupos, nadie."""
    if cat in ('rapero', 'revelacion'):
        return [fila['op']]
    if cat == 'batalla':
        return list(fila.get('gente') or [])
    if cat in dict((c, 1) for c, _n, _d in OTRAS) and cat not in MO.GRUPOS:
        return [q for q in fila.get('quien') or [] if q]
    return []


def personas_sv(cat, fila):
    """Las personas que se llevan un premio de un servidor: el rapero o la revelación, los dos lados de la batalla, y
    quien fue el staff."""
    if cat == 'staff':
        return [q for q in fila.get('quien') or [fila.get('op')] if q]
    return personas(cat, fila)


def insignias(d=None):
    """`{persona: {ids}}` para `bot/insignias.py`: `mes_rapero`, `mes_revelacion`, `mes_batalla` y las de las doce
    (`mes_organizador`, `mes_staff`…)."""
    out = {}
    for _mes, cat, _op, fila, x in ganadores(d, con_x=True):
        for q in [p[0] for p in x.get('premio') or []] or personas(cat, fila):
            out.setdefault(q, set()).add('mes_' + cat)
    # 🏟️ y las de cada servidor: una por categoría, «de su servidor» (`mes_sv_rapero`…)
    for _mes, _sv, cat, _op, fila, x in ganadores_sv(d, con_x=True):
        for q in [p[0] for p in x.get('premio') or []] or personas_sv(cat, fila):
            out.setdefault(q, set()).add('mes_sv_' + cat)
    # 🏆 y las de la gala: «de la temporada» (`gala_rapero`…). Los grupos y el servidor, ninguna (como en los meses)
    for _t, cat, _op, fila, x in ganadores_gala(d, con_x=True):
        for q in [p[0] for p in x.get('premio') or []] or personas(cat, fila):
            out.setdefault(q, set()).add('gala_' + cat)
    return out


def tienda(d, dids):
    """`{id: [discord_id, puntos, ms]}`: lo que paga cada premio, para el objeto (como `divisiones.tienda()`)."""
    d = leer() if d is None else d
    # 👥 también los del padrón: el organizador o el jurado que no compite no está en el pool, y cobra igual
    dd = dict(_dids_padron())
    dd.update(dids or {})
    out = {}

    # 🔒 lo congelado al cierre manda (`cerrar()`): quién, su Discord y cuánto. Sin `premio` (un mes cerrado antes de esto),
    # como antes. Si el Discord quedó vacío, se busca ahora: el Hincha trae el suyo en la fila, y va primero
    def filas(cat, fila, x, sv):
        if x.get('premio'):
            return x['premio']
        return [[q, '', _paga(cat, sv)] for q in (personas_sv(cat, fila) if sv else personas(cat, fila))]
    for mes, cat, _op, fila, x in ganadores(d, con_x=True):
        t = _de_iso(((d.get('meses') or {}).get(mes) or {}).get('cerrado'))
        for q, did, paga in filas(cat, fila, x, False):
            did = did or (fila.get('did') if q == fila.get('n') else None) or dd.get(q)
            if did and paga and t:
                out['%s:%s:%s' % (mes, cat, q)] = [str(did), paga, int(t.timestamp() * 1000)]
    # 🏟️ los de cada servidor
    for mes, sv, cat, _op, fila, x in ganadores_sv(d, con_x=True):
        t = _de_iso(((d.get('meses') or {}).get(mes) or {}).get('cerrado'))
        for q, did, paga in filas(cat, fila, x, True):
            did = did or dd.get(q)
            if did and paga and t:
                out['%s:%s:%s:%s' % (mes, sv, cat, q)] = [str(did), paga, int(t.timestamp() * 1000)]
    return out


def _dids_padron():
    """`{nombre de la Lista: discord_id}` del padrón."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            return {x['raw']: str(x['discord_id']) for x in json.load(f) or []
                    if x.get('raw') and str(x.get('discord_id') or '').isdigit()}
    except (OSError, ValueError):
        return {}


def _pct(x):
    """El porcentaje de votos del ganador de una categoría cerrada, o 0 si se decidió por los números."""
    tot = sum((x.get('cuenta') or {}).values()) or int(x.get('total') or 0)
    return round(100.0 * int(x.get('votos') or 0) / tot) if tot and x.get('por') == 'votos' else 0


def muro(d=None):
    """📣 Las publicaciones: un ganador por categoría, cuando cerró: `{tipo: 'mesaward', t, mes, cat, quien, …}`."""
    d = leer() if d is None else d
    out = []
    otras = dict((c, n) for c, n, _d in OTRAS)
    juntas = {}
    for mes, cat, op, fila in ganadores(d):
        x = ((d.get('meses') or {}).get(mes) or {}).get('cats', {}).get(cat) or {}
        # 🏆 las doce, en UNA publicación por mes: doce seguidas taparían todo el muro
        if cat in otras:
            j = juntas.setdefault(mes, {'tipo': 'mesaward', 't': ((d.get('meses') or {}).get(mes) or {}).get('cerrado'),
                                        'mes': mes, 'cat': 'otras', 'quien': [], 'lista': []})
            j['lista'].append([cat, otras[cat], fila.get('n') or op, _pct(x)])
            for q in personas(cat, fila):
                if q not in j['quien']:
                    j['quien'].append(q)
            continue
        y = {'tipo': 'mesaward', 't': ((d.get('meses') or {}).get(mes) or {}).get('cerrado'), 'mes': mes, 'cat': cat,
             'quien': personas(cat, fila) or [fila.get('n') or op], 'n': fila.get('n') or op, 'votos': x.get('votos') or 0,
             'por': x.get('por') or '', 'pct': _pct(x), 'total': x.get('total') or 0}
        if cat == 'servidor':
            y['sv'] = op
        if cat == 'batalla':
            y['vid'], y['sv'] = op, fila.get('sv') or ''
        out.append(y)
    for j in juntas.values():
        j['quien'] = j['quien'][:12]
        j['n'] = '%d ganadores' % len(j['lista'])
        out.append(j)
    # 🏟️ los de cada servidor: UNA publicación por servidor y mes, con sus ganadores
    nom_sv = dict((c, n) for c, n, _d in CATS_SV)
    por_sv = {}
    for mes, sv, cat, op, fila in ganadores_sv(d):
        m = (d.get('meses') or {}).get(mes) or {}
        x = (((m.get('sv') or {}).get(sv) or {}).get('cats') or {}).get(cat) or {}
        j = por_sv.setdefault((mes, sv), {'tipo': 'mesaward', 't': m.get('cerrado'), 'mes': mes, 'cat': 'sv:' + sv, 'sv': sv,
                                          'quien': [], 'lista': []})
        j['lista'].append([cat, nom_sv[cat], fila.get('n') or op, _pct(x)])
        for q in personas_sv(cat, fila):
            if q not in j['quien']:
                j['quien'].append(q)
    for j in por_sv.values():
        j['quien'] = j['quien'][:12]
        j['n'] = '%d ganadores' % len(j['lista'])
        out.append(j)
    # 🏆 la gala: como un mes de la Liga (una por cada principal y una con las demás), con `gala` y `mes` = la temporada
    juntas_g = {}
    for temp, cat, op, fila in ganadores_gala(d):
        g = (d.get('galas') or {}).get(temp) or {}
        x = (g.get('cats') or {}).get(cat) or {}
        if cat in otras:
            j = juntas_g.setdefault(temp, {'tipo': 'mesaward', 'gala': True, 't': g.get('cerrado'), 'mes': temp, 'cat': 'otras',
                                           'quien': [], 'lista': []})
            j['lista'].append([cat, otras[cat].replace(' del mes', ' de la temporada'), fila.get('n') or op, _pct(x)])
            for q in personas(cat, fila):
                if q not in j['quien']:
                    j['quien'].append(q)
            continue
        y = {'tipo': 'mesaward', 'gala': True, 't': g.get('cerrado'), 'mes': temp, 'cat': cat,
             'quien': personas(cat, fila) or [fila.get('n') or op], 'n': fila.get('n') or op, 'votos': x.get('votos') or 0,
             'por': x.get('por') or '', 'pct': _pct(x), 'total': x.get('total') or 0}
        if cat == 'servidor':
            y['sv'] = op
        if cat == 'batalla':
            y['vid'], y['sv'] = op, fila.get('sv') or ''
        out.append(y)
    for j in juntas_g.values():
        j['quien'] = j['quien'][:12]
        j['n'] = '%d ganadores' % len(j['lista'])
        out.append(j)
    return out


def _sin_did(m):
    """El mes sin los Discord IDs de los nominados (los del Hincha): a la página no van."""
    limpia = lambda cats: {c: dict(x, nom=[{a: b for a, b in y.items() if a != 'did'} for y in x.get('nom') or []])  # noqa: E731
                           for c, x in (cats or {}).items()}
    # 🔴 sin `sacar` (a quién sacó Dlx no es público: pasada del 19/10/2026) y sin el `premio` congelado (lleva Discord IDs)
    out = dict(m, cats={c: {a: b for a, b in x.items() if a != 'premio'} for c, x in limpia(m.get('cats')).items()})
    out.pop('sacar', None)
    # 🏟️ los de cada servidor, sin `juegan` (quién vota no va a la página: su lista de Discord IDs vive en KV)
    if m.get('sv'):
        out['sv'] = {sv: {'cats': {c: {a: b for a, b in x.items() if a != 'premio'} for c, x in limpia(s.get('cats')).items()}}
                     for sv, s in m['sv'].items()}
    return out


def figuras_semana(mu=None):
    """🥇 La figura y la revelación de cada semana cerrada, de la más nueva a la más vieja: `[[fin, figura, pts, revelación,
    pts], …]` (`''` y `0` la semana que no hubo). Para «Figuras y revelaciones» del Salón.

    ⚠️ SALEN DE LOS PREMIOS DE LA SEMANA (`datos/multiplicadores.json`) Y NO DE LAS INSIGNIAS, que se guardan una vez por
    persona: armado con las insignias, el Salón nuevo decía que la semana del 02/11/2026 no había tenido figura, y era
    Makmah, que ya la tenía del 26/10 (la crítica de la tanda 2 del remake)."""
    if mu is None:
        import multiplicadores as MU
        mu = MU.leer()
    out = []
    for s in reversed(mu.get('semanas') or []):
        ps = s.get('premios_semana') or {}
        f, r = ps.get('figura') or ['', 0], ps.get('revelacion') or ['', 0]
        if f[0] or r[0]:
            out.append([s.get('fin') or '', f[0], int(f[1] or 0), r[0], int(r[1] or 0)])
    return out


def para_web(d=None, ahora=None, mu=None):
    """Lo que lee la página en el Salón de la fama (`/api/salon`): las categorías, el mes que se vota o se nomina, cómo
    va el mes en curso, los ganadores de antes y las figuras de cada semana (`figuras_semana()`)."""
    d = leer() if d is None else d
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    meses = d.get('meses') or {}
    abierto = None
    for mes, m in sorted(meses.items()):
        if not m.get('cerrado'):
            abierto = dict(_sin_did(m), mes=mes, nombre=nombre_mes(mes), votando=bool(_de_iso(m['abre']) and _de_iso(m['abre']) <= ahora))
    hist = [dict(_sin_did(m), mes=mes, nombre=nombre_mes(mes)) for mes, m in sorted(meses.items(), reverse=True) if m.get('cerrado')]
    viv = d.get('vivo')
    if viv:
        # 🤫 sin los nominados: mientras el mes corre no se ve quién va primero (Dlx, 18/10/2026, «hasta que termine el
        # mes»). Viaja sólo qué mes es y cuándo se vota
        viv = {'mes': viv['mes'], 'nombre': nombre_mes(viv['mes']), 'vota': _iso(en_et(siguiente(viv['mes']), 1, ABRE_H))}
    # `cats`: [clave, nombre, de qué, 0 a la vista · 1 detrás de «Ver las demás nominaciones» · 2 en el bloque del staff]
    # `sello` y no `t`: la hora cambia en cada corrida, y `subir_web._sin_sello()` sólo saca `sello` al comparar. Con `t`,
    # `web:salon` se escribía en KV en cada corrida, ~40 de las 1.000 escrituras del día (revisión del 17/11/2026)
    return {'sello': _iso(ahora), 'cats': [list(c) + [0] for c in CATS] + [list(c) + [2 if c[0] in MO.STAFF else 1] for c in OTRAS],
            'cats_sv': [list(c) for c in CATS_SV], 'premio': dict(PREMIO, otra=MO.PREMIO_OTRA), 'premio_sv': dict(PREMIO_SV),
            'abierto': abierto, 'vivo': viv, 'hist': hist[:24], 'semanas': figuras_semana(mu),
            'sv_desde': SOLO_SV_DESDE, 'gala': gala(d, ahora), 'drop_sv': dict(DROP_SV), 'campeones': _campeones(), 'escalera': _escalera()}


def _campeones():
    """🏛️ Los campeones de cada evento para la pestaña «Campeones» del Salón (bot/muro_campeones.py: los mismos números que el
    canal 〢🏛️〉salón-de-la-fama de DRA, Dlx 29/11/2026: «que la página también esté mezclada con eso»). None si no se puede."""
    try:
        import muro_campeones as MC
        L = json.load(io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8'))
        try:
            R = json.load(io.open(os.path.join(BASE, 'datos', 't1_resultados.json'), encoding='utf-8'))
        except Exception:                                # noqa: BLE001
            R = None
        try:
            canal = (json.load(io.open(os.path.join(BASE, 'datos', 'muro_campeones.json'), encoding='utf-8')) or {}).get('canal') or ''
        except Exception:                                # noqa: BLE001
            canal = ''
        return MC.para_web(L, R, canal)
    except Exception:                                    # noqa: BLE001
        return None


def _escalera():
    """🪜 La escalera de podios para el Salón (bot/escalera.py): los escalones con cuántos hay y los de arriba. None si no se puede."""
    try:
        import escalera as ESC
        return ESC.para_web(ESC.de_hoy())
    except Exception:                                    # noqa: BLE001
        return None


def gala(d=None, ahora=None):
    """🏆 La gala que toca mostrar: la de la temporada en curso o, si ya se nominó, la última, con su estado —
    `{temp, nominados, abre?, cierra?, votando?, cats?, cerrado?, drop}`—; None si no hay fechas. Sin los Discord IDs ni
    `premio` (`_sin_did()`)."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    galas = ((d or {}).get('galas') or {})
    try:
        from comun import temporada as T
        actual = T.ACTUAL
    except Exception:                                    # noqa: BLE001
        actual = ''
    # la última nominada, si todavía no pasó un mes de su cierre; si no, la de la temporada en curso
    temp = next((t for t in sorted(galas, reverse=True)
                 if _de_iso(galas[t].get('cierra')) and ahora < _de_iso(galas[t]['cierra']) + dt.timedelta(days=30)), actual)
    if not temp or temp not in _fechas():
        return None
    # 📅 cuándo se vota viaja desde antes de los nominados: sin eso la página no puede decir hasta cuándo
    t_nom, t_abre, t_cierra = tiempos_gala(temp)
    out = {'temp': temp.upper(), 'nombre': nombre_mes(temp), 'nominados': _iso(t_nom), 'abre': _iso(t_abre), 'cierra': _iso(t_cierra),
           'drop': dict(DROP_GALA)}
    g = galas.get(temp)
    if g:
        out.update(_sin_did(g))
        out['votando'] = bool(_de_iso(g.get('abre')) and _de_iso(g['abre']) <= ahora and not g.get('cerrado'))
    return out


# ── self-check ───────────────────────────────────────────────────────────────────────────────────────────────────────
def _self_check():
    print('\n══ LOS MES AWARDS ══\n')
    mal = 0

    def ok(c, q, extra=''):
        nonlocal mal
        mal += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, ('  ' + extra) if extra and not c else ''))

    utc = dt.timezone.utc
    # ⏱️ el staff de Discord: cada 6 h; siempre los días 1 a 5 (hora del este), en la gala y si nunca se leyó
    _t = lambda d, h=15, m=1: dt.datetime(2027, m, d, h, tzinfo=utc)
    _g = [(_t(20), _t(20, 23))]
    # 🎬 la batalla es del servidor donde se rapeó, no de nuestro canal (31/12/2026)
    _k = lambda n: re.sub(r'[^a-z0-9]', '', str(n).lower())                       # noqa: E731
    _rg = {'1': {'dia': '2026-12-10', 'sv': 'FFA', 'nombre': '- COPA -', 'rondas': [{'b': [[['Ana', 'Bea'], 'Ana', '']]}]},
           '2': {'dia': '2026-12-12', 'sv': 'CH', 'nombre': '(sin titulo)', 'rondas': [{'b': [[['Ana, Cid', 'Bea, Dan'], '', '']]}]},
           '3': {'dia': '2026-12-11', 'sv': 'CH', 'nombre': 'OTRA', 'rondas': [{'b': [[['Bea', 'Eva'], '', '']]}]},
           '4': {'dia': '2026-12-12', 'sv': 'FFA', 'nombre': 'MÁS', 'rondas': [{'b': [[['Eva', 'Bea'], '', '']]}]}}
    _vs = {'a': ['¿QUÉ DIJO? 🔥 | Ana vs Bea #rap #freestyle', 'DRA', ['Ana'], '2026-12-13T03:00:00Z', 9],
           'b': ['Ana y Cid vs Bea y Dan · Final · COPA #rap', 'DRA', [], '2026-12-13T03:00:00Z', 8],
           'c': ['ANIMADO | Viejo vs Otro #rap', 'DRA', [], '2026-12-13T03:00:00Z', 99],
           'd': ['Eva vs Bea', 'DRA', [], '2026-12-13T03:00:00Z', 7], 'e': ['X vs Y - Final | Liga', 'FRZ', [], '2026-12-13T03:00:00Z', 7],
           'f': ['Ana vs Bea', 'DRA', [], '2026-12-09T03:00:00Z', 7]}
    _o = donde_se_rapeo(_vs, _rg, _k)
    ok(_o['a'][:2] == ['Ana vs Bea · COPA', 'FFA'] and _o['a'][2:] == _vs['a'][2:] and _o['b'][:2] == ['Ana y Cid vs Bea y Dan', 'CH']
       and _o['e'] == _vs['e'], 'un short de nuestro canal es del servidor donde se rapeó; los de los socios no se tocan')
    ok(sorted(_o) == ['a', 'b', 'e'], 'sin llave donde se cruzaron (un animado viejo, un video anterior al evento) o con dos servidores posibles, no se nomina')
    ok(donde_se_rapeo(_vs, _rg, _k, [{'nombres': ['Bea', 'Eva'], 'dia': '2026-12-11', 'll': 3}])['d'][1] == 'CH',
       'y si el archivo del robot dice de qué llave salió, es de ésa')
    ok([toca_staff(x, a, g) for x, a, g in (
        (_iso(_t(12, 10)), _t(12), []), (_iso(_t(12, 8)), _t(12), []), (None, _t(12), []), (_iso(_t(1, 14)), _t(1), []),
        (_iso(_t(5, 14)), _t(5), []), (_iso(_t(1, 3)), _t(1, 4), []), (_iso(_t(20, 14)), _t(20), _g), (_iso(_t(19, 14)), _t(19), _g),
        (_iso(_t(20, 22)), _t(20, 23), _g))] == [False, True, True, True, True, False, True, True, False],
       'el staff se lee en Discord cada %d h, y en cada corrida cuando se nomina' % STAFF_CADA_H)
    ok(periodo('2026-10') == (dt.datetime(2026, 10, 1, 4, tzinfo=utc), dt.datetime(2026, 11, 1, 4, tzinfo=utc))
       and mes_de(dt.datetime(2026, 11, 1, 3, 59, tzinfo=utc)) == '2026-10' and siguiente('2026-12') == '2027-01'
       and anterior('2027-01') == '2026-12',
       'el mes va en hora del este: el 1/11 a las 3:59 UTC todavía es octubre')
    ev = [(1, 'FFA', dt.datetime(2026, 10, 5, 20, tzinfo=utc), [['Ana', 'Campeón', 10000], ['Bea', 'Subcampeón', 7500],
                                                              ['Fuera', 'Semifinal', 5000]], 'COPA'),
          (2, 'SR', dt.datetime(2026, 10, 20, 20, tzinfo=utc), [['Bea', 'Campeón', 10000], ['Cid', 'Cuartos', 2500]], 'X'),
          (3, 'SR', dt.datetime(2026, 9, 20, 20, tzinfo=utc), [['Cid', 'Campeón', 99999]], 'VIEJO')]
    fx = lambda sv, t, n, q: 2 if n == 2 else 1  # noqa: E731
    vistos = {'cid': ['2026-10-20T20:00:00Z', 'SR'], 'ana': ['2026-09-01T00:00:00Z', 'FFA']}
    vids = {'v1': ['ANA vs BEA', 'FFA', ['Ana', 'Bea'], '2026-10-06T00:00:00Z', 300],
            'v2': ['CID vs X', 'SR', ['Cid'], '2026-10-21T00:00:00Z', 900], 'v3': ['viejo', 'SR', ['Cid'], '2026-09-01T00:00:00Z', 5000]}
    nums = numeros('2026-10', ev, fx, vistos, {'fuera'}, vids, {'FFA': 'Freestyle For All', 'SR': 'Snake Rap'},
                   lambda n: n.lower())
    ok([x['op'] for x in nums['rapero']] == ['Bea', 'Ana', 'Cid'] and nums['rapero'][0]['pts'] == 27500
       and nums['rapero'][0]['oro'] == 1,
       'rapero del mes: los puntos del mes con lo que multiplica (Bea 7.500 + 10.000 ×2), sin lo de septiembre ni al de '
       'fuera de concurso', str(nums['rapero']))
    ok([x['op'] for x in nums['revelacion']] == ['Cid'], 'revelación: sólo los que debutaron ese mes')
    ok([x['op'] for x in nums['batalla']] == ['v2', 'v1'], 'batalla: los videos del mes, por vistas')
    ok([x['op'] for x in nums['servidor']] == ['FFA', 'SR'] and nums['servidor'][0]['gente'] == 3,
       'servidor: el que más gente movió')
    ok([x['op'] for x in nominados(nums, ['rapero:Bea'])['rapero']] == ['Ana', 'Cid'],
       'lo que saca Dlx no entra, y entra el que sigue')
    datos = (ev, fx, vistos, {'fuera'}, vids, {}, lambda n: n.lower())
    t1 = dt.datetime(2026, 11, 1, 14, tzinfo=utc)          # 10 AM ET: todavía no
    import tempfile
    global SALIDA
    viejo, SALIDA = SALIDA, os.path.join(tempfile.mkdtemp(), 'mes.json')
    try:
        niv = {'FFA': 1, 'SR': 3}                           # SR como Tier 3: no tiene los suyos (el 2 sí, desde el 19/11)
        r = correr(aplicar=True, ahora=t1, datos=datos, votos={}, ajustes={}, niv=niv)
        ok('2026-10' not in r['meses'] and r['vivo']['mes'] == '2026-11', 'antes de las 11 AM ET del día 1 no hay nominados')
        t2 = dt.datetime(2026, 11, 1, 16, tzinfo=utc)      # 11 AM ET
        r = correr(aplicar=True, ahora=t2, datos=datos, votos={}, ajustes={'mes_sacar': {'mes': '2026-10', 'quitar': ['rapero:Cid']}},
                   niv=niv)
        m = r['meses']['2026-10']
        ok([x['op'] for x in m['cats']['rapero']['nom']] == ['Bea', 'Ana'] and m['abre'] == '2026-11-01T23:00:00Z'
           and m['cierra'] == '2026-11-04T23:00:00Z',
           'a las 11 AM ET salen los nominados (sin el que sacó Dlx); abre a las 6 PM y cierra a los tres días (el 1/11 '
           'ya es horario de invierno: 6 PM ET son las 23 UTC)', str((m['abre'], m['cierra'])))
        ee = encuestas(dt.datetime(2026, 11, 2, tzinfo=utc), r)
        ok(not encuestas(t2, r) and [e['id'] for e in ee if 'sv' not in e]
           == ['mes:2026-10:rapero', 'mes:2026-10:batalla', 'mes:2026-10:servidor'],
           'se vota desde que abre, y sólo lo que tiene dos nominados o más (la revelación tiene uno)')
        # 🏟️ los de cada servidor Tier 1
        msv = r['meses']['2026-10'].get('sv') or {}
        ok(list(msv) == ['FFA'] and [x['op'] for x in msv['FFA']['cats']['rapero']['nom']] == ['Ana', 'Bea']
           and msv['FFA']['juegan'] == ['Ana', 'Bea', 'Fuera'] and 'revelacion' not in msv['FFA']['cats'],
           'cada servidor Tier 1 o 2 con los suyos: FFA con su rapero (sin el de fuera de concurso, que sí vota); SR, de Tier 3, no',
           str(msv))
        esv = [e for e in ee if e.get('sv')]
        ok([e['id'] for e in esv] == ['mes:2026-10:FFA:rapero'] and esv[0]['op'] == ['Ana', 'Bea'],
           'su encuesta lleva el servidor en el id y en `sv`', str(esv))
        vt = votantes(esv, r, dids={'Ana': '11', 'Fuera': '33', 'Cid': '44'}, clave=lambda n: n.lower())
        ok(vt == {'mes:2026-10:FFA:rapero': ['11', '33']},
           'votan sólo los que jugaron ahí ese mes y tienen su Discord (Cid jugó en SR: no vota la de FFA)', str(vt))
        w0 = para_web(r, dt.datetime(2026, 11, 2, tzinfo=utc))
        ok(w0['abierto']['sv']['FFA']['cats']['rapero']['nom'][0]['op'] == 'Ana' and 'juegan' not in json.dumps(w0)
           and [c[0] for c in w0['cats_sv']] == ['rapero', 'revelacion', 'batalla', 'staff'],
           'la página recibe los de cada servidor, sin la lista de quién vota')
        t3 = dt.datetime(2026, 11, 5, tzinfo=utc)
        r = correr(aplicar=True, ahora=t3, datos=datos, votos={'mes:2026-10:rapero': {'Ana': 5, 'Bea': 2},
                                                             'mes:2026-10:FFA:rapero': {'Bea': 4, 'Ana': 1}}, ajustes={}, niv=niv)
        c = r['meses']['2026-10']['cats']
        ok(c['rapero']['gana'] == 'Ana' and c['rapero']['por'] == 'votos' and c['batalla']['gana'] == 'v2'
           and c['batalla']['por'] == 'numeros',
           'al cierre gana el más votado; con menos de 3 votos, el primero de los números')
        ok(c['rapero'].get('cuenta') == {'Ana': 5, 'Bea': 2} and _pct(c['rapero']) == 71 and _pct(c['batalla']) == 0,
           'al cierre se guardan los votos de cada nominado: el ganador con su porcentaje (5 de 7 = 71 %)', str(c['rapero']))
        ok(insignias(r) == {'Ana': {'mes_rapero', 'mes_sv_batalla'}, 'Cid': {'mes_revelacion', 'mes_batalla'},
                            'Bea': {'mes_sv_rapero', 'mes_sv_batalla'}},
           'las insignias: el rapero, la revelación y los dos lados de la batalla (el servidor no); y las de FFA: su rapero, '
           'que ganó Bea con sus votos, y su batalla, la única nominada (como la revelación de la Liga)', str(insignias(r)))
        sv1 = r['meses']['2026-10']['sv']['FFA']['cats']['rapero']
        ok(sv1['gana'] == 'Bea' and sv1['por'] == 'votos' and sv1['cuenta'] == {'Bea': 4, 'Ana': 1},
           'el de cada servidor cierra con sus votos (`mes:<mes>:<SV>:<cat>`)', str(sv1))
        tt = tienda(r, {'Ana': '111', 'Cid': '222'})
        ok(tt.get('2026-10:rapero:Ana', [0, 0])[:2] == ['111', 3000] and tt.get('2026-10:batalla:Cid', [0, 0])[1] == 1500
           and len([k for k in tt if k.count(':') == 2]) == 3, 'la Tienda: cada premio una vez, a quien tiene su Discord', str(tt))
        w = para_web(r, t3)
        mu = muro(r)
        ok(not w['abierto'] and w['hist'][0]['mes'] == '2026-10' and len(mu) == 5
           and [x for x in mu if x['cat'] == 'sv:FFA'][0]['lista'] == [['rapero', 'Rapero del mes', 'Bea', 80],
                                                                       ['batalla', 'Batalla del mes', 'ANA vs BEA', 0]],
           'cerrado: va al historial y al muro, con UNA publicación por servidor', str(mu))
        tsv = {k: v[:2] for k, v in tienda(r, {'Bea': '222', 'Ana': '111'}).items() if ':FFA:' in k}
        ok(tsv == {'2026-10:FFA:rapero:Bea': ['222', 1000], '2026-10:FFA:batalla:Ana': ['111', 1000],
                   '2026-10:FFA:batalla:Bea': ['222', 1000]},
           'los de cada servidor cobran 1.000 (la batalla, a cada lado), una vez cada uno', str(tsv))
        ok(len(w['cats']) == 4 + len(OTRAS) == 26 and w['cats'][4][3] == 1 and w['cats'][0][3] == 0 and w['premio']['otra'] == 1000
           and [c[0] for c in w['cats'] if c[3] == 2] == ['jurado', 'host', 'dj'],
           'la página recibe las veintitrés: cuáles van detrás del botón y cuáles en el bloque del staff')
        # 🏆 una de las doce: el organizador gana, cobra 1.000 y sale en UNA publicación con las demás
        r2 = dict(r)
        r2['meses'] = {'2026-10': dict(r['meses']['2026-10'])}
        r2['meses']['2026-10']['cats'] = dict(r2['meses']['2026-10']['cats'],
                                              organizador={'nom': [{'op': 'Velatz', 'n': 'Velatz', 'quien': ['Velatz']}], 'gana': 'Velatz'},
                                              crew={'nom': [{'op': 'LDA', 'n': 'LDA', 'quien': []}], 'gana': 'LDA'})
        tt2 = tienda(r2, {'Velatz': '333'})
        mm = [x for x in muro(r2) if x.get('cat') == 'otras']
        ok(tt2.get('2026-10:organizador:Velatz', [0, 0])[1] == 1000 and 'mes_organizador' in insignias(r2).get('Velatz', set())
           and not [k for k in tt2 if ':crew:' in k],
           'el ganador de una de las doce: insignia y 1.000 PdT; el de un grupo, nada (como el servidor)', str(tt2))
        ok(len(mm) == 1 and [y[0] for y in mm[0]['lista']] == ['organizador', 'crew'] and mm[0]['quien'] == ['Velatz'],
           'las doce salen en una sola publicación del mes', str(mm))
        # 🔒 la pasada del 19/10/2026: lo pagado queda congelado al cierre
        r3 = correr(aplicar=True, ahora=dt.datetime(2026, 11, 5, 1, tzinfo=utc), datos=datos, votos={}, ajustes={}, niv=niv)
        ok(r3['meses']['2026-10']['sv']['FFA']['cats']['rapero']['premio'] == [['Bea', '', 1000]],
           'al cierre se congela quién cobra y cuánto', str(r3['meses']['2026-10']['sv']['FFA']['cats']['rapero'].get('premio')))
        viejo_p = PREMIO_SV['rapero']
        PREMIO_SV['rapero'] = 9999
        try:
            t9 = tienda(r3, {'Bea': '222'})
        finally:
            PREMIO_SV['rapero'] = viejo_p
        ok(t9.get('2026-10:FFA:rapero:Bea', [0, 0])[1] == 1000, 'cambiar un premio después no cambia lo ya pagado', str(t9))
        w9 = json.dumps(para_web(r3, dt.datetime(2026, 11, 5, 2, tzinfo=utc)))
        ok('"sacar"' not in w9 and '"premio": [[' not in w9, 'la página no recibe a quién sacó Dlx ni el premio congelado (con Discord)', w9[:300])
        # 🔴 un Dashboard que no contesta no deshace lo que Dlx sacó
        import multiplicadores as _MU
        viejo_a = _MU.ajustes_dueno
        _MU.ajustes_dueno = lambda *a, **k: None
        try:
            SALIDA2 = SALIDA
            io.open(SALIDA2, 'w', encoding='utf-8').write(json.dumps({'meses': {}}))
            correr(aplicar=True, ahora=dt.datetime(2026, 11, 1, 16, tzinfo=utc), datos=datos, votos={},
                   ajustes={'mes_sacar': {'mes': '2026-10', 'quitar': ['rapero:Cid']}}, niv=niv)
            r5 = correr(aplicar=True, ahora=dt.datetime(2026, 11, 1, 17, tzinfo=utc), datos=datos, votos={}, ajustes=None, niv=niv)
        finally:
            _MU.ajustes_dueno = viejo_a
        ok('Cid' not in [x['op'] for x in r5['meses']['2026-10']['cats']['rapero']['nom']] and r5['meses']['2026-10']['sacar'] == ['rapero:Cid'],
           'si el Dashboard no contesta, lo que Dlx sacó sigue afuera', str(r5['meses']['2026-10']['cats']['rapero']['nom']))
        # 🏟️ desde noviembre, sólo los servidores (17/11/2026): los mismos eventos, corridos a noviembre
        ev11 = [(n, sv, t.replace(month=11) if t.month == 10 else t, f, x) for n, sv, t, f, x in ev]
        vids11 = {k: [v[0], v[1], v[2], v[3].replace('2026-10', '2026-11'), v[4]] for k, v in vids.items()}
        datos11 = (ev11, fx, vistos, {'fuera'}, vids11, {}, lambda n: n.lower())
        io.open(SALIDA, 'w', encoding='utf-8').write(json.dumps({'meses': {}}))
        r6 = correr(aplicar=True, ahora=dt.datetime(2026, 12, 1, 17, tzinfo=utc), datos=datos11, votos={}, ajustes={}, niv=niv)
        m6 = r6['meses'].get('2026-11') or {}
        e6 = encuestas(dt.datetime(2026, 12, 2, tzinfo=utc), r6)
        w6 = para_web(r6, dt.datetime(2026, 12, 2, tzinfo=utc))
        ok(m6.get('cats') == {} and list(m6.get('sv') or {}) == ['FFA'] and [e['id'] for e in e6] == ['mes:2026-11:FFA:rapero']
           and m6['abre'] == '2026-12-01T23:00:00Z' and w6['sv_desde'] == '2026-11' and not muro(r6),
           'desde noviembre se nomina sólo por servidor: la Liga no tiene nominados ni encuestas', str((m6.get('cats'), e6)))
        ok((w6.get('gala') or {}).get('temp') == 'T1' and w6['gala']['nominados'] == '2027-01-04T16:00:00Z'
           and w6['gala']['abre'] == '2027-01-04T23:00:00Z' and w6['gala']['cierra'] == '2027-01-10T23:00:00Z' and 'votando' not in w6['gala'],
           'la gala de la T1: los nominados el 4/1 a las 11 AM ET, y desde ya hasta cuándo se vota (el 10/1 a las 6 PM)', str(w6.get('gala')))
        r7 = correr(aplicar=True, ahora=dt.datetime(2026, 12, 5, tzinfo=utc), datos=datos11,
                    votos={'mes:2026-11:FFA:rapero': {'Bea': 4, 'Ana': 1}}, ajustes={}, niv=niv)
        p7 = r7['meses']['2026-11']['sv']['FFA']['cats']['rapero'].get('premio')
        ok(p7 == [['Bea', '', 0]] and not [k for k in tienda(r7, {'Bea': '222'}) if k.startswith('2026-11')]
           and para_web(r7)['drop_sv']['rapero'] == 'nido',
           'desde noviembre los de cada servidor no pagan Puntos: se pagan en drops (un Nido el Rapero)', str(p7))
        # 🏆 la gala de la T1 (17/11/2026): el 4/1, con los números de toda la temporada
        io.open(SALIDA, 'w', encoding='utf-8').write(json.dumps({'meses': {}}))
        datosg = (ev + ev11, fx, vistos, {'fuera'}, dict(vids, **{'w' + k: v for k, v in vids11.items()}), {}, lambda n: n.lower())
        r8 = correr(aplicar=True, ahora=dt.datetime(2027, 1, 4, 15, tzinfo=utc), datos=datosg, votos={}, ajustes={}, niv=niv)
        r9 = correr(aplicar=True, ahora=dt.datetime(2027, 1, 4, 17, tzinfo=utc), datos=datosg, votos={}, ajustes={}, niv=niv)
        g9 = (r9.get('galas') or {}).get('t1') or {}
        e9 = encuestas(dt.datetime(2027, 1, 5, tzinfo=utc), r9)
        w9g = para_web(r9, dt.datetime(2027, 1, 5, tzinfo=utc))['gala']
        ok(not (r8.get('galas') or {}) and [x['op'] for x in g9['cats']['rapero']['nom']] == ['Bea', 'Ana', 'Cid']
           and g9['cats']['rapero']['nom'][0]['pts'] == 55000 and g9['abre'] == '2027-01-04T23:00:00Z'
           and g9['cierra'] == '2027-01-10T23:00:00Z' and 'mes:t1:rapero' in [e['id'] for e in e9]
           and not [e for e in e9 if e['id'].startswith('mes:t1') and e.get('sv')] and w9g['votando'] and w9g['temp'] == 'T1',
           'la gala de la T1: nominados el 4/1 a las 11 AM ET con los números de toda la temporada (octubre y noviembre '
           'sumados), se vota del 4 al 10 y la vota cualquiera (sin `sv`)', str((g9.get('cats', {}).get('rapero'), w9g.get('votando'))))
        # 🎄 en enero de 2027 los de cada servidor también cierran el 10, y el 5 no se cerró nada
        m9 = (r9.get('meses') or {}).get('2026-12') or {}
        r5 = correr(aplicar=True, ahora=dt.datetime(2027, 1, 5, tzinfo=utc), datos=datosg,
                    votos={'mes:t1:rapero': {'Ana': 5, 'Bea': 1}}, ajustes={}, niv=niv)
        ok(m9.get('abre') == '2027-01-01T23:00:00Z' and m9.get('cierra') == '2027-01-10T23:00:00Z'
           and not r5['galas']['t1'].get('cerrado') and not r5['meses']['2026-12'].get('cerrado')
           and dias_voto('2027-01') == 9 and dias_voto('2027-03') == DIAS_VOTO == 3,
           'en enero de 2027 los de cada servidor se votan del 1 al 10, y la gala cierra ese mismo día; los demás meses, tres días',
           str((m9.get('abre'), m9.get('cierra'))))
        r10 = correr(aplicar=True, ahora=dt.datetime(2027, 1, 11, tzinfo=utc), datos=datosg,
                     votos={'mes:t1:rapero': {'Ana': 5, 'Bea': 1}}, ajustes={}, niv=niv)
        g10 = r10['galas']['t1']
        mg = [x for x in muro(r10) if x.get('gala')]
        ok(g10.get('cerrado') and g10['cats']['rapero']['gana'] == 'Ana' and g10['cats']['rapero']['premio'] == [['Ana', '', 0]]
           and 'gala_rapero' in insignias(r10).get('Ana', set()) and not [k for k in tienda(r10, {'Ana': '1'}) if 't1' in k]
           and [x['cat'] for x in mg if x['cat'] == 'rapero'] == ['rapero'] and mg[0]['mes'] == 't1',
           'la gala cierra: gana el más votado, no paga Puntos (se paga en drops), da la insignia «de la temporada» y sale '
           'en Publicaciones', str((g10['cats']['rapero'], mg[:1])))
    finally:
        SALIDA = viejo
    # 🥇 las figuras salen de los premios de cada semana: quien repite, sale las dos veces (con las insignias, no)
    fs = figuras_semana({'semanas': [
        {'fin': '2026-10-26T15:00:00+00:00', 'premios_semana': {'figura': ['Makmah', 90000], 'revelacion': ['Matuk', 20000]}},
        {'fin': '2026-11-02T16:00:00+00:00', 'premios_semana': {'figura': ['Makmah', 175125], 'revelacion': ['Ezze', 30000]}},
        {'fin': '2026-11-09T16:00:00+00:00'}]})
    ok([f[1] for f in fs] == ['Makmah', 'Makmah'] and fs[0][0].startswith('2026-11-02') and fs[0][3] == 'Ezze',
       'las figuras de cada semana, de la más nueva a la más vieja, con quien repite', str(fs))
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return 1 if _self_check() else 0
    print('\n══ LOS MES AWARDS ══\n')
    r = correr(aplicar='--aplicar' in sys.argv)
    v = r.get('vivo')
    # 🔴 `vivo` ya no trae `cats` (desde el 18/10, «hasta que termine el mes»): `v['cats']` tumbaba el paso ANTES de subir el
    # Salón, y la página se quedó con lo del 19/10 —sin los nominados ni la votación de octubre— hasta el 02/11/2026
    if v and v.get('cats'):
        print('   📈 así va %s:' % nombre_mes(v['mes']))
        for c, n, _de in CATS:
            print('      %-18s %s' % (n, ', '.join(str(x.get('n'))[:24] for x in v['cats'].get(c) or [])))
    if '--aplicar' in sys.argv:
        try:
            import subir_web as SW
            ok = SW.subir(para_web(r), solo_si_cambio=True, clave=CLAVE_WEB)
            print('   %s' % ('✓ el Salón: igual' if ok is None else '✅ el Salón: subido (%s)' % CLAVE_WEB if ok else '⚠️ el Salón no se pudo subir'))
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ el Salón no se pudo subir: %s' % str(e)[:80])
    else:
        print('   (simulacro: no escribí nada — `--aplicar`)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
