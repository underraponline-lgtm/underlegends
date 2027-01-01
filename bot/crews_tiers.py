# -*- coding: utf-8 -*-
"""🏆 LOS TIERS DE LAS CREWS: como las divisiones del fútbol, una crew sube, baja o se mantiene cada semana.

    python bot/crews_tiers.py            cómo va la semana de cada crew, sin escribir nada
    python bot/crews_tiers.py --aplicar  y cierra la semana si terminó, en datos/crews_tiers.json (paso 1c)
    python bot/crews_tiers.py --auto     el self-check, sin red ni archivos

Dlx, 19/10/2026: *«crear diferentes TIERS para las CREWS. Como Bronce, Plata, Diamante, etc. Y a partir del Diamante
tú sugiere cómo uno obtiene o sube de TIERs… en algún tier se desbloqueará una TARJETA crew personalizable por el dueño
de la CREW. Ojo, esto tiene que ser aprobado por un mod o más»*. Y a las preguntas: *«Es como los equipos de fútbol.
Pueden bajar de división y subir y mantenerse»*, la tarjeta en **Diamante** y la aprueban él y los del Dashboard.

LAS REGLAS (los números, acá abajo)
-----------------------------------
- **Siete tiers**, de Bronce a Leyenda (`TIERS`). Toda crew arranca en Bronce, también las 34 de la Liga.
- **La semana es la de las divisiones y los multiplicadores**: de lunes a lunes a las 11 AM ET (`divisiones.json`).
- **Los puntos de la crew en la semana** son los de Temporada que su gente hizo esa semana (los mismos de las
  divisiones), sumados como dice el Dashboard para el ranking de crews —todos, los N mejores o los representantes—.
- **Al cerrar la semana**: con `SUBE[t]` o más, sube un tier; con menos de `BAJA[t]`, baja uno; si no, se mantiene.
  De a uno por semana, como un ascenso: llegar a Diamante pide un mes jugando.
- **Subir pide gente, no sólo puntos** (lo que Dlx dejó para sugerir): para entrar a cada tier tienen que haber jugado
  esa semana al menos `JUEGAN[t]` de la crew —para Diamante, 4—. Una crew de uno que gana todo no es una crew.
- **Cuentan todos los que están en la crew cuando cierra la semana**, con lo que hicieron esa semana. No hace falta
  frenar los «fichajes del domingo»: quien deja una crew espera 7 días para entrar a otra (`bot/crews.js`), así que
  nadie le suma la misma semana a dos crews. (Se probó al revés —sólo quien estaba al arrancar la semana— y dejaba a
  toda crew nueva sin sumar su primera semana: la que se arma un martes no podía subir hasta dos lunes después.)
- **La tarjeta de crew personalizable** ya no la da el tier (Dlx, 27/12/2026): pide `GENTE_TARJETA` miembros verificados y la
  aprueba un mod. Desde `TARJETA` (Diamante) el tier le abre marcos, formas y efectos (`ABRE` de bot/crew_carta.js).

⚠️ ES UN ESTADO, NO UN CÁLCULO ENTERO: el tier de hoy sale del de la semana pasada, así que vive en
`datos/crews_tiers.json` (en `ARCHIVOS` de `bot/ci/guardar.sh`: si no, cada runner arrancaría con todas en Bronce).
⚠️ LA SEMANA SE CIERRA CON LA ÚLTIMA FOTO: cada corrida guarda los puntos de la semana en curso (`pts`), y cuando
`divisiones.json` ya está en la semana siguiente, cierra la anterior con esa foto. Lo de la madrugada del lunes (3 a 11
AM ET, sin ciclo) se pierde para esa semana.
⚠️ ARRANCA EL 19/10/2026 (`ARRANQUE`): la primera semana que cuenta es la que empieza ese lunes a las 11 AM.

🎁 EL COFRE, EL DÚO Y EL TREN (las tandas 2 y 3 del remake de las crews; Dlx, 29/10/2026: «Me gusta todo», y el 10/11,
«All of them»). Se calculan acá porque acá está quién jugó; los montos y el pago viven en bot/crews.js (`COFRE_PDT`):
- **El cofre de la semana**: con la mitad de la crew jugando (y al menos `COFRE_MIN_JUG`), se abre al cerrar la semana y
  paga a cada uno que jugó, el doble al que más sumó. Cuentan los mismos que el tier: los verificados que están al cerrar.
- **La misión de dúo**: cada semana, cada uno con alguien de su crew apenas por encima (por los puntos de la temporada,
  `duos()`); si los dos juegan `DUO_EVENTOS` eventos esa semana, premio a los dos. Quien entra a mitad de semana se
  empareja en la corrida siguiente; con un número impar, el de más arriba queda sin dúo esa semana.
- **El tren de la crew**: `TREN_N` de la crew en el mismo evento (o todos, si son 3 o 4). ⚠️ Sólo se ve: la maqueta decía
  «las victorias valen el doble para el cofre», pero el cofre se mide por cuántos jugaron, no por puntos, y doblar los
  puntos de la semana movería el tier. Lo decidí yo y se lo dije a Dlx.

🏆 LOS MÉRITOS (26/12/2026; Dlx, por los efectos de la tarjeta y del logo: «a través de los méritos, o bueno, de los rangos
y de cómo trabaja una crew unida»). Dos números por crew, en `estado['meritos'][id] = [mejor tier, semanas unidas]`: el
mejor tier al que llegó y en cuántas semanas abrió el cofre, o sea en cuántas compitió la mitad o más. Ninguno baja nunca.
Qué abre cada cosa está en bot/crew_carta.js y bot/escudo_piezas.js; acá sólo se cuentan. Viajan al objeto con el tier de
hoy (`mandar_meritos()`), sólo cuando cambian.
"""
import datetime as dt
import io
import json
import os
import sys

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE):
    if _p not in sys.path:
        sys.path.insert(0, _p)

RUTA = os.path.join(BASE, 'datos', 'crews_tiers.json')
DIVISIONES = os.path.join(BASE, 'datos', 'divisiones.json')
VIVAS = os.path.join(BASE, 'datos', 'crews_vivas.json')

#: de abajo para arriba, con su color —viaja en el payload: NINGÚN color vive en el CSS de la página (CLAUDE.md)—
TIERS = (('Bronce', '#B4713D'), ('Plata', '#AEB6C1'), ('Oro', '#E8B923'), ('Platino', '#5FC8C0'), ('Diamante', '#58A6FF'),
         ('Maestro', '#9B5CFF'), ('Leyenda', '#E4005B'))
