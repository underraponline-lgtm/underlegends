# -*- coding: utf-8 -*-
"""🎯 EL 21/12/2026 ABRE TODO LO DE DRA, SOLO (Dlx, 14/12/2026).

    python bot/abrir_dinamicas.py --ciclo    el paso del ciclo: llegada la fecha, prende todo y lo anuncia (una vez)
    python bot/abrir_dinamicas.py --vista    cuánto falta y el anuncio que saldría, sin tocar nada
    python bot/abrir_dinamicas.py --auto     el self-check, sin red

HISTORIA: nació el 06/12 para abrir las dinámicas a los 3.100 miembros (Dlx: «lo empezaremos en 3.1k automáticamente. Y
que se anuncie con su ping»). El 13/12, a los 3.027, Dlx dijo «abre todo» y se prendió a mano. El 14/12 lo movió a una
FECHA: *«todo se abre el día 21 de diciembre»*, el mismo lunes del anuncio de la apertura oficial de DRA
(docs/anuncios/2026-12-13_dra_apertura.json). La fecha vive en un solo lugar: `APERTURA` de bot/dinamicas.js, que también
frena la dinámica del día y los juegos de ULAYA hasta ese día.

QUÉ SE PRENDE ESE DÍA (lo que ya está prendido queda igual):
    · la dinámica del día (bot/dinamicas.js), 12 PM ET, con las rimas en el chat del canal (sin hilo desde el 14/12);
    · los juegos que hostea ULAYA (bot/juegos_ulaya.js): Kahoot el martes, Adivina el freestyler el miércoles y
      ¿Recuerdas cuando…? el sábado;
    · las impoescritas y la tabla de la pluma (bot/escritas.js);
    · busco batalla (bot/busco.py), en su canal.

🔔 EL PING ES EL ROL `🎯 Dinámicas` (`ROL_PING` de bot/dinamicas.js). El anuncio lo menciona con @here, y trae el botón
para ponérselo («Avísame de las dinámicas», `pr:din`): cada dinámica y cada juego lo mencionan al arrancar.

⚠️ UNA SOLA VEZ: `datos/dinamicas_abiertas.json` (lo guarda `bot/ci/guardar.sh`). Si algo no prende, no se anota ni se
anuncia, y se prueba en la vuelta siguiente: un anuncio de algo que no arrancó es peor que uno que llega una hora tarde.
⚠️ El ciclo no corre de 3 a 11 AM ET: la primera vuelta del 21 es la de las 11:22 AM, antes de la dinámica de las 12.
"""
import datetime
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
if SCR not in sys.path:
    sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
GUILD = '841017460341604382'          # DRA
CANAL = '1366968782416904202'          # 🎯˚┊dinamicas-y-retos
CANAL_BUSCO = '1516367700648136814'    # 【🎯】buscar-batalla (bot/busco.js `CANAL`)
ESTADO = os.path.join(BASE, 'datos', 'dinamicas_abiertas.json')
COLOR = 0xE41373


def _de_dinamicas(nombre):
    """Una constante de bot/dinamicas.js: un solo lugar."""
    with io.open(os.path.join(SCR, 'dinamicas.js'), encoding='utf-8') as f:
        m = re.search(r"export const %s = '([^']+)'" % nombre, f.read())
    return m.group(1) if m else ''


def rol_ping():
    return _de_dinamicas('ROL_PING')


def apertura():
    """La fecha, `AAAA-MM-DD` en ET, de bot/dinamicas.js."""
    return _de_dinamicas('APERTURA')


def hoy_et():
    from zoneinfo import ZoneInfo
    return datetime.datetime.now(ZoneInfo('America/New_York'))


def _estado():
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def mensaje(rol):
    """El anuncio del día de la apertura, en Componentes V2. Pura."""
    t1 = ('# 🎯 __¡HOY ABRE TODO!__\n'
          '### Desde hoy hay algo para hacer **todos los días** en <#%s> 🔥' % CANAL)
    t2 = ('## ✍️ __La dinámica del día__\n'
          '> Todos los días a las **12 PM ET** sale una consigna nueva y tienes hasta las 11 AM del otro día.\n'
          '> Escribe tu rima **acá en el chat**, abajo de la consigna. La que junta más 🔥 se lleva un **Dragón Drop** y '
          'suma a la **tabla de la pluma**.')
    t3 = ('## 🎮 __Los juegos de ULAYA__\n'
          '🧠 **Kahoot de la Liga** · martes 9 PM ET\n'
          '🕵️ **Adivina el freestyler** · miércoles 9 PM ET\n'
          '📼 **¿Recuerdas cuando…?** · sábado 8 PM ET\n'
          '-# Al que gana, un Dragón Drop y 500 Puntos de Tienda. A todos los que participan, +100 XP del Pase.')
    t4 = ('## ⚔️ __Impoescritas y busco batalla__\n'
          'Toca **Busco escrita** en <#%s> y el bot te junta con alguien de tu nivel: dos rondas, votos del público y '
          'puntos para la tabla de la pluma. ¿Prefieres en voz? Busca rival en <#%s>.' % (CANAL, CANAL_BUSCO))
    t5 = ('### 🔔 Toca **Avísame de las dinámicas** y te llega un ping cada vez que arranca una.\n'
          '-# Puedes sacártelo cuando quieras con el mismo botón. Liga Global de Freestyle en Español · Under Legends')
    div = {'type': 14, 'divider': True, 'spacing': 1}
    caja = {'type': 17, 'accent_color': COLOR, 'components': [
        {'type': 9, 'components': [{'type': 10, 'content': t1}],
         'accessory': {'type': 11, 'media': {'url': 'https://underlegends.pages.dev/ul.png'}}},
        div, {'type': 10, 'content': t2}, div, {'type': 10, 'content': t3}, div, {'type': 10, 'content': t4}, div,
        {'type': 10, 'content': t5},
        {'type': 1, 'components': [
            {'type': 2, 'style': 1, 'label': 'Avísame de las dinámicas', 'emoji': {'name': '🔔'}, 'custom_id': 'pr:din'},
            {'type': 2, 'style': 5, 'label': 'Buscar batalla', 'emoji': {'name': '⚔️'},
             'url': 'https://discord.com/channels/%s/%s' % (GUILD, CANAL_BUSCO)}]}]}
    arriba = {'type': 10, 'content': '@here <@&%s>' % rol if rol else '@here'}
    return {'flags': 32768, 'components': [arriba, caja],
            'allowed_mentions': {'parse': ['everyone'], 'roles': [rol] if rol else []}}


