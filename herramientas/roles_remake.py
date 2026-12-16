# -*- coding: utf-8 -*-
"""🎨 EL REMAKE DE LOS ROLES DE DRA (14/12/2026).

    python herramientas/roles_remake.py             qué haría, sin tocar nada
    python herramientas/roles_remake.py --aplicar   lo hace (se puede correr de nuevo: lo que ya está, no se repite)

Dlx, 14/12/2026, después de siete vueltas de diseño: *«sí, aplícalo»*, con los divisores en símbolos sin color, dos y
simétricos (*«que sean 2, o sea simétricos»*). Lo decidido, en la memoria `dra-directiva`:
  · Los roles que se mencionan van con las letras LIMPIAS (para escribir @Directiva) y el marco 「emoji」 adelante.
  · Los divisores no se llaman igual que ningún rol: «─────── ♛ MANDO ♛ ───────».
  · La escalera: Directiva · Capitán · Crew UL · Ex-Owner · Guardián · Staff · Aspirante · Staff Casual. Liga Global:
    Partner · Staff Web · Representante · Embajador de plaza · Cuenta Oficial. Oficios con Novato · Intermedio · Pro (sólo
    Organizador, Jurado y Host). Rango con la letra, el ELO de a 100 (700+ a 1600+) y las generaciones. Comunidad y
    Quién eres (con los niveles del Pase). Avisos.

QUÉ HACE, EN ORDEN
  1. Junta: Capitanes → Capitán (el que era Jefe de Área, que el código ya usa), Supervisor → Guardián (el que era
     «Admins», que el código ya usa), SOCIOS → Representante (el que era «Aliados»): a cada uno le da el rol que queda.
  2. Guarda y borra (herramientas/roles_archivar.py) lo que se juntó y lo que sobra: Capitanes, Supervisor, SOCIOS, el
     divisor ACTIVIDAD y «Orgas Liga Global».
  3. Crea lo nuevo: los divisores LIGA GLOBAL y OFICIOS, Aspirante, Embajador de plaza, Cuenta Oficial, DJ Bot, los 9
     niveles de oficio y los 10 de ELO.
  4. Nombre, color y «mostrar aparte» de cada rol del plan (los demás no se tocan: los países, los bots, Hombre/Mujer…).
  5. El orden entero, de arriba abajo (`ORDEN`).
  6. Los divisores chicos (MANDO, EQUIPO UL, LIGA GLOBAL, OFICIOS) a quien tiene algún rol de su bloque.
⚠️ Los roles se tocan por su ID: el código que los usa (el Pase, los rangos, Miembro, Inactivo, la Directiva, Admins, Jefe
de Área, Host, Dinámicas, los equipos) los sigue encontrando.
"""
import json
import os
import sys
import time
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, os.path.join(BASE, 'bot'))
sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
RAZON = 'Remake de roles de DRA (Dlx, 14/12/2026)'
R = lambda e, n: '「%s」%s' % (e, n)
#: ➖ los separadores, centrados y DEL MISMO ANCHO (Dlx, 15/12/2026: «quizás C»): la palabra más larga lleva menos rayas.
#: Medido con las capturas de Dlx: en el celular «RANGO» con 7+7 rayas mide 191 pt, ~7,3 pt por letra y ~6,6 por raya, y
#: Discord corta cualquier rol a 2/3 de la fila (~237 pt en un iPhone, ~218 en un Android de 360): todos quedan en ~210 pt,
#: sin «…». En la PC (ventanita del perfil, ~298 px) entran enteros. Que ocupen la fila entera en el celular no se puede.
RAYAS = {'MANDO': 8, 'EQUIPO UL': 6, 'LIGA GLOBAL': 5, 'OFICIOS': 7, 'RANGO': 8, 'COMUNIDAD': 6, 'QUIÉN ERES': 6, 'AVISOS': 8}
D = lambda s, t: '%s %s %s %s %s' % ('─' * RAYAS[t], s, t, s, '─' * RAYAS[t])

# ═══ EL PLAN: (clave, ID o None si es nuevo, nombre, color, mostrar aparte) ═══════════════════════════════════════════
P = {}
def rol(k, rid, nombre, color=0, aparte=False):
    P[k] = {'id': rid, 'nombre': nombre, 'color': color, 'aparte': aparte}
    return k

ORDEN = []
def blq(*ks):
    ORDEN.extend(ks)

