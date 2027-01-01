# -*- coding: utf-8 -*-
"""🔁 LOS QUE VUELVEN, SIN MENSAJES PRIVADOS: SEIS FORMAS DE LLAMARLOS (28/11/2026). TODO APAGADO HASTA EL SÍ DE DLX.

Dlx, 28/11/2026: *«Me gustan todas las ideas, eso de nostalgia es importante»*. Lo medido que manda (04/11, ver
`plan-volver-a-jugar`): los premios casi no traen a nadie de vuelta; lo que sí mueve es OTRO EVENTO CERCA (42 % contra
27 %). Por eso ninguna de las seis gira alrededor de un premio: todas apuntan a un evento, a una persona o a un recuerdo.

    python bot/regreso.py                         los números de hoy (sin tocar nada): la mejor hora, los candidatos
    python bot/regreso.py --vista [carpeta]        las vistas previas (PNG a 390 y 1333 px) sin tocar Discord
    python bot/regreso.py --dibujar                los carteles fijos a bot/paginas/discord/regreso/ (una vez: los sirve Pages)
    python bot/regreso.py --evento [--cuando "AAAA-MM-DD HH:MM"] [--servidor SV] [--publicar]
    python bot/regreso.py --nostalgia [--publicar]
    python bot/regreso.py --t2 [--publicar]
    python bot/regreso.py --push [--publicar]       la lista de «mañana hay un evento a tu hora» (la manda el objeto)
    python bot/regreso.py --ciclo                  lo que corre el ciclo (paso 2b8g3): sólo lo que está prendido
    python bot/regreso.py --auto                   el self-check, sin red

LAS SEIS (cada una con su interruptor en `ENCENDIDO`; «Tu crew te reclama», prendida el 01/01/2027: «se tiene que encender»):
  1 · 📅 «EVENTO DE REGRESO» A SU HORA (`evento`): de la historia de cada inactivo de hoy (`retencion.filas()`, la persona de
      todo el sistema) sale el día y la hora (ET) en que más jugaba y su servidor; `horario()` recomienda el turno que le
      queda bien a más inactivos. El aviso va a «✦🔁・de-regreso» (lo ven el rol Inactivo y el staff) mencionando SÓLO al rol
      Inactivo, con imagen y botones, y como mucho UNA VEZ CADA 30 DÍAS (`EVENTO_CADA_DIAS`, el último en datos/regreso.json).
      El evento lo arma Dlx: esto sólo lo anuncia, a mano (`--evento --publicar`).
  2 · ⚔️ REVANCHA (`revancha`): quien juega ve «X te ganó en <evento>, ¿revancha?» por cada rival que hoy es inactivo, en su
      perfil de la página y en Discord («🔁 Mis revanchas» del post de nostalgia). Tocarlo menciona UNA vez al inactivo en
      de-regreso. Topes en el objeto (bot/regreso.js): 2 llamados por persona por día, y a la misma persona una vez por semana.
  3 · 🛡️ «TU CREW TE RECLAMA» (`crew`): en la página de la crew, «N de tu crew no compiten hace 45 días» con «Llámalo»: lo
      mismo que la revancha, en el hilo de la crew del foro de DRA si existe (datos/foros_dra.json) y si no en de-regreso.
  4 · 📼 NOSTALGIA (`nostalgia`, la que más le importa a Dlx): «¿Te acuerdas?» con una batalla de verdad, una por día como
      mucho, a una buena hora (`NOSTALGIA_HORAS`, ET). Dlx, 28/11: «muy buena idea, demasiado», y que vaya a «tus avisos»:
      a cada uno de los dos le llega a SU campana (la bandeja del objeto, tipo `nostalgia`: `/regreso/nostalgia`), y de ahí
      a su hilo privado del buzón de DRA (bot/buzon.js) con la portada de la batalla y «Ver la batalla», más «Anotarme» al
      que no juega o «Mis revanchas» al que juega. Una vez cada 30 días por persona. El post público en #conversacion queda
      como OPCIÓN aparte (`nostalgia_publica`, apagada). El selector (`candidatos()` + `puntaje()`)
      prefiere batallas con un inactivo y un activo, cerradas, con nombres conocidos y bien grabadas. Fuentes: los eventos
      grabados (el adelanto de 30 s que es para todos, bot/grabados.js) y los videos de las batallas en los canales de los
      socios (datos/videos.json). Nunca alguien que pidió olvidarse, ni una batalla retirada.
  5 · 🗓️ LA T2 (`t2`): «Temporada nueva, todos desde 0», el día que arranca (`FECHAS['t2']` de comun/temporada.py: sin fecha
      no sale; Dlx, 19/12/2026: en febrero y no el 1/1), desde las 11 AM ET y DESPUÉS de que se nominó la gala
      (`t1-sin-corte`, `mes-awards`), mencionando al rol Inactivo. Una vez.
  6 · 🔔 PUSH (`push`): «mañana hay un evento a tu hora» a los inactivos que ya prendieron los avisos en la página, como
      mucho una vez por semana por persona (lo cuenta el objeto). Nunca por DM. 🎤 Desde el 12/12/2026 va también a la campana
      de cada uno y de ahí a su hilo privado del buzón (`tuhora`, bot/regreso.js `push()`), tenga o no el celular vinculado.

⚠️ NUNCA UN DM (herramientas/sin_dm.py lo vigila en CI). Las menciones van en canales, con `allowed_mentions` que nombra
EXACTAMENTE a quien tiene que sonar: el rol Inactivo, o los dos de la batalla, o el inactivo llamado.
⚠️ EL LOG DEL CICLO ES PÚBLICO: en Actions no sale ni un nombre, ni un ID, ni un link (`CALLADO`); sólo cuántos.
⚠️ LAS IMÁGENES SE DIBUJAN UNA VEZ (`--dibujar`) y viven en bot/paginas/discord/regreso/ (las sirve Pages, como las del
Pase): ningún mensaje dibuja nada. Si se redibujan, se sube `IMG_V` (Discord guarda por dirección), acá y en bot/regreso.js.
⚠️ datos/regreso.json (en ARCHIVOS de bot/ci/guardar.sh) guarda sólo fechas, IDs de video y Discord ID: nada de nombres.
"""
import datetime as dt
import hashlib
import io
import json
import os
import re
import sys
import time
from collections import Counter, defaultdict

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

# ═══ ✏️ LOS INTERRUPTORES Y LOS NÚMEROS ════════════════════════════════════════════════════════════════════════════════
#: cada idea se prende sola, con el sí de Dlx a su vista previa. Las tres del objeto (revancha, crew, push) viajan con
#: los datos (`--ciclo` → `/regreso/ciclo`): el objeto no hace nada que no diga esto
ENCENDIDO = {'evento': False, 'revancha': True, 'crew': True, 'nostalgia': True, 'nostalgia_publica': False, 't2': False,
             'push': True}

GUILD = '841017460341604382'                 # DRA
CANAL_REGRESO = '1576340209916838039'        # ✦🔁・de-regreso (lo ven el rol Inactivo y el staff)
CANAL_CONVERSACION = '882088482284122212'    # 💬˚┊conversacion
CANAL_T2 = '1498326749748924416'             # 〢🌍〉rankings-liga-global (los anuncios de la Liga en DRA)
ROL_INACTIVO = '1145246312812527626'
#: el aviso del evento de regreso, como mucho uno cada tantos días
EVENTO_CADA_DIAS = 30
#: la nostalgia: una por día como mucho, en esta franja (hora del este; el ciclo corre cada media hora)
NOSTALGIA_HORAS = (19, 22)
#: la misma persona no vuelve a salir en un «¿Te acuerdas?» antes de tantos días (y la misma batalla, nunca)
NOSTALGIA_REPITE_DIAS = 30
#: lo más nuevo que cuenta como recuerdo: una batalla de la semana pasada no es nostalgia
NOSTALGIA_MIN_DIAS = 21
#: la T2: a qué hora (ET) del día que arranca, y con la gala de la T1 ya nominada. El DÍA no se escribe acá: sale de `FECHAS`
#: de comun/temporada.py (`t2_desde()`). Estuvo atado al 1/1 y quedó viejo cuando Dlx pasó la T2 a febrero (19/12/2026)
T2_HORA = 11
T2_NUEVA, T2_TEMP = 't2', 't1'
#: el push: una vez por semana por persona como mucho (lo vuelve a contar el objeto, `PUSH_DIAS` de bot/regreso.js)
PUSH_DIAS = 7
#: qué tan cerca de su hora: ±1 hora del turno en que más jugaba
PUSH_VENTANA_H = 1
#: el push sale una vez por día, desde esta hora (ET)
PUSH_DESDE_H = 12

WEB = 'https://underlegends.pages.dev'
WEB_LG = WEB + '/freestyle-rap'
API = 'https://discord.com/api/v10'
UA = 'DiscordBot (https://underlegends.pages.dev, 1)'
ESTADO = os.path.join(BASE, 'datos', 'regreso.json')
IMG_DIR = os.path.join(BASE, 'bot', 'paginas', 'discord', 'regreso')
IMG_V = '1'
MAGENTA, VERDE = 0xE41373, 0x29B298
V2 = 1 << 15
#: en Actions el log es público: nada de nombres, IDs ni links
CALLADO = bool(os.environ.get('GITHUB_ACTIONS'))
#: el panel «De regreso» ya tiene un botón para anotarse a una Competencia (bot/nuevos.js, `evn:v-comp`): el aviso lo usa
BOTON_ANOTARME = 'evn:v-comp'
#: «Mis revanchas» en Discord (bot/regreso.js `rg:ver`)
BOTON_REVANCHAS = 'rg:ver'

#: 🪧 los carteles fijos (el estilo del banner de Dlx, `paneles_dra.html_cartel()`): `(arriba, grande, línea)`
CARTELES = {
    'evento': ('Los que vuelven', 'De regreso', 'Un evento a tu hora'),
    'nostalgia': ('Nostalgia', '¿Te acuerdas?', 'Una batalla de la Liga'),
    'revancha': ('Te piden la', 'Revancha', 'Alguien quiere otra'),
    'crew': ('Tu crew', 'Te reclama', 'Vuelve a jugar con ellos'),
    't2': ('Temporada 2', 'Desde 0', 'Todos arrancan igual'),
}
DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre',
         'diciembre']
