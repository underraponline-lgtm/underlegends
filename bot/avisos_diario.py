# -*- coding: utf-8 -*-
"""🔔 EL @EVERYONE DIARIO DEL CANAL DE ELEGIR AVISOS, HASTA LA APERTURA (15/12/2026).

    python bot/avisos_diario.py            qué haría ahora, sin tocar nada
    python bot/avisos_diario.py --ciclo    lo que corre el ciclo (paso 2b8g2g)
    python bot/avisos_diario.py --auto     el self-check, sin red (CI)

Dlx, 15/12/2026: *«tienes que hacer everyone diarios hasta el día último… aquellas personas que decidan sus roles, se le
quita [el rol]… antes de hacer el pin diario, revisa las personas que usaron el canal y a esas personas les quitas el rol
para que no se les notifique otra vez»*.

CADA VUELTA DEL CICLO
  1. A quien usó el panel (marcó avisos, perfil u hombre/mujer: el objeto lo anota, `pings.usaron()`) y todavía tiene el
     rol temporal «「🔔」Elegir avisos», se lo saca: el canal desaparece para esa persona.
  2. Una vez por día, desde `HORA` (hora del este) y hasta la apertura (`APERTURA` de bot/dinamicas.js), publica el
     @everyone en •「🔔」elige-tus-avisos. Como ese canal sólo lo ve quien tiene el rol temporal, sólo le suena a quien
     todavía no eligió. Antes del @everyone siempre se hace el paso 1.
  ⚠️ El @everyone del día queda anotado en `datos/avisos_diario.json` (en guardar.sh): el ciclo corre cada media hora y no
     lo repite.
"""
import datetime as dt
import io
import json
import os
import re
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
if SCR not in sys.path:
    sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
G = '841017460341604382'
CANAL = '1582280941693304842'          # •「🔔」elige-tus-avisos
ROL = '1582279602288726116'            # 「🔔」Elegir avisos, el temporal
HORA = 19                              # 7 PM, hora del este
ESTADO = os.path.join(BASE, 'datos', 'avisos_diario.json')


def _et():
    from zoneinfo import ZoneInfo
    return ZoneInfo('America/New_York')


def apertura():
    with io.open(os.path.join(SCR, 'dinamicas.js'), encoding='utf-8') as f:
        m = re.search(r"export const APERTURA = '(\d{4}-\d{2}-\d{2})'", f.read())
    return m.group(1) if m else '2026-12-21'


def toca_ping(ahora_et, estado, hasta):
    """¿Toca el @everyone ahora? Una vez por día, desde `HORA`, hasta `hasta` inclusive. Pura."""
    dia = ahora_et.date().isoformat()
    return dia <= hasta and ahora_et.hour >= HORA and (estado or {}).get('dia') != dia


def a_sacar(usaron, con_rol):
    """A quién sacarle el rol temporal: usó el panel y todavía lo tiene. Pura."""
    return sorted(set(map(str, usaron)) & set(map(str, con_rol)))


def mensaje(dias):
    """El @everyone del día (V2): la mención afuera del recuadro. Pura."""
    falta = 'hoy' if dias <= 0 else 'mañana' if dias == 1 else 'en %d días' % dias
    txt = ('## 🔔 Todavía no elegiste tus avisos\nDRA abre oficialmente %s, el **lunes 21**, con actividad todos los días. '
           'Marca de qué quieres enterarte (y tu perfil) en el panel de arriba y toca **✅ Listo**: este canal se cierra para ti '
           'y no te vuelve a sonar.' % falta)
    return {'flags': 32768, 'allowed_mentions': {'parse': ['everyone']}, 'components': [
        {'type': 10, 'content': '@everyone'},
        {'type': 17, 'accent_color': 0xF01C8A, 'components': [{'type': 10, 'content': txt}]}]}


