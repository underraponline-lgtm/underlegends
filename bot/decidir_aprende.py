# -*- coding: utf-8 -*-
"""🧠 ✅ DECIDIR APRENDE: un modelo que dice quién es un nombre desconocido, entrenado con lo que ya contestó una persona.

    python bot/decidir_aprende.py            cómo le va hoy al vigente (sólo lee)
    python bot/decidir_aprende.py --entrenar se entrena, se examina y dice si entraría (no escribe)
    python bot/decidir_aprende.py --auto     el self-check, sin red

Dlx, 19/12/2026: *«que sea con Machine Learning. Pongámoslo a prueba con todas las respuestas que he hecho yo y hemos hecho
que están aprobadas. Deja que intente hacerlo solo… vamos a ver cuántos acepta, cuántos hace por su cuenta y cuántos no»*.

QUÉ ES. Para cada nombre, los candidatos de la Lista con sus rasgos (`bot/decidir_rasgos.py`: se anotó así a ese evento, cuántas
veces, cómo se llama en Discord, la bandera, si estuvieron en la misma ronda…) y una regresión logística: la probabilidad de que
sea cada uno, con «no es ninguno» como una opción más. Son 17 pesos que se pueden leer (`--entrenar` los imprime).

CON QUÉ APRENDE (`datos/decidir_examen.json`). Sólo con lo que contestó o aprobó UNA PERSONA: las respuestas de Dlx, sus alias, y lo
que se corrigió a su pedido. 🔴 NUNCA con lo que contestó una regla: aprendería a copiar la regla. Cada caso guarda las pruebas COMO
ESTABAN ANTES de contestar; las primeras se reconstruyeron con la historia de git y el texto crudo de las llaves (la llave guardada
ya trae el alias puesto: ahí estaba la respuesta). Las nuevas salen de la sombra: mientras una pregunta está abierta se anota qué
se sabía (`sombra`), y cuando una persona la contesta, eso pasa al examen.

CÓMO SE CUIDA, igual que `bot/ulaya_aprende.py`:
  · se examina con lo MÁS NUEVO, que no vio, y por nombres que no vio (`cruzada()`);
  · el umbral es el más bajo con CERO errores en la cruzada y `MIN_SOLAS` respuestas o más. Si no hay, sólo sugiere;
  · la versión nueva entra sola únicamente si en lo más nuevo no se equivoca más y acierta mejor que la vigente;
  · y lo que contesta pasa por los mismos frenos que una regla (`decidir.quien_seguro()`), vale SÓLO en ese evento y se deshace.

⚠️ LO QUE ESTO NO PUEDE PROMETER. Cero errores en 56 no es «un error cada cien»: con 95 % de confianza el error real puede llegar al
5 %. Para afirmar ≤1 % hacen falta unas 300 respuestas solas sin un error. `intervalo()` lo dice en cada entrenamiento.
"""
import collections
import datetime
import io
import json
import math
import os
import random
import sys

