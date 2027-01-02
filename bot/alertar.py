# -*- coding: utf-8 -*-
"""LAS ALERTAS: por DM a Dlx si algo se traba; lo normal, al canal de Logs.

    python bot/alertar.py --ciclo JOB --estado success|failure [--run URL] [--salud]
    python bot/alertar.py --salud          mira lo que late solo
    python bot/alertar.py --normal "texto" un aviso de rutina al canal de Logs
    python bot/alertar.py --probar         un DM de prueba

🔴 LA REGLA ES DE DLX, 25/09/2026: *«por DM a mí únicamente. Si es algo
normal avísalo en el canal donde mencionas cosas con el repo de sync»*.
O sea dos salidas y ninguna más: lo que está roto le llega a él solo, en
privado; lo de rutina va al canal de Logs, el mismo donde `avisar.py`
anuncia las llaves y el repo de sync deja sus resúmenes.

⚠️ UNA ALERTA QUE SE REPITE CADA MEDIA HORA ES UNA PARED DE MENSAJES. Es
la misma lección que `avisar.py` con las llaves —*«avisar una vez, y
editar»*—: cada problema tiene una clave, y la misma clave no se vuelve a
mandar en 6 horas. Y cuando se arregla solo, llega UN mensaje diciendo
que volvió: sin eso, el silencio de después no se distingue de que la
alerta dejó de funcionar.

⚠️ EL ESTADO SOBREVIVE AL RUNNER: vive en `datos/alertas.json`, que
`bot/ci/guardar.sh` guarda. Un dedup que se olvida en cada corrida no es
un dedup (el aviso de llaves ya pasó por eso).

⚠️ NUNCA HACE FALLAR AL CICLO: si no puede mandar, lo dice y sale bien.
Una alerta que tumba lo que vigila es peor que no tenerla.
"""
import datetime
import io
import json
import os
import re
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
ESTADO = os.path.join(BASE, 'datos', 'alertas.json')
API = 'https://discord.com/api/v10'
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
#: cuánto se calla una alerta que ya se mandó
SILENCIO_H = 6
#: la cuota de KV es de 1.000 escrituras por día para toda la cuenta
KV_AVISO = 900
#: las filas que puede leer el objeto son 5 millones por día de Cloudflare (`cuotas.LIM`). Si se acaban se cae todo lo
#: que lo usa: entrar con Discord, lo en vivo y los avisos (27/10/2026, de 5:35 a 8:35 PM ET, y no avisó nadie)
FILAS_AVISO = 4_000_000
#: ⏱️ Y POR RITMO (25/11/2026, Dlx: «all of them»): el 24/11 el aviso de arriba llegó a las 11:38 AM ET con 4,2 millones y
#: la página se cayó a las 3 PM: tres horas y media, con poco margen para hacer algo. Si al ritmo del día las filas se
#: acaban antes del corte, avisa desde que van `FILAS_RITMO_DESDE` (antes de eso, una hora fuerte sola dispara el ritmo)
FILAS_RITMO_DESDE = 2_000_000


def ritmo_filas(leidas, ahora, tope=5_000_000):
    """Si al ritmo de hoy las filas se acaban antes del fin del día de Cloudflare (medianoche UTC): el instante en que se
    acaban; si no, None. `ahora` en UTC, con zona."""
    inicio = ahora.replace(hour=0, minute=0, second=0, microsecond=0)
    horas = (ahora - inicio).total_seconds() / 3600
    if leidas < FILAS_RITMO_DESDE or horas < 1 or leidas >= tope:
        return None
    por_hora = leidas / horas
    agota = ahora + datetime.timedelta(hours=(tope - leidas) / por_hora)
    return agota if agota < inicio + datetime.timedelta(days=1) else None


def _ahora():
    return datetime.datetime.now(datetime.timezone.utc)


def _et(t=None):
    import zoneinfo
    t = (t or _ahora()).astimezone(zoneinfo.ZoneInfo('America/New_York'))
    return t.strftime('%d/%m ') + t.strftime('%I:%M %p').lstrip('0') + ' ET'


def dueno():
    """El Discord ID de Dlx, del Worker —su único lugar—, no copiado acá.

    🔴 SE MUDÓ Y ESTO NO SE ENTERÓ: el 04/10/2026 (`e965d90`, el Dashboard) `DUENO` pasó de `worker.js` a `avisos.js`
    —`export const DUENO`—, esta función seguía buscándolo en `worker.js`, devolvía `''` y Discord contestaba 400 al
    abrir el DM: ninguna alerta del ciclo le llegó a Dlx desde ese mediodía. Ahora lo busca en los dos, y el
    self-check (`--auto`, en CI) se pone rojo si no lo encuentra.
    """
    for archivo in ('avisos.js', 'worker.js'):
        try:
            with io.open(os.path.join(SCR, archivo), encoding='utf-8') as f:
                m = re.search(r"(?:export\s+)?const DUENO = '(\d+)'", f.read())
        except OSError:
            continue
        if m:
            return m.group(1)
    return ''


def canal_logs():
    import avisar
    return avisar.CANAL


def _discord():
    import requests
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return None
    s = requests.Session()
    s.headers['Authorization'] = 'Bot ' + tok
    s.headers['Content-Type'] = 'application/json'
    return s


def _mandar(s, canal, texto):
    r = s.post('%s/channels/%s/messages' % (API, canal), timeout=20,
               data=json.dumps({'content': texto[:1900],
                                'allowed_mentions': {'parse': []}}))
    return r.status_code == 200, r.status_code


def dm(texto):
    s = _discord()
    if not s:
        print('   ⚠️ sin DISCORD_TOKEN: no puedo mandar el DM')
        return False
    try:
        r = s.post('%s/users/@me/channels' % API, timeout=20,
                   data=json.dumps({'recipient_id': dueno()}))
        if r.status_code != 200:
            print('   ⚠️ no pude abrir el DM con Dlx (%d)' % r.status_code)
            return False
        ok, cod = _mandar(s, r.json()['id'], texto)
        if not ok:
            print('   ⚠️ el DM no salió (%d)' % cod)
        return ok
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el DM no salió (%s)' % str(e)[:80])
        return False