# los divisores
blq(rol('d_mando', '1504200513175027913', D('♛', 'MANDO')))
blq(rol('directiva', '858495852610715679', R('👑', 'Directiva'), 0xF5C542, True))
blq(rol('d_equipo', '1098666134842122351', D('✠', 'EQUIPO UL')))
blq(rol('capitan', '1517215992772694166', R('🔥', 'Capitán'), 0xFF4D2E, True),
    rol('crew', '1265090643613712384', R('🐲', 'Crew UL'), 0xFF8A1F, True),
    rol('exowner', '1504196170388607167', R('🔰', 'Ex-Owner'), 0xC9A46A),
    rol('lideres', '1335779477514358876', R('🏛️', 'Líderes'), 0xB08D57),
    rol('guardian', '1335780136099774555', R('🛡️', 'Guardián'), 0x3FA9FF, True),
    rol('staff', '1222421810495098900', R('⚙️', 'Staff'), 0x79C7FF, True),
    rol('aspirante', None, R('🌱', 'Aspirante'), 0x8EF0B5),
    rol('casual', '1533392910534312068', R('🤝', 'Staff Casual'), 0xB8C0CC))
blq(rol('d_liga', None, D('⊕', 'LIGA GLOBAL')))
blq(rol('partner', '843368725779447868', R('💠', 'Partner'), 0x00E5C0, True),
    rol('web', '1576498304693440562', R('🌐', 'Staff Web'), 0x00B0F4),
    rol('repre', '1483943208882016398', R('🏳️', 'Representante'), 0x2BB3A3, True),
    rol('embajador', None, R('🗺️', 'Embajador de plaza'), 0x7DE2D1),
    rol('oficial', None, R('✔️', 'Cuenta Oficial'), 0x1DA1F2, True))
blq(rol('d_oficios', None, D('✎', 'OFICIOS')))
NIVELES = (('Novato ✦', 0), ('Intermedio ✦✦', 1), ('Pro ✦✦✦', 2))
for k, rid, e, base, tonos in (('org', '1504250873566597303', '🎯', 0xF01C8A, (0xF9A8D2, 0xF45BA8, 0xD10073)),
                               ('jur', '1504250938871906496', '💣', 0xFF3B5C, (0xFFB3C0, 0xFF7A8F, 0xE0002E)),
                               ('host', '1504250934195388526', '🎤', 0xB45CFF, (0xE1C2FF, 0xC88BFF, 0x8F2BFF))):
    nom = {'org': 'Organizador', 'jur': 'Jurado', 'host': 'Host'}[k]
    blq(rol(k, rid, R(e, nom), base))
    for t, i in NIVELES:
        blq(rol('%s_%d' % (k, i), None, '%s %s' % (nom, t), tonos[i]))
blq(rol('djv', '1504250936368038019', R('🎚️', 'DJ Virtual'), 0x5865F2),
    rol('djb', None, R('🤖', 'DJ Bot'), 0x8E9BFF),
    rol('editor', '1484001530230345748', R('🎬', 'Editor'), 0xFFB547),
    rol('disenador', '1177515081777561681', R('🎨', 'Diseñador'), 0xFF7AD9),
    rol('eq_nuevos', '1576263321013723377', R('🐣', 'Equipo Nuevos'), 0xFFD166),
    rol('eq_cyphers', '1582196652779897014', R('🎧', 'Equipo Cyphers'), 0xEF476F),
    rol('eq_regreso', '1582200983180542104', R('🔁', 'Equipo Regreso'), 0x06D6A0))
blq(rol('d_rango', '1221986101703741440', D('✪', 'RANGO')))
#: 🌟 el top 5 de cada vitrina (bot/roles_top.py, Dlx 15/12/2026): arriba del bloque, y aparte en la lista
blq(rol('top_temp', '1582619853766922361', R('🌟', 'Top 5 Temporada'), 0xFFD700, True),
    rol('top_comp', '1582619854991532112', R('💎', 'Top 5 Competitivo'), 0x00E5FF, True))
for k, rid, e, c in (('SSS', '1550996501868584990', '👑', 0xC77DFF), ('SS', '1550996520067928106', '⚡', 0x8FE8FF),
                     ('S', '1502241224910700574', '🐉', 0xFFD24A), ('A', '1502241261493682207', '🏆', 0xFF6B7A),
                     ('B', '1502241301066678362', '🗡️', 0x5CE6A5), ('C', '1502241353663250472', '🔥', 0x6B8FE8),
                     ('D', '1502241394318770347', '🏹', 0xD8DEE8), ('E', '1502241424094003293', '⚓', 0xC98A4B)):
    blq(rol('rg_' + k, rid, R(e, 'Rango ' + k), c))