import numpy as np

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, os.path.join(BASE, 'sheet'), BASE):
    if _p not in sys.path:
        sys.path.append(_p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass
import decidir as D                                      # noqa: E402
import decidir_rasgos as R                               # noqa: E402
import modelos_permiso as PM                             # noqa: E402

EXAMEN = os.path.join(BASE, 'datos', 'decidir_examen.json')
MODELO = os.path.join(BASE, 'datos', 'decidir_modelo.json')
LAMBDAS = (1.0, 2.0, 3.0, 5.0)
UMBRALES = (.80, .85, .90, .95, .97, .98, .99)
#: con menos respuestas solas en la cruzada, un «cero errores» no dice nada
MIN_SOLAS = 30
#: cada cuántas respuestas nuevas de una persona se vuelve a entrenar
CADA = 5
#: desde dónde se sugiere en las Pistas: medido, de 0,60 a 0,80 acertó 96 de cada 100
SUGIERE = 0.5
TOPE_CORRIDA = 10
n_ = R.n_


def canon(x, alias, tope=4):
    """El nombre final de alguien: dos filas que se juntaron o se renombraron son la misma persona."""
    k = n_(x)
    for _ in range(tope):
        if k in alias and alias[k] != k:
            k = alias[k]
        else:
            break
    return k


def vetado(c):
    """Lo que ninguna probabilidad salva: estuvieron en la misma ronda, o su cuenta no está en ese servidor."""
    return (c.get('misma_ronda') or 0) > 0 or (c.get('servidor') or 0) < 0


def matriz(C):
    return np.array([R.vector(x) for x in C.values()], dtype=float).reshape(len(C), len(R.NOMBRES))


def entrenar(casos, lam):
    """🧮 `casos`: `[(C, y, peso)]` con `C` `{persona: rasgos}` e `y` el índice de la verdad (−1: ninguno). Logística condicional con
    «ninguno» en 0, L2 y Newton. El último peso es el punto de partida."""
    d = len(R.NOMBRES) + 1
    w = np.zeros(d)
    w[-1] = -2.0
    Ls = [(np.hstack([matriz(C), np.ones((len(C), 1))]), y, q) for C, y, q in casos if C]
    reg = np.eye(d) * lam
    reg[-1, -1] = .05 * lam

    def f(w):
        s, g, H = .5 * w @ reg @ w, reg @ w, reg.copy()
        for X, y, q in Ls:
            z = X @ w
            m = max(0.0, z.max())
            e = np.exp(z - m)
            Z = np.exp(-m) + e.sum()
            p = e / Z
            s += q * (m + math.log(Z) - (z[y] if y >= 0 else 0))
            mu = X.T @ p
            g = g + q * (mu - (X[y] if y >= 0 else 0))
            H = H + q * ((X.T * p) @ X - np.outer(mu, mu))
        return s, g, H
    s, g, H = f(w)
    for _ in range(60):
        paso, t = np.linalg.solve(H, g), 1.0
        while t > 1e-4:
            s2, g2, H2 = f(w - t * paso)
            if s2 < s - 1e-9:
                break
            t /= 2
        else:
            break
        listo, w, s, g, H = s - s2 < 1e-6, w - t * paso, s2, g2, H2
        if listo:
            break
    return w


def probs(w, C):
    """`[(persona, probabilidad)]`, de más a menos. Al vetado se le baja a la mitad: nunca contesta solo."""
    if not C:
        return []
    z = np.hstack([matriz(C), np.ones((len(C), 1))]) @ np.asarray(w, dtype=float)
    m = max(0.0, z.max())
    e = np.exp(z - m)
    p = e / (np.exp(-m) + e.sum())
    return sorted(((r, float(min(q, .49) if vetado(C[r]) else q)) for r, q in zip(C, p)), key=lambda x: -x[1])


def indice_de(c, alias):
    v = canon(c['v'], alias) if c.get('v') else ''
    return next((i for i, r in enumerate(c['C']) if v and canon(r, alias) == v), -1)


def para_entrenar(cs, alias):
    """Cada caso, y otra vez SIN la respuesta entre los candidatos (lo correcto ahí es «ninguno»): casi nadie contesta «no es
    nadie», y sin eso el modelo no aprende a callarse. Un nombre repetido en veinte eventos no pesa veinte."""
    cnt = collections.Counter(n_(c['nombre']) for c in cs)
    out = []
    for c in cs:
        q, y = 1 / math.sqrt(cnt[n_(c['nombre'])]), indice_de(c, alias)
        out.append((c['C'], y, q))
        if y >= 0:
            sin = {r: x for i, (r, x) in enumerate(c['C'].items()) if i != y}
            out.append((sin, -1, q * .5))
    return out


def resultado(w, cs, alias):
    """`[(caso, a quién dijo, probabilidad, si acertó)]`."""
    out = []
    for c in cs:
        ps = probs(w, c['C'])
        r, p = ps[0] if ps else (None, 0.0)
        out.append((c, r, p, bool(r and c.get('v')) and canon(r, alias) == canon(c['v'], alias)))
    return out


def cruzada(cs, lam, alias, pliegues=10, semilla=1):
    """Cada caso, examinado por un modelo que no vio NINGÚN caso de ese nombre."""
    ks = sorted({n_(c['nombre']) for c in cs})
    random.Random(semilla).shuffle(ks)
    g = {k: i % pliegues for i, k in enumerate(ks)}
    out = []
    for i in range(pliegues):
        te = [c for c in cs if g[n_(c['nombre'])] == i]
        if te:
            w = entrenar(para_entrenar([c for c in cs if g[n_(c['nombre'])] != i], alias), lam)
            out += resultado(w, te, alias)
    return out


def intervalo(mal, n):
    """Hasta dónde puede llegar el error de verdad, con 95 % de confianza. Con cero errores, la regla del 3."""
    if not n:
        return 1.0
    if not mal:
        return 1 - .05 ** (1 / n)
    z, p = 1.96, mal / n
    return (p + z * z / 2 / n + z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n)) / (1 + z * z / n)


def a_umbral(res, u):
    """`(bien, mal, sin contestar)`."""
    si = [x for x in res if x[2] >= u]
    return sum(x[3] for x in si), sum(not x[3] for x in si), len(res) - len(si)


def umbral_de(res):
    """El más bajo con cero errores y `MIN_SOLAS` respuestas solas, o `None`. ⚠️ Con aire: tampoco puede haber un error dos puntos
    más abajo («dante» dio 0,949 con el umbral en 0,95: eso es suerte, no un examen aprobado)."""
    for u in UMBRALES:
        if not a_umbral(res, u - .02)[1] and a_umbral(res, u)[0] >= MIN_SOLAS:
            return u
    return None


def perdida(res_w, cs, alias):
    """La pérdida media del modelo en unos casos (menos es mejor)."""
    tot = 0.0
    for c in cs:
        ps = dict(probs(res_w, c['C']))
        y = indice_de(c, alias)
        p = ps.get(list(c['C'])[y], 0) if y >= 0 else 1 - sum(ps.values())
        tot -= math.log(max(1e-6, min(1, p)))
    return tot / max(1, len(cs))


