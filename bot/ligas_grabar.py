# -*- coding: utf-8 -*-
"""🎙️🏟️ A QUÉ LIGAS SE LES GRABAN LAS BATALLAS: la regla, en un solo lugar (Dlx, 19/12/2026: *«tampoco queremos gastar nuestros
recursos en ligas que no se completan… es más fácil si empezamos con ligas pequeñas para que los demás vean lo que ofrecemos…
porque hace todo automatizado, ¿no?»*).

    python bot/ligas_grabar.py            quién entra hoy, quién no y por qué (no escribe nada)
    python bot/ligas_grabar.py --aplicar  y lo deja en datos/ligas_grabar.json (lo corre el ciclo, después de las ligas)
    python bot/ligas_grabar.py --auto     el self-check, sin red

UNA LIGA SE GRABA SÓLO SI CUMPLE LAS CUATRO:
    1. su SERVIDOR terminó una temporada con campeón (`ligas.campeones()`: lo que contestó Dlx o lo que anunció el servidor).
       Se mira el servidor y no la liga: la de hoy casi siempre es nueva, y quien la organiza es el que ya terminó otra
    2. jugó hace `DIAS_VIVA` días o menos. Si se para, se apaga sola; si vuelve, se prende sola
    3. su servidor no está en `esperan` (Dlx, 19/12/2026: «SnakeRap y Freestyle Zone pueden esperar»)
    4. 🔘 su INTERRUPTOR está en true (`datos/ligas_interruptores.json`). Todo arranca APAGADO: sin línea, no se graba

⚠️ `vence` ES DE LA FECHA DE SU ÚLTIMA BATALLA, no de hoy: el grabador lo mira también (`grabador/ligas.js`), así que si el
ciclo se cae una semana una liga parada no se sigue grabando. Y por eso el archivo no cambia todos los días.

⚠️ EL GRABADOR LEE ESTE ARCHIVO DEL REPO PÚBLICO cada 10 minutos (no importa nada de bot/: Railway despliega sólo grabador/).
Prender o apagar una liga es cambiar el interruptor y esperar al ciclo: no hace falta reiniciar Railway ni cortar lo que graba.
"""
import datetime as dt
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass
import ligas as L  # noqa: E402

SALIDA = os.path.join(BASE, 'datos', 'ligas_grabar.json')
INTERRUPTORES = os.path.join(BASE, 'datos', 'ligas_interruptores.json')
#: cuántos días sin batallas aguanta una liga antes de apagarse sola
DIAS_VIVA = 10
#: 🎚️ los rounds de cada liga, en orden: `[modo, nombre]`. Es lo que publicó cada una (Ceuta, «FORMATO» del 15/11/2026; FMS
#: Argentina de LKR, «FORMATO DE LA FMS ARGENTINA» del 02/12; la Champions no lo publicó, pero sus batallas se juegan igual).
#: Cada round es un beat: `grabador/ligas.js` los cuenta con los mensajes del bot de música. Sin formato, van numerados
TIPICO = [['random', 'Random'], ['minuto', 'Minuto 1'], ['minuto', 'Minuto 2'], ['deluxe', 'Deluxe 4x4']]
FORMATOS = {'lkr-champions-league': TIPICO, 'lkr-fms-argentina': TIPICO, 'ceu-fms-ceuta': TIPICO}
#: 🔊 la sala que no está en la categoría de la liga y `ligas.py` no encuentra (la de Ceuta vive con las voces del servidor)
VOZ = {'ceu-fms-ceuta': '1518669380932603955'}
#: la gente que se busca en la llamada: quienes jugaron esta temporada, con su cuenta
GENTE_MAX = 40


def _json(ruta, si_no):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return si_no


def _cuentas(sv):
    """`nombre -> id de Discord` ('' si no se sabe), con el nombre que cada uno usa EN ese servidor."""
    ids = {}
    for p in _json(os.path.join(BASE, 'datos', 'padron.json'), []) or []:
        if p.get('discord_id') and p.get('raw'):
            ids.setdefault(p['raw'], str(p['discord_id']))
    r = L._de_servidor(sv, L._resolvedor_de(), L.por_servidor())
    return lambda n: ids.get(r(n), '')


