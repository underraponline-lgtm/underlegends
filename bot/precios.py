# -*- coding: utf-8 -*-
"""EL PRECIO POR CABEZA: la gente pone Puntos de Tienda sobre un rapero, y el que le gana los cobra.

    python bot/precios.py            cómo van, sin escribir nada
    python bot/precios.py --aplicar  resuelve lo cazado y lo vencido, y escribe
                                     datos/precios.json y KV (el ciclo, paso 2b4)
    python bot/precios.py --auto     el self-check, sin red ni archivos

Dlx, 27/09/2026, de las ideas para enganchar (*«me gustan todas»*): *«precio
por tu cabeza: cualquiera pone puntos sobre otro, y el que lo elimina los
cobra»*. A las preguntas: *«1. Pues PUNTOS de TIENDA… que todos empecemos con
5k… 2. A 3. sí 20k»*, y después *«1. Ambos. 2. B»*, con el porqué: *«MW is for
puntos temporada mainly but we need more incentives… for people to get
through the website»*.

LAS REGLAS (los números, acá arriba: Dlx va a rebalancear al final)
------------------------------------------------------------------
- Se pone con **Puntos de Tienda**, no con los de Temporada: nadie baja en el
  ranking por poner un precio. Cada billetera arranca con `INICIAL`.
- **Billetera tiene cualquiera que entre con Discord** (Dlx: *«B»*), con una
  cuenta de más de 30 días: la regla de las encuestas (`EDAD_MIN_DIAS` en
  `bot/avisos.js`).
- Se le pone precio a quien juega la temporada —está en el ranking— y no es
  fuera de concurso, y nadie a sí mismo. Desde `MINIMO`, de a 100; una cabeza
  vale como mucho `TOPE_CABEZA` sumando lo que tiene encima.
- **Lo cobra el primero que le gana** en un evento de la Liga de 8 o más,
  después de que se puso y antes de que termine la semana (el lunes a las 11
  AM ET, la de los multiplicadores). Por equipos se reparte. Es la regla del
  Most Wanted: `most_wanted.primera_derrota()`.
- ⚠️ UN EVENTO QUE YA ESTABA EN MARCHA NO COBRA: cuenta el evento que
  arrancó después de poner el precio. Si no, se podría poner el precio a
  alguien a mitad de llave, sabiendo con quién le toca.
- **El que caza cobra lo mismo en los dos** (Dlx: *«ambos»*): esos Puntos de
  Tienda a su billetera y esos puntos a su Temporada. El Competitivo, nunca.
- **Si nadie lo caza en la semana, vuelve a quien lo puso** (Dlx: *«A»*),
  `GRACIA_H` horas después de que termina: una llave del domingo a la noche
  se procesa el lunes a las 11:22.
- Nadie ve quién puso un precio: se ve cuánto vale cada cabeza.
- 💰 LA BILLETERA NO SE REINICIA CON LA TEMPORADA (Dlx, 01/01/2027: *«que conserve lo suyo»*): cada uno sigue con lo que
  juntó. Hasta ese día decía lo contrario, y en la T2 todos volvían a 5.000. Son dos cosas: `config()` ya no manda el
  arranque, y `para_objeto()` manda `piso` para que el objeto no borre lo que pagó una temporada cerrada.

DÓNDE VIVE CADA COSA
- La billetera y los precios: el Durable Object de `bot/avisos.js` (tablas
  `precios` y `tienda`). Saldo = `INICIAL` + lo cobrado − lo puesto; lo
  devuelto no cuenta.
- Qué cabezas valen, de quién es cada Discord ID, hasta cuándo y los números:
  el ciclo lo deja en KV (`precios`) y el Worker valida cada precio contra eso
  (`validarPrecio()`). Un solo lugar para los números: éste.
- Quién cazó qué lo calcula el ciclo acá, con las llaves procesadas, y se lo
  pasa al objeto por KV (`precios:resolucion`). Los puntos de Temporada salen
  de `datos/precios.json` (`rankings.sumar_precios()`, como el Most Wanted).

⚠️ QUIEN CAZA SIN DISCORD EN EL PADRÓN cobra igual los puntos de Temporada;
los de Tienda le llegan cuando se sepa su Discord (se vuelven a mandar en cada
corrida, y el objeto los anota una vez).
"""
import datetime as dt
import hashlib
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

SALIDA = os.path.join(BASE, 'datos', 'precios.json')

# ── los números, todos acá ───────────────────────────────────────────────
#: con cuántos Puntos de Tienda arranca cada billetera (Dlx: *«que todos empecemos con 5k»*)
INICIAL = 5000
#: lo mínimo que se pone por vez (y de a cuánto)
MINIMO, PASO = 500, 100
#: lo máximo que vale una cabeza, sumando todo lo que tiene encima (Dlx: *«sí 20k»*)
TOPE_CABEZA = 20000
#: cuánto se espera después del fin de la semana para devolver lo que nadie cazó
GRACIA_H = 12
#: cuántos días de precios manda el objeto (`VOTOS_DIAS` en bot/avisos.js). Los de antes salen del archivo: `de_antes()`
VENTANA_DIAS = 30
#: hasta cuántos días atrás se leen los precios (lo más viejo ya quedó resuelto)
DIAS = 30
#: 🔥 EL PRECIO QUE PONE LA RACHA (Dlx, 06/12/2026: «eso de precio de cabeza en la tienda, que digamos los que tengan más
#: rachas se aumenten su bounty solo también»). La racha es LA OFICIAL, la 🔥 de la página y de la carta
#: (`sheet/rankings._racha()`): eventos seguidos llegando a semifinal (o a la final en una llave de 8 o menos). Con
#: `RACHA_MIN` o más, su cabeza tiene precio sin que nadie lo ponga —lo pone la Liga—: `RACHA_POR` por cada evento de la
#: racha ACTUAL, hasta `RACHA_TOPE`. Y la racha MÁXIMA de la temporada lo multiplica (Dlx: *«la racha total debería dar
#: un x de algo»*): +`RACHA_X_MAX` por cada evento de su mejor racha, hasta ×`RACHA_X_TOPE`. Lo cobra quien lo elimina
#: en el evento donde la corta (`most_wanted.primera_derrota()`), como un precio de la Tienda: Puntos de Tienda y lo
#: mismo a su Temporada.
#: ⚠️ La primera versión (06/12) contaba DUELOS seguidos de las llaves y le daba 25 a Panchok, que tiene 9 de racha
#: oficial: dos números distintos con el mismo nombre. La segunda la recalculaba de las llaves y a OG y Abyssus les daba 0
#: (tienen 5): hay eventos sin horario que las llaves no traen. AHORA EL NÚMERO SALE DEL POOL (`racha_act` y `racha`,
#: lo mismo que muestra la página) y el cobro se ve contra la FOTO de la vuelta anterior (`ESTADO_RACHAS`): en cada
#: evento nuevo, quien tenía `RACHA_MIN` o más y no llegó, la cortó
ESTADO_RACHAS = os.path.join(BASE, 'datos', 'rachas_precio.json')
RACHA_MIN = 3
RACHA_POR = 500
RACHA_TOPE = 5000
RACHA_X_MAX = 0.05
RACHA_X_TOPE = 2.0
#: desde cuándo se COBRA (la racha se cuenta desde el arranque): con la semana del Most Wanted del lunes 07/12/2026, 11 AM
#: ET. Sin esto, la primera corrida pagaba de golpe todas las rachas rotas desde septiembre
RACHA_DESDE = '2026-12-07T16:00:00+00:00'
#: las claves de KV: lo que lee el Worker, y lo que lee el objeto
CLAVE_KV = 'precios'
CLAVE_RES = 'precios:resolucion'