def estudiar(cs, vigente, alias, ahora=''):
    """`(modelo nuevo, entra, por qué, examen)`. Entrena con el 80 % más viejo, mira cuál acierta más en el 20 % más nuevo contra el
    vigente, y si entra se entrena con todo. Pura."""
    cs = sorted(cs, key=lambda c: c.get('t') or 0)
    if len(cs) < 100:
        return None, False, 'hay %d respuestas y hacen falta 100' % len(cs), {}
    corte = int(len(cs) * .8)
    viejos, nuevos = cs[:corte], cs[corte:]
    lam = min(LAMBDAS, key=lambda x: perdida(entrenar(para_entrenar(viejos[:int(corte * .8)], alias), x), viejos[int(corte * .8):], alias))
    # ⚠️ la fuerza se elige con lo más nuevo de lo viejo; el umbral, con nombres que no vio
    cz = cruzada(cs, lam, alias)
    u = umbral_de(cz)
    if u is None:                                        # un modelo más tímido se equivoca menos: se prueba antes de rendirse
        for x in [y for y in LAMBDAS if y > lam]:
            c2 = cruzada(cs, x, alias)
            if umbral_de(c2) is not None:
                lam, cz, u = x, c2, umbral_de(c2)
                break
    w80 = entrenar(para_entrenar(viejos, alias), lam)
    rn = resultado(w80, nuevos, alias)
    uu = u or .95
    b, m, s = a_umbral(cz, uu)
    bn, mn, sn = a_umbral(rn, uu)
    ex = {'casos': len(cs), 'nombres': len({n_(c['nombre']) for c in cs}), 'cruzada': [b, m, s], 'nuevos': [bn, mn, sn],
          'hasta': round(intervalo(m, b + m), 4), 'errores': [[x[0]['nombre'], x[0]['n'], x[1], x[0].get('v') or 'nuevo', round(x[2], 2)]
                                                             for x in cz if x[2] >= .8 and not x[3]][:20]}
    M = {'w': [round(float(x), 4) for x in entrenar(para_entrenar(cs, alias), lam)], 'rasgos': R.NOMBRES, 'lam': lam, 'umbral': u,
         'cuando': ahora, 'examen': ex}
    if not vigente or vigente.get('rasgos') != R.NOMBRES:
        return M, True, 'es la primera', ex
    uv = vigente.get('umbral') or .95
    # ⚠️ el vigente pudo haber visto parte de lo nuevo: la comparación lo favorece a él, que es el lado seguro
    _b, mv, _s = a_umbral(resultado(vigente['w'], nuevos, alias), uv)
    pn, pv = perdida(w80, nuevos, alias), perdida(vigente['w'], nuevos, alias)
    ex['contra'] = [round(pn, 4), round(pv, 4)]
    if mn > mv:
        return M, False, 'en lo más nuevo se equivoca más (%d contra %d)' % (mn, mv), ex
    if pn >= pv:
        return M, False, 'en lo más nuevo no acierta más que el vigente (%.3f contra %.3f)' % (pn, pv), ex
    return M, True, 'en lo más nuevo acierta más (%.3f contra %.3f)' % (pn, pv), ex


# ── los datos de hoy ─────────────────────────────────────────────────────
def _json(ruta, defecto):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _guardar(ruta, d):
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
        f.write('\n')


def alias_final():
    """`{nombre normalizado: nombre normalizado final}`: los AKAs, y las filas que comparten cuenta."""
    return {a: n_(r) for a, r in ((D._datos('akas') or {}).get('alias') or {}).items()}


def mundo_de_hoy():
    D._apodos()
    padron = D._datos('padron') or []
    am = D._datos('akas_a_mano') or {}
    donde = {d: set(s or []) for d, s in (D._datos('servidores_de') or {}).items() if isinstance(s, list)}
    for d, s in (D._DATOS.get('donde') or {}).items():
        donde.setdefault(d, set()).update(s)
    llaves = {n: (0, L) for n, L in D._llaves_t1().items()}
    an = (D._datos('anuncios') or {}).get('inscripciones') or []
    roles = {}

    def staff(d, sv):
        if (d, sv) not in roles:
            roles[(d, sv)] = D._con_rol_en(d, sv)
        return roles[(d, sv)]
    return R.Mundo([(r.get('raw') or r.get('full'), str(r.get('discord_id') or ''), D._iso_de_real(r.get('raw') or r.get('full')), 0)
                    for r in padron],
                   R.insc_de((D._datos('inscritos_hist') or {}).get('filas'), an, R.gente_por_sv(D._datos('gente_eventos'), llaves)),
                   llaves, D._identidad(), D._apodos(), D._DATOS.get('en') or {}, donde, staff,
                   (D._datos('grabadas') or {}).get('llaves') or {}, am.get('cuentas') or {},
                   {a: (r, 0) for a, r in ((D._datos('akas') or {}).get('alias') or {}).items()})


def tres_veces(C):
    """✍️ R37: la ÚNICA persona de la Lista que se anotó sola con ese nombre en 3 eventos o más y nunca coincidió con él en una
    ronda, o `None`.

    Dlx, 19/12/2026, dijo que sí a 2 o más, *midiéndolo antes*: en el examen, con 2 contestó 122 y se equivocó en 3 —«dante» (#543:
    lo anota Delux, y la tabla dice Dantemx), «Trueno» (#620: LAST, y es KairoX) y «R-fran» (#703: Refran, y es R-Flow)—. Con 3 o
    más, 94 bien y ninguna mal. Por eso con 2 sólo se sugiere."""
    xs = [r for r, c in C.items() if c['ins_veces'] >= R.log01(3) - 1e-6 and not vetado(c)]
    return xs[0] if len(xs) == 1 else None