#: los puntos de la semana para subir DESDE cada tier (Leyenda ya no sube). Medido el 19/10/2026 sobre la semana del 12
#: con la gente de hoy: la mejor crew hizo 286.308, la segunda 149.218, la mediana de las que jugaron ~20.000
SUBE = (15000, 30000, 50000, 80000, 120000, 180000, None)
#: con menos de esto en la semana, BAJA (Bronce no baja). Una crew que no juega, baja
BAJA = (None, 5000, 15000, 25000, 40000, 60000, 90000)
#: cuántos de la crew tienen que haber jugado la semana para ENTRAR a cada tier
JUEGAN = (0, 1, 2, 3, 4, 5, 6)
#: el tier desde el que se abren marcos, formas y efectos para la tarjeta de crew
TARJETA = 4
#: cuántos miembros verificados pide la tarjeta: el mismo `MIN_GENTE` de bot/crew_carta.js (lo cuida su prueba)
GENTE_TARJETA = 5
ARRANQUE = '2026-10-19'
HISTORIA = 200
#: 🎁 el cofre se abre con la mitad de la crew jugando y, como mínimo, con dos (una crew de uno no se paga a sí misma)
COFRE_MIN_JUG = 2
#: 🤝 los eventos de la semana que pide la misión de dúo a cada uno
DUO_EVENTOS = 2
#: 🚂 cuántos de la crew en el mismo evento encienden el tren (en una crew de 3 o 4, todos)
TREN_N = 5
#: lo que paga cada cosa, para la página. ⚠️ Una COPIA: el que paga es el objeto (`COFRE_PDT`, `COFRE_TOP_PDT` y `DUO_PDT`
#: de bot/crews.js), y el self-check de los dos lados (bot/crews_semana_prueba.mjs) los compara
PAGA = {'pdt': 500, 'top': 1000, 'duo': 250}


def reglas_validas(r):
    """🏆 Los números del Dashboard (`crews_tiers_num`, Dlx 19/10/2026: «Tiers en el Dashboard»): `(sube, baja, juegan)`
    como las tuplas de arriba, o `None` si no valen. ⚠️ Las mismas reglas que `tiersValidos()` de bot/crews.js, que es
    quien los guarda: se vuelven a mirar acá porque un número roto cerraría la semana de todas las crews."""
    if not isinstance(r, dict):
        return None

    def ent(xs, n, lo, hi):
        ok = isinstance(xs, list) and len(xs) == n and all(isinstance(x, int) and not isinstance(x, bool) and lo <= x <= hi
                                                            for x in xs)
        return list(xs) if ok else None
    sube, baja, juegan = ent(r.get('sube'), 6, 1, 10 ** 7), ent(r.get('baja'), 6, 0, 10 ** 7), ent(r.get('juegan'), 7, 0, 20)
    if not sube or not baja or not juegan:
        return None
    if any(sube[i] <= sube[i - 1] or baja[i] < baja[i - 1] for i in range(1, 6)) \
            or any(juegan[i] < juegan[i - 1] for i in range(1, 7)) or any(baja[i] > sube[i] for i in range(6)):
        return None
    return tuple(sube) + (None,), (None,) + tuple(baja), tuple(juegan)


def usar_reglas(aj):
    """Si el Dashboard puso números, son los de esta corrida (y los de la página: `para_web()`). Sin ajustes —el Worker
    no contestó— o con números rotos, los de siempre. Devuelve si se usaron los del Dashboard."""
    global SUBE, BAJA, JUEGAN
    r = reglas_validas((aj or {}).get('crews_tiers_num'))
    if not r:
        return False
    SUBE, BAJA, JUEGAN = r
    return True


def _json(ruta, defecto=None):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except Exception:                                    # noqa: BLE001
        return defecto


def _clave(nombre):
    from comun.claves import clave
    return clave(nombre or '')


def pts_de_divisiones(div):
    """`(semana, {clave: puntos})` de la semana en curso, de lo que arma `bot/divisiones.py`.

    🔴 LOS PUNTOS SALEN DE `pts_sem`, NO DE LAS TABLAS (17/11/2026). En modo ELO (`modo: 'elo'`, desde el 02/11) el
    número de cada fila de `divs` es el ELO, y sumarlo daba ~1.000 por persona jugara o no: las semanas del 02/11 y el
    09/11 cerraron así y bajaron a Follombia, KS y Los ULEYES. En modo ELO sin `pts_sem` (un divisiones.json de antes)
    no hay puntos: se devuelve vacío antes que sumar ELO."""
    pts = {}
    sem = str((div or {}).get('sem') or '')
    if isinstance((div or {}).get('pts_sem'), dict):
        for q, v in div['pts_sem'].items():
            k = _clave(q)
            pts[k] = pts.get(k, 0) + int(v or 0)
        return sem, pts
    if (div or {}).get('modo') == 'elo':
        return sem, pts
    for d in (div or {}).get('divs') or []:
        for g in d or []:
            for x in g or []:
                if x and len(x) >= 2:
                    k = _clave(x[0])
                    pts[k] = pts.get(k, 0) + int(x[1] or 0)
    return str((div or {}).get('sem') or ''), pts


