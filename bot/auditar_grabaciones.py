# -*- coding: utf-8 -*-
"""🎙️ ¿ULAYA GRABÓ CADA EVENTO? La auditoría de todos los días (Dlx, 25/11/2026: el #1 de la tanda que aprobó).

Cada llave que se jugó en un servidor de la Liga tendría que tener su grabación. El 25/11 se miró a mano y del 22/11 al
24/11 FFA tenía 8 de 8, y afuera de FFA faltaba casi la mitad: DANGER WORLD publica sus llaves en «「🥊」𝗕𝗥𝗔𝗖𝗞𝗘𝗧𝗦» y el
bot en vivo sólo leía canales llamados «llave» (arreglado ese día en `subir_datos._canales_llaves()`), el canal de UFLUC
entró tarde, el 24/11 de 3 a 7 PM ET el Durable Object estuvo caído (cupo de filas) y en FRZ aislaron a ULAYA. Nada de
eso avisó: se vio dos eventos después. Esto lo mira solo, una vez por día, y dice qué faltó y por qué (si se sabe).

🔑 DE DÓNDE SALE (todo es lectura):
  · las llaves: `datos/llaves_t1.json` y `datos/llaves_sin_sumar.json` (las de los servidores que no suman también se
    graban). La hora de una llave es la de su mensaje: el ID del link es un snowflake.
  · las grabaciones: el canal de Logs, donde ULAYA entrega «🎙️ **Grabación** · <servidor> · <#canal>» con la hora de
    arranque y lo que duró (`entregar()` de `grabador/index.js`), unos 20 min después de terminar (la mezcla).
  · las fallas: el mismo canal, «⚠️ **No pude entrar a grabar**» / «Me sacaron de la llamada» con su «Por qué:»
    (`textoFalla()` de `grabador/entrada.js`; se EDITA con cada intento, así que va de la creación a la edición).
  · el servidor de cada canal: `GET /channels/<id>`, guardado. ⚠️ NUNCA POR EL NOMBRE: los nombres son letras de
    fantasía («𝐖𝐎𝐑𝐋𝐃 𝐎𝐅 𝐅𝐑𝐄𝐄») y cambian.

🔑 GRABADA = mismo servidor y la llave publicada entre el arranque − 45 min y el final + 45 min. Una grabación cubre
varias llaves del mismo servidor (una noche con dos eventos seguidos). Y dos arreglos del 26/12/2026:
  · si ya hay batallas separadas de esa llave (`datos/grabadas.json`, por el id de su mensaje), se grabó, sin mirar la hora: ULAYA
    entró 46 min después de publicada la de WOF del 24/12 y se la daba por perdida, con una batalla ya entregada.
  · una COPIA de la llave publicada más de 2 h después no la salva: el «Regional La Habana» de UFLUC (17/12, 2:40 PM) no se
    grabó, y su copia de las 6:49 PM caía en la grabación de otro evento. Se daba por grabado y no avisó nadie.

🔑 LA CAUSA, SÓLO SI HAY CON QUÉ DECIRLA: el bot no está en el servidor · el canal de la llave no se leía en vivo ·
ULAYA aislada AHORA · un aviso de falla cerca de esa hora (con su «Por qué», citado) · una entrega vacía. Si no hay
nada: «sin causa conocida». ⚠️ No se inventa: la caída del Durable Object del 24/11 no deja rastro acá y sale así.

🔑 LOS QUE NO CUENTAN van aparte, como «el bot no está»: las llaves de un servidor que no es socio confirmado, o cuyo
servidor de Discord no tiene al bot. No son una falla de ULAYA.

🔑 LO QUE PARECE UN EVENTO Y NO ES (26/12/2026, buscando por qué se quedaban eventos sin grabar): de seis, tres no eran. Una plantilla
sin llenar publicada en el chat del staff («SINEDITAR», SR 21/12) y una llave vuelta a publicar días después con los mismos resultados
(LKR 20/12, igual a la del 14/12, que sí se grabó). `no_es_evento()` las aparta: ni faltan ni cuentan como grabadas.

🔑 SE GRABÓ Y NO LLEGÓ. ULAYA cambia su apodo a «🔴 | …» al entrar y lo devuelve al salir, y Discord lo guarda en el registro de auditoría:
con eso se ve que «RED BULL MINUTOS» (FVS 12/12) se grabó entera, de 5:54 a 7:26 PM, y la entrega no llegó nunca. Hace falta que el bot
pueda ver el registro de ese servidor; donde no puede, no se dice nada.

🎙️ A PENDIENTES DEL DASHBOARD, SIN MENSAJES (Dlx, 26/12/2026: quiere que se graben TODOS). La misma lista va al objeto del Worker
(`/avisos/sin-grabar-ciclo`, bot/sin_grabar.js) dos veces: en la última vuelta de la noche, desde las `NOCHE_H` AM ET, y al mediodía, que
la corrige con lo que se entregó de madrugada. Suma lo anunciado que quedó sin llave y sin grabación (`anunciados_sin_nada()`).

📨 LA SALIDA: si al día anterior (hora del este) le faltó algo, UN mensaje al canal de Logs, una línea por evento,
una vez por día (desde las 12 PM ET, como los chats: el ciclo no corre de 3 a 11 AM). Y si el MISMO servidor perdió 2
o más en los últimos 3 días, un DM a Dlx con `alertar.alertar()` (que se calla 6 h). Nunca menciona a nadie.

⚠️ EL RECUERDO SOBREVIVE AL RUNNER: `datos/grabaciones_auditoria.json` está en el `ARCHIVOS` de `bot/ci/guardar.sh`.
Sin eso cada corrida arrancaría sin memoria y mandaría el resumen cada media hora (lo que le pasó a `avisar.py`).

⚠️ NUNCA HACE FALLAR AL CICLO: sin token, sin Discord o con un error, lo dice y sale bien. Lo corre el paso 2b8k.

Uso:
    python bot/auditar_grabaciones.py --auto              el self-check, sin red
    python bot/auditar_grabaciones.py --ver [--dia AAAA-MM-DD]   qué mandaría (lee Discord, no manda ni guarda nada)
    python bot/auditar_grabaciones.py --aplicar           lo del ciclo: si toca, audita, manda y anota
"""
import datetime as dt
import io
import json
import os
import re
import sys
import time

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
API = 'https://discord.com/api/v10'
ESTADO = os.path.join(BASE, 'datos', 'grabaciones_auditoria.json')
#: el canal de Logs de DRA: donde ULAYA entrega y avisa sus fallas, y donde va el resumen
LOGS = '1504110449535483924'
#: ULAYA (el mismo usuario que el bot del ciclo); si `/users/@me` no contesta, se usa éste
ULAYA = '1550026808404217926'
#: la grabación en TODOS los servidores arrancó el 22/11/2026: antes no hay qué auditar
DESDE = '2026-11-22'
#: cuánto antes del arranque y después del final de una grabación puede caer su llave
MARGEN_MIN = 45
#: una copia de la llave publicada más de esto después de la primera ya no dice cuándo se hizo el evento
COPIA_MIN = 120
#: una falla «cerca»: desde 1 h antes de su primer intento hasta 3 h después del último (el evento sigue sin ella)
FALLA_ANTES_MIN, FALLA_DESPUES_MIN = 60, 180
#: la entrega sale ~20 min después de terminar (la mezcla)
MEZCLA_MIN = 20
#: desde qué hora del este se audita el día anterior (las entregas de la madrugada ya llegaron)
DESDE_H = 12
#: 🎙️ la última hora con ciclo antes de la madrugada (duerme de 3 a 11 AM ET): ahí se arma la lista de la noche
NOCHE_H = 2
#: una llave con los mismos resultados que otra del mismo servidor, con al menos estos raperos, es la misma vuelta a publicar
MISMA_MIN = 4
#: la regla de «el canal donde ya hubo una llave se lee en vivo» (`_canales_de_llaves_cargadas()`) existe desde este día
REGLA_CARGADAS = '2026-11-25'
#: cuántos días mira la repetición y desde cuántos perdidos del mismo servidor se le avisa a Dlx
VENTANA_DIAS, REPITE = 3, 2