def dos_veces(C):
    xs = [r for r, c in C.items() if c['ins_veces'] >= R.log01(2) - 1e-6 and not vetado(c)]
    return xs[0] if len(xs) == 1 else None


def mirar(p, M, mod, t=None):
    """`{C, r, p, regla}` de una pregunta abierta: los candidatos de cada evento suyo, y a quién señalan TODOS. Pura con `M`."""
    nums = [n for n in D._nums(p) if str(n) in M.llaves]
    if p.get('tipo') != 'Nombre desconocido' or not nums or D.es_fragmento(p['detalle']) or D.parece_equipo(p['detalle']):
        return None
    vs = []
    for n in nums:
        C = M.candidatos({'n': n, 'nombre': p['detalle'], 't': t})
        ps = probs(mod['w'], C) if mod else []
        vs.append((n, C, ps[0] if ps else (None, 0.0), tres_veces(C), dos_veces(C)))
    uno = lambda xs: xs[0] if xs and xs[0] and len(set(xs)) == 1 else None              # noqa: E731
    r = uno([v[2][0] for v in vs])
    return {'n': str(vs[-1][0]), 'C': vs[-1][1], 'Cs': [(v[0], v[1]) for v in vs], 'hip': [q for q, pp in probs(mod['w'], vs[-1][1])[:3] if pp >= .05] if mod else [], 'r': r, 'p': min(v[2][1] for v in vs) if r else 0.0,
            'r37': uno([v[3] for v in vs]), 'dos': uno([v[4] for v in vs])}


def contestar(x, mod):
    """`(persona, regla, sola)` de lo que dio `mirar()`: R37 (tres veces), R38 (el modelo) o una sugerencia. Si la regla y el modelo
    dicen personas distintas, nada. Pura."""
    u = (mod or {}).get('umbral')
    m = x['r'] if x['r'] and x['p'] >= SUGIERE and not vetado(x['C'].get(x['r'], {})) else None
    if x['r37']:
        if m and x['p'] >= .8 and m != x['r37']:
            return None, '', False
        return x['r37'], 'R37', True
    if m and u and x['p'] >= u:
        return m, 'R38', True
    if x['dos'] and (not m or m == x['dos']):
        return x['dos'], 'R37', False
    return (m, 'R38', False) if m else (None, '', False)


def _llamada(sv):
    try:
        import en_llamada as EN
        return EN.leer(sv)
    except Exception:                                    # noqa: BLE001
        return {}


#: pasados estos días, las pruebas nuevas son de otros eventos
VIEJO_DIAS = 3


def viejo(M, x, ahora):
    de = M.ventana(x['n'])[0]
    return de is not None and ahora - de > VIEJO_DIAS * 86400000


def dos_nombres(p):
    """`(sola, por qué)` de un «¿es la misma persona?» de UNA cuenta con dos nombres: la misma R37, o `(None, '')`. ⚠️ Acá la
    respuesta vale en todos los eventos, así que pide además las trabas de `decidir._freno_disfraz()`: que nadie más se anote con
    ese nombre, y que esa cuenta no anote a gente que la llave prueba que es otra."""
    m = D._DOS_RE.match(p.get('detalle') or '') if p.get('tipo') == 'Alias posible' else None
    if not m:
        return None, ''
    a, b, did = m.groups()
    k = n_(a)
    v = D._veces_anotado(did, k)
    if v < 2 or (k, n_(b)) in D.pares_deshechos() or D._rondas_juntos(b, k, D._llaves_t1()) or D._freno_disfraz(did, b, k):
        return None, ''
    return v >= 3, 'la cuenta de %s se anotó sola como «%s» en %d eventos y nunca coincidieron en una ronda' % (b, a, v)


def porque(x, r):
    c = x['C'].get(r) or {}
    return ' · '.join(R.dicho(c))[:330]


def chico(C):
    """Los candidatos para guardar: sin ceros y con dos decimales."""
    return {r: {k: round(float(v), 2) for k, v in c.items() if v} for r, c in list(C.items())[:8]}


def entero(C):
    return collections.OrderedDict((r, dict(dict.fromkeys(R.NOMBRES, 0.0), **{k: v for k, v in c.items() if k in R.NOMBRES})) for r, c in C.items())


def casos_de(ex):
    return [dict(c, C=entero(c['C'])) for c in (ex or {}).get('casos') or []]


def respondidas(sombra, filas, quien_dec, persona):
    """`[(id, caso)]`: las preguntas que estaban en la sombra y ya contestó UNA PERSONA. Pura. `filas`: `{id: (resolución, quién)}` de
    `Pendientes`; `persona(quién)`: si no es una regla ni la IA; `quien_dec`: `{(evento, nombre): (persona, quién)}` de
    `decisiones.json`."""
    import re
    out = []
    for i, s in sombra.items():
        res, por = filas.get(i) or ('', '')
        v = None
        if res and persona(por):
            m = re.match(r'(?:alias de|es) ([^:(—]+?)(?: sólo en|$|:| \()', res, re.I)
            if res.startswith('nuevo') or res.startswith('alta con'):
                v = ''
            elif m and not m.group(1).startswith('alguien nuevo'):
                v = m.group(1).strip()
        if v is None:
            q = quien_dec.get((s.get('n'), n_(s.get('nombre'))))
            if q and persona(q[1]):
                v = q[0]
        if v is not None:
            out.append((i, {'n': s['n'], 'nombre': s['nombre'], 'v': v, 'f': 'persona', 't': s['t'], 'C': s['C'],
                            'dijo': s.get('r') or '', 'p': s.get('p') or 0}))
    return out


