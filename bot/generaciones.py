# -*- coding: utf-8 -*-
"""🧬 LAS GENERACIONES DE DRA: UN ROL CADA 1.000 PERSONAS, DESDE LA #3000 (14/12/2026).

    python bot/generaciones.py            qué haría, sin tocar nada (lo mismo que `--ver`)
    python bot/generaciones.py --ciclo    lo que corre el ciclo (paso 2b8g2c): numera a los nuevos y les da su rol
    python bot/generaciones.py --auto     el self-check, sin red (CI)

Dlx, 14/12/2026: *«cada 1000 personas van a recibir G1, G2, G3. Vamos a iniciar con la generación 0, ya que vamos a abrir
oficialmente el servidor… arranca con la persona número 3000, y de ahí se pone a toda la gente siguiente. Si esa persona se
va… pierde su rol especial, lo perdió»*.

LA REGLA
  · SE CUENTAN PERSONAS, NO BOTS (Discord cuenta los dos: con bots la #3000 ya había entrado el 10/12).
  · LA #3000 es la persona número 3000 por orden de llegada entre las que están el día que el servidor llega a 3.000
    personas. De ahí en adelante, cada una que entra recibe el número siguiente: G0 de la 3000 a la 3999, G1 de la 4000 a
    la 4999… (`generacion()`). Hasta G5; después hay que crear el rol.
  · EL NÚMERO ES PARA SIEMPRE: se guarda en `datos/generaciones.json` (`dados`, Discord ID → número). Si alguien se va, su
    número no se le da a otro y nadie corre; si vuelve, no recibe otro número ni el rol de nuevo (lo perdió).
  · Sólo ese rol (G0…G5), con la razón del registro de auditoría `RAZON`, y como mucho `TOPE` por vuelta.
⚠️ Los Discord ID van al repo, sin nombres: lo mismo que el resto del sistema.
"""
import io
import json
import os
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
if SCR not in sys.path:
    sys.path.insert(0, SCR)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
INICIO = 3000
POR_GENERACION = 1000
#: los roles de cada generación, por nombre (G0 se creó el 14/12/2026; G1 a G5 ya estaban, vacíos)
NOMBRES = ['G0', 'G1', 'G2', 'G3', 'G4', 'G5']
TOPE = 40
RAZON = 'Generaciones de DRA: un rol cada 1.000 personas desde la #3000 (Dlx, 14/12/2026)'
ESTADO = os.path.join(BASE, 'datos', 'generaciones.json')


def generacion(n):
    """El índice de la generación del número `n` (3000 → 0, 3999 → 0, 4000 → 1), o None si es de antes. Pura."""
    if n < INICIO:
        return None
    return (n - INICIO) // POR_GENERACION


def numerar(humanos, estado):
    """`humanos`: `[(discord_id, joined_at ISO)]` de las personas que están hoy. Devuelve `(nuevos, estado)`: los
    `[(id, número)]` que recién reciben número. Pura.

    · Sin números todavía: si hay menos de `INICIO` personas, nada; si hay, la #`INICIO` es la de ese puesto por llegada, y
      las de después, en orden.
    · Con números: los que llegaron después del último numerado y no tienen número, en orden de llegada."""
    estado = dict(estado or {})
    dados = dict(estado.get('dados') or {})
    orden = sorted(humanos, key=lambda x: (x[1], int(x[0])))
    nuevos = []
    if not dados:
        if len(orden) < INICIO:
            return [], dict(estado, faltan=INICIO - len(orden))
        candidatos = orden[INICIO - 1:]
        n = INICIO
    else:
        ult = max(dados.values())
        desde = estado.get('desde') or ''
        candidatos = [x for x in orden if x[0] not in dados and x[1] > desde]
        n = ult + 1
    for did, t in candidatos:
        if did in dados:
            continue
        dados[did] = n
        nuevos.append((did, n))
        estado['desde'] = max(estado.get('desde') or '', t)
        n += 1
    estado['dados'] = dados
    estado.pop('faltan', None)
    return nuevos, estado


