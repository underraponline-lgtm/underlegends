"""DESPLIEGA EL WORKER SIN WRANGLER.

    python bot/desplegar.py            sube worker.js + avisos.js y deja la URL lista
    python bot/desplegar.py --ver      solo mira el estado, no toca nada

⚠️ **POR QUE NO USA WRANGLER.** Wrangler pide **Node 22** y en esta maquina hay
**18**. Pero wrangler no hace magia: por debajo le manda un `PUT` con el script
a la API de Cloudflare, y eso se puede hacer con el Python que ya esta
instalado. El resultado es el mismo Worker.

Cuando Node suba a 22, `npx wrangler deploy` y esto quedan equivalentes; este
archivo se puede seguir usando o borrar.

⚠️ **EL TOKEN VA EN `.env`, QUE ESTA IGNORADO.** Es un token de Cloudflare
acotado a **Workers Scripts** y **R2** — no toca dominios, ni DNS, ni
facturacion — y se revoca desde My Profile -> API Tokens.

⚠️ **LA PUBLIC KEY NO ES UN SECRETO Y VA COMO `plain_text`.** Es la clave
publica de la app de Discord: **verifica** firmas, no puede firmar. Discord se
la muestra a cualquiera. Si algun dia entra un valor que SI sea secreto, va
como `secret_text`, no aca.
"""
import io
import json
import os
import re
import sys

try:
    import requests
except ImportError:
    sys.exit('falta requests:  pip install requests')

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
API = 'https://api.cloudflare.com/client/v4'

NOMBRE = 'liga-global-bot'
# El namespace de KV donde `bot/subir_datos.py` escribe una clave por persona.
BUCKET_R2 = 'cartas'

KV_ID = 'a87399a3a0b647b0803aa90509ccce56'
# La fecha de compatibilidad congela el comportamiento del runtime. Se elige
# una vez y no se mueve sola: si cambiara con cada deploy, el Worker podria
# comportarse distinto sin que nadie haya tocado el codigo.
COMPAT = '2026-09-16'

