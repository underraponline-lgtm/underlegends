# -*- coding: utf-8 -*-
"""📈 LOS ROLES DE ELO DE DRA: EL ESCALÓN DE 100 DE CADA UNO (14/12/2026).

    python bot/roles_elo.py            qué haría, sin tocar nada
    python bot/roles_elo.py --ciclo    lo que corre el ciclo (paso 2b8g2d): pone y saca, como mucho `TOPE` cambios
    python bot/roles_elo.py --auto     el self-check, sin red (CI)

Dlx, 14/12/2026, en el remake de roles: *«en rango solamente hay un rol, necesitamos algo que lo acompañe, quizás el
ELO… un aproximado, quizás cada 100… hay 2 rangos para medirse»*, y *«crea más roles de ELO»*. En el bloque RANGO, al
lado de la letra (que sale del Score: la calidad), el ELO de los duelos (`bot/elo.py`), de a 100: «「📈」ELO 1100+».

LA REGLA
  · Cada uno lleva SÓLO el de su escalón (`escalon()`): subir o bajar es cambiar uno por otro.
  · Sólo con `elo.PROVISIONAL` batallas o más: con menos, el número todavía no dice nada.
  · Debajo de `MINIMO` no lleva ninguno; arriba del último, el último.
  · Los roles se buscan por su nombre normalizado («ELO 1100»), y la persona por el padrón (`inactivos.mapa_ids`).
⚠️ Desde la T2 el ELO de temporada arranca en 0 (docs/elo_temporada.md): ahí los escalones son otros y hay que crearlos.
"""
import os
import sys
import time
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

API = 'https://discord.com/api/v10'
G = '841017460341604382'
ESCALONES = tuple(range(1600, 699, -100))
MINIMO = ESCALONES[-1]
TOPE = 60
RAZON = 'Roles de ELO de DRA, de a 100 (Dlx, 14/12/2026)'


def escalon(elo):
    """El escalón de un ELO (1137 → 1100), o None debajo del mínimo. Pura."""
    if elo is None or elo < MINIMO:
        return None
    return min(ESCALONES[0], int(elo // 100) * 100)


def _n(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')).upper() if c.isalnum())


def plan(deberia, roles_de, ids_escalon):
    """`deberia`: {discord_id: escalón}; `roles_de`: {discord_id: [roles]} de los miembros; `ids_escalon`: {escalón:
    id de rol}. Devuelve `[(id, rol, 'poner'|'sacar')]`, primero lo que se saca. Pura."""
    todos = set(ids_escalon.values())
    out = []
    for q, rs in roles_de.items():
        quiero = ids_escalon.get(deberia.get(q))
        for r in rs:
            if r in todos and r != quiero:
                out.append((q, r, 'sacar'))
        if quiero and quiero not in rs:
            out.append((q, quiero, 'poner'))
    return sorted(out, key=lambda x: x[2] != 'sacar')


def por_id(elos, ids, minimo):
    """`{id de Discord: su ELO}` de quien tiene `minimo` batallas o más; con dos nombres en una cuenta, el más alto. Pura."""
    out = {}
    for clave, x in elos.items():
        did = ids(clave)
        if did and (x.get('n') or 0) >= minimo and x.get('elo') is not None:
            out[str(did)] = max(int(x['elo']), out.get(str(did), 0))
    return out


def correr(aplicar):
    import json
    import requests
    import fotos as F
    import elo as EL
    import inactivos as INA
    import rankings as RK
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + F.env('DISCORD_TOKEN'), 'X-Audit-Log-Reason': RAZON})
    ids_escalon = {}
    for r in s.get('%s/guilds/%s/roles' % (API, G), timeout=30).json():
        n = _n(r['name'])
        if n.startswith('ELO') and n[3:].isdigit() and int(n[3:]) in ESCALONES:
            ids_escalon[int(n[3:])] = r['id']
    if len(ids_escalon) != len(ESCALONES):
        print('   ⚠️ roles de ELO: faltan %d en DRA (ver herramientas/roles_remake.py)' % (len(ESCALONES) - len(ids_escalon)))
        return 1
    ids = INA.mapa_ids(INA._json(os.path.join(BASE, 'datos', 'padron.json'), []), RK.canon)
    nivel = por_id(EL.calcular(EL._llaves()), ids, EL.PROVISIONAL)
    if aplicar:
        # 📈 el mismo número, para «Busco batalla» y las escritas (`eloDe()` del Worker): una sola clave, y sólo si cambió
        import subir_web as SW
        r = SW._subir_crudo('web:nivel', json.dumps(nivel, sort_keys=True, separators=(',', ':')))
        print('   📈 el nivel de %d para juntar parejos: %s' % (len(nivel), 'igual' if r is None else 'subido' if r else '⚠️ no se subió'))
    deberia = {q: escalon(e) for q, e in nivel.items() if escalon(e)}
    roles_de, after = {}, '0'
    while True:
        r = s.get('%s/guilds/%s/members' % (API, G), params={'limit': 1000, 'after': after}, timeout=60)
        if r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 1)) + 0.5)
            continue
        if not r.ok:
            print('   ⚠️ roles de ELO: la lista de miembros dio %s' % r.status_code)
            return 1
        ms = r.json()
        if not ms:
            break
        for m in ms:
            if not m['user'].get('bot'):
                roles_de[m['user']['id']] = m['roles']
        after = ms[-1]['user']['id']
        if len(ms) < 1000:
            break
    p = plan(deberia, roles_de, ids_escalon)
    en_dra = sum(1 for q in deberia if q in roles_de)
    print('   📈 roles de ELO: %d con escalón en DRA · %d cambios' % (en_dra, len(p)))
    if not aplicar:
        return 0
    for q, rid, que in p[:TOPE]:
        for _ in range(4):
            rr = s.request('DELETE' if que == 'sacar' else 'PUT', '%s/guilds/%s/members/%s/roles/%s' % (API, G, q, rid), timeout=30)
            if rr.status_code != 429:
                break
            time.sleep(float(rr.json().get('retry_after', 1)) + 0.3)
        time.sleep(0.3)
    if len(p) > TOPE:
        print('   📈 roles de ELO: %d quedan para la vuelta siguiente' % (len(p) - TOPE))
    return 0


def _self_check():
    mal = []
    ok = lambda c, t: None if c else mal.append(t)
    ok(escalon(1137) == 1100 and escalon(699) is None and escalon(700) == 700 and escalon(2400) == 1600, 'escalon()')
    ids = {e: 'r%d' % e for e in ESCALONES}
    p = plan({'a': 1100, 'b': 900}, {'a': ['r1000', 'x'], 'b': ['r900'], 'c': ['r800']}, ids)
    ok(p == [('a', 'r1000', 'sacar'), ('c', 'r800', 'sacar'), ('a', 'r1100', 'poner')], 'plan(): sube, se queda y se va: %s' % p)
    q = por_id({'a': {'elo': 1010, 'n': 9}, 'b': {'elo': 1120, 'n': 5}, 'c': {'elo': 1300, 'n': 4}, 'd': {'elo': 990, 'n': 9}},
               {'a': '1', 'b': '1', 'c': '2'}.get, 5)
    ok(q == {'1': 1120}, 'por_id(): el más alto de la cuenta, con las batallas que hacen falta y con cuenta: %s' % q)
    if mal:
        print('  🔴 roles de ELO: ' + ', '.join(mal))
        return 1
    print('  ✅ roles de ELO: todo bien')
    return 0


def main(argv):
    if '--auto' in argv:
        return _self_check()
    return correr('--ciclo' in argv or '--aplicar' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
