# -*- coding: utf-8 -*-
"""🎙️ ULAYA CONVOCA CYPHERS EN DRA, CUANDO DRA NO TIENE EVENTO (15/12/2026).

    python bot/cypher_convoca.py            qué haría ahora, sin tocar nada
    python bot/cypher_convoca.py --ciclo    lo que corre el ciclo (paso 2b8g2f)
    python bot/cypher_convoca.py --auto     el self-check, sin red (CI)

Dlx, 14/12/2026: *«que tú también ayudes en este equipo… anunciar "cypher hoy a tal hora" y activar tú mismo a la gente…
Ulaya tiene que grabar eventos también… calendario de no conflicto»*, y después: *«eso de que ULAYA organice cyphers en DRA
es solamente en DRA… cuando no hay eventos en DRA»*.

LA REGLA
  · SÓLO EN DRA, y sólo los días que DRA no tiene un evento (el calendario de la página, `/api/lobby`: lo que viene y lo
    que pasó). Desde la apertura (`APERTURA` de bot/dinamicas.js).
  · Desde `AVISA` (hora del este): «🎙️ Hoy hay cypher a las `HORA`», en el chat de 【🐉】cypher central, con el ping
    de 「🎙️」Cyphers (la mención va AFUERA del recuadro: adentro no suena). Y a la `HORA`: «¡Arrancó!», el mismo ping.
  · Una vez cada cosa por día (`datos/cyphers_convoca.json`, en guardar.sh): el ciclo corre cada media hora y no repite.
⚠️ Las competencias chill con El Jurado de ULAYA (Rey de la Pista) necesitan que ULAYA esté en la llamada: esperan.
"""
import datetime as dt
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
SALA = '1585183717427642368'          # 【🐉】cypher central (`CENTRAL` de bot/salas.js): su chat es donde se convoca
ROL = '1582279605757149255'           # 「🎙️」Cyphers, el aviso que cada uno elige (bot/pings.js)
AVISA, HORA = 18, 21                  # 6 PM y 9 PM, hora del este
ESTADO = os.path.join(BASE, 'datos', 'cyphers_convoca.json')
LOBBY = 'https://underlegends.pages.dev/api/lobby'


def _et():
    from zoneinfo import ZoneInfo
    return ZoneInfo('America/New_York')


def apertura():
    with io.open(os.path.join(SCR, 'dinamicas.js'), encoding='utf-8') as f:
        m = re.search(r"export const APERTURA = '(\d{4}-\d{2}-\d{2})'", f.read())
    return m.group(1) if m else '2026-12-21'


def evento_dra(calendario, dia, tz):
    """¿DRA tiene un evento ese día (hora del este)? `calendario`: el de /api/lobby. Pura."""
    for c in calendario or []:
        if str(c.get('sv') or '').upper() != 'DRA':
            continue
        try:
            t = dt.datetime.fromisoformat(str(c['t']).replace('Z', '+00:00')).astimezone(tz)
        except (KeyError, ValueError):
            continue
        if t.date().isoformat() == dia:
            return True
    return False


def que_toca(ahora_et, estado, hay_evento, desde):
    """Lo que toca mandar ahora: 'convoca', 'arranca' o None. Pura."""
    dia = ahora_et.date().isoformat()
    if dia < desde or hay_evento:
        return None
    e = estado if (estado or {}).get('dia') == dia else {}
    if ahora_et.hour >= HORA and not e.get('arranco') and e.get('convoco'):
        return 'arranca'
    if AVISA <= ahora_et.hour < HORA and not e.get('convoco'):
        return 'convoca'
    return None


def mensaje(que):
    """El mensaje (V2): la mención afuera del recuadro y el aviso adentro. Pura."""
    hora = '<t:%d:t>'
    if que == 'convoca':
        txt = ('## 🎙️ Hoy hay cypher en DRA\nA las **9 PM ET**, en <#' + SALA + '>. Entra, rapea y '
               'pásala bien: el turno sale en tu apodo y la sala se cuida sola.')
    else:
        txt = '## 🔥 ¡Arrancó el cypher!\nEstamos en <#' + SALA + '>. El primero que entra es el 🎤 1: ¡te esperamos!'
    return {'flags': 32768, 'allowed_mentions': {'roles': [ROL]}, 'components': [
        {'type': 10, 'content': '<@&%s>' % ROL},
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
    tz = _et()
    ahora = dt.datetime.now(tz)
    try:
        cal = requests.get(LOBBY, timeout=30).json().get('calendario') or []
    except Exception as e:                                      # noqa: BLE001
        print('   ⚠️ cyphers: no pude leer el calendario (%s): no convoco' % str(e)[:60])
        return 1
    estado = _leer()
    dia = ahora.date().isoformat()
    hay = evento_dra(cal, dia, tz)
    que = que_toca(ahora, estado, hay, apertura())
    print('   🎙️ cyphers: %s · %s' % (dia, 'DRA tiene evento hoy' if hay else ('toca: ' + que) if que else 'nada que mandar'))
    if not que or not aplicar:
        return 0
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json'})
    r = s.post('%s/channels/%s/messages' % (API, SALA), data=json.dumps(mensaje(que)), timeout=30)
    if not r.ok:
        print('   ⚠️ cyphers: Discord dijo %s' % r.status_code)
        return 1
    e = estado if estado.get('dia') == dia else {'dia': dia}
    e['convoco' if que == 'convoca' else 'arranco'] = True
    with io.open(ESTADO, 'w', encoding='utf-8') as f:
        json.dump(e, f, ensure_ascii=False, indent=1, sort_keys=True)
    return 0


def _self_check():
    tz = _et()
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    d = lambda h, dia='2026-12-22': dt.datetime.fromisoformat(dia + 'T%02d:30:00' % h).replace(tzinfo=tz)
    ok(que_toca(d(17), {}, False, '2026-12-21') is None, 'antes de las 6 PM, nada')
    ok(que_toca(d(19), {}, False, '2026-12-21') == 'convoca', 'desde las 6 PM, convoca')
    ok(que_toca(d(19), {'dia': '2026-12-22', 'convoco': True}, False, '2026-12-21') is None, 'una vez por día')
    ok(que_toca(d(21), {'dia': '2026-12-22', 'convoco': True}, False, '2026-12-21') == 'arranca', 'a las 9 PM, arranca')
    ok(que_toca(d(21), {}, False, '2026-12-21') is None, 'sin convocatoria no se avisa que arrancó')
    ok(que_toca(d(19), {}, True, '2026-12-21') is None, 'con evento de DRA ese día, nada')
    ok(que_toca(d(19, '2026-12-20'), {}, False, '2026-12-21') is None, 'antes de la apertura, nada')
    cal = [{'t': '2026-12-23T01:30:00Z', 'sv': 'DRA'}, {'t': '2026-12-22T20:00:00Z', 'sv': 'LKR'}]
    ok(evento_dra(cal, '2026-12-22', tz) and not evento_dra(cal, '2026-12-21', tz), 'el evento de DRA se cuenta en su día del este')
    with io.open(os.path.join(SCR, 'salas.js'), encoding='utf-8') as f:
        ok("CENTRAL = '%s'" % SALA in f.read(), 'la sala es la misma que CENTRAL de bot/salas.js')
    m = mensaje('convoca')
    ok(m['components'][0]['content'] == '<@&%s>' % ROL and m['allowed_mentions'] == {'roles': [ROL]}, 'la mención va afuera del recuadro y sólo suena ese rol')
    if mal:
        print('  🔴 cyphers: ' + ', '.join(mal))
        return 1
    print('  ✅ cyphers: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    return correr('--ciclo' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