def _iso(t):
    return t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def _de_ms(ms):
    return dt.datetime.fromtimestamp(int(ms) / 1000, dt.timezone.utc)


def _ms(t):
    return int(t.timestamp() * 1000)


def _arranque():
    """El arranque de la temporada en curso, o `None` en la prueba."""
    from comun.temporada import arranque
    a = arranque()
    a = dt.datetime.fromisoformat(a) if a else None
    return a if a and a <= dt.datetime.now(dt.timezone.utc) else None


# ── a quién se le puede poner precio, y de quién es cada Discord ─────────
def cabezas(pool):
    """Los raperos de la temporada que no son fuera de concurso, en orden."""
    return sorted({p['raw'] for p in pool if p.get('raw') and not p.get('fc') and not p.get('solo_lista')})


def discords(pool):
    """`{rapero: discord_id}` de los que tienen su Discord en el padrón."""
    out = {}
    for p in pool:
        did = str(p.get('discord_id') or '').strip()
        if p.get('raw') and did.isdigit():
            out[p['raw']] = did
    return out


def config(ahora=None, pool=None):
    """Lo que lee el Worker: `{cabezas, yo, fin, desde, inicial, min, paso, tope}`.

    💰 `desde` VA VACÍO A PROPÓSITO: es desde cuándo cuenta la billetera, y cuenta desde siempre. Con el arranque de la
    temporada ahí, el primer día de la T2 todos volvían a `INICIAL` y perdían lo suyo.

    ⚠️ CON DISCORD IDs (`yo`, para que nadie se ponga precio a sí mismo): va
    sólo a KV, nunca al payload de la página.
    """
    import multiplicadores as MU
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    pool = _pool() if pool is None else pool
    _pid, _ini, fin = MU.periodo(ahora)
    return {'cabezas': cabezas(pool), 'yo': {d: r for r, d in discords(pool).items()},
            'fin': _iso(fin), 'desde': '', 'inicial': INICIAL,
            'min': MINIMO, 'paso': PASO, 'tope': TOPE_CABEZA}


def _pool(archivo='temporada_pool.json'):
    try:
        with io.open(os.path.join(BASE, 'datos', archivo), encoding='utf-8') as f:
            return json.load(f) or []
    except (OSError, ValueError):
        return []


# ── quién cazó qué ───────────────────────────────────────────────────────
def leer_precios(intentos=3, espera=2.0):
    """Los precios de los últimos días, sin quién los puso, o `None` si no se pudo."""
    import time
    import requests
    from alertar import WORKER
    for i in range(intentos):
        try:
            r = requests.get(WORKER + '/avisos/precios', timeout=20)
            if r.status_code == 200:
                return (r.json() or {}).get('precios') or []
            print('   ⚠️ los precios: el Worker contestó %s' % r.status_code)
        except (OSError, ValueError) as e:
            print('   ⚠️ los precios: %s' % str(e)[:80])
        if i + 1 < intentos:
            time.sleep(espera * (i + 1))
    return None


def repartir(monto, gente):
    """`[[persona, parte]]`: el monto en partes iguales; lo que sobra, a los primeros."""
    gente = sorted(gente)
    if not gente:
        return []
    base, resto = divmod(int(monto), len(gente))
    return [[g, base + (1 if i < resto else 0)] for i, g in enumerate(gente)]


def resolver(precios, evs, ahora=None):
    """Cada precio con su estado: `activo`, `cazado` (por quién, en qué evento) o `devuelto`.

    `evs` son los de `most_wanted.cargar_todo()`, con su instante, su gente y
    sus rondas. Se recalcula entero en cada corrida, como el Most Wanted: una
    llave que se procesa tarde, o se corrige, cambia la caza.
    """
    import most_wanted as MW
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    evs = sorted(evs, key=lambda e: e['t'])
    out = []
    for p in precios:
        try:
            tp, fin = _de_ms(p['t']), _de_ms(p['fin'])
        except (KeyError, TypeError, ValueError):
            continue
        x = {'id': int(p['id']), 'cabeza': p.get('cabeza') or '', 'monto': int(p.get('monto') or 0),
             't': _iso(tp), 'fin': _iso(fin), 'e': 'activo'}
        for ev in evs:
            # ⚠️ el evento tiene que arrancar DESPUÉS del precio: ver arriba
            if not (tp < ev['t'] <= fin) or ev['part'] < MW.MIN_PARTICIPANTES:
                continue
            caz = MW.primera_derrota(ev, x['cabeza'])
            if caz:
                x.update(e='cazado', por=repartir(x['monto'], caz),
                         ev={'n': ev['n'], 'nombre': ev['nombre'], 'sv': ev['sv'], 't': _iso(ev['t'])})
                break
        if x['e'] == 'activo' and ahora > fin + dt.timedelta(hours=GRACIA_H):
            x['e'] = 'devuelto'
        out.append(x)
    return out


