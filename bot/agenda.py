# -*- coding: utf-8 -*-
"""📅 LO AGENDADO CON /agendar, COMO UN ANUNCIO MÁS.

    python bot/agenda.py            lo que hay agendado, sin escribir nada
    python bot/agenda.py --aplicar  y lo deja en datos/agenda.json (lo corre el ciclo)
    python bot/agenda.py --auto     el self-check, sin red ni archivos

Dlx, 12/10/2026, a las ideas para que haya eventos anunciados con tiempo (*«la mayoría de servidores anuncian eventos
instantáneos… casi no hay muchos futuros»*): *«5. … D»*. El staff de un servidor escribe `/agendar` con el día, la
hora y el país de esa hora; el Worker lo guarda en el objeto (`agendar()` de `bot/avisos.js`) y esto lo trae.

🔑 SE VUELVE UN ANUNCIO, NO UNA COSA APARTE. `como_anuncios()` lo convierte en la misma forma que `datos/anuncios.json`,
con la hora como la marca de Discord (`<t:…:F>`), que `cuando.momento()` lee exacta. Así el calendario, el «suele
jugar», el premio por anunciar con tiempo (`multiplicadores.con_tiempo()`) y el cruce con su llave (`llaves_web.cruzar()`)
lo tratan igual que a un anuncio, sin una regla nueva en cada uno.

📅 Y DESDE EL 26/12/2026, LOS EVENTOS PROGRAMADOS DE CADA DISCORD (Dlx: «dale hazlo»): Cypherhood creó ahí su batalla de
Navidad y no la publicó en ningún canal. Los lee el vigía (`bot/programados.js`), viajan en la misma respuesta
(`programados`) y son un anuncio más, salvo los duelos («KYSS vs SIETEPO»): no hay a qué anotarse ni llave que cruzar, así
que van sólo al calendario (`duelos()`).

⚠️ Y EL ANUNCIO DE VERDAD GANA: si el servidor después lo anuncia en su canal —el mismo servidor, a ±3 horas, con una
palabra propia del nombre en común—, lo agendado no se duplica.
"""
import datetime as dt
import io
import json
import os
import re
import sys
import clave_ciclo as CC  # noqa: E402  la clave del ciclo, en un solo lugar

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

SALIDA = os.path.join(BASE, 'datos', 'agenda.json')
WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
#: a cuántas horas de un anuncio de verdad del mismo servidor, lo agendado es el mismo evento
MISMO_H = 3
_GENERICAS = {'vol', 'volumen', 'fecha', 'edicion', 'copa', 'torneo', 'evento', 'batalla', 'batallas', 'liga', 'free',
              'freestyle', 'rap', 'gran', 'final', 'the', 'del', 'los', 'las'}


def _iso(ms):
    return dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).replace(tzinfo=None).strftime('%Y-%m-%dT%H:%M:%S')


def _palabras(s):
    import unicodedata
    t = unicodedata.normalize('NFKD', str(s or '').lower())
    t = ''.join(c for c in t if not unicodedata.combining(c))
    return {w for w in re.findall(r'[a-z0-9]+', t) if len(w) >= 4 and w not in _GENERICAS}


def _ini(x):
    import cuando as CU
    try:
        return dt.datetime.fromisoformat(str(CU.momento(x) or '')[:19])
    except ValueError:
        return None