ELO = ((1600, 0xFF2E93), (1500, 0xFF4FD8), (1400, 0xE070FF), (1300, 0xC77DFF), (1200, 0x9C8CFF), (1100, 0x7A9CFF),
       (1000, 0x4FD1C5), (900, 0x7ED957), (800, 0xC9D86B), (700, 0xB8C0CC))
for n, c in ELO:
    blq(rol('elo_%d' % n, None, R('📈', 'ELO %d+' % n), c))
for i, (rid, c) in enumerate((('1582220642072395817', 0xFFE066), ('1483941636655550524', 0xFFD43B), ('1483941607836487710', 0xFCC419),
                              ('1483941609442775183', 0xFAB005), ('1483941605764497581', 0xF59F00), ('1483941638022889503', 0xF08C00))):
    blq(rol('g%d' % i, rid, R('🧬', 'G%d' % i), c))
blq(rol('d_comunidad', '869304469115002920', D('✦', 'COMUNIDAD')))
blq(rol('pase_t', '1054496803548049463', R('🎟️', 'Pase T'), 0xFF9F1C),
    rol('pase_p', '1563941336531607575', R('🎟️', 'Pase Premium'), 0xFF9F1C),
    rol('vipmas', '1531136110518992947', R('✨', 'VIP+'), 0xFFD700),
    rol('vip', '854373106638389248', R('✨', 'VIP'), 0xFFE680),
    rol('club', '1508922637274054686', R('🐲', 'Club UL'), 0xFF6B35),
    rol('veterano', '858495849611657257', R('🏅', 'Veterano'), 0xCD7F32),
    'booster',
    rol('miembro', '1101257512273055745', R('🏴', 'Miembro'), 0xD0D4DC),
    rol('invitado', '1206980203352690749', R('🆕', 'Invitado'), 0x9AA3AF),
    rol('participante', '1519535973849895022', R('✅', 'Participante'), 0x57F287),
    rol('suplente', '1519536154230390934', R('⏳', 'Suplente'), 0xFEE75C),
    rol('inactivo', '1145246312812527626', R('💤', 'Inactivo'), 0x747F8D))
blq(rol('d_quien', '1114285122573844583', D('◈', 'QUIÉN ERES')))
blq('paises')
blq(rol('freestyler', '1054571965781921834', R('🎤', 'Freestyler'), 0xFF8C42),
    rol('competidor', '1562354307121020999', R('⚔️', 'Competidor'), 0xFF5A5F),
    rol('mc', '1140814925174939710', R('🎵', 'M.C'), 0xFFC857),
    rol('rapero', '1091123417664733296', R('🧢', 'Rapero'), 0x4ECDC4),
    rol('beatmaker', '858485142981181440', R('🎹', 'Beatmaker'), 0x9D4EDD),
    rol('artista', '1091123112562667642', R('🎧', 'Artista'), 0xC77DFF),
    rol('fanatico', '841054967443357708', R('💞', 'Fanático'), 0xFF8FAB),
    rol('hombre', '1519722462986899507', R('👨', 'Hombre')), rol('mujer', '1519722533841145956', R('👩', 'Mujer')),
    rol('mas18', '1519722855363772476', '+18'), rol('menos18', '1519722662333517985', '-18'))
blq('pases')
blq(rol('d_avisos', '847499147115757578', D('♪', 'AVISOS')))
#: 🔔 los avisos que cada uno elige en el panel de avisos (bot/pings.js), sin color (no pintan el nombre). Y el rol temporal
#: que Dlx da con Dyno para ver el canal de elegirlos (Dlx, 15/12/2026)
blq(rol('elegir', None, R('🔔', 'Elegir avisos')),
    rol('p_anuncios', None, R('📢', 'Anuncios')), rol('p_eventos', None, R('⚔️', 'Eventos')),
    rol('dinamicas', '1579303994860511352', R('🎯', 'Dinámicas')), rol('p_cyphers', None, R('🎙️', 'Cyphers')),
    rol('p_juegos', None, R('🎮', 'Juegos de ULAYA')), rol('p_escritas', None, R('✍️', 'Escritas')),
    rol('p_drops', None, R('🎁', 'Drops y sorteos')), rol('p_encuestas', None, R('🗳️', 'Encuestas')),
    rol('ea', '1502542837168734228', 'EA'))

#: arriba de todo, en este orden: los bots y los personales (Dlx: «los roles personales van a seguir bastante arriba»)
ARRIBA = ['1225600073585393764', '1266501645064343575', '1218988520279117874', '1265655444588986483', '1506021592495554753',
          '843692087258251265', '1075524507864940574', '843699155753893938', '1537316199686209608', '1575929683730759771']