#: los módulos del Worker. `worker.js` es el principal: Cloudflare busca ahí
#: las clases de los Durable Objects, y por eso re-exporta `Avisos`.
#: 🛒 `tienda.js` desde el 17/11/2026 (la Tienda, etapa 4): avisos.js lo importa y, sin él en esta lista, Cloudflare
#: rechazaba el script entero («No such module tienda.js»). `_faltan_modulos()` revisa los imports antes de subir
#: 🧭 `setup.js` desde el 19/11/2026 (el /setup): worker.js lo importa
#: 🐣 `nuevos.js` desde el 28/11/2026 (el Evento de Nuevos): lo importan worker.js y avisos.js
#: 🚪 `recibidor.js` desde el 28/11/2026 (el recibidor de DRA): lo importan worker.js y avisos.js
#: ✅ `verificar_dc.js` desde el 28/11/2026 (verificarse en #verificate-aqui): lo importan worker.js y avisos.js
#: 🎙️ `grabados.js` desde el 28/11/2026 (los eventos grabados con el Premium): lo importan worker.js y avisos.js
MODULOS = ('worker.js', 'avisos.js', 'pasos.js', 'llave_vivo.js', 'antiraid.js', 'crews.js', 'escudo_piezas.js', 'crew_carta.js', 'ligas_vivo.js', 'tienda.js', 'apodo.js', 'setup.js', 'vista.js',
           'lobby_eventos.js', 'nuevos.js', 'recibidor.js', 'recibidor_ia.js', 'verificar_dc.js', 'ahora.js', 'grabados.js',
           # 📬 `buzon.js` y ✅ `verificar_web.js` desde el 28/11/2026 (paso 9: el buzón en hilos y la tabla única de roles)
           'buzon.js', 'verificar_web.js',
           # 🎨🎁 el buzón rehecho (28/11/2026): cómo se ve, los botones que dan algo y sus imágenes de R2. buzon.js los importa
           'buzon_vista.js', 'buzon_botones.js', 'buzon_img.js', 'buzon_banners.js',
           # 🎨 los banners de DRA (14/12/2026): dinámicas, juegos de ULAYA, Drop y Vitrina
           'banners_dra.js',
           # 🔔 los recordatorios que cada uno pide por privado (14/12/2026): nuevos.js y worker.js los importan
           'recordatorios.js', 'vence.js',
           # 🎤 las salas de cypher (14/12/2026): worker.js y avisos.js las importan
           'salas.js',
           # ⏰ la cuenta atrás de DRA (14/12/2026): la importa avisos.js
           'cuenta_atras.js',
           # 🔁 el equipo de regreso (14/12/2026): worker.js y avisos.js lo importan
           'regreso_equipo.js',
           # 🔔 el panel de avisos de DRA (15/12/2026)
           'pings.js',
           # 🐉 las piezas de los mensajes del dragón (22/12/2026): las usan los paneles de DRA
           'dragon.js', 'dragon_piezas.js',
           # 🐉 los comandos en ese estilo: /help y /hoy (27/12/2026)
           'comandos_dragon.js', 'comandos_dragon_tuyo.js', 'comandos_dragon_cuenta.js', 'comandos_dragon_staff.js', 'comandos_dragon_datos.js',
           # 🐉 los drops salvajes de los chats (15/12/2026)
           'drops_chat.js',
           # 📋 el tablero de la Directiva (15/12/2026)
           'directiva.js',
           # 🏁 `cierre.js` desde el 31/12/2026 (las tarjetas del cierre de temporada): avisos.js
           'cierre.js',
           # 📸🗳️ las fotos de los raperos para los videos y la votación de las rimas (19/12/2026)
           'fotos_video.js', 'voto_rimas.js', 'voto_gente.js',
           # 🎟️ el sorteo desde Discord (15/12/2026)
           'sorteos_dc.js',
           # 🎁 `premium_regalos.js` desde el 28/11/2026 (la prueba del Premium y la temporada de los eventos de nuevos): avisos.js
           'premium_regalos.js',
           # 📋 `plantilla_llave.js` desde el 01/12/2026 (la plantilla de llave de `/llave` y del panel fijado): avisos.js
           'plantilla_llave.js',
           # 🗺️ `plazas.js` desde el 04/12/2026 («Plazas cerca de ti»): lo importan worker.js y avisos.js
           'plazas.js',
           # 🔁 `regreso.js` desde el 28/11/2026 (revancha, «tu crew te reclama» y el push de «a tu hora»): worker.js y avisos.js
           'regreso.js',
           # 🎯 `dinamicas.js` desde el 28/11/2026 (la dinámica del día en DRA): avisos.js
           'dinamicas.js',
           # 🎮 `juegos_ulaya.js` desde el 29/11/2026 (los juegos que hostea ULAYA): avisos.js y worker.js
           'juegos_ulaya.js',
           # ⏰ `anotado.js` y 🛠️ `mods_accion.js` desde el 22/12/2026 (15 minutos antes a quien se anotó, y Mods): avisos.js
           'anotado.js', 'mods_accion.js',
           # 🔔 `turno_boton.js` desde el 26/12/2026 («Avísame cuando me toque»): avisos.js y worker.js
           'turno_boton.js',
           # ⏰ `hora.js` desde el 26/12/2026 (la hora que le falta a un anuncio): avisos.js y worker.js
           'hora.js',
           # 📅 `programados.js` desde el 26/12/2026 (los eventos programados de cada servidor): avisos.js
           'programados.js',
           # 🧠 la IA de ULAYA desde el 22/12/2026: worker.js y avisos.js. `ulaya_guia.js` lo arma web/ulaya_guia.mjs
           'ulaya_ia.js', 'ulaya_guia.js', 'ulaya_motor.js', 'ulaya_datos.js',
           # 💼 `postulaciones.js` desde el 29/11/2026 (las postulaciones al staff, de DRA a toda la Liga): avisos.js y worker.js
           'postulaciones.js',
           # 🎫 `tickets.js` desde el 29/11/2026 (los tickets de soporte de DRA): avisos.js y worker.js
           'tickets.js', 'tickets_ulaya.js',
           # 🌐 `staff_web.js` desde el 29/11/2026 (el Staff de la página: acciones, pruebas de ULAYA y Premium): avisos.js y worker.js
           'staff_web.js',
           # 💼 `staff_lunes.js` desde el 25/12/2026 (el sueldo fijo del staff cada lunes): avisos.js y premium_regalos.js
           'staff_lunes.js',
           # 🏅 `staff_mes.js` desde el 26/12/2026 (el extra de cada mes para el staff, por área): avisos.js
           'staff_mes.js',
           # 🔎 `probadores.js` desde el 26/12/2026 (los probadores de la página): avisos.js
           'probadores.js', 'examen_probadores.js', 'encuesta_probadores.js', 'al_dia.js',
           # 👍⭐ `muro_votos.js` desde el 27/12/2026 (el me gusta de los comentarios y nominar): avisos.js
           'muro_votos.js',
           # 🙋 `anotarse.js` desde el 27/12/2026 (anotarse a un evento desde la página): worker.js y avisos.js
           'anotarse.js',
           # ⚔️ `mi_cruce.js` desde el 27/12/2026 (tu batalla en la llave en vivo): avisos.js
           'mi_cruce.js',
           # ✒️ `tag_propio.js` desde el 27/12/2026 (un tag para cada quien): worker.js y avisos.js
           'tag_propio.js',
           # ⚙️ `gustos.js` desde el 28/12/2026 (lo que cada quien elige de su cuenta): worker.js y avisos.js
           'gustos.js',
           # 🛒 `extras.js` desde el 28/12/2026 (temas, historias pagadas, «avísame»): worker.js y avisos.js
           'extras.js',
           # 🏠 `panel_extras.js` desde el 28/12/2026 (Tu panel): worker.js, avisos.js y postulaciones.js
           'panel_extras.js',
           # 🕖 `acordar.js` desde el 28/12/2026 (la hora de un cruce): worker.js y avisos.js
           'acordar.js',
           # 📷 `mi_historia.js` desde el 28/12/2026 (tu historia de 24 horas): avisos.js
           'mi_historia.js',
           # 📻 `radio.js` desde el 27/12/2026 (la radio de la página): worker.js y avisos.js
           'radio.js',
           # 🎁 `redes_premio.js` desde el 27/12/2026 (los premios por seguir nuestras redes, por escalones): worker.js y avisos.js
           'redes_premio.js',
           # 🎧 `invitar_oyentes.js` desde el 26/12/2026 (la invitación a quien escucha y no compite): worker.js y avisos.js
           'invitar_oyentes.js',
           # 🧊 `frenado.js` desde el 26/12/2026 (los organizadores y servidores que se frenan, a Pendientes): avisos.js
           'frenado.js',
           # 🎙️ `sin_grabar.js` desde el 26/12/2026 (los eventos que ULAYA no grabó, a Pendientes): avisos.js
           'sin_grabar.js',
           # 🎛️ `mando.js` desde el 28/12/2026 (callar todo, el resumen con IA, grabar ahora y la copia): avisos.js y los del staff
           'mando.js',
           # 🎁 `sorteo_premios.js` desde el 28/12/2026 (qué se sortea, quién entra y la fila): avisos.js y sorteos_dc.js
           'sorteo_premios.js',
           # 🚀 `lanzar.js` desde el 26/12/2026 (lanzar un video a las redes desde el Dashboard): avisos.js
           'lanzar.js',
           # 📈 `redes_panel.js` desde el 26/12/2026 (los números de las seis redes en el Dashboard): avisos.js
           'redes_panel.js',
           # 🗂️ `que_se_usa.js` desde el 31/12/2026 (qué opciones se usan y cuáles no, y cuánto se escucha): avisos.js
           'que_se_usa.js',
           # ✍️ `escritas.js` desde el 29/11/2026 (la tabla de la pluma y las impoescritas): avisos.js, dinamicas.js y worker.js
           'escritas.js',
           # 🎯 `busco.js` desde el 29/11/2026 («Busco batalla» en Discord y en la página): avisos.js y worker.js
           'busco.js',
           # 🎫 `pase_dc.js` desde el 28/11/2026 (los botones del cartel de #pase-rapero): worker.js lo importa
           'pase_dc.js', 'foros.js', 'mw_dc.js', 'faq_dc.js', 'pretemporada.js',
           # 🎀 `deco.js` desde el 28/11/2026 (la decoración de DRA): la importan buzon_vista.js, recibidor.js, nuevos.js y pase_dc.js
           'deco.js',
           # 🙋 `presentate.js` desde el 28/11/2026 («preséntate» en DRA): lo importan worker.js y avisos.js
           'presentate.js',
           # 🛍️ `tienda_dc.js` desde el 28/11/2026 (la Tienda en el canal de DRA): la importan avisos.js y buzon_botones.js
           'tienda_dc.js',
           # ⚖️ `jurado.js` desde el 13/12/2026 (El Jurado en vivo: su opinión de cada batalla): avisos.js y worker.js
           'jurado.js',
           # 👤 `cuenta_dc.js` desde el 29/12/2026 (cómo se ve una cuenta en Discord, para el staff): avisos.js
           'cuenta_dc.js')
