# -*- coding: utf-8 -*-
"""🎬 LOS SHORTS SALEN SOLOS (Dlx, 24/11/2026: «conéctalo al ciclo»). Mira el canal de Logs de DRA y, cuando ULAYA terminó
de entregar la grabación de un evento (el encabezado «🎙️ Grabación · …» y, después, su `batallas.json`), lanza el trabajo
`procesar`, que baja, escucha, elige, fabrica y sube los shorts de ese evento. Lo corre el ciclo, paso 2b8j.

🔑 UNO POR VEZ. `procesar` tiene su grupo de `concurrency`, y GitHub deja UNO esperando por grupo: un tercero pisa al que
esperaba. Así que si ya hay uno corriendo o en cola no se pide otro: queda para la corrida siguiente, media hora después.

🔑 EL PRIMER DÍA NO PROCESA EL PASADO. Sin `datos/shorts_eventos.json`, todo lo que ya está en Logs se anota como visto y
no se lanza nada: los shorts son de lo que se juegue desde ahora.

🔁 SI ULAYA NO SEPARÓ LAS BATALLAS (25/11/2026), igual se procesa: con su habla.json, el trabajo las separa después
(bot/rearmar_batallas.mjs). Se espera a que ULAYA deje de reintentar (su último «No pude separar…» sin «Vuelvo a probar») o
dos horas.

♻️ UNA SEGUNDA VUELTA SI SALIÓ MAL (25/11/2026): se anota qué corrida se lanzó; cuando termina, si falló o no sacó ningún
short, se lanza UNA vez más con el código de ese momento (Puristas del 24/11 salió vacío por un arreglo que llegó tarde y
se relanzó a mano). Dos veces mal: queda anotado y no se insiste.

🌙 A CUALQUIER HORA, TAMBIÉN DE MADRUGADA (Dlx, 26/11/2026: «que GitHub haga todo eso cuando sea, pero que lo de la
madrugada no lo interrumpa»). Lo corría el ciclo, que duerme de 3 a 11 AM ET: lo que ULAYA entregaba a esa hora quedaba
trabado hasta las 11. Ahora lo corre `.github/workflows/shorts.yml` cada media hora, todo el día, y lanza en cuanto
puede. Lo único que espera a la mañana es el DM a Dlx por una que salió mal (de madrugada no se manda nada a Discord).
⚠️ Se leen las entregas de las últimas `HORAS_ATRAS` y no los últimos 100 mensajes de Logs: en una noche cargada, una
grabación que esperó su turno ya quedó muy atrás.
🔇 El registro del repo público se ve desde afuera: acá sólo salen cuentas.

🩺 LA SEGUNDA VUELTA MIRA POR QUÉ FALLÓ LA PRIMERA (13/12/2026, Dlx: «Me gusta todo»). Hasta ese día toda falla seguía el
mismo camino: se repetía igual, fallaba igual y llegaba «salió mal dos veces: 0 shorts». Medido sobre el registro de este
mismo archivo: 37 grabaciones avisadas así, y de 38 segundas vueltas salió bien UNA (la de un día que cambió el código).
Leídas las 75 corridas públicas del 01 al 13/12, las causas eran siempre las mismas y casi ninguna se arregla repitiendo:
  · no llegaron sus batallas (ULAYA no pudo separarlas, y el motor con la misma llave tampoco): 8 grabaciones
  · los revisores frenaron todos los shorts: 5 (en 4, las dos vueltas igual)
  · se rompió el programa: 6, y la segunda vuelta se rompía igual (el mismo commit del motor)
  · el resto de «0 shorts» eran noches flojas (el piso), que ya no se repiten desde el 01/12
Ahora `causa()` lee la corrida —el paso que falló en GitHub y la línea «causa:» que deja el motor al final— y decide:
  · la red o la máquina de GitHub → se repite, como antes
  · no llegaron sus batallas, no se eligió ninguna → NO se repite: se avisa la causa
  · se rompió, o los revisores frenaron todo → no se repite con el mismo código: se repite SOLA cuando una corrida
    posterior muestra otro commit del motor (`motor` en el estado, leído del registro de cada corrida). Sin commit a la
    vista, como antes. (Frenados no es «no»: 1 de 5 salió en la segunda vuelta con el mismo código, ver `CAUSAS`)
Y las nuevas pasan antes que las segundas vueltas: «hay un procesar en marcha: queda para la próxima corrida» salió más de
12 veces en 4 días, casi siempre con una repetición inútil ocupando el lugar.
📝 UN SOLO PARTE POR NOCHE, QUE SE EDITA (la regla de la casa: avisar una vez, y editar). Lo que salió mal va a UN DM a
Dlx por noche —el mismo lugar de antes, `alertar.dm_parte()`—, una línea por grabación con la causa en palabras; lo que
pasa después (la segunda vuelta que salió, o que tampoco) edita esa línea y el DM no vuelve a sonar. La «noche» es el
día del este menos 6 h, como el nombre de los eventos en el motor. De madrugada no se toca Discord: se manda a las 11.
🧩 Y LO QUE ULAYA MANDA TARDE YA NO SE ANOTA EN EL EVENTO DE AL LADO. Si no pudo separar las batallas, ULAYA vuelve a
probar a los 15 y a los 45 min, y ese mensaje (el «No pude separar…» o el batallas.json) cae detrás del encabezado de
quien haya entregado en el medio. `entregas()` lo anotaba en el último encabezado (`xs[-1]`): ahora va a la entrega más
nueva que todavía espera sus batallas. Medido sobre las 40 entregas del 04 al 13/12 no había pasado con un batallas.json
—todos llegaron a menos de 17 s de su encabezado—, pero sí con un «No pude separar» (CYPHERHOOD del 09/12, anotado en la
entrega de las 00:53). En el motor, el guion se busca por su hora de inicio y los clips por su nombre.
🔁 LO QUE NO ENTRA EN UNA CORRIDA SIGUE EN OTRA (Dlx, 13/12/2026: «que no haya un mínimo pero tampoco un máximo en los
shorts que generen los eventos: si hay rimas buenas, que genere todo lo que tenga que generar»). Sin tope por evento, una
noche buena puede pedir más shorts de los que entran en los 340 min de `procesar` (~20–25 min cada uno). El motor los arma
en el orden del puntaje, para de arrancar a los 240 min y deja anotado lo que falta (seguir.py del motor), y su registro
dice sólo «  quedan: N shorts para la próxima corrida». Con eso esta grabación queda `sigue` y se lanza OTRA corrida de la
misma entrega, que arma sólo lo que faltaba, con su propio id («<evento>-p2»): nada se sube dos veces. No es una segunda
vuelta: la que sigue no gasta la única repetición que tiene cada grabación si sale mal, y si se cae, se repite como
cualquiera. Las nuevas pasan primero (como con las segundas vueltas), y como mucho `SIGUE_MAX` corridas por grabación:
si todavía quedan, va al parte de la noche. Si el motor ve que el evento ya se armó entero (una corrida de más), termina
enseguida con «causa: completo», que acá es una corrida bien.
Uso: python bot/shorts_eventos.py [--aplicar]   (sin --aplicar dice qué haría)   ·   --auto: el self-check, sin red"""
import json
import os
import subprocess
import sys
import urllib.request