def de_antes(previo, precios, ahora):
    """Los precios que el objeto ya no manda (`/avisos/precios` da los de los últimos `VENTANA_DIAS` días) y ya estaban en
    el archivo: `[{id, cabeza, monto, t, fin}]`, como los del objeto, para volver a resolverlos.

    🔴 SIN ESTO, LO COBRADO SE IBA DE LA TEMPORADA A LOS 30 DÍAS, porque `suma()` se arma entera en cada corrida. Con la
    temporada cerrada, el ranking congelado se seguía moviendo hasta febrero. Uno de adentro de la ventana que falta es que
    lo sacaron: ése no vuelve. Y sólo desde el arranque de la temporada: lo de la anterior no se arrastra."""
    from comun import temporada as T
    hay = {int(p['id']) for p in precios if str(p.get('id') or '').isdigit()}
    borde, desde = ahora - dt.timedelta(days=VENTANA_DIAS), T.FECHAS[T.ACTUAL][0]
    out = []
    for x in previo or []:
        try:
            t = _de_iso(x['t'])
            if int(x['id']) not in hay and t <= borde and str(x['t'])[:10] >= desde:
                out.append({'id': int(x['id']), 'cabeza': x['cabeza'], 'monto': x['monto'], 't': _ms(t), 'fin': _ms(_de_iso(x['fin']))})
        except (KeyError, TypeError, ValueError):
            continue
    return out


def monto_racha(act, maxima=0):
    """Lo que vale una cabeza con `act` eventos de racha actual y `maxima` de mejor racha (0 si no llega). Pura."""
    if act < RACHA_MIN:
        return 0
    x = min(RACHA_X_TOPE, 1 + RACHA_X_MAX * max(maxima, act))
    return _redondear_100(min(RACHA_TOPE, RACHA_POR * act) * x)


def _redondear_100(x):
    return int(round(x / 100.0)) * 100


#: hasta dónde llegó, como lo cuenta la racha oficial (`sheet/rankings.LLEGO`)
_LLEGO = {'campeon': 1, 'subcampeon': 2, 'tercero': 4, 'cuarto': 4, 'semifinal': 4, 'cuartos': 8, 'octavos': 16,
          'r32': 32, 'dieciseisavos': 32, 'r64': 64}


def _llego(fase):
    import unicodedata
    k = ''.join(c for c in unicodedata.normalize('NFKD', str(fase or '')).lower() if c.isalnum())
    return _LLEGO.get(k, 999)


def _umbral_de(fases):
    """Hasta dónde hay que llegar en ese evento para que sume a la racha (`sheet/rankings._umbral()`). Pura."""
    t = [_llego(f) for f in (fases or {}).values() if _llego(f) < 999]
    return 2 if (max(t) if t else 0) <= 8 else 4


def rachas(pool, evs, estado=None, validas=None, ahora=None, cobra_desde=RACHA_DESDE, cerrada=None):
    """🔥 Las rachas con precio. Devuelve `(resultado, estado_nuevo)`: `resultado` es `{'activas': [{cabeza, racha,
    maxima, monto}], 'cobradas': [...]}` y `estado_nuevo` lo que se guarda en `ESTADO_RACHAS`.

    Las activas salen del pool: la racha oficial de cada uno (`racha_act`) y su mejor (`racha`). Las cobradas se
    ACUMULAN: en cada evento nuevo (que no esté en `vistos`, desde `cobra_desde`), quien en la foto de la vuelta anterior
    tenía `RACHA_MIN` o más y no llegó a la fase de la racha, la cortó; cobra quien lo eliminó ahí
    (`most_wanted.primera_derrota()`). Sólo cabezas `validas`, en eventos de 8 o más. Pura.

    🏁 CON LA TEMPORADA CERRADA (`cerrada`; sin pasarla, `comun/temporada.cerro()`) EL POOL YA NO SE ENTERA de que una
    racha se cortó: lo de enero no entra ahí. Sin anotarlo, la misma racha pagaría otra vez en cada evento que esa persona
    pierda. Queda en `cortadas` con lo que decía el pool ese día, y vale 0 hasta que el pool diga otra cosa."""
    import most_wanted as MW
    from comun import temporada as T
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    cerrada = T.cerro(ahora) if cerrada is None else cerrada
    cortadas = {k: list(v) for k, v in (est_cortadas(estado) if cerrada else {}).items()}
    del_pool = {p['raw']: [int(p.get('racha_act') or 0), int(p.get('racha') or 0)] for p in pool if p.get('raw')}
    desde_cobro = _de_iso(cobra_desde) if cobra_desde else None
    est = dict(estado or {})
    foto = {k: list(v) for k, v in (est.get('foto') or {}).items()}
    vistos = set(int(x) for x in (est.get('vistos') or []))
    cobradas = list(est.get('cobradas') or [])
    primera = 'foto' not in est
    for ev in sorted(evs, key=lambda e: (e['t'], e['n'])):
        if ev['n'] in vistos:
            continue
        vistos.add(ev['n'])
        # la primera vez sólo se anota qué hay (nada de cobrar lo viejo), y lo de antes de `cobra_desde` tampoco
        if primera or (desde_cobro and ev['t'] < desde_cobro) or ev['part'] < MW.MIN_PARTICIPANTES:
            continue
        umbral = _umbral_de(ev.get('fase'))
        for raw, f in (ev.get('fase') or {}).items():
            n, mx = (foto.get(raw) or [0, 0])[:2]
            if _llego(f) <= umbral or n < RACHA_MIN or (validas is not None and raw not in validas):
                continue
            foto[raw] = [0, mx]                          # cortada: otro evento nuevo de esta misma vuelta no cobra de nuevo
            if cerrada and raw in del_pool:
                cortadas[raw] = del_pool[raw]
            caz = MW.primera_derrota(ev, raw)
            if caz:
                m = monto_racha(n, mx)
                cobradas.append({'cabeza': raw, 'racha': n, 'maxima': mx, 'monto': m, 'por': repartir(m, caz),
                                 'ev': {'n': ev['n'], 'nombre': ev['nombre'], 'sv': ev['sv'], 't': _iso(ev['t'])}})
    # la foto nueva: lo que dice el pool ahora (después de esos eventos)
    cortadas = {k: v for k, v in cortadas.items() if del_pool.get(k) == v and v[0]}
    nueva = {k: ([0, v[1]] if k in cortadas else v) for k, v in del_pool.items()}
    activas = []
    if not (desde_cobro and ahora < desde_cobro):        # antes no se muestra: un precio que no se puede cobrar es una trampa
        activas = [{'cabeza': k, 'racha': a, 'maxima': mx, 'monto': monto_racha(a, mx)} for k, (a, mx) in nueva.items()
                   if monto_racha(a) and (validas is None or k in validas)]
        activas.sort(key=lambda x: (-x['monto'], -x['racha'], x['cabeza'].lower()))
    estado_nuevo = {'_leeme': ('Las rachas con precio (bot/precios.py, Dlx 06/12/2026): la foto de la racha oficial de cada '
                               'uno en la vuelta anterior, los eventos ya mirados y lo cobrado. Lo guarda bot/ci/guardar.sh.'),
                    'foto': nueva, 'vistos': sorted(vistos), 'cobradas': cobradas}
    if cortadas:
        estado_nuevo['cortadas'] = cortadas
    return {'activas': activas, 'cobradas': cobradas}, estado_nuevo