#: de dónde sale cada módulo, si no está en `bot/` con su nombre. 🔑 `llave_vivo.js` es EL lector de la página
#: (`bot/paginas/llave_vivo.js`): el vigía lo usa para «te toca» (`turnos()` en avisos.js). Un solo archivo para
#: los dos —si fueran dos copias, la página y el aviso leerían distinto la misma llave—
RUTA_MODULO = {'llave_vivo.js': os.path.join('paginas', 'llave_vivo.js')}

#: 🔑 LAS MIGRACIONES DE DURABLE OBJECTS, EN ORDEN Y PARA SIEMPRE. Una clase
#: con estado no se crea, se MIGRA: Cloudflare guarda en qué etiqueta está
#: el Worker y sólo acepta los pasos que faltan. Mandar `v1` otra vez
#: cuando ya está es un error; no mandarlo la primera vez, también. Por eso
#: se pregunta la etiqueta de arriba en cada deploy — ver `migracion()`.
#:
#: ⚠️ NUNCA SE BORRA UN PASO DE ACA. Para cambiar algo se agrega uno nuevo
#: al final (`v2`, …). Y `new_sqlite_classes`, no `new_classes`: el plan
#: gratis sólo tiene Durable Objects con SQLite.
MIGRACIONES = [('v1', {'new_sqlite_classes': ['Avisos']})]


# La temporada sale de un solo lugar; ver el binding de abajo.
sys.path.insert(0, os.path.dirname(SCR))
from comun.temporada import ACTUAL as TEMPORADA  # noqa: E402
from comun.temporada import sal_fotos as _sal  # noqa: E402
from comun.temporada import foto_libre_hasta as _libre  # noqa: E402
SAL_FOTOS = _sal()
FOTO_LIBRE_HASTA = _libre()

def entorno():
    env = dict(os.environ)
    p = os.path.join(BASE, '.env')
    if os.path.exists(p):
        with io.open(p, encoding='utf-8') as f:
            for linea in f:
                linea = linea.strip()
                if not linea or linea.startswith('#') or '=' not in linea:
                    continue
                k, v = linea.split('=', 1)
                env[k.strip()] = v.strip().strip('"\'')
    return env


def pedir(sesion, metodo, ruta, **kw):
    r = sesion.request(metodo, API + ruta, **kw)
    try:
        j = r.json()
    except Exception:
        sys.exit('Cloudflare contesto algo que no es JSON (%d):\n%s'
                 % (r.status_code, r.text[:400]))
    if not j.get('success'):
        print('\n⚠️  %s %s -> %d' % (metodo, ruta, r.status_code))
        for e in j.get('errors') or []:
            print('    [%s] %s' % (e.get('code'), e.get('message')))
            # El mensaje de Cloudflare para un token mal armado no dice que le
            # falta un permiso: dice "authentication error" y nada mas.
            if e.get('code') in (10000, 9109):
                print('    -> suele ser el token: revisa que tenga '
                      'Workers Scripts · Edit')
        sys.exit(1)
    return j['result']


def _faltan_modulos():
    """Los `./x.js` que algún módulo importa y no están en `MODULOS`: subirlos así es un 400 de Cloudflare."""
    falta = set()
    for mod in MODULOS:
        with io.open(os.path.join(SCR, RUTA_MODULO.get(mod, mod)), encoding='utf-8') as f:
            for m in re.findall(r"""(?:from|import)\s*['"]\./([\w.-]+\.js)['"]""", f.read()):
                if m not in MODULOS:
                    falta.add(m)
    return sorted(falta)


#: 🔒 lo único que se le puede pedir. ⚠️ Antes ignoraba lo que no conocía Y DESPLEGABA: el 26/12/2026 un ayudante corrió
#: `desplegar.py --auto` creyendo que era el self-check, desde una copia vieja, y se cayó el panel de Redes unos minutos
OPCIONES = ('--ver', '--auto', '--atrasada')


def _opciones(args):
    """'' si se puede seguir, o por qué no. Pura."""
    raras = [a for a in args if a not in OPCIONES]
    return ('no conozco %s, así que NO desplegué. Sirven: %s' % (' '.join(raras), ' · '.join(OPCIONES))) if raras else ''


def _atrasada(git=None):
    """Los archivos del Worker que ya cambiaron en origin/main y esta copia no tiene. None si no se pudo preguntar."""
    import subprocess
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    def _git(*a):
        r = subprocess.run(('git', '-C', raiz) + a, capture_output=True, text=True, encoding='utf-8', timeout=60)
        if r.returncode:
            raise OSError(r.stderr[:120])
        return r.stdout
    git = git or _git
    try:
        git('fetch', '-q', 'origin', 'main')
        xs = git('diff', '--name-only', 'HEAD...origin/main', '--', 'bot').split('\n')
    except Exception:                                        # noqa: BLE001
        return None
    van = {'bot/' + RUTA_MODULO.get(m, m).replace(os.sep, '/') for m in MODULOS}
    return sorted(x.strip() for x in xs if x.strip() in van)