def dm_parte(texto, ref=None):
    """📝 UN DM QUE SE EDITA (13/12/2026, el parte de los shorts que no salieron: bot/shorts_eventos.py). La primera vez se
    manda —y suena—; después se edita el mismo mensaje, y Discord no notifica un PATCH: *«avisar una vez, y editar»*.
    `ref` es lo que devolvió la vez anterior ({'c': canal, 'm': mensaje}); si ese mensaje ya no está (404), se manda otro.
    Devuelve la ref nueva, o None si no salió."""
    s = _discord()
    if not s:
        print('   ⚠️ sin DISCORD_TOKEN: no puedo mandar el DM')
        return None
    try:
        if ref and ref.get('c') and ref.get('m'):
            r = s.patch('%s/channels/%s/messages/%s' % (API, ref['c'], ref['m']), timeout=20,
                        data=json.dumps({'content': texto[:1900], 'allowed_mentions': {'parse': []}}))
            if r.status_code == 200:
                return {'c': ref['c'], 'm': ref['m']}
            if r.status_code != 404:
                print('   ⚠️ no pude editar el DM (%d)' % r.status_code)
                return None
        r = s.post('%s/users/@me/channels' % API, timeout=20,
                   data=json.dumps({'recipient_id': dueno()}))
        if r.status_code != 200:
            print('   ⚠️ no pude abrir el DM con Dlx (%d)' % r.status_code)
            return None
        canal = r.json()['id']
        r = s.post('%s/channels/%s/messages' % (API, canal), timeout=20,
                   data=json.dumps({'content': texto[:1900], 'allowed_mentions': {'parse': []}}))
        if r.status_code != 200:
            print('   ⚠️ el DM no salió (%d)' % r.status_code)
            return None
        return {'c': canal, 'm': r.json()['id']}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el DM no salió (%s)' % str(e)[:80])
        return None


def normal(texto):
    s = _discord()
    if not s:
        return False
    try:
        ok, cod = _mandar(s, canal_logs(), texto)
        if not ok:
            print('   ⚠️ el aviso al canal de Logs no salió (%d)' % cod)
        return ok
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el aviso al canal de Logs no salió (%s)' % str(e)[:80])
        return False


# ── el recuerdo de lo que ya se avisó ─────────────────────────────────
def _leer():
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _guardar(d):
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def _corte():
    """La hora del este a la que arranca el próximo día de Cloudflare, que es UTC: 8 PM en verano y 7 PM en invierno."""
    return _et(_ahora().replace(hour=0, minute=0, second=0, microsecond=0) + datetime.timedelta(days=1))


def alertar(clave, texto):
    """Un problema. Se manda si es nuevo o si pasaron 6 h desde el último."""
    d = _leer()
    ya = d.get(clave)
    if ya:
        t = datetime.datetime.fromisoformat(ya['t'])
        if (_ahora() - t).total_seconds() < SILENCIO_H * 3600:
            print('   (%s ya se avisó a las %s: me callo)' % (clave, _et(t)))
            return False
    ok = dm('🔴 ' + texto)
    if ok:
        d[clave] = {'t': _ahora().isoformat(), 'texto': texto[:300]}
        _guardar(d)
        print('   📨 DM a Dlx: %s' % texto[:90])
    return ok


def resuelto(clave, texto):
    """Si esa clave estaba avisada, UN mensaje de que volvió, y se olvida."""
    d = _leer()
    if clave not in d:
        return False
    if dm('✅ ' + texto):
        d.pop(clave, None)
        _guardar(d)
        print('   📨 DM a Dlx: %s' % texto[:90])
        return True
    return False


def acceso(ok, mal, nombres=None, afuera=()):
    """🔒 EL BOT PERDIÓ EL ACCESO A UN SERVIDOR QUE SÍ VEÍA (29/11/2026, la revisión de pendientes: el 02/11 FVS dejó de
    verse —sus canales contestaban 403— y nada avisó; se notó porque faltaban sus eventos). Lo llama `anuncios.py` en cada
    corrida con los servidores que leyó (`ok`) y los que no pudo (`mal`).

    · Sólo avisa de los que alguna vez se leyeron (`acceso_visto`): un servidor que nunca dejó entrar al bot no es una
      novedad, y avisar de los 6 que hoy no lo tienen sería una pared de mensajes.
    · UN DM cuando se pierde y UNO cuando vuelve (`resuelto`). A diferencia de `alertar()`, no repite cada 6 h: un canal
      cerrado no se arregla solo y repetirlo no ayuda. Devuelve `(perdidos, vueltos)`.
    · `afuera`: de los que no pudo, en los que el bot YA NO ESTÁ (lo sacaron). El DM lo dice: ahí no hay permiso que
      devolver, hay que volver a invitarlo (31/12/2026, Cypherhood: dos días afuera sin que nadie lo supiera)."""
    d = _leer()
    visto = set(d.get('acceso_visto') or [])
    perdidos = sorted(c for c in set(mal) - set(ok) if c in visto and ('acceso:' + c) not in d)
    vueltos = sorted(c for c in ok if ('acceso:' + c) in d)
    nuevo_visto = sorted(visto | set(ok))
    if nuevo_visto != sorted(visto):
        d['acceso_visto'] = nuevo_visto
        _guardar(d)
    for c in perdidos:
        n = (nombres or {}).get(c) or c
        if dm(('🔴 **El bot ya no está en %s**: lo sacaron del servidor. Sus eventos e inscripciones no entran hasta que '
               'lo vuelvan a invitar. Quién lo sacó sólo se ve en el registro de auditoría de ellos.' if c in (afuera or ()) else
               '🔴 **El bot dejó de ver los canales de %s**: Discord contesta que no tiene permiso. Sus eventos e '
               'inscripciones no entran hasta que le devuelvan el acceso (el rol del bot, o los permisos de esos canales).') % n):
            d = _leer()
            d['acceso:' + c] = {'t': _ahora().isoformat(), 'texto': 'sin acceso a ' + c}
            _guardar(d)
            print('   📨 DM a Dlx: sin acceso a %s' % c)
    for c in vueltos:
        resuelto('acceso:' + c, 'El bot **volvió a ver los canales de %s**.' % ((nombres or {}).get(c) or c))
    return perdidos, vueltos