sys.stdout.reconfigure(encoding='utf-8')
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESTADO = os.path.join(RAIZ, 'datos', 'shorts_eventos.json')
LOGS, ULAYA = '1504110449535483924', '1550026808404217926'
ENCABEZADO = '🎙️ **Grabación** · '
REPO = os.environ.get('GITHUB_REPOSITORY') or 'underraponline-lgtm/underlegends'
APLICAR = '--aplicar' in sys.argv
# el token del trabajo llega como GH_PROCESAR (ciclo.yml) y sólo lo ve gh: un GH_TOKEN en el entorno del ciclo entero lo
# tomaría desplegar.py como el del Worker. En esta PC, gh usa su propia sesión
GH = dict(os.environ, **({'GH_TOKEN': os.environ['GH_PROCESAR']} if os.environ.get('GH_PROCESAR') else {}))


def _token():
    t = os.environ.get('DISCORD_TOKEN') or ''
    f = os.path.join(RAIZ, '.env')
    if not t and os.path.exists(f):
        for l in open(f, encoding='utf-8'):
            if l.startswith('DISCORD_TOKEN='):
                t = l.split('=', 1)[1].strip().strip('"')
    return t


HORAS_ATRAS = 40        # cuánto de Logs se lee: de la grabación de la tarde a la madrugada siguiente, y una noche de más


def _abrir(r, abre=None, dormir=None):
    """Lee de Discord. Si pide esperar (429), espera lo que dice (de 1 a 15 s) y prueba otra vez, hasta 4 veces. El 29/12/2026 a las
    9:52 PM un solo 429 hizo que la vuelta se saltara los pasos de YouTube e Instagram."""
    import time, urllib.error
    abre, dormir = abre or (lambda q: urllib.request.urlopen(q, timeout=20).read()), dormir or time.sleep
    for k in range(4):
        try:
            return abre(r)
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == 3:
                raise
            try:
                s = float((e.headers or {}).get('Retry-After') or 1)
            except ValueError:
                s = 1.0
            dormir(min(15.0, max(1.0, s + 0.3)))


def mensajes():
    """Los mensajes de Logs de las últimas `HORAS_ATRAS`, del más viejo al más nuevo (de a 100, hasta 15 páginas)."""
    import datetime as dt
    corte = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=HORAS_ATRAS)).isoformat()[:19]
    out, antes = [], None
    for _ in range(15):
        u = 'https://discord.com/api/v10/channels/%s/messages?limit=100' % LOGS + ('&before=%s' % antes if antes else '')
        r = urllib.request.Request(u, headers={'Authorization': 'Bot ' + _token(), 'User-Agent': 'DiscordBot (liga, 1)'})
        ms = json.loads(_abrir(r).decode('utf-8'))
        if not ms:
            break
        out += ms
        antes = ms[-1]['id']
        if ms[-1]['timestamp'][:19] < corte:
            break
    return list(reversed(out))


def entregas(ms, ahora=None):
    """[(id del encabezado, hora UTC 'AAAA-MM-DDTHH:MM', lista)] en orden. Lista: llegó su batallas.json, o llegó su
    habla.json y ULAYA ya no va a reintentar (o pasaron dos horas)."""
    import datetime as dt
    xs = []
    for m in ms:
        if m['author']['id'] != ULAYA:
            continue
        txt = m.get('content') or ''
        if txt.startswith(ENCABEZADO):
            xs.append({'id': m['id'], 't': m['timestamp'][:16], 'ts': m['timestamp'][:19], 'guion': False, 'habla': False,
                       'reintenta': False, 'cerrada': False})
            continue
        if not xs:
            continue
        nombres = [a['filename'] for a in m.get('attachments', [])]
        if 'habla.json' in nombres:
            xs[-1]['habla'] = True                  # el habla.json viaja en la ráfaga de su encabezado, siempre
        # 🧩 lo de separar las batallas puede llegar tarde (los reintentos de ULAYA): a la que todavía lo espera
        sep = txt.startswith('⚔️ No pude separar')
        if 'batallas.json' in nombres or sep:
            x = esperando(xs, m['timestamp'][:19])
            if 'batallas.json' in nombres:
                x['guion'] = True
            if sep:
                x['reintenta'] = 'Vuelvo a probar' in txt
                x['cerrada'] = not x['reintenta']
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    out = []
    for x in xs:
        viejo = (ahora - dt.datetime.fromisoformat(x['t'] + ':00+00:00')).total_seconds() > 7200
        out.append([x['id'], x['t'], x['guion'] or (x['habla'] and (not x['reintenta'] or viejo))])
    return out


ESPERA_MAX_H = 2       # los reintentos de ULAYA terminan a los 45 min; dos horas de margen, como `lista`


