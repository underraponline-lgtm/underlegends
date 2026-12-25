# -*- coding: utf-8 -*-
"""🏛️ EL SALÓN DE LA FAMA DE DRA (29/11/2026). Dlx: «podríamos hacer un canal llamado podios o algo así… no necesitamos
roles, si tenemos texto: el bot, literalmente», y el mismo día: «que muro de campeones sea salón de la fama y que la
página también esté mezclada con eso». El canal es el Salón de la fama de la página, en Discord: los mismos títulos (la
pestaña «Campeones» del Salón sale de acá, por `mes_awards.para_web()`) y cada mensaje lleva al Salón.

    python bot/muro_campeones.py --ver          lo que publicaría (no toca nada)
    python bot/muro_campeones.py --canal        crea el canal 〢🏛️〉salón-de-la-fama en 🏆 LIGA GLOBAL (una vez)
    python bot/muro_campeones.py --renombrar    le pone el nombre y el tema de hoy al canal que ya existe
    python bot/muro_campeones.py --ciclo        lo del ciclo: los campeones nuevos y la tabla de títulos al día
    python bot/muro_campeones.py --auto         el self-check, sin red

LO DECIDIDO, Y POR QUÉ ASÍ:
  · SIN ROLES (Dlx): un canal de sólo lectura donde el bot escribe. Reaccionar sí se puede: es la forma de felicitar.
  · ARRIBA, UNA TABLA que se edita (nunca un mensaje nuevo): los que más títulos llevan en la temporada.
  · ABAJO, UN MENSAJE POR CAMPEÓN, cuando el ciclo procesa la llave: quién ganó, qué evento y de qué servidor, el podio,
    y cuántos títulos lleva («su 3.er título de la temporada», o «¡su primer título!»: el que hace volver). Con «Ver la
    llave». Los nombres van escritos, no mencionados: no le suena a nadie.
  · SIN LLUVIA DE MENSAJES: la primera vez arranca desde la última llave (no publica las 350 de la temporada).
  · LA PERSONA ES LA DE TODO EL SISTEMA: `rankings.canon()`, así un renombre no parte los títulos.
El estado (el canal, la tabla, la última llave publicada) vive en `datos/muro_campeones.json`, que commitea el ciclo.
"""
import io
import json
import os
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
sys.path.insert(0, os.path.join(RAIZ, 'sheet'))
DC = 'https://discord.com/api/v10'
GUILD_DRA = '841017460341604382'
CATEGORIA = '1498325135277686826'         # 🏆 ╣ LIGA GLOBAL
MOLDE = '1559629622612721765'             # 〢🏆〉rankings: el canal de sólo lectura del que se copian los permisos
NOMBRE = '〢🏛️〉salón-de-la-fama'
TEMA = 'El Salón de la fama de la Liga: cada campeón apenas termina su evento y los que más títulos llevan. Reacciona para felicitar.'
ESTADO = os.path.join(RAIZ, 'datos', 'muro_campeones.json')
WEB = 'https://underlegends.pages.dev'
TOPE_POR_VUELTA = 15
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]{2}')
MAG = 0xE41373


def _limpio(n):
    return re.sub(r'\s+', ' ', _BANDERA.sub('', str(n or ''))).strip()


def _esc(s):
    return re.sub(r'([\\*_~|`>#])', r'\\\1', str(s or ''))


def _canon(n):
    try:
        import rankings
        return rankings.canon(n)
    except Exception:
        return n


def ordinal(n):
    return '%d.%s' % (n, 'er' if n in (1, 3) else 'º')


def equipos_de(resultados):
    """`{(llave, nombre)}` de los que son EQUIPOS: en un evento por equipos la fila es «A-B-C» y no tiene país (memoria:
    «eventos por equipos: puntos repartidos, no es duelo»). Un equipo sale en el muro, pero no suma títulos. Pura."""
    out = set()
    for f in (resultados or {}).get('filas') or []:
        if len(f) > 5 and '-' in str(f[4]) and not str(f[5] or '').strip():
            out.add((int(f[0]), str(f[4])))
    return out