def decidir(lid, x, terminaron, interruptores, hoy):
    """`(entra, por)` de una liga. Pura. `terminaron`: {sv: cuántas temporadas con campeón}; `hoy`: date."""
    sv = x.get('sv') or ''
    ult = L.ultima([b for b in x.get('batallas') or [] if b[1]])
    dias = (hoy - dt.date.fromisoformat(ult[:10])).days if ult else None
    if not terminaron.get(sv):
        return False, 'su servidor todavía no terminó ninguna temporada con campeón'
    if x.get('cerrada'):
        return False, 'sus canales ya no están'
    if dias is None or dias > DIAS_VIVA:
        return False, 'parada: ' + ('sin batallas' if dias is None else 'hace %d días que no juega' % dias)
    if sv in (interruptores.get('esperan') or []):
        return False, '%s espera: lo dijo Dlx' % sv
    if (interruptores.get('ligas') or {}).get(lid) is not True:
        return False, 'cumple la regla, pero su interruptor está apagado'
    return True, 'su servidor terminó %d, última batalla hace %d días' % (terminaron[sv], dias)


def armar(d=None, interruptores=None, hoy=None, campeones=None, cuentas=_cuentas):
    """`{ligas: [...], afuera: {liga: por}}`."""
    d = L.leer() if d is None else d
    inter = _json(INTERRUPTORES, {}) if interruptores is None else interruptores
    hoy = hoy or (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=5)).date()
    term = {}
    for c in (L.campeones(d=d, desde='') if campeones is None else campeones):
        term[c['sv']] = term.get(c['sv'], 0) + 1
    vig = {v['id']: v for v in d.get('vigia') or []}
    todas = {(t['sv'], t['n']): t for t in d.get('todas') or []}
    entran, afuera = [], {}
    for lid, x in sorted((d.get('ligas') or {}).items()):
        si, por = decidir(lid, x, term, inter, hoy)
        v, t = vig.get(lid) or {}, todas.get((x.get('sv'), x.get('n'))) or {}
        voz = VOZ.get(lid) or v.get('voz') or ''
        if si and not voz:
            si, por = False, 'cumple, pero no se sabe cuál es su sala de voz (`VOZ`)'
        if not si:
            afuera[lid] = por
            continue
        temps = L.temporadas(x.get('batallas') or [], L.cierres_de(lid, x))
        bats = temps[-1]['bats'] if temps else []
        cta, gente = cuentas(x['sv']), {}
        for b in sorted(bats, key=lambda b: b[1], reverse=True):
            for n in (b[3], b[4]):
                if n and L.clave(n) not in gente and len(gente) < GENTE_MAX:
                    gente[L.clave(n)] = [n, cta(n)]
        ult = L.ultima(x['batallas'])
        entran.append({'id': lid, 'n': x.get('n') or lid, 'sv': x['sv'], 'g': v.get('g') or t.get('g') or '', 'voz': voz,
                       'vis': v.get('vis') or '', 'ver': v.get('ver') or t.get('ver') or '', 'beat': v.get('beat') or '',
                       'rounds': FORMATOS.get(lid) or [], 'gente': gente, 'ult': ult[:10],
                       'vence': (dt.date.fromisoformat(ult[:10]) + dt.timedelta(days=DIAS_VIVA)).isoformat()})
    return {'ligas': entran, 'afuera': afuera}


_LEEME = ('A qué ligas les graba ULAYA sus batallas. Lo arma bot/ligas_grabar.py en cada corrida (la regla y por qué viven ahí) y lo lee '
          'grabador/ligas.js. No se edita a mano: para prender o apagar una liga, datos/ligas_interruptores.json.')


def aplicar(r, ruta=SALIDA):
    """Escribe sólo si cambió qué ligas entran o algo suyo. `True` si escribió."""
    nuevo = {'_leeme': _LEEME, 'ligas': r['ligas']}
    if _json(ruta, None) == nuevo:
        return False
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(nuevo, f, ensure_ascii=False, indent=1)
        f.write('\n')
    return True


