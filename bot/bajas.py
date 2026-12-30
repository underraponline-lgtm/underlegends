# -*- coding: utf-8 -*-
"""🗑️ LO GUARDADO DE QUIEN PIDIÓ SALIR: sus inscripciones, sus frases, sus votos de jurado y su lugar en las listas.

    python bot/bajas.py            qué sacaría, con las bajas de `datos/olvidados.json` (no escribe)
    python bot/bajas.py --datos    limpia los archivos de `datos/` (sin red; lo llama bot/ci/guardar.sh antes de commitear)
    python bot/bajas.py --auto     el self-check, con una persona inventada y una carpeta de mentira

`/borrar-mis-datos` borra en el acto su perfil, sus cartas y lo suyo del Worker (`borrarMisDatos()` y `olvidar()` de
bot/avisos.js), y deja la marca `olvido:<id>` en KV. Hasta el 19/12/2026 el ciclo respetaba esa marca para las cartas, pero
sus inscripciones —el texto, el usuario y el ID— seguían en los archivos del repo público y se volvían a guardar, y sus
frases del chat quedaban en KV.

QUÉ SE VA (`limpiar_datos()` y `limpiar_kv()`):
  · anuncios.json, inscritos_hist.json y gente_eventos.json: sus inscripciones enteras
  · jurados.json: su nombre y su ID; el voto queda (es de la batalla) con una clave que no dice quién y cambia en cada batalla
  · chats_dia.json: sus números y con quién hablaba; su nombre sale también de los de los demás
  · promos.json: lo que compartió
  · servidores_de, verificados y verificados_desde: si NO está en la Lista de raperos. De alguien de la Lista se quedan el
    nombre y la cuenta, porque sus resultados están a su nombre (y sin la cuenta el ciclo lo volvería a buscar)
  · KV: sus frases de las historias y del archivo de la temporada, y lo suyo de «lo importante»
  · las pruebas guardadas en privado (`pruebas_privadas.py`): sus apodos, sus minutos en la llamada y su nombre en las llaves

QUÉ NO: sus resultados (la privacidad lo dice) y lo que no se puede deshacer solo: el historial de git, los videos, las
grabaciones de Logs y las hojas del Sheet. Eso se hace a mano cuando alguien lo pide.

⚠️ SE LLAMA DOS VECES POR CORRIDA: al traer las bajas (lo que se lee después ya está limpio) y justo antes de commitear (nada
que un paso haya vuelto a escribir llega al repo, que es público y no se borra).
⚠️ EN EL LOG, SÓLO CUENTAS: el log de Actions es público.
"""
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE):
    if _p not in sys.path:
        sys.path.insert(0, _p)

#: los números del chat con una clave de perfil por persona, y los de a dos (`a>b`)
CHAT_UNO = ('habla', 'menciona', 'mencionan', 'elogios', 'favoritos', 'regresos', 'retiros', 'voz')
CHAT_DOS = ('retos', 'responde', 'pelean')


def ids():
    """Los Discord ID de quienes pidieron salir."""
    import olvidar
    return {str(x) for x in olvidar.olvidados()}


def sin(filas, fuera, campo='discord_id'):
    """`filas` sin las de `fuera`. `campo`: la clave del dict, o el índice si cada fila es una lista. Pura."""
    if not fuera:
        return list(filas or [])

    def de(f):
        try:
            return str(f[campo] or '')
        except (KeyError, IndexError, TypeError):
            return ''
    return [f for f in filas or [] if de(f) not in fuera]


def jurados(J, fuera):
    """⚖️ `J` (`jurados.json`) sin el nombre ni la cuenta de `fuera`: el voto queda con `x1`, `x2`…, que sólo vale en esa
    batalla. Cambia `J` y devuelve cuántos votos tocó."""
    n = 0
    for k in [k for k in J.get('nombres') or {} if str(k) in fuera]:
        del J['nombres'][k]
        n += 1
    for b in (J.get('votos') or {}).values():
        v = b.get('v') if isinstance(b, dict) else None
        for k in sorted(k for k in v or {} if str(k) in fuera):
            i = 1
            while 'x%d' % i in v:
                i += 1
            v['x%d' % i] = v.pop(k)
            n += 1
    return n