def esperando(xs, ts):
    """🧩 La entrega a la que va un mensaje de separar batallas que llegó a las `ts`: la más nueva que todavía no tiene
    su batallas.json ni se dio por vencida, de las últimas `ESPERA_MAX_H`. Si no hay ninguna, la última (lo de antes)."""
    import datetime as dt
    t = dt.datetime.fromisoformat(ts)
    for x in reversed(xs):
        if (t - dt.datetime.fromisoformat(x['ts'])).total_seconds() > ESPERA_MAX_H * 3600:
            break
        if not x['guion'] and not x['cerrada']:
            return x
    return xs[-1]


# 🩺 LAS CAUSAS (ver el docstring). Qué se hace con cada una: 'si' se repite, 'no' no se repite, 'codigo' se repite
# cuando cambia el código del motor. El texto es lo que lee Dlx, en palabras y sin nombres
CAUSAS = {
    'red': ('si', 'se cortó la red o la máquina de GitHub'),
    # ⏱️ 'si' desde el 13/12/2026 (antes 'codigo'): el motor anota lo que falta DESPUÉS de subir (seguir.py), así que
    # repetirla no repite lo subido: sigue desde ahí, o rehace la parte que no llegó a subirse, con el mismo id
    'tiempo': ('si', 'se pasó del tiempo máximo de la corrida'),
    'sin-entrega': ('no', 'no llegaron sus batallas: la entrega no está en Logs'),
    'sin-batallas': ('no', 'no llegaron sus batallas: ULAYA no pudo separarlas y acá tampoco'),
    # ⚠️ 'codigo' y no 'no': de 5 grabaciones con todo frenado, UNA salió en la segunda vuelta con el MISMO commit del
    # motor (01/12 00:43, 0 listos · 2 frenados y después 2 listos): la letra no sale igual dos veces. Las otras cuatro,
    # idénticas. Repetirla cuando cambia el código le da esa chance sin pagar la vuelta inútil cada vez
    'frenados': ('codigo', 'los revisores frenaron todos los shorts'),
    'sin-plan': ('no', 'llegaban batallas al piso pero no se eligió ninguna para short'),
    'se-rompio': ('codigo', 'se rompió el programa'),
    'subida': ('si', 'la subida no terminó'),
    'otra': ('si', 'salió mal sin una causa conocida'),
}
#: los errores que son de la red y no del programa (lo que el motor imprime en «✗ se cayó: <tipo>»)
DE_LA_RED = ('URLError', 'HTTPError', 'ConnectionError', 'ConnectionResetError', 'ConnectionRefusedError', 'TimeoutError',
             'RemoteDisconnected', 'IncompleteRead', 'SSLError', 'ReadTimeout', 'ConnectTimeout', 'ChunkedEncodingError',
             'socket.timeout', 'gaierror')
#: el paso del trabajo donde corre el motor: si falla otro, falló la máquina, no el motor
PASO_MOTOR = 'procesar'
TOPE_MIN = 330          # procesar.yml corta a los 340 min, y GitHub lo marca «cancelled»


def causa(log, conclusion='', fallo='', minutos=0):
    """🩺 (código, texto) de por qué salió mal una corrida de procesar. `log`: el registro público; `conclusion`: la de
    GitHub; `fallo`: el nombre del primer paso que falló; `minutos`: cuánto duró. Ver `CAUSAS`."""
    import re
    # `gh run view --log` antepone «trabajo<TAB>paso<TAB>hora » a cada línea: sin sacarlo, ningún «^» encuentra nada
    log = re.sub(r'(?m)^[^\t\n]*\t[^\t\n]*\t\d{4}-\d\d-\d\dT[\d:.]+Z ?', '', log or '')

    def c(k, extra=''):
        return k, CAUSAS[k][1] + extra
    if conclusion in ('cancelled', 'timed_out'):
        return c('tiempo') if conclusion == 'timed_out' or minutos >= TOPE_MIN else c('red')
    if fallo and fallo != PASO_MOTOR:
        return c('red', ' (falló «%s», antes de empezar)' % fallo)
    dicho = re.findall(r'^\s*causa: ([a-z-]+)', log, re.M)
    if dicho and dicho[-1] in CAUSAS:
        k = dicho[-1]
        if k == 'frenados':
            n = re.findall(r'^(\d+) listos · (\d+) frenados', log, re.M)
            por = re.findall(r'^\s*frenados: (.+)$', log, re.M)
            return k, frenados(n[-1][1] if n else 0) + ((' (%s)' % por[-1]) if por else '')
        if k == 'se-rompio':
            rotos = re.findall(r'^\s*se rompieron: (.+)$', log, re.M)
            return c(k, (': ' + rotos[-1]) if rotos else '')
        return c(k)
    cayo = re.findall(r'^✗ se cayó( al bajar)?: (sin traza|[A-Za-z_.]+)', log, re.M)
    if cayo:
        bajando, tipo = cayo[-1]
        if tipo in DE_LA_RED or (bajando and tipo == 'CalledProcessError'):
            return c('red', ' (%s)' % tipo)
        return c('se-rompio', ' (%s)' % tipo)
    if re.search(r'^✗ (la entrega no trajo guion|no está la entrega)', log, re.M) \
            or re.search(r'^\s*0 batallas (de este evento|en la entrega)', log, re.M):
        return c('sin-batallas')
    if re.search(r'la subida no terminó', log):
        return c('subida')
    n = re.findall(r'^(\d+) listos · (\d+) frenados', log, re.M)
    if n and n[-1][0] == '0':
        if int(n[-1][1]):
            return 'frenados', frenados(n[-1][1])
        return c('se-rompio', ': no se fabricó ningún short')
    if not re.search(r'· bajar \(', log):
        return c('red', ' (no llegó a empezar)')
    return c('otra')


SIGUE_MAX = 6          # corridas por grabación, contando la primera: ~9 shorts cada una, de sobra para una llave de 32


def quedan_de(log):
    """🔁 Cuántos shorts dejó el motor para la próxima corrida («quedan: N shorts para la próxima corrida»), o 0."""
    import re
    q = re.findall(r'quedan: (\d+) shorts para la próxima corrida', log or '')
    return int(q[-1]) if q else 0


def completo_de(log):
    """🔁 ¿El motor vio que el evento ya se había armado entero en corridas anteriores («causa: completo»)?"""
    import re
    return bool(re.search(r'causa: completo\b', log or ''))