def _self_check():
    """Sin red y sin desplegar."""
    malas = []

    def ok(c, m):
        print(('   ✓ ' if c else '   🔴 ') + m)
        if not c:
            malas.append(m)
    ok(not _opciones([]) and not _opciones(['--ver']), 'sin nada y con --ver, sigue')
    ok('NO desplegué' in _opciones(['--prueba']), 'lo que no conoce lo rechaza, no despliega')
    ok(_atrasada(lambda *a: 'bot/avisos.js\nbot/pipeline.py\n' if a[0] == 'diff' else '') == ['bot/avisos.js'], 'a una copia atrasada le dice qué le falta del Worker')
    ok(_atrasada(lambda *a: '') == [], 'al día, sigue')
    ok(not _faltan_modulos(), 'ningún módulo importa algo que no se sube')
    print('✅ desplegar: no subí nada' if not malas else '🔴 desplegar')
    return len(malas)


def main():
    if _opciones(sys.argv[1:]):
        sys.exit('🔴 ' + _opciones(sys.argv[1:]))
    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)
    solo_ver = '--ver' in sys.argv
    if not solo_ver and '--atrasada' not in sys.argv:
        falta = _atrasada()
        if falta:
            sys.exit('🔴 NO desplegué: a esta copia le falta lo último de main (%s). Haz `git pull --rebase` y repite; con --atrasada va igual' % ', '.join(falta))
        if falta is None:
            print('  repo  ⚠️  no pude preguntar si main tiene algo más nuevo')
    env = entorno()
    token = env.get('CLOUDFLARE_API_TOKEN')
    clave = env.get('DISCORD_PUBLIC_KEY')
    if not token:
        sys.exit('falta CLOUDFLARE_API_TOKEN en .env')
    if not clave:
        sys.exit('falta DISCORD_PUBLIC_KEY en .env')

    s = requests.Session()
    s.headers['Authorization'] = 'Bearer ' + token

    cuentas = pedir(s, 'GET', '/accounts')
    if not cuentas:
        sys.exit('el token no ve ninguna cuenta')
    cuenta = cuentas[0]
    cid = cuenta['id']
    print('cuenta:  %s' % cuenta['name'])

    # El subdominio *.workers.dev se elige UNA vez por cuenta, y el nombre es
    # una decision de Dlx: queda en la URL publica del bot. Por eso esto avisa
    # en vez de inventarlo.
    sub = pedir(s, 'GET', '/accounts/%s/workers/subdomain' % cid)
    nombre_sub = (sub or {}).get('subdomain')
    if not nombre_sub:
        print('\n⚠️  La cuenta todavia no tiene subdominio *.workers.dev.')
        print('    Se elige una sola vez y queda en la URL publica del bot,')
        print('    asi que lo elegis vos: en el panel, Compute -> Workers,')
        print('    la primera vez te lo pide.')
        sys.exit(1)
    url = 'https://%s.%s.workers.dev' % (NOMBRE, nombre_sub)
    print('url:     %s' % url)

    if solo_ver:
        ver_vivo(url)
        ver_igual(s, cid)
        ver_servidores()
        return

    # ⚠️ ANTES DE SUBIR, NO DESPUES. Ver ver_servidores().
    ver_servidores()

    meta = {
        'main_module': 'worker.js',
        'compatibility_date': COMPAT,
        # 🛡️ LOS REGISTROS DEL WORKER (04/10/2026, la lista de seguridad de Dlx: «log security events»). Sin esto un
        # 401, un 429 o una firma inválida no dejaban rastro en ningún lado, y el abuso se notaba recién con el bot
        # caído. Cloudflare los guarda unos días (el plan gratis alcanza de sobra para ~7.000 pedidos por día); los
        # `console.warn('[seguridad] …')` de worker.js y avisos.js dicen el motivo, nunca un permiso ni una sesión
        'observability': {'enabled': True, 'head_sampling_rate': 1},
        'bindings': [
            {'type': 'plain_text', 'name': 'DISCORD_PUBLIC_KEY', 'text': clave},
            # ⚠️ SIN ESTE BINDING, `env.KV` es undefined y el Worker revienta
            # en la primera lectura — pero recien cuando alguien usa /card, no
            # al desplegar. El despliegue diria 200 igual.
            {'type': 'kv_namespace', 'name': 'KV', 'namespace_id': KV_ID},
            # 🔴 R2, PARA QUE `/foto` PUEDA GUARDAR. Sin este binding el
            # comando contesta «todavia no esta enchufado» en vez de fallar
            # adentro del waitUntil, donde el error no lo ve nadie.
            {'type': 'r2_bucket', 'name': 'CARTAS', 'bucket_name': BUCKET_R2},
            # 🔴 LA TEMPORADA, SACADA DE `comun/temporada.py`. Es la regla que
            # este repo documenta tres veces: la decision en un lugar y el
            # codigo leyendola de ahi. Escrita tambien en worker.js, el dia
            # que arranque la T2 una de las dos se queda vieja **sin avisar**
            # y las fotos se guardan en la carpeta equivocada.
            {'type': 'plain_text', 'name': 'TEMPORADA', 'text': TEMPORADA},
            # 🥀 «PINCHÓ LA COMPE» CANCELA EL EVENTO (Dlx, 25/12/2026): sólo si lo escribió quien publicó ese anuncio
            # (`dicePincho()` de bot/avisos.js). Con otro valor queda apagado.
            {'type': 'plain_text', 'name': 'PINCHO', 'text': '1'},
            # 🔴 LA SAL DE LA RUTA DE LAS FOTOS. Sale del mismo lugar que
            # la temporada —`comun/temporada.py`— porque el Worker escribe
            # la foto cuando alguien usa `/foto` y tiene que dar con la
            # MISMA ruta que usa el pipeline al leerlas. Si las dos no
            # coinciden, la foto se guarda donde nadie la busca y la carta
            # sale con la inicial sin que nada falle.
            {'type': 'plain_text', 'name': 'FOTOS_SAL', 'text': SAL_FOTOS},
            # 🔑 HASTA CUÁNDO LA FOTO ES LIBRE (Dlx, 25/09/2026: «cambios
            # ilimitados hasta el 9»), del mismo lugar que la temporada.
            {'type': 'plain_text', 'name': 'FOTO_LIBRE_HASTA', 'text': FOTO_LIBRE_HASTA},
            # 🖼️ LA IA DE CLOUDFLARE, PARA LEER LOS ANUNCIOS QUE SON UNA IMAGEN (05/10/2026: `textoDeImagen()` en
            # avisos.js). Es un binding y no un token: no hay secreto nuevo. Entra en el plan gratis por día.
            {'type': 'ai', 'name': 'AI'},
            # 🛡️ EL FRENO POR IP (14/10/2026, Dlx: «Las dos»): un contador por datacenter, compartido por todas las copias
            # del Worker (`frenoIP()` en worker.js). El de memoria solo no frenaba: Cloudflare reparte los pedidos
            {'type': 'ratelimit', 'name': 'FRENO_IP', 'namespace_id': '1001', 'simple': {'limit': 240, 'period': 60}},
        ],
    }

    # 🔔 LOS AVISOS DE EVENTOS: el Durable Object y las claves VAPID.
    # Ver `bot/avisos.js`. El objeto guarda las suscripciones y lo ya
    # avisado en SQLite —no en KV, que tiene 1.000 escrituras por día para
    # toda la cuenta— y las claves firman y cifran cada notificación.
    meta['bindings'].append({'type': 'durable_object_namespace',
                             'name': 'AVISOS', 'class_name': 'Avisos'})
    # 🎙️💎 EL BUCKET PRIVADO DE LOS EVENTOS GRABADOS (28/11/2026, bot/grabados.js), SÓLO SI EXISTE: `BUCKET_GRABADOS` en
    # .env con el nombre de un bucket de R2 SIN acceso público. Sin eso, el audio va a `CARTAS` bajo una clave imposible de
    # adivinar. ⚠️ Un binding a un bucket que no existe hace fallar el despliegue entero: primero se crea, después se anota
    if env.get('BUCKET_GRABADOS'):
        meta['bindings'].append({'type': 'r2_bucket', 'name': 'GRABADOS', 'bucket_name': env['BUCKET_GRABADOS']})
    vpub, vpriv = env.get('VAPID_PUBLICA'), env.get('VAPID_PRIVADA')
    if vpub and vpriv:
        meta['bindings'] += [
            {'type': 'plain_text', 'name': 'VAPID_PUBLICA', 'text': vpub},
            {'type': 'secret_text', 'name': 'VAPID_PRIVADA', 'text': vpriv},
        ]
        print('  · VAPID: los avisos firman y cifran')
    else:
        # 🔴 MISMA TRAMPA QUE EL GH_TOKEN, PERO PEOR: sin la privada el
        # Worker no puede firmar, y las suscripciones están atadas a ESA
        # pública. Un deploy desde una máquina sin `.env` completo dejaría a
        # todos sin avisos sin que nada falle a la vista.
        if 'VAPID_PRIVADA' in _nombres_arriba(s, cid):
            print('\n  🔴 EL WORKER TIENE VAPID_PRIVADA Y ESTE DEPLOY SE LA SACA.')
            print('     Las suscripciones quedan atadas a esa clave: sin ella,')
            print('     nadie vuelve a recibir un aviso. Está en ACCESOS.md (5c).')
            return 1
        print('  ⚠️ sin VAPID en .env: la campana no se puede activar')
        print('     (python bot/avisos_claves.py las crea, una sola vez)')
    mig = migracion(s, cid)
    if mig:
        meta['migrations'] = mig
        print('  · migración de Durable Objects -> %s' % mig['new_tag'])

    # ⚠️ EL TOKEN DEL BOT VA COMO `secret_text`, NUNCA COMO `plain_text`.
    # Un `plain_text` se lee entero desde el panel y desde la API; un
    # `secret_text` se escribe y no se vuelve a leer.
    #
    # Dlx, 19/09/2026: «no es a proposito, yo te los di para que lo guardes
    # hasta que terminemos todo esto y ahi si lo reiniciamos el token». O sea
    # que el «cero secretos en el borde» que dice CLAUDE.bot.md describia el
    # estado de ese dia, no una regla: lo que SI es regla es que el token se
    # rota al final. Con el token adentro, `/apodo` cambia el apodo al
    # instante en vez de esperar a la proxima corrida del sincronizador.
    #
    # ⚠️ ES OPCIONAL A PROPOSITO. Si no esta en .env el Worker igual anda:
    # `/apodo` guarda la preferencia y avisa que se aplica despues. Asi el
    # dia que el token se rote y todavia no este cargado, nada se rompe.
    # 🔴 EL DISPARADOR DEL CICLO, PORQUE EL CRON DE GITHUB NO DISPARA.
    # Medido el 24/09/2026: de las ranuras horarias que estaban LIBRES,
    # `schedule` en Actions disparo el **11 %**. Es best effort y GitHub lo
    # descarta bajo carga; no se arregla desde adentro. Un Cron Trigger de
    # Cloudflare si es puntual y entra en el plan gratis.
    #
    # ⚠️ EL TOKEN VA COMO `secret_text`, igual que el de Discord: abre los
    # repos, asi que no puede leerse desde el panel.
    #
    # ⚠️ Y ES OPCIONAL A PROPOSITO. Sin el, el Worker sigue contestando
    # `/card` igual y el ciclo queda con el cron de GitHub solo — que es
    # exactamente el estado de antes, no uno peor.
    ght = env.get('GH_TOKEN')
    ghr = env.get('GH_REPO')
    if ght and ghr:
        meta['bindings'] += [
            {'type': 'secret_text', 'name': 'GH_TOKEN', 'text': ght},
            {'type': 'plain_text', 'name': 'GH_REPO', 'text': ghr},
        ]
        print('  · GH_TOKEN + GH_REPO: el Worker dispara el ciclo por cron')
    else:
        # 🔴 Y SI EL WORKER YA TENIA EL TOKEN, ESTE DEPLOY LO BORRA. El
        # `PUT` del script **reemplaza la lista entera de bindings**, igual
        # que la API de Apps Script reemplaza el proyecto entero: mandar
        # menos no es «dejar como estaba», es borrar. El deploy diria 200,
        # el cron seguiria agendado, y cada media hora dispararia contra un
        # Worker sin token — o sea que el ciclo se detiene y lo unico que
        # avisa es un `disparador.ultimo` con `ok:false` en
        # `/avisos/estado` (antes `cron:ultimo` en KV) que nadie mira.
        #
        # ⚠️ Se pregunta a la nube y no al `.env`, porque la pregunta es
        # «¿que va a perder este deploy?» y eso sólo lo sabe lo que está
        # arriba.
        # ⚠️ NO PASA POR `pedir()` A PROPOSITO: esa funcion hace `sys.exit(1)`
        # cuando Cloudflare dice que no, y un guardian que mata el deploy
        # porque no pudo *consultar* es peor que el problema que vigila.
        tenia = False
        try:
            r = s.get('%s/accounts/%s/workers/scripts/%s/bindings'
                      % (API, cid, NOMBRE), timeout=30)
            tenia = any(x.get('name') == 'GH_TOKEN'
                        for x in (r.json().get('result') or []))
        except Exception as e:                               # noqa: BLE001
            print('  ⚠️ no pude preguntar qué bindings tiene el Worker (%s):'
                  '\n     no sé si este deploy borra algo' % str(e)[:60])
        if tenia:
            print('\n  🔴 EL WORKER YA TIENE GH_TOKEN Y ESTE DEPLOY SE LO SACA.')
            print('     El `PUT` reemplaza los bindings: mandar menos los borra.')
            print('     El cron seguiría agendado y dispararía en vano.')
            print('     Poné GH_TOKEN y GH_REPO en .env y volvé a correr esto.')
            return 1
        print('  ⚠️ sin GH_TOKEN/GH_REPO en .env: el ciclo queda sólo con el')
        print('     cron de GitHub, que dispara 1 de cada 9 veces')

    tok = env.get('DISCORD_TOKEN')
    if tok:
        meta['bindings'].append(
            {'type': 'secret_text', 'name': 'DISCORD_TOKEN', 'text': tok})
        print('  · DISCORD_TOKEN va como secret_text (/apodo cambia el apodo al toque)')
    else:
        print('  ⚠️ sin DISCORD_TOKEN en .env: /apodo anota la preferencia pero')
        print('     el apodo lo cambia recien sincronizar_puesto.py')
    # ⚠️ SON DOS MODULOS DESDE EL 24/09/2026: `worker.js` importa
    # `avisos.js`. Si se sube uno solo, el import no resuelve y Cloudflare
    # rechaza el script entero — falla fuerte, que es lo bueno de este caso.
    falta = _faltan_modulos()
    if falta:
        print('\n  🔴 un módulo importa algo que no se sube: %s. Súmalo a MODULOS' % ', '.join(falta))
        return 1
    partes = {'metadata': (None, json.dumps(meta), 'application/json')}
    total = 0
    for mod in MODULOS:
        with io.open(os.path.join(SCR, RUTA_MODULO.get(mod, mod)), encoding='utf-8') as f:
            b = f.read().encode('utf-8')
        partes[mod] = (mod, b, 'application/javascript+module')
        total += len(b)
    print('\nsubiendo %d bytes en %d módulos...' % (total, len(MODULOS)))
    pedir(s, 'PUT', '/accounts/%s/workers/scripts/%s' % (cid, NOMBRE),
          files=partes)
    print('  ✅ subido')

    # Sin esto el Worker existe pero no tiene URL publica, y el sintoma es
    # confuso: Discord dice que no puede verificar el endpoint porque no hay
    # nada escuchando, no porque la firma este mal.
    pedir(s, 'POST', '/accounts/%s/workers/scripts/%s/subdomain' % (cid, NOMBRE),
          json={'enabled': True, 'previews_enabled': False})
    print('  ✅ publicado en workers.dev')

    # 🔴 EL CRON SE REGISTRA APARTE DEL SCRIPT, y eso es una trampa: subir
    # un `worker.js` con `scheduled()` adentro **no** lo agenda. El handler
    # queda ahi sin que nadie lo llame nunca, y no hay error en ningun
    # lado — el deploy dice 200 igual. Es la forma que este repo persigue:
    # sale bien y no hace nada.
    #
    # ⚠️ OFFSET 15 MINUTOS DEL DE GITHUB (`7,37` alla, `22,52` aca), a
    # proposito. No lo reemplaza: se le suma. Con los dos vivos el ciclo
    # arranca cada 15 min; si uno muere entero, sigue cada 30. Un disparo
    # de mas no cuesta: el `concurrency` del workflow lo pone en fila, y en
    # un repo publico los minutos son gratis.
    #
    # ⚠️ ES UN PUT Y REEMPLAZA LA LISTA ENTERA. Mandar uno solo borra los
    # demas, igual que la API de Apps Script con sus cuatro archivos.
    #
    # 🔔 Y DESDE EL 24/09/2026 SON DOS: el vigía de los avisos corre cada
    # minuto. Su expresión sale de `avisos.js` (`CRON_VIGIA`) y no se
    # escribe acá: el Worker distingue los dos crons comparando contra esa
    # constante, así que si las dos copias difirieran, el vigía caería en
    # la rama del disparador y escribiría en KV cada minuto.
    crons = [{'cron': cron_vigia()}]
    if ght and ghr:
        crons.insert(0, {'cron': '22,52 * * * *'})
    # 🔴 SÓLO SI CAMBIARON (12/10/2026). Cada PUT los vuelve a registrar, y Cloudflare tarda hasta 15 minutos en
    # tomarlos: desplegar cerca de las :22 o las :52 podía perder esa corrida del ciclo sin que nada avisara. Si la
    # consulta falla, se registran igual —registrar de más no rompe nada; no registrar sí—.
    ya = None
    try:
        r = s.get('%s/accounts/%s/workers/scripts/%s/schedules' % (API, cid, NOMBRE), timeout=30)
        ya = sorted(x.get('cron') for x in ((r.json().get('result') or {}).get('schedules') or []))
    except Exception:                                    # noqa: BLE001
        ya = None
    if ya == sorted(c['cron'] for c in crons):
        print('  ✅ los crons ya estaban así: no se tocan')
    else:
        pedir(s, 'PUT',
              '/accounts/%s/workers/scripts/%s/schedules' % (cid, NOMBRE),
              json=crons)
        for c in crons:
            print('  ✅ cron registrado: %s' % c['cron'])
    if ght and ghr:
        print('     22,52: dispara el ciclo, 15 min corrido del de GitHub '
              '(:07 y :37)')
    else:
        print('  · sin el disparador del ciclo: falta GH_TOKEN/GH_REPO')
    print('     %s: el vigía de los avisos' % cron_vigia())

    ver_vivo(url)
    ver_igual(s, cid)
    print('\nAhora: portal de Discord -> tu app -> General Information ->')
    print('Interactions Endpoint URL:\n\n    %s\n' % url)


