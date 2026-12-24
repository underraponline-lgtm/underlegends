# -*- coding: utf-8 -*-
"""🧠 ULAYA APRENDE A VOTAR: una vez por semana se entrena con las batallas que el organizador ya decidió.

    python bot/ulaya_aprende.py            baja las batallas, entrena, examina y —si acierta más— sube y avisa
    python bot/ulaya_aprende.py --seco     lo mismo, sin subir ni avisar (para mirar)
    python bot/ulaya_aprende.py --formula  vuelve a la fórmula de hoy (el freno de mano, a mano)
    python bot/ulaya_aprende.py --auto     el self-check: sin red, con batallas de mentira

🔑 Dlx, 13/12/2026: *«la idea es que ULAYA eventualmente aprenda a votar por sí misma, que sea como un machine
learning»*. Lo decidido ese día:

- **Aprende a parecerse AL ORGANIZADOR.** La respuesta correcta de cada batalla es la marca de quién pasó en la llave.
  Los votos de la gente se guardan (segunda opinión, `gente` en cada fila) pero NO entrenan: la gente vota a sus amigos.
- **La versión nueva entra sola** si acierta más en el examen, y le avisa a Dlx por DM (el bot sólo manda DMs a Dlx:
  `alertar.dm()`, ver `herramientas/sin_dm.py`).
- **Del brain de Dlx**: el patrón de *autoresearch* de Karpathy —un cambio, un examen con datos que no vio, y se queda
  SÓLO si mejora— y el aviso de overfitting: con pocos datos, modelo chico y con regularización.

CÓMO:

- Los datos salen de `GET /avisos/jurado-datos` (la clave del ciclo): cada batalla con lo que dijo el organizador, sus
  `senales` (las manda el grabador desde el 13/12/2026) o, en las de antes, sólo las reacciones (`por`) y los turnos.
- **Las features son las del contrato con el grabador** (`JU_SENALES` de `bot/jurado.js`, `SENALES` de
  `grabador/jurado.js`): la DIFERENCIA lado A − lado B de cada señal, normalizada. Un `null` vale 0.
- **Regresión logística con L2 y SIN término independiente.** Cada batalla entra dos veces, como A-contra-B y como
  B-contra-A (con la respuesta dada vuelta): así el modelo no puede preferir «el de arriba en la llave», la media de cada
  feature es 0 exacto y `b` es 0. Por eso NO se usan las `falta_X` del contrato: no se dan vuelta al cambiar de lado, y
  un peso ahí sería justamente preferir un lado por su lugar.
- **El examen es por TIEMPO**: entrena con el 80 % más viejo y se examina con el 20 % más nuevo, el que no vio. La fuerza
  de la regularización se elige igual, adentro del 80 %: lo más nuevo de lo viejo hace de examen chico.
- **Se compara en el MISMO examen** contra la versión vigente y contra la fórmula de hoy (más reacciones; empatadas, el
  que más rapeó). Entra sólo si acierta MÁS que la vigente y no menos que la fórmula. Un empate exacto cuenta medio.
- Hacen falta **100 batallas con resultado y 20 en el examen**. Con menos, no hace nada y lo dice.
- Sólo batallas de **dos lados** (un 1v1v1 es raro y otra cuenta) y con un solo ganador.

⚠️ EL REPO ES PÚBLICO Y EL LOG TAMBIÉN: acá no se imprime ningún nombre ni Discord ID, sólo cuentas. La ruta ni
siquiera los manda (`datos()` de `bot/jurado.js` saca `quienes`).
"""
import io
import json
import math
import os
import re
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

import numpy as np

SCR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCR)

