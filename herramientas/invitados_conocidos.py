# -*- coding: utf-8 -*-
"""🆕 LOS «INVITADOS» QUE YA SON DE LA LIGA (29/11/2026).

    python herramientas/invitados_conocidos.py                  cuántos, por cada corte (sin nombres, sin tocar nada)
    python herramientas/invitados_conocidos.py --nombres        idem, con los nombres (para mirarlo con Dlx, no para logs)
    python herramientas/invitados_conocidos.py --aplicar --corte 2   les saca el Invitado a los que suman 2 maneras o más
    python herramientas/invitados_conocidos.py --ciclo          lo del ciclo (paso 2b8g2b): fuera el Invitado a quien
                                                                ya tiene el Miembro de DRA, de a `TOPE_CICLO`
    python herramientas/invitados_conocidos.py --auto           el self-check, sin red (CI)

EN EL CICLO (Dlx, 29/11/2026, a «¿hago que el ciclo le saque el Invitado solo a quien ya tiene el Miembro?»: «Sí, en
el ciclo»). La limpieza de ese día mostró que 674 verificados seguían con el Invitado: algún camino da el Miembro sin
sacarlo. El ciclo mira sólo eso, el Miembro, que es lo que se le preguntó; las otras maneras siguen siendo a mano.

LO QUE PIDIÓ DLX (29/11/2026)
  «quiero que le quites el rol de Invitado a aquellas personas que ya tienes información de ellos o su ID; esas
  personas no son nuevas prácticamente… que hayan interactuado con la Liga Global de X maneras».

  El 🆕 Invitado de DRA (`ROL_INVITADO`) es el de los recién llegados: con él ven el recibidor y el evento de nuevos.
  Quien ya jugó, ya está en la Lista o ya usó la página no es nuevo, y verlo ahí es ruido para los dos.

LAS MANERAS (`MANERAS`), cada una por Discord ID y sin red
  · lista       tiene su Discord ID en la Lista (datos/padron.json)
  · jugo        jugó al menos un evento de la T1 (el pool de temporada, o los resultados por su nombre en la Lista)
  · verificado  tiene hoy el Miembro de DRA, o lo tuvo alguna vez (datos/verificados_desde.json)
  · carta       tiene alguna carta en R2 (datos/cartas_r2.json)
  · crew        está en una crew de la página (datos/crews_vivas.json) o en la lista de crews de Dlx (datos/crews.json)
  · inscripcion escribió una inscripción con su cuenta (datos/inscritos_hist.json). ⚠️ el staff anota a otros: cuenta
                como interacción de esa cuenta, no dice quién jugó
  · pase        tiene nivel en el Pase (datos/pase_niveles.json)
  · pagina      eligió su estilo o un TAG en la página (datos/estilos.json, datos/tags_elegidos.json)

⚠️ LO QUE SE TOCA: SÓLO EL INVITADO. `DELETE /guilds/{g}/members/{u}/roles/{Invitado}`, con la razón `RAZON` en el
registro de auditoría, respetando el 429. Ningún otro rol, ningún DM. Nunca a Dlx ni a los bots.
⚠️ SIN `--corte` NO SE APLICA NADA: el corte lo elige Dlx (es un cambio de roles de mucha gente).
⚠️ LOS NOMBRES SÓLO CON `--nombres`: por defecto se imprimen cuentas, así la salida puede ir a un log público.
"""
import io
import json
import os
import sys
import time
from urllib.parse import quote

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

GUILD = '841017460341604382'
ROL_INVITADO = '1206980203352690749'
ROL_MIEMBRO = '1101257512273055745'
DUENO = '739338101603696681'
API = 'https://discord.com/api/v10'
UA = 'DiscordBot (https://underlegends.pages.dev, 1)'
RAZON = 'Liga Global: ya es de la Liga (Dlx)'
#: segundos entre un cambio y otro
PAUSA = 0.6
#: cambios por vuelta del ciclo (corre cada media hora; lo que falta, en la siguiente)
TOPE_CICLO = 40