def _sesion():
    import requests
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return None
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + tok, 'Content-Type': 'application/json'})
    return s


def prender():
    """Prende las cuatro. `[lo que no prendió]`."""
    import busco as BU
    import dinamicas_discord as DD
    import escritas as ES
    import juegos_ulaya as JU
    mal = []
    for nombre, f in (('la dinámica del día', lambda: DD._pedir({'accion': 'prender'})),
                      ('los juegos de ULAYA', lambda: JU._pedir({'accion': 'prender'})),
                      ('las impoescritas', lambda: ES._pedir('prender')),
                      ('busco batalla', lambda: BU._pedir('prender'))):
        try:
            r = f()
        except Exception as e:                           # noqa: BLE001
            r = (0, {'error': str(e)[:60]})
        if not r or r[0] != 200 or not (r[1] or {}).get('on'):
            mal.append(nombre)
    return mal


def ciclo(vista=False):
    st = _estado()
    if st.get('abiertas') and not vista:
        return 0
    fecha = apertura()
    hoy = hoy_et()
    if vista:
        print('   🎯 todo abre el %s · %s' % (fecha, 'ya abrió el ' + st['abiertas'] if st.get('abiertas')
                                             else 'hoy es %s' % hoy.strftime('%Y-%m-%d')))
        print(json.dumps(mensaje(rol_ping()), ensure_ascii=False, indent=1))
        return 0
    if not fecha or hoy.strftime('%Y-%m-%d') < fecha:
        print('   🎯 dinámicas: abren el %s' % fecha)
        return 0
    s = _sesion()
    if not s:
        print('   ⚠️ dinámicas: sin token')
        return 0
    mal = prender()
    if mal:
        print('   🔴 dinámicas: llegó el %s pero no prendió %s: pruebo en la vuelta siguiente' % (fecha, ', '.join(mal)))
        return 0
    r = s.post('%s/channels/%s/messages' % (API, CANAL), data=json.dumps(mensaje(rol_ping())), timeout=20)
    msg = str(r.json().get('id') or '') if r.status_code in (200, 201) else ''
    if not msg:
        print('   ⚠️ dinámicas: prendidas, pero el anuncio no salió (%s): lo pruebo en la vuelta siguiente' % r.status_code)
        return 0
    st.update({'_leeme': 'Cuándo abrió todo lo de DRA (bot/abrir_dinamicas.py, Dlx 14/12/2026: «todo se abre el día 21 de '
                         'diciembre»). Con `abiertas`, el paso del ciclo no hace nada más.',
               'abiertas': hoy.strftime('%d/%m/%Y %I:%M %p ET'), 'anuncio': msg})
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(st, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('   🎯 dinámicas: ¡abrió todo! las cuatro prendidas · anuncio publicado')
    return 0


def self_check():
    malos = []
    rol = rol_ping()
    if not re.fullmatch(r'\d{15,22}', rol):
        malos.append('el rol de ping sale de bot/dinamicas.js (%r)' % rol)
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', apertura()):
        malos.append('la fecha de apertura sale de bot/dinamicas.js (%r)' % apertura())
    m = mensaje(rol)
    txt = json.dumps(m, ensure_ascii=False)
    if m['components'][0]['content'] != '@here <@&%s>' % rol or m['allowed_mentions'] != {'parse': ['everyone'], 'roles': [rol]}:
        malos.append('la mención va afuera, arriba, y suenan @here y el rol')
    if '"custom_id": "pr:din"' not in txt or CANAL_BUSCO not in txt:
        malos.append('el botón del rol (pr:din) y el canal de busco batalla')
    if 'hilo' in txt:
        malos.append('desde el 14/12 la dinámica no tiene hilo: las rimas van en el chat')
    if '—' in txt or re.search(r'\b(vos|tenés|podés|tocá|jug(ar|á|amos)|juega)\b', txt):
        malos.append('el texto: de tú, sin rayas y «participar», no «jugar»')
    for x in malos:
        print('  ❌ ' + x)
    print('  %s abrir_dinamicas: %s' % ('❌' if malos else '✅', 'hay %d mal' % len(malos) if malos else
                                         'la fecha, el rol del ping, el anuncio y una sola vez'))
    return malos


def main(argv):
    if '--auto' in argv:
        return 1 if self_check() else 0
    if '--vista' in argv:
        return ciclo(vista=True)
    if '--ciclo' in argv:
        return ciclo()
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
