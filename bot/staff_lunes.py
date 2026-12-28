# -*- coding: utf-8 -*-
"""💼 EL SUELDO FIJO DEL STAFF, CADA LUNES (25/12/2026). El pago, el Premium y los avisos viven en bot/staff_lunes.js.

    python bot/staff_lunes.py                  el ensayo: a quién le tocaría este lunes, sin pagar ni mandar nada
    python bot/staff_lunes.py --lunes FECHA    lo mismo, para otro lunes (AAAA-MM-DD)
    python bot/staff_lunes.py --auditar        cada evento del período: quién hizo qué, de dónde sale y qué falta (con --lunes, otro)
    python bot/staff_lunes.py --auto           el self-check, sin red

Dlx, 24/12/2026, sobre lo que pide la gente que ayuda: «algo parecido a un salario», «algo seguro». Y el 25/12: «¿por qué
sólo a los que estén en el equipo de DRA? Podemos dar 500»; «tendríamos que monitorear la actividad de cada uno y
notificarles de esto»; «Construir el conteo de cada lunes con los avisos, sí».

LA REGLA
  · Cada lunes, `puntos` (500) Puntos de Tienda y el Pase Premium a quien AYUDÓ en al menos un evento de CUALQUIER servidor
    de la Liga en los `dias` (28) días de antes de ese lunes. No es comisión: es lo mismo ayudar una vez o diez.
  · Ayudar = estar en el anuncio del evento como organizador, host, jurado o DJ, o haber votado una de sus batallas en
    #veredictos. Y sólo cuenta lo que el bot confirma: la llave está cargada (`datos/llaves_t1.json`: una sacada no está)
    y tiene campeón.
  · Y haber PUBLICADO la llave, con rol de organizador, host o staff (o siendo el dueño) en ese servidor
    (`datos/publicadores_llaves.json`, bot/publicadores.py): cuenta como organizador aunque el anuncio nombre a otro, porque
    ayudaron los dos. Sin ese rol, un bot o la cuenta del propio servidor no se paga: queda «por revisar» para Dlx. Medido el
    25/12/2026: 36 de 76 eventos no decían quién organizó, y a 28 los había publicado alguien de la Lista con rol.
  · Más el Staff de la página que esté activo: eso lo sabe el objeto (bot/staff_web.js) y lo suma él, una sola vez.
  · LA CUENTA, CON CERTEZA O NADA: la del anuncio, la del voto, o un nombre que es UNA persona de la Lista (su nombre, un
    AKA registrado o su usuario de Discord). Si no, no se paga: va a «sin identificar» para que Dlx lo mire.
  · No cuentan los organizadores observados (`datos/organizadores_observados.json`), ni Dlx.

LA AUDITORÍA (Dlx, 25/12/2026: «bien estricta y detallista… para que podamos ver el problema de raíz»): `auditar()` mira evento
por evento, y lo que no se resuelve viaja en `huecos`, con el motivo en palabras simples, a la lista del Dashboard.

CUÁNDO: la semana del lunes L cuenta los eventos de L menos 28 días al domingo de antes de L. Se paga desde el lunes, en
la primera vuelta del ciclo, y en cualquiera de esa semana si ese día no corrió o alguien se identificó después: la llave
del pago es el lunes, así que nunca sale dos veces. Si la última ayuda no alcanza para el lunes que viene, ese mismo
lunes (7 días antes de perderlo) va el aviso.

EL INTERRUPTOR es `activo` en `datos/staff_lunes.json`. Apagado, el objeto recibe la lista y se la muestra a Dlx en el
Dashboard, y nada más: ni puntos, ni Premium, ni avisos. ⚠️ Los Discord IDs y los nombres van directo al objeto con el
paquete del Pase (`pase.armar()`, clave `staff_lunes`): nunca al repo, a la página ni al log del ciclo.
"""
import datetime as dt
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
ARCHIVO = os.path.join(BASE, 'datos', 'staff_lunes.json')
ROLES = ('org', 'host', 'jurado', 'dj')
#: con qué se da por segura una identidad (`nombres.Reconocer.quien()`). «Los números como letras» queda afuera: es un parecido
SEGURO = ('cuenta', 'lista', 'alias', 'discord')
SNOW = re.compile(r'^[0-9]{5,25}$')
MAX_GENTE = 400