MANERAS = ('lista', 'jugo', 'verificado', 'carta', 'crew', 'inscripcion', 'pase', 'pagina')
TEXTO = {'lista': 'tiene su ID en la Lista', 'jugo': 'jugó en la T1', 'verificado': 'se verificó alguna vez',
         'carta': 'tiene carta', 'crew': 'está en una crew', 'inscripcion': 'escribió una inscripción',
         'pase': 'tiene nivel en el Pase', 'pagina': 'eligió estilo o TAG en la página'}


def _json(ruta, defecto):
    try:
        with io.open(os.path.join(BASE, ruta), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _clave(s):
    from comun.claves import clave
    return clave(s)


# ── las maneras, sin red ─────────────────────────────────────────────────────────────────────────────────────────────

def ids_por_clave(padron, clave=None):
    """`{clave: discord_id}` del padrón (por `raw`). Si dos filas con Discord distinto dan la misma clave, ninguna: no
    se adivina. Pura."""
    clave = clave or _clave
    out, choca = {}, set()
    for x in padron or []:
        did = str(x.get('discord_id') or '').strip()
        raw = x.get('raw') or ''
        if not raw or not did.isdigit():
            continue
        k = clave(raw)
        if not k:
            continue
        if k in out and out[k] != did:
            choca.add(k)
        out.setdefault(k, did)
    for k in choca:
        out.pop(k, None)
    return out


def juntar(fuentes):
    """`{discord_id: set(maneras)}` de `{manera: iterable de discord_id}`. Pura."""
    out = {}
    for m, ids in fuentes.items():
        for d in ids or ():
            d = str(d or '').strip()
            if d.isdigit():
                out.setdefault(d, set()).add(m)
    return out


def _gente_crews(cr):
    """Los nombres de la lista de crews de Dlx (`datos/crews.json`), sea cual sea la forma de cada crew."""
    out = set()
    for k, v in (cr or {}).items():
        if k.startswith('_'):
            continue
        if isinstance(v, list):
            out |= {x for x in v if isinstance(x, str)}
        elif isinstance(v, dict):
            for c in ('gente', 'miembros', 'principales', 'secundarios'):
                out |= {x for x in (v.get(c) or []) if isinstance(x, str)}
    return out


def fuentes_de_hoy(miembros=None):
    """`{manera: set(discord_id)}` con los archivos del repo. `miembros` (`{did: [roles]}`) suma a los que hoy tienen
    el Miembro de DRA."""
    padron = _json('datos/padron.json', [])
    por_k = ids_por_clave(padron)

    def de_k(ks):
        out = set()
        for k in ks:
            c = _clave(k)
            if c in por_k:
                out.add(por_k[c])
        return out

    F = {m: set() for m in MANERAS}
    F['lista'] = {str(x.get('discord_id')).strip() for x in padron if str(x.get('discord_id') or '').strip().isdigit()}
    # jugó: el pool trae el ID; los resultados, el nombre
    pool = _json('datos/temporada_pool.json', [])
    F['jugo'] = {str(x['discord_id']) for x in pool if x.get('discord_id') and (x.get('ev') or 0) >= 1}
    res = _json('datos/t1_resultados.json', {}) or {}
    cab = res.get('cabecera') or []
    if 'Rapero' in cab:
        i = cab.index('Rapero')
        F['jugo'] |= de_k({f[i] for f in res.get('filas') or [] if len(f) > i and f[i]})
    F['jugo'] |= set((_json('datos/inactivos.json', {}) or {}).get('inactivos') or {})
    F['verificado'] = set((_json('datos/verificados_desde.json', {}) or {}).get('ids') or {})
    F['verificado'] |= set((_json('datos/verificados.json', {}) or {}).get('ids') or ())
    if miembros:
        F['verificado'] |= {d for d, rs in miembros.items() if ROL_MIEMBRO in (rs or [])}
    F['carta'] = de_k(k for k in _json('datos/cartas_r2.json', {}) if not k.startswith('_'))
    cv = (_json('datos/crews_vivas.json', {}) or {}).get('crews') or []
    gente = {g[0] for c in cv for g in (c.get('gente') or []) if g}
    F['crew'] = de_k(gente | _gente_crews(_json('datos/crews.json', {})))
    F['inscripcion'] = {str(f[2]) for f in (_json('datos/inscritos_hist.json', {}) or {}).get('filas') or [] if len(f) > 2}
    F['pase'] = {d for d, n in ((_json('datos/pase_niveles.json', {}) or {}).get('niveles') or {}).items() if (n or 0) >= 1}
    pag = [k for k in _json('datos/estilos.json', {}) if not k.startswith('_')]
    pag += [k for k in _json('datos/tags_elegidos.json', {}) if not k.startswith('_')]
    F['pagina'] = de_k(pag)
    return F


def candidatos(miembros, bots, maneras, fuera=()):
    """`[(discord_id, set(maneras))]` de los miembros de DRA con el Invitado, sin Dlx, sin bots ni `fuera`. Pura."""
    out = []
    for d, rs in miembros.items():
        if ROL_INVITADO not in (rs or []) or d in bots or d == DUENO or d in fuera:
            continue
        out.append((d, set(maneras.get(d) or ())))
    return sorted(out, key=lambda x: int(x[0]))


def por_corte(cands, cortes=(1, 2, 3, 4)):
    """`{corte: cuántos suman ese número de maneras o más}`. Pura."""
    return {c: sum(1 for _d, ms in cands if len(ms) >= c) for c in cortes}


def verificados_con_invitado(miembros, bots, fuera=()):
    """Los Discord ID que tienen a la vez el Miembro y el Invitado de DRA, sin Dlx, bots ni `fuera`: lo del ciclo. Pura."""
    return sorted((d for d, rs in miembros.items() if ROL_INVITADO in (rs or []) and ROL_MIEMBRO in (rs or [])
                   and d not in bots and d != DUENO and d not in fuera), key=int)


def a_sacar(cands, corte):
    """Los Discord ID que suman `corte` maneras o más. Sin corte (`None` o < 1), nadie. Pura."""
    if not corte or corte < 1:
        return []
    return [d for d, ms in cands if len(ms) >= corte]


# ── Discord ──────────────────────────────────────────────────────────────────────────────────────────────────────────

def _sesion(tok):
    import requests
    s = requests.Session()
    s.headers.update({'Authorization': 'Bot ' + tok, 'User-Agent': UA})
    return s


def _pedir(s, metodo, ruta, **kw):
    r = None
    for _ in range(8):
        r = s.request(metodo, API + ruta, timeout=30, **kw)
        if r.status_code == 429:
            try:
                espera = float(r.json().get('retry_after', 2))
            except ValueError:
                espera = 2.0
            time.sleep(espera + 0.3)
            continue
        return r
    return r


def leer_dra(tok):
    """`(miembros {did: [roles]}, bots, nombres {did: nombre})`, paginado de a 1000. Sólo lee.

    El cursor va por `int`: los snowflakes tienen 17 a 19 dígitos y `max()` sobre texto retrocede (verificados.py)."""
    import miembros as _MI
    s = _sesion(tok)
    miembros, bots, nombres, after = {}, set(), {}, '0'
    while True:
        r = _MI.pagina(s, GUILD, after)
        if r is not None and r.status_code == 429:
            time.sleep(float(r.json().get('retry_after', 2)) + 0.3)
            continue
        if r is None or r.status_code != 200:
            raise RuntimeError('no pude listar DRA: %s' % (r.status_code if r is not None else '—'))
        lote = r.json()
        if not lote:
            break
        for m in lote:
            u = m.get('user') or {}
            did = str(u.get('id') or '')
            if not did:
                continue
            if u.get('bot'):
                bots.add(did)
                continue
            miembros[did] = m.get('roles') or []
            nombres[did] = m.get('nick') or u.get('global_name') or u.get('username') or did
        after = max((str((m.get('user') or {}).get('id') or '0') for m in lote), key=int)
        if len(lote) < 1000:
            break
        time.sleep(0.25)
    return miembros, bots, nombres


def sacar_invitado(tok, ids, pausa=PAUSA):
    """Le saca SÓLO el Invitado a cada uno. `(sacados, ya_no_estaban, fallas)`."""
    s = _sesion(tok)
    s.headers['X-Audit-Log-Reason'] = quote(RAZON)
    hechos = idos = fallas = 0
    for k, did in enumerate(ids):
        if did == DUENO:
            continue
        if k:
            time.sleep(pausa)
        r = _pedir(s, 'DELETE', '/guilds/%s/members/%s/roles/%s' % (GUILD, did, ROL_INVITADO))
        if r is not None and r.status_code in (200, 204):
            hechos += 1
        elif r is not None and r.status_code == 404:
            idos += 1
        else:
            fallas += 1
            print('   ⚠️ falló uno: %s' % (r.status_code if r is not None else '—'))
        if (k + 1) % 50 == 0:
            print('   … %d de %d' % (k + 1, len(ids)))
    return hechos, idos, fallas


# ── todo junto ───────────────────────────────────────────────────────────────────────────────────────────────────────

def ciclo():
    """Paso 2b8g2b: fuera el Invitado a quien ya tiene el Miembro, de a `TOPE_CICLO`. El log, sólo números."""
    import fotos as F
    tok = os.environ.get('DISCORD_TOKEN') or F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('   🆕 sin DISCORD_TOKEN: no miro el Invitado')
        return 0
    try:
        miembros, bots, _n = leer_dra(tok)
    except RuntimeError as e:
        print('   ⚠️ %s: el Invitado queda como estaba' % e)
        return 1
    fuera = set((_json('datos/olvidados.json', {}) or {}).get('gente') or {})
    ids = verificados_con_invitado(miembros, bots, fuera)
    if not ids:
        print('   🆕 ningún verificado con el Invitado')
        return 0
    hechos, idos, fallas = sacar_invitado(tok, ids[:TOPE_CICLO])
    resto = max(0, len(ids) - TOPE_CICLO)
    print('   🆕 verificados con el Invitado: %d · se lo saqué a %d%s%s' % (
        len(ids), hechos, (' · %d fallaron' % fallas) if fallas else '',
        (' · faltan %d para la vuelta siguiente' % resto) if resto else ''))
    return 0 if not fallas else 1


def correr(nombres_si=False, aplicar=False, corte=None):
    import fotos as F
    tok = os.environ.get('DISCORD_TOKEN') or F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('   ⚠️ sin DISCORD_TOKEN: no puedo mirar quién tiene el Invitado')
        return 1
    miembros, bots, nombres = leer_dra(tok)
    fuera = set((_json('datos/olvidados.json', {}) or {}).get('gente') or {})
    maneras = juntar(fuentes_de_hoy(miembros))
    cands = candidatos(miembros, bots, maneras, fuera)
    tienen = sum(1 for d, rs in miembros.items() if ROL_INVITADO in rs)
    print('\n   🆕 DRA: %d miembros · con el Invitado: %d (sin bots ni Dlx: %d)\n' % (len(miembros), tienen, len(cands)))
    print('   por manera (de los que tienen el Invitado):')
    for m in MANERAS:
        print('     %-12s %4d   %s' % (m, sum(1 for _d, ms in cands if m in ms), TEXTO[m]))
    hist = {}
    for _d, ms in cands:
        hist[len(ms)] = hist.get(len(ms), 0) + 1
    print('\n   cuántas maneras suma cada uno:')
    for n in sorted(hist):
        print('     %d maneras: %4d' % (n, hist[n]))
    pc = por_corte(cands)
    print('\n   si el corte es…')
    for c, n in pc.items():
        print('     %d o más: se le saca a %4d · se quedan con el Invitado %4d' % (c, n, len(cands) - n))
    if nombres_si:
        print('\n   con nombres (no pegar en logs públicos):')
        for d, ms in sorted(cands, key=lambda x: -len(x[1])):
            if ms:
                print('     %d · %s · %s' % (len(ms), nombres.get(d, d), ', '.join(m for m in MANERAS if m in ms)))
    if not aplicar:
        print('\n   (simulacro: no toqué ningún rol. Para hacerlo: --aplicar --corte N)\n')
        return 0
    ids = a_sacar(cands, corte)
    if not ids:
        print('\n   ⚠️ --aplicar sin --corte (o nadie llega al corte): no toco nada\n')
        return 1
    print('\n   ✂️ sacando el Invitado a %d (corte %d o más, ~%d s)…' % (len(ids), corte, int(len(ids) * PAUSA)))
    hechos, idos, fallas = sacar_invitado(tok, ids)
    print('   ✅ tenían el Invitado %d · se lo saqué a %d · ya no estaban en DRA %d · fallaron %d\n'
          % (len(cands), hechos, idos, fallas))
    return 0 if not fallas else 1


# ── self-check ───────────────────────────────────────────────────────────────────────────────────────────────────────

def _self_check():
    print('\n  invitados_conocidos.py — self-check\n')
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '❌', que))

    pad = [{'raw': 'Ana', 'discord_id': '100000000000000001'}, {'raw': 'Beto', 'discord_id': '100000000000000002'},
           {'raw': 'beto', 'discord_id': '100000000000000099'}, {'raw': 'Caro', 'discord_id': ''}]
    pk = ids_por_clave(pad, clave=lambda s: s.lower())
    ok(pk == {'ana': '100000000000000001'}, 'clave → ID del padrón; dos IDs con la misma clave, ninguno; sin ID, nada')
    mj = juntar({'lista': ['100000000000000001', '100000000000000003'], 'jugo': ['100000000000000001', 'x'], 'pase': []})
    ok(mj == {'100000000000000001': {'lista', 'jugo'}, '100000000000000003': {'lista'}}, 'las maneras se juntan por ID')
    I, M = ROL_INVITADO, ROL_MIEMBRO
    miem = {'100000000000000001': [I], '100000000000000003': [I, M], '100000000000000004': [I],
            '100000000000000005': [M], DUENO: [I], '100000000000000007': [I], '100000000000000008': [I]}
    c = candidatos(miem, bots={'100000000000000007'}, maneras=mj, fuera={'100000000000000008'})
    ok([d for d, _ in c] == ['100000000000000001', '100000000000000003', '100000000000000004'],
       'sólo los que tienen el Invitado; nunca Dlx, ni bots, ni los que pidieron olvidarse')
    ok(por_corte(c, (1, 2, 3)) == {1: 2, 2: 1, 3: 0}, 'los cortes: 1 o más, 2 o más…')
    ok(a_sacar(c, 2) == ['100000000000000001'] and a_sacar(c, None) == [] and a_sacar(c, 0) == [],
       'sin corte no se saca a nadie; con corte 2, el que suma 2')
    ok('100000000000000004' not in a_sacar(c, 1), 'quien no aparece en ninguna manera se queda con el Invitado')
    ok(_gente_crews({'_x': ['no'], 'KS': ['Ana'], 'FLB': {'miembros': ['Beto']}}) == {'Ana', 'Beto'},
       'la lista de crews se lee sea lista o diccionario, sin las notas')
    ok(verificados_con_invitado(miem, bots={'100000000000000007'}, fuera={'100000000000000008'}) == ['100000000000000003'],
       'el ciclo: sólo quien tiene el Miembro Y el Invitado; nunca Dlx, bots ni olvidados')
    ok(verificados_con_invitado({DUENO: [I, M], '100000000000000009': [M]}, set()) == [],
       'el ciclo no toca a Dlx ni a quien ya no tiene el Invitado')
    ok(0 < TOPE_CICLO <= 60, 'el ciclo va con tope por vuelta')
    ok(quote(RAZON).isascii(), 'la razón del registro va codificada (Discord pide ASCII en el header)')
    ok(set(TEXTO) == set(MANERAS), 'cada manera tiene su texto')
    ok(PAUSA >= 0.5, 'con pausa entre cambios')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal == 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return 0 if _self_check() else 1
    if '--ciclo' in sys.argv:
        return ciclo()
    corte = None
    if '--corte' in sys.argv:
        try:
            corte = int(sys.argv[sys.argv.index('--corte') + 1])
        except (IndexError, ValueError):
            corte = None
    return correr(nombres_si='--nombres' in sys.argv, aplicar='--aplicar' in sys.argv, corte=corte)


if __name__ == '__main__':
    sys.exit(main())
