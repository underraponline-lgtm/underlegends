# -*- coding: utf-8 -*-
"""🐉 QUIEN YA ESTÁ VERIFICADO EN DRA SE TIENE QUE VER VERIFICADO (27/12/2026).

    python bot/apodo_dragon.py              a quién le cambiaría el apodo: sólo lee
    python bot/apodo_dragon.py --ciclo      lo cambia, de a `TOPE`
    python bot/apodo_dragon.py --auto       el self-check, sin red

Dlx, con el segundo ticket en dos días: «hay muchas personas que tienen problema». Medido en el registro de DRA, del 19 al
27/12: quien se verificó en el panel de #verificate-aqui quedó con «🐉 | AKA»; quien se verificó en la página, a quien
verificó el ciclo (`autoverificar.py`) y quien salió y volvió a entrar quedaron con «👤 | AKA», el apodo que Koya le pone a
todo el que entra. Con el rol puesto y el apodo de sin verificar: los dos del ticket creían que no había funcionado, y a
uno el staff le contestó «aún no te has verificado».

El Worker ya lo pone al verificarse (`VD.apodoDragon()`). Esto es para los otros dos casos, y para cuando Koya llega después.

⚠️ SÓLO EL APODO DE KOYA, TAL CUAL («👤 | AKA»): cualquier otro lo eligió alguien (`/apodo`, el staff) y no se toca.
⚠️ SÓLO QUIEN ENTRÓ HACE MENOS DE `DIAS`: Carl-bot le da el Miembro a todos a los 21 días, sin verificarse, y esos 2.000 con
«👤» están bien como están. Quien vuelve a entrar tiene fecha de entrada nueva, así que también cae acá.
"""
import datetime as dt
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

DIAS = 10
TOPE = 15
ENTRA, SALE = '👤 | ', '🐉 | '
RAZON = 'Liga Global: ya esta verificado, el apodo lo dice'


def nuevo(m, rol, ahora):
    """El apodo que le toca a ese miembro de Discord, o '' si no hay que tocarlo"""
    u = m.get('user') or {}
    nick = m.get('nick') or ''
    if u.get('bot') or rol not in (m.get('roles') or []) or not nick.startswith(ENTRA):
        return ''
    try:
        entro = dt.datetime.fromisoformat(str(m.get('joined_at')).replace('Z', '+00:00'))
    except ValueError:
        return ''
    if ahora - entro > dt.timedelta(days=DIAS):
        return ''
    aka = nick[len(ENTRA):].strip()
    return (SALE + aka)[:32] if aka else ''


def correr(aplicar):
    import time

    import requests
    import fotos as F
    import verificados as VER
    api, g = 'https://discord.com/api/v10', VER.GUILD_DRA
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json',
                      'X-Audit-Log-Reason': RAZON})
    ahora, van, after = dt.datetime.now(dt.timezone.utc), [], '0'
    while True:
        r = s.get('%s/guilds/%s/members' % (api, g), params={'limit': 1000, 'after': after}, timeout=60)
        if r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 1)) + 0.5)
            continue
        if not r.ok:
            print('   ⚠️ apodo de verificado: Discord contestó %s a la lista de miembros' % r.status_code)
            return 1
        ms = r.json()
        van += [(m['user']['id'], m['nick'], nuevo(m, VER.ROL_MIEMBRO, ahora)) for m in ms if nuevo(m, VER.ROL_MIEMBRO, ahora)]
        if len(ms) < 1000:
            break
        after = ms[-1]['user']['id']
    hechos = 0
    for did, antes, queda in van[:TOPE]:
        if not aplicar:
            print('   %s → %s' % (antes, queda))
            continue
        r = s.patch('%s/guilds/%s/members/%s' % (api, g, did), json={'nick': queda}, timeout=30)
        if r.status_code == 429:
            break                      # queda para la vuelta siguiente
        hechos += 1 if r.ok else 0
    print('   🐉 apodo de verificado: %d por cambiar%s' % (len(van), ', %d cambiados' % hechos if aplicar else ' (no escribo)'))
    return 0


def _auto():
    ahora = dt.datetime(2026, 12, 27, 7, tzinfo=dt.timezone.utc)
    def m(nick, dias=0, roles=('R',), bot=False):
        return {'nick': nick, 'roles': list(roles), 'user': {'id': '1', 'bot': bot},
                'joined_at': (ahora - dt.timedelta(days=dias)).isoformat()}
    casos = [(m('👤 | Leitan'), '🐉 | Leitan'), (m('👤 | Leitan', 9), '🐉 | Leitan'),
             (m('👤 | Diego', 21), ''),            # el Miembro de Carl-bot a los 21 días: no se verificó
             (m('👤 | Nadie', roles=()), ''),      # sin el rol
             (m('#46 | Agustín'), ''), (m('🐉 | Nox'), ''), (m(None), ''), (m('👤 | '), ''),
             (m('👤 | Koya', bot=True), ''), (m('👤 | ' + 'x' * 40), ('🐉 | ' + 'x' * 40)[:32])]
    mal = [(c, e, nuevo(c, 'R', ahora)) for c, e in casos if nuevo(c, 'R', ahora) != e]
    for x in mal:
        print('🔴', x)
    print('apodo_dragon: %d de %d bien' % (len(casos) - len(mal), len(casos)))
    return 1 if mal else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_auto())
    sys.exit(correr('--ciclo' in sys.argv))
