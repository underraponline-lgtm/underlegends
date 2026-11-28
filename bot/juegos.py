# -*- coding: utf-8 -*-
"""🎭 LOS ESTILOS DE JUEGO DE CADA UNO: los tres lugares, cuándo se abre cada uno y los niveles, para la Competitiva (paso
2f3 del ciclo).

    python bot/juegos.py              muestra lo que escribiría (no escribe)
    python bot/juegos.py --aplicar    trae lo elegido, calcula los niveles y escribe `datos/estilos.json`
    python bot/juegos.py --web        escribe `web/src/juegos_reglas.json` (los umbrales, para la página)
    python bot/juegos.py --auto       el self-check (no pide nada a nadie)

🔓 LOS TRES LUGARES SE ABREN CON EXPERIENCIA, Y LOS TRES LOS ELIGES TÚ (Dlx, 28/11/2026): *«Quiero que se desbloquee por
cantidad de eventos, o sea experiencia. Digamos la primera la desbloqueas con la tarjeta competitiva a los 10 eventos, la
segunda a 20 quizás y la tercera a 40. Ahí mira cómo está el average de participaciones de gente y ahí calcula todo»*.
Hasta ese día el 1.º se elegía libre y el 2.º y el 3.º se ganaban solos en los eventos de estilo de DRA.

  · `LUGAR_EVENTOS` —abajo, el ÚNICO lugar donde viven— dice a cuántos eventos se abre cada lugar. Los eventos son los
    que cuentan para el Competitivo (`evc` de la página, `ev` de `datos/competitivo_pool.json`: los de servidores Tier 1
    y 2), así el 1.º se abre **el mismo día que la carta Competitiva** (el self-check lo ata a `comun/requisitos.py`).
  · MEDIDO el 28/11/2026 sobre la T1 (933 personas, 353 eventos, sin trolls; `retencion.filas()` + el pool): p50 1 ·
    p75 4 · p90 13 · p95 25 · máx 126. Hoy llegan a 10 / 20 / 40: **119 (12,8 %) / 58 (6,2 %) / 20 (2,1 %)**; de los
    119 con Competitiva, el 49 % ya tiene 20 y el 17 % 40. El regular mediano (con Competitiva) juega **2,5 por semana**:
    de 10 a 20 son 4 semanas y de 20 a 40, 8. Proyectado al 31/12 con el ritmo de las últimas 4 semanas: 141 / 84 / 38,
    o sea que el 60 % de los que tengan Competitiva abre el 2.º y el 27 % el 3.º. **10 / 20 / 40 queda como lo dijo Dlx**:
    el 2.º es de la mayoría de los regulares y el 3.º de un cuarto, que es lo que tiene que ser algo a lo que se aspira.
  · 🔁 SE CUENTAN LOS DE TODA LA CARRERA, NO LOS DE LA TEMPORADA. Dlx, 20/11: los estilos y sus niveles «se quedan» de
    una temporada a la otra; un lugar que se cerrara cada temporada le sacaría a la gente justo lo que acumuló. Por eso
    la primera vuelta de una temporada nueva guarda los eventos de la que cerró (`cerrar_temporada()`, `exp_antes`). La
    carta igual sale recién con los 10 de la temporada (su requisito no cambia), y entonces trae los lugares de siempre.
  · El dueño (`DUENO_K`), con los tres: queda afuera de todas las reglas.
  · Cada lugar abierto lo llena quien quiera con el estilo que quiera (no dos veces el mismo); la primera vez es libre y
    después hay UN cambio por temporada en cada lugar. Lo guarda el objeto (`juegoElige()` en `bot/avisos.js`), que
    sabe qué lugares tiene abiertos cada uno porque esto se lo manda (`exp` y `um`).
  · Un lugar abierto y vacío no se dibuja (*sin dato no hay pieza*), y lo elegido en un lugar cerrado tampoco: no se
    borra, vuelve cuando se abre.

🪜 LOS NIVELES, DEL 0 AL 3, SALEN DE LOS EVENTOS DE ESTILO (Dlx, 28/11: *«La única manera de subir de nivel es
participando y quedando en el podio del evento de este mismo»*). Dlx marca en el Dashboard eventos con un estilo;
`bot/eventos_estilo.py` los resuelve a número (`datos/eventos_estilo.json`) y acá, con los resultados:
  · jugar uno da **nivel 1** en ese estilo, y quedar en el **podio** (`PODIO`) **sube uno**, hasta el 3. Hasta el 28/11
    subía «el cuarto de arriba de la llave» (la regla de la Racha), que en una llave de 32 era llegar a cuartos.
  · el nivel es DEL ESTILO, no del lugar: lo que ganaste en un evento de Flow lo trae Flow a cualquier lugar donde lo
    pongas. Ya no hay «arranca de 0 desde que lo elegiste» (`desde`): ese freno existía porque el 2.º y el 3.º se
    llenaban solos con lo jugado, y ahora no se llena nada solo.
  · 🔁 jugar varias veces suma (Dlx, 28/11/2026: «jugar varias veces suma»): con `JUGAR_PARA_2` eventos de un estilo
    jugados llegas al **nivel 2** sin podio; el podio sigue sumando uno, hasta el 3. Se cuentan los de toda la carrera
    (`jugados` y `jugados_antes`).
  · 🔁 se acumula todo de una temporada a la otra (Dlx, 20/11/2026), en `antes` (`cerrar_temporada()`).

🎟️ LOS QUE YA HABÍAN ELEGIDO SE QUEDAN CON SU 1.º (Dlx, 28/11/2026): quien eligió estilo antes de la regla nueva lo
conserva aunque tenga menos de 10 eventos, y su carta no se redibuja sin él. La lista NO está escrita en el código: la
arma la primera vuelta con esta regla, con quien tenía estilo en `datos/estilos.json` en ese momento, y queda en
`herencia` de `datos/estilos_niveles.json` (`heredar()`). Para ellos el 1.º lugar está abierto; el 2.º y el 3.º, como
para todos.

DÓNDE QUEDA: `datos/estilos.json` (`{clave: [[estilo, nivel], …]}`, los lugares abiertos y llenos en orden: lo que
dibuja la carta) y `datos/estilos_niveles.json` (los `niveles` por estilo, la experiencia y lo acumulado).

⚠️ SIN RESPUESTA DEL OBJETO NO SE TOCA NADA. Una caída de red escribiendo `{}` le borraría el estilo a todos y
redibujaría sus cartas sin él.
"""
import io
import json
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (BASE, os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet'), os.path.join(BASE, '02_Competitivo', 'v2')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

#: 🔓 a cuántos eventos (los del Competitivo, de toda la carrera) se abre cada lugar. Dlx, 28/11/2026: «la primera …
#: a los 10 eventos, la segunda a 20 quizás y la tercera a 40»; medido arriba. El primero TIENE que ser el de la carta
#: Competitiva (`comun/requisitos.py`): el self-check lo exige. La página lo lee de `web/src/juegos_reglas.json`
#: (`--web`) y el objeto, de lo que le manda el ciclo
LUGAR_EVENTOS = (10, 20, 40)
#: 🔁 cuántos eventos de un estilo hay que jugar para llegar al nivel 2 sin podio (Dlx, 28/11/2026: «jugar varias veces
#: suma»). De toda la carrera
JUGAR_PARA_2 = 3
#: 🏆 el podio de un evento de estilo: el de las Misiones (1.º, 2.º y 3.º, `misiones.PODIO`) y también «semifinal», que es
#: el tercer puesto compartido de una llave sin batalla por el tercero (683 filas de la T1 contra 66 «tercero»: sin él,
#: en casi todos los eventos sólo subirían los dos de la final). El «cuarto» —perdió la batalla por el tercero— no
PODIO = ('campeon', 'subcampeon', 'tercero', 'semifinal')
#: 👑 el perfil del dueño (como `DUENO_K` de bot/avisos.js): los tres lugares, siempre
DUENO_K = 'dlx'

ARCH = os.path.join(BASE, 'datos', 'estilos.json')
NIVELES = os.path.join(BASE, 'datos', 'estilos_niveles.json')
EVENTOS = os.path.join(BASE, 'datos', 'eventos_estilo.json')
WEB = os.path.join(BASE, 'web', 'src', 'juegos_reglas.json')
LEEME = ('🎭 Los estilos de juego de la Competitiva, por clave: [[estilo, nivel], …] en el orden de los lugares (los tres '
         'los elige cada uno en la página; cada lugar se abre con eventos: `LUGAR_EVENTOS` de bot/juegos.py). Lo escribe '
         'bot/juegos.py; lo lee 02_Competitivo/v2/estilos_juego.py')
LEEME_N = ('🎭 Lo que no se ve en la carta: el nivel de cada estilo que jugó (`niveles`, de los eventos de estilo: jugar 1, '
           'podio +1, hasta 3), los eventos de esta temporada que abren los lugares (`exp`) y lo acumulado de las que '
           'cerraron (`antes` y `exp_antes`: se acumula todo, Dlx 20/11/2026). Lo escribe bot/juegos.py')


def _j(ruta, defecto):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            d = json.load(f)
        return d if isinstance(d, type(defecto)) else defecto
    except (OSError, ValueError):
        return defecto


def abiertos(exp, clave='', herencia=()):
    """Cuántos lugares tiene abiertos alguien con `exp` eventos (0 a 3). El dueño, los tres; quien ya había elegido antes de
    la regla (`herencia`), por lo menos el 1.º."""
    if clave == DUENO_K:
        return len(LUGAR_EVENTOS)
    n = sum(1 for u in LUGAR_EVENTOS if (exp or 0) >= u)
    return max(n, 1) if clave and clave in herencia else n


def heredar(viejo, en_carta):
    """🎟️ La lista de quienes se quedan con su 1.º lugar aunque no lleguen a los eventos: la guardada, o —la primera vuelta
    con la regla nueva— quienes tenían estilo en la carta en ese momento (`en_carta`, lo de `datos/estilos.json`). Se
    arma UNA vez: después de esa vuelta nadie entra más."""
    if isinstance((viejo or {}).get('herencia'), list):
        return sorted({k for k in viejo['herencia'] if isinstance(k, str) and k})
    return sorted(k for k, v in (en_carta or {}).items() if isinstance(k, str) and k and not k.startswith('_') and v)


def proximo(exp, clave='', herencia=()):
    """`(lugar, a cuántos eventos, cuántos te faltan)` del próximo lugar que se te abre, o `None` si ya están todos."""
    n = abiertos(exp, clave, herencia)
    if n >= len(LUGAR_EVENTOS):
        return None
    return n + 1, LUGAR_EVENTOS[n], LUGAR_EVENTOS[n] - (exp or 0)


def traer(mandar=None):
    """`{clave: {juego, viejos, lugares}}` del objeto, o `None` si no contestó. Con `mandar` (`{lugares, niveles, exp,
    um}`), además le deja a cada uno sus lugares con su nivel y sus eventos, que el Inventario muestra y con los que el
    objeto decide qué lugares puede llenar"""
    import requests
    import fotos as F
    import clave_ciclo as CC
    import pase as PA
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return None
    try:
        r = requests.post(PA.WORKER + '/avisos/juegos-ciclo', data=json.dumps(mandar or {}, ensure_ascii=False).encode('utf-8'),
                          headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=30)
        d = r.json() if r.ok else None
    except (OSError, ValueError):
        return None
    return d.get('elegidos') if isinstance(d, dict) and isinstance(d.get('elegidos'), dict) else None


def lugares_de(x, catalogo):
    """Los tres lugares elegidos de una respuesta del objeto: `[estilo|'', estilo|'', estilo|'']`. Un objeto viejo trae
    sólo `juego` (el 1.º). Lo que no está en el catálogo o se repite, vacío."""
    xs = x.get('lugares') if isinstance(x.get('lugares'), list) else [x.get('juego') or '']
    out, vistos = [], set()
    for e in (list(xs) + ['', '', ''])[:len(LUGAR_EVENTOS)]:
        e = e if isinstance(e, str) and e in catalogo and e not in vistos else ''
        vistos.add(e)
        out.append(e)
    return out


def cerrar_temporada(viejo, actual):
    """🔁 `(antes, exp_antes, jug_antes)`: lo acumulado de las temporadas que cerraron. `antes` es `{clave: {estilo:
    nivel}}`, `exp_antes` `{clave: eventos}` y `jug_antes` `{clave: {estilo: eventos de estilo jugados}}`. Si lo guardado
    es de otra temporada (la primera vuelta de una nueva), sus niveles —que ya traían lo de antes— pasan a `antes`, y sus
    eventos y sus jugados se suman; si no, queda lo que había. Pura, y se puede repetir: si la vuelta se corta antes de
    escribir, la siguiente cierra igual."""
    viejo = viejo or {}
    antes = {k: dict(v) for k, v in (viejo.get('antes') or {}).items() if isinstance(v, dict)}
    exp_antes = {k: int(v) for k, v in (viejo.get('exp_antes') or {}).items() if isinstance(v, int) and v > 0}
    jug_antes = {k: {e: int(n) for e, n in v.items() if isinstance(n, int) and n > 0}
                 for k, v in (viejo.get('jugados_antes') or {}).items() if isinstance(v, dict)}
    if viejo.get('temporada') and viejo.get('temporada') != actual:
        for k, xs in (viejo.get('niveles') or {}).items():
            if not isinstance(xs, dict):
                continue
            for est, n in xs.items():
                if n in (1, 2, 3):
                    antes.setdefault(k, {})[est] = max(antes.get(k, {}).get(est, 0), n)
        for k, n in (viejo.get('exp') or {}).items():
            if isinstance(n, int) and n > 0:
                exp_antes[k] = exp_antes.get(k, 0) + n
        for k, xs in (viejo.get('jugados') or {}).items():
            for est, n in (xs if isinstance(xs, dict) else {}).items():
                if isinstance(n, int) and n > 0:
                    jug_antes.setdefault(k, {})[est] = jug_antes.get(k, {}).get(est, 0) + n
    return ({k: dict(sorted(v.items())) for k, v in sorted(antes.items()) if v}, dict(sorted(exp_antes.items())),
            {k: dict(sorted(v.items())) for k, v in sorted(jug_antes.items()) if v})


def calcular(eventos, filas, clave_de, norm, podio=PODIO, base=None, jug_base=None):
    """`(niveles, jugados)`: `{clave: {estilo: nivel}}` y los eventos de estilo jugados ESTA temporada, `{clave: {estilo:
    n}}`. `base` y `jug_base` son lo acumulado de antes (`cerrar_temporada()`), de donde arrancan.

    `eventos` `{número: estilo}` · `filas` las de `t1_resultados` (`[n, fecha, sv, escala, rapero, país, posición, …]`).
    Jugar un evento de un estilo da nivel 1 en ese estilo; jugar `JUGAR_PARA_2` (de toda la carrera) da el 2; quedar en el
    podio sube uno, hasta el 3."""
    niv, jug = {}, {}
    for k, xs in (base or {}).items():
        for est, v in (xs or {}).items():
            if v in (1, 2, 3):
                niv[(k, est)] = v
    por_ev = {}
    for f in filas or []:
        if len(f) > 6 and str(f[0]) in eventos:
            por_ev.setdefault(str(f[0]), []).append((f[4], norm(f[6])))
    for n in sorted(por_ev, key=int):
        est = eventos[n]
        for rapero, pos in por_ev[n]:
            k = clave_de(rapero)
            if not k:
                continue
            jug[(k, est)] = jug.get((k, est), 0) + 1
            v = max(niv.get((k, est), 0), 1)
            if pos in podio:
                v = min(3, v + 1)
            # 🔁 jugar varias veces suma: con los de antes, `JUGAR_PARA_2` jugados son el 2 aunque nunca hubo podio
            if jug[(k, est)] + ((jug_base or {}).get(k) or {}).get(est, 0) >= JUGAR_PARA_2:
                v = max(v, 2)
            niv[(k, est)] = v
    out, jo = {}, {}
    for (k, est), v in niv.items():
        out.setdefault(k, {})[est] = v
    for (k, est), n in jug.items():
        jo.setdefault(k, {})[est] = n
    return ({k: dict(sorted(v.items())) for k, v in sorted(out.items())},
            {k: dict(sorted(v.items())) for k, v in sorted(jo.items())})


def armar(elegidos, niveles, exp, catalogo, herencia=()):
    """`{clave: [[estilo, nivel], …]}`: lo elegido en cada lugar ABIERTO, en orden, con el nivel de ese estilo (0 si
    nunca jugó uno de sus eventos). Un lugar cerrado o vacío no va. `elegidos` es `{clave: [l1, l2, l3]}`."""
    out = {}
    for k in sorted(elegidos):
        if not isinstance(k, str) or not k or k.startswith('_'):
            continue
        xs = niveles.get(k) if isinstance(niveles.get(k), dict) else {}
        fila = []
        for i, e in enumerate((elegidos.get(k) or [])[:abiertos(exp.get(k, 0), k, herencia)]):
            if e in catalogo and all(e != f[0] for f in fila):
                n = xs.get(e, 0)
                fila.append([e, n if n in (0, 1, 2, 3) else 0])
        if fila:
            out[k] = fila
    return out


def experiencia(pool, exp_antes, clave_de):
    """`(exp de toda la carrera, exp de esta temporada)`, `{clave: eventos}`. Los de la temporada son `ev` del pool del
    Competitivo (los que cuentan para la carta); los de antes, lo guardado al cerrar cada temporada."""
    temp = {}
    for p in pool or []:
        if not isinstance(p, dict):
            continue
        k = clave_de(str(p.get('raw') or p.get('full') or ''))
        n = p.get('ev') or 0
        if k and isinstance(n, int) and n > 0:
            temp[k] = max(temp.get(k, 0), n)
    total = dict(exp_antes or {})
    for k, n in temp.items():
        total[k] = total.get(k, 0) + n
    return dict(sorted(total.items())), dict(sorted(temp.items()))


def _escribir(ruta, d):
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
        f.write('\n')


def escribir(gente):
    _escribir(ARCH, dict({'_leeme': LEEME}, **gente))


def para_la_web():
    """Lo que la página necesita saber de las reglas: a cuántos eventos se abre cada lugar y qué es podio."""
    return {'_leeme': '🎭 Lo escribe `python bot/juegos.py --web`: no se edita a mano', 'lugar_ev': list(LUGAR_EVENTOS),
            'jugar_2': JUGAR_PARA_2, 'podio': list(PODIO)}


def correr(aplicar):
    import estilos_juego as EJ
    import rankings as RK
    from comun.claves import clave as _CL
    from comun.temporada import ACTUAL
    el = traer()
    if el is None:
        print('      🎭 el objeto no contestó lo elegido (¿el Worker sin desplegar?): queda lo de antes')
        return 0
    elegidos = {k: lugares_de(x, EJ.CATALOGO) for k, x in el.items() if isinstance(x, dict) and isinstance(k, str) and k}
    elegidos = {k: v for k, v in elegidos.items() if any(v)}
    viejo = _j(NIVELES, {})
    antes, exp_antes, jug_antes = cerrar_temporada(viejo, ACTUAL)
    if viejo.get('temporada') and viejo.get('temporada') != ACTUAL:
        print('      🎭 temporada nueva (%s → %s): lo de %d personas pasa entero, con sus niveles y sus eventos'
              % (viejo.get('temporada'), ACTUAL, len(set(antes) | set(exp_antes))))
    pool = _j(os.path.join(BASE, 'datos', 'competitivo_pool.json'), [])
    exp, exp_temp = experiencia(pool, exp_antes, _CL)
    eventos = (_j(EVENTOS, {}).get('eventos') or {})
    filas = (_j(os.path.join(BASE, 'datos', '%s_resultados.json' % ACTUAL), {}).get('filas') or [])
    niveles, jugados = calcular(eventos, filas, _CL, RK._norm, base=antes, jug_base=jug_antes)
    en_carta = {k: v for k, v in EJ.todos().items() if not k.startswith('_')}
    # 🎟️ quienes ya habían elegido antes de la regla: se arma una vez, con lo que había en la carta en ese momento
    herencia = heredar(viejo, en_carta)
    if not isinstance(viejo.get('herencia'), list):
        print('      🎭 la regla nueva arranca: %d se quedan con su 1.º lugar aunque no lleguen a %d eventos'
              % (sum(1 for k in herencia if abiertos(exp.get(k, 0), k) == 0), LUGAR_EVENTOS[0]))
    gente = armar(elegidos, niveles, exp, EJ.CATALOGO, herencia)
    cerrados = sorted(k for k, v in elegidos.items() if k not in gente)
    cambian = sorted(k for k in set(en_carta) | set(gente) if en_carta.get(k) != gente.get(k))
    print('      🎭 %d con estilo de juego en la carta · %d eligieron y todavía no abren su lugar · %d eventos de estilo%s' % (
        len(gente), len(cerrados), len(eventos), (' · cambian: ' + ', '.join(cambian[:12]) + ('…' if len(cambian) > 12 else ''))
        if cambian else ' · nada cambió'))
    if not aplicar:
        return 0
    # 🎭 de vuelta al objeto: los lugares de cada uno, el nivel de cada estilo y los eventos que abren los lugares. Sólo
    # de quien jugó: los demás tienen 0 y el objeto ya lo sabe
    if traer({'lugares': gente, 'niveles': niveles, 'exp': exp, 'um': list(LUGAR_EVENTOS), 'her': herencia}) is None:
        print('      🎭 los lugares no llegaron al objeto: el Inventario muestra los de la vuelta anterior')
    nuevo_n = {'_leeme': LEEME_N, 'temporada': ACTUAL, 'niveles': niveles, 'exp': exp_temp, 'jugados': jugados,
               'antes': antes, 'exp_antes': exp_antes, 'jugados_antes': jug_antes, 'herencia': herencia}
    if {k: v for k, v in viejo.items() if k != '_leeme'} != {k: v for k, v in nuevo_n.items() if k != '_leeme'}:
        _escribir(NIVELES, nuevo_n)
    if cambian or not os.path.exists(ARCH):
        escribir(gente)
    return 0


def _self_check():
    import estilos_juego as EJ
    mal = 0

    def ok(c, que):
        nonlocal mal
        print('   %s %s' % ('✅' if c else '❌', que))
        mal += 0 if c else 1

    import unicodedata

    def norm(s):
        """como `rankings._norm()`: sin tildes y en minúsculas («Campeón» → «campeon»)"""
        return ''.join(c for c in unicodedata.normalize('NFKD', str(s)) if not unicodedata.combining(c)).lower().strip()
    clave = str.lower
    # 🔓 las reglas: los umbrales suben, el primero es el de la carta Competitiva y el podio es el de las Misiones
    from comun.requisitos import minimo
    ok(list(LUGAR_EVENTOS) == sorted(set(LUGAR_EVENTOS)) and len(LUGAR_EVENTOS) == EJ.LUGARES,
       'un umbral por lugar (%d), de menor a mayor: %s' % (EJ.LUGARES, '/'.join(map(str, LUGAR_EVENTOS))))
    ok(LUGAR_EVENTOS[0] == minimo('competitivo', 'ev'),
       'el 1.º lugar se abre el mismo día que la carta Competitiva (%d eventos, `comun/requisitos.py`)' % minimo('competitivo', 'ev'))
    import misiones as MI
    ok(set(MI.PODIO) <= set(PODIO) and 'cuarto' not in PODIO and 'cuartos' not in PODIO,
       'el podio: el de las Misiones (%s) más «semifinal»; el cuarto no' % ', '.join(MI.PODIO))
    ok(abiertos(0) == 0 and abiertos(9) == 0 and abiertos(10) == 1 and abiertos(39) == 2 and abiertos(126) == 3
       and abiertos(1, DUENO_K) == 3 and proximo(5) == (1, 10, 5) and proximo(23) == (3, 40, 17) and proximo(40) is None,
       'abiertos(): 9 → 0, 10 → 1, 39 → 2, 126 → 3, el dueño 3; proximo(): con 5 te faltan 5 para el 1.º; con 40, nada')
    # 🪜 los niveles: jugar 1, podio +1, hasta 3; el nivel es del estilo, lo hayas elegido o no
    ev = {'10': 'punchline', '11': 'flow', '12': 'punchline'}
    filas = [[10, '01/11', 'DRA', '8-15', 'Ana', 'ar', 'Campeón'], [10, '01/11', 'DRA', '8-15', 'Beto', 'cl', 'Cuartos'],
             [10, '01/11', 'DRA', '8-15', 'Cami', 'uy', 'Semifinal'], [10, '01/11', 'DRA', '8-15', 'Dani', 'pe', 'Cuarto'],
             [11, '05/11', 'DRA', '16+', 'Ana', 'ar', 'Octavos'], [11, '05/11', 'DRA', '16+', 'Beto', 'cl', 'Tercero'],
             [12, '09/11', 'DRA', '8-15', 'Ana', 'ar', 'Subcampeón'], [12, '09/11', 'DRA', '8-15', 'Beto', 'cl', 'Campeón'],
             [99, '09/11', 'FFA', '8-15', 'Ana', 'ar', 'Campeón']]
    niv, jugo = calcular(ev, filas, clave, norm)
    ok(niv['ana'] == {'flow': 1, 'punchline': 3},
       'Ana: campeona de Punchline (1 + podio = 2) y subcampeona en la otra (3); octavos de Flow: 1; el #99 no es de estilo')
    ok(niv['beto'] == {'flow': 2, 'punchline': 2} and niv['cami'] == {'punchline': 2},
       'Beto: tercero en Flow (2), cuartos y después campeón en Punchline (1 → 2); Cami: semifinal es podio (2)')
    ok(niv['dani'] == {'punchline': 1}, 'Dani: perdió la batalla por el tercero («cuarto»): jugó (1), sin podio')
    ok(jugo['ana'] == {'flow': 1, 'punchline': 2}, 'jugados(): Ana jugó dos de Punchline y uno de Flow (el #99 no es de estilo)')
    # 🔁 jugar varias veces suma (Dlx, 28/11/2026): 3 jugados sin podio = 2; un podio después = 3
    tres = {'30': 'frio', '31': 'frio', '32': 'frio', '33': 'frio'}
    f3 = [[30, '', '', '', 'Fer', '', 'Octavos'], [31, '', '', '', 'Fer', '', 'Cuartos'], [32, '', '', '', 'Fer', '', 'Octavos']]
    n3, j3 = calcular(tres, f3[:2], clave, norm)
    n3b, _ = calcular(tres, f3, clave, norm)
    n3c, _ = calcular(tres, f3 + [[33, '', '', '', 'Fer', '', 'Semifinal']], clave, norm)
    ok(n3['fer'] == {'frio': 1} and n3b['fer'] == {'frio': 2} and n3c['fer'] == {'frio': 3} and JUGAR_PARA_2 == 3,
       'jugar varias veces suma: Fer con 2 de Frío sin podio sigue en 1, con el 3.º llega al 2, y un podio después lo lleva al 3')
    n3d, _ = calcular(tres, f3[:1], clave, norm, jug_base={'fer': {'frio': 2}})
    ok(n3d['fer'] == {'frio': 2}, 'y cuentan los de toda la carrera: 2 de la temporada pasada + 1 de ésta = nivel 2')
    # 🃏 lo que va en la carta: sólo los lugares abiertos, con el nivel del estilo
    eleg = {'ana': ['punchline', 'flow', 'frio'], 'beto': ['flow', 'punchline', ''], 'cami': ['punchline', '', ''],
            'dani': ['', 'burla', ''], DUENO_K: ['showman', 'frio', 'flow'], 'eli': ['metrica', '', '']}
    exp = {'ana': 45, 'beto': 20, 'cami': 9, 'dani': 25, DUENO_K: 1, 'eli': 10}
    g = armar(eleg, niv, exp, EJ.CATALOGO)
    # 🎟️ quienes ya habían elegido antes de la regla (Dlx, 28/11/2026) se quedan con su 1.º: la lista sale de la carta de
    # ese momento y se arma una sola vez
    her = heredar({}, {'_leeme': 'x', 'cami': [['punchline', 0]], 'gus': [['flow', 0]], 'nadie': []})
    gh = armar(dict(eleg, gus=['flow', 'burla', '']), niv, dict(exp, gus=0), EJ.CATALOGO, her)
    ok(her == ['cami', 'gus'] and heredar({'herencia': ['cami']}, {'cami': [['x', 0]], 'otro': [['y', 0]]}) == ['cami']
       and gh['cami'] == [['punchline', 2]] and gh['gus'] == [['flow', 0]] and 'cami' not in g
       and abiertos(0, 'gus', her) == 1 and abiertos(25, 'gus', her) == 2 and abiertos(0, 'otro', her) == 0,
       'herencia: Cami (9 eventos) y Gus (0), que ya habían elegido, conservan su 1.º —sólo el 1.º—; la lista se arma una vez '
       'y nadie entra después')
    ok(g == {'ana': [['punchline', 3], ['flow', 1], ['frio', 0]], 'beto': [['flow', 2], ['punchline', 2]],
             'dani': [['burla', 0]], DUENO_K: [['showman', 0], ['frio', 0], ['flow', 0]], 'eli': [['metrica', 0]]},
       'en la carta: Ana (45) los tres; Beto (20) dos; Cami (9) ninguno —lo eligió y vuelve a los 10—; Dani sin el 1.º lleno '
       'muestra el 2.º; el dueño los tres; Eli en 0 porque nunca jugó uno de Métrica')
    ok(lugares_de({'juego': 'flow'}, EJ.CATALOGO) == ['flow', '', '']
       and lugares_de({'lugares': ['flow', 'flow', 'nada', 'frio']}, EJ.CATALOGO) == ['flow', '', ''],
       'lugares_de(): un objeto viejo trae sólo el 1.º; lo repetido o fuera del catálogo queda vacío y no pasa de tres')
    tot, tmp = experiencia([{'raw': 'Ana', 'ev': 12}, {'raw': 'Beto', 'ev': 0}, {'full': 'Cami', 'ev': 3}], {'ana': 30, 'dani': 4}, clave)
    ok(tot == {'ana': 42, 'cami': 3, 'dani': 4} and tmp == {'ana': 12, 'cami': 3},
       'experiencia(): los de la temporada (el pool del Competitivo) más los de antes')
    # 🔁 se acumula todo (Dlx, 20/11/2026): niveles y eventos de la temporada que cerró son la base de la nueva
    viejo = {'temporada': 't1', 'niveles': {'ana': {'flow': 2, 'punchline': 3}, 'dani': {'frio': 1}},
             'antes': {'dani': {'frio': 2, 'burla': 1}}, 'exp': {'ana': 45, 'dani': 7}, 'exp_antes': {'dani': 3}}
    viejo['jugados'] = {'dani': {'frio': 2}}
    base, ea, ja = cerrar_temporada(viejo, 't2')
    ok(base == {'ana': {'flow': 2, 'punchline': 3}, 'dani': {'burla': 1, 'frio': 2}} and ea == {'ana': 45, 'dani': 10}
       and ja == {'dani': {'frio': 2}}
       and cerrar_temporada({'temporada': 't2', 'niveles': {'ana': {'flow': 3}}, 'antes': base, 'exp': {'ana': 5}, 'exp_antes': ea,
                             'jugados': {'ana': {'flow': 1}}, 'jugados_antes': ja}, 't2') == (base, ea, ja)
       and cerrar_temporada({}, 't1') == ({}, {}, {}),
       'al cambiar de temporada niveles (el más alto) y eventos pasan enteros; en la misma temporada no se tocan')
    n2, _ = calcular({'20': 'flow'}, [[20, '05/01', 'DRA', '8-15', 'Ana', 'ar', 'Campeón']], clave, norm, base=base)
    t2, _ = experiencia([{'raw': 'Ana', 'ev': 2}], ea, clave)
    ok(n2['ana'] == {'flow': 3, 'punchline': 3} and n2['dani'] == {'burla': 1, 'frio': 2} and t2['ana'] == 47
       and abiertos(t2['ana']) == 3,
       'en la T2 se arranca de lo de antes: Ana sube Flow de 2 a 3, sigue con sus 3 lugares con 2 eventos de la T2')
    EJ._cache = g
    ok(EJ.de('ana') == [('punchline', 3), ('flow', 1), ('frio', 0)] and EJ.de('cami') == [],
       'y lo que escribe, la carta lo entiende (`estilos_juego.de()`)')
    EJ._cache = None
    w = _j(WEB, {})
    ok({k: v for k, v in w.items() if k != '_leeme'} == {k: v for k, v in para_la_web().items() if k != '_leeme'},
       'la página tiene los umbrales de hoy (`web/src/juegos_reglas.json`) — si no: `python bot/juegos.py --web`')
    print('   %s' % ('todo bien' if not mal else '%d mal' % mal))
    return 1 if mal else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    if '--web' in sys.argv:
        with io.open(WEB, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(para_la_web(), f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
        print('escribí %s' % os.path.relpath(WEB, BASE))
        sys.exit(0)
    sys.exit(correr('--aplicar' in sys.argv))
