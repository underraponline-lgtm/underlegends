# -*- coding: utf-8 -*-
"""📌 QUIÉN PUBLICÓ CADA LLAVE, GUARDADO ANTES DE QUE BORREN EL MENSAJE (25/12/2026).

    python bot/publicadores.py              qué le falta, sin escribir
    python bot/publicadores.py --aplicar    lee hasta `POR_VUELTA` mensajes y escribe datos/publicadores_llaves.json (el ciclo, 2b8h3)
    python bot/publicadores.py --todas      lo mismo, sin tope (la primera vez, a mano)
    python bot/publicadores.py --todas --dias 120   y las de antes: cuanto más atrás, mejor se sabe el ritmo de cada uno (bot/frenado.py)
    python bot/publicadores.py --auto       el self-check, sin red

Dlx, 25/12/2026: «tienes que tener una auditoría bien estricta y detallista de las personas que ayudan en los eventos, a
todos, para que podamos ver el problema de raíz». La raíz: el sueldo del staff (bot/staff_lunes.py) sólo miraba el anuncio, y
en 36 de 76 eventos no hay un anuncio que diga quién organizó. En 28 de esos 36, la llave la publicó una cuenta de la Lista
con rol de organizador o staff en ese servidor: el dato estaba en Discord y nadie lo guardaba.

`{número: {id, n, u, bot, rol, msg}}`: la cuenta, su nombre visible, su usuario, si es un bot, QUÉ ROL TENÍA EN ESE SERVIDOR AL
LEERLO (`organizador`, `host`, `staff`, `jurado`, `dueño`; `null` = ya no está en el servidor) y el mensaje. Los roles se leen
del servidor y no de `datos/roles_discord.json`, que sólo guarda a la gente de la Lista. Borrado: `{borrado: 1}`, y no se pide
de nuevo. Sólo LEE de Discord. Si Discord falla, esa llave queda para la próxima vuelta: nunca se anota algo que no se vio.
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
for _p in (SCR, BASE, os.path.join(BASE, 'herramientas')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
SALIDA = os.path.join(BASE, 'datos', 'publicadores_llaves.json')
API = 'https://discord.com/api/v10'
DIAS = 35
POR_VUELTA = 12
MSG = re.compile(r'channels/(\d{15,22})/(\d{15,22})/(\d{15,22})')


def _json(p, defecto=None):
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def leer():
    """`{número: {…}}` guardado (sin el `_leeme`)."""
    return {k: v for k, v in (_json(SALIDA, {}) or {}).items() if isinstance(v, dict)}


def faltan(llaves, hechas, hoy, dias=DIAS):
    """Los números de las llaves de los últimos `dias` días sin publicador, de la más nueva a la más vieja. Pura."""
    out = []
    for n, L in llaves.items():
        try:
            dia = dt.date.fromisoformat(str((L or {}).get('dia')))
        except ValueError:
            continue
        if hoy - dt.timedelta(days=dias) <= dia and str(n) not in hechas and any(MSG.search(str(x)) for x in L.get('links') or []):
            out.append((dia, str(n)))
    return [n for _d, n in sorted(out, key=lambda x: (x[0], int(x[1]) if x[1].isdigit() else 0), reverse=True)]


class Discord:
    """`pedir(ruta)` → `(estado, json)`. Espera los 429 (cortos) y no insiste con lo demás."""

    def __init__(self, token):
        import requests
        self.s = requests.Session()
        self.s.headers.update({'Authorization': 'Bot ' + token, 'User-Agent': 'DiscordBot (https://underlegends.pages.dev, 1)'})

    def __call__(self, ruta):
        for _ in range(4):
            try:
                r = self.s.get(API + ruta, timeout=15)
            except Exception:                            # noqa: BLE001
                return 0, None
            if r.status_code == 429:
                espera = float((r.json() or {}).get('retry_after') or 1)
                if espera > 10:
                    return 429, None
                time.sleep(espera + 0.1)
                continue
            try:
                return r.status_code, r.json()
            except ValueError:
                return r.status_code, None
        return 429, None


def roles_en(pedir, gid, did, tipos):
    """Los roles que cuentan de esa cuenta en ese servidor, ordenados; `None` si ya no está; `False` si Discord no contestó.
    `tipos` es la memoria de la corrida: `{servidor: (dueño, {id de rol: tipo})}`."""
    from servidores_de import tipo_de_rol
    if gid not in tipos:
        e1, g = pedir('/guilds/' + gid)
        e2, rs = pedir('/guilds/%s/roles' % gid)
        if e1 != 200 or e2 != 200:
            return False
        tipos[gid] = (str(g.get('owner_id') or ''), {str(r['id']): tipo_de_rol(r.get('name'), int(r.get('permissions') or 0),
                      bool(r.get('managed') or (r.get('tags') or {}).get('bot_id'))) for r in rs if str(r['id']) != gid})
    dueno, de = tipos[gid]
    e, m = pedir('/guilds/%s/members/%s' % (gid, did))
    if e == 404:
        return None
    if e != 200:
        return False
    out = {de.get(str(x)) for x in m.get('roles') or []} - {None}
    return sorted(out | ({'dueño'} if did == dueno else set()))


def uno(L, pedir, tipos):
    """Quién publicó esa llave, o None si ahora no se pudo saber (la próxima vuelta)."""
    visto = False
    for link in L.get('links') or []:
        m = MSG.search(str(link))
        if not m:
            continue
        e, j = pedir('/channels/%s/messages/%s' % (m.group(2), m.group(3)))
        if e == 404:
            visto = True
            continue
        if e != 200 or not (j or {}).get('author'):
            return None
        a = j['author']
        bot = bool(a.get('bot') or j.get('webhook_id'))
        rol = [] if bot else roles_en(pedir, m.group(1), str(a['id']), tipos)
        if rol is False:
            return None
        return {'id': str(a['id']), 'n': str(a.get('global_name') or a.get('username') or '')[:60], 'u': str(a.get('username') or '')[:40],
                'bot': int(bot), 'rol': rol, 'msg': m.group(3)}
    return {'borrado': 1} if visto else None


def escribir(d):
    d = {'_leeme': 'Quién publicó cada llave, por número de evento, con los roles que tenía en ese servidor al leerlo. Lo escribe '
                   'bot/publicadores.py (ciclo, 2b8h3) y lo usa bot/staff_lunes.py.',
         **dict(sorted(d.items(), key=lambda x: (int(x[0]) if x[0].isdigit() else 0, x[0])))}
    p = SALIDA + '.tmp'
    with io.open(p, 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n' + ',\n'.join(' %s: %s' % (json.dumps(k, ensure_ascii=False), json.dumps(v, ensure_ascii=False)) for k, v in d.items()) + '\n}\n')
    os.replace(p, SALIDA)


def _self_check():
    mal = [0]

    def ok(c, q, extra=''):
        mal[0] += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, '' if c else '  %s' % (extra,)))
    g, c, a, b = '1' * 18, '2' * 18, '3' * 18, '4' * 18
    lk = lambda m: 'https://discord.com/channels/%s/%s/%s' % (g, c, m)
    hoy = dt.date(2026, 12, 25)
    ll = {'5': {'dia': '2026-12-20', 'links': [lk(a)]}, '6': {'dia': '2026-12-24', 'links': [lk(a)]}, '7': {'dia': '2026-11-01', 'links': [lk(a)]},
          '8': {'dia': '2026-12-24', 'links': []}, '9': {'dia': '2026-12-23', 'links': [lk(a)]}}
    ok(faltan(ll, {'9': {}}, hoy) == ['6', '5'], 'faltan las nuevas primero; ni las viejas, ni sin link, ni las que ya están', faltan(ll, {'9': {}}, hoy))
    ok(faltan(ll, {'9': {}}, hoy, 120) == ['6', '5', '7'], '`--dias`: también las viejas')
    base = {'/guilds/' + g: (200, {'owner_id': 'D'}), '/guilds/%s/roles' % g: (200, [
        {'id': '10', 'name': '𝐂𝐄𝐎', 'permissions': '8'}, {'id': '11', 'name': 'ORGANIZADOR︱•', 'permissions': '0'}, {'id': '12', 'name': 'VIP', 'permissions': '0'}]),
        '/channels/%s/messages/%s' % (c, a): (200, {'author': {'id': '77', 'username': 'x.', 'global_name': 'Equis'}}),
        '/channels/%s/messages/%s' % (c, b): (404, None),
        '/guilds/%s/members/77' % g: (200, {'roles': ['10', '11', '12']})}
    f = lambda extra: (lambda r: dict(base, **extra).get(r, (404, None)))
    r = uno({'links': [lk(b), lk(a)]}, f({}), {})
    ok(r == {'id': '77', 'n': 'Equis', 'u': 'x.', 'bot': 0, 'rol': ['organizador', 'staff'], 'msg': a}, 'del primer mensaje que sigue ahí, con sus roles '
       '(un «CEO» que administra es staff)', r)
    ok(uno({'links': [lk(b)]}, f({}), {}) == {'borrado': 1}, 'borrado: se anota y no se pide de nuevo')
    ok(uno({'links': [lk(a)]}, f({'/guilds/%s/members/77' % g: (404, None)}), {})['rol'] is None, 'ya no está en el servidor: sin rol conocido')
    ok(uno({'links': [lk(a)]}, f({'/guilds/%s/members/77' % g: (500, None)}), {}) is None
       and uno({'links': [lk(a)]}, f({'/channels/%s/messages/%s' % (c, a): (403, None)}), {}) is None, 'si Discord falla, no se inventa: la próxima vuelta')
    ok(uno({'links': [lk(a)]}, f({'/channels/%s/messages/%s' % (c, a): (200, {'author': {'id': '88', 'username': 'B', 'bot': True}})}), {})['bot'] == 1, 'un bot se dice')
    ok(uno({'links': [lk(a)]}, f({'/guilds/' + g: (200, {'owner_id': '77'}), '/guilds/%s/members/77' % g: (200, {'roles': []})}), {})['rol'] == ['dueño'],
       'el dueño del servidor')
    print('   %s publicadores.py' % ('🔴 %d mal' % mal[0] if mal[0] else '✅ todo bien'))
    return mal[0]


def main():
    import zoneinfo
    hoy = dt.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date()
    llaves, d = _json(os.path.join(BASE, 'datos', 'llaves_t1.json'), {}) or {}, leer()
    dias = int(sys.argv[sys.argv.index('--dias') + 1]) if '--dias' in sys.argv else DIAS
    ns = faltan(llaves, d, hoy, dias)
    if '--aplicar' not in sys.argv and '--todas' not in sys.argv:
        print('📌 publicadores: %d guardados, faltan %d' % (len(d), len(ns)))
        return 0
    if '--todas' not in sys.argv:
        ns = ns[:POR_VUELTA]
    if not ns:
        return 0
    from subir_cartas import env
    pedir, tipos, n0 = Discord(env('DISCORD_TOKEN')), {}, len(d)
    for n in ns:
        r = uno(llaves[n], pedir, tipos)
        if r:
            d[n] = r
            if len(d) % 10 == 0:
                escribir(d)                              # `--todas` tarda minutos: que un corte no tire lo leído
    if len(d) > n0:
        escribir(d)
    print('📌 quién publicó cada llave: %d nuevos, %d sin contestar' % (len(d) - n0, len(ns) - (len(d) - n0)))
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit((1 if _self_check() else 0) if '--auto' in sys.argv else main())