# ── el paso del ciclo (lo llama bot/decidir_ia.py) ───────────────────────
def corrida(ps, frenado, aplicar=False, log=print):
    """`({id: propuesta que se aplica}, {id: sugerencia})` de los «¿quién es?» abiertos; y con `aplicar`, guarda la sombra, suma al
    examen lo que contestó una persona y, cada `CADA` respuestas, vuelve a estudiar.

    `frenado(p, persona)`: por qué `decidir.quien_seguro()` no lo deja, o `''`."""
    # ⏸️ en pausa: ni se lee lo aprendido, ni se suman respuestas, ni se estudia, ni se guarda. R37 (se anotó solo 3 veces) es una
    # cuenta y sigue
    if not PM.PERMISO:
        log('   ' + PM.AVISO)
    ex, mod = (_json(EXAMEN, {}) or {}, _json(MODELO, {}) or {}) if PM.PERMISO else ({}, {})
    if mod.get('rasgos') and mod['rasgos'] != R.NOMBRES:
        log('   🧠 el modelo guardado es de otros rasgos: hoy no contesta')
        mod = {}
    ahora = int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)
    sombra = ex.setdefault('sombra', {})
    # 1 · lo que se contestó desde la última vez
    import pendientes as P
    filas, dec = {}, {}
    for f in (_json(os.path.join(BASE, 'datos', 't1_pendientes.json'), {}) or {}).get('grilla') or []:
        f = [str(x).strip() for x in list(f) + [''] * P.ANCHO]
        if f[1] == 'Nombre desconocido' and f[5].lower() not in ('', 'pendiente'):
            filas[D.clave(f[1], f[3])] = (f[6], f[7])
    for k, v in ((D._datos('decisiones') or {}).get('quien') or {}).items():
        if isinstance(v, dict) and v.get('es'):
            q = [x.strip() for x in k.rsplit(' · ', 3)]
            for n, L in D._llaves_t1().items():
                if len(q) == 4 and (L.get('sv'), L.get('fecha')) == (q[1], q[2]) and D.norm(L.get('nombre')) == D.norm(q[0]):
                    dec[(str(n), n_(q[3]))] = (v['es'], str(v.get('por') or ''))
    nuevas = respondidas(sombra, filas, dec, lambda por: bool(por) and not por.startswith(('el ciclo', 'la IA')))
    for i, c in nuevas:
        ex.setdefault('casos', []).append(c)
        sombra.pop(i, None)
    if nuevas:
        con = [c for _i, c in nuevas if c['p'] >= SUGIERE]
        log('   🧠 %d respuesta(s) nueva(s) de una persona al examen; de %d que el modelo se animaba a decir, acertó %d'
            % (len(nuevas), len(con), sum(1 for c in con if c['v'] and n_(c['v']) == n_(c['dijo']))))
    # 2 · ¿toca estudiar?
    if PM.PERMISO and len(ex.get('casos') or []) - int((mod.get('examen') or {}).get('casos') or 0) >= CADA:
        try:
            nuevo, entra, por, e = estudiar(casos_de(ex), mod, alias_final(), D._ahora_et())
            log('   🧠 estudió con %d respuestas: %s — %s' % (len(ex['casos']), 'entra' if entra else 'sigue el de antes', por))
            if entra and nuevo:
                mod = nuevo
            elif mod:                                    # no se vuelve a estudiar hasta que haya otras `CADA`
                mod = dict(mod, examen=dict(mod.get('examen') or {}, casos=len(ex['casos'])))
        except Exception as e:                           # noqa: BLE001
            log('   ⚠️ no pude estudiar (%s)' % str(e)[:80])
    # 3 · las abiertas
    M, listas, sugiere, vivas, miro, lejos = mundo_de_hoy(), {}, {}, set(), [], {}
    import vigilancia as V
    for p in ps:
        sola, por = dos_nombres(p)
        if sola and len(listas) < TOPE_CORRIDA:
            listas[p['id']] = {'r': D.MISMA, 'regla': 'R37', 'porque': por}
        elif por:
            sugiere[p['id']] = {'r': D.MISMA, 'porque': por}
        x = mirar(p, M, mod)
        if not x:
            continue
        vivas.add(p['id'])
        if x['C']:
            s = {'n': x['n'], 'nombre': p['detalle'], 'C': chico(x['C']), 'r': x['r'] or '', 'p': round(x['p'], 2)}
            vieja = sombra.get(p['id'])
            # ⚠️ la hora es la de la PRIMERA vez que se vieron ESAS pruebas
            sombra[p['id']] = vieja if vieja and {k: vieja.get(k) for k in s} == s else dict(s, t=ahora)
        r, regla, sola = contestar(x, mod)
        miro.append((p, x))
        # 🎯 pasados unos días, lo nuevo es de OTROS eventos: sólo vale si también dice algo de éste (`vigilancia.vale_aca()`). En
        # la T1 vivida evento por evento, sin esto se resolvían 2 mal («VALLES-T» y «Vice», que los firman varios)
        vale = not viejo(M, x, ahora) or all(V.vale_aca(C, r) for _n, C in x['Cs']) if r else True
        if not r:
            continue
        lejos[p['id']] = not vale
        por = '%s: %s' % ('el modelo da %d de 100' % round(100 * x['p']) if regla == 'R38' else
                          'su cuenta se anotó sola con ese nombre %s veces y nunca coincidieron en una ronda' % ('3 o más' if sola else '2'),
                          porque(x, r))
        no = (frenado(p, r) or ('' if vale else 'la prueba es de otros eventos, y ese nombre lo puede usar más de uno')) if sola else ''
        if sola and not no and len(listas) < TOPE_CORRIDA:
            listas[p['id']] = {'r': D.es_en_evento(r, len(D._nums(p))), 'regla': regla, 'porque': por}
        elif not no or no.startswith('ya compitió'):
            sugiere[p['id']] = {'r': 'Es %s' % r, 'porque': por + (' (no la contesté sola: %s)' % no if no else '')}
    # 👁️ lo que no se contestó, a vigilancia: qué se vio de cada nombre, qué falta, y lo que ya alcanza (R40)
    por_id = {p['id']: (p, x) for p, x in miro if p['id'] not in listas}
    try:
        antes = _json(V.ESTADO, {}) or {}
        alias = {a: b for a, b in ((D._datos('akas') or {}).get('alias') or {}).items()}
        lista_k = {kr: r for r, _d, _i, _t, kr, _l in M.lista}
        est, fichas, res = V.vigilar([{'id': i, 'nombre': p['detalle'], 'n': x['n'], 'hip': x['hip']} for i, (p, x) in por_id.items()], M,
                                     (D._datos('inscritos_hist') or {}).get('filas') or [], antes, ahora,
                                     real_de=lambda k: lista_k.get(k) or alias.get(k), llamada=None if D.SIN_RED else _llamada,
                                     fijos=(D._datos('vigilar') or {}).get('casos'))
        for i, (r, por) in res.items():
            p, x = por_id[i]
            if len(listas) >= TOPE_CORRIDA or not all(V.vale_aca(C, r) for _n, C in x['Cs']) or (x['r'] and x['p'] >= .8 and x['r'] != r):
                continue
            no = frenado(p, r)
            if not no:
                listas[i] = {'r': D.es_en_evento(r, len(D._nums(p))), 'regla': 'R40', 'porque': por}
                sugiere.pop(i, None)
                est['casos'].pop(i, None)
                fichas.pop(i, None)
        c = collections.Counter(f['estado'] for f in fichas.values())
        log('   👁️ en vigilancia: %d nombre(s) (%d ya para preguntar) · %d se resolvieron con lo visto'
            % (len(fichas), c.get('pregunta', 0), sum(1 for x in listas.values() if x['regla'] == 'R40')))
        if aplicar:
            for i, f in fichas.items():
                est['casos'][i].update(que=f['que'], visto=f['visto'])
            est['_leeme'] = ('Los nombres que bot/vigilancia.py mira hasta saber de quién son: la pregunta, en cuántas noches apareció, lo último '
                             'que se vio y qué falta. Sólo nombres de rap y eventos. 19/12/2026.')
            if est != antes:
                _guardar(V.ESTADO, est)
        D._DATOS['vigilancia'] = est
    except Exception as e:                               # noqa: BLE001 — mirar nunca frena lo que ya se contestó
        log('   ⚠️ la vigilancia no pudo (%s)' % str(e)[:100])
    for i in [i for i in sombra if i not in vivas and i not in filas]:
        sombra.pop(i)
    log('   🧠 ¿quién es?: %d mirada(s) · %d contestada(s) sola(s) · %d sugerida(s) · umbral %s'
        % (len(vivas), len(listas), len(sugiere), mod.get('umbral') or 'ninguno: sólo sugiere'))
    if aplicar and PM.PERMISO:
        ex['_leeme'] = ('Con qué aprende bot/decidir_aprende.py. «casos»: los nombres que contestó o aprobó una persona (`v`, vacío = alguien '
                        'nuevo), con las pruebas como estaban ANTES de contestar; `f`, quién. «sombra»: lo mismo de las preguntas abiertas, '
                        'con lo que diría el modelo; cuando una persona contesta, pasa a «casos». Nunca lo que contestó una regla. 19/12/2026.')
        _guardar(EXAMEN, ex)
        if mod:
            _guardar(MODELO, mod)
    return listas, sugiere


