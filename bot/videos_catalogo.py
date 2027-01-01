# -*- coding: utf-8 -*-
"""🎞️ EL CATÁLOGO DE TODOS LOS VIDEOS, para el buscador de la página nueva (27/12/2026).

    python bot/videos_catalogo.py              cuenta lo que hay, sin escribir nada
    python bot/videos_catalogo.py --aplicar    escribe bot/paginas/videos_liga.json y bot/paginas/videos_fuera.json
    python bot/videos_catalogo.py --auto       el self-check

NO LEE YOUTUBE: junta lo que ya leyeron `videos.py`, `liga_shorts.py`, `global_fuente_clips.py` y
`global_fuente_shorts.py`, y a quién nombra cada uno sale de SUS reglas (acá no se reconoce a nadie de nuevo). Son dos
archivos porque la página abre con los de la Liga y pide los de afuera cuando alguien los busca:

    {v, cs: [[sigla o '', nombre del canal]], n: {clave: nombre}, c: [[id, canal, [claves], título, segundos, fecha, corto, ronda, llave?]]}

  · `claves`: la de su perfil si es de la Liga; si no, `g--<clave del Ranking global>` (la de web/src/sigo_global.js),
    con su nombre en `n`. Lo que alguien quitó de su perfil o pidió corregir («ese video no es mío») no se le ata.
  · `segundos` 0 y `fecha` '' cuando no se saben: no se inventan. ⚠️ De los canales de afuera se guarda el día en que LO VIMOS: los
    2.382 de la primera lectura dirían «25 de noviembre» teniendo años. La fecha sale sólo si apareció después de esa primera vez.
  · En el de afuera, un 1 al final de la fila dice que ahí compite alguien que en el Ranking global es Pro (`esc`): la página los separa
    en «Pro» y «Under» (29/12/2026). En el de la Liga, `m` es cuántas batallas sumó la gente a mano (datos/videos_propios.json).
  · `llave` (sólo si se sabe): el número de la llave de ese corto. El título dice quiénes rapearon («… | A vs B»): es la única
    llave de los 21 días de antes con esa batalla. Si se cruzaron en dos, no se dice (`de_llave()`).
  · `ronda`: 1 filtros · 2 dieciseisavos · 3 octavos · 4 cuartos · 5 semifinal · 6 tercer puesto · 7 final · 0 no lo dice.
⚠️ Sin métricas de YouTube (sus términos): sólo el id, el título limpio y el canal.
⚠️ Como `liga_shorts.json`, no se commitea en el ciclo: sale de `datos/` en cada corrida, igual byte a byte si nada cambió.
"""
import datetime
import io
import json
import os
import re
import sys
import unicodedata

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, os.path.join(BASE, 'sheet'), SCR):
    if _p not in sys.path:
        sys.path.insert(0, _p)
PAG = os.path.join(BASE, 'bot', 'paginas')

RONDAS = [(6, r'tercer (?:puesto|lugar)|3er (?:puesto|lugar)'), (5, r'semi ?final(?:es)?|semis?'), (4, r'cuartos|4tos'), (3, r'octavos|8vos?'),
          (2, r'dieciseisavos|16vos?|16avos?'), (1, r'filtros?'), (7, r'(?:gran )?final')]