BOOSTER = '852912417997324329'
#: se juntan (a cada uno de estos, el rol de la derecha) y después se guardan y se borran
JUNTAR = {'846124357754945576': 'capitan', '1502516569102749727': 'guardian', '1153870607071588555': 'repre'}
BORRAR = ['846124357754945576', '1502516569102749727', '1153870607071588555', '1222215599770439730', '1502584257594527875']
#: los divisores chicos, y qué roles los dan
DIVISORES = {'d_mando': ['directiva'], 'd_equipo': ['capitan', 'crew', 'exowner', 'lideres', 'guardian', 'staff', 'aspirante', 'casual'],
             'd_liga': ['partner', 'web', 'repre', 'embajador', 'oficial'],
             'd_oficios': ['org', 'jur', 'host', 'djv', 'djb', 'editor', 'disenador', 'eq_nuevos', 'eq_cyphers', 'eq_regreso']}


def _n(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')).lower() if c.isalnum())


def _pedir(s, metodo, ruta, **kw):
    for _ in range(6):
        r = s.request(metodo, API + ruta, timeout=60, **kw)
        if r.status_code != 429:
            return r
        time.sleep(float(r.json().get('retry_after', 1)) + 0.4)
    return r


def miembros(s):
    out, after = [], '0'
    while True:
        r = _pedir(s, 'GET', '/guilds/%s/members' % G, params={'limit': 1000, 'after': after})
        if not r.ok:
            sys.exit('  🔴 la lista de miembros: %s' % r.status_code)
        ms = r.json()
        if not ms:
            break
        out += ms
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    return out


def main(argv):
    import requests
    import fotos as F
    aplicar = '--aplicar' in argv
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json', 'X-Audit-Log-Reason': RAZON})
    roles = {r['id']: r for r in _pedir(s, 'GET', '/guilds/%s/roles' % G).json()}
    por_nombre = {_n(r['name']): r['id'] for r in roles.values()}
    hacer = lambda que: print(('  ✅ ' if aplicar else '  · ') + que)

    # 1 · juntar
    ms = miembros(s)
    for viejo, k in JUNTAR.items():
        if viejo not in roles:
            continue
        nuevo = P[k]['id']
        falta = [m['user']['id'] for m in ms if viejo in m['roles'] and nuevo not in m['roles']]
        hacer('%s → %s: %d personas' % (roles[viejo]['name'], P[k]['nombre'], len(falta)))
        if aplicar:
            for q in falta:
                _pedir(s, 'PUT', '/guilds/%s/members/%s/roles/%s' % (G, q, nuevo))
    # 2 · guardar y borrar
    sobran = [x for x in BORRAR if x in roles]
    if sobran:
        hacer('guardar y borrar: ' + ', '.join(roles[x]['name'] for x in sobran))
        if aplicar:
            import roles_archivar as RA
            RA.archivar(s, sobran, borrar=True)
    # 3 · crear lo nuevo (si ya existe uno con ese nombre, se usa ése)
    for k, x in P.items():
        if x['id']:
            continue
        ya = por_nombre.get(_n(x['nombre']))
        if ya:
            x['id'] = ya
            continue
        hacer('crear «%s»' % x['nombre'])
        if aplicar:
            r = _pedir(s, 'POST', '/guilds/%s/roles' % G, data=json.dumps({'name': x['nombre'], 'color': x['color'], 'hoist': x['aparte'],
                                                                          'permissions': '0', 'mentionable': False}))
            if not r.ok:
                sys.exit('  🔴 crear %s: %s %s' % (x['nombre'], r.status_code, r.text[:160]))
            x['id'] = r.json()['id']
            roles[x['id']] = r.json()
    # 4 · nombre, color y «mostrar aparte»
    cambios = 0
    for k, x in P.items():
        r = roles.get(x['id'])
        if not r:
            continue
        cuerpo = {}
        if r['name'] != x['nombre']:
            cuerpo['name'] = x['nombre']
        if r['color'] != x['color'] and not r.get('managed'):
            cuerpo['color'] = x['color']
        if bool(r['hoist']) != x['aparte']:
            cuerpo['hoist'] = x['aparte']
        if not cuerpo:
            continue
        cambios += 1
        if not aplicar:
            continue
        rr = _pedir(s, 'PATCH', '/guilds/%s/roles/%s' % (G, x['id']), data=json.dumps(cuerpo))
        if not rr.ok and 'name' in cuerpo and len(cuerpo) > 1:
            # el de la suscripción (Pase T) no deja cambiar todo: se prueba sólo el nombre
            rr = _pedir(s, 'PATCH', '/guilds/%s/roles/%s' % (G, x['id']), data=json.dumps({'name': cuerpo['name']}))
        if not rr.ok:
            print('  ⚠️ %s: Discord dijo %s %s' % (x['nombre'], rr.status_code, rr.text[:120]))
    hacer('%d roles con nombre, color o «mostrar aparte» nuevos' % cambios)
    # 5 · los niveles del Pase, al estilo nuevo
    import roles_pase as RP
    pases = sorted(((int(''.join(c for c in _n(r['name']) if c.isdigit())), r['id']) for r in roles.values()
                    if _n(r['name']).startswith('pase') and _n(r['name'])[4:].isdigit()), reverse=False)
    renom = [(n, rid) for n, rid in pases if roles[rid]['name'] != RP.nombre_nivel(n)]
    hacer('%d niveles del Pase al estilo nuevo (%s)' % (len(renom), RP.nombre_nivel(17)))
    if aplicar:
        for n, rid in renom:
            _pedir(s, 'PATCH', '/guilds/%s/roles/%s' % (G, rid), data=json.dumps({'name': RP.nombre_nivel(n)}))
    # 6 · el orden
    roles = {r['id']: r for r in _pedir(s, 'GET', '/guilds/%s/roles' % G).json()} if aplicar else roles
    # ⚠️ los roles recién creados quedan TODOS en la posición 1 (el 14/12 fueron 25 repetidas): con eso el bot «está» más
    # abajo de lo que está y Discord niega el orden con «Missing Permissions». Mover uno solo hace que renumere todo
    if aplicar and len(roles) != len({r['position'] for r in roles.values()}):
        abajo = min((r for r in roles.values() if r['id'] != G), key=lambda r: (r['position'], int(r['id'])))
        _pedir(s, 'PATCH', '/guilds/%s/roles' % G, data=json.dumps([{'id': abajo['id'], 'position': 1}]))
        roles = {r['id']: r for r in _pedir(s, 'GET', '/guilds/%s/roles' % G).json()}
    yo = _pedir(s, 'GET', '/users/@me').json()['id']
    mio = max(roles[x]['position'] for x in _pedir(s, 'GET', '/guilds/%s/members/%s' % (G, yo)).json()['roles'])
    paises = [r['id'] for r in sorted(roles.values(), key=lambda r: -r['position'])
              if '﹒' in r['name'] and r['name'][0] in '🔴🟡🔵🟢⚪' and r['id'] not in {x['id'] for x in P.values()}]
    pase_ids = [rid for n, rid in pases]
    lista = list(ARRIBA)
    for k in ORDEN:
        if k == 'paises':
            lista += paises
        elif k == 'pases':
            lista += pase_ids
        elif k == 'booster':
            lista.append(BOOSTER)
        elif P[k]['id']:
            lista.append(P[k]['id'])
    lista = [x for x in lista if x in roles]
    resto = [r['id'] for r in sorted(roles.values(), key=lambda r: -r['position'])
             if r['id'] not in lista and r['id'] != G and r['position'] < mio]
    final = [x for x in lista + resto if roles[x]['position'] < mio]
    pos = {x: len(final) - i for i, x in enumerate(final)}
    mover = [{'id': x, 'position': p} for x, p in pos.items() if roles[x]['position'] != p]
    hacer('el orden: %d roles en su lugar nuevo' % len(mover))
    if aplicar and mover:
        r = _pedir(s, 'PATCH', '/guilds/%s/roles' % G, data=json.dumps(mover))
        print('     %s' % ('listo' if r.ok else 'Discord dijo %s %s' % (r.status_code, r.text[:200])))
    # 7 · los divisores chicos
    ms = miembros(s) if aplicar else ms
    for d, ks in DIVISORES.items():
        did = P[d]['id']
        ids = {P[k]['id'] for k in ks if P[k]['id']}
        falta = [m['user']['id'] for m in ms if not m['user'].get('bot') and ids & set(m['roles']) and did not in m['roles']]
        hacer('divisor %s a %d personas' % (P[d]['nombre'].strip('─ '), len(falta)))
        if aplicar and did:
            for q in falta:
                _pedir(s, 'PUT', '/guilds/%s/members/%s/roles/%s' % (G, q, did))
    if not aplicar:
        print('\n(sin --aplicar no toco nada)')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