def _json(*ruta, defecto=None):
    try:
        with io.open(os.path.join(BASE, *ruta), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def ajuste(d=None):
    """`{activo, puntos, dias, desde}` del interruptor. Lo que falta o está mal escrito queda en lo decidido, y APAGADO."""
    d = (_json('datos', 'staff_lunes.json') or {}) if d is None else d
    p, n = d.get('puntos'), d.get('dias')
    return {'activo': d.get('activo') is True,
            'puntos': p if type(p) is int and 0 < p <= 5000 else 500,
            'dias': n if type(n) is int and 7 <= n <= 90 else 28,
            # el primer lunes que se paga: prenderlo un sábado no paga el lunes que ya pasó
            'desde': d['desde'] if re.match(r'^\d{4}-\d{2}-\d{2}$', str(d.get('desde') or '')) else '2027-01-04'}


def lunes_de(dia):
    return dia - dt.timedelta(days=dia.weekday())


def con_campeon(L):
    """¿La llave se cerró con campeón?"""
    return any(len(r) > 1 and r[0] and str(r[1]).lower().startswith('campe') for r in (L or {}).get('tabla') or [])


class Cuentas:
    """De un nombre o una cuenta a LA cuenta de esa persona. `quien(nombre, did, sv)` → `(cuenta, nombre)`, o `('', '')`."""

    def __init__(self, padron, alias=None, discord=None, otras=None, por_servidor=None):
        import nombres as NB
        self.NB = NB
        self.R = NB.Reconocer(padron, alias, discord)
        # 🔴 dos filas de la Lista con el mismo nombre escrito igual y cuentas distintas no dicen cuál es
        self.de = {}
        for p in padron or []:
            if p.get('raw') and SNOW.match(str(p.get('discord_id') or '')):
                self.de.setdefault(p['raw'], set()).add(str(p['discord_id']))
        # las otras cuentas de una persona (`cuentas` de akas_a_mano.json): cobra la de la Lista
        self.otras = {}
        for quien, ids in (otras or {}).items():
            raw = self.R.quien(quien)[0]
            for i in ids or []:
                if raw:
                    self.otras[str(i)] = raw
        self.ps = {sv: {NB.clave(a): p for a, p in (m or {}).items() if NB.clave(a)} for sv, m in (por_servidor or {}).items()}

    def _de_raw(self, raw):
        ids = self.de.get(raw) or set()
        return next(iter(ids)) if len(ids) == 1 else ''

    def por_nombre(self, nombre, sv=''):
        n = (self.ps.get(sv) or {}).get(self.NB.clave(self.NB.limpio(nombre))) or nombre
        raw, por = self.R.quien(n)
        did = self._de_raw(raw) if raw and por in SEGURO else ''
        return (did, raw) if did else ('', '')

    def quien(self, nombre, did='', sv=''):
        did = str(did or '')
        if SNOW.match(did):
            raw = self.R.did.get(did) or self.otras.get(did)
            if raw:
                return self._de_raw(raw) or did, raw
            # una cuenta que no está en la Lista: es de alguien, pero si su nombre es el de OTRA cuenta de la Lista, puede ser
            # la segunda cuenta de esa persona. No se adivina
            if self.por_nombre(nombre, sv)[0]:
                return '', ''
            return did, self.NB.limpio(nombre) or 'Sin nombre'
        return self.por_nombre(nombre, sv)


#: qué roles de Discord dicen que publicar la llave fue organizar (los de `publicadores.roles_en()`; «jurado» solo no alcanza)
ORGANIZAN = {'organizador', 'host', 'staff', 'dueño'}


def publico(x, sv, servidores=None):
    """De lo guardado de quien publicó la llave: `(cuenta, nombre, motivo)`. Con cuenta, ayudó; sin ella, por qué no. Pura."""
    import nombres as NB
    if not x:
        return '', '', 'Todavía no se leyó quién publicó la llave.'
    if x.get('borrado'):
        return '', '', 'Borraron el mensaje de la llave: no se sabe quién la publicó.'
    n = NB.limpio(x.get('n')) or str(x.get('u') or '')
    if x.get('bot'):
        return '', n, 'La llave la publicó un bot (%s): no dice quién organizó.' % n
    if NB.clave(n) and NB.clave(n) == NB.clave((servidores or {}).get(sv)):
        return '', n, 'La publicó la cuenta del servidor (%s), que no es una persona.' % n
    if x.get('rol') is None:
        return '', n, 'La publicó %s, que ya no está en el servidor.' % n
    if not ORGANIZAN & set(x['rol']):
        return '', n, 'La publicó %s, que no tiene rol de organizador, host ni staff ahí.' % n
    return str(x.get('id') or ''), n, ''


def ayudas(llaves, F, gente, desde, hasta, GE, autores=None, pubs=None, servidores=None):
    """`[{n, sv, dia, rol, nombre, did, de}]` de los eventos con campeón entre `desde` y `hasta` (el último, afuera).
    `autores`, `{huella: cuenta}` de la Lista: quien escribió «Yo» en su anuncio es quien lo publicó (`autor_h`).

    `pubs`: lo de `publicadores.leer()`. `de`: de dónde salió el dato («anuncio», «guardado», «publicó la llave», «votó»).
    El staff, del anuncio (que trae las cuentas); si el anuncio ya rotó, de lo guardado en `datos/gente_eventos.json`."""
    import nombres as NB
    out = []
    for n, L in llaves.items():
        try:
            dia = dt.date.fromisoformat(str((L or {}).get('dia')))
        except ValueError:
            continue
        if not desde <= dia < hasta or not con_campeon(L):
            continue
        L = dict(L, n=n)
        g = (gente or {}).get(str(n)) or {}
        p = GE.anuncio(L, F) or F.por_msg.get(str(g.get('an') or '')) or {}

        P = (pubs or {}).get(str(n)) or {}
        # el que publicó, por sus nombres: «ORGANIZADOR: csgo47» es la cuenta `csgo47.` que publicó esa misma llave
        suyos = {NB.clave(NB.limpio(P.get(k))) for k in ('n', 'u')} - {'', None} if P.get('id') and not P.get('bot') else set()

        def suma(rol, nombre, did='', de='anuncio' if p else 'guardado'):
            nombre = _sin_numero(nombre)
            if not did and NB.clave(NB.limpio(nombre)) in suyos:
                did = P['id']
            if not did and nombre.lower().strip(' .') == 'yo':
                did = (autores or {}).get(str(p.get('autor_h') or '')) or ''
                nombre = 'Yo (quien publicó el anuncio)'
            if nombre:
                out.append({'n': str(n), 'sv': L.get('sv') or '', 'dia': dia, 'rol': rol, 'nombre': nombre,
                            'did': str(did or ''), 'de': de})
        orgs = [(o.get('n'), o.get('id')) for o in p.get('orgs') or [] if o.get('n')]
        for x, d in orgs or ([(p['organizador'], '')] if p.get('organizador') else
                             [(x.get('n'), '') for x in (g.get('staff') or {}).get('org') or []]):
            for y in [x] if d else _partir(x):
                suma('org', y, d)
        cu = p.get('staff_cuentas') or {}
        for rol in ROLES[1:]:
            xs = (p.get('staff') or {}).get(rol) or [x.get('n') for x in (g.get('staff') or {}).get(rol) or []]
            for x in xs:
                for y in [x] if cu.get(x) else _partir(x):
                    suma(rol, y, cu.get(x))
        # 🧑‍⚖️ los que votaron, con su cuenta (`jurados.json`): el mismo cruce que «el jurado» de la página del evento
        jur = set()
        for b in GE.jurado(L, F, con_voto=True):
            jur |= set((F.votos[b['_voto']['i']].get('v') or {}))
        for j in sorted(jur):
            suma('jurado', F.por_id.get(str(j)) or F.jnombre.get(str(j)) or 'jurado', j, 'votó')
        did, nom, _por = publico(P, L.get('sv') or '', servidores)
        if did:
            suma('org', F.por_id.get(did) or nom or 'Sin nombre', did, 'publicó la llave')
    return out


def _partir(s):
    import nombres as NB
    return NB.partir(s) or [s]


def _sin_numero(s):
    """Sin la numeración de la plantilla: «1-Yo», «1 | Adriagner» (el mismo recorte que `mes_otros`)."""
    return re.sub(r'^\s*\d{1,2}\s*[|\-–.)]\s*', '', str(s or '')).strip()


def contar(ays, C, observado=lambda did: False, dueno=''):
    """`(por, sin)`: lo que ayudó cada cuenta y lo de los que no se sabe quiénes son, evento por evento. Pura."""
    import nombres as NB
    por, sin = {}, {}
    for a in ays:
        if not a['did'] and (not NB.es_nombre(a['nombre']) or not NB.limpio(a['nombre'])):
            continue                                     # «a confirmar», «el público»: no es nadie
        q, n = C.quien(a['nombre'], a['did'], a['sv'])
        if q and (q == dueno or observado(q)):
            continue
        if q:
            x = por.setdefault(q, {'n': n, 'evs': {}, 'roles': set()})
            x['evs'][a['n']] = a['dia']
            x['roles'].add(a['rol'])
        else:
            x = sin.setdefault(NB.clave(NB.limpio(a['nombre'])) or a['did'], {'n': a['nombre'], 'evs': {}, 'svs': set()})
            x['evs'][a['n']] = a['dia']
            x['svs'].add(a['sv'])
    return por, sin


def armar(lunes, dias, ays, C, **op):
    """Lo que viaja al objeto: `{lunes, gente, sin}`. Pura.

    `gente`: `[{q, n, ev, ult, roles, cobra, pierde}]`, uno por cuenta: `ev` eventos (no cargos), `ult` el día de la última
    ayuda, `cobra` 1 si ayudó en los `dias` de antes de este lunes (quien ayudó por primera vez esta semana cobra el que
    viene), `pierde` 1 si con lo que lleva ya no cobra el lunes que viene. `sin`: `[{n, ev, ult, sv}]`."""
    por, sin = contar(ays, C, **op)
    limite = lunes + dt.timedelta(days=7 - dias)         # con una ayuda de este día en adelante, el lunes que viene cobra
    gente = [{'q': q, 'n': NBlimpio(x['n'])[:60], 'ev': len(x['evs']), 'ult': max(x['evs'].values()).isoformat(),
              'roles': [r for r in ROLES if r in x['roles']], 'cobra': int(min(x['evs'].values()) < lunes),
              'pierde': int(max(x['evs'].values()) < limite)}
             for q, x in por.items()]
    gente.sort(key=lambda x: (-x['ev'], x['n'].lower(), x['q']))
    ls = [{'n': str(x['n'])[:60], 'ev': len(x['evs']), 'ult': max(x['evs'].values()).isoformat(),
           'sv': sorted(x['svs'])[:4]} for x in sin.values()]
    ls.sort(key=lambda x: (-x['ev'], x['n'].lower()))
    return {'lunes': lunes.isoformat(), 'gente': gente[:MAX_GENTE], 'sin': ls[:60]}


def auditar(llaves, F, ays, C, pubs, desde, hasta, servidores=None, observado=lambda did: False, dueno=''):
    """🔎 Evento por evento: `[{n, sv, dia, ev, part, pub, org, host, jurado, dj, notas, faltan}]`. Pura.

    `pub`: `{n, rol}`. En cada cargo, `[(nombre, de dónde salió, por qué no cuenta o '')]`. `notas`: lo que no cuadra pero está
    resuelto (el anuncio no dice quién organizó, lo publicó otro…). `faltan`: lo que Dlx tiene que mirar."""
    import nombres as NB
    de = {}
    for a in ays:
        de.setdefault(a['n'], []).append(a)
    out = []
    for n, L in llaves.items():
        try:
            dia = dt.date.fromisoformat(str((L or {}).get('dia')))
        except ValueError:
            continue
        if not desde <= dia < hasta or not con_campeon(L):
            continue
        n, sv = str(n), L.get('sv') or ''
        x = (pubs or {}).get(n) or {}
        did, nom, por = publico(x, sv, servidores)
        r = {'n': n, 'sv': sv, 'dia': dia, 'ev': str(L.get('nombre') or ''), 'part': L.get('participantes') or 0,
             'pub': {'n': nom, 'rol': x.get('rol') or []}, 'notas': [], 'faltan': [], **{k: [] for k in ROLES}}
        cuentan, sin, orgs = set(), [], {}
        for a in de.get(n) or []:
            if not a['did'] and (not NB.es_nombre(a['nombre']) or not NB.limpio(a['nombre'])):
                continue
            q, quien = C.quien(a['nombre'], a['did'], sv)
            no = ('no se sabe qué cuenta es' if not q else 'eres tú' if q == dueno else 'está en observación' if observado(q) else '')
            if no.startswith('no se'):
                sin.append(NB.limpio(a['nombre']) or a['nombre'])
            r[a['rol']].append((NB.limpio(quien) or quien or a['nombre'], a['de'], no))
            if q and not no:
                cuentan.add(q)
            if a['rol'] == 'org':
                orgs.setdefault(a['de'], set()).add(q or a['nombre'])
        dicho = set().union(*(v for k, v in orgs.items() if k != 'publicó la llave')) if orgs else set()
        if not dicho:
            r['notas'].append('el anuncio no dice quién organizó' if any(a['de'] == 'anuncio' for a in de.get(n) or []) else 'sin anuncio que diga quién organizó')
        elif orgs.get('publicó la llave') and not orgs['publicó la llave'] & dicho:
            r['notas'].append('la publicó alguien que el anuncio no nombra como organizador')
        if not cuentan and not any(o[2] == 'eres tú' for k in ROLES for o in r[k]):
            r['faltan'].append('Sólo figura alguien en observación, que no cobra.' if any(o[2] == 'está en observación' for k in ROLES for o in r[k])
                               else 'No se sabe quién ayudó.')
        # si el anuncio ya dice quién organizó, quién apretó «publicar» no cambia a quién se le paga
        if por and not dicho:
            r['faltan'].append(por)
        elif por:
            r['notas'].append(por)
        for s in dict.fromkeys(sin):
            r['faltan'].append('No sé qué cuenta es «%s».' % s)
        out.append(r)
    return sorted(out, key=lambda r: (r['sv'], r['dia'], int(r['n']) if r['n'].isdigit() else 0))


def huecos(filas):
    """Lo que viaja a la lista de Dlx: `[{n, sv, dia, por}]`, lo más nuevo primero. Pura."""
    xs = [{'n': (r['ev'] or 'Evento #' + r['n'])[:60], 'sv': r['sv'], 'dia': r['dia'].isoformat(), 'por': ' '.join(r['faltan'])[:240]} for r in filas if r['faltan']]
    return sorted(xs, key=lambda x: x['dia'], reverse=True)[:60]


def NBlimpio(s):
    import nombres as NB
    return NB.limpio(s) or str(s or '')


def hoy_et():
    import zoneinfo
    return dt.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date()


def fuentes(con_pub=True):
    """Lo que se lee para contar, una vez, sin red: `{C, F, gente, autores, pubs, svs, op}`. `op`: a quién no se le cuenta (Dlx
    y los observados). Lo usa también el extra de cada mes (bot/staff_mes.py): quién ayudó en qué se cuenta en un solo lugar."""
    import anuncios as AN
    import gente_evento as GE
    import publicadores as PU
    import verificar_llaves as VL
    am = _json('datos', 'akas_a_mano.json', defecto={}) or {}
    C = Cuentas(_json('datos', 'padron.json', defecto=[]), (_json('datos', 'akas.json', defecto={}) or {}).get('alias'),
                (_json('.cache', 'apodos_discord.json', defecto={}) or {}).get('nombres'), am.get('cuentas'), am.get('por_servidor'))
    obs = VL.observados()
    return {'C': C, 'F': GE.Fuentes(), 'gente': _json('datos', 'gente_eventos.json', defecto={}),
            'autores': {AN.huella_cuenta(d): d for d in list(C.R.did) + list(C.otras)}, 'pubs': PU.leer() if con_pub else {},
            'svs': {k: (v or {}).get('nombre') for k, v in ((_json('datos', 'servidores.json', defecto={}) or {}).get('servidores') or {}).items()},
            'op': {'observado': lambda q: VL.huella_de(q) in obs, 'dueno': AN.DUENO}}


def ayudas_de(X, desde, hasta):
    """`ayudas()` con lo de `fuentes()`."""
    import gente_evento as GE
    return ayudas(X['F'].llaves, X['F'], X['gente'], desde, hasta, GE, X['autores'], X['pubs'], X['svs'])


def tarjetas(ays, C, **op):
    """🪪 Lo de la tarjeta de staff (27/12/2026): `[[cuenta, cargos, eventos, primera ayuda, última]]` de TODA la temporada, no de
    los 28 días del sueldo. Pura."""
    por, _sin = contar(ays, C, **op)
    return sorted([q, [r for r in ROLES if r in x['roles']], len(x['evs']), min(x['evs'].values()).isoformat(), max(x['evs'].values()).isoformat()]
                  for q, x in por.items())[:MAX_GENTE]


def ciclo(lunes=None, aj=None, filas=False, con_pub=True):
    """El paquete de este lunes con los datos de verdad: `{activo, puntos, dias, lunes, gente, sin, huecos}`. Sin red.
    `filas`: en vez del paquete, lo de `auditar()`. `con_pub=False`: como era sin quien publicó la llave (para comparar)."""
    aj = ajuste() if aj is None else aj
    hoy = hoy_et()
    lunes = lunes or lunes_de(hoy)
    aj = dict(aj, activo=aj['activo'] and lunes.isoformat() >= aj['desde'])
    X = fuentes(con_pub)
    C, F, op = X['C'], X['F'], X['op']
    desde, hasta = lunes - dt.timedelta(days=aj['dias']), max(lunes, hoy + dt.timedelta(days=1))
    ays = ayudas_de(X, desde, hasta)
    au = auditar(F.llaves, F, ays, C, X['pubs'], desde, hasta, X['svs'], **op)
    if filas:
        return au
    aj.pop('desde')
    from comun import temporada as T
    todas = ayudas_de(X, dt.date.fromisoformat(T.FECHAS[T.ACTUAL][0]), hasta)
    return dict(aj, huecos=huecos(au), tarjetas=tarjetas(todas, C, **op), **armar(lunes, aj['dias'], ays, C, **op))


def _self_check():
    mal = [0]

    def ok(c, q, extra=''):
        mal[0] += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, '' if c else '  %s' % (extra,)))
    D = dt.date
    pad = [{'raw': 'Nc', 'discord_id': '111111'}, {'raw': 'Ana', 'discord_id': '222222'}, {'raw': 'Sinc', 'discord_id': ''},
           {'raw': 'Sol', 'discord_id': '333333'}, {'raw': 'SOL', 'discord_id': '444444'}, {'raw': 'Lucky', 'discord_id': '555555'},
           {'raw': 'LEWITO', 'discord_id': '666666'}, {'raw': 'Luck', 'discord_id': '777777'}]
    C = Cuentas(pad, {'nachonc': 'Nc'}, {'222222': ['anita', 'anita_mc']}, {'Ana': ['999999']}, {'DDF': {'Luck': 'Lucky'}})
    ok(C.quien('NC 🇦🇷')[0] == C.quien('nachonc')[0] == '111111', 'NC y nachonc son la misma persona, por el AKA registrado')
    ok(C.quien('anita_mc')[0] == '222222' and C.quien('otra cosa', '999999')[0] == '222222',
       'el usuario de Discord y la segunda cuenta van a la cuenta de la Lista')
    ok(C.quien('Sinc') == ('', '') and C.quien('sol') == ('', '') and C.quien('Nadie') == ('', '') and C.quien('l3wito') == ('', ''),
       'sin cuenta, dos con el mismo nombre, alguien que no está o un parecido: no se adivina')
    ok(C.quien('Luck', '', 'DDF')[0] == '555555' and C.quien('Luck', '', 'FFA')[0] == '777777', 'un nombre que en un servidor es otra persona')
    ok(C.quien('Bea', '888888') == ('888888', 'Bea') and C.quien('Ana', '888888') == ('', ''),
       'una cuenta que no está en la Lista cuenta, salvo que se llame como otra persona')
    L = D(2026, 12, 28)
    a = lambda n, dia, nombre, rol='org', did='', sv='FFA': {'n': n, 'sv': sv, 'dia': dia, 'rol': rol, 'nombre': nombre, 'did': did}
    ays = [a('1', D(2026, 12, 20), 'NC'), a('1', D(2026, 12, 20), 'nachonc', 'dj'), a('2', D(2026, 12, 27), 'Nc', 'host'),
           a('3', D(2026, 12, 6), 'Ana'), a('4', D(2026, 12, 1), 'Sinc'), a('4', D(2026, 12, 1), 'a confirmar', 'jurado'),
           a('5', D(2026, 12, 7), 'Lucky'), a('6', D(2026, 12, 9), 'x', did='123456'), a('6', D(2026, 12, 9), 'y', did='654321')]
    r = armar(L, 28, ays, C, observado=lambda q: q == '123456', dueno='654321')
    de = {x['q']: x for x in r['gente']}
    ok(set(de) == {'111111', '222222', '555555'} and de['111111']['ev'] == 2 and de['111111']['ult'] == '2026-12-27'
       and de['111111']['roles'] == ['org', 'host', 'dj'], 'uno por persona: dos eventos aunque ayudó en tres cargos', r)
    ok(de['222222']['pierde'] == 1 and de['555555']['pierde'] == 0 and de['111111']['pierde'] == 0,
       'con la última ayuda del 6 lo pierde el lunes 4; con una del 7, no', r)
    r2 = {x['q']: x for x in armar(L, 28, ays + [a('7', D(2026, 12, 29), 'Ana'), a('7', D(2026, 12, 29), 'Lucky'), a('7', D(2026, 12, 29), 'Zoe', did='888888')], C)['gente']}
    ok(r2['222222']['pierde'] == 0 and r2['222222']['cobra'] == 1 and r2['888888']['cobra'] == 0 and r2['888888']['pierde'] == 0,
       'si ayuda esa semana ya no lo pierde; quien ayuda por primera vez el martes cobra el lunes que viene', r2)
    ok(tarjetas(ays, C, observado=lambda q: q == '123456', dueno='654321')[0] == ['111111', ['org', 'host', 'dj'], 2, '2026-12-20', '2026-12-27'],
       'la tarjeta de staff: sus cargos, sus eventos y desde cuándo', tarjetas(ays, C))
    ok([x['n'] for x in r['sin']] == ['Sinc'], 'sin identificar: Sinc; «a confirmar» no es nadie', r['sin'])
    ok(lunes_de(D(2026, 12, 28)) == L and lunes_de(D(2027, 1, 3)) == L and lunes_de(D(2027, 1, 4)) == D(2027, 1, 4), 'el lunes de cada día')
    ok(con_campeon({'tabla': [['Ana', 'Campeón', 0]]}) and not con_campeon({'tabla': [['Ana', 'Semifinal', 0]]}), 'sólo la llave con campeón')

    import gente_evento as GE
    lla = {'9': {'nombre': 'PRUEBA', 'sv': 'FFA', 'dia': '2026-12-20', 'links': ['https://discord.com/channels/1/2/500'],
                 'tabla': [['Ana', 'Campeón', 0]], 'rondas': [{'r': 'Final', 'b': [[['Ana', 'Sol'], 'Ana', '']]}]},
           '8': {'nombre': 'SIN CERRAR', 'sv': 'FFA', 'dia': '2026-12-20', 'links': [], 'tabla': [['Ana', 'Semifinal', 0]]}}
    F = GE.Fuentes(llaves=lla, anuncios={'anuncios': [{'msg_id': '400', 'servidor': 'FFA', 'nombre': 'PRUEBA', 'cuando': '2026-12-20T15:00:00',
                                                       'orgs': [{'n': 'NC', 'id': '111111'}], 'autor_h': 'hh',
                                                       'staff': {'dj': ['Bea'], 'host': ['1-Yo']}, 'staff_cuentas': {'Bea': '888888'}}]},
                   jurados={'nombres': {'777777': 'Luck'}, 'votos': {'v': {'a': 'Ana', 'b': 'Sol', 'pub': 1797800400000, 'v': {'777777': 'a'}}}},
                   lista=[], cuentas={}, nombres_llaves={'500': {'anuncio': '400'}}, clave=GE._norm)
    x = ayudas(lla, F, {'8': {'staff': {'org': [{'n': 'Lucky'}]}}}, D(2026, 11, 30), L, GE, {'hh': '222222'})
    ok(sorted((y['rol'], y['did'], y['n']) for y in x) == [('dj', '888888', '9'), ('host', '222222', '9'), ('jurado', '777777', '9'),
                                                           ('org', '111111', '9')],
       'el organizador, el DJ, quien votó y «1-Yo» (quien publicó el anuncio), con su cuenta; la llave sin campeón no cuenta', x)
    ok(not ayudas(lla, F, {}, D(2026, 12, 21), L, GE), 'lo de antes de la ventana no cuenta')

    # ── 📌 quien publicó la llave, y la auditoría ──
    pb = lambda **x: dict({'id': '888888', 'n': 'Bea', 'u': 'bea.', 'bot': 0, 'rol': ['organizador'], 'msg': '1'}, **x)
    sv = {'SR': 'Snake Rap'}
    ok(publico(pb(), 'FFA', sv) == ('888888', 'Bea', '') and publico(pb(rol=['dueño']), 'FFA', sv)[0] == '888888', 'con rol en ese servidor, organizó')
    ok(not any(publico(pb(**x), 'SR', sv)[0] for x in ({'rol': []}, {'rol': ['jurado']}, {'rol': None}, {'bot': 1}, {'n': 'ＳＮＡＫＥ 🐍 ＲＡＰ'}))
       and publico({'borrado': 1}, 'SR', sv)[2] and publico(None, 'SR', sv)[2], 'sin rol, sólo jurado, fuera del servidor, un bot, la cuenta del servidor o borrada: no, y dice por qué')
    y = ayudas(lla, F, {}, D(2026, 11, 30), L, GE, {'hh': '222222'}, {'9': pb(id='333444', n='Dora')}, sv)
    ok(('org', '333444', 'publicó la llave') in {(q['rol'], q['did'], q['de']) for q in y} and ('org', '111111', 'anuncio') in {(q['rol'], q['did'], q['de']) for q in y},
       'publicó otro que el organizador del anuncio: cuentan los dos', y)
    F.por_msg['400']['orgs'] = [{'n': 'csgo47'}]
    y = ayudas(lla, F, {}, D(2026, 11, 30), L, GE, {}, {'9': pb(id='333444', n='BETELGEUSE', u='csgo47.', rol=[])}, sv)
    ok(('org', '333444') in {(q['rol'], q['did']) for q in y}, 'el organizador escrito con su usuario de Discord es la cuenta que publicó esa llave', y)
    F.por_msg['400']['orgs'] = []
    F.por_msg['400']['staff'], F.votos = {}, []
    vacia = lambda x: auditar(lla, F, ayudas(lla, F, {}, D(2026, 11, 30), L, GE, {}, {'9': x}, sv), C, {'9': x}, D(2026, 11, 30), L, sv)
    au = vacia(pb(rol=[], n='Saiko'))
    ok(len(au) == 1 and len(au[0]['faltan']) == 2 and 'Saiko' in huecos(au)[0]['por'] and huecos(au)[0]['n'] == 'PRUEBA', 'nadie reconocido: va a los huecos, con el motivo', au)
    ok(not vacia(pb())[0]['faltan'] and vacia(pb())[0]['org'] == [('Bea', 'publicó la llave', '')], 'con quien la publicó, el evento queda resuelto', vacia(pb()))
    ok(ajuste({}) == {'activo': False, 'puntos': 500, 'dias': 28, 'desde': '2027-01-04'} and ajuste({'activo': 1})['activo'] is False
       and ajuste({'activo': True, 'puntos': 9e9})['puntos'] == 500, 'apagado mientras no diga `true`, y los números raros no pasan')
    with io.open(ARCHIVO, encoding='utf-8') as f:
        ok(isinstance(json.load(f).get('activo'), bool), 'el interruptor de verdad está bien escrito')
    print('   %s staff_lunes.py' % ('🔴 %d mal' % mal[0] if mal[0] else '✅ todo bien'))
    return mal[0]