#: las señales del contrato, en su orden (el --auto comprueba que sean las de bot/jurado.js)
FEATURES = ['reac', 'reac_host', 'reac_rival', 'reac_fieles', 'reac_neutros', 'rap_s', 'turnos', 'sobre_beat', 'energia']
#: lo que hace falta para que valga la pena entrenar (Dlx, 13/12: «desde ~100 batallas con resultado»)
MIN_DATOS = 100
MIN_EXAMEN = 20
EXAMEN = 0.2
#: las fuerzas de la regularización que se prueban (sobre las features normalizadas): más alto, modelo más tímido
LAMBDAS = [0.1, 0.3, 1.0, 3.0, 10.0, 30.0]
#: en palabras, para el DM y el Dashboard (`ULAYA_SENAL` de web/src/dashboard.jsx dice lo mismo)
PALABRAS = {
    'reac': 'cuánta gente reacciona',
    'reac_host': 'lo que reacciona el host',
    'reac_rival': 'lo que reacciona el rival',
    'reac_fieles': 'los que reaccionan sólo a ese lado',
    'reac_neutros': 'los que reaccionan a los dos',
    'rap_s': 'los segundos que rapea',
    'turnos': 'los turnos que rapea',
    'sobre_beat': 'cuánto rapea sobre el beat',
    'energia': 'la energía de la voz',
}


# ── las batallas ─────────────────────────────────────────────────────────────────────────────────────────────────────

def lados_de(f):
    """Las señales de cada lado de una fila: las del grabador, o —en las de antes del 13/12— las reacciones y los turnos."""
    s = f.get('senales')
    n = int(f.get('n') or 0)
    if isinstance(s, dict) and isinstance(s.get('lados'), list) and len(s['lados']) == n:
        return [l if isinstance(l, dict) else {} for l in s['lados']]
    por, tur = f.get('por') or [], f.get('turnos') or []
    return [{'reac': por[j] if j < len(por) else None, 'turnos': tur[j] if j < len(tur) else None} for j in range(n)]


def respuesta(f):
    """1 si pasó el lado A (el primero de la llave), 0 si pasó el B, None si no sirve (más de dos lados, o pasaron los dos)."""
    if int(f.get('n') or 0) != 2:
        return None
    real = set(int(x) for x in (f.get('real') or []))
    if real == {0}:
        return 1
    if real == {1}:
        return 0
    return None


def diferencia(A, B, nombre):
    """`A[x] − B[x]`; si a alguno le falta, 0. `falta_X`: 1 si a alguno le falta X (para leer versiones que la usen)."""
    if nombre.startswith('falta_'):
        x = nombre[6:]
        return 1.0 if A.get(x) is None or B.get(x) is None else 0.0
    a, b = A.get(nombre), B.get(nombre)
    if a is None or b is None:
        return 0.0
    try:
        return float(a) - float(b)
    except (TypeError, ValueError):
        return 0.0


def armar(filas, nombres=FEATURES):
    """`(X, y, lados, t)` de las filas que sirven, de la más vieja a la más nueva."""
    ok = []
    for f in filas:
        y = respuesta(f)
        if y is None:
            continue
        ls = lados_de(f)
        ok.append((float(f.get('t') or 0), [diferencia(ls[0], ls[1], x) for x in nombres], y, ls))
    ok.sort(key=lambda r: r[0])
    X = np.array([r[1] for r in ok], dtype=float).reshape(len(ok), len(nombres))
    y = np.array([r[2] for r in ok], dtype=float)
    return X, y, [r[3] for r in ok], [r[0] for r in ok]


# ── el modelo ────────────────────────────────────────────────────────────────────────────────────────────────────────

def _sig(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -35, 35)))


def entrenar(X, y, lam):
    """🧮 Regresión logística con L2, sin término independiente, con cada batalla de los dos lados (ver el docstring).
    Newton: son nueve pesos, converge en pocas vueltas. Devuelve `{pesos, b, media, desv}`."""
    Xa = np.vstack([X, -X])
    ya = np.concatenate([y, 1.0 - y])
    media = Xa.mean(axis=0)
    desv = Xa.std(axis=0)
    desv[~(desv > 1e-9)] = 1.0
    Z = (Xa - media) / desv
    w = np.zeros(Z.shape[1])
    I = np.eye(Z.shape[1])
    for _ in range(100):
        p = _sig(Z @ w)
        g = Z.T @ (p - ya) + lam * w
        H = (Z * (p * (1 - p))[:, None]).T @ Z + lam * I
        paso = np.linalg.solve(H, g)
        w = w - paso
        if np.max(np.abs(paso)) < 1e-9:
            break
    return {'pesos': [float(x) for x in w], 'b': 0.0, 'media': [float(x) for x in media], 'desv': [float(x) for x in desv]}