# ── horas ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
def _tz():
    from zoneinfo import ZoneInfo
    return ZoneInfo('America/New_York')


def _ahora():
    return dt.datetime.now(dt.timezone.utc)


def hora_de_id(i):
    """La hora (UTC) de un snowflake de Discord."""
    return dt.datetime.fromtimestamp(((int(i) >> 22) + 1420070400000) / 1000, tz=dt.timezone.utc)


def hora_et(t):
    """«9:47 PM ET»."""
    return t.astimezone(_tz()).strftime('%I:%M %p').lstrip('0') + ' ET'


def dia_et(t):
    return t.astimezone(_tz()).strftime('%Y-%m-%d')


def _iso(s):
    if not s:
        return None
    x = dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))
    return x if x.tzinfo else x.replace(tzinfo=dt.timezone.utc)


def _ddmm(dia):
    return '%s/%s' % (dia[8:10], dia[5:7])


# ── leer lo que ULAYA dejó en Logs (puro) ──────────────────────────────────────────────────────────────────────────────
RE_ENC = re.compile(r'^🎙 \*\*Grabación\*\* · .* · <#(\d+)>')
RE_HORA = re.compile(r'(\d{1,2}):(\d{2}) (AM|PM) ET · (?:(\d+) h )?(\d+|NaN) min · (\d+) voces')
RE_SALIO = re.compile(r'salió porque ([^\n]*?)\.?(?:\n|$)')
RE_FALLA = re.compile(r'^⚠ \*\*(No pude entrar a grabar|Me sacaron de la llamada)\*\* · .* · <#(\d+)>')
#: ❔ «no entré a grabar» (`grabador/no_entro.js`, 25/12/2026): trae el servidor, así que no hay que buscarlo por el canal
RE_NO_ENTRO = re.compile(r'^❔ \*\*No entré a grabar\*\* · .* \((\d{15,22})\)(?: · <#(\d+)>)? · de (\d{1,2}):(\d{2}) (AM|PM)')
RE_PORQUE = re.compile(r'^Por qué: (.*)$', re.M)


def _arranque(hh, mm, ampm, t_msg, dur_min):
    """La hora de arranque (UTC) que dice el encabezado («9:47 PM ET», sin fecha): la de ese reloj más cercana a
    `t_msg − duración − la mezcla`, nunca después del mensaje."""
    h = int(hh) % 12 + (12 if ampm == 'PM' else 0)
    aprox = (t_msg - dt.timedelta(minutes=dur_min + MEZCLA_MIN)).astimezone(_tz())
    mejor = None
    for d in (-1, 0, 1):
        dd = (aprox + dt.timedelta(days=d)).date()
        c = dt.datetime(dd.year, dd.month, dd.day, h, int(mm), tzinfo=_tz()).astimezone(dt.timezone.utc)
        if c > t_msg:
            continue
        if mejor is None or abs((c - aprox).total_seconds()) < abs((mejor - aprox).total_seconds()):
            mejor = c
    return mejor


def leer_logs(mensajes, autor, guild_de):
    """`(grabaciones, fallas)` de los mensajes del canal de Logs (`[{id, author, content, timestamp, edited_timestamp}]`).

    grabación: `{guild, canal, ini, fin, voces, salio}` · falla: `{guild, canal, desde, hasta, titulo, porque}`.
    Una entrega vacía («NaN min · 0 voces», «No habló nadie») no es una grabación: es una falla, con su «salió porque».
    `guild_de`: `{canal: guild}` (sale de Discord); un canal que no está ahí queda con `guild` None.
    """
    grabs, fallas = [], []
    for m in mensajes or []:
        if str((m.get('author') or {}).get('id')) != str(autor):
            continue
        txt = (m.get('content') or '').replace('\ufe0f', '')
        t_msg = _iso(m.get('timestamp')) or hora_de_id(m['id'])
        e = RE_ENC.match(txt)
        if e:
            canal = e.group(1)
            h = RE_HORA.search(txt)
            sm = RE_SALIO.search(txt)
            salio = sm.group(1) if sm else ''
            if not h:
                continue
            dur = None if h.group(5) == 'NaN' else int(h.group(4) or 0) * 60 + int(h.group(5))
            voces = int(h.group(6))
            ini = _arranque(h.group(1), h.group(2), h.group(3), t_msg, dur or 0)
            if ini is None:
                continue
            if not dur or not voces or 'No habló nadie' in txt:
                fallas.append({'guild': guild_de.get(canal), 'canal': canal, 'desde': ini, 'hasta': t_msg,
                               'titulo': 'entrega vacía', 'porque': 'entró a las %s y salió porque %s' % (hora_et(ini), salio or '?')})
                continue
            grabs.append({'guild': guild_de.get(canal), 'canal': canal, 'ini': ini,
                          'fin': ini + dt.timedelta(minutes=dur), 'voces': voces, 'salio': salio})
            continue
        x = RE_NO_ENTRO.match(txt)
        if x:
            q = re.search(r'Por qué: (.*?)\.?$', txt, re.M)
            fallas.append({'guild': x.group(1), 'canal': x.group(2) or '', 'desde': _arranque(x.group(3), x.group(4), x.group(5), t_msg, 0) or t_msg,
                           'hasta': t_msg, 'titulo': 'No entré a grabar', 'porque': q.group(1) if q else ''})
            continue
        f = RE_FALLA.match(txt)
        if f:
            canal = f.group(2)
            p = RE_PORQUE.search(txt)
            porque = (p.group(1).strip().rstrip('.') if p else '').replace('**', '')
            fallas.append({'guild': guild_de.get(canal), 'canal': canal, 'desde': t_msg,
                           'hasta': _iso(m.get('edited_timestamp')) or t_msg, 'titulo': f.group(1), 'porque': porque})
    return grabs, fallas


def sin_servidor(grabs, mensajes, abrir):
    """Le pone servidor a las grabaciones que no lo tienen, con el adjunto de su propia entrega (`habla.json` o `batallas.json` dicen
    `servidor` e `inicio`). `abrir(adjunto)` → el json. Devuelve cuántas.

    🔴 25/12/2026: ULAYA dejó de ver dos llamadas (contestan 403) y sus servidores no las listan: tres grabaciones de verdad —Freestyle Zone 17
    y 18/12, Cypherhood 18/12— quedaron sin servidor, y la auditoría las daba por NO grabadas, «sin causa conocida»."""
    n = 0
    faltan = [g for g in grabs if not g['guild']]
    for m in mensajes or []:
        if not any(not g['guild'] for g in faltan):
            break
        t = _iso(m.get('timestamp')) or hora_de_id(m['id'])
        # la entrega sale cuando termina: sólo los mensajes de después, y de esa noche
        cerca = [g for g in faltan if not g['guild'] and dt.timedelta(0) <= t - g['fin'] <= dt.timedelta(hours=3)]
        for a in (m.get('attachments') or []) if cerca else ():
            if a.get('filename') not in ('habla.json', 'batallas.json'):
                continue
            j = abrir(a) or {}
            ini, sv = _iso(j.get('inicio')), str(j.get('servidor') or '')
            for g in cerca:
                if ini and sv.isdigit() and abs(ini - g['ini']) <= dt.timedelta(minutes=2):
                    g['guild'], n = sv, n + 1
    return n


def canales_de(mensajes, autor):
    """Los canales que nombran las entregas y fallas de ULAYA (para pedirle a Discord de qué servidor es cada uno)."""
    out = set()
    for m in mensajes or []:
        if str((m.get('author') or {}).get('id')) != str(autor):
            continue
        txt = (m.get('content') or '').replace('\ufe0f', '')
        x = RE_ENC.match(txt) or RE_FALLA.match(txt)
        if x:
            out.add(x.groups()[-1])
    return out


# ── lo que no es un evento, y lo que se grabó y no llegó (puro) ─────────────────────────────────────────────────────────
RE_PLANTILLA = re.compile(r'^\W*sin\s*edit\w*\W*$', re.I)