def ver_auditoria(filas):
    ver = lambda xs: ', '.join('%s [%s%s]' % (n, de, ' · ' + no if no else '') for n, de, no in xs) or '—'
    for r in filas:
        print('\n%s #%s %-5s %s · %s participantes · %s' % ('🔴' if r['faltan'] else '✅', r['n'], r['sv'], r['dia'], r['part'], r['ev'] or '(sin nombre)'))
        print('     publicó: %s%s' % (r['pub']['n'] or '—', ' (%s)' % ', '.join(r['pub']['rol']) if r['pub']['rol'] else ''))
        for k, t in (('org', 'organizó'), ('host', 'host'), ('jurado', 'jurado'), ('dj', 'DJ')):
            if r[k] or k == 'org':
                print('     %s: %s' % (t, ver(r[k])))
        for s in r['notas']:
            print('     · ' + s)
        for s in r['faltan']:
            print('     🔴 ' + s)
    por = {}
    for r in filas:
        x = por.setdefault(r['sv'], [0, 0])
        x[0] += 1
        x[1] += not r['faltan']
    print('\n   resueltos por servidor: ' + ' · '.join('%s %d de %d' % (k, b, a) for k, (a, b) in sorted(por.items())))
    print('   en total, %d de %d' % (sum(b for _a, b in por.values()), len(filas)))
    return 0