def prob(M, A, B):
    """La probabilidad de que A le gane a B con un modelo `{features, pesos, b, media, desv}` (igual que `probModelo()` del
    grabador)."""
    z = float(M.get('b') or 0)
    for i, x in enumerate(M['features']):
        # como `rasgos()`: si a un lado le falta la señal, la feature ya normalizada vale 0
        if not x.startswith('falta_') and (A.get(x) is None or B.get(x) is None):
            continue
        z += (diferencia(A, B, x) - M['media'][i]) / M['desv'][i] * M['pesos'][i]
    return 1.0 / (1.0 + math.exp(-max(-35.0, min(35.0, z))))


def logloss(M, lados, y):
    e = 1e-12
    return -sum(math.log(max(e, prob(M, A, B))) if yi == 1 else math.log(max(e, 1 - prob(M, A, B)))
                for (A, B), yi in zip(lados, y)) / max(1, len(y))


def aciertos_modelo(M, lados, y):
    """Cuántas acierta (un 0,5 exacto cuenta medio)."""
    s = 0.0
    for (A, B), yi in zip(lados, y):
        p = prob(M, A, B)
        s += 0.5 if p == 0.5 else (1.0 if (p > 0.5) == (yi == 1) else 0.0)
    return s


def aciertos_formula(lados, y):
    """La fórmula de hoy (`opinar()` del grabador): más reacciones; empatadas, el que más rapeó; si no, medio."""
    s = 0.0
    for (A, B), yi in zip(lados, y):
        d = diferencia(A, B, 'reac') or diferencia(A, B, 'rap_s')
        s += 0.5 if d == 0 else (1.0 if (d > 0) == (yi == 1) else 0.0)
    return s


def modelo_de(w, nombres=FEATURES):
    return {'features': list(nombres), 'pesos': w['pesos'], 'b': w['b'], 'media': w['media'], 'desv': w['desv']}


def elegir_lambda(X, y, lados):
    """La regularización, elegida SÓLO con lo de entrenar: lo más viejo entrena, lo más nuevo de eso examina (log-loss)."""
    n = len(y)
    if n < 40:
        return 1.0
    k = int(round(n * 0.75))
    mejor, lam_m = None, 1.0
    for lam in LAMBDAS:
        M = modelo_de(entrenar(X[:k], y[:k], lam))
        ll = logloss(M, [(l[0], l[1]) for l in lados[k:]], y[k:])
        # ⚠️ empatados, el más regularizado: con pocos datos, el modelo más chico
        if mejor is None or ll <= mejor + 1e-12:
            mejor, lam_m = ll, lam
    return lam_m


def vigente_de(d):
    """Los pesos que devolvió `GET /avisos/jurado-pesos`, como modelo; None si no hay (la fórmula)."""
    if not isinstance(d, dict) or not re.match(r'^v\d{1,6}$', str(d.get('version') or '')):
        return None
    try:
        nm = d.get('normal') or {}
        M = {'version': d['version'], 'features': list(d['features']), 'pesos': [float(x) for x in d['pesos']], 'b': float(d.get('b') or 0),
             'media': [float(x) for x in nm.get('media') or [0] * len(d['features'])],
             'desv': [float(x) if float(x) > 0 else 1.0 for x in nm.get('desv') or [1] * len(d['features'])]}
    except (KeyError, TypeError, ValueError):
        return None
    if not (len(M['features']) == len(M['pesos']) == len(M['media']) == len(M['desv'])):
        return None
    return M


def pct(a, n):
    return '%d %%' % round(100.0 * a / n) if n else '—'


def cuantas(a):
    return ('%g' % a).replace('.', ',')


def lo_que_pesa(nombres, pesos, cuantos=3):
    """«cuánta gente reacciona (a favor), los segundos que rapea (en contra)…»: las señales que más mueven, en palabras."""
    orden = sorted(range(len(nombres)), key=lambda i: -abs(pesos[i]))
    out = []
    for i in orden[:cuantos]:
        if abs(pesos[i]) < 0.05:
            break
        out.append('%s (%s)' % (PALABRAS.get(nombres[i], nombres[i]), 'a favor' if pesos[i] > 0 else 'en contra'))
    return out


