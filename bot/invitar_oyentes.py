# -*- coding: utf-8 -*-
"""🎧 LA INVITACIÓN A QUIEN ESCUCHA Y NO COMPITE: lo que el ciclo le cuenta al objeto (26/12/2026).

    python bot/invitar_oyentes.py             # qué le mandaría (no manda nada)
    python bot/invitar_oyentes.py --aplicar   # se lo manda (lo corre el ciclo, paso 2b4c1)
    python bot/invitar_oyentes.py --auto      # el self-check

Dlx, 26/12/2026: «Si dale». Va justo después del aviso del campeón (`aviso_ganadores.py`), que es cuando ya se sabe que el
evento terminó, y en ese mismo chat. Quién escuchó lo sabe el objeto (`publico`); si sale o no, los topes, los textos y los
botones viven en `bot/invitar_oyentes.js`. Acá, sólo lo que el objeto no tiene:

- de cada evento recién avisado: su chat, los mensajes de su llave, y las cuentas de quienes compitieron o trabajaron en él
  (host, jurado, DJ, organizador): ésos no son público. A quien compitió y no se le conoce la cuenta se lo CUENTA (`sin`), y el
  objeto lo descuenta;
- una vez por día, cuándo compitió por primera vez cada cuenta en la T1, para medir si la invitación sirve.

🔒 Viaja con la clave del ciclo, no se escribe en `datos/` ni se imprime: el registro es público.
"""
import datetime as dt
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path[:0] = [SCR, os.path.join(BASE, 'sheet'), BASE]
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

#: los avisos de estos días: el objeto decide cada evento una sola vez, así que mandarlo de nuevo no hace nada
DIAS = 1
#: las noches que se miden (`publico` guarda 14 días)
MIDE_DIAS = 14
ID = re.compile(r'^[0-9]{5,25}$')