def _leer():
    try:
        with io.open(ESTADO, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _guardar(e):
    with io.open(ESTADO, 'w', encoding='utf-8') as f:
        json.dump(e, f, ensure_ascii=False, indent=1, sort_keys=True)


def correr(aplicar):
    import requests
    import fotos as F
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'Content-Type': 'application/json',
                      'X-Audit-Log-Reason': RAZON})
    # ⚠️ la lista ENTERA o nada: una página cortada (un 429) contaba 1.967 personas en vez de 2.993, y con eso se numera mal
    humanos, todos, after = [], 0, '0'
    while True:
        for _ in range(5):
            r = s.get('%s/guilds/%s/members' % (API, G), params={'limit': 1000, 'after': after}, timeout=60)
            if r.status_code != 429:
                break
            time.sleep(float(r.json().get('retry_after', 1)) + 0.5)
        if not r.ok:
            print('   ⚠️ generaciones: Discord contestó %s a la lista de miembros: no numero a nadie' % r.status_code)
            return 1
        ms = r.json()
        if not ms:
            break
        todos += len(ms)
        humanos += [(m['user']['id'], m['joined_at']) for m in ms if not m['user'].get('bot')]
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    g = s.get('%s/guilds/%s' % (API, G), params={'with_counts': 'true'}, timeout=30).json()
    if not humanos or abs(todos - int(g.get('approximate_member_count') or 0)) > 25:
        print('   ⚠️ generaciones: la lista trajo %d y Discord dice %s: no numero a nadie' % (todos, g.get('approximate_member_count')))
        return 1
    # por el nombre NORMALIZADO: desde el remake (14/12/2026) se llaman «「🧬」G0», no «G0»
    import unicodedata
    _n = lambda x: ''.join(c for c in unicodedata.normalize('NFKD', x).upper() if c.isalnum())
    roles = {_n(r['name']): r['id'] for r in s.get('%s/guilds/%s/roles' % (API, G), timeout=30).json()}
    antes = _leer()
    nuevos, estado = numerar(humanos, antes)
    if not nuevos:
        print('   🧬 generaciones: %d personas · %s' % (len(humanos), ('faltan %d para la #%d' % (estado['faltan'], INICIO))
                                                         if estado.get('faltan') else 'nadie nuevo'))
        if aplicar and estado != antes:
            _guardar(estado)
        return 0
    print('   🧬 generaciones: %d nuevos (#%d a #%d)' % (len(nuevos), nuevos[0][1], nuevos[-1][1]))
    if not aplicar:
        return 0
    hechos = 0
    for did, n in nuevos[:TOPE]:
        g = generacion(n)
        rol = roles.get(NOMBRES[g]) if g is not None and g < len(NOMBRES) else None
        if not rol:
            print('   ⚠️ generaciones: no hay rol para la #%d (generación %s)' % (n, g))
            continue
        for _ in range(4):
            r = s.put('%s/guilds/%s/members/%s/roles/%s' % (API, G, did, rol), timeout=30)
            if r.status_code != 429:
                break
            time.sleep(float(r.json().get('retry_after', 1)) + 0.3)
        hechos += r.status_code in (204, 200)
        time.sleep(0.4)
    # los que no entraron en este tope quedan sin número: la vuelta siguiente los numera
    for did, n in nuevos[TOPE:]:
        estado['dados'].pop(did, None)
    if len(nuevos) > TOPE:
        estado['desde'] = max(t for d, t in humanos if d in estado['dados'] and estado['dados'][d] >= nuevos[0][1])
    _guardar(estado)
    print('   🧬 generaciones: %d con su rol' % hechos)
    return 0


def _self_check():
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    ok(generacion(2999) is None and generacion(3000) == 0 and generacion(3999) == 0 and generacion(4000) == 1, 'generacion()')
    gente = [(str(1000 + k), '2026-01-01T00:00:%02d' % (k % 60) if k < 60 else '2026-02-%02dT00:00:00' % (1 + k % 27)) for k in range(5)]
    n, e = numerar(gente, {})
    ok(not n and e.get('faltan') == INICIO - 5, 'con menos de 3000, nadie')
    h = [(str(10 ** 15 + k), '2026-%02d-%02dT%02d:00:00' % (1 + k // 700, 1 + (k // 24) % 28, k % 24)) for k in range(3005)]
    n, e = numerar(h, {})
    orden = sorted(h, key=lambda x: (x[1], int(x[0])))
    ok(len(n) == 6 and n[0] == (orden[2999][0], 3000) and n[-1][1] == 3005, 'al llegar: la #3000 es la de ese puesto por llegada')
    h2 = h + [(str(2 * 10 ** 15), '2026-12-31T00:00:00')]
    h2 = [x for x in h2 if x[0] != orden[2999][0]]          # la #3000 se va
    n2, e2 = numerar(h2, e)
    ok(n2 == [(str(2 * 10 ** 15), 3006)], 'el que llega después sigue la cuenta, aunque alguien se haya ido')
    n3, _ = numerar(h2 + [(orden[2999][0], '2027-01-05T00:00:00')], e2)
    ok(n3 == [], 'quien vuelve no recibe otro número')
    if mal:
        print('  🔴 generaciones: ' + ', '.join(mal))
        return 1
    print('  ✅ generaciones: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    return correr('--ciclo' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