def chats(dias, claves):
    """💬 Los números del chat general (`chats_dia.json`, `dias`) sin esas claves de perfil. Cambia `dias`; cuántas sacó."""
    n = 0
    for svs in (dias or {}).values():
        for x in (svs or {}).values():
            for c in CHAT_UNO:
                for k in [k for k in x.get(c) or {} if k in claves]:
                    del x[c][k]
                    n += 1
            for c in CHAT_DOS:
                for k in [k for k in x.get(c) or {} if set(k.split('>')) & claves]:
                    del x[c][k]
                    n += 1
    return n


def frases(svs_por_dia, fuera):
    """🗨️ `({dia: {sv: [frase]}}, cuántas se fueron)` sin las de `fuera` (`u`: quién la escribió). Pura."""
    out, n = {}, 0
    for d, svs in (svs_por_dia or {}).items():
        out[d] = {}
        for sv, v in (svs or {}).items():
            q = sin(v, fuera, 'u')
            n += len(v or []) - len(q)
            out[d][sv] = q
    return out, n


def _leer(p):
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def _escribir(p, crudo, d):
    """Como estaba escrito: la sangría y los separadores salen del archivo, así el diff es sólo lo que se sacó."""
    m = re.match(r'[\[{]\n( *)', crudo)
    dos = ': ' if re.match(r'\s*\{\s*"[^"]*": ', crudo) else ':'
    kw = {'indent': len(m.group(1)) if m else None, 'separators': (',' if m or dos == ':' else ', ', dos)}
    tmp = p + '.tmp'
    with io.open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(d, ensure_ascii=False, **kw) + ('\n' if crudo.endswith('\n') else ''))
    os.replace(tmp, p)


def de_la_lista(datos):
    """`{discord_id: nombre}` de la Lista de raperos, con las otras cuentas."""
    out = {}
    for x in _leer(os.path.join(datos, 'padron.json')) or []:
        for did in [x.get('discord_id')] + list(x.get('otras_cuentas') or []):
            if did and x.get('raw'):
                out[str(did)] = x['raw']
    return out


def fuera_de_listas(fuera, datos=None):
    """Los de `fuera` que no están en la Lista: los que se van también de las listas de miembros."""
    return set(fuera) - set(de_la_lista(datos or os.path.join(BASE, 'datos')))


def limpiar_datos(fuera, datos=None, aplicar=True):
    """🗑️ Saca a `fuera` de los archivos de `datos/`. `{archivo: cuántos}`, sólo de lo que cambió."""
    fuera = {str(x) for x in fuera or ()}
    if not fuera:
        return {}
    datos = datos or os.path.join(BASE, 'datos')
    lista = de_la_lista(datos)
    nadie = fuera - set(lista)
    from comun.claves import clave
    nombres = {lista[x] for x in fuera if x in lista}
    claves = {clave(x) for x in nombres}
    hecho = {}

    def tocar(nombre, regla):
        p = os.path.join(datos, nombre)
        try:
            with io.open(p, encoding='utf-8') as f:
                crudo = f.read()
            d = json.loads(crudo)
        except (OSError, ValueError):
            return
        n = regla(d)
        if n:
            hecho[nombre] = n
            if aplicar:
                _escribir(p, crudo, d)

    def lista_en(d, k, campo):
        antes = d.get(k) or []
        d[k] = sin(antes, fuera, campo)
        return len(antes) - len(d[k])

    def gente(d):
        n = 0
        for g in d.values():
            if isinstance(g, dict) and g.get('ins'):
                n += lista_en(g, 'ins', 'cuenta')
                if not g['ins']:
                    del g['ins']
        return n

    def publicadores(d):
        # su cuenta se va; la llave queda como leída, para que nadie la vuelva a buscar
        ks = [k for k, v in d.items() if isinstance(v, dict) and str(v.get('id') or '') in fuera]
        for k in ks:
            d[k] = {'borrado': 1}
        return len(ks)

    def claves_de(d, quienes):
        ks = [k for k in d if str(k) in quienes]
        for k in ks:
            del d[k]
        return len(ks)

    def verif(d):
        antes = d.get('ids') or []
        d['ids'] = [x for x in antes if str(x) not in nadie]
        return len(antes) - len(d['ids'])

    def promos(d):
        antes = d.get('items') or []
        d['items'] = [x for x in antes if x.get('o') == 'liga' or x.get('quien') not in nombres]
        return len(antes) - len(d['items'])

    tocar('anuncios.json', lambda d: lista_en(d, 'inscripciones', 'discord_id'))
    tocar('inscritos_hist.json', lambda d: lista_en(d, 'filas', 2))
    tocar('gente_eventos.json', gente)
    tocar('publicadores_llaves.json', publicadores)
    tocar('jurados.json', lambda d: jurados(d, fuera))
    tocar('chats_dia.json', lambda d: chats(d.get('dias'), claves))
    tocar('promos.json', promos)
    tocar('servidores_de.json', lambda d: claves_de(d, nadie))
    tocar('verificados.json', verif)
    tocar('verificados_desde.json', lambda d: claves_de(d.get('ids') or {}, nadie))
    return hecho