def frenados(n):
    """«los 4 frenados por los revisores» / «el único short, frenado por los revisores»"""
    n = int(n or 0)
    return 'el único short, frenado por los revisores' if n == 1 else \
        'los %d frenados por los revisores' % n if n else CAUSAS['frenados'][1]


def motor_de(log):
    """El commit del motor con el que corrió: el último `git log -1 --format=%H` del registro (el primero es el del repo
    público, el segundo el del motor). None si no está."""
    import re
    m = re.findall(r'git log -1 --format=%H\s*\n[^\n]*?\b([0-9a-f]{40})\b', log)
    return m[-1] if len(m) >= 2 else None


def _gh(*a):
    r = subprocess.run(['gh'] + list(a), capture_output=True, text=True, timeout=120, env=GH, encoding='utf-8', errors='replace')
    return r.stdout if r.returncode == 0 else None


def resultado(run):
    """('corriendo', None) · ('bien', n listos) · ('mal', n listos o None). Deja en `ULTIMO_AUDIOS` cuántas batallas
    subió en audio (`archivo_reels.audios()` lo imprime), o None si la corrida no lo dijo"""
    global ULTIMO_AUDIOS, ULTIMO_CAUSA, ULTIMO_MOTOR, ULTIMO_QUEDAN
    ULTIMO_AUDIOS = ULTIMO_CAUSA = ULTIMO_MOTOR = None
    ULTIMO_QUEDAN = 0
    j = _gh('run', 'view', str(run), '-R', REPO, '--json', 'status,conclusion,jobs,startedAt,updatedAt')
    if not j:
        return 'corriendo', None
    j = json.loads(j)
    if j.get('status') != 'completed':
        return 'corriendo', None
    log = _gh('run', 'view', str(run), '-R', REPO, '--log') or ''
    import re
    n = [int(x) for x in re.findall(r'(\d+) listos', log)]
    n = n[-1] if n else None
    au = [int(x) for x in re.findall(r'(\d+) batallas en audio', log)]
    ULTIMO_AUDIOS = au[-1] if au else None
    ULTIMO_MOTOR = motor_de(log)
    ULTIMO_QUEDAN = quedan_de(log)
    fallo = next((st.get('name') or '' for jb in j.get('jobs') or [] for st in jb.get('steps') or []
                  if st.get('conclusion') == 'failure'), '')
    try:
        import datetime as dt
        dur = (dt.datetime.fromisoformat(j['updatedAt'].replace('Z', '+00:00'))
               - dt.datetime.fromisoformat(j['startedAt'].replace('Z', '+00:00'))).total_seconds() / 60
    except (KeyError, ValueError, AttributeError):
        dur = 0
    ULTIMO_CAUSA = causa(log, j.get('conclusion') or '', fallo, dur)
    # 🧱 una noche floja da 0 shorts A PROPÓSITO (el piso de calidad del motor, Dlx 01/12/2026: «sí, eso de los shorts es muy
    # buena idea»): «piso: 0 de N batallas llegan» es una corrida bien, no una falla que se reintenta y avisa por DM
    if j.get('conclusion') == 'success' and not n and re.search(r'piso: 0 de \d+ batallas llegan', log):
        return 'bien', 0
    # 🔁 el evento ya estaba armado entero (seguir.py del motor): una corrida de más que no hizo nada, a propósito
    if j.get('conclusion') == 'success' and completo_de(log):
        return 'bien', 0
    return ('bien' if j.get('conclusion') == 'success' and n else 'mal'), n


def lanzar(t):
    """Lanza procesar para la hora t; devuelve el id de la corrida (o None si no se pudo)."""
    import time
    if _gh('workflow', 'run', 'procesar.yml', '-R', REPO, '-f', 'desde=' + t) is None:
        return None
    # 🎙️ y lo que se dijo en la llamada, en su propia corrida (oir.yml, 25/12/2026). ⏸️ sin `OIR_HOST=1` no se lanza. No se mira si
    # anduvo: los shorts no dependen de eso, y un evento ya oído termina solo sin hacer nada
    if os.environ.get('OIR_HOST') == '1':
        _gh('workflow', 'run', 'oir.yml', '-R', REPO, '-f', 'desde=' + t)
    time.sleep(6)
    j = _gh('run', 'list', '-R', REPO, '-w', 'procesar.yml', '-L', '1', '--json', 'databaseId')
    try:
        return json.loads(j)[0]['databaseId']
    except Exception:
        return 0


def ocupado():
    """¿hay un `procesar` corriendo o esperando? Si gh no contesta, se toma como que sí: mejor tarde que pisado."""
    try:
        r = subprocess.run(['gh', 'run', 'list', '-R', REPO, '-w', 'procesar.yml', '-L', '5', '--json', 'status'],
                           capture_output=True, text=True, timeout=60, env=GH)
        return r.returncode != 0 or any(x['status'] != 'completed' for x in json.loads(r.stdout or '[]'))
    except Exception:
        return True


def _madrugada():
    import madrugada
    return madrugada.en_ventana()


def _hora_et(t):
    """«24/11 10:01 PM» de la hora de la entrega (UTC)"""
    import datetime as dt, zoneinfo
    try:
        x = dt.datetime.fromisoformat(str(t).replace('Z', '+00:00'))
        x = x if x.tzinfo else x.replace(tzinfo=dt.timezone.utc)
        return x.astimezone(zoneinfo.ZoneInfo('America/New_York')).strftime('%d/%m %I:%M %p').replace(' 0', ' ')
    except Exception:
        return str(t)


ULTIMO_AUDIOS = ULTIMO_CAUSA = ULTIMO_MOTOR = None
ULTIMO_QUEDAN = 0


def noche(ahora=None):
    """La noche de un evento, en hora del este: el día menos 6 h (una noche del 12 termina pasada la medianoche)."""
    import datetime as dt, zoneinfo
    t = (ahora or dt.datetime.now(dt.timezone.utc)).astimezone(zoneinfo.ZoneInfo('America/New_York'))
    return (t - dt.timedelta(hours=6)).date().isoformat()