def como_anuncios(anuncios=None, agenda=None):
    """Lo agendado, como anuncios (`datos/anuncios.json`), sin lo que ya anunció el servidor de verdad."""
    if agenda is None:
        _d = leer()
        agenda = (_d.get('agenda') or []) + [p for p in _d.get('programados') or [] if not p.get('duelo')]
    reales = []
    for x in anuncios or []:
        if x.get('agenda'):
            continue
        t = _ini(x)
        if t:
            reales.append((x.get('servidor'), t, _palabras(x.get('nombre')), str(x.get('nombre') or '').strip().lower()))
    try:
        import tiers as TI
        rec4 = TI.reconocidos()                          # 🚪 lo agendado en un servidor en Tier 4 no va al calendario
    except Exception:                                    # noqa: BLE001
        rec4 = set()
    out = []
    for a in agenda:
        if a.get('sv') in rec4:
            continue
        # 📅 el del Discord del servidor (`ev`) y el de /agendar pueden ser el mismo: queda el primero
        if a.get('ev') and any(x.get('sv') == a['sv'] and x is not a and not x.get('ev') and abs(x['ini'] - a['ini']) <= MISMO_H * 3600000
                               and _palabras(x['nombre']) & _palabras(a['nombre']) for x in agenda):
            continue
        ini = dt.datetime.fromtimestamp(a['ini'] / 1000, dt.timezone.utc).replace(tzinfo=None)
        pa, na = _palabras(a['nombre']), a['nombre'].strip().lower()
        if any(sv == a['sv'] and abs((t - ini).total_seconds()) <= MISMO_H * 3600 and (n == na or (pa & p))
               for sv, t, p, n in reales):
            continue
        out.append({'nombre': a['nombre'], 'servidor': a['sv'], 'canal': '', 'msg_id': str(a['id']) if a.get('ev') else 'ag-%s' % a['id'],
                    'cuando': _iso(a['t']), 'guild_id': a.get('g') or '', 'canal_id': '', 'organizador': a.get('org') or '',
                    'horario': '<t:%d:F>' % (a['ini'] // 1000), 'modalidad': a.get('formato') or '', 'fecha': '',
                    'premios': '', 'rango': '', 'cupos_texto': '', 'agenda': True})
        if a.get('ev'):
            out[-1]['enlace'] = enlace(a)
    return out


def enlace(a):
    """El enlace a un evento programado de Discord."""
    return 'https://discord.com/events/%s/%s' % (a.get('g'), a.get('ev'))


def duelos(ahora_ms=None, programados=None):
    """⚔️ Los duelos por venir que cada servidor programó en su Discord: `[{nombre, sv, ini, link}]`, para el calendario. El
    que ya pasó sale solo: no deja una llave que mostrar."""
    ahora_ms = dt.datetime.now(dt.timezone.utc).timestamp() * 1000 if ahora_ms is None else ahora_ms
    programados = (leer().get('programados') or []) if programados is None else programados
    try:
        import tiers as TI
        rec4 = TI.reconocidos()
    except Exception:                                    # noqa: BLE001
        rec4 = set()
    return [{'nombre': p['nombre'], 'sv': p['sv'], 'ini': _iso(p['ini']), 'link': enlace(p)} for p in programados
            if p.get('duelo') and p['ini'] > ahora_ms and p['sv'] not in rec4]


def con_hora_dicha(anuncios, horas, previos=None):
    """⏰ La hora que contestó el organizador (`¿A qué hora empieza?`, bot/hora.js), puesta en su anuncio como la marca de
    Discord: de ahí en más es un anuncio con hora para todos. Devuelve cuántos.

    ⚠️ EL ANUNCIO GANA: si dice una hora que se lee, ésa vale. `horas`: `[{ev, ini, rep}]` de `/avisos/agenda-ciclo`, o
    `None` si no contestó, y entonces quedan las que ya estaban (`previos`, los de `datos/anuncios.json`)."""
    import cuando as CU
    por = {str(a.get('msg_id')): a.get('hora_dicha') for a in previos or [] if a.get('hora_dicha')} if horas is None else {}
    for h in horas or []:
        for k in (h.get('ev'), h.get('rep')):
            if k and h.get('ini'):
                por[str(k)] = int(h['ini'])
    n = 0
    for a in anuncios:
        ini = por.get(str(a.get('msg_id') or ''))
        if ini and not CU.momento(a):
            a['horario'], a['hora_dicha'] = '<t:%d:F>' % (ini // 1000), ini
            n += 1
    return n


def traer(tok):
    """`/avisos/agenda-ciclo`: `{agenda, horas}`, o `{}` si no contestó."""
    import requests
    try:
        r = requests.get(WORKER + '/avisos/agenda-ciclo', headers={'x-lg-ciclo': CC.clave(tok)}, timeout=30)
        return (r.json() or {}) if r.ok else {}
    except (OSError, ValueError) as e:
        print('   ⚠️ la agenda no contestó (%s)' % str(e)[:60])
        return {}


def leer(ruta=None):
    try:
        with io.open(ruta or SALIDA, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def correr(aplicar=False):
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('   ⚠️ sin DISCORD_TOKEN: no traigo la agenda')
        return 0
    todo = traer(tok)
    ag = todo.get('agenda')
    if ag is None:
        print('   ⚠️ la agenda no contestó')
        return 0
    # sin quién lo agendó: el repo es público
    ag = [{k2: v for k2, v in a.items() if k2 != 'quien'} for a in ag]
    # sin contestar (un Worker de antes) quedan los que ya estaban
    pr = todo.get('programados')
    pr = (leer().get('programados') or []) if pr is None else pr
    ahora = dt.datetime.now(dt.timezone.utc).timestamp() * 1000
    print('   📅 %d agendado(s) y %d evento(s) de su Discord, %d por venir'
          % (len(ag), len(pr), sum(1 for a in ag + pr if a['ini'] > ahora)))
    for a in ag + pr:
        if a['ini'] > ahora:
            print('      %-5s %-30s %s' % (a['sv'], a['nombre'][:30], _iso(a['ini'])))
    if aplicar:
        with io.open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
            json.dump({'_leeme': 'Lo agendado con /agendar (bot/agenda.py): cada evento con su hora en ms UTC (`ini`) y '
                                 'cuándo se agendó (`t`). Se vuelve un anuncio más con `como_anuncios()`. `programados`: los eventos que '
                                 'cada servidor creó en su Discord (bot/programados.js).',
                       'agenda': ag, 'programados': pr}, f, ensure_ascii=False, indent=1)
            f.write('\n')
    return 0


def _self_check():
    print('\n══ LA AGENDA ══\n')
    mal = 0

    def ok(c, q, extra=''):
        nonlocal mal
        mal += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, ('  ' + extra) if extra and not c else ''))
    t0 = int(dt.datetime(2026, 10, 12, 20, tzinfo=dt.timezone.utc).timestamp() * 1000)
    ini = int(dt.datetime(2026, 10, 18, 23, tzinfo=dt.timezone.utc).timestamp() * 1000)
    ag = [{'id': 1, 'sv': 'SR', 'g': '1', 'nombre': 'Copa Serpiente 3', 'ini': ini, 'formato': '1vs1', 't': t0},
          {'id': 2, 'sv': 'FFA', 'g': '2', 'nombre': 'La Previa', 'ini': ini, 'formato': '', 't': t0}]
    an = como_anuncios([], ag)
    import cuando as CU
    ok(len(an) == 2 and CU.momento(an[0]) == '2026-10-18T23:00:00' and an[0]['agenda'] and an[0]['modalidad'] == '1vs1',
       'lo agendado es un anuncio, con su hora exacta (la marca de Discord)', str(an[:1]))
    real = [{'nombre': 'COPA SERPIENTE 3 🐍', 'servidor': 'SR', 'cuando': '2026-10-17T20:00:00', 'horario': '<t:%d:F>' % (ini // 1000 + 3600)}]
    an2 = como_anuncios(real, ag)
    ok([x['nombre'] for x in an2] == ['La Previa'], 'si el servidor lo anuncia de verdad, lo agendado no se duplica')
    # 📅 los eventos programados del Discord de cada servidor (bot/programados.js)
    pr = [{'id': '901', 'ev': '801', 'sv': 'CH', 'g': '9', 'nombre': 'NAVIDAD FREESTYLE RAP BATTLE 2026', 'ini': ini, 'duelo': 0, 't': t0},
          {'id': '902', 'ev': '802', 'sv': 'SR', 'g': '1', 'nombre': 'COPA SERPIENTE 3', 'ini': ini + 600000, 'duelo': 0, 't': t0},
          {'id': '903', 'ev': '803', 'sv': 'SR', 'g': '1', 'nombre': 'KYSS vs SIETEPO', 'ini': ini, 'duelo': 1, 't': t0}]
    an3 = como_anuncios([], ag + pr[:2])
    ok([(x['nombre'], x['msg_id'], x.get('enlace')) for x in an3[2:]] == [('NAVIDAD FREESTYLE RAP BATTLE 2026', '901', 'https://discord.com/events/9/801')],
       'el evento programado es un anuncio, con su enlace; si ya estaba con /agendar, no se duplica', str(an3))
    ok(como_anuncios([{'nombre': 'La Navidad Freestyle', 'servidor': 'CH', 'cuando': '2026-10-17T20:00:00', 'horario': '<t:%d:F>' % (ini // 1000)}], pr[:1]) == [],
       'y si el servidor lo anuncia en un canal, tampoco')
    ok([d['nombre'] for d in duelos(ini - 1, pr)] == ['KYSS vs SIETEPO'] and duelos(ini + 1, pr) == [],
       'un duelo va aparte, sólo mientras no pasó')
    otro = [{'nombre': 'COPA SERPIENTE 3', 'servidor': 'FFA', 'cuando': '2026-10-17T20:00:00', 'horario': '<t:%d:F>' % (ini // 1000)}]
    ok(len(como_anuncios(otro, ag)) == 2, 'el mismo nombre en otro servidor es otro evento')
    import multiplicadores as MU
    pub = dt.datetime.fromisoformat(an[0]['cuando'])
    ok((dt.datetime.fromisoformat(CU.momento(an[0])) - pub).total_seconds() >= MU.DESTACADO_H * 3600,
       'agendado seis días antes: cuenta como anunciado con tiempo')
    # ⏰ la hora que contestó el organizador
    def _an(i, h=''):
        return {'msg_id': i, 'nombre': 'X', 'servidor': 'FFA', 'cuando': '2026-12-26T20:00:00', 'horario': h, 'fecha': ''}
    xs = [_an('1'), _an('2', 'EN 30 MINUTOS'), _an('3', 'cuando se llene'), _an('4')]
    n = con_hora_dicha(xs, [{'ev': '1', 'ini': ini, 'rep': ''}, {'ev': '2', 'ini': ini, 'rep': ''}, {'ev': '9', 'ini': ini, 'rep': '3'}])
    ok(n == 2 and CU.momento(xs[0]) == '2026-10-18T23:00:00' and CU.momento(xs[2]) == '2026-10-18T23:00:00' and not CU.momento(xs[3]),
       'la hora contestada entra en su anuncio, también en el que se volvió a publicar', str(xs))
    ok(CU.momento(xs[1]) == '2026-12-26T20:30:00', 'si el anuncio dice una hora que se lee, vale la del anuncio', str(xs[1]))
    ys = [_an('1'), _an('4')]
    ok(con_hora_dicha(ys, None, xs) == 1 and CU.momento(ys[0]) == '2026-10-18T23:00:00' and con_hora_dicha([_an('1')], [], xs) == 0,
       'si el objeto no contesta quedan las de antes; si contesta que no hay, no')
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    sys.exit(correr(aplicar='--aplicar' in sys.argv))