def est_cortadas(estado):
    return (estado or {}).get('cortadas') or {}


def tienda_rachas(rch, dids):
    """`{id: [discord_id, puntos, ms]}`: lo que pagan las rachas rotas en Puntos de Tienda (viaja con el del Most Wanted)."""
    out = {}
    for x in (rch or {}).get('cobradas') or []:
        for n, m in x['por']:
            if n in dids and m > 0:
                out['rch:%s:%s:%s' % (x['ev']['n'], x['cabeza'], n)] = [dids[n], int(m), _ms(_de_iso(x['ev']['t']))]
    return out


def tienda_mw(mw, dids):
    """`{id: [discord_id, puntos, ms]}`: lo que el Most Wanted paga en Puntos de Tienda.

    🔑 Dlx, 28/09/2026: *«b»*. Al que caza, el `most_wanted.TIENDA` de lo que
    cobró; al que sobrevive, lo mismo de lo que se llevó. Sólo la temporada
    del período de ahora (`most_wanted.periodos()`): con la temporada nueva, lo
    de la anterior deja de mandarse y el objeto lo deja como está (`piso`).

    ⚠️ SE MANDA ENTERO EN CADA CORRIDA Y EL OBJETO LO REEMPLAZA ENTERO: una
    llave corregida cambia quién cazó, y así nadie cobra dos veces.
    """
    import most_wanted as MW
    out = {}
    for per in MW.periodos(mw or {}):
        for b in per.get('buscados') or []:
            if b.get('caza'):
                c = b['caza']
                t = _de_iso(c.get('t') or per.get('fin'))
                for y in c.get('por') or []:
                    m = int(round((y.get('cobra') or 0) * MW.TIENDA))
                    if m > 0 and y.get('n') in dids and t:
                        out['%s:%s:%s' % (per.get('id'), b['n'], y['n'])] = [dids[y['n']], m, _ms(t)]
            elif b.get('estado') == 'sobrevivio' and b.get('paga'):
                m = int(round(b['paga'] * MW.TIENDA))
                t = _de_iso(per.get('fin'))
                if m > 0 and b['n'] in dids and t:
                    out['%s:%s:sobrevivio' % (per.get('id'), b['n'])] = [dids[b['n']], m, _ms(t)]
    return out


def para_objeto(res, dids, mw=None, jugo=None, rcfg=None, div=None, deb=None, wr=None, mes=None, comp=None, evg=None, rch=None, mis=None,
                piso=0):
    """Lo que lee el objeto: `{v, r: {id: {e, t, por: [[discord_id, parte]]}}, mw: {…}, jugo, rcfg}`.

    Sólo lo resuelto (cazado o devuelto). Quien cazó sin Discord conocido no
    va todavía: le llega cuando se sepa. `mw` es lo que el Most Wanted paga
    en Tienda (`tienda_mw()`). `v` es la huella, para que el objeto no lo
    vuelva a aplicar si no cambió.

    🔥 `jugo` y `rcfg` son de la racha diaria y los niveles (`bot/racha.py`):
    quién jugó qué días y los números. Viajan por acá porque es el camino que
    el ciclo ya tiene hacia el objeto, y la racha también paga Tienda.

    🏟️ `div` es lo que pagan las subidas de división (`divisiones.tienda()`):
    entero en cada corrida, como el MW.

    💰 `piso` es cuándo arrancó la temporada en curso (ms), o 0 en la T1: lo pagado antes es de una temporada cerrada y
    el objeto no lo borra aunque ya no venga en la lista (`tiendaIgualar()` de bot/avisos.js). Sin esto, el primer día
    de la T2 se iba de la billetera lo que pagaron el Most Wanted, las piedras y el Writing de la T1.
    """
    r = {}
    for x in res:
        if x['e'] == 'cazado':
            t = int(_de_iso(x['ev']['t']).timestamp() * 1000)
            r[str(x['id'])] = {'e': 'cazado', 't': t,
                               'por': [[dids[n], m] for n, m in x['por'] if n in dids]}
        elif x['e'] == 'devuelto':
            r[str(x['id'])] = {'e': 'devuelto', 'por': []}
    m = tienda_mw(mw, dids) if mw is not None else {}
    # 🔥 y las rachas rotas (`rachas()`), en el mismo mapa: el objeto las acredita como las del Most Wanted (`mw:rch:…`)
    m.update(tienda_rachas(rch, dids))
    v = hashlib.sha1(json.dumps([r, m, jugo, rcfg, div] + ([deb] if deb is not None else [])
                                + ([wr] if wr is not None else []) + ([mes] if mes else [])
                                + ([comp] if comp else []) + ([evg] if evg else [])
                                + ([mis] if mis else []) + ([{'piso': piso}] if piso else []), sort_keys=True,
                                ensure_ascii=False).encode()).hexdigest()[:16]
    out = {'v': v, 'r': r, 'mw': m}
    if jugo is not None:
        out['jugo'] = jugo
    if rcfg is not None:
        out['rcfg'] = rcfg
    if div is not None:
        out['div'] = div
    # 🎤 y lo que paga el reto del debut (`bot/debutantes.py`): entero en cada corrida, como las divisiones
    if deb is not None:
        out['deb'] = deb
    # ✍️ y lo que paga el Writing Challenge de FFA (`bot/writing.py`, Dlx 14/10/2026): una clave por fecha y persona,
    # entero en cada corrida y el objeto lo REEMPLAZA (`wr:`), como el debut
    if wr is not None:
        out['wr'] = wr
    # 🏆 y lo que pagan los MES AWARDS (`bot/mes_awards.py`): una clave por mes, categoría y persona, entero y se
    # REEMPLAZA (`mes:`), como el Writing
    if mes is not None:
        out['mes'] = mes
    # 💰 y los premios de Competencias (`competencias.tienda()`): el libro entero y se REEMPLAZA (`comp:`)
    if comp is not None:
        out['comp'] = comp
    # ⭐ y quién jugó cada evento de los últimos 3 días (`racha.gente_reciente()`): el objeto deja calificarlo sólo a ellos
    if evg is not None:
        out['evg'] = evg
    # 🎯 y quién cumplió una misión (`misiones.cumplidas()`), para «qué lleva a qué» (bot/pasos.js): acá no se paga nada
    if mis:
        out['mis'] = mis
    if piso:
        out['piso'] = piso
    return out