def ver_servidores():
    """La tabla del Worker contra `datos/servidores.json`, que es la que manda.

    🔴 LA MISMA TABLA VIVE EN DOS LUGARES, y el propio `worker.js` lo dice:
    *«acá está copiado porque el Worker no puede leer archivos del repo»*.
    Copiado está bien —no hay alternativa— pero **nada comprobaba que las
    dos copias digan lo mismo**, y este proyecto ya tiene tres casos
    documentados de una decisión que vive en un lado mientras el código lee
    de otro.

    Y ya habían divergido: el 20/09/2026 `TFC` y `URBF` tenían **la sigla
    como nombre** en los dos —donde el Sheet dice «The Freestyle Community»
    y «Urban Freestyle Battles»—, así que el menú de servidores del bot le
    mostraba «TFC» a la gente de TFC.

    ⚠️ **FRENA EL DESPLIEGUE en vez de avisar.** Un aviso en una corrida que
    imprime treinta líneas no lo lee nadie, y esto es lo único que pasa
    entre el archivo y producción. Los `guild_id` son lo que hace andar «la
    carta del servidor donde escribiste»: uno mal copiado no falla, abre la
    carta de otro servidor.
    """
    import re as _re
    p = os.path.join(BASE, 'datos', 'servidores.json')
    if not os.path.exists(p):
        return
    with io.open(p, encoding='utf-8') as f:
        tabla = (json.load(f) or {}).get('servidores') or {}
    js = io.open(os.path.join(SCR, 'worker.js'), encoding='utf-8').read()
    enel = {}
    for m in _re.finditer(r"\{\s*sv:\s*'([^']+)',\s*nombre:\s*'([^']*)',"
                          r"\s*guild:\s*'([^']*)'", js):
        enel[m.group(1)] = (m.group(2), m.group(3))
    if not enel:
        sys.exit('no encontré la tabla de servidores en worker.js. '
                 'Si cambió de forma, hay que actualizar ver_servidores().')
    # 🚪 y los que no son de la Liga (`fuera: true` en el Worker, `en_la_liga: false` en el json): si no coinciden, el
    # menú de la Servidor muestra uno que no va o esconde uno que sí (04/10/2026)
    fuera = set(_re.findall(r"\{\s*sv:\s*'([^']+)'[^}]*\bfuera:\s*true", js))
    malos = []
    for sv, v in tabla.items():
        # ➕ los dados de alta desde el Dashboard (`bot/tiers.py altas()`) no están en worker.js, a propósito; 🧭 ni los
        # que entraron solos con /setup (19/11/2026, `altas_setup()`): el Worker los conoce por `meta.nuevos`
        if v.get('alta') in ('dashboard', 'setup') and sv not in enel:
            continue
        if (v.get('en_la_liga') is False) != (sv in fuera):
            malos.append('%s: en_la_liga del json %r · fuera del worker %r' % (sv, v.get('en_la_liga'), sv in fuera))
        nom, gid = v.get('nombre', ''), str(v.get('guild_id') or '')
        if sv not in enel:
            malos.append('%s no está en worker.js' % sv)
            continue
        jn, jg = enel[sv]
        if jn != nom:
            malos.append('%s nombre: json %r · worker %r' % (sv, nom, jn))
        if jg != gid:
            malos.append('%s guild_id: json %r · worker %r' % (sv, gid, jg))
    for sv in enel:
        if sv not in tabla:
            malos.append('%s está en worker.js y no en el json' % sv)
    if malos:
        print('\n🔴 worker.js y datos/servidores.json no dicen lo mismo:')
        for m in malos:
            print('   %s' % m)
        print('\n   El json es el que manda. No despliego.')
        sys.exit(1)
    print('  · %d servidores: worker.js coincide con datos/servidores.json'
          % len(tabla))