# ── el self-check ────────────────────────────────────────────────────────
def _self_check():
    D.SIN_RED = True
    mal = 0

    def ok(cond, que):
        nonlocal mal
        mal += not cond
        print('   %s %s' % ('✅' if cond else '🔴', que))
    print('\n  decidir_aprende.py — self-check\n')
    H = 3600000
    ms = lambda d, h=0: D._ms_iso('2026-10-%02dT%02d:00:00' % (d, h))                 # noqa: E731
    sf = lambda t: str((t - 1420070400000) << 22)                                   # noqa: E731
    lista = [('Delux', '11', 'ar', 0), ('Kairo', '22', 'ec', 0), ('Vilca', '33', 'pe', 0), ('Nuevo', '44', 'cl', ms(20)), ('TøKīØ', '55', 'us', 0)]
    ins = [(ms(d), 'FFA', '11', 'trrr') for d in (3, 5, 7)] + [(ms(5), 'FFA', '22', 'otro'), (ms(6), 'FFA', '22', 'otro'),
                                                              (ms(8), 'FFA', '33', 'danu'), (ms(9), 'FFA', '33', 'danu'), (ms(10), 'FFA', '33', 'danu')]
    lk = lambda d: ['https://discord.com/channels/1/2/' + sf(ms(d, 1))]                # noqa: E731
    ll = {'1': (ms(7, 5), {'nombre': 'COPA', 'sv': 'FFA', 'fecha': '07/10', 'links': lk(7),
                           'rondas': [{'r': 'Octavos', 'b': [[['TRRR 🇦🇷', 'Kairo'], 'Kairo', '']]}], 'tabla': []}),
          '2': (ms(8, 5), {'nombre': 'DOS', 'sv': 'FFA', 'fecha': '08/10', 'links': lk(8),
                           'rondas': [{'r': 'Octavos', 'b': [[['Danu', 'Vilca'], 'Vilca', '']]}], 'tabla': []}),
          '3': (ms(11, 5), {'nombre': 'TRES', 'sv': 'FFA', 'fecha': '11/10', 'links': lk(11),
                            'rondas': [{'r': 'Octavos', 'b': [[['Danu', 'Ana'], 'Ana', '']]}], 'tabla': []})}
    M = R.Mundo(lista, ins, ll, {}, {'trrr': {'11'}}, {'11': {'FFA': {'trrr'}}}, {'11': {'FFA'}, '22': {'FFA'}, '33': {'FFA'}})
    C = M.candidatos({'n': '1', 'nombre': 'TRRR 🇦🇷', 't': ms(12)})
    d = C.get('Delux') or {}
    ok(d.get('ins_evento') == 1 and abs(d['ins_veces'] - R.log01(3)) < 1e-6 and d['discord_aca'] == 1 and d['bandera'] == 1 and d['servidor'] == 1
       and not d['misma_ronda'], 'los rasgos: se anotó a ese evento y otras dos veces, así se llama en Discord, su bandera y su servidor')
    C0 = M.candidatos({'n': '1', 'nombre': 'TRRR 🇦🇷', 't': ms(4)})
    ok(abs((C0.get('Delux') or {}).get('ins_veces', 0) - R.log01(1)) < 1e-6 and not (C0.get('Delux') or {}).get('ins_evento'),
       '🕰️ a una hora de antes, sólo lo que se sabía a esa hora')
    ok('Nuevo' not in M.candidatos({'n': '1', 'nombre': 'Nuevos', 't': ms(12)}) and 'Nuevo' in M.candidatos({'n': '1', 'nombre': 'Nuevos', 't': ms(25)}),
       'alguien que todavía no estaba en la Lista no es candidato')
    C3 = M.candidatos({'n': '3', 'nombre': 'Danu', 't': ms(12)})
    ok(C3['Vilca']['misma_ronda'] == 1 and tres_veces(C3) is None and tres_veces(C) == 'Delux' and dos_veces(C3) is None,
       'R37: tres veces alcanza; haber estado en la misma ronda en OTRA llave lo veta (Danu y Vilca)')
    ok((M.candidatos({'n': '1', 'nombre': 'TOKIO', 't': ms(12)}).get('TøKīØ') or {}).get('letras') == 1, '«TOKIO» y TøKīØ se escriben igual (sheet/letras.py)')
    Ma = R.Mundo(lista, ins, ll, {}, {}, {}, {}, alias={'trrr': ('Delux', 0)})
    ok(not Ma.candidatos({'n': '1', 'nombre': 'TRRR 🇦🇷', 't': ms(12)})['Delux']['en_llave'],
       '🔴 un alias que es la respuesta no es una prueba: no cuenta como «ya está en la llave»')
    # el modelo, con casos de mentira: manda cuántas veces se anotó, y la misma ronda desmiente
    rnd = random.Random(3)
    cs = []
    for i in range(240):
        base = {'ins_veces': rnd.choice([.6, .8, 1.0]), 'servidor': 1.0, 'discord': float(rnd.random() < .5)}
        otro = {'ins_otros': .4, 'letras': rnd.choice([0, .75]), 'servidor': 1.0}
        nadie = i % 4 == 0
        Cx = {'Z%d' % i: dict(otro)} if nadie else {'A%d' % i: base, 'Z%d' % i: dict(otro)}
        cs.append({'n': str(i), 'nombre': 'x%d' % i, 'v': '' if nadie else 'A%d' % i, 't': i, 'C': entero(Cx)})
    mod, entra, por, ex = estudiar(cs, None, {}, 'hoy')
    ok(entra and mod['umbral'] is not None and ex['cruzada'][1] == 0 and ex['cruzada'][0] >= MIN_SOLAS, 'aprende de respuestas y elige un umbral sin errores (%s)' % ex.get('cruzada'))
    ok(probs(mod['w'], entero({'A': {'ins_veces': 1, 'servidor': 1, 'misma_ronda': 1}}))[0][1] <= .49, 'el vetado nunca llega al umbral')
    malo = dict(mod, w=[-x for x in mod['w']])
    ok(estudiar(cs, malo, {})[1] and not estudiar(cs, mod, {})[1], 'reemplaza a un vigente peor, y no a uno igual')
    ok(estudiar(cs[:50], None, {})[:2] == (None, False), 'con menos de 100 respuestas no hay modelo')
    ok(abs(intervalo(0, 300) - .00994) < .0005 and intervalo(0, 56) > .05 and intervalo(3, 122) > .05, 'cero errores en 56 no es «uno de cada cien»: puede ser hasta el 5 %')
    # contestar
    x = {'C': C, 'r': 'Delux', 'p': .97, 'r37': 'Delux', 'dos': 'Delux', 'n': '1'}
    m9 = {'umbral': .95}
    ok(contestar(x, m9) == ('Delux', 'R37', True) and contestar(dict(x, r37=None), m9) == ('Delux', 'R38', True)
       and contestar(dict(x, r37=None, p=.7), m9) == ('Delux', 'R37', False) and contestar(dict(x, r37=None, dos=None, p=.7), m9) == ('Delux', 'R38', False)
       and contestar(dict(x, r37=None, dos=None, p=.3), m9)[0] is None and contestar(dict(x, r37=None, dos=None), {'umbral': None})[2] is False
       and contestar(dict(x, r='Kairo', p=.9, C=dict(C, Kairo=dict(C['Delux']))), m9)[0] is None,
       'contesta sola con tres veces o pasado el umbral; con dos, o con menos, sugiere; si la regla y el modelo no coinciden, nada')
    so = {'i1': {'n': '1', 'nombre': 'TRRR 🇦🇷', 'C': chico(C), 'r': 'Delux', 'p': .9, 't': 5}, 'i2': dict({'n': '2', 'nombre': 'Danu', 'C': {}, 't': 5}),
          'i3': {'n': '3', 'nombre': 'Danu', 'C': {}, 't': 5}, 'i4': {'n': '9', 'nombre': 'Zeta', 'C': {}, 't': 5}}
    r_ = respondidas(so, {'i1': ('alias de Delux', D.POR), 'i2': ('alias de Vilca: se anotó así', 'el ciclo (R21)'), 'i3': ('nuevo: queda con este nombre', D.POR)},
                     {('9', 'zeta'): ('Kairo', 'Dlx (Dashboard)')}, lambda q: bool(q) and not q.startswith(('el ciclo', 'la IA')))
    ok([(i, c['v']) for i, c in r_] == [('i1', 'Delux'), ('i3', ''), ('i4', 'Kairo')] and r_[0][1]['t'] == 5,
       'lo que contesta una persona pasa al examen con las pruebas de antes; lo que contesta una regla, nunca')
    ok(entero(chico(C))['Delux']['ins_evento'] == 1 and len(json.dumps(chico(C))) < 2000, 'guardar y volver a leer un caso no le cambia las pruebas')
    e_, m_ = _json(EXAMEN, {}), _json(MODELO, {})
    ok(all(c.get('f') != 'regla' for c in e_.get('casos') or []) and (not m_ or len(m_['w']) == len(m_['rasgos']) + 1),
       'el examen guardado no tiene ninguna respuesta de una regla (%d casos)' % len(e_.get('casos') or []))
    # ⏸️ en pausa no se toca lo guardado, y nada de lo que sale lo dijo el modelo
    if not PM.PERMISO:
        leer = lambda q: io.open(q, 'rb').read()                                       # noqa: E731
        antes, dicho = (leer(EXAMEN), leer(MODELO)), []
        la, su = corrida([{'id': 'z1', 'tipo': 'Nombre desconocido', 'detalle': 'Zzprueba', 'evento': '', 'llave': ''}], lambda p, r: '',
                         aplicar=False, log=dicho.append)
        ok(any('en pausa' in x for x in dicho) and not la and not su and (leer(EXAMEN), leer(MODELO)) == antes,
           'en pausa: lo dice, el modelo no contesta y lo aprendido queda intacto')
    print('\n   %s\n' % ('todo bien' if not mal else '%d mal' % mal))
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _self_check()
    if not PM.PERMISO:
        print(PM.AVISO)
        return 0
    ex, mod = _json(EXAMEN, {}) or {}, _json(MODELO, {}) or {}
    cs = casos_de(ex)
    if '--entrenar' in sys.argv:
        M, entra, por, e = estudiar(cs, mod if '--de-cero' not in sys.argv else None, alias_final(), D._ahora_et())
        print('%s — %s' % ('ENTRA' if entra else 'no entra', por))
        print(json.dumps(e, ensure_ascii=False, indent=1))
        for k, v in sorted(zip([x[1] for x in R.RASGOS] + ['(punto de partida)'], M['w'] if M else []), key=lambda x: -abs(x[1])):
            print('   %+.2f  %s' % (v, k))
        if '--aplicar' in sys.argv and entra:
            _guardar(MODELO, M)
        return 0
    print('%d casos, %d en la sombra · vigente: umbral %s, del %s' % (len(cs), len(ex.get('sombra') or {}), mod.get('umbral'), mod.get('cuando')))
    print(json.dumps(mod.get('examen') or {}, ensure_ascii=False))
    return 0


if __name__ == '__main__':
    sys.exit(main())