def _auto():
    mal = []

    def ok(si, que):
        print(('  ✅ ' if si else '  ❌ ') + que)
        if not si:
            mal.append(que)
    hoy = dt.date(2026, 12, 19)
    b = lambda dia, a='Uno', z='Dos': [dia.replace('-', '') + '01', dia + 'T20:00:00Z', None, a, z, a, 'directa', '']
    x = lambda dia, sv='AAA', **k: dict({'n': 'Liga ' + sv, 'sv': sv, 'batallas': [b('2026-12-01'), b(dia)]}, **k)
    on = {'ligas': {'l': True}, 'esperan': ['SR']}
    ok(decidir('l', x('2026-12-18'), {'AAA': 2}, on, hoy)[0], 'servidor que terminó, liga viva, prendida: entra')
    ok(decidir('l', x('2026-12-09'), {'AAA': 1}, on, hoy)[0], 'a los 10 días justos todavía entra')
    ok('parada' in decidir('l', x('2026-12-08'), {'AAA': 1}, on, hoy)[1], 'a los 11 días se apaga sola')
    ok('ninguna' in decidir('l', x('2026-12-18'), {}, on, hoy)[1], 'un servidor que nunca terminó una no entra')
    ok('apagado' in decidir('otra', x('2026-12-18'), {'AAA': 1}, on, hoy)[1], 'sin interruptor no entra: todo arranca apagado')
    ok('apagado' in decidir('l', x('2026-12-18'), {'AAA': 1}, {'ligas': {'l': 'true'}}, hoy)[1], 'el interruptor es true, no la palabra «true»')
    ok('espera' in decidir('l', x('2026-12-18', 'SR'), {'SR': 3}, on, hoy)[1], 'Snake Rap espera aunque cumpla y esté prendida')
    ok('canales' in decidir('l', x('2026-12-18', cerrada={'t': 'x'}), {'AAA': 1}, on, hoy)[1], 'sin sus canales no entra')
    d = {'ligas': {'l': x('2026-12-18'), 'm': x('2026-10-01')},
         'vigia': [{'id': 'l', 'g': '9', 'voz': '5', 'vis': '6', 'ver': '7', 'beat': ''}]}
    camp, cu = [{'sv': 'AAA', 'liga': 'vieja'}], (lambda sv: lambda n: {'Uno': '111'}.get(n, ''))
    r = armar(d, on, hoy, camp, cu)
    ok([z['id'] for z in r['ligas']] == ['l'] and 'm' in r['afuera'], 'arma la lista y dice quién quedó afuera')
    z = r['ligas'][0]
    ok(z['vence'] == '2026-12-28' and z['gente'] == {'uno': ['Uno', '111'], 'dos': ['Dos', '']}, 'vence a los 10 días de su última batalla, y trae a su gente con su cuenta')
    ok(armar(d, on, hoy + dt.timedelta(days=3), camp, cu)['ligas'] == r['ligas'], 'el mismo contenido al día siguiente: no hay commit por día')
    d['vigia'][0]['voz'] = ''
    ok('sala' in armar(d, on, hoy, camp, cu)['afuera']['l'], 'sin sala de voz no entra, y lo dice')
    ok(armar(d, {}, hoy, camp, cu)['ligas'] == [], 'sin el archivo de interruptores no se graba nada')
    I = _json(INTERRUPTORES, None)
    ok(isinstance(I, dict) and all(v in (True, False) for v in (I.get('ligas') or {}).values()) and {'SR', 'FRZ'} <= set(I.get('esperan') or []),
       'datos/ligas_interruptores.json se lee, y Snake Rap y Freestyle Zone esperan')
    ok(all(len(f) == 4 and all(m in ('random', 'minuto', 'deluxe') for m, _n in f) for f in FORMATOS.values()), 'los formatos son de cuatro rounds con modos conocidos')
    print('\n%s' % ('todo en orden' if not mal else '%d mal' % len(mal)))
    return 1 if mal else 0


def main(argv):
    if '--auto' in argv:
        return _auto()
    r = armar()
    print('🎙️🏟️ ligas que se graban hoy: %d' % len(r['ligas']))
    for z in r['ligas']:
        print('   ✅ %-28s %-5s última %s, vence %s · %d con cuenta de %d' % (z['n'], z['sv'], z['ult'], z['vence'],
                                                                         sum(1 for _n, i in z['gente'].values() if i), len(z['gente'])))
    for lid, por in sorted(r['afuera'].items(), key=lambda q: ('apagado' not in q[1], 'espera' not in q[1], q[0])):
        print('   %s %-28s %s' % ('🔘' if 'apagado' in por else '  ', lid, por))
    if '--aplicar' in argv:
        print('   datos/ligas_grabar.json: %s' % ('actualizado' if aplicar(r) else 'igual'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