def no_es_evento(k, ll, todas):
    """'' si la llave `ll` (de número `k`) es de un evento, o por qué no. `todas`: `{k: llave}` de donde sale (`llaves_t1.json`)."""
    lados = [str(n) for r in ll.get('rondas') or [] for b in r.get('b') or [] for n in (b[0] if b and isinstance(b[0], list) else [])]
    if lados and all(RE_PLANTILLA.match(n) for n in lados):
        return 'es una plantilla sin llenar'
    tabla = ll.get('tabla') or []
    if len(tabla) >= MISMA_MIN:
        for k2, o in (todas or {}).items():
            if k2 != k and isinstance(o, dict) and o.get('sv') == ll.get('sv') and str(o.get('dia')) < str(ll.get('dia')) and o.get('tabla') == tabla:
                return 'es la misma llave del %s, publicada de nuevo' % _ddmm(o['dia'])
    return ''


def sesiones(entradas, yo):
    """`[(ini, fin)]` de cada vez que ULAYA llevó el apodo de grabar, del registro de auditoría de un servidor (cambios de apodo).
    La que no cerró queda con `fin=None`."""
    out, ab = [], None
    for e in sorted(entradas or [], key=lambda x: int(x['id'])):
        if str(e.get('target_id')) != str(yo):
            continue
        for c in e.get('changes') or []:
            if c.get('key') != 'nick':
                continue
            t, graba = hora_de_id(e['id']), str(c.get('new_value') or '').startswith('🔴')
            if graba and ab is None:
                ab = t
            elif not graba and ab is not None:
                out.append((ab, t))
                ab = None
    return out + ([(ab, None)] if ab else [])


def grabo_y_no_llego(ll, ses):
    """La sesión que cubre esa llave (una entrega de ahí ya la habría dado por grabada), o None."""
    m = dt.timedelta(minutes=MARGEN_MIN)
    return next(((a, b) for a, b in ses or [] if b and b - a >= dt.timedelta(minutes=5) and any(a - m <= t <= b + m for t in ll['ts'][:1])), None)


def era_socio(conf, dia):
    """🤝 ¿Ese día ya era socio? Quien entró solo con `/setup` lo es desde el día que lo corrió (`setup.desde`): lo que hizo antes no lo
    perdió ULAYA. MOB entró el 31/12/2026 y su llave del 30 salía como «no grabó»"""
    c = conf or {}
    # ⚠️ sólo quien ENTRÓ así: un socio de antes también puede correr `/setup` (un canal nuevo) y no por eso dejó de serlo
    desde = (c.get('setup') or {}).get('desde') if c.get('alta') == 'setup' else ''
    return bool(c.get('confirmado')) and str(dia) >= str(desde or '')


def anunciados_sin_nada(anuncios, llaves, grabs, svs, dias, hasta):
    """Lo anunciado esos días en un socio, sin una llave ni una grabación después: `[{k, sv, dia, nombre, guild, canal, ts}]`. Puede que no
    se haya hecho: lo dice la causa. Dos anuncios seguidos del mismo servidor son uno. `hasta`: los de después todavía pueden estar por empezar."""
    out = []
    for a in sorted(anuncios or [], key=lambda x: str(x.get('cuando'))):
        t, g, sv = _iso(a.get('cuando')), str(a.get('guild_id') or ''), str(a.get('servidor') or '')
        if not t or not g or not str(a.get('msg_id') or '').isdigit() or not era_socio((svs or {}).get(sv), dia_et(t)):
            continue
        t = t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)
        if dia_et(t) not in dias or t > hasta:
            continue
        ini, fin = t - dt.timedelta(hours=1), t + dt.timedelta(hours=30)
        if any(l['guild'] == g and any(ini <= x <= fin for x in l['ts']) for l in llaves) or any(x['guild'] == g and ini <= x['ini'] <= fin for x in grabs):
            continue
        if any(x['guild'] == g and t - x['ts'][0] < dt.timedelta(hours=12) for x in out):
            continue
        out.append({'k': 'a' + str(a['msg_id']), 'sv': sv, 'dia': dia_et(t), 'nombre': str(a.get('nombre') or '(sin título)'), 'guild': g,
                    'canal': str(a.get('canal_id') or ''), 'ids': [str(a['msg_id'])], 'ts': [t],
                    'causas': ['se anunció%s y no hay llave ni grabación: o no se hizo, o ULAYA no tuvo con qué saber que empezaba'
                               % ('' if a.get('horario') else ' sin hora')]})
    return out


def a_pendientes(dias, faltan, ahora):
    """Lo que va a `/avisos/sin-grabar-ciclo`: los días que cubre y, de cada uno, qué, dónde, cuándo y por qué. Sin cuentas ni nombres de nadie."""
    return {'t': int(ahora.timestamp() * 1000), 'dias': list(dias), 'xs': [
        {'i': x['ids'][0], 'sv': x['sv'], 'g': x['guild'], 'c': x['canal'], 'n': x['nombre'][:80], 'dia': x['dia'],
         'h': int(x['ts'][0].timestamp() * 1000), 'por': '; '.join(re.sub(r'\s*\(<#\d+>\)', '', c) for c in x['causas'])[:300],
         's': x['causas'] == ['sin causa conocida']} for x in faltan if x.get('ids')][:60]}


# ── las llaves (puro) ──────────────────────────────────────────────────────────────────────────────────────────────────
RE_LINK = re.compile(r'/channels/(\d{15,22})/(\d{15,22})/(\d{15,22})')


def llaves_de(t1, sin_sumar, dias):
    """`[{k, sv, dia, nombre, guild, canal, ts}]` de las llaves de esos días (las dos fuentes, sin repetir: la misma
    llave puede estar en las dos, con el mismo link). `ts`: la hora de cada mensaje de la llave."""
    out, vistos = [], set()
    for fuente in (t1 or {}, sin_sumar or {}):
        for k, v in fuente.items():
            if not isinstance(v, dict) or str(v.get('dia') or '') not in dias:
                continue
            ls = v.get('links') or []
            ls = ls if isinstance(ls, list) else [ls]
            ms = [RE_LINK.search(str(l)) for l in ls]
            ms = [x for x in ms if x]
            if not ms:
                continue
            ids = tuple(sorted(x.group(3) for x in ms))
            if ids in vistos:
                continue
            vistos.add(ids)
            out.append({'k': str(k), 'sv': str(v.get('sv') or '?'), 'dia': v['dia'], 'nombre': str(v.get('nombre') or '(sin título)'),
                        'guild': ms[0].group(1), 'canal': ms[0].group(2), 'ids': list(ids), 'no': no_es_evento(k, v, fuente),
                        'veredictos': bool(sin_sumar and fuente is sin_sumar and [r.get('r') for r in v.get('rondas') or []] == ['5 vidas']),
                        'ts': sorted(hora_de_id(x.group(3)) for x in ms)})
    return sorted(out, key=lambda x: x['ts'][0])


# ── la auditoría (pura) ────────────────────────────────────────────────────────────────────────────────────────────────
#: el motivo del grabador vale para la llave publicada hasta esto antes o después de lo que él vio (el `CERCA` de bot/sin_grabar.js)
MOTIVO_CERCA_MIN = 90


