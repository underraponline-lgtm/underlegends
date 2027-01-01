# -*- coding: utf-8 -*-
"""🪪 LOS DE LAS CREWS QUE NO ESTÁN VERIFICADOS (Dlx, 19/10/2026: «darles 7 días pero mencionarles en el sv más activo q están»).

    python bot/crews_verificar.py          manda la lista al objeto (lo corre el ciclo, paso 0a2, antes de crews_vivas)
    python bot/crews_verificar.py --ver    cuántos y de qué crews, sin mandar nada
    python bot/crews_verificar.py --auto   el self-check, sin red

Las 34 crews de antes se sembraron con la lista de Dlx, y 41 de sus 101 personas no son Miembros de DRA. Crear una crew
y entrar a una ya lo piden; éstas entraron antes de la regla. Lo que pasa con ellas vive en `crewVerificar()` de
bot/crews.js: 7 días, el Líder sin verificar le pasa la crew al primero que sí, y una mención en el chat general de su
servidor, una sola vez. Acá se decide QUIÉN y DÓNDE:

- 🔑 QUIÉN, CON LA REGLA DEL PORTÓN (`verificados.pasa()`): Discord ID, país y el rol Miembro. Es la misma que decide
  quién tiene carta y quién entra a la tabla `persona` del objeto, que es lo que miran crear, entrar e invitar.
- DÓNDE, el servidor donde más jugó (`sv` del pool de la Temporada) si sigue ahí; si no, uno donde está
  (`datos/servidores_de.json`); sin ninguno, el objeto lo menciona en DRA, que es donde se verifica.

🔀 QUIEN CAMBIÓ DE NOMBRE NO ESTÁ «SIN VERIFICAR» (31/12/2026). La fila de la crew guarda la clave del nombre, y al
renombrar cambia la clave: la vieja ya no estaba en el padrón, así que se marcaba, le pasaba la crew a otro si era Líder y
a los 7 días salía. Pasó dos veces el 22/12. `renombres()` los encuentra por su alias (datos/akas.json) y el objeto mueve
todo lo suyo ANTES de marcar a nadie (`crewRenombrar()` de bot/crews.js). A quien ya había salido por eso se lo devuelve:

    python bot/crews_verificar.py --volver <clave vieja> <clave nueva>

⚠️ EL LOG DEL CICLO ES PÚBLICO: acá se imprimen cuántos y de qué crews, nunca un Discord ID.

🔴 DOS SEGUROS, los dos para el mismo error: un padrón o unos verificados a medias marcarían a todos. Si
`datos/verificados.json` trae menos de `MIN_VERIF` IDs, no se manda nada; y si la lista trae a más de `TOPE` de
todos, tampoco (el objeto tiene el suyo, `PEND_TOPE`).
"""
import io
import json
import os
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE)
sys.path.insert(0, os.path.join(BASE, 'bot'))

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
MIN_VERIF = 1000
TOPE = 0.6