def main():
    lunes = None
    if '--lunes' in sys.argv:
        lunes = lunes_de(dt.date.fromisoformat(sys.argv[sys.argv.index('--lunes') + 1]))
    if '--auditar' in sys.argv:
        return ver_auditoria(ciclo(lunes, filas=True))
    r = ciclo(lunes)
    cobran = [x for x in r['gente'] if x['cobra']]
    n = len(cobran)
    print('\n💼 EL SUELDO DEL LUNES %s · %s · ensayo, no paga nada' % (r['lunes'], 'PRENDIDO' if r['activo'] else 'apagado'))
    print('   cobran %d · %s Puntos de Tienda en total · %d lo pierden el lunes que viene · %d sin identificar'
          % (n, '{:,}'.format(n * r['puntos']).replace(',', '.'), sum(x['pierde'] for x in cobran), len(r['sin'])))
    print('   (el Staff de la página activo lo suma el objeto: sólo él sabe quién está activo)\n')
    for x in r['gente']:
        print('   %-22s %2d evento%s · última %s · %s%s' % (x['n'], x['ev'], ' ' if x['ev'] == 1 else 's', x['ult'], ', '.join(x['roles']),
                                                           '  · cobra el lunes que viene' if not x['cobra'] else '  ⏳ lo pierde' if x['pierde'] else ''))
    if r['sin']:
        print('\n   SIN IDENTIFICAR (no cobran hasta que se sepa su cuenta):')
        for x in r['sin']:
            print('   %-22s %2d evento%s · última %s · %s' % (x['n'], x['ev'], ' ' if x['ev'] == 1 else 's', x['ult'], ', '.join(x['sv'])))


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit((1 if _self_check() else 0) if '--auto' in sys.argv else main())