def limpiar_kv(fuera, kv=None):
    """🗨️ Sus frases de KV (`chats:citas`, lo que citan las historias, y el archivo de la temporada). Cuántas se fueron, o
    `None` si KV no contestó: se vuelve a intentar en la próxima corrida. `kv`: `(leer, poner)`, para la prueba."""
    fuera = {str(x) for x in fuera or ()}
    if not fuera:
        return 0
    import chats as CH
    if kv is None:
        s, api = CH._sesion_kv()
        if not s:
            return None
        kv = (lambda k: CH._kv_leer(s, api, k), lambda k, x: CH._kv_poner(s, api, k, x))
    from comun.temporada import ACTUAL
    leer, poner = kv
    citas, arch = leer(CH.CITAS_KV), leer(CH.ARCHIVO_KV % ACTUAL)
    if citas is None or arch is None:
        return None
    citas, n1 = frases(citas, fuera)
    if n1 and not poner(CH.CITAS_KV, citas):
        return None
    imp = sin(arch.get('imp'), fuera, 'autor')
    viejas, n2 = frases(arch.get('citas'), fuera)
    n2 += len(arch.get('imp') or []) - len(imp)
    if n2 and not poner(CH.ARCHIVO_KV % ACTUAL, dict(arch, imp=imp, citas=viejas)):
        return None
    return n1 + n2


def limpiar_pruebas(fuera, borrar=None):
    """🗄️ Los saca de las pruebas guardadas en privado: sus apodos, sus minutos en la llamada y su nombre en las llaves. `False` si no
    se pudo, y se vuelve a intentar. Hasta el 30/12/2026 sólo lo hacía `olvidar.py`, a mano: con `/borrar-mis-datos` seguían ahí."""
    try:
        if borrar is None:
            import pruebas_privadas as PP
            borrar = PP.borrar_persona
        lista = de_la_lista(os.path.join(BASE, 'datos'))
        for did in sorted(fuera):
            borrar(did, [lista[did]] if did in lista else [])
        return True
    except Exception:                                    # noqa: BLE001 — sin decir de quién: el log es público
        return False


def correr():
    """Al principio del ciclo, con las bajas ya traídas (`olvidar.traer()`): los archivos, y KV una sola vez por baja."""
    import olvidar
    fuera = ids()
    hecho = limpiar_datos(fuera)
    if hecho:
        print('      🗑️ de quien pidió salir: %s' % ' · '.join('%d de %s' % (n, k) for k, n in sorted(hecho.items())))
    faltan = set(olvidar.PENDIENTES) & fuera
    if faltan:
        n = limpiar_kv(faltan)
        if n is None or not limpiar_pruebas(faltan):
            print('      ⚠️ no pude sacar sus frases de KV o sus pruebas guardadas: se intenta en la próxima corrida')
        else:
            olvidar.marcar_kv(faltan)
            print('      🗑️ %d frase(s) de KV de %d baja(s)' % (n, len(faltan)))