def cron_vigia():
    """La expresión del cron del vigía, de su único lugar: `avisos.js`."""
    with io.open(os.path.join(SCR, 'avisos.js'), encoding='utf-8') as f:
        m = re.search(r"CRON_VIGIA\s*=\s*'([^']+)'", f.read())
    if not m:
        sys.exit('no encontré CRON_VIGIA en bot/avisos.js')
    return m.group(1)


def _nombres_arriba(s, cid):
    """Los nombres de los bindings del Worker desplegado; vacío si no se sabe.

    ⚠️ NO PASA POR `pedir()` A PROPOSITO, por lo mismo que el guardián del
    GH_TOKEN: un guardián que mata el deploy porque no pudo *consultar* es
    peor que el problema que vigila.
    """
    try:
        r = s.get('%s/accounts/%s/workers/scripts/%s/bindings'
                  % (API, cid, NOMBRE), timeout=30)
        return {x.get('name') for x in (r.json().get('result') or [])}
    except Exception as e:                                   # noqa: BLE001
        print('  ⚠️ no pude preguntar qué bindings tiene el Worker (%s)'
              % str(e)[:60])
        return set()


def migracion(s, cid):
    """Los pasos de `MIGRACIONES` que al Worker de arriba le faltan, o None.

    La etiqueta actual viene en la lista de scripts de la cuenta
    (`migration_tag`), que es de donde la saca wrangler.
    """
    tag = None
    try:
        r = s.get('%s/accounts/%s/workers/scripts' % (API, cid), timeout=30)
        for x in (r.json().get('result') or []):
            if x.get('id') == NOMBRE:
                tag = x.get('migration_tag') or None
    except Exception as e:                                   # noqa: BLE001
        # si no se sabe, se manda todo: Cloudflare rechaza un paso repetido
        # con un error claro, que es mejor que no crear la clase
        print('  ⚠️ no pude leer la etiqueta de migración (%s)' % str(e)[:60])
    tags = [t for t, _ in MIGRACIONES]
    if tag == tags[-1]:
        return None
    faltan = MIGRACIONES[tags.index(tag) + 1:] if tag in tags else MIGRACIONES
    m = {'new_tag': tags[-1], 'steps': [paso for _, paso in faltan]}
    if tag:
        m['old_tag'] = tag
    return m