RONDAS = {'final': 'la final', 'semifinales': 'la semifinal', 'semifinal': 'la semifinal', 'cuartos': 'los cuartos',
          'octavos': 'los octavos', 'dieciseisavos': 'los dieciseisavos'}


def _et():
    try:
        from zoneinfo import ZoneInfo
        return ZoneInfo('America/New_York')
    except Exception:                                    # noqa: BLE001
        return dt.timezone(dt.timedelta(hours=-5))


def ahora_utc():
    return dt.datetime.now(dt.timezone.utc)


def _json(ruta, defecto=None):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def url_img(clave):
    return '%s/discord/regreso/%s.png?v=%s' % (WEB, clave, IMG_V)


def hora_txt(h, m=0):
    """«9 PM», «9:30 PM»"""
    s = '%d%s %s' % ((h % 12) or 12, (':%02d' % m) if m else '', 'AM' if h < 12 else 'PM')
    return s


#: las vistas de un video se muestran desde tantas (menos, no le suma nada al post)
VISTAS_MIN = 100


def hace_txt(dias):
    """«hace 3 semanas», «hace 4 meses», «hace 2 años»"""
    if dias >= 730:
        return 'hace %d años' % (dias // 365)
    if dias >= 365:
        return 'hace un año'
    if dias >= 60:
        return 'hace %d meses' % (dias // 30)
    if dias >= 14:
        return 'hace %d semanas' % (dias // 7)
    return 'hace %d días' % dias


def dia_txt(t):
    """«sábado 6 de diciembre» de un instante (en ET)"""
    x = t.astimezone(_et())
    return '%s %d de %s' % (DIAS[x.weekday()], x.day, MESES[x.month - 1])


# ═══ 1 · LA HORA DE CADA INACTIVO ══════════════════════════════════════════════════════════════════════════════════════

def turnos(fs, personas):
    """`{persona: [(día de la semana, hora ET, servidor, evento)]}`: un turno por evento jugado (sin repetir el evento). Pura."""
    et = _et()
    vistos = set()
    out = defaultdict(list)
    for num, sv, t, q in fs:
        if q not in personas or (q, num) in vistos:
            continue
        vistos.add((q, num))
        x = t.astimezone(et)
        out[q].append((x.weekday(), x.hour, sv, num))
    return out


def _cerca(h1, h2, v=1):
    d = abs(h1 - h2) % 24
    return min(d, 24 - d) <= v


def su_turno(ts):
    """El turno de una persona: `(día, hora, servidor)` en el que más jugó (±1 hora cuenta como el mismo). Pura."""
    if not ts:
        return None
    mejor, n_mejor = None, -1
    for wd, h, _sv, _n in ts:
        n = sum(1 for w2, h2, _s, _x in ts if w2 == wd and _cerca(h, h2))
        if n > n_mejor or (n == n_mejor and (wd, h) < mejor):
            mejor, n_mejor = (wd, h), n
    svs = Counter(sv for _w, _h, sv, _n in ts if sv)
    return (mejor[0], mejor[1], svs.most_common(1)[0][0] if svs else '')


def horario(T, madrugada=(3, 11)):
    """🎯 La recomendación: `{mejor: {dia, hora, sv, entran, de, sv_cuenta}, top: [...], por_sv: {...}}`.

    `entran` = cuántos inactivos jugaron ALGUNA VEZ ese día de la semana a esa hora (±1): es a quién le queda bien. El
    servidor sale de los que entran: el que más jugaron. Las horas de la madrugada (3 a 11 AM ET) no se proponen: el ciclo
    duerme y no hay nadie para anunciarlo. Pura."""
    total = len(T)
    if not total:
        return {'mejor': None, 'top': [], 'de': 0, 'por_sv': {}}
    filas = []
    for wd in range(7):
        for h in range(24):
            if madrugada[0] <= h < madrugada[1]:
                continue
            quienes = [q for q, ts in T.items() if any(w == wd and _cerca(h, h2) for w, h2, _s, _n in ts)]
            if not quienes:
                continue
            suyo = sum(1 for q in quienes if (su_turno(T[q]) or (None,))[0] == wd and _cerca(su_turno(T[q])[1], h))
            svs = Counter()
            for q in quienes:
                for w, h2, sv, _n in T[q]:
                    if w == wd and _cerca(h, h2) and sv:
                        svs[sv] += 1
            sv, nsv = (svs.most_common(1)[0] if svs else ('', 0))
            filas.append({'dia': wd, 'hora': h, 'entran': len(quienes), 'suyo': suyo, 'sv': sv, 'sv_cuenta': nsv})
    filas.sort(key=lambda f: (-f['entran'], -f['suyo'], f['dia'], f['hora']))
    # el top sin repetir el mismo turno corrido una hora
    top = []
    for f in filas:
        if any(f['dia'] == g['dia'] and _cerca(f['hora'], g['hora']) for g in top):
            continue
        top.append(f)
        if len(top) == 5:
            break
    por_sv = Counter(su_turno(ts)[2] for ts in T.values() if su_turno(ts) and su_turno(ts)[2])
    return {'mejor': top[0] if top else None, 'top': top, 'de': total, 'por_sv': dict(por_sv.most_common())}


def proxima(dia, hora, desde=None):
    """El próximo `dia` de la semana a las `hora` ET, a 2 días o más de `desde` (para que dé tiempo de anunciarlo)."""
    et = _et()
    x = (desde or ahora_utc()).astimezone(et)
    d = x.date() + dt.timedelta(days=2)
    while d.weekday() != dia:
        d += dt.timedelta(days=1)
    return dt.datetime(d.year, d.month, d.day, hora, 0, tzinfo=et)


# ── los datos de hoy (con red sólo para ver quién es miembro de DRA) ─────────────────────────────────────────────────
_DATOS = {}


def datos(ahora=None):
    """`{fs, ult, inact (persona → días), ids (f persona → did), activos (did), inact_ids (did → [días, último]),
    nombre_de (did → persona)}`. Una vez por corrida."""
    if _DATOS:
        return _DATOS
    import inactivos as INA
    import retencion as RT
    import rankings as R
    ahora = ahora or ahora_utc()
    fs = RT.filas()
    ult = INA.ultimas(fs)
    inact = INA.inactivos(ult, ahora)
    ids = INA.mapa_ids(_json(os.path.join(BASE, 'datos', 'padron.json'), []), R.canon)
    fuera = INA._fuera()
    inact_ids = INA.por_id(inact, ult, ids, fuera)
    nombre_de = {}
    activos = set()
    for q, t in ult.items():
        d = ids(q)
        if not d or d in fuera:
            continue
        if d not in nombre_de or q not in inact:
            nombre_de[d] = q
        if q not in inact and d not in inact_ids:
            activos.add(d)
    _DATOS.update({'fs': fs, 'ult': ult, 'inact': inact, 'ids': ids, 'fuera': fuera, 'inact_ids': inact_ids,
                   'activos': activos, 'nombre_de': nombre_de, 'canon': R.canon, 'ahora': ahora})
    return _DATOS


def _tok():
    import fotos as F
    return os.environ.get('DISCORD_TOKEN') or F.env('DISCORD_TOKEN', obligatorio=False)


def miembros_dra():
    """`{did: [roles]}` de DRA, o `None` sin token. Sólo lee (una vez por corrida)."""
    if 'miembros' in _DATOS:
        return _DATOS['miembros']
    tok = _tok()
    M = None
    if tok:
        try:
            import requests
            import verificados as V
            s = requests.Session()
            s.headers.update({'Authorization': 'Bot ' + tok, 'User-Agent': UA})
            M = V._miembros(s)
        except Exception:                                # noqa: BLE001
            M = None
    _DATOS['miembros'] = M
    return M


def medir_horario(con_discord=True):
    """La idea 1 con los datos de hoy. ⚠️ EL AVISO SÓLO LLEGA A QUIEN ESTÁ EN DRA (de-regreso lo ve el rol Inactivo), así
    que con Discord a mano el turno se elige sobre ESOS (`H`), y el de todos los inactivos con Discord queda al lado
    (`H['todos']`): a cuántos les quedaría bien si estuvieran."""
    D = datos()
    personas = {D['nombre_de'][d] for d in D['inact_ids'] if d in D['nombre_de']}
    T = turnos(D['fs'], personas)
    todos = horario(T)
    M = miembros_dra() if con_discord else None
    if M is None:
        H = dict(todos)
    else:
        en_dra = {d for d in D['inact_ids'] if d in M}
        T = {q: ts for q, ts in T.items() if D['ids'](q) in en_dra}
        H = horario(T)
        H['en_dra'] = len(en_dra)
        H['con_rol'] = sum(1 for d in en_dra if ROL_INACTIVO in (M.get(d) or []))
    H['todos'] = todos
    H['inactivos'] = len(D['inact'])
    H['con_discord'] = len(D['inact_ids'])
    return H, T


# ═══ LOS MENSAJES (Components V2, decorados con bot/deco.py) ═══════════════════════════════════════════════════════════

def _D():
    import deco
    return deco


def _T(x):
    return {'type': 10, 'content': x}


def _sep(grande=False):
    return {'type': 14, 'divider': True, 'spacing': 2 if grande else 1}


def _galeria(url, alt):
    return {'type': 12, 'items': [{'media': {'url': url}, 'description': alt[:1000]}]}


def _boton(label, cid, emoji=''):
    b = {'type': 2, 'style': 2, 'label': label[:80], 'custom_id': cid[:100]}
    if emoji:
        b['emoji'] = {'name': emoji}
    return b


def _enlace(label, url, emoji=''):
    import origen as OR
    b = {'type': 2, 'style': 5, 'label': label[:80], 'url': OR.con(url, 'regreso', label)}
    if emoji:
        b['emoji'] = {'name': emoji}
    return b


def _msg(color, dentro, botones=(), arriba=(), menciones=None):
    comps = [_T(a) for a in arriba if a]
    comps.append({'type': 17, 'accent_color': color, 'components': [c for c in dentro if c]})
    if botones:
        comps.append({'type': 1, 'components': list(botones)[:5]})
    return {'flags': V2, 'components': comps, 'allowed_mentions': menciones or {'parse': []}}


def proximos_eventos(ahora=None, horas=72, n=3):
    """`[[nombre, unix, link, sv]]`: lo que se juega en las próximas `horas` en la Liga (`foros_dra.proximos()`)."""
    try:
        import foros_dra as FD
        P = FD.proximos(ahora)
    except Exception:                                    # noqa: BLE001
        return []
    lim = (ahora or ahora_utc()).timestamp() + horas * 3600
    xs = [[x[0], x[1], x[2], sv] for sv, ls in P.items() for x in ls if x[1] <= lim]
    return sorted(xs, key=lambda x: x[1])[:n]


def msg_evento(cuando, sv, proximos=(), g=GUILD):
    """📅 El aviso del Evento de Regreso, en de-regreso: la mención al rol (y a nadie más), el cartel y dos botones."""
    D = _D()
    t = '<t:%d:t>' % int(cuando.timestamp())
    lineas = [
        'Hace más de 45 días que no compites en la Liga, y armamos un evento %s.' % D.fuerte('sólo para los que vuelven'),
        '📅 %s · %s ET en %s (%s en tu hora). Lo pusimos el día y a la hora en que más jugabas.' % (
            D.fuerte(dia_txt(cuando)), hora_txt(cuando.astimezone(_et()).hour, cuando.astimezone(_et()).minute),
            D.fuerte(sv), t),
        'Toca %s y te avisamos acá cuando haya grupo.' % D.fuerte('Anotarme'),
    ]
    dentro = [_galeria(url_img('evento'), 'Under Legends · De regreso'),
              _T(D.titulo('Evento de regreso', g, emoji='🔁') + '\n' + D.saludo('¡Te extrañamos!')),
              _T(D.puntos(lineas, g))]
    if proximos:
        dentro += [_sep(), _T('### %s __Y estos días también se juega__\n' % D.e('calendario', g)
                              + '\n'.join('%s **%s** · %s · <t:%d:R>' % (D.e('punto', g), _limpio(x[0])[:60], x[3], x[1])
                                          for x in proximos))]
    dentro += [_T(D.linea(g)), _T('-# Te llega porque tienes el rol Inactivo, que se va solo cuando vuelves a jugar. '
                                   'Un aviso así sale una vez al mes como mucho.')]
    return _msg(MAGENTA, dentro, [_boton('Anotarme', BOTON_ANOTARME, '⚔️'), _enlace('Los eventos de hoy', WEB_LG + '/eventos', '📅')],
                arriba=['<@&%s>' % ROL_INACTIVO], menciones={'parse': [], 'roles': [ROL_INACTIVO]})


def msg_t2(g=GUILD):
    """🗓️ El anuncio de la T2, el día que arranca: mención al rol Inactivo y nada más."""
    D = _D()
    lineas = [
        'La Temporada 1 cerró con su gala. Hoy arranca la %s.' % D.fuerte('Temporada 2'),
        'Los puntos de temporada y el Competitivo %s para todos: nadie te lleva ventaja.' % D.fuerte('vuelven a 0'),
        'Si te habías ido, este es el mejor momento para volver. Mira los eventos de hoy y anótate.',
    ]
    dentro = [_galeria(url_img('t2'), 'Under Legends · Temporada 2'),
              _T(D.titulo('Temporada nueva', g, emoji='🗓️') + '\n' + D.saludo('¡Todos desde 0!')),
              _T(D.puntos(lineas, g)), _T(D.linea(g)),
              _T('-# Te mencionamos porque tienes el rol Inactivo: se va solo cuando vuelves a competir.')]
    return _msg(VERDE, dentro, [_enlace('Los eventos de hoy', WEB_LG + '/eventos', '📅'), _enlace('La Guía', WEB_LG + '/guia', '📖')],
                arriba=['<@&%s>' % ROL_INACTIVO], menciones={'parse': [], 'roles': [ROL_INACTIVO]})


def _limpio(s):
    return ' '.join(str(s or '').replace('_', ' ').split())


def msg_nostalgia(c, g=GUILD, con_revanchas=False):
    """📼 «¿Te acuerdas?»: la batalla, quién ganó, dónde se escucha, y la mención a los dos (y a nadie más)."""
    D = _D()
    suenan = [x for x in (c.get('suenan') if c.get('suenan') is not None else c['ids']) if x]
    # 🔔 Dlx, 28/11/2026: una mención ADENTRO del recuadro no avisa. La que tiene que sonar va arriba, afuera; adentro, los
    # nombres en negrita
    lado = lambda i, n: D.fuerte(_limpio(n))  # noqa: E731
    cuando = dt.datetime.fromisoformat(c['dia'] + 'T12:00:00+00:00')
    hace = (ahora_utc() - cuando).days
    ronda = RONDAS.get(str(c.get('ronda') or '').lower(), str(c.get('ronda') or ''))
    lineas = ['%s %s %s %s' % (D.e('vs', g), lado(c['ids'][0], c['a']), D.fuerte('vs'), lado(c['ids'][1], c['b'])),
              '🏆 %s%s · %s' % (D.fuerte(_limpio(c['evento'])[:70]), (' · ' + ronda) if ronda else '', c.get('sv') or ''),
              '📅 %s (%s)' % (dia_txt(cuando).split(' ', 1)[1] + ('' if cuando.year == ahora_utc().year else ' de %d' % cuando.year),
                              hace_txt(hace))]
    if c.get('ganador'):
        lineas.append('🎤 Ganó %s%s' % (D.fuerte(c['ganador']), (' · %s' % c['votos']) if c.get('votos') else ''))
    if (c.get('vistas') or 0) >= VISTAS_MIN:
        lineas.append('👀 %s vistas en YouTube' % '{:,}'.format(int(c['vistas'])).replace(',', '.'))
    nom_ina = c['a'] if c.get('inactivo') and c['inactivo'] == c['ids'][0] else c['b']
    pie = '%s, hace %d días que no te vemos en una llave. ¿Te animas a otra?' % (D.fuerte(_limpio(nom_ina)), c['dias_inactivo']) \
        if c.get('inactivo') else '¿Quién gana si se cruzan de nuevo?'
    dentro = [_galeria(c.get('portada') or url_img('nostalgia'), 'Under Legends · ¿Te acuerdas?'),
              _T(D.titulo('¿Te acuerdas?', g, emoji='📼') + '\n' + D.suave('Una batalla de la Liga')),
              _T(D.puntos(lineas, g)), _sep(), _T(pie), _T(D.linea(g)),
              _T('-# %s' % ('El adelanto de 30 s es para todos.' if c.get('fuente') == 'grabado' else 'El video es del canal del servidor.'))]
    botones = [_enlace('Escuchar la batalla' if c.get('fuente') == 'grabado' else 'Ver la batalla', c['url'], '▶️')]
    if con_revanchas:
        botones.append(_boton('Mis revanchas', BOTON_REVANCHAS, '🔁'))
    botones.append(_enlace('Los eventos de hoy', WEB_LG + '/eventos', '📅'))
    return _msg(VERDE, dentro, botones, arriba=[' '.join('<@%s>' % x for x in suenan)] if suenan else [],
                menciones={'parse': [], 'users': suenan})


def avisos_nostalgia(c, revancha=None):
    """📼 Lo que le llega a cada uno a su campana (y de ahí a su hilo del buzón): `[[did, clave, título, cuerpo, url]]`.
    La clave dice quién es (`nos:<id>:i` el que no juega · `a` el que juega · `ar` el que juega con la revancha prendida),
    y con eso bot/buzon_vista.js le pone su botón. Pura."""
    revancha = ENCENDIDO['revancha'] if revancha is None else revancha
    cid = hashlib.sha1(str(c['id']).encode('utf-8')).hexdigest()[:12]
    cuando = dt.datetime.fromisoformat(c['dia'] + 'T12:00:00+00:00')
    ronda = RONDAS.get(str(c.get('ronda') or '').lower(), '')
    fecha = dia_txt(cuando).split(' ', 1)[1] + ('' if cuando.year == ahora_utc().year else ' de %d' % cuando.year)
    base = '%s%s · %s.' % (_limpio(c['evento'])[:60], (' · ' + ronda) if ronda else '', fecha)
    if c.get('ganador'):
        base += ' Ganó %s.' % _limpio(c['ganador'])
    out = []
    for i, (did, yo, otro) in enumerate(((c['ids'][0], c['a'], c['b']), (c['ids'][1], c['b'], c['a']))):
        if not did:
            continue
        ina = did == c.get('inactivo')
        rol = 'i' if ina else ('ar' if revancha and c.get('inactivo') else 'a')
        if ina:
            extra = ' Hace %d días que no compites: ¿te animas a otra?' % c['dias_inactivo']
        elif c.get('inactivo'):
            extra = ' %s hace %d días que no compite: %s' % (_limpio(otro), c['dias_inactivo'],
                                                         '¿le pides la revancha?' if revancha else '¿lo llamas a otra?')
        else:
            extra = ''
        out.append([did, 'nos:%s:%s' % (cid, rol), ('📼 ¿Te acuerdas? Tu batalla contra %s' % _limpio(otro))[:120],
                    (base + extra)[:240], c['url']])
    return out


# ═══ 4 · NOSTALGIA: EL SELECTOR ════════════════════════════════════════════════════════════════════════════════════════

def _norm(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', str(s or '')).lower()
    return ''.join(ch for ch in s if ch.isalnum())


def duelos_1v1():
    """`{(evento, {a, b} normalizado): fila}` de la hoja 1v1 de la temporada, para saber ronda y ganador de una batalla."""
    out = {}
    try:
        import espejo_t1 as E
        filas = E.fuente('1v1', 'regreso')
    except Exception:                                    # noqa: BLE001
        filas = (_json(os.path.join(BASE, 'datos', 't1_1v1.json'), {}) or {}).get('filas') or []
    for f in filas:
        f = list(f) + [''] * 9
        try:
            n = int(float(str(f[0]) or 0))
        except ValueError:
            continue
        out[(n, frozenset((_norm(f[4]), _norm(f[5]))))] = f
    return out


def de_videos(videos, padron_ids, canon):
    """Las batallas en video de los canales de los socios (datos/videos.json): una por video con DOS personas reconocidas.
    `[{fuente, id, a, b, sv, evento, dia, vistas, url, portada}]`. Pura."""
    out = []
    meta = (videos or {}).get('meta') or {}
    for vid, x in ((videos or {}).get('videos') or {}).items():
        if not isinstance(x, list) or len(x) < 3 or len(x[2] or []) != 2:
            continue
        a, b = (canon(n) for n in x[2])
        if _norm(a) == _norm(b):
            continue
        m = meta.get(vid) or ['', 0]
        dia = str(m[0] or '')[:10]
        if not dia:
            continue
        tit = str(x[0] or '')
        ev = re.split(r'\s[|·]{1,2}\s|\s-\s', tit)
        out.append({'fuente': 'video', 'id': 'yt:' + vid, 'a': a, 'b': b, 'sv': x[1] or '', 'dia': dia,
                    'evento': _limpio(ev[-1] if len(ev) > 1 else tit)[:80], 'titulo': tit, 'vistas': int(m[1] or 0),
                    'url': 'https://www.youtube.com/watch?v=' + vid, 'portada': 'https://i.ytimg.com/vi/%s/hqdefault.jpg' % vid,
                    'ronda': _ronda_de(tit)})
    return out


def _ronda_de(t):
    t = str(t or '').lower()
    for k in ('final', 'semifinal', 'cuartos', 'octavos'):
        if re.search(r'\b%s' % k, t):
            return 'semifinales' if k == 'semifinal' and 'semifinal' in t else k
    return ''


def de_grabados(G, canon):
    """Las batallas de los eventos grabados (bot/grabados.js `nostalgia()`): sólo 1 contra 1, con su adelanto vivo y sin
    retirar. El link lleva a la llave en esa batalla (`?t=<k>-0`), donde la página decide qué oye cada uno. Pura."""
    out = []
    for b in (G or {}).get('batallas') or []:
        ns = b.get('nombres') or []
        if b.get('retirada') or not b.get('previa') or len(ns) != 2 or any(' + ' in str(n) for n in ns):
            continue
        out.append({'fuente': 'grabado', 'id': 'gr:%s:%s' % (b.get('ev'), b.get('k')), 'a': canon(ns[0]), 'b': canon(ns[1]),
                    'sv': b.get('sv') or '', 'dia': str(b.get('dia') or '')[:10], 'evento': _limpio(b.get('nombre'))[:80],
                    'll': str(b.get('ll') or ''), 'ronda': b.get('r') or '', 'dur': int(b.get('dur') or 0), 'vistas': 0,
                    'ids_grab': [str(x) for x in b.get('ids') or []],
                    'url': '%s/llave/%s?t=%s-0' % (WEB_LG, b.get('ll'), b.get('k'))})
    return out


def puntaje(c, fama, ahora_d):
    """🎯 El puntaje de una batalla para «¿Te acuerdas?» (más es mejor). Pura.

      · un inactivo y un activo            +50   (el que juega le da la excusa al que se fue; los dos inactivos, +25)
      · cerrada                             +15   (una réplica o votos 2–1 / 3–2; una final, +5 más)
      · nombres conocidos                   0–20  (la fama de cada uno: eventos jugados en la temporada, hasta 40)
      · bien grabada                        0–15  (vistas en YouTube, o la grabación propia con su duración)
      · antigüedad                          0–10  (más vieja, más recuerdo; de 3 semanas a 3 meses)"""
    p = 0.0
    ina = c.get('inact_n', 0)
    p += 50 if ina == 1 else 25 if ina == 2 else 0
    v = str(c.get('votos') or '')
    m = re.match(r'(\d+)\s*[–-]\s*(\d+)', v)
    if 'réplica' in v.lower() or 'replica' in v.lower() or (m and abs(int(m.group(1)) - int(m.group(2))) == 1):
        p += 15
    if str(c.get('ronda') or '').lower() == 'final':
        p += 5
    p += min(20.0, (min(fama.get(c['a'], 0), 40) + min(fama.get(c['b'], 0), 40)) / 4.0)
    if c.get('fuente') == 'video':
        p += min(15.0, (c.get('vistas') or 0) / 20.0)
    else:
        p += 15 if (c.get('dur') or 0) >= 60 else 8
    dias = (ahora_d - dt.date.fromisoformat(c['dia'])).days
    p += max(0.0, min(10.0, (dias - NOSTALGIA_MIN_DIAS) / 7.0))
    return round(p, 1)


def candidatos(estado=None, G=None, ahora=None, todos=False, publica=False):
    """Las batallas que pueden salir hoy, con su puntaje, de la mejor a la peor. Cada una lleva los Discord ID de los dos
    (`ids`), cuál es el inactivo (`inactivo`) y por qué no sale si no sale (`no`). Con `todos`, también las que no pueden."""
    D = datos(ahora)
    ahora = D['ahora']
    hoy = ahora.astimezone(_et()).date()
    estado = estado or {}
    N = estado.get('nostalgia') or {}
    usadas = set(N.get('usadas') or [])
    recientes = {d for d, dia in (N.get('personas') or {}).items()
                 if (hoy - dt.date.fromisoformat(dia)).days < NOSTALGIA_REPITE_DIAS}
    canon = D['canon']
    # una mención a quien no está en DRA no le suena a nadie: con Discord a mano, los dos tienen que estar
    M = miembros_dra()
    cs = de_videos(_json(os.path.join(BASE, 'datos', 'videos.json'), {}), D['ids'], canon) + de_grabados(G, canon)
    duelos = duelos_1v1()
    ver = _json(os.path.join(BASE, 'datos', 'veredictos.json'), {}) or {}
    votos = {}
    for x in (ver.get('batallas') or {}).values():
        votos[frozenset((_norm(canon(_sin_bandera(x.get('a')))), _norm(canon(_sin_bandera(x.get('b'))))))] = x.get('votos') or ''
    fama = Counter()
    for _n, _sv, _t, q in D['fs']:
        fama[q] += 1
    # los eventos de cada uno, para atar una batalla en video a su evento de la temporada
    eventos = (_json(os.path.join(BASE, 'datos', 't1_eventos.json'), {}) or {}).get('filas') or []
    nombre_ev = {}
    for f in eventos:
        try:
            nombre_ev[int(f[0])] = f[1]
        except (ValueError, TypeError, IndexError):
            pass
    out = []
    vistos = set()
    for c in cs:
        clave = frozenset((_norm(c['a']), _norm(c['b']))), c['dia']
        if clave in vistos:
            continue
        vistos.add(clave)
        ia, ib = D['ids'](c['a']), D['ids'](c['b'])
        if c['fuente'] == 'grabado' and len(c.get('ids_grab') or []) == 2:
            ia, ib = ia or c['ids_grab'][0], ib or c['ids_grab'][1]
        c['ids'] = [ia, ib]
        no = ''
        if not ia or not ib:
            no = 'sin Discord'
        elif ia in D['fuera'] or ib in D['fuera']:
            no = 'olvidarme'
        elif c['id'] in usadas:
            no = 'ya salió'
        elif ia in recientes or ib in recientes:
            no = 'salió hace poco'
        elif (hoy - dt.date.fromisoformat(c['dia'])).days < NOSTALGIA_MIN_DIAS:
            no = 'muy nueva'
        ina = [x for x in (ia, ib) if x and x in D['inact_ids']]
        c['inact_n'] = len(ina)
        c['inactivo'] = ina[0] if len(ina) == 1 else ''
        c['dias_inactivo'] = D['inact_ids'][ina[0]][0] if len(ina) == 1 else 0
        if not no and not ina:
            no = 'nadie inactivo'
        # 🔔 a quién le suena: a quien está en DRA (una mención a alguien de afuera no le llega). El inactivo TIENE que
        # estar: es para él. El otro, si no está, sale con su nombre
        c['suenan'] = [x for x in (ia, ib) if x and (M is None or x in M)]
        # (el post público sólo le sirve al que está en DRA; la campana le llega a cualquiera con cuenta)
        if publica and not no and M is not None and not any(x in M for x in ina):
            no = 'el inactivo no está en DRA'
        if c['inactivo'] and c['inactivo'] not in c['suenan']:
            c['inactivo'] = next((x for x in ina if x in c['suenan']), '')
            c['dias_inactivo'] = D['inact_ids'][c['inactivo']][0] if c['inactivo'] else 0
        # el resultado de la temporada, si esa batalla está en la hoja 1v1 (mismo par, en un evento de ese día)
        for (n, par), f in duelos.items():
            if par == frozenset((_norm(c['a']), _norm(c['b']))) and str(f[1]) == '%02d/%02d' % (
                    int(c['dia'][8:10]), int(c['dia'][5:7])):
                c['ganador'] = canon(f[6])
                c['ronda'] = c.get('ronda') or f[3]
                c['evento'] = _limpio(nombre_ev.get(n) or c['evento'])[:80]
                break
        c['votos'] = votos.get(frozenset((_norm(c['a']), _norm(c['b'])))) or ''
        c['puntaje'] = puntaje(c, fama, hoy)
        c['no'] = no
        if todos or not no:
            out.append(c)
    out.sort(key=lambda c: (bool(c['no']), -c['puntaje'], c['dia']))
    return out


def _sin_bandera(s):
    return re.sub(r'[\U0001F1E6-\U0001F1FF]', '', str(s or '')).strip()


def grabados_nostalgia():
    """Lo que el objeto sabe de los eventos grabados (bot/grabados.js `/grabados/nostalgia-datos`, clave del ciclo). Sólo
    lee. Sin token o sin red, nada (y el selector sigue con los videos)."""
    try:
        import grabados as GB
        if not GB._env('DISCORD_TOKEN'):
            return None
        st, j = GB._al_worker('/grabados/nostalgia-datos', {})
        return j if st == 200 and j.get('ok') else None
    except Exception:                                    # noqa: BLE001
        return None


# ═══ 2 y 3 · REVANCHA Y CREW: LO QUE EL CICLO LE MANDA AL OBJETO ═══════════════════════════════════════════════════════

def revanchas(D, n=5):
    """`{did activo: [[did inactivo, evento, número, 'AAAA-MM-DD', ronda]]}`: los inactivos que le ganaron a quien juega,
    lo más nuevo primero, uno por rival. Pura sobre `D` (`datos()`)."""
    canon = D['canon']
    eventos = {}
    for f in (_json(os.path.join(BASE, 'datos', 't1_eventos.json'), {}) or {}).get('filas') or []:
        try:
            eventos[int(f[0])] = _limpio(f[1])[:60]
        except (ValueError, TypeError, IndexError):
            pass
    try:
        import espejo_t1 as E
        filas = E.fuente('1v1', 'regreso')
    except Exception:                                    # noqa: BLE001
        filas = (_json(os.path.join(BASE, 'datos', 't1_1v1.json'), {}) or {}).get('filas') or []
    out = defaultdict(dict)
    for f in filas:
        f = list(f) + [''] * 9
        try:
            num = int(float(str(f[0]) or 0))
        except ValueError:
            continue
        g, p = canon(str(f[6] or '').strip()), canon(str(f[7] or '').strip())
        if not g or not p:
            continue
        dg, dp = D['ids'](g), D['ids'](p)
        if not dg or not dp or dg == dp or dg not in D['inact_ids'] or dp not in D['activos']:
            continue
        dd, mm = (str(f[1]) + '/').split('/')[:2]
        try:
            dia = '%04d-%02d-%02d' % (2026 if int(mm) >= 9 else 2027, int(mm), int(dd))
        except ValueError:
            dia = ''
        prev = out[dp].get(dg)
        if not prev or num > prev[2]:
            out[dp][dg] = [dg, eventos.get(num, ''), num, dia, str(f[3] or '')]
    return {d: sorted(v.values(), key=lambda x: -x[2])[:n] for d, v in out.items()}


def crews_inactivos(D):
    """`{did activo: [crew, nombre, hilo, [[did inactivo, días]]]}`: a quién de su crew puede llamar cada uno que juega.
    `hilo` es la publicación de esa crew en el foro de DRA (datos/foros_dra.json), si existe."""
    from comun.claves import clave
    vivas = (_json(os.path.join(BASE, 'datos', 'crews_vivas.json'), {}) or {}).get('crews') or []
    foros = ((_json(os.path.join(BASE, 'datos', 'foros_dra.json'), {}) or {}).get('crews')) or {}
    por_k = {}
    for d, q in D['nombre_de'].items():
        por_k.setdefault(clave(q), d)
    out = {}
    for c in vivas:
        gente = [por_k.get(g[0]) for g in c.get('gente') or [] if g]
        ina = [[d, D['inact_ids'][d][0]] for d in gente if d and d in D['inact_ids']]
        if not ina:
            continue
        hilo = str((foros.get(c.get('id')) or {}).get('hilo') or '')
        for d in gente:
            if d and d in D['activos']:
                out[d] = [c.get('id') or '', _limpio(c.get('nombre'))[:40], hilo, ina]
    return out


def listas(D):
    """`(rev, crew)` con sólo los inactivos que están en DRA: el llamado sale en de-regreso (o en el hilo de la crew, en
    DRA) y a quien no está no le suena. Sin Discord a mano, `None` (no se adivina)."""
    M = miembros_dra()
    if M is None:
        return None
    rev = {d: [x for x in v if x[0] in M] for d, v in revanchas(D).items()}
    rev = {d: v for d, v in rev.items() if v}
    cr = {}
    for d, v in crews_inactivos(D).items():
        ina = [x for x in v[3] if x[0] in M]
        if ina:
            cr[d] = v[:3] + [ina]
    return rev, cr


def para_objeto(D=None):
    """Lo que viaja al objeto (`/regreso/ciclo`): los interruptores, los inactivos (did → [nombre, días]) y las listas de
    cada uno. Sin nada prendido, sólo los interruptores (el objeto borra lo que tenía)."""
    on = {k: bool(ENCENDIDO.get(k)) for k in ('revancha', 'crew', 'push', 'nostalgia')}
    vacio = {'on': on, 'inact': {}, 'rev': {}, 'crew': {}}
    if not (on['revancha'] or on['crew']):
        return vacio
    D = D or datos()
    L = listas(D)
    if L is None:
        return dict(vacio, sin_discord=True)
    rev = L[0] if on['revancha'] else {}
    cr = L[1] if on['crew'] else {}
    hace_falta = {x[0] for v in rev.values() for x in v} | {x[0] for v in cr.values() for x in v[3]}
    inact = {d: [_limpio(D['nombre_de'].get(d, ''))[:40], D['inact_ids'][d][0]] for d in hace_falta}
    return {'on': on, 'inact': inact, 'rev': rev, 'crew': cr}


# ═══ 6 · PUSH: «MAÑANA HAY UN EVENTO A TU HORA» ═══════════════════════════════════════════════════════════════════════

def push_lista(D, proximos, ahora=None):
    """`[[did, título, cuerpo, url, etiqueta]]`: a cada inactivo, el evento de MAÑANA (ET) que cae a su hora (±1) en el día
    en que más jugaba; si hay varios, el de su servidor. La cola sale para todos los inactivos y el objeto la filtra: sólo
    a quien tiene un dispositivo vinculado, y una vez por semana. Pura sobre sus entradas."""
    et = _et()
    ahora = ahora or ahora_utc()
    manana = (ahora.astimezone(et) + dt.timedelta(days=1)).date()
    evs = []
    for sv, ls in (proximos or {}).items():
        for x in ls:
            t = dt.datetime.fromtimestamp(x[1], dt.timezone.utc).astimezone(et)
            if t.date() == manana:
                evs.append((t, sv, x[0]))
    if not evs:
        return []
    personas = {D['nombre_de'][d]: d for d in D['inact_ids'] if d in D['nombre_de']}
    T = turnos(D['fs'], set(personas))
    out = []
    for q, d in personas.items():
        tu = su_turno(T.get(q))
        if not tu or tu[0] != manana.weekday():
            continue
        ok = [e for e in evs if _cerca(e[0].hour, tu[1], PUSH_VENTANA_H)]
        if not ok:
            continue
        ok.sort(key=lambda e: (e[1] != tu[2], abs(e[0].hour - tu[1]), e[0]))
        t, sv, nombre = ok[0]
        out.append([d, '🎤 Mañana hay un evento a tu hora',
                    ('%s · %s %s ET en %s. Hace %d días que no compites: ¿te anotas?' % (
                        _limpio(nombre)[:60], DIAS[t.weekday()], hora_txt(t.hour, t.minute), sv, D['inact_ids'][d][0]))[:240],
                    WEB_LG + '/eventos', 'rg' + manana.strftime('%m%d')])
    return out


# ═══ EL ESTADO Y DISCORD ═══════════════════════════════════════════════════════════════════════════════════════════════

def leer_estado():
    return _json(ESTADO, {}) or {}


def guardar_estado(e):
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(e, f, ensure_ascii=False, indent=0, sort_keys=True)
        f.write('\n')


def puede_evento(estado, ahora=None):
    """`(sí, motivo)`: el aviso del evento sale si pasaron `EVENTO_CADA_DIAS` desde el último. Pura."""
    u = ((estado or {}).get('evento') or {}).get('ultimo')
    if not u:
        return True, ''
    dias = ((ahora or ahora_utc()) - dt.datetime.fromisoformat(u)).total_seconds() / 86400
    if dias < EVENTO_CADA_DIAS:
        return False, 'el último salió hace %d días (uno cada %d)' % (int(dias), EVENTO_CADA_DIAS)
    return True, ''


def puede_nostalgia(estado, ahora=None):
    """`(sí, motivo)`: una por día (ET) y sólo en la franja `NOSTALGIA_HORAS`. Pura."""
    x = (ahora or ahora_utc()).astimezone(_et())
    if not (NOSTALGIA_HORAS[0] <= x.hour < NOSTALGIA_HORAS[1]):
        return False, 'fuera de la franja (%s a %s ET)' % (hora_txt(NOSTALGIA_HORAS[0]), hora_txt(NOSTALGIA_HORAS[1]))
    if ((estado or {}).get('nostalgia') or {}).get('dia') == x.date().isoformat():
        return False, 'ya salió una hoy'
    return True, ''


def gala_nominada(temp=T2_TEMP):
    g = ((_json(os.path.join(BASE, 'datos', 'mes_awards.json'), {}) or {}).get('galas') or {}).get(temp) or {}
    return bool(g.get('nominado'))


def t2_desde(fechas=None):
    """🗓️ Desde cuándo puede salir el anuncio: las 11 AM ET del primer día de la T2, o `None` si todavía no tiene fecha."""
    if fechas is None:
        from comun.temporada import FECHAS as fechas
    f = (fechas or {}).get(T2_NUEVA)
    return dt.datetime.fromisoformat(f[0]).replace(hour=T2_HORA, tzinfo=_et()) if f else None


def puede_t2(estado, ahora=None, gala=None, fechas=None):
    """`(sí, motivo)`: el día que arranca la T2, desde las 11 AM ET, con la gala nominada, una sola vez. Pura salvo `gala` y
    `fechas`."""
    if ((estado or {}).get('t2') or {}).get('enviado'):
        return False, 'ya salió'
    desde = t2_desde(fechas)
    if desde is None:
        return False, 'la T2 todavía no tiene fecha en comun/temporada.py'
    if (ahora or ahora_utc()) < desde:
        return False, 'todavía no arrancó la T2 (%s a las 11 AM ET)' % desde.strftime('%d/%m')
    if not (gala_nominada() if gala is None else gala):
        return False, 'la gala de la T1 todavía no se nominó'
    return True, ''


def _dc(metodo, ruta, cuerpo=None):
    import requests
    tok = _tok()
    if not tok:
        raise SystemExit('sin DISCORD_TOKEN')
    r = None
    for _ in range(5):
        r = requests.request(metodo, API + ruta, json=cuerpo, timeout=30,
                             headers={'Authorization': 'Bot ' + tok, 'User-Agent': UA})
        if r.status_code == 429:
            try:
                time.sleep(float(r.json().get('retry_after', 2)) + 0.3)
            except ValueError:
                time.sleep(2)
            continue
        return r
    return r


def mandar(canal, msg):
    """Publica `msg` en `canal`. `(ok, id del mensaje)`. ⚠️ Sólo a un canal (`/channels/<id>/messages`): esto no sabe mandar un DM."""
    if not re.fullmatch(r'\d{15,22}', str(canal)):
        return False, ''
    r = _dc('POST', '/channels/%s/messages' % canal, msg)
    if r is not None and r.status_code in (200, 201):
        return True, r.json().get('id', '')
    print('   ⚠️ Discord dijo %s' % (r.status_code if r is not None else '—'))
    return False, ''


def _di(t):
    return t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S+00:00')


# ═══ LO QUE CORRE ═════════════════════════════════════════════════════════════════════════════════════════════════════

def evento(publicar=False, cuando_txt='', sv=''):
    """📅 La idea 1: la recomendación y, con `--publicar`, el aviso (si está prendido y pasaron 30 días)."""
    H, _T = medir_horario()
    b = H['mejor']
    print('   📅 inactivos (45 días o más): %d · con Discord: %d%s' % (
        H['inactivos'], H['con_discord'], (' · en DRA: %d · con el rol: %d' % (H['en_dra'], H['con_rol'])) if 'en_dra' in H else ''))
    if not b:
        print('   📅 no hay con qué recomendar un turno')
        return None
    print('   📅 el mejor turno: %s %s ET en %s · le queda bien a %d de los %d %s (para %d es SU turno)' % (
        DIAS[b['dia']], hora_txt(b['hora']), b['sv'], b['entran'], H['de'],
        'inactivos que están en DRA (los que ven de-regreso)' if 'en_dra' in H else 'inactivos con Discord', b['suyo']))
    tb = (H.get('todos') or {}).get('mejor')
    if 'en_dra' in H and tb:
        print('   📅 contando también a los que no están en DRA: %s %s ET en %s · %d de %d' % (
            DIAS[tb['dia']], hora_txt(tb['hora']), tb['sv'], tb['entran'], H['todos']['de']))
    for f in H['top'][1:]:
        print('      también: %s %s ET (%s) · %d' % (DIAS[f['dia']], hora_txt(f['hora']), f['sv'], f['entran']))
    if H['por_sv']:
        print('   📅 el servidor de cada uno (donde más jugó en su turno): %s' % ', '.join('%s %d' % kv for kv in list(H['por_sv'].items())[:6]))
    if cuando_txt:
        cuando = dt.datetime.strptime(cuando_txt, '%Y-%m-%d %H:%M').replace(tzinfo=_et())
    else:
        cuando = proxima(b['dia'], b['hora'])
    msg = msg_evento(cuando, sv or b['sv'], proximos_eventos())
    if not publicar:
        print('   (simulacro: el aviso sería para %s %s ET; `--publicar` lo manda)' % (dia_txt(cuando), hora_txt(cuando.astimezone(_et()).hour)))
        return msg
    if not ENCENDIDO['evento']:
        print('   ⏸️ apagado: `ENCENDIDO["evento"] = True` en bot/regreso.py, con el sí de Dlx')
        return msg
    est = leer_estado()
    ok, motivo = puede_evento(est)
    if not ok:
        print('   ⏸️ no sale: %s' % motivo)
        return msg
    hecho, mid = mandar(CANAL_REGRESO, msg)
    if hecho:
        est['evento'] = {'ultimo': _di(ahora_utc()), 'para': _di(cuando)}
        guardar_estado(est)
        print('   ✅ el aviso salió en de-regreso')
    return msg


def nostalgia(publicar=False, ciclo=False):
    """📼 La idea 4: los candidatos de hoy y, con `--publicar` (o el ciclo en su franja), «¿Te acuerdas?» del mejor A LA
    CAMPANA de los dos (`/regreso/nostalgia`: el objeto la deja en su bandeja y el buzón la lleva a su hilo de DRA). El post
    público en #conversacion, sólo con `nostalgia_publica`. Devuelve `(avisos, post público)`."""
    est = leer_estado()
    G = grabados_nostalgia()
    todos = candidatos(est, G, todos=True)
    ok = [c for c in todos if not c['no']]
    motivos = Counter(c['no'] for c in todos if c['no'])
    print('   📼 batallas en video o grabadas: %d · pueden salir hoy: %d (con un inactivo y un activo: %d)%s' % (
        len(todos), len(ok), sum(1 for c in ok if c['inact_n'] == 1),
        (' · fuera: ' + ', '.join('%s %d' % kv for kv in motivos.most_common())) if motivos else ''))
    print('   📼 de los eventos grabados: %s' % ('sin datos del objeto' if G is None else '%d batallas' % len(G.get('batallas') or [])))
    if not ok:
        return None, None
    c = ok[0]
    if not CALLADO and not ciclo:
        for x in ok[:5]:
            print('      %5.1f  %s vs %s · %s · %s%s' % (x['puntaje'], x['a'], x['b'], x['evento'][:40], x['dia'],
                                                    ' · inactivo: %s' % (x['a'] if x['inactivo'] == x['ids'][0] else x['b']) if x['inactivo'] else ''))
    avisos = avisos_nostalgia(c)
    msg = msg_nostalgia(c, con_revanchas=ENCENDIDO['revancha'])
    if not publicar:
        return avisos, msg
    if not ENCENDIDO['nostalgia']:
        print('   ⏸️ apagado: `ENCENDIDO["nostalgia"] = True` en bot/regreso.py, con el sí de Dlx')
        return avisos, msg
    puede, motivo = puede_nostalgia(est)
    if not puede:
        print('   ⏸️ no sale: %s' % motivo)
        return avisos, msg
    import grabados as GB
    if not ciclo:
        al_objeto()                                      # a mano: el interruptor de la nostalgia tiene que estar en el objeto
    st, j = GB._al_worker('/regreso/nostalgia', {'items': avisos})
    hecho = st == 200 and bool(j.get('ok'))
    print('   📼 a la campana de los dos: %s' % ('%d puestos · %d ya tenían uno este mes' % (j.get('puestos', 0), j.get('tope', 0))
                                                if hecho else 'el objeto no lo tomó (%s)' % st))
    if hecho and ENCENDIDO['nostalgia_publica']:
        pub = [x for x in candidatos(est, G, publica=True) if x['id'] == c['id']]
        if pub:
            ok_pub, _mid = mandar(CANAL_CONVERSACION, msg)
            print('   📼 y el post público en #conversacion: %s' % ('salió' if ok_pub else 'no salió'))
    if hecho:
        hoy = ahora_utc().astimezone(_et()).date().isoformat()
        N = est.get('nostalgia') or {}
        N['dia'] = hoy
        N['usadas'] = (N.get('usadas') or [])[-400:] + [c['id']]
        per = {d: dia for d, dia in (N.get('personas') or {}).items()
               if (dt.date.fromisoformat(hoy) - dt.date.fromisoformat(dia)).days < NOSTALGIA_REPITE_DIAS}
        for d in c['ids']:
            per[d] = hoy
        N['personas'] = per
        est['nostalgia'] = N
        guardar_estado(est)
        print('   ✅ «¿Te acuerdas?» salió')
    return avisos, msg


def t2(publicar=False):
    est = leer_estado()
    puede, motivo = puede_t2(est)
    print('   🗓️ la T2: %s' % ('puede salir' if puede else motivo))
    msg = msg_t2()
    if not publicar:
        return msg
    if not ENCENDIDO['t2']:
        print('   ⏸️ apagado: `ENCENDIDO["t2"] = True` en bot/regreso.py, con el sí de Dlx')
        return msg
    if not puede:
        return msg
    hecho, _mid = mandar(CANAL_T2, msg)
    if hecho:
        est['t2'] = {'enviado': _di(ahora_utc())}
        guardar_estado(est)
        print('   ✅ el anuncio de la T2 salió')
    return msg


def push(publicar=False, ciclo=False):
    """🔔 La idea 6: la cola de mañana, al objeto (que manda sólo a quien tiene avisos y una vez por semana)."""
    est = leer_estado()
    hoy = ahora_utc().astimezone(_et())
    try:
        import foros_dra as FD
        P = FD.proximos()
    except Exception:                                    # noqa: BLE001
        P = {}
    L = push_lista(datos(), P)
    print('   🔔 inactivos con un evento mañana a su hora: %d' % len(L))
    if not publicar:
        return L
    if not ENCENDIDO['push']:
        print('   ⏸️ apagado: `ENCENDIDO["push"] = True` en bot/regreso.py, con el sí de Dlx')
        return L
    if ciclo and (hoy.hour < PUSH_DESDE_H or (est.get('push') or {}).get('dia') == hoy.date().isoformat()):
        return L
    import grabados as GB
    st, j = GB._al_worker('/regreso/push', {'lista': L})
    print('   🔔 el objeto: %s' % ('enviados %d · sin dispositivo %d · ya tenían uno esta semana %d' % (
        j.get('enviados', 0), j.get('sin_sub', 0), j.get('tope', 0)) if st == 200 else 'no contestó (%s)' % st))
    if st == 200:
        est['push'] = {'dia': hoy.date().isoformat()}
        guardar_estado(est)
    return L


def al_objeto(D=None):
    """🔁 2 y 3: los interruptores y las listas, al objeto (sólo si cambiaron: la huella queda en el estado)."""
    est = leer_estado()
    P = para_objeto(D)
    h = hashlib.sha256(json.dumps(P, sort_keys=True, ensure_ascii=False).encode('utf-8')).hexdigest()[:16]
    print('   🔁 al objeto: revancha %s · crew %s · push %s · nostalgia %s · %d con revanchas · %d con crew' % (
        'sí' if P['on']['revancha'] else 'no', 'sí' if P['on']['crew'] else 'no', 'sí' if P['on']['push'] else 'no',
        'sí' if P['on']['nostalgia'] else 'no',
        len(P['rev']), len(P['crew'])))
    if est.get('objeto') == h:
        return P
    import grabados as GB
    st, j = GB._al_worker('/regreso/ciclo', P)
    if st == 200 and j.get('ok'):
        est['objeto'] = h
        guardar_estado(est)
    else:
        print('   ⚠️ el objeto no lo tomó (%s)' % st)
    return P


def ciclo():
    """Lo del ciclo: SÓLO lo prendido. Todo apagado = no lee nada ni escribe nada (salvo apagar el objeto si alguna vez
    estuvo prendido)."""
    est = leer_estado()
    if not any(ENCENDIDO.values()):
        if est.get('objeto'):
            al_objeto()                                  # se apagó: el objeto se entera y borra lo suyo
        print('   🔁 los que vuelven: todo apagado')
        return
    if ENCENDIDO['revancha'] or ENCENDIDO['crew'] or ENCENDIDO['push'] or ENCENDIDO['nostalgia'] or est.get('objeto'):
        al_objeto()
    if ENCENDIDO['nostalgia'] and puede_nostalgia(est)[0]:
        nostalgia(publicar=True, ciclo=True)
    if ENCENDIDO['t2'] and puede_t2(est)[0]:
        t2(publicar=True)
    if ENCENDIDO['push']:
        push(publicar=True, ciclo=True)


# ═══ LAS IMÁGENES Y LAS VISTAS PREVIAS ═══════════════════════════════════════════════════════════════════════════════

def dibujar(carpeta=IMG_DIR):
    """Los cinco carteles, UNA vez, con el estilo del banner de Dlx y el UL blanco (`paneles_dra.html_cartel()`)."""
    import paneles_dra as PD
    os.makedirs(carpeta, exist_ok=True)
    out = {}
    for k, (a, g, l) in CARTELES.items():
        htm = PD.html_cartel(a, g, l)
        assert 'ul-blanco' in PD.LOGO_CARTEL and 'ul.png' not in htm
        ruta = os.path.join(carpeta, k + '.png')
        PD.foto(htm, ruta)
        try:
            from PIL import Image
            im = Image.open(ruta)
            im.convert('RGB').save(ruta, optimize=True)
        except Exception:                                # noqa: BLE001
            pass
        out[k] = ruta
        print('   🪧 %-9s %s (%d KB)' % (k, ruta, os.path.getsize(ruta) // 1024))
    return out


def vista(carpeta):
    """🖼️ Todo lo que saldría, sin tocar Discord: los carteles, cada mensaje como se ve en Discord (390 y 1333 px de
    ancho) y los números de hoy en `numeros.json`."""
    import vista_discord as VD
    os.makedirs(carpeta, exist_ok=True)
    imgs = dibujar(os.path.join(carpeta, 'carteles'))
    locales = {url_img(k): 'file:///' + v.replace('\\', '/') for k, v in imgs.items()}
    D = datos()
    nombres = {d: q for d, q in D['nombre_de'].items()}
    nombres[ROL_INACTIVO] = 'Inactivo'
    H, _T = medir_horario()
    b = H['mejor']
    cuando = proxima(b['dia'], b['hora']) if b else ahora_utc() + dt.timedelta(days=3)
    est = leer_estado()
    G = grabados_nostalgia()
    cs = candidatos(est, G, todos=True)
    ok = [c for c in cs if not c['no']]
    msgs = {'evento': msg_evento(cuando, (b or {}).get('sv') or 'FFA', proximos_eventos()), 't2': msg_t2()}
    if ok:
        msgs['nostalgia_publica'] = msg_nostalgia(ok[0], con_revanchas=True)
        for x in avisos_nostalgia(ok[0], revancha=True):
            msgs['nostalgia_buzon_' + ('inactivo' if x[1].endswith(':i') else 'activo')] = VD.buzon(x, nombres.get(x[0], ''))
    # las dos del objeto: las mismas piezas que arma bot/regreso.js (`msgLlamado()`), con un caso real
    L = listas(D) or (revanchas(D), crews_inactivos(D))
    rv, cr = L
    ej = next(((d, v[0]) for d, v in rv.items()), None)
    if ej:
        msgs['revancha'] = VD.desde_js('revancha', {'de': ej[0], 'a': ej[1][0], 'evento': ej[1][1], 'll': ej[1][2],
                                                    'dia': ej[1][3], 'ronda': ej[1][4]})
    ejc = next(((d, v) for d, v in cr.items()), None)
    if ejc:
        msgs['crew'] = VD.desde_js('crew', {'de': ejc[0], 'a': ejc[1][3][0][0], 'crew': ejc[1][1], 'dias': ejc[1][3][0][1]})
    if ej:
        msgs['revanchas_efimero'] = VD.desde_js('panel', {'quien': ej[0], 'rev': rv[ej[0]][:3], 'crew': cr.get(ej[0])})
    canales = {'evento': '✦🔁・de-regreso', 't2': '〢🌍〉rankings-liga-global', 'nostalgia_publica': '💬˚┊conversacion (opción)',
               'nostalgia_buzon_inactivo': '📬˚┊tus avisos (hilo privado)', 'nostalgia_buzon_activo': '📬˚┊tus avisos (hilo privado)',
               'revancha': '✦🔁・de-regreso', 'crew': '✦🔁・de-regreso (o el hilo de la crew)', 'revanchas_efimero': '💬˚┊conversacion · sólo tú'}
    for k, m in msgs.items():
        with io.open(os.path.join(carpeta, k + '.json'), 'w', encoding='utf-8') as f:
            json.dump(m, f, ensure_ascii=False, indent=1)
        for w in (390, 1333):
            r = VD.png(m, os.path.join(carpeta, '%s_%d.png' % (k, w)), ancho=w, canal=canales.get(k, ''), nombres=nombres,
                       locales=locales, efimero=k.endswith('efimero'))
            print('   🖼️ %s' % r)
    numeros = {'horario': {k: v for k, v in H.items()}, 'nostalgia': {
        'total': len(cs), 'pueden': len(ok), 'con_inactivo_y_activo': sum(1 for c in ok if c['inact_n'] == 1),
        'fuera': dict(Counter(c['no'] for c in cs if c['no'])),
        'grabados': None if G is None else len(G.get('batallas') or []),
        'top': [{k: c.get(k) for k in ('puntaje', 'a', 'b', 'evento', 'dia', 'fuente', 'ronda', 'ganador', 'vistas')} for c in ok[:8]]},
        'revancha': {'activos_con_revancha': len(rv), 'pares': sum(len(v) for v in rv.values()),
                     'inactivos_llamables': len({x[0] for v in rv.values() for x in v})},
        'crew': {'activos_con_crew_inactiva': len(cr), 'inactivos_en_crews': len({x[0] for v in cr.values() for x in v[3]})},
        'push': {'manana': len(push_lista(D, _proximos_seguro()))}}
    with io.open(os.path.join(carpeta, 'numeros.json'), 'w', encoding='utf-8') as f:
        json.dump(numeros, f, ensure_ascii=False, indent=1, default=str)
    print('   📊 %s' % os.path.join(carpeta, 'numeros.json'))
    return numeros


def _proximos_seguro():
    try:
        import foros_dra as FD
        return FD.proximos()
    except Exception:                                    # noqa: BLE001
        return {}


# ═══ EL SELF-CHECK (sin red) ═══════════════════════════════════════════════════════════════════════════════════════════

def suena_afuera(m):
    """🔔 Dlx, 28/11/2026: una mención ADENTRO del recuadro no avisa. `[]` si todo lo que `allowed_mentions` deja sonar está
    en un texto de arriba de todo (afuera del recuadro); si no, lo que quedó adentro. Lo mismo que `suenaAfuera()` de
    bot/regreso.js. Pura."""
    am = (m or {}).get('allowed_mentions') or {}
    quieren = ['<@%s>' % u for u in am.get('users') or []] + ['<@&%s>' % r for r in am.get('roles') or []]
    afuera = ' '.join(str(c.get('content') or '') for c in (m or {}).get('components') or [] if c.get('type') == 10)
    return [q for q in quieren if q not in afuera]


def _self_check():
    print('\n  regreso.py — self-check\n')
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '❌', que))

    # (28/11/2026, Dlx: «1. sí» a prender «¿Te acuerdas?» y la revancha; y el 12/12/2026, «dale», el push de «a tu hora»)
    ok(set(ENCENDIDO) == {'evento', 'revancha', 'crew', 'nostalgia', 'nostalgia_publica', 't2', 'push'}
       and {k for k, v in ENCENDIDO.items() if v} == {'revancha', 'crew', 'nostalgia', 'push'},
       'las seis (y el post público de la nostalgia, aparte) existen; prendidas la nostalgia (a tus avisos), la revancha, «Tu crew te reclama» y «a tu hora», con el sí de Dlx')
    U = dt.timezone.utc
    et = _et()
    # 1 · el horario
    sab21 = dt.datetime(2026, 10, 3, 21, 10, tzinfo=et)     # sábado
    fs = [(1, 'FFA', sab21, 'Ana'), (2, 'FFA', sab21 + dt.timedelta(days=7), 'Ana'), (3, 'DDF', sab21 + dt.timedelta(hours=1), 'Beto'),
          (4, 'DDF', sab21 - dt.timedelta(days=2, hours=3), 'Caro'), (5, 'FFA', sab21 + dt.timedelta(days=14), 'Zoe')]
    T = turnos(fs, {'Ana', 'Beto', 'Caro'})
    ok(su_turno(T['Ana'])[:2] == (5, 21) and su_turno(T['Ana'])[2] == 'FFA', 'el turno de cada uno: el día y la hora en que más jugó, y su servidor')
    H = horario(T)
    ok(H['mejor']['dia'] == 5 and H['mejor']['entran'] == 2 and H['de'] == 3, 'el mejor turno es el que le queda bien a más (sábado: Ana y Beto)')
    ok(all(not (3 <= f['hora'] < 11) for f in H['top']), 'de madrugada (3 a 11 AM ET) no se propone nada')
    ok('Zoe' not in T, 'sólo cuentan los inactivos')
    p = proxima(5, 21, dt.datetime(2026, 11, 27, 15, tzinfo=et))
    ok(p.weekday() == 5 and p.hour == 21 and (p.date() - dt.date(2026, 11, 27)).days >= 2, 'la fecha: el próximo sábado con 2 días para anunciarlo')
    # el aviso del evento
    m = msg_evento(p, 'FFA')
    ok(m['allowed_mentions'] == {'parse': [], 'roles': [ROL_INACTIVO]} and m['components'][0]['content'] == '<@&%s>' % ROL_INACTIVO,
       'el evento menciona SÓLO al rol Inactivo')
    ok(not suena_afuera(m), 'el evento: la mención que suena va AFUERA del recuadro')
    ok(m['flags'] == V2 and m['components'][1]['components'][0]['type'] == 12, 'V2, con el cartel arriba')
    bots = m['components'][2]['components']
    ok(bots[0]['custom_id'] == BOTON_ANOTARME and bots[1]['style'] == 5, 'botones: «Anotarme» (el del panel De regreso) y la página')
    txt = json.dumps(m, ensure_ascii=False)
    ok('—' not in txt and not re.search(r'\b(vos|ten[ée]s|pod[ée]s|jug[áa]s)\b', txt), 'en tú y sin rayas largas')
    ok(puede_evento({'evento': {'ultimo': _di(ahora_utc() - dt.timedelta(days=29))}})[0] is False
       and puede_evento({'evento': {'ultimo': _di(ahora_utc() - dt.timedelta(days=31))}})[0], 'una vez cada 30 días')
    # 4 · nostalgia
    c = {'fuente': 'video', 'a': 'A', 'b': 'B', 'dia': '2026-10-01', 'inact_n': 1, 'votos': '2–1', 'ronda': 'final', 'vistas': 600, 'dur': 0}
    fama = {'A': 40, 'B': 40}
    p1 = puntaje(c, fama, dt.date(2026, 11, 28))
    p2 = puntaje(dict(c, inact_n=0, votos='3–0', ronda='octavos', vistas=0), {'A': 1, 'B': 1}, dt.date(2026, 11, 28))
    ok(p1 > p2 + 70, 'el puntaje prefiere un inactivo con un activo, cerrada, final, conocidos y bien vista (%.1f contra %.1f)' % (p1, p2))
    ok(puntaje(dict(c, inact_n=2), fama, dt.date(2026, 11, 28)) < p1, 'los dos inactivos valen menos que uno y uno')
    cn = dict(c, id='yt:abcdefghijk', ids=['100000000000000001', '100000000000000002'], inactivo='100000000000000001', dias_inactivo=50,
              evento='LA COPA', sv='FFA', ganador='A', url='https://www.youtube.com/watch?v=xxxxxxxxxxx')
    mn = msg_nostalgia(cn)
    ok(mn['allowed_mentions'] == {'parse': [], 'users': ['100000000000000001', '100000000000000002']}, 'la nostalgia pública menciona a los dos y a nadie más')
    ok(not suena_afuera(mn) and '<@' not in json.dumps(mn['components'][1]), 'la nostalgia pública: las menciones afuera del recuadro, adentro los nombres')
    av = avisos_nostalgia(cn, revancha=True)
    ok(len(av) == 2 and av[0][1].endswith(':i') and av[1][1].endswith(':ar') and av[0][1].split(':')[1] == av[1][1].split(':')[1],
       'a la campana de los dos: el inactivo con «Anotarme» (`:i`), el que juega con «Mis revanchas» (`:ar`)')
    ok(all(x[2].startswith('📼 ¿Te acuerdas?') and '<@' not in x[3] and len(x[2]) <= 120 and len(x[3]) <= 240 for x in av)
       and 'Hace 50 días que no compites' in av[0][3] and '¿le pides la revancha?' in av[1][3], 'cada uno con su texto, sin menciones')
    ok(avisos_nostalgia(cn, revancha=False)[1][1].endswith(':a'), 'sin la revancha prendida, el que juega no lleva «Mis revanchas»')
    ok(BOTON_REVANCHAS not in json.dumps(mn) and BOTON_REVANCHAS in json.dumps(msg_nostalgia(cn, con_revanchas=True)),
       '«Mis revanchas» sólo con la revancha prendida')
    G = {'batallas': [{'ev': 'e1', 'k': 3, 'll': 700, 'nombres': ['A', 'B'], 'ids': ['1', '2'], 'previa': True, 'retirada': False, 'dia': '2026-11-01', 'nombre': 'X', 'dur': 90},
                      {'ev': 'e1', 'k': 4, 'll': 700, 'nombres': ['C', 'D'], 'previa': True, 'retirada': True, 'dia': '2026-11-01'},
                      {'ev': 'e1', 'k': 5, 'll': 700, 'nombres': ['E + F', 'G + H'], 'previa': True, 'dia': '2026-11-01'},
                      {'ev': 'e1', 'k': 6, 'll': 700, 'nombres': ['I', 'J'], 'previa': False, 'dia': '2026-11-01'}]}
    g = de_grabados(G, lambda n: n)
    ok(len(g) == 1 and g[0]['url'].endswith('/llave/700?t=3-0'), 'de lo grabado: sólo 1 contra 1, sin retirar y con su adelanto; el link va a la llave')
    vs = {'videos': {'abcdefghijk': ['A 🆚 B | Final | LA COPA', 'FFA', ['A', 'B']], 'zzzzzzzzzzz': ['C vs D', 'FFA', ['C']]},
          'meta': {'abcdefghijk': ['2026-10-01T00:00:00Z', 300]}}
    v = de_videos(vs, None, lambda n: n)
    ok(len(v) == 1 and v[0]['ronda'] == 'final' and v[0]['portada'].startswith('https://i.ytimg.com/'), 'de los videos: sólo los de dos personas, con su portada')
    ok(puede_nostalgia({}, dt.datetime(2026, 11, 28, 20, 30, tzinfo=et))[0]
       and not puede_nostalgia({}, dt.datetime(2026, 11, 28, 15, tzinfo=et))[0]
       and not puede_nostalgia({'nostalgia': {'dia': '2026-11-28'}}, dt.datetime(2026, 11, 28, 20, 30, tzinfo=et))[0],
       'una por día, en su franja')
    # 5 · la T2
    f2 = {'t2': ('2030-02-04', '2030-05-05')}    # una fecha de mentira: la de verdad la pone comun/temporada.py
    ok(not puede_t2({}, dt.datetime(2030, 2, 4, 10, 59, tzinfo=et), gala=True, fechas=f2)[0]
       and not puede_t2({}, dt.datetime(2030, 2, 4, 11, 5, tzinfo=et), gala=False, fechas=f2)[0]
       and puede_t2({}, dt.datetime(2030, 2, 4, 11, 5, tzinfo=et), gala=True, fechas=f2)[0]
       and not puede_t2({'t2': {'enviado': 'x'}}, dt.datetime(2030, 2, 5, tzinfo=et), gala=True, fechas=f2)[0]
       and not puede_t2({}, dt.datetime(2030, 2, 5, tzinfo=et), gala=True, fechas={'t1': ('2026-09-22', '2026-12-31')})[0],
       'la T2: el día que arranca desde las 11 AM ET, con la gala nominada y una vez; sin fecha, nunca')
    m2 = msg_t2()
    ok(m2['allowed_mentions'] == {'parse': [], 'roles': [ROL_INACTIVO]} and not suena_afuera(m2), 'la T2 menciona sólo al rol Inactivo, afuera del recuadro')
    # 6 · push
    Dp = {'fs': [(1, 'FFA', sab21, 'Ana'), (2, 'FFA', sab21 + dt.timedelta(days=7), 'Ana')], 'nombre_de': {'100000000000000001': 'Ana'},
          'inact_ids': {'100000000000000001': [60, '2026-10-10']}}
    viernes = dt.datetime(2026, 12, 4, 15, tzinfo=et)
    ev = {'FFA': [['LA COPA', int(dt.datetime(2026, 12, 5, 21, 30, tzinfo=et).timestamp()), '']],
          'DDF': [['OTRA', int(dt.datetime(2026, 12, 5, 15, tzinfo=et).timestamp()), '']]}
    L = push_lista(Dp, ev, viernes.astimezone(U))
    ok(len(L) == 1 and 'LA COPA' in L[0][2] and L[0][3].endswith('/eventos'), 'push: el evento de mañana a su hora, el de su servidor')
    ok(push_lista(Dp, ev, (viernes + dt.timedelta(days=1)).astimezone(U)) == [], 'push: si mañana no es su día, nada')
    # las imágenes
    ok(url_img('evento').startswith(WEB + '/discord/regreso/') and set(CARTELES) == {'evento', 'nostalgia', 'revancha', 'crew', 't2'},
       'cinco carteles fijos, servidos por Pages')
    # el JS dice lo mismo
    js = io.open(os.path.join(SCR, 'regreso.js'), encoding='utf-8').read()
    ok('suenaAfuera' in js and 'regreso-nostalgia' in js, 'bot/regreso.js revisa la misma regla y recibe la nostalgia')
    ok(("CANAL_REGRESO = '%s'" % CANAL_REGRESO) in js and ("IMG_V = '%s'" % IMG_V) in js and ("PUSH_DIAS = %d" % PUSH_DIAS) in js,
       'bot/regreso.js usa el mismo canal, la misma versión de imagen y el mismo tope de push')
    ok(('@me/' + 'channels') not in io.open(__file__, encoding='utf-8').read(), 'ningún DM (herramientas/sin_dm.py lo vigila también)')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal == 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    a = sys.argv[1:]
    if '--auto' in a:
        return 0 if _self_check() else 1

    def arg(k):
        return a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else ''
    pub = '--publicar' in a
    if '--ciclo' in a:
        try:
            ciclo()
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ los que vuelven fallaron: %s' % type(e).__name__)
        return 0
    if '--dibujar' in a:
        dibujar()
        return 0
    if '--vista' in a:
        car = arg('--vista') if arg('--vista') and not arg('--vista').startswith('--') else os.path.join(
            os.environ.get('TEMP', '/tmp'), 'regreso')
        vista(car)
        return 0
    if '--evento' in a:
        evento(pub, arg('--cuando'), arg('--servidor'))
        return 0
    if '--nostalgia' in a:
        nostalgia(pub)
        return 0
    if '--t2' in a:
        t2(pub)
        return 0
    if '--push' in a:
        push(pub)
        return 0
    evento(False)
    nostalgia(False)
    t2(False)
    push(False)
    D = datos()
    rv, cr = revanchas(D), crews_inactivos(D)
    L = listas(D)
    print('   ⚔️ revancha: %d que juegan tienen un rival inactivo que les ganó (%d pares, %d inactivos)%s' % (
        len(rv), sum(len(v) for v in rv.values()), len({x[0] for v in rv.values() for x in v}),
        (' · con el inactivo en DRA (le suena): %d que juegan, %d inactivos' % (len(L[0]), len({x[0] for v in L[0].values() for x in v})))
        if L else ''))
    print('   🛡️ crew: %d que juegan tienen a alguien de su crew inactivo (%d inactivos en crews)%s' % (
        len(cr), len({x[0] for v in cr.values() for x in v[3]}),
        (' · en DRA: %d que juegan, %d inactivos' % (len(L[1]), len({x[0] for v in L[1].values() for x in v[3]}))) if L else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