def _y(xs):
    return xs[0] if len(xs) < 2 else ', '.join(xs[:-1]) + ' y ' + xs[-1]


# ── la vuelta: entrenar, examinar, decidir ──────────────────────────────────────────────────────────────────────────

def ciclo(filas, vigente_crudo, subir, avisar, log=print):
    """🔁 Lo de cada semana, sin red: `subir(payload) -> {version}|None`, `avisar(texto) -> bool`. Devuelve qué pasó."""
    X, y, lados, t = armar(filas)
    N = len(y)
    n_ex = int(round(N * EXAMEN))
    log('🧠 %d batallas con resultado del organizador (%d en total, %d con señales del grabador)'
        % (N, len(filas), sum(1 for f in filas if isinstance(f.get('senales'), dict))))
    if N < MIN_DATOS or n_ex < MIN_EXAMEN:
        log('   hacen falta %d (y %d en el examen) para entrenar: no toco nada. ULAYA sigue con lo que tiene' % (MIN_DATOS, MIN_EXAMEN))
        return {'hizo': 'pocas', 'n': N}
    k = N - n_ex
    Xe, ye = X[:k], y[:k]
    par = [(l[0], l[1]) for l in lados]
    examen, ye_ex = par[k:], y[k:]
    lam = elegir_lambda(Xe, ye, lados[:k])
    nuevo = modelo_de(entrenar(Xe, ye, lam))
    a_nuevo = aciertos_modelo(nuevo, examen, ye_ex)
    a_form = aciertos_formula(examen, ye_ex)
    vig = vigente_de(vigente_crudo)
    a_vig = aciertos_modelo(vig, examen, ye_ex) if vig else None
    base, a_base = (vig['version'], a_vig) if vig else ('formula', a_form)
    log('   entrené con las %d más viejas (λ = %g) y examiné con las %d más nuevas, que no vio' % (k, lam, n_ex))
    log('   la nueva: %s de %d (%s) · la fórmula: %s (%s)%s'
        % (cuantas(a_nuevo), n_ex, pct(a_nuevo, n_ex), cuantas(a_form), pct(a_form, n_ex),
           (' · la vigente %s: %s (%s)' % (vig['version'], cuantas(a_vig), pct(a_vig, n_ex))) if vig else ''))
    log('   lo que más pesa: %s' % (_y(lo_que_pesa(FEATURES, nuevo['pesos'], 4)) or 'nada claro todavía'))
    if not (a_nuevo > a_base and a_nuevo >= a_form):
        log('   no mejora: queda %s, como estaba' % (base if base != 'formula' else 'la fórmula'))
        return {'hizo': 'igual', 'n': N, 'nuevo': a_nuevo, 'base': a_base, 'formula': a_form, 'lambda': lam}
    carga = {'features': FEATURES, 'pesos': nuevo['pesos'], 'b': 0, 'normal': {'media': nuevo['media'], 'desv': nuevo['desv']},
             'examen': {'acierto': round(a_nuevo / n_ex, 4), 'n': n_ex, 'base': base, 'base_acierto': round(a_base / n_ex, 4),
                        'formula_acierto': round(a_form / n_ex, 4)},
             'n_entreno': k, 'lambda': lam}
    r = subir(carga)
    if not r or not r.get('version'):
        log('   🔴 no pude subir la versión nueva: ULAYA sigue con %s' % base)
        return {'hizo': 'fallo', 'n': N}
    v = r['version']
    log('   ✅ subí %s: ULAYA la toma sola en menos de una hora' % v)
    contra = ('la versión anterior (%s): %s de %d (%s)' % (vig['version'], cuantas(a_vig), n_ex, pct(a_vig, n_ex))) if vig else \
        ('la fórmula de hoy: %s de %d (%s)' % (cuantas(a_form), n_ex, pct(a_form, n_ex)))
    pesa = lo_que_pesa(FEATURES, nuevo['pesos'])
    texto = ('🧠 **ULAYA aprendió algo**: desde ahora vota con la versión **%s**.\n'
             'En el examen —las %d batallas más nuevas, que no vio al aprender— acertó **%s de %d (%s)** contra %s.\n'
             'Aprendió de %d batallas, mirando qué decidieron los organizadores.%s\n'
             'Si quieres volver a la fórmula: `python bot/ulaya_aprende.py --formula`.'
             % (v, n_ex, cuantas(a_nuevo), n_ex, pct(a_nuevo, n_ex), contra, k,
                (' Lo que más le pesa ahora: %s.' % _y(pesa)) if pesa else ''))
    avisado = avisar(texto)
    log('   %s' % ('el DM a Dlx salió' if avisado else '⚠️ el DM a Dlx no salió (la versión ya está arriba igual)'))
    return {'hizo': 'subio', 'version': v, 'n': N, 'nuevo': a_nuevo, 'base': a_base, 'formula': a_form, 'texto': texto, 'carga': carga}