def auditar(llaves, grabs, fallas, svs, bot_guilds=None, vivo=None, aisladas=None, margen=MARGEN_MIN, clips=(), ses=None, motivos=()):
    """`{'grabadas': [...], 'faltan': [...], 'sin_bot': [...]}`.

    `svs`: `servidores` de `datos/servidores.json` · `bot_guilds`: los servidores donde está el bot (None = no se
    sabe) · `vivo`: `{k: True/False}` si el canal de esa llave se leía en vivo (sin la clave = no se sabe) ·
    `aisladas`: `{guild: hasta (UTC)}` · `clips`: los ids de los mensajes de llave con batallas ya separadas ·
    `ses`: `{guild: sesiones()}` · `motivos`: por qué no entró, dicho por el grabador (`motivos_del_grabador()`). Una llave que `no_es_evento()` no entra en ninguna de las tres listas. Cada falta trae `causas`, nunca vacía.
    """
    vivo, aisladas = vivo or {}, aisladas or {}
    m = dt.timedelta(minutes=margen)
    res = {'grabadas': [], 'faltan': [], 'sin_bot': []}
    for ll in llaves:
        if ll.get('no'):
            continue
        conf = (svs or {}).get(ll['sv']) or {}
        if not era_socio(conf, ll['dia']):
            res['sin_bot'].append(dict(ll, por='no es socio confirmado'))
            continue
        if bot_guilds is not None and ll['guild'] not in bot_guilds:
            res['sin_bot'].append(dict(ll, por='el bot no está en el servidor'))
            continue
        propias = [t for t in ll['ts'] if t - ll['ts'][0] <= dt.timedelta(minutes=COPIA_MIN)]
        busca = lambda ts: next((g for g in grabs if g['guild'] == ll['guild']
                                 and any(g['ini'] - m <= t <= g['fin'] + m for t in ts)), None)
        g = busca(propias)
        if g or any(i in clips for i in ll.get('ids') or ()):
            res['grabadas'].append(dict(ll, grabacion=g))
            continue
        causas = []
        q = grabo_y_no_llego(ll, (ses or {}).get(ll['guild']))
        if q:
            causas.append('ULAYA la grabó, de %s a %s, y la entrega nunca llegó' % (hora_et(q[0]), hora_et(q[1])))
        if busca(ll['ts']):
            causas.append('no hay grabación de cuando se publicó; la de más tarde es de otro momento, cuando se copió la llave')
        if ll.get('veredictos'):
            causas.append('no publicó llave: sólo los veredictos, batalla por batalla')
        elif vivo.get(ll['k']) is False:
            causas.append('el canal de la llave no se leía en vivo (<#%s>)' % ll['canal'])
        if ll['guild'] in aisladas:
            h = aisladas[ll['guild']]
            causas.append('ULAYA está aislada (timeout) ahí ahora, hasta el %s a las %s' % (_ddmm(dia_et(h)), hora_et(h)))
        for f in fallas:
            if f['guild'] != ll['guild']:
                continue
            if any(f['desde'] - dt.timedelta(minutes=FALLA_ANTES_MIN) <= t <= f['hasta'] + dt.timedelta(minutes=FALLA_DESPUES_MIN)
                   for t in ll['ts']):
                causas.append('%s: «%s»' % (f['titulo'].lower(), (f['porque'] or '?')[:160]))
        if not causas:
            c = dt.timedelta(minutes=MOTIVO_CERCA_MIN)
            x = next((x for x in motivos if x['g'] == ll['guild'] and any(x['desde'] - c <= t <= x['hasta'] + c for t in propias)), None)
            if x:
                causas.append('ULAYA no entró: ' + x['por'])
        res['faltan'].append(dict(ll, causas=causas or ['sin causa conocida']))
    return res


def repetidos(faltan, repite=REPITE):
    """`{sv: [faltas]}` de los servidores que perdieron `repite` o más."""
    por = {}
    for x in faltan:
        por.setdefault(x['sv'], []).append(x)
    return {sv: xs for sv, xs in por.items() if len(xs) >= repite}


def texto(dia, res):
    """El resumen para el canal de Logs, o '' si no hay nada que decir."""
    falta = res['faltan']
    sin = [x for x in res['sin_bot'] if x['por'] != 'no es socio confirmado']
    if not falta and not sin:
        return ''
    total = len(res['grabadas']) + len(falta)
    ls = ['🎙️ **Auditoría de grabaciones** · %s' % _ddmm(dia),
          'ULAYA grabó %d de %d eventos de los socios.%s' % (len(res['grabadas']), total, ' No grabó:' if falta else '')]
    for x in falta:
        ls.append('· **%s** · %s · %s — %s' % (x['sv'], x['nombre'][:60], hora_et(x['ts'][0]), '; '.join(x['causas'])))
    if sin:
        ls.append('El bot no está (no cuentan):')
        for x in sin:
            ls.append('· **%s** · %s · %s — %s' % (x['sv'], x['nombre'][:60], hora_et(x['ts'][0]), x['por']))
    return '\n'.join(ls)


def texto_alerta(sv, xs, desde, hasta):
    return ('ULAYA no grabó %d eventos de %s entre el %s y el %s:\n%s\nEl detalle está en el canal de Logs.'
            % (len(xs), sv, _ddmm(desde), _ddmm(hasta),
               '\n'.join('· %s %s · %s — %s' % (_ddmm(x['dia']), hora_et(x['ts'][0]), x['nombre'][:50], '; '.join(x['causas']))
                         for x in xs)))


def toca(estado, ahora=None):
    """Una vez por día, desde las `DESDE_H` del este."""
    a = (ahora or _ahora()).astimezone(_tz())
    return a.hour >= DESDE_H and (estado or {}).get('auditado') != a.strftime('%Y-%m-%d')


def toca_lista(estado, ahora=None):
    """La clave de la lista para Pendientes que toca ahora ('' si ya salió): una a la noche y otra desde el mediodía."""
    a = (ahora or _ahora()).astimezone(_tz())
    clave = a.strftime('%Y-%m-%d') + ('-noche' if a.hour == NOCHE_H else '-dia' if a.hour >= DESDE_H else '')
    return clave if clave.endswith(('noche', 'dia')) and (estado or {}).get('lista') != clave else ''


def dias_atras(hoy, n):
    """Los `n` días antes de `hoy` (AAAA-MM-DD), del más viejo al más nuevo, sin pasar de `DESDE`."""
    d = dt.date.fromisoformat(hoy)
    xs = [(d - dt.timedelta(days=i)).isoformat() for i in range(n, 0, -1)]
    return [x for x in xs if x >= DESDE]


# ── Discord (lectura) ──────────────────────────────────────────────────────────────────────────────────────────────────
def _sesion():
    import requests
    import avisar
    t = avisar._token()
    if not t:
        return None
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + t, 'User-Agent': 'LigaGlobalBot (grabaciones, 1.0)'})
    return s


def _get(s, url, **kw):
    import requests
    for intento in range(3):
        try:
            r = s.get(url, timeout=30, **kw)
        except requests.RequestException:
            time.sleep(2 + intento * 3)
            continue
        if r.status_code == 429:
            try:
                espera = float((r.json() or {}).get('retry_after') or 2)
            except ValueError:
                espera = 2
            time.sleep(min(espera, 30) + 0.5)
            continue
        return r
    return None


def leer_canal(s, hasta, tope_paginas=15):
    """Los mensajes de Logs desde ahora hacia atrás hasta `hasta` (UTC)."""
    out, antes = [], None
    for _ in range(tope_paginas):
        r = _get(s, '%s/channels/%s/messages' % (API, LOGS), params=dict({'limit': 100}, **({'before': antes} if antes else {})))
        if r is None or r.status_code != 200:
            raise RuntimeError('Logs contestó %s' % (r.status_code if r is not None else 'nada'))
        xs = r.json() or []
        out += xs
        if not xs or _iso(xs[-1]['timestamp']) < hasta:
            break
        antes = xs[-1]['id']
    return out


def guild_de_canales(s, canales, cache, guilds=()):
    """`{canal: guild}`. Primero `GET /channels/<id>`; el que contesta 403 (una llamada que ULAYA ya no ve: FRZ, 25/11)
    se busca en la lista de canales de los servidores que tienen llaves (`GET /guilds/<g>/channels`, que sí contesta).
    Sólo se guarda lo que se encontró: un canal sin servidor se vuelve a preguntar."""
    out = dict(cache or {})
    faltan = []
    for c in sorted(canales):
        if out.get(c):
            continue
        r = _get(s, '%s/channels/%s' % (API, c))
        if r is not None and r.status_code == 200 and (r.json() or {}).get('guild_id'):
            out[c] = str(r.json()['guild_id'])
        else:
            faltan.append(c)
    for g in sorted(guilds):
        if not faltan:
            break
        r = _get(s, '%s/guilds/%s/channels' % (API, g))
        if r is None or r.status_code != 200:
            continue
        ids = {str(x.get('id')) for x in r.json() or []}
        for c in [c for c in faltan if c in ids]:
            out[c] = str(g)
            faltan.remove(c)
    return out