def _de_iso(s):
    return dt.datetime.fromisoformat(str(s).replace('Z', '+00:00'))


def suma(res, desde=None, rch=None):
    """`{rapero: puntos}`: lo cobrado cazando, para la Temporada (Dlx: *«ambos»*).

    Sólo lo de la temporada en curso: con `desde` (el arranque), lo cazado
    antes no cuenta —lo de la prueba se borra—. 🏁 Y lo cazado después del
    cierre (`comun/temporada.cuenta()`) paga la Tienda y no suma acá.
    """
    from comun import temporada as T
    out = {}
    for x in res:
        if x['e'] != 'cazado':
            continue
        if (desde and _de_iso(x['ev']['t']) < desde) or not T.cuenta(x['ev']['t']):
            continue
        for n, m in x['por']:
            out[n] = out.get(n, 0) + m
    # 🔥 lo cobrado rompiendo rachas, a la Temporada igual que un precio de la Tienda
    for x in (rch or {}).get('cobradas') or []:
        if (desde and _de_iso(x['ev']['t']) < desde) or not T.cuenta(x['ev']['t']):
            continue
        for n, m in x['por']:
            out[n] = out.get(n, 0) + m
    return out


def leer(ruta=None):
    """`datos/precios.json`, o `{}`."""
    try:
        with io.open(ruta or SALIDA, encoding='utf-8') as f:
            return json.load(f) or {}
    except (OSError, ValueError):
        return {}