def recordar(clave, texto):
    """Un recordatorio que pidió Dlx: se manda UNA vez y queda anotado.

    ⚠️ NO ES UNA ALERTA: `alertar()` repite cada 6 h mientras el problema
    siga, y un recordatorio repetido es una pared de mensajes por algo que
    no está roto.
    """
    d = _leer()
    if d.get('recordado:' + clave):
        return False
    ok = dm('🔔 ' + texto)
    if ok:
        d['recordado:' + clave] = {'t': _ahora().isoformat(), 'texto': texto[:300]}
        _guardar(d)
        print('   📨 recordatorio a Dlx: %s' % texto[:90])
    return ok


# ── lo que late solo ──────────────────────────────────────────────────
def salud():
    """El vigía de avisos, el disparador del ciclo, la cuota de KV y si al mapa de campos le falta un dato."""
    import requests
    # 1 · el vigía de avisos: late cada minuto en el Worker
    j = {}
    try:
        j = requests.get(WORKER + '/avisos/estado', timeout=25).json()
        v = j.get('vigia') or {}
        # sólo con el estado de verdad: un error también puede venir en JSON (`{"error": …}` o el freno de pedidos)
        if 'vigia' in j:
            resuelto('objeto', 'El objeto de la página volvió a contestar.')
        if j.get('ok'):
            resuelto('vigia', 'El vigía de avisos volvió a latir.')
        else:
            hace = v.get('hace_s')
            errores = ', '.join(v.get('errores') or []) or v.get('error') or ''
            # 🔴 LATE, PERO CON ERRORES, NO ES «NO LATE». `ok` es latido de
            # menos de 5 min **y** sin errores; con un canal que no se pudo
            # leer, `hace_s` era 30 y el DM decía «no late hace 0 min» (lo vio
            # la lectura de los logs del 25/09/2026).
            if hace is not None and hace < 5 * 60:
                alertar('vigia', 'El vigía de avisos late, pero con errores: %s. '
                        'Los avisos de esos canales pueden no estar saliendo. (%s)'
                        % (errores or 'sin detalle', _et()))
            else:
                alertar('vigia', 'El vigía de avisos no anda: %s. Los avisos de '
                        'eventos no están saliendo. (%s)' % (
                            ('no late hace %d min' % (hace // 60)) if hace
                            else (errores or 'no hay latido'), _et()))
    except Exception as e:                               # noqa: BLE001
        # 🔴 EL OBJETO CAÍDO SE VE ASÍ, Y ESTO SÓLO LO IMPRIMÍA EN EL LOG (27/10/2026): cuando se pasa de su cuota el
        # Worker contesta un error que no es JSON, y durante tres horas nadie se enteró. Se pregunta otra vez, para
        # no alertar por un corte de red del propio runner
        print('   ⚠️ no pude preguntarle al vigía (%s)' % str(e)[:80])
        try:
            time.sleep(20)
            if 'vigia' not in requests.get(WORKER + '/avisos/estado', timeout=25).json():
                raise ValueError('contesta sin el estado')
        except Exception as e2:                          # noqa: BLE001
            alertar('objeto', 'El objeto de la página no contesta (%s). Sin él no funciona entrar con Discord, lo en vivo '
                    'ni los avisos. Si se acabó la cuota de filas, vuelve solo cerca de las %s. (%s)' % (str(e2)[:80], _corte(), _et()))
    # 2 · el disparador del ciclo: el cron del Worker a los :22 y :52
    try:
        import fotos as F
        tok = F.env('CLOUDFLARE_API_TOKEN', obligatorio=False)
        if tok:
            s = requests.Session()
            s.headers['Authorization'] = 'Bearer ' + tok
            import cuotas as C
            import desplegar as D
            # 🔑 LA MARCA VIVE EN EL DURABLE OBJECT desde el 25/09/2026 (ver
            # `marcarDisparo()` en `avisos.js`) y llega con el estado del
            # vigía, que ya se pidió arriba. ⚠️ KV QUEDA DE RESPALDO: es
            # donde el Worker la escribe si el objeto no contesta, y donde
            # estaba antes de ese cambio.
            c = (j.get('disparador') or {}).get('ultimo') or None
            de_kv = False
            if not c:
                r = s.get('https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/'
                          'namespaces/%s/values/cron:ultimo' % (C.CUENTA, D.KV_ID),
                          timeout=25)
                if r.status_code == 200:
                    c = json.loads(r.content.decode('utf-8'))
                    de_kv = True
            if c:
                t = datetime.datetime.fromisoformat(c['t'].replace('Z', '+00:00'))
                viejo = (_ahora() - t).total_seconds() / 60
                # 🌙 de madrugada el disparador se calla ~4 h a propósito:
                # ver `bot/madrugada.py`
                import madrugada as MD
                # 🔴 CON EL OBJETO CAÍDO, LA MARCA DE KV ES VIEJA A PROPÓSITO (09/11/2026). El Worker escribe la marca en
                # el objeto —escribir no tiene tope, leer sí— y en KV sólo si el objeto no la toma, así que con el objeto
                # sin cuota de lectura KV dice la última vez que se usó de respaldo: el 27/10. El DM decía «el disparador
                # no anda desde el 27/10» con el ciclo disparándose cada media hora. Sin el objeto, no se sabe: no se
                # avisa (el del objeto ya salió)
                if de_kv and 'vigia' not in j and viejo > MD.pausa_max():
                    print('   ⓘ el disparador: el objeto no contesta y la marca de respaldo (KV) es del %s: no se sabe'
                          % _et(t))
                elif viejo > MD.pausa_max() or not c.get('ok'):
                    alertar('disparador', 'El disparador del ciclo no anda: su último '
                            'intento fue %s (%s). El ciclo queda sólo con el cron de '
                            'GitHub, que dispara 1 de cada 9 veces.'
                            % (_et(t), 'ok' if c.get('ok') else 'falló: %s' % c.get('estado')))
                else:
                    resuelto('disparador', 'El disparador del ciclo volvió a andar.')
            # 3 · la cuota de KV del día (se agotó el 24/09 y congeló el hub)
            usado = (C.kv_hoy(s) or {}).get('write')
            if usado is not None and usado >= KV_AVISO:
                # (la hora sale de `_corte()`: en invierno el día de Cloudflare arranca a las 7 PM ET, no a las 8)
                alertar('kv', 'KV lleva %d escrituras hoy de 1.000: si se agotan, el '
                        'hub y /card se congelan hasta las %s.' % (usado, _corte()))
            elif usado is not None:
                resuelto('kv', 'La cuota de KV volvió a tener margen (%d hoy).' % usado)
            # 3b · las filas que lee el objeto: con tiempo para hacer algo antes de que se acaben
            leidas = (C.objeto_hoy(s) or {}).get('leidas')
            if leidas is not None and leidas >= FILAS_AVISO:
                alertar('filas', 'El objeto lleva %.1f millones de filas leídas hoy, de %d millones. Si se acaban se cae '
                        'entrar con Discord, lo en vivo y los avisos hasta cerca de las %s. Lo que más lee: '
                        '`python herramientas/uso.py`.' % (leidas / 1e6, C.LIM['do_filas_leidas_dia'] // 1000000, _corte()))
            elif leidas is not None and ritmo_filas(leidas, _ahora()):
                alertar('filas', 'El objeto lleva %.1f millones de filas leídas hoy, de %d millones, y a este ritmo se acaban '
                        'cerca de las %s (el día de Cloudflare se renueva a las %s). Si se acaban se cae entrar con Discord, lo '
                        'en vivo y los avisos. Lo que más lee: `python herramientas/uso.py`.'
                        % (leidas / 1e6, C.LIM['do_filas_leidas_dia'] // 1000000, _et(ritmo_filas(leidas, _ahora())), _corte()))
            elif leidas is not None:
                resuelto('filas', 'Las filas del objeto volvieron a tener margen (%.1f millones hoy).' % (leidas / 1e6))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mirar el disparador ni KV (%s)' % str(e)[:80])
    # 3c · 🧯 el modo ahorro: si el día se acerca al tope, la página y el bot bajan el ritmo solos (`bot/ahorro.py`)
    try:
        import ahorro
        ahorro.correr(avisar=alertar, resuelto=resuelto)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude medir el gasto del día (%s)' % str(e)[:80])
    # 4 · 🗑️ (era el recordatorio de A7, el Score a 40–99: A7 se deshizo el 05/10/2026 y la memoria dice «no reproponer».
    #     Se sacó el 29/11, en la revisión de pendientes: un DM pidiendo aplicar algo ya descartado hace daño)
    # 5 · 🔔 LAS BATALLAS QUE ESPERAN EN ✅ DECIDIR
    try:
        esperando()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mirar las batallas que esperan (%s)' % str(e)[:80])
    # 6 · 🗺️ LOS DATOS QUE UNA CARTA PIDE Y EL CICLO NO VIGILA
    try:
        mapa_corto()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude medir el mapa de campos (%s)' % str(e)[:80])


#: cuántas horas puede esperar una batalla en ✅ Decidir antes del DM
ESPERA_H = 24
#: cuántas horas puede faltarle un dato al mapa de campos antes del DM. Quien pusheó ya lo vio en rojo en CI: esto es para
#: cuando nadie lo atendió
MAPA_ESPERA_H = 24
#: medir tarda ~7 s, y un generador trabado no se queda con la vuelta
MAPA_TOPE_S = 180
#: cómo se llama cada carta en el DM: ella sola y todas las selladas
MAPA_CARTAS = {'Temporada': ('la Temporada', 'las %d Temporadas'), 'Competitiva': ('la Competitiva', 'las %d Competitivas'),
               'Servidor': ('la Servidor', 'las %d Servidor'), 'Pais': ('la de País', 'las %d de País')}


def esperando(ahora=None):
    """Un DM a Dlx cuando una batalla lleva más de `ESPERA_H` en ✅ Decidir.

    🔑 Dlx, 28/09/2026, a *«un DM sólo a vos cuando una batalla lleve más de
    24 h esperando en ✅ Decidir»*: *«C»*. Una batalla sin ganador no suma: los
    dos se quedan sin esa ronda —y en un 5 vidas, el evento entero espera—.

    ⚠️ LA LISTA LA DEJA EL LECTOR en cada corrida
    (`datos/batallas_sin_ganador.json`), y sólo se le cree si es de las
    últimas horas. `Pendientes` no guarda fechas, así que desde cuándo
    espera cada una se anota acá, en `datos/alertas.json`: se cuenta desde
    que este paso la vio por primera vez.
    ⚠️ UN SOLO DM CON TODAS LAS QUE CUMPLEN, y cada una una sola vez: una
    batalla que sigue esperando no vuelve a sonar. Las que se resolvieron se
    olvidan solas.
    """
    ahora = ahora or _ahora()
    with io.open(os.path.join(BASE, 'datos', 'batallas_sin_ganador.json'),
                 encoding='utf-8') as f:
        sg = json.load(f) or {}
    t = datetime.datetime.strptime(sg.get('t', ''), '%Y-%m-%dT%H:%M:%SZ').replace(
        tzinfo=datetime.timezone.utc)
    if (ahora - t).total_seconds() > 3 * 3600:
        return []
    actuales = set(sg.get('batallas') or [])
    d = _leer()
    desde = {b: x for b, x in (d.get('batallas_desde') or {}).items() if b in actuales}
    for b in actuales:
        desde.setdefault(b, ahora.isoformat())
    avisadas = set(d.get('batallas_avisadas') or []) & actuales
    viejas = sorted(b for b in actuales - avisadas
                    if (ahora - datetime.datetime.fromisoformat(desde[b])).total_seconds()
                    > ESPERA_H * 3600)
    d['batallas_desde'], d['batallas_avisadas'] = desde, sorted(avisadas)
    _guardar(d)
    if not viejas:
        return []
    una = len(viejas) == 1
    texto = ('%s más de %d h esperando en ✅ Decidir. Hasta que %s, %s:\n%s' % (
        'Una batalla lleva' if una else '%d batallas llevan' % len(viejas), ESPERA_H,
        'la contestes' if una else 'las contestes',
        'no suma' if una else 'no suman', '\n'.join('• ' + b for b in viejas[:10])))
    if dm('🔔 ' + texto):
        d = _leer()
        d['batallas_avisadas'] = sorted(set(d.get('batallas_avisadas') or []) | set(viejas))
        _guardar(d)
        print('   📨 DM a Dlx: %d batalla(s) esperando' % len(viejas))
    return viejas


def _y(xs):
    return ', '.join(xs[:-1]) + (' y ' if len(xs) > 1 else '') + xs[-1]


def texto_mapa(faltan, precio, ahora=None):
    """El DM, en palabras: qué tarjeta, qué datos y cuánto cuesta arreglarlo. Dlx lo aprobó el 04/11/2026."""
    usa, costo = [], []
    # ⚠️ TAMBIÉN LA QUE NO ESTÉ EN `MAPA_CARTAS`: una carta nueva se llama por su nombre, no se cae del aviso
    for c in [x for x in MAPA_CARTAS if x in faltan] + sorted(set(faltan) - set(MAPA_CARTAS)):
        ks = faltan[c]
        la, todas = MAPA_CARTAS.get(c, ('la ' + c, 'las %d de ' + c))
        lista = ', '.join('`%s`' % k for k in ks)
        if usa:
            usa.append('%s %d (%s)' % (la, len(ks), lista))
        else:
            usa.append('%s usa %d %s que el ciclo no vigila (%s)' % (
                la[0].upper() + la[1:], len(ks), 'dato' if len(ks) == 1 else 'datos', lista))
        if precio.get(c):
            costo.append(todas % precio[c])
    uno = len(usa) == 1
    return ('**Hay tarjetas que pueden quedarse viejas.** %s: si %s, %s. %s, así que no lo hago solo: dile a una sesión '
            'cuándo hacerlo. (%s)' % (
                _y(usa), 'cambia' if uno and sum(len(v) for v in faltan.values()) == 1 else 'cambian',
                'esa tarjeta no se vuelve a dibujar' if uno else 'esas tarjetas no se vuelven a dibujar',
                'Arreglarlo redibuja una vez ' + _y(costo) if costo else 'Arreglarlo vuelve a medir el mapa', _et(ahora)))


def _medir_mapa():
    """Lo que dice `herramientas/que_pide_cada_carta.py --json`.

    ⚠️ EN OTRO PROCESO: los generadores cambian de carpeta, imprimen al importarse y traen medio repo, y esto corre en
    cada vuelta. Si se traba o se rompe levanta una excepción, que `salud()` ataja: nunca frena al ciclo.
    """
    import subprocess
    r = subprocess.run([sys.executable, os.path.join(BASE, 'herramientas', 'que_pide_cada_carta.py'), '--json'],
                       cwd=BASE, capture_output=True, encoding='utf-8', errors='replace', timeout=MAPA_TOPE_S)
    return json.loads(r.stdout.strip().splitlines()[-1])


def mapa_corto(medido=None, ahora=None):
    """Un DM a Dlx cuando una carta lleva más de `MAPA_ESPERA_H` pidiendo un dato que el mapa de campos no tiene.

    🔑 Dlx, 04/11/2026: *«Sí, con el DM»*. El sello sólo mira los campos de `datos/campos_por_carta.json`, así que un dato
    que no está ahí no redibuja nada. El mapa del 14/10 estuvo tres semanas sin tres datos de la Competitiva, y nadie lo
    supo hasta que se volvió a medir por otra cosa. El rojo de `chequeos.yml` lo ve quien pushea; esto es para cuando nadie
    lo atendió, o cuando salió de los datos y nadie pusheó nada.

    🔴 NO ARREGLA NADA, Y ES A PROPÓSITO: volver a medir redibuja todas las cartas de esa carta, y cuándo se paga eso lo
    decide Dlx. Lo corre una sesión a mano.

    ⚠️ UN SOLO DM POR CADA JUEGO DE DATOS, no uno cada 6 h como `alertar()`: nada está roto, y una alerta repetida por algo
    que él decidió dejar para después es una pared de mensajes. Se cuenta desde que este paso vio el dato por primera vez,
    como en `esperando()`. Lo que se arregló se olvida solo: si vuelve a faltar, vuelve a contar.
    """
    ahora = ahora or _ahora()
    m = medido if medido is not None else _medir_mapa()
    # 🔎 sin medición no hay veredicto, ni para avisar ni para olvidar: CI corre esto mismo y ahí sí da rojo
    if m.get('rotas'):
        print('   ⚠️ no pude medir el mapa de campos: %s' % '; '.join(
            '%s (%s)' % kv for kv in sorted(m['rotas'].items()))[:200])
        return []
    faltan = m.get('faltan') or {}
    actuales = {'%s:%s' % (c, k) for c, ks in faltan.items() for k in ks}
    d = _leer()
    desde = {k: t for k, t in (d.get('mapa_desde') or {}).items() if k in actuales}
    for k in actuales:
        desde.setdefault(k, ahora.isoformat())
    avisados = sorted(set(d.get('mapa_avisados') or []) & actuales)
    # ⚠️ SÓLO SI CAMBIÓ, y sin dejar llaves vacías: este archivo se commitea, y son 48 vueltas por día
    if (d.get('mapa_desde') or {}) != desde or (d.get('mapa_avisados') or []) != avisados:
        for k, v in (('mapa_desde', desde), ('mapa_avisados', avisados)):
            if v:
                d[k] = v
            else:
                d.pop(k, None)
        _guardar(d)
    if not actuales:
        print('   🗺️ al mapa de campos no le falta ningún dato')
        return []
    print('   🗺️ al mapa de campos le faltan: %s' % ', '.join(sorted(actuales)))
    viejos = sorted(k for k in actuales - set(avisados)
                    if (ahora - datetime.datetime.fromisoformat(desde[k])).total_seconds() > MAPA_ESPERA_H * 3600)
    if not viejos:
        return []
    if dm('🔔 ' + texto_mapa(faltan, m.get('precio') or {}, ahora)):
        # todo lo que dijo el DM, también lo que todavía no cumplía las 24 h: ya se lo contó
        d = _leer()
        d['mapa_avisados'] = sorted(actuales)
        _guardar(d)
        print('   📨 DM a Dlx: el mapa de campos, %d dato(s)' % len(actuales))
    return viejos


def _prueba_mapa():
    """`mapa_corto()` de verdad, con el recuerdo en una carpeta temporal y sin mandar nada: cuándo suena, y que una vez."""
    import tempfile
    g = globals()
    orig = g['ESTADO'], g['dm']
    enviados, responde, mal = [], [True], []

    def ok(cond, que):
        print('  %s %s' % ('✅' if cond else '❌', que))
        if not cond:
            mal.append(que)

    def fake_dm(texto):
        if responde[0]:
            enviados.append(texto)
        return responde[0]

    def hora(h):
        return datetime.datetime(2026, 11, 5, 4, 0, tzinfo=datetime.timezone.utc) + datetime.timedelta(hours=h)

    def corre(campos, h, **extra):
        return mapa_corto(dict({'faltan': {'Competitiva': campos} if campos else {}, 'precio': {'Competitiva': 222}}, **extra),
                          hora(h))

    g['ESTADO'], g['dm'] = os.path.join(tempfile.mkdtemp(), 'alertas.json'), fake_dm
    try:
        corre(['a'], 0)
        corre(['a'], 23)
        ok(not enviados, 'un dato que falta no suena antes de las 24 h')
        ok(corre(['a'], 25) == ['Competitiva:a'] and len(enviados) == 1, 'a las 24 h suena')
        t = enviados[0]
        ok('`a`' in t and '222 Competitivas' in t and ' ET)' in t and 'dile a una sesión' in t, 'y dice qué dato, cuánto cuesta y la hora en ET')
        corre(['a'], 31)
        corre(['a'], 200)
        ok(len(enviados) == 1, 'y no vuelve a sonar, ni a las 6 h ni días después')
        corre(['a', 'b'], 201)
        ok(len(enviados) == 1, 'un dato nuevo también espera sus 24 h')
        corre(['a', 'b'], 226)
        ok(len(enviados) == 2 and '`a`, `b`' in enviados[1], 'y entonces suena, con todos los que faltan')
        corre(['a', 'b'], 300, rotas={'Servidor': 'reventó'})
        ok(_leer().get('mapa_avisados') == ['Competitiva:a', 'Competitiva:b'] and len(enviados) == 2, 'sin medición no avisa ni olvida')
        corre([], 301)
        ok(not _leer(), 'lo que se arregló se olvida, y no deja llaves vacías')
        corre(['a'], 302)
        responde[0] = False
        corre(['a'], 327)
        ok(len(enviados) == 2, 'si vuelve a faltar, vuelve a contar')
        responde[0] = True
        corre(['a'], 328)
        ok(len(enviados) == 3, 'y si el DM no salió, se reintenta en la vuelta siguiente')
    finally:
        g['ESTADO'], g['dm'] = orig
    una = texto_mapa({'Pais': ['x']}, {'Pais': 220})
    ok('La de País usa 1 dato que' in una and 'si cambia, esa tarjeta no se vuelve' in una and 'las 220 de País' in una, 'un dato, en singular')
    dos = texto_mapa({'Competitiva': ['a', 'b'], 'Pais': ['x']}, {'Competitiva': 222, 'Pais': 220})
    ok('La Competitiva usa 2 datos que el ciclo no vigila (`a`, `b`) y la de País 1 (`x`): si cambian, esas tarjetas' in dos
       and 'las 222 Competitivas y las 220 de País' in dos, 'dos cartas, juntas')
    ok('La Liga usa 1 dato' in texto_mapa({'Liga': ['x']}, {'Liga': 5}), 'y una carta que no conoce no se cae del aviso')
    return not mal


#: 🎨 cuántas vueltas seguidas puede fallar algo del dibujo antes de avisarle a Dlx. Ver `dibujar_seguidas()`
DIBUJAR_SEGUIDAS = 3


def dibujar_seguidas(fallas):
    """🎨 Cuenta las vueltas seguidas de `dibujar` con alguna carta que no salió (`cuenta:dibujar` en `datos/alertas.json`).
    Con `DIBUJAR_SEGUIDAS` o más, DM a Dlx con qué falló; cuando sale una vuelta limpia, UNO de que volvió. Devuelve
    cuántas van.

    🔴 POR QUÉ (10/11/2026): DDS entró a `que_cambio.SERVIDORES` el 08/11 sin tener carta, y desde esa tarde cada `dibujar`
    falló en la Servidor de la tanda entera: nadie de la tanda se sellaba y volvía a la cola cada media hora (~384
    minutos de runner el 09/11). El trabajo salía en verde —una carta que no sale no frena el ciclo— y el estado guardaba
    la falla sin que nadie la mirara. Lo encontró un revisor leyendo el historial. Es la forma de `lector_seguidas()` del
    pipeline, para el dibujo."""
    d = _leer()
    n = int((d.get('cuenta:dibujar') or {}).get('n') or 0)
    if not fallas:
        if n:
            d.pop('cuenta:dibujar', None)
            _guardar(d)
            if n >= DIBUJAR_SEGUIDAS:
                resuelto('dibujar', '**El dibujo volvió a salir entero**, después de %d vuelta(s) con fallas.' % n)
        return 0
    n += 1
    que = sorted({str((x or {}).get('que') or '?') for x in fallas})
    d['cuenta:dibujar'] = {'n': n, 't': _ahora().isoformat(), 'que': que[:6]}
    _guardar(d)
    if n >= DIBUJAR_SEGUIDAS:
        alertar('dibujar', '**El dibujo falló %d vueltas seguidas**: las cartas de esas tandas no se sellan y se vuelven a '
                'dibujar en cada vuelta. Lo que falló: %s' % (n, ' · '.join('`%s`' % q for q in que[:6])))
    return n


def _self_check():
    """Lo que tiene que valer siempre, sin red: que se sepa a quién mandarle el DM."""
    # ⏱️ el aviso por ritmo: con los números del 24/11 (4,2 millones a las 16:38 UTC) avisa; a medio ritmo, no
    U = datetime.timezone.utc
    r1 = ritmo_filas(2_600_000, datetime.datetime(2026, 11, 25, 11, 0, tzinfo=U))
    r2 = ritmo_filas(1_500_000, datetime.datetime(2026, 11, 25, 11, 0, tzinfo=U))
    r3 = ritmo_filas(2_100_000, datetime.datetime(2026, 11, 25, 20, 0, tzinfo=U))
    rok = r1 is not None and r1.hour == 21 and r2 is None and r3 is None
    print('  %s el aviso por ritmo de las filas del objeto (2,6 M a las 11 UTC se acaban a las %s UTC)'
          % ('✅' if rok else '❌', r1.strftime('%H:%M') if r1 else '—'))
    # 🔒 el acceso a los canales (29/11/2026): avisa una vez al perderlo, una al volver, y nunca de los que nunca vio
    global ESTADO, dm
    viejo_e, viejo_dm = ESTADO, dm
    import tempfile
    ESTADO = os.path.join(tempfile.mkdtemp(), 'alertas.json')
    dms = []
    dm = lambda t: dms.append(t) or True                 # noqa: E731
    try:
        a1 = acceso({'FFA', 'FVS'}, set())
        a2 = acceso({'FFA'}, {'FVS', 'NUNCA'})
        a3 = acceso({'FFA'}, {'FVS'})
        a4 = acceso({'FFA', 'FVS'}, set())
        aok = a1 == ([], []) and a2 == (['FVS'], []) and a3 == ([], []) and a4 == ([], ['FVS']) and len(dms) == 2
        # 🚪 y si lo sacaron, lo dice con el nombre del servidor
        a5 = acceso({'FFA'}, {'FVS'}, nombres={'FVS': 'Vieja Escuela'}, afuera={'FVS'})
        aok = aok and a5 == (['FVS'], []) and len(dms) == 3 and 'ya no está en Vieja Escuela' in dms[-1] and 'permiso' in dms[0]
    finally:
        ESTADO, dm = viejo_e, viejo_dm
    print('  %s el acceso a los canales: un DM al perderlo, uno al volver, nada de los que nunca se vieron'
          % ('✅' if aok else '❌'))
    rok = rok and aok
    d = dueno()
    ok = rok and d.isdigit() and 15 <= len(d) <= 22
    print('  %s el Discord ID de Dlx sale del Worker (%s)' % ('✅' if ok else '❌', d or 'vacío'))
    # 🧩 y el canal de Logs del vigía (`CANAL_LOGS` de avisos.js, las llaves que no se leen) es el de acá
    try:
        with io.open(os.path.join(SCR, 'avisos.js'), encoding='utf-8') as f:
            m = re.search(r"export const CANAL_LOGS = '(\d+)'", f.read())
    except OSError:
        m = None
    ok2 = bool(m) and m.group(1) == canal_logs()
    print('  %s el vigía avisa en el mismo canal de Logs (%s)' % ('✅' if ok2 else '❌', m.group(1) if m else 'no está'))
    ok3 = _prueba_mapa()
    ok4 = _prueba_dibujar()
    # 📋 qué pasos dieron rojo: los del trabajo que pregunta y no los de otro, y sin respuesta el aviso sale igual
    class _GH:
        def __init__(self, d):
            self.d = d

        def get(self, url, timeout=None):
            self.url = url
            return self

        def json(self):
            if self.d is None:
                raise ValueError('no es json')
            return self.d
    L = 'https://github.com/x/y/actions/runs/123'
    P = lambda n, c: {'name': n, 'conclusion': c}        # noqa: E731
    g = _GH({'jobs': [{'name': 'auditoria', 'steps': [P('el escudo de cada servidor', 'failure'), P('los roles', 'success'), P('cuánto espacio queda', 'failure')]},
                      {'name': 'otro', 'steps': [P('ajeno', 'failure')]}]})
    rs = pasos_rojos('auditoria', L, g)
    ok5 = (rs == ['el escudo de cada servidor', 'cuánto espacio queda'] and g.url.endswith('/runs/123/jobs?per_page=50')
           and pasos_rojos('auditoria', L, _GH(None)) == [] and pasos_rojos('auditoria', '', g) == []
           and texto_fallo('auditoria', rs, L, '8 AM') == 'La auditoría semanal encontró 2 cosas para mirar (8 AM): el escudo de cada servidor · cuánto espacio queda.\n' + L
           and texto_fallo('dibujar', [], L, '8 AM') == 'El ciclo, en «dibujar», falló (8 AM).\n' + L
           and texto_fallo('dibujar', ['guardar'], '', '8 AM') == 'El ciclo, en «dibujar», falló (8 AM), en «guardar».')
    print('  %s el DM de un trabajo en rojo dice qué pasos fueron' % ('✅' if ok5 else '❌'))
    print('\n  %s' % ('todo ok' if ok and ok2 and ok3 and ok4 and ok5 else 'algo falló'))
    return ok and ok2 and ok3 and ok4 and ok5


def _prueba_dibujar():
    """`dibujar_seguidas()` con un `datos/alertas.json` de mentira y sin mandar nada: avisa en la tercera, se calla en
    las otras y dice que volvió con la primera limpia."""
    global ESTADO, alertar, resuelto
    viejo = (ESTADO, alertar, resuelto)
    import tempfile
    dirt = tempfile.mkdtemp()
    dichos = []
    try:
        ESTADO = os.path.join(dirt, 'alertas.json')
        alertar = lambda clave, texto: dichos.append(('alertar', clave, texto))       # noqa: E731
        resuelto = lambda clave, texto: dichos.append(('resuelto', clave, texto))     # noqa: E731
        falla = [{'paso': '5', 'que': '03_Servidor/generar.py .SosaATR'}]
        ns = [dibujar_seguidas(falla) for _ in range(3)] + [dibujar_seguidas([])]
        ok = (ns == [1, 2, 3, 0] and [x[0] for x in dichos] == ['alertar', 'resuelto']
              and 'SosaATR' in dichos[0][2] and 'cuenta:dibujar' not in _leer())
    finally:
        ESTADO, alertar, resuelto = viejo
    print('  %s el dibujo que falla 3 vueltas seguidas avisa una vez, y la vuelta limpia dice que volvió'
          % ('✅' if ok else '❌'))
    return ok


def en_cola_canceladas(horas=3, s=None):
    """Cuántas corridas del ciclo se cancelaron ESPERANDO su `dibujar` en las últimas `horas`, sin empezar a dibujar.

    🔴 EL 07/10/2026 SE CANCELARON TRES Y NADIE SE ENTERÓ. `dibujar` va de a uno (`concurrency`): mientras uno corre, el
    siguiente espera y uno más nuevo lo reemplaza. Es lo normal y no pierde nada —el nuevo dibuja lo mismo—, salvo cuando
    el que corre se traba: la corrida de las 2:37 PM ET estuvo dos horas bajando Chromium y las de las 2:52, 3:22 y 3:52
    se fueron sin un aviso. Lee la API de GitHub con el token del trabajo (`GH_TOKEN`); sin él, 0.
    """
    tok, repo = os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN'), os.environ.get('GITHUB_REPOSITORY')
    if not s and not (tok and repo):
        return 0
    import requests
    if not s:
        s = requests.Session()
        s.headers['Authorization'] = 'Bearer ' + tok
    api = 'https://api.github.com/repos/%s/actions/workflows/ciclo.yml/runs?per_page=15' % repo
    desde = _ahora() - datetime.timedelta(hours=horas)
    n = 0
    for r in s.get(api, timeout=20).json().get('workflow_runs') or []:
        if r.get('conclusion') != 'cancelled':
            continue
        try:
            t = datetime.datetime.fromisoformat(str(r.get('created_at')).replace('Z', '+00:00'))
        except ValueError:
            continue
        if t < desde:
            continue
        jobs = s.get(r['jobs_url'], timeout=20).json().get('jobs') or []
        d = next((j for j in jobs if j.get('name') == 'dibujar'), None)
        # cancelado sin haber corrido un solo paso de verdad: estaba en la cola
        if d and d.get('conclusion') == 'cancelled' and not any(
                st.get('name') == 'el ciclo' and st.get('status') in ('completed', 'in_progress')
                for st in d.get('steps') or []):
            n += 1
    return n


def pasos_rojos(job, run, s=None):
    """Los nombres de los pasos de ese trabajo que dieron rojo en esa corrida (`run`: su link), para decir QUÉ falló y no sólo que falló.

    📋 02/01/2027: la auditoría del lunes llevaba semanas en rojo y el DM decía siempre lo mismo. Adentro había siete cosas, y cinco eran
    alarmas viejas: nadie lo vio porque había que abrir el registro. Sin token, sin red o con otra respuesta: `[]`, y el aviso sale como antes."""
    m = re.search(r'/actions/runs/(\d+)', run or '')
    tok, repo = os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN'), os.environ.get('GITHUB_REPOSITORY')
    if not m or (not s and not (tok and repo)):
        return []
    try:
        if not s:
            import requests
            s = requests.Session()
            s.headers['Authorization'] = 'Bearer ' + tok
        r = s.get('https://api.github.com/repos/%s/actions/runs/%s/jobs?per_page=50' % (repo, m.group(1)), timeout=20)
        return [str(st.get('name')) for j in r.json().get('jobs') or [] if j.get('name') == job
                for st in j.get('steps') or [] if st.get('conclusion') == 'failure']
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude preguntar qué pasos fallaron: %s' % str(e)[:80])
        return []


def texto_fallo(job, rojos, run, t=None):
    """Lo que dice el DM de un trabajo en rojo. Pura."""
    que = 'La auditoría semanal' if job == 'auditoria' else 'El ciclo, en «%s»,' % job
    link = ('\n' + run) if run else ''
    if job == 'auditoria' and rojos:
        return '%s encontró %s para mirar (%s): %s.%s' % (
            que, 'una cosa' if len(rojos) == 1 else '%d cosas' % len(rojos), t or _et(), ' · '.join(rojos), link)
    return '%s falló (%s)%s.%s' % (que, t or _et(), (', en ' + ' · '.join('«%s»' % x for x in rojos)) if rojos else '', link)


def main():
    a = sys.argv[1:]
    val = lambda k: a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else ''
    if '--auto' in a:
        print('\n══ LAS ALERTAS ══')
        sys.exit(0 if _self_check() else 1)
    if '--probar' in a:
        ok = dm('✅ Prueba: las alertas del ciclo te llegan por acá, y sólo a ti. '
                'Lo normal va al canal de Logs. (%s)' % _et())
        print('   %s' % ('DM mandado' if ok else 'no salió'))
        return
    if '--normal' in a:
        normal(val('--normal'))
        return
    if '--ciclo' in a:
        job, estado, run = val('--ciclo'), val('--estado'), val('--run')
        que = ('La auditoría semanal' if job == 'auditoria'
               else 'El ciclo, en «%s»,' % job)
        if estado == 'failure':
            alertar('ciclo:' + job, texto_fallo(job, pasos_rojos(job, run), run))
        elif estado == 'cancelled':
            # 🔴 UN TRABAJO QUE SE CUELGA NO SALE «failure»: GitHub lo corta al
            # llegar a `timeout-minutes` y lo marca «cancelled», y este paso
            # sólo miraba las otras dos palabras. O sea que el caso más mudo
            # —Chromium trabado, la red colgada— era justo el que no avisaba.
            # Y el de crecer: el redibujo entero del 25/09 tardó 53,5 min
            # contra un tope de 120, con 331 personas.
            # ⚠️ Lo sellado queda: las cartas se sellan por tanda, así que
            # un corte pierde sólo la tanda en curso y la próxima sigue.
            alertar('ciclo:' + job, '%s se cortó antes de terminar (%s): llegó a su '
                    'tiempo máximo o alguien la canceló. Lo que alcanzó a sellar queda; '
                    'el resto sigue en la próxima corrida.%s' % (
                        que, _et(), ('\n' + run) if run else ''))
        elif estado == 'success':
            resuelto('ciclo:' + job, '%s volvió a andar (%s).' % (que, _et()))
        # 🎨 y lo que no salió del dibujo, vuelta tras vuelta (ver `dibujar_seguidas()`): el trabajo sale en verde igual
        if job == 'dibujar' and estado == 'success':
            try:
                with io.open(os.path.join(BASE, 'datos', 'estado_dibujar.json'), encoding='utf-8') as f:
                    fallas = (json.load(f) or {}).get('fallas') or []
                print('   🎨 vueltas seguidas con fallas en el dibujo: %d' % dibujar_seguidas(fallas))
            except (OSError, ValueError) as e:
                print('   ⚠️ no pude mirar las fallas del dibujo: %s' % str(e)[:80])
        # ⏭ y las que se cancelaron esperando detrás de ésta (ver `en_cola_canceladas()`). Con dos o más es que ésta
        # tardó de más: una sola es el reemplazo de siempre
        if job == 'dibujar':
            try:
                n = en_cola_canceladas()
            except Exception as e:                       # noqa: BLE001
                n = 0
                print('   ⚠️ no pude mirar la cola: %s' % str(e)[:100])
            if n >= 2:
                alertar('ciclo:cola', '%d corridas del ciclo se cancelaron esperando su turno de dibujar (%s): la '
                        'anterior tardó de más. Lo que no dibujaron lo dibuja la próxima.%s'
                        % (n, _et(), ('\n' + run) if run else ''))
    if '--salud' in a:
        salud()


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    try:
        main()
    except Exception as e:                               # noqa: BLE001
        # ⚠️ nunca tumba al ciclo
        print('   ⚠️ alertar.py: %s' % str(e)[:120])