def linea(v):
    """La línea de una grabación en el parte: la hora, qué pasó y la corrida. Sin nombres (el estado es público)."""
    return '• %s ET · %s · <https://github.com/%s/actions/runs/%s>' % (_hora_et(v['t']), v['falla'], REPO, v.get('run'))


def parte(dia, vs):
    """El texto del parte de la noche `dia` con las grabaciones `vs`, por hora. Si no entra en un mensaje, las más nuevas."""
    import datetime as dt
    d = dt.date.fromisoformat(dia)
    cab = '🚨 **Shorts de la noche del %d/%d: lo que no salió** (se edita solo: no vuelve a sonar)' % (d.day, d.month)
    ls = [linea(v) for v in sorted(vs, key=lambda v: v['t'])]
    while ls and len(cab) + sum(len(x) + 1 for x in ls) > 1850:
        ls.pop(0)
    return '\n'.join([cab] + ls)


def avisar_partes(E, mandar=None):
    """📝 Manda o edita el parte de cada noche que tenga una línea sin avisar. `mandar(texto, ref)` -> ref o None
    (`alertar.dm_parte`). Cuántos partes salieron."""
    if mandar is None:
        import alertar
        mandar = alertar.dm_parte
    E.setdefault('partes', {})
    pend = sorted({v['dia'] for v in E['vistos'].values() if v.get('falla') and v.get('dia') and not v.get('avisado')})
    hechos = 0
    for dia in pend:
        vs = [v for v in E['vistos'].values() if v.get('falla') and v.get('dia') == dia]
        ref = mandar(parte(dia, vs), E['partes'].get(dia))
        if ref:
            E['partes'][dia] = ref
            for v in vs:
                v['avisado'] = True
            hechos += 1
    for dia in sorted(E['partes'])[:-7]:                 # una semana de partes alcanza: los viejos no se editan más
        E['partes'].pop(dia)
    return hechos


def terminar(E, i, v, est, n, audios=None, cau=None, motor=None, ahora=None, quedan=0):
    """♻️ Anota cómo salió la corrida de la grabación `i` y decide qué sigue (ver el docstring). Sin red. Devuelve la
    línea nueva del parte, o ''. `quedan`: los shorts que el motor dejó para la próxima corrida (seguir.py)."""
    v['res'], v['listos'] = est, n
    if audios is not None:
        v['audios'] = audios
    if motor and int(v.get('run') or 0) >= int((E.get('motor') or {}).get('run') or 0):
        E['motor'] = {'run': v.get('run'), 'sha': motor}
    falla = ''
    # 🔁 lo que no entró sigue en otra corrida, salga bien o mal ésta (lo que falta son OTRAS batallas), hasta SIGUE_MAX
    tramo = int(v.get('tramo') or 1)
    sigue = bool(quedan) and tramo < SIGUE_MAX
    if quedan:
        v['quedan'] = quedan
    if sigue:
        v['sigue'] = True
    if est == 'mal':
        k, txt = cau or ('otra', CAUSAS['otra'][1])
        v['causa'] = k
        repetir = CAUSAS.get(k, CAUSAS['otra'])[0]
        if sigue:
            falla = txt + ': lo que faltaba sigue en otra corrida'
        elif v['como'] in ('pedido', 'sigue'):
            if repetir == 'si' or (repetir == 'codigo' and not motor):
                v['rehacer'] = True            # queda anotada: si hay otra corriendo, la segunda vuelta espera su turno
            elif repetir == 'codigo':
                v['espera'] = motor            # se repite sola cuando el motor cambie
                falla = txt + ': vuelve a probar sola cuando cambie el código'
            else:
                falla = txt
        else:
            falla = 'salió mal dos veces: ' + txt
    elif est == 'bien' and n and audios == 0:
        falla = 'salieron %d shorts pero ninguna batalla en audio' % n
    elif est == 'bien' and v['como'] == 'reintento' and v.get('falla'):
        falla = '✅ en la segunda vuelta salió: %d shorts' % (n or 0)
    if quedan and not sigue:
        falla = (falla + ' · ' if falla else '') + 'quedaron %d shorts sin armar: ya van %d corridas de este evento' % (
            quedan, tramo)
    if falla and falla != v.get('falla'):
        v['falla'], v['avisado'] = falla, False
        # la noche de la GRABACIÓN (su entrega, en UTC), no la de cuando se vio cómo salió: una segunda vuelta que
        # termina al otro día sigue siendo de esa noche
        try:
            import datetime as dt
            v.setdefault('dia', noche(dt.datetime.fromisoformat(v['t'] + ':00+00:00')))
        except (KeyError, ValueError):
            v.setdefault('dia', noche(ahora))
    return falla


def lanzada(antes, t, como, run):
    """La fila de una grabación recién lanzada: lo que hay que recordar de antes (el parte, la causa, la corrida
    anterior) y, si es una que sigue, en qué corrida va (`tramo`). Sin `sigue`, `rehacer` ni `espera`: ya se lanzó."""
    tramo = int(antes.get('tramo') or 1) + (1 if como == 'sigue' else 0)
    return dict({'t': t, 'como': como, 'run': run},
                **{k: antes[k] for k in ('falla', 'dia', 'avisado', 'causa') if k in antes},
                **({'run1': antes['run']} if antes.get('run') else {}),
                **({'tramo': tramo} if tramo > 1 else {}))