def correr(ahora=None, aplicar=False, precios=None, datos=None):
    """Resuelve los precios y devuelve lo que va a `datos/precios.json`.

    ⚠️ SI NO SE PUEDEN LEER LOS PRECIOS NO ESCRIBE NADA y devuelve `None`:
    un archivo vacío le sacaría a todos lo cobrado por una corrida.
    """
    import most_wanted as MW
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    precios = leer_precios() if precios is None else precios
    if precios is None:
        print('   ⚠️ no pude leer los precios: queda lo de la corrida anterior')
        return None
    pool, evs, _R = datos or MW.cargar_todo(todos=True, ahora=ahora)
    # los que cumplieron los 30 días siguen contando en la Temporada; al objeto van sólo los que él mandó
    viejos = de_antes(leer().get('precios'), precios, ahora)
    res = resolver(viejos + precios, evs, ahora)
    a = _arranque()
    try:
        with io.open(ESTADO_RACHAS, encoding='utf-8') as f:
            est_r = json.load(f)
    except (OSError, ValueError):
        est_r = None
    rch, est_r2 = rachas(pool, evs, est_r, set(cabezas(pool)), ahora)
    out = {'_leeme': 'El precio por cabeza: lo arma bot/precios.py en el ciclo (paso 2b4). Las '
                     'reglas y los números viven en ese archivo.',
           'precios': res, 'suma': suma(res, a, rch), 'rachas': rch}
    if aplicar:
        with io.open(SALIDA, 'w', encoding='utf-8') as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
        with io.open(ESTADO_RACHAS, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(est_r2, f, ensure_ascii=False, indent=1)
        _subir(config(ahora, pool), CLAVE_KV, 'lo que valida el Worker')
        # 🔑 y lo que el Most Wanted paga en Tienda (Dlx: «b»), por el mismo camino. 🔥 Y quién jugó qué
        # días, para la racha diaria y los niveles (`bot/racha.py`)
        # 🏟️ y lo que pagan las subidas de división (`bot/divisiones.py`)
        import racha as RA
        import divisiones as DV
        import debutantes as DB
        import writing as WR
        dids = discords(pool)
        # 📚 los libros de premios (Competencias, divisiones, MES AWARDS) viajan ENTEROS y el objeto los reemplaza: con sólo
        # la gente de la tabla, el día que arranca una temporada el libro iba vacío y borraba lo ya pagado. Van con la Lista
        libros = dict(discords(_pool('padron.json')), **dids)
        import multiplicadores as MU
        o = RA.origen(ahora)
        # ✍️ el Writing Challenge: sin su archivo, `None` y no viaja (el objeto deja lo que tenía)
        try:
            wr = WR.tienda(None, MU.temporada_actual(ahora)) if WR.leer() else None
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ el Writing Challenge no viaja esta vez: %s' % str(e)[:80])
            wr = None
        # 🏆 los MES AWARDS: sin su archivo, `None` y no viaja
        try:
            import mes_awards as MA
            mes = MA.tienda(None, libros) if MA.leer() else None
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ los MES AWARDS no viajan esta vez: %s' % str(e)[:80])
            mes = None
        # 💰 los premios de Competencias (`bot/competencias.py`, Dlx 27/10/2026): el libro entero, sin su archivo no viaja
        try:
            import competencias as CO
            comp = CO.tienda(CO.leer(), libros) if CO.leer().get('montos') else None
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ los premios de Competencias no viajan esta vez: %s' % str(e)[:80])
            comp = None
        # ⭐ quién jugó cada evento de los últimos días, para calificarlo (`racha.gente_reciente()`)
        try:
            evg = RA.gente_reciente(evs, dids, ahora or dt.datetime.now(dt.timezone.utc))
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ quién jugó cada evento no viaja esta vez: %s' % str(e)[:80])
            evg = None
        jugo = RA.jugo(evs, dids, RA.desde_envio(ahora))
        # 🎯 quién cumplió una misión, para saber quién las mira y las hace (bot/pasos.js)
        try:
            import misiones as MI
            mis = MI.cumplidas(MI.leer(), dids, jugo)
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ quién cumplió misiones no viaja esta vez: %s' % str(e)[:80])
            mis = None
        idos = {x['id'] for x in viejos}
        _subir(para_objeto([x for x in res if x['id'] not in idos], dids, MW.leer(), jugo, RA.config(o, MU.temporada_actual(ahora)),
                           DV.tienda(DV.leer(), libros), DB.tienda(DB._leer()), wr, mes, comp, evg, rch, mis,
                           piso=_ms(a) if a else 0),
               CLAVE_RES, 'lo cazado, lo devuelto, el MW, los días jugados, las divisiones, los debuts y el Writing')
    return out


def _subir(valor, clave, que):
    """A KV con el diff-writer de la web: sólo si cambió."""
    try:
        import subir_web as SW
        ok = SW.subir(valor, solo_si_cambio=True, clave=clave)
        print('   %s' % ('✓ %s: igual' % que if ok is None else '✅ %s: subido (%s)' % (que, clave)
                         if ok else '🔴 %s: no pude subirlo' % que))
    except Exception as e:                               # noqa: BLE001
        print('   🔴 %s: %s' % (que, str(e)[:80]))


# ── self-check ───────────────────────────────────────────────────────────
def _prueba_rachas():
    """🔥 `[lo que salió mal]` de las rachas con precio. Pura."""
    import datetime as _dt
    malos = []
    t0 = _dt.datetime(2026, 12, 8, 1, tzinfo=_dt.timezone.utc)
    ev = {'n': 900, 't': t0, 'nombre': 'E', 'sv': 'FFA', 'part': 8,
          'fase': {'Ana': 'Cuartos', 'Bea': 'Campeón', 'Cid': 'Cuartos'},
          'rondas': [[([['Ana'], ['Bea']], {'Bea'}, ''), ([['Cid'], ['Dan']], {'Dan'}, '')], [([['Bea'], ['Dan']], {'Bea'}, '')]]}
    pool = [{'raw': 'Ana', 'racha_act': 0, 'racha': 7}, {'raw': 'Bea', 'racha_act': 4, 'racha': 4},
            {'raw': 'Cid', 'racha_act': 0, 'racha': 2}]
    est = {'foto': {'Ana': [7, 7], 'Bea': [3, 3], 'Cid': [2, 2]}, 'vistos': [], 'cobradas': []}
    r, e2 = rachas(pool, [ev], est, ahora=t0, cobra_desde=None)
    if [(x['cabeza'], x['racha'], x['monto'], x['por']) for x in r['cobradas']] != [('Ana', 7, 4700, [['Bea', 4700]])]:
        malos.append('Ana tenía 7 y no llegó: la cobra quien la eliminó, con el ×1,35 de su mejor racha (%s)' % r['cobradas'])
    if [(x['cabeza'], x['racha'], x['monto']) for x in r['activas']] != [('Bea', 4, 2400)]:
        malos.append('las activas salen del pool: Bea con 4 (%s)' % r['activas'])
    r2, _e3 = rachas(pool, [ev], e2, ahora=t0, cobra_desde=None)
    if len(r2['cobradas']) != 1:
        malos.append('un evento ya mirado no se cobra dos veces')
    r3, e4 = rachas(pool, [ev], None, ahora=t0, cobra_desde=None)
    if r3['cobradas'] or 900 not in e4['vistos']:
        malos.append('la primera vuelta sólo saca la foto: no cobra lo viejo')
    if rachas(pool, [ev], est, ahora=t0, cobra_desde='2026-12-09T00:00:00+00:00')[0]['cobradas']:
        malos.append('lo de antes de RACHA_DESDE no se cobra (si no, se pagaba septiembre de golpe)')
    if rachas(pool, [ev], est, ahora=t0, cobra_desde='2026-12-09T00:00:00+00:00')[0]['activas']:
        malos.append('y antes de RACHA_DESDE tampoco se muestran')
    if rachas(pool, [ev], est, validas={'Bea'}, ahora=t0, cobra_desde=None)[0]['cobradas']:
        malos.append('fuera de concurso (no está en las cabezas válidas): sin precio')
    if monto_racha(2) or monto_racha(3, 3) != 1700 or monto_racha(9, 9) != 6500 or monto_racha(40, 40) != RACHA_TOPE * RACHA_X_TOPE:
        malos.append('el precio: desde %d, %d por evento hasta %d, ×(1 + %.2f × la mejor) hasta ×%.1f'
                     % (RACHA_MIN, RACHA_POR, RACHA_TOPE, RACHA_X_MAX, RACHA_X_TOPE))
    tr = tienda_rachas(r, {'Bea': '123456789012345678'})
    if list(tr.values()) != [['123456789012345678', 4700, int(t0.timestamp() * 1000)]]:
        malos.append('lo cobrado va a la billetera de quien la cortó (%s)' % tr)
    if suma([], None, r) != {'Bea': 4700}:
        malos.append('y lo mismo a su Temporada')
    # 🏁 con la temporada cerrada el pool sigue diciendo que Ana lleva 7: la corta una vez, y el evento siguiente no paga
    frio = [{'raw': 'Ana', 'racha_act': 7, 'racha': 7}]
    ene = [dict(ev, n=950 + i, t=_dt.datetime(2027, 1, 6 + i, 1, tzinfo=_dt.timezone.utc)) for i in range(2)]
    e5 = {'foto': {'Ana': [7, 7]}, 'vistos': [], 'cobradas': []}
    r5, e6 = rachas(frio, ene[:1], e5, ahora=ene[0]['t'], cobra_desde=None)
    r6, e7 = rachas(frio, ene, e6, ahora=ene[1]['t'], cobra_desde=None)
    if len(r5['cobradas']) != 1 or len(r6['cobradas']) != 1 or r6['activas'] or e7.get('cortadas') != {'Ana': [7, 7]}:
        malos.append('🏁 en enero una racha se cobra una sola vez aunque el pool ya no se mueva (%s)' % r6)
    if suma([], None, r6) or not tienda_rachas(r6, {'Bea': '123456789012345678'}):
        malos.append('🏁 y paga la Tienda pero no suma a la Temporada que cerró')
    r7, e8 = rachas([{'raw': 'Ana', 'racha_act': 3, 'racha': 7}], ene, e7, ahora=ene[1]['t'], cobra_desde=None)
    if [x['racha'] for x in r7['activas']] != [3] or 'cortadas' in e8:
        malos.append('🏁 y cuando el pool vuelve a moverse, manda el pool')
    if 'cortadas' in e2:
        malos.append('antes del cierre no se anota nada nuevo')
    return malos


def _self_check():
    print('\n══ EL PRECIO POR CABEZA ══\n')
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', que))

    import most_wanted as MW

    class _R:
        def lado(self, s):
            return [m.strip() for m in str(s).split(',') if m.strip()]

    def ev(n, t, rondas, part=16):
        R = _R()
        return {'n': n, 't': t, 'nombre': 'E%d' % n, 'sv': 'FFA', 'part': part, 'fase': {},
                'rondas': [[([R.lado(s) for s in b[0]], set(R.lado(b[1])), b[2] if len(b) > 2 else '')
                            for b in bs] for bs in rondas]}
    t0 = dt.datetime(2026, 10, 13, 15, tzinfo=dt.timezone.utc)
    h = lambda x: t0 + dt.timedelta(hours=x)
    fin = h(24 * 6)
    evs = [ev(1, h(-1), [[[['Ana', 'Bea'], 'Bea']]]),                     # antes del precio
           ev(2, h(5), [[[['Ana', 'Cid'], 'Ana']], [[['Ana', 'Dan'], 'Dan']]]),
           ev(3, h(8), [[[['Ana, Eli', 'Fer, Gus'], 'Fer, Gus']]]),
           ev(4, h(9), [[[['Zoe', 'Bea'], 'Bea']]], part=4)]              # chico: no cuenta
    P = lambda i, cabeza, monto, t, f=fin: {'id': i, 'cabeza': cabeza, 'monto': monto,
                                            't': _ms(t), 'fin': _ms(f), 'estado': ''}
    precios = [P(1, 'Ana', 3000, t0), P(2, 'Ana', 1000, h(6)), P(3, 'Zoe', 2000, t0),
               P(4, 'Cid', 1500, h(-200), h(-150)), P(5, 'Hal', 500, h(1))]
    res = {x['id']: x for x in resolver(precios, evs, h(10))}
    ok(res[1]['e'] == 'cazado' and res[1]['por'] == [['Dan', 3000]] and res[1]['ev']['n'] == 2,
       'lo cobra el primero que le gana después del precio (Dan, no Bea, que fue antes)')
    ok(res[2]['e'] == 'cazado' and res[2]['por'] == [['Fer', 500], ['Gus', 500]],
       'el de después lo cobra el evento siguiente; por equipos, se reparte')
    ok(res[3]['e'] == 'activo', 'un evento de menos de 8 no cuenta')
    ok(res[4]['e'] == 'devuelto' and res[5]['e'] == 'activo',
       'lo que venció sin que lo cacen vuelve (con %d h de gracia); lo de esta semana sigue' % GRACIA_H)
    ok(resolver([P(6, 'Ana', 1000, h(4.9))], [ev(9, h(4.9), [[[['Ana', 'Cid'], 'Cid']]])], h(10))[0]['e']
       == 'activo', 'un evento que arrancó a la vez que el precio no lo cobra (a mitad de llave, no)')
    ok(repartir(1000, ['c', 'a', 'b']) == [['a', 334], ['b', 333], ['c', 333]] and repartir(5, []) == [],
       'el reparto es parejo, y lo que sobra va a los primeros')
    sm = suma(list(res.values()))
    ok(sm == {'Dan': 3000, 'Fer': 500, 'Gus': 500}, 'lo cobrado suma a la Temporada, lo mismo  %s' % sm)
    ok(suma(list(res.values()), desde=h(6)) == {'Fer': 500, 'Gus': 500},
       'y sólo lo de la temporada en curso')
    _caz = lambda t: [{'e': 'cazado', 'ev': {'t': t}, 'por': [['Dan', 3000]]}]  # noqa: E731
    ok(suma(_caz('2027-01-04T04:59:59Z')) == {'Dan': 3000} and suma(_caz('2027-01-04T05:00:00Z')) == {},
       '🏁 lo cazado el 03/01 a las 23:59 ET suma a la Temporada, y lo del 04/01 a las 00:00 ya no')
    # 🔴 lo cobrado no se va de la Temporada cuando el objeto deja de mandarlo (a los 30 días)
    _prev = [x for x in resolver(precios, evs, h(10))] + [{'id': 90, 'cabeza': 'Ana', 'monto': 9000, 't': '2026-09-01T00:00:00Z',
                                                           'fin': '2026-09-02T00:00:00Z', 'e': 'cazado'}]
    _hoy = h(24 * 31)
    _vj = de_antes(_prev, [P(5, 'Hal', 500, h(1))], _hoy)
    ok(sorted(x['id'] for x in _vj) == [1, 2, 3, 4] and de_antes(_prev, [], h(24 * 29)) == [_vj[3]]
       and suma(resolver(_vj, evs, _hoy)) == {'Dan': 3000, 'Fer': 500, 'Gus': 500},
       'a los 31 días, lo cobrado sigue sumando; uno reciente que falta es que lo sacaron, y lo de antes de la temporada no vuelve')
    po = para_objeto(list(res.values()), {'Dan': '111111111111111111', 'Fer': '222222222222222222'})
    ok(po['r']['1'] == {'e': 'cazado', 't': _ms(h(5)), 'por': [['111111111111111111', 3000]]}
       and po['r']['2']['por'] == [['222222222222222222', 500]] and po['r']['4'] == {'e': 'devuelto', 'por': []}
       and '3' not in po['r'] and '5' not in po['r'],
       'al objeto va lo resuelto; quien cazó sin Discord conocido (Gus) no, todavía')
    ok(para_objeto(list(res.values()), {})['v'] != po['v'], 'y cambia la huella si cambia algo')
    # 🔑 el Most Wanted también paga Tienda: el 10 % (Dlx: «b»)
    D1, D2 = '111111111111111111', '222222222222222222'
    mwd = {'actual': {'id': 'p1', 'temporada': 'prueba', 'fin': '2026-10-19T15:00:00Z', 'buscados': [
        {'n': 'Bea', 'estado': 'cazado', 'caza': {'t': '2026-10-13T22:00:00Z',
                                                  'por': [{'n': 'Dan', 'cobra': 9500}, {'n': 'Gus', 'cobra': 9500}]}},
        {'n': 'Fer', 'estado': 'sobrevivio', 'paga': 3000}, {'n': 'Hal', 'estado': 'escondio'}]}}
    tm = tienda_mw(mwd, {'Dan': D1, 'Fer': D2})
    ok(tm == {'p1:Bea:Dan': [D1, 950, _ms(_de_iso('2026-10-13T22:00:00Z'))],
              'p1:Fer:sobrevivio': [D2, 300, _ms(_de_iso('2026-10-19T15:00:00Z'))]},
       'el Most Wanted paga el %d %% en Tienda, al que caza y al que sobrevive (sin Discord conocido, todavía no)'
       % round(MW.TIENDA * 100))
    po2 = para_objeto([], {'Dan': D1, 'Fer': D2}, mwd)
    ok(po2['mw'] == tm and po2['v'] != para_objeto([], {'Dan': D1, 'Fer': D2})['v'],
       'y viaja con lo de los precios, cambiando la huella')
    # ✍️ el Writing Challenge también paga Tienda (Dlx, 14/10/2026), por el mismo viaje
    wr = {'prueba:f2:' + D1: [D1, 500, _ms(h(3))]}
    po3, po4 = para_objeto([], {}, wr=wr), para_objeto([], {})
    ok(po3['wr'] == wr and 'wr' not in po4 and po3['v'] != po4['v'] and para_objeto([], {}, wr={})['v'] != po4['v'],
       'el Writing viaja en `wr` y cambia la huella; sin archivo no viaja, y vacío (otra temporada) sí')
    po5 = para_objeto([], {}, mis={D1: '2026-12-22'})
    ok(po5['mis'] == {D1: '2026-12-22'} and po5['v'] != po4['v'] and 'mis' not in para_objeto([], {}, mis={}) and para_objeto([], {}, mis={})['v'] == po4['v'],
       'quién cumplió una misión viaja en `mis` y cambia la huella; sin nadie, no viaja')
    pool = [{'raw': 'Ana', 'discord_id': '123456789012345678'}, {'raw': 'Bea', 'fc': True},
            {'raw': 'Cid', 'discord_id': ''}]
    ok(cabezas(pool) == ['Ana', 'Cid'] and discords(pool) == {'Ana': '123456789012345678'},
       'se le pone precio a los de la temporada que no son fuera de concurso')
    c = config(t0, pool)
    ok(c['yo'] == {'123456789012345678': 'Ana'} and c['inicial'] == INICIAL and c['tope'] == TOPE_CABEZA
       and c['fin'] == '2026-10-19T15:00:00Z',
       'el Worker recibe los números y hasta cuándo: el lunes a las 11 AM ET  (%s)' % c['fin'])
    # 💰 la billetera no se reinicia con la temporada: con la T2 ya arrancada, `desde` sigue vacío y viaja el `piso`
    from unittest import mock as _mk
    with _mk.patch(__name__ + '._arranque', return_value=_de_iso('2026-10-01T04:00:00Z')):
        ok(config(t0, pool)['desde'] == '', 'con una temporada nueva en marcha, cada uno conserva sus Puntos de Tienda')
    pp = para_objeto([], {}, piso=1)
    ok(pp['piso'] == 1 and pp['v'] != po4['v'] and 'piso' not in po4,
       'y el objeto sabe qué es de una temporada cerrada; en la T1 no viaja nada nuevo')
    ok(MW.MIN_PARTICIPANTES == 8, 'la misma regla de 8 que el Most Wanted')
    _mr = _prueba_rachas()
    for x in _mr:
        print('   🔴 ' + x)
    ok(not _mr, '🔥 las rachas con precio: la racha oficial, la mejor la multiplica, la cobra quien la corta, desde el 07/12')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return 1 if _self_check() else 0
    out = correr(aplicar='--aplicar' in a)
    if out is None:
        return 0
    print('\n══ EL PRECIO POR CABEZA ══\n')
    for x in out['precios'][-15:]:
        print('   #%-4s %-18s %6d  %-8s %s' % (x['id'], x['cabeza'][:18], x['monto'], x['e'],
                                            ', '.join('%s %d' % tuple(p) for p in x.get('por') or [])))
    print('\n   %d precios · a la Temporada: %s' % (len(out['precios']), out['suma'] or '—'))
    if '--aplicar' not in a:
        print('   (simulacro: no escribí nada — `--aplicar`)')
    print('')
    return 0


if __name__ == '__main__':
    raise SystemExit(main() or 0)