def guilds_del_bot(s):
    out, despues = set(), None
    for _ in range(5):
        r = _get(s, '%s/users/@me/guilds' % API, params=dict({'limit': 200}, **({'after': despues} if despues else {})))
        if r is None or r.status_code != 200:
            return None
        xs = r.json() or []
        out |= {str(g['id']) for g in xs}
        if len(xs) < 200:
            return out
        despues = xs[-1]['id']
    return out


def aislada_hasta(s, guild, yo):
    r = _get(s, '%s/guilds/%s/members/%s' % (API, guild, yo))
    if r is None or r.status_code != 200:
        return None
    t = _iso((r.json() or {}).get('communication_disabled_until'))
    return t if t and t > _ahora() else None


def apodos(s, guild, desde):
    """Los cambios de apodo que hizo el bot ahí desde `desde`, o None si no puede ver el registro de auditoría."""
    out, antes = [], None
    for _ in range(10):
        r = _get(s, '%s/guilds/%s/audit-logs' % (API, guild), params=dict({'limit': 100, 'action_type': 24}, **({'before': antes} if antes else {})))
        if r is None or r.status_code != 200:
            return None
        xs = (r.json() or {}).get('audit_log_entries') or []
        out += [x for x in xs if hora_de_id(x['id']) >= desde]
        if len(xs) < 100 or hora_de_id(xs[-1]['id']) < desde:
            break
        antes = xs[-1]['id']
    return out


def mandar_lista(cuerpo):
    """La lista al objeto del Worker, con la clave del ciclo. `True` si entró."""
    import requests
    import fotos as F
    import clave_ciclo as CC
    from alertar import WORKER
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    try:
        r = requests.post(WORKER + '/avisos/sin-grabar-ciclo', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                          data=json.dumps(cuerpo, ensure_ascii=False).encode('utf-8'), timeout=25)
    except requests.RequestException as e:
        print('⚠️ la lista de lo que no se grabó no llegó a Pendientes (%s)' % type(e).__name__)
        return False
    if r.status_code != 200:
        print('⚠️ la lista de lo que no se grabó no llegó a Pendientes (%d)' % r.status_code)
    return r.status_code == 200


def motivos_del_grabador():
    """`[{g, desde, hasta, por}]`: por qué no entró a cada evento, que el grabador deja en el objeto. `[]` si no se pudo leer.

    ⚠️ Hasta el 30/12/2026 ese motivo sólo se veía en el Dashboard, y acá salía «sin causa conocida» (DDF, 28/12)."""
    import requests
    import fotos as F
    import clave_ciclo as CC
    from alertar import WORKER
    try:
        r = requests.post(WORKER + '/avisos/sin-grabar-ciclo', headers={'x-lg-ciclo': CC.clave(F.env('DISCORD_TOKEN', obligatorio=False)),
                                                                         'content-type': 'application/json'}, data='{"leer":true}', timeout=20)
        xs = (r.json() or {}).get('no') or [] if r.status_code == 200 else []
        u = lambda ms: dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc)
        return [{'g': str(x['g']), 'desde': u(x['desde']), 'hasta': u(x['hasta']), 'por': str(x['por'])} for x in xs]
    except (requests.RequestException, ValueError, KeyError, TypeError, AttributeError) as e:
        print('⚠️ no pude leer los motivos del grabador (%s)' % type(e).__name__)
        return []


def leido_en_vivo(ll, t1):
    """¿El canal de esta llave estaba entre los que lee el bot en vivo (`subir_datos._canales_llaves()`)?

    ⚠️ CON LO QUE HABÍA ANTES DE ESA LLAVE: desde el 25/11 un canal donde ya hubo una llave cargada se lee, así que la
    llave misma —o una posterior— lo haría parecer leído. Cuentan sólo las publicadas más de 1 h antes, y antes del
    25/11 esa regla no existía. La memoria de canales y el /setup son los de hoy (no hay historia de eso)."""
    import subir_datos as SD
    orig = SD._canales_de_llaves_cargadas
    corte = ll['ts'][0] - dt.timedelta(hours=1)
    if ll['dia'] < REGLA_CARGADAS:
        prev = {}
    else:
        prev = {}
        for k, v in (t1 or {}).items():
            if not isinstance(v, dict):
                continue
            ls = v.get('links') or []
            ids = [x.group(3) for x in (RE_LINK.search(str(l)) for l in (ls if isinstance(ls, list) else [ls])) if x]
            if ids and min(hora_de_id(i) for i in ids) < corte:
                prev[k] = v
    hoy = dt.date.fromisoformat(ll['dia'])
    SD._canales_de_llaves_cargadas = lambda *a, **kw: orig(hoy=hoy, llaves=prev)
    try:
        return ll['canal'] in {c['id'] for c in SD._canales_llaves()}
    finally:
        SD._canales_de_llaves_cargadas = orig


# ── estado ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
def _json(ruta, defecto):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _guardar(d):
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


LEEME = ('La auditoría diaria de las grabaciones de ULAYA (bot/auditar_grabaciones.py, paso 2b8k): qué día ET ya se '
         'auditó (una vez por día), cómo dio y de qué servidor es cada canal que nombra ULAYA. Lo guarda guardar.sh.')