# ── el self-check ────────────────────────────────────────────────────────────────────────────────────────────────────
def _self_check():
    import shutil
    import tempfile
    mal = [0]

    def ok(c, t):
        mal[0] += not c
        print('   %s %s' % ('✅' if c else '🔴', t))

    print('\n══ LO GUARDADO DE QUIEN PIDIÓ SALIR ══\n')
    from comun.claves import clave
    #: inventados: Rapera Prueba está en la Lista; NADIE sólo estaba en un servidor; OTRA se queda
    YO, NADIE, OTRA = '999000000000000001', '999000000000000002', '999000000000000003'
    k, o = clave('Rapera Prueba'), clave('Otra Prueba')
    tmp = tempfile.mkdtemp()
    ins = lambda did, t: {'servidor': 'FFA', 'canal': 'c', 'texto': t, 'quien': 'u', 'discord_id': did, 'msg_id': t, 'cuando': '2026-12-01T00:00:00'}   # noqa: E731
    D = {
        'padron': [{'raw': 'Rapera Prueba', 'discord_id': YO}, {'raw': 'Otra Prueba', 'discord_id': OTRA}],
        'anuncios': {'cuando': 'x', 'anuncios': [{'n': 1}], 'inscripciones': [ins(YO, 'a'), ins(OTRA, 'b'), ins(NADIE, 'c')]},
        'inscritos_hist': {'_leeme': 'x', 'filas': [['1', 'FFA', YO, 'a', ''], ['2', 'FFA', OTRA, 'b', 'pe']]},
        'gente_eventos': {'9': {'an': '1', 'ins': [{'t': 'a', 'cuenta': YO, 'es': 'Rapera Prueba'}, {'t': 'b', 'cuenta': OTRA}]},
                          '8': {'an': '2', 'ins': [{'t': 'a', 'cuenta': YO}]}},
        'jurados': {'nombres': {YO: 'Rapera', OTRA: 'Otra'}, 'votos': {'m': {'a': 'A', 'b': 'B', 'v': {YO: 'a', NADIE: 'b', OTRA: 'b'}}}},
        'chats_dia': {'leido': 'x', 'dias': {'2026-12-01': {'FFA': {'msgs': 9, 'habla': {k: 4, o: 5}, 'responde': {k + '>' + o: 2, o + '>z': 1},
                                                                   'mencionan': {k: 1}}}}},
        'promos': {'items': [{'quien': 'Rapera Prueba', 'url': 'u'}, {'quien': 'Rapera Prueba', 'o': 'liga'}, {'quien': 'Otra Prueba'}]},
        'servidores_de': {YO: ['DRA'], NADIE: ['FFA'], OTRA: ['DRA']},
        'verificados': {'miembros': 3, 'ids': [YO, NADIE, OTRA]},
        'verificados_desde': {'pre': 'x', 'ids': {YO: 'pre', NADIE: 'pre', OTRA: 'pre'}},
        # sus resultados: nadie los toca
        't1_resultados': {'filas': [['349', 'Rapera Prueba', 'Campeón']]},
    }
    try:
        for n, d in D.items():
            with io.open(os.path.join(tmp, n + '.json'), 'w', encoding='utf-8', newline='\n') as f:
                json.dump(d, f, ensure_ascii=False, **({'indent': 1} if n != 'jurados' else {'separators': (',', ':')}))
        antes = {n: io.open(os.path.join(tmp, n + '.json'), encoding='utf-8').read() for n in D}
        j = lambda n: _leer(os.path.join(tmp, n + '.json'))       # noqa: E731
        ok(limpiar_datos({YO, NADIE}, tmp, aplicar=False) and all(io.open(os.path.join(tmp, n + '.json'), encoding='utf-8').read() == antes[n] for n in D),
           'sin `aplicar` cuenta y no escribe')
        ok(limpiar_datos(set(), tmp) == {}, 'sin bajas no toca nada')
        h = limpiar_datos({YO, NADIE}, tmp)
        ok([x['discord_id'] for x in j('anuncios')['inscripciones']] == [OTRA] and j('anuncios')['anuncios'] == [{'n': 1}],
           'sus inscripciones se van de anuncios.json; las de los demás y los anuncios quedan')
        ok([f[2] for f in j('inscritos_hist')['filas']] == [OTRA], 'y del historial de inscripciones')
        ok(j('gente_eventos') == {'9': {'an': '1', 'ins': [{'t': 'b', 'cuenta': OTRA}]}, '8': {'an': '2'}}, 'y de la gente de cada evento')
        v = j('jurados')
        ok(v['nombres'] == {OTRA: 'Otra'} and v['votos']['m']['v'] == {'x1': 'a', 'x2': 'b', OTRA: 'b'},
           'de jurado queda el voto, sin su nombre ni su cuenta')
        ok(j('chats_dia')['dias']['2026-12-01']['FFA'] == {'msgs': 9, 'habla': {o: 5}, 'responde': {o + '>z': 1}, 'mencionan': {}},
           'y de los números del chat, también con quién hablaba')
        ok(j('promos')['items'] == [{'quien': 'Rapera Prueba', 'o': 'liga'}, {'quien': 'Otra Prueba'}], 'y lo que compartió para promocionar')
        ok(set(j('servidores_de')) == {YO, OTRA} and j('verificados')['ids'] == [YO, OTRA] and set(j('verificados_desde')['ids']) == {YO, OTRA},
           'quien no está en la Lista se va también de las listas de miembros; de la Lista, la cuenta queda')
        ok(j('t1_resultados') == D['t1_resultados'] and 't1_resultados.json' not in h and j('padron') == D['padron'], 'sus resultados no se tocan')
        t = io.open(os.path.join(tmp, 'anuncios.json'), encoding='utf-8').read()
        tj = io.open(os.path.join(tmp, 'jurados.json'), encoding='utf-8').read()
        ok(t == json.dumps(j('anuncios'), ensure_ascii=False, indent=1) and tj == json.dumps(v, ensure_ascii=False, separators=(',', ':')),
           'cada archivo se escribe como estaba escrito: el diff es sólo lo que se sacó')
        ok(limpiar_datos({YO, NADIE}, tmp) == {}, 'la segunda vez no hay nada que sacar')
        import chats as CH
        from comun.temporada import ACTUAL
        f = lambda u: {'u': u, 'txt': 'hola'}                    # noqa: E731
        K = {CH.CITAS_KV: {'2026-12-01': {'FFA': [f(YO), f(OTRA)]}},
             CH.ARCHIVO_KV % ACTUAL: {'imp': [{'id': '1', 'autor': YO}, {'id': '2', 'autor': OTRA}], 'citas': {'2026-12-01': {'FFA': [f(YO)]}}}}
        kv = (lambda c: K.get(c, {}), lambda c, x: K.__setitem__(c, x) or True)
        ok(limpiar_kv({YO}, kv) == 3 and YO not in json.dumps(K) and K[CH.CITAS_KV]['2026-12-01']['FFA'] == [f(OTRA)]
           and K[CH.ARCHIVO_KV % ACTUAL]['imp'] == [{'id': '2', 'autor': OTRA}], 'sus frases y sus mensajes marcados se van de KV')
        ok(limpiar_kv({YO}, (lambda c: None, lambda c, x: True)) is None, 'si KV no contesta, queda pendiente y no pisa nada')
        vistos = []
        ok(limpiar_pruebas({NADIE, YO}, lambda d, n: vistos.append(d)) and vistos == [YO, NADIE], 'y de las pruebas guardadas en privado')

        def falla(_d, _n):
            raise RuntimeError('R2 contestó 500')
        ok(limpiar_pruebas({YO}, falla) is False, 'si R2 no contesta, queda pendiente')
        with io.open(os.path.join(BASE, 'bot', 'ci', 'guardar.sh'), encoding='utf-8') as g:
            ok('bot/bajas.py --datos' in g.read(), 'se limpia antes de commitear (guardar.sh)')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n%s\n' % ('todo bien' if not mal[0] else '🔴 %d mal' % mal[0]))
    return 1 if mal[0] else 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:                                    # noqa: BLE001
        pass
    if '--auto' in sys.argv:
        return _self_check()
    fuera = ids()
    h = limpiar_datos(fuera, aplicar='--datos' in sys.argv)
    if h or '--datos' not in sys.argv:
        print('🗑️ %d baja(s): %s' % (len(fuera), ' · '.join('%d de %s' % (n, k) for k, n in sorted(h.items())) or 'nada que sacar'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