# ── la red ───────────────────────────────────────────────────────────────────────────────────────────────────────────

def _clave():
    import clave_ciclo as CC
    import fotos as F
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        sys.exit('falta DISCORD_TOKEN en .env: sin él no hay clave del ciclo')
    return CC.clave(tok)


def _worker():
    from alertar import WORKER
    return WORKER


def bajar():
    import requests
    k, W = _clave(), _worker()
    r = requests.get(W + '/avisos/jurado-datos', headers={'x-lg-ciclo': k}, timeout=60)
    if r.status_code != 200:
        sys.exit('🔴 /avisos/jurado-datos contestó %d' % r.status_code)
    filas = r.json().get('filas') or []
    p = requests.get(W + '/avisos/jurado-pesos', headers={'x-lg-ciclo': k}, timeout=30)
    vig = p.json() if p.status_code == 200 else None
    if p.status_code not in (200, 404):
        sys.exit('🔴 /avisos/jurado-pesos contestó %d' % p.status_code)
    return filas, vig


def subir_red(carga):
    import requests
    r = requests.post(_worker() + '/avisos/jurado-pesos', headers={'x-lg-ciclo': _clave(), 'content-type': 'application/json'},
                      data=json.dumps(carga), timeout=30)
    try:
        d = r.json()
    except ValueError:
        d = {}
    if r.status_code != 200 or not d.get('ok'):
        print('   🔴 /avisos/jurado-pesos: %d %s' % (r.status_code, str(d.get('error') or '')[:60]))
        return None
    return d


def avisar_red(texto):
    import alertar
    return alertar.dm(texto)


# ── el self-check ────────────────────────────────────────────────────────────────────────────────────────────────────

def _mentira(n, semilla=7, sin_senales=0, raras=0):
    """Batallas de mentira donde el organizador mira, sobre todo, al host y a los fieles; las reacciones sueltas tienen
    ruido (así la fórmula acierta algo y un modelo que aprende, más)."""
    rng = np.random.default_rng(semilla)
    filas = []
    for i in range(n):
        L = []
        for _ in range(2):
            L.append({'reac': int(rng.integers(0, 14)), 'reac_host': int(rng.integers(0, 3)), 'reac_rival': int(rng.integers(0, 3)),
                      'reac_fieles': int(rng.integers(0, 8)), 'reac_neutros': int(rng.integers(0, 6)), 'rap_s': float(rng.uniform(40, 90)),
                      'turnos': int(rng.integers(2, 5)), 'sobre_beat': float(rng.uniform(0.3, 1)), 'energia': None})
        z = 0.15 * (L[0]['reac'] - L[1]['reac']) + 1.6 * (L[0]['reac_host'] - L[1]['reac_host']) \
            + 0.5 * (L[0]['reac_fieles'] - L[1]['reac_fieles']) + rng.normal(0, 0.7)
        f = {'id': '%012x' % i, 'n': 2, 'real': [0] if z > 0 else [1], 't': 1000 + i, 'modelo': 'formula',
             'senales': {'v': 1, 'lados': L}, 'por': [L[0]['reac'], L[1]['reac']], 'turnos': [L[0]['turnos'], L[1]['turnos']],
             'gente': {'si': 0, 'no': 0, 'com': 0}}
        if i < sin_senales:
            f['senales'] = None
        filas.append(f)
    for i in range(raras):
        filas.append({'id': 'r%d' % i, 'n': 3, 'real': [0], 't': 5, 'senales': None, 'por': [1, 2, 3], 'turnos': [1, 1, 1]})
        filas.append({'id': 'd%d' % i, 'n': 2, 'real': [0, 1], 't': 6, 'senales': None, 'por': [1, 2], 'turnos': [1, 1]})
    return filas