def _json(nombre, defecto=None):
    try:
        with io.open(os.path.join(BASE, 'datos', nombre), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def donde(sv_pool, svs):
    """El servidor más activo de alguien: donde más jugó si sigue ahí; si no, uno donde está; `''` sin ninguno."""
    svs = [s for s in (svs or []) if s]
    if sv_pool and (not svs or sv_pool in svs):
        return sv_pool
    return svs[0] if svs else ''


def _por_clave(padron):
    from comun.claves import clave
    out = {}
    for p in padron or []:
        if p.get('raw'):
            out.setdefault(clave(p['raw']), p)
    return out


def renombres(vivas, padron, alias):
    """`{clave vieja: (clave nueva, Discord ID)}`: los de las crews que ya no están en el padrón con esa clave y sí con la de
    su alias. Pura. ⚠️ Quien con el nombre nuevo ya está en una crew no entra: no se le saca ni se le junta nada."""
    from comun.claves import clave
    por_clave = _por_clave(padron)
    alias = {clave(k): v for k, v in (alias or {}).items() if k and v}
    estan = {g[0] for c in (vivas or {}).get('crews') or [] for g in c.get('gente') or []}
    out, tomadas = {}, set()
    for k in sorted(estan):
        n = k
        for _ in range(4):                              # un renombre arriba de otro
            if n in por_clave or n not in alias:
                break
            n = clave(alias[n])
        if n != k and n in por_clave and n not in estan and n not in tomadas:
            tomadas.add(n)
            out[k] = (n, str(por_clave[n].get('discord_id') or ''))
    return out


def lista(vivas, padron, verif, pool, servidores_de, nuevos=None):
    """`[{k, id, sv, n}]`: los de las crews que no pasan el portón. `nuevos`: lo de `renombres()` —van con la clave nueva, que
    es la que el objeto tiene cuando los mira—. Pura."""
    import verificados as VERIF
    from comun.claves import clave
    por_clave = _por_clave(padron)
    sv_de = {clave(p['raw']): p.get('sv') or '' for p in pool or [] if p.get('raw')}
    out = []
    for c in (vivas or {}).get('crews') or []:
        for g in c.get('gente') or []:
            k = (nuevos or {}).get(g[0], (g[0],))[0]
            p = por_clave.get(k)
            if p and VERIF.pasa(p, verif):
                continue
            did = str((p or {}).get('discord_id') or '')
            out.append({'k': k, 'id': did, 'n': (p or {}).get('raw') or k, 'crew': c.get('id') or '',
                        'sv': donde(sv_de.get(k, ''), (servidores_de or {}).get(did) if did else [])})
    return out


def _mandar(cuerpo):
    """El pedido al objeto: `(respuesta, json)`, o `(None, None)` si no se pudo (y ya lo dijo)."""
    import requests
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('   ⚠️ sin DISCORD_TOKEN: no mando nada')
        return None, None
    try:
        r = requests.post(WORKER + '/avisos/crews-verificar', data=json.dumps(cuerpo, ensure_ascii=False).encode('utf-8'),
                          headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=60)
        return r, r.json()  # ⚠️ `r.json()` y no `json.loads(r.text)`: sin charset, `requests` adivina (CLAUDE.md)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude mandarlo (%s): queda para la corrida siguiente' % str(e)[:80])
        return None, None


def volver(vieja, nueva):
    """↩️ A quien salió de su crew por cambiarse el nombre, su lugar de vuelta. A mano: el ciclo no lo hace solo."""
    p = _por_clave(_json('padron.json', [])).get(nueva)
    if not p:
        print('   🔴 «%s» no está en el padrón' % nueva)
        return 1
    r, j = _mandar({'volver': [[vieja, nueva, str(p.get('discord_id') or '')]]})
    if r is None or not r.ok:
        print('   🔴 no se pudo: %s' % json.dumps(j, ensure_ascii=False)[:160])
        return 1
    print('   %s' % ('✅ volvió a %s' % ', '.join(j['volvieron']) if j.get('volvieron') else '⚠️ no volvió: ya está en una crew, la suya se cerró o está llena, o no salió así'))
    return 0


def correr(mandar=True):
    import verificados as VERIF
    vivas = _json('crews_vivas.json')
    if not vivas:
        print('   ⚠️ sin datos/crews_vivas.json: no hay crews que mirar')
        return 0
    verif, _ = VERIF.cargar()
    if verif is None or len(verif) < MIN_VERIF:
        print('   🔴 datos/verificados.json trae %s IDs (menos de %d): no marco a nadie'
              % ('—' if verif is None else len(verif), MIN_VERIF))
        return 0
    padron = _json('padron.json', [])
    nuevos = renombres(vivas, padron, (_json('akas.json', {}) or {}).get('alias'))
    sin = lista(vivas, padron, verif, _json('temporada_pool.json', []), _json('servidores_de.json', {}), nuevos)
    total = sum(len(c.get('gente') or []) for c in vivas.get('crews') or [])
    crews = {}
    for x in sin:
        crews[x['crew']] = crews.get(x['crew'], 0) + 1
    con_id = sum(1 for x in sin if x['id'])
    print('   🪪 %d de %d sin verificar (%d con cuenta de Discord) en %d crews' % (len(sin), total, con_id, len(crews)))
    if nuevos:
        print('   🔀 %d cambió de nombre: su lugar en la crew lo sigue' % len(nuevos) if len(nuevos) == 1
              else '   🔀 %d cambiaron de nombre: su lugar en la crew los sigue' % len(nuevos))
    if total and len(sin) > total * TOPE:
        print('   🔴 son más del %d %%: algo anda mal con el padrón o los verificados. No mando nada' % int(TOPE * 100))
        return 0
    if not mandar:
        for c, n in sorted(crews.items(), key=lambda x: -x[1]):
            print('      %-28s %d' % (c[:28], n))
        return 0
    r, j = _mandar({'sin': [{k: x[k] for k in ('k', 'id', 'sv', 'n')} for x in sin],
                    'mudan': [[v, n, did] for v, (n, did) in sorted(nuevos.items())]})
    if r is None:
        return 0
    if not r.ok:
        print('   ⚠️ el objeto dijo %s: %s' % (r.status_code, json.dumps(j, ensure_ascii=False)[:160]))
        return 0
    print('   ✅ %d marcados ahora · %d se verificaron · %d líderes cambiados · mencionados: %s'
          % (j.get('marcados', 0), j.get('verificados', 0), j.get('lideres', 0),
             ', '.join('%s %s' % (k, v) for k, v in (j.get('anunciados') or {}).items()) or 'nadie nuevo'))
    return 0


def _auto():
    mal = []

    def ok(c, t):
        print(('   ✅ ' if c else '   🔴 ') + t)
        if not c:
            mal.append(t)
    ok(donde('FFA', ['DRA', 'FFA']) == 'FFA' and donde('FFA', ['DRA']) == 'DRA' and donde('FFA', []) == 'FFA'
       and donde('', ['SR']) == 'SR' and donde('', []) == '', 'donde: donde juega si sigue ahí, si no donde está')
    vivas ={'crews': [{'id': 'KS', 'gente': [['abyssus', 'lider', 1], ['zig', 'miembro', 2], ['nadie', 'miembro', 3]]}]}
    padron = [{'raw': 'Abyssus', 'discord_id': '11111', 'pais': 'Chile'},
              {'raw': 'Zig', 'discord_id': '22222', 'pais': 'Chile'}]
    l = lista(vivas, padron, {'11111'}, [{'raw': 'Zig', 'sv': 'FFA'}], {'22222': ['FFA', 'DRA']})
    ok([x['k'] for x in l] == ['zig', 'nadie'], 'quien no pasa el portón, y quien no está en la Lista')
    ok(l[0]['id'] == '22222' and l[0]['sv'] == 'FFA' and l[0]['crew'] == 'KS' and l[0]['n'] == 'Zig',
       'con su cuenta, su servidor y su crew')
    ok(l[1]['id'] == '' and l[1]['sv'] == '' and l[1]['n'] == 'nadie', 'sin padrón: sin cuenta, por su clave')
    # 🔀 los que cambiaron de nombre (31/12/2026): dos salieron de su crew así, y una era la Líder
    v2 = {'crews': [{'id': 'KS', 'gente': [['viejo', 'lider', 1], ['zig', 'miembro', 2], ['otra', 'miembro', 3]]}, {'id': 'B', 'gente': [['yaesta', 'lider', 4], ['doble', 'miembro', 5]]}]}
    p2 = padron + [{'raw': 'Nuevo', 'discord_id': '33333', 'pais': 'Chile'}, {'raw': 'Ya Está', 'discord_id': '44444', 'pais': 'Chile'}]
    al = {'viejo': 'Medio', 'medio': 'Nuevo', 'doble': 'Ya Está', 'zig': 'Abyssus', 'otra': 'Nadie Más'}
    nv = renombres(v2, p2, al)
    ok(nv == {'viejo': ('nuevo', '33333')}, 'renombres: por su alias, también uno arriba de otro; no quien ya está con el nombre nuevo, ni quien sigue en el padrón, ni un alias a nadie')
    ok([x['k'] for x in lista(v2, p2, {'11111', '22222', '33333', '44444'}, [], {}, nv)] == ['otra', 'doble'],
       'y quien se renombró y está verificado no va en la lista de los que faltan')
    ok([(x['k'], x['id']) for x in lista(v2, p2, {'22222', '44444'}, [], {}, nv)][0] == ('nuevo', '33333'), 'si no está verificado va, con su clave nueva')
    print('   %s' % ('🔴 %d mal' % len(mal) if mal else 'todo bien'))
    return 1 if mal else 0


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(_auto())
    if '--volver' in sys.argv:
        _i = sys.argv.index('--volver')
        sys.exit(volver(sys.argv[_i + 1], sys.argv[_i + 2]))
    sys.exit(correr(mandar='--ver' not in sys.argv))