def _partes(texto):
    """`{módulo: código}` de lo que baja la API, que viene en multipart.

    ⚠️ DESENVOLVER UN MULTIPART A OJO FALLA DOS VECES, Y LAS DOS CALLADO.

      1 · el cierre NO se busca como «el último \\n--». `worker.js` tiene
          comentarios cuya línea arranca con `--`. Se corta por el borde
          entero, que se lee de la primera línea y es aleatorio.
      2 · el separador de cabecera es **`\\r\\n\\r\\n`**, no `\\n\\n`. Con
          `find('\\n\\n')` el corte se iba a la primera línea en blanco del
          comentario inicial del Worker y **se comía 1.492 caracteres**:
          reportaba «no es el del repo» sobre dos archivos idénticos.
    """
    if not texto.startswith('--'):
        return {'worker.js': texto}
    borde = texto.split('\n', 1)[0].strip()
    out = {}
    for trozo in texto.split(borde)[1:]:
        if trozo.startswith('--'):
            break                                   # el cierre: `--borde--`
        corte, salto = -1, 0
        for sep in ('\r\n\r\n', '\n\n'):
            i = trozo.find(sep)
            if i >= 0 and (corte < 0 or i < corte):
                corte, salto = i, len(sep)
        if corte < 0:
            continue
        cab, cuerpo = trozo[:corte], trozo[corte + salto:]
        m = re.search(r'name="([^"]+)"', cab)
        if m:
            out[m.group(1)] = cuerpo
    return out