def _features_del_worker():
    with io.open(os.path.join(SCR, 'jurado.js'), encoding='utf-8') as f:
        m = re.search(r'export const JU_SENALES = \{(.*?)\};', f.read(), re.S)
    return re.findall(r'(\w+): \[', m.group(1)) if m else None


def _auto():
    fallas = []

    def ok(c, que, det=''):
        print('  %s %s' % ('✅' if c else '❌', que))
        if not c:
            fallas.append(que)
            if det:
                print('     ↳', str(det)[:400])

    print('🧠 ULAYA aprende: el self-check, sin red')
    ok(_features_del_worker() == FEATURES, 'las señales son las mismas que en bot/jurado.js (`JU_SENALES`)', _features_del_worker())
    ok(set(PALABRAS) == set(FEATURES), 'cada señal tiene sus palabras')
    dash = io.open(os.path.join(os.path.dirname(SCR), 'web', 'src', 'dashboard.jsx'), encoding='utf-8').read()
    ok(all(("%s: '%s'" % (k, v)) in dash for k, v in PALABRAS.items()), 'y son las mismas palabras que dice el Dashboard')

    subidas, dms, logs = [], [], []
    sube = lambda c: (subidas.append(c), {'ok': True, 'version': 'v%d' % len(subidas)})[1]  # noqa: E731
    avisa = lambda t: (dms.append(t), True)[1]  # noqa: E731
    calla = logs.append

    # 1 · con menos de 100 no hace nada
    r = ciclo(_mentira(99), None, sube, avisa, calla)
    ok(r['hizo'] == 'pocas' and not subidas and not dms, 'con 99 batallas: no entrena, no sube, no avisa', r)
    # las de 3 lados y las de dos ganadores no cuentan para llegar a 100
    r = ciclo(_mentira(95, raras=10), None, sube, avisa, calla)
    ok(r['hizo'] == 'pocas' and r['n'] == 95, 'las de tres lados o con dos que pasan no cuentan', r)

    # 2 · lo puro: el examen es lo más nuevo, el modelo es simétrico, las viejas sin señales entran con reac y turnos
    X, y, lados, t = armar(list(reversed(_mentira(150, sin_senales=30))))
    ok(all(t[i] <= t[i + 1] for i in range(len(t) - 1)), 'se ordena por la hora: el examen (el 20 % del final) es lo más nuevo')
    viejas = [l for l in lados if l[0].get('reac_host') is None]
    ok(len(viejas) == 30 and all(l[0].get('reac') is not None and l[0].get('turnos') is not None for l in viejas),
       'las de antes de las señales entran con sus reacciones y sus turnos (lo demás, null)')
    w = entrenar(X[:120], y[:120], 1.0)
    M = modelo_de(w)
    A, B = lados[5]
    ok(abs(prob(M, A, B) + prob(M, B, A) - 1) < 1e-9 and abs(sum(w['media'])) < 1e-9 and w['b'] == 0,
       'simétrico: P(A gana a B) + P(B gana a A) = 1, media 0 y sin término independiente', (prob(M, A, B), prob(M, B, A), w['media'][:3]))
    ok(all(d > 0 for d in w['desv']), 'ningún desvío en cero (energía, que no viene nunca, queda en 1)', w['desv'])
    w_fuerte = entrenar(X[:120], y[:120], 1000.0)
    ok(sum(abs(x) for x in w_fuerte['pesos']) < sum(abs(x) for x in w['pesos']), 'la regularización achica los pesos (modelo más tímido)')

    # 3 · con 300 batallas, el organizador mira al host: la nueva acierta más que la fórmula, sube y avisa
    filas = _mentira(300)
    r = ciclo(filas, None, sube, avisa, calla)
    c = subidas[-1] if subidas else {}
    ok(r['hizo'] == 'subio' and len(subidas) == 1 and len(dms) == 1 and r['nuevo'] > r['formula'],
       'con 300: la nueva acierta más que la fórmula en el examen → sube UNA versión y le avisa a Dlx',
       {k: r.get(k) for k in ('hizo', 'nuevo', 'formula')})
    ok(c.get('features') == FEATURES and len(c.get('pesos', [])) == 9 and c.get('b') == 0 and all(d > 0 for d in c['normal']['desv'])
       and c['examen']['n'] == 60 and c['examen']['base'] == 'formula' and c['n_entreno'] == 240,
       'lo que sube es el contrato: features, pesos, b, normal; examen de 60 y 240 para entrenar', json.dumps(c)[:300])
    peso = dict(zip(FEATURES, c.get('pesos') or [0] * 9))
    ok(peso['reac_host'] > 0 and abs(peso['reac_host']) == max(abs(x) for x in peso.values()),
       'aprendió lo que mira el organizador: el host es lo que más pesa, a favor', peso)
    t0 = dms[-1] if dms else ''
    ok('v1' in t0 and 'de 60' in t0 and 'lo que reacciona el host (a favor)' in t0 and not re.search(r'\b(vos|tenés|querés|podés)\b', t0),
       'el DM: la versión, el examen, en palabras y en «tú»', t0)

    # 4 · con la vigente ya buena (la de recién), la que sale igual no entra
    n_s, n_d = len(subidas), len(dms)
    vig = {'version': 'v1', 'features': c['features'], 'pesos': c['pesos'], 'b': 0, 'normal': c['normal']}
    r = ciclo(filas, vig, sube, avisa, calla)
    ok(r['hizo'] == 'igual' and len(subidas) == n_s and len(dms) == n_d, 'contra una vigente igual de buena: no mejora, no toca nada',
       {k: r.get(k) for k in ('hizo', 'nuevo', 'base')})
    # una vigente mala (al revés): la nueva entra y el DM la nombra
    mala = dict(vig, pesos=[-x for x in c['pesos']], version='v4')
    r = ciclo(filas, mala, sube, avisa, calla)
    ok(r['hizo'] == 'subio' and 'versión anterior (v4)' in r['texto'] and r['carga']['examen']['base'] == 'v4',
       'contra una vigente peor: entra la nueva, comparada con ésa', r.get('texto', '')[:200])
    ok(vigente_de({'version': 'formula'}) is None and vigente_de(None) is None and vigente_de({'version': 'v2', 'features': ['reac'], 'pesos': []}) is None,
       'sin pesos o con pesos rotos, la base es la fórmula')
    # 5 · si no se pudo subir, no avisa
    n_d = len(dms)
    r = ciclo(filas, None, lambda c: None, avisa, calla)
    ok(r['hizo'] == 'fallo' and len(dms) == n_d, 'si no pudo subir, no le avisa nada a Dlx')
    # 6 · el log no lleva IDs: sólo cuentas
    ok(not any(re.search(r'\d{15,}', l) for l in logs), 'el log no tiene nada que parezca un Discord ID (el repo es público)')

    print('\n' + ('❌ %d fallas' % len(fallas) if fallas else '✅ todo bien'))
    return 1 if fallas else 0


def main():
    if '--auto' in sys.argv:
        return _auto()
    if '--formula' in sys.argv:
        r = subir_red({'formula': True})
        print('✅ ULAYA vuelve a la fórmula' if r else '🔴 no pude volver a la fórmula')
        return 0 if r else 1
    import modelos_permiso as PM
    if not PM.PERMISO:                                   # ⏸️ antes de bajar una sola batalla
        print(PM.AVISO)
        return 0
    filas, vig = bajar()
    seco = '--seco' in sys.argv
    sube = (lambda c: (print('   (seco: no subo nada)'), None)[1]) if seco else subir_red
    avisa = (lambda t: False) if seco else avisar_red
    r = ciclo(filas, vig, sube, avisa)
    return 1 if r['hizo'] == 'fallo' else 0


if __name__ == '__main__':
    sys.exit(main())