def _leer():
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def correr(aplicar):
    import requests
    import fotos as F
    import clave_ciclo as CC
    tok = F.env('DISCORD_TOKEN')
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + tok, 'Content-Type': 'application/json',
                      'X-Audit-Log-Reason': 'Ya eligió sus avisos (Dlx, 15/12/2026)'})
    tz = _et()
    ahora = dt.datetime.now(tz)
    hasta = apertura()
    if ahora.date().isoformat() > hasta:
        print('   🔔 avisos: pasó la apertura, no hay más @everyone')
        return 0
    try:
        usaron = requests.post(WORKER + '/pings-usaron', data='{}', timeout=30,
                               headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}).json().get('ids') or []
    except Exception as e:                                      # noqa: BLE001
        print('   ⚠️ avisos: no pude saber quién usó el panel (%s): no pingueo' % str(e)[:60])
        return 1
    con_rol, after = [], '0'
    while True:
        r = s.get('%s/guilds/%s/members' % (API, G), params={'limit': 1000, 'after': after}, timeout=60)
        if r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 1)) + 0.5)
            continue
        if not r.ok:
            print('   ⚠️ avisos: la lista de miembros dio %s: no pingueo' % r.status_code)
            return 1
        ms = r.json()
        if not ms:
            break
        con_rol += [m['user']['id'] for m in ms if ROL in m['roles']]
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    sacar = a_sacar(usaron, con_rol)
    estado = _leer()
    ping = toca_ping(ahora, estado, hasta)
    print('   🔔 avisos: %d con el rol temporal · %d ya eligieron (se les saca) · %s' % (
        len(con_rol), len(sacar), 'toca el @everyone' if ping else 'el @everyone de hoy ya salió o no es la hora'))
    if not aplicar:
        return 0
    mal = 0
    for q in sacar:
        for _ in range(4):
            r = s.delete('%s/guilds/%s/members/%s/roles/%s' % (API, G, q, ROL), timeout=30)
            if r.status_code != 429:
                break
            time.sleep(float(r.json().get('retry_after', 1)) + 0.3)
        mal += r.status_code not in (204, 200, 404)
        time.sleep(0.25)
    if not ping:
        return 0
    if mal:
        print('   ⚠️ avisos: a %d no pude sacarles el rol: el @everyone espera a la vuelta siguiente' % mal)
        return 1
    dias = (dt.date.fromisoformat(hasta) - ahora.date()).days
    r = s.post('%s/channels/%s/messages' % (API, CANAL), data=json.dumps(mensaje(dias)), timeout=30)
    if not r.ok:
        print('   ⚠️ avisos: Discord dijo %s al @everyone' % r.status_code)
        return 1
    with io.open(ESTADO, 'w', encoding='utf-8') as f:
        json.dump({'dia': ahora.date().isoformat(), 'msg': r.json().get('id', '')}, f, ensure_ascii=False, indent=1)
    print('   🔔 avisos: @everyone del día publicado')
    return 0


def _self_check():
    tz = _et()
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    d = lambda h, dia='2026-12-16': dt.datetime.fromisoformat(dia + 'T%02d:10:00' % h).replace(tzinfo=tz)
    ok(not toca_ping(d(18), {}, '2026-12-21') and toca_ping(d(19), {}, '2026-12-21'), 'desde las 7 PM ET')
    ok(not toca_ping(d(20), {'dia': '2026-12-16'}, '2026-12-21'), 'una vez por día')
    ok(toca_ping(d(19, '2026-12-21'), {}, '2026-12-21') and not toca_ping(d(19, '2026-12-22'), {}, '2026-12-21'), 'hasta el 21 inclusive')
    ok(a_sacar(['1', '2', '3'], ['2', '3', '4']) == ['2', '3'], 'se le saca a quien usó el panel y todavía tiene el rol')
    m = mensaje(5)
    ok(m['components'][0]['content'] == '@everyone' and m['allowed_mentions'] == {'parse': ['everyone']}
       and 'en 5 días' in m['components'][1]['components'][0]['content'] and 'mañana' in json.dumps(mensaje(1), ensure_ascii=False),
       'el @everyone va afuera del recuadro y dice cuánto falta')
    if mal:
        print('  🔴 avisos diario: ' + ', '.join(mal))
        return 1
    print('  ✅ avisos diario: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    return correr('--ciclo' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