def podios(llaves, canon=_canon, equipos=frozenset()):
    """Las llaves con campeón, en orden: `[{ll, ev, sv, dia, part, camp: [..], sub: [..], semis: [..], titulos: {nombre: n}}]`.
    `titulos`: cuántos lleva cada campeón CONTANDO ése (la cuenta de la temporada hasta esa llave). Pura."""
    out, cuenta = [], {}
    for k in sorted((x for x in (llaves or {}) if str(x).isdigit()), key=int):
        L = llaves[k] or {}
        tabla = L.get('tabla') or []
        camp = [r[0] for r in tabla if len(r) > 1 and r[1] == 'Campeón']
        if not camp:
            continue
        tit = {}
        eq = [c for c in camp if (int(k), c) in equipos]
        for c in camp:
            if c in eq:
                continue
            p = canon(_limpio(c))
            cuenta[p] = cuenta.get(p, 0) + 1
            tit[c] = cuenta[p]
        out.append({'ll': int(k), 'ev': str(L.get('nombre') or 'un evento').strip(), 'sv': L.get('sv') or '', 'dia': L.get('dia') or '',
                    'part': L.get('participantes') or 0, 'camp': camp,
                    'sub': [r[0] for r in tabla if len(r) > 1 and r[1] == 'Subcampeón'],
                    'semis': [r[0] for r in tabla if len(r) > 1 and r[1] == 'Semifinal'], 'titulos': tit, 'equipo': bool(eq)})
    return out


def tabla_titulos(ps, canon=_canon, n=15):
    """Los que más títulos llevan: `[(nombre, títulos, última llave)]`, empate por el que llegó antes. Pura."""
    t, ult, nombre = {}, {}, {}
    for p in ps:
        for c in p['camp']:
            if p.get('equipo'):
                continue
            k = canon(_limpio(c))
            t[k] = t.get(k, 0) + 1
            ult[k] = p['ll']
            nombre[k] = c
    return sorted(((nombre[k], t[k], ult[k]) for k in t), key=lambda x: (-x[1], x[2]))[:n]


def para_web(llaves, resultados=None, canal='', n_ult=12, n_top=10):
    """🏛️ Lo del Salón de la fama para la página (`campeones` de `web:salon`, ver `mes_awards.para_web()`): los últimos
    campeones, los que más títulos llevan y el canal de Discord. Pura (con `canon` de verdad)."""
    ps = podios(llaves, equipos=equipos_de(resultados) if resultados else frozenset())
    return {'ult': [{'ll': p['ll'], 'ev': p['ev'][:60], 'sv': p['sv'], 'dia': p['dia'], 'camp': p['camp'][:4], 'eq': bool(p.get('equipo')),
                     'n': (p['titulos'].get(p['camp'][0]) if len(p['camp']) == 1 else None)} for p in ps[-n_ult:][::-1]],
            'top': [[n, t] for n, t, _ in tabla_titulos(ps, n=n_top)], 'total': len(ps),
            'canal': ('https://discord.com/channels/%s/%s' % (GUILD_DRA, canal)) if canal else ''}


def renombrar():
    e = _leer_estado()
    if not e.get('canal'):
        print('   🏛️ todavía no hay canal')
        return 0
    s = _sesion()
    r = _pedir(s, 'PATCH', '/channels/%s' % e['canal'], {'name': NOMBRE, 'topic': TEMA})
    print('   🏛️ %s %s' % ('✅ el canal se llama' if r.ok else '🔴 no pude renombrar el canal', NOMBRE if r.ok else r.status_code))
    return ciclo() if r.ok else 1


def _sigla(sv):
    try:
        import siglas
        return siglas.sigla(sv)
    except Exception:
        return sv


def campeon_msg(p):
    """El mensaje de un campeón (V2, sin sonar a nadie). Pura."""
    camp = p['camp']
    nombres = ' y '.join('**%s**' % _esc(c) for c in camp)
    titulo = ('### 🏆 El equipo %s es campeón de **%s**' % (nombres, _esc(p['ev'])) if p.get('equipo')
              else '### 🏆 %s %s de **%s**' % (nombres, 'son campeones' if len(camp) > 1 else 'es campeón', _esc(p['ev'])))
    sub = '-# %s · %s participantes · %s' % (_sigla(p['sv']), p['part'] or '?', '/'.join(reversed(str(p['dia']).split('-')[1:])) or '')
    ls = [titulo, sub]
    pod = []
    if p['sub']:
        pod.append('🥈 ' + ' · '.join(_esc(x) for x in p['sub']))
    if p['semis']:
        pod.append('🥉 ' + ' · '.join(_esc(x) for x in p['semis']))
    if pod:
        ls.append('\n'.join(pod))
    t = [p['titulos'].get(c, 1) for c in camp]
    if len(camp) == 1 and not p.get('equipo'):
        ls.append('🎉 **¡Su primer título!**' if t[0] == 1 else '👑 Su **%s título** de la temporada.' % ordinal(t[0]))
    import origen as OR
    return OR.marcar({'flags': 1 << 15, 'allowed_mentions': {'parse': []}, 'components': [
        {'type': 17, 'accent_color': MAG, 'components': [{'type': 10, 'content': '\n'.join(ls)}]},
        {'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'Ver la llave', 'url': '%s/freestyle-rap/llave/%d' % (WEB, p['ll']),
                                    'emoji': {'name': '🏆'}},
                                   {'type': 2, 'style': 5, 'label': 'El Salón de la fama', 'url': WEB + '/freestyle-rap/salon', 'emoji': {'name': '🏛️'}}]}]}, 'campeon')