# ── correr ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
def correr(ver=False, dia=None):
    estado = _json(ESTADO, {}) or {}
    ahora = _ahora()
    hoy = dia_et(ahora)
    manda, lista = toca(estado, ahora), toca_lista(estado, ahora)
    if not ver and not manda and not lista:
        print('🎙️ la auditoría de grabaciones: hoy ya se hizo, o todavía no son las %d ET' % DESDE_H)
        return 0
    ayer = dia or (dt.date.fromisoformat(hoy) - dt.timedelta(days=1)).isoformat()
    if ayer < DESDE:
        print('🎙️ antes del %s no se grababa en todos los servidores: no hay qué auditar' % _ddmm(DESDE))
        return 0
    dias = [d for d in dias_atras((dt.date.fromisoformat(ayer) + dt.timedelta(days=1)).isoformat(), VENTANA_DIAS)]
    s = _sesion()
    if not s:
        print('⚠️ sin DISCORD_TOKEN: no puedo leer las entregas de ULAYA')
        return 0
    r = _get(s, '%s/users/@me' % API)
    yo = str((r.json() or {}).get('id')) if r is not None and r.status_code == 200 else ULAYA
    d0 = dt.date.fromisoformat(dias[0])
    desde_utc = dt.datetime(d0.year, d0.month, d0.day, tzinfo=_tz()).astimezone(dt.timezone.utc) - dt.timedelta(hours=6)
    ms = leer_canal(s, desde_utc)
    t1 = _json(os.path.join(BASE, 'datos', 'llaves_t1.json'), {}) or {}
    ss = _json(os.path.join(BASE, 'datos', 'llaves_sin_sumar.json'), {}) or {}
    svs = (_json(os.path.join(BASE, 'datos', 'servidores.json'), {}) or {}).get('servidores') or {}
    llaves = llaves_de(t1, ss, set(dias))
    bot_guilds = guilds_del_bot(s)
    guild_de = guild_de_canales(s, canales_de(ms, yo), estado.get('canales'),
                                {x['guild'] for x in llaves} & (bot_guilds or set()))
    grabs, fallas = leer_logs(ms, yo, guild_de)
    if any(not g['guild'] for g in grabs):
        def abrir(a):
            q = _get(s, a.get('url'))
            try:
                return q.json() if q is not None and q.ok else None
            except ValueError:
                return None
        print('📎 %d grabación(es) con el servidor de su propia entrega' % sin_servidor(grabs, ms, abrir))
        # y la próxima vez, sin abrir nada: queda en «canales»
        guild_de.update({g['canal']: g['guild'] for g in grabs if g['guild']})
    sin_guild = sorted({g['canal'] for g in grabs + fallas if not g['guild']})
    if sin_guild:
        print('⚠️ %d canales de ULAYA sin servidor conocido: lo de ahí no cuenta como grabado' % len(sin_guild))
    clips = set((_json(os.path.join(BASE, 'datos', 'grabadas.json'), {}) or {}).get('llaves') or {})
    base = auditar(llaves, grabs, fallas, svs, bot_guilds, clips=clips)       # primero sin causas: a quién hay que preguntarle
    vivo = {}
    for x in base['faltan']:
        try:
            vivo[x['k']] = leido_en_vivo(x, t1)
        except Exception as e:                                   # noqa: BLE001
            print('⚠️ no pude saber si el canal de %s se leía en vivo (%s)' % (x['sv'], type(e).__name__))
    aisladas = {}
    for g in sorted({x['guild'] for x in base['faltan']}):
        h = aislada_hasta(s, g, yo)
        if h:
            aisladas[g] = h
    ses = {}
    for g in sorted({x['guild'] for x in base['faltan']}):
        xs = apodos(s, g, desde_utc)
        if xs:
            ses[g] = sesiones(xs, yo)
    res = auditar(llaves, grabs, fallas, svs, bot_guilds, vivo, aisladas, clips=clips, ses=ses,
                  motivos=motivos_del_grabador() if base['faltan'] else ())
    anuncios = (_json(os.path.join(BASE, 'datos', 'anuncios.json'), {}) or {}).get('anuncios') or []
    # a la noche, lo anunciado hace menos de 4 h todavía puede estar por empezar o sin entregar
    solos = [x for x in anunciados_sin_nada(anuncios, llaves, grabs, svs, set(dias), ahora - dt.timedelta(hours=4))
             if bot_guilds is None or x['guild'] in bot_guilds]
    pend = a_pendientes(dias, res['faltan'] + solos, ahora)
    del_dia = {k: [x for x in v if x['dia'] == ayer] for k, v in res.items()}
    print('🎙️ %d grabaciones y %d fallas en Logs; %d llaves del %s → %d grabadas, %d sin grabar, %d sin el bot'
          % (len(grabs), len(fallas), sum(len(v) for v in del_dia.values()), _ddmm(ayer),
             len(del_dia['grabadas']), len(del_dia['faltan']), len(del_dia['sin_bot'])))
    msg = texto(ayer, del_dia)
    rep = repetidos(res['faltan']) if ayer in {x['dia'] for x in res['faltan']} else {}
    # sólo avisa un servidor que perdió algo AYER: lo de antes ya se avisó el día que pasó
    rep = {sv: xs for sv, xs in rep.items() if any(x['dia'] == ayer for x in xs)}
    if ver:
        print('\n── lo que mandaría a Pendientes (los %d días) ──' % len(dias))
        for x in pend['xs']:
            print('· %s · %s · %s %s — %s' % (x['sv'], x['n'][:50], _ddmm(x['dia']), hora_et(dt.datetime.fromtimestamp(x['h'] / 1000, dt.timezone.utc)), x['por']))
        for x in llaves:
            if x['no'] and x['dia'] in dias:
                print('· (no cuenta) %s · %s · %s — %s' % (x['sv'], x['nombre'][:50], _ddmm(x['dia']), x['no']))
        print('\n── lo que mandaría al canal de Logs ──')
        print(msg or '(nada: no faltó ninguna grabación)')
        for sv, xs in rep.items():
            print('\n── el DM que le mandaría a Dlx (clave grabaciones:%s) ──' % sv)
            print('🔴 ' + texto_alerta(sv, xs, dias[0], ayer))
        if del_dia['grabadas']:
            print('\n── grabadas ──')
            for x in del_dia['grabadas']:
                print('· %s · %s · %s (%s)' % (x['sv'], x['nombre'][:50], hora_et(x['ts'][0]),
                                               'grabación de las ' + hora_et(x['grabacion']['ini']) if x['grabacion'] else 'con batallas ya separadas'))
        print('\n(--ver: no mandé ni guardé nada)')
        return 0
    if lista and mandar_lista(pend):
        print('🎙️ %d evento(s) sin grabar a Pendientes' % len(pend['xs']))
        estado.update({'_leeme': LEEME, 'lista': lista, 'canales': guild_de})
        _guardar(estado)
    if not manda:
        return 0
    ok = True
    if msg:
        import alertar
        ok = alertar.normal(msg)
        print('🎙️ 📨 el resumen de grabaciones al canal de Logs' if ok else '⚠️ el resumen no salió: se reintenta en la próxima corrida')
        if ok:
            for sv, xs in rep.items():
                alertar.alertar('grabaciones:' + sv, texto_alerta(sv, xs, dias[0], ayer))
    if ok:
        estado.update({'_leeme': LEEME, 'auditado': hoy, 'canales': guild_de,
                       'ultimo': {'dia': ayer, 'grabadas': len(del_dia['grabadas']), 'faltan': len(del_dia['faltan']),
                                  'sin_bot': len(del_dia['sin_bot'])}})
        _guardar(estado)
    return 0