def ver_igual(sesion, cid):
    """¿Lo que está ARRIBA es lo que hay en el repo?

    🔴 `--ver` DECIA «GET 200 ✅» Y ESO NO CONTESTA LA PREGUNTA. Un Worker
    de hace tres días contesta 200 igual. El 20/09/2026 el desplegado tenía
    `/foto` y `/owner` —así que todo parecía al día— y le faltaban los tres
    `try/catch` del arreglo de esa misma mañana: en producción, un fallo
    del CDN, de R2 o de la cuota de KV dejaba a la persona mirando «está
    pensando…» para siempre. **El arreglo existía en el repo y no en
    Discord**, que es el estado más fácil de no notar.

    ⚠️ Lo que baja la API viene envuelto en **multipart**, así que un
    `==` contra el archivo da distinto aunque sea el mismo script. Se
    compara el cuerpo.
    """
    try:
        r = sesion.get('%s/accounts/%s/workers/scripts/%s' % (API, cid, NOMBRE),
                       timeout=60)
        # 🔴 `r.content` EN UTF-8, NO `r.text`. El multipart viene sin
        # `charset` y requests ADIVINA: el 24/09/2026 adivinó cirílico,
        # «—» salió «вҖ”» y el chequeo dijo «EL DESPLEGADO NO ES EL DEL
        # REPO» sobre dos archivos idénticos. Hasta ese deploy había
        # adivinado bien, que es lo peor que puede hacer una adivinanza.
        arriba = _partes(r.content.decode('utf-8', 'replace'))
    except Exception as e:                                   # noqa: BLE001
        print('  ⚠️ no pude bajar el desplegado (%s)' % e)
        return
    for mod in MODULOS:
        local = io.open(os.path.join(SCR, RUTA_MODULO.get(mod, mod)), encoding='utf-8').read()
        a = ' '.join((arriba.get(mod) or '').split())
        b = ' '.join(local.split())
        if a == b:
            print('  repo  ✅ lo que está arriba es `bot/%s`' % RUTA_MODULO.get(mod, mod).replace(os.sep, '/'))
        elif mod not in arriba:
            print('  repo  🔴 ARRIBA NO ESTA `%s`. Corre `python bot/desplegar.py`.'
                  % mod)
        else:
            print('  repo  🔴 `%s` DESPLEGADO NO ES EL DEL REPO (%d vs %d bytes). '
                  'Corre `python bot/desplegar.py`.' % (mod, len(a), len(b)))


def ver_vivo(url):
    """Contra el Worker de verdad, no contra la respuesta de la API."""
    print('\ncomprobando...')
    try:
        r = requests.get(url, timeout=25)
    except Exception as e:
        print('  ⚠️ no responde todavia (%s). Suele tardar unos segundos.' % e)
        return
    ok = 'endpoint esta vivo' in r.text or 'endpoint está vivo' in r.text
    print('  GET  %d  %s' % (r.status_code, '✅' if ok else '⚠️ contesto otra cosa'))
    if not ok:
        print('       %s' % r.text[:160])
        return
    # El chequeo que importa: Discord PRUEBA con una firma mala y espera 401.
    r2 = requests.post(url, data='{"type":1}', timeout=25, headers={
        'x-signature-ed25519': '00' * 64, 'x-signature-timestamp': '1'})
    print('  POST %d  %s' % (r2.status_code,
                             '✅ rechaza firmas falsas' if r2.status_code == 401
                             else '⚠️ deberia ser 401'))
    # 🔔 el vigía de los avisos: ¿late? Recién desplegado puede no haber
    # corrido todavía —el cron es cada minuto—, así que eso no es un error.
    try:
        j = requests.get(url + '/avisos/estado', timeout=25).json()
        v = j.get('vigia') or {}
        if v.get('t'):
            print('  AVISOS %s  vigía hace %ss · %d canal(es) · %d suscripción(es)%s'
                  % ('✅' if j.get('ok') else '⚠️', v.get('hace_s'),
                     len(v.get('canales') or []), j.get('suscripciones') or 0,
                     (' · errores: %s' % v.get('errores')) if v.get('errores') else ''))
        else:
            print('  AVISOS ·  el vigía todavía no corrió (cron de cada minuto)')
    except Exception as e:                                   # noqa: BLE001
        print('  AVISOS ⚠️  no contestó /avisos/estado (%s)' % str(e)[:60])


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
    main()
