# -*- coding: utf-8 -*-
"""🌐 EL STAFF DE LA PÁGINA, DEL LADO DEL CICLO (29/11/2026). Lo que se ve y se cuenta vive en bot/staff_web.js.

    python bot/staff_web.py --ver       quiénes y cuántas preguntas (no escribe nada)
    python bot/staff_web.py --subir     se lo pasa al objeto (con la clave del ciclo)
    python bot/staff_web.py --ciclo     lo del ciclo: --subir una vez por día (desde las 12 PM ET)
    python bot/staff_web.py --hilo      el hilo STAFF WEB en reportes del staff (una vez)
    python bot/staff_web.py --auto      el self-check, sin red

· QUIÉNES: los miembros de DRA con el rol 🌐﹒Staff Web (`ROL`). Los IDs van al objeto, nunca al repo ni al log.
· LAS PREGUNTAS de las pruebas de ULAYA (Dlx: «que ULAYA se haga la tonta y diga "¿quién ganó?"; ULAYA sabe realmente
  quién ganó»): cada batalla de las llaves de la temporada con ganador, como `{k, a, b, ok, ev, ll}`. El orden de los dos
  nombres se mezcla para que «el primero» no sea siempre el bueno.
"""
import io
import json
import os
import random
import re
import sys
import time

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
DC = 'https://discord.com/api/v10'
GUILD_DRA = '841017460341604382'
ROL = '1576498304693440562'
MARCA = os.path.join(RAIZ, 'datos', 'staff_web_dia.json')
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]{2}')


def _limpio(n):
    return re.sub(r'\s+', ' ', _BANDERA.sub('', str(n or ''))).strip()


def banco(llaves, rnd=None):
    """Las batallas con ganador de las llaves: `[{k, a, b, ok, ev, ll}]` (`ok`: 0 si ganó `a`, 1 si ganó `b`). Pura."""
    rnd = rnd or random.Random(7)
    out = []
    for k, ll in sorted((llaves or {}).items(), key=lambda kv: str((kv[1] or {}).get('dia') or '')):
        if not str(k).isdigit():
            continue
        ev = str((ll or {}).get('nombre') or 'un evento').strip()[:60]
        for r in (ll or {}).get('rondas') or []:
            for j, bat in enumerate(r.get('b') or []):
                if not isinstance(bat, list) or len(bat) < 2 or not isinstance(bat[0], list) or len(bat[0]) != 2:
                    continue
                a, b, g = _limpio(bat[0][0]), _limpio(bat[0][1]), _limpio(bat[1])
                if not (a and b and g) or g not in (a, b) or a == b:
                    continue
                if rnd.random() < 0.5:
                    a, b = b, a
                out.append({'k': '%s-%s-%d' % (k, re.sub(r'\W', '', str(r.get('r') or ''))[:6], j), 'a': a, 'b': b,
                            'ok': 0 if g == a else 1, 'ev': ev, 'll': int(k)})
    return out[-400:]


def miembros():
    """Los de DRA con el rol Staff Web: `[{id, n}]`."""
    import requests
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        raise SystemExit('sin DISCORD_TOKEN')
    s = requests.Session()
    s.headers['Authorization'] = 'Bot ' + tok
    out, after = [], '0'
    while True:
        for _ in range(5):
            r = s.get('%s/guilds/%s/members' % (DC, GUILD_DRA), params={'limit': 1000, 'after': after}, timeout=40)
            if r.status_code == 429:
                time.sleep(float(r.json().get('retry_after', 1)) + .3)
                continue
            break
        if r.status_code != 200:
            raise SystemExit('no pude listar miembros: %s' % r.status_code)
        lote = r.json()
        if not lote:
            break
        for m in lote:
            u = m.get('user') or {}
            if ROL in (m.get('roles') or []) and not u.get('bot'):
                out.append({'id': u['id'], 'n': m.get('nick') or u.get('global_name') or u.get('username') or ''})
        after = lote[-1]['user']['id']
        if len(lote) < 1000:
            break
    return out


def _pedir(cuerpo):
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    r = requests.post(WORKER + '/staffweb', data=json.dumps(cuerpo, ensure_ascii=False).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=60)
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {'error': r.content.decode('utf-8', 'replace')[:120]}


def subir(ver=False):
    L = json.load(io.open(os.path.join(RAIZ, 'datos', 'llaves_t1.json'), encoding='utf-8'))
    b = banco(L)
    ms = miembros()
    print('   🌐 staff de la página: %d con el rol, %d preguntas' % (len(ms), len(b)))
    if ver:
        return 0
    st, r = _pedir({'accion': 'ciclo', 'miembros': ms, 'banco': b})
    print('      %s %s' % ('✅' if st == 200 and r.get('ok') else '🔴', st))
    return 0 if st == 200 else 1


def ciclo():
    import datetime
    import zoneinfo
    hoy = datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York'))
    try:
        dia = json.load(io.open(MARCA, encoding='utf-8')).get('dia')
    except Exception:
        dia = None
    if dia == hoy.strftime('%Y-%m-%d') or hoy.hour < 12:
        print('   🌐 staff de la página: ya se subió hoy')
        return 0
    r = subir()
    if r == 0:
        with io.open(MARCA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump({'_leeme': 'El día en que bot/staff_web.py subió quiénes son y las preguntas (una vez por día).',
                       'dia': hoy.strftime('%Y-%m-%d')}, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return r


def _self_check():
    fallas = []
    L = {'7': {'nombre': 'COPA', 'dia': '2026-11-01', 'rondas': [{'r': 'Final', 'b': [[['Uno🇦🇷', 'Dos'], 'Uno🇦🇷', '']]},
                                                                  {'r': 'Semis', 'b': [[['A', 'B'], '', 'sin ganador']]}]}, 'x': {}}
    b = banco(L, random.Random(1))
    if len(b) != 1:
        fallas.append('una batalla con ganador, y la sin ganador no')
    elif [b[0]['a'], b[0]['b']][b[0]['ok']] != 'Uno' or b[0]['ll'] != 7 or '🇦🇷' in b[0]['a'] + b[0]['b']:
        fallas.append('la buena es la del ganador, sin la bandera')
    js = io.open(os.path.join(AQUI, 'staff_web.js'), encoding='utf-8').read()
    if "export const ROL = '%s'" % ROL not in js:
        fallas.append('el mismo rol que bot/staff_web.js')
    for f in fallas:
        print('  🔴 ' + f)
    print('  %s staff_web.py: %d fallas' % ('🔴' if fallas else '✅', len(fallas)))
    return 1 if fallas else 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return _self_check()
    if '--ver' in a:
        return subir(ver=True)
    if '--subir' in a:
        return subir()
    if '--ciclo' in a:
        return ciclo()
    if '--hilo' in a:
        st, r = _pedir({'accion': 'hilo'})
        print('   %s %s %s' % ('✅' if st == 200 and r.get('ok') else '🔴', st, r.get('hilo') or r.get('error')))
        return 0 if st == 200 else 1
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
