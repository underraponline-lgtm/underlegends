# -*- coding: utf-8 -*-
"""🎯 LAS DINÁMICAS DE DRA ABREN SOLAS A LOS 3.100 MIEMBROS (Dlx, 06/12/2026).

    python bot/abrir_dinamicas.py --ciclo    el paso del ciclo: cuenta DRA y, al llegar, prende todo y lo anuncia (una vez)
    python bot/abrir_dinamicas.py --vista    cuántos faltan y el anuncio que saldría, sin tocar nada
    python bot/abrir_dinamicas.py --auto     el self-check, sin red

Dlx: «eso de las dinámicas aún no hemos empezado. Lo empezaremos en 3.1k automáticamente. Y que se anuncie con su ping
(si no hay ping crea uno)». Hasta ese día la meta era «a los 3.000, cuando abramos todo», y nada lo hacía solo.

QUÉ SE PRENDE, TODO LO DE 🎯˚┊dinamicas-y-retos y nada más:
    · la dinámica del día (bot/dinamicas.js), 12 PM ET;
    · los juegos que hostea ULAYA (bot/juegos_ulaya.js): Kahoot el martes, Adivina el freestyler el miércoles y
      ¿Recuerdas cuando…? el sábado;
    · las impoescritas y la tabla de la pluma (bot/escritas.js).
Busco batalla (bot/busco.py) NO: tiene su canal y sigue esperando la palabra de Dlx.

🔔 EL PING ES EL ROL `🎯 Dinámicas` (`ROL_PING` de bot/dinamicas.js; lo creó el bot el 06/12). El anuncio lo menciona con
@here, y trae el botón para ponérselo («Avísame de las dinámicas», `pr:din`): desde ahí cada dinámica y cada juego lo
mencionan al arrancar.

⚠️ UNA SOLA VEZ: `datos/dinamicas_abiertas.json` (lo guarda `bot/ci/guardar.sh`). Si algo no prende, no se anota ni se
anuncia, y se prueba en la vuelta siguiente: un anuncio de algo que no arrancó es peor que uno que llega una hora tarde.
⚠️ Se cuenta con el número aproximado de Discord (`approximate_member_count`), el mismo de la bienvenida.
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
META = 3100
ESTADO = os.path.join(BASE, 'datos', 'dinamicas_abiertas.json')
COLOR = 0xE41373


def rol_ping():
    """El rol de ping, leído de bot/dinamicas.js: un solo lugar."""
    with io.open(os.path.join(SCR, 'dinamicas.js'), encoding='utf-8') as f:
        m = re.search(r"export const ROL_PING = '(\d{15,22})'", f.read())
    return m.group(1) if m else ''


def _estado():
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def mensaje(miembros, rol):
    """El anuncio de la apertura, en Componentes V2. Pura."""
    t1 = ('# 🎯 __¡ABRIMOS LAS DINÁMICAS!__\n'
          '### DRA llegó a **%s miembros** y desde hoy hay algo para hacer **todos los días** en <#%s> 🔥'
          % ('{:,}'.format(int(miembros)).replace(',', '.'), CANAL))
    t2 = ('## ✍️ __La dinámica del día__\n'
          '> Todos los días a las **12 PM ET** sale una consigna nueva y tienes hasta las 11 AM del otro día.\n'
          '> Escribe tu rima en su hilo. La que junta más 🔥 se lleva un **Dragón Drop** y suma a la **tabla de la pluma**.')
    t3 = ('## 🎮 __Los juegos de ULAYA__\n'
          '🧠 **Kahoot de la Liga** · martes 9 PM ET\n'
          '🕵️ **Adivina el freestyler** · miércoles 9 PM ET\n'
          '📼 **¿Recuerdas cuando…?** · sábado 8 PM ET\n'
          '-# Al que gana, un Dragón Drop y 500 Puntos de Tienda. A todos los que participan, +100 XP del Pase.')
    t4 = ('## ⚔️ __Impoescritas__\n'
          'Toca **Busco escrita** en <#%s> y el bot te junta con alguien de tu nivel: dos rondas, votos del público y '
          'puntos para la tabla de la pluma.' % CANAL)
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
            {'type': 2, 'style': 5, 'label': 'Ir a las dinámicas', 'emoji': {'name': '🎯'},
             'url': 'https://discord.com/channels/%s/%s' % (GUILD, CANAL)}]}]}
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


def miembros(s):
    try:
        r = s.get('%s/guilds/%s?with_counts=true' % (API, GUILD), timeout=20)
        return int(r.json().get('approximate_member_count') or 0) if r.ok else 0
    except Exception:                                    # noqa: BLE001
        return 0


def prender():
    """Prende las tres. `[lo que no prendió]`."""
    import dinamicas_discord as DD
    import escritas as ES
    import juegos_ulaya as JU
    mal = []
    for nombre, f in (('la dinámica del día', lambda: DD._pedir({'accion': 'prender'})),
                      ('los juegos de ULAYA', lambda: JU._pedir({'accion': 'prender'})),
                      ('las impoescritas', lambda: ES._pedir('prender'))):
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
    s = _sesion()
    if not s:
        print('   ⚠️ dinámicas: sin token')
        return 0
    n = miembros(s)
    if not n:
        print('   ⚠️ dinámicas: no pude contar DRA')
        return 0
    if vista:
        print('   🎯 DRA tiene %d · abren a los %d · %s' % (n, META, 'ya abrieron el ' + st['abiertas'] if st.get('abiertas')
                                                              else 'faltan %d' % max(0, META - n)))
        print(json.dumps(mensaje(max(n, META), rol_ping()), ensure_ascii=False, indent=1))
        return 0
    if n < META:
        print('   🎯 dinámicas: DRA tiene %d, abren a los %d (faltan %d)' % (n, META, META - n))
        return 0
    mal = prender()
    if mal:
        print('   🔴 dinámicas: DRA llegó a %d pero no prendió %s: pruebo en la vuelta siguiente' % (n, ', '.join(mal)))
        return 0
    r = s.post('%s/channels/%s/messages' % (API, CANAL), data=json.dumps(mensaje(n, rol_ping())), timeout=20)
    msg = str(r.json().get('id') or '') if r.status_code in (200, 201) else ''
    if not msg:
        print('   ⚠️ dinámicas: prendidas, pero el anuncio no salió (%s): lo pruebo en la vuelta siguiente' % r.status_code)
        return 0
    from zoneinfo import ZoneInfo
    ahora = datetime.datetime.now(ZoneInfo('America/New_York'))
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': 'Cuándo abrieron las dinámicas de DRA (bot/abrir_dinamicas.py, Dlx 06/12/2026: «lo empezaremos en '
                             '3.1k automáticamente»). Con `abiertas`, el paso del ciclo no hace nada más.',
                   'abiertas': ahora.strftime('%d/%m/%Y %I:%M %p ET'), 'miembros': n, 'anuncio': msg}, f, ensure_ascii=False, indent=1)
    print('   🎯 dinámicas: ¡abiertas! DRA llegó a %d · las tres prendidas · anuncio publicado' % n)
    return 0


def self_check():
    malos = []
    rol = rol_ping()
    if not re.fullmatch(r'\d{15,22}', rol):
        malos.append('el rol de ping sale de bot/dinamicas.js (%r)' % rol)
    m = mensaje(3104, rol)
    txt = json.dumps(m, ensure_ascii=False)
    if m['components'][0]['content'] != '@here <@&%s>' % rol or m['allowed_mentions'] != {'parse': ['everyone'], 'roles': [rol]}:
        malos.append('la mención va afuera, arriba, y suenan @here y el rol')
    if '3.104 miembros' not in txt or "'pr:din'" in txt or '"custom_id": "pr:din"' not in txt:
        malos.append('el número con punto y el botón del rol (pr:din)')
    if '—' in txt or re.search(r'\b(vos|tenés|podés|tocá|jug(ar|á|amos)|juega)\b', txt):
        malos.append('el texto: de tú, sin rayas y «participar», no «jugar»')
    if META != 3100:
        malos.append('la meta es 3.100 (Dlx)')
    for x in malos:
        print('  ❌ ' + x)
    print('  %s abrir_dinamicas: %s' % ('❌' if malos else '✅', 'hay %d mal' % len(malos) if malos else
                                         'la meta, el rol del ping, el anuncio y una sola vez'))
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