def _j(nombre, d):
    try:
        with io.open(os.path.join(BASE, 'datos', nombre), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return d


def quienes_compitieron(res):
    """`{ev: {nombre}}`, de la hoja Resultados con su cabecera. Pura."""
    import drops_merito as DM
    i, cab = DM._cabecera(res, 'Rapero')
    if i is None or 'Evento #' not in cab:
        return {}
    e, r = cab.index('Evento #'), cab.index('Rapero')
    out = {}
    for f in res[i + 1:]:
        if len(f) > max(e, r) and str(f[e]).strip() and str(f[r]).strip():
            out.setdefault(str(f[e]).strip(), set()).add(str(f[r]).strip())
    return out


def _cuenta(nombre, Q, ins, norm):
    """La cuenta de un nombre: por la Lista (con el `*` o la bandera de más), o la que se anotó con él en ese evento. Pura."""
    n = str(nombre).strip()
    s = re.sub('[\U0001F1E6-\U0001F1FF]', '', n).strip().rstrip('*').strip()
    return str(Q.get(n) or Q.get(s) or (ins or {}).get(norm(n)) or (ins or {}).get(norm(s)) or '')


def paquete(avisados, eventos, compitieron, gente, Q, ins, links, nombre_sv, hoy, norm):
    """Los eventos avisados hace poco, como los espera el objeto. `eventos`: `{ev: (nombre, sv, fecha)}`. Pura."""
    out = []
    for ev, v in (avisados or {}).items():
        if not isinstance(v, dict) or not v.get('msg') or not v.get('canal') or v.get('sacado') or ev not in eventos:
            continue
        try:
            dia = dt.date.fromisoformat(str(v.get('dia') or ''))
        except ValueError:
            continue
        if not 0 <= (hoy - dia).days <= DIAS:
            continue
        ids = links(*eventos[ev])
        gente_ev = compitieron.get(ev) or set()
        if not ids or not gente_ev:
            continue
        cuentas = [_cuenta(n, Q, ins.get(ev), norm) for n in gente_ev]
        staff = [_cuenta(x.get('n'), Q, {}, norm) for xs in ((gente.get(ev) or {}).get('staff') or {}).values() for x in xs]
        out.append({'ev': ev, 'sv': v['sv'], 'nombre': nombre_sv(v['sv']), 'canal': str(v['canal']), 'ids': ids,
                    'fuera': sorted({x for x in cuentas + staff if ID.match(x)}), 'sin': sum(1 for x in cuentas if not ID.match(x))})
    return sorted(out, key=lambda x: int(x['ev']) if x['ev'].isdigit() else 0)


def debuts(compitieron, fechas, Q, ins, norm):
    """`{cuenta: 'aaaa-mm-dd'}` de su primer evento de la T1. `fechas`: `{ev: date}`. Pura."""
    out = {}
    for ev, nombres in compitieron.items():
        f = fechas.get(ev)
        if not f:
            continue
        for n in nombres:
            c = _cuenta(n, Q, ins.get(ev), norm)
            if ID.match(c) and (c not in out or f.isoformat() < out[c]):
                out[c] = f.isoformat()
    return out


def llaves(links, hoy, fecha):
    """`{id del mensaje: [sv, dia]}` de las llaves de las últimas dos semanas, de `datos/llaves_links.json`. Pura."""
    out = {}
    for k, xs in (links or {}).items():
        p = str(k).rsplit('|', 2)
        f = fecha(p[2], hoy) if len(p) == 3 else None
        if not f or not 0 <= (hoy - f).days <= MIDE_DIAS or not re.match(r'^[A-Z]{2,6}$', p[1]):
            continue
        for l in xs if isinstance(xs, list) else []:
            i = str(l).rstrip('/').rsplit('/', 1)[-1]
            if ID.match(i):
                out[i] = [p[1], f.isoformat()]
    return out


def leer():
    """Todo lo que hace falta, de `datos/`."""
    import zoneinfo
    import avisar as AV
    import aviso_ganadores as AG
    import debutantes as DB
    import drops_merito as DM
    import espejo_t1 as ES
    hoy = dt.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date()
    evs = DM._hoja(ES, 'Eventos Procesados')
    cab = [str(c) for c in (evs[0] if evs else [])]
    c = {k: cab.index(k) for k in ('#', 'Evento', 'Servidor', 'Fecha')}
    eventos = {str(f[c['#']]): (str(f[c['Evento']] or ''), str(f[c['Servidor']] or '').upper(), str(f[c['Fecha']] or ''))
               for f in evs[1:] if len(f) > max(c.values())}
    gente, Q = _j('gente_eventos.json', {}) or {}, DM.quienes()
    ins = DB.cuentas_inscritas(gente, Q)
    comp = quienes_compitieron(DM._hoja(ES, 'Resultados'))
    ps = paquete((_j('avisos_ganadores.json', {}) or {}).get('avisados'), eventos, comp, gente, Q, ins,
                 lambda n, sv, f: AV._ids_llave({'nombre': n, 'servidor': sv, 'fecha': f}), lambda sv: AG._sv_info(sv)[0], hoy, DB._norm)
    fechas = {ev: AG._fecha(x[2], hoy) for ev, x in eventos.items()}
    return ps, lambda: {'debut': debuts(comp, fechas, Q, ins, DB._norm), 'llaves': llaves(_j('llaves_links.json', {}), hoy, AG._fecha)}


def pedir(d):
    import requests
    import avisar as AV
    import clave_ciclo as CC
    t = AV._token()
    if not t:
        return None
    r = requests.post(AV.WORKER + '/avisos/invitar-oyentes', timeout=30, data=json.dumps(d),
                      headers={'x-lg-ciclo': CC.clave(t), 'content-type': 'application/json'})
    if not r.ok:
        print('   ⚠️ 🎧 el objeto contestó %s' % r.status_code)
        return None
    return r.json()


def correr(aplicar):
    ps, mide = leer()
    if not aplicar:
        for x in ps:
            print('   🎧 #%s %s: %d cuenta(s) que compitieron o trabajaron, %d sin cuenta, %d mensaje(s) de llave' % (
                x['ev'], x['sv'], len(x['fuera']), x['sin'], len(x['ids'])))
        m = mide()
        print('   🎧 para medir: %d cuentas con su primer evento y %d llaves de dos semanas (no se mandó nada)' % (len(m['debut']), len(m['llaves'])))
        return 0
    r = pedir({'eventos': ps})
    if r is None:
        return 0
    que = {'salio': '✅ salió', 'habria': 'habría salido (apagado)', 'pocos': 'pocos escuchando', 'tarde': 'terminó hace rato', 'noche': 'ya salió uno esa noche',
           'semana': 'ya salieron los de la semana', 'silencio': 'horario de silencio', 'pausa': 'ese chat está en pausa', 'error': '⚠️ Discord no lo dejó'}
    for ev, (sv, q, n) in sorted((r.get('pasos') or {}).items()):
        print('   🎧 #%s %s: %d escuchando sin competir · %s' % (ev, sv, n, que.get(q, q)))
    if r.get('falta'):
        r = pedir({'mide': mide()}) or {}
        print('   🎧 la medida de hoy: %s' % ('⚠️ no quedó' if r.get('falta', True) else 'hecha'))
    return 0


def _self_check():
    mal = [0]

    def ok(c, t):
        mal[0] += not c
        print('   %s %s' % ('✅' if c else '🔴', t))
    norm = lambda s: re.sub(r'[^a-z0-9]', '', str(s or '').lower())     # noqa: E731
    hoy = dt.date(2026, 12, 26)
    A, B, C, D = '111111111', '222222222', '333333333', '444444444'
    Q = {'Ana': A, 'Beto': B, 'Host': D}
    res = [['título'], ['Evento #', 'Fecha', 'Rapero', 'Posición'], ['9', '26/12', 'Ana', 'Campeón'], ['9', '26/12', 'Beto*', 'Final'],
           ['9', '26/12', 'Nuevo 🇦🇷', 'Octavos'], ['9', '26/12', 'Nadie', 'Octavos'], ['7', '20/12', 'Beto', 'Campeón']]
    comp = quienes_compitieron(res)
    ok(comp == {'9': {'Ana', 'Beto*', 'Nuevo 🇦🇷', 'Nadie'}, '7': {'Beto'}}, 'quiénes compitieron en cada evento')
    eventos = {'9': ('NOCHE', 'FFA', '26/12'), '7': ('VIEJA', 'FFA', '20/12'), '8': ('SIN LLAVE', 'FFA', '26/12')}
    av = {'9': {'sv': 'FFA', 'canal': '5' * 9, 'msg': '1', 'dia': '2026-12-26'}, '7': {'sv': 'FFA', 'canal': '5' * 9, 'msg': '1', 'dia': '2026-12-20'},
          '8': {'sv': 'FFA', 'canal': '5' * 9, 'msg': '1', 'dia': '2026-12-26'}, '6': 'semilla', '5': 'apagado'}
    ins = {'9': {'nuevo': C}}
    ps = paquete(av, eventos, comp, {'9': {'staff': {'host': [{'n': 'Host'}], 'jurado': [{'n': 'Quién'}]}}}, Q, ins,
                 lambda n, sv, f: ['6' * 9] if n == 'NOCHE' else [], lambda sv: 'Freestyle For All', hoy, norm)
    ok([x['ev'] for x in ps] == ['9'], 'sólo el evento recién avisado y con su llave: ni viejos, ni semillas, ni apagados')
    ok(ps[0]['fuera'] == [A, B, C, D] and ps[0]['sin'] == 1, 'compitieron tres con cuenta (una, por su inscripción) y el host; uno sin cuenta se cuenta aparte')
    f = {'9': dt.date(2026, 12, 26), '7': dt.date(2026, 12, 20)}
    ok(debuts(comp, f, Q, ins, norm) == {A: '2026-12-26', B: '2026-12-20', C: '2026-12-26'}, 'el primer evento de cada cuenta')
    import aviso_ganadores as AG
    ll = llaves({'NOCHE|FFA|26/12': ['https://discord.com/channels/1/2/666666666'], 'A|B|WOF|25/12': ['https://discord.com/channels/1/2/777777777/'],
                 'VIEJA|FFA|01/12': ['https://discord.com/channels/1/2/888888888'], 'rara': ['x']}, hoy, AG._fecha)
    ok(ll == {'666666666': ['FFA', '2026-12-26'], '777777777': ['WOF', '2026-12-25']}, 'las llaves de dos semanas, aunque el nombre lleve una barra')
    js = io.open(os.path.join(SCR, 'avisos.js'), encoding='utf-8').read()
    ok("'/avisos/invitar-oyentes': 'POST'" in js and "ruta === '/invitar-oyentes'" in js, 'la ruta existe en el Worker y en el objeto')
    print('  %s\n' % ('🔴 %d mal' % mal[0] if mal[0] else 'todo bien'))
    return mal[0]


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)
    sys.exit(correr('--aplicar' in sys.argv))