def escalon_msg(nombre, n, j):
    """🪜 Alguien subió a un escalón de los de arriba de la escalera (`bot/escalera.py`, desde Gladiador). Pura."""
    import escalera as ESC
    _u, _i, emo, nom = ESC.ESCALONES[j]
    sig = ESC.ESCALONES[j + 1] if j + 1 < len(ESC.ESCALONES) else None
    ls = ['### %s **%s** llegó a **%s**' % (emo, _esc(nombre), nom),
          '**%d podios** en la Liga, sumando todas sus temporadas. %s' % (n, (
              'Le faltan %d para %s %s.' % (sig[0] - n, sig[2], sig[3]) if sig else 'Es el escalón más alto de la escalera.')),
          '-# 🪜 La escalera: cada podio (campeón, subcampeón o semifinal) sube un escalón, y no se baja nunca.']
    import origen as OR
    return OR.marcar({'flags': 1 << 15, 'allowed_mentions': {'parse': []}, 'components': [
        {'type': 17, 'accent_color': MAG, 'components': [{'type': 10, 'content': '\n'.join(ls)}]},
        {'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'La escalera', 'url': WEB + '/freestyle-rap/salon', 'emoji': {'name': '🪜'}}]}]}, 'escalera')


def linea_escalera(w):
    """🪜 La línea de la escalera en la tabla de arriba: los cuatro escalones más altos que tienen gente. Pura."""
    if not w or not w.get('total'):
        return ''
    xs = ['%s %d %s' % (e, n, nom) for _u, e, nom, n in reversed(w['pasos']) if n][:4]
    return '🪜 **La escalera** (podios de toda la carrera): ' + ' · '.join(xs) if xs else ''


def tabla_msg(filas, total, esc=None):
    """La tabla de arriba (se edita, nunca se repite). Pura."""
    med = ['🥇', '🥈', '🥉']
    ls = ['## 🏛️ El Salón de la fama', 'Cada campeón de la Liga queda acá apenas termina su evento. Arriba, los que más títulos llevan '
          'en la temporada. ¿El próximo eres tú? Los eventos de hoy, en <#1500690475089399858>.', '']
    for j, (n, t, _) in enumerate(filas):
        ls.append('%s **%s** · %d %s' % (med[j] if j < 3 else '%d.' % (j + 1), _esc(n), t, 'título' if t == 1 else 'títulos'))
    if not filas:
        ls.append('Todavía no hay campeones esta temporada.')
    le = linea_escalera(esc)
    if le:
        ls.append('\n' + le)
    ls.append('\n-# %d eventos con campeón en la temporada. Reacciona para felicitar.' % total)
    import origen as OR
    return OR.marcar({'flags': 1 << 15, 'allowed_mentions': {'parse': []}, 'components': [
        {'type': 17, 'accent_color': MAG, 'components': [{'type': 10, 'content': '\n'.join(ls)}]},
        {'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'El Salón en la página', 'url': WEB + '/freestyle-rap/salon', 'emoji': {'name': '🏛️'}},
                                   {'type': 2, 'style': 5, 'label': 'El ranking', 'url': WEB + '/freestyle-rap/ranking', 'emoji': {'name': '📊'}},
                                   {'type': 2, 'style': 5, 'label': 'Los eventos', 'url': WEB + '/freestyle-rap/eventos', 'emoji': {'name': '📅'}}]}]}, 'salon')


def _equipos():
    try:
        return equipos_de(json.load(io.open(os.path.join(RAIZ, 'datos', 't1_resultados.json'), encoding='utf-8')))
    except Exception:
        return frozenset()


# ── Discord y el estado ──────────────────────────────────────────────────────────────────────────────────────────────
def _leer_estado():
    try:
        return json.load(io.open(ESTADO, encoding='utf-8'))
    except Exception:
        return {}


def _guardar_estado(e):
    e = dict(e, _leeme='El muro de campeones de DRA (bot/muro_campeones.py): el canal, la tabla de arriba y la última llave publicada.')
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(e, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')


def _sesion():
    import requests
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        raise SystemExit('sin DISCORD_TOKEN')
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + tok, 'Content-Type': 'application/json'})
    return s


def _pedir(s, metodo, ruta, cuerpo=None):
    for _ in range(4):
        r = s.request(metodo, DC + ruta, data=json.dumps(cuerpo).encode('utf-8') if cuerpo is not None else None, timeout=40)
        if r.status_code == 429:
            time.sleep(float((r.json() or {}).get('retry_after', 1)) + .3)
            continue
        return r
    return r


def crear_canal():
    s = _sesion()
    e = _leer_estado()
    if e.get('canal'):
        print('   👑 el canal ya existe')
        return 0
    molde = _pedir(s, 'GET', '/channels/%s' % MOLDE).json()
    r = _pedir(s, 'POST', '/guilds/%s/channels' % GUILD_DRA, {
        'name': NOMBRE, 'type': 0, 'parent_id': CATEGORIA, 'position': (molde.get('position') or 8) + 1,
        'topic': TEMA,
        'permission_overwrites': molde.get('permission_overwrites') or []})
    if not r.ok:
        print('   🔴 no pude crear el canal (%s)' % r.status_code)
        return 1
    e['canal'] = r.json()['id']
    L = json.load(io.open(os.path.join(RAIZ, 'datos', 'llaves_t1.json'), encoding='utf-8'))
    ps = podios(L, equipos=_equipos())
    e['ult'] = max((p['ll'] for p in ps), default=0)      # arranca desde acá: sin lluvia de mensajes
    _guardar_estado(e)
    print('   👑 canal creado; arranca desde la llave #%s' % e['ult'])
    return ciclo()


#: cuántos mensajes del canal se miran en cada vuelta para corregir el que quedó viejo
REVISA = 100
#: y cuántos se editan por vuelta
CORRIGE_POR_VUELTA = 10


def _texto(msg):
    def de(cs):
        for c in cs or []:
            if c.get('content'):
                yield str(c['content'])
            for t in de(c.get('components')):
                yield t
    return '\n'.join(de((msg or {}).get('components')))


def _llave_del_mensaje(msg):
    """El número de la llave de un mensaje de campeón (de su botón «Ver la llave»), o None. Pura."""
    for f in (msg or {}).get('components') or []:
        for b in f.get('components') or []:
            m = re.search(r'/llave/(\d+)(?:\?|$)', str(b.get('url') or ''))
            if m:
                return int(m.group(1))
    return None


def _nombres(texto):
    """Lo que un mensaje de campeón dice de quién ganó y quién quedó en el podio: sin cuántos títulos lleva, que cambia solo."""
    return [l.strip() for l in str(texto or '').split('\n') if re.match(r'(?:### 🏆|🥈|🥉)', l.strip())]


def por_corregir(mensajes, ps, tope=CORRIGE_POR_VUELTA):
    """✏️ `[(id del mensaje, podio)]`: los mensajes ya publicados que dicen otro campeón u otro podio que el de hoy
    (19/12/2026). Cada campeón se publicaba una vez y quedaba así: el #783 decía Sainos con Zignos campeón, y el #789,
    «SF2 es campeón» (Lil Drako, 15/12: «bugsito»). Se editan: una edición no suena. Pura."""
    por = {p['ll']: p for p in ps}
    out = []
    for m in mensajes or []:
        n = _llave_del_mensaje(m)
        if n in por and _nombres(_texto(m)) != _nombres(_texto(campeon_msg(por[n]))):
            out.append((str(m.get('id')), por[n]))
    return out[:tope]


def corregir(s, canal, ps):
    """Edita en el canal lo de `por_corregir()`. Cuántos. Nunca levanta."""
    n = 0
    try:
        r = _pedir(s, 'GET', '/channels/%s/messages?limit=%d' % (canal, REVISA))
        for mid, p in por_corregir(r.json() if r.ok else [], ps):
            n += bool(_pedir(s, 'PATCH', '/channels/%s/messages/%s' % (canal, mid), campeon_msg(p)).ok)
            time.sleep(1)
    except Exception as ex:                                # noqa: BLE001
        print('   👑 ⚠️ no pude revisar los campeones ya publicados (%s)' % str(ex)[:80])
    return n


def ciclo(ver=False):
    e = _leer_estado()
    L = json.load(io.open(os.path.join(RAIZ, 'datos', 'llaves_t1.json'), encoding='utf-8'))
    ps = podios(L, equipos=_equipos())
    nuevos = [p for p in ps if p['ll'] > int(e.get('ult') or 0)][:TOPE_POR_VUELTA]
    filas = tabla_titulos(ps)
    # 🪜 la escalera (bot/escalera.py): la primera vez se siembra callada (lo que ya había no se anuncia)
    import escalera as ESC
    try:
        car = ESC.de_hoy()
    except Exception as ex:                                # noqa: BLE001
        print('   ⚠️ sin la escalera (%s)' % str(ex)[:80])
        car = None
    esc_w = ESC.para_web(car) if car else None
    if car is not None and 'esc' not in e:
        e['esc'] = ESC.indices(car)
    subas = ESC.subieron(car, e.get('esc')) if car else []
    if ver:
        print('   👑 %d campeones en la temporada; %d nuevos para publicar' % (len(ps), len(nuevos)))
        for p in nuevos[:5]:
            print('      #%d %s · %s' % (p['ll'], p['ev'][:40], ', '.join(p['camp'])))
        print('   🪜 %d suben en la escalera (desde Gladiador)' % len(subas))
        return 0
    if not e.get('canal'):
        print('   👑 el muro todavía no tiene canal')
        return 0
    s = _sesion()
    c = e['canal']
    t = tabla_msg(filas, len(ps), esc_w)
    if e.get('tabla'):
        r = _pedir(s, 'PATCH', '/channels/%s/messages/%s' % (c, e['tabla']), t)
        if r.status_code == 404:
            e['tabla'] = ''
    if not e.get('tabla'):
        r = _pedir(s, 'POST', '/channels/%s/messages' % c, t)
        if r.ok:
            e['tabla'] = r.json()['id']
            _pedir(s, 'PUT', '/channels/%s/pins/%s' % (c, e['tabla']))
    nc = corregir(s, c, ps)
    n = 0
    for p in nuevos:
        r = _pedir(s, 'POST', '/channels/%s/messages' % c, campeon_msg(p))
        if not r.ok:
            break
        e['ult'] = p['ll']
        n += 1
        time.sleep(1)
    ns = 0
    for k, nombre, cuantos, j in subas[:TOPE_POR_VUELTA]:
        r = _pedir(s, 'POST', '/channels/%s/messages' % c, escalon_msg(nombre, cuantos, j))
        if not r.ok:
            break
        e.setdefault('esc', {})[k] = j
        ns += 1
        time.sleep(1)
    _guardar_estado(e)
    print('   🏛️ salón de la fama: %d nuevos, %d suben en la escalera, la tabla al día%s'
          % (n, ns, ' · ✏️ %d corregidos' % nc if nc else ''))
    return 0


def _self_check():
    fallas = []
    ok = lambda c, t: c or fallas.append(t)
    L = {'3': {'nombre': 'COPA', 'sv': 'SR', 'dia': '2026-11-02', 'participantes': 8,
               'tabla': [['Nube🇦🇷', 'Campeón', 1], ['Zurdo', 'Subcampeón', 1], ['A', 'Semifinal', 1], ['B', 'Semifinal', 1]]},
         '1': {'nombre': 'PRIMERA', 'sv': 'FFA', 'dia': '2026-11-01', 'tabla': [['Nube🇦🇷', 'Campeón', 1]]},
         '2': {'nombre': 'SIN', 'tabla': [['X', 'Subcampeón', 1]]},
         '4': {'nombre': '2v2', 'tabla': [['Uno', 'Campeón', 1], ['Dos', 'Campeón', 1]]}}
    ps = podios(L, canon=lambda n: n)
    ok([p['ll'] for p in ps] == [1, 3, 4], 'sólo las llaves con campeón, en orden')
    ok(ps[1]['titulos'] == {'Nube🇦🇷': 2} and ps[0]['titulos'] == {'Nube🇦🇷': 1}, 'la cuenta de títulos hasta esa llave')
    m = json.dumps(campeon_msg(ps[1]), ensure_ascii=False)
    ok('2.º título' in m and '🥈 Zurdo' in m and '🥉 A · B' in m and '"parse": []' in m and '/llave/3' in m, 'el mensaje: podio, títulos, link, sin sonar')
    ok('primer título' in json.dumps(campeon_msg(ps[0]), ensure_ascii=False), 'el primero: «¡su primer título!»')
    ok('son campeones' in json.dumps(campeon_msg(ps[2]), ensure_ascii=False), 'de a dos: «son campeones»')
    ok(tabla_titulos(ps, canon=lambda n: n)[0][:2] == ('Nube🇦🇷', 2), 'la tabla: el de más títulos arriba')
    L['5'] = {'nombre': 'EQ', 'tabla': [['A-B-C', 'Campeón', 1]]}
    eqs = equipos_de({'filas': [[5, '', 'X', '', 'A-B-C', '', 'Campeón'], [3, '', 'SR', '', 'Nube🇦🇷', 'ar', 'Campeón']]})
    ps2 = podios(L, canon=lambda n: n, equipos=eqs)
    ok(ps2[-1]['equipo'] and 'El equipo' in json.dumps(campeon_msg(ps2[-1]), ensure_ascii=False)
       and 'título' not in json.dumps(campeon_msg(ps2[-1]), ensure_ascii=False).split('El equipo')[1].split('Ver la llave')[0].replace('títulos', '')
       and all(n != 'A-B-C' for n, _, _ in tabla_titulos(ps2, canon=lambda n: n)), 'un equipo: sale en el muro, pero no suma títulos')
    ok('—' not in json.dumps(tabla_msg(tabla_titulos(ps, canon=lambda n: n), 3), ensure_ascii=False), 'sin rayas largas')
    # 🪜 la escalera en el canal: quien sube desde Gladiador, y la línea en la tabla
    em = json.dumps(escalon_msg('Nube', 10, 3), ensure_ascii=False)
    ok('llegó a **Gladiador**' in em and '10 podios' in em and 'Le faltan 5 para' in em and '"parse": []' in em, 'el escalón: cuántos y cuánto falta')
    ok('más alto' in json.dumps(escalon_msg('Nube', 53, 7), ensure_ascii=False), 'el último escalón lo dice')
    w = {'total': 3, 'pasos': [[1, '🌱', 'Iniciado', 2], [3, '🎙️', 'Fogueado', 1], [5, '🥊', 'Contendiente', 0]]}
    ok(linea_escalera(w).endswith('🎙️ 1 Fogueado · 🌱 2 Iniciado') and linea_escalera({'total': 0}) == ''
       and 'La escalera' in json.dumps(tabla_msg([], 0, w), ensure_ascii=False), 'la tabla trae la escalera, de arriba abajo')
    # ✏️ el campeón que cambió después de publicarlo (19/12/2026)
    ya = [dict(campeon_msg(p), id=str(900 + i)) for i, p in enumerate(ps)]
    L2 = json.loads(json.dumps(L))
    L2['3']['tabla'] = [['Zurdo', 'Campeón', 1], ['Nube🇦🇷', 'Subcampeón', 1], ['A', 'Semifinal', 1], ['B', 'Semifinal', 1]]
    L2['0'] = {'nombre': 'MÁS VIEJA', 'sv': 'FFA', 'dia': '2026-10-01', 'tabla': [['Nube🇦🇷', 'Campeón', 1]]}
    ps3 = podios(L2, canon=lambda n: n)
    ok(por_corregir(ya, ps) == [] and [(m, p['ll'], p['camp']) for m, p in por_corregir(ya, ps3)] == [('901', 3, ['Zurdo'])],
       'sólo se corrige el mensaje que nombra a otro (la cuenta de títulos cambia sola y no alcanza)')
    ok(_llave_del_mensaje(escalon_msg('Nube', 10, 3)) is None and _llave_del_mensaje({}) is None, 'y los que no son de un campeón no se tocan')
    for f in fallas:
        print('  🔴 ' + f)
    print('  %s muro_campeones.py: %d fallas' % ('🔴' if fallas else '✅', len(fallas)))
    return 1 if fallas else 0


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return _self_check()
    if '--ver' in a:
        return ciclo(ver=True)
    if '--canal' in a:
        return crear_canal()
    if '--renombrar' in a:
        return renombrar()
    if '--ciclo' in a:
        return ciclo()
    print(__doc__)
    return 0


if __name__ == '__main__':
    sys.exit(main())