def main():
    hay = os.path.exists(ESTADO)
    E = json.load(open(ESTADO, encoding='utf-8')) if hay else {'vistos': {}}
    xs = entregas(mensajes())
    if not hay:
        for i, t, _ in xs:
            E['vistos'][i] = {'t': t, 'como': 'semilla'}
        print('🎬 primera vez: %d grabaciones ya en Logs, anotadas sin procesar' % len(xs))
    else:
        # ♻️ cómo salieron las que se lanzaron
        for i, v in E['vistos'].items():
            if v.get('como') not in ('pedido', 'reintento', 'sigue') or not v.get('run') or v.get('res'):
                continue
            est, n = resultado(v['run'])
            if est == 'corriendo':
                continue
            falla = terminar(E, i, v, est, n, ULTIMO_AUDIOS, ULTIMO_CAUSA, ULTIMO_MOTOR, quedan=ULTIMO_QUEDAN)
            print('🎬 la corrida de una grabación terminó: %s (%s shorts)%s%s' % (
                est, n if n is not None else '?', (' · ' + ULTIMO_CAUSA[0]) if est == 'mal' and ULTIMO_CAUSA else '',
                (' · quedan %d para otra corrida' % ULTIMO_QUEDAN) if ULTIMO_QUEDAN else ''))
            if falla:
                print('🚨 al parte de la noche: %s' % falla)
        # 🛠️ las que se rompieron esperan código nuevo: si una corrida posterior trae otro commit del motor, segunda vuelta
        sha = (E.get('motor') or {}).get('sha')
        for v in E['vistos'].values():
            if v.get('espera') and sha and sha != v['espera']:
                v.pop('espera')
                v['rehacer'] = True
        rehacer = [(i, v['t']) for i, v in E['vistos'].items() if v.get('rehacer')]
        # 📝 EL PARTE DE LA NOCHE (ver el docstring): de madrugada no se toca Discord, se manda a las 11
        if APLICAR and not _madrugada():
            try:
                k = avisar_partes(E)
                if k:
                    print('🚨 parte a Dlx: %d noche(s)' % k)
            except Exception as e:
                print('🚨 sin aviso:', type(e).__name__)
        nuevas = [(i, t) for i, t, lista in xs if lista and i not in E['vistos']]
        # «llegando»: sólo las de menos de dos horas (una entrega vieja sin batallas.json ni habla.json no llega nunca)
        import datetime as dt
        hace2h = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=2)).isoformat()[:16]
        llegando = sum(1 for i, t, lista in xs if not lista and i not in E['vistos'] and t >= hace2h)
        # 🔁 las que siguen (lo que no entró en su corrida) van después de las nuevas y antes de las segundas vueltas
        siguen = [(i, v['t']) for i, v in E['vistos'].items() if v.get('sigue')]
        fila = [(i, t, 'pedido') for i, t in nuevas] + [(i, t, 'sigue') for i, t in siguen] + \
            [(i, t, 'reintento') for i, t in rehacer]
        if not fila:
            print('🎬 ninguna grabación nueva' + (' (%d llegando)' % llegando if llegando else ''))
        elif ocupado():
            print('🎬 %d grabaciones para procesar; hay un procesar en marcha: queda para la próxima corrida' % len(fila))
        else:
            i, t, como = fila[0]
            run = lanzar(t) if APLICAR else 0
            if run is None:
                # ⚠️ sin `return`: el estado se guarda igual. Si no, un parte ya mandado no quedaba anotado y la próxima
                # corrida lo mandaba otra vez (y sonaba)
                print('⚠️ no se pudo lanzar procesar: queda para la próxima corrida')
            elif APLICAR:
                antes = E['vistos'].get(i) or {}
                E['vistos'][i] = lanzada(antes, t, como, run)
            if run is not None:
                print('🎬 procesar lanzado para 1 grabación' + (' (segunda vuelta)' if como == 'reintento' else '')
                      + (' (sigue: lo que no entró en la corrida anterior)' if como == 'sigue' else '')
                      + (' (sin --aplicar: no se lanzó)' if not APLICAR else '')
                      + (' · %d más en la fila' % (len(fila) - 1) if len(fila) > 1 else ''))
    if APLICAR:
        json.dump(E, open(ESTADO, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def _auto():
    """sin red: la causa de corridas de verdad (sus líneas públicas), qué se repite y qué no, el parte que se edita y
    los mensajes de ULAYA que llegan tarde."""
    import datetime as dt
    ok = True

    def mira(cond, txt):
        nonlocal ok
        print('  %s %s' % ('✅' if cond else '❌', txt))
        ok = ok and bool(cond)
    # ⏳ Discord pide esperar: se espera y se sigue; otro error, o el cuarto 429, se dice
    import urllib.error
    def _fallas(*cs):
        L = list(cs)
        def abre(q):
            c = L.pop(0)
            if c != 200:
                raise urllib.error.HTTPError('u', c, 'x', {'Retry-After': '0.4'}, None)
            return b'[]'
        return abre
    def _codigo(*cs):
        esp = []
        try:
            return _abrir(None, _fallas(*cs), esp.append), esp
        except urllib.error.HTTPError as e:
            return e.code, esp
    mira(_codigo(429, 429, 200) == (b'[]', [1.0, 1.0]), 'un 429 de Discord se espera y se vuelve a probar')
    mira(_codigo(429, 429, 429, 429)[0] == 429 and _codigo(403, 200) == (403, []), 'cuatro 429, o cualquier otro error, no se esconden')
    # 🩺 las causas, con lo que de verdad dijeron corridas del 01 al 13/12 (sus registros públicos)
    C = {
        # 12/12 00:40 V.S, las dos vueltas: la batalla sin audio (clip: null) tumbaba el evento
        'rompio': ('· bajar (04:25 UTC)\n  5 batallas de este evento (8 de otros, aparte)\n· compás (04:40 UTC)\n'
                   '✗ se cayó: sin traza (línea 57)\n', 'failure', 'procesar'),
        # 12/12 01:33 CYPHERHOOD: ULAYA no pudo separarlas
        'vacia': ('· bajar (05:20 UTC)\n  0 batallas de este evento (8 de otros, aparte)\n· subir (05:21 UTC)\n'
                  '0 listos · 0 frenados\n', 'success', ''),
        # 10/12 03:08 UFL: los cuatro frenados, las dos vueltas
        'frenados': ('· bajar (03:10 UTC)\n  6 batallas de este evento (0 de otros, aparte)\n'
                     '  piso: 4 de 6 batallas llegan (percentil 40 de 249 batallas)\n· subir (03:20 UTC)\n'
                     '0 listos · 4 frenados\n', 'success', ''),
        # 12/12 02:20 CYPHERHOOD: una llegaba al piso y no salió nada
        'nada': ('· bajar (06:55 UTC)\n  1 batallas de este evento (13 de otros, aparte)\n'
                 '  piso: 1 de 1 batallas llegan (percentil 40 de 272 batallas)\n· subir (06:56 UTC)\n0 listos · 0 frenados\n',
                 'success', ''),
        # lo nuevo del motor (la línea «causa:», 13/12)
        'dicho': ('· bajar (03:10 UTC)\n· subir (03:20 UTC)\n0 listos · 3 frenados\n  frenados: 2 por la letra, 1 por el video\n'
                  '  causa: frenados\n', 'success', ''),
        'sin-entrega': ('· bajar (03:10 UTC)\n✗ no está la entrega de esta corrida en Logs\n  causa: sin-entrega\n',
                        'failure', 'procesar'),
        'red-bajar': ('· bajar (03:10 UTC)\n✗ se cayó al bajar: URLError\n', 'failure', 'procesar'),
        'maquina': ('', 'failure', 'preparar la máquina'),
    }
    k = {n: causa(log, con, fa) for n, (log, con, fa) in C.items()}
    mira(k['rompio'] == ('se-rompio', 'se rompió el programa (sin traza)') and CAUSAS['se-rompio'][0] == 'codigo',
         'se rompió → no se repite con el mismo código')
    mira(causa('✗ se cayó: TypeError (línea 57)\n', 'failure', 'procesar')[1] == 'se rompió el programa (TypeError)'
         and frenados(1) == 'el único short, frenado por los revisores', 'el tipo de error y el singular')
    mira(k['vacia'][0] == 'sin-batallas' and CAUSAS['sin-batallas'][0] == 'no', 'no llegaron sus batallas → no se repite')
    mira(k['frenados'] == ('frenados', 'los 4 frenados por los revisores'), 'los 4 frenados: dice cuántos')
    mira(k['nada'][0] == 'se-rompio', 'llegaba al piso y no salió ninguno → se rompió')
    gh = ''.join('procesar\tUNKNOWN STEP\t2026-12-10T05:2%d:07.1234567Z %s\n' % (j, x)
                 for j, x in enumerate(C['frenados'][0].splitlines()))
    mira(causa(gh, 'success', '') == k['frenados'], 'igual con el prefijo que pone «gh run view --log» a cada línea')
    mira(k['dicho'][1] == 'los 3 frenados por los revisores (2 por la letra, 1 por el video)', 'la línea del motor manda')
    mira(k['sin-entrega'][0] == 'sin-entrega' and k['red-bajar'][0] == 'red' and k['maquina'][0] == 'red',
         'la entrega que no está, la red al bajar y la máquina de GitHub')
    mira(causa('', 'cancelled', '', 335)[0] == 'tiempo' and causa('', 'cancelled', '', 20)[0] == 'red',
         'cortada en el tope de 340 min (GitHub la marca «cancelled») no es lo mismo que cancelada a los 20')
    log = ('x\n[command]/usr/bin/git log -1 --format=%H\nprocesar\tUNKNOWN STEP\t2026Z ' + 'c' * 40
           + '\n|\n[command]/usr/bin/git log -1 --format=%H\nprocesar\tUNKNOWN STEP\t2026Z ' + 'e' * 40 + '\n')
    mira(motor_de(log) == 'e' * 40 and motor_de(log.split('|')[0]) is None, 'el commit del motor es el del segundo checkout')
    # ♻️ qué sigue después de cada una
    ahora = dt.datetime(2026, 12, 13, 15, 0, tzinfo=dt.timezone.utc)      # 10 AM ET del 13: se ve al otro día
    E = {'vistos': {}}
    a = E['vistos']['a'] = {'t': '2026-12-12T03:07', 'como': 'pedido', 'run': 10}
    terminar(E, 'a', a, 'mal', 0, cau=k['frenados'], motor='m1', ahora=ahora)
    mira(not a.get('rehacer') and a.get('espera') == 'm1' and a['falla'].startswith('los 4 frenados por los revisores: vuelve')
         and a['dia'] == '2026-12-11', 'frenados: espera código nuevo y va al parte de la noche del 11 (entregó a las 10:07 PM ET)')
    g = E['vistos']['g'] = {'t': '2026-12-12T06:00', 'como': 'pedido', 'run': 9}
    terminar(E, 'g', g, 'mal', 0, cau=k['vacia'], motor='m1', ahora=ahora)
    mira(not g.get('rehacer') and not g.get('espera') and g['falla'].startswith('no llegaron sus batallas'),
         'sin batallas: no se repite nunca, y lo dice')
    b = E['vistos']['b'] = {'t': '2026-12-12T00:40', 'como': 'pedido', 'run': 11}
    terminar(E, 'b', b, 'mal', None, cau=k['rompio'], motor='m1', ahora=ahora)
    mira(b.get('espera') == 'm1' and not b.get('rehacer') and 'cuando cambie el código' in b['falla'],
         'se rompió: espera código nuevo')
    c = E['vistos']['c'] = {'t': '2026-12-12T06:37', 'como': 'pedido', 'run': 12}
    terminar(E, 'c', c, 'mal', None, cau=k['red-bajar'], motor='m1', ahora=ahora)
    mira(c.get('rehacer') and not c.get('falla'), 'la red: se repite, sin aviso todavía')
    d = E['vistos']['d'] = {'t': '2026-12-12T07:00', 'como': 'pedido', 'run': 13}
    terminar(E, 'd', d, 'mal', None, cau=k['rompio'], motor=None, ahora=ahora)
    mira(d.get('rehacer') and not d.get('espera'), 'se rompió sin commit a la vista: se repite, como antes')
    # 📝 el parte: una vez mandado, lo que cambia lo edita
    mandados = []

    def mandar(txt, ref):
        mandados.append((txt, ref))
        return {'c': 'dm', 'm': 'p1'}
    mira(avisar_partes(E, mandar) == 1 and mandados[0][1] is None and a['avisado'] and b['avisado']
         and mandados[0][0].count('\n• ') == 3, 'un parte con tres líneas, mandado (suena)')
    mira(avisar_partes(E, mandar) == 0, 'sin novedades no se toca')
    # una corrida posterior con otro commit del motor: la que se rompió va a la segunda vuelta, y si sale edita su línea
    e = E['vistos']['e'] = {'t': '2026-12-12T09:00', 'como': 'pedido', 'run': 14}
    terminar(E, 'e', e, 'bien', 2, motor='m2', ahora=ahora)
    mira(E['motor'] == {'run': 14, 'sha': 'm2'}, 'el motor de la última corrida queda anotado')
    b2 = dict({'t': b['t'], 'como': 'reintento', 'run': 15}, **{x: b[x] for x in ('falla', 'dia', 'avisado')})
    terminar(E, 'b', b2, 'bien', 3, motor='m2', ahora=ahora)
    E['vistos']['b'] = b2
    mira(avisar_partes(E, mandar) == 1 and mandados[-1][1] == {'c': 'dm', 'm': 'p1'}
         and '✅ en la segunda vuelta salió: 3' in mandados[-1][0], 'la segunda vuelta que salió EDITA su línea (no suena)')
    f = E['vistos']['f'] = {'t': '2026-12-12T08:00', 'como': 'reintento', 'run': 16}
    terminar(E, 'f', f, 'mal', 0, cau=k['frenados'], motor='m2', ahora=ahora)
    mira(f['falla'] == 'salió mal dos veces: los 4 frenados por los revisores', 'dos veces mal: la causa en palabras')
    # 🔁 lo que no entró en una corrida (sin tope de shorts por evento, 13/12/2026)
    reg = ('· fabricar (03:10 UTC)\n· subir (06:50 UTC)\n4 listos · 1 frenados\n'
           '  quedan: 3 shorts para la próxima corrida (parte 2)\n')
    gh = ''.join('procesar\tUNKNOWN STEP\t2026-12-14T05:2%d:07.1Z %s\n' % (j, x) for j, x in enumerate(reg.splitlines()))
    mira(quedan_de(gh) == 3 and quedan_de('4 listos · 0 frenados\n') == 0, 'cuántos quedan, también con el prefijo de gh')
    mira(completo_de('procesar\tX\t2026Z   causa: completo\n') and not completo_de(reg), 'el evento ya armado entero')
    S = {'vistos': {}}
    s1 = S['vistos']['s'] = {'t': '2026-12-14T02:00', 'como': 'pedido', 'run': 20}
    mira(terminar(S, 's', s1, 'bien', 4, quedan=3, ahora=ahora) == '' and s1.get('sigue') and not s1.get('rehacer'),
         'salió bien y quedan 3: sigue en otra corrida, sin parte')
    s2 = S['vistos']['s'] = lanzada(s1, s1['t'], 'sigue', 21)
    mira(s2['tramo'] == 2 and s2['run1'] == 20 and not s2.get('sigue'), 'la que sigue: corrida 2, sin la marca')
    mira(terminar(S, 's', s2, 'mal', 0, cau=k['frenados'], motor='m1', quedan=2, ahora=ahora).endswith('sigue en otra corrida')
         and s2.get('sigue') and not s2.get('espera') and not s2.get('rehacer'),
         'frenados y todavía quedan: sigue igual (lo que falta son otras batallas)')
    s3 = lanzada(s2, s2['t'], 'sigue', 22)
    terminar(S, 's', s3, 'mal', None, cau=k['red-bajar'], motor='m1', ahora=ahora)
    mira(s3['tramo'] == 3 and s3.get('rehacer') and not s3.get('falla', '').startswith('salió mal dos veces'),
         'la que sigue y se cae: tiene su segunda vuelta, como una nueva')
    s4 = dict(lanzada(s3, s3['t'], 'reintento', 23), tramo=SIGUE_MAX)
    f4 = terminar(S, 's', s4, 'bien', 2, quedan=5, ahora=ahora)
    mira(not s4.get('sigue') and 'quedaron 5 shorts sin armar' in f4, 'con SIGUE_MAX corridas no se lanza otra: va al parte')
    mira(CAUSAS['tiempo'][0] == 'si', 'cortada por el tiempo: se repite (sigue desde lo que ya subió)')
    # 🧩 lo que ULAYA manda tarde, a la entrega que lo espera
    m = lambda i, t, txt='', *adj: {'id': i, 'timestamp': t, 'author': {'id': ULAYA}, 'content': txt,
                                    'attachments': [{'filename': x} for x in adj]}
    otra = '⚔️ No pude separar las batallas de esta grabación: x. Vuelvo a probar en 15 min.'
    xs = entregas([m('1', '2026-12-09T00:17:54', ENCABEZADO + 'CH', 'grabacion-1.ogg'), m('2', '2026-12-09T00:17:56', '', 'habla.json'),
                   m('3', '2026-12-09T00:17:57', otra),
                   m('4', '2026-12-09T00:52:10', ENCABEZADO + 'UFL', 'grabacion-1.ogg'), m('5', '2026-12-09T00:52:12', '', 'habla.json'),
                   m('6', '2026-12-09T00:52:15', '⚔️ **Las batallas**', 'batallas.json', 'final-a-vs-b.ogg'),
                   m('7', '2026-12-09T01:02:57', '⚔️ No pude separar las batallas de esta grabación: x.')],
                  dt.datetime(2026, 12, 9, 1, 5, tzinfo=dt.timezone.utc))
    mira([x[2] for x in xs] == [True, True], 'el último «No pude separar» del 09/12 cierra a CYPHERHOOD, no a UFL')
    xs = entregas([m('1', '2026-12-09T00:17:54', ENCABEZADO + 'CH'), m('2', '2026-12-09T00:17:56', '', 'habla.json'),
                   m('3', '2026-12-09T00:17:57', otra),
                   m('4', '2026-12-09T00:20:10', ENCABEZADO + 'UFL'), m('5', '2026-12-09T00:20:12', '', 'habla.json'),
                   m('6', '2026-12-09T00:20:15', '⚔️ **Las batallas**', 'batallas.json'),
                   m('7', '2026-12-09T00:33:01', '⚔️ **Las batallas**', 'batallas.json')],
                  dt.datetime(2026, 12, 9, 0, 34, tzinfo=dt.timezone.utc))
    mira([x[2] for x in xs] == [True, True], 'el batallas.json que salió al reintentar va a la suya, no a la de al lado')
    print('ok · shorts_eventos' if ok else '✗ shorts_eventos')
    return ok


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(0 if _auto() else 1)
    main()