def _json(*r):
    try:
        with io.open(os.path.join(BASE, *r), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def ronda(titulo):
    """La ronda que dice el título, o 0. «Semifinal» no es una final, y «Final Internacional 2026» es el torneo, no la ronda"""
    t = unicodedata.normalize('NFKD', str(titulo or '')).encode('ascii', 'ignore').decode().lower()
    t = re.sub(r'final(?:es)?\s+(?:internacional|nacional|regional|mundial)(?:es)?', ' ', t)
    for n, p in RONDAS:
        if re.search(r'(?<![a-z0-9])(?:' + p + r')(?![a-z0-9])', t):
            return n
    return 0


_PAR = re.compile(r'\|\s*([^|]+?)\s*(?:[·#].*)?$')


def _plano_n(s):
    s = re.sub('[\U0001F1E6-\U0001F1FF]', '', str(s or ''))
    return ''.join(c for c in unicodedata.normalize('NFKD', s).lower() if c.isalnum())


def _gente(lados):
    """Quiénes son, sin importar el orden ni los equipos: `'campoy|forcegp'`. Vacío si falta alguno."""
    xs = sorted(_plano_n(p) for s in lados for p in re.split(r'\s*[+&]\s*|\s+y\s+', str(s or ''), flags=re.I))
    return '|'.join(xs) if len(xs) > 1 and all(xs) else ''


def batallas(llaves):
    """`{quiénes: {(día, número)}}` de `datos/llaves_t1.json`."""
    out = {}
    for n, x in (llaves or {}).items():
        for r in (x.get('rondas') or []) if isinstance(x, dict) else []:
            for b in r.get('b') or []:
                k = _gente([(s if isinstance(s, str) else (s or [''])[0]) for s in b[0] or []])
                if k and x.get('dia') and str(n).isdigit():
                    out.setdefault(k, set()).add((x['dia'], int(n)))
    return out


def de_llave(titulo, fecha, bats):
    """El número de la llave de un corto, o 0 si no se sabe o hay más de una."""
    m = _PAR.search(str(titulo or ''))
    if not m or not fecha:
        return 0
    k = _gente(re.split(r'\s+vs\.?\s+', m.group(1), flags=re.I))
    dia = lambda s: datetime.date(*map(int, str(s)[:10].split('-')))  # noqa: E731
    xs = {n for d, n in bats.get(k, ()) if 0 <= (dia(fecha) - dia(d)).days <= 21} if k else set()
    return xs.pop() if len(xs) == 1 else 0


def ordenar(filas):
    """`filas`: `[(lista, lugar en ella, fila, día para ordenar)]` (los cortos de un canal son otra lista). Lo nuevo arriba; el que no trae día va con el que le sigue en su
    canal (las listas de YouTube van de nuevo a viejo), y si no hay ninguno más viejo, al final."""
    ult, out = {}, []
    for canal, lugar, f, dia in sorted(filas, key=lambda x: (str(x[0]), -x[1])):
        ult[canal] = dia or ult.get(canal, '')
        out.append((ult[canal], lugar, str(canal), f))
    out.sort(key=lambda x: (x[1], x[2]))
    out.sort(key=lambda x: x[0], reverse=True)
    return [x[3] for x in out]


def dias(xs, canal=2, dia=3):
    """`{id: (fecha que se muestra, día para ordenar)}` de una lista con el día en que se vio cada uno."""
    primero = {}
    for x in xs:
        if x[dia]:
            primero[x[canal]] = min(primero.get(x[canal], '9'), x[dia])
    return {x[0]: ('' if x[dia] == primero.get(x[canal]) else x[dia] or '', x[dia] or '') for x in xs}


def armar(D):
    """Los dos archivos, `(liga, fuera)`. Pura. `D`: `{crudos: {canal: [[id, título]]}, cortos: set, meta: {id: fecha}, canales:
    {canal: [sigla, nombre]}, quien: {id: [claves]}, shorts: [[id, título, sigla, canal]], clips: [[id, título, slug, seg, fecha]],
    gshorts: [[id, título, slug, fecha]], socio: {slug: canal}, nombres: {slug: nombre}, gquien: {id: [claves]}, gn: {clave: nombre}, titulo}`"""
    tit = D['titulo']
    # lo que se sabe de cada uno de los nuestros por la lectura de los canales de afuera: cuánto dura y qué día salió
    seg = {x[0]: x[3] or 0 for x in D['clips']}
    dc, ds = dias(D['clips'], dia=4), dias(D['gshorts'])
    real = lambda v: (D['meta'][v],) * 2 if D['meta'].get(v) else dc.get(v, ('', ''))  # noqa: E731

    def archivo(filas, nombre_de):
        cs, ci, c, usa = [], {}, [], set()
        for canal, f in filas:
            if canal not in ci:
                ci[canal] = len(cs)
                cs.append(nombre_de(canal))
            c.append([f[0], ci[canal]] + f[2:])
            usa.update(k for k in f[2] if k in D['gn'])
        return {'v': 1, 'cs': cs, 'n': {k: D['gn'][k] for k in sorted(usa)}, 'c': c}

    vistos, liga = set(), []

    def suma(lista, canal, lugar, vid, t, fd, corto, ks):
        t = tit(t)
        if vid in vistos or not t:
            return
        vistos.add(vid)
        lista.append((canal + (' cortos' if corto else ''), lugar, [vid, canal, ks, t, seg.get(vid, 0), fd[0], 1 if corto else 0, 0 if corto else ronda(t)], fd[1]))
    quien = lambda v: D['quien'].get(v) or D['gquien'].get(v) or []  # noqa: E731
    for canal, xs in D['crudos'].items():
        if canal in D['canales']:
            for i, x in enumerate(xs):
                suma(liga, canal, i, x[0], x[1], real(x[0]), x[0] in D['cortos'], quien(x[0]))
    for i, x in enumerate(D['shorts']):
        if x[3] in D['canales']:
            suma(liga, x[3], i, x[0], x[1], real(x[0]), True, quien(x[0]))
    for i, x in enumerate(D['clips']):
        if x[2] in D['socio']:
            suma(liga, D['socio'][x[2]], i, x[0], x[1], real(x[0]), False, quien(x[0]))
    fuera = []
    for i, x in enumerate(D['clips']):
        if x[2] not in D['socio']:
            suma(fuera, x[2], i, x[0], x[1], dc[x[0]], False, D['gquien'].get(x[0]) or [])
    for i, x in enumerate(D['gshorts']):
        suma(fuera, x[2], i, x[0], x[1], ds[x[0]], True, D['gquien'].get(x[0]) or [])
    pros = D.get('pros') or set()
    bats = batallas(D.get('llaves'))
    conll = lambda f: f + [x for x in (de_llave(f[3], f[5], bats) if f[6] else 0,) if x]  # noqa: E731
    li = archivo([(f[1], conll(f)) for f in ordenar(liga)], lambda c: D['canales'][c])
    fu = archivo([(f[1], f + [1] if pros.intersection(f[2]) else f) for f in ordenar(fuera)], lambda c: ['', D['nombres'].get(c, c)])
    if D.get('sumadas'):
        li['m'] = D['sumadas']
    return li, fu


def leer():
    """Todo lo de `datos/`, en la forma que pide `armar()`."""
    import global_fuente_clips as GC
    import global_fuente_shorts as GS
    import liga_shorts as LS
    V = _json('datos', 'videos.json')
    cfg = _json('datos', 'videos_canales.json').get('canales') or []
    svs_ok = LS._nombres_sv()
    formas, idx, svs, k_de, _gente = LS._contexto()
    fuente = _json('datos', 'liga_shorts_fuente.json').get('s') or []
    quien = {v: [k for k in (k_de(r) for r in x[2]) if k] for v, x in (V.get('videos') or {}).items()}
    for sh, ks in LS.atar(fuente, formas, idx, svs, k_de)[0]:
        quien.setdefault(sh[0], ks)
    # 🙋 lo quitado de un perfil no se le ata tampoco acá (`quitados` de datos/videos_propios.json: [raw o clave, video])
    for a, b in _json('datos', 'videos_propios.json').get('quitados') or []:
        fuera = {str(a), k_de(str(a))}
        if str(b) in quien:
            quien[str(b)] = [k for k in quien[str(b)] if k not in fuera]
    clips = _json('datos', 'global_clips.json').get('c') or []
    gshorts = _json('datos', 'global_shorts.json').get('s') or []
    tabla, nombres = GC._gente_web()
    clave = {g['k']: g['lg'] if g.get('lg') else 'g--' + g['k'] for g in tabla}
    gquien = {}
    tope, GS.POR_PERSONA = GS.POR_PERSONA, 10 ** 6
    try:
        from global_fuente_youtube import _EQUIPOS, _plano
        solos = [x for x in clips if not _EQUIPOS.search(_plano(x[1])) and not GC._JUNTA.search(_plano(x[1]))]
        for k, xs in GS.atar([[x[0], x[1], x[2]] for x in solos + gshorts], tabla).items():
            for vid, _c, otros, *_ in xs:
                gquien.setdefault(vid, [clave[z] for z in [k] + [o for o in otros if o != k] if z in clave])
    finally:
        GS.POR_PERSONA = tope
    cid = {c['id']: c for c in cfg}
    return {'crudos': V.get('crudos') or {}, 'cortos': set(V.get('cortos') or []),
            'meta': {k: str(x[0] or '')[:10] for k, x in (V.get('meta') or {}).items() if x},
            'canales': {i: [c['sv'] if c['sv'] in svs_ok else '', c.get('nombre') or i] for i, c in cid.items()},
            'quien': quien, 'shorts': fuente, 'clips': clips, 'gshorts': gshorts,
            'socio': {'socio-' + i[-8:].lower(): i for i in cid}, 'nombres': nombres, 'gquien': gquien,
            'gn': {'g--' + g['k']: g['n'] for g in tabla if not g.get('lg')}, 'titulo': GS.titulo_web,
            'llaves': _json('datos', 'llaves_t1.json'),
            'pros': {clave[g['k']] for g in tabla if g.get('esc') == 'pro'},
            'sumadas': len({x[0] for xs in (_json('datos', 'videos_propios.json').get('por') or {}).values() for x in xs})}


def correr(aplicar=False):
    liga, fuera = armar(leer())
    if len(liga['c']) < 200:
        print('   ⚠️ el catálogo de videos salió con %d de la Liga: no lo toco' % len(liga['c']))
        return 1
    for nombre, x in (('videos_liga', liga), ('videos_fuera', fuera)):
        txt = json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '\n'
        print('   🎞️ %s: %d videos (%d cortos, %d con alguien) de %d canales · %d KB' % (nombre, len(x['c']), sum(r[6] for r in x['c']),
              sum(1 for r in x['c'] if r[2]), len(x['cs']), len(txt.encode('utf-8')) // 1024))
        ruta = os.path.join(PAG, nombre + '.json')
        if aplicar and (io.open(ruta, encoding='utf-8').read() if os.path.exists(ruta) else '') != txt:
            with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
                f.write(txt)
    return 0


def _self_check():
    D = {'crudos': {'C1': [['a1', 'OASIS vs SNOW | Semifinal'], ['a2', 'Oasis vs Rubik | FINAL'], ['a3', 'QUÉ RIMA']], 'EX': [['z', 'de un canal que ya no está']]},
         'cortos': {'a3'}, 'meta': {'a1': '2026-12-20'}, 'canales': {'C1': ['FFA', 'Free for All']},
         'quien': {'a1': ['oasis', 'snow'], 's1': ['snow']}, 'shorts': [['s1', 'SNOW RESPONDE', 'FFA', 'C1'], ['a3', 'QUÉ RIMA', 'FFA', 'C1']],
         'clips': [['a2', 'Oasis vs Rubik | FINAL', 'socio-c1', 300, '2026-12-18'], ['a0', 'Una vieja', 'socio-c1', 90, '2026-11-25'], ['f1', 'MECHA vs GAZIR - Cuartos', 'dem', 500, '2026-12-25'],
                   ['f2', 'Otra', 'dem', None, '2026-11-25']], 'gshorts': [['g1', 'MINUTAZO', 'dem', '2026-12-26']],
         'socio': {'socio-c1': 'C1'}, 'nombres': {'dem': 'DEM Argentina'}, 'gquien': {'f1': ['g--mecha', 'oasis']}, 'gn': {'g--mecha': 'Mecha', 'g--otro': 'Otro'},
         'titulo': lambda t: t, 'pros': {'g--mecha'}, 'sumadas': 4}
    li, fu = armar(D)
    L = {r[0]: r for r in li['c']}
    casos = [
        ('cada video una sola vez, y el canal que ya no está no entra', [r[0] for r in li['c']] == ['a1', 'a2', 'a0', 's1', 'a3']),
        ('quién sale, la fecha y la ronda', L['a1'][2:] == [['oasis', 'snow'], 'OASIS vs SNOW | Semifinal', 0, '2026-12-20', 0, 5]),
        ('la duración y la fecha, de la otra lectura', L['a2'][4:6] == [300, '2026-12-18'] and L['a2'][7] == 7),
        ('lo de la primera lectura de un canal: sin fecha, y atrás', L['a0'][5] == '' and fu['c'][-1][5] == '' and fu['c'][1][5] == '2026-12-25'),
        ('un corto es corto y no tiene ronda; sin fecha, vacía', L['a3'][5:] == ['', 1, 0]),
        ('los de afuera: su canal, y el nombre de quien no es de la Liga', fu['cs'] == [['', 'DEM Argentina']] and fu['n'] == {'g--mecha': 'Mecha'}),
        ('Pro es donde compite uno del Ranking global que es Pro, y lo demás queda igual', [len(r) for r in fu['c']] == [8, 9, 8] and all(len(r) == 8 for r in li['c'])),
        ('cuántas sumó la gente', li['m'] == 4 and 'm' not in fu),
        ('lo nuevo arriba', [r[0] for r in fu['c']] == ['g1', 'f1', 'f2']),
        ('«Final Internacional» es el torneo, no la ronda', ronda('SAINOS vs CEIM - Cuartos | Final Internacional 2026') == 4 and ronda('Final Nacional 2026') == 0),
        ('«Gran final» y «tercer puesto»', ronda('GRAN FINAL: A vs B') == 7 and ronda('Tercer puesto · Final') == 6 and ronda('finalista') == 0),
    ]
    bs = batallas({'790': {'dia': '2026-12-13', 'rondas': [{'b': [[['Campoy🇪🇸', 'ForceGP'], 'Campoy', '']]}]},
                   '696': {'dia': '2026-12-01', 'rondas': [{'b': [[['Dios', 'May'], 'May', '']]}]}, '806': {'dia': '2026-12-17', 'rondas': [{'b': [[['May', 'Dios'], 'May', '']]}]}})
    casos += [
        ('el corto lleva la llave donde rapearon esos dos', de_llave('«Rima» | ForceGP vs Campoy', '2026-12-18', bs) == 790 and de_llave('RIMA | Campoy vs ForceGP · FINAL', '2026-12-13', bs) == 790),
        ('si se cruzaron en dos llaves, o salió antes, o hace mucho: no se dice', [de_llave(*x, bs) for x in (('A | Dios vs May', '2026-12-18'), ('A | ForceGP vs Campoy', '2026-12-12'), ('A | ForceGP vs Campoy', '2027-02-01'))] == [0, 0, 0]),
        ('y con una sola en esos días, sí', de_llave('A | Dios vs May', '2026-12-10', bs) == 696),
    ]
    for n, bien in casos:
        print('  %s %s' % ('✅' if bien else '❌', n))
    mal = sum(1 for _, b in casos if not b)
    print('✅ videos_catalogo' if not mal else '❌ videos_catalogo: %d' % mal)
    return 1 if mal else 0


if __name__ == '__main__':
    sys.exit(_self_check() if '--auto' in sys.argv else correr('--aplicar' in sys.argv))