def inicio_ms(sem):
    """La semana `sem` (su lunes) arranca a las 11 AM ET: en milisegundos, para comparar con `desde` de cada miembro."""
    try:
        from zoneinfo import ZoneInfo
        d = dt.datetime.strptime(sem, '%Y-%m-%d').replace(hour=11, tzinfo=ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        d = dt.datetime.strptime(sem, '%Y-%m-%d').replace(hour=15, tzinfo=dt.timezone.utc)
    return int(d.timestamp() * 1000)


def de_la_semana(crew, pts, desde_ms, modo, n):
    """Los puntos y cuántos jugaron, de una crew en una semana: sólo quien ya estaba al arrancar la semana."""
    import crews_vivas as CV
    suyos = {}
    for g in crew.get('gente') or []:
        k, desde = g[0], (g[2] if len(g) > 2 else 0) or 0
        if desde_ms is not None and desde > desde_ms:
            continue
        # 🪪 quien está sin verificarse no suma para el tier mientras tanto (`crewVerificar()` de bot/crews.js)
        if len(g) > 3 and g[3]:
            continue
        suyos[k] = int(pts.get(k, 0) or 0)
    reps = [k for k in crew.get('reps') or [] if k in suyos]
    total = int(round(CV.puntos(suyos, modo, n, reps)))
    return total, sum(1 for v in suyos.values() if v > 0)


def contados(crew):
    """Las claves de quien cuenta en una crew: los verificados (como el tier, `de_la_semana()`)."""
    return [g[0] for g in crew.get('gente') or [] if g and not (len(g) > 3 and g[3])]


def cofre(n, jugaron):
    """🎁 ¿Se abre el cofre? Con la mitad de la crew jugando y al menos `COFRE_MIN_JUG`. Pura."""
    return jugaron >= COFRE_MIN_JUG and 2 * jugaron >= n


def umbral_tren(n):
    """🚂 Cuántos de una crew de `n` encienden el tren: `TREN_N`, o todos en una de 3 o 4; con menos de 3, nunca."""
    return min(TREN_N, n) if n >= 3 else None


def _orden_ev(e):
    return (str(type(e)), e)


def trenes(crew, ev):
    """🚂 Los eventos de la semana en que jugaron juntos los suficientes de la crew: `[[evento, [claves]]]`. Pura."""
    ks = contados(crew)
    u = umbral_tren(len(ks))
    if not u:
        return []
    por = {}
    for k in ks:
        for e in (ev or {}).get(k) or []:
            por.setdefault(e, []).append(k)
    return [[e, sorted(xs)] for e, xs in sorted(por.items(), key=lambda x: _orden_ev(x[0])) if len(xs) >= u]


def duos(estado, vivas, orden):
    """🤝 Los dúos de la semana en curso, `{crew: [[a, b]]}`: los de antes que siguen (los dos en la crew) y los que faltan
    armados con los libres, de abajo para arriba por los puntos de la temporada (`orden`): cada uno con el que tiene
    apenas encima. Con un número impar, el de más arriba queda solo. Deja el resultado en `estado['duos']`."""
    viejos = estado.get('duos') or {}
    out = {}
    for c in (vivas or {}).get('crews') or []:
        cid, ks = c.get('id'), set(contados(c))
        pares = [list(p) for p in viejos.get(cid) or [] if len(p) == 2 and p[0] in ks and p[1] in ks]
        usados = {k for p in pares for k in p}
        libres = sorted((k for k in ks if k not in usados), key=lambda k: (int((orden or {}).get(k, 0) or 0), k))
        pares += [[libres[i], libres[i + 1]] for i in range(0, len(libres) - 1, 2)]
        if pares:
            out[cid] = pares
    estado['duos'] = out
    return out


def ev_de_divisiones(div):
    """`{clave: [eventos]}` de la semana en curso (`ev_sem` de `bot/divisiones.py`), o `{}`."""
    out = {}
    for q, xs in ((div or {}).get('ev_sem') or {}).items():
        if isinstance(xs, list):
            k = _clave(q)
            out[k] = sorted(set(out.get(k, [])) | set(xs), key=_orden_ev)
    return out


def mover(tier, total, jugaron):
    """El tier de la semana que viene: sube uno, baja uno o se queda. Pura."""
    if tier < len(TIERS) - 1 and SUBE[tier] is not None and total >= SUBE[tier] and jugaron >= JUEGAN[tier + 1]:
        return tier + 1
    if tier > 0 and BAJA[tier] is not None and total < BAJA[tier]:
        return tier - 1
    return tier


#: 🏆 lo que las crews ya habían hecho antes de contar méritos (26/12/2026): sacado de los cierres guardados en el historial
#: de este archivo, desde el primer cofre (23/11/2026). [mejor tier, semanas unidas]. Se aplica una vez, sólo a las que existen
MERITOS_DE_ANTES = {
    'Follombia': [4, 1], 'Desierto de Atacama': [3, 2], 'Zeta': [3, 3], 'KS': [2, 0], 'YOUNG PROSPECTS': [1, 4], 'Rap tico': [1, 2],
    'VENECOMAFIA': [1, 1], 'Los Mentalistas': [1, 1], 'METRICOS': [1, 0], 'CFM': [1, 0], 'Los norteños': [1, 0],
}


def sembrar_meritos(estado, vivas):
    """Arranca los méritos con lo de antes, una vez, y les suma a todas su tier de hoy. Devuelve si sembró."""
    ids = [c.get('id') for c in (vivas or {}).get('crews') or []]
    if 'meritos' in estado or not ids:
        return False
    tiers = estado.get('tier') or {}
    estado['meritos'] = {cid: [max(int(tiers.get(cid, 0)), MERITOS_DE_ANTES.get(cid, [0, 0])[0]), MERITOS_DE_ANTES.get(cid, [0, 0])[1]]
                         for cid in ids}
    return True


def sumar_meritos(estado, res, cuenta):
    """Al cerrar la semana: el mejor tier y una semana unida más a quien abrió el cofre. Las crews que ya no existen, afuera."""
    mer = estado.setdefault('meritos', {})
    for cid, x in res.items():
        tm, u = mer.get(cid) or [0, 0]
        mer[cid] = [max(tm, x['de'], x['a']), u + (1 if cuenta and x['cofre'][2] else 0)]
    for cid in [c for c in mer if c not in res]:
        mer.pop(cid)


def cerrar(estado, vivas, sem_nueva, pts_nuevos):
    """Cierra la semana `estado['sem']` con la última foto (`estado['pts']`) y arranca `sem_nueva`. Devuelve los cambios."""
    sem = estado.get('sem') or ''
    rk = (vivas or {}).get('ranking') or {}
    modo, n = rk.get('modo') or 'todos', int(rk.get('n') or 5)
    desde = None  # cuentan todos los que están al cerrar (ver arriba)
    tiers = estado.setdefault('tier', {})
    res, cambios = {}, []
    cuenta = bool(sem) and sem >= ARRANQUE
    pts, ev, pares = estado.get('pts') or {}, estado.get('ev') or {}, estado.get('duos') or {}
    premios = []
    for c in (vivas or {}).get('crews') or []:
        cid = c.get('id')
        t = int(tiers.get(cid, 0))
        total, jug = de_la_semana(c, pts, desde, modo, n)
        nuevo = mover(t, total, jug) if cuenta else t
        res[cid] = {'pts': total, 'jugaron': jug, 'de': t, 'a': nuevo}
        tiers[cid] = nuevo
        if nuevo != t:
            cambios.append([sem, cid, t, nuevo, total])
        # 🎁 el cofre: con la mitad jugando, a cada uno que jugó (y al que más sumó, el doble)
        ks = contados(c)
        abre = cofre(len(ks), jug)
        res[cid]['cofre'] = [len(ks), jug, 1 if abre else 0]
        if cuenta and abre:
            jugaron = sorted((k for k in ks if int(pts.get(k, 0) or 0) > 0), key=lambda k: (-int(pts.get(k, 0) or 0), k))
            premios += [[cid, k, 'cofre', i == 0] for i, k in enumerate(jugaron)]
        # 🤝 los dúos que cumplieron: los dos siguen en la crew y jugaron sus eventos
        hechos = 0
        for a, b in [p for p in pares.get(cid) or [] if len(p) == 2]:
            if a in ks and b in ks and len(ev.get(a) or []) >= DUO_EVENTOS and len(ev.get(b) or []) >= DUO_EVENTOS:
                hechos += 1
                if cuenta:
                    premios += [[cid, a, 'duo', b], [cid, b, 'duo', a]]
        if hechos:
            res[cid]['duos'] = hechos
        tr = len(trenes(c, ev))
        if tr:
            res[cid]['tren'] = tr
    # las que ya no existen, afuera
    vivas_ids = {c.get('id') for c in (vivas or {}).get('crews') or []}
    for cid in [x for x in tiers if x not in vivas_ids]:
        tiers.pop(cid, None)
    sumar_meritos(estado, res, cuenta)
    estado['ult'] = {'sem': sem, 'crews': res, 'cuenta': cuenta, 'premios': premios}
    estado['hist'] = (cambios + (estado.get('hist') or []))[:HISTORIA]
    estado['sem'], estado['pts'] = sem_nueva, pts_nuevos
    # los dúos y los eventos son de la semana que cerró: la nueva arranca sin nada (`paso()` los vuelve a armar)
    estado['duos'], estado['ev'] = {}, {}
    return cambios


def actual(estado, vivas):
    """Cómo va la semana en curso de cada crew, para la página: `{id: [puntos, jugaron]}`."""
    rk = (vivas or {}).get('ranking') or {}
    modo, n = rk.get('modo') or 'todos', int(rk.get('n') or 5)
    return {c.get('id'): list(de_la_semana(c, estado.get('pts') or {}, None, modo, n)) for c in (vivas or {}).get('crews') or []}


def dia_de_divisiones(div):
    """`{clave: [7 enteros]}` de la semana en curso (`pts_dia` de `bot/divisiones.py`), o `{}`."""
    out = {}
    for q, xs in ((div or {}).get('pts_dia') or {}).items():
        if isinstance(xs, list) and len(xs) == 7:
            k = _clave(q)
            ya = out.get(k) or [0] * 7
            out[k] = [a + int(b or 0) for a, b in zip(ya, xs)]
    return out


def paso(estado, div, vivas, orden=None):
    """Una corrida: cierra la semana si `divisiones.json` ya está en otra, o guarda la foto de la de ahora. `orden`:
    `{clave: puntos de la temporada}`, para armar los dúos (sin eso, por la clave)."""
    cambios = _paso(estado, div, vivas)
    sem_d = str((div or {}).get('sem') or '')
    # 🎁 los eventos de la semana (la foto, como los puntos) y los dúos, sólo si `divisiones.json` es de la semana de ahora
    # (sólo de quien está en una crew: el archivo va al repo en cada corrida, y la Liga entera no hace falta)
    if sem_d and sem_d == estado.get('sem') and (vivas or {}).get('crews'):
        en_crew = {k for c in vivas['crews'] for k in contados(c)}
        ev = {k: xs for k, xs in ev_de_divisiones(div).items() if k in en_crew}
        if ev or not estado.get('ev'):                      # la vacía no pisa, igual que los puntos (`_paso()`)
            estado['ev'] = ev
        duos(estado, vivas, orden)
    return cambios


def _paso(estado, div, vivas):
    sem_d, pts = pts_de_divisiones(div)
    if not sem_d:
        return []
    # 📅 la foto por día va con la de la semana: sólo si es la semana de ahora (una vieja no pisa nada)
    if sem_d >= (estado.get('sem') or ''):
        dia = dia_de_divisiones(div)
        if dia or sem_d != estado.get('sem') or not estado.get('dia'):
            estado['dia'] = dia
    if not estado.get('sem'):
        estado['sem'], estado['pts'] = sem_d, pts
        return []
    # 🛡️ una semana VIEJA (un divisiones.json de antes que volvió al repo) no cierra nada: cerraría la de ahora a medias y
    # la corrida siguiente la cerraría de nuevo —dos ascensos en una semana— (la revisión del 19/10/2026)
    if sem_d < estado['sem']:
        return []
    if sem_d != estado['sem']:
        # 🛡️ sin las crews (el objeto no contestó) NO se cierra: se borrarían todas de la tabla. Se espera a la corrida
        # siguiente con la foto que había —la semana nueva todavía no tiene nada que perder—
        if not (vivas or {}).get('crews'):
            return []
        return cerrar(estado, vivas, sem_d, pts)
    # 🛡️ una foto vacía no pisa a una con puntos (31/12/2026): el día que se cambia de temporada los resultados arrancan en
    # cero, y si cae a mitad de semana esa semana cerraba en 0 y bajaban todas. Dentro de una semana los puntos no se van
    if pts or not estado.get('pts'):
        estado['pts'] = pts
    return []


# 🔧 LAS DOS SEMANAS QUE CERRARON CON ELO, REHECHAS (17/11/2026). Dlx, a si se rehacían: «Yes, redo them». Son los
# cierres del 02/11 y el 09/11 vueltos a correr con `cerrar()` y los puntos de Temporada de cada semana
# (`divisiones.puntos_por_semana`, lo mismo que hoy deja `pts_sem`), con las crews que existían al cerrar cada una.
# Los aplica el ciclo, una vez (`elo_corregido`), porque el ciclo es el único que escribe `datos/crews_tiers.json`:
# escrito desde una PC, la corrida en curso lo pisaba al guardar. No vuelve a sonar la campana (`avisado` no cambia)
# y las subidas salen en Publicaciones con la fecha de su cierre, no como nuevas
CORRECCION_ELO = {
    'hist': [['2026-11-09', 'Follombia', 3, 4, 148482], ['2026-11-09', 'Desierto de Atacama', 0, 1, 39812],
             ['2026-11-09', 'METRICOS', 0, 1, 21269], ['2026-11-02', 'Follombia', 2, 3, 133999], ['2026-11-02', 'KS', 2, 1, 0]],
    'tier': {'Follombia': 4, 'KS': 1, 'Desierto de Atacama': 1, 'METRICOS': 1},
    'ult': {'sem': '2026-11-09', 'cuenta': True, 'crews': {
        'Follombia': {'pts': 148482, 'jugaron': 5, 'de': 3, 'a': 4}, 'KS': {'pts': 12000, 'jugaron': 2, 'de': 1, 'a': 1},
        'Desierto de Atacama': {'pts': 39812, 'jugaron': 1, 'de': 0, 'a': 1}, 'METRICOS': {'pts': 21269, 'jugaron': 2, 'de': 0, 'a': 1}}},
}


def corregir_elo(estado, vivas):
    """Aplica `CORRECCION_ELO` una vez, sólo si las semanas mal cerradas siguen siendo las últimas (la semana en curso es
    la del 16/11: más tarde, un tier ya se movió encima y rehacerlo pisaría un cierre bueno). Devuelve si la aplicó."""
    if estado.get('elo_corregido') or estado.get('sem') != '2026-11-16':
        return False
    existe = {c.get('id') for c in (vivas or {}).get('crews') or []}
    if not existe:
        return False
    C = CORRECCION_ELO
    hist = estado.get('hist') or []
    nuevas = [h for h in hist if h[0] >= '2026-11-16']
    viejas = [h for h in hist if h[0] < '2026-11-02']
    estado['hist'] = (nuevas + [list(h) for h in C['hist'] if h[1] in existe] + viejas)[:HISTORIA]
    tiers = estado.setdefault('tier', {})
    for cid, t in C['tier'].items():
        if cid in existe:
            tiers[cid] = t
    if (estado.get('ult') or {}).get('sem') == C['ult']['sem']:
        estado['ult'] = {'sem': C['ult']['sem'], 'cuenta': True,
                         'crews': {cid: dict(x) for cid, x in C['ult']['crews'].items() if cid in existe}}
    estado['elo_corregido'] = '2026-11-17'
    return True


def para_web(estado, vivas):
    """Lo que viaja a la página: las reglas, el tier de cada crew y cómo va su semana."""
    act = actual(estado, vivas) if vivas else {}
    ult = (estado.get('ult') or {}).get('crews') or {}
    ids = {c.get('id') for c in (vivas or {}).get('crews') or []}
    # 🧩 el remake de las crews (16/11/2026, la mezcla D): lo que ya se calculaba acá y no viajaba. Los puntos de la semana
    # de cada uno (las «Estrellas de la semana», sólo quien sumó), los de la semana pasada de cada crew (al final de cada
    # fila de `crews`, después de `tierAntes`: quien lee las cuatro primeras no se entera) y los cambios de tier, para «Lo
    # que pasó». Sin ningún número nuevo: son la foto de las divisiones y el cierre de los lunes
    pts = estado.get('pts') or {}
    gente = {}
    for c in (vivas or {}).get('crews') or []:
        xs = {g[0]: int(pts.get(g[0], 0) or 0) for g in c.get('gente') or [] if int(pts.get(g[0], 0) or 0) > 0}
        if xs:
            gente[c.get('id')] = xs
    return {
        'nombres': [t[0] for t in TIERS], 'colores': [t[1] for t in TIERS], 'sube': list(SUBE), 'baja': list(BAJA),
        'juegan': list(JUEGAN), 'tarjeta': TARJETA, 'sem': estado.get('sem') or '',
        'crews': {cid: [int((estado.get('tier') or {}).get(cid, 0))] + (act.get(cid) or [0, 0])
                  + [((ult.get(cid) or {}).get('de', None)), int((ult.get(cid) or {}).get('pts', 0) or 0)] for cid in ids},
        'gente': gente,
        # 📅 «Por día» (17/11/2026): los puntos de la crew en cada tramo de 24 h de la semana, desde el lunes 11 AM ET. Todos
        # los que están, menos quien está sin verificarse (como el tier); sólo las crews que sumaron algo
        'dia': {cid: xs for cid, xs in ((c.get('id'), [sum(((estado.get('dia') or {}).get(g[0]) or [0] * 7)[i]
                                                          for g in c.get('gente') or [] if not (len(g) > 3 and g[3]))
                                                      for i in range(7)])
                                        for c in (vivas or {}).get('crews') or []) if any(xs)},
        'ult': (estado.get('ult') or {}).get('sem') or '',
        # 🎁 las tandas 2 y 3: cómo se abre el cofre y lo que paga, cómo le fue a cada crew la semana pasada (`[contados,
        # jugaron, abierto]`), los dúos y el tren de esta semana y cuántos eventos lleva cada uno de los que tienen dúo
        'cofre': dict(PAGA, min=COFRE_MIN_JUG, duo_ev=DUO_EVENTOS, tren=TREN_N),
        'cofre_ult': {cid: x['cofre'] for cid, x in ult.items() if cid in ids and isinstance(x.get('cofre'), list)},
        'duos': {cid: ps for cid, ps in (estado.get('duos') or {}).items() if cid in ids},
        'tren': {cid: tr for cid, tr in ((c.get('id'), trenes(c, estado.get('ev') or {})) for c in (vivas or {}).get('crews') or []) if tr},
        'ev_n': {k: len((estado.get('ev') or {}).get(k) or []) for ps in (estado.get('duos') or {}).values() for p in ps for k in p
                 if (estado.get('ev') or {}).get(k)},
        'hist': [[h[0], h[1], h[2], h[3]] for h in (estado.get('hist') or []) if len(h) >= 4 and h[1] in ids][:40],
    }


def mandar_meritos(estado):
    """🏆 Los méritos de cada crew al objeto, `{id: [tier de hoy, mejor tier, semanas unidas]}`, sólo si cambiaron desde la
    última vez. Se dan por mandados sólo si el objeto dice cuántos anotó: un Worker de antes no los conoce y contesta igual."""
    tiers = estado.get('tier') or {}
    van = {cid: [int(tiers.get(cid, 0)), tm, u] for cid, (tm, u) in sorted((estado.get('meritos') or {}).items())}
    if not van or van == estado.get('meritos_van'):
        return False
    try:
        import requests
        import clave_ciclo as CC
        import fotos as F
        from alertar import WORKER
        tok = F.env('DISCORD_TOKEN', obligatorio=False)
        if not tok:
            return False
        r = requests.post(WORKER + '/avisos/crews-tiers', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                          data=json.dumps({'sem': estado.get('sem') or '', 'nombres': [t[0] for t in TIERS], 'tarjeta': TARJETA,
                                           'cambios': [], 'premios': [], 'meritos': van}, ensure_ascii=False).encode('utf-8'), timeout=25)
        if r.status_code == 200 and isinstance(r.json().get('meritos'), int):
            estado['meritos_van'] = van
            print('   🏆 los méritos de %d crews, mandados' % r.json()['meritos'])
            return True
        print('   ⚠️ los méritos de las crews no llegaron (%s): van en la corrida siguiente' % r.status_code)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los méritos de las crews no llegaron (%s): van en la corrida siguiente' % str(e)[:60])
    return False


def avisar_cierre(estado):
    """🔔 A la campana de la gente de cada crew que subió o bajó, una vez por cierre (`avisado`): lo hace el objeto
    (`/avisos/crews-tiers`), que es quien sabe la cuenta de cada uno. Devuelve si quedó avisado."""
    ult = estado.get('ult') or {}
    if not ult.get('cuenta') or not ult.get('sem') or estado.get('avisado') == ult['sem']:
        return False
    cambios = [[cid, int(x.get('de', 0)), int(x.get('a', 0))] for cid, x in (ult.get('crews') or {}).items()
               if int(x.get('de', 0)) != int(x.get('a', 0))]
    # 🎁 los premios del cofre y del dúo van en el mismo pedido: el objeto los guarda para que cada uno los reclame
    premios = ult.get('premios') or []
    if not cambios and not premios:
        estado['avisado'] = ult['sem']
        return True
    try:
        import requests
        import clave_ciclo as CC
        import fotos as F
        from alertar import WORKER
        tok = F.env('DISCORD_TOKEN', obligatorio=False)
        if not tok:
            return False
        r = requests.post(WORKER + '/avisos/crews-tiers', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                          data=json.dumps({'sem': ult['sem'], 'nombres': [t[0] for t in TIERS], 'tarjeta': TARJETA,
                                           'cambios': cambios, 'premios': premios}, ensure_ascii=False).encode('utf-8'), timeout=25)
        if r.status_code == 200:
            estado['avisado'] = ult['sem']
            j = r.json()
            print('   🔔 %d crews avisadas de su tier (%s personas) · %s premios de la semana'
                  % (len(cambios), j.get('avisados', '?'), j.get('premios', '?')))
            return True
        print('   ⚠️ el aviso de los tiers no llegó (%s): va en la corrida siguiente' % r.status_code)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el aviso de los tiers no llegó (%s): va en la corrida siguiente' % str(e)[:60])
    return False


def orden_temporada():
    """`{clave: puntos de la temporada}`, de datos/temporada_pool.json: para armar los dúos. Sin el archivo, `{}`."""
    out = {}
    for f in _json(os.path.join(BASE, 'datos', 'temporada_pool.json'), []) or []:
        if isinstance(f, dict) and f.get('full'):
            out[_clave(f['full'])] = int(f.get('pts') or 0)
    return out


def _escribir(estado):
    nuevo = json.dumps(dict({'_leeme': 'Los tiers de las crews: el de cada una, la semana en curso (la última foto de '
                                       'los puntos de cada persona) y los últimos cambios. Lo escribe bot/crews_tiers.py '
                                       'en el paso 1c; las reglas viven en ese archivo.'},
                            **{k: v for k, v in estado.items() if k != '_leeme'}), ensure_ascii=False, indent=1, sort_keys=True) + '\n'
    viejo = None
    try:
        with io.open(RUTA, encoding='utf-8') as f:
            viejo = f.read()
    except Exception:                                    # noqa: BLE001
        pass
    if viejo == nuevo:
        return False
    with io.open(RUTA, 'w', encoding='utf-8', newline='\n') as f:
        f.write(nuevo)
    return True


def _auto():
    mal = []

    def ok(c, t):
        if not c:
            mal.append(t)
            print('  🔴 ' + t)

    # las reglas: sube uno, baja uno, se queda; subir pide gente
    # 🔴 el modo ELO de las divisiones (17/11/2026): los puntos salen de `pts_sem`, nunca del ELO de las tablas
    elo = {'sem': '2026-11-16', 'modo': 'elo', 'divs': [[[['Ana', 1062, 9], ['Bea', 1000, 0]]]]}
    ok(pts_de_divisiones(elo) == ('2026-11-16', {}), 'en modo ELO sin los puntos de la semana no se suma el ELO')
    ok(pts_de_divisiones(dict(elo, pts_sem={'Ana': 4500})) == ('2026-11-16', {'ana': 4500}),
       'en modo ELO los puntos de la semana salen de pts_sem')
    # 🔧 la corrección de las dos semanas con ELO: una vez, sólo en la semana del 16/11, sin tocar lo de antes
    cv = {'crews': [{'id': 'Follombia'}, {'id': 'KS'}]}
    ce = {'sem': '2026-11-16', 'tier': {'Follombia': 1, 'KS': 0}, 'avisado': '2026-11-09',
          'ult': {'sem': '2026-11-09', 'crews': {}}, 'hist': [['2026-11-02', 'KS', 2, 1, 3122], ['2026-10-26', 'KS', 1, 2, 39749]]}
    ok(corregir_elo(ce, cv) and ce['tier'] == {'Follombia': 4, 'KS': 1} and ce['avisado'] == '2026-11-09'
       and ce['hist'][-1] == ['2026-10-26', 'KS', 1, 2, 39749] and ['2026-11-02', 'KS', 2, 1, 3122] not in ce['hist']
       and not any(h[1] == 'METRICOS' for h in ce['hist']) and set(ce['ult']['crews']) == {'Follombia', 'KS'}
       and not corregir_elo(ce, cv) and not corregir_elo({'sem': '2026-11-23'}, cv),
       'las semanas del ELO se rehacen una vez, sólo con las crews que existen, y la campana no vuelve a sonar')
    # 📅 «Por día»: la foto de la semana de cada uno se suma por crew, sin quien está sin verificarse
    ed = {'sem': '2026-11-16', 'tier': {}, 'pts': {}}
    paso(ed, {'sem': '2026-11-16', 'modo': 'elo', 'pts_sem': {'Ana': 30}, 'pts_dia': {'Ana': [10, 0, 20, 0, 0, 0, 0], 'Bea': [5] * 7}}, {})
    pw = para_web(ed, {'crews': [{'id': 'X', 'gente': [['ana', 'lider', 1], ['bea', 'miembro', 1, 99]]}, {'id': 'Y', 'gente': []}]})
    ok(pw['dia'] == {'X': [10, 0, 20, 0, 0, 0, 0]}, 'por día: se suma por crew, sin el sin verificar y sin crews en cero')
    ok(mover(0, 20000, 1) == 1 and mover(0, 1000, 0) == 0, 'Bronce sube con 15.000 y no baja')
    ok(mover(1, 4000, 1) == 0 and mover(1, 10000, 1) == 1, 'Plata baja con menos de 5.000 y se mantiene entre las dos')
    ok(mover(3, 500000, 3) == 3 and mover(3, 500000, 4) == 4, 'a Diamante se entra con 4 que jugaron, no con un crack solo')
    ok(mover(6, 10 ** 7, 20) == 6 and mover(6, 0, 0) == 5, 'Leyenda no sube más, y baja si no juega')
    ok(de_la_semana({'gente': [['a', 'lider', 1], ['b', 'miembro', 2, 99]]}, {'a': 100, 'b': 900}, None, 'todos', 5) == (100, 1),
       'quien está sin verificarse no suma para el tier')
    ok(all(SUBE[i] is None or BAJA[i + 1] is None or BAJA[i + 1] <= SUBE[i] for i in range(len(TIERS) - 1)),
       'subir a un tier nunca pide menos que no bajar de él (si no, se sube y se baja la misma semana)')
    ok(len(TIERS) == len(SUBE) == len(BAJA) == len(JUEGAN) and TIERS[TARJETA][0] == 'Diamante', 'siete tiers, y lo de lujo de la tarjeta desde Diamante')
    # una semana entera, con quien entró tarde y la semana del arranque
    t0 = inicio_ms('2026-10-19')
    vivas = {'ranking': {'modo': 'todos', 'n': 5}, 'crews': [
        {'id': 'A', 'gente': [['a1', 'lider', t0 - 1], ['a2', 'miembro', t0 - 1]]},
        {'id': 'B', 'gente': [['b1', 'lider', t0 - 1], ['b2', 'miembro', t0 + 3600000]]},
        {'id': 'C', 'gente': [['c1', 'lider', t0 - 1]]}]}
    div = lambda sem, pts: {'sem': sem, 'divs': [[[[k, v, 1] for k, v in pts.items()]]]}  # noqa: E731
    e = {}
    paso(e, div('2026-10-12', {'a1': 90000}), vivas)
    ok(e['sem'] == '2026-10-12' and not e.get('tier'), 'la primera corrida sólo guarda la foto')
    cambios = paso(e, div('2026-10-19', {}), vivas)
    ok(not cambios and e['ult']['cuenta'] is False and e['tier'].get('A') == 0, 'la semana de antes del arranque no cuenta')
    paso(e, div('2026-10-19', {'a1': 9000, 'a2': 8000, 'b1': 1000, 'b2': 900000, 'c1': 0}), vivas)
    ok(actual(e, vivas)['A'] == [17000, 2] and actual(e, vivas)['B'] == [901000, 2], 'la semana en curso, con todos los que están')
    cambios = paso(e, div('2026-10-26', {}), vivas)
    ok(e['tier'] == {'A': 1, 'B': 1, 'C': 0} and ['2026-10-19', 'A', 0, 1, 17000] in cambios,
       'al cerrar: A y B suben a Plata (el que entró a mitad de semana también suma), C no')
    paso(e, div('2026-11-02', {}), vivas)
    ok(e['tier']['A'] == 0 and e['tier']['B'] == 0 and e['hist'][0][2:4] == [1, 0], 'una semana sin jugar, baja')
    w = para_web(e, vivas)
    ok(w['crews']['A'][0] == 0 and w['nombres'][4] == 'Diamante' and w['colores'][0].startswith('#'), 'lo de la página')
    vivas['crews'].pop()
    paso(e, div('2026-11-09', {}), vivas)
    ok('C' not in e['tier'], 'la crew que se borró sale de la tabla')
    vieja = dict(e)
    ok(paso(e, div('2026-11-02', {'a1': 10 ** 6}), vivas) == [] and e['sem'] == vieja['sem'] and e['tier'] == vieja['tier'],
       'una semana más vieja que la de ahora no cierra nada')
    antes = dict(e['tier'])
    ok(paso(e, div('2026-11-16', {}), {}) == [] and e['tier'] == antes and e['sem'] == '2026-11-09',
       'sin las crews (el objeto no contestó) la semana no se cierra: nadie pierde su tier')
    # 🎁 las tandas 2 y 3: el cofre, los dúos y el tren
    ok(cofre(4, 2) and not cofre(5, 2) and not cofre(1, 1) and cofre(2, 2) and not cofre(0, 0),
       'el cofre: con la mitad jugando y al menos dos (una crew de uno no se paga sola)')
    ok(umbral_tren(2) is None and umbral_tren(3) == 3 and umbral_tren(4) == 4 and umbral_tren(9) == TREN_N,
       'el tren: cinco en el mismo evento, todos en una crew de 3 o 4, nunca con menos de 3')
    cv = {'crews': [{'id': 'X', 'gente': [['a', 'lider', 1], ['b', 'miembro', 1], ['c', 'miembro', 1], ['d', 'miembro', 1],
                                          ['e', 'miembro', 1], ['z', 'miembro', 1, 99]]}]}
    ed = {}
    orden = {'a': 900, 'b': 100, 'c': 500, 'd': 300, 'e': 50}
    dv = lambda sem, pts, ev: {'sem': sem, 'modo': 'elo', 'pts_sem': pts, 'ev_sem': ev}  # noqa: E731
    paso(ed, dv('2026-11-23', {}, {}), cv, orden)
    ok(ed['duos'] == {'X': [['e', 'b'], ['d', 'c']]}, 'los dúos: de abajo para arriba, cada uno con el de apenas encima; '
       'el de más arriba (impar) queda solo y quien está sin verificarse no entra')
    cv['crews'][0]['gente'].append(['f', 'miembro', 2])
    paso(ed, dv('2026-11-23', {'A': 10, 'B': 30, 'E': 5}, {'A': [1, 2], 'B': [1, 2], 'E': [1, 2], 'C': [1], 'D': [2, 3]}), cv,
         dict(orden, f=2000))
    ok(ed['duos'] == {'X': [['e', 'b'], ['d', 'c'], ['a', 'f']]}, 'los dúos de la semana se quedan; quien entra se empareja con los libres')
    pw = para_web(ed, cv)
    ok(pw['tren'] == {} and pw['duos']['X'][0] == ['e', 'b'] and pw['ev_n'] == {'a': 2, 'b': 2, 'c': 1, 'd': 2, 'e': 2}
       and pw['cofre']['pdt'] == 500, 'la página: los dúos, los eventos de cada uno y lo que paga')
    ok(trenes(cv['crews'][0], {'a': [7], 'b': [7], 'c': [7], 'd': [7], 'e': [7, 8], 'z': [7], 'f': [8]}) == [[7, ['a', 'b', 'c', 'd', 'e']]],
       'el tren: el evento donde jugaron cinco de la crew (sin contar a quien está sin verificarse)')
    foto = json.dumps([ed['pts'], ed['ev'], ed['dia']], sort_keys=True)
    paso(ed, dv('2026-11-23', {}, {}), cv, orden)
    ok(ed['pts'] and ed['ev'] and json.dumps([ed['pts'], ed['ev'], ed['dia']], sort_keys=True) == foto,
       'una foto vacía de la misma semana no pisa la que tiene puntos: al cambiar de temporada bajaban todas')
    paso(ed, dv('2026-11-30', {}, {}), cv, orden)
    u = ed['ult']
    ok(u['crews']['X']['cofre'] == [6, 3, 1] and [x for x in u['premios'] if x[2] == 'cofre'] == [['X', 'b', 'cofre', True],
       ['X', 'a', 'cofre', False], ['X', 'e', 'cofre', False]], 'al cerrar: 3 de 6 jugaron, se abre el cofre y el que más sumó va primero')
    ok([x for x in u['premios'] if x[2] == 'duo'] == [['X', 'e', 'duo', 'b'], ['X', 'b', 'duo', 'e']] and u['crews']['X']['duos'] == 1,
       'al cerrar: sólo el dúo donde los dos jugaron dos eventos cobra (d y c no: c jugó uno)')
    ok(ed['sem'] == '2026-11-30' and ed['ev'] == {} and ed['duos']['X'] and all(len(p) == 2 for p in ed['duos']['X']),
       'la semana nueva arranca sin eventos y con dúos nuevos')
    bien = {'sube': [1, 2, 3, 4, 5, 6], 'baja': [0, 1, 2, 3, 4, 5], 'juegan': [0, 1, 1, 2, 2, 3, 3]}
    ok(reglas_validas(bien) == ((1, 2, 3, 4, 5, 6, None), (None, 0, 1, 2, 3, 4, 5), (0, 1, 1, 2, 2, 3, 3))
       and reglas_validas(dict(bien, sube=[1, 1, 3, 4, 5, 6])) is None and reglas_validas(dict(bien, baja=[0, 9, 9, 9, 9, 9])) is None
       and reglas_validas(dict(bien, juegan=[0, 1])) is None and reglas_validas(dict(bien, sube=[1, 2, 3, 4, 5, '6'])) is None
       and reglas_validas(None) is None, 'los números del Dashboard: crecen, lo de quedarse no pasa lo de subir, y si no, nada')
    # 🏆 los méritos: no bajan nunca
    em = {'tier': {'X': 3, 'KS': 1}}
    vm = {'crews': [{'id': 'X'}, {'id': 'KS'}]}
    ok(sembrar_meritos(em, vm) and em['meritos'] == {'X': [3, 0], 'KS': [2, 0]} and not sembrar_meritos(em, vm)
       and not sembrar_meritos({}, {}), 'los méritos arrancan con lo de antes, una vez, y nunca sin saber qué crews hay')
    sumar_meritos(em, {'X': {'de': 3, 'a': 2, 'cofre': [4, 2, 1]}}, True)
    ok(em['meritos'] == {'X': [3, 1]}, 'el cofre abierto suma una semana unida, bajar no le saca el mejor tier, y la crew que se fue sale')
    sumar_meritos(em, {'X': {'de': 2, 'a': 4, 'cofre': [4, 1, 0]}}, True)
    ok(em['meritos'] == {'X': [4, 1]}, 'sin cofre no suma; subir sí mueve el mejor tier')
    print('  ✅ tiers de crews: todo bien' if not mal else '\n  🔴 %d mal' % len(mal))
    return not mal


def main():
    if '--auto' in sys.argv:
        sys.exit(0 if _auto() else 1)
    aplicar = '--aplicar' in sys.argv
    try:
        import multiplicadores as _M
        if usar_reglas(_M.ajustes_dueno()):
            print('   🏆 con los números del Dashboard')
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ los números de los tiers del Dashboard no se leyeron (%s): van los de siempre' % str(e)[:60])
    estado = _json(RUTA, {}) or {}
    estado.pop('_leeme', None)
    div, vivas = _json(DIVISIONES), _json(VIVAS) or {}
    if not div:
        print('   ⚠️ sin divisiones.json: los tiers quedan como estaban')
        return
    if not vivas.get('crews'):
        print('   ⚠️ sin crews_vivas.json: sólo se guarda la foto de la semana (no se cierra ninguna)')
    if corregir_elo(estado, vivas):
        print('   🔧 los cierres del 02/11 y el 09/11 rehechos con los puntos de Temporada: %s' % ', '.join(
            '%s %s' % (cid, TIERS[t][0]) for cid, t in sorted(CORRECCION_ELO['tier'].items())))
    if sembrar_meritos(estado, vivas):
        print('   🏆 méritos de crews: arrancan con lo que ya habían hecho')
    cambios = paso(estado, div, vivas, orden_temporada())
    for sem, cid, de, a, total in cambios:
        print('   🏆 %s: %s %s → %s (%s puntos)' % (sem, cid, TIERS[de][0], TIERS[a][0], format(total, ',').replace(',', '.')))
    if not aplicar:
        act = actual(estado, vivas)
        for cid, (p, j) in sorted(act.items(), key=lambda x: -x[1][0])[:10]:
            print('   %-28s %-9s %9s pts · jugaron %d' % (cid, TIERS[int((estado.get('tier') or {}).get(cid, 0))][0], format(p, ',').replace(',', '.'), j))
        return
    avisar_cierre(estado)
    mandar_meritos(estado)
    if _escribir(estado):
        print('   🏆 tiers de crews: semana %s%s' % (estado.get('sem'), ' · %d cambios' % len(cambios) if cambios else ''))


if __name__ == '__main__':
    main()