# ── self-check ─────────────────────────────────────────────────────────────────────────────────────────────────────────
def _self_check():
    malos = []

    def ok(c, que, extra=''):
        print(('  ok  ' if c else '  MAL ') + que + ('' if c or not extra else '   %s' % (extra,)))
        if not c:
            malos.append(que)

    U = dt.timezone.utc

    def t(h, m=0, d=24):
        return dt.datetime(2026, 11, d, h, m, tzinfo=U)

    def snow(x):
        return str((int(x.timestamp() * 1000) - 1420070400000) << 22)

    # 1 · el encabezado: «9:47 PM ET» de una entrega de las 05:31 UTC del 22 (12:31 AM ET) es el 21 a las 9:47 PM ET
    ini = _arranque('9', '47', 'PM', t(5, 31, 22), 127)
    ok(ini == dt.datetime(2026, 11, 22, 2, 47, tzinfo=U), 'la hora sin fecha del encabezado cae el día correcto (antes de medianoche)')
    ms = [
        {'id': snow(t(5, 31, 22)), 'author': {'id': 'U'}, 'timestamp': t(5, 31, 22).isoformat(),
         'content': '🎙️ **Grabación** · [FFA] Freestyle 👾 · <#100000000000000000>\n9:47 PM ET · 2 h 7 min · 36 voces + la música\n'
                    'Entró porque había 11 personas; salió porque se vació la llamada.\nLewito'},
        {'id': snow(t(4, 17, 25)), 'author': {'id': 'U'}, 'timestamp': t(4, 17, 25).isoformat(),
         'content': '🎙️ **Grabación** · 𝐅𝐫𝐞𝐞𝐬𝐭𝐲𝐥𝐞 · <#200000000000000000>\n11:17 PM ET · NaN min · 0 voces\n'
                    'Entró porque había 6 personas; salió porque se reinició el grabador.\nNo habló nadie: no hay audio.'},
        {'id': snow(t(1, 0, 25)), 'author': {'id': 'U'}, 'timestamp': t(1, 0, 25).isoformat(), 'edited_timestamp': t(2, 30, 25).isoformat(),
         'content': '⚠️ **No pude entrar a grabar** · FRZ · <#200000000000000000>\nIba a grabar porque había 7 personas. 3 intentos, el último a las 9:30 PM ET.\n'
                    'Por qué: ULAYA está **aislada (timeout)** en ese servidor hasta las 11:00 PM ET: alguien del staff.\nVuelvo a probar a las 11:00 PM ET.'},
        {'id': snow(t(3)), 'author': {'id': 'OTRO'}, 'timestamp': t(3).isoformat(),
         'content': '🎙️ **Grabación** · x · <#100000000000000000>\n1:00 PM ET · 1 h 0 min · 3 voces'},
    ]
    grabs, fallas = leer_logs(ms, 'U', {'100000000000000000': '111111111111111111', '200000000000000000': '222222222222222222'})
    ok(len(grabs) == 1 and grabs[0]['guild'] == '111111111111111111' and grabs[0]['fin'] - grabs[0]['ini'] == dt.timedelta(minutes=127),
       'una entrega es una grabación, con su servidor por el canal y lo que duró (y otro autor no cuenta)')
    ok(len(fallas) == 2 and {f['titulo'] for f in fallas} == {'entrega vacía', 'No pude entrar a grabar'}
       and 'aislada (timeout)' in next(f['porque'] for f in fallas if f['titulo'] != 'entrega vacía'),
       'la entrega vacía y el «No pude entrar» son fallas, con su por qué')
    ok(canales_de(ms, 'U') == {'100000000000000000', '200000000000000000'}, 'los canales a preguntar salen de las entregas y fallas')

    # 1b · la entrega de un canal que ya no se ve: el servidor sale de su adjunto, y sólo si la hora de arranque es la misma
    gs, _f = leer_logs(ms, 'U', {})
    adj = [{'id': snow(t(5, 32, 22)), 'timestamp': t(5, 32, 22).isoformat(), 'attachments': [{'filename': 'habla.json', 'u': 1}]}]
    ok(sin_servidor(gs, adj, lambda a: {'servidor': '111111111111111111', 'inicio': t(2, 40, 22).isoformat()}) == 0 and gs[0]['guild'] is None
       and sin_servidor(gs, adj, lambda a: {'servidor': '111111111111111111', 'inicio': t(2, 47, 22).isoformat()}) == 1
       and gs[0]['guild'] == '111111111111111111', 'una grabación sin servidor lo saca de su propia entrega (y no de la de otra)')
    # 1c · «no entré a grabar», con su por qué
    _g, fs = leer_logs([{'id': snow(t(3, 0, 25)), 'author': {'id': 'U'}, 'timestamp': t(3, 0, 25).isoformat(),
                         'content': '❔ **No entré a grabar** · FRZ (222222222222222222) · <#200000000000000000> · de 9:10 PM a 9:35 PM\n'
                                    'Había una llave en juego. Por qué: en la llamada había como mucho 2 personas.'}], 'U', {})
    ok(len(fs) == 1 and fs[0]['guild'] == '222222222222222222' and fs[0]['desde'] == t(2, 10, 25) and '2 personas' in fs[0]['porque'],
       '«No entré a grabar» trae el servidor, desde cuándo y por qué')

    # 2 · las llaves: el link da servidor, canal y hora; la misma llave en las dos fuentes va una vez
    link = lambda g, c, x: 'https://discord.com/channels/%s/%s/%s' % (g, c, snow(x))
    t1 = {'1': {'sv': 'FFA', 'dia': '2026-11-21', 'nombre': 'A', 'links': [link('111111111111111111', '100000000000000000', t(3, 0, 22))]},
          '2': {'sv': 'FFA', 'dia': '2026-11-21', 'nombre': 'B', 'links': [link('111111111111111111', '101000000000000000', t(4, 40, 22))]},
          '3': {'sv': 'FRZ', 'dia': '2026-11-24', 'nombre': 'DEM', 'links': [link('222222222222222222', '200000000000000000', t(3, 30, 25))]},
          '4': {'sv': 'DW', 'dia': '2026-11-24', 'nombre': 'INICIO', 'links': [link('333333333333333333', '300000000000000000', t(1, 0, 25))]},
          '5': {'sv': 'CH', 'dia': '2026-11-24', 'nombre': 'VIEJO', 'links': [link('444444444444444444', '400000000000000000', t(1, 1, 25))]},
          '6': {'sv': 'SGR', 'dia': '2026-11-24', 'nombre': 'SIN BOT', 'links': [link('555555555555555555', '500000000000000000', t(1, 2, 25))]},
          '_leeme': 'texto'}
    ss = {'99': dict(t1['4'])}
    ls = llaves_de(t1, ss, {'2026-11-21', '2026-11-24'})
    ok(len(ls) == 6 and ls[0]['guild'] == '111111111111111111' and ls[0]['canal'] == '100000000000000000' and ls[0]['ts'][0] == t(3, 0, 22),
       'las llaves de los días pedidos, sin repetir la que está en las dos fuentes')
    svs = {'FFA': {'confirmado': True}, 'FRZ': {'confirmado': True}, 'DW': {'confirmado': True},
           'CH': {'confirmado': False}, 'SGR': {'confirmado': True}}
    res = auditar(ls, grabs, fallas, svs, bot_guilds={'111111111111111111', '222222222222222222', '333333333333333333', '444444444444444444'}, vivo={'4': False},
                  aisladas={'222222222222222222': t(4, 0, 25)})
    k = lambda xs: sorted(x['k'] for x in xs)
    ok(k(res['grabadas']) == ['1', '2'], 'una grabación cubre dos llaves del mismo servidor dentro del margen')
    ok(k(res['faltan']) == ['3', '4'] and k(res['sin_bot']) == ['5', '6'], 'faltan las de FRZ y DW; CH (no socio) y SGR (sin bot) van aparte')
    svs_n = dict(svs, DW={'confirmado': True, 'alta': 'setup', 'setup': {'desde': '2026-11-25'}}, FRZ={'confirmado': True, 'setup': {'desde': '2026-11-25'}})
    res_n = auditar(ls, grabs, fallas, svs_n, vivo={'4': False})
    ok(k(res_n['faltan']) == ['3', '6'] and k(res_n['sin_bot']) == ['4', '5'], 'lo de antes de entrar con /setup no es una falta; si ya era socio, sí')
    frz = next(x for x in res['faltan'] if x['k'] == '3')
    dw = next(x for x in res['faltan'] if x['k'] == '4')
    ok(any('aislada (timeout) ahí ahora' in c for c in frz['causas']) and any('no pude entrar' in c and 'aislada' in c for c in frz['causas'])
       and any('entrega vacía' in c for c in frz['causas']), 'FRZ: aislada ahora, el aviso de falla citado y la entrega vacía')
    ok(dw['causas'] == ['el canal de la llave no se leía en vivo (<#300000000000000000>)'], 'DW: el canal de la llave no se leía en vivo')
    res2 = auditar(ls, grabs, [], svs, bot_guilds=None)
    ok(next(x for x in res2['faltan'] if x['k'] == '4')['causas'] == ['sin causa conocida']
       and k(res2['sin_bot']) == ['5'], 'sin nada con qué decirlo: «sin causa conocida» (no se inventa); sin la lista del bot, nadie es «sin bot» por eso')
    # el margen: una llave 50 min después del final no es de esa grabación
    tarde = [{'k': 'x', 'sv': 'FFA', 'dia': '2026-11-21', 'nombre': 'T', 'guild': '111111111111111111', 'canal': '100000000000000000',
              'ts': [grabs[0]['fin'] + dt.timedelta(minutes=50)]}]
    ok(auditar(tarde, grabs, [], svs)['faltan'] and not auditar(tarde, grabs, [], svs, margen=60)['faltan'],
       'el margen de 45 min corta: a los 50 min del final ya no es de esa grabación')
    con_id = [dict(tarde[0], ids=['777'])]
    ok(not auditar(con_id, grabs, [], svs, clips={'777'})['faltan'] and auditar(con_id, grabs, [], svs, clips={'778'})['faltan'],
       'con una batalla ya separada de esa llave, se grabó aunque la hora no calce; las de otra llave no cuentan')
    copia = [dict(tarde[0], ts=[grabs[0]['ini'] - dt.timedelta(hours=4), grabs[0]['ini'] + dt.timedelta(minutes=10)])]
    cerca = [dict(tarde[0], ts=[grabs[0]['ini'] - dt.timedelta(minutes=80), grabs[0]['ini'] + dt.timedelta(minutes=10)])]
    ok('se copió la llave' in auditar(copia, grabs, [], svs)['faltan'][0]['causas'][0] and not auditar(cerca, grabs, [], svs)['faltan'],
       'una copia de la llave 4 h después no la da por grabada con otro evento; vuelta a publicar dentro de las 2 h, sí')

    # 3 · el texto y la repetición
    msg = texto('2026-11-24', {k2: [x for x in v if x['dia'] == '2026-11-24'] for k2, v in res.items()})
    ok(msg.startswith('🎙️ **Auditoría de grabaciones** · 24/11') and '**FRZ** · DEM' in msg and '**DW** · INICIO' in msg
       and 'SIN BOT' in msg and 'VIEJO' not in msg and '@' not in msg,
       'el resumen: una línea por falta, el sin bot aparte, los no socios no; sin mencionar a nadie')
    ok(texto('2026-11-24', {'grabadas': [1], 'faltan': [], 'sin_bot': [dict(ls[4], por='no es socio confirmado')]}) == '',
       'si no faltó nada (y sólo hay no socios), no se manda nada')
    dos = [dict(frz, dia='2026-11-23'), frz, dw]
    ok(list(repetidos(dos)) == ['FRZ'], 'dos perdidos del mismo servidor en la ventana: se le avisa a Dlx; uno solo no')
    ok('ULAYA no grabó 2 eventos de FRZ' in texto_alerta('FRZ', repetidos(dos)['FRZ'], '2026-11-22', '2026-11-24'), 'el texto del DM')

    # 3b · lo que no es un evento, lo que se grabó y no llegó, y lo anunciado sin nada
    tab = [['Anavera', 'Campeón', 7500], ['Betov', 'Subcampeón', 5000], ['Carito', 'Semifinal', 3500], ['Dariel', 'Semifinal', 3500]]
    par = lambda *n: [{'r': 'Octavos', 'b': [[list(n), n[0], '']]}]
    td = {'5': {'sv': 'LKR', 'dia': '2026-11-14', 'tabla': tab, 'rondas': par('Anavera', 'Betov')},
          '6': {'sv': 'LKR', 'dia': '2026-11-20', 'tabla': tab, 'rondas': par('Anavera', 'Betov')},
          '7': {'sv': 'SR', 'dia': '2026-11-21', 'tabla': [['SINEDITSR', 'Octavos', 1250]], 'rondas': par('SINEDITAR', 'SINEDITSR')},
          '8': {'sv': 'FFA', 'dia': '2026-11-21', 'tabla': tab, 'rondas': par('Anavera', 'Betov')}}
    ok([bool(no_es_evento(k2, v2, td)) for k2, v2 in td.items()] == [False, True, True, False] and '14/11' in no_es_evento('6', td['6'], td),
       'la plantilla sin llenar y la misma llave días después no son eventos; la primera, y la de otro servidor, sí')
    ok(not auditar([dict(tarde[0], no='es una plantilla sin llenar')], [], [], svs)['faltan'], 'lo que no es un evento no falta')
    nick = lambda x, v, q='U': {'id': snow(x), 'target_id': q, 'changes': [{'key': 'nick', 'new_value': v}]}
    ses = sesiones([nick(t(0, 26, 25), None), nick(t(22, 54), '🔴 | ULAYA'), nick(t(23), '🔴 | OTRO', 'X')], 'U')
    fvs = {'k': 'f', 'sv': 'FFA', 'dia': '2026-11-24', 'nombre': 'F', 'guild': '111111111111111111', 'canal': '1', 'ts': [t(22, 40)]}
    ok(ses == [(t(22, 54), t(0, 26, 25))] and auditar([fvs], [], [], svs, ses={'111111111111111111': ses})['faltan'][0]['causas']
       == ['ULAYA la grabó, de 5:54 PM ET a 7:26 PM ET, y la entrega nunca llegó'], 'el apodo de grabar dice que se grabó y no llegó (FVS, 12/12)')
    ok(auditar([dict(fvs, veredictos=True)], [], [], svs, vivo={'f': False})['faltan'][0]['causas']
       == ['no publicó llave: sólo los veredictos, batalla por batalla'], 'un 5 vidas armado de los veredictos lo dice (FDS, 17/12)')
    mot = [{'g': '111111111111111111', 'desde': t(22, 10), 'hasta': t(23), 'por': 'en la llamada había como mucho 2 personas'}]
    ok(auditar([fvs], [], [], svs, motivos=mot)['faltan'][0]['causas'] == ['ULAYA no entró: en la llamada había como mucho 2 personas']
       and auditar([dict(fvs, ts=[t(12)])], [], [], svs, motivos=mot)['faltan'][0]['causas'] == ['sin causa conocida'],
       'lo que dijo el grabador vale para el evento de esa hora, y no para otro (DDF, 28/12)')
    ok(auditar([dict(fvs, ts=[t(12)])], [], [], svs, ses={'111111111111111111': ses})['faltan'][0]['causas'] == ['sin causa conocida'], 'el de otra hora no')
    an = lambda i, x, sv='FFA', g='111111111111111111': {'msg_id': str(i), 'cuando': x.isoformat(), 'servidor': sv, 'guild_id': g, 'nombre': '5 VIDAS', 'horario': ''}
    sn = anunciados_sin_nada([an(1, t(2)), an(2, t(3)), an(3, t(2), 'CH'), an(4, t(23))], [], [], svs, {'2026-11-23', '2026-11-24'}, t(20))
    ok([x['k'] for x in sn] == ['a1'] and 'sin hora' in sn[0]['causas'][0], 'lo anunciado sin llave ni grabación: una vez, sólo de socios y no lo recién anunciado', sn)
    ok(not anunciados_sin_nada([an(1, t(2))], [dict(fvs, ts=[t(4)])], [], svs, {'2026-11-23'}, t(20))
       and not anunciados_sin_nada([an(1, t(2))], [], [{'guild': '111111111111111111', 'ini': t(3), 'fin': t(4)}], svs, {'2026-11-23'}, t(20)),
       'con una llave o una grabación después, no')
    pe = a_pendientes(['2026-11-24'], [dict(dw, ids=['1585000000000000000'])], t(20))
    ok(pe['xs'][0]['por'] == 'el canal de la llave no se leía en vivo' and pe['xs'][0]['i'] == '1585000000000000000' and not pe['xs'][0]['s'],
       'a Pendientes, la causa en palabras, sin el código del canal', pe)
    ok(toca_lista({}, t(7)) == '2026-11-24-noche' and toca_lista({}, t(18)) == '2026-11-24-dia' and toca_lista({}, t(15)) == '' == toca_lista({}, t(5))
       and toca_lista({'lista': '2026-11-24-noche'}, t(7, 30)) == '', 'la lista: a las 2 AM ET y desde las 12 PM, una vez cada una')

    # 4 · cuándo toca
    ok(not toca({}, t(16)) and toca({}, t(17)) and not toca({'auditado': '2026-11-24'}, t(20)),
       'una vez por día, desde las 12 PM ET (11 AM ET no; 12 PM ET sí; ya hecho hoy, no)')
    ok(dias_atras('2026-11-23', 3) == ['2026-11-22'] and dias_atras('2026-11-26', 3) == ['2026-11-23', '2026-11-24', '2026-11-25'],
       'la ventana no pasa del 22/11, cuando arrancó la grabación en todos')
    ok(hora_de_id('1575009267331637330').strftime('%Y-%m-%d') == '2026-11-25', 'la hora de un snowflake')
    print('\n%s' % ('🔴 %d mal' % len(malos) if malos else '✅ auditar_grabaciones: todo bien'))
    return 1 if malos else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    dia = sys.argv[sys.argv.index('--dia') + 1] if '--dia' in sys.argv else None
    if '--ver' not in sys.argv and '--aplicar' not in sys.argv:
        print(__doc__)
        sys.exit(0)
    try:
        sys.exit(correr(ver='--ver' in sys.argv, dia=dia))
    except Exception as e:                                       # noqa: BLE001
        print('⚠️ la auditoría de grabaciones falló (%s: %s): se intenta en la próxima corrida' % (type(e).__name__, str(e)[:120]))
        sys.exit(0)
